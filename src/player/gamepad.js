/**
 * Gamepad (standard mapping): left stick moves, right stick looks, A jumps (in flight: up), B in flight: down,
 * Y toggles flight, the left stick press or LB toggles running (RT held runs too, and boosts in flight),
 * LT in flight: down, the d-pad up/down changes the flight speed.
 *
 * Polled once per frame. Where the Gamepad API is missing or forbidden (a sandboxed iframe without the
 * `gamepad` permission throws), it switches itself off quietly.
 */

const DEAD = 0.16;

/** Stick value with a dead zone and a soft response curve. */
function stick(v) {
  const a = Math.abs(v);
  if (a < DEAD) return 0;
  const t = (a - DEAD) / (1 - DEAD);
  return Math.sign(v) * (0.35 * t + 0.65 * t * t);
}

export class GamepadInput {
  constructor() {
    this.enabled = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function';
    /** True once any gamepad has been seen. */
    this.active = false;
    this._prev = new Uint8Array(17);
    this._now = new Uint8Array(17);
    this._onConnect = () => {
      this.active = true;
    };
    if (this.enabled && typeof window !== 'undefined') {
      try {
        window.addEventListener('gamepadconnected', this._onConnect);
      } catch {
        // no events: polling still finds it
      }
    }
    this._probe = 0;
  }

  /** The first connected gamepad, or null. */
  _pad() {
    if (!this.enabled) return null;
    let pads;
    try {
      pads = navigator.getGamepads();
    } catch {
      this.enabled = false; // forbidden by the permissions policy
      return null;
    }
    if (!pads) return null;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p && p.connected && p.axes && p.axes.length >= 2) return p;
    }
    return null;
  }

  /**
   * Add this frame's gamepad input to the controller's frame input.
   * @param {Object} f frame input of the controller (see controller.js `frame`)
   * @param {number} dt seconds
   * @param {number} sensitivity look speed factor
   */
  poll(f, dt, sensitivity) {
    if (!this.enabled) return;
    // Look for a pad now and then even without the event (some browsers only report after a button press).
    if (!this.active) {
      this._probe -= dt;
      if (this._probe > 0) return;
      this._probe = 1;
    }
    const pad = this._pad();
    if (!pad) return;
    this.active = true;
    const ax = pad.axes;
    const b = pad.buttons || [];
    const now = this._now;
    for (let i = 0; i < now.length; i++) now[i] = b[i] && (b[i].pressed || b[i].value > 0.5) ? 1 : 0;
    const went = (i) => now[i] === 1 && this._prev[i] === 0;

    const mx = stick(ax[0] || 0);
    const my = -stick(ax[1] || 0);
    if (mx !== 0 || my !== 0) {
      f.moveX += mx;
      f.moveY += my;
    }
    const lx = stick(ax[2] || 0);
    const ly = stick(ax[3] || 0);
    const rate = 2.6 * sensitivity; // rad/s at full deflection
    f.lookYaw += lx * rate * dt;
    f.lookPitch -= ly * rate * 0.75 * dt;

    if (went(0)) f.jump = true;
    if (now[0]) f.jumpHeld = true;
    if (now[0]) f.up += 1;
    if (now[1] || (b[6] && b[6].value > 0.3)) f.up -= b[6] && b[6].value > 0.3 && !now[1] ? b[6].value : 1;
    if (went(3)) f.fly = true;
    if (went(10) || went(4)) f.runToggle = true;
    if (b[7] && b[7].value > 0.3) f.run = true;
    if (went(12)) f.speedSteps -= 2; // d-pad up: faster (wheel up is negative)
    if (went(13)) f.speedSteps += 2;
    this._prev.set(now);
  }

  dispose() {
    if (typeof window !== 'undefined') {
      try {
        window.removeEventListener('gamepadconnected', this._onConnect);
      } catch {
        // ignore
      }
    }
  }
}
