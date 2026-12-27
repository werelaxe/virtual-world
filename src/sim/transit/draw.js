/**
 * A transit vehicle as the renderer sees it (`TransitVehicle`: model, livery, trail, pose, boards, doors,
 * lights, poles, the people at its doors) and `drawVehicle`, which writes it into the section and part
 * batches (render.js). Used by the service simulation (sim.js) and the inspection line-up (transit.js).
 */
import { theCity } from "../../cities/index.js";
import {
  MODELS,
  PART,
  WIRE,
  modelInfo,
  pickLivery,
  hexToLinear,
  routeLamps,
} from "./catalog.js";
import {
  Trail,
  VehiclePose,
  placeVehicle,
  sectionToWorld,
  poleTips,
} from "./trail.js";
import { PANTO_HEIGHT } from "./build.js";
import { TLIGHTS } from "./render.js";
import { mulberry32 } from "../../core/rng.js";

const COATS = [
  0x1b1b1e, 0x23283a, 0x3a3a3c, 0x4a3426, 0x2e3a2a, 0x6b5a48, 0x7a1f26,
  0x2c4a6e, 0x8a8478, 0x1e2a44, 0x5a2e3a, 0xb8a890,
];
const TROUSERS = [0x15161a, 0x1d2233, 0x2a2a2e, 0x34302a, 0x3a4458];
const COAT_LIN = COATS.map((h) => hexToLinear(h, new Float32Array(3)));
const TROUSER_LIN = TROUSERS.map((h) => hexToLinear(h, new Float32Array(3)));

/** A person drawn by the vehicle (boarding, alighting): world position, facing (yaw), walk phase and stride. */
export class DoorPerson {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = 0;
    this.phase = 0;
    this.stride = 0;
    this.seed = 0;
    this.active = false;
  }
}

export class TransitVehicle {
  /**
   * @param {number} modelIndex index into MODELS
   * @param {number} seed integer
   */
  constructor(modelIndex, seed) {
    this.mi = modelIndex;
    this.def = MODELS[modelIndex];
    this.info = modelInfo(this.def);
    this.pose = new VehiclePose(this.info);
    this.trail = new Trail(Math.ceil((this.info.length + 16) / 0.4) + 8, 0.4);
    const rnd = mulberry32(seed >>> 0);
    const lv = pickLivery(this.def, rnd);
    this.livery = lv.livery;
    this.c1 = hexToLinear(lv.c1, new Float32Array(3));
    this.c2 = hexToLinear(lv.c2, new Float32Array(3));
    this.seed = rnd();
    this.whiteLed = rnd() < (this.def.retro ? 0 : theCity().transit.whiteBoards);
    /** people aboard, 0..1 */
    this.load = 0.4;
    /** door opening 0..1 */
    this.door = 0;
    /** TLIGHTS bits other than WHITE_LED */
    this.lights = 0;
    /** board atlas cell, -1 none */
    this.cell = -1;
    this.cellKey = "";
    /** route lamps (trams): 0 none, else 1 + left + 5 * right */
    this.lamps = 0;
    /** wheel turn, radians */
    this.spin = 0;
    /** wire-line pole tips: middle point and whether the poles are up */
    this.tip = new Float64Array(4);
    /** world position of the contact wire's height */
    this.wireY = WIRE.height;
    /** @type {DoorPerson[]} */
    this.people = [];
    /** @type {DoorPerson[]|null} people inside, drawn while the player rides */
    this.inner = null;
    /** bounding sphere for culling */
    this.cx = 0;
    this.cy = 0;
    this.cz = 0;
    this.radius = this.info.length / 2 + 2;
  }

  /** Route lamps of a tram route number. */
  setRouteLamps(ref) {
    if (this.def.mode !== "tram" || !theCity().transit.routeLamps) {
      this.lamps = 0;
      return;
    }
    const [l, r] = routeLamps(ref);
    this.lamps = 1 + l + 5 * r;
  }

  /** Recompute the pose from the trail (call after moving the trail head) and the bounding sphere. */
  place() {
    placeVehicle(this.trail, this.info, this.pose);
    const p = this.pose;
    const n = p.n;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = 0; i < n; i++) {
      x += p.sx[i];
      y += p.sy[i];
      z += p.sz[i];
    }
    this.cx = x / n;
    this.cy = y / n + 1.6;
    this.cz = z / n;
  }
}

const _w = new Float64Array(3);
const _w2 = new Float64Array(3);

/**
 * The trolley pole tips for this frame (trolleybuses): on the wire line if it is in reach, else folded.
 * @param {TransitVehicle} v
 */
export function updatePoles(v) {
  const m = v.def;
  if (m.mode !== "trolleybus") return;
  const si = m.sections.findIndex((s) => s.pole !== undefined);
  if (si < 0) return;
  const s = m.sections[si];
  const lz = s.pole - s.L / 2;
  sectionToWorld(v.pose, si, 0, m.H + 0.5, lz, _w);
  // arc distance of the base behind the trail front: from the section's front reference
  const sec = v.info.sections[si];
  const baseBack = v.pose.backA[si] + (lz - sec.refA);
  poleTips(
    v.trail,
    baseBack,
    _w[0],
    _w[1],
    _w[2],
    v.wireY,
    WIRE.poleLength,
    WIRE.maxSide,
    v.tip,
  );
}

/**
 * Write a vehicle into the batches.
 * @param {import('./render.js').TransitBatch} S
 * @param {import('./render.js').PartBatch} P
 * @param {TransitVehicle} v
 * @param {number} lod section level 0..2
 * @param {number} plod part level 0..1, or -1 for no parts
 */
export function drawVehicle(S, P, v, lod, plod) {
  const pose = v.pose;
  const m = v.def;
  const secs = v.info.sections;
  const bits = v.lights | (v.whiteLed ? TLIGHTS.WHITE_LED : 0);
  for (let i = 0; i < secs.length; i++) {
    const k = S.place(
      lod,
      pose.sx[i],
      pose.sy[i],
      pose.sz[i],
      pose.yaw[i],
      pose.pitch[i],
    );
    if (k < 0) return false;
    S.set(lod, k, 0, secs[i].type, v.livery, v.seed, v.load);
    S.set(lod, k, 1, v.c1[0], v.c1[1], v.c1[2], v.door);
    S.set(lod, k, 2, v.c2[0], v.c2[1], v.c2[2], bits);
    S.set(lod, k, 3, v.cell, v.lamps, v.spin, v.glassR || 0);
  }
  if (plod < 0) return true;
  // bellows
  const tram = m.mode === "tram";
  for (let j = 0; j < v.info.joints.length; j++) {
    const k = P.place(
      plod,
      pose.jx[j],
      pose.jy[j],
      pose.jz[j],
      pose.jyaw[j],
      0.5 * (pose.pitch[j] + pose.pitch[j + 1]),
    );
    if (k < 0) break;
    P.set(
      plod,
      k,
      0,
      tram ? PART.BELLOWS : PART.BELLOWS_LOW,
      v.livery,
      v.seed,
      0,
    );
    P.set(plod, k, 1, v.c1[0], v.c1[1], v.c1[2], 0);
    P.set(plod, k, 2, v.c2[0], v.c2[1], v.c2[2], 0);
    P.set(plod, k, 3, 0, 0, 0, pose.jbend[j]);
  }
  if (tram) {
    // bogies on the rails
    for (let b = 0; b < v.info.bogies.length; b++) {
      const k = P.place(
        plod,
        pose.bx[b],
        pose.by[b],
        pose.bz[b],
        pose.byaw[b],
        0,
      );
      if (k < 0) break;
      P.set(plod, k, 0, PART.BOGIE, 0, v.seed, 0);
      P.set(plod, k, 1, 0, 0, 0, 0);
      P.set(plod, k, 2, 0, 0, 0, 0);
      P.set(plod, k, 3, 0, 0, v.spin * (m.rw / 0.33), 0);
    }
    // pantographs pressed up to the wire
    for (let i = 0; i < m.sections.length; i++) {
      if (!m.sections[i].panto) continue;
      sectionToWorld(pose, i, 0, m.H + 0.2, 0, _w);
      const sy = Math.max(
        0.3,
        Math.min(1.4, (pose.sy[i] + v.wireY - _w[1]) / PANTO_HEIGHT),
      );
      const k = P.place(
        plod,
        _w[0],
        _w[1],
        _w[2],
        pose.yaw[i],
        pose.pitch[i],
        sy,
      );
      if (k < 0) break;
      P.set(
        plod,
        k,
        0,
        m.retro || m.floor > 0.5 ? PART.PANTO_DIAMOND : PART.PANTO,
        0,
        v.seed,
        0,
      );
      P.set(plod, k, 1, 0, 0, 0, 0);
      P.set(plod, k, 2, 0, 0, 0, 0);
      P.set(plod, k, 3, 0, 0, 0, 0);
    }
  } else if (m.mode === "trolleybus") {
    const si = m.sections.findIndex((s) => s.pole !== undefined);
    if (si >= 0) {
      const s = m.sections[si];
      const lz = s.pole - s.L / 2;
      const yaw = pose.yaw[si];
      // vehicle right (local +x) in world
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      sectionToWorld(pose, si, 0, m.H + 0.5, lz, _w);
      const up = v.tip[3] > 0.5;
      for (const side of [-1, 1]) {
        const bx = _w[0] + rx * side * (WIRE.baseSpacing / 2);
        const bz = _w[2] + rz * side * (WIRE.baseSpacing / 2);
        let dx;
        let dy;
        let dz;
        if (up) {
          // tips 0.52 apart across the wire line
          const tx = v.tip[0] + rx * side * (WIRE.tipSpacing / 2);
          const tz = v.tip[2] + rz * side * (WIRE.tipSpacing / 2);
          dx = tx - bx;
          dy = v.tip[1] - _w[1];
          dz = tz - bz;
        } else {
          // folded flat on the roof, tips trailing past the rear onto the hooks
          sectionToWorld(pose, si, 0, m.H + 0.62, lz + 6, _w2);
          dx = _w2[0] - _w[0];
          dy = _w2[1] - _w[1];
          dz = _w2[2] - _w[2];
        }
        const l = Math.hypot(dx, dy, dz) || 1;
        const k = P.aim(plod, bx, _w[1], bz, dx / l, dy / l, dz / l);
        if (k < 0) break;
        P.set(plod, k, 0, PART.POLE, 0, v.seed, 0);
        P.set(plod, k, 1, 0, 0, 0, 0);
        P.set(plod, k, 2, 0, 0, 0, 0);
        P.set(plod, k, 3, 0, 0, 0, 0);
      }
    }
  }
  // people at the doors (and inside the vehicle the player rides)
  const lists = v.folk ? 0 : v.inner ? 2 : 1; // (near the eye they are figures: crew.js)
  for (let li = 0; li < lists; li++) {
    const list = li === 0 ? v.people : v.inner;
    for (const p of list) {
      if (!p.active) continue;
      const k = P.place(plod, p.x, p.y, p.z, p.yaw, 0);
      if (k < 0) break;
      const ci = Math.floor(p.seed * 997) % COAT_LIN.length;
      const ti = Math.floor(p.seed * 7919) % TROUSER_LIN.length;
      const c = COAT_LIN[ci];
      const t = TROUSER_LIN[ti];
      P.set(plod, k, 0, PART.FIGURE, 0, p.seed, 0);
      P.set(plod, k, 1, c[0], c[1], c[2], p.phase);
      P.set(plod, k, 2, t[0], t[1], t[2], 0);
      P.set(plod, k, 3, 0, 0, 0, p.stride);
    }
  }
  return true;
}

/**
 * Lay a trail for a posed vehicle: the front reference at (x, z) heading along compass `yawDeg`, the path behind
 * bending by `curv` (1/m, left positive) and the wire line `wireSide` metres to the right (NaN: no wire).
 * @param {Trail} trail
 */
export function layTrail(trail, x, y, z, yawDeg, curv, len, wireSide = NaN) {
  const th = (yawDeg * Math.PI) / 180;
  // exact points of the arc (or line) behind the front, then pushed forwards
  const step = 0.1;
  const n = Math.ceil(len / step);
  const xs = new Float64Array(n + 1);
  const zs = new Float64Array(n + 1);
  for (let i = 0; i <= n; i++) {
    const b = i * step;
    if (Math.abs(curv) < 1e-9) {
      xs[i] = x - Math.sin(th) * b;
      zs[i] = z + Math.cos(th) * b;
    } else {
      xs[i] = x + (Math.cos(th + curv * b) - Math.cos(th)) / curv;
      zs[i] = z + (Math.sin(th + curv * b) - Math.sin(th)) / curv;
    }
  }
  trail.head = -1;
  trail.n = 0;
  for (let i = n; i >= 0; i--) {
    let wx = NaN;
    let wz = NaN;
    if (Number.isFinite(wireSide)) {
      const j = Math.max(0, i - 1);
      const k = Math.min(n, i + 1);
      let hx = xs[j] - xs[k];
      let hz = zs[j] - zs[k];
      const hl = Math.hypot(hx, hz) || 1;
      hx /= hl;
      hz /= hl;
      // right of heading (hx, hz) in world (x east, z south): (-hz, hx)
      wx = xs[i] - hz * wireSide;
      wz = zs[i] + hx * wireSide;
    }
    trail.push(xs[i], y, zs[i], wx, wz);
  }
}
