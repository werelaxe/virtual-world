/**
 * The nearest few of a set: which vehicles stand close enough to the camera for the close-up level (close.js), when
 * there are more of them than that level holds. Allocation-free after construction.
 *
 * ```js
 * const near = new Nearest(16);
 * near.reset(10);                    // keep at most 10 this time
 * near.offer(d2, object, index);     // for every candidate, in any order
 * if (near.has(object, index)) ...   // was it among the nearest?
 * ```
 */
export class Nearest {
  /** @param {number} cap the most it can ever keep */
  constructor(cap) {
    this.cap = cap;
    this.max = cap;
    this.n = 0;
    this.d = new Float64Array(cap);
    this.a = new Array(cap).fill(null);
    this.b = new Int32Array(cap);
  }

  /** Forget everything; keep at most `max` (not more than the capacity) from now on. */
  reset(max) {
    this.max = Math.max(0, Math.min(this.cap, max));
    for (let i = 0; i < this.n; i++) this.a[i] = null;
    this.n = 0;
  }

  /** Offer the pair (a, b) at squared distance d2. */
  offer(d2, a, b) {
    if (this.max === 0) return;
    let i = this.n;
    if (i >= this.max) {
      if (d2 >= this.d[i - 1]) return;
      i--;
    } else this.n++;
    for (; i > 0 && this.d[i - 1] > d2; i--) {
      this.d[i] = this.d[i - 1];
      this.a[i] = this.a[i - 1];
      this.b[i] = this.b[i - 1];
    }
    this.d[i] = d2;
    this.a[i] = a;
    this.b[i] = b;
  }

  /** Is the pair (a, b) among the kept ones? */
  has(a, b) {
    for (let i = 0; i < this.n; i++) if (this.a[i] === a && this.b[i] === b) return true;
    return false;
  }
}
