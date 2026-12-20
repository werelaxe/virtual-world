/**
 * The height solver of docs/style/architecture.md, section 2.1 (DOM-free, pure): how a wall of height `H`
 * with `lv` storeys splits into plinth, ground floor, belt, main floors, attic band, frieze and crown cornice.
 */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (range, t) => range[0] + (range[1] - range[0]) * t;

/**
 * @typedef {Object} Floor
 * @property {number} y0 floor level above the wall base, metres
 * @property {number} y1 next floor level
 * @property {'g'|'b'|'m'|'t'} role ground floor, the principal (second) floor, a middle floor, the top floor
 */

/**
 * @typedef {Object} Stack
 * @property {number} H wall height (base to eaves)
 * @property {number} lv storeys actually laid out (the data value, reduced when the wall is too low for it)
 * @property {number} plinth top of the plinth
 * @property {Floor[]} floors
 * @property {number} f height of a middle floor
 * @property {{y0: number, y1: number}|null} beltA the belt course over the ground floor
 * @property {{y0: number, y1: number}|null} attic blind band between the top floor and the frieze
 * @property {number} friezeY bottom of the frieze (the windows of the top floor end below it)
 * @property {number} corniceY bottom of the crown cornice; its top is `H`
 * @property {number} corP projection of the crown cornice
 * @property {boolean} poor floors under 2.8 m: no pediments and sandriks
 */

/**
 * @param {import('./styles.js').FacadeStyle} st
 * @param {number} H wall height in metres
 * @param {number} lv storeys from the data
 * @param {Object} [o]
 * @param {number} [o.t] seeded number 0..1 that picks inside the style's ranges (one per building)
 * @param {boolean} [o.raised] the volume starts above the ground: no plinth, no ground floor
 * @param {boolean} [o.plain] no crown: a courtyard wing, a shed, a firewall
 * @param {number} [o.jg] extra factor on the ground storey of an old house (plan.js moves a belt that would
 *   continue the belt of the neighbour across the party line)
 * @returns {Stack}
 */
export function solveStack(st, H, lv, o = {}) {
  const t = o.t === undefined ? 0.5 : o.t;
  const raised = !!o.raised;
  lv = Math.max(1, Math.round(lv) || 1);
  // Per-house jitter of the old classes (architecture.md 10): each owner chose his own ground floor, principal
  // floor and crown, so that belts, sills and window heads never line up across a party line, and two
  // neighbours of the same height still show cornices of different depth. Derived from `t`, so it is stable.
  const old = !!(st.pre1917 || st.housePlan) && o.t !== undefined;
  const jg = old ? (0.92 + 0.36 * ((t * 9.73 + 0.31) % 1)) * (o.jg || 1) : 1;
  const jb = old ? 0.96 + 0.12 * ((t * 17.29 + 0.57) % 1) : 1;
  const jc = old ? 0.82 + 0.4 * ((t * 5.37 + 0.13) % 1) : 1;
  // the top storey too, so that the upper floor lines of two neighbours of one height part as well
  const jt = old ? 0.84 + 0.28 * ((t * 13.71 + 0.43) % 1) : 1;
  // The crown shrinks on low houses and never eats more than a sixth of the wall.
  const k = clamp(H / 15, 0.4, 1.15);
  let corH = st.corH * k * jc;
  let frieze = st.frieze * k * (old ? 0.75 + 0.5 * ((t * 23.1 + 0.71) % 1) : 1);
  if (o.plain) {
    corH = Math.min(corH, 0.25);
    frieze = Math.min(frieze, 0.15);
  }
  if (corH + frieze > H / 6) {
    const s = H / 6 / (corH + frieze);
    corH *= s;
    frieze *= s;
  }
  const crown = corH + frieze;
  const overrun = 0.3 * crown;
  let plinth = raised ? 0 : clamp(lerp(st.plinth, t), 0, 1.5);
  plinth = Math.min(plinth, H * 0.16);

  const weights = (n) => {
    if (raised) return new Array(n).fill(1);
    if (n === 1) return [1];
    if (n === 2) return [st.g * jg, Math.max(1, st.b * jb)];
    const w = [st.g * jg, st.b * jb];
    for (let i = 2; i < n - 1; i++) w.push(1);
    w.push(st.t * jt);
    return w;
  };
  const sum = (w) => w.reduce((a, b) => a + b, 0);
  let avail = H - plinth - overrun;
  let w = weights(lv);
  let f = avail / sum(w);
  while (f < 2.3 && lv > 1) {
    lv--;
    w = weights(lv);
    f = avail / sum(w);
  }
  let attic = null;
  const fMax = lv === 1 ? st.fMax * 1.5 : st.fMax;
  if (f > fMax) {
    // Too tall for its storeys: first a full plinth, then a blind attic band under the cornice.
    if (!raised && plinth < 1.2 && H > 6) {
      const add = Math.min(1.2 - plinth, avail - fMax * sum(w));
      plinth += add;
      avail -= add;
    }
    f = avail / sum(w);
    if (f > fMax) {
      const extra = avail - fMax * sum(w);
      f = fMax;
      attic = { y0: H - overrun - extra, y1: H - crown };
      if (attic.y1 - attic.y0 < 0.15) attic = null;
      avail -= extra;
    }
  }
  const floors = [];
  let y = plinth;
  for (let i = 0; i < lv; i++) {
    const h = f * w[i];
    let role = 'm';
    if (!raised && i === 0) role = 'g';
    else if (!raised && i === 1) role = 'b';
    else if (i === lv - 1 && lv >= 3) role = 't';
    floors.push({ y0: y, y1: y + h, role });
    y += h;
  }
  let beltA = null;
  if (!raised && lv >= 2 && !o.plain && (st.pre1917 || st.housePlan)) {
    const bh = clamp(0.3 * k, 0.16, 0.36);
    beltA = { y0: floors[0].y1 - bh, y1: floors[0].y1 };
  }
  return {
    H, lv, plinth, floors, f, beltA, attic,
    friezeY: H - crown, corniceY: H - corH, corP: st.corP * k * (o.plain ? 0.5 : 1),
    poor: f < 2.8,
  };
}

/**
 * Vertical extent of the window of a floor (architecture.md 2.3): sill and head above the wall base.
 * @param {Stack} stack
 * @param {number} i floor index
 * @param {number} winH window height the style asks for on a middle floor
 * @param {Object} st style
 * @returns {{y0: number, y1: number}|null} null when the floor cannot hold a window
 */
export function windowBand(stack, i, winH, st) {
  const fl = stack.floors[i];
  const fh = fl.y1 - fl.y0;
  let h = winH;
  if (fl.role === 'b') h *= clamp(st.b, 1, 1.2);
  else if (fl.role === 't') h *= clamp(st.t, 0.72, 1);
  else if (fl.role === 'g') h *= 0.94;
  let top = fl.y1 - 0.42;
  if (i === 0 && stack.beltA) top = stack.beltA.y0 - 0.3;
  if (i === stack.lv - 1) top = Math.min(top, (stack.attic ? stack.attic.y0 : stack.friezeY) - 0.14);
  let sill = fl.role === 'g' ? clamp(fh * 0.24, 0.7, 1.1) : clamp((fh - h) * 0.45, 0.55, 1.0);
  h = Math.min(h, fh * 0.72);
  let y0 = fl.y0 + sill;
  let y1 = y0 + h;
  if (y1 > top) {
    y1 = top;
    y0 = Math.max(fl.y0 + 0.35, Math.min(y0, y1 - h));
  }
  if (y1 - y0 < 0.55) return null;
  return { y0, y1 };
}
