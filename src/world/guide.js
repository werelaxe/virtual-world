/**
 * System `guide`: the way on foot to a chosen point. It plans the route over the pavements (`ctx.world.nav.walk`),
 * draws a line on the ground ahead of the player, and shows one line on the HUD: where to, how far, how long. The map and
 * the mini-map draw the same route (src/ui/routeLine.js). It asks for nothing and pushes nobody: it is a line to follow.
 *
 * ```js
 * const guide = ctx.world.guide;                                    // may be absent: ctx.world.guide && ...
 * guide.setRoute({ to: { x, z }, label: 'Невский проспект, 28', via: [{ x, z }], kind: 'place' | 'address' | 'walk' });
 *   // -> { ok, length, points } at once; from the feet of the player along the pavements; ok false = no way on foot
 * guide.clear();
 * guide.route                                                       // null, or
 *   // { label, kind, to, length, left, points: Float32Array of x, z pairs, seconds }   left: metres to go, seconds: for them
 * ```
 * Events: `guide:route {label, kind, length}` (a new route; not when it is planned anew by itself), `guide:progress
 * {left}` (at most twice a second), `guide:arrived {label, kind, x, z}` (within 12 m of the goal; the route is gone then),
 * `guide:cleared {}` (given up: by the player, or by `clear()`; not after an arrival and not when a new route replaces it).
 *
 * The route plans itself anew when the player is more than 25 m from it (points of `via` already passed are left out).
 * Above 30 m the line on the ground is hidden and nothing is planned. `guide.version` grows with every new line, for those
 * who draw it; `guide.along` is where on it the player is, metres.
 */
import { planRoute, RouteLine } from './guide/path.js';
import { MAX_DISTANCE, Ribbon } from './guide/ribbon.js';

const CATEGORY = 'Интерфейс';
/** Walking pace the time is reckoned with: 5 km/h. */
const PACE = 5 / 3.6;
const ARRIVED = 12;
const STRAY = 25;
const HIGH = 30;
/** Glow of the line over the light that falls on it, in units of the picture (it is divided by the exposure). */
const GLOW_DAY = 0.12;
const GLOW_NIGHT = 0.3;

const UNDERPASSES = import.meta.glob('../cities/*/underpasses.js');

let S = null;

function defineSettings(s) {
  s.define({ key: 'guide.line', type: 'bool', default: true, category: CATEGORY, label: 'Линия маршрута на тротуаре', description: 'Если выключить, маршрут виден только на карте' });
  s.define({ key: 'guide.distance', type: 'range', min: 40, max: MAX_DISTANCE, step: 20, default: 120, unit: 'м', category: CATEGORY, label: 'Дальность линии маршрута', description: 'На сколько метров вперёд видна линия' });
}

/** Height of the player over the ground, metres. */
function altitude(ctx) {
  const p = ctx.player;
  if (!p || p.mode !== 'fly') return 0;
  return p.position.y - ctx.world.ground.heightAt(p.position.x, p.position.z, p.position.y + 0.5);
}

/**
 * The guide without the picture: routes, progress, events (tests run it with a bare `ctx`).
 * @param {{world: Object, player: {position: {x: number, y: number, z: number}, mode?: string}, events: {emit: Function}}} ctx
 * @param {ReadonlyArray<number[][]>} [links] underpasses of the city (src/cities/<id>/underpasses.js)
 */
export function createGuide(ctx, links = []) {
  let line = null;
  let target = null; // what setRoute was given: { to, label, via, kind }
  let stops = [];
  let saidAt = -Infinity;
  let said = NaN;
  let planAt = 0;

  /** The public route object; one per route, brought up to date in place. */
  let route = null;

  function plan(via) {
    const p = ctx.player.position;
    const r = planRoute(ctx.world.nav, { x: p.x, z: p.z }, target.to, via, links);
    if (!r) return null;
    line = new RouteLine(r.points);
    stops = r.stops;
    target.via = via;
    guide.version++;
    return r;
  }

  function measure() {
    route.left = Math.max(0, line.length - line.along + (line.off > 3 ? line.off : 0));
    route.seconds = route.left / PACE;
  }

  const guide = {
    version: 0,
    get route() {
      return route;
    },
    /** @returns {RouteLine|null} */
    get line() {
      return line;
    },
    get along() {
      return line ? line.along : 0;
    },
    /** @param {{to: {x: number, z: number}, label?: string, via?: Array<{x: number, z: number}>, kind?: string}} def */
    setRoute(def) {
      const none = { ok: false, length: 0, points: new Float32Array(0) };
      if (!def || !def.to || !Number.isFinite(def.to.x) || !Number.isFinite(def.to.z)) return none;
      const before = target;
      target = { to: { x: def.to.x, z: def.to.z }, label: String(def.label || 'Точка на карте'), via: [], kind: def.kind || 'place' };
      const via = (def.via || []).filter((v) => v && Number.isFinite(v.x) && Number.isFinite(v.z)).map((v) => ({ x: v.x, z: v.z }));
      const r = plan(via);
      if (!r) {
        target = before; // the old route stays
        return none;
      }
      route = { label: target.label, kind: target.kind, to: target.to, length: line.length, left: line.length, points: line.points, seconds: line.length / PACE };
      said = NaN;
      planAt = 0;
      ctx.events.emit('guide:route', { label: route.label, kind: route.kind, length: route.length });
      return { ok: true, length: route.length, points: route.points };
    },
    clear() {
      if (!route) return;
      route = null;
      line = null;
      target = null;
      guide.version++;
      ctx.events.emit('guide:cleared', {});
    },
    /**
     * Follow the player. @param {number} now seconds @param {boolean} [high] flying too high to be on the route
     */
    follow(now, high = false) {
      if (!route) return;
      const p = ctx.player.position;
      line.track(p.x, p.z);
      if (!high && line.off > STRAY && now >= planAt) {
        const t0 = globalThis.performance ? performance.now() : 0;
        const via = target.via.filter((_, k) => stops[k] > line.along + 5);
        if (plan(via)) {
          route.length = line.length;
          route.points = line.points;
          line.track(p.x, p.z);
        }
        // a rider or a runner off the pavements must not have the router run all the time
        planAt = now + Math.max(3, ((globalThis.performance ? performance.now() : 0) - t0) / 20);
      }
      measure();
      const end = line.points.length;
      const direct = Math.min(Math.hypot(p.x - route.to.x, p.z - route.to.z), Math.hypot(p.x - line.points[end - 2], p.z - line.points[end - 1]));
      // a walk may pass its own end on the way: every stop has to be behind first
      if (!high && direct < ARRIVED && !target.via.some((_, k) => stops[k] > line.along + ARRIVED)) {
        const done = { label: route.label, kind: route.kind, x: route.to.x, z: route.to.z };
        route = null;
        line = null;
        target = null;
        guide.version++;
        ctx.events.emit('guide:arrived', done);
        return;
      }
      if (now - saidAt >= 0.5 && !(Math.abs(route.left - said) < 0.5)) {
        saidAt = now;
        said = route.left;
        ctx.events.emit('guide:progress', { left: route.left });
      }
    },
  };
  return guide;
}

/** The line on the HUD: name, metres, minutes, and the way to give up. Built once the interface is there. */
function createHudLine(ctx, dom, text) {
  const { h, icon, ICONS, setText } = dom;
  const { NBSP, fmtDist, keyName } = text;
  const name = h('b');
  const rest = h('span');
  const kbd = h('span', { class: 'vw-kbd' });
  const btn = h('button', { class: 'vw-guide-x', title: 'Убрать маршрут', 'aria-label': 'Убрать маршрут', onclick: () => ctx.world.guide.clear() }, kbd, icon(ICONS.close, 14));
  const el = h('div', { class: 'vw-chip vw-guide', hidden: true }, icon(ICONS.walk, 16), name, rest, btn);
  let shown = '';
  return {
    el,
    update(route) {
      if (el.hidden !== !route) el.hidden = !route;
      if (!route) {
        shown = '';
        return;
      }
      // metres in tens, minutes whole: a number that jitters pulls the eye
      const m = route.left < 995 ? Math.max(10, Math.round(route.left / 10) * 10) : Math.round(route.left / 100) * 100;
      const min = Math.max(1, Math.round(route.seconds / 60));
      const key = `${route.label}|${m}|${min}`;
      if (key === shown) return;
      shown = key;
      setText(name, route.label);
      setText(rest, `${fmtDist(m)} · ${min >= 60 ? `${Math.floor(min / 60)}${NBSP}ч ${min % 60}${NBSP}мин` : `${min}${NBSP}мин`}`);
      const code = ctx.input.bindingOf('guideCancel')[0];
      setText(kbd, code ? keyName(code) : '');
      kbd.hidden = !code;
    },
  };
}

export default {
  id: 'guide',
  deps: ['nav'],
  after: ['tiles', 'player', 'weather'],

  /** @param {import('../core/engine.js').Ctx} ctx */
  async init(ctx) {
    defineSettings(ctx.settings);
    const load = UNDERPASSES[`../cities/${ctx.city.id}/underpasses.js`];
    const guide = createGuide(ctx, load ? (await load()).default : []);
    const ribbon = new Ribbon();
    ctx.scene.add(ribbon.mesh);
    // X is free in core/input.js and the interface; if someone took it, the button and the map remain
    const taken = Object.values(ctx.input.bindings()).some((codes) => codes.includes('KeyX'));
    if (!ctx.input.bindingOf('guideCancel').length && !taken) ctx.input.bind('guideCancel', ['KeyX']);
    S = { ctx, guide, ribbon, time: 0, laid: NaN, laidVersion: -1, dirty: true, high: false, highAt: 0, hud: null, off: [] };
    const s = S;
    s.off.push(
      ctx.events.on('tile:loaded', () => (s.dirty = true)),
      ctx.events.on('settings:changed', (e) => {
        if (e && typeof e.key === 'string' && e.key.startsWith('guide.')) s.dirty = true;
      }),
      ctx.events.on('player:teleport', () => (s.dirty = true)),
      ctx.events.on('guide:arrived', (e) => {
        // a guided walk has words of its own for its end
        if (e.kind !== 'walk' && ctx.ui && ctx.ui.toast) ctx.ui.toast(`Вы на месте: ${e.label}`, { id: 'guide', ms: 4200 });
      }),
    );
    const attach = async () => {
      if (s.hud || !ctx.ui || !ctx.ui.addHud) return;
      s.hud = {};
      const [dom, text] = await Promise.all([import('../ui/dom.js'), import('../ui/text.js')]);
      if (S !== s) return;
      s.hud = createHudLine(ctx, dom, text);
      s.off.push(ctx.ui.addHud({ id: 'guide', slot: 'tc', element: s.hud.el, order: 30 }));
      if (ctx.input.bindingOf('guideCancel').length) ctx.ui.describeAction('guideCancel', 'Убрать маршрут', 'Город');
    };
    if (ctx.ui && ctx.ui.addHud) await attach();
    else s.off.push(ctx.events.on('ui:ready', attach));
    ctx.world.guide = guide;
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt, ctx) {
    const s = S;
    if (!s) return;
    const { guide, ribbon } = s;
    s.time += dt;
    if (guide.route) {
      if (ctx.input.pressed('guideCancel')) guide.clear();
      else {
        if (s.time >= s.highAt) {
          s.highAt = s.time + 0.25;
          s.high = altitude(ctx) > HIGH;
        }
        guide.follow(s.time, s.high);
      }
    }
    if (s.hud && s.hud.update) s.hud.update(guide.route);

    const line = guide.line;
    const on = !!line && !s.high && !!ctx.world.ground && ctx.settings.get('guide.line') && line.off <= STRAY * 1.5;
    if (ribbon.mesh.visible !== on) {
      ribbon.mesh.visible = on;
      s.dirty = true;
    }
    if (!on) return;
    const reach = ctx.settings.get('guide.distance');
    const from = line.along + 1;
    if (s.laidVersion !== guide.version || s.dirty || Math.abs(from - s.laid) > 2) {
      s.laid = from;
      s.laidVersion = guide.version;
      s.dirty = false;
      const p = ctx.player.position;
      const y = ctx.world.ground.heightAt(p.x, p.z, p.y + 0.55);
      ribbon.fill(line, ctx.world.ground, Math.max(0, from - 3), Math.min(line.length, from + reach + 4), y);
    }
    const u = ribbon.uniforms;
    u.uGuideFrom.value = from;
    // at the goal the line ends where it ends; the fade is for the stretch that goes on
    u.uGuideTo.value = Math.min(from + reach, line.length + 20);
    const night = ctx.env.night || 0;
    u.uGuideGlow.value = (GLOW_DAY + (GLOW_NIGHT - GLOW_DAY) * night) / Math.max(1e-3, ctx.env.exposure || 1);
  },

  dispose() {
    if (!S) return;
    for (const fn of S.off) fn();
    S.ribbon.dispose();
    if (S.ctx.world.guide === S.guide) delete S.ctx.world.guide;
    S = null;
  },
};
