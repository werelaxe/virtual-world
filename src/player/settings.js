/**
 * Settings of the player controller (menu category «Управление»). Keys:
 *
 * | key                        | type  | default | what                                                   |
 * |----------------------------|-------|---------|--------------------------------------------------------|
 * | `player.walkSpeed`         | range | 1.4     | walking speed, m/s                                     |
 * | `player.runSpeed`          | range | 4.5     | running speed, m/s                                     |
 * | `player.runToggle`         | bool  | false   | the run key toggles running instead of being held      |
 * | `player.jumpHeight`        | range | 0.6     | jump height, m                                         |
 * | `player.sensitivity`       | range | 1       | mouse sensitivity                                      |
 * | `player.invertY`           | bool  | false   | inverted vertical look (mouse, touch, gamepad)         |
 * | `player.touchSensitivity`  | range | 1       | look sensitivity of a finger                           |
 * | `player.padSensitivity`    | range | 1       | look speed of the right stick of a gamepad             |
 * | `player.headBob`           | range | 1       | head bob strength, 0 = off                             |
 * | `player.runFov`            | bool  | true    | the view widens a little when running or boosting      |
 * | `player.doubleTapFly`      | bool  | true    | double tap of the jump key toggles flight              |
 * | `player.flyCollide`        | bool  | true    | collisions with walls, roofs and the ground in flight  |
 * | `player.flySmooth`         | range | 0.5     | inertia of the flight, 0 = immediate, 1 = heavy        |
 */

export const CATEGORY = 'Управление';

/** @param {import('../core/settings.js').Settings} settings */
export function defineSettings(settings) {
  const c = CATEGORY;
  settings.define({ key: 'player.walkSpeed', label: 'Скорость шага', category: c, type: 'range', min: 0.8, max: 3, step: 0.1, unit: 'м/с', default: 1.4 });
  settings.define({ key: 'player.runSpeed', label: 'Скорость бега', category: c, type: 'range', min: 2.5, max: 12, step: 0.5, unit: 'м/с', default: 4.5 });
  settings.define({
    key: 'player.runToggle',
    label: 'Бег переключается клавишей',
    description: 'Нажать Shift один раз, чтобы побежать, и ещё раз, чтобы снова пойти шагом',
    category: c,
    type: 'bool',
    default: false,
  });
  settings.define({ key: 'player.jumpHeight', label: 'Высота прыжка', category: c, type: 'range', min: 0.3, max: 1.5, step: 0.05, unit: 'м', default: 0.6 });
  settings.define({ key: 'player.sensitivity', label: 'Чувствительность мыши', category: c, type: 'range', min: 0.2, max: 3, step: 0.05, default: 1 });
  settings.define({ key: 'player.invertY', label: 'Инверсия взгляда по вертикали', category: c, type: 'bool', default: false });
  settings.define({
    key: 'player.touchSensitivity',
    label: 'Чувствительность пальца',
    description: 'Насколько быстро поворачивается взгляд, когда ведёте пальцем по экрану',
    category: c,
    type: 'range',
    min: 0.3,
    max: 3,
    step: 0.05,
    default: 1,
  });
  settings.define({ key: 'player.padSensitivity', label: 'Чувствительность геймпада', category: c, type: 'range', min: 0.3, max: 3, step: 0.05, default: 1 });
  settings.define({
    key: 'player.headBob',
    label: 'Покачивание головы при ходьбе',
    description: 'Ноль — камера не покачивается',
    category: c,
    type: 'range',
    min: 0,
    max: 2,
    step: 0.1,
    default: 1,
  });
  settings.define({ key: 'player.runFov', label: 'Шире обзор на бегу и в разгоне', category: c, type: 'bool', default: true });
  settings.define({ key: 'player.doubleTapFly', label: 'Двойной пробел — взлёт и посадка', category: c, type: 'bool', default: true });
  settings.define({
    key: 'player.flyCollide',
    label: 'Столкновения в полёте',
    description: 'Выключите, чтобы пролетать сквозь стены, крыши и землю',
    category: c,
    type: 'bool',
    default: true,
  });
  settings.define({
    key: 'player.flySmooth',
    label: 'Плавность полёта',
    description: 'Ноль — полёт сразу набирает и гасит скорость, больше — с инерцией',
    category: c,
    type: 'range',
    min: 0,
    max: 1,
    step: 0.05,
    default: 0.5,
  });
}

/**
 * Read a setting defensively (a stand-in settings object in tests may not know every key).
 * @param {{get: (key: string) => any}} settings @param {string} key @param {any} fallback
 */
export function setting(settings, key, fallback) {
  const v = settings && typeof settings.get === 'function' ? settings.get(key) : undefined;
  if (v === undefined || v === null) return fallback;
  if (typeof fallback === 'number') return Number.isFinite(Number(v)) ? Number(v) : fallback;
  if (typeof fallback === 'boolean') return !!v;
  return v;
}
