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
 * Two instanced draws (wires/batch.js): straight pieces of the contact wires, and sagging spans. Only what is
 * within the draw distance (`wires.distance`) is drawn, fading out before it; `wires.density` keeps a share of
 * the data cables.
 */
import { Group, Vector2 } from 'three';
import { WireBatch } from './wires/batch.js';
import { contactLines } from './wires/contact.js';
import { WIRE, PAIR_SPACING } from './wires/kinds.js';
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
      distance: ctx.settings.get('wires.distance'),
      density: ctx.settings.get('wires.density'),
      lastX: 1e9,
      lastY: 0,
      lastZ: 1e9,
      lampsVersion: -1,
      dirty: true,
      off: [],
      stats: { contact: 0, spans: 0, data: 0, tris: 0, calls: 0 },
    };
    if (ctx.world.nav) {
      try {
        S.contact = contactLines(ctx.world.nav, { tileSize: ctx.city.tileSize });
        S.contactPrepared = prepare(S.contact);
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
    };
  },

  update(dt, ctx) {
    if (!S) return;
    const cam = ctx.camera.position;
    const LL = ctx.world.lampLight;
    if (LL && typeof LL.apply === 'function') {
      LL.apply(S.lines.material);
      LL.apply(S.spans.material);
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
  },

  dispose() {
    if (!S) return;
    for (const f of S.off) f();
    S.lines.dispose();
    S.spans.dispose();
    S.root.removeFromParent();
    if (S.ctx.world.wires) S.ctx.world.wires = null;
    S = null;
  },
};

/**
 * Per contact line: the wire points (one or two wires), with the sag of the bays and the pair offset applied.
 * @returns {Array<{wires: Float32Array[], x0: number, z0: number, x1: number, z1: number}>}
 */
function prepare(C) {
  const out = [];
  for (const L of C.lines) {
    const p = L.pts;
    const n = p.length / 3;
    if (n < 2) continue;
    // arc length and the hanger phase (same rhythm on both wires of a pair)
    const s = new Float32Array(n);
    for (let k = 1; k < n; k++) s[k] = s[k - 1] + Math.hypot(p[k * 3] - p[k * 3 - 3], p[k * 3 + 2] - p[k * 3 - 1]);
    const phase = hashFloat('contact-bay', Math.round(p[0]), Math.round(p[2])) * BAY;
    const offs = L.pair ? [-PAIR_SPACING / 2, PAIR_SPACING / 2] : [0];
    const wires = offs.map((off) => {
      const w = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        const a = Math.max(0, k - 1);
        const b = Math.min(n - 1, k + 1);
        let dx = p[b * 3] - p[a * 3];
        let dz = p[b * 3 + 2] - p[a * 3 + 2];
        const l = Math.hypot(dx, dz) || 1;
        dx /= l;
        dz /= l;
        // normal in the ground plane (to the right of the direction)
        const nx = -dz;
        const nz = dx;
        const u = ((s[k] + phase) / BAY) % 1;
        w[k * 3] = p[k * 3] + nx * off;
        w[k * 3 + 1] = p[k * 3 + 1] - CONTACT_SAG * 4 * u * (1 - u);
        w[k * 3 + 2] = p[k * 3 + 2] + nz * off;
      }
      return w;
    });
    out.push({ wires, x0: L.x0, z0: L.z0, x1: L.x1, z1: L.z1 });
  }
  return out;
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
  let nS = 0;
  let nD = 0;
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
  st.spans = nS;
  st.data = nD;
  st.tris = lines.triangles() + spans.triangles();
  st.calls = (lines.count ? 1 : 0) + (spans.count ? 1 : 0);
}

export default sys;
