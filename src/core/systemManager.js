/**
 * System lifecycle: dependency-ordered init, guarded update, error isolation.
 *
 * Pure logic with no three.js or DOM dependency, so it is unit tested in node. The engine owns one instance
 * (`ctx.engine.systems`).
 *
 * A system module default-exports:
 * ```js
 * export default {
 *   id: 'birds',
 *   deps: ['tiles'],      // hard: initialised first; if one is missing or failed this system is blocked
 *   after: ['weather'],   // soft: initialised after these when they are present, no requirement
 *   async init(ctx) {},
 *   update(dt, ctx) {},
 *   dispose() {},
 * };
 * ```
 * Update order is the registration order (the order of `src/systems.js`); init order is that order made
 * consistent with `deps` and `after`.
 *
 * `init` may be async, and the next system starts only when it has settled, so it must be quick: start long
 * loads (fetches, worker tasks), hold `ctx.engine.busy.track(promise, label)` for them and return. An `init`
 * that has not settled after `initTimeout` no longer holds the others up: the system stays `pending` (flag
 * `late`, an error that says so), the systems that need it are `blocked`, everything else starts. When it
 * does settle later it joins in (or fails) like any other, and the systems that waited for it start then.
 */

/**
 * @typedef {'pending'|'ready'|'missing'|'failed'|'blocked'|'disabled'} SystemState
 * `pending`: not initialised yet (with `late`: its init is still running after the timeout).
 * `missing`: the module file does not exist (skipped silently). `failed`: import or init threw.
 * `blocked`: a hard dependency is not available. `disabled`: update kept throwing, the system was switched off.
 */

/**
 * @typedef {Object} SystemRecord
 * @property {string} id
 * @property {string} [path] module path, for reports
 * @property {Object|null} system the module's default export
 * @property {SystemState} state
 * @property {string[]} deps
 * @property {string[]} after
 * @property {Error|null} error last error
 * @property {'import'|'init'|'update'|'dispose'|null} errorPhase
 * @property {number} errorCount total number of errors
 * @property {number} streak consecutive failed updates
 * @property {number} initMs
 * @property {number} updateMs smoothed time spent in update, milliseconds
 * @property {boolean} late `init` ran out of time and is still running (state `pending`)
 */

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** Marker: the timeout of an `init` won the race. */
const LATE = Symbol('late');

export class SystemManager {
  /**
   * @param {Object} [opts]
   * @param {number} [opts.maxStreak] consecutive update failures after which a system is disabled (default 5)
   * @param {number} [opts.initTimeout] milliseconds one `init` may hold up the others (default 15000; 0 or
   *   Infinity waits for ever)
   * @param {(record: SystemRecord, phase: string, error: Error, disabled: boolean) => void} [opts.onError]
   * @param {(record: SystemRecord, done: Promise<void>) => void} [opts.onLate] an `init` ran out of time;
   *   `done` resolves (never rejects) when it has settled and the systems that waited for it were started
   * @param {(record: SystemRecord, late: boolean) => void} [opts.onReady] a system finished `init`
   * @param {{error: Function, warn: Function}} [opts.log]
   */
  constructor(opts = {}) {
    this.maxStreak = opts.maxStreak || 5;
    this.initTimeout = opts.initTimeout !== undefined ? opts.initTimeout : 15000;
    this.onError = opts.onError || null;
    this.onLate = opts.onLate || null;
    this.onReady = opts.onReady || null;
    this.log = opts.log || console;
    /** @type {Map<string, SystemRecord>} */
    this.records = new Map();
    /** @type {SystemRecord[]} registration (= update) order */
    this.order = [];
    /** @type {SystemRecord[]} systems whose update runs */
    this._active = [];
    /** @type {string[]} ids in the order init was attempted */
    this.initOrder = [];
    /** @type {Set<Promise<void>>} inits that ran out of time and are still running */
    this._late = new Set();
    this._disposed = false;
  }

  /**
   * Register a system or a placeholder for one that could not be loaded.
   * @param {Object} entry
   * @param {string} entry.id
   * @param {string} [entry.path]
   * @param {Object|null} [entry.system] the default export of the module
   * @param {Error|null} [entry.error] import error
   * @param {boolean} [entry.missing] the module does not exist
   * @returns {SystemRecord}
   */
  add(entry) {
    if (this.records.has(entry.id)) throw new Error(`system "${entry.id}" is registered twice`);
    /** @type {SystemRecord} */
    const rec = {
      id: entry.id,
      path: entry.path,
      system: null,
      state: 'pending',
      deps: [],
      after: [],
      error: null,
      errorPhase: null,
      errorCount: 0,
      streak: 0,
      initMs: 0,
      updateMs: 0,
      late: false,
    };
    this.records.set(rec.id, rec);
    this.order.push(rec);
    if (entry.missing) {
      rec.state = 'missing';
    } else if (entry.error) {
      this._fail(rec, 'import', entry.error, 'failed');
    } else if (!entry.system || typeof entry.system !== 'object') {
      this._fail(rec, 'import', new Error(`module of "${rec.id}" has no default export object`), 'failed');
    } else {
      rec.system = entry.system;
      rec.deps = Array.isArray(entry.system.deps) ? entry.system.deps.slice() : [];
      rec.after = Array.isArray(entry.system.after) ? entry.system.after.slice() : [];
      if (entry.system.id && entry.system.id !== rec.id) {
        this.log.warn(`[systems] module "${rec.path || rec.id}" declares id "${entry.system.id}", registered as "${rec.id}"`);
      }
    }
    return rec;
  }

  /**
   * Initialise every pending system, dependencies first. Never throws: failures are recorded per system.
   * Resolves when every `init` has settled or run out of time (see `initTimeout`, `whenSettled`).
   * @param {Object} ctx
   * @returns {Promise<void>}
   */
  async initAll(ctx) {
    const order = this._sort();
    for (const rec of order) {
      if (rec.state !== 'pending' || rec.late) continue;
      await this._init(rec, ctx);
    }
    this._refreshActive();
  }

  /**
   * Resolves when no `init` is running any more, the late ones included. Never rejects. A system whose `init`
   * never settles keeps this pending for ever.
   * @returns {Promise<void>}
   */
  async whenSettled() {
    while (this._late.size > 0) await Promise.all([...this._late]);
  }

  /** Ids of the systems whose `init` ran out of time and is still running. @returns {string[]} */
  lateIds() {
    return this.order.filter((r) => r.late).map((r) => r.id);
  }

  /** Initialise one pending system: check its dependencies, run `init`, wait for it at most `initTimeout`. */
  async _init(rec, ctx) {
    if (!this.initOrder.includes(rec.id)) this.initOrder.push(rec.id);
    const bad = rec.deps.find((d) => {
      const dep = this.records.get(d);
      return !dep || dep.state !== 'ready';
    });
    if (bad !== undefined) {
      const dep = this.records.get(bad);
      const why = !dep ? 'is not registered' : dep.state === 'missing' ? 'does not exist' : dep.late ? 'is still initialising' : `is ${dep.state}`;
      const err = new Error(`dependency "${bad}" ${why}`);
      // A dependency that simply does not exist yet is an expected situation while the project grows, and a
      // late one was reported when it ran out of time.
      this._fail(rec, 'init', err, 'blocked', !dep || dep.state === 'missing' || dep.late);
      return;
    }
    const t0 = now();
    let result;
    try {
      result = typeof rec.system.init === 'function' ? rec.system.init(ctx) : undefined;
    } catch (err) {
      this._fail(rec, 'init', err, 'failed');
      rec.initMs = now() - t0;
      return;
    }
    if (!result || typeof result.then !== 'function') {
      this._ready(rec, t0, false);
      return;
    }
    /** null when `init` resolved, `{err}` when it rejected */
    const settled = Promise.resolve(result).then(
      () => null,
      (err) => ({ err }),
    );
    const limit = this.initTimeout;
    let outcome;
    if (limit > 0 && Number.isFinite(limit)) {
      let timer;
      const timeout = new Promise((resolve) => {
        timer = setTimeout(() => resolve(LATE), limit);
      });
      outcome = await Promise.race([settled, timeout]);
      clearTimeout(timer);
    } else {
      outcome = await settled;
    }
    if (outcome !== LATE) {
      if (outcome) {
        this._fail(rec, 'init', outcome.err, 'failed');
        rec.initMs = now() - t0;
      } else this._ready(rec, t0, false);
      return;
    }

    // Out of time. The system is not failed: its init may just be slow (a big download on a slow line), so
    // it stays pending and joins in when it is done. What must not happen is that everything else waits.
    rec.late = true;
    rec.error = new Error(`init has not finished after ${Math.round(limit / 100) / 10} s`);
    rec.errorPhase = 'init';
    rec.initMs = now() - t0;
    this.log.warn(`[systems] "${rec.id}" ${rec.error.message}: starting without it (init must not wait for long loads)`);
    const done = settled.then((late) => this._lateDone(rec, late, t0, ctx)).catch(() => {});
    this._late.add(done);
    done.then(() => this._late.delete(done));
    if (this.onLate) {
      try {
        this.onLate(rec, done);
      } catch {
        // a broken hook must not break the start
      }
    }
  }

  _ready(rec, t0, late) {
    rec.state = 'ready';
    rec.late = false;
    rec.initMs = now() - t0;
    if (this.onReady) {
      try {
        this.onReady(rec, late);
      } catch {
        // a broken hook must not break the start
      }
    }
  }

  /** A late `init` has settled: let the system join in (or fail) and start the systems that waited for it. */
  async _lateDone(rec, outcome, t0, ctx) {
    rec.late = false;
    if (outcome) {
      this._fail(rec, 'init', outcome.err, 'failed');
      rec.initMs = now() - t0;
    } else if (this._disposed) {
      // The manager was disposed while this init was running: undo what it made.
      try {
        if (typeof rec.system.dispose === 'function') rec.system.dispose();
      } catch (err) {
        this._fail(rec, 'dispose', err, 'disabled');
      }
      rec.state = 'disabled';
      return;
    } else {
      rec.error = null;
      rec.errorPhase = null;
      this.log.warn(`[systems] "${rec.id}" finished init late, after ${Math.round((now() - t0) / 100) / 10} s`);
      this._ready(rec, t0, true);
    }
    // Whatever waited for this system (directly or through another one) gets its turn now, in init order.
    for (const other of this._sort()) {
      if (other.state !== 'blocked' || this._disposed) continue;
      const waiting = other.deps.find((d) => {
        const dep = this.records.get(d);
        return !dep || dep.state !== 'ready';
      });
      if (waiting === undefined) {
        // being blocked by a slow start was not an error of this system
        other.state = 'pending';
        other.error = null;
        other.errorPhase = null;
        other.errorCount = Math.max(0, other.errorCount - 1);
        await this._init(other, ctx);
      } else if (waiting === rec.id) {
        other.error = new Error(`dependency "${rec.id}" is ${rec.state}`);
      }
    }
    this._refreshActive();
  }

  _refreshActive() {
    this._active = this.order.filter((r) => r.state === 'ready' && typeof r.system.update === 'function');
  }

  /**
   * Call `update(dt, ctx)` of every ready system in registration order. A throwing system is reported; after
   * `maxStreak` consecutive failures it is disabled. Never throws.
   * @param {number} dt
   * @param {Object} ctx
   */
  update(dt, ctx) {
    const list = this._active;
    let dropped = false;
    for (let i = 0; i < list.length; i++) {
      const rec = list[i];
      const t0 = now();
      try {
        rec.system.update(dt, ctx);
        rec.streak = 0;
      } catch (err) {
        rec.streak++;
        const disable = rec.streak >= this.maxStreak;
        this._fail(rec, 'update', err, disable ? 'disabled' : 'ready', false, rec.streak > 1 && !disable);
        if (disable) dropped = true;
      }
      rec.updateMs += (now() - t0 - rec.updateMs) * 0.1;
    }
    if (dropped) this._active = list.filter((r) => r.state === 'ready');
  }

  /**
   * Dispose every ready or disabled system in reverse init order. Never throws. A system whose `init` is still
   * running is disposed when that `init` resolves.
   */
  dispose() {
    this._disposed = true;
    const ids = this.initOrder.slice().reverse();
    for (const id of ids) {
      const rec = this.records.get(id);
      if (!rec || !rec.system || (rec.state !== 'ready' && rec.state !== 'disabled')) continue;
      try {
        if (typeof rec.system.dispose === 'function') rec.system.dispose();
      } catch (err) {
        this._fail(rec, 'dispose', err, rec.state);
      }
    }
    this._active = [];
  }

  /** @param {string} id @returns {SystemRecord|undefined} */
  get(id) {
    return this.records.get(id);
  }

  /** @param {string} id @returns {boolean} true when the system initialised and is running */
  isReady(id) {
    const rec = this.records.get(id);
    return !!rec && rec.state === 'ready';
  }

  /**
   * Plain summary for the debug overlay and for `window.__vw.stats()`.
   * @returns {{id: string, state: SystemState, error: string|null, phase: string|null, errors: number, ms: number, late: boolean}[]}
   *   `late`: the system is `pending` because its `init` ran out of time and is still running
   */
  summary() {
    return this.order.map((r) => ({
      id: r.id,
      state: r.state,
      error: r.error ? String(r.error.message || r.error) : null,
      phase: r.errorPhase,
      errors: r.errorCount,
      ms: Math.round(r.updateMs * 100) / 100,
      late: r.late,
    }));
  }

  /* ------------------------------------------------------------------------------------------ private */

  /**
   * Registration order made consistent with deps/after (stable depth-first topological sort).
   * Systems on a dependency cycle are marked failed.
   * @returns {SystemRecord[]}
   */
  _sort() {
    const out = [];
    const mark = new Map(); // id -> 1 visiting, 2 done
    const visit = (rec, trail) => {
      const m = mark.get(rec.id);
      if (m === 2) return true;
      if (m === 1) {
        const cycle = trail.slice(trail.indexOf(rec.id)).concat(rec.id).join(' -> ');
        for (const id of trail.slice(trail.indexOf(rec.id))) {
          const r = this.records.get(id);
          if (r.state === 'pending') this._fail(r, 'init', new Error(`dependency cycle: ${cycle}`), 'failed');
        }
        return false;
      }
      mark.set(rec.id, 1);
      trail.push(rec.id);
      for (const d of rec.deps.concat(rec.after)) {
        const dep = this.records.get(d);
        if (dep) visit(dep, trail);
      }
      trail.pop();
      mark.set(rec.id, 2);
      out.push(rec);
      return true;
    };
    for (const rec of this.order) visit(rec, []);
    return out;
  }

  _fail(rec, phase, error, state, quiet = false, repeat = false) {
    const err = error instanceof Error ? error : new Error(String(error));
    rec.error = err;
    rec.errorPhase = phase;
    rec.errorCount++;
    rec.state = state;
    const disabled = state !== 'ready';
    if (quiet) {
      // expected: no console noise
    } else if (repeat) {
      // the same system failing again: one short line instead of a stack per frame
      this.log.warn(`[systems] "${rec.id}" ${phase} failed again (${rec.streak}/${this.maxStreak}): ${err.message}`);
    } else {
      const tail = state === 'disabled' ? ' — system disabled' : state === 'blocked' ? ' — system blocked' : '';
      this.log.error(`[systems] "${rec.id}" ${phase} failed${tail}:`, err);
    }
    if (this.onError) {
      try {
        this.onError(rec, phase, err, disabled);
      } catch {
        // a broken error hook must not break the loop
      }
    }
  }
}
