/**
 * Frame-budgeted task queue (`ctx.scheduler`).
 *
 * Use it to spread main-thread work that cannot go to a worker (creating geometries and textures, adding
 * meshes to the scene, GPU uploads) over several frames instead of stalling one frame.
 * The engine calls `tick()` once per frame after the systems were updated.
 *
 * ```js
 * // one job per mesh; nearest tiles first
 * ctx.scheduler.add(() => scene.add(buildMesh(data)), { priority: -distance, label: 'tile ' + key });
 *
 * // a long job split into steps: a generator yields between steps
 * ctx.scheduler.add(function* () { for (const part of parts) { upload(part); yield; } });
 *
 * // when the result is needed
 * const mesh = await ctx.scheduler.run(() => buildMesh(data));
 * ```
 * Pending jobs count as "busy": screenshots wait until the queue is empty.
 */

/**
 * @typedef {Object} SchedulerJob
 * @property {() => void} cancel remove the job if it has not finished; its `run()` promise rejects with AbortError
 * @property {boolean} done
 */

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class Scheduler {
  /**
   * @param {Object} [opts]
   * @param {number} [opts.budgetMs] time budget per frame in milliseconds (default 4)
   */
  constructor(opts = {}) {
    /** Time budget per `tick`, milliseconds. At least one job step runs per tick regardless. */
    this.budgetMs = opts.budgetMs !== undefined ? opts.budgetMs : 4;
    this._queue = [];
    this._seq = 0;
    this._dirty = false;
    /** Milliseconds used by the last tick. */
    this.lastMs = 0;
    /** Jobs finished since start. */
    this.completed = 0;
  }

  /** Number of jobs that have not finished. */
  get pending() {
    return this._queue.length;
  }

  /**
   * Queue a job. `fn` may be a plain function (runs once) or a generator function (runs one step per slot,
   * until it returns). Errors are caught and reported; they never break the frame loop.
   * @param {Function} fn
   * @param {Object} [opts]
   * @param {number} [opts.priority] higher runs first (default 0); equal priorities run in insertion order
   * @param {string} [opts.label] for error reports
   * @returns {SchedulerJob}
   */
  add(fn, opts) {
    const job = {
      fn,
      iter: null,
      priority: (opts && opts.priority) || 0,
      label: (opts && opts.label) || '',
      seq: this._seq++,
      done: false,
      resolve: null,
      reject: null,
      cancel: () => this._cancel(job),
    };
    this._queue.push(job);
    this._dirty = true;
    return job;
  }

  /**
   * Queue a job and get a promise for its return value (for a generator: the value it returns).
   * The promise rejects when the job throws or is cancelled.
   * @param {Function} fn
   * @param {{priority?: number, label?: string, signal?: AbortSignal}} [opts]
   * @returns {Promise<any>}
   */
  run(fn, opts) {
    return new Promise((resolve, reject) => {
      const job = this.add(fn, opts);
      job.resolve = resolve;
      job.reject = reject;
      const signal = opts && opts.signal;
      if (signal) {
        if (signal.aborted) job.cancel();
        else signal.addEventListener('abort', job.cancel, { once: true });
      }
    });
  }

  /**
   * Run queued jobs until the budget is used up. Called by the engine once per frame.
   * @param {number} [budgetMs] overrides `this.budgetMs` for this call
   * @returns {number} jobs still pending
   */
  tick(budgetMs = this.budgetMs) {
    const q = this._queue;
    if (q.length === 0) {
      this.lastMs = 0;
      return 0;
    }
    const t0 = now();
    let first = true;
    while (q.length > 0) {
      if (!first && now() - t0 >= budgetMs) break;
      first = false;
      if (this._dirty) {
        // Highest priority at the END of the array, so the next job is always popped / peeked there.
        q.sort((a, b) => a.priority - b.priority || b.seq - a.seq);
        this._dirty = false;
      }
      const job = q[q.length - 1];
      let finished = true;
      let value;
      let error = null;
      try {
        if (job.iter) {
          const r = job.iter.next();
          finished = !!r.done;
          value = r.value;
        } else {
          const r = job.fn();
          if (r && typeof r.next === 'function' && typeof r[Symbol.iterator] === 'function') {
            job.iter = r;
            const s = r.next();
            finished = !!s.done;
            value = s.value;
          } else {
            value = r;
          }
        }
      } catch (err) {
        error = err instanceof Error ? err : new Error(String(err));
      }
      if (finished || error) {
        // The job may have added new jobs (queue re-sorted next round): remove it by identity.
        const k = q.lastIndexOf(job);
        if (k >= 0) q.splice(k, 1);
        job.done = true;
        this.completed++;
        if (error) {
          if (job.reject) job.reject(error);
          else console.error(`[scheduler] job${job.label ? ' "' + job.label + '"' : ''} threw`, error);
        } else if (job.resolve) {
          job.resolve(value);
        }
      }
    }
    this.lastMs = now() - t0;
    return q.length;
  }

  /**
   * Run everything that is queued right now, ignoring the budget (teleports, screenshots, tests).
   * Jobs added while flushing run too. A guard stops after `maxSteps` steps.
   * @param {number} [maxSteps]
   */
  flush(maxSteps = 1e6) {
    let steps = 0;
    while (this._queue.length > 0 && steps++ < maxSteps) this.tick(0);
  }

  /** Cancel every pending job. */
  clear() {
    for (const job of this._queue.slice()) this._cancel(job);
  }

  _cancel(job) {
    if (job.done) return;
    const k = this._queue.indexOf(job);
    if (k >= 0) this._queue.splice(k, 1);
    job.done = true;
    if (job.iter && typeof job.iter.return === 'function') {
      try {
        job.iter.return();
      } catch {
        // ignore errors from generator cleanup
      }
    }
    if (job.reject) {
      const err = new Error('scheduler job cancelled');
      err.name = 'AbortError';
      job.reject(err);
    }
  }
}
