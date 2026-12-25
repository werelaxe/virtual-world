/**
 * Touch controls for phones and tablets.
 *
 * - Fingers on the city (the canvas) are read as pointer events of type `touch`/`pen`: with the touch layout on,
 *   a finger that lands on the left part of the screen is a movement stick (it appears under the thumb), every
 *   other finger drags the view. Without the layout (a touch screen used as a desktop) every finger drags the view.
 * - Buttons (DOM, inside `ctx.ui.root`, only with the touch layout): jump (in flight: up), down (in flight),
 *   run (toggle), flight (toggle) and, in flight, slower / faster.
 * The mouse is left alone: the canvas keeps its mouse events for pointer lock and drag-to-look.
 */

const STYLE_ID = 'vw-touchpad-style';
const CSS = /* css */ `
.vw-touchpad { position: absolute; inset: 0; pointer-events: none; user-select: none; -webkit-user-select: none;
  -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; font: 600 12px/1.2 system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif;
  color: #f4f0e6; --vtp: min(17vmin, 76px); }
.vw-touchpad[hidden] { display: none; }
.vtp-stick { position: absolute; left: 0; top: 0; width: calc(var(--vtp) * 1.9); height: calc(var(--vtp) * 1.9);
  margin: calc(var(--vtp) * -0.95) 0 0 calc(var(--vtp) * -0.95); border-radius: 50%; border: 1.5px solid rgba(244, 240, 230, 0.35);
  background: radial-gradient(circle, rgba(16, 20, 36, 0.18) 0%, rgba(16, 20, 36, 0.38) 70%); opacity: 0.55; transition: opacity 0.25s; }
.vtp-stick.vtp-on { opacity: 1; transition: none; }
.vtp-knob { position: absolute; left: 50%; top: 50%; width: calc(var(--vtp) * 0.8); height: calc(var(--vtp) * 0.8);
  margin: calc(var(--vtp) * -0.4) 0 0 calc(var(--vtp) * -0.4); border-radius: 50%; background: rgba(244, 240, 230, 0.55);
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.45); }
.vtp-pad { position: absolute; right: calc(12px + env(safe-area-inset-right, 0px)); bottom: calc(14px + env(safe-area-inset-bottom, 0px));
  display: grid; grid-template-columns: repeat(2, var(--vtp)); grid-auto-rows: var(--vtp); gap: 10px; align-items: center; justify-items: center; }
.vtp-btn { pointer-events: auto; touch-action: none; width: var(--vtp); height: var(--vtp); border-radius: 50%;
  border: 1.5px solid rgba(244, 240, 230, 0.32); background: rgba(16, 20, 36, 0.5); color: inherit; padding: 0;
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; box-shadow: 0 1px 8px rgba(0, 0, 0, 0.35); }
.vtp-pad [data-b='fly'], .vtp-pad [data-b='jump'], .vtp-pad [data-b='down'] { grid-column: 2; }
.vtp-pad [data-b='leave'] { grid-column: 2; }
.vtp-pad [data-b='run'] { grid-column: 1; }
.vtp-btn svg { width: 42%; height: 42%; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
.vtp-btn span { font-size: 10px; letter-spacing: 0.02em; opacity: 0.85; }
.vtp-btn.vtp-held { background: rgba(220, 189, 116, 0.45); }
.vtp-btn.vtp-active { border-color: #dcbd74; color: #f1dba0; background: rgba(60, 50, 24, 0.55); }
.vtp-btn[hidden] { display: none; }
.vtp-small { width: calc(var(--vtp) * 0.72); height: calc(var(--vtp) * 0.72); }
.vtp-speed { grid-column: 1 / 3; display: flex; align-items: center; gap: 10px; }
.vtp-speed[hidden] { display: none; }
.vtp-speed b { min-width: 4.2em; text-align: center; font-weight: 600; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.9); }
`;

const ICONS = {
  jump: '<path d="M12 19V6M6 11l6-6 6 6"/><path d="M5 21h14"/>',
  up: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  run: '<path d="M13 4.5a1.5 1.5 0 1 0 0.01 0"/><path d="M9 21l3-6 3 2v5M7 12l3-4 4 1 3 4M12 15l-1-6"/>',
  fly: '<path d="M2 14c4-1 7-4 10-9 3 5 6 8 10 9-4 0-7 1-10 4-3-3-6-4-10-4z"/>',
  bell: '<path d="M6 17a6 6 0 0 1 12 0zM4 17h16M12 11V8M10 20h4"/>',
  leave: '<path d="M10 4H5v16h5M9 12h11M16 8l4 4-4 4"/>',
  minus: '<path d="M6 12h12"/>',
  plus: '<path d="M6 12h12M12 6v12"/>',
};

function svg(name) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
}

/** True on devices whose main pointer is a finger. */
export function isTouchDevice() {
  try {
    if (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) return true;
  } catch {
    // ignore
  }
  return false;
}

export class TouchControls {
  /**
   * @param {Object} o
   * @param {HTMLElement|null} o.root `ctx.ui.root`
   * @param {HTMLElement|null} o.canvas the canvas that receives the fingers
   */
  constructor(o) {
    this.root = o.root || null;
    this.canvas = o.canvas || null;
    /** Touch layout shown (stick and buttons). */
    this.layout = false;
    /** Fingers are read at all (false while a menu is open). */
    this.enabled = true;
    this.el = null;
    this._fingers = new Map();
    this._stick = null; // { id, ox, oy, x, y }
    this._look = { dx: 0, dy: 0 };
    this._edges = { jump: false, fly: false, run: false, leave: false, speed: 0 };
    this._held = { jump: false, down: false };
    this._mode = '';
    this._listeners = [];
    if (this.canvas) this._attachCanvas();
  }

  _on(target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this._listeners.push([target, type, fn, opts]);
  }

  _attachCanvas() {
    const c = this.canvas;
    const isFinger = (e) => e.pointerType === 'touch' || e.pointerType === 'pen';
    this._on(c, 'pointerdown', (e) => {
      if (!isFinger(e) || !this.enabled) return;
      // no emulated mouse events (they would count as a mouse drag)
      if (e.cancelable) e.preventDefault();
      try {
        c.setPointerCapture(e.pointerId);
      } catch {
        // capture is a nicety
      }
      const w = c.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1000);
      const rect = c.getBoundingClientRect ? c.getBoundingClientRect() : { left: 0, top: 0 };
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (this.layout && !this._stick && x < w * 0.42) {
        this._stick = { id: e.pointerId, ox: x, oy: y, x, y };
        this._fingers.set(e.pointerId, 'stick');
        this._drawStick();
      } else {
        this._fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
    });
    this._on(c, 'pointermove', (e) => {
      const f = this._fingers.get(e.pointerId);
      if (!f) return;
      if (f === 'stick') {
        const rect = c.getBoundingClientRect ? c.getBoundingClientRect() : { left: 0, top: 0 };
        this._stick.x = e.clientX - rect.left;
        this._stick.y = e.clientY - rect.top;
        this._drawStick();
      } else {
        this._look.dx += e.clientX - f.x;
        this._look.dy += e.clientY - f.y;
        f.x = e.clientX;
        f.y = e.clientY;
      }
    });
    const end = (e) => {
      const f = this._fingers.get(e.pointerId);
      if (!f) return;
      this._fingers.delete(e.pointerId);
      if (f === 'stick') {
        this._stick = null;
        this._drawStick();
      }
    };
    this._on(c, 'pointerup', end);
    this._on(c, 'pointercancel', end);
    this._on(c, 'lostpointercapture', end);
  }

  /** Radius of the stick, CSS pixels. */
  _radius() {
    const w = typeof window !== 'undefined' ? Math.min(window.innerWidth || 800, window.innerHeight || 600) : 600;
    return Math.max(40, Math.min(76, w * 0.17)) * 0.95;
  }

  _drawStick() {
    if (!this.el) return;
    const s = this._stick;
    const base = this.$stick;
    const knob = this.$knob;
    if (!s) {
      base.classList.remove('vtp-on');
      base.style.transform = `translate(${this._restX()}px, ${this._restY()}px)`;
      knob.style.transform = '';
      return;
    }
    const r = this._radius();
    let dx = s.x - s.ox;
    let dy = s.y - s.oy;
    const l = Math.hypot(dx, dy);
    if (l > r) {
      dx *= r / l;
      dy *= r / l;
    }
    base.classList.add('vtp-on');
    base.style.transform = `translate(${s.ox}px, ${s.oy}px)`;
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }

  _restX() {
    return this._radius() * 1.25 + 18;
  }

  _restY() {
    const h = (this.canvas && this.canvas.clientHeight) || (typeof window !== 'undefined' ? window.innerHeight : 600);
    return h - this._radius() * 1.25 - 22;
  }

  _build() {
    if (this.el || !this.root || typeof document === 'undefined') return;
    if (!document.getElementById(STYLE_ID)) {
      const st = document.createElement('style');
      st.id = STYLE_ID;
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    const el = document.createElement('div');
    el.className = 'vw-touchpad';
    el.hidden = true;
    el.innerHTML = `
      <div class="vtp-stick"><div class="vtp-knob"></div></div>
      <div class="vtp-pad">
        <div class="vtp-speed" hidden>
          <button class="vtp-btn vtp-small" data-b="slower" aria-label="Медленнее">${svg('minus')}</button>
          <b class="vtp-speed-v"></b>
          <button class="vtp-btn vtp-small" data-b="faster" aria-label="Быстрее">${svg('plus')}</button>
        </div>
        <button class="vtp-btn" data-b="fly" aria-label="Полёт">${svg('fly')}<span>Полёт</span></button>
        <button class="vtp-btn" data-b="run" aria-label="Бег">${svg('run')}<span>Бег</span></button>
        <button class="vtp-btn" data-b="jump" aria-label="Прыжок">${svg('jump')}<span>Прыжок</span></button>
        <button class="vtp-btn" data-b="leave" aria-label="Сойти" hidden>${svg('leave')}<span>Сойти</span></button>
        <button class="vtp-btn" data-b="down" aria-label="Вниз" hidden>${svg('down')}<span>Вниз</span></button>
      </div>`;
    // the HUD and menus of the interface go on top: this layer is the first child of the root
    this.root.insertBefore(el, this.root.firstChild);
    this.el = el;
    this.$stick = el.querySelector('.vtp-stick');
    this.$knob = el.querySelector('.vtp-knob');
    this.$speed = el.querySelector('.vtp-speed');
    this.$speedV = el.querySelector('.vtp-speed-v');
    this.$btn = {};
    for (const b of el.querySelectorAll('[data-b]')) this.$btn[b.dataset.b] = b;
    const press = (name, e) => {
      if (e.cancelable) e.preventDefault();
      e.stopPropagation();
      if (!this.enabled) return;
      const b = this.$btn[name];
      b.classList.add('vtp-held');
      try {
        b.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (name === 'jump') {
        this._edges.jump = true;
        this._held.jump = true;
      } else if (name === 'down') this._held.down = true;
      else if (name === 'run') this._edges.run = true;
      else if (name === 'fly') this._edges.fly = true;
      else if (name === 'leave') this._edges.leave = true;
      else if (name === 'slower') this._edges.speed += 2;
      else if (name === 'faster') this._edges.speed -= 2;
    };
    const release = (name, e) => {
      const b = this.$btn[name];
      b.classList.remove('vtp-held');
      if (e && e.cancelable) e.preventDefault();
      if (name === 'jump') this._held.jump = false;
      else if (name === 'down') this._held.down = false;
    };
    for (const name of Object.keys(this.$btn)) {
      const b = this.$btn[name];
      b.addEventListener('pointerdown', (e) => press(name, e));
      b.addEventListener('pointerup', (e) => release(name, e));
      b.addEventListener('pointercancel', (e) => release(name, e));
      b.addEventListener('lostpointercapture', (e) => release(name, e));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    this._drawStick();
  }

  /**
   * Show or hide the touch layout.
   * @param {boolean} on
   */
  setLayout(on) {
    on = !!on;
    if (on) this._build();
    if (this.el) this.el.hidden = !on;
    if (on === this.layout) return;
    this.layout = on;
    if (!on) {
      this._stick = null;
      this._held.jump = this._held.down = false;
    }
    this._drawStick();
  }

  /**
   * Reflect the controller's state on the buttons.
   * @param {'walk'|'fly'} mode @param {boolean} running @param {number} flySpeed m/s
   * @param {boolean} [riding] on a scooter: the jump button rings the bell, one more gets off
   */
  sync(mode, running, flySpeed, riding = false) {
    if (!this.el || !this.layout) return;
    const fly = mode === 'fly';
    const state = riding && !fly ? 'ride' : mode;
    if (state !== this._mode) {
      this._mode = state;
      const j = this.$btn.jump;
      const [icon, word] = fly ? ['up', 'Вверх'] : state === 'ride' ? ['bell', 'Звонок'] : ['jump', 'Прыжок'];
      j.innerHTML = `${svg(icon)}<span>${word}</span>`;
      j.setAttribute('aria-label', word);
      this.$btn.leave.hidden = state !== 'ride';
      this.$btn.run.hidden = this.$btn.fly.hidden = state === 'ride';
      this.$btn.down.hidden = !fly;
      this.$speed.hidden = !fly;
      this.$btn.fly.classList.toggle('vtp-active', fly);
      this.$btn.fly.querySelector('span').textContent = fly ? 'Пешком' : 'Полёт';
    }
    this.$btn.run.classList.toggle('vtp-active', !!running);
    if (fly) {
      const kmh = flySpeed * 3.6;
      const t = kmh < 100 ? kmh.toFixed(0) : kmh < 10000 ? (Math.round(kmh / 10) * 10).toFixed(0) : (Math.round(kmh / 100) * 100).toFixed(0);
      const text = `${t} км/ч`;
      if (this.$speedV.textContent !== text) this.$speedV.textContent = text;
    }
  }

  /**
   * Add this frame's touch input to the controller's frame input and clear the accumulators.
   * @param {Object} f frame input (see controller.js)
   * @param {number} sens radians per CSS pixel
   * @param {boolean} invert inverted vertical look
   */
  poll(f, sens, invert) {
    if (this.enabled) {
      f.lookYaw += this._look.dx * sens;
      f.lookPitch -= this._look.dy * sens * (invert ? -1 : 1);
      const s = this._stick;
      if (s) {
        const r = this._radius();
        let x = (s.x - s.ox) / r;
        let y = -(s.y - s.oy) / r;
        const l = Math.hypot(x, y);
        if (l > 1) {
          x /= l;
          y /= l;
        }
        if (l > 0.12) {
          f.moveX += x;
          f.moveY += y;
        }
      }
      if (this._edges.jump) f.jump = true;
      if (this._held.jump) {
        f.jumpHeld = true;
        f.up += 1;
      }
      if (this._held.down) f.up -= 1;
      if (this._edges.fly) f.fly = true;
      if (this._edges.run) f.runToggle = true;
      if (this._edges.leave) f.leave = true;
      f.speedSteps += this._edges.speed;
    }
    this._look.dx = this._look.dy = 0;
    this._edges.jump = this._edges.fly = this._edges.run = this._edges.leave = false;
    this._edges.speed = 0;
  }

  /** Drop every finger (a menu opened). */
  release() {
    this._fingers.clear();
    this._stick = null;
    this._held.jump = this._held.down = false;
    this._look.dx = this._look.dy = 0;
    if (this.el) for (const b of Object.values(this.$btn)) b.classList.remove('vtp-held');
    this._drawStick();
  }

  dispose() {
    for (const [t, type, fn, o] of this._listeners) t.removeEventListener(type, fn, o);
    this._listeners.length = 0;
    if (this.el) this.el.remove();
    this.el = null;
  }
}
