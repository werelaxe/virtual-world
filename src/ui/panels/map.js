/**
 * «Карта»: the whole city seen from above. Drag to pan, wheel or pinch to zoom, click a place or any point
 * and choose how to get there. Drawing lives in `mapData.js`; this file is the view and its gestures.
 */
import { h, clear, icon, ICONS } from '../dom.js';
import { drawPlaces, drawPlayer, toScreen, toWorld } from '../mapData.js';
import { fmtDist, fmtNum, NBSP } from '../text.js';

const MAX_SCALE = 3; // CSS pixels per metre
const SCALE_STEPS = [20, 50, 100, 200, 500, 1000, 2000, 5000];

export function createMapPanel(app) {
  const { ctx, info, map } = app;
  const view = { x: 0, z: 0, scale: 0.25, w: 100, h: 100, rot: 0 };
  let placed = false; // the view has been centred once
  let dirty = true;
  let markers = [];
  /** @type {{x: number, z: number, place: Object|null}|null} */
  let pin = null;
  let lastPlayer = { x: NaN, z: NaN, yaw: NaN };

  const canvas = h('canvas', { 'aria-label': 'Карта города' });
  const status = h('div', { class: 'vw-map-status', hidden: true }, 'Карта загружается…');
  const scaleText = h('span');
  const scaleBar = h('i');
  const scaleEl = h('div', { class: 'vw-map-scale' }, scaleText, scaleBar);
  const note = h('div', { class: 'vw-map-note' }, ctx.city.manifest.attribution ? 'Данные карты © участники OpenStreetMap' : '');
  const pinEl = h('div', { class: 'vw-map-pin', hidden: true });
  const dot = h('div', { class: 'vw-map-dot', hidden: true });
  const tools = h(
    'div',
    { class: 'vw-map-tools' },
    h('button', { class: 'vw-btn vw-btn-icon', title: 'Приблизить (+)', 'aria-label': 'Приблизить', onclick: () => zoomBy(1.6) }, icon(ICONS.plus, 18)),
    h('button', { class: 'vw-btn vw-btn-icon', title: 'Отдалить (−)', 'aria-label': 'Отдалить', onclick: () => zoomBy(1 / 1.6) }, icon(ICONS.minus, 18)),
    h('button', { class: 'vw-btn vw-btn-icon', title: 'Показать, где я (Home)', 'aria-label': 'Показать, где я', onclick: () => centerOnPlayer() }, icon(ICONS.locate, 18)),
  );
  const box = h('div', { class: 'vw-map', tabIndex: 0 }, canvas, dot, status, note, scaleEl, tools, pinEl);
  const el = h(
    'section',
    { class: 'vw-panel' },
    h('div', { class: 'vw-panel-head' }, h('h2', null, 'Карта'), h('span', { style: 'color:var(--vw-ink-3);font-size:0.86em' }, 'Щёлкните по месту на карте, чтобы отправиться туда')),
    box,
  );

  const minScale = () => Math.min(view.w / map.width, view.h / map.height) * 0.92;

  function clampView() {
    view.scale = Math.max(minScale(), Math.min(MAX_SCALE, view.scale));
    const r = map.rect;
    view.x = Math.max(r.minX, Math.min(r.maxX, view.x));
    view.z = Math.max(r.minZ, Math.min(r.maxZ, view.z));
  }

  function resize() {
    const w = box.clientWidth;
    const hh = box.clientHeight;
    if (!w || !hh) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(hh * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(hh * dpr);
      dirty = true;
    }
    view.w = w;
    view.h = hh;
    return true;
  }

  function centerOnPlayer(scale) {
    const p = ctx.player.position;
    view.x = p.x;
    view.z = p.z;
    if (scale) view.scale = scale;
    else if (view.scale < 0.3) view.scale = 0.5;
    clampView();
    dirty = true;
  }

  function zoomBy(f, sx = view.w / 2, sy = view.h / 2) {
    const before = toWorld(view, sx, sy);
    view.scale = Math.max(minScale(), Math.min(MAX_SCALE, view.scale * f));
    const after = toWorld(view, sx, sy);
    view.x += before.x - after.x;
    view.z += before.z - after.z;
    clampView();
    dirty = true;
  }

  function draw() {
    dirty = false;
    const g = canvas.getContext('2d');
    const dpr = canvas.width / view.w;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    map.draw(g, view);
    // Names appear as the map is zoomed in: the famous ones first.
    const maxLabels = view.scale < 0.12 ? 10 : view.scale < 0.3 ? 22 : 80;
    // Names keep clear of the buttons, the attribution and the scale bar.
    const br = box.getBoundingClientRect();
    const avoid = [];
    for (const e of [tools, note, scaleEl]) {
      const r = e.getBoundingClientRect();
      if (r.width && r.height) avoid.push({ x0: r.left - br.left - 4, y0: r.top - br.top - 4, x1: r.right - br.left + 4, y1: r.bottom - br.top + 4 });
    }
    markers = drawPlaces(g, view, info.places, {
      maxLabels,
      avoid,
      active: pin && pin.place ? pin.place.id : null,
      font: `600 ${view.scale < 0.12 ? 11 : 12}px system-ui, sans-serif`,
    });
    const p = ctx.player;
    drawPlayer(g, view, p.position.x, p.position.z, p.yaw, 10);
    lastPlayer = { x: p.position.x, z: p.position.z, yaw: p.yaw };
    // scale bar: a round length close to 110 pixels
    let metres = SCALE_STEPS[0];
    for (const s of SCALE_STEPS) if (s * view.scale <= 130) metres = s;
    scaleBar.style.width = `${metres * view.scale}px`;
    scaleText.textContent = metres >= 1000 ? `${fmtNum(metres / 1000)}${NBSP}км` : `${metres}${NBSP}м`;
    status.hidden = map.state !== 'loading';
    placePin();
  }

  function placePin() {
    if (!pin) {
      pinEl.hidden = true;
      dot.hidden = true;
      return;
    }
    const s = toScreen(view, pin.x, pin.z);
    const inside = s.x >= 0 && s.y >= 0 && s.x <= view.w && s.y <= view.h;
    pinEl.hidden = !inside;
    dot.hidden = !inside || !!pin.place;
    // Keep the bubble inside the map: under the point when there is no room above.
    const below = s.y < 150;
    pinEl.style.left = `${Math.max(110, Math.min(view.w - 110, s.x))}px`;
    pinEl.style.top = `${s.y}px`;
    pinEl.style.transform = below ? 'translate(-50%, 0.9em)' : '';
    pinEl.classList.toggle('vw-below', below);
    dot.style.left = `${s.x}px`;
    dot.style.top = `${s.y}px`;
  }

  function setPin(next) {
    pin = next;
    clear(pinEl);
    if (pin) {
      const pos = ctx.player.position;
      const far = fmtDist(Math.hypot(pin.x - pos.x, pin.z - pos.z));
      if (pin.place) {
        const p = pin.place;
        const meta = [p.year, p.style].filter(Boolean).join(' · ');
        pinEl.append(
          h('b', null, p.name),
          h('small', null, meta ? `${meta} · ` : '', `отсюда ${far}`),
          h('button', { class: 'vw-btn vw-btn-primary', onclick: () => app.api.travelTo(p.id) }, icon(ICONS.wing, 16), 'Отправиться'),
          h('button', { class: 'vw-btn', onclick: () => app.api.showPlaceInList(p.id) }, icon(ICONS.info, 16), 'Подробнее'),
        );
      } else {
        const geo = ctx.city.fromWorld(pin.x, pin.z);
        pinEl.append(
          h('b', null, 'Точка на карте'),
          h('small', null, `${fmtNum(geo.lat, 5)}° с.${NBSP}ш., ${fmtNum(geo.lon, 5)}° в.${NBSP}д. · отсюда ${far}`),
          h('button', { class: 'vw-btn vw-btn-primary', onclick: () => app.api.travelToPoint(pin.x, pin.z, 'walk') }, icon(ICONS.walk, 16), 'Сюда пешком'),
          h('button', { class: 'vw-btn', onclick: () => app.api.travelToPoint(pin.x, pin.z, 'fly') }, icon(ICONS.wing, 16), 'Сюда с высоты'),
        );
      }
    }
    dirty = true;
  }

  /* ------------------------------------------------------------------------------------- gestures */
  /** @type {Map<number, {x: number, y: number}>} */
  const pointers = new Map();
  let moved = 0;
  let pinch = 0;
  const local = (e) => {
    const r = box.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  box.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return; // tools and the bubble handle their own clicks
    if (e.button !== undefined && e.button > 0) return;
    box.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) moved = 0;
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    box.classList.add('vw-drag');
  });
  box.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const cur = local(e);
    if (pointers.size === 1) {
      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      moved += Math.abs(dx) + Math.abs(dy);
      view.x -= dx / view.scale;
      view.z -= dy / view.scale;
      clampView();
      dirty = true;
    }
    pointers.set(e.pointerId, cur);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) zoomBy(d / pinch, (a.x + b.x) / 2, (a.y + b.y) / 2);
      pinch = d;
      moved += 10;
    }
  });
  const release = (e) => {
    const had = pointers.get(e.pointerId);
    if (!had) return;
    pointers.delete(e.pointerId);
    if (pointers.size === 0) {
      box.classList.remove('vw-drag');
      if (moved < 6 && e.type === 'pointerup') click(had.x, had.y, e.detail);
    }
  };
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);
  box.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const p = local(e);
      const unit = e.deltaMode === 1 ? 3 : 100;
      zoomBy(Math.pow(1.3, -Math.max(-3, Math.min(3, e.deltaY / unit))), p.x, p.y);
    },
    { passive: false },
  );
  box.addEventListener('dblclick', (e) => {
    if (e.target !== canvas) return;
    const p = local(e);
    const w = toWorld(view, p.x, p.y);
    app.api.travelToPoint(w.x, w.z, 'walk');
  });

  function click(sx, sy) {
    let best = null;
    let bestD = 13;
    for (const m of markers) {
      const d = Math.hypot(m.x - sx, m.y - sy);
      if (d < bestD) {
        bestD = d;
        best = m;
      }
    }
    if (best) {
      const place = info.placeById.get(best.id);
      setPin({ x: place.x, z: place.z, place });
      return;
    }
    const w = toWorld(view, sx, sy);
    const r = map.rect;
    if (w.x < r.minX || w.x > r.maxX || w.z < r.minZ || w.z > r.maxZ) {
      setPin(null);
      return;
    }
    setPin({ x: w.x, z: w.z, place: null });
  }

  const offMap = map.onChange(() => {
    dirty = true;
  });
  const offPlaces = info.onPlaces(() => {
    dirty = true;
  });

  return {
    el,
    onShow() {
      map.load();
      if (!resize()) return;
      if (!placed) {
        placed = true;
        centerOnPlayer(Math.max(minScale() * 2.2, 0.22));
      } else {
        // The map keeps its view between openings, but not when the player is off it (after a trip or a flight).
        const s = toScreen(view, ctx.player.position.x, ctx.player.position.z);
        const m = 40;
        if (s.x < m || s.y < m || s.x > view.w - m || s.y > view.h - m) centerOnPlayer(view.scale);
      }
      setPin(null);
      dirty = true;
    },
    update() {
      if (!resize()) return;
      if (!placed) {
        placed = true;
        centerOnPlayer(Math.max(minScale() * 2.2, 0.22));
      }
      const p = ctx.player;
      if (p.position.x !== lastPlayer.x || p.position.z !== lastPlayer.z || p.yaw !== lastPlayer.yaw) dirty = true;
      if (dirty) draw();
    },
    onKey(e) {
      if (e.target && /** @type {HTMLElement} */ (e.target).tagName === 'INPUT') return false;
      const step = 90 / view.scale;
      switch (e.code) {
        case 'ArrowLeft':
          view.x -= step;
          break;
        case 'ArrowRight':
          view.x += step;
          break;
        case 'ArrowUp':
          view.z -= step;
          break;
        case 'ArrowDown':
          view.z += step;
          break;
        case 'Equal':
        case 'NumpadAdd':
          zoomBy(1.6);
          return true;
        case 'Minus':
        case 'NumpadSubtract':
          zoomBy(1 / 1.6);
          return true;
        case 'Home':
        case 'Digit0':
          centerOnPlayer();
          return true;
        case 'Enter':
          if (!pin) return false;
          if (/** @type {HTMLElement} */ (e.target).tagName === 'BUTTON') return false; // the focused button acts
          if (pin.place) app.api.travelTo(pin.place.id);
          else app.api.travelToPoint(pin.x, pin.z, 'walk');
          return true;
        case 'Escape':
          if (!pin) return false;
          setPin(null);
          return true;
        default:
          return false;
      }
      clampView();
      dirty = true;
      return true;
    },
    /** Centre the map on a world point. */
    lookAt(x, z, scale) {
      view.x = x;
      view.z = z;
      if (scale) view.scale = scale;
      placed = true;
      clampView();
      dirty = true;
    },
    /** Select a place (shows its bubble). */
    select(id) {
      const place = info.placeById.get(id);
      if (!place) return;
      this.lookAt(place.x, place.z, Math.max(view.scale, 0.5));
      setPin({ x: place.x, z: place.z, place });
    },
    view,
    dispose() {
      offMap();
      offPlaces();
    },
  };
}
