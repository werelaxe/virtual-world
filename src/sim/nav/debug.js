/**
 * Debug overlay of the navigation runtime (setting `nav.debug`): coloured lines over the streets around the
 * camera, for the agents who build traffic, transit and pedestrians on top of it.
 *
 * | colour | what |
 * |---|---|
 * | white / grey | centre line of a drivable edge (grey: private or gated) |
 * | cyan / orange | lane centre lines, forward (a -> b) / backward, with a chevron pointing in the direction of travel |
 * | pink | a kerbside bus lane (`DE.BUS_LANE`) |
 * | yellow | connection curves across junctions (lane to lane) |
 * | white tick | end of the lanes before a junction (`laneEnd`) |
 * | violet | kerbside parking strips |
 * | green | walking lines: footways and paths (centre) and pavements beside streets; light green: crossings |
 * | red | tram tracks; brown: railway; blue: waterways |
 * | post in signal colour | every signal-controlled approach, at its stop line; a small cross for pedestrian lights |
 * | magenta | the route given to `showRoute` / `showWalkRoute` |
 */
import { BufferGeometry, BufferAttribute, LineSegments, LineBasicMaterial, DynamicDrawUsage, Group } from 'three';
import { EDGE, DE, LIGHT, WALK } from './const.js';
import { wdDe, wdSide, wdEdge } from './walk.js';

class LineBuf {
  constructor(name, capacity) {
    this.cap = capacity;
    this.pos = new Float32Array(capacity * 3);
    this.col = new Float32Array(capacity * 3);
    this.n = 0;
    this.geometry = new BufferGeometry();
    this._attrs();
    this.material = new LineBasicMaterial({ vertexColors: true, toneMapped: false, fog: false });
    this.object = new LineSegments(this.geometry, this.material);
    this.object.name = name;
    this.object.frustumCulled = false;
    this.object.renderOrder = 50;
  }

  _attrs() {
    const p = new BufferAttribute(this.pos, 3);
    const c = new BufferAttribute(this.col, 3);
    p.setUsage(DynamicDrawUsage);
    c.setUsage(DynamicDrawUsage);
    this.geometry.setAttribute('position', p);
    this.geometry.setAttribute('color', c);
  }

  reset() {
    this.n = 0;
  }

  seg(x0, y0, z0, x1, y1, z1, r, g, b) {
    if (this.n + 2 > this.cap) {
      const cap = this.cap * 2;
      const pos = new Float32Array(cap * 3);
      const col = new Float32Array(cap * 3);
      pos.set(this.pos);
      col.set(this.col);
      this.pos = pos;
      this.col = col;
      this.cap = cap;
      this.geometry.dispose();
      this._attrs();
    }
    const i = this.n * 3;
    const p = this.pos;
    const c = this.col;
    p[i] = x0;
    p[i + 1] = y0;
    p[i + 2] = z0;
    p[i + 3] = x1;
    p[i + 4] = y1;
    p[i + 5] = z1;
    c[i] = c[i + 3] = r;
    c[i + 1] = c[i + 4] = g;
    c[i + 2] = c[i + 5] = b;
    this.n += 2;
  }

  commit() {
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
    this.geometry.setDrawRange(0, this.n);
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}

const LIFT = 0.3;
const _pts = new Float32Array(3 * 4096);
const _edges = new Int32Array(8192);
const _s = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };
const _s2 = { x: 0, y: 0, z: 0, hx: 0, hz: 1, slope: 0 };

export class NavDebug {
  /**
   * @param {import('../../core/engine.js').Ctx} ctx
   * @param {Object} nav `ctx.world.nav`
   */
  constructor(ctx, nav) {
    this.ctx = ctx;
    this.nav = nav;
    this.group = new Group();
    this.group.name = 'nav-debug';
    this.group.visible = false;
    this.group.matrixAutoUpdate = false;
    ctx.scene.add(this.group);
    this.lines = new LineBuf('nav-debug-lines', 65536);
    this.lights = new LineBuf('nav-debug-signals', 2048);
    this.routeLines = new LineBuf('nav-debug-route', 4096);
    this.group.add(this.lines.object, this.lights.object, this.routeLines.object);
    this.enabled = false;
    this._cx = Infinity;
    this._cz = Infinity;
    this._ox = 0;
    this._oz = 0;
    this._radius = 0;
    this._show = '';
    this._heights = -1;
    this._signals = []; // flat: x, y, z, de, kind (0 vehicle, 1 pedestrian)
    this._conn = null;
    this._route = null;
    /** Segments drawn by the last rebuild. */
    this.segments = 0;
  }

  /** Switch the overlay on or off. */
  setEnabled(on) {
    this.enabled = !!on;
    this.group.visible = this.enabled;
    if (this.enabled) this._cx = Infinity;
  }

  /**
   * Draw a vehicle route (magenta) until the next call; null removes it.
   * @param {import('./route.js').NavPath|null} path
   * @param {import('./graph.js').NavGraph} [graph] default: the street graph
   */
  showRoute(path, graph) {
    this._route = path ? { kind: 'drive', des: path.des.slice(0, path.count), graph: graph || this.nav.streets } : null;
    this._drawRoute();
  }

  /**
   * Draw a pedestrian route (magenta) until the next call; null removes it.
   * @param {import('./route.js').NavPath|null} path
   */
  showWalkRoute(path) {
    this._route = path ? { kind: 'walk', des: path.des.slice(0, path.count), via: path.via.slice(0, path.count) } : null;
    this._drawRoute();
  }

  /** Per frame: rebuild when the camera has moved on, refresh the signal colours. */
  update() {
    if (!this.enabled) return;
    const cam = this.ctx.camera.position;
    const radius = this.ctx.settings.get('nav.debugDistance') || 150;
    const show = this.ctx.settings.get('nav.debugShow') || 'all';
    const hv = this.nav.heights.version;
    const moved = Math.hypot(cam.x - this._cx, cam.z - this._cz);
    if (moved > radius * 0.25 || radius !== this._radius || show !== this._show || hv !== this._heights) {
      this._rebuild(cam.x, cam.z, radius, show);
      this._heights = hv;
    }
    this._drawSignals();
  }

  dispose() {
    this.ctx.scene.remove(this.group);
    this.lines.dispose();
    this.lights.dispose();
    this.routeLines.dispose();
  }

  /* ------------------------------------------------------------------------------------------- private */

  _poly(buf, graph, de, offset, mode, r, g, b, step) {
    const n = graph.polyline(de, offset, _pts, mode, step);
    const ox = this._ox;
    const oz = this._oz;
    for (let i = 0; i + 1 < n; i++) {
      buf.seg(
        _pts[i * 3] - ox,
        _pts[i * 3 + 1] + LIFT,
        _pts[i * 3 + 2] - oz,
        _pts[i * 3 + 3] - ox,
        _pts[i * 3 + 4] + LIFT,
        _pts[i * 3 + 5] - oz,
        r,
        g,
        b,
      );
    }
  }

  _rebuild(cx, cz, radius, show) {
    const nav = this.nav;
    const L = this.lines;
    L.reset();
    this._cx = cx;
    this._cz = cz;
    this._radius = radius;
    this._show = show;
    this._ox = Math.round(cx);
    this._oz = Math.round(cz);
    this.group.position.set(this._ox, 0, this._oz);
    this.group.updateMatrix();
    this._signals.length = 0;
    const ox = this._ox;
    const oz = this._oz;
    const roads = show === 'all' || show === 'roads';
    const walks = show === 'all' || show === 'walk';
    const g = nav.streets;
    const sig = nav.signals;
    if (!this._conn) this._conn = nav.createConnection();
    const conn = this._conn;
    const n = g.edgesInRadius(cx, cz, radius, _edges, 0);
    for (let k = 0; k < n; k++) {
      const e = _edges[k];
      const f = g.edgeFlags[e];
      const br = g.edgeBridge[e];
      const step = br ? 5 : 0;
      const drive = ((g.deFlags[2 * e] | g.deFlags[2 * e + 1]) & DE.DRIVE) !== 0;
      if (drive && roads) {
        const priv = f & (EDGE.PRIVATE | EDGE.GATED);
        if (priv) this._poly(L, g, 2 * e, 0, 1, 0.35, 0.3, 0.3, step);
        else this._poly(L, g, 2 * e, 0, 1, 0.85, 0.85, 0.85, step);
        for (let dir = 0; dir < 2; dir++) {
          const de = 2 * e + dir;
          const lanes = g.deLanes[de];
          if (!lanes) continue;
          const s0 = g.laneStart(de);
          const s1 = g.laneEnd(de);
          const bus = g.busLane(de) ? lanes - 1 : -1;
          for (let lane = 0; lane < lanes; lane++) {
            const off = g.laneOffset(de, lane);
            const r = lane === bus ? 1.0 : dir ? 1.0 : 0.1;
            const gg = lane === bus ? 0.4 : dir ? 0.55 : 0.85;
            const b = lane === bus ? 0.75 : dir ? 0.1 : 1.0;
            // the lane between the two junction areas
            const parts = Math.max(1, Math.min(60, Math.ceil((s1 - s0) / (br ? 5 : 12))));
            g.sample(de, s0, off, _s, 1);
            for (let q = 1; q <= parts; q++) {
              g.sample(de, s0 + ((s1 - s0) * q) / parts, off, _s2, 1);
              L.seg(_s.x - ox, _s.y + LIFT, _s.z - oz, _s2.x - ox, _s2.y + LIFT, _s2.z - oz, r, gg, b);
              _s.x = _s2.x;
              _s.y = _s2.y;
              _s.z = _s2.z;
            }
            // chevron in the direction of travel, and a tick at the end of the lane
            if (s1 - s0 > 6) {
              g.sample(de, (s0 + s1) * 0.5, off, _s, 1);
              const rx = -_s.hz;
              const rz = _s.hx;
              for (let side = -1; side <= 1; side += 2) {
                L.seg(
                  _s.x - ox,
                  _s.y + LIFT,
                  _s.z - oz,
                  _s.x - _s.hx * 1.2 + rx * 0.6 * side - ox,
                  _s.y + LIFT,
                  _s.z - _s.hz * 1.2 + rz * 0.6 * side - oz,
                  r,
                  gg,
                  b,
                );
              }
            }
            g.sample(de, s1, off, _s, 1);
            L.seg(_s.x + _s.hz * 0.9 - ox, _s.y + LIFT, _s.z - _s.hx * 0.9 - oz, _s.x - _s.hz * 0.9 - ox, _s.y + LIFT, _s.z + _s.hx * 0.9 - oz, 1, 1, 1);
          }
          // connections to every edge that leaves the end node
          const node = g.endNode(de);
          if (Math.hypot(g.nodeX[node] - cx, g.nodeZ[node] - cz) < radius * 0.7) {
            for (let p = g.nodeAdj0[node]; p < g.nodeAdj0[node + 1]; p++) {
              const o = g.adj[p];
              if (o === (de ^ 1) || !g.deLanes[o]) continue;
              const mask = g.lanesToward(de, o);
              for (let lane = 0; lane < lanes; lane++) {
                if (!(mask & (1 << lane))) continue;
                g.connectLanes(de, lane, o, g.laneInto(de, lane, o), conn);
                if (conn.length < 0.5) continue;
                const parts = Math.max(2, Math.min(10, Math.ceil(conn.length / 2.5)));
                g.sampleConnection(conn, 0, _s);
                for (let q = 1; q <= parts; q++) {
                  g.sampleConnection(conn, (conn.length * q) / parts, _s2);
                  L.seg(_s.x - ox, _s.y + LIFT, _s.z - oz, _s2.x - ox, _s2.y + LIFT, _s2.z - oz, 1, 0.9, 0.1);
                  _s.x = _s2.x;
                  _s.y = _s2.y;
                  _s.z = _s2.z;
                }
              }
            }
          }
          // lights
          if (sig && sig.controls(de)) {
            g.sample(de, g.stopS(de), g.laneOffset(de, lanes - 1) + g.laneWidth(de) * 0.5 + 0.4, _s, 1);
            this._signals.push(_s.x, _s.y, _s.z, de, 0);
          }
          if (sig && walks && sig.data.deLeg[de] !== 255) {
            g.sample(de, g.laneEnd(de), 0, _s, 1);
            this._signals.push(_s.x, _s.y, _s.z, de, 1);
          }
        }
        if (g.edgeParkL[e] > 0) this._poly(L, g, 2 * e, -g.edgeParkL[e], 1, 0.6, 0.3, 0.9, step);
        if (g.edgeParkR[e] > 0) this._poly(L, g, 2 * e, g.edgeParkR[e], 1, 0.6, 0.3, 0.9, step);
      }
      if (walks) {
        if (f & EDGE.WALK && !drive) {
          if (f & EDGE.CROSSING) this._poly(L, g, 2 * e, 0, 2, 0.75, 1.0, 0.45, step);
          else this._poly(L, g, 2 * e, 0, 2, 0.15, 0.8, 0.25, step);
        }
        if (g.edgeSl[e] > 0) this._poly(L, g, 2 * e, -g.edgeSl[e], 2, 0.2, 1.0, 0.3, step);
        if (g.edgeSr[e] > 0) this._poly(L, g, 2 * e, g.edgeSr[e], 2, 0.2, 1.0, 0.3, step);
      }
    }
    if (roads) {
      const others = [
        [nav.tram, 0.95, 0.15, 0.15],
        [nav.rail, 0.55, 0.35, 0.2],
        [nav.water, 0.2, 0.45, 1.0],
      ];
      for (const [graph, r, gg, b] of others) {
        if (!graph || !graph.edgeCount) continue;
        const m = graph.edgesInRadius(cx, cz, radius, _edges, 0);
        for (let k = 0; k < m; k++) {
          const e = _edges[k];
          const off = graph.kind === 'water' ? graph.deLane0[2 * e] : 0;
          this._poly(L, graph, 2 * e, off, graph.kind === 'water' ? 0 : 1, r, gg, b, graph.edgeBridge[e] ? 5 : 0);
          if (graph.kind === 'water') this._poly(L, graph, 2 * e + 1, off, 0, r * 0.6, gg, b * 0.8, 0);
        }
      }
    }
    L.commit();
    this.segments = L.n / 2;
    this._drawRoute();
  }

  _drawSignals() {
    const B = this.lights;
    B.reset();
    const sig = this.nav.signals;
    const list = this._signals;
    const ox = this._ox;
    const oz = this._oz;
    for (let i = 0; i < list.length; i += 5) {
      const x = list[i] - ox;
      const y = list[i + 1];
      const z = list[i + 2] - oz;
      const de = list[i + 3];
      if (list[i + 4] === 0) {
        const st = sig.vehicle(de);
        const r = st === LIGHT.GREEN ? 0.05 : 1;
        const g = st === LIGHT.GREEN ? 1 : st === LIGHT.AMBER || st === LIGHT.RED_AMBER ? 0.7 : 0.05;
        B.seg(x, y, z, x, y + 3.2, z, r, g, 0.05);
        B.seg(x - 0.4, y + 3.2, z, x + 0.4, y + 3.2, z, r, g, 0.05);
        B.seg(x, y + 3.2, z - 0.4, x, y + 3.2, z + 0.4, r, g, 0.05);
      } else {
        const st = sig.pedestrian(de);
        const r = st === WALK.GO ? 0.1 : 1;
        const g = st === WALK.GO ? 1 : st === WALK.FLASH ? 0.8 : 0.1;
        B.seg(x - 0.5, y + 1.2, z - 0.5, x + 0.5, y + 1.2, z + 0.5, r, g, 0.6);
        B.seg(x - 0.5, y + 1.2, z + 0.5, x + 0.5, y + 1.2, z - 0.5, r, g, 0.6);
      }
    }
    B.commit();
  }

  _drawRoute() {
    const B = this.routeLines;
    B.reset();
    const route = this._route;
    if (route && this.enabled) {
      const ox = this._ox;
      const oz = this._oz;
      const up = LIFT + 0.6;
      let px = 0;
      let py = 0;
      let pz = 0;
      let have = false;
      const push = (x, y, z) => {
        if (have) {
          B.seg(px - ox, py + up, pz - oz, x - ox, y + up, z - oz, 1, 0.1, 0.9);
          B.seg(px - ox, py + up + 0.25, pz - oz, x - ox, y + up + 0.25, z - oz, 1, 0.1, 0.9);
        }
        px = x;
        py = y;
        pz = z;
        have = true;
      };
      if (route.kind === 'drive') {
        const g = route.graph;
        const conn = this._conn || (this._conn = this.nav.createConnection());
        let lane = 0;
        for (let i = 0; i < route.des.length; i++) {
          const de = route.des[i];
          if (i === 0) lane = Math.max(0, g.deLanes[de] - 1);
          const off = g.laneOffset(de, Math.min(lane, Math.max(0, g.deLanes[de] - 1)));
          const s0 = g.laneStart(de);
          const s1 = g.laneEnd(de);
          const parts = Math.max(1, Math.ceil((s1 - s0) / 6));
          for (let q = 0; q <= parts; q++) {
            g.sample(de, s0 + ((s1 - s0) * q) / parts, off, _s, 1);
            push(_s.x, _s.y, _s.z);
          }
          if (i + 1 < route.des.length) {
            const o = route.des[i + 1];
            const next = g.laneInto(de, Math.min(lane, Math.max(0, g.deLanes[de] - 1)), o);
            g.connectLanes(de, Math.min(lane, Math.max(0, g.deLanes[de] - 1)), o, next, conn);
            for (let q = 1; q < 8; q++) {
              g.sampleConnection(conn, (conn.length * q) / 8, _s);
              push(_s.x, _s.y, _s.z);
            }
            lane = next;
          }
        }
      } else {
        const walk = this.nav.walk;
        const g = this.nav.streets;
        const step = this._step || (this._step = this.nav.createWalkStep());
        let from = 0;
        for (let i = 0; i < route.des.length; i++) {
          const wd = route.des[i];
          const len = walk.length(wd);
          let to = len;
          const hop = i + 1 < route.des.length && route.via[i + 1];
          if (i + 1 < route.des.length && !hop) {
            walk.step(wd, route.des[i + 1], step);
            to = step.sEnd;
          }
          if (route.via[i]) from = 0;
          const de = wdDe(wd);
          const off = walk.offset(wd);
          const parts = Math.max(1, Math.ceil(Math.max(0, to - from) / 5));
          for (let q = 0; q <= parts; q++) {
            g.sample(de, from + ((to - from) * q) / parts, off, _s, 2);
            push(_s.x, _s.y, _s.z);
          }
          if (i + 1 < route.des.length && !hop) {
            push(step.x0, step.y0, step.z0);
            push(step.x1, step.y1, step.z1);
            from = step.sStart;
          } else from = 0;
        }
      }
    }
    B.commit();
  }
}

// kept for tree shaking clarity: the helpers below are used by the overlay only through `walk`
export const _debugUses = [wdSide, wdEdge];
