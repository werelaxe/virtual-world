/**
 * The small animals of the city: sizes, coats, gaits and who is out when (docs/style/life.md 7.2, 7.3, 2).
 * Pure data and functions, no three.js: shared by the simulation, the renderer, the worker and the tests.
 *
 * Numbers marked [N] in life.md (sizes, colours, speeds) are used as given; where and when the animals are out
 * and how they react are the document's estimates [E], kept as given unless a comment says otherwise.
 */

/** Species ids (renderer bucket per species). */
export const SPECIES = Object.freeze({ RAT: 0, CAT: 1 });

/**
 * Brown rat (life.md 7.2): body 0.20-0.27, tail 0.17-0.22, 0.07 at the back; explores at 0.5-1.0 m/s in short
 * runs with pauses of 0.5-3 s, sprints at 2-3 m/s body low and tail straight, swims at 0.4 m/s.
 */
export const RAT = Object.freeze({
  /** Nose to rump of the model at scale 1, metres. */
  length: 0.25,
  scale: [0.86, 1.06],
  explore: [0.5, 1.0],
  pause: [0.5, 3],
  sprint: [2, 3],
  swim: 0.4,
  /** A person within this distance makes it freeze, then run (life.md: 6-8 m). */
  alarm: [6, 8],
  freeze: [0.5, 1],
  /** People standing still further than this are ignored. */
  ignoreStill: 10,
  /** The hole it runs for is never further than this along the wall. */
  holeReach: 15,
});

/**
 * Cat (life.md 7.3): body 0.46, tail 0.30, 0.25 at the shoulder; walks 0.6-1.0, trots 2, sprints 8-10 m/s for
 * under 3 s; sits or lies 80 % of the time; watches a person from 6 m; 40 % tame, 60 % shy (slip away at 3-4 m).
 */
export const CAT = Object.freeze({
  length: 0.46,
  scale: [0.88, 1.08],
  walk: [0.6, 1.0],
  trot: 2,
  sprint: [8, 10],
  sprintTime: 2.5,
  watch: 6,
  shyAt: [3, 4],
  tame: 0.4,
  /** A tame cat comes over after the person has stood still this long, seconds. */
  tameWait: 5,
});

/**
 * Cat coats with their shares (life.md 7.3). Colours are sRGB hex in overcast daylight.
 * `stripe` 0..1 tabby stripes, `white` 0..1 how far the white reaches up from the belly and paws,
 * `patch` 0..1 tortoiseshell patches of `dark` over `base`, `eye` iris colour, `nose` 0 pink .. 1 black.
 */
export const CAT_COATS = Object.freeze([
  { id: 'tabby', name: 'полосатый', share: 0.25, base: '#6E6558', dark: '#2B2621', white: '#A69B88', stripe: 0.9, whiteAmt: 0.14, patch: 0, eye: '#B9A43A', nose: 0.35 },
  { id: 'tabbyGrey', name: 'серый полосатый', share: 0.1, base: '#7D7B76', dark: '#2A2928', white: '#B8B4AA', stripe: 0.9, whiteAmt: 0.14, patch: 0, eye: '#9DAA3C', nose: 0.5 },
  { id: 'tuxedo', name: 'чёрно-белый', share: 0.2, base: '#1C1A19', dark: '#141312', white: '#E6E3DC', stripe: 0, whiteAmt: 0.42, patch: 0, eye: '#B5B23A', nose: 0.6 },
  { id: 'black', name: 'чёрный', share: 0.15, base: '#1B1918', dark: '#121110', white: '#1B1918', stripe: 0, whiteAmt: 0, patch: 0, eye: '#C9A12C', nose: 1 },
  { id: 'ginger', name: 'рыжий', share: 0.1, base: '#C47A3A', dark: '#8E4E22', white: '#E2BE8E', stripe: 0.75, whiteAmt: 0.16, patch: 0, eye: '#C08A2E', nose: 0 },
  { id: 'calico', name: 'трёхцветный', share: 0.1, base: '#B8763E', dark: '#1D1A18', white: '#E8E4DC', stripe: 0, whiteAmt: 0.42, patch: 0.55, eye: '#B29A34', nose: 0.2 },
  { id: 'blue', name: 'серо-голубой', share: 0.07, base: '#7C8794', dark: '#646E7A', white: '#8E98A3', stripe: 0, whiteAmt: 0.1, patch: 0, eye: '#C49B2E', nose: 0.55 },
  { id: 'white', name: 'белый', share: 0.015, base: '#ECE9E2', dark: '#D9D4CA', white: '#F1EEE8', stripe: 0, whiteAmt: 1, patch: 0, eye: '#6E9CC4', nose: 0 },
  { id: 'whitePatched', name: 'белый с пятнами', share: 0.015, base: '#2A2623', dark: '#5E5246', white: '#ECE9E2', stripe: 0, whiteAmt: 0.74, patch: 0.3, eye: '#A9A23A', nose: 0.1 },
  // Not a coat of a live cat: the two bronze cats of Малая Садовая (life.md 7.3).
  { id: 'bronze', name: 'бронза', share: 0, base: '#6E5232', dark: '#3E3320', white: '#9C7B48', stripe: 0, whiteAmt: 0, patch: 0.25, eye: '#6E5232', nose: 0.6, bronze: true },
]);

/** Index of a coat by id. */
export const COAT = Object.freeze(Object.fromEntries(CAT_COATS.map((c, k) => [c.id, k])));

/** Rat looks: grey-brown with a paler belly and bare pink-grey tail and feet (life.md 7.2). */
export const RAT_LOOKS = Object.freeze([
  { id: 'brown', base: '#6B5D4F', dark: '#4A3F35', white: '#A69A8B', skin: '#B39A92', share: 0.6 },
  { id: 'dark', base: '#55493E', dark: '#3A3029', white: '#988B7C', skin: '#A88E87', share: 0.25 },
  { id: 'grey', base: '#6E6862', dark: '#4C4743', white: '#ADA59A', skin: '#B59E98', share: 0.15 },
]);

/**
 * Pick from a list by `share`.
 * @template T
 * @param {ReadonlyArray<T & {share: number}>} list
 * @param {number} u uniform [0, 1)
 * @returns {number} index
 */
export function pickShare(list, u) {
  let total = 0;
  for (const it of list) total += it.share;
  let x = u * total;
  for (let k = 0; k < list.length; k++) {
    x -= list[k].share;
    if (x < 0 && list[k].share > 0) return k;
  }
  for (let k = list.length - 1; k >= 0; k--) if (list[k].share > 0) return k;
  return 0;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const sstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/**
 * How dark it is for an animal: 0 in daylight, 1 when the sun is 6 degrees under the horizon or lower.
 * @param {number} sunAltDeg
 */
export function darkness(sunAltDeg) {
  return sstep(2, -6, sunAltDeg);
}

/**
 * Rat activity 0..1 at a moment (life.md 7.2 "when"): from sunset to sunrise, most in the first three hours after
 * dark and the hour before dawn; by day 1/20 as often, and only in empty yards (the caller decides where).
 * Season: twice as many in October and November. Heavy rain and snowfall keep them in.
 * @param {{hour: number, sunAlt: number, day?: number, rain?: number, snow?: number}} w sunAlt in degrees
 * @returns {number}
 */
export function ratActivity(w) {
  const dark = darkness(w.sunAlt);
  const hour = ((w.hour % 24) + 24) % 24;
  // Evening (the sun went down after solar noon, about 13:00) is the peak; the middle of the night is quieter;
  // the hour before dawn rises again. In the White Nights "dark" is only the deep twilight of 23-03.
  let shape;
  if (hour >= 13) shape = 1;
  else if (hour < 1.5) shape = 0.9;
  else shape = w.sunAlt > -9 ? 0.85 : 0.55;
  let a = 0.05 + 0.95 * dark * shape;
  const day = w.day || 172;
  if (day >= 274 && day <= 334) a *= 2;
  const rain = w.rain || 0;
  a *= 1 - 0.6 * sstep(0.4, 1, rain);
  a *= 1 - 0.7 * clamp01(w.snow || 0);
  return a;
}

/**
 * Share of the yards whose cat is out right now, relative to the life.md base of one cat in one yard out of
 * three: out at dawn and dusk, fewer at midday and in the middle of the night, not in rain or hard frost.
 * @param {{hour: number, sunAlt: number, rain?: number, snow?: number, temp?: number}} w
 * @returns {number} 0..1
 */
export function catActivity(w) {
  const alt = w.sunAlt;
  // dawn and dusk: the sun within about 8 degrees of the horizon
  const twilight = 1 - sstep(6, 14, Math.abs(alt + 2));
  let a = 0.6 + 0.4 * twilight;
  if (alt < -10) a = 0.45;
  const rain = w.rain || 0;
  a *= 1 - 0.85 * sstep(0.08, 0.4, rain);
  a *= 1 - 0.8 * clamp01((w.snow || 0) * 2);
  const t = w.temp === undefined ? 10 : w.temp;
  a *= 1 - 0.8 * sstep(-5, -12, t);
  return clamp01(a);
}

/**
 * The cats out of the rain: a cat that would be out sits in an arch or a doorway instead (eyes in the dark).
 * @param {{rain?: number, snow?: number}} w
 */
export function shelterShare(w) {
  return clamp01(sstep(0.08, 0.4, w.rain || 0) + clamp01((w.snow || 0) * 2));
}
