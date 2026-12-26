/**
 * How many people, where and when (docs/style/life.md 2.1-2.4, 6.1, 6.2, 4.7; street.md 2.1). Pure functions.
 *
 * Every walk lane of the navigation graph gets a ZONE once (from its class, its name, the street it runs
 * beside, the park or square it lies in); the density of a zone is the life.md 6.2 table (people present per
 * 100 m of one pavement, July, weekday, dry overcast), interpolated between its hour bands, times the month,
 * weekend and weather factors of section 2 for the zone's mix of residents and tourists.
 *
 * ```js
 * const d = new Demand();
 * d.setClock({ hour: 18, dayOfYear: 172, weekday: 5, weather: { residents: 1, tourists: 1, sitting: 1 } });
 * d.density(ZONE.N1)            // people per 100 m of one pavement right now
 * d.mix(ZONE.N1, out)           // shares of the kinds of people (life.md 6.1)
 * ```
 */
import { KIND } from './look.js';

/** Zones of the 6.2 table. */
export const ZONE = Object.freeze({
  NONE: 0, // no one lingers: crossings, steps between levels
  N1: 1, // Nevsky, Admiralty - Fontanka
  N2: 2, // Nevsky, Fontanka - Vosstaniya
  N3: 3, // Old Nevsky
  A: 4, // other tier A streets
  P: 5, // Malaya Sadovaya, Malaya Konyushennaya (per 100 m of the whole street)
  GRIB: 6, // Griboyedov Canal, Nevsky -> the Saviour on the Blood (both banks together)
  B: 7, // main streets
  C: 8, // ordinary streets
  NIGHT: 9, // nightlife streets (Fri, Sat; tier C otherwise)
  D: 10, // yards and lanes (per yard)
  NEVA: 11, // Neva embankments, water side
  EMB: 12, // other embankments
  E: 13, // Soviet districts
  GARDEN: 14, // paths in gardens and parks
  SQUARE: 15, // paths and walks across squares
  PEDESTRIAN: 16, // other pedestrian streets
});

/**
 * More people in the lit streets on the evenings of the New Year, and in its night till three (life.md 10.6; the
 * factors are estimates).
 */
export function newYearCrowd(day, hour) {
  const h = ((hour % 24) + 24) % 24;
  if (day >= 365 && h >= 22) return 1.6;
  if (day <= 1 && h < 4) return h < 2 ? 3 : 2;
  return (day >= 354 || day <= 8) && h >= 15 && h < 23 ? 1.3 : 1;
}
const NEW_YEAR_ZONES = new Set([ZONE.N1, ZONE.P, ZONE.GRIB, ZONE.NEVA, ZONE.SQUARE, ZONE.PEDESTRIAN]);

/** Hour bands of the 6.2 table: 02-06, 06-08, 08-10, 10-13, 13-17, 17-20, 20-23, 23-02; values at the centres. */
const BAND_CENTRES = [4, 7, 9, 11.5, 15, 18.5, 21.5, 24.5];

/** life.md 6.2, people per 100 m of one pavement. */
const TABLE = {
  [ZONE.N1]: [3, 10, 40, 65, 90, 110, 80, 30],
  [ZONE.N2]: [2, 8, 35, 45, 55, 70, 50, 20],
  [ZONE.N3]: [1, 4, 14, 15, 16, 22, 14, 5],
  [ZONE.A]: [1, 3, 14, 25, 35, 40, 30, 10],
  [ZONE.P]: [2, 4, 15, 40, 60, 70, 60, 20],
  [ZONE.GRIB]: [1, 2, 8, 40, 70, 70, 45, 10],
  [ZONE.B]: [0.5, 4, 14, 12, 14, 18, 11, 3],
  [ZONE.C]: [0.2, 1.5, 5, 4, 4, 7, 5, 1.5],
  [ZONE.NIGHT]: [10, 1, 4, 8, 15, 35, 70, 80],
  // per yard; a yard path is 30-60 m, so per 100 m of yard path about twice the per-yard figure
  [ZONE.D]: [0, 0.6, 1, 0.6, 0.6, 1.2, 0.8, 0.2],
  [ZONE.NEVA]: [1, 2, 5, 15, 25, 30, 30, 15],
  [ZONE.EMB]: [0.3, 1, 4, 6, 8, 10, 8, 3],
  [ZONE.E]: [0.2, 3, 6, 3, 4, 7, 4, 0.5],
  // gardens: 5-8 per 1000 m2 on the paths (6.2 "Squares and gardens"); about 5 m of path per 100 m2 of garden
  [ZONE.GARDEN]: [0.1, 0.6, 2, 5, 8, 9, 6, 0.6],
  [ZONE.SQUARE]: [0.5, 2, 6, 10, 14, 16, 12, 4],
  [ZONE.PEDESTRIAN]: [1, 2, 8, 20, 30, 35, 30, 10],
};

/**
 * Share of tourists in each zone at 15:00 in July (life.md 6.1: tourists, guided groups and half the
 * students); the rest follow the residents' factors.
 */
const TOURIST_SHARE = {
  [ZONE.N1]: 0.52,
  [ZONE.N2]: 0.35,
  [ZONE.N3]: 0.12,
  [ZONE.A]: 0.5,
  [ZONE.P]: 0.5,
  [ZONE.GRIB]: 0.6,
  [ZONE.B]: 0.25,
  [ZONE.C]: 0.1,
  [ZONE.NIGHT]: 0.3,
  [ZONE.D]: 0.02,
  [ZONE.NEVA]: 0.6,
  [ZONE.EMB]: 0.45,
  [ZONE.E]: 0.05,
  [ZONE.GARDEN]: 0.5,
  [ZONE.SQUARE]: 0.6,
  [ZONE.PEDESTRIAN]: 0.4,
};

/** Zones where the White Nights floor of 0.10 applies (embankments and squares, life.md 2.3). */
const OPEN_ZONES = new Set([ZONE.NEVA, ZONE.EMB, ZONE.GRIB, ZONE.SQUARE]);

// life.md 2.2: month factors (index 0 = January)
const MONTH_TOURISTS = [0.45, 0.3, 0.35, 0.5, 0.85, 1.0, 1.0, 0.95, 0.65, 0.45, 0.35, 0.4];
const MONTH_RESIDENTS = [0.85, 0.85, 0.9, 1.0, 1.05, 1.0, 0.9, 0.9, 1.05, 1.0, 0.95, 0.95];
const MONTH_FIGURES = [0.15, 0.15, 0.25, 0.5, 0.9, 1.0, 1.0, 1.0, 0.7, 0.4, 0.2, 0.25];

// life.md 2.3: hourly factors (0..23)
const RES_WD = [0.1, 0.05, 0.03, 0.02, 0.02, 0.04, 0.15, 0.45, 0.85, 0.9, 0.65, 0.6, 0.7, 0.8, 0.75, 0.75, 0.8, 0.95, 1.0, 0.95, 0.8, 0.6, 0.4, 0.22];
const RES_WE = [0.25, 0.15, 0.1, 0.06, 0.04, 0.03, 0.05, 0.1, 0.2, 0.35, 0.55, 0.75, 0.9, 1, 1, 1, 1, 1, 1, 0.95, 0.9, 0.75, 0.55, 0.4];
const TOURISTS_H = [0.3, 0.25, 0.15, 0.08, 0.04, 0.03, 0.04, 0.08, 0.15, 0.3, 0.55, 0.75, 0.9, 1, 1, 1, 1, 1, 1, 0.95, 0.9, 0.8, 0.65, 0.45];

/** Day of year (1..365) -> month index 0..11 and day of month (non-leap year). */
const MONTH_START = [1, 32, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335, 366];
export function monthOf(dayOfYear) {
  const d = Math.max(1, Math.min(365, Math.round(dayOfYear)));
  let m = 0;
  while (m < 11 && d >= MONTH_START[m + 1]) m++;
  return { month: m, day: d - MONTH_START[m] + 1 };
}

/** Linear interpolation in a 24-value hourly table, cyclic. */
export function hourly(table, hour) {
  const h = ((hour % 24) + 24) % 24;
  const i = Math.floor(h);
  const f = h - i;
  return table[i] * (1 - f) + table[(i + 1) % 24] * f;
}

/** The 6.2 table value of a zone at an hour, interpolated between the centres of the bands. */
export function bandValue(zone, hour) {
  const row = TABLE[zone];
  if (!row) return 0;
  let h = ((hour % 24) + 24) % 24;
  if (h < BAND_CENTRES[0]) h += 24;
  // centres 4 .. 24.5, then wrap to 28 (= 4 next day)
  for (let k = 0; k < BAND_CENTRES.length; k++) {
    const c0 = BAND_CENTRES[k];
    const c1 = k + 1 < BAND_CENTRES.length ? BAND_CENTRES[k + 1] : BAND_CENTRES[0] + 24;
    if (h >= c0 && h <= c1) {
      const f = (h - c0) / (c1 - c0);
      return row[k] * (1 - f) + row[(k + 1) % row.length] * f;
    }
  }
  return row[0];
}

/** Is the day within the White Nights (25 May - 17 July)? */
export function whiteNights(dayOfYear) {
  return dayOfYear >= 145 && dayOfYear <= 198;
}

/** life.md 2.1: deep winter 1 Dec - 15 Mar. */
export function deepWinter(dayOfYear) {
  return dayOfYear >= 335 || dayOfYear <= 74;
}

/**
 * The tourist factor of an hour with the corrections of 2.3 (White Nights, winter).
 * @param {number} hour @param {number} dayOfYear @param {boolean} open embankment or square
 */
export function touristHour(hour, dayOfYear, open) {
  let f = hourly(TOURISTS_H, hour);
  const h = ((hour % 24) + 24) % 24;
  if (whiteNights(dayOfYear)) {
    if (h >= 22 || h < 2) f *= 1.6;
    if (open) f = Math.max(f, 0.1);
  } else if (deepWinter(dayOfYear) && !(dayOfYear >= 359 || dayOfYear <= 8)) {
    // winter: the peak is 12-16, and 0.3 of the table after 20:00
    if (h >= 20 || h < 4) f *= 0.3;
    else if (h < 12) f *= 0.8;
    else if (h >= 16) f *= 0.85;
  }
  return Math.min(1.6, f);
}

/**
 * @typedef {Object} Clock
 * @property {number} hour local hours 0..24
 * @property {number} dayOfYear 1..365
 * @property {number} [weekday] 0 Monday .. 6 Sunday (default: from the day of the year, 2026)
 * @property {{residents: number, tourists: number, sitting: number}} [weather] life.md 2.4 factors
 */

/** 1 January 2026 was a Thursday (weekday 3 with Monday = 0). */
export function weekdayOf(dayOfYear) {
  return (3 + Math.round(dayOfYear) - 1) % 7;
}

/** The hours of the wedding parties at the sights, Fridays and Saturdays (life.md 6.5). */
export const WEDDING_HOURS = Object.freeze([12, 18]);

/**
 * Are wedding parties out now (life.md 6.5: Fridays and Saturdays 12-18, not in rain or snow, none in the cold
 * months)? The season 0..1 (0 the first parties of the spring, 1 the summer), or -1 when there are none. Asked by
 * the scenes for the couples and by the traffic for their cars.
 * @param {number} dayOfYear @param {number} hour @param {{rain?: number, snow?: number}} [weather] 0..1 each
 */
export function weddingSeason(dayOfYear, hour, weather) {
  const wd = weekdayOf(dayOfYear);
  if ((wd !== 4 && wd !== 5) || hour < WEDDING_HOURS[0] || hour >= WEDDING_HOURS[1]) return -1;
  if (weather && ((weather.rain || 0) > 0.3 || (weather.snow || 0) > 0.2)) return -1;
  const fig = MONTH_FIGURES[monthOf(dayOfYear).month];
  return fig < 0.45 ? -1 : (fig - 0.45) / 0.55;
}

/** Russian public holidays that count as weekend days (life.md 2.3 "we"), by day of year. */
const HOLIDAYS = new Set([1, 2, 3, 4, 5, 6, 7, 8, 54, 67, 121, 129, 163, 308]);

export class Demand {
  constructor() {
    this.hour = 13;
    this.day = 172;
    this.weekday = 0;
    this.weekend = false;
    this.month = 5;
    this.weather = { residents: 1, tourists: 1, sitting: 1 };
    /** Density per zone right now (people per 100 m), recomputed by `setClock`. */
    this.zone = new Float32Array(32);
    /** Tourist share per zone right now. */
    this.tourists = new Float32Array(32);
    /** Street figures (musicians, costumed pairs, ...) factor of the month. */
    this.figures = 1;
    /** Sitting and standing factor (life.md 2.4). */
    this.sitting = 1;
    /** Factor of the residents' hour column (for workers, cleaners). */
    this.residentHour = 1;
  }

  /** @param {Clock} c */
  setClock(c) {
    this.hour = c.hour;
    this.day = c.dayOfYear;
    this.weekday = c.weekday !== undefined ? c.weekday : weekdayOf(c.dayOfYear);
    this.weekend = this.weekday >= 5 || HOLIDAYS.has(Math.round(c.dayOfYear));
    const { month, day } = monthOf(c.dayOfYear);
    this.month = month;
    if (c.weather) this.weather = c.weather;
    const w = this.weather;
    let tm = MONTH_TOURISTS[month];
    if (month === 0 && day <= 8) tm = 0.9;
    if (month === 11 && day >= 25) tm = 0.7;
    const rm = MONTH_RESIDENTS[month];
    this.figures = MONTH_FIGURES[month];
    this.sitting = w.sitting !== undefined ? w.sitting : 1;
    const resH = this.weekend ? hourly(RES_WE, c.hour) : hourly(RES_WD, c.hour);
    this.residentHour = resH;
    // the 6.2 table already holds the hours of a July weekday; the weekend lifts 10-20 h by 1.15
    const h = ((c.hour % 24) + 24) % 24;
    const feast = newYearCrowd(c.dayOfYear, c.hour);
    const weekendK = this.weekend && h >= 10 && h < 20 ? 1.15 : 1;
    for (const key of Object.keys(TABLE)) {
      const z = +key;
      const ts = TOURIST_SHARE[z] || 0;
      const open = OPEN_ZONES.has(z);
      let v = bandValue(z, c.hour);
      if (z === ZONE.NIGHT && !(this.weekday === 4 || this.weekday === 5)) {
        // nightlife streets are ordinary streets with busy evenings on other days
        v = Math.max(bandValue(ZONE.C, c.hour), v * 0.35);
      }
      // the month: residents and tourists separately, relative to July
      let tShare = ts;
      // in January half of the tourist share walks with purpose (6.1)
      let tFactor = tm / 1.0;
      let rFactor = rm / 0.9;
      // the tourists' own hours, relative to the table's July pattern
      const tH = touristHour(c.hour, c.dayOfYear, open);
      const tHJuly = touristHour(c.hour, 190, open);
      if (tHJuly > 0.02) tFactor *= Math.min(2, tH / tHJuly);
      let k = (1 - tShare) * rFactor * w.residents + tShare * tFactor * w.tourists;
      if (open && whiteNights(c.dayOfYear) && (h >= 23 || h < 2)) k *= 2; // 6.2: x2 on the Neva in the White Nights
      this.zone[z] = v * k * weekendK * (feast > 1 && NEW_YEAR_ZONES.has(z) ? feast : 1);
      const tNow = tShare * tFactor * w.tourists;
      this.tourists[z] = k > 0 ? tNow / k : 0;
    }
  }

  /** People per 100 m of one pavement in a zone, right now (density setting not applied). */
  density(zone) {
    return this.zone[zone] || 0;
  }

  /**
   * Shares of PEOPLE of each kind in a zone right now (life.md 6.1), fractions summing to 1, indexed by KIND.
   * A guide's share counts the whole guided group; PARENT counts the families (with their children).
   * @param {number} zone @param {Float32Array} out (length >= 13)
   * @returns {Float32Array} out
   */
  shares(zone, out) {
    out.fill(0);
    const row = MIX[MIX_GROUP[zone] || 'plain'];
    const h = ((this.hour % 24) + 24) % 24;
    const july = TOURIST_SHARE[zone] || 0.1;
    const tScale = Math.max(0, Math.min(2, (this.tourists[zone] || 0) / july));
    const day = h >= 8 && h < 21;
    out[KIND.RESIDENT] = row[0];
    out[KIND.TOURIST] = row[1] * tScale;
    out[KIND.GUIDE] = h >= 10 && h < 19 ? row[2] * tScale : 0;
    out[KIND.STUDENT] = row[3] * (h >= 9 && h < 23 ? 1 : 0.3);
    // people working on the street: cleaners in the morning, couriers at meal times, police on the main places
    const work = row[4];
    const cleaner = h >= 6 && h < 10 ? 0.45 : 0;
    const courier = (h >= 12 && h < 14) || (h >= 18 && h < 22) ? 0.5 : 0.18;
    const police = zone === ZONE.N1 || zone === ZONE.SQUARE || zone === ZONE.A ? 0.12 : 0.02;
    out[KIND.CLEANER] = work * cleaner;
    out[KIND.COURIER] = work * courier;
    out[KIND.POLICE] = work * police;
    out[KIND.CADET] = zone === ZONE.NEVA || zone === ZONE.EMB || zone === ZONE.A ? 0.4 : 0.05;
    out[KIND.ELDERLY] = row[5] * (h >= 8 && h < 20 ? 1 : 0.25);
    out[KIND.PARENT] = row[6] * (day ? 1 : 0.08) * (this.month >= 4 && this.month <= 8 ? 1 : 0.6);
    let sum = 0;
    for (let i = 0; i < out.length; i++) sum += out[i];
    if (sum > 0) for (let i = 0; i < out.length; i++) out[i] /= sum;
    return out;
  }

  /**
   * What to spawn: cumulative weights of GROUPS by the kind of their leader (shares divided by the mean group
   * size of each kind), for a draw with one uniform number.
   * @param {number} zone @param {Float32Array} out (length >= 13)
   * @returns {Float32Array} out
   */
  mix(zone, out) {
    this.shares(zone, out);
    let acc = 0;
    for (let i = 0; i < out.length; i++) {
      acc += out[i] / (GROUP_MEAN[i] || 1);
      out[i] = acc;
    }
    return out;
  }
}

/** Shares of people (%) by zone group, life.md 6.1: residents, tourists, guided, students, workers, elderly, families. */
const MIX = {
  centre: [30, 40, 8, 8, 4, 5, 5],
  main: [60, 20, 2, 7, 3, 6, 2],
  plain: [75, 8, 1, 4, 3, 7, 2],
  green: [15, 45, 10, 10, 3, 7, 10],
};
const MIX_GROUP = {
  [ZONE.N1]: 'centre',
  [ZONE.A]: 'centre',
  [ZONE.P]: 'centre',
  [ZONE.SQUARE]: 'centre',
  [ZONE.PEDESTRIAN]: 'centre',
  [ZONE.N2]: 'main',
  [ZONE.N3]: 'main',
  [ZONE.B]: 'main',
  [ZONE.NIGHT]: 'main',
  [ZONE.C]: 'plain',
  [ZONE.D]: 'plain',
  [ZONE.E]: 'plain',
  [ZONE.NEVA]: 'green',
  [ZONE.EMB]: 'green',
  [ZONE.GRIB]: 'green',
  [ZONE.GARDEN]: 'green',
};

/**
 * Mean group size by the kind of the group's leader (life.md 6.1: alone 45 %, two 35 %, three or four 15 %,
 * larger 5 %). The crowd draws the sizes with these means.
 */
export const GROUP_MEAN = Object.freeze([1.4, 2.3, 2.4, 1.3, 2.3, 1, 1, 1, 2, 13, 1, 1, 3.5]);

/* ------------------------------------------------------------------------------------- zones of streets */

/** Tier A names of street.md 2.1 (Nevsky is handled apart). */
const TIER_A = new Set(
  [
    'Дворцовая площадь',
    'Дворцовый проезд',
    'Адмиралтейский проспект',
    'Большая Морская улица',
    'Малая Морская улица',
    'Большая Конюшенная улица',
    'Михайловская улица',
    'Итальянская улица',
    'площадь Искусств',
    'Инженерная улица',
    'Исаакиевская площадь',
    'Сенатская площадь',
    'площадь Островского',
    'улица Зодчего Росси',
    'Казанская площадь',
    'Миллионная улица',
    'Биржевая площадь',
    'Соляной переулок',
    'Конногвардейский бульвар',
  ].map((s) => s.toLowerCase()),
);
const TIER_P = new Set(['малая садовая улица', 'малая конюшенная улица']);
const NEVA_EMB = new Set(['дворцовая набережная', 'адмиралтейская набережная', 'английская набережная', 'университетская набережная']);
const NIGHT_STREETS = new Set(['улица рубинштейна', 'улица некрасова', 'улица белинского', 'улица жуковского', 'улица ломоносова', 'думская улица']);

/**
 * City-specific stretches by position (Saint Petersburg). World x of the Fontanka crossing (Anichkov Bridge)
 * and of Vosstaniya Square on Nevsky, and the reach of the Griboyedov Canal between Nevsky and the Saviour
 * on the Blood. Other cities: leave `stretches` empty and the names do the rest.
 */
export const SPB_STRETCHES = Object.freeze({
  nevskyFontankaX: 1534,
  nevskyVosstaniyaX: 2492,
  // the Griboyedov embankment between Nevsky (south end) and the Church of the Saviour (north end)
  // (world z = -north: the church stands at z -120, Kazansky Bridge at z 410)
  gribZ: [-175, 420],
});

/**
 * The zone of a street by its own attributes.
 * @param {string} cls class (`primary`, `footway`, ...)
 * @param {string} name street name ('' when unnamed)
 * @param {number} lanes lanes both ways
 * @param {number} x world x of the edge's middle
 * @param {number} z world z
 * @param {Object} [stretches] SPB_STRETCHES or null
 */
export function streetZone(cls, name, lanes, x, z, stretches = SPB_STRETCHES) {
  const n = (name || '').toLowerCase();
  if (n === 'невский проспект') {
    if (!stretches) return ZONE.N1;
    if (x < stretches.nevskyFontankaX) return ZONE.N1;
    if (x < stretches.nevskyVosstaniyaX) return ZONE.N2;
    return ZONE.N3;
  }
  if (TIER_P.has(n)) return ZONE.P;
  if (TIER_A.has(n)) return ZONE.A;
  if (NEVA_EMB.has(n)) return ZONE.NEVA;
  if (n.includes('набережная канала грибоедова') && stretches && z >= stretches.gribZ[0] && z <= stretches.gribZ[1] && x < stretches.nevskyFontankaX) return ZONE.GRIB;
  if (n.includes('набережная')) return ZONE.EMB;
  if (NIGHT_STREETS.has(n)) return ZONE.NIGHT;
  if (cls === 'pedestrian') return ZONE.PEDESTRIAN;
  if (cls === 'primary' || cls === 'secondary' || cls === 'trunk' || cls === 'primary_link' || cls === 'secondary_link' || cls === 'trunk_link' || lanes >= 4) return ZONE.B;
  if (cls === 'tertiary' || cls === 'residential' || cls === 'unclassified' || cls === 'road' || cls === 'tertiary_link') return ZONE.C;
  if (cls === 'service' || cls === 'living_street' || cls === 'track') return ZONE.D;
  return ZONE.C;
}

/**
 * Side factor of Nevsky (life.md 6.2): the north pavement is the sunny side, 1.3 x the table, the south 0.8 x.
 * @param {number} zone @param {number} northSide 1 when the pavement lies north of the carriageway
 */
export function sideFactor(zone, northSide) {
  if (zone !== ZONE.N1 && zone !== ZONE.N2) return 1;
  return northSide ? 1.3 : 0.8;
}

/** Metro entrances (life.md 4.7, 6.2, 13 rule 3): a station doubles the foot traffic within about 150 m. */
export function metroFactor(dist) {
  if (dist > 150) return 1;
  if (dist < 80) return 2.5;
  return 1 + 1.5 * (1 - (dist - 80) / 70);
}
