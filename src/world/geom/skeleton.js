/**
 * Weighted straight skeleton of a polygon with holes, by simulating the shrinking wavefront.
 *
 * Every edge of the polygon moves inwards at its own speed `w` (metres per unit of time). A roof built on the
 * skeleton rises with time, so an edge with speed 1 carries an ordinary slope, a slower edge a steeper one and
 * an edge with speed 0 stays where it is and gets a vertical face above it: a gable end or a firewall.
 * Hipped, gabled, half-hipped, saltbox, mansard, gambrel and barrel roofs on arbitrary footprints all come
 * from this one construction (see roofs.js).
 *
 * The simulation is brute force: after every event the next one is searched among all wavefront vertices and
 * edges. Building footprints have tens of vertices, a few have hundreds, so this is fast enough and far
 * simpler to keep correct than an event queue. It handles the degenerate cases that real footprints are full
 * of (parallel walls collapsing into a ridge, several events at one instant); when it cannot make sense of a
 * polygon it returns null, and the caller must check the result and fall back. `skeletonArea` alone is not a
 * sufficient check: it is a signed sum, so a face that folds over itself cancels out (roofs.js checks the
 * triangles it makes from the faces: `roofDefects`).
 *
 * Two edges on one line that move at different speeds (a firewall next to an eave after the jog between them
 * has closed) cannot share a vertex: the faster one overtakes the slower one, whose face ends there.
 */

const DET_EPS = 1e-6;
const RATE_EPS = 1e-9;
const LEN_EPS = 1e-7;
const SEG_EPS = 1e-6;
const TIME_EPS = 1e-9;
/** A node may leave the bounding box of the polygon by this much (rounding), metres. */
const NODE_SLACK = 1e-3;

/**
 * @typedef {Object} SkeletonEdge
 * @property {number} ring index of the ring
 * @property {number} k index of the edge in its ring (from vertex k to k + 1)
 * @property {number} ax start point
 * @property {number} ay
 * @property {number} dx unit direction
 * @property {number} dy
 * @property {number} nx unit normal pointing into the polygon
 * @property {number} ny
 * @property {number} len
 * @property {number} w speed
 * @property {number} na node index of the start vertex
 * @property {number} nb node index of the end vertex
 */

/**
 * @typedef {Object} Skeleton
 * @property {number[]} x node positions
 * @property {number[]} y
 * @property {number[]} t node times (the wavefront reaches the node at this time; ring vertices have 0)
 * @property {SkeletonEdge[]} edges all edges, ring after ring
 * @property {Array<number[]|null>} faces per edge: the face as a cycle of node indices, starting with the
 *   edge's start and end node; null for a face without area
 * @property {number[][]} caps rings of node indices closing regions the wavefront never swept (only when
 *   every edge around them stands still); outer rings counter-clockwise, holes clockwise
 * @property {number} tmax largest node time
 */

/**
 * @param {ArrayLike<number>[]} rings flat rings without duplicate vertices; outer ring counter-clockwise,
 *   holes clockwise (interior on the left of every directed edge)
 * @param {ArrayLike<number>[]} [weights] per ring, per edge: speed >= 0 (default 1)
 * @returns {Skeleton|null} null when the simulation fails
 */
export function straightSkeleton(rings, weights) {
  /** @type {SkeletonEdge[]} */
  const E = [];
  const X = [];
  const Y = [];
  const Tn = [];
  const addNode = (x, y, t) => {
    X.push(x);
    Y.push(y);
    Tn.push(t);
    return X.length - 1;
  };
  const arcs = []; // a, b, face, face

  let alive = [];
  const newVert = (x, y, t0, el, er, start) => {
    const v = { x, y, t0, vx: 0, vy: 0, el, er, prev: null, next: null, start, alive: true, instant: false, sweep: 0, reflex: false };
    alive.push(v);
    return v;
  };

  function setVelocity(v) {
    const a = E[v.el];
    const b = E[v.er];
    const det = a.nx * b.ny - a.ny * b.nx;
    v.instant = false;
    v.sweep = 0;
    v.reflex = det < -1e-9;
    if (Math.abs(det) > DET_EPS) {
      v.vx = (a.w * b.ny - b.w * a.ny) / det;
      v.vy = (a.nx * b.w - b.nx * a.w) / det;
    } else if (a.nx * b.nx + a.ny * b.ny > 0) {
      // Collinear edges: the vertex travels with them.
      const w = Math.max(a.w, b.w);
      v.vx = a.nx * w;
      v.vy = a.ny * w;
      v.reflex = false;
      if (Math.abs(a.w - b.w) > RATE_EPS) {
        // ... unless one is faster: two parallel lines that move apart have no common point, so no vertex can
        // stay between them. The faster edge overtakes the slower one along its whole length at this instant
        // (`settle` runs the vertex to the far end of the slower edge). Moving the vertex with the faster edge
        // instead would drag the slower edge off its own line, and every later event on it would be wrong.
        v.vx = 0;
        v.vy = 0;
        v.instant = true;
        v.sweep = a.w < b.w ? -1 : 1;
      }
    } else {
      // Edges facing each other on one line: the strip between them has just collapsed.
      v.vx = 0;
      v.vy = 0;
      v.instant = true;
      v.reflex = false;
    }
  }

  for (let r = 0; r < rings.length; r++) {
    const ring = rings[r];
    const n = ring.length >> 1;
    if (n < 3) return null;
    const base = E.length;
    const nodeOf = new Array(n);
    for (let k = 0; k < n; k++) nodeOf[k] = addNode(ring[2 * k], ring[2 * k + 1], 0);
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      const ax = ring[2 * k];
      const ay = ring[2 * k + 1];
      const ex = ring[2 * k1] - ax;
      const ey = ring[2 * k1 + 1] - ay;
      const len = Math.hypot(ex, ey);
      if (!(len > 1e-6)) return null;
      const dx = ex / len;
      const dy = ey / len;
      let w = weights && weights[r] ? weights[r][k] : 1;
      if (!(w >= 0)) w = 1;
      E.push({ ring: r, k, ax, ay, dx, dy, nx: -dy, ny: dx, c: -dy * ax + dx * ay, len, w, na: nodeOf[k], nb: nodeOf[k1] });
    }
    const vs = new Array(n);
    for (let k = 0; k < n; k++) vs[k] = newVert(ring[2 * k], ring[2 * k + 1], 0, base + ((k + n - 1) % n), base + k, nodeOf[k]);
    for (let k = 0; k < n; k++) {
      vs[k].prev = vs[(k + n - 1) % n];
      vs[k].next = vs[(k + 1) % n];
      setVelocity(vs[k]);
      // A spike in the outline, or one straight wall whose two halves move at different speeds: not a polygon
      // this simulation can start from.
      if (vs[k].instant) return null;
    }
  }
  const total = alive.length;

  const arc = (a, b, f0, f1) => {
    if (a !== b && f0 !== f1) arcs.push(a, b, f0, f1);
  };
  const kill = (v) => {
    v.alive = false;
  };

  /** The two last vertices of a loop: their trajectories end and the ridge between them is emitted. */
  function finalize2(w, t) {
    const x = w.next;
    const dw = t - w.t0;
    const dxT = t - x.t0;
    const nw = dw === 0 ? w.start : addNode(w.x + w.vx * dw, w.y + w.vy * dw, t);
    arc(w.start, nw, w.el, w.er);
    const nxn = dxT === 0 ? x.start : addNode(x.x + x.vx * dxT, x.y + x.vy * dxT, t);
    arc(x.start, nxn, x.el, x.er);
    arc(nw, nxn, w.el, w.er);
    kill(w);
    kill(x);
  }

  /** Bring a freshly created vertex into a consistent state: velocity, vanished loops, collapsed strips. */
  function settle(w, t) {
    for (let guard = 0; guard < total + 8; guard++) {
      if (w.next === w) {
        kill(w);
        return true;
      }
      if (w.next.next === w) {
        finalize2(w, t);
        return true;
      }
      setVelocity(w);
      if (!w.instant) return true;
      // The strip between w.el and w.er has zero width now: run along it to the nearer neighbour. Collinear
      // edges of different speeds (`sweep`): run to the far end of the slower one, which the faster one covers.
      const K = w.prev;
      const M = w.next;
      const kx = K.x + K.vx * (t - K.t0);
      const ky = K.y + K.vy * (t - K.t0);
      const mx = M.x + M.vx * (t - M.t0);
      const my = M.y + M.vy * (t - M.t0);
      const dK = Math.hypot(kx - w.x, ky - w.y);
      const dM = Math.hypot(mx - w.x, my - w.y);
      let nv;
      if (w.sweep ? w.sweep > 0 : dM <= dK) {
        const node = addNode(mx, my, t);
        arc(w.start, node, w.el, w.er);
        arc(M.start, node, M.el, M.er);
        nv = newVert(mx, my, t, w.el, M.er, node);
        nv.prev = w.prev;
        nv.next = M.next;
        kill(w);
        kill(M);
      } else {
        const node = addNode(kx, ky, t);
        arc(w.start, node, w.el, w.er);
        arc(K.start, node, K.el, K.er);
        nv = newVert(kx, ky, t, K.el, w.er, node);
        nv.prev = K.prev;
        nv.next = w.next;
        kill(w);
        kill(K);
      }
      nv.prev.next = nv;
      nv.next.prev = nv;
      w = nv;
    }
    return false;
  }

  let T = 0;
  const maxIter = 6 * total + 64;
  for (let iter = 0; ; iter++) {
    if (iter > maxIter) return null;
    // Compact the list of live vertices.
    let m = 0;
    for (let i = 0; i < alive.length; i++) if (alive[i].alive) alive[m++] = alive[i];
    alive.length = m;
    if (m === 0) break;

    // Positions now.
    for (let i = 0; i < m; i++) {
      const v = alive[i];
      v.px = v.x + v.vx * (T - v.t0);
      v.py = v.y + v.vy * (T - v.t0);
    }

    let bestT = Infinity;
    let bestKind = 0; // 1 edge, 2 split
    let bestU = null;
    let bestR = null;
    for (let i = 0; i < m; i++) {
      const u = alive[i];
      const v = u.next;
      const e = E[u.er];
      const L = (v.px - u.px) * e.dx + (v.py - u.py) * e.dy;
      const rate = (v.vx - u.vx) * e.dx + (v.vy - u.vy) * e.dy;
      let t = Infinity;
      if (rate < -RATE_EPS) t = T + (L > 0 ? L : 0) / -rate;
      else if (L < LEN_EPS && rate <= RATE_EPS) t = T;
      if (t < bestT) {
        bestT = t;
        bestKind = 1;
        bestU = u;
      }
    }
    for (let i = 0; i < m; i++) {
      const r = alive[i];
      if (!r.reflex) continue;
      for (let j = 0; j < m; j++) {
        const u = alive[j];
        const v = u.next;
        if (u === r || v === r) continue;
        const e = E[u.er];
        const rate = e.nx * r.vx + e.ny * r.vy - e.w;
        if (!(rate < -RATE_EPS)) continue;
        const s = e.nx * r.px + e.ny * r.py - (e.c + e.w * T);
        if (s < -SEG_EPS) continue;
        const t = T + (s > 0 ? s : 0) / -rate;
        if (t >= bestT - TIME_EPS) continue;
        const dt = t - T;
        const ax = u.px + u.vx * dt;
        const ay = u.py + u.vy * dt;
        const qx = r.px + r.vx * dt;
        const qy = r.py + r.vy * dt;
        const along = (qx - ax) * e.dx + (qy - ay) * e.dy;
        const seg = (v.px + v.vx * dt - ax) * e.dx + (v.py + v.vy * dt - ay) * e.dy;
        if (along < -SEG_EPS || along > seg + SEG_EPS) continue;
        bestT = t;
        bestKind = 2;
        bestU = u;
        bestR = r;
      }
    }
    if (bestKind === 0 || bestT === Infinity) break;
    if (bestT > T) T = bestT;

    if (bestKind === 1) {
      const u = bestU;
      const v = u.next;
      const ux = u.x + u.vx * (T - u.t0);
      const uy = u.y + u.vy * (T - u.t0);
      const vx = v.x + v.vx * (T - v.t0);
      const vy = v.y + v.vy * (T - v.t0);
      const px = (ux + vx) / 2;
      const py = (uy + vy) / 2;
      const node = addNode(px, py, T);
      arc(u.start, node, u.el, u.er);
      arc(v.start, node, v.el, v.er);
      const w = newVert(px, py, T, u.el, v.er, node);
      w.prev = u.prev;
      w.next = v.next;
      kill(u);
      kill(v);
      if (w.prev === v) {
        // u and v were the whole loop
        kill(w);
        continue;
      }
      w.prev.next = w;
      w.next.prev = w;
      if (!settle(w, T)) return null;
    } else {
      const r = bestR;
      const u = bestU;
      const v = u.next;
      const e = u.er;
      const qx = r.x + r.vx * (T - r.t0);
      const qy = r.y + r.vy * (T - r.t0);
      const node = addNode(qx, qy, T);
      arc(r.start, node, r.el, r.er);
      const r1 = newVert(qx, qy, T, r.el, e, node);
      const r2 = newVert(qx, qy, T, e, r.er, node);
      const rp = r.prev;
      const rn = r.next;
      kill(r);
      r1.prev = rp;
      r1.next = v;
      rp.next = r1;
      v.prev = r1;
      r2.prev = u;
      r2.next = rn;
      u.next = r2;
      rn.prev = r2;
      if (!settle(r1, T)) return null;
      if (r2.alive && !settle(r2, T)) return null;
    }
  }

  // Whatever is left stands still (all its edges have speed 0) or was missed: close it with a cap at the
  // current time.
  const caps = [];
  let tmax = 0;
  for (let i = 0; i < Tn.length; i++) if (Tn[i] > tmax) tmax = Tn[i];
  const rest = alive.filter((v) => v.alive);
  if (rest.length > 0) {
    const seen = new Set();
    for (const v0 of rest) {
      if (seen.has(v0)) continue;
      const ring = [];
      let v = v0;
      let guard = 0;
      do {
        seen.add(v);
        const dt = tmax - v.t0;
        const node = dt <= 0 ? v.start : addNode(v.x + v.vx * dt, v.y + v.vy * dt, tmax);
        arc(v.start, node, v.el, v.er);
        v.capNode = node;
        ring.push(node);
        v = v.next;
      } while (v !== v0 && guard++ < total * 4);
      v = v0;
      do {
        arc(v.capNode, v.next.capNode, v.er, -1);
        v = v.next;
      } while (v !== v0);
      if (ring.length >= 3) caps.push(ring);
    }
  }

  // Faces: the arcs next to an edge, plus the edge itself, form one cycle.
  const perFace = new Array(E.length);
  for (let f = 0; f < E.length; f++) perFace[f] = [];
  for (let i = 0; i < arcs.length; i += 4) {
    const f0 = arcs[i + 2];
    const f1 = arcs[i + 3];
    if (f0 >= 0) perFace[f0].push(arcs[i], arcs[i + 1]);
    if (f1 >= 0) perFace[f1].push(arcs[i], arcs[i + 1]);
  }
  const faces = new Array(E.length);
  const adj = new Map();
  for (let f = 0; f < E.length; f++) {
    const segs = perFace[f];
    const e = E[f];
    if (segs.length === 0) {
      faces[f] = null;
      continue;
    }
    adj.clear();
    const link = (a, b) => {
      let l = adj.get(a);
      if (!l) adj.set(a, (l = []));
      l.push(b);
    };
    for (let i = 0; i < segs.length; i += 2) {
      link(segs[i], segs[i + 1]);
      link(segs[i + 1], segs[i]);
    }
    const poly = [e.na, e.nb];
    let prev = e.na;
    let cur = e.nb;
    const limit = segs.length / 2 + 2;
    let ok = false;
    for (let step = 0; step < limit; step++) {
      const l = adj.get(cur);
      if (!l || l.length === 0) break;
      // Take one unused arc that does not go straight back.
      let pick = -1;
      for (let q = 0; q < l.length; q++) {
        if (l[q] !== prev) {
          pick = q;
          break;
        }
      }
      if (pick < 0) pick = 0;
      const next = l[pick];
      l.splice(pick, 1);
      const back = adj.get(next);
      const bi = back ? back.indexOf(cur) : -1;
      if (bi >= 0) back.splice(bi, 1);
      if (next === e.na) {
        ok = true;
        break;
      }
      poly.push(next);
      prev = cur;
      cur = next;
    }
    if (!ok) return null;
    for (const l of adj.values()) if (l.length > 0) return null; // arcs left over: not one cycle
    faces[f] = poly;
  }

  // A straight skeleton lies inside its polygon. A node outside the bounding box of the rings means that the
  // simulation lost track of the wavefront (a vertex between two nearly parallel edges then runs away for
  // kilometres): no skeleton is better than that one.
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < total; i++) {
    if (X[i] < minX) minX = X[i];
    if (X[i] > maxX) maxX = X[i];
    if (Y[i] < minY) minY = Y[i];
    if (Y[i] > maxY) maxY = Y[i];
  }
  const slack = NODE_SLACK + 1e-6 * (maxX - minX + maxY - minY);
  for (let i = total; i < X.length; i++) {
    if (!(X[i] >= minX - slack && X[i] <= maxX + slack && Y[i] >= minY - slack && Y[i] <= maxY + slack && Tn[i] >= 0)) return null;
  }

  return { x: X, y: Y, t: Tn, edges: E, faces, caps, tmax };
}

/**
 * Plan area covered by the faces and caps of a skeleton, for checking it against the polygon area.
 * @param {Skeleton} sk
 */
export function skeletonArea(sk) {
  let area = 0;
  const ringArea = (nodes) => {
    let a = 0;
    for (let i = 0, n = nodes.length, j = n - 1; i < n; j = i++) a += sk.x[nodes[j]] * sk.y[nodes[i]] - sk.x[nodes[i]] * sk.y[nodes[j]];
    return a / 2;
  };
  for (const f of sk.faces) if (f) area += ringArea(f);
  for (const c of sk.caps) area += ringArea(c);
  return area;
}
