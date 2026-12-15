/**
 * The weather calendar: one deterministic year of weather, built from the tables of docs/style/life.md
 * (§9.4 states and spells, §9.5 months in numbers, §9.6 wind, §9.7 intensities and visibility).
 *
 * The year is a list of *spells* (clear, broken cloud, overcast, fog, drizzle, rain, shower, snow), generated
 * once from a seed. It is built month by month so that the numbers of the document hold by construction:
 *
 * - every state takes its share of the month (`MONTHLY`, whose seasonal means are the table of §9.4);
 * - precipitation falls on as many days as §9.5 counts (`PRECIP_DAYS`), in runs of wet days;
 * - spells last as long as §9.4 says, and follow each other only as it allows: clear <-> broken cloud <->
 *   overcast <-> precipitation; only the summer shower comes out of broken cloud and goes back to it.
 *
 * `sample(t)` turns the list into continuous fields: cloud cover, cloud darkness, rain, snow, fog density,
 * temperature, wind. Around every change of spell each field moves over its own window (cloud thickens for
 * half an hour before the first drops; a shower arrives in 13 minutes), so the same day and hour always give
 * the same values and nothing ever jumps. No three.js, no DOM: unit tested in node.
 *
 * Time is `t`: hours since 1 January 00:00 of the city clock, `0 <= t < 8760` (`timeOf(dayOfYear, hours)`).
 */
import { Rng, seedFrom, hash32 } from '../../core/rng.js';
import { sunPosition, DEG2RAD } from '../../core/geo.js';

export const YEAR_HOURS = 8760;
export const MONTH_DAYS = Object.freeze([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
/** First hour of each month (13 entries, the last one is the year's end). */
export const MONTH_START = Object.freeze(
  MONTH_DAYS.reduce(
    (acc, d) => {
      acc.push(acc[acc.length - 1] + d * 24);
      return acc;
    },
    [0],
  ),
);

/** The weather states of life.md §9.4, in the order of its table. */
export const STATES = Object.freeze(['clear', 'broken', 'overcast', 'fog', 'drizzle', 'rain', 'shower', 'snow']);
/** States that count as precipitation (§9.5 "days with precipitation"). */
export const PRECIP_STATES = Object.freeze(['drizzle', 'rain', 'shower', 'snow']);

/**
 * Share of each state by month, percent, January..December. Every column sums to 100. The means over
 * Dec-Feb, Mar-May, Jun-Aug and Sep-Nov are exactly the table of §9.4; inside a season the months are tilted
 * by the sunshine hours and the precipitation days of §9.5 (February is far sunnier than December, the March
 * snow and the wet November snow are the "2 %" and "3 %" of their seasons, August and September carry the
 * fog over the water).
 */
export const MONTHLY = Object.freeze({
  clear: Object.freeze([6, 14, 17, 22, 27, 26, 26, 23, 16, 9, 5, 4]),
  broken: Object.freeze([10, 18, 24, 28, 32, 36, 35, 34, 27, 21, 12, 8]),
  overcast: Object.freeze([60, 51, 46, 38, 30, 28, 28, 28, 38, 48, 58, 63]),
  fog: Object.freeze([2, 2, 2, 2, 2, 1, 1, 4, 4, 3, 2, 2]),
  drizzle: Object.freeze([4, 2, 4, 5, 3, 3, 2, 4, 7, 10, 10, 6]),
  rain: Object.freeze([0, 0, 1, 5, 6, 3, 4, 5, 8, 8, 5, 0]),
  shower: Object.freeze([0, 0, 0, 0, 0, 3, 4, 2, 0, 0, 0, 0]),
  snow: Object.freeze([18, 13, 6, 0, 0, 0, 0, 0, 0, 1, 8, 17]),
});

/** The table of §9.4 itself: percent by season (Dec-Feb, Mar-May, Jun-Aug, Sep-Nov). For the tests. */
export const SEASONAL = Object.freeze({
  clear: [8, 22, 25, 10],
  broken: [12, 28, 35, 20],
  overcast: [58, 38, 28, 48],
  fog: [2, 2, 2, 3],
  drizzle: [4, 4, 3, 9],
  rain: [0, 4, 4, 7],
  shower: [0, 0, 3, 0],
  snow: [16, 2, 0, 3],
});

/** Days with precipitation by month (§9.5, Pulkovo 2011-2020). */
export const PRECIP_DAYS = Object.freeze([22, 17, 12, 13, 11, 12, 14, 13, 13, 15, 16, 21]);
/** Share of daylight hours with direct sun by month, percent (§9.4, last paragraph). For checking. */
export const SUNSHINE_SHARE = Object.freeze([10, 21, 34, 41, 49, 49, 48, 44, 34, 23, 12, 7]);
/** Mean air temperature by month, °C (§9.5). */
export const TEMP_MEAN = Object.freeze([-4.8, -5.0, -1.0, 5.2, 11.5, 16.1, 19.1, 17.4, 12.4, 6.2, 0.9, -2.5]);
/** Half the mean daily range by month, °C (§9.5: maximum minus minimum). */
const TEMP_SWING = Object.freeze([2.35, 2.6, 3.15, 3.9, 4.55, 4.15, 4.0, 3.75, 3.25, 2.3, 1.85, 2.0]);
/** Mean snow depth by month, cm (§9.5). The snow model is tuned towards it; for checking. */
export const SNOW_DEPTH = Object.freeze([25, 31, 30, 10, 0, 0, 0, 0, 0, 3, 11, 18]);

/**
 * How each kind of weather looks (§9.4 cloud cover, §9.7 intensities, visibility and wetting).
 * `state` is the §9.4 state the look is counted under. `cloud` and `vis` are ranges (a spell picks a value);
 * `vis` is the visibility V in metres, fog density is 1.98 / V. `dark` is how dark and heavy the cloud base
 * is, 0..1 (for the sky). `wet` is the wetness the ground reaches and `wetMin` the minutes it takes.
 * `tmin` / `tmax` bound the air temperature while the look lasts. `wind` is the mean wind of a pinned state.
 * @type {Object<string, {state: string, label: string, cloud: number[], dark: number, rain: number, snow: number,
 *   vis: number[], wet: number, wetMin: number, tmin: number, tmax: number, wind: number}>}
 */
export const LOOKS = Object.freeze({
  clear: { state: 'clear', label: 'Ясно', cloud: [0.02, 0.2], dark: 0, rain: 0, snow: 0, vis: [20000, 30000], wet: 0, wetMin: 0, tmin: -60, tmax: 60, wind: 2 },
  broken: { state: 'broken', label: 'Переменная облачность', cloud: [0.3, 0.7], dark: 0.12, rain: 0, snow: 0, vis: [14000, 22000], wet: 0, wetMin: 0, tmin: -60, tmax: 60, wind: 3.5 },
  overcast: { state: 'overcast', label: 'Пасмурно', cloud: [0.9, 1.0], dark: 0.42, rain: 0, snow: 0, vis: [8000, 14000], wet: 0, wetMin: 0, tmin: -60, tmax: 60, wind: 2.5 },
  mist: { state: 'fog', label: 'Дымка', cloud: [1, 1], dark: 0.38, rain: 0, snow: 0, vis: [1000, 2000], wet: 0.3, wetMin: 40, tmin: -60, tmax: 60, wind: 0.8 },
  fog: { state: 'fog', label: 'Туман', cloud: [1, 1], dark: 0.32, rain: 0, snow: 0, vis: [200, 800], wet: 0.4, wetMin: 40, tmin: -60, tmax: 60, wind: 0.5 },
  drizzle: { state: 'drizzle', label: 'Морось', cloud: [1, 1], dark: 0.6, rain: 0.15, snow: 0, vis: [3000, 5000], wet: 0.7, wetMin: 20, tmin: 0.8, tmax: 60, wind: 3 },
  rain: { state: 'rain', label: 'Дождь', cloud: [1, 1], dark: 0.75, rain: 0.5, snow: 0, vis: [2000, 4000], wet: 1, wetMin: 5, tmin: 1.5, tmax: 60, wind: 4 },
  shower: { state: 'shower', label: 'Ливень', cloud: [0.88, 1], dark: 1, rain: 1, snow: 0, vis: [500, 1500], wet: 1, wetMin: 1, tmin: 8, tmax: 60, wind: 7 },
  wetsnow: { state: 'snow', label: 'Мокрый снег', cloud: [1, 1], dark: 0.6, rain: 0.2, snow: 0.5, vis: [1000, 2000], wet: 1, wetMin: 10, tmin: 0.2, tmax: 1.4, wind: 3.5 },
  snow: { state: 'snow', label: 'Снег', cloud: [1, 1], dark: 0.5, rain: 0, snow: 0.6, vis: [600, 1500], wet: 0, wetMin: 0, tmin: -60, tmax: -0.5, wind: 2.5 },
  blizzard: { state: 'snow', label: 'Метель', cloud: [1, 1], dark: 0.62, rain: 0, snow: 1, vis: [250, 500], wet: 0, wetMin: 0, tmin: -60, tmax: -2, wind: 10 },
});

/** Typical spell lengths in hours (§9.4), as [shortest, longest]. */
export const SPELL_HOURS = Object.freeze({
  clear: [4, 30],
  broken: [3, 12],
  overcast: [6, 72],
  fog: [2, 6],
  drizzle: [2, 12],
  rain: [1, 6],
  shower: [10 / 60, 40 / 60],
  snow: [2, 10],
});

/** Pairs of states that may follow each other directly (§9.4 "Transitions"), as `"a>b"` in both directions. */
export const ALLOWED_NEIGHBOURS = Object.freeze(
  new Set(
    [
      ['clear', 'broken'],
      ['broken', 'overcast'],
      ['overcast', 'fog'],
      ['overcast', 'drizzle'],
      ['overcast', 'rain'],
      ['overcast', 'snow'],
      ['broken', 'shower'],
      // precipitation changing its kind without a dry pause: drizzle thickening to rain, snow turning wet
      ['drizzle', 'rain'],
      ['drizzle', 'snow'],
      ['rain', 'snow'],
    ].flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]),
  ),
);

const LOOK_IDS = Object.keys(LOOKS);

/**
 * Hours since 1 January 00:00 for a day of the year and a clock time, wrapped into the year.
 * @param {number} dayOfYear 1..365
 * @param {number} hours 0..24
 */
export function timeOf(dayOfYear, hours) {
  const t = (dayOfYear - 1) * 24 + hours;
  return ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
}

/** Month index 0..11 of a time `t`. */
export function monthOf(t) {
  t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
  let m = 0;
  while (m < 11 && t >= MONTH_START[m + 1]) m++;
  return m;
}

const sstep = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/**
 * Share of direct sunlight that reaches the ground under a cloud cover: 1 under a clear sky, about 0.6 under
 * broken cloud, 0 under overcast.
 * @param {number} cloud 0..1
 */
export function sunshineOf(cloud) {
  return 1 - sstep((cloud - 0.2) / 0.7);
}

/** Smooth value noise in [0, 1) over a real line, from an integer seed. */
export function noise1(x, seed) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash32((i + seed) | 0) / 4294967296;
  const b = hash32((i + 1 + seed) | 0) / 4294967296;
  return a + (b - a) * f * f * (3 - 2 * f);
}

/** Linear interpolation of a monthly table at mid-month points, cyclic. */
function monthly(table, t) {
  const m = monthOf(t);
  const mid = (MONTH_START[m] + MONTH_START[m + 1]) / 2;
  let a;
  let b;
  let f;
  if (t >= mid) {
    a = m;
    b = (m + 1) % 12;
    const next = b === 0 ? YEAR_HOURS + MONTH_START[1] / 2 : (MONTH_START[b] + MONTH_START[b + 1]) / 2;
    f = (t - mid) / (next - mid);
  } else {
    a = (m + 11) % 12;
    b = m;
    const prev = m === 0 ? (MONTH_START[11] + MONTH_START[12]) / 2 - YEAR_HOURS : (MONTH_START[a] + MONTH_START[a + 1]) / 2;
    f = (t - prev) / (mid - prev);
  }
  return table[a] + (table[b] - table[a]) * f;
}

/* ------------------------------------------------------------------------------------ building a month */

/** Choose which days of a month have precipitation: `count` of them, in runs (wet weather comes for days). */
function pickWetDays(days, count, r) {
  const f = count / days;
  const rho = 0.3; // day-to-day persistence
  const wet = new Array(days);
  let prev = r.chance(f);
  let n = 0;
  for (let d = 0; d < days; d++) {
    const p = prev ? f + (1 - f) * rho : f * (1 - rho);
    wet[d] = r.chance(p);
    prev = wet[d];
    if (wet[d]) n++;
  }
  const idx = [];
  while (n !== count) {
    // Flip a random day of the kind there is too much of, preferring one that keeps the runs together.
    const want = n < count;
    idx.length = 0;
    for (let d = 0; d < days; d++) {
      if (wet[d] === want) continue;
      const near = (d > 0 && wet[d - 1] === want) || (d < days - 1 && wet[d + 1] === want);
      idx.push(d);
      if (near) idx.push(d, d); // three times as likely next to a day of the wanted kind
    }
    wet[idx[Math.floor(r.next() * idx.length)]] = want;
    n += want ? 1 : -1;
  }
  return wet;
}

/** Spell lengths for a budget of hours: skewed towards short ones, scaled to add up to the budget exactly. */
function spellLengths(budget, lo, hi, r) {
  if (budget <= 1e-6) return [];
  const mean = lo + (hi - lo) * 0.4;
  const n = Math.max(1, Math.round(budget / mean));
  const out = [];
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const d = lo + (hi - lo) * Math.pow(r.next(), 1.5);
    out.push(d);
    sum += d;
  }
  const k = budget / sum;
  for (let i = 0; i < n; i++) out[i] *= k;
  return out;
}

const WET_KINDS = new Set(['drizzle', 'rain', 'wetsnow']);
/** May two precipitation looks follow each other without a dry pause? */
function mayTouch(a, b) {
  if (a === b) return false;
  if (WET_KINDS.has(a) && WET_KINDS.has(b)) return true;
  return (a === 'snow' && b === 'wetsnow') || (a === 'wetsnow' && b === 'snow');
}

/**
 * Build the spells of one month.
 * @param {number} m month 0..11
 * @param {Rng} r
 * @param {Array} out receives `{ t0, t1, look, state, thunder }` in order
 * @param {Object} notes generator diagnostics, accumulated
 */
function buildMonth(m, r, out, notes) {
  const days = MONTH_DAYS[m];
  const H = days * 24;
  const h0 = MONTH_START[m];
  const share = (s) => (MONTHLY[s][m] / 100) * H;
  const deepWinter = m === 11 || m <= 1;

  /* --- precipitation events ------------------------------------------------------------------ */
  /** @type {{dur: number, parts: {look: string, state: string, dur: number, thunder: boolean}[], train: boolean}[]} */
  const events = [];
  const single = (look, state, dur) => events.push({ dur, parts: [{ look, state, dur, thunder: false }], train: false });
  for (const d of spellLengths(share('snow'), SPELL_HOURS.snow[0], SPELL_HOURS.snow[1], r)) {
    // The snow of the shoulder months is wet (§9.4: "November, wet"); in deep winter one fall in eight is.
    const wet = r.chance(deepWinter ? 0.12 : 0.6);
    single(wet ? 'wetsnow' : 'snow', 'snow', d);
  }
  for (const d of spellLengths(share('drizzle'), SPELL_HOURS.drizzle[0], SPELL_HOURS.drizzle[1], r)) {
    // §9.4: the winter "drizzle" is drizzle or wet snow in a thaw.
    single(deepWinter && r.chance(0.5) ? 'wetsnow' : 'drizzle', 'drizzle', d);
  }
  for (const d of spellLengths(share('rain'), SPELL_HOURS.rain[0], SPELL_HOURS.rain[1], r)) single('rain', 'rain', d);

  // Showers come in trains out of broken cloud: two to five of them with the sun between.
  let brokenInTrains = 0;
  const showerBudget = share('shower');
  if (showerBudget > 0) {
    const n = Math.max(1, Math.round(showerBudget / (25 / 60)));
    const lens = [];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      lens.push(r.range(SPELL_HOURS.shower[0], SPELL_HOURS.shower[1]));
      sum += lens[i];
    }
    for (let i = 0; i < n; i++) lens[i] *= showerBudget / sum;
    let i = 0;
    while (i < n) {
      const k = Math.min(n - i, r.int(2, 5));
      const thunder = r.chance(0.6);
      const parts = [{ look: 'broken', state: 'broken', dur: r.range(0.4, 0.8), thunder: false }];
      for (let j = 0; j < k; j++) {
        parts.push({ look: 'shower', state: 'shower', dur: lens[i + j], thunder });
        parts.push({ look: 'broken', state: 'broken', dur: j === k - 1 ? r.range(0.4, 0.8) : r.range(0.5, 1.5), thunder: false });
      }
      let dur = 0;
      for (const p of parts) {
        dur += p.dur;
        if (p.state === 'broken') brokenInTrains += p.dur;
      }
      events.push({ dur, parts, train: true });
      i += k;
    }
  }

  /* --- which days they fall on ---------------------------------------------------------------- */
  const wet = pickWetDays(days, PRECIP_DAYS[m], r);
  const wetIdx = [];
  for (let d = 0; d < days; d++) if (wet[d]) wetIdx.push(d);
  // Every wet day needs something falling on it: split the longest spells until there are enough.
  let guard = 0;
  while (events.length < wetIdx.length && guard++ < 200) {
    let best = -1;
    for (let i = 0; i < events.length; i++) {
      if (!events[i].train && (best < 0 || events[i].dur > events[best].dur)) best = i;
    }
    if (best < 0) break;
    const e = events[best];
    const p = e.parts[0];
    e.dur = p.dur = e.dur / 2;
    single(p.look, p.state, p.dur);
  }
  r.shuffle(events);
  const dayEvents = wetIdx.map(() => []);
  const load = wetIdx.map(() => 0);
  for (let k = 0; k < events.length; k++) {
    const ev = events[k];
    let pick = k;
    if (k >= wetIdx.length) {
      // the least loaded of three random wet days, so that no day overflows
      pick = r.int(0, wetIdx.length - 1);
      for (let c = 0; c < 2; c++) {
        const alt = r.int(0, wetIdx.length - 1);
        if (load[alt] < load[pick]) pick = alt;
      }
      if (load[pick] + ev.dur > 19) {
        for (let d = 0; d < load.length; d++) if (load[d] < load[pick]) pick = d;
      }
    }
    dayEvents[pick].push(ev);
    load[pick] += ev.dur + 0.75;
  }

  /** Placed blocks in order: `{ t0, t1, parts, train }` (month hours). */
  const blocks = [];
  const EDGE = 0.3;
  const GAP = 0.75;
  for (let w = 0; w < wetIdx.length; w++) {
    const evs = dayEvents[w];
    if (evs.length === 0) continue;
    r.shuffle(evs);
    const k = evs.length;
    const gmin = new Array(k).fill(0);
    let fixed = 2 * EDGE;
    for (let i = 0; i < k; i++) {
      fixed += evs[i].dur;
      if (i > 0) {
        const a = evs[i - 1];
        const b = evs[i];
        const touch = !a.train && !b.train && mayTouch(a.parts[0].look, b.parts[0].look) && r.chance(0.5);
        gmin[i] = touch ? 0 : GAP;
        fixed += gmin[i];
      }
    }
    let scale = 1;
    let free = 24 - fixed;
    if (free < 0) {
      // Overfull day (rare): squeeze the spells, the budget loses a little.
      let dur = 0;
      for (const e of evs) dur += e.dur;
      scale = Math.max(0.3, (dur + free) / dur);
      notes.squeezed += dur * (1 - scale);
      free = 0;
    }
    // A random split of the free time into k + 1 slack pieces.
    const cuts = [];
    for (let i = 0; i < k; i++) cuts.push(r.next() * free);
    cuts.sort((x, y) => x - y);
    // A lone shower train belongs to the afternoon.
    if (k === 1 && evs[0].train && free > 4) cuts[0] = Math.max(cuts[0], Math.min(free, r.range(10, 15)));
    let t = wetIdx[w] * 24 + EDGE;
    for (let i = 0; i < k; i++) {
      t += gmin[i] + (cuts[i] - (i > 0 ? cuts[i - 1] : 0));
      const ev = evs[i];
      const parts = ev.parts.map((p) => ({ look: p.look, state: p.state, dur: p.dur * scale, thunder: p.thunder }));
      const dur = ev.dur * scale;
      blocks.push({ t0: t, t1: t + dur, parts, train: ev.train });
      t += dur;
    }
  }
  blocks.sort((a, b) => a.t0 - b.t0);

  /* --- the dry time between them -------------------------------------------------------------- */
  /** @type {{t0: number, t1: number, left: string, right: string, lead: number[], free: number, open: boolean, fill: string, extra: number}[]} */
  const gaps = [];
  let cursor = 0;
  let leftKind = 'edge';
  for (let i = 0; i <= blocks.length; i++) {
    const end = i < blocks.length ? blocks[i].t0 : H;
    const rightKind = i < blocks.length ? (blocks[i].train ? 'train' : 'precip') : 'edge';
    if (end - cursor > 1e-6) gaps.push({ t0: cursor, t1: end, left: leftKind, right: rightKind, lead: [0, 0], free: 0, open: false, fill: 'overcast', extra: 0 });
    if (i < blocks.length) {
      cursor = blocks[i].t1;
      leftKind = blocks[i].train ? 'train' : 'precip';
    }
  }
  const leadOf = (kind) => (kind === 'train' ? 0 : kind === 'edge' ? 1 : r.range(1, 2.5));
  let mandatory = 0;
  let brokenShort = 0;
  for (const g of gaps) {
    const G = g.t1 - g.t0;
    let l0 = leadOf(g.left);
    let l1 = leadOf(g.right);
    if (l0 + l1 > G) {
      const k = G / (l0 + l1);
      l0 *= k;
      l1 *= k;
    }
    if (G - l0 - l1 < 2.5) {
      // Too short for the sky to open. Between two shower trains the cloud simply stays broken.
      if (g.left === 'train' && g.right === 'train') {
        g.fill = 'broken';
        brokenShort += G;
      } else {
        mandatory += G;
      }
      continue;
    }
    g.open = true;
    g.lead = [l0, l1];
    g.free = G - l0 - l1;
    mandatory += l0 + l1;
  }
  const overcastBudget = share('overcast') + share('fog'); // the fog is carved out of the overcast below
  const brokenBudget = Math.max(0, share('broken') - brokenInTrains - brokenShort);
  let clearBudget = share('clear');
  let extraOvercast = overcastBudget - mandatory;
  const openGaps = gaps.filter((g) => g.open);
  if (extraOvercast < 0 && openGaps.length) {
    // More grey lead-in than the month has overcast for: shorten the leads.
    let leads = 0;
    for (const g of openGaps) leads += g.lead[0] + g.lead[1];
    const k = Math.max(0.15, (leads + extraOvercast) / leads);
    for (const g of openGaps) {
      const give = (g.lead[0] + g.lead[1]) * (1 - k);
      g.lead[0] *= k;
      g.lead[1] *= k;
      g.free += give;
      extraOvercast += give;
    }
    if (extraOvercast < 0) extraOvercast = 0;
  }
  // Grey days: the gaps with the lowest score stay overcast from end to end, the long ones open to the sky.
  const order = openGaps.map((g) => ({ g, score: g.free * (0.4 + r.next()) })).sort((a, b) => a.score - b.score);
  let rest = Math.max(0, extraOvercast);
  const opened = [];
  for (const { g } of order) {
    if (g.free <= rest) {
      g.extra = g.free;
      rest -= g.free;
    } else {
      opened.push(g);
    }
  }
  if (rest > 0 && opened.length) {
    // What is left goes into one of the open gaps as longer grey edges; a sliver of sky is not worth opening.
    const g = opened[0];
    if (g.free - rest < 3 && opened.length > 1) {
      g.extra = g.free;
      opened.shift();
    } else {
      g.extra = rest;
    }
  }
  // Clear sky sits in the middle of the wider openings, broken cloud on both sides of it.
  const opening = (g) => g.free - g.extra;
  let active = opened.filter((g) => opening(g) > 4);
  let lambda = 0;
  for (let pass = 0; pass < 3 && active.length; pass++) {
    let room = 0;
    for (const g of active) room += opening(g) - 4;
    lambda = Math.min(0.9, clearBudget / room);
    const keep = active.filter((g) => lambda * (opening(g) - 4) >= 2.5);
    if (keep.length === active.length || keep.length === 0) break;
    active = keep;
  }
  const clearOf = new Map();
  for (const g of active) {
    const c = lambda * (opening(g) - 4);
    if (c >= 1.5) clearOf.set(g, c);
  }

  /** The month as pieces `{ t0, t1, look, state, thunder }`. */
  const pieces = [];
  const piece = (t0, t1, look, thunder = false) => {
    if (t1 - t0 > 1e-6) pieces.push({ t0, t1, look, state: LOOKS[look].state, thunder });
  };
  for (const g of gaps) {
    if (!g.open) {
      piece(g.t0, g.t1, g.fill);
      continue;
    }
    // Extra overcast goes to the sides that already have a grey lead; next to a shower train only if it must.
    let u = r.range(0.25, 0.75);
    if (g.left === 'train' && g.right !== 'train') u = 0;
    else if (g.right === 'train' && g.left !== 'train') u = 1;
    const a = g.t0 + g.lead[0] + g.extra * u;
    const b = g.t1 - g.lead[1] - g.extra * (1 - u);
    piece(g.t0, a, 'overcast');
    if (b - a > 1e-6) {
      const c = clearOf.get(g) || 0;
      if (c <= 0) {
        piece(a, b, 'broken');
      } else {
        const nc = Math.ceil(c / 26);
        const bw = [];
        let bsum = 0;
        for (let i = 0; i <= nc; i++) {
          bw.push(r.range(0.6, 1.4));
          bsum += bw[i];
        }
        const brokenTotal = b - a - c;
        let t = a;
        for (let i = 0; i <= nc; i++) {
          const d = (brokenTotal * bw[i]) / bsum;
          piece(t, t + d, 'broken');
          t += d;
          if (i < nc) {
            piece(t, t + c / nc, 'clear');
            t += c / nc;
          }
        }
      }
    }
    piece(b, g.t1, 'overcast');
  }
  for (const blk of blocks) {
    let t = blk.t0;
    for (const p of blk.parts) {
      pieces.push({ t0: t, t1: t + p.dur, look: p.look, state: p.state, thunder: p.thunder });
      t += p.dur;
    }
  }
  pieces.sort((x, y) => x.t0 - y.t0);

  /* --- fog: from before dawn, out of an overcast night ------------------------------------------ */
  const fogLens = spellLengths(share('fog'), SPELL_HOURS.fog[0], SPELL_HOURS.fog[1], r);
  const fogDays = new Set();
  const spots = [];
  for (const len of fogLens) {
    // Every day on which an overcast piece holds the whole fog with half an hour to spare, starting 01-07 h.
    spots.length = 0;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (p.look !== 'overcast' || p.t1 - p.t0 < len + 1) continue;
      for (let day = Math.max(0, Math.floor(p.t0 / 24)); day < days && day * 24 < p.t1; day++) {
        if (fogDays.has(day)) continue;
        const a = Math.max(p.t0 + 0.5, day * 24 + 1);
        const b = Math.min(p.t1 - 0.5 - len, day * 24 + 7);
        if (b >= a) spots.push({ i, day, a, b });
      }
    }
    if (spots.length === 0) {
      notes.fogLost += len;
      continue;
    }
    const spot = spots[Math.floor(r.next() * spots.length)];
    const p = pieces[spot.i];
    const start = r.range(spot.a, spot.b);
    const end = start + len;
    const look = r.chance(0.45) ? 'fog' : 'mist';
    pieces.splice(
      spot.i,
      1,
      { t0: p.t0, t1: start, look: 'overcast', state: 'overcast', thunder: false },
      { t0: start, t1: end, look, state: 'fog', thunder: false },
      { t0: end, t1: p.t1, look: 'overcast', state: 'overcast', thunder: false },
    );
    fogDays.add(spot.day);
  }

  for (const p of pieces) out.push({ t0: h0 + p.t0, t1: h0 + p.t1, look: p.look, state: p.state, thunder: p.thunder });
}

/* ------------------------------------------------------------------------------------------ wind (§9.6) */

/** Where the wind blows from, compass degrees. West, north-west and south-west 46 % (50 % in autumn). */
function windFrom(r, m, state) {
  let west = m >= 8 && m <= 10 ? 0.5 : 0.46;
  // The wind from the gulf brings the low grey cloud and the drizzle.
  const f = state === 'clear' || state === 'fog' ? 0.6 : state === 'broken' ? 0.75 : 1.0;
  west = (west * f) / (west * f + (1 - west));
  const u = r.next();
  let centre;
  if (u < west) centre = r.pick([225, 270, 270, 315]);
  else if (u < west + (1 - west) * (28 / 54)) centre = r.pick([0, 0, 45, 90, 90]);
  else centre = r.pick([135, 180, 180]);
  return centre + r.range(-22, 22);
}

/** Mean wind speed, m/s: under 1 m/s 20 %, 1-3 45 %, 3-6 27 %, 6-10 7 %, over 10 1 %. */
function windSpeed(r, state) {
  let u = r.next();
  // Rain, showers and snow come with more wind, fog with none; the exponents keep the year's shares.
  if (state === 'shower') u = Math.pow(u, 0.45);
  else if (state === 'rain' || state === 'snow') u = Math.pow(u, 0.8);
  else if (state === 'fog') u *= 0.45;
  else if (state === 'clear') u = Math.pow(u, 1.12);
  if (u < 0.2) return 0.2 + (u / 0.2) * 0.8;
  if (u < 0.65) return 1 + ((u - 0.2) / 0.45) * 2;
  if (u < 0.92) return 3 + ((u - 0.65) / 0.27) * 3;
  if (u < 0.99) return 6 + ((u - 0.92) / 0.07) * 4;
  return 10 + ((u - 0.99) / 0.01) * 4;
}

/* --------------------------------------------------------------------------------------------- calendar */

/**
 * @typedef {Object} Spell
 * @property {number} t0 start, hours since 1 January
 * @property {number} t1 end
 * @property {string} state a state of §9.4 (`STATES`)
 * @property {string} look key of `LOOKS` (a state has variants: fog or mist, snow or wet snow)
 * @property {boolean} thunder a shower with lightning
 * @property {number} c0 lowest cloud cover of the spell @property {number} c1 highest
 * @property {number} dark @property {number} rain @property {number} snow
 * @property {number} ld natural logarithm of the fog density
 * @property {number} tmin @property {number} tmax
 */

/**
 * @typedef {Object} WeatherSample
 * @property {string} state state of the spell that holds at `t`
 * @property {string} look its look (`LOOKS` key)
 * @property {number} index index of the spell in `calendar.spells`
 * @property {number} cloud cloud cover 0..1
 * @property {number} dark heaviness of the cloud base 0..1
 * @property {number} rain rain intensity 0..1 (§9.7: drizzle 0.15, rain 0.5, shower 1)
 * @property {number} snow snow intensity 0..1
 * @property {number} fogDensity density of the exponential-squared fog, 1.98 / visibility
 * @property {number} temp air temperature, °C
 * @property {number} windFrom compass degrees the wind blows from
 * @property {number} windSpeed mean wind speed, m/s
 * @property {number} thunder 0..1, strength of a thunderstorm (lightning rate)
 * @property {number} wetTarget wetness the ground is heading for while this weather lasts
 * @property {number} wetMinutes minutes it takes to get there
 * @property {number} sunshine share of direct sun that gets through the cloud, 0..1
 */

/** @returns {WeatherSample} */
export function makeSample() {
  return {
    state: 'clear',
    look: 'clear',
    index: 0,
    cloud: 0,
    dark: 0,
    rain: 0,
    snow: 0,
    fogDensity: 0.00012,
    temp: 10,
    windFrom: 270,
    windSpeed: 2,
    thunder: 0,
    wetTarget: 0,
    wetMinutes: 0,
    sunshine: 1,
  };
}

/** Transition windows `[hours before the change, hours after it]` per group of fields. */
function windowOf(group, a, b) {
  if (group === 0) {
    // sky: cloud cover and darkness
    if (b.look === 'shower') return W_SHOWER_IN;
    if (a.look === 'shower') return W_SHOWER_OUT;
    return W_SKY;
  }
  if (group === 1) {
    // rain and thunder
    if (b.rain > a.rain) return b.look === 'shower' ? W_RAIN_IN_FAST : W_RAIN_IN;
    return a.look === 'shower' ? W_RAIN_OUT_FAST : W_RAIN_OUT;
  }
  if (group === 2) return b.snow > a.snow ? W_SNOW_IN : W_SNOW_OUT;
  if (group === 3) {
    // visibility
    if (a.state === 'fog' || b.state === 'fog') return W_FOG;
    if (a.look === 'shower' || b.look === 'shower') return W_VIS_FAST;
    return W_VIS;
  }
  return W_TEMP;
}
const W_SKY = [25 / 60, 15 / 60];
const W_SHOWER_IN = [13 / 60, 1 / 60];
const W_SHOWER_OUT = [1 / 60, 14 / 60];
const W_RAIN_IN = [1 / 60, 9 / 60];
const W_RAIN_IN_FAST = [1 / 60, 2.5 / 60];
const W_RAIN_OUT = [7 / 60, 4 / 60];
const W_RAIN_OUT_FAST = [3 / 60, 5 / 60];
const W_SNOW_IN = [1 / 60, 14 / 60];
const W_SNOW_OUT = [10 / 60, 6 / 60];
const W_FOG = [35 / 60, 25 / 60];
const W_VIS = [12 / 60, 10 / 60];
const W_VIS_FAST = [3 / 60, 3 / 60];
const W_TEMP = [40 / 60, 40 / 60];

const _sun = { azimuth: 0, altitude: 0 };

export class WeatherCalendar {
  /**
   * @param {Object} [opts]
   * @param {string|number} [opts.seed] the year is a pure function of it (use the city id)
   * @param {number} [opts.lat] for the sun (drying, the daily temperature curve)
   * @param {number} [opts.lon]
   * @param {number} [opts.timezoneOffsetHours]
   */
  constructor(opts = {}) {
    this.seed = seedFrom('weather-year', opts.seed !== undefined ? opts.seed : 'spb');
    this.lat = opts.lat !== undefined ? opts.lat : 59.94;
    this.lon = opts.lon !== undefined ? opts.lon : 30.32;
    this.tz = opts.timezoneOffsetHours !== undefined ? opts.timezoneOffsetHours : 3;
    /** Generator diagnostics: hours lost to squeezing overfull days and to fog that found no grey dawn. */
    this.notes = { squeezed: 0, fogLost: 0 };

    const raw = [];
    for (let m = 0; m < 12; m++) buildMonth(m, new Rng(seedFrom(this.seed, 'month', m)), raw, this.notes);
    /** The year as spells in order; the first starts at 0, the last ends at 8760. @type {Spell[]} */
    this.spells = [];
    for (const p of raw) {
      const last = this.spells[this.spells.length - 1];
      if (last && last.look === p.look && last.thunder === p.thunder) {
        last.t1 = p.t1;
        continue;
      }
      if (last) p.t0 = last.t1; // close rounding gaps
      this.spells.push(p);
    }
    this.spells[0].t0 = 0;
    this.spells[this.spells.length - 1].t1 = YEAR_HOURS;
    const sr = new Rng(seedFrom(this.seed, 'spells'));
    for (const s of this.spells) {
      const L = LOOKS[s.look];
      s.c0 = L.cloud[0];
      s.c1 = L.cloud[1];
      const k = sr.range(0.85, 1.15);
      s.dark = Math.min(1, L.dark * k);
      s.rain = Math.min(1, L.rain * sr.range(0.8, 1.2));
      s.snow = Math.min(1, L.snow * sr.range(0.75, 1.25));
      s.ld = Math.log(1.98 / (L.vis[0] + (L.vis[1] - L.vis[0]) * sr.next()));
      s.tmin = L.tmin;
      s.tmax = L.tmax;
      s.th = s.thunder ? 1 : 0;
    }
    const n = this.spells.length;
    this._n = n;
    this._t0 = new Float64Array(n);
    for (let i = 0; i < n; i++) this._t0[i] = this.spells[i].t0;

    // Wind: a knot every few hours, direction and speed drawn from §9.6, eased between the knots.
    const wr = new Rng(seedFrom(this.seed, 'wind'));
    const wt = [];
    const wd = [];
    const ws = [];
    let t = 0;
    let dir = 0;
    while (t < YEAR_HOURS) {
      const state = this.spells[this.indexAt(t)].state;
      const m = monthOf(t);
      if (wt.length && wr.chance(0.55)) dir += wr.range(-30, 30);
      else {
        // take the short way round from the previous direction
        const target = windFrom(wr, m, state);
        dir += ((((target - dir) % 360) + 540) % 360) - 180;
      }
      wt.push(t);
      wd.push(dir);
      ws.push(windSpeed(wr, state));
      t += wr.range(3, 9);
    }
    this._wt = Float64Array.from(wt);
    this._wd = Float64Array.from(wd);
    this._ws = Float64Array.from(ws);
    this._noiseSeed = this.seed & 0xffff;
    this._snowDepth = null;
  }

  /** Index of the spell that holds at `t` (binary search). */
  indexAt(t) {
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    const a = this._t0;
    let lo = 0;
    let hi = this._n - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (a[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** The spell that holds at `t`. @returns {Spell} */
  spellAt(t) {
    return this.spells[this.indexAt(t)];
  }

  /**
   * The weather at a time, as continuous fields.
   * @param {number} t hours since 1 January 00:00 (any number; wrapped into the year)
   * @param {WeatherSample} [out]
   * @returns {WeatherSample}
   */
  sample(t, out = makeSample()) {
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    const n = this._n;
    const spells = this.spells;
    const i = this.indexAt(t);
    const cur = spells[i];
    // A slow drift of the cloud cover inside the range of the state, so that a long spell is not frozen.
    const drift = noise1(t / 2.7, this._noiseSeed);
    // Telescoping sum over the changes of spell around t: value = first + sum of (step * progress).
    const first = spells[(((i - 3) % n) + n) % n];
    let cloud = first.c0 + (first.c1 - first.c0) * drift;
    let dark = first.dark;
    let rain = first.rain;
    let snow = first.snow;
    let ld = first.ld;
    let tmin = first.tmin;
    let tmax = first.tmax;
    let th = first.th;
    let wet = LOOKS[first.look].wet;
    let wetMin = LOOKS[first.look].wetMin;
    for (let k = i - 2; k <= i + 3; k++) {
      const b = spells[((k % n) + n) % n];
      const a = spells[(((k - 1) % n) + n) % n];
      // time of the change, unwrapped around t
      let s = b.t0;
      if (k > i && s < cur.t0) s += YEAR_HOURS;
      else if (k <= i && s > cur.t0) s -= YEAR_HOURS;
      let w = windowOf(0, a, b);
      let p = sstep((t - (s - w[0])) / (w[0] + w[1]));
      if (p > 0) {
        cloud += (b.c0 + (b.c1 - b.c0) * drift - (a.c0 + (a.c1 - a.c0) * drift)) * p;
        dark += (b.dark - a.dark) * p;
      }
      w = windowOf(1, a, b);
      p = sstep((t - (s - w[0])) / (w[0] + w[1]));
      if (p > 0) {
        rain += (b.rain - a.rain) * p;
        th += (b.th - a.th) * p;
        const la = LOOKS[a.look];
        const lb = LOOKS[b.look];
        wet += (lb.wet - la.wet) * p;
        wetMin += (lb.wetMin - la.wetMin) * p;
      }
      w = windowOf(2, a, b);
      p = sstep((t - (s - w[0])) / (w[0] + w[1]));
      if (p > 0) snow += (b.snow - a.snow) * p;
      w = windowOf(3, a, b);
      p = sstep((t - (s - w[0])) / (w[0] + w[1]));
      if (p > 0) ld += (b.ld - a.ld) * p;
      w = windowOf(4, a, b);
      p = sstep((t - (s - w[0])) / (w[0] + w[1]));
      if (p > 0) {
        tmin += (b.tmin - a.tmin) * p;
        tmax += (b.tmax - a.tmax) * p;
      }
    }
    out.state = cur.state;
    out.look = cur.look;
    out.index = i;
    out.cloud = cloud < 0 ? 0 : cloud > 1 ? 1 : cloud;
    out.dark = dark < 0 ? 0 : dark > 1 ? 1 : dark;
    out.rain = rain < 1e-4 ? 0 : rain > 1 ? 1 : rain;
    out.snow = snow < 1e-4 ? 0 : snow > 1 ? 1 : snow;
    out.fogDensity = Math.exp(ld);
    out.thunder = th < 1e-3 ? 0 : th > 1 ? 1 : th;
    out.wetTarget = wet < 0 ? 0 : wet;
    out.wetMinutes = wetMin;
    out.sunshine = sunshineOf(out.cloud);

    // Temperature: the month's mean, the day's swing (flattened by cloud), weather of a few days' scale;
    // then kept below zero while dry snow falls and above it while it rains.
    const hour = t % 24;
    const mean = monthly(TEMP_MEAN, t);
    const amp = 4.5 + 3 * sstep((8 - mean) / 8); // winter air masses differ more than summer ones
    const synoptic = (noise1(t / 70, this._noiseSeed + 977) - 0.5) * 2 * amp + (noise1(t / 17, this._noiseSeed + 3301) - 0.5) * 3;
    let temp = mean + synoptic - Math.cos(((hour - 3.5) / 24) * Math.PI * 2) * monthly(TEMP_SWING, t) * (1.5 - out.cloud);
    if (temp < tmin) temp = tmin;
    if (temp > tmax) temp = tmax;
    out.temp = temp;

    // Wind
    const wt = this._wt;
    let lo = 0;
    let hi = wt.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (wt[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    const j = lo + 1 < wt.length ? lo + 1 : 0;
    const tNext = j === 0 ? YEAR_HOURS : wt[j];
    // hold the knot's wind for most of its stretch, then turn to the next one
    const f = sstep(((t - wt[lo]) / (tNext - wt[lo]) - 0.55) / 0.45);
    let dd = this._wd[j] - this._wd[lo];
    if (j === 0) dd = ((((dd % 360) + 540) % 360) - 180); // the year closes the short way round
    const from = this._wd[lo] + dd * f;
    out.windFrom = ((from % 360) + 360) % 360;
    out.windSpeed = this._ws[lo] + (this._ws[j] - this._ws[lo]) * f;
    return out;
  }

  /**
   * Sun altitude at a time of the year, radians (for drying and for the sunshine statistics).
   * @param {number} t
   */
  sunAltitude(t) {
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    return sunPosition(this.lat, this.lon, Math.floor(t / 24) + 1, t % 24, this.tz, _sun).altitude;
  }

  /**
   * Depth of the lying snow through the year, centimetres per hour of the year (computed on first use).
   * Snow builds up while it falls, settles and is carried away over about a week, melts above zero and in
   * rain; so cover forms in late November or December, survives the mid-winter thaws thinner and dirtier, and
   * goes in the first half of April (§9.9, §9.5).
   * @returns {Float32Array} 8760 values
   */
  snowDepthSeries() {
    if (this._snowDepth) return this._snowDepth;
    const depth = new Float32Array(YEAR_HOURS);
    const s = makeSample();
    const snow = { pack: 0, fluff: 0 };
    const start = MONTH_START[7]; // 1 August: certainly no snow
    for (let k = 0; k < YEAR_HOURS; k++) {
      const t = (start + k) % YEAR_HOURS;
      this.sample(t + 0.5, s);
      depth[t] = stepSnow(snow, s, 1);
    }
    this._snowDepth = depth;
    return depth;
  }

  /** Depth of the lying snow at a time, cm (linear between the hours). */
  snowDepthAt(t) {
    const series = this.snowDepthSeries();
    t = ((t % YEAR_HOURS) + YEAR_HOURS) % YEAR_HOURS;
    const i = Math.floor(t);
    const f = t - i;
    // series[i] is the depth at the end of hour i
    const a = series[(i + YEAR_HOURS - 1) % YEAR_HOURS];
    return a + (series[i] - a) * f;
  }
}

/**
 * Fresh snow that falls in an hour at intensity 1, cm. §9.7 gives 1-2 cm/h for a proper snowfall; over all
 * the hours §9.4 counts as snow the winter's 170 mm of water make less than half of that. Fitted, with the melt
 * of `stepSnow`, to the monthly depths of §9.5.
 */
const SNOW_RATE = 0.8;

/**
 * One step of the snow depth model. Fresh snow is mostly air: 30 % of a fall stays as the pack, the rest
 * settles within two days. Above zero the pack melts, and rain eats it.
 * @param {{pack: number, fluff: number}} snow depths in cm, updated in place
 * @param {WeatherSample} s the weather during the step
 * @param {number} hours length of the step
 * @returns {number} the new total depth, cm
 */
export function stepSnow(snow, s, hours) {
  // Wet snow packs at once and half of it runs off; snow on warm ground does not lie at all.
  const wet = s.rain > 0.02;
  const fall = SNOW_RATE * s.snow * (s.temp > 1.5 ? 0 : wet ? 0.5 : 1) * hours;
  snow.pack += fall * (wet ? 0.6 : 0.3);
  snow.fluff += fall * (wet ? 0 : 0.7);
  snow.fluff -= (snow.fluff * hours) / 48;
  // fitted to the monthly depths of §9.5 (25 / 31 / 30 / 10 cm from January to April): about 0.3 cm a day per
  // degree above zero, rain on a frozen pack mostly freezes into it, and the pack settles slowly
  let melt = ((s.temp > 0 ? 0.012 * s.temp : 0) + 0.4 * s.rain * (s.temp > 0 ? 1 : 0.3) + 0.0004 * snow.pack) * hours;
  const fromFluff = Math.min(snow.fluff, melt * 2); // loose snow goes twice as fast
  snow.fluff -= fromFluff;
  melt -= fromFluff / 2;
  snow.pack = Math.max(0, snow.pack - melt);
  if (snow.fluff < 1e-4) snow.fluff = 0;
  return snow.pack + snow.fluff;
}

/**
 * Statistics of a calendar, for the tests and for tuning: shares of the states by month, days with
 * precipitation, share of daylight with direct sun, mean snow depth, wind distribution.
 * @param {WeatherCalendar} cal
 */
export function calendarStats(cal) {
  const months = [];
  const s = makeSample();
  for (let m = 0; m < 12; m++) {
    const h0 = MONTH_START[m];
    const h1 = MONTH_START[m + 1];
    const share = Object.fromEntries(STATES.map((k) => [k, 0]));
    for (const sp of cal.spells) {
      const a = Math.max(sp.t0, h0);
      const b = Math.min(sp.t1, h1);
      if (b > a) share[sp.state] += b - a;
    }
    for (const k of STATES) share[k] = (share[k] / (h1 - h0)) * 100;
    // days with precipitation: at least six minutes of it between two midnights
    let precipDays = 0;
    for (let d = h0; d < h1; d += 24) {
      let hours = 0;
      for (const sp of cal.spells) {
        if (!PRECIP_STATES.includes(sp.state)) continue;
        const a = Math.max(sp.t0, d);
        const b = Math.min(sp.t1, d + 24);
        if (b > a) hours += b - a;
      }
      if (hours >= 0.1) precipDays++;
    }
    let daylight = 0;
    let sun = 0;
    let depth = 0;
    let steps = 0;
    for (let t = h0 + 0.25; t < h1; t += 0.5) {
      cal.sample(t, s);
      steps++;
      depth += cal.snowDepthAt(t);
      if (cal.sunAltitude(t) > 1 * DEG2RAD) {
        daylight++;
        sun += s.sunshine;
      }
    }
    months.push({ share, precipDays, sunshine: (sun / Math.max(1, daylight)) * 100, snowDepth: depth / steps });
  }
  // wind over the year
  const speedBins = [0, 0, 0, 0, 0];
  const dirBins = { west: 0, northEast: 0, south: 0 };
  let n = 0;
  let mean = 0;
  for (let t = 0.5; t < YEAR_HOURS; t += 1) {
    cal.sample(t, s);
    n++;
    mean += s.windSpeed;
    const v = s.windSpeed;
    speedBins[v < 1 ? 0 : v < 3 ? 1 : v < 6 ? 2 : v < 10 ? 3 : 4]++;
    const d = s.windFrom;
    if (d >= 202.5 && d < 337.5) dirBins.west++;
    else if (d >= 337.5 || d < 112.5) dirBins.northEast++;
    else dirBins.south++;
  }
  return {
    months,
    wind: {
      mean: mean / n,
      speedShare: speedBins.map((c) => (c / n) * 100),
      west: (dirBins.west / n) * 100,
      northEast: (dirBins.northEast / n) * 100,
      south: (dirBins.south / n) * 100,
    },
    spells: cal.spells.length,
    notes: cal.notes,
  };
}

export { LOOK_IDS };
