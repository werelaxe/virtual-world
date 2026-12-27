import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { NoToneMapping, PerspectiveCamera, Scene, Vector3 } from 'three';
import {
  ALLOWED_NEIGHBOURS,
  LOOKS,
  MONTH_START,
  STATES,
  WeatherCalendar,
  YEAR_HOURS,
  calendarStats,
  makeSample,
  monthOf,
  timeOf,
} from '../src/render/weather/calendar.js';
import spbClimate from '../src/cities/spb/climate.js';
import mskClimate from '../src/cities/msk/climate.js';
import { MODES, WeatherModel, dampFloor, dryingHours, gustAt, lookSample, populationFactors, snowCoverOf, stepGround } from '../src/render/weather/model.js';
import { LAYERS, WeatherParticles, layerBox, layerShares, rainLook } from '../src/render/weather/particles.js';
import { BEND_SCALE, CoverMap, decodeHeight, encodeHeight } from '../src/render/weather/cover.js';
import weather, { PARTICLE_BASE, waterMistAt } from '../src/render/weather.js';
import { Env } from '../src/core/env.js';
import { Events } from '../src/core/events.js';
import { Settings } from '../src/core/settings.js';
import { DEG2RAD } from '../src/core/geo.js';

const { monthly: MONTHLY, precipDays: PRECIP_DAYS, seasonal: SEASONAL, sunshineShare: SUNSHINE_SHARE } = spbClimate;

/** One calendar for the whole file: building it and its statistics takes a fraction of a second. */
let cal;
let stats;
beforeAll(() => {
  cal = new WeatherCalendar({ seed: 'spb#145' });
  stats = calendarStats(cal);
});

const SEASON_MONTHS = [
  [11, 0, 1],
  [2, 3, 4],
  [5, 6, 7],
  [8, 9, 10],
];

describe('the year of Moscow (docs/style-msk/life.md §9.5)', () => {
  const m = mskClimate;
  let year;
  beforeAll(() => {
    year = calendarStats(new WeatherCalendar({ seed: `msk#${m.year}`, lat: 55.7525, lon: 37.6231, climate: m }));
  });

  it('every state has its share, precipitation its days, the sun its hours', () => {
    for (let i = 0; i < 12; i++) {
      expect(STATES.reduce((a, s) => a + m.monthly[s][i], 0)).toBe(100);
      for (const s of STATES) expect(Math.abs(year.months[i].share[s] - m.monthly[s][i]), `month ${i + 1} ${s}`).toBeLessThanOrEqual(1.3);
      expect(Math.abs(year.months[i].precipDays - m.precipDays[i]), `month ${i + 1}`).toBeLessThanOrEqual(1);
      expect(Math.abs(year.months[i].sunshine - m.sunshineShare[i]), `month ${i + 1}`).toBeLessThanOrEqual(6);
    }
  });

  it('the walk starts in the sun: 21 June and the golden autumn are dry', () => {
    const y = new WeatherCalendar({ seed: `msk#${m.year}`, lat: 55.7525, lon: 37.6231, climate: m });
    for (const [day, hours] of [[172, [12, 13, 14, 15, 17, 19, 21]], [278, [11, 13, 15]]]) {
      for (const h of hours) {
        const s = y.sample(timeOf(day, h));
        expect(s.rain + s.snow, `day ${day}, ${h}:00`).toBe(0);
        expect(s.cloud, `day ${day}, ${h}:00`).toBeLessThan(0.65);
      }
    }
  });

  it('is sunnier in summer than Petersburg, colder in January, and calm', () => {
    for (const i of [4, 5, 6, 7]) expect(year.months[i].sunshine).toBeGreaterThan(stats.months[i].sunshine);
    expect(m.tempMean[0]).toBeLessThan(spbClimate.tempMean[0]);
    expect(m.tempMean[6]).toBeGreaterThan(spbClimate.tempMean[6]);
    expect(year.wind.mean).toBeGreaterThan(2);
    expect(year.wind.mean).toBeLessThan(2.6);
  });
});

describe('weather calendar (life.md §9.4-§9.6)', () => {
  it('the monthly table averages to the seasonal table of §9.4', () => {
    for (const s of STATES) {
      SEASON_MONTHS.forEach((months, k) => {
        const mean = months.reduce((a, m) => a + MONTHLY[s][m], 0) / 3;
        expect(Math.abs(mean - SEASONAL[s][k]), `${s} season ${k}`).toBeLessThanOrEqual(0.5);
      });
    }
    for (let m = 0; m < 12; m++) expect(STATES.reduce((a, s) => a + MONTHLY[s][m], 0)).toBe(100);
  });

  it('every month of the simulated year gives the frequencies of the states within a point', () => {
    for (let m = 0; m < 12; m++) {
      for (const s of STATES) expect(Math.abs(stats.months[m].share[s] - MONTHLY[s][m]), `month ${m + 1} ${s}`).toBeLessThanOrEqual(1);
    }
  });

  it('precipitation falls on as many days as §9.5 counts', () => {
    for (let m = 0; m < 12; m++) expect(Math.abs(stats.months[m].precipDays - PRECIP_DAYS[m]), `month ${m + 1}`).toBeLessThanOrEqual(1);
  });

  it('direct sun over the daylight hours follows the sunshine of §9.4 within 6 points', () => {
    for (let m = 0; m < 12; m++) expect(Math.abs(stats.months[m].sunshine - SUNSHINE_SHARE[m]), `month ${m + 1}`).toBeLessThanOrEqual(6);
  });

  it('holds for other seeds as well', () => {
    const other = calendarStats(new WeatherCalendar({ seed: 'another city' }));
    for (let m = 0; m < 12; m++) {
      for (const s of STATES) expect(Math.abs(other.months[m].share[s] - MONTHLY[s][m])).toBeLessThanOrEqual(1);
      expect(Math.abs(other.months[m].precipDays - PRECIP_DAYS[m])).toBeLessThanOrEqual(1);
    }
  });

  it('states only follow each other as §9.4 allows', () => {
    for (let i = 1; i < cal.spells.length; i++) {
      const a = cal.spells[i - 1].state;
      const b = cal.spells[i].state;
      if (a !== b) expect(ALLOWED_NEIGHBOURS.has(`${a}>${b}`), `${a} -> ${b}`).toBe(true);
    }
    // never clear straight into rain; the summer shower comes out of broken cloud
    expect(ALLOWED_NEIGHBOURS.has('clear>rain')).toBe(false);
    expect(ALLOWED_NEIGHBOURS.has('clear>shower')).toBe(false);
    expect(ALLOWED_NEIGHBOURS.has('broken>shower')).toBe(true);
  });

  it('spells last as long as §9.4 says', () => {
    const runs = Object.fromEntries(STATES.map((s) => [s, []]));
    for (const s of cal.spells) runs[s.state].push(s.t1 - s.t0);
    const median = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
    expect(median(runs.shower) * 60).toBeGreaterThan(10);
    expect(median(runs.shower) * 60).toBeLessThan(40);
    expect(median(runs.rain)).toBeGreaterThan(1);
    expect(median(runs.rain)).toBeLessThan(6);
    expect(median(runs.drizzle)).toBeGreaterThan(2);
    expect(median(runs.drizzle)).toBeLessThan(12);
    expect(median(runs.snow)).toBeGreaterThan(2);
    expect(median(runs.snow)).toBeLessThan(10);
    expect(median(runs.fog)).toBeGreaterThan(2);
    expect(median(runs.fog)).toBeLessThan(6);
    expect(median(runs.clear)).toBeGreaterThan(4);
    expect(median(runs.clear)).toBeLessThan(30);
  });

  it('fog forms from before dawn', () => {
    for (const s of cal.spells) {
      if (s.state !== 'fog') continue;
      const h = s.t0 % 24;
      expect(h).toBeGreaterThanOrEqual(0.5);
      expect(h).toBeLessThanOrEqual(7.5);
    }
  });

  it('is deterministic: the same date and hour always give the same weather', () => {
    const again = new WeatherCalendar({ seed: 'spb#145' });
    expect(again.spells.length).toBe(cal.spells.length);
    const a = makeSample();
    const b = makeSample();
    for (let t = 3.7; t < YEAR_HOURS; t += 97.3) {
      cal.sample(t, a);
      again.sample(t, b);
      expect(b).toEqual(a);
    }
    expect(new WeatherCalendar({ seed: 'other' }).spells.length).not.toBe(cal.spells.length);
  });

  it('changes smoothly: nothing jumps from one minute to the next', () => {
    const s = makeSample();
    let prev = null;
    let rain = 0;
    let cloud = 0;
    let snow = 0;
    for (let t = 0; t < YEAR_HOURS; t += 1 / 60) {
      cal.sample(t, s);
      if (prev) {
        rain = Math.max(rain, Math.abs(s.rain - prev.rain));
        cloud = Math.max(cloud, Math.abs(s.cloud - prev.cloud));
        snow = Math.max(snow, Math.abs(s.snow - prev.snow));
      }
      prev = { rain: s.rain, cloud: s.cloud, snow: s.snow };
    }
    // a shower arrives as a dark wall in minutes; everything else is slower
    expect(rain).toBeLessThan(0.5);
    expect(cloud).toBeLessThan(0.1);
    expect(snow).toBeLessThan(0.1);
  });

  it('clouds thicken before the first drops', () => {
    const s = makeSample();
    let checked = 0;
    for (let i = 1; i < cal.spells.length; i++) {
      const a = cal.spells[i - 1];
      const b = cal.spells[i];
      if (a.state !== 'overcast' || (b.state !== 'rain' && b.state !== 'drizzle')) continue;
      cal.sample(b.t0 - 1 / 60, s);
      expect(s.cloud).toBeGreaterThan(0.85);
      expect(s.rain).toBeLessThan(0.05);
      cal.sample(b.t0 + 0.25, s);
      expect(s.rain).toBeGreaterThan(0.05);
      checked++;
    }
    expect(checked).toBeGreaterThan(20);
  });

  it('wind follows §9.6: speed classes within 5 points, a westerly prevalence, gusts 1.5-2 times', () => {
    const w = stats.wind;
    const want = [20, 45, 27, 7, 1];
    w.speedShare.forEach((v, i) => expect(Math.abs(v - want[i]), `class ${i}`).toBeLessThan(5));
    expect(w.west).toBeGreaterThan(38);
    expect(w.west).toBeLessThan(54);
    expect(w.mean).toBeGreaterThan(1.8);
    expect(w.mean).toBeLessThan(3.4);
    let peak = 0;
    let low = 10;
    const g = { factor: 1, swing: 0 };
    for (let s = 0; s < 3600; s += 0.25) {
      gustAt(s, g);
      peak = Math.max(peak, g.factor);
      low = Math.min(low, g.factor);
    }
    expect(peak).toBeGreaterThan(1.5);
    expect(peak).toBeLessThan(2.1);
    expect(low).toBeGreaterThan(0.6);
  });

  it('snow lies from winter into spring and never in summer (§9.5, §9.9)', () => {
    const depth = (m) => stats.months[m].snowDepth;
    for (const m of [0, 1, 11]) expect(depth(m), `month ${m + 1}`).toBeGreaterThan(8);
    for (const m of [4, 5, 6, 7, 8]) expect(depth(m)).toBe(0);
    expect(depth(0)).toBeGreaterThan(15);
    expect(depth(1)).toBeGreaterThan(15);
    // lasting cover in deep winter: up-facing surfaces white most of January and February
    let white = 0;
    let n = 0;
    for (let t = MONTH_START[0]; t < MONTH_START[2]; t += 3) {
      n++;
      if (snowCoverOf(cal.snowDepthAt(t)) > 0.9) white++;
    }
    expect(white / n).toBeGreaterThan(0.85);
  });

  it('time helpers', () => {
    expect(timeOf(1, 0)).toBe(0);
    expect(timeOf(32, 6)).toBe(31 * 24 + 6);
    expect(timeOf(366, 0)).toBe(0);
    expect(monthOf(0)).toBe(0);
    expect(monthOf(MONTH_START[11] + 1)).toBe(11);
    expect(monthOf(-1)).toBe(11);
  });
});

describe('weather model: wet ground and snow (§9.7-§9.9)', () => {
  it('drying time constants of §9.8', () => {
    const sunHigh = 45 * DEG2RAD;
    expect(dryingHours(20, 1, sunHigh, 0) * 60).toBeGreaterThan(30);
    expect(dryingHours(20, 1, sunHigh, 0) * 60).toBeLessThan(50);
    expect(dryingHours(18, 0, sunHigh, 0)).toBeCloseTo(2.5, 1);
    expect(dryingHours(6, 0, 10 * DEG2RAD, 0)).toBeGreaterThanOrEqual(8);
    expect(dryingHours(6, 0, 10 * DEG2RAD, 0)).toBeLessThanOrEqual(12);
  });

  it('wets as fast as §9.7 says', () => {
    const run = (look, minutes) => {
      const g = { wetness: 0, road: 0, pave: 0 };
      const s = lookSample(look, 24 * 200);
      for (let i = 0; i < minutes; i++) stepGround(g, s, 0.5, 0, 13, 1 / 60);
      return g.wetness;
    };
    expect(run('drizzle', 20)).toBeGreaterThan(0.6);
    expect(run('rain', 5)).toBeGreaterThan(0.9);
    expect(run('shower', 1)).toBeGreaterThan(0.9);
    expect(run('clear', 30)).toBe(0);
  });

  it('a street dries after a summer shower: still wet for a while, dry within hours of sun', () => {
    const g = { wetness: 1, road: 0, pave: 0 };
    const s = lookSample('clear', 24 * 190 + 14);
    s.temp = 20;
    const sun = 40 * DEG2RAD;
    stepGround(g, s, sun, 0, 14, 0.25);
    expect(g.wetness).toBeGreaterThan(0.6);
    for (let i = 0; i < 12; i++) stepGround(g, s, sun, 0, 14, 0.25);
    expect(g.wetness).toBeLessThan(0.05);
  });

  it('feet and wheels wear a snowfall down: the roadway within hours, the pavements within the day', () => {
    const after = (hour, hours) => {
      const g = { wetness: 0.5, road: 0.8, pave: 0.9 };
      const s = lookSample('overcast', 24 * 15 + hour);
      s.temp = -3;
      s.snow = 0;
      for (let i = 0; i < hours * 4; i++) stepGround(g, s, 0, 25, (hour + i / 4) % 24, 0.25);
      return g;
    };
    // life.md §9.9: white, then a trodden grey path
    expect(after(10, 2).road).toBeLessThan(0.15);
    expect(after(10, 2).pave).toBeGreaterThan(0.5);
    expect(after(10, 7).pave).toBeLessThan(0.3);
    // at night nobody walks: still white in the morning
    expect(after(23.9, 5).pave).toBeGreaterThan(0.6);
    expect(after(23.9, 5).pave).toBeGreaterThan(after(10, 5).pave + 0.25);
  });

  it('the ground is wet about as often as §9.8 says, season by season', () => {
    const m = new WeatherModel(cal);
    m.reset('auto', 0);
    const wet = new Array(12).fill(0);
    const n = new Array(12).fill(0);
    for (let t = 0; t < YEAR_HOURS; t += 1 / 4) {
      m.update(1e6, 'auto', t);
      const mo = monthOf(t);
      n[mo]++;
      if (m.wetness > 0.3) wet[mo]++;
    }
    const share = (months) => (months.reduce((a, i) => a + wet[i], 0) / months.reduce((a, i) => a + n[i], 0)) * 100;
    // summer 25 %, autumn 60 %, December-March 70 %, April-May 30 % [E]: within 12 points
    expect(Math.abs(share([5, 6, 7]) - 25)).toBeLessThan(12);
    expect(Math.abs(share([8, 9, 10]) - 60)).toBeLessThan(12);
    expect(Math.abs(share([11, 0, 1, 2]) - 70)).toBeLessThan(15);
    expect(Math.abs(share([3, 4]) - 30)).toBeLessThan(12);
  });

  it('a raw grey day keeps the asphalt damp; sun, summer and frost do not', () => {
    expect(dampFloor({ cloud: 1, temp: 4, sunshine: 0 })).toBeGreaterThan(0.3);
    expect(dampFloor({ cloud: 1, temp: 18, sunshine: 0 })).toBe(0);
    expect(dampFloor({ cloud: 0.1, temp: 4, sunshine: 1 })).toBe(0);
    expect(dampFloor({ cloud: 1, temp: -6, sunshine: 0 })).toBe(0);
  });

  it('the same date and hour give the same ground, whatever came before', () => {
    const a = new WeatherModel(cal);
    const b = new WeatherModel(cal);
    const t = timeOf(300, 9.5);
    a.reset('auto', t);
    b.reset('rain', 10);
    b.update(1e6, 'auto', t);
    expect(b.wetness).toBeCloseTo(a.wetness, 6);
    expect(b.snowDepth).toBeCloseTo(a.snowDepth, 6);
    expect(b.state).toBe(a.state);
  });

  it('eases a change of the pinned state over seconds of real time', () => {
    const m = new WeatherModel(cal);
    m.reset('clear', timeOf(200, 13));
    m.update(1 / 60, 'rain', timeOf(200, 13));
    expect(m.state).toBe('rain');
    expect(m.rain).toBeLessThan(0.05);
    for (let i = 0; i < 60 * 20; i++) m.update(1 / 60, 'rain', timeOf(200, 13));
    expect(m.rain).toBeCloseTo(0.5, 2);
    expect(m.wetness).toBeGreaterThan(0.95);
    expect(m.cloud).toBeGreaterThan(0.95);
  });

  it('every pinned state has the intensities and visibility of §9.7', () => {
    const t = timeOf(15, 12);
    expect(lookSample('drizzle', t).rain).toBe(0.15);
    expect(lookSample('rain', t).rain).toBe(0.5);
    expect(lookSample('shower', t).rain).toBe(1);
    expect(lookSample('snow', t).snow).toBe(0.6);
    expect(lookSample('wetsnow', t).snow).toBe(0.5);
    expect(lookSample('wetsnow', t).rain).toBe(0.2);
    const vis = (look) => 1.98 / lookSample(look, t).fogDensity;
    expect(vis('fog')).toBeGreaterThan(200);
    expect(vis('fog')).toBeLessThan(800);
    expect(vis('rain')).toBeGreaterThan(2000);
    expect(vis('rain')).toBeLessThan(4000);
    expect(vis('clear')).toBeGreaterThan(16000);
    // snow keeps below zero, rain above
    expect(lookSample('snow', timeOf(200, 12)).temp).toBeLessThan(0);
    expect(lookSample('rain', timeOf(15, 12)).temp).toBeGreaterThan(0);
    for (const look of Object.keys(LOOKS)) expect(MODES).toContain(look);
  });

  it('snow cover grows with depth', () => {
    expect(snowCoverOf(0)).toBe(0);
    expect(snowCoverOf(0.5)).toBeGreaterThan(0);
    expect(snowCoverOf(1)).toBeLessThan(snowCoverOf(2));
    expect(snowCoverOf(5)).toBe(1);
  });

  it('population factors are the rows of §2.4', () => {
    const f = (w) => populationFactors({ rain: 0, snow: 0, fogDensity: 0.0002, temp: 10, windSpeed: 2, sunshine: 0, ...w });
    expect(f({})).toMatchObject({ residents: 1, tourists: 1, cars: 1 });
    const rain = f({ rain: 0.5 });
    expect(rain.residents).toBeCloseTo(0.8, 2);
    expect(rain.tourists).toBeCloseTo(0.55, 2);
    const shower = f({ rain: 1 });
    expect(shower.residents).toBeCloseTo(0.4, 2);
    expect(shower.carSpeed).toBeCloseTo(0.8, 2);
    const fine = f({ temp: 20, sunshine: 1 });
    expect(fine.tourists).toBeCloseTo(1.3, 2);
    expect(f({ snow: 0.6 }).carSpeed).toBeCloseTo(0.7, 2);
  });

  it('mist over the water on late summer and autumn mornings only', () => {
    const calm = { windSpeed: 1, rain: 0, snow: 0, temp: 10 };
    expect(waterMistAt(250, 6, calm)).toBe(1);
    expect(waterMistAt(250, 14, calm)).toBe(0);
    expect(waterMistAt(150, 6, calm)).toBe(0);
    expect(waterMistAt(250, 6, { ...calm, windSpeed: 8 })).toBe(0);
  });
});

describe('weather particles', () => {
  it('rain falls as fast as §9.7 says and streaks 0.2-0.4 m in steady rain', () => {
    const d = rainLook(0.15);
    expect(d.fall).toBeGreaterThanOrEqual(1);
    expect(d.fall).toBeLessThanOrEqual(2);
    const r = rainLook(0.5);
    expect(r.fall).toBeGreaterThanOrEqual(5);
    expect(r.fall).toBeLessThanOrEqual(7);
    expect(r.fall * r.exposure).toBeGreaterThan(0.18);
    expect(r.fall * r.exposure).toBeLessThan(0.4);
    const s = rainLook(1);
    expect(s.fall).toBeGreaterThanOrEqual(8);
    expect(s.fall).toBeLessThanOrEqual(9);
    expect(s.share).toBe(1);
    expect(d.fall * d.exposure).toBeLessThan(0.06); // drizzle: a grain, not a streak
  });

  it('boxes nest inside each other and follow the distance setting', () => {
    const c = [new Vector3(), new Vector3(), new Vector3()];
    const b = [new Vector3(), new Vector3(), new Vector3()];
    const cam = new Vector3(100, 2, -50);
    const fwd = new Vector3(0, 0, -1);
    for (let l = 0; l < LAYERS.length; l++) layerBox(l, 26, cam, fwd, c[l], b[l]);
    expect(b[0].x).toBeLessThan(b[1].x);
    expect(b[1].x).toBeLessThan(b[2].x);
    expect(b[2].x).toBeCloseTo(52, 5);
    // the camera stands inside every box, and the boxes lie ahead of it
    for (let l = 0; l < 3; l++) {
      expect(Math.abs(cam.x - c[l].x)).toBeLessThan(b[l].x / 2);
      expect(Math.abs(cam.z - c[l].z)).toBeLessThan(b[l].z / 2);
      expect(Math.abs(cam.y - c[l].y)).toBeLessThan(b[l].y / 2);
      expect(c[l].z).toBeLessThan(cam.z);
    }
    const s = layerShares('rain');
    expect(s[0]).toBeLessThan(s[1]);
    expect(s[1]).toBeLessThan(1);
  });

  it('counts follow the intensity and the amount setting; nothing is drawn in clear weather', () => {
    const env = new Env();
    const scene = new Scene();
    const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 1000);
    const cover = new CoverMap({ world: {}, city: { waterLevel: -2.6 } });
    const ctx = { env, scene, camera, renderer: { domElement: { height: 720 } }, city: { curbHeight: 0.15, waterLevel: -2.6 } };
    const p = new WeatherParticles(ctx, { cover, maxRain: 2000, maxSnow: 1000, maxSplash: 200 });
    expect(scene.children.length).toBe(3);
    const frame = (o) => ({ dt: 1 / 60, rain: 0, snow: 0, wetSnow: 0, windX: 2, windZ: 0, amount: 1, distance: 26, splashes: true, light: env.skyHorizon, snowLight: env.ambientSky, lampsOn: 0, ...o });
    p.update(frame({}));
    expect(p.counts).toEqual({ rain: 0, snow: 0, splash: 0 });
    expect(scene.children.every((m) => !m.visible)).toBe(true);
    p.update(frame({ rain: 1 }));
    expect(p.counts.rain).toBe(2000);
    expect(p.counts.splash).toBe(200);
    p.update(frame({ rain: 1, amount: 0.5 }));
    expect(p.counts.rain).toBe(1000);
    p.update(frame({ rain: 0.15 }));
    expect(p.counts.rain).toBeLessThan(1400);
    expect(p.counts.splash).toBe(0);
    p.update(frame({ snow: 0.6 }));
    expect(p.counts.snow).toBeGreaterThan(500);
    expect(p.rain.mesh.visible).toBe(false);
    p.update(frame({ snow: 1, amount: 0 }));
    expect(p.counts.snow).toBe(0);
    p.dispose();
    expect(scene.children.length).toBe(0);
  });
});

describe('cover map', () => {
  it('packs heights to within 2 mm', () => {
    for (const h of [-2.6, -1, 0, 0.15, 3.7, 12.345, 40.2, 100]) {
      const e = encodeHeight(h);
      expect(Math.abs(decodeHeight(e >> 8, e & 255) - h)).toBeLessThan(0.003);
    }
  });

  it('maps roofs, decks, pavements, roadway and water around the camera', () => {
    // a strip city along x: water x < -20, a bridge deck -20..-10 (y 4), roadway -10..0, pavement 0..4,
    // a house 4..20 (roof at 22 m), roadway again beyond
    const info = { type: 'none', y: 0, loaded: true };
    const ground = {
      store: { version: 1 },
      calls: 0,
      surfaceAt(x) {
        this.calls++;
        if (x < -20) Object.assign(info, { type: 'water', y: -2.6 });
        else if (x < -10) Object.assign(info, { type: 'deck', y: 4 });
        else if (x < 0) Object.assign(info, { type: 'road', y: 0 });
        else if (x < 4) Object.assign(info, { type: 'land', y: 0.15 });
        else if (x < 20) Object.assign(info, { type: 'roof', y: 22 });
        else Object.assign(info, { type: 'road', y: 0 });
        return info;
      },
      heightAt(x, z) {
        return this.surfaceAt(x, z).y;
      },
    };
    const cover = new CoverMap({ world: { ground }, city: { waterLevel: -2.6 } });
    for (let i = 0; i < 100 && (cover.pending || i === 0); i++) cover.update(0, 0, 4000);
    expect(cover.pending).toBe(false);
    const at = (x, z) => {
      const ix = ((Math.floor(x) % 256) + 256) % 256;
      const iz = ((Math.floor(z) % 256) + 256) % 256;
      const o = (ix + iz * 256) * 4;
      const d = cover.data;
      return { h: decodeHeight(d[o], d[o + 2]), land: d[o + 1], known: d[o + 3] };
    };
    expect(at(-30.5, 3).known).toBe(127); // water
    expect(at(-15.5, 3).h).toBeCloseTo(4, 2);
    expect(at(-15.5, 3).land).toBe(0); // a deck is roadway
    expect(at(-5.5, 3).land).toBe(0);
    expect(at(2.5, 3).land).toBe(255);
    expect(at(10.5, 3).land).toBe(255); // a house standing at the roadway is raised ground too
    expect(at(10.5, 3).h).toBeCloseTo(22, 2);
    // shelter: under the deck and under the roof, not in the open street
    expect(cover.coveredAt(-15.5, 1.7, 3)).toBe(true);
    expect(cover.coveredAt(10.5, 1.7, 3)).toBe(true);
    expect(cover.coveredAt(-5.5, 1.7, 3)).toBe(false);
    expect(cover.coveredAt(2.5, 1.7, 3)).toBe(false);
    // nothing to do while the camera stands still; a tile event refreshes only its own cells
    const before = ground.calls;
    cover.update(0, 0, 4000);
    expect(ground.calls).toBe(before);
    cover.invalidateRect(0, 0, 10, 10);
    ground.store.version++;
    for (let i = 0; i < 10 && cover.pending; i++) cover.update(0, 0, 4000);
    expect(ground.calls - before).toBeLessThan(200);
    expect(ground.calls - before).toBeGreaterThan(80);
    cover.dispose();
  });

  it('measures the kerb map: roadway to kerb, pavement to kerb, open ground to the houses', () => {
    // a street along z: houses x < -8, pavement -8..-3, roadway -3..9 (12 m), pavement 9..13, water x > 13
    const info = { type: 'none', y: 0, loaded: true };
    const ground = {
      store: { version: 1 },
      surfaceAt(x) {
        if (x < -8) Object.assign(info, { type: 'roof', y: 20 });
        else if (x < -3) Object.assign(info, { type: 'land', y: 0.15 });
        else if (x < 9) Object.assign(info, { type: 'road', y: 0 });
        else if (x < 13) Object.assign(info, { type: 'land', y: 0.15 });
        else Object.assign(info, { type: 'water', y: -2.6 });
        return info;
      },
      heightAt(x, z) {
        return this.surfaceAt(x, z).y;
      },
    };
    const cover = new CoverMap({ world: { ground }, city: { waterLevel: -2.6 } });
    // update() builds the kerb map in steps, one per call, the first as soon as cells are known
    cover.update(0.5, 0.5, 8000);
    let calls = 1;
    while (cover.kerbBuilds === 0 && calls < 40) {
      cover.update(0.5, 0.5, 8000);
      calls++;
    }
    expect(cover.kerbBuilds).toBe(1);
    expect(calls).toBeGreaterThan(8);
    for (let i = 0; i < 100 && cover.pending; i++) cover.update(0.5, 0.5, 8000);
    expect(cover.pending).toBe(false);
    cover.buildKerb(); // all at once, from the whole map
    expect(cover.kerbBuilds).toBe(2);
    // what the shader reads at a cell centre: byte * 0.1 - 0.5 metres
    const at = (x, z) => {
      const ix = ((Math.floor(x) % 256) + 256) % 256;
      const iz = ((Math.floor(z) % 256) + 256) % 256;
      const o = (ix + iz * 256) * 4;
      const d = cover.kerbData;
      return [d[o] * 0.1 - 0.5, d[o + 1] * 0.1 - 0.5, d[o + 2] * 0.1 - 0.5];
    };
    // the roadway: distance to the nearer kerb, the same at every z (no direction involved)
    expect(at(-2.5, 0)[0]).toBeCloseTo(0.5, 5);
    expect(at(0.5, 7)[0]).toBeCloseTo(3.5, 5);
    expect(at(2.5, -40)[0]).toBeCloseTo(5.5, 5);
    expect(at(6.5, 30)[0]).toBeCloseTo(2.5, 5);
    // the pavements: to the kerb, and to the house front or the water
    expect(at(-3.5, 0)[1]).toBeCloseTo(0.5, 5);
    expect(at(-7.5, 0)[1]).toBeCloseTo(4.5, 5);
    expect(at(-7.5, 0)[2]).toBeCloseTo(0.5, 5);
    expect(at(-5.5, 0)[2]).toBeCloseTo(2.5, 5);
    expect(at(12.5, 0)[2]).toBeCloseTo(0.5, 5);
    expect(at(10.5, 0)[1]).toBeCloseTo(1.5, 5);
    // far from anything (the roadway is 12 m wide, nothing is further than 25 m): never more than the byte holds
    expect(Math.max(...at(-60.5, 0))).toBeLessThanOrEqual(25.5);
    cover.dispose();
  });

  it('measures the bend of the kerb field: round the corner of a junction, along the middle of a street', () => {
    // a crossing of two roadways 16 m wide (|x| < 8 or |z| < 8); land in the four corners
    const info = { type: 'none', y: 0, loaded: true };
    const ground = {
      store: { version: 1 },
      surfaceAt(x, z) {
        if (Math.abs(x) < 8 || Math.abs(z) < 8) Object.assign(info, { type: 'road', y: 0 });
        else Object.assign(info, { type: 'land', y: 0.15 });
        return info;
      },
      heightAt(x, z) {
        return this.surfaceAt(x, z).y;
      },
    };
    const cover = new CoverMap({ world: { ground }, city: { waterLevel: -2.6 } });
    for (let i = 0; i < 100 && (i === 0 || cover.pending); i++) cover.update(0.5, 0.5, 70000);
    cover.buildKerb();
    const bend = (x, z) => {
      const ix = ((Math.floor(x) % 256) + 256) % 256;
      const iz = ((Math.floor(z) % 256) + 256) % 256;
      return (cover.kerbData[(ix + iz * 256) * 4 + 3] - 128) / BEND_SCALE;
    };
    // along a straight kerb, away from the crossing: none
    expect(Math.abs(bend(5.5, 60.5))).toBeLessThan(0.01);
    expect(Math.abs(bend(4.5, -40.5))).toBeLessThan(0.01);
    // round the corner of the crossing, 2-3 m off the kerbs and 4-5 m off their corner (8, 8): enough to drop the
    // lanes (the shader lets them go from 0.022 to 0.05)
    expect(bend(5.5, 3.5)).toBeGreaterThan(0.05);
    expect(bend(6.5, 3.5)).toBeGreaterThan(0.05);
    // the middle of a street, where the distances from its two kerbs meet: strongly negative (the slush ridge from
    // -0.25 to -0.45), and only within some 2 m of it
    expect(bend(0.5, 60.5)).toBeLessThan(-0.45);
    expect(bend(-0.5, 60.5)).toBeLessThan(-0.45);
    expect(bend(2.5, 60.5)).toBeGreaterThan(-0.25);
    cover.dispose();
  });

  it('keeps the kerb map straight along a kerb at a slant to the grid, and the middle of a narrow drive', () => {
    // A roadway at 50 degrees to the map: between cell centres its kerbs are staircases, and the distance to them
    // ripples by 0.2 m every few metres. Along the kerb the map must not ripple; across, the profile is kept.
    const check = (deg, width) => {
      const nx = Math.cos((deg * Math.PI) / 180);
      const nz = Math.sin((deg * Math.PI) / 180);
      const info = { type: 'none', y: 0, loaded: true };
      const ground = {
        store: { version: 1 },
        surfaceAt(x, z) {
          const d = width / 2 - Math.abs(x * nx + z * nz);
          return Object.assign(info, d > 0 ? { type: 'road', y: 0 } : { type: 'land', y: 0.15 });
        },
        heightAt(x, z) {
          return this.surfaceAt(x, z).y;
        },
      };
      const cover = new CoverMap({ world: { ground }, city: { waterLevel: -2.6 } });
      for (let i = 0; i < 100 && (cover.pending || i === 0); i++) cover.update(0.5, 0.5, 80000);
      cover.buildKerb();
      // the spread of (map - true distance) among the cells at the same true distance, in bins of 0.5 m
      const bins = new Map();
      for (let z = -60; z < 60; z++) {
        for (let x = -60; x < 60; x++) {
          const t = width / 2 - Math.abs((x + 0.5) * nx + (z + 0.5) * nz);
          if (t < -3 || t > width / 2) continue;
          const o = ((((x % 256) + 256) % 256) + (((z % 256) + 256) % 256) * 256) * 4;
          const v = t > 0 ? cover.kerbData[o] * 0.1 - 0.5 : 0.5 - cover.kerbData[o + 1] * 0.1;
          const k = Math.floor(t * 2);
          if (!bins.has(k)) bins.set(k, []);
          bins.get(k).push(v - t);
        }
      }
      let ripple = 0;
      let ridge = 0;
      for (const [k, a] of bins) {
        const m = a.reduce((p, q) => p + q, 0) / a.length;
        const sd = Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length);
        if (k / 2 < width / 2 - 1.5) ripple = Math.max(ripple, sd);
        else ridge = Math.min(ridge, m);
      }
      cover.dispose();
      return { ripple, ridge };
    };
    const wide = check(50, 18);
    expect(wide.ripple).toBeLessThan(0.08); // 0.21 between the cell centres
    expect(wide.ridge).toBeGreaterThan(-0.5); // a blur of the same strength lowers it by 1.1 m
    const drive = check(33, 4);
    expect(drive.ripple).toBeLessThan(0.08);
    expect(drive.ridge).toBeGreaterThan(-0.45);
  });

  it('builds the kerb map only while it is wanted (snow on the ground), and catches up when it is', () => {
    const info = { type: 'none', y: 0, loaded: true };
    const ground = {
      store: { version: 1 },
      surfaceAt(x) {
        Object.assign(info, x < 0 ? { type: 'land', y: 0.15 } : { type: 'road', y: 0 });
        return info;
      },
      heightAt(x, z) {
        return this.surfaceAt(x, z).y;
      },
    };
    const cover = new CoverMap({ world: { ground }, city: { waterLevel: -2.6 } });
    cover.kerbOn = false; // rain without snow: the cover map, no kerb map
    for (let i = 0; i < 60; i++) cover.update(0.5, 0.5, 8000);
    expect(cover.pending).toBe(false);
    expect(cover.kerbBuilds).toBe(0);
    expect(cover.kerbBusy).toBe(false); // (a picture does not wait for it)
    cover.kerbOn = true;
    expect(cover.kerbBusy).toBe(true);
    for (let i = 0; i < 40 && cover.kerbBuilds === 0; i++) cover.update(0.5, 0.5, 8000);
    expect(cover.kerbBuilds).toBe(1);
    expect(cover.kerbBusy).toBe(false);
  });

  it('the distance transform is exact on a diagonal', async () => {
    const { edt2d } = await import('../src/render/weather/cover.js');
    const n = 16;
    const g = new Float32Array(n * n).fill(1e10);
    g[3 + 4 * n] = 0;
    const tmp = { f: new Float32Array(n), d: new Float32Array(n), v: new Int32Array(n), z: new Float32Array(n + 1) };
    edt2d(g, n, tmp);
    expect(g[3 + 4 * n]).toBe(0);
    expect(g[6 + 8 * n]).toBeCloseTo(25, 5); // 3, 4, 5
    expect(g[15 + 15 * n]).toBeCloseTo(12 * 12 + 11 * 11, 5);
  });
});

/* ------------------------------------------------------------------------------------- the system itself */

function fakeCtx() {
  const env = new Env();
  const events = new Events();
  const settings = new Settings({ events, persist: false });
  const scene = new Scene();
  const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 1000);
  camera.position.set(0, 1.7, 0);
  return {
    env,
    events,
    settings,
    scene,
    camera,
    renderer: { domElement: { height: 720 }, toneMapping: NoToneMapping, toneMappingExposure: 1 },
    engine: { shot: false, frame: 0, systems: { isReady: () => false }, busy: { begin: () => 1, end() {} } },
    city: { id: 'spb', curbHeight: 0.15, waterLevel: -2.6 },
    world: {},
  };
}

describe('weather system', () => {
  let ctx = null;
  afterEach(() => {
    if (ctx) weather.dispose();
    ctx = null;
  });

  const run = (seconds) => {
    for (let i = 0; i < seconds * 60; i++) weather.update(1 / 60, ctx);
  };

  it('publishes ctx.world.weather and defines its settings with presets', async () => {
    ctx = fakeCtx();
    await weather.init(ctx);
    const w = ctx.world.weather;
    expect(typeof w.apply).toBe('function');
    expect(typeof w.snap).toBe('function');
    for (const key of ['weather.mode', 'weather.particles', 'weather.distance', 'weather.puddles']) expect(ctx.settings.has(key)).toBe(true);
    ctx.settings.setPreset && ctx.settings.setPreset('low');
    expect(ctx.env.uniforms.uSnowCover).toBeDefined();
    expect(ctx.env.uniforms.uSnowfall).toBeDefined();
  });

  it('a pinned state drives env; clear weather draws nothing', async () => {
    ctx = fakeCtx();
    await weather.init(ctx);
    ctx.settings.set('weather.mode', 'rain', { persist: false });
    run(25);
    expect(ctx.env.rain).toBeCloseTo(0.5, 2);
    expect(ctx.env.wetness).toBeGreaterThan(0.95);
    expect(ctx.env.cloudCover).toBeGreaterThan(0.95);
    expect(ctx.env.fogDensity).toBeGreaterThan(0.0004);
    expect(ctx.world.weather.particles.rain).toBeGreaterThan(5000);
    expect(ctx.world.weather.particles.rain).toBeLessThanOrEqual(PARTICLE_BASE.rain);
    const visible = () => ctx.scene.children.filter((o) => o.visible).length;
    expect(visible()).toBeGreaterThan(0);
    expect(visible()).toBeLessThanOrEqual(4);

    ctx.settings.set('weather.particles', 0.5, { persist: false });
    run(0.1);
    const half = ctx.world.weather.particles.rain;
    ctx.settings.set('weather.particles', 1, { persist: false });
    run(0.1);
    expect(half / ctx.world.weather.particles.rain).toBeCloseTo(0.5, 1);

    ctx.settings.set('weather.mode', 'clear', { persist: false });
    run(30);
    expect(ctx.env.rain).toBe(0);
    expect(visible()).toBe(0);
    expect(ctx.world.weather.particles.rain).toBe(0);
    // the street is still wet: it dries over hours, not seconds
    expect(ctx.env.wetness).toBeGreaterThan(0);
  });

  it('snow: env.snow is the snowfall, uSnow the cover on the ground', async () => {
    ctx = fakeCtx();
    ctx.env.dayOfYear = 20;
    await weather.init(ctx);
    ctx.settings.set('weather.mode', 'snow', { persist: false });
    ctx.world.weather.snap();
    weather.update(1 / 60, ctx);
    expect(ctx.env.snow).toBeCloseTo(0.6, 2);
    expect(ctx.env.uniforms.uSnowfall.value).toBeCloseTo(0.6, 2);
    expect(ctx.env.uniforms.uSnow.value).toBe(1);
    expect(ctx.env.uniforms.uSnowCover.value).toBe(1);
    expect(ctx.world.weather.particles.snow).toBeGreaterThan(1000);
    expect(ctx.env.temperature).toBeLessThan(0);
  });

  it('«как задано небом» leaves env alone', async () => {
    ctx = fakeCtx();
    await weather.init(ctx);
    ctx.settings.set('weather.mode', 'sky', { persist: false });
    ctx.env.rain = 0.7;
    ctx.env.cloudCover = 0.33;
    ctx.env.fogDensity = 0.0009;
    run(1);
    expect(ctx.env.rain).toBe(0.7);
    expect(ctx.env.cloudCover).toBe(0.33);
    expect(ctx.env.fogDensity).toBe(0.0009);
    expect(ctx.world.weather.particles.rain).toBeGreaterThan(0);
  });

  it('the calendar mode gives the same weather for the same date and hour', async () => {
    ctx = fakeCtx();
    ctx.env.dayOfYear = 300;
    ctx.env.setTime(9);
    await weather.init(ctx);
    const first = { state: ctx.world.weather.state, rain: ctx.env.rain, wet: ctx.env.wetness, cloud: ctx.env.cloudCover };
    weather.dispose();
    ctx = fakeCtx();
    ctx.env.dayOfYear = 300;
    ctx.env.setTime(9);
    await weather.init(ctx);
    expect({ state: ctx.world.weather.state, rain: ctx.env.rain, wet: ctx.env.wetness, cloud: ctx.env.cloudCover }).toEqual(first);
  });

  it('wind blows with gusts from the calendar direction', async () => {
    ctx = fakeCtx();
    await weather.init(ctx);
    ctx.settings.set('weather.mode', 'blizzard', { persist: false });
    run(20);
    let lo = 100;
    let hi = 0;
    for (let i = 0; i < 60 * 30; i++) {
      weather.update(1 / 60, ctx);
      ctx.env.elapsed += 1 / 60;
      lo = Math.min(lo, ctx.env.windSpeed);
      hi = Math.max(hi, ctx.env.windSpeed);
    }
    expect(hi).toBeGreaterThan(10);
    expect(hi / lo).toBeGreaterThan(1.3);
  });

  it('dispose gives env back', async () => {
    ctx = fakeCtx();
    const env = ctx.env;
    await weather.init(ctx);
    weather.dispose();
    ctx = null;
    env.snow = 0.4;
    expect(env.uniforms.uSnow.value).toBe(0.4);
    expect(env.uniforms.uSnowfall).toBeUndefined();
  });
});

describe('weather surfaces', () => {
  /** The ground variant of the extension, applied to a material that carries the ground shader. */
  async function groundVariant() {
    const { MeshStandardMaterial } = await import('three');
    const { extendMaterial, getExtensions } = await import('../src/core/shader.js');
    const { groundExtension } = await import('../src/world/roads/groundShader.js');
    const { WeatherSurfaces, WX_EXT_ID } = await import('../src/render/weather/surface.js');
    const env = new Env();
    const ctx = { env, city: { tileSize: 250 }, world: {}, scene: null };
    const cover = new CoverMap({ world: {}, city: { waterLevel: -2.6 } });
    const surfaces = new WeatherSurfaces(ctx, { cover, lamps: [], lampColor: env.sunColor.clone() });
    const material = new MeshStandardMaterial();
    extendMaterial(material, groundExtension({ uniforms: env.uniforms }));
    surfaces.apply(material);
    return getExtensions(material).find((e) => e.id === WX_EXT_ID);
  }

  it('the winter ground is laid by the kerb map, takes its derivatives in uniform control flow, no atan', async () => {
    const ext = await groundVariant();
    const color = ext.fragment.color_fragment;
    expect(color).not.toMatch(/VW_TILE/);
    expect(ext.fragmentHeader).toMatch(/#include <vw_weather_kerb>/);
    expect(color).toMatch(/wxKerbDist\(/);
    // no frame from the polygon's lay angle any more: lanes counted from the kerb do not jump at polygon joints
    expect(color).not.toMatch(/vGnd\.w/);
    // atan of a per-pixel estimate once swung the noise of the pavements into contour lines (and atan(0, 0) is NaN
    // on fast-math GPUs)
    expect(color).not.toMatch(/atan\(/);
    // dFdx / dFdy / fwidth only before the first branch that depends on the pixel; the only branch they sit in is
    // the uniform test of the snow cover
    const firstPixelBranch = color.indexOf('if (gndRough >= 0.0');
    expect(firstPixelBranch).toBeGreaterThan(0);
    const derivs = [...color.matchAll(/\b(dFdx|dFdy|fwidth)\s*\(/g)].map((m) => m.index);
    expect(derivs.length).toBeGreaterThan(0);
    for (const at of derivs) expect(at).toBeLessThan(firstPixelBranch);
    const before = color.slice(0, firstPixelBranch);
    const ifs = [...before.matchAll(/\bif\s*\(([^)]*)\)\s*\{/g)].map((m) => m[1].trim());
    expect(ifs).toEqual(['uWxState.z > 0.003']);
    // balanced braces: the code is spliced into three.js's shader as it is
    const count = (s, c) => s.split(c).length - 1;
    expect(count(color, '{')).toBe(count(color, '}'));
    expect(count(ext.fragmentHeader, '{')).toBe(count(ext.fragmentHeader, '}'));
    const lights = ext.fragment.lights_fragment_end.after;
    expect(lights).not.toMatch(/\b(dFdx|dFdy|fwidth)\s*\(/);
    // the kerb map reaches the shader, with the bend of its field (lanes let go round a junction, a slush ridge
    // down the middle of a street)
    expect(ext.uniforms.uWxKerb.value.isDataTexture).toBe(true);
    expect(color).toMatch(/wxKerbAll\(/);
    expect(color).toMatch(/wxRidge/);
    // the kerb heaps carry relief: the slope of their profile tilts the normal, on the roadway and on the pavement
    expect(color).toMatch(/gndTilt \+= wxHg/);
    expect(color).toMatch(/gndTilt -= wxHg/);
    // the trodden way is laid from the house fronts, not halfway to the kerb (which drew arcs across a corner)
    expect(color).not.toMatch(/abs\(wxDl - wxDe\)/);
  });
});
