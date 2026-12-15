/**
 * «Время и погода»: a comfortable front end to the clock of `ctx.env` and to the settings of the sky and
 * weather systems. Nothing here is required to exist: the panel looks the settings up by key every time it is
 * shown, shows what it finds and says so when a system is not there yet.
 */
import { h, clear } from '../dom.js';
import { settingRow } from '../controls.js';
import { sunPosition, RAD2DEG } from '../../core/geo.js';
import { fmtClock, fmtDate, fmtNum, dayOfYear, monthDay } from '../text.js';

const SPEED_KEYS = ['sky.timeSpeed', 'env.timeSpeed', 'time.speed', 'sky.timeScale', 'world.timeSpeed'];
const SEASONS = ['зима', 'зима', 'весна', 'весна', 'весна', 'лето', 'лето', 'лето', 'осень', 'осень', 'осень', 'зима'];

/** A `range` setting that holds the time of day in hours, if a system defines one. */
function findTimeDef(settings) {
  return settings.list().find((d) => d.type === 'range' && /(^|\.)(time|hour|hours|timeOfDay|clock)$/i.test(d.key) && d.max >= 23 && d.max <= 24);
}

/** A `range` setting that holds the day of the year, if a system defines one. */
function findDayDef(settings) {
  return settings.list().find((d) => d.type === 'range' && /(^|\.)(day|dayOfYear|date)$/i.test(d.key) && d.max >= 365 && d.max <= 366);
}

export function createTimePanel(app) {
  const { ctx } = app;
  const { env, settings, events } = ctx;
  let signature = '';
  let tickAt = 0;
  let dialDay = -1;
  let dragging = false;
  /** @type {Array<{sync: Function, key: string}>} */
  let rows = [];
  let sun = { rise: null, set: null };

  const now = h('div', { class: 'vw-time-now' });
  const dateLine = h('b');
  const sunLine = h('span');
  const altLine = h('span');
  const hero = h('div', { class: 'vw-time-hero' }, now, h('div', { class: 'vw-time-info' }, dateLine, sunLine, altLine));

  const dial = h('canvas', { width: 960, height: 40 });
  const timeSlider = h('input', { class: 'vw-range', type: 'range', min: '0', max: '24', step: String(1 / 12), 'aria-label': 'Время суток' });
  const ticks = h('div', { class: 'vw-dial-ticks' }, ...['0', '3', '6', '9', '12', '15', '18', '21', '24'].map((t) => h('span', null, t)));
  const quickTime = h('div', { class: 'vw-quick' });

  const daySlider = h('input', { class: 'vw-range', type: 'range', min: '1', max: '365', step: '1', id: 'vw-time-day', 'aria-label': 'День года' });
  const dayOut = h('output', { class: 'vw-set-val', for: 'vw-time-day' });
  const dayRow = h(
    'div',
    { class: 'vw-set-row' },
    h('label', { class: 'vw-set-label', for: 'vw-time-day' }, 'Дата', h('small', null, 'От неё зависят высота солнца и длина дня')),
    h('div', { class: 'vw-set-ctl' }, daySlider, dayOut),
    h('span'),
  );
  const quickDay = h('div', { class: 'vw-quick' });
  const speedBox = h('div');
  const extra = h('div');
  const body = h(
    'div',
    { class: 'vw-panel-body vw-time' },
    hero,
    h('div', { class: 'vw-dial' }, dial, timeSlider),
    ticks,
    quickTime,
    speedBox,
    h('h3', null, 'Календарь'),
    dayRow,
    quickDay,
    extra,
  );
  const el = h('section', { class: 'vw-panel' }, h('div', { class: 'vw-panel-head' }, h('h2', null, 'Время и погода')), body);

  /* ---------------------------------------------------------------------------------------- the clock */

  function setTime(hours) {
    const t = ((hours % 24) + 24) % 24;
    const def = findTimeDef(settings);
    if (def) settings.set(def.key, t, { persist: false });
    // The core clock is the source of truth either way; `env:time` tells everyone it jumped.
    env.setTime(t);
    events.emit('env:time', { time: env.time });
    refresh(true);
  }

  function setDay(day) {
    const d = Math.max(1, Math.min(365, Math.round(day)));
    const def = findDayDef(settings);
    if (def) settings.set(def.key, d, { persist: false });
    env.dayOfYear = d;
    if (env.autoSun !== false && typeof env.updateSun === 'function') env.updateSun();
    events.emit('env:time', { time: env.time, dayOfYear: d });
    refresh(true);
  }

  const altitudeAt = (day, hours) => sunPosition(env.lat, env.lon, day, hours, env.timezoneOffsetHours).altitude * RAD2DEG;

  /** Sunrise and sunset of a day (hours), or null when the sun does not cross the horizon. */
  function sunTimes(day) {
    let rise = null;
    let set = null;
    // The upper edge of the disc touches the horizon when the centre is 0.83° below it (refraction included).
    const H = -0.833;
    let prev = altitudeAt(day, 0) - H;
    for (let m = 5; m <= 1440; m += 5) {
      const a = altitudeAt(day, m / 60) - H;
      if (prev < 0 && a >= 0 && rise === null) rise = (m - 5 + (5 * -prev) / (a - prev)) / 60;
      if (prev >= 0 && a < 0) set = (m - 5 + (5 * prev) / (prev - a)) / 60;
      prev = a;
    }
    return { rise, set };
  }

  /** Colour of the sky strip for a sun altitude in degrees. */
  function skyColour(alt) {
    const stops = [
      [-18, [13, 17, 36]],
      [-10, [28, 36, 74]],
      [-5, [72, 78, 128]],
      [-1, [190, 128, 110]],
      [2, [236, 178, 116]],
      [8, [156, 190, 222]],
      [25, [120, 172, 224]],
      [60, [104, 160, 224]],
    ];
    if (alt <= stops[0][0]) return stops[0][1];
    for (let k = 1; k < stops.length; k++) {
      if (alt <= stops[k][0]) {
        const t = (alt - stops[k - 1][0]) / (stops[k][0] - stops[k - 1][0]);
        return stops[k][1].map((c, q) => Math.round(stops[k - 1][1][q] + (c - stops[k - 1][1][q]) * t));
      }
    }
    return stops[stops.length - 1][1];
  }

  function paintDial(day) {
    dialDay = day;
    const g = dial.getContext('2d');
    const w = dial.width;
    for (let x = 0; x < w; x += 2) {
      const c = skyColour(altitudeAt(day, ((x + 1) / w) * 24));
      g.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
      g.fillRect(x, 0, 2, dial.height);
    }
    sun = sunTimes(day);
  }

  function refresh(force) {
    const day = env.dayOfYear;
    if (day !== dialDay) paintDial(day);
    now.textContent = fmtClock(env.time);
    const md = monthDay(day);
    const white = day >= 145 && day <= 198;
    dateLine.textContent = `${fmtDate(day)} · ${white ? 'белые ночи' : SEASONS[md.month]}`;
    sunLine.textContent =
      sun.rise !== null && sun.set !== null ? `Восход ${fmtClock(sun.rise)} · закат ${fmtClock(sun.set)}` : altitudeAt(day, 13) > 0 ? 'Солнце не заходит' : 'Солнце не восходит';
    const alt = env.sunAltitude * RAD2DEG;
    altLine.textContent = alt >= 0 ? `Солнце ${fmtNum(alt)}° над горизонтом` : `Солнце ${fmtNum(-alt)}° под горизонтом`;
    if (!dragging || force) {
      timeSlider.value = String(env.time);
      daySlider.value = String(day);
    }
    dayOut.textContent = fmtDate(day);
    daySlider.style.setProperty('--vw-fill', `${((day - 1) / 364) * 100}%`);
  }

  timeSlider.addEventListener('pointerdown', () => (dragging = true));
  timeSlider.addEventListener('pointerup', () => (dragging = false));
  timeSlider.addEventListener('change', () => (dragging = false));
  timeSlider.addEventListener('input', () => setTime(Math.min(23.9999, Number(timeSlider.value))));
  daySlider.addEventListener('input', () => setDay(Number(daySlider.value)));

  const quick = (label, title, fn) => h('button', { class: 'vw-btn', title, onclick: fn }, label);

  function buildQuick() {
    clear(quickTime);
    clear(quickDay);
    quickTime.append(
      quick('Рассвет', 'Через четверть часа после восхода', () => setTime(sun.rise !== null ? sun.rise + 0.25 : 6)),
      quick('Утро', '9:00', () => setTime(9)),
      quick('Полдень', 'Солнце в высшей точке: около 13 часов', () => setTime(13)),
      quick('Вечер', '18:30', () => setTime(18.5)),
      quick('Закат', 'За четверть часа до захода', () => setTime(sun.set !== null ? sun.set - 0.25 : 20)),
      quick('Сумерки', 'Через сорок минут после захода', () => setTime(sun.set !== null ? sun.set + 0.67 : 21)),
      quick('Ночь', '1:00', () => setTime(1)),
    );
    quickDay.append(
      quick('Белые ночи', '21 июня', () => setDay(dayOfYear(5, 21))),
      quick('Золотая осень', '5 октября', () => setDay(dayOfYear(9, 5))),
      quick('Зимнее солнцестояние', '21 декабря', () => setDay(dayOfYear(11, 21))),
      quick('Весна', '20 апреля', () => setDay(dayOfYear(3, 20))),
    );
  }

  /* --------------------------------------------------------------------- settings of sky and weather */

  const sign = () => settings.list().map((d) => d.key).join('|');

  function buildExtra() {
    signature = sign();
    rows = [];
    clear(extra);
    const defs = settings.list().filter((d) => !d.hidden);
    const timeDef = findTimeDef(settings);
    const dayDef = findDayDef(settings);
    const skip = new Set([timeDef && timeDef.key, dayDef && dayDef.key]);
    const section = (title, list, absent) => {
      extra.appendChild(h('h3', null, title));
      if (!list.length) {
        if (absent) extra.appendChild(h('div', { class: 'vw-time-absent' }, absent));
        return;
      }
      for (const def of list) {
        const row = settingRow(ctx, def);
        rows.push(row);
        extra.appendChild(row.el);
      }
    };
    const speed = defs.filter((d) => SPEED_KEYS.includes(d.key));
    for (const d of speed) skip.add(d.key);
    // The speed of the clock sits right under the clock, without a heading of its own.
    clear(speedBox);
    for (const def of speed) {
      const row = settingRow(ctx, def);
      rows.push(row);
      speedBox.appendChild(row.el);
    }
    const weather = defs.filter((d) => d.key.startsWith('weather.') && !skip.has(d.key));
    section('Погода', weather, 'Настройки погоды появятся здесь, когда заработает система погоды.');
    // Look of the sky that is a matter of taste, not of performance (those stay in «Настройки»).
    const sky = defs.filter((d) => /^(sky|atmosphere|clouds)\./.test(d.key) && !d.presets && !skip.has(d.key));
    if (sky.length) section('Небо', sky, '');
  }

  const off = [
    events.on('settings:changed', (e) => {
      for (const r of rows) if (r.key === e.key) r.sync();
    }),
    events.on('settings:preset', () => {
      for (const r of rows) r.sync();
    }),
  ];
  buildQuick();

  return {
    el,
    onShow() {
      if (sign() !== signature) buildExtra();
      else for (const r of rows) r.sync();
      refresh(true);
    },
    update() {
      const t = performance.now();
      if (t < tickAt) return;
      tickAt = t + 250;
      if (sign() !== signature) buildExtra();
      refresh(false);
    },
    setTime,
    setDay,
    dispose() {
      for (const fn of off) fn();
    },
  };
}

/** Used by tests: the city has no fixed latitude here, so the helpers are exported through the panel only. */
export const _internal = { findTimeDef, findDayDef };
