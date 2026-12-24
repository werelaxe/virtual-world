/**
 * Input service (`ctx.input`): keyboard, mouse with pointer lock, wheel.
 *
 * Systems ask for *actions*, never for raw keys, so bindings can be changed in one place:
 *
 * ```js
 * if (ctx.input.isDown('run')) ...           // held
 * if (ctx.input.pressed('jump')) ...         // went down since the previous frame
 * ctx.input.onAction('debug', () => toggle()); // edge callback, independent of the frame loop
 * const { dx, dy, wheel } = ctx.input.mouse;  // accumulated since the previous frame
 * ```
 * The engine calls `endFrame()` after the systems were updated; per-frame state is cleared there.
 */

/**
 * Default bindings: action -> list of `KeyboardEvent.code` values.
 * `flyDown` also has C and Q because Ctrl+W closes the browser tab.
 */
export const DEFAULT_BINDINGS = Object.freeze({
  forward: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  jump: ['Space'],
  fly: ['KeyF'],
  flyUp: ['Space'],
  flyDown: ['ControlLeft', 'ControlRight', 'KeyC', 'KeyQ'],
  interact: ['KeyE'],
  map: ['KeyM'],
  menu: ['Tab'],
  debug: ['F3'],
});

export class Input {
  /**
   * @param {Object} [opts]
   * @param {HTMLElement} [opts.element] element that takes pointer lock and mouse events (the canvas)
   * @param {import('./events.js').Events} [opts.events] bus for `input:lock`
   * @param {boolean} [opts.allowLock] false in screenshot mode: `requestLock` does nothing. Always false in a browser
   *   driven by a script: headless Chromium answers its own emulated pointer lock with an endless stream of mouse moves
   *   (0, 0), which stops the page and fills 2-5 GB within a minute, on an empty page too. A person's browser does not.
   */
  constructor(opts = {}) {
    this.element = opts.element || null;
    this._events = opts.events || null;
    this.allowLock = opts.allowLock !== false && !(typeof navigator !== 'undefined' && navigator.webdriver);
    /** @type {Map<string, string[]>} action -> codes */
    this._bindings = new Map();
    /** @type {Map<string, string[]>} code -> actions */
    this._byCode = new Map();
    this._down = new Set(); // codes held
    this._pressed = new Set(); // actions pressed this frame
    this._released = new Set(); // actions released this frame
    this._handlers = new Map(); // action -> fns
    this._blocks = new Set();
    /**
     * Mouse state. `dx`, `dy` (pixels) and `wheel` (notches, positive = wheel down / towards the user) are
     * accumulated since the previous frame. Movement counts while the pointer is locked, or while the left
     * button is held without lock (drag to look).
     */
    this.mouse = { dx: 0, dy: 0, wheel: 0, buttons: 0, x: 0, y: 0 };
    /** True while the pointer is locked to the element. */
    this.locked = false;
    this._listeners = [];
    for (const action of Object.keys(DEFAULT_BINDINGS)) this.bind(action, DEFAULT_BINDINGS[action]);
    if (typeof window !== 'undefined') this._attach();
  }

  /* ------------------------------------------------------------------------------------------ bindings */

  /**
   * Bind an action to keys, replacing its previous keys.
   * @param {string} action
   * @param {string[]} codes `KeyboardEvent.code` values, for example `['KeyW', 'ArrowUp']`
   */
  bind(action, codes) {
    this._bindings.set(action, codes.slice());
    this._byCode.clear();
    for (const [a, list] of this._bindings) {
      for (const code of list) {
        if (!this._byCode.has(code)) this._byCode.set(code, []);
        this._byCode.get(code).push(a);
      }
    }
  }

  /** @param {string} action @returns {string[]} codes bound to the action */
  bindingOf(action) {
    return (this._bindings.get(action) || []).slice();
  }

  /** All bindings as a plain object (for a controls screen). */
  bindings() {
    const out = {};
    for (const [a, list] of this._bindings) out[a] = list.slice();
    return out;
  }

  /* --------------------------------------------------------------------------------------------- state */

  /** True while input is blocked by an open menu (see `block`). */
  get blocked() {
    return this._blocks.size > 0;
  }

  /**
   * Suspend game input (a menu or a text field is open): `isDown`, `pressed`, `axis` and the mouse deltas
   * report nothing until the returned function is called. `onAction` callbacks still fire.
   * @param {string} [reason]
   * @returns {() => void} release
   */
  block(reason = 'ui') {
    const token = { reason };
    this._blocks.add(token);
    this._down.clear();
    return () => this._blocks.delete(token);
  }

  /** @param {string} action @returns {boolean} true while any key of the action is held */
  isDown(action) {
    if (this._blocks.size > 0) return false;
    const codes = this._bindings.get(action);
    if (!codes) return false;
    for (let i = 0; i < codes.length; i++) if (this._down.has(codes[i])) return true;
    return false;
  }

  /** @param {string} action @returns {boolean} true in the frame the action went down */
  pressed(action) {
    return this._blocks.size === 0 && this._pressed.has(action);
  }

  /** @param {string} action @returns {boolean} true in the frame the action was released */
  released(action) {
    return this._blocks.size === 0 && this._released.has(action);
  }

  /**
   * -1, 0 or 1 from two opposite actions.
   * @param {string} negative @param {string} positive
   */
  axis(negative, positive) {
    return (this.isDown(positive) ? 1 : 0) - (this.isDown(negative) ? 1 : 0);
  }

  /**
   * Call `fn` every time the action goes down (key repeat ignored). Fires even while input is blocked, so
   * menus can use it for their own toggles.
   * @param {string} action
   * @param {(event: KeyboardEvent) => void} fn
   * @returns {() => void} unsubscribe
   */
  onAction(action, fn) {
    if (!this._handlers.has(action)) this._handlers.set(action, []);
    this._handlers.get(action).push(fn);
    return () => {
      const list = this._handlers.get(action);
      const k = list ? list.indexOf(fn) : -1;
      if (k >= 0) list.splice(k, 1);
    };
  }

  /* ------------------------------------------------------------------------------------- pointer lock */

  /**
   * Ask for pointer lock. Must be called from a user gesture (click or key press).
   * @returns {Promise<boolean>} true when the pointer is locked
   */
  async requestLock() {
    const el = this.element;
    if (!this.allowLock || !el || typeof el.requestPointerLock !== 'function') return false;
    if (this.locked) return true;
    try {
      // Raw mouse input where supported; browsers without the option reject or ignore it.
      const p = el.requestPointerLock({ unadjustedMovement: true });
      if (p && typeof p.then === 'function') await p;
    } catch {
      try {
        const p = el.requestPointerLock();
        if (p && typeof p.then === 'function') await p;
      } catch {
        return false;
      }
    }
    return document.pointerLockElement === el;
  }

  /** Release pointer lock. */
  exitLock() {
    if (typeof document !== 'undefined' && document.pointerLockElement) document.exitPointerLock();
  }

  /* -------------------------------------------------------------------------------------------- frame */

  /** Clear per-frame state. Called by the engine after the systems were updated. */
  endFrame() {
    this._pressed.clear();
    this._released.clear();
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    this.mouse.wheel = 0;
  }

  /** Remove every DOM listener. */
  dispose() {
    for (const [target, type, fn, o] of this._listeners) target.removeEventListener(type, fn, o);
    this._listeners.length = 0;
  }

  /* ------------------------------------------------------------------------------------------ private */

  _on(target, type, fn, o) {
    target.addEventListener(type, fn, o);
    this._listeners.push([target, type, fn, o]);
  }

  _attach() {
    const el = this.element;
    const typing = (e) => {
      const t = e.target;
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
    };

    this._on(window, 'keydown', (e) => {
      if (typing(e)) return;
      const actions = this._byCode.get(e.code);
      if (!actions) return;
      // Keep the browser from scrolling, searching (F3) or moving focus (Tab) with game keys.
      if (this.locked || e.code === 'F3' || e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) {
        if (!e.metaKey) e.preventDefault();
      }
      if (e.repeat || this._down.has(e.code)) return;
      this._down.add(e.code);
      for (const a of actions) {
        this._pressed.add(a);
        const list = this._handlers.get(a);
        if (list) {
          for (const fn of list.slice()) {
            try {
              fn(e);
            } catch (err) {
              console.error(`[input] handler of "${a}" threw`, err);
            }
          }
        }
      }
    });

    this._on(window, 'keyup', (e) => {
      if (!this._down.delete(e.code)) return;
      const actions = this._byCode.get(e.code);
      if (actions) for (const a of actions) this._released.add(a);
    });

    this._on(window, 'blur', () => {
      this._down.clear();
      this.mouse.buttons = 0;
    });

    this._on(window, 'beforeunload', (e) => {
      // Ctrl+W while flying down and forward would close the tab: ask first.
      if (this.locked && (this._down.has('ControlLeft') || this._down.has('ControlRight'))) {
        e.preventDefault();
        e.returnValue = '';
      }
    });

    this._on(document, 'pointerlockchange', () => {
      const locked = !!el && document.pointerLockElement === el;
      if (locked === this.locked) return;
      this.locked = locked;
      if (!locked) this._down.clear();
      if (this._events) this._events.emit('input:lock', { locked });
    });

    this._on(document, 'mousemove', (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      // The button went up outside the page (a frame loses the mouseup): stop dragging.
      if (typeof e.buttons === 'number' && (e.buttons & 1) === 0) this.mouse.buttons &= ~1;
      if (this._blocks.size > 0) return;
      if (this.locked || (this.mouse.buttons & 1) !== 0) {
        this.mouse.dx += e.movementX || 0;
        this.mouse.dy += e.movementY || 0;
      }
    });

    if (el) {
      this._on(el, 'mousedown', (e) => {
        this.mouse.buttons |= 1 << e.button;
      });
      this._on(el, 'contextmenu', (e) => e.preventDefault());
      this._on(
        el,
        'wheel',
        (e) => {
          e.preventDefault();
          if (this._blocks.size > 0) return;
          // Normalise to notches: pixel mode reports about 100 per notch, line mode about 3.
          const unit = e.deltaMode === 1 ? 3 : e.deltaMode === 2 ? 1 : 100;
          this.mouse.wheel += Math.max(-4, Math.min(4, e.deltaY / unit));
        },
        { passive: false },
      );
    }
    this._on(window, 'mouseup', (e) => {
      this.mouse.buttons &= ~(1 << e.button);
    });
  }
}
