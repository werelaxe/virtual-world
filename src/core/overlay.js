/**
 * The built-in start overlay (`ctx.ui.overlay`): "Загрузка…" while booting, then "Нажмите, чтобы войти".
 * A click takes pointer lock and hides it; when pointer lock is lost (Esc) it comes back as a pause screen.
 *
 * It is deliberately minimal. A `ui` system that brings its own start screen / pause menu calls
 * `ctx.ui.overlay.disable()` in its `init` and handles `input:lock` events itself.
 */

const HINTS =
  'W A S D — идти · Shift — бежать · Пробел — прыжок · F — полёт · колесо мыши — скорость полёта · Esc — пауза · F3 — отладка';

export class StartOverlay {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.element the overlay element of index.html (`#overlay`)
   * @param {import('./input.js').Input} [opts.input]
   * @param {import('./events.js').Events} [opts.events]
   */
  constructor(opts) {
    this.element = opts.element;
    this._input = opts.input || null;
    this._events = opts.events || null;
    /** False after `disable()`: the overlay never shows again. */
    this.enabled = true;
    this._title = this.element.querySelector('[data-role="title"]');
    this._status = this.element.querySelector('[data-role="status"]');
    this._hints = this.element.querySelector('[data-role="hints"]');
    this._canEnter = false;
    this._onClick = () => this._enter();
    this.element.addEventListener('click', this._onClick);
    if (this._events) {
      this._offLock = this._events.on('input:lock', ({ locked }) => {
        if (!this.enabled) return;
        if (locked) this.hide();
        else this.showStart('Нажмите, чтобы продолжить');
      });
    }
  }

  /** @param {string} title for example the Russian name of the city */
  setTitle(title) {
    if (this._title) this._title.textContent = title;
  }

  /**
   * Show a status line while loading.
   * @param {string} text
   */
  setStatus(text) {
    if (!this.enabled) return;
    this._canEnter = false;
    this.element.hidden = false;
    this.element.classList.remove('can-enter', 'error');
    if (this._status) this._status.textContent = text;
    if (this._hints) this._hints.textContent = '';
  }

  /**
   * Show the click-to-enter state.
   * @param {string} [text]
   */
  showStart(text = 'Нажмите, чтобы войти') {
    if (!this.enabled) return;
    this._canEnter = true;
    this.element.hidden = false;
    this.element.classList.remove('error');
    this.element.classList.add('can-enter');
    if (this._status) this._status.textContent = text;
    if (this._hints) this._hints.textContent = HINTS;
  }

  /**
   * Show a fatal error (Russian text) and keep it on screen.
   * @param {string} text
   */
  showError(text) {
    this._canEnter = false;
    this.element.hidden = false;
    this.element.classList.remove('can-enter');
    this.element.classList.add('error');
    if (this._status) this._status.textContent = text;
    if (this._hints) this._hints.textContent = '';
  }

  /** Hide the overlay. */
  hide() {
    this.element.hidden = true;
  }

  /** Switch the built-in overlay off for good (a UI system takes over). */
  disable() {
    this.enabled = false;
    this.hide();
    this.element.removeEventListener('click', this._onClick);
    if (this._offLock) this._offLock();
  }

  async _enter() {
    if (!this.enabled || !this._canEnter) return;
    const input = this._input;
    if (input && input.allowLock) {
      const locked = await input.requestLock();
      // Without pointer lock (unsupported or refused) the player can still look around by dragging.
      if (!locked) this.hide();
    } else {
      this.hide();
    }
  }
}
