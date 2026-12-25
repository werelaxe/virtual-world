/**
 * The HUD while walking: street plate, compass, clock, what the crosshair looks at, flight read-out, minimap.
 * Small and quiet: everything is redrawn only when its value changes, at a few hertz at most.
 *
 * Slots (corners and edges of the screen) take extra elements from other systems: `ctx.ui.addHud`.
 */
import { Vector3 } from 'three';
import { h, setText, setHidden, icon, ICONS } from './dom.js';
import { drawPlaces, drawPlayer } from './mapData.js';
import { drawRoute } from './routeLine.js';
import { NBSP, buildingLabel, compassPoint, fmtClock, fmtDate, fmtDist, fmtNum, fmtTemp, splitStreetName, WATER_KINDS, keyName } from './text.js';

const SLOTS = ['tl', 'tc', 'tr', 'bl', 'bc', 'br'];
const POINTS = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];
const _eye = new Vector3();
const _dir = new Vector3();

/** Outline of the city's street plate: concave corners and a low arch in the top edge. */
function platePath(w, hgt, arch, r, d) {
  const x0 = d;
  const x1 = w - d;
  const y0 = arch + d;
  const y1 = hgt - d;
  const aw = Math.min(w * 0.5, Math.max(w * 0.36, 56));
  const a0 = (w - aw) / 2;
  const a1 = (w + aw) / 2;
  const top = y0 - 2 * arch; // control point: the curve peaks `arch` above the edge
  return (
    `M${x0 + r} ${y0}L${a0} ${y0}Q${w / 2} ${top} ${a1} ${y0}L${x1 - r} ${y0}` +
    `A${r} ${r} 0 0 0 ${x1} ${y0 + r}L${x1} ${y1 - r}A${r} ${r} 0 0 0 ${x1 - r} ${y1}` +
    `L${x0 + r} ${y1}A${r} ${r} 0 0 0 ${x0} ${y1 - r}L${x0} ${y0 + r}A${r} ${r} 0 0 0 ${x0 + r} ${y0}Z`
  );
}

export function createHud(app) {
  const { ctx, info, map } = app;
  const { player, env, settings, input } = ctx;

  const slots = {};
  const el = h('div', { class: 'vw-hud vw-off' });
  for (const s of SLOTS) {
    slots[s] = h('div', { class: `vw-slot vw-slot-${s}` });
    el.appendChild(slots[s]);
  }
  /** Put an element into a slot, keeping the order of `data-order`. */
  function place(slot, element, order = 100) {
    const parent = slots[slot] || slots.tl;
    element.dataset.order = String(order);
    const next = [...parent.children].find((c) => Number(c.dataset.order || 100) > order);
    parent.insertBefore(element, next || null);
  }

  /* ---------------------------------------------------------------------------------- street plate */
  const NS = 'http://www.w3.org/2000/svg';
  const plateSvg = document.createElementNS(NS, 'svg');
  const plateBody = document.createElementNS(NS, 'path');
  const plateLine = document.createElementNS(NS, 'path');
  plateBody.setAttribute('fill', '#232b52');
  plateLine.setAttribute('fill', 'none');
  plateLine.setAttribute('stroke', '#f4f4f0');
  plateLine.setAttribute('stroke-width', '1');
  plateLine.setAttribute('opacity', '0.9');
  plateSvg.append(plateBody, plateLine);
  const plateName = h('div', { class: 'vw-plate-name' });
  const plateType = h('div', { class: 'vw-plate-type' });
  const plate = h('div', { class: 'vw-plate-wrap', hidden: true, 'aria-live': 'off' }, plateSvg, plateName, plateType);
  place('tl', plate, 10);
  let street = '';
  let streetAt = 0;
  let plateSize = '';

  function setStreet(found) {
    const name = found ? found.name : '';
    if (name === street) return;
    street = name;
    if (!name) {
      plate.hidden = true;
      return;
    }
    let parts = splitStreetName(name);
    if (found.kind === 'water' && !parts.type) parts = { name, type: WATER_KINDS[found.k] || '' };
    plateName.textContent = parts.name;
    plateType.textContent = parts.type;
    plateType.hidden = !parts.type;
    plate.hidden = false;
    plateSize = '';
  }

  function shapePlate() {
    if (plate.hidden) return;
    const w = plate.offsetWidth;
    const hh = plate.offsetHeight;
    const key = `${w}x${hh}`;
    if (!w || key === plateSize) return;
    plateSize = key;
    const em = parseFloat(getComputedStyle(plate).fontSize) || 15;
    const arch = em * 0.42;
    plateSvg.setAttribute('viewBox', `0 0 ${w} ${hh}`);
    plateBody.setAttribute('d', platePath(w, hh, arch, em * 0.3, 0));
    plateLine.setAttribute('d', platePath(w, hh, arch, em * 0.2, em * 0.22));
  }

  /* --------------------------------------------------------------------------------------- compass */
  const compass = h('canvas', { class: 'vw-compass', 'aria-hidden': 'true' });
  const heading = h('div', { class: 'vw-heading' });
  place('tc', compass, 10);
  place('tc', heading, 20);
  let compassYaw = NaN;
  let compassW = 0;

  function drawCompass(force) {
    const yaw = player.yawDeg;
    const w = compass.clientWidth;
    const hh = compass.clientHeight;
    if (!w || !hh) return;
    if (!force && w === compassW && Math.abs(yaw - compassYaw) < 0.12) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (compass.width !== Math.round(w * dpr) || compass.height !== Math.round(hh * dpr)) {
      compass.width = Math.round(w * dpr);
      compass.height = Math.round(hh * dpr);
    }
    compassW = w;
    compassYaw = yaw;
    const g = compass.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hh);
    const span = 150; // degrees across the tape
    const px = w / span;
    const first = Math.ceil((yaw - span / 2) / 5) * 5;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    for (let d = first; d <= yaw + span / 2; d += 5) {
      const x = (d - yaw) * px + w / 2;
      const edge = Math.min(1, (1 - Math.abs(x - w / 2) / (w / 2)) * 2.4);
      const deg = ((d % 360) + 360) % 360;
      const major = deg % 45 === 0;
      const mid = deg % 15 === 0;
      g.globalAlpha = Math.max(0, edge) * (major ? 1 : mid ? 0.85 : 0.55);
      g.fillStyle = '#f4f0e6';
      const len = major ? 0 : mid ? 6 : 3.5;
      if (len) g.fillRect(Math.round(x) - 0.5, hh - 6 - len, 1, len);
      if (major) {
        const k = deg / 45;
        const cardinal = k % 2 === 0;
        g.font = `${cardinal ? 700 : 500} ${cardinal ? Math.round(hh * 0.44) : Math.round(hh * 0.34)}px system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif`;
        g.lineWidth = 2.5;
        g.lineJoin = 'round';
        g.strokeStyle = 'rgba(10, 13, 25, 0.55)';
        g.strokeText(POINTS[k], x, hh - 8);
        g.fillStyle = k === 0 ? '#f1c76a' : '#f4f0e6';
        g.fillText(POINTS[k], x, hh - 8);
      }
    }
    g.globalAlpha = 1;
    // the lubber line
    g.fillStyle = '#dcbd74';
    g.beginPath();
    g.moveTo(w / 2 - 4, 0);
    g.lineTo(w / 2 + 4, 0);
    g.lineTo(w / 2, 5.5);
    g.closePath();
    g.fill();
    g.fillRect(w / 2 - 0.5, hh - 4, 1, 4);
    setText(heading, `${Math.round(yaw) % 360}° ${compassPoint(yaw)}`);
  }

  /* ------------------------------------------------------------------------------------------ clock */
  const clockTime = h('b');
  const clockDate = h('span');
  const clock = h('div', { class: 'vw-clock' }, clockDate, clockTime);
  place('tr', clock, 10);
  // The weather under the clock, in words, when the weather system runs: «пасмурно, +12°».
  const weatherEl = h('div', { class: 'vw-hud-weather', hidden: true });
  place('tr', weatherEl, 15);
  const menuBtn = h('button', { class: 'vw-hud-btn', title: 'Меню (Tab)', 'aria-label': 'Меню', onclick: () => app.api.openMenu() }, icon(ICONS.menu, 20));
  const mapBtn = h('button', { class: 'vw-hud-btn', title: 'Карта (M)', 'aria-label': 'Карта', onclick: () => app.api.openMenu('map') }, icon(ICONS.map, 20));
  const camBtn = h('button', { class: 'vw-hud-btn', title: 'Фоторежим (P)', 'aria-label': 'Фоторежим', onclick: () => app.api.setPhotoMode(true) }, icon(ICONS.camera, 20));
  const buttons = h('div', { class: 'vw-hud-btns', hidden: true }, camBtn, mapBtn, menuBtn);
  place('tr', buttons, 20);

  /* ----------------------------------------------------------------------------------------- flight */
  const flightAlt = h('b');
  const flightSpeed = h('b');
  const flight = h('div', { class: 'vw-chip vw-flight', hidden: true }, h('div', null, h('span', null, 'высота'), flightAlt), h('div', null, h('span', null, 'скорость'), flightSpeed));
  place('bl', flight, 10);

  /* -------------------------------------------------------------------------- crosshair and target */
  const reticle = h('div', { class: 'vw-reticle' });
  const targetTitle = h('div', { class: 'vw-target-title' });
  const targetSub = h('div', { class: 'vw-target-sub' });
  const targetKey = h('span', { class: 'vw-kbd' }, 'E');
  const targetHintText = h('span');
  const targetBtn = h('button', { onclick: () => app.api.interact() }, targetKey, targetHintText);
  const targetHint = h('div', { class: 'vw-target-hint' }, targetBtn);
  const target = h('div', { class: 'vw-target', 'aria-live': 'off' }, targetTitle, targetSub, targetHint);
  el.append(reticle, target);
  /** What E would open right now. @type {{kind: 'building'|'place', building?: Object, place?: Object, dist: number, key: string, near?: boolean}|null} */
  let aim = null;
  let shownKey = '';
  let candidateKey = '';
  let candidateSince = 0;
  let aimAt = 0;

  function findAim() {
    player.eye(_eye);
    _eye.y += player.eyeOffset || 0;
    player.forward(_dir);
    const flying = player.mode === 'fly';
    const reach = settings.get('ui.targetDistance') * (flying ? 3 : 1);
    info.ensure(_eye.x, _eye.z, Math.max(reach, 150) + 80, 1);
    let next = null;
    const hit = info.pick(_eye, _dir, reach);
    if (hit) {
      const b = hit.building;
      const place = b.landmark ? info.placeById.get(b.landmark) : null;
      next = place ? { kind: 'place', place, building: b, dist: hit.dist, key: `p:${place.id}` } : { kind: 'building', building: b, dist: hit.dist, key: `b:${b.id}` };
    }
    if (!next) {
      // From the air a landmark is recognised from afar; in the street only what is close.
      const near = info.hintPlace(_eye, _dir, settings.get('ui.hintDistance'), flying ? 900 : 250);
      if (near) next = { kind: 'place', place: near.place, dist: near.dist, key: `p:${near.place.id}`, near: true };
    }
    aim = next;
  }

  function showAim(now) {
    const key = aim ? aim.key : '';
    if (key !== candidateKey) {
      candidateKey = key;
      candidateSince = now;
    }
    // A label appears only after the view has rested on the thing for a moment.
    const steady = now - candidateSince > 280;
    const cardKey = app.cards ? app.cards.currentKey : '';
    // The interact key works on everything; the labels can be switched off separately.
    // (in a boat or at an open door the key does something else: no label then)
    const labelled = !!aim && !(app.keyTaken && app.keyTaken()) && settings.get(aim.near ? 'ui.hints' : 'ui.target');
    const want = labelled && steady && key !== cardKey ? key : steady || !labelled ? '' : shownKey;
    if (want === shownKey) return;
    shownKey = want;
    if (!want) {
      target.classList.remove('vw-on');
      return;
    }
    const key0 = keyName(input.bindingOf('interact')[0] || 'KeyE');
    setText(targetKey, key0);
    // A finger has no key to press: the hint itself is the button there.
    const touch = app.state.touch;
    setHidden(targetKey, touch);
    const more = touch ? ' ›' : '';
    if (aim.kind === 'place') {
      const p = aim.place;
      setText(targetTitle, p.name);
      const meta = [p.year, p.style].filter(Boolean).join(' · ');
      setText(targetSub, aim.near && aim.dist > 60 ? [meta, `в${NBSP}${fmtDist(aim.dist)}`].filter(Boolean).join(' · ') : meta);
      setText(targetHintText, (p.text ? 'о месте' : 'подробнее') + more);
    } else {
      const label = buildingLabel(aim.building);
      setText(targetTitle, label.title);
      setText(targetSub, label.sub);
      setText(targetHintText, 'подробнее' + more);
    }
    setHidden(targetSub, !targetSub.textContent);
    target.classList.add('vw-on');
  }

  /* ---------------------------------------------------------------------------------------- minimap */
  const mmCanvas = h('canvas');
  const mmNorth = h('div', { class: 'vw-minimap-n' }, 'С');
  const minimap = h('div', { class: 'vw-minimap', hidden: true, title: 'Открыть карту (M)', onclick: () => app.api.openMenu('map') }, mmCanvas, mmNorth);
  place('br', minimap, 10);
  const mmView = { x: 0, z: 0, scale: 0.4, w: 160, h: 160, rot: 0 };
  let mmAt = 0;
  let mmSig = '';
  let mmDim = '1.00';

  function drawMinimap(now) {
    const on = settings.get('ui.minimap');
    setHidden(minimap, !on);
    if (!on || now < mmAt) return;
    mmAt = now + 160;
    map.load();
    const size = minimap.clientWidth;
    if (!size) return;
    const pos = player.position;
    const rotate = settings.get('ui.minimapRotate');
    const alt = player.mode === 'fly' ? Math.max(0, pos.y) : 0;
    const range = settings.get('ui.minimapRange') * (1 + Math.min(5, alt / 160));
    const sig = `${size}|${Math.round(pos.x * 2)}|${Math.round(pos.z * 2)}|${Math.round(player.yawDeg)}|${rotate}|${Math.round(range)}|${map.version}|${info.version}|${ctx.world.guide ? ctx.world.guide.version : 0}`;
    if (sig === mmSig) return;
    mmSig = sig;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (mmCanvas.width !== Math.round(size * dpr)) {
      mmCanvas.width = Math.round(size * dpr);
      mmCanvas.height = Math.round(size * dpr);
    }
    mmView.x = pos.x;
    mmView.z = pos.z;
    mmView.w = size;
    mmView.h = size;
    mmView.scale = size / range;
    mmView.rot = rotate ? player.yaw : 0;
    const g = mmCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    map.draw(g, mmView);
    drawRoute(g, mmView, ctx.world.guide, { width: 3 });
    drawPlaces(g, mmView, info.places, { labels: false });
    drawPlayer(g, mmView, pos.x, pos.z, player.yaw, 7);
    // «С» rides the frame towards north.
    const r = size / 2 - 9;
    const sx = -Math.sin(mmView.rot);
    const sy = -Math.cos(mmView.rot);
    const k = r / Math.max(Math.abs(sx), Math.abs(sy), 1e-6);
    mmNorth.style.transform = `translate(${(sx * k).toFixed(1)}px, ${(sy * k).toFixed(1)}px)`;
  }

  /* ------------------------------------------------------------------------------------- look hint */
  const lookHint = h('div', { class: 'vw-chip vw-lookhint', hidden: true });
  place('bc', lookHint, 10);
  let unlockedSince = 0;

  let clockAt = 0;
  let visible = false;

  return {
    el,
    slots,
    place,
    /** What the interact key would open now. */
    get aim() {
      return aim;
    },
    get street() {
      return street;
    },
    setVisible(v) {
      if (v === visible) return;
      visible = v;
      el.classList.toggle('vw-off', !v);
      if (v) {
        compassYaw = NaN;
        mmSig = '';
        plateSize = '';
      }
    },
    get visible() {
      return visible;
    },

    /** @param {number} dt */
    update() {
      const now = performance.now();
      // The aim is kept fresh even with the HUD hidden: the interact key still works then.
      if (now >= aimAt && app.state.phase === 'play' && !app.state.menu) {
        aimAt = now + 150;
        findAim();
      }
      if (!visible) return;

      drawCompass(false);
      showAim(now);
      setHidden(reticle, !settings.get('ui.crosshair'));

      if (now >= clockAt) {
        clockAt = now + 500;
        setText(clockTime, fmtClock(env.time));
        setText(clockDate, fmtDate(env.dayOfYear));
        const w = ctx.world && ctx.world.weather;
        const wl = w && typeof w.label === 'string' && w.label ? w.label.charAt(0).toLowerCase() + w.label.slice(1) : '';
        const wt = w && Number.isFinite(w.temperature) ? fmtTemp(w.temperature) : '';
        const wText = [wl, wt].filter(Boolean).join(', ');
        setHidden(weatherEl, !wText);
        if (wText) setText(weatherEl, wText);
        // The plan is paper-bright: at night it steps back.
        const dim = (1 - 0.4 * Math.max(0, Math.min(1, env.night || 0))).toFixed(2);
        if (dim !== mmDim) {
          mmDim = dim;
          mmCanvas.style.filter = dim === '1.00' ? '' : `brightness(${dim})`;
        }
      }

      if (now >= streetAt) {
        streetAt = now + 300;
        const pos = player.position;
        setStreet(info.streetAt(pos.x, pos.z, { prefer: street, maxDist: player.mode === 'fly' ? 70 : 40 }));
        shapePlate();
      }

      const flying = player.mode === 'fly';
      setHidden(flight, !flying);
      if (flying) {
        setText(flightAlt, `${fmtNum(player.position.y + player.eyeHeight)}${NBSP}м`);
        setText(flightSpeed, `${fmtNum(player.velocity.length() * 3.6)}${NBSP}км/ч`);
      }

      drawMinimap(now);

      // Without pointer lock: on-screen buttons, and a word about how to look around.
      const locked = input.locked;
      setHidden(buttons, locked);
      if (locked) unlockedSince = 0;
      else if (!unlockedSince) unlockedSince = now;
      const touch = app.state.touch;
      let hint = '';
      if (!locked && !touch && input.allowLock) {
        if (!app.state.lockRefused) hint = 'Щёлкните, чтобы управлять взглядом';
        else if (now - unlockedSince < 9000) hint = 'Чтобы осмотреться, двигайте мышь с зажатой левой кнопкой';
      }
      setHidden(lookHint, !hint);
      if (hint) setText(lookHint, hint);
    },

    dispose() {
      el.remove();
    },
  };
}
