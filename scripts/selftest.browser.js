// Body of an async function (ctx, vw) that scripts/check.mjs runs inside the page (test city `_test`).
// It exercises the core services against the real browser: workers, scheduler, settings, input -> player,
// ground and collision contracts, teleports, shader extension stacking, the render override.
// Returns { passed: string[], failed: string[] }.

const passed = [];
const failed = [];
const check = (name, cond, detail) => {
  if (cond) passed.push(name);
  else failed.push(detail !== undefined ? `${name}: ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : name);
};
const { engine, player, input, workers, scheduler, settings, city, events, world } = ctx;
const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
// Simulation steps without drawing (fast); `draw` renders too.
const steps = (n) => {
  for (let i = 0; i < n; i++) engine.step(1 / 60, false);
};
const draw = (n) => {
  for (let i = 0; i < n; i++) engine.step(1 / 60);
};
engine.stop(); // drive the frames by hand from here on: deterministic

try {
  // ---- workers
  const ping = await workers.call('core.ping', { a: [1, 2, 3] });
  check('worker runs off the main thread', ping.worker === true && ping.echo.a.length === 3, ping);
  const noise = await workers.call('core.noise', { count: 1000, seed: 3 });
  check('worker returns typed arrays', noise.values instanceof Float32Array && noise.values.length === 1000);
  let err = null;
  try {
    await workers.call('core.fail', { message: 'expected failure' });
  } catch (e) {
    err = e;
  }
  check('worker errors reject with name and message', err && err.name === 'RangeError' && err.message === 'expected failure', String(err));
  err = null;
  try {
    await workers.call('nothing.here');
  } catch (e) {
    err = e;
  }
  check('unknown worker task rejects', err && /no module/.test(err.message), String(err));
  const ac = new AbortController();
  const many = [];
  for (let i = 0; i < 12; i++) many.push(workers.call('core.noise', { count: 200000, seed: i }, { signal: i === 11 ? ac.signal : undefined }).then(() => 'ok', (e) => e.name));
  ac.abort();
  const res = await Promise.all(many);
  check('worker abort rejects with AbortError', res[11] === 'AbortError' && res.slice(0, 11).every((x) => x === 'ok'), res);
  const bc = await workers.broadcast('core.ping', { hello: 1 });
  check('worker broadcast reaches every live worker', Array.isArray(bc) && bc.length === workers.stats().alive && bc.every((r) => r.worker), bc.length);
  check('worker pool is idle again', workers.pending === 0, workers.stats());

  // ---- scheduler
  const order = [];
  scheduler.add(() => order.push('low'), { priority: -1 });
  scheduler.add(() => order.push('high'), { priority: 5 });
  const gen = scheduler.run(function* () {
    order.push('g1');
    yield;
    order.push('g2');
    return 42;
  });
  scheduler.flush();
  check('scheduler honours priorities and generators', order.join(',') === 'high,g1,g2,low' && (await gen) === 42, order);

  // ---- settings
  settings.define({ key: 'selftest.value', label: 'Проверка', type: 'range', min: 0, max: 10, step: 1, default: 3, presets: { low: 1, high: 3 } });
  let seen = null;
  const offSet = settings.onChange('selftest.value', (v) => (seen = v));
  let busEvent = null;
  const offBus = events.on('settings:changed', (e) => (busEvent = e));
  settings.set('selftest.value', 99, { persist: false });
  check('settings clamp, notify and emit', settings.get('selftest.value') === 10 && seen === 10 && busEvent && busEvent.key === 'selftest.value', { v: settings.get('selftest.value'), seen });
  offSet();
  offBus();

  // ---- city maths
  const w = city.toWorld(city.origin.lat + 0.001, city.origin.lon + 0.002);
  const back = city.fromWorld(w.x, w.z);
  check('city project / unproject round trip', Math.abs(back.lat - city.origin.lat - 0.001) < 1e-9 && Math.abs(back.lon - city.origin.lon - 0.002) < 1e-9 && w.z < 0 && w.x > 0, w);
  check('city tile keys', city.tileKeyAt(10, -10) === '0_0' && city.tileKeyAt(-10, 10) === '-1_-1' && city.chunkKeyOf(-1, 3) === '-1_0');

  // ---- teleport
  let tp = null;
  const offTp = events.on('player:teleport', (e) => (tp = e));
  player.teleport({ x: 0, z: 60, yaw: 0, pitch: 0 });
  check('teleport on the ground', player.mode === 'walk' && player.position.y === 0 && tp && tp.snap === true, { y: player.position.y, tp });
  steps(2);

  // ---- walking: W moves north at walk speed
  const z0 = player.position.z;
  key('keydown', 'KeyW');
  steps(60);
  key('keyup', 'KeyW');
  const walked = z0 - player.position.z;
  const walkSpeed = settings.get('player.walkSpeed');
  check('W walks north at walk speed', walked > walkSpeed * 0.8 && walked < walkSpeed * 1.05 && Math.abs(player.position.x) < 1e-6, walked);
  steps(30);
  check('player stops when the key is released', player.speed < 0.05, player.speed);

  // ---- running
  const z1 = player.position.z;
  key('keydown', 'KeyW');
  key('keydown', 'ShiftLeft');
  steps(60);
  key('keyup', 'KeyW');
  key('keyup', 'ShiftLeft');
  steps(20);
  check('Shift runs', z1 - player.position.z > settings.get('player.runSpeed') * 0.8, z1 - player.position.z);

  // ---- jump
  player.teleport({ x: 0, z: 60 });
  steps(2);
  key('keydown', 'Space');
  steps(1);
  key('keyup', 'Space');
  let peak = 0;
  for (let i = 0; i < 60; i++) {
    steps(1);
    peak = Math.max(peak, player.position.y);
  }
  check('Space jumps and lands', peak > 0.5 && peak < 1.3 && player.position.y === 0 && player.grounded, { peak, y: player.position.y });

  // ---- kerb: walking east onto the pavement raises the feet by the kerb height
  player.teleport({ x: 5, z: 60, yaw: 90 });
  steps(2);
  key('keydown', 'KeyW');
  steps(120); // 2 m at 1.4 m/s (player.walkSpeed) after the start-up acceleration of src/player/motion.js
  check('steps up the kerb', Math.abs(player.position.y - 0.15) < 1e-6 && player.position.x > 7, { x: player.position.x, y: player.position.y });
  // ---- collision: keep walking east into the block; the wall is at x = 11
  steps(240);
  key('keyup', 'KeyW');
  check('walls stop the player', player.position.x > 10 && player.position.x <= 11 - player.radius + 1e-6, player.position.x);

  // ---- stairs and the 3 m block next to them
  player.teleport({ x: 22, z: 98, yaw: 90 });
  steps(2);
  key('keydown', 'KeyW');
  key('keydown', 'ShiftLeft');
  steps(150);
  key('keyup', 'KeyW');
  key('keyup', 'ShiftLeft');
  check('climbs stairs, blocked by a high ledge', Math.abs(player.position.y - (0.15 + 0.17 * 8)) < 1e-6 && player.position.x < 36, { x: player.position.x, y: player.position.y });

  // ---- a ledge between step height and head height is a wall even without a collision shape
  player.teleport({ x: 30, z: 107, yaw: 0 });
  steps(2);
  key('keydown', 'KeyW');
  steps(180); // 3 m at walking speed with the start-up acceleration, then pressing against the ledge
  check('a ledge too high to step on blocks', player.position.y === 0 && player.position.z > 104 && player.position.z < 104.2, { z: player.position.z, y: player.position.y });
  player.setLook(Math.PI / 4, 0); // north-east: slide east along the ledge
  const slideX = player.position.x;
  steps(60);
  key('keyup', 'KeyW');
  check('slides along the ledge', player.position.x > slideX + 0.5 && player.position.z > 104 && player.position.y === 0, { x: player.position.x, z: player.position.z, y: player.position.y });

  // ---- flight
  player.teleport({ x: 0, z: 60, yaw: 0, pitch: 0 });
  steps(2);
  key('keydown', 'KeyF');
  key('keyup', 'KeyF');
  steps(1); // the controller (src/player/controller.js) reads the key press in its next frame
  check('F toggles flight', player.mode === 'fly', player.mode);
  key('keydown', 'Space');
  steps(40);
  key('keyup', 'Space');
  check('Space climbs in flight', player.position.y > 5, player.position.y);
  const fs0 = player.flySpeed;
  engine.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -300, bubbles: true, cancelable: true }));
  steps(1);
  check('wheel changes the flight speed', player.flySpeed > fs0 * 1.5, { before: fs0, after: player.flySpeed });
  for (let i = 0; i < 80; i++) engine.canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -400, bubbles: true, cancelable: true }));
  steps(1);
  check('flight speed is capped', player.flySpeed === 3000, player.flySpeed); // FLY_MAX of src/player/motion.js
  key('keydown', 'KeyF');
  key('keyup', 'KeyF');
  steps(200);
  check('leaving flight falls back to the ground', player.mode === 'walk' && player.grounded && player.position.y === world.ground.heightAt(player.position.x, player.position.z), { y: player.position.y, grounded: player.grounded });

  // ---- mouse look without pointer lock: drag with the left button
  player.teleport({ x: 0, z: 60, yaw: 0, pitch: 0 });
  engine.canvas.dispatchEvent(new MouseEvent('mousedown', { button: 0, bubbles: true }));
  // a drag reports the held button (a move without it ends the drag: the mouseup was lost outside the page)
  document.dispatchEvent(new MouseEvent('mousemove', { movementX: 100, movementY: -50, buttons: 1, bubbles: true }));
  steps(1);
  window.dispatchEvent(new MouseEvent('mouseup', { button: 0, bubbles: true }));
  check('mouse drag turns the view', player.yaw > 0.1 && player.pitch > 0.05, { yaw: player.yaw, pitch: player.pitch });

  // ---- landmark teleport and flying poses
  check('landmark teleport', player.teleportToLandmark('column') && player.mode === 'fly' && player.position.y > 50, { mode: player.mode, y: player.position.y });
  check('unknown landmark is refused', player.teleportToLandmark('no-such-place') === false);
  player.teleport({ lat: city.origin.lat, lon: city.origin.lon, alt: 1.2 });
  check('low alt sets the eye height', player.mode === 'walk' && player.eyeHeight === 1.2);
  player.eyeHeight = 1.7;

  // ---- shader extensions stack on one material and share programs correctly
  const blocks = ctx.scene.getObjectByName('dev-blocks');
  const keyStr = blocks ? blocks.material.customProgramCacheKey() : '';
  check('material extensions stack', /vw-worldpos:.*dev-windows:.*dev-wet:/.test(keyStr), keyStr);
  const groundKey = ctx.scene.getObjectByName('dev-ground').material.customProgramCacheKey();
  check('different stacks have different program keys', groundKey !== keyStr && /dev-wet:/.test(groundKey), groundKey);

  // ---- render override: used when set, dropped when it keeps throwing
  let calls = 0;
  engine.setRenderOverride((dt, c) => {
    calls++;
    c.renderer.render(c.scene, c.camera);
  });
  draw(3);
  check('render override is called', calls === 3, calls);
  const origError = console.error;
  const origWarn = console.warn;
  console.error = () => {};
  console.warn = () => {};
  engine.setRenderOverride(() => {
    throw new Error('override failure (expected by the self-test)');
  });
  draw(4);
  console.error = origError;
  console.warn = origWarn;
  check('failing render override is removed', engine.renderOverride === null);
} catch (e) {
  failed.push('self-test crashed: ' + (e && e.stack ? e.stack : e));
}

// Leave the page in a sane state for the screenshot.
player.teleport({ x: 0, z: 60, yaw: 0, pitch: 0 });
engine.start();
return { passed, failed };
