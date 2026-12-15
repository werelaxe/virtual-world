/**
 * Growable vertex buffers for the mesh builders (DOM-free).
 *
 * ```js
 * const mb = new MeshBuf({ position: [Float32Array, 3], normal: [Int8Array, 3], color: [Uint8Array, 3] });
 * const v = mb.vertex();            // index of a new vertex
 * mb.a.position[v * 3] = x; ...     // write through `mb.a.<name>` (re-read `mb.a` after every `vertex()`)
 * mb.tri(a, b, c);
 * const out = mb.finish();          // { attributes: { position: Float32Array, ... }, index, count, bounds }
 * ```
 */
export class MeshBuf {
  /** @param {Object<string, [Function, number]>} layout attribute name -> [typed array class, item size] */
  constructor(layout, capacity = 1024) {
    this.layout = layout;
    this.cap = capacity;
    this.count = 0;
    /** Current arrays by attribute name. Replaced when the buffer grows. */
    this.a = {};
    for (const name in layout) this.a[name] = new layout[name][0](capacity * layout[name][1]);
    this.index = new Uint32Array(capacity * 2);
    this.indexCount = 0;
  }

  /** Reserve room for `n` more vertices. */
  reserve(n) {
    if (this.count + n <= this.cap) return;
    let cap = this.cap;
    while (cap < this.count + n) cap *= 2;
    for (const name in this.layout) {
      const [Type, size] = this.layout[name];
      const next = new Type(cap * size);
      next.set(this.a[name].subarray(0, this.count * size));
      this.a[name] = next;
    }
    this.cap = cap;
  }

  /** Add one vertex and return its index. */
  vertex() {
    if (this.count >= this.cap) this.reserve(1);
    return this.count++;
  }

  /** Add `n` vertices and return the index of the first. */
  vertices(n) {
    this.reserve(n);
    const v = this.count;
    this.count += n;
    return v;
  }

  tri(a, b, c) {
    if (this.indexCount + 3 > this.index.length) {
      const next = new Uint32Array(this.index.length * 2);
      next.set(this.index);
      this.index = next;
    }
    const k = this.indexCount;
    this.index[k] = a;
    this.index[k + 1] = b;
    this.index[k + 2] = c;
    this.indexCount = k + 3;
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  /**
   * Trim the buffers.
   * @returns {MeshData|null} null when the mesh is empty
   */
  finish() {
    if (this.indexCount === 0) return null;
    const attributes = {};
    for (const name in this.layout) attributes[name] = this.a[name].slice(0, this.count * this.layout[name][1]);
    const index = this.count < 65536 ? new Uint16Array(this.index.subarray(0, this.indexCount)) : this.index.slice(0, this.indexCount);
    const p = attributes.position;
    const bounds = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    if (p) {
      for (let i = 0; i < p.length; i += 3) {
        for (let k = 0; k < 3; k++) {
          const v = p[i + k];
          if (v < bounds[k]) bounds[k] = v;
          if (v > bounds[k + 3]) bounds[k + 3] = v;
        }
      }
    }
    return { attributes, index, count: this.count, triangles: this.indexCount / 3, bounds };
  }
}

/**
 * @typedef {Object} MeshData
 * @property {Object<string, ArrayBufferView>} attributes typed arrays by attribute name
 * @property {Uint16Array|Uint32Array} index
 * @property {number} count vertices
 * @property {number} triangles
 * @property {number[]} bounds `[minX, minY, minZ, maxX, maxY, maxZ]`
 */
