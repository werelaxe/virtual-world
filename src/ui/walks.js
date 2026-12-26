/**
 * Guided walks and the memory of where the player has been (part of the interface, `ctx.ui.walks`).
 *
 * The walks are written in `src/cities/<id>/walks.js`; the way to the next stop is drawn by `ctx.world.guide` (it may be
 * absent: the walk then goes on without a line). At a stop the card of the place opens and the way to the next one is
 * laid at once, so a player with the pointer locked has nothing to press. Leaving a walk keeps its place in it; after a
 * reload the walk goes on when the player is near it, else it waits in the panel «Прогулки» (panels/walks.js).
 *
 * The memory (`memory.js`) is fed from here: a place counts when one stands on foot within 40 m of it (of its point or
 * the wall of its building) and has it before the eyes, or at a stop of a walk; a pavement counts when walked. The map
 * shows both through two small hooks of `mapData.js`: `map.overlay` and the flag `visited` of a place.
 *
 * Settings: `walks.memory`, `walks.tint`. Storage: `vw.walks` (progress), `vw.memory`.
 */
import { h, icon, ICONS, setHidden, setText, storage } from './dom.js';
import { fmtDist, placeFacts, plural, NBSP } from './text.js';
import { pickBuilding } from './worldInfo.js';
import { WalkMemory } from './memory.js';
import { faceRoute } from './routeLine.js';

const cityWalks = import.meta.glob('../cities/*/walks.js');
/** Kept per city; Petersburg's progress is older than the second city and has the plain key. */
const keyOf = (city) => (city === 'spb' ? 'vw.walks' : `vw.walks.${city}`);
/** How near a stop one has to be, and a place to have been there, metres. */
const ARRIVE = 12;
const VISIT = 40;
/** Cosine of the angle off the view within which a thing is seen (60 degrees). */
const IN_VIEW = 0.5;
/** Further than this from the way, a walk does not go on by itself after a reload, metres. */
const RESUME = 900;
/** Metres a minute of a stroll, and minutes spent at a stop: for the time on the card of a walk. */
const PACE = 70;
const PAUSE_AT_STOP = 1.5;
const SAVE_MS = 5000;

/** About how long a walk takes, minutes, to the nearest five. @param {import('../cities/spb/walks.js').Walk} w */
export const walkMinutes = (w) => Math.round((w.length / PACE + w.stops.length * PAUSE_AT_STOP) / 5) * 5;

/** `65` -> «1 ч 5 мин». */
export function fmtMinutes(m) {
  const hours = Math.floor(m / 60);
  const min = Math.round(m % 60);
  return [hours ? `${hours}${NBSP}ч` : '', min || !hours ? `${min}${NBSP}мин` : ''].filter(Boolean).join(' ');
}

/**
 * The nearest point of a closed outline. @param {Float32Array} ring x, z pairs @param {{x: number, z: number, d: number}} out
 */
export function nearestOnRing(ring, x, z, out) {
  out.d = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const dx = ring[i] - ring[j];
    const dz = ring[i + 1] - ring[j + 1];
    const l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ring[j]) * dx + (z - ring[j + 1]) * dz) / l2)) : 0;
    const px = ring[j] + dx * t;
    const pz = ring[j + 1] + dz * t;
    const d = Math.hypot(px - x, pz - z);
    if (d < out.d) {
      out.d = d;
      out.x = px;
      out.z = pz;
    }
  }
  return out;
}

/** The progress of the walks, clean, whatever the storage held. @param {any} d @param {readonly Object[]} walks */
export function readProgress(d, walks) {
  const out = { on: null, at: {}, done: [] };
  if (!d || typeof d !== 'object') return out;
  for (const w of walks) {
    const k = d.at && d.at[w.id];
    if (Number.isInteger(k) && k > 0 && k < w.stops.length) out.at[w.id] = k;
    if (Array.isArray(d.done) && d.done.includes(w.id)) out.done.push(w.id);
    if (d.on === w.id) out.on = w.id;
  }
  return out;
}

export function createWalks(app) {
  const { ctx, state, info, map } = app;
  const { settings, events, player, city } = ctx;
  const KEY = keyOf(city.id);
  const memory = new WalkMemory();
  /** @type {readonly import('../cities/spb/walks.js').Walk[]} */
  let walks = [];
  let saved = readProgress(null, walks);
  /** The walk under way, and the number of its next stop. */
  let walk = null;
  let next = 0;
  let laying = false; // a route is being set by this module: the events of the guide are its own echo
  let layAt = 0; // when to lay the way to the next stop (the guide is let finish its arrival first)
  let reached = false; // the guide says that its goal, the next stop, is reached
  let face = false; // turn the eyes to the way once it is laid: the walk was chosen in the menu
  let resumeAt = 0;
  let now = 0;
  let tickAt = 0;
  let savedAt = 0;
  let version = 0;
  let disposed = false;

  settings.define({ key: 'walks.memory', type: 'bool', default: true, category: 'Интерфейс', label: 'Помнить, где вы были', description: 'Пройденные пешком улицы и места. Хранится только в этом браузере' });
  settings.define({ key: 'walks.tint', type: 'bool', default: true, category: 'Интерфейс', label: 'Пройденные улицы на карте' });

  const changed = () => version++;
  const nameOf = (id) => {
    const p = info.placeById.get(id);
    return p ? p.name : id;
  };
  /** Metres from the player to a point, in a straight line. */
  const far = (p) => Math.hypot(p.x - player.position.x, p.z - player.position.z);

  function store() {
    saved.on = walk ? walk.id : null;
    storage.set(KEY, saved);
  }

  /* ---------------------------------------------------------------------------------- the line on the HUD */

  const stripText = h('span');
  const stripSkip = h('button', { class: 'vw-btn vw-btn-quiet', onclick: () => skip() }, 'Пропустить');
  const stripStop = h('button', { class: 'vw-btn vw-btn-quiet vw-btn-icon', 'aria-label': 'Прервать прогулку', title: 'Прервать прогулку', onclick: () => stop() }, icon(ICONS.close, 15));
  const strip = h('div', { class: 'vw-chip vw-walk-strip', hidden: true }, stripText, stripSkip, stripStop);
  app.hud.place('tc', strip, 60);

  function showStrip() {
    setHidden(strip, !walk);
    if (!walk) return;
    // the guide has a line of its own for where to, how far and the way to give up
    const g = ctx.world.guide;
    const led = !!(g && g.route && g.route.kind === 'walk');
    const stop0 = walk.stops[next];
    setHidden(stripSkip, !state.touch);
    setHidden(stripStop, !state.touch || led);
    setText(stripText, `${walk.name} · ${next + 1} из ${walk.stops.length}${led ? '' : ` · ${nameOf(stop0.place)} · ${fmtDist(far(stop0))}`}`);
  }

  /* ------------------------------------------------------------------------------------------- the walk */

  function lay() {
    layAt = 0;
    reached = false;
    const g = ctx.world.guide;
    if (!walk || !g || typeof g.setRoute !== 'function') return;
    const s = walk.stops[next];
    laying = true;
    try {
      g.setRoute({ to: { x: s.x, z: s.z }, label: nameOf(s.place), kind: 'walk' });
    } catch (err) {
      console.warn('[ui] the way to the next stop is not drawn:', err && err.message);
    }
    laying = false;
    if (face) faceRoute(player, g.route);
    face = false;
  }

  function unlay() {
    const g = ctx.world.guide;
    if (!g || !g.route || g.route.kind !== 'walk') return;
    laying = true;
    g.clear();
    laying = false;
  }

  /** Put the player at a stop, looking at `look`. */
  function moveTo(s, look) {
    const p = look.look || info.placeById.get(look.place) || look;
    const yaw = ((Math.atan2(p.x - s.x, -(p.z - s.z)) * 180) / Math.PI + 360) % 360;
    const ok = player.teleport({ x: s.x, z: s.z, yaw, pitch: 0, mode: 'walk' });
    if (ok !== false) events.emit('ui:travel', { id: null, x: s.x, z: s.z });
  }

  /**
   * Begin a walk, or go on with it from where it was left.
   * @param {string} id @param {{again?: boolean, onFoot?: boolean}} [opts] `again`: from the first stop; `onFoot`: do not
   *   carry the player to the place where it goes on
   */
  function start(id, opts = {}) {
    const w = walks.find((x) => x.id === id);
    if (!w) return false;
    walk = w;
    next = opts.again ? 0 : saved.at[id] || 0;
    if (next === 0) delete saved.at[id];
    resumeAt = 0;
    face = state.menu;
    if (state.menu) app.api.closeMenu();
    const from = startPoint(w, next);
    if (!opts.onFoot && (far(from) > 150 || player.mode === 'fly')) {
      moveTo(from, w.stops[next]);
      face = false;
    }
    layAt = now + 200;
    if (next > 0 || opts.onFoot) app.api.toast(`${next === 0 ? 'Начало' : 'Дальше'}: ${nameOf(w.stops[next].place)}`, { id: 'walk', ms: 5000 });
    store();
    changed();
    return true;
  }

  /** Where a walk begins or goes on: at the stop left last. */
  const startPoint = (w, k) => w.stops[Math.max(0, k - 1)];

  /** Leave the walk; its place in it is kept. */
  function stop(quiet) {
    if (!walk) return;
    const w = walk;
    walk = null;
    layAt = 0;
    unlay();
    store();
    changed();
    showStrip();
    if (quiet !== true) app.api.toast('Прогулка прервана. Продолжить можно в меню «Прогулки»', { id: 'walk', ms: 4500 });
    return w;
  }

  /** On to the stop after the next one. */
  function skip() {
    if (!walk) return;
    if (next + 1 >= walk.stops.length) {
      finish();
      return;
    }
    next++;
    saved.at[walk.id] = next;
    store();
    layAt = now + 1;
    app.api.toast(`Дальше: ${nameOf(walk.stops[next].place)}`, { id: 'walk', ms: 4000 });
    changed();
  }

  function finish() {
    if (!saved.done.includes(walk.id)) saved.done.push(walk.id);
    delete saved.at[walk.id];
    walk = null;
    layAt = 0;
    unlay();
    store();
    changed();
    showStrip();
  }

  function arrive() {
    const w = walk;
    const k = next;
    const s = w.stops[k];
    const place = info.placeById.get(s.place);
    if (settings.get('walks.memory')) seen(s.place);
    const last = k === w.stops.length - 1;
    if (last) finish();
    else {
      next = k + 1;
      saved.at[w.id] = next;
      store();
      layAt = now + 300;
      changed();
    }
    const onward = last ? null : w.stops[next];
    app.cards.show(
      {
        key: `p:${s.place}`,
        kicker: `${w.name} · ${k + 1} из ${w.stops.length}`,
        title: place ? place.name : s.place,
        rows: place ? placeFacts(place) : [],
        text: [s.text, place && place.text].filter(Boolean).join('\n\n'),
        note: last ? 'Прогулка пройдена до конца.' : `Дальше: ${nameOf(onward.place)}, ${fmtDist(Math.hypot(onward.x - s.x, onward.z - s.z))} по прямой. Путь уже проложен.`,
        actions: last
          ? [{ label: 'Другие прогулки', onClick: () => app.api.openMenu('walks') }]
          : [
              { label: 'Прервать', onClick: () => (app.cards.hide(), stop()) },
              { label: 'Дальше', primary: true, onClick: () => app.cards.hide() },
            ],
        anchor: { x: s.x, z: s.z },
        anchorDistance: 45,
      },
      { kind: 'place', id: s.place },
    );
  }

  /** After a reload: the walk goes on when the player stands near it. */
  function resume() {
    const w = walks.find((x) => x.id === saved.on);
    if (!w || walk) return;
    const k = saved.at[w.id] || 0;
    if (Math.min(far(w.stops[k]), far(startPoint(w, k))) > RESUME) {
      app.api.toast(`Прогулка «${w.name}» ждёт вас в меню «Прогулки»`, { id: 'walk', ms: 7000 });
      saved.on = null;
      storage.set(KEY, saved);
      return;
    }
    start(w.id, { onFoot: true });
  }

  /* ----------------------------------------------------------------------------------------- the memory */

  /** Pavements walked, world coordinates; made at the first drawing. @type {Path2D|null} */
  let path = null;
  let pathOf = -1;
  const near = { x: 0, z: 0, d: 0 };
  const eye = { x: 0, y: 0, z: 0 };
  const dir = { x: 0, z: 0 };

  const markPlaces = () => {
    const show = !!settings.get('walks.memory');
    for (const p of info.places) p.visited = show && memory.places.has(p.id);
    map.touch();
  };
  function seen(id) {
    if (!memory.visit(id)) return;
    const p = info.placeById.get(id);
    if (p) p.visited = true;
    map.touch();
    changed();
  }

  /** Is a point `d` metres away before the eyes, on the ground plan? (right beside the player: always) */
  const before = (x, z, d) => d < 4 || ((x - eye.x) * dir.x + (z - eye.z) * dir.z) / d > IN_VIEW;

  /** The buildings indexed around the player (the HUD keeps `info` up to date for its labels). */
  function lookAround() {
    eye.x = player.position.x;
    eye.y = player.position.y + 1.6;
    eye.z = player.position.z;
    dir.x = Math.sin(player.yaw);
    dir.z = -Math.cos(player.yaw);
    const around = info._near;
    for (const p of info.places) {
      if (memory.places.has(p.id) || p.far) continue;
      const d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (d > VISIT || !before(p.x, p.z, d)) continue;
      const hit = d > 4 && around.length ? pickBuilding(around, eye.x, eye.y, eye.z, (p.x - eye.x) / d, 0, (p.z - eye.z) / d, d - 1) : null;
      if (!hit || hit.building.landmark === p.id) seen(p.id);
    }
    for (const idx of around) {
      for (const b of idx.buildings) {
        if (!b.landmark || memory.places.has(b.landmark)) continue;
        if (eye.x < b.minX - VISIT || eye.x > b.maxX + VISIT || eye.z < b.minZ - VISIT || eye.z > b.maxZ + VISIT) continue;
        nearestOnRing(b.ring, eye.x, eye.z, near);
        if (near.d > VISIT || !before(near.x, near.z, near.d)) continue;
        const hit = near.d > 1 ? pickBuilding(around, eye.x, eye.y, eye.z, (near.x - eye.x) / near.d, 0, (near.z - eye.z) / near.d, near.d - 0.5) : null;
        if (!hit || hit.building.landmark === b.landmark) seen(b.landmark);
      }
    }
  }

  const reachable = () => info.places.reduce((n, p) => n + (p.far ? 0 : 1), 0);

  map.overlay = (g, v) => {
    const nav = ctx.world.nav;
    if (!nav || nav.empty || !settings.get('walks.memory') || !settings.get('walks.tint') || memory.pieces.size === 0) return;
    if (!path || pathOf !== memory.cleared) {
      path = new Path2D();
      pathOf = memory.cleared;
      memory.traceAll(nav, path);
    }
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.lineWidth = Math.max(3.5, 4 / v.scale);
    g.strokeStyle = 'rgba(0, 146, 112, 0.92)';
    g.stroke(path);
  };

  /* ---------------------------------------------------------------------------------------------- events */

  // Somebody else's route (an address on the map), or the route put away: the walk waits.
  const others = (e) => {
    if (laying || !walk || layAt || (e && e.kind === 'walk')) return;
    stop();
  };
  const onLeave = () => memory.save();
  const off = [
    events.on('guide:route', others),
    events.on('guide:cleared', others),
    events.on('guide:arrived', (e) => (reached = !!walk && e.kind === 'walk')),
    events.on('ui:start', () => (resumeAt = now + 1500)),
    events.on('settings:changed', (e) => {
      if (e && e.key === 'walks.memory') markPlaces();
      else if (e && e.key === 'walks.tint') map.touch();
      if (e && typeof e.key === 'string' && e.key.startsWith('walks.')) changed();
    }),
    info.onPlaces(() => {
      markPlaces();
      changed();
    }),
  ];
  if (typeof window !== 'undefined') window.addEventListener('pagehide', onLeave);

  const load = cityWalks[`../cities/${city.id}/walks.js`];
  const ready = load
    ? load().then(
        (m) => {
          if (disposed) return;
          walks = m.WALKS;
          saved = readProgress(storage.get(KEY, null), walks);
          changed();
        },
        (err) => {
          console.warn(`[ui] no walks: ${err && err.message}`);
          events.emit('code:failed', { what: 'walks' });
        },
      )
    : Promise.resolve();

  return {
    /** The walks of the city, once `ready`. */
    get list() {
      return walks;
    },
    ready,
    memory,
    /** Bumped when something the panel shows has changed. */
    get version() {
      return version + memory.version;
    },
    /** `{walk, next}` of the walk under way, or null. */
    get current() {
      return walk ? { walk, next } : null;
    },
    /** Number of the stop a walk would go on from (0: from the beginning). */
    progress: (id) => saved.at[id] || 0,
    isDone: (id) => saved.done.includes(id),
    /** `{metres, places, of}`: pavements walked, places visited, places there are to visit. */
    get total() {
      let places = 0;
      for (const p of info.places) if (!p.far && memory.places.has(p.id)) places++;
      return { metres: memory.metres, places, of: reachable() };
    },
    /** Metres from the player to where a walk begins or goes on. */
    distance: (w) => far(startPoint(w, saved.at[w.id] || 0)),
    start,
    stop,
    skip,
    /** Forget the streets, the places and how far each walk was gone. */
    forget() {
      memory.clear();
      saved.at = walk && next > 0 ? { [walk.id]: next } : {};
      saved.done = [];
      store();
      markPlaces();
      changed();
    },
    stopsText: (w) => plural(w.stops.length, 'остановка', 'остановки', 'остановок'),

    update() {
      now = performance.now();
      if (now < tickAt) return;
      tickAt = now + 250;
      if (resumeAt && now > resumeAt && !state.opening && info.infoLoaded) {
        resumeAt = 0;
        resume();
      }
      const onFoot = player.mode === 'walk' && !player.attachment;
      if (onFoot && settings.get('walks.memory')) {
        const nav = ctx.world.nav;
        const p = nav && memory.walk(nav, player.position.x, player.position.z);
        if (p) {
          if (path && pathOf === memory.cleared) memory.tracePiece(nav, p, path);
          map.touch();
        }
        lookAround();
      }
      if (walk) {
        if (layAt && now > layAt) lay();
        else if (!layAt && onFoot && !state.photo && (reached || far(walk.stops[next]) < ARRIVE)) arrive();
        showStrip();
      }
      if (memory.dirty && now - savedAt > SAVE_MS) {
        savedAt = now;
        memory.save();
      }
    },

    dispose() {
      disposed = true;
      for (const fn of off) fn();
      window.removeEventListener('pagehide', onLeave);
      memory.save();
      map.overlay = null;
      strip.remove();
    },
  };
}
