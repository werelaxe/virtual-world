/**
 * Overhead wires (system `wires`, `ctx.world.wires`; docs/style/street.md 6.5-6.6, rule 17 of the owner's list):
 *
 * - the trolleybus contact wires, a pair 0.52 m apart 5.8 m above the roadway over the kerb lane of every street
 *   edge a trolleybus route uses, and the tram contact wire over every tram track, both from the nav data
 *   (wires/contact.js), sagging a little between the hangers;
 * - the span wires that carry them every 25-35 m, from a pole or a wall rosette on one side to the other, with
 *   their droppers, the steel cables of the cable-hung lamps and the black data cables slung from roof to roof
 *   (tier C streets: 4-6 per 100 m), all placed by the lamp placement (`ctx.world.lamps.tiles[].spans`).
 *
 * - at the drawbridges, the portals the contact wires are anchored at on both sides of every joint (wires/joints.js):
 *   one more instanced draw for their poles, only near a drawbridge;
 * - from 1 December to 15 January, the festive light strings under the span wires of the tier A streets.
 *
 * Two instanced draws (wires/batch.js): straight pieces of the contact wires, and sagging spans. Only what is
 * within the draw distance (`wires.distance`) is drawn, fading out before it; `wires.density` keeps a share of
 * the data cables.
 */
import { Group, InstancedMesh, LatheGeometry, Matrix4, MeshStandardMaterial, Vector2 } from 'three';
import { WireBatch } from './wires/batch.js';
import { contactLines, contactWires, followDecks } from './wires/contact.js';
import { WIRE, festive } from './wires/kinds.js';
import { leafJoints, portalWires, POLE_HEIGHT } from './wires/joints.js';
import { SPAN_STRIDE } from './lamps/catalog.js';
import { hashFloat } from '../core/rng.js';

const SETTINGS = [
  {
    key: 'wires.distance',
    label: 'Дальность проводов',
    description: 'До какого расстояния видны контактные провода троллейбусов и трамваев, растяжки и кабели над улицами',
    category: 'Графика',
    type: 'range',
    min: 60,
    max: 600,
    step: 10,
    unit: 'м',
    default: 300,
    presets: { low: 120, medium: 200, high: 300, ultra: 450 },
  },
  {
    key: 'wires.density',
    label: 'Кабели между крышами',
    description: 'Какая доля кабелей связи, перекинутых с крыши на крышу, видна',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    default: 1,
    presets: { low: 0.3, medium: 0.6, high: 1, ultra: 1 },
  },
];

/** Metres between the hangers of a contact wire, and its sag between them. */
const BAY = 30;
const CONTACT_SAG = 0.07;
const REBUILD_STEP = 8;

let S = null;
const _px = new Vector2();
const _m = new Matrix4();

/** The poles of the portals at the drawbridges: a tapered steel pole on a collar, the same few for the whole city. */
function portalPoles(count) {
  const H = POLE_HEIGHT;
  const g = new LatheGeometry([[0.2, 0], [0.2, 0.05], [0.15, 0.1], [0.14, 3.6], [0.11, H - 0.1], [0, H]].map((p) => new Vector2(p[0], p[1])), 8);
  const m = new MeshStandardMaterial({ color: 0x2c3431, roughness: 0.6, metalness: 0.2 });
  m.name = 'wire-poles';
  const mesh = new InstancedMesh(g, m, Math.max(1, count));
  mesh.name = 'wire-poles';
  mesh.count = 0;
  mesh.visible = false;
  // a drawbridge is seen whole or not at all, and a raised leaf carries its poles out of any box
  mesh.frustumCulled = false;
  return mesh;
}

const sys = {
  id: 'wires',
  deps: ['tiles'],
  after: ['lamps', 'nav', 'transit'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    for (const d of SETTINGS) ctx.settings.define(d);
    const root = new Group();
    root.name = 'wires';
    root.matrixAutoUpdate = false;
    ctx.scene.add(root);
    const lines = new WireBatch(ctx.env, { segments: 1, capacity: 4096, name: 'contact' });
    const spans = new WireBatch(ctx.env, { segments: 12, capacity: 1024, name: 'spans' });
    root.add(lines.mesh, spans.mesh);
    S = {
      ctx,
      root,
      lines,
      spans,
      contact: null,
      contactPrepared: null,
      contactRev: 0,
      wireOpts: null,
      joints: [],
      poles: null,
      distance: ctx.settings.get('wires.distance'),
      density: ctx.settings.get('wires.density'),
      lastX: 1e9,
      lastY: 0,
      lastZ: 1e9,
      lampsVersion: -1,
      dirty: true,
      festive: false,
      off: [],
      stats: { portals: 0, contact: 0, spans: 0, data: 0, garlands: 0, festive: false, tris: 0, calls: 0 },
    };
    if (ctx.world.nav) {
      try {
        S.contact = contactLines(ctx.world.nav, { tileSize: ctx.city.tileSize });
        const joints = leafJoints(ctx.city.curbHeight, ctx.city.waterLevel);
        S.wireOpts = { bay: BAY, sag: CONTACT_SAG, joints };
        S.contactPrepared = contactWires(S.contact, S.wireOpts);
        S.contactRev = S.contact.rev;
        S.joints = joints.map((j) => ({ j, ...portalWires(j, S.contactPrepared) })).filter((q) => q.poles.length);
        S.poles = portalPoles(S.joints.reduce((n, q) => n + q.poles.length, 0));
        root.add(S.poles);
      } catch (err) {
        console.warn('[wires] no contact lines:', err && err.message);
      }
    }
    S.off.push(ctx.settings.onChange('wires.distance', (v) => ((S.distance = v), (S.dirty = true))));
    S.off.push(ctx.settings.onChange('wires.density', (v) => ((S.density = v), (S.dirty = true))));
    ctx.world.wires = {
      /** Counters for the debug overlay. */
      stats: () => (S ? { ...S.stats } : null),
      /** The contact wire lines (wires/contact.js). */
      get contact() {
        return S ? S.contact : null;
      },
      /** The two batches (wires/batch.js), for debugging. */
      get batches() {
        return S ? [S.lines, S.spans] : [];
      },
      /** The poles of the portals at the drawbridges: instanced, a pole on a raised leaf turns with it (or null). */
      get poles() {
        return S ? S.poles : null;
      },
    };
  },

  update(dt, ctx) {
    if (!S) return;
    const cam = ctx.camera.position;
    const LL = ctx.world.lampLight;
    if (LL && typeof LL.apply === 'function') {
      LL.apply(S.lines.material);
      LL.apply(S.spans.material);
      if (S.poles) LL.apply(S.poles.material);
    }
    // the system `festive` decides (its setting); without it the calendar does
    const fest0 = ctx.world.festive ? ctx.world.festive.active : festive(ctx.env.dayOfYear || 172);
    if (fest0 !== S.festive) {
      S.festive = fest0;
      S.dirty = true;
    }
    if (S.contact) {
      followDecks(S.contact);
      if (S.contact.rev !== S.contactRev) lift();
    }
    const lamps = ctx.world.lamps;
    const lv = lamps ? lamps.version : 0;
    const moved = Math.abs(cam.x - S.lastX) + Math.abs(cam.z - S.lastZ) + Math.abs(cam.y - S.lastY) > REBUILD_STEP;
    if (moved || S.dirty || lv !== S.lampsVersion) rebuild(cam, lamps, lv);
    ctx.renderer.getDrawingBufferSize(_px);
    const fov = ctx.camera.isPerspectiveCamera ? ctx.camera.fov : 60;
    const ppu = _px.y / (2 * Math.tan(((fov * Math.PI) / 180) * 0.5));
    const D = S.distance;
    S.lines.setView(ppu, D * 0.7, D);
    S.spans.setView(ppu, D * 0.7, D);
    S.spans.uniforms.uWireFestive.value = S.festive ? 1 : 0;
  },

  dispose() {
    if (!S) return;
    for (const f of S.off) f();
    S.lines.dispose();
    S.spans.dispose();
    if (S.poles) {
      S.poles.geometry.dispose();
      S.poles.material.dispose();
      S.poles.dispose();
    }
    S.root.removeFromParent();
    if (S.ctx.world.wires) S.ctx.world.wires = null;
    S = null;
  },
};

/** The deck of a bridge has become known: its wires, and the portals they hang on, move up to it. */
function lift() {
  const lines = S.contact.lines;
  const rev = S.contactRev;
  S.contactRev = S.contact.rev;
  for (let k = 0; k < lines.length; k++) {
    if (lines[k].rev > rev) S.contactPrepared[k] = contactWires({ lines: [lines[k]] }, S.wireOpts)[0];
  }
  for (const q of S.joints) Object.assign(q, portalWires(q.j, S.contactPrepared));
  S.dirty = true;
}

function rebuild(cam, lamps, lv) {
  S.lastX = cam.x;
  S.lastY = cam.y;
  S.lastZ = cam.z;
  S.lampsVersion = lv;
  S.dirty = false;
  const D = S.distance;
  const D2 = D * D;
  const lines = S.lines;
  const spans = S.spans;
  lines.begin();
  spans.begin();
  let nC = 0;
  if (S.contactPrepared) {
    for (const L of S.contactPrepared) {
      if (L.x0 > cam.x + D || L.x1 < cam.x - D || L.z0 > cam.z + D || L.z1 < cam.z - D) continue;
      for (const w of L.wires) {
        const n = w.length / 3;
        for (let k = 1; k < n; k++) {
          const o = k * 3;
          const mx = (w[o] + w[o - 3]) * 0.5 - cam.x;
          const my = (w[o + 1] + w[o - 2]) * 0.5 - cam.y;
          const mz = (w[o + 2] + w[o - 1]) * 0.5 - cam.z;
          if (mx * mx + my * my + mz * mz > D2) continue;
          lines.add(w[o - 3], w[o - 2], w[o - 1], w[o], w[o + 1], w[o + 2], 0, WIRE.CONTACT);
          nC++;
        }
      }
    }
  }
  let nP = 0;
  for (const { j, spans: hung, poles } of S.joints) {
    if (Math.hypot(j.x - cam.x, cam.y, j.z - cam.z) > D + j.r) continue;
    for (const w of hung) spans.add(w[0], w[1], w[2], w[3], w[4], w[5], w[6], w[7] ? WIRE.DROPPER : WIRE.SPAN);
    for (const p of poles) S.poles.setMatrixAt(nP++, _m.makeTranslation(p[0], p[1], p[2]));
  }
  if (S.poles) {
    S.poles.count = nP;
    S.poles.visible = nP > 0;
    S.poles.instanceMatrix.needsUpdate = nP > 0;
  }
  let nS = 0;
  let nD = 0;
  let nG = 0;
  if (lamps && lamps.tiles) {
    const dens = S.density;
    for (const rec of lamps.tiles.values()) {
      const sp = rec.spans;
      if (!sp || !sp.length) continue;
      for (let o = 0; o < sp.length; o += SPAN_STRIDE) {
        const mx = (sp[o] + sp[o + 3]) * 0.5 - cam.x;
        const my = (sp[o + 1] + sp[o + 4]) * 0.5 - cam.y;
        const mz = (sp[o + 2] + sp[o + 5]) * 0.5 - cam.z;
        if (mx * mx + my * my + mz * mz > D2) continue;
        const kind = sp[o + 7];
        if (kind === WIRE.GARLAND) {
          if (!S.festive) continue;
          // where the figures of the winter hang on cables of their own (Nevsky), no plain string besides
          if (S.ctx.world.festive && S.ctx.world.festive.covers((sp[o] + sp[o + 3]) * 0.5, (sp[o + 2] + sp[o + 5]) * 0.5)) continue;
          nG++;
        }
        if (kind === WIRE.DATA) {
          if (dens < 1 && hashFloat('data-cable', Math.round(sp[o] * 10), Math.round(sp[o + 2] * 10)) >= dens) continue;
          nD++;
        }
        spans.add(sp[o], sp[o + 1], sp[o + 2], sp[o + 3], sp[o + 4], sp[o + 5], sp[o + 6], kind);
        nS++;
      }
    }
  }
  lines.end();
  spans.end();
  const st = S.stats;
  st.contact = nC;
  st.portals = nP / 2;
  st.spans = nS;
  st.data = nD;
  st.garlands = nG;
  st.festive = S.festive;
  st.tris = lines.triangles() + spans.triangles() + (nP ? (nP * S.poles.geometry.index.count) / 3 : 0);
  st.calls = (lines.count ? 1 : 0) + (spans.count ? 1 : 0) + (nP ? 1 : 0);
}

export default sys;
