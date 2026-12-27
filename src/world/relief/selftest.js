/**
 * Does this graphics card draw the hills rightly? Two answers:
 *
 * - `readback`: at every start of a city with relief, before any shader is patched. The card reckons the height of 4096 points with
 *   the GLSL of shader.js, the page compares them with field.js. Wrong or no answer: the city stays flat and says so.
 * - `showSelfTest` (`?relief=test`): the same for 65 536 points, then the picture itself. A steep place of this city is drawn twice
 *   with the city's own patched programs, once with true heights in every vertex (what the shear must equal) and once in the flat
 *   frame, from the ground, from the air and with a shadow map from another place; the pictures are compared pixel by pixel. The
 *   result stands on the screen with the name of the card and can be copied. This is the page to open on a real graphics card:
 *   `?city=msk&relief=test`.
 */
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, Color, DirectionalLight, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  NearestFilter, NoBlending, OrthographicCamera, PerspectiveCamera, Points, Scene, ShaderMaterial, WebGLRenderTarget,
} from 'three';
import { CELL, STEP, UNIT, cutSoup } from './field.js';
import { reliefGLSL } from './shader.js';
import { RELIEF_FIX, reliefMode } from '../relief.js';
import { skyUniforms } from '../../render/sky/patches.js';

/** Largest difference between card and page that is still right, metres (rounding of 32-bit coordinates 20 km out gives 1 mm). */
const RIGHT = 0.01;

function rng(seed) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const READ_VERTEX = /* glsl */ `
attribute vec2 aAt;
varying highp float vH;
void main() {
  vH = vwRelief(aAt);
  gl_Position = vec4(position, 1.0);
  gl_PointSize = 1.0;
}`;
// millimetres in three bytes: every card can write and read these
const READ_FRAGMENT = /* glsl */ `
varying highp float vH;
void main() {
  highp float mm = floor(vH * 1000.0 + 0.5);
  highp float hi = floor(mm / 65536.0);
  mm -= hi * 65536.0;
  highp float mid = floor(mm / 256.0);
  gl_FragColor = vec4(mm - mid * 256.0, mid, hi, 255.0) / 255.0;
}`;

/**
 * Ask the card for `side * side` heights all over the city, half of them in water mode, and compare.
 * @param {import('three').WebGLRenderer} renderer @param {import('../relief.js').Relief} relief filled, installed or not
 * @param {import('three').Texture} texture @param {number} [side]
 * @returns {{ok: boolean, n: number, max: number, mean: number, text: string, ms: number}} metres
 */
export function readback(renderer, relief, texture, side = 64) {
  const t0 = performance.now();
  const g = relief.grid;
  const out = { ok: false, n: side * side, max: Infinity, mean: Infinity, text: '', ms: 0 };
  const things = [];
  const before = renderer.getRenderTarget();
  try {
    const r = rng(7);
    const n = side * side;
    const pixels = new Uint8Array(4 * n);
    const target = new WebGLRenderTarget(side, side, { minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false });
    things.push(target);
    let sum = 0;
    out.max = 0;
    for (const water of [false, true]) {
      const at = new Float32Array(2 * n);
      const p = new Float32Array(3 * n);
      for (let k = 0; k < n; k++) {
        p[3 * k] = (2 * ((k % side) + 0.5)) / side - 1;
        p[3 * k + 1] = (2 * (Math.floor(k / side) + 0.5)) / side - 1;
        // a tenth of them on posts and lines, a few past the edge
        const line = k % 10 === 0;
        const x = g.e0 - 50 + r() * ((g.w - 1) * STEP + 100);
        const z = -g.n0 + 50 - r() * ((g.h - 1) * STEP + 100);
        at[2 * k] = line ? Math.round(x / STEP) * STEP : x;
        at[2 * k + 1] = line && k % 20 === 0 ? Math.round(z / STEP) * STEP : z;
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new BufferAttribute(p, 3));
      geometry.setAttribute('aAt', new BufferAttribute(at, 2));
      const material = new ShaderMaterial({
        uniforms: { uRelief: { value: texture }, uReliefK: { value: new Float32Array([0, RELIEF_FIX, UNIT, 2.6]) } },
        defines: water ? { VW_RELIEF_WATER: 1 } : {},
        vertexShader: reliefGLSL(g) + READ_VERTEX,
        fragmentShader: READ_FRAGMENT,
        blending: NoBlending,
        depthTest: false,
        depthWrite: false,
      });
      material.onBeforeCompile = () => {}; // its own uniforms, also when the city's are installed
      things.push(geometry, material);
      const points = new Points(geometry, material);
      points.frustumCulled = false;
      const scene = new Scene();
      scene.add(points);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, new OrthographicCamera());
      renderer.readRenderTargetPixels(target, 0, 0, side, side, pixels);
      for (let k = 0; k < n; k++) {
        const card = (pixels[4 * k] + 256 * pixels[4 * k + 1] + 65536 * pixels[4 * k + 2]) / 1000;
        const x = at[2 * k];
        const z = at[2 * k + 1];
        const page = water ? relief.h(x, z) - relief.drop(x, z) + 2.6 : relief.h(x, z);
        const d = pixels[4 * k + 3] === 255 ? Math.abs(card - page) : 9999;
        if (!(d <= out.max)) out.max = d;
        sum += d;
      }
    }
    out.mean = sum / (2 * n);
    out.ok = out.max <= RIGHT;
    out.text = `наибольшее расхождение ${(out.max * 1000).toFixed(1)} мм`;
  } catch (err) {
    out.text = String((err && err.message) || err).slice(0, 200);
  } finally {
    renderer.setRenderTarget(before);
    for (const t of things) t.dispose();
  }
  out.ms = performance.now() - t0;
  return out;
}

/* ------------------------------------------------------------------------------------------- the picture */

const W = 480;
const H = 270;

/** The steepest 250 m of the city that lie well inside the lattice: middle of the cell, world metres. */
function steepest(relief) {
  const t = relief.table;
  let best = -1;
  let at = null;
  for (let j = 2; j < t.rows - 2; j++) {
    for (let i = 2; i < t.cols - 2; i++) {
      const v = t.own[4 * (j * t.cols + i) + 1] - t.own[4 * (j * t.cols + i)];
      if (v > best) {
        best = v;
        at = [relief.grid.e0 + (i + 0.5) * CELL * STEP, -(relief.grid.n0 + (j + 0.5) * CELL * STEP)];
      }
    }
  }
  return { x: at[0], z: at[1], range: best };
}

/** The same place twice: `sheared` false = true heights over RELIEF_FIX in every vertex, true = the flat frame of the city. */
function place(relief, x0, z0, sheared) {
  const scene = new Scene();
  scene.background = new Color(0x9db4cc);
  const things = [];
  const lift = (x, z) => (sheared ? 0 : relief.h(x, z) - RELIEF_FIX);
  const mesh = (position, normal, material) => {
    const n = position.length / 3;
    const p = new Float32Array(position.length);
    for (let k = 0; k < n; k++) {
      p[3 * k] = position[3 * k] - x0;
      p[3 * k + 1] = position[3 * k + 1] + lift(position[3 * k], position[3 * k + 2]);
      p[3 * k + 2] = position[3 * k + 2] - z0;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(p, 3));
    g.setAttribute('normal', new BufferAttribute(Float32Array.from(normal), 3));
    const m = new Mesh(g, material);
    m.position.set(x0, 0, z0);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    things.push(g, material);
    return m;
  };
  /** Ground: follows the hill, its normals laid on the slope by the shader or here. */
  const lying = (quads, y, material) => {
    const soup = [];
    for (const [a, b, c, d] of quads) soup.push(a, y, b, a, y, d, c, y, d, a, y, b, c, y, d, c, y, b);
    const p = cutSoup(soup, 3, 0, 2, null);
    const normal = [];
    const s = [0, 0];
    for (let k = 0; k < p.length; k += 3) {
      if (sheared) normal.push(0, 1, 0);
      else {
        relief.grad(p[k], p[k + 2], s);
        const l = Math.hypot(s[0], 1, s[1]);
        normal.push(-s[0] / l, 1 / l, -s[1] / l);
      }
    }
    if (sheared) reliefMode(material, 'normal', relief);
    return mesh(p, normal, material);
  };
  const ground = [];
  for (let a = -240; a < 240; a += 60) for (let b = -240; b < 240; b += 60) ground.push([x0 + a, z0 + b, x0 + a + 60, z0 + b + 60]);
  lying(ground, 0, new MeshStandardMaterial({ color: 0x7f8a70, roughness: 0.95 })).castShadow = false;
  const street = lying([[x0 - 230, z0 - 4, x0 + 230, z0 + 4], [x0 + 40, z0 - 230, x0 + 48, z0 + 230]], 0, new MeshStandardMaterial({ color: 0x44464a, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
  street.renderOrder = 1;
  street.castShadow = false;

  // houses: level, so the flat frame has them bent beforehand
  const r = rng(11);
  const p = [];
  const n = [];
  for (let k = 0; k < 36; k++) {
    const x = x0 - 170 + 340 * r();
    const z = z0 - 170 + 340 * r();
    const w = 5 + 9 * r();
    const d = 5 + 9 * r();
    const h = 7 + 12 * r();
    if (Math.abs(z - z0) < 20 || Math.abs(x - x0 - 44) < 20) continue;
    let hi = -Infinity;
    let lo = Infinity;
    for (const [a, b] of [[-w, -d], [w, -d], [w, d], [-w, d]]) {
      hi = Math.max(hi, relief.h(x + a, z + b));
      lo = Math.min(lo, relief.h(x + a, z + b));
    }
    const at = (a, b, y) => {
      const X = x + a * w;
      const Z = z + b * d;
      p.push(X, hi - relief.h(X, Z) + (y ? h : lo - hi - 1), Z);
    };
    const face = (nx, ny, nz, c) => {
      for (const q of [0, 1, 2, 0, 2, 3]) {
        at(...c[q]);
        n.push(nx, ny, nz);
      }
    };
    face(0, 0, 1, [[-1, 1, 0], [1, 1, 0], [1, 1, 1], [-1, 1, 1]]);
    face(0, 0, -1, [[1, -1, 0], [-1, -1, 0], [-1, -1, 1], [1, -1, 1]]);
    face(1, 0, 0, [[1, 1, 0], [1, -1, 0], [1, -1, 1], [1, 1, 1]]);
    face(-1, 0, 0, [[-1, -1, 0], [-1, 1, 0], [-1, 1, 1], [-1, -1, 1]]);
    face(0, 1, 0, [[-1, 1, 1], [1, 1, 1], [1, -1, 1], [-1, -1, 1]]);
  }
  mesh(p, n, new MeshStandardMaterial({ color: 0xd8c39a, roughness: 0.8 }));

  // posts: instances that follow the ground, every vertex by the height under itself
  const post = new CylinderGeometry(0.35, 0.5, 7, 8).toNonIndexed();
  post.translate(0, 3.5, 0);
  const material = new MeshStandardMaterial({ color: 0x7a3f2c, roughness: 0.7 });
  const at = [];
  for (let k = 0; k < 120; k++) at.push([x0 - 120 + 240 * r(), z0 - 120 + 240 * r()]);
  if (sheared) {
    const m = new InstancedMesh(post, material, at.length);
    const mat = new Matrix4();
    at.forEach(([x, z], k) => m.setMatrixAt(k, mat.makeTranslation(x, 0, z)));
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    things.push(m, material, post);
  } else {
    const P = post.attributes.position;
    const N = post.attributes.normal;
    const q = [];
    const nn = [];
    for (const [x, z] of at) {
      for (let k = 0; k < P.count; k++) {
        q.push(x + P.getX(k), P.getY(k), z + P.getZ(k));
        nn.push(N.getX(k), N.getY(k), N.getZ(k));
      }
    }
    mesh(q, nn, material);
    post.dispose();
  }

  const sun = new DirectionalLight(0xfff2dd, 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -130, right: 130, top: 130, bottom: -130, near: 1, far: 900 });
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.3;
  sun.shadow.autoUpdate = false;
  scene.add(sun, sun.target, new HemisphereLight(0xbcd2ee, 0x6b6a5c, 1.1));
  things.push(sun);
  return { scene, sun, dispose: () => things.forEach((t) => t.dispose()) };
}

/** Views: metres from the middle, height over the ground, yaw and pitch in degrees, and whether the shadow map is drawn anew. */
const VIEWS = [
  { name: 'с земли', at: [-60, -50], y: 1.7, yaw: 130, pitch: -3, fresh: true },
  { name: 'та же карта теней, другое место', at: [55, 70], y: 1.7, yaw: 320, pitch: 2, fresh: false },
  { name: 'с воздуха', at: [-90, 80], y: 70, yaw: 45, pitch: -32, fresh: false },
];

/**
 * Draw the steepest place of the city in both ways and compare.
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {{views: {name: string, mean: number, off: number, a: Uint8Array, b: Uint8Array}[], range: number, ok: boolean}} `mean` difference of
 *   255, `off` share of pixels off by more than 8
 */
export function comparePictures(ctx) {
  const { renderer } = ctx;
  const relief = ctx.world.relief;
  const at = steepest(relief);
  const target = new WebGLRenderTarget(W, H);
  const truth = place(relief, at.x, at.z, false);
  const flat = place(relief, at.x, at.z, true);
  relief.scenes.add(flat.scene);
  const camera = new PerspectiveCamera(60, W / H, 0.2, 3000);
  camera.rotation.order = 'YXZ';
  const before = renderer.getRenderTarget();
  const sky = skyUniforms.uVwSkyBox.value;
  const strength = sky[3];
  const shadows = renderer.shadowMap.enabled;
  sky[3] = 0; // the houses of the real city stand elsewhere
  renderer.shadowMap.enabled = true;
  const views = [];
  try {
    for (const v of VIEWS) {
      const x = at.x + v.at[0];
      const z = at.z + v.at[1];
      const shot = (what, lift) => {
        camera.position.set(x, v.y + lift, z);
        camera.rotation.set((v.pitch * Math.PI) / 180, (-v.yaw * Math.PI) / 180, 0);
        camera.updateMatrixWorld();
        if (v.fresh) {
          const y = relief.h(x, z) - RELIEF_FIX;
          what.sun.target.position.set(x, y, z);
          what.sun.position.set(x + 220, y + 230, z + 140);
          what.sun.target.updateMatrixWorld();
          what.sun.updateMatrixWorld();
          what.sun.shadow.needsUpdate = true;
        }
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(what.scene, camera);
        const px = new Uint8Array(4 * W * H);
        renderer.readRenderTargetPixels(target, 0, 0, W, H, px);
        return px;
      };
      const a = shot(truth, relief.h(x, z) - RELIEF_FIX);
      const b = shot(flat, 0);
      let sum = 0;
      let off = 0;
      for (let k = 0; k < a.length; k += 4) {
        const d = Math.max(Math.abs(a[k] - b[k]), Math.abs(a[k + 1] - b[k + 1]), Math.abs(a[k + 2] - b[k + 2]));
        sum += d;
        if (d > 8) off++;
      }
      views.push({ name: v.name, mean: sum / (W * H), off: off / (W * H), a, b });
    }
  } finally {
    sky[3] = strength;
    renderer.shadowMap.enabled = shadows;
    renderer.setRenderTarget(before);
    relief.scenes.delete(flat.scene);
    truth.dispose();
    flat.dispose();
    target.dispose();
  }
  return { views, range: at.range, ok: views.every((v) => v.off < 0.002 && v.mean < 0.1) };
}

/**
 * Programs of the running city that read the relief, and materials whose program reads it but got no uniform (nothing of theirs would
 * be drawn).
 */
export function auditMaterials(ctx) {
  const missing = new Set();
  let lifted = 0;
  let flat = 0;
  const seen = new Set();
  const look = (m, owner) => {
    if (!m || seen.has(m)) return;
    seen.add(m);
    const p = ctx.renderer.properties.get(m);
    if (!p.currentProgram) return;
    const uses = !!p.currentProgram.getUniforms().map.uRelief;
    if (uses) lifted++;
    else flat++;
    if (uses && !(p.uniforms && p.uniforms.uRelief)) missing.add(m.name || owner.name || m.type);
  };
  ctx.scene.traverse((o) => {
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) look(m, o);
    look(o.customDepthMaterial, o);
  });
  return { lifted, flat, missing: [...missing] };
}

/** Everything the page can find out, as data. */
export function selfTest(ctx) {
  const relief = ctx.world.relief;
  const gl = ctx.renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const heights = readback(ctx.renderer, relief, relief.texture, 256);
  const pictures = comparePictures(ctx);
  const materials = auditMaterials(ctx);
  const error = gl.getError();
  return {
    ok: heights.ok && pictures.ok && !materials.missing.length && !error,
    heights,
    pictures,
    materials,
    error,
    card: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
    units: [gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS), gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS), gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS)],
  };
}

/* -------------------------------------------------------------------------------------------- the screen */

const BOX = 'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);max-width:min(94vw,820px);max-height:92vh;overflow:auto;z-index:60;padding:18px 22px;border-radius:12px;background:rgba(16,19,24,.94);color:#eef1f5;font:15px/1.45 system-ui,sans-serif;pointer-events:auto;user-select:text';

function el(tag, style, text) {
  const e = document.createElement(tag);
  if (style) e.style.cssText = style;
  if (text) e.textContent = text;
  return e;
}

/** Say on the screen that the hills are off. */
export function showProblem(ctx, text) {
  const note = el('div', 'position:absolute;left:12px;bottom:12px;max-width:min(90vw,520px);z-index:55;padding:10px 14px;border-radius:8px;background:rgba(80,28,20,.92);color:#fff;font:14px/1.4 system-ui,sans-serif;pointer-events:auto;cursor:pointer', `${text} Нажмите, чтобы закрыть.`);
  note.addEventListener('click', () => note.remove());
  ((ctx.ui && ctx.ui.root) || document.body).appendChild(note);
}

function picture(px, scale) {
  const c = el('canvas', 'width:100%;border-radius:4px;display:block');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = 4 * (y * W + x);
      const k = 4 * ((H - 1 - y) * W + x);
      // the target holds linear light
      for (let q = 0; q < 3; q++) img.data[o + q] = scale ? Math.min(255, px[k + q] * scale) : 255 * Math.pow(px[k + q] / 255, 1 / 2.2);
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Run the self-test and show what came out. The result stays at `ctx.world.relief.report`. */
export function showSelfTest(ctx) {
  const t = selfTest(ctx);
  ctx.world.relief.report = t;
  const pct = (v) => `${(100 * v).toFixed(3)} %`;
  const materials = (m) => `Материалы города: ${m.lifted} на рельефе, ${m.flat} без него${m.missing.length ? `; БЕЗ ДАННЫХ: ${m.missing.join(', ')}` : ''}`;
  const lines = [
    `Видеокарта: ${t.card}`,
    `Высоты на видеокарте: ${t.heights.ok ? 'верно' : 'НЕВЕРНО'}, ${t.heights.text} на ${2 * t.heights.n} точках`,
    ...t.pictures.views.map((v) => `Картинка на склоне, ${v.name}: ${v.off < 0.002 && v.mean < 0.1 ? 'совпадает' : 'НЕ СОВПАДАЕТ'} (среднее отличие ${v.mean.toFixed(4)} из 255, заметно другие ${pct(v.off)} точек)`),
    materials(t.materials),
    `Блоки текстур: ${t.units.join(' / ')}; ошибок WebGL: ${t.error || 'нет'}`,
  ];
  const box = el('div', BOX);
  const head = el('div', 'font-size:19px;font-weight:600;margin-bottom:8px', t.ok ? 'Проверка рельефа пройдена' : 'Проверка рельефа не пройдена');
  box.append(head);
  const text = el('pre', 'white-space:pre-wrap;font:13px/1.5 ui-monospace,monospace;margin:0 0 12px', lines.join('\n'));
  box.append(text);
  const grid = el('div', 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px');
  for (const v of t.pictures.views) {
    const d = new Uint8Array(v.a.length);
    for (let k = 0; k < d.length; k++) d[k] = Math.abs(v.a[k] - v.b[k]);
    for (const [name, c] of [['эталон: высоты в вершинах', picture(v.a)], ['как рисует город', picture(v.b)], ['разница × 16', picture(d, 16)]]) {
      const cell = el('div');
      cell.append(c, el('div', 'opacity:.75;margin-top:2px', name));
      grid.append(cell);
    }
  }
  const row = el('div', 'display:flex;gap:10px;margin-bottom:14px;align-items:center');
  const button = (label, fn) => {
    const b = el('button', 'padding:7px 14px;border:0;border-radius:7px;background:#3b6fb5;color:#fff;font:inherit;cursor:pointer', label);
    b.type = 'button';
    b.addEventListener('click', fn);
    row.append(b);
    return b;
  };
  const fps = el('span', 'opacity:.8');
  // the city goes on loading behind the panel: its materials are counted again
  const tick = setInterval(() => {
    fps.textContent = `Кадров в секунду: ${Math.round(ctx.engine.stats.fps)}`;
    t.materials = auditMaterials(ctx);
    t.error = t.error || ctx.renderer.getContext().getError();
    if (t.materials.missing.length || t.error) {
      t.ok = false;
      head.textContent = 'Проверка рельефа не пройдена';
    }
    lines[lines.length - 2] = materials(t.materials);
    lines[lines.length - 1] = lines[lines.length - 1].replace(/ошибок WebGL: .*/, `ошибок WebGL: ${t.error || 'нет'}`);
    const now = lines.join('\n');
    if (text.textContent !== now) text.textContent = now; // a selection by hand stays while nothing changes
  }, 1500);
  const copy = button('Скопировать результат', () => {
    navigator.clipboard.writeText([t.ok ? 'ПРОЙДЕНА' : 'НЕ ПРОЙДЕНА', ...lines, fps.textContent].join('\n')).then(() => (copy.textContent = 'Скопировано'), () => (copy.textContent = 'Выделите текст вручную'));
  });
  button('Закрыть', () => {
    clearInterval(tick);
    box.remove();
  });
  row.append(fps);
  box.append(row, grid); // the buttons stay in sight on a low screen
  ((ctx.ui && ctx.ui.root) || document.body).appendChild(box);
  return t;
}
