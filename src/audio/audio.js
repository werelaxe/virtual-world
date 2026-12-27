/**
 * System `audio`: the sound of the city. Recordings under CC0 or in the public domain (`public/data/sounds/`,
 * docs/sounds.md; recordings.js says which stands behind which name) are loaded in the background after the first
 * picture, when a sound first needs them; until they come, and wherever one is missing, WebAudio synthesis plays.
 *
 * Sets `ctx.audio` to the AudioEngine (engine.js has the API in its header; the sound names are in library.js):
 *
 * ```js
 * const A = ctx.audio;                                  // check: the system may be absent or disabled
 * if (A) A.playAt('tram.bell', { x, y, z });
 * const h = A && A.loopOn('tram.rumble', () => tram.position, { gain: 0.8 });
 * h.set('speed', tram.speed);   h.stop();
 * ```
 *
 * The AudioContext is created or resumed from the first user gesture anywhere on the page (pointer, key, touch,
 * or the `ui:start` event of the interface): before that, and wherever the browser refuses audio (a sandboxed
 * frame, no WebAudio), everything is silent and harmless. Settings (category «Звук»): `audio.enabled`,
 * `audio.master`, `audio.speech` (people: talk, announcements, the crowd), `audio.ambience`, `audio.traffic`,
 * `audio.nature`, `audio.steps`, `audio.bells` (volumes in %),
 * `audio.distance` (hearing distance, m), `audio.voices` (simultaneous emitters), `audio.reverb`,
 * `audio.background` (keep playing in a hidden tab).
 *
 * What runs here besides the engine: the ambience of the place (ambience.js, from tile data), the people who speak
 * (voices.js: passers-by, guides, barkers, announcements; `audio.speech`), the listener's own
 * steps, landings, splashes and flight (body.js; events `player:step`, `player:land`, `player:splash`), and the
 * schedule (schedule.js: the noon gun, the chimes of the tower clock, church bells; emits `audio:noon-gun`). What sounds in one
 * city only stands in `sounds` of its module (src/cities/<id>/sounds.js).
 */
import { AudioEngine } from './engine.js';
import { SampleBank } from './samples.js';
import { GROUPS } from './library.js';
import { Ambience } from './ambience.js';
import { Body } from './body.js';
import { Schedule } from './schedule.js';
import { Voices } from './voices.js';
import { theCity } from '../cities/index.js';

const GROUP_LABELS = {
  speech: 'Голоса прохожих',
  ambience: 'Фон города',
  traffic: 'Транспорт',
  nature: 'Птицы, вода и погода',
  steps: 'Шаги и полёт',
  bells: 'Колокола и куранты',
};

const GROUP_HINTS = {
  speech: 'Разговоры на улице, гиды, зазывалы, объявления в транспорте и гул толпы. 0 — выключить',
};

const GESTURES = ['pointerdown', 'mousedown', 'keydown', 'touchend', 'click'];

/** The recordings may be fetched this long after the start at the latest, if no city comes, seconds. */
const OPEN_AFTER = 25;

/** Sounds fetched, or rendered (one per frame), ahead of time once audio runs. */
const WARM = [
  'step.asphalt',
  'step.slabs',
  'step.setts',
  'step.wet',
  'step.gravel',
  'step.grass',
  'amb.city',
  'car.engine',
  'amb.crowd',
  'amb.courtyard',
  'amb.leaves',
  'amb.birds',
  'amb.water',
  'pigeon.coo',
  'gull.call',
  'sparrows',
  'car.passby',
  'cannon',
  'cannon.street',
  'bell.chime',
  'bell.hour',
  'bell.big',
  'bell.middle',
  'bell.small',
];

let engine = null;
let ambience = null;
let body = null;
let schedule = null;
let voices = null;
let cleanup = [];
const ear = { x: 0, y: 0, z: 0 };
/** Parts still running (a part that throws is switched off, the others go on). */
const parts = { ambience: true, body: true, schedule: true, voices: true };

function fail(part, err) {
  parts[part] = false;
  console.warn(`[audio] ${part} disabled:`, err && err.stack ? err.stack : err);
}

function defineSettings(settings) {
  const cat = 'Звук';
  const { gun } = theCity().sounds;
  settings.define({ key: 'audio.enabled', label: 'Звук', category: cat, type: 'bool', default: true });
  settings.define({ key: 'audio.master', label: 'Общая громкость', category: cat, type: 'range', min: 0, max: 100, step: 5, unit: '%', default: 80 });
  for (const g of GROUPS) {
    settings.define({ key: `audio.${g}`, label: g === 'bells' && gun ? 'Колокола и полуденная пушка' : GROUP_LABELS[g], description: GROUP_HINTS[g], category: cat, type: 'range', min: 0, max: 100, step: 5, unit: '%', default: 100 });
  }
  settings.define({
    key: 'audio.distance',
    label: 'Дальность слышимости',
    description: `Дальше этого расстояния машины, птицы и шаги не звучат (колокола${gun ? ' и пушку' : ''} слышно дальше)`,
    category: cat,
    type: 'range',
    min: 50,
    max: 400,
    step: 10,
    unit: 'м',
    default: 150,
    presets: { low: 90, medium: 120, high: 150, ultra: 220 },
  });
  settings.define({
    key: 'audio.voices',
    label: 'Одновременных звуков',
    description: 'Сколько источников вокруг звучит одновременно; остальные, самые тихие, ждут своей очереди',
    category: cat,
    type: 'range',
    min: 8,
    max: 48,
    step: 1,
    default: 24,
    presets: { low: 12, medium: 18, high: 24, ultra: 32 },
  });
  settings.define({
    key: 'audio.reverb',
    label: 'Эхо дворов, арок и улиц',
    category: cat,
    type: 'bool',
    default: true,
    presets: { low: false, medium: true, high: true, ultra: true },
  });
  settings.define({ key: 'audio.background', label: 'Звук в фоновой вкладке', category: cat, type: 'bool', default: false });
}

function readConfig(settings) {
  const groups = {};
  for (const g of GROUPS) groups[g] = settings.get(`audio.${g}`) / 100;
  return {
    enabled: settings.get('audio.enabled'),
    master: settings.get('audio.master') / 100,
    groups,
    distance: settings.get('audio.distance'),
    voices: settings.get('audio.voices'),
    reverb: settings.get('audio.reverb'),
  };
}

/** World positions of the scheduled sources: the city table, with landmark positions where the manifest has them. */
function schedulePlaces(city) {
  const table = theCity().sounds;
  const lm = new Map((city.landmarks || []).map((l) => [l.id, l]));
  const at = (p) => {
    if (!p) return null;
    const l = p.landmark && lm.get(p.landmark);
    const w = l ? { x: l.x, z: l.z } : city.toWorld(p.lat, p.lon);
    return { x: w.x, y: p.y || 20, z: w.z, tune: p.tune, gain: p.gain, reach: p.reach };
  };
  return {
    gun: at(table.gun),
    chimes: at(table.chimes),
    towers: table.towers.map((t) => ({ ...at(t), id: t.id, pitch: t.pitch, feasts: !!t.feasts })),
    easterDay: table.easterDay,
  };
}

export default {
  id: 'audio',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    const pool = ctx.workers;
    // ---- the recordings: the index now, the files after the first picture (nothing here delays the start)
    const samples = typeof fetch === 'function' && ctx.city && ctx.city.baseUrl ? new SampleBank() : null;
    engine = new AudioEngine({ samples, render: pool && pool.call ? (name, variant) => pool.call('audio.render', { name, variant }) : undefined });
    if (samples) {
      samples.load(`${ctx.city.baseUrl}sounds/index.json`);
      const open = () => samples.open();
      const timer = setTimeout(open, OPEN_AFTER * 1000);
      cleanup.push(ctx.events.on('tiles:ready', open), () => clearTimeout(timer));
    }
    engine.configure(readConfig(ctx.settings));
    ctx.audio = engine;
    const apply = () => engine && engine.configure(readConfig(ctx.settings));
    for (const key of ['audio.enabled', 'audio.master', 'audio.distance', 'audio.voices', 'audio.reverb', ...GROUPS.map((g) => `audio.${g}`)]) {
      cleanup.push(ctx.settings.onChange(key, apply));
    }

    // ---- the first gesture creates or resumes the context (the page may be in a sandboxed frame)
    let warmed = false;
    const onGesture = () => {
      if (!engine || !ctx.settings.get('audio.enabled')) return;
      engine.unlock();
      if (!warmed && engine.ac) {
        warmed = true;
        engine.warm(WARM);
      }
      if (engine.state === 'running' || engine.state === 'unavailable') removeGestures();
    };
    const target = typeof window !== 'undefined' ? window : null;
    const removeGestures = () => {
      if (!target) return;
      for (const type of GESTURES) target.removeEventListener(type, onGesture, true);
    };
    if (target) {
      for (const type of GESTURES) target.addEventListener(type, onGesture, true);
      cleanup.push(removeGestures);
    }
    cleanup.push(ctx.events.on('ui:start', onGesture));
    cleanup.push(
      ctx.settings.onChange('audio.enabled', (v) => {
        if (v && target) for (const type of GESTURES) target.addEventListener(type, onGesture, true);
      }),
    );
    // ---- a hidden tab goes quiet (unless the player wants otherwise)
    if (typeof document !== 'undefined') {
      const onVis = () => {
        if (!engine) return;
        if (document.hidden && !ctx.settings.get('audio.background')) engine.suspend();
        else if (!document.hidden) engine.resume();
      };
      document.addEventListener('visibilitychange', onVis);
      cleanup.push(() => document.removeEventListener('visibilitychange', onVis));
    }

    ambience = new Ambience({ engine, ctx });
    body = new Body({ engine, ctx });
    schedule = new Schedule({
      engine,
      places: schedulePlaces(ctx.city),
      events: ctx.events,
      space: () => (ambience ? ambience.space : 'open'),
      openToGun: () => !!(ambience && ambience.place && ambience.place.neva && ambience.place.water < 60),
    });
    if (samples) {
      const city = ctx.city;
      const touts = theCity().sounds.touts.map((t) => ({ ...city.toWorld(t.lat, t.lon), near: t.near }));
      voices = new Voices({ engine, ctx, ambience, touts });
      const add = (index) => voices && voices.add(index);
      // the lines of every city, then those of this one
      samples.load(`${city.baseUrl}sounds/voices/index.json`, add);
      const own = ctx.events.on('tiles:ready', () => {
        own();
        if (typeof city.dataUrl !== 'function' || !theCity().sounds.voices) return;
        samples.load(city.dataUrl('voices/index.json'), add);
        city.fetchJson('landmarks-info.json').then((info) => voices && voices.setLandmarks(info), () => {});
      });
      cleanup.push(own);
    }
    parts.ambience = parts.body = parts.schedule = parts.voices = true;
    engine.ambience = ambience;
    engine.speech = voices;
    engine.parts = parts;
    engine.body = body;
    engine.schedule = schedule;
  },

  update(dt, ctx) {
    if (!engine) return;
    const cam = ctx.camera;
    engine.update(dt, cam, ctx.env);
    const L = engine.listener; // the camera's world position (engine.update read it from matrixWorld)
    ear.x = L.x;
    ear.y = L.y;
    ear.z = L.z;
    const feet = ctx.player && ctx.player.position ? ctx.player.position : ear;
    // the parts fail alone: a broken one is switched off, the rest of the sound goes on
    if (parts.ambience) {
      try {
        ambience.update(dt, ear, feet);
      } catch (err) {
        fail('ambience', err);
      }
    }
    if (parts.body) {
      try {
        body.update(dt);
      } catch (err) {
        fail('body', err);
      }
    }
    if (voices && parts.voices) {
      try {
        voices.update(dt, ear, feet);
      } catch (err) {
        fail('voices', err);
      }
    }
    if (parts.schedule) {
      try {
        schedule.update(ctx.env, ear);
      } catch (err) {
        fail('schedule', err);
      }
    }
  },

  dispose() {
    for (const off of cleanup) {
      try {
        off();
      } catch {
        /* ignore */
      }
    }
    cleanup = [];
    if (voices) voices.dispose();
    if (ambience) ambience.dispose();
    if (body) body.dispose();
    if (engine) engine.dispose();
    engine = ambience = body = schedule = voices = null;
  },
};
