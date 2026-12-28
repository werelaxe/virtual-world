/**
 * The gait studio (page of scripts/people/gait.mjs): one walker of the real figure shader on a marked floor (squares of 25 cm, every metre a dark line),
 * under the light of a June noon. `strip` walks him through one cycle and draws the frames side by side from the side, the front and a three-quarter
 * view, the camera going along (the floor passes under him: a foot that slides is a foot that leaves its mark); `scene` plays a short script (a start
 * and a stop, a turn, a change of pace, a step aside, standing) before a camera that stays where it is.
 *
 * The walker is moved the way the crowd moves its people (crowd.js: 1.1 m/s² up, 3.2 down, the body turns 4 rad/s), and his feet are planned by the
 * same code (src/sim/people/gait.js `Steps`), so what is seen here is what walks in the city.
 */
import * as THREE from 'three';

// (?src=/.shots/p2-gait/before-src/src: another tree of the sources, for numbers "before")
const SRC = new URLSearchParams(location.search).get('src') || '/src';
const imp = (f) => import(/* @vite-ignore */ SRC + f);
const [{ PeopleRenderer }, { shapeTable }, { clothSheet }, look, { FEAT }, { Rng, seedFrom }] = await Promise.all(['/sim/people/render.js', '/sim/people/shapes.js', '/sim/people/cloth.js', '/sim/people/look.js', '/sim/people/model.js', '/core/rng.js'].map(imp));
const { STRIDE, LAYOUT: L, makeLook, createLookInfo, strideOf } = look;
/** The planner of the steps, when the tree has it (the pictures "before" were taken without). */
const gait = await imp('/sim/people/gait.js').catch(() => null);
const D = Math.PI / 180;

const canvas = document.getElementById('c');
const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
r.toneMapping = THREE.NeutralToneMapping;
r.toneMappingExposure = 1;
r.shadowMap.enabled = true;
r.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fb4c8);
// (the numbers of the city's June noon, read from the real scene by the people studio of the wave before)
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI);
hemi.color.setRGB(0.243, 0.266, 0.319);
hemi.groundColor.setRGB(0.239, 0.214, 0.194);
const sun = new THREE.DirectionalLight(0xffffff, 3.587);
sun.color.setRGB(1, 0.926, 0.811);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.01;
scene.add(hemi, sun, sun.target);

const TILE = 0.25;
const gt = document.createElement('canvas');
gt.width = gt.height = 256;
{
  const g = gt.getContext('2d');
  g.fillStyle = '#a9a196';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#7d766d';
  g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * 64, 0);
    g.lineTo(i * 64, 256);
    g.moveTo(0, i * 64);
    g.lineTo(256, i * 64);
    g.stroke();
  }
  g.strokeStyle = '#3d3934';
  g.lineWidth = 5;
  g.strokeRect(0, 0, 256, 256);
}
const tex = new THREE.CanvasTexture(gt);
tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
tex.repeat.set(60, 60);
tex.colorSpace = THREE.SRGBColorSpace;
tex.anisotropy = 8;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60 * 4 * TILE, 60 * 4 * TILE).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: tex }));
floor.receiveShadow = true;
scene.add(floor);
// the hump of a bridge or a ramp: a tilted floor for the scenes that ask for one
const ramp = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), floor.material);
ramp.receiveShadow = true;
ramp.visible = false;
scene.add(ramp);

const uTime = { value: 0.5 };
const P = new PeopleRenderer(scene, { uTime }, 16);
P.setTables({ shapes: shapeTable(), cloth: clothSheet() });
P.setCastShadows(true);
const info = createLookInfo();

/** A person for the studio: `seed` chooses who; trousers and free arms unless asked otherwise, so that the legs and the swing are seen. */
function dress(e, rec) {
  let seed = e.seed ?? 1;
  for (let k = 0; k < 40; k++) {
    const rng = new Rng(seedFrom('gait', seed));
    makeLook(rng, e.kind ?? 0, { temp: e.temp ?? 21, rain: e.rain || 0, snow: 0, sun: 1, school: true }, rec, 0, info);
    if (e.any || ((rec[L.FLAGS] & FEAT.SKIRT) === 0 && rec[L.COAT] === 0 && (e.female === undefined || rec[L.FEM] > 0.5 === !!e.female))) break;
    seed += 1000;
  }
  rec[L.ARMS] = e.arms ?? 0;
  if (e.set) for (const [k, v] of Object.entries(e.set)) rec[L[k]] = v;
  return { speed: info.speed, h: rec[L.H], seed: rec[L.SEED] };
}

/** One walker, moved as the crowd moves its people. */
class Walker {
  constructor(e) {
    this.rec = new Float32Array(STRIDE);
    Object.assign(this, dress(e, this.rec));
    this.e = e;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.yaw = e.yaw ?? 0;
    this.v = 0;
    this.phase = e.phase ?? 0;
    this.t = 0;
    this.slope = 0;
    this.steps = gait && gait.Steps ? new gait.Steps(1) : null;
    if (this.steps) this.steps.reset(0);
  }

  /** dt seconds on: towards the speed `goal` and the heading `head` (radians, as the yaw counts), drifting `side` m/s to the right. */
  step(dt, goal, head = this.yaw, side = 0) {
    const v0 = this.v;
    this.v = goal > v0 ? Math.min(goal, v0 + 1.1 * dt) : Math.max(goal, v0 - 3.2 * dt);
    let d = head - this.yaw;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    // (crowd.js TURN_WALK, TURN_STAND; before 2026-12-27 a body turned at 4 rad/s)
    const rate = dt * (!this.steps || d > 1.6 || d < -1.6 ? 4 : goal > 0 ? 2.2 : 1.8);
    this.yaw += d > rate ? rate : d < -rate ? -rate : d;
    // (crowd.js: the place follows the lane, which here runs along the heading asked for; the body turns after it)
    const hx = -Math.sin(head);
    const hz = -Math.cos(head);
    const x0 = this.x;
    const z0 = this.z;
    this.x += (hx * this.v - hz * side) * dt;
    this.z += (hz * this.v + hx * side) * dt;
    this.y = this.slope * (this.x * -Math.sin(this.e.yaw ?? 0) + this.z * -Math.cos(this.e.yaw ?? 0));
    if (this.steps) this.phase = this.steps.advance(0, this.phase, dt, this.x, this.y, this.z, this.yaw, this.rec, 0, (this.x - x0) / dt, (this.z - z0) / dt);
    else if (this.v > 0.01) this.phase = (this.phase + (dt * this.v) / strideOf(this.h, this.v, this.seed, this.rec[L.OLD], this.rec[L.CHILD])) % 1;
    this.t += dt;
  }

  write(out, o) {
    out.set(this.rec, o);
    out[o + L.X] = this.x;
    out[o + L.Y] = this.y;
    out[o + L.Z] = this.z;
    out[o + L.YAW] = this.yaw;
    out[o + L.PHASE] = this.phase;
    out[o + L.SPEED] = this.v;
    if (this.steps) this.steps.write(0, out, o, this.x, this.y, this.z, this.yaw);
  }
}

function light(cx, cy, cz, az, w) {
  const a = az * D;
  const el = 50 * D;
  sun.position.set(cx + Math.sin(a) * Math.cos(el) * 9, cy + Math.sin(el) * 9, cz - Math.cos(a) * Math.cos(el) * 9);
  sun.target.position.set(cx, cy, cz);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -w;
  sc.right = sc.top = w;
  sc.near = 1;
  sc.far = 20;
  sc.updateProjectionMatrix();
}

function draw(walker, lod, cam, vx, vy, vw, vh) {
  for (const l of P.lods) l.count = 0;
  const ld = P.lods[lod];
  walker.write(ld.data, 0);
  ld.count = 1;
  P.shadows.count = 0;
  P.umbrellas.count = 0;
  P.commit();
  uTime.value = walker.t;
  r.setViewport(vx, vy, vw, vh);
  r.setScissor(vx, vy, vw, vh);
  r.render(scene, cam);
}

/** The camera `az` degrees round a point (0 = before the face of one who walks north, 90 = at his left side), `d` away, looking at height `y`. */
function camera(cx, cz, az, d, y, up, fov, aspect, cy = 0) {
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.05, 200);
  const a = az * D;
  cam.position.set(cx + Math.sin(a) * d, cy + y + up, cz - Math.cos(a) * d);
  cam.lookAt(cx, cy + y, cz);
  return cam;
}

const VIEWS = { side: [90, 5.2, 0.86, 0.1, 21], front: [0, 5.6, 0.86, 0.25, 20], quarter: [38, 5.4, 0.86, 0.9, 20], feet: [90, 2.6, 0.2, 0.12, 22] };

/**
 * One cycle of a steady walk as `n` frames a view, `cols` to a row: the views one under the other.
 * @param {{p: Object, speed: number, n?: number, cols?: number, w?: number, h?: number, lod?: number, views?: string[], slope?: number}} o
 * @returns {{stride: number, cadence: number, height: number, cols: number, rows: number, frames: number, w: number, h: number, views: number}}
 */
window.strip = (o) => {
  const { n = 20, cols = 10, w = 220, h = 330, lod = 0, views = ['side', 'front', 'quarter'] } = o;
  const per = Math.ceil(n / cols);
  const rows = per * views.length;
  r.setPixelRatio(1);
  r.setSize(w * cols, h * rows, true);
  r.setScissorTest(true);
  const W = new Walker(o.p);
  W.slope = o.slope || 0;
  floor.visible = !W.slope;
  ramp.visible = !!W.slope;
  if (W.slope) ramp.rotation.set(Math.atan(W.slope), 0, 0);
  const v = o.speed;
  const dt = 1 / 240;
  // into the steady walk: three seconds and on to the next left heel strike
  let turns = 0;
  let last = W.phase;
  for (let k = 0; k < 240 * 12 && turns < 4; k++) {
    W.step(dt, v);
    if (W.phase < last) turns++;
    last = W.phase;
  }
  const x0 = W.x;
  const z0 = W.z;
  const t0 = W.t;
  let f = 0;
  let guard = 0;
  const shot = () => {
    views.forEach((name, vi) => {
      const [az, d, y, up, fov] = VIEWS[name];
      const cam = camera(W.x, W.z, az, d, y, up, fov, w / h, W.y);
      light(W.x, W.y + 1, W.z, 215, 1.6);
      const row = vi * per + Math.floor(f / cols);
      draw(W, lod, cam, (f % cols) * w, (rows - 1 - row) * h, w, h);
    });
    f++;
  };
  shot();
  let acc = 0;
  let prev = W.phase;
  while (f < n && guard++ < 240 * 20) {
    W.step(dt, v);
    let dp = W.phase - prev;
    if (dp < 0) dp += 1;
    acc += dp;
    prev = W.phase;
    if (acc >= f / n) shot();
  }
  while (acc < 1 && guard++ < 240 * 40) {
    W.step(dt, v);
    let dp = W.phase - prev;
    if (dp < 0) dp += 1;
    acc += dp;
    prev = W.phase;
  }
  const stride = Math.hypot(W.x - x0, W.z - z0);
  const T = W.t - t0;
  return { stride, cadence: 120 / T, period: T, height: W.h, cols, rows, per, frames: n, w, h, views: views.length, planned: !!W.steps };
};

/** The scripts: what the crowd asks of a walker over the seconds. Each returns [speed, heading, drift to the right]. */
const SCRIPTS = {
  // stands, sets off, walks, stops, stands
  startstop: { T: 7.2, follow: true, at: [0, 0.8, 0], d: 5.6, az: 62, up: 0.5, fov: 24, f: (t) => [t < 0.6 || t > 4.6 ? 0 : 1.3, 0, 0] },
  // a corner of a pavement: a quarter turn to the right over a second
  turn: { T: 5.4, follow: true, at: [0, 0.8, 0], d: 5.6, az: 150, up: 1.7, fov: 24, v0: 1.3, f: (t) => [1.3, -(Math.PI / 2) * Math.min(1, Math.max(0, (t - 1.2) / 1.0)), 0] },
  // from a stroll to a hurry and back
  pace: { T: 7.5, follow: true, at: [0, 0.8, 0], d: 5.6, az: 75, up: 0.5, fov: 24, v0: 0.8, f: (t) => [t < 1.5 ? 0.8 : t < 4.6 ? 1.8 : 0.8, 0, 0] },
  // round somebody who stands in the way: 0.6 m to the right and back
  aside: { T: 6.2, follow: true, at: [0, 0.8, 0], d: 5.6, az: 165, up: 2.0, fov: 24, v0: 1.3, f: (t) => [1.3, 0, t > 1.2 && t < 2.4 ? 0.5 : t > 3.4 && t < 4.6 ? -0.5 : 0] },
  // standing: the weight goes from leg to leg, a small step now and then
  stand: { T: 9, at: [0, 0.75, 0], d: 4.6, az: 28, fov: 26, f: () => [0, 0, 0] },
  // on the spot to the left by 120 degrees, as one who turns to a shop window
  spot: { T: 4.5, at: [0, 0.6, 0], d: 5.2, az: 30, up: 1.2, fov: 26, f: (t) => [0, t > 0.8 ? (2 * Math.PI) / 3 : 0, 0] },
  // up the hump of a bridge (8 in a hundred) and on
  hump: { T: 6, follow: true, at: [0, 0.8, 0], d: 5.6, az: 85, up: 0.4, fov: 24, v0: 1.2, slope: 0.08, f: () => [1.2, 0, 0] },
};

/**
 * A script before a camera that stands still, or (`follow`) goes along with the walker without turning: `n` frames, `cols` to a row.
 * @param {{p: Object, name: string, n?: number, cols?: number, w?: number, h?: number, lod?: number}} o
 */
window.scene = (o) => {
  const S = SCRIPTS[o.name];
  const { n = 32, cols = 8, w = 440, h = 300, lod = 0 } = o;
  const rows = Math.ceil(n / cols);
  r.setPixelRatio(1);
  r.setSize(w * cols, h * rows, true);
  r.setScissorTest(true);
  const W = new Walker(o.p);
  W.slope = S.slope || 0;
  floor.visible = !W.slope;
  ramp.visible = !!W.slope;
  if (W.slope) ramp.rotation.set(Math.atan(W.slope), 0, 0);
  const dt = 1 / 240;
  if (S.v0) {
    // already walking when the picture begins
    for (let k = 0; k < 240 * 4; k++) W.step(dt, S.v0);
  }
  // (the picture begins where he is now)
  const ox = W.x;
  const oy = W.y;
  const oz = W.z;
  const t0 = W.t;
  const camAt = (x, y, z) => camera(x + S.at[0], z + S.at[2], S.az, S.d, S.at[1], S.up ?? 1.5, S.fov, w / h, y + (W.slope && !S.follow ? S.at[2] * -W.slope : 0));
  let cam = camAt(ox, oy, oz);
  const track = [];
  for (let f = 0; f < n; f++) {
    const t1 = t0 + (f / (n - 1)) * S.T;
    while (W.t < t1 - 1e-9) {
      const [v, head, side] = S.f(W.t - t0);
      W.step(dt, v, head, side);
    }
    if (S.follow) cam = camAt(W.x, W.y, W.z);
    light((S.follow ? W.x : ox) + S.at[0], (S.follow ? W.y : oy) + 1, (S.follow ? W.z : oz) + S.at[2], 215, 5.5);
    draw(W, lod, cam, (f % cols) * w, (rows - 1 - Math.floor(f / cols)) * h, w, h);
    track.push([+(W.t - t0).toFixed(3), +(W.x - ox).toFixed(3), +(W.z - oz).toFixed(3), +W.v.toFixed(3), +W.phase.toFixed(3)]);
  }
  return { cols, rows, frames: n, w, h, seconds: S.T, planned: !!W.steps, track };
};

window.SCRIPTS = Object.keys(SCRIPTS);

/** The vertex attributes each figure program uses (a program may use 16). */
window.attribs = () => r.info.programs.map((p) => ({ n: Object.keys(p.getAttributes()).length, a: Object.keys(p.getAttributes()).join(' ') }));

/**
 * How long the vertex shader of a level takes: `n` walkers of level `lod` in a picture of 48 x 48 pixels (so that nothing but the vertices
 * costs), `frames` times; the median of the milliseconds a frame. The renderer of this machine computes shaders on the processor, so the
 * number compares one shader with another.
 * @param {{p: Object, lod: number, n?: number, frames?: number, speed?: number, planned?: boolean}} o
 */
window.bench = (o) => {
  const { lod, n = 150, frames = 9, speed = 1.3, planned = true } = o;
  r.setPixelRatio(1);
  r.setSize(48, 48, true);
  r.setScissorTest(false);
  r.setViewport(0, 0, 48, 48);
  const shadows = r.shadowMap.enabled;
  r.shadowMap.enabled = false;
  const W = new Walker(o.p);
  if (!planned) W.steps = null;
  for (let k = 0; k < 600; k++) W.step(1 / 120, speed);
  const l = P.lods[lod];
  l.reserve(n);
  for (const q of P.lods) q.count = 0;
  for (let k = 0; k < n; k++) {
    const p = k * STRIDE;
    W.write(l.data, p);
    l.data[p + L.X] = (k % 15) * 0.8 - 5.6;
    l.data[p + L.Z] = -Math.floor(k / 15) * 0.8;
    l.data[p + L.PHASE] = (W.phase + k * 0.071) % 1;
  }
  l.count = n;
  P.shadows.count = 0;
  P.umbrellas.count = 0;
  P.commit();
  const cam = camera(0, -4, 0, 30, 0.9, 6, 30, 1);
  const gl = r.getContext();
  const px = new Uint8Array(4);
  const ms = [];
  for (let k = 0; k < frames + 2; k++) {
    const t0 = performance.now();
    r.render(scene, cam);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (k >= 2) ms.push(performance.now() - t0);
  }
  r.shadowMap.enabled = shadows;
  ms.sort((a, b) => a - b);
  return { lod, n, planned: planned && !!gait, ms: ms[ms.length >> 1], min: ms[0], triangles: r.info.render.triangles };
};
window.studioReady = true;
