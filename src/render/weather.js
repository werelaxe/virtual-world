/**
 * Weather system (`weather`, `ctx.world.weather`): the states of the sky over the year and their change, rain,
 * snow and fog, wet streets and snow cover (docs/style/life.md §9.4-§9.9).
 *
 * - weather/calendar.js: the weather of every hour of the year, the same on every visit (monthly frequencies
 *   and precipitation days of §9.4-§9.5, wind of §9.6, snow depth of §9.9);
 * - weather/model.js: the weather right now, with the memory of the ground (wetness, fresh snow);
 * - weather/particles.js: rain, snow and splashes around the camera (three instanced draw calls);
 * - weather/cover.js: the map of what is overhead (no rain under a bridge or in an arch) and of the kerbs;
 * - weather/surface.js: wet and snowy surfaces as a shader extension for the materials of other systems.
 *
 * ## What this system writes to `ctx.env` (in every mode except «как задано небом»)
 *
 * - `cloudCover` (only while the setting `sky.cloudCover` is «по погоде»), `rain`, `wetness`, `fogDensity`,
 *   `wind` (with gusts);
 * - `snow`: the intensity of the snowfall, 0..1, as `env.js` documents it. **The uniform `uniforms.uSnow` holds
 *   the snow cover instead** (0..1, how white undisturbed up-facing surfaces are): every surface shader in the
 *   project reads it that way. The intensity has its own uniform `uniforms.uSnowfall`;
 * - new uniforms: `uSnowCover` (the same cover), `uSnowfall`, `uSnowGround` (snow where people and cars go);
 * - new fields: `snowCover`, `temperature`, `cloudDark` (how heavy the cloud is, 0..1);
 * - `exposure` is lowered by up to a third under rain cloud, after the lighting system set it.
 *
 * ## `ctx.world.weather`
 *
 * See the typedef `WeatherApi` at the end of this file. Events: `weather:changed { state, look, previous }`
 * when the state or the look changes, `weather:lightning { strength, delay }` for every flash.
 *
 * Wet and snowy surfaces on materials of other systems: the shared tile materials (`ctx.world.tiles.materials`)
 * get them by themselves; any other lit material either calls `ctx.world.weather.apply(material, options)` or
 * carries the mark `material.userData.weather = true` (or an options object), which this system finds in the
 * scene within a second. Options: `SurfaceOptions` in weather/surface.js.
 */
import { Color, NoToneMapping, Vector3 } from 'three';
import { LOOKS, WeatherCalendar, makeSample, timeOf } from './weather/calendar.js';
import { MODES, WeatherModel, gustAt, populationFactors } from './weather/model.js';
import { CoverMap } from './weather/cover.js';
import { MAX_LAMPS, WeatherParticles } from './weather/particles.js';
import { WeatherSurfaces } from './weather/surface.js';
import { WeatherSound } from './weather/sound.js';
import { DEG2RAD, bearingToVector, clamp, smoothstep } from '../core/geo.js';
import { hashFloat } from '../core/rng.js';

/** Particle budgets at the amount setting 1 («высокое»): about 30 thousand in a downpour, 20 in a blizzard. */
const BASE = { rain: 28000, snow: 20000, splash: 3000 };
/** The amount setting goes up to this. */
const MAX_AMOUNT = 2;
/** Lamps further than this from the camera neither light the rain nor streak in the asphalt. */
const LAMP_RANGE = 70;
/** Height of the luminaire above the ground by kind (street.md §6.2). */
const LAMP_HEIGHT = { street: 9.5, park: 4.2, wall: 7 };
/** Warm LED `#FFD9A0` and sodium `#FFB25A` (street.md §6.4), between the two, linear. */
const LAMP_COLOR = new Color('#FFC680');

const MODE_OPTIONS = [
  { value: 'auto', label: 'Авто по календарю' },
  { value: 'sky', label: 'Как задано небом' },
  ...Object.keys(LOOKS).map((id) => ({ value: id, label: LOOKS[id].label })),
];

function defineSettings(settings) {
  settings.define({
    key: 'weather.mode',
    label: 'Погода',
    category: 'Мир',
    type: 'select',
    options: MODE_OPTIONS,
    default: 'auto',
    description:
      '«Авто» — погода по календарю: в один и тот же день и час она всегда одна и та же. «Как задано небом» — погода ничего не меняет.',
  });
  settings.define({
    key: 'weather.particles',
    label: 'Количество капель и снежинок',
    category: 'Графика',
    type: 'range',
    min: 0,
    max: MAX_AMOUNT,
    step: 0.05,
    default: 1,
    presets: { low: 0.4, medium: 0.7, high: 1, ultra: 1.6 },
    description: '1 — около 30 тысяч капель в ливень. 0 — осадки не рисуются, улицы всё равно мокнут.',
  });
  settings.define({
    key: 'weather.distance',
    label: 'Дальность осадков',
    category: 'Графика',
    type: 'range',
    min: 10,
    max: 40,
    step: 1,
    unit: 'м',
    default: 26,
    presets: { low: 16, medium: 22, high: 26, ultra: 34 },
    description: 'Размер области вокруг камеры, в которой видны отдельные капли и снежинки; дальше дождь — дымка.',
  });
  settings.define({
    key: 'weather.puddles',
    label: 'Лужи',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Лужи в выбоинах и вдоль бордюров, круги от капель.',
  });
  settings.define({
    key: 'weather.reflections',
    label: 'Отражения на мокрой мостовой',
    category: 'Графика',
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
    description: 'Фонари, дома и освещённые окна в лужах и на мокром асфальте.',
  });
  // For screenshots and tests: pin how wet the ground is and how much snow lies (-1: as the weather has it).
  settings.define({ key: 'weather.wetness', label: 'Влажность мостовой', category: 'Мир', type: 'range', min: -1, max: 1, step: 0.01, default: -1, hidden: true });
  settings.define({ key: 'weather.snowCover', label: 'Снежный покров', category: 'Мир', type: 'range', min: -1, max: 1, step: 0.01, default: -1, hidden: true });
}

const _gust = { factor: 1, swing: 0 };
const _dir = { x: 0, z: 0 };
const _light = new Color();
const _fwd = new Vector3();
/** What the surfaces get every frame (one object, filled in place). */
const _surf = { rain: 0, puddles: true, snowCover: 0, snowGround: 0, lamps: 0, windows: 0, reflections: true, roadSnow: 0, paveSnow: 0, thaw: 0 };
const _frame = {
  dt: 0,
  rain: 0,
  snow: 0,
  wetSnow: 0,
  windX: 0,
  windZ: 0,
  amount: 0.5,
  distance: 26,
  splashes: true,
  light: _light,
  lampsOn: 0,
  snowLight: new Color(),
};

const state = {
  /** @type {WeatherCalendar|null} */ calendar: null,
  /** @type {WeatherModel|null} */ model: null,
  /** @type {CoverMap|null} */ cover: null,
  /** @type {WeatherParticles|null} */ particles: null,
  /** @type {WeatherSurfaces|null} */ surfaces: null,
  /** @type {WeatherSound|null} */ sound: null,
  api: null,
  off: [],
  /** tile key -> Float32Array of lamps (x, y, z triples) */
  lampTiles: new Map(),
  /** The values of `lampTiles` as a plain list, rebuilt when a tile comes or goes. */
  lampList: [],
  lampTimer: 0,
  lampDist: new Float32Array(MAX_LAMPS + 1),
  lampIdx: new Float32Array((MAX_LAMPS + 1) * 3),
  trackTimer: 0,
  busy: 0,
  busyFrames: 0,
  nearWater: 0,
  waterTimer: 0,
  flash: 0,
  flashSlot: -1,
  lastState: '',
  lastLook: '',
  uSnowfall: { value: 0 },
  uSnowCover: { value: 0 },
  uSnowGround: { value: 0 },
  snowShadowed: false,
  added: [],
  env: null,
  engine: null,
  settings: null,
};

/** Lamps of a tile from its props: where the light hangs. */
function lampsOfTile(ctx, tile, data) {
  const props = data && data.props;
  if (!props || !props.length) return null;
  const ground = ctx.world.ground;
  const out = [];
  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (p.k !== 'lamp') continue;
    let x = tile.origin.x + p.x / 100;
    let z = tile.origin.z - p.y / 100;
    const wall = p.m === 'wall';
    const kind = wall ? 'wall' : p.t === 'park' ? 'park' : 'street';
    const base = ground ? ground.heightAt(x, z, 1.5) : 0;
    if (kind !== 'park' && typeof p.d === 'number') {
      // the arm reaches out over the roadway
      bearingToVector(p.d, _dir);
      const reach = wall ? 1.0 : 1.6;
      x += _dir.x * reach;
      z += _dir.z * reach;
    }
    out.push(x, base + LAMP_HEIGHT[kind], z);
  }
  return out.length ? new Float32Array(out) : null;
}

/** Pick the lamps nearest to the point the camera looks at and write them to the shared uniform array. */
function selectLamps(ctx) {
  const { camera } = ctx;
  const lamps = state.particles.lamps;
  camera.getWorldDirection(_fwd);
  const fl = Math.hypot(_fwd.x, _fwd.z) || 1;
  // a little ahead: what is behind the back matters less
  const px = camera.position.x + (_fwd.x / fl) * 8;
  const pz = camera.position.z + (_fwd.z / fl) * 8;
  const N = MAX_LAMPS + 1;
  const dist = state.lampDist;
  const pos = state.lampIdx;
  dist.fill(Infinity);
  const list = state.lampList;
  for (let t = 0; t < list.length; t++) {
    const arr = list[t];
    for (let i = 0; i < arr.length; i += 3) {
      const dx = arr[i] - px;
      const dz = arr[i + 2] - pz;
      const d = dx * dx + dz * dz;
      if (d >= dist[N - 1]) continue;
      // insertion into the short sorted list
      let k = N - 1;
      while (k > 0 && dist[k - 1] > d) {
        dist[k] = dist[k - 1];
        pos[k * 3] = pos[(k - 1) * 3];
        pos[k * 3 + 1] = pos[(k - 1) * 3 + 1];
        pos[k * 3 + 2] = pos[(k - 1) * 3 + 2];
        k--;
      }
      dist[k] = d;
      pos[k * 3] = arr[i];
      pos[k * 3 + 1] = arr[i + 1];
      pos[k * 3 + 2] = arr[i + 2];
    }
  }
  // The ninth nearest sets the edge: a lamp that is about to drop out of the list has already faded.
  const edge = Math.min(LAMP_RANGE, Math.sqrt(dist[N - 1]));
  for (let i = 0; i < MAX_LAMPS; i++) {
    const l = lamps[i];
    if (dist[i] === Infinity) {
      l.set(0, -1000, 0, 0);
      continue;
    }
    const d = Math.sqrt(dist[i]);
    l.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 1 - smoothstep(edge * 0.7, edge, d));
  }
}

/** Share of water around the camera, 0..1. */
function waterAround(ctx) {
  const ground = ctx.world.ground;
  if (!ground || typeof ground.surfaceAt !== 'function') return 0;
  const { x, z } = ctx.camera.position;
  let n = ground.surfaceAt(x, z).water ? 3 : 0;
  // two rings of eight: a canal is 12-20 m wide and begins behind the roadway of its embankment
  for (let i = 0; i < 8 && n < 3; i++) {
    const c = Math.cos(i * 0.7854);
    const d = Math.sin(i * 0.7854);
    if (ground.surfaceAt(x + 15 * c, z + 15 * d).water) n++;
    if (ground.surfaceAt(x + 30 * c, z + 30 * d).water) n++;
  }
  return Math.min(1, n / 3);
}

/**
 * Morning mist over the water (§9.4: fog "from before dawn; over the water in August-October"): 0..1.
 * @param {number} dayOfYear @param {number} hours @param {{windSpeed: number, rain: number, snow: number, temp: number}} m
 */
export function waterMistAt(dayOfYear, hours, m) {
  const season = smoothstep(205, 222, dayOfYear) * (1 - smoothstep(298, 312, dayOfYear));
  const morning = smoothstep(2.5, 4.5, hours) * (1 - smoothstep(7.5, 9.5, hours));
  const calm = 1 - smoothstep(2.5, 5, m.windSpeed);
  const dry = m.rain > 0.02 || m.snow > 0.02 ? 0 : 1;
  return season * morning * calm * dry;
}

function ov(v) {
  return typeof v === 'number' && v >= 0 ? v : null;
}

function buildApi() {
  const m = state.model;
  const factors = { residents: 1, tourists: 1, sitting: 1, cars: 1, carSpeed: 1, boats: 1 };
  const api = {
    /**
     * Lamps of another system (the New Year lights) that mirror in the wet ground and light the falling snow like the
     * street lamps: `x, y, z` each, null takes them away.
     * @param {string} id @param {Float32Array|null} xyz
     */
    setLamps(id, xyz) {
      if (xyz && xyz.length) state.lampTiles.set(`+${id}`, xyz);
      else if (!state.lampTiles.delete(`+${id}`)) return;
      state.lampList.length = 0;
      for (const arr of state.lampTiles.values()) state.lampList.push(arr);
      state.lampTimer = 0;
    },
    calendar: state.calendar,
    model: m,
    modes: MODES,
    looks: LOOKS,
    /** Live values, refreshed every frame. */
    state: 'clear',
    look: 'clear',
    label: LOOKS.clear.label,
    cloudCover: 0,
    darkness: 0,
    rain: 0,
    snow: 0,
    wetness: 0,
    snowCover: 0,
    snowDepth: 0,
    roadSnow: 0,
    paveSnow: 0,
    thaw: 0,
    temperature: 10,
    windFrom: 270,
    windSpeed: 2,
    gust: 1,
    visibility: 20000,
    sunshine: 1,
    thunder: 0,
    lightning: 0,
    covered: false,
    waterMist: 0,
    factors,
    /** What the audio system may want: 0..1 each. */
    sound: { rain: 0, roof: 0, wind: 0, gust: 0 },
    uniforms: null,
    particles: state.particles.counts,
    forecast(hours, out) {
      return m.forecast(hours, out);
    },
    sampleAt(dayOfYear, hours, out = makeSample()) {
      return state.calendar.sample(timeOf(dayOfYear, hours), out);
    },
    coverAt(x, y, z) {
      return state.cover.coveredAt(x, y, z);
    },
    apply(material, options) {
      return state.surfaces.apply(material, options);
    },
    /**
     * Jump to the weather of the current mode, date and hour at once, without the transition (after the
     * clock was set by hand, for pictures and tests).
     */
    snap() {
      const env = state.env;
      const settings = state.settings;
      let mode = settings.get('weather.mode');
      if (MODES.indexOf(mode) < 0) mode = 'auto';
      m.wetOverride = ov(settings.get('weather.wetness'));
      m.snowOverride = ov(settings.get('weather.snowCover'));
      m.reset(mode, timeOf(env.dayOfYear, env.time));
    },
  };
  api.uniforms = {
    uSnowCover: state.uSnowCover,
    uSnowfall: state.uSnowfall,
    uSnowGround: state.uSnowGround,
    uWxCover: state.cover.uniforms.uWxCover,
    uWxCoverInfo: state.cover.uniforms.uWxCoverInfo,
    uWxLamps: state.surfaces.uniforms.uWxLamps,
  };
  return api;
}

export default {
  id: 'weather',
  deps: ['tiles'],
  after: ['sky', 'lighting', 'roads', 'water'],

  async init(ctx) {
    const { env, settings, events, city } = ctx;
    defineSettings(settings);
    state.env = env;
    state.engine = ctx.engine;
    state.settings = settings;

    state.calendar = new WeatherCalendar({
      seed: `${city.id}#${(city.mod && city.mod.climate && city.mod.climate.year) || 145}`,
      lat: env.lat,
      lon: env.lon,
      timezoneOffsetHours: env.timezoneOffsetHours,
    });
    state.model = new WeatherModel(state.calendar);

    // `env.snow` stays the intensity of the snowfall; the uniform `uSnow`, which every surface shader reads as
    // "snow on the ground", gets the cover. See the header.
    const fall = state.uSnowfall;
    Object.defineProperty(env, 'snow', {
      configurable: true,
      enumerable: true,
      get: () => fall.value,
      set: (v) => {
        fall.value = v;
      },
    });
    state.snowShadowed = true;
    for (const [name, u] of [['uSnowfall', state.uSnowfall], ['uSnowCover', state.uSnowCover], ['uSnowGround', state.uSnowGround]]) {
      if (!env.uniforms[name]) {
        env.uniforms[name] = u;
        state.added.push(name);
      }
    }
    env.snowCover = 0;
    env.temperature = 10;
    env.cloudDark = 0;

    state.cover = new CoverMap(ctx);
    state.particles = new WeatherParticles(ctx, {
      cover: state.cover,
      maxRain: BASE.rain * MAX_AMOUNT,
      maxSnow: BASE.snow * MAX_AMOUNT,
      maxSplash: BASE.splash * MAX_AMOUNT,
    });
    state.particles.lampColor.copy(LAMP_COLOR);
    state.surfaces = new WeatherSurfaces(ctx, {
      cover: state.cover,
      lamps: state.particles.lamps,
      lampColor: LAMP_COLOR,
      snowGround: state.uSnowGround,
    });
    state.sound = new WeatherSound(ctx);

    // The cover map forgets the cells of a tile that came or went, and of the strip of its neighbours that its houses
    // reach into (a house belongs to one tile; its roof and front often stand some tens of metres into the next, and
    // a front missed there takes the trodden way and the white rim off the pavement in front of it).
    const T = city.tileSize || 250;
    const R = 64;
    const touch = (tile) => {
      if (tile && tile.origin) state.cover.invalidateRect(tile.origin.x - R, tile.origin.z - T - R, tile.origin.x + T + R, tile.origin.z + R);
      else state.cover.invalidate();
    };
    // Lamps come from the props of the near tiles.
    const relist = () => {
      state.lampList.length = 0;
      for (const arr of state.lampTiles.values()) state.lampList.push(arr);
    };
    const onLoaded = (e) => {
      touch(e.tile);
      if (e.lod !== 'near') {
        state.lampTiles.delete(e.key);
      } else {
        try {
          const arr = lampsOfTile(ctx, e.tile, e.data);
          if (arr) state.lampTiles.set(e.key, arr);
          else state.lampTiles.delete(e.key);
        } catch (err) {
          state.lampTiles.delete(e.key);
        }
      }
      relist();
      state.lampTimer = 0;
    };
    const onUnloaded = (e) => {
      touch(e.tile);
      if (!e.nextLod) state.lampTiles.delete(e.key);
      relist();
    };
    const onTeleport = () => {
      state.cover.invalidate();
      state.particles.resetMotion();
      state.lampTimer = 0;
      state.waterTimer = 0;
      state.nearWater = -1; // take the next reading as it is
    };
    events.on('tile:loaded', onLoaded);
    events.on('tile:unloaded', onUnloaded);
    events.on('player:teleport', onTeleport);
    state.off.push(
      () => events.off('tile:loaded', onLoaded),
      () => events.off('tile:unloaded', onUnloaded),
      () => events.off('player:teleport', onTeleport),
    );
    const tiles = ctx.world.tiles;
    if (tiles && typeof tiles.forEach === 'function') {
      tiles.forEach((tile) => {
        if (tile.lod === 'near') onLoaded({ key: tile.key, lod: 'near', tile, data: tile.data });
      });
    }

    state.surfaces.track();
    state.api = buildApi();
    ctx.world.weather = state.api;

    // Start in the steady state of the hour: no easing in from nothing.
    state.model.wetOverride = ov(settings.get('weather.wetness'));
    state.model.snowOverride = ov(settings.get('weather.snowCover'));
    state.model.reset(settings.get('weather.mode'), timeOf(env.dayOfYear, env.time));
    this.update(0, ctx);
  },

  update(dt, ctx) {
    const { env, settings, camera, engine, renderer } = ctx;
    const m = state.model;
    const api = state.api;
    if (!m || !api) return;

    /* ---- the weather itself ---- */
    let mode = settings.get('weather.mode');
    if (MODES.indexOf(mode) < 0) mode = 'auto';
    m.wetOverride = ov(settings.get('weather.wetness'));
    m.snowOverride = ov(settings.get('weather.snowCover'));
    const t = timeOf(env.dayOfYear, env.time);
    // A picture shows the weather it was asked for, not the first seconds of its arrival.
    m.update(engine && engine.shot ? 1e6 : dt, mode, t);

    const drive = mode !== 'sky';
    let rain;
    let snow;
    let wetness;
    let cover;
    if (drive) {
      rain = m.rain;
      snow = m.snow;
      wetness = m.wetness;
      cover = m.snowCover;
    } else {
      // Hands off: draw whatever the environment says.
      rain = env.rain;
      snow = env.snow;
      wetness = m.wetOverride !== null ? m.wetOverride : env.wetness;
      cover = m.snowOverride !== null ? m.snowOverride : env.uniforms.uSnow.value;
    }
    const snowGround = clamp(cover * (0.5 + 0.5 * (drive ? m.paveSnow : 0)), 0, 1);

    // Mist over the water on a late-summer or autumn morning.
    state.waterTimer -= dt;
    if (state.waterTimer <= 0) {
      state.waterTimer = 0.5;
      const w = waterAround(ctx);
      state.nearWater = state.nearWater < 0 || dt <= 0 ? w : state.nearWater + (w - state.nearWater) * 0.35;
    }
    const mist = drive ? waterMistAt(env.dayOfYear, env.time, m) : 0;

    if (drive) {
      const skyAuto = !settings.has('sky.cloudCover') || settings.get('sky.cloudCover') === 'auto';
      if (skyAuto) env.cloudCover = m.cloud;
      env.rain = rain;
      env.snow = snow;
      env.wetness = wetness;
      // over the water the morning haze never lets the far bank stand sharp (visibility 2.5 km), and a mist or a fog
      // lies thicker there: 400-600 m along a canal where the streets still see a kilometre and more
      let density = Math.min(m.fogDensity * (1 + 2.4 * mist * state.nearWater), Math.max(m.fogDensity, 0.011));
      density = Math.max(density, 0.0008 * mist * state.nearWater);
      env.fogDensity = density;
      gustAt(env.elapsed, _gust);
      const sp = m.windSpeed * _gust.factor;
      const th = (m.windFrom + _gust.swing) * DEG2RAD;
      env.wind.set(-Math.sin(th) * sp, 0, Math.cos(th) * sp);
      env.uniforms.uSnow.value = cover;
      env.cloudDark = m.dark;
      env.temperature = m.temp;
    }
    env.snowCover = cover;
    state.uSnowCover.value = cover;
    state.uSnowGround.value = snowGround;

    /* ---- lightning, and the gloom under rain cloud ---- */
    let flash = 0;
    if (drive && m.thunder > 0.3 && !env.clockLocked) {
      // one chance of a flash in every six seconds of a thunderstorm
      const slot = Math.floor(env.elapsed / 6);
      const at = hashFloat('lightning', slot);
      if (at < 0.3 * m.thunder) {
        const age = env.elapsed - slot * 6 - (0.5 + at * 15);
        if (age >= 0 && age < 0.45) {
          flash = (age < 0.06 ? 1 : age < 0.16 ? 0.15 : age < 0.22 ? 0.8 : Math.max(0, 1 - (age - 0.22) / 0.23) * 0.5) * m.thunder;
          if (state.flashSlot !== slot) {
            state.flashSlot = slot;
            const delay = 1 + hashFloat('thunder', slot) * 7;
            ctx.events.emit('weather:lightning', { strength: m.thunder, delay });
            state.sound.thunder(delay, m.thunder);
          }
        }
      }
    }
    state.flash = flash;
    const lit = engine && engine.systems && typeof engine.systems.isReady === 'function' && engine.systems.isReady('lighting');
    if (drive && lit) {
      // a camera meets most of it with a longer exposure: photographs of rainy streets are bright, their sky nearly
      // white (docs/style/life.md 9.3), so only a little of the weight of the cloud is left to see
      const gloom = 1 - 0.1 * clamp((m.dark - 0.42) / 0.58, 0, 1) * (1 - env.skyDark);
      if (gloom < 0.999) {
        env.exposure *= gloom;
        if (renderer.toneMapping !== NoToneMapping) renderer.toneMappingExposure *= gloom;
      }
      if (flash > 0 && env.hemiLight) env.hemiLight.intensity *= 1 + 3 * flash;
    }

    /* ---- what is overhead; lamps ---- */
    const cam = camera.position;
    // (the winter ground reads the map too: the kerbs of the snow-covered streets)
    const active = rain > 0.004 || snow > 0.004 || wetness > 0.01 || cover > 0.003;
    if (active) {
      // the kerb map (some 30 ms of work per rebuild) only under snow: rain alone reads the cover map
      state.cover.kerbOn = cover > 0.003;
      state.cover.update(cam.x, cam.z, engine && engine.shot ? 6000 : 1500);
      // a picture waits for the map, and in winter for the kerb map built from it (bounded: tiles that keep
      // streaming keep it busy)
      const waiting = state.cover.pending || (!!(engine && engine.shot) && state.cover.kerbBusy);
      if (waiting && state.busyFrames < 600) {
        if (!state.busy && engine && engine.busy) state.busy = engine.busy.begin('weather cover');
        state.busyFrames++;
      } else if (state.busy) {
        engine.busy.end(state.busy);
        state.busy = 0;
      }
      if (!waiting) state.busyFrames = 0;
    } else if (state.busy) {
      engine.busy.end(state.busy);
      state.busy = 0;
    }
    const covered = active ? state.cover.coveredAt(cam.x, cam.y, cam.z) : false;

    state.lampTimer -= dt;
    const lampsOn = env.lampsOn;
    if (active && lampsOn > 0.01) {
      if (state.lampTimer <= 0) {
        state.lampTimer = 0.2;
        selectLamps(ctx);
      }
    }

    /* ---- particles ---- */
    const f = _frame;
    f.dt = dt;
    f.rain = rain;
    f.snow = snow;
    f.wetSnow = snow > 0.004 ? clamp(rain / 0.2, 0, 1) : 0;
    f.windX = env.wind.x;
    f.windZ = env.wind.z;
    f.amount = settings.get('weather.particles') / MAX_AMOUNT;
    f.distance = settings.get('weather.distance');
    f.splashes = true;
    f.lampsOn = lampsOn;
    // rain shows the sky it refracts; a flake is a white thing in the light of the sky and the sun
    const flashLight = 1 + 4 * flash;
    _light.copy(env.skyHorizon).lerp(env.ambientSky, 0.5).multiplyScalar(flashLight);
    // the glow of the sky too: at night a flake in front of a lit shop window must not read as a dark hole
    f.snowLight.copy(env.ambientSky).multiplyScalar(0.95 * flashLight);
    f.snowLight.r += env.skyHorizon.r * 0.35;
    f.snowLight.g += env.skyHorizon.g * 0.35;
    f.snowLight.b += env.skyHorizon.b * 0.35;
    f.snowLight.r += env.sunColor.r * env.sunIntensity * 0.1;
    f.snowLight.g += env.sunColor.g * env.sunIntensity * 0.1;
    f.snowLight.b += env.sunColor.b * env.sunIntensity * 0.1;
    if (f.amount <= 0) {
      f.rain = 0;
      f.snow = 0;
    }
    state.particles.update(f);

    /* ---- surfaces ---- */
    state.trackTimer -= dt;
    if (state.trackTimer <= 0) {
      state.trackTimer = 1;
      state.surfaces.track();
    }
    const sv = _surf;
    sv.rain = rain;
    sv.puddles = !!settings.get('weather.puddles');
    sv.snowCover = cover;
    sv.snowGround = snowGround;
    sv.lamps = lampsOn;
    sv.windows = env.windowLight;
    sv.reflections = !!settings.get('weather.reflections');
    sv.roadSnow = drive ? m.roadSnow : 0;
    sv.paveSnow = drive ? m.paveSnow : 0;
    sv.thaw = drive ? m.thaw : 0;
    state.surfaces.update(sv);

    /* ---- what others read ---- */
    if (m.state !== state.lastState || m.look !== state.lastLook) {
      const previous = state.lastState;
      state.lastState = m.state;
      state.lastLook = m.look;
      if (previous) ctx.events.emit('weather:changed', { state: m.state, look: m.look, previous });
    }
    api.state = m.state;
    api.look = m.look;
    api.label = (LOOKS[m.look] || LOOKS.clear).label;
    api.cloudCover = env.cloudCover;
    api.darkness = m.dark;
    api.rain = rain;
    api.snow = snow;
    api.wetness = wetness;
    api.snowCover = cover;
    api.snowDepth = m.snowDepth;
    api.roadSnow = m.roadSnow;
    api.paveSnow = m.paveSnow;
    api.thaw = m.thaw;
    api.temperature = m.temp;
    api.windFrom = m.windFrom;
    api.windSpeed = m.windSpeed;
    api.gust = _gust.factor;
    api.visibility = 1.98 / Math.max(env.fogDensity, 1e-6);
    api.sunshine = m.sunshine;
    api.thunder = m.thunder;
    api.lightning = flash;
    api.covered = covered;
    api.waterMist = mist;
    populationFactors(m, api.factors);
    const snd = api.sound;
    snd.rain = rain;
    snd.roof = covered ? 1 : 0;
    snd.wind = clamp(env.windSpeed / 14, 0, 1);
    snd.gust = clamp((_gust.factor - 1) / 1.1, 0, 1);
    state.sound.update(dt, snd);
  },

  dispose() {
    for (const off of state.off) {
      try {
        off();
      } catch (err) {
        /* ignore */
      }
    }
    state.off.length = 0;
    if (state.busy && state.engine) state.engine.busy.end(state.busy);
    state.busy = 0;
    const env = state.env;
    if (env) {
      // give `env.snow` back to the accessor of the class, and take our uniforms out again
      if (state.snowShadowed) delete env.snow;
      for (const name of state.added) delete env.uniforms[name];
      env.uniforms.uSnow.value = 0;
    }
    state.added.length = 0;
    state.snowShadowed = false;
    if (state.sound) state.sound.dispose();
    if (state.particles) state.particles.dispose();
    if (state.surfaces) state.surfaces.dispose();
    if (state.cover) state.cover.dispose();
    state.sound = state.particles = state.surfaces = state.cover = null;
    state.model = state.calendar = state.api = null;
    state.lampTiles.clear();
    state.lampList.length = 0;
  },
};

/**
 * @typedef {Object} WeatherApi `ctx.world.weather`
 * @property {WeatherCalendar} calendar the year: `sample(t)`, `spellAt(t)`, `snowDepthAt(t)`
 * @property {WeatherModel} model the weather right now with its memory
 * @property {string} state `clear | broken | overcast | fog | drizzle | rain | shower | snow` (life.md §9.4)
 * @property {string} look the finer look, a key of `LOOKS` (`mist`, `wetsnow`, `blizzard`, ...)
 * @property {string} label the look in Russian
 * @property {number} cloudCover 0..1 @property {number} darkness how heavy the cloud is, 0..1
 * @property {number} rain intensity 0..1 (drizzle 0.15, rain 0.5, shower 1)
 * @property {number} snow snowfall intensity 0..1
 * @property {number} wetness how wet the ground is, 0..1
 * @property {number} snowCover how white undisturbed up-facing surfaces are, 0..1
 * @property {number} snowDepth cm @property {number} roadSnow fresh snow on the roadway 0..1
 * @property {number} paveSnow fresh snow on pavements 0..1 @property {number} thaw 0..1 melting snow
 * @property {number} temperature °C @property {number} windFrom compass degrees the wind blows from
 * @property {number} windSpeed mean m/s (the gusty velocity is `env.wind`) @property {number} gust factor
 * @property {number} visibility metres @property {number} sunshine direct sun 0..1
 * @property {number} thunder 0..1 a thunderstorm is on @property {number} lightning 0..1 flash right now
 * @property {boolean} covered the camera stands under a bridge, an arch or a roof
 * @property {number} waterMist 0..1 morning mist over the water
 * @property {{residents: number, tourists: number, sitting: number, cars: number, carSpeed: number, boats: number}} factors
 *   population multipliers of life.md §2.4 for the weather right now
 * @property {{rain: number, roof: number, wind: number, gust: number}} sound
 * @property {(hours: number, out?: Object) => Object} forecast the weather `hours` from now
 * @property {(dayOfYear: number, hours: number, out?: Object) => Object} sampleAt the calendar at a date
 * @property {(x: number, y: number, z: number) => boolean} coverAt is something overhead at a world point
 * @property {(material: import('three').Material, options?: import('./weather/surface.js').SurfaceOptions) => import('three').Material} apply
 *   stack wetness and snow on a lit material of your own
 */

/** Particle budgets at the amount setting 1. */
export { BASE as PARTICLE_BASE };
