/**
 * The light the shop windows and the big lit doors of the landmark models throw on the pavement after dark, as those of
 * the ordinary shops do (signage.js, life.md 10.3): one point source of the lamp light a window, `SPILL_OUT` in front
 * of the glass at the height of its sill, with the strength, the colour and the hours of `spillLight` (facade/hours.js).
 *
 * No model has to say anything: the worker finds the windows in the finished geometry of the near or the middle level
 * (`shopPanes`), where every pane knows its place, its use and the hall it belongs to (glazing.js). The trade and the
 * number of the tenant are worked out as the shader of the glass does (glass.js `lmWindow`), so the pavement goes dark
 * with the window above it. Doors count when they are lit (`aux`, the lit seed): glazed ones down to the floor and
 * the light over a closed door; they are lit as a lobby (trade 11).
 *
 * `ShopLights` holds the sources: those within the draw distance of the signs (setting `signage.distance`) of the
 * camera, while the street lamps burn; it is gone through four times a second.
 */
import { GLASS_USE, PANE, PANE_W, PANE_H } from './glazing.js';
import { toWorld } from './frame.js';
import { shopHour, shopLamp, shopOn, spillLight, SPILL_R } from '../facade/hours.js';

/** Metres before the glass, metres above its lower edge; as for the houses (signage/place.js `spillOf`). */
export const SPILL_OUT = 0.9;
const SPILL_UP = 0.3;
/** Numbers of a record: world x, y, z, width of the window (m), trade, tenant 0..1, lit seed 0..1 (0: goes by the hours). */
export const SHOP_STRIDE = 7;
/** Records of one model at most (Gostiny Dvor has some 300 windows on the street and in its passages). */
const MAX = 512;
/** The lower edge of a window of the ground floor stands no higher than this above the foot of the model (steps). */
const FOOT = 2.4;
/** A lobby, a foyer: always lit (hours.js). */
const LOBBY = 11;
/** Distance of the signs when nobody has set it, metres. */
const RANGE = 160;
const KIND_GLASS = 9;

const fract = (v) => v - Math.floor(v);

/**
 * The windows and doors of a finished level that light the ground before them.
 * @param {{index: ArrayLike<number>, attributes: Object}} main mesh data of the near or the middle level
 * @param {import('./frame.js').Frame} frame
 * @param {{use: number, trade: number}} glazing of the model (glazing.js `glazingOf`)
 * @returns {Float32Array} `SHOP_STRIDE` numbers each
 */
export function shopPanes(main, frame, glazing) {
  const out = [];
  const { position: P, normal: N, aMat: M, aCol: C } = main.attributes;
  const I = main.index;
  // the triangles of a pane follow one another and share its vertices
  let lo = 0, hi = -1;
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0, z0 = 0, z1 = 0;
  const close = () => {
    if (hi < 0) return;
    const v = lo;
    hi = -1;
    const code = M[v * 4 + 1] - PANE, use = (code % 48) % 6, seed = M[v * 4 + 3];
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2], l = Math.hypot(nx, nz);
    if (!(l > 0) || Math.abs(ny) > 0.35 * l) return; // roof lights
    const w = C[v * 4] * PANE_W, h = C[v * 4 + 1] * PANE_H;
    const s = M[v * 4 + 2] % 64, hall = Math.floor(s / 8);
    let trade = LOBBY, width = w, lit = 0;
    if (use === GLASS_USE.shop) {
      if (y0 > FOOT || y1 < 1.4 || w < 0.6 || h < 1) return;
      trade = glazing.trade >= 0 ? glazing.trade : [2, 2, 2, 12, 0, 9, 6, 3][hall];
    } else {
      if (!seed || w < 1.2) return;
      const glazed = y0 <= 0.5 && y1 > 2.2 && h >= 2;
      const over = !glazed && use === GLASS_USE.church && glazing.use !== GLASS_USE.church && y0 > 1.8 && y0 < 4.5 && h >= 0.4 && h < 2.2;
      if (!glazed && !over) return;
      if (over) width = Math.min(w, (w * h) / 1.6); // a strip of glass over the leaves
      lit = seed / 255;
    }
    const ten = fract(hall * 0.137 + 0.11 + 0.031 * glazing.trade);
    const q = toWorld(frame, (x0 + x1) / 2 + (nx / l) * SPILL_OUT, (z0 + z1) / 2 + (nz / l) * SPILL_OUT);
    out.push(q[0], frame.y + Math.max(0, Math.min(y0, FOOT)) + SPILL_UP, q[1], width, trade, ten, lit);
  };
  for (let i = 0; i + 2 < I.length && out.length < MAX * SHOP_STRIDE; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    if (M[a * 4] !== KIND_GLASS || M[a * 4 + 1] < PANE) {
      close();
      continue;
    }
    if (hi < 0 || Math.min(a, b, c) > hi || Math.max(a, b, c) < lo) {
      close();
      lo = Math.min(a, b, c);
      hi = Math.max(a, b, c);
      x0 = y0 = z0 = Infinity;
      x1 = y1 = z1 = -Infinity;
    }
    for (const v of [a, b, c]) {
      if (v < lo) lo = v;
      if (v > hi) hi = v;
      const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (z < z0) z0 = z;
      if (z > z1) z1 = z;
    }
  }
  close();
  return new Float32Array(out);
}

export class ShopLights {
  constructor() {
    /** @type {Map<object, {data: Float32Array, handles: (object|null)[], step: number}>} model -> its sources */
    this.lit = new Map();
    this.light = null;
    this.timer = 0;
    /** Sources now. */
    this.count = 0;
  }

  /**
   * Once a frame.
   * @param {number} dt seconds
   * @param {object|null} light `ctx.world.lampLight`
   * @param {object[]} models the models of the system; `panes` (`shopPanes`), `distance`
   * @param {{x: number, z: number}} eye the camera
   * @param {{time: number, on: boolean, win: number, range: number}} o clock hour, the street lamps burn, how many of
   *   the lit windows have come on (0..1), the reach in metres
   */
  update(dt, light, models, eye, o) {
    light = light || null;
    if (light !== this.light) {
      this.lit.clear(); // the sources went with the lamp system
      this.count = 0;
      this.light = light;
      this.timer = 0;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.25;
    const on = !!light && o.on, range = o.range > 0 ? o.range : RANGE;
    if (!on && !this.lit.size) return;
    // the hour in steps of two minutes, like the shops of the houses
    const hour = Math.round(shopHour(o.time) * 30) / 30;
    for (const m of models) {
      let set = this.lit.get(m);
      const data = m.panes && m.panes.length ? m.panes : null;
      if (set && (!on || set.data !== data || m.distance > range * 1.1)) {
        this.drop(m);
        set = null;
      }
      if (!on || !data || m.distance > range) continue;
      if (!set) this.lit.set(m, (set = { data, handles: new Array(data.length / SHOP_STRIDE).fill(null) }));
      for (let k = 0, i = 0; i < data.length; k++, i += SHOP_STRIDE) {
        const h = set.handles[k];
        const d2 = (data[i] - eye.x) ** 2 + (data[i + 2] - eye.z) ** 2, r = h ? range * 1.1 : range;
        // (a door by its lit seed: lit from the moment the window over it is; a shop has none)
        const burns = data[i + 6] > o.win ? 0 : shopOn(data[i + 4], data[i + 5], hour, 1);
        const I = d2 < r * r ? spillLight(data[i + 3], burns) : 0;
        if (!h && I > 0) {
          set.handles[k] = light.addSource({ x: data[i], y: data[i + 1], z: data[i + 2], color: shopLamp(data[i + 4], data[i + 5]), radius: SPILL_R, intensity: I });
          this.count++;
        } else if (h && !(I > 0)) {
          h.remove();
          set.handles[k] = null;
          this.count--;
        } else if (h && h.p.intensity !== I) h.update({ intensity: I });
      }
    }
  }

  /** Take the sources of a model away. */
  drop(m) {
    const set = this.lit.get(m);
    if (!set) return;
    for (const h of set.handles) {
      if (!h) continue;
      h.remove();
      this.count--;
    }
    this.lit.delete(m);
  }

  dispose() {
    for (const m of [...this.lit.keys()]) this.drop(m);
    this.light = null;
  }
}
