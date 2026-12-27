/**
 * The built-in start overlay (`ctx.ui.overlay`): "Загрузка…" while booting, then "Нажмите, чтобы войти".
 * A click takes pointer lock and hides it; when pointer lock is lost (Esc) it comes back as a pause screen.
 *
 * It is deliberately minimal. A `ui` system that brings its own start screen / pause menu calls
 * `ctx.ui.overlay.disable()` in its `init` and handles `input:lock` events itself.
 */

const HINTS =
  'W A S D — идти · Shift — бежать · Пробел — прыжок · F — полёт · колесо мыши — скорость полёта · Esc — пауза · F3 — отладка';

/** The part of the whole loading bar that is full when the systems have started; the rest are the tiles (src/ui/start.js). */
export const BOOT_SHARE = 0.4;

export class StartOverlay {
  /**
   * @param {Object} opts
   * @param {HTMLElement} opts.element the overlay element of index.html (`#overlay`)
   * @param {import('./input.js').Input} [opts.input] here or later, by `connect`
   * @param {import('./events.js').Events} [opts.events]
   */
  constructor(opts) {
    this.element = opts.element;
    this._input = null;
    /** False after `disable()`: the overlay never shows again. */
    this.enabled = true;
    this._title = this.element.querySelector('[data-role="title"]');
    this._status = this.element.querySelector('[data-role="status"]');
    this._hints = this.element.querySelector('[data-role="hints"]');
    this._bar = this.element.querySelector('[data-role="bar"]');
    this._progress = 0;
    this._canEnter = false;
    this._onClick = () => this._enter();
    this.element.addEventListener('click', this._onClick);
    this.connect(opts);
  }

  /** The overlay is there before the engine (it shows the loading): what it reacts to comes when it exists. @param {{input?: Object, events?: Object}} o */
  connect({ input, events }) {
    if (input) this._input = input;
    if (!events || this._offLock) return;
    this._offLock = events.on('input:lock', ({ locked }) => {
      if (!this.enabled) return;
      if (locked) this.hide();
      else this.showStart('Нажмите, чтобы продолжить');
    });
  }

  /**
   * How far the loading is; the bar never goes back.
   * @param {number} part 0..1 of what this overlay shows (the start screen of the interface goes on from `BOOT_SHARE`)
   */
  setProgress(part) {
    if (!this._bar || !this.enabled) return;
    this._progress = Math.max(this._progress, Math.min(1, part));
    this._bar.hidden = false;
    this._bar.firstElementChild.style.width = `${Math.round(this._progress * BOOT_SHARE * 1000) / 10}%`;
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
    if (this._bar) this._bar.hidden = true;
    if (this._status) this._status.textContent = text;
    if (this._hints) this._hints.textContent = HINTS;
  }

  /**
   * Show a fatal error (Russian text) and keep it on screen.
   * @param {string} text
   * @param {{label: string, go: () => void}|null} [way] a button that leads out of it
   */
  showError(text, way = null) {
    this._canEnter = false;
    this.element.hidden = false;
    this.element.classList.remove('can-enter');
    this.element.classList.add('error');
    if (this._status) this._status.textContent = text;
    if (this._bar) this._bar.hidden = true;
    if (!this._hints) return;
    this._hints.textContent = '';
    if (!way) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = way.label;
    button.addEventListener('click', way.go);
    this._hints.appendChild(button);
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
