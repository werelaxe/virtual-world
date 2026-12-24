/**
 * Worker pool (`ctx.workers`): runs pure functions from `src/workers/tasks/<name>.js` off the main thread.
 *
 * ```js
 * const mesh = await ctx.workers.call('buildings.build', { tile }, { priority: -distance, signal });
 * // mesh.positions is a Float32Array whose buffer was transferred, not copied
 * await ctx.workers.broadcast('buildings.setup', { style: ctx.city.style }); // once per worker, also future ones
 * ```
 * See `src/workers/registry.js` for the rules task functions follow.
 *
 * The pool is sized to the machine and spawns workers lazily. Tasks wait in a priority queue; each worker
 * runs one task at a time. Errors thrown by a task reject the promise with an Error that keeps the original
 * name, message and stack. Where Web Workers are unavailable (node tests, worker script failed to load) the
 * same tasks run inline on the calling thread, so callers never need a second code path.
 *
 * A worker that does not answer a task within the task's time limit (`taskTimeout`, 30 s unless the call
 * gives its own `timeout`) is taken for dead: it is terminated, the task rejects with a `TimeoutError`, and a
 * fresh worker takes its place for the next task. This covers a worker that died without an error event, a
 * task caught in an endless loop on bad data, and a fetch inside a task that never comes back.
 */

/** @returns {Worker} */
function spawn() {
  // This exact form is what Vite recognises and bundles, in dev and in the production build.
  return new Worker(new URL('../workers/worker.js', import.meta.url), { type: 'module' });
}

function abortError() {
  const err = new Error('worker task aborted');
  err.name = 'AbortError';
  return err;
}

function timeoutError(task, ms) {
  const err = new Error(`worker task "${task}" did not answer within ${Math.round(ms / 100) / 10} s`);
  err.name = 'TimeoutError';
  err.task = task;
  return err;
}

function reviveError(e, task) {
  const err = new Error(e && e.message ? e.message : `worker task "${task}" failed`);
  err.name = (e && e.name) || 'Error';
  if (e && e.stack) err.stack = e.stack;
  err.task = task;
  return err;
}

/** Default pool size: leave one core to the main thread, stay within 1..8. */
export function defaultPoolSize() {
  const hc = (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 4;
  return Math.max(1, Math.min(8, hc - 1));
}

export class WorkerPool {
  /**
   * @param {Object} [opts]
   * @param {number} [opts.size] number of workers (default: `defaultPoolSize()`)
   * @param {boolean} [opts.inline] run tasks on the calling thread instead of in workers
   * @param {number} [opts.taskTimeout] milliseconds a worker may take to answer one task before it is
   *   terminated and replaced (default 30000; 0 or Infinity: never). `call` can override it per task
   * @param {() => Worker} [opts.spawn] worker factory (tests pass a stand-in; default: the real worker script)
   */
  constructor(opts = {}) {
    /** Maximum number of workers. */
    this.size = opts.size > 0 ? Math.floor(opts.size) : defaultPoolSize();
    this._spawn = typeof opts.spawn === 'function' ? opts.spawn : spawn;
    /** True when tasks run on the calling thread (no Worker support, or the worker script failed to load). */
    this.inline = !!opts.inline || (typeof Worker === 'undefined' && this._spawn === spawn);
    /** Default time limit of a task in a worker, milliseconds. */
    this.taskTimeout = opts.taskTimeout !== undefined ? opts.taskTimeout : 30000;
    /** Tasks that ran out of time since start (each one cost a worker). */
    this.timedOut = 0;
    this._slots = [];
    this._queue = [];
    this._jobs = new Map(); // id -> job, for everything posted to a worker
    this._broadcasts = [];
    this._id = 0;
    this._seq = 0;
    this._inlineRegistry = null;
    this._inlineRunning = 0;
    /** Tasks finished successfully since start. */
    this.completed = 0;
    /** Tasks that failed since start. */
    this.failed = 0;
    /** Per task name: `{ n, ms, max }` answered tasks and milliseconds from hand-over to answer (see `taskStats`). */
    this._timings = new Map();
    this._disposed = false;
  }

  /** Tasks queued or running. The engine counts this as "busy". */
  get pending() {
    let running = this._inlineRunning;
    for (const s of this._slots) if (s.job) running++;
    return this._queue.length + running;
  }

  /**
   * Run `'<module>.<export>'` from `src/workers/tasks/<module>.js` with `args`.
   * @param {string} name
   * @param {any} [args] structured-cloneable
   * @param {Object} [opts]
   * @param {Transferable[]} [opts.transfer] buffers inside `args` to transfer to the worker instead of copying
   * @param {number|(() => number)} [opts.priority] higher runs first (default 0); equal priorities run in call order.
   *   A function is asked whenever a worker is free, for tasks whose urgency changes while they wait
   * @param {AbortSignal} [opts.signal] abort: a queued task is dropped, a running one has its result ignored;
   *   the promise rejects with an `AbortError`
   * @param {number} [opts.timeout] milliseconds the worker may take to answer this task (default: the pool's
   *   `taskTimeout`); give more to a task that downloads something. Counted from the moment the task is
   *   handed to a worker, not while it waits in the queue. Not applied in inline mode
   * @returns {Promise<any>} the task's return value
   */
  call(name, args, opts) {
    return new Promise((resolve, reject) => {
      if (this._disposed) {
        reject(new Error('worker pool is disposed'));
        return;
      }
      const signal = opts && opts.signal;
      if (signal && signal.aborted) {
        reject(abortError());
        return;
      }
      const job = {
        id: ++this._id,
        seq: this._seq++,
        name,
        args,
        transfer: (opts && opts.transfer) || undefined,
        priority: (opts && opts.priority) || 0,
        timeout: opts && opts.timeout !== undefined ? opts.timeout : this.taskTimeout,
        timer: null,
        resolve,
        reject,
        settled: false,
        slot: null,
        onAbort: null,
        signal,
      };
      if (signal) {
        job.onAbort = () => this._abort(job);
        signal.addEventListener('abort', job.onAbort, { once: true });
      }
      this._queue.push(job);
      this._pump();
    });
  }

  /**
   * Run a task once in every worker (per-worker setup such as caching the city style). Workers spawned later
   * run it before their first task. Resolves when the workers alive now have finished.
   * @param {string} name
   * @param {any} [args] structured-cloneable; kept and re-sent to future workers, so do not mutate it
   * @returns {Promise<any[]>} one result per worker alive now (one element in inline mode)
   */
  broadcast(name, args) {
    this._broadcasts.push({ name, args });
    if (this.inline) return this._runInline(name, args).then((r) => [r]);
    return Promise.all(this._slots.map((slot) => this._post(slot, name, args)));
  }

  /** Counters for the debug overlay. */
  stats() {
    let running = this._inlineRunning;
    for (const s of this._slots) if (s.job) running++;
    return {
      size: this.size,
      alive: this._slots.length,
      queued: this._queue.length,
      running,
      completed: this.completed,
      failed: this.failed,
      timedOut: this.timedOut,
      inline: this.inline,
    };
  }

  /**
   * Time the workers spent per task name since start: `{ [name]: { n, ms, max, avg } }`, milliseconds from the
   * moment a task was handed to a worker to its answer (a worker shares the cores with everything else, so this
   * is wall time). For finding the task that holds the streaming up.
   * @returns {Object<string, {n: number, ms: number, max: number, avg: number}>}
   */
  taskStats() {
    const out = {};
    for (const [name, t] of this._timings) out[name] = { n: t.n, ms: Math.round(t.ms), max: Math.round(t.max), avg: Math.round(t.ms / Math.max(1, t.n)) };
    return out;
  }

  /** Terminate every worker and reject everything that is pending. */
  dispose() {
    this._disposed = true;
    const err = new Error('worker pool is disposed');
    for (const job of this._queue.splice(0)) this._settle(job, false, err);
    for (const job of [...this._jobs.values()]) {
      if (job.timer) clearTimeout(job.timer);
      if (job.oob) job.reject(err);
      else this._settle(job, false, err);
    }
    this._jobs.clear();
    for (const s of this._slots) s.worker.terminate();
    this._slots.length = 0;
  }

  /* ------------------------------------------------------------------------------------------ private */

  _pump() {
    while (this._queue.length > 0) {
      if (this.inline) {
        const job = this._take();
        this._inlineRunning++;
        this._runInline(job.name, job.args).then(
          (r) => {
            this._inlineRunning--;
            this._settle(job, true, r);
          },
          (e) => {
            this._inlineRunning--;
            this._settle(job, false, e);
          },
        );
        continue;
      }
      let slot = this._slots.find((s) => !s.job);
      if (!slot && this._slots.length < this.size) slot = this._addSlot();
      if (!slot || this.inline) {
        if (this.inline) continue; // spawning failed: drain inline
        return;
      }
      const job = this._take();
      slot.job = job;
      job.slot = slot;
      this._jobs.set(job.id, job);
      try {
        slot.worker.postMessage({ id: job.id, name: job.name, args: job.args }, job.transfer || []);
      } catch (err) {
        // DataCloneError and the like: the arguments cannot be sent.
        slot.job = null;
        this._jobs.delete(job.id);
        this._settle(job, false, err);
        continue;
      }
      job.t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (job.timeout > 0 && Number.isFinite(job.timeout)) job.timer = setTimeout(() => this._onTimeout(slot, job), job.timeout);
    }
  }

  /** The worker of `slot` did not answer `job` in time: replace it. */
  _onTimeout(slot, job) {
    job.timer = null;
    if (slot.job !== job) return;
    const k = this._slots.indexOf(slot);
    if (k >= 0) this._slots.splice(k, 1);
    slot.worker.onmessage = null;
    slot.worker.onerror = null;
    slot.worker.terminate();
    this.timedOut++;
    console.error(`[workers] no answer to "${job.name}" after ${Math.round(job.timeout / 100) / 10} s: the worker was restarted`);
    for (const j of [...this._jobs.values()]) {
      if (j.slot !== slot) continue;
      this._jobs.delete(j.id);
      // A broadcast that was still waiting in the dead worker: its replacement runs every broadcast again
      // before its first task, so the caller has nothing to redo.
      if (j.oob) j.resolve(undefined);
      else this._settle(j, false, timeoutError(j.name, job.timeout));
    }
    slot.job = null;
    this._pump();
  }

  /** Remove and return the best queued job: highest priority, then oldest. */
  _take() {
    const q = this._queue;
    let best = 0;
    let top = -Infinity;
    for (let i = 0; i < q.length; i++) {
      const a = q[i];
      const p = typeof a.priority === 'function' ? a.priority() : a.priority;
      if (p > top || (p === top && a.seq < q[best].seq)) {
        best = i;
        top = p;
      }
    }
    return q.splice(best, 1)[0];
  }

  _addSlot() {
    let worker;
    try {
      worker = this._spawn();
    } catch (err) {
      console.warn('[workers] cannot start a worker, running tasks on the main thread:', err);
      this._goInline();
      return null;
    }
    const slot = { worker, job: null, ready: false };
    worker.onmessage = (e) => this._onMessage(slot, e.data);
    worker.onerror = (e) => this._onError(slot, e);
    this._slots.push(slot);
    for (const b of this._broadcasts) this._post(slot, b.name, b.args).catch(() => {});
    return slot;
  }

  /** Post an out-of-band task (broadcast) to one worker. */
  _post(slot, name, args) {
    return new Promise((resolve, reject) => {
      const job = { id: ++this._id, name, args, resolve, reject, settled: false, slot, oob: true };
      this._jobs.set(job.id, job);
      try {
        slot.worker.postMessage({ id: job.id, name, args });
      } catch (err) {
        this._jobs.delete(job.id);
        reject(err);
      }
    });
  }

  _onMessage(slot, msg) {
    if (msg && msg.ready) {
      slot.ready = true;
      return;
    }
    const job = this._jobs.get(msg.id);
    if (!job) return;
    this._jobs.delete(msg.id);
    if (job.timer) {
      clearTimeout(job.timer);
      job.timer = null;
    }
    if (slot.job === job) slot.job = null;
    if (job.t0 !== undefined) {
      const ms = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - job.t0;
      let t = this._timings.get(job.name);
      if (!t) this._timings.set(job.name, (t = { n: 0, ms: 0, max: 0 }));
      t.n++;
      t.ms += ms;
      if (ms > t.max) t.max = ms;
    }
    if (msg.ok) this._settle(job, true, msg.result);
    else this._settle(job, false, reviveError(msg.error, job.name));
    this._pump();
  }

  _onError(slot, event) {
    if (event && typeof event.preventDefault === 'function') event.preventDefault();
    const message = (event && event.message) || 'worker crashed';
    const k = this._slots.indexOf(slot);
    if (k >= 0) this._slots.splice(k, 1);
    slot.worker.terminate();
    const orphans = [...this._jobs.values()].filter((j) => j.slot === slot);
    for (const j of orphans) {
      this._jobs.delete(j.id);
      if (j.timer) {
        clearTimeout(j.timer);
        j.timer = null;
      }
    }
    if (!slot.ready) {
      // The worker script itself did not load: workers are unusable here, run everything inline.
      console.warn(`[workers] worker failed to start (${message}), running tasks on the main thread`);
      this._goInline();
      for (const j of orphans) {
        if (j.oob) {
          this._runInline(j.name, j.args).then(j.resolve, j.reject);
        } else {
          j.slot = null;
          this._queue.push(j);
        }
      }
    } else {
      console.error(`[workers] worker crashed: ${message}`);
      for (const j of orphans) this._settle(j, false, new Error(`worker crashed while running "${j.name}": ${message}`));
    }
    this._pump();
  }

  _goInline() {
    if (this.inline) return;
    this.inline = true;
    for (const s of this._slots) {
      // Workers that already run fine finish their job; no new work is sent to them.
      if (!s.job) s.worker.terminate();
    }
    this._slots = this._slots.filter((s) => s.job);
  }

  async _runInline(name, args) {
    if (!this._inlineRegistry) this._inlineRegistry = import('../workers/registry.js');
    const { resolveTask } = await this._inlineRegistry;
    const fn = await resolveTask(name);
    // Yield first so that a burst of inline tasks does not run inside the caller's stack.
    await new Promise((r) => setTimeout(r, 0));
    return fn(args);
  }

  _abort(job) {
    if (job.settled) return;
    const k = this._queue.indexOf(job);
    if (k >= 0) this._queue.splice(k, 1);
    // A running task cannot be interrupted: its slot stays busy until the worker answers, the answer is dropped.
    this._settle(job, false, abortError());
  }

  _settle(job, ok, value) {
    if (job.settled) return;
    job.settled = true;
    if (job.signal && job.onAbort) job.signal.removeEventListener('abort', job.onAbort);
    if (ok) {
      this.completed++;
      job.resolve(value);
    } else {
      if (!(value && value.name === 'AbortError')) this.failed++;
      job.reject(value instanceof Error ? value : new Error(String(value)));
    }
  }
}
