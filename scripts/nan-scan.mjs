#!/usr/bin/env node
/**
 * NaN / Inf scan of a pose: finds the pixels that would black out the frame through the bloom.
 *
 *   node scripts/nan-scan.mjs --look=3,0 --time=13 --day=172 --quality=high
 *   node scripts/nan-scan.mjs --look=3,0 --time=13 --strict-math --objects --out=.shots/me/strict.png
 *
 * One NaN or infinite pixel in the HDR frame is enough: the bloom's mip chain averages it into every level and
 * the lowest level paints it over a quarter of the screen (a black rectangle). src/render/post.js sanitizes the
 * frame before the bloom; this scan checks both the cause and the guard:
 *
 * 0. `geometry`: meshes of the scene with non-finite positions, normals or instance matrices, zero normals on lit
 *    materials (normalize(0) = NaN) and lit meshes without a normal attribute (it reads as zero);
 * 1. `scene`: the scene drawn into a float render target (no post-processing), counting pixels with a NaN or an
 *    infinite channel, and values above 65504 (they become infinite in the half-float frame of the post chain);
 *    `columns` = bad pixels per tenth of the width, `box` = their bounding box in per cent of the frame.
 * 2. `post` (when the post chain is on): one frame through the real chain; `bloomInput` = bad pixels in the
 *    buffer the bloom reads (must be 0 whatever the scene holds), `bloomMap` = in the bloom result, `black` = share
 *    of pure black pixels on the canvas and their box (a black rectangle shows here).
 * 3. `--objects`: the scene drawn again with one top-level object at a time (lights stay on), then into the
 *    children of every culprit, to name the objects (and their materials) that produce the bad pixels.
 *
 * `--strict-math` emulates GPUs that compile shaders with fast math (Metal on macOS, ANGLE on D3D), which
 * SwiftShader does not: every `pow(x, y)` with x < 0 (or x = 0, y <= 0), `acos`/`asin` outside [-1, 1],
 * `sqrt`/`log`/`log2` of a negative and `normalize` of a zero vector returns NaN, and `isnan()`/`isinf()` are
 * folded to false. A pose that is clean here is clean on those GPUs as far as these operations go.
 *
 * All the options of scripts/shot.mjs that choose the pose and the systems work here (`--pos --look --at --time
 * --day --quality --systems --size --param --wait --timeout --dist`); `--out` saves the canvas after the scan.
 * Prints the result as JSON; exit code 0 = no bad pixel reaches the bloom (and with `--clean`, none in the scene
 * either), 4 = bad pixels found, 1 = the page failed.
 */
import path from 'node:path';
import { ROOT, parseArgs, startServer, launchBrowser, buildUrl, runPose, reportProblems } from './lib.mjs';

/* ------------------------------------------------------------------------------- page side (stringified) */

/** Init script for `--strict-math`: rewrites every GLSL ES 3.00 shader before it is compiled. */
function strictMathInit() {
  const HELPERS = `
highp float vwNaN_() { return uintBitsToFloat(0x7fc00000u); }
highp float vwPow_(highp float x, highp float y) { return (x < 0.0 || (x == 0.0 && y <= 0.0)) ? vwNaN_() : pow(x, y); }
highp vec2 vwPow_(highp vec2 x, highp vec2 y) { return vec2(vwPow_(x.x, y.x), vwPow_(x.y, y.y)); }
highp vec3 vwPow_(highp vec3 x, highp vec3 y) { return vec3(vwPow_(x.x, y.x), vwPow_(x.y, y.y), vwPow_(x.z, y.z)); }
highp vec4 vwPow_(highp vec4 x, highp vec4 y) { return vec4(vwPow_(x.xy, y.xy), vwPow_(x.zw, y.zw)); }
highp float vwAcos_(highp float x) { return abs(x) > 1.0 ? vwNaN_() : acos(x); }
highp vec2 vwAcos_(highp vec2 x) { return vec2(vwAcos_(x.x), vwAcos_(x.y)); }
highp vec3 vwAcos_(highp vec3 x) { return vec3(vwAcos_(x.x), vwAcos_(x.y), vwAcos_(x.z)); }
highp vec4 vwAcos_(highp vec4 x) { return vec4(vwAcos_(x.xy), vwAcos_(x.zw)); }
highp float vwAsin_(highp float x) { return abs(x) > 1.0 ? vwNaN_() : asin(x); }
highp vec2 vwAsin_(highp vec2 x) { return vec2(vwAsin_(x.x), vwAsin_(x.y)); }
highp vec3 vwAsin_(highp vec3 x) { return vec3(vwAsin_(x.x), vwAsin_(x.y), vwAsin_(x.z)); }
highp vec4 vwAsin_(highp vec4 x) { return vec4(vwAsin_(x.xy), vwAsin_(x.zw)); }
highp float vwSqrt_(highp float x) { return x < 0.0 ? vwNaN_() : sqrt(x); }
highp vec2 vwSqrt_(highp vec2 x) { return vec2(vwSqrt_(x.x), vwSqrt_(x.y)); }
highp vec3 vwSqrt_(highp vec3 x) { return vec3(vwSqrt_(x.x), vwSqrt_(x.y), vwSqrt_(x.z)); }
highp vec4 vwSqrt_(highp vec4 x) { return vec4(vwSqrt_(x.xy), vwSqrt_(x.zw)); }
highp float vwLog_(highp float x) { return x < 0.0 ? vwNaN_() : log(x); }
highp vec2 vwLog_(highp vec2 x) { return vec2(vwLog_(x.x), vwLog_(x.y)); }
highp vec3 vwLog_(highp vec3 x) { return vec3(vwLog_(x.x), vwLog_(x.y), vwLog_(x.z)); }
highp vec4 vwLog_(highp vec4 x) { return vec4(vwLog_(x.xy), vwLog_(x.zw)); }
highp float vwLog2_(highp float x) { return x < 0.0 ? vwNaN_() : log2(x); }
highp vec2 vwLog2_(highp vec2 x) { return vec2(vwLog2_(x.x), vwLog2_(x.y)); }
highp vec3 vwLog2_(highp vec3 x) { return vec3(vwLog2_(x.x), vwLog2_(x.y), vwLog2_(x.z)); }
highp vec4 vwLog2_(highp vec4 x) { return vec4(vwLog2_(x.xy), vwLog2_(x.zw)); }
highp vec2 vwNormalize_(highp vec2 v) { highp float d = dot(v, v); return d > 0.0 ? v * inversesqrt(d) : vec2(vwNaN_()); }
highp vec3 vwNormalize_(highp vec3 v) { highp float d = dot(v, v); return d > 0.0 ? v * inversesqrt(d) : vec3(vwNaN_()); }
highp vec4 vwNormalize_(highp vec4 v) { highp float d = dot(v, v); return d > 0.0 ? v * inversesqrt(d) : vec4(vwNaN_()); }
highp float vwNormalize_(highp float v) { return v != 0.0 ? sign(v) : vwNaN_(); }
bool vwIsnan_(highp float x) { return false; }
bvec2 vwIsnan_(highp vec2 x) { return bvec2(false); }
bvec3 vwIsnan_(highp vec3 x) { return bvec3(false); }
bvec4 vwIsnan_(highp vec4 x) { return bvec4(false); }
bool vwIsinf_(highp float x) { return false; }
bvec2 vwIsinf_(highp vec2 x) { return bvec2(false); }
bvec3 vwIsinf_(highp vec3 x) { return bvec3(false); }
bvec4 vwIsinf_(highp vec4 x) { return bvec4(false); }
`;
  const NAMES = { pow: 'vwPow_', acos: 'vwAcos_', asin: 'vwAsin_', sqrt: 'vwSqrt_', log: 'vwLog_', log2: 'vwLog2_', normalize: 'vwNormalize_', isnan: 'vwIsnan_', isinf: 'vwIsinf_' };
  const CALL = /\b(pow|acos|asin|sqrt|log2|log|normalize|isnan|isinf)\s*\(/g;
  function rewrite(src) {
    if (typeof src !== 'string' || !/^\s*#version\s+300\s+es/.test(src)) return src;
    const lines = src.split('\n');
    // after the #version line and the #extension lines that must stay first
    let at = 0;
    while (at < lines.length && !/^\s*#version/.test(lines[at])) at++;
    at++;
    while (at < lines.length && (/^\s*#extension/.test(lines[at]) || /^\s*$/.test(lines[at]))) at++;
    for (let i = at; i < lines.length; i++) {
      // a user function is not allowed in a constant expression: leave `const` initialisers alone
      if (/^\s*const\b/.test(lines[i])) continue;
      lines[i] = lines[i].replace(CALL, (m, name) => NAMES[name] + '(');
    }
    lines.splice(at, 0, '// vw strict math (scripts/nan-scan.mjs)', HELPERS);
    return lines.join('\n');
  }
  const proto = WebGL2RenderingContext.prototype;
  const orig = proto.shaderSource;
  proto.shaderSource = function (shader, src) {
    let out = src;
    try {
      out = rewrite(src);
    } catch {
      out = src;
    }
    return orig.call(this, shader, out);
  };
  window.__vwStrictMath = true;
}

/**
 * The scan, run in the page as the body of `async (ctx, vw) => ...` (see runPose's evalJs).
 * @param {any} ctx
 * @param {{objects: boolean, maxRenders: number}} opts
 */
async function pageScan(ctx, opts) {
  const { renderer, scene, camera } = ctx;
  const gl = renderer.getContext();
  const FloatType = 1015;
  // a dev-server error overlay (another system failing to load) would cover the saved picture
  const overlay = document.querySelector('vite-error-overlay');
  if (overlay) overlay.remove();
  let THREE = null;
  const dep = performance
    .getEntriesByType('resource')
    .map((e) => e.name)
    .find((n) => /\/three\/build\/three\.module(\.min)?\.js|\/\.vite\/deps\/three\.js/.test(n));
  if (dep) {
    try {
      THREE = await import(dep);
    } catch {
      THREE = null;
    }
  }
  const RT = THREE ? THREE.WebGLRenderTarget : ctx.post && ctx.post.composer ? ctx.post.composer.inputBuffer.constructor : null;
  if (!RT) return { error: 'no WebGLRenderTarget constructor in reach' };
  const w = gl.drawingBufferWidth;
  const h = gl.drawingBufferHeight;
  const rt = new RT(w, h, { type: FloatType, depthBuffer: true });
  rt.texture.name = 'nan-scan';
  const buf = new Float32Array(w * h * 4);
  let renders = 0;

  /** Read a render target's colour (its single-sample framebuffer: resolved for MSAA) as floats. */
  function readFloat(target, out) {
    const fb = renderer.properties.get(target).__webglFramebuffer;
    const tw = target.width;
    const th = target.height;
    const dst = out && out.length === tw * th * 4 ? out : new Float32Array(tw * th * 4);
    const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fb);
    gl.readPixels(0, 0, tw, th, gl.RGBA, gl.FLOAT, dst);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
    return { data: dst, w: tw, h: th };
  }

  /** Count non-finite pixels of a float image; `alpha`: check the alpha channel too. */
  function analyse(img, alpha = true) {
    const { data, w: iw, h: ih } = img;
    let bad = 0;
    let nan = 0;
    let inf = 0;
    let overHalf = 0;
    let x0 = iw;
    let x1 = -1;
    let y0 = ih;
    let y1 = -1;
    const columns = new Array(10).fill(0);
    const n = iw * ih;
    for (let i = 0, p = 0; i < n; i++, p += 4) {
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const a = alpha ? data[p + 3] : 0;
      if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b) && Number.isFinite(a)) {
        if (r > 65504 || g > 65504 || b > 65504) overHalf++;
        continue;
      }
      bad++;
      if (r !== r || g !== g || b !== b || a !== a) nan++;
      else inf++;
      const x = i % iw;
      const y = (i / iw) | 0;
      columns[Math.min(9, ((x / iw) * 10) | 0)]++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const pc = (v, d) => Math.round((v / d) * 1000) / 10;
    // y counted from the bottom in GL: report from the top, like the screenshot
    const box = bad ? { x0: pc(x0, iw), x1: pc(x1 + 1, iw), y0: pc(ih - 1 - y1, ih), y1: pc(ih - y0, ih) } : null;
    return { w: iw, h: ih, bad, nan, inf, overHalf, columns, box };
  }

  function renderScene() {
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    renderer.setRenderTarget(prev);
    renders++;
    return analyse(readFloat(rt, buf));
  }

  const result = { size: [w, h], strictMath: !!window.__vwStrictMath, preset: ctx.settings.preset };
  result.settings = {};
  for (const k of ['post.enabled', 'post.bloom', 'post.aa', 'post.ao']) result.settings[k] = ctx.settings.get(k);

  /* 0. geometry that makes NaN in any shader, wherever it is drawn: non-finite positions, normals or instance
     matrices, zero normals (normalize(0) = NaN), lit meshes without a normal attribute (it reads as 0) */
  {
    const LIT = /Standard|Physical|Lambert|Phong|Toon/;
    const geo = { meshes: 0, released: 0, badPosition: [], badNormal: [], zeroNormal: [], missingNormal: [], badInstance: [] };
    const nameOf = (o) => {
      const parts = [];
      for (let p = o; p && p !== scene && parts.length < 3; p = p.parent) parts.push(p.name || p.type);
      return parts.join(' < ');
    };
    const check = (attr, zero) => {
      let bad = 0;
      let zeros = 0;
      // the data of an attribute can be released after upload (array = null): nothing to read on this side
      const data = attr.isInterleavedBufferAttribute ? attr.data && attr.data.array : attr.array;
      if (!data) {
        geo.released++;
        return { bad, zeros };
      }
      const n = attr.count;
      const plain = !attr.isInterleavedBufferAttribute && attr.array && attr.itemSize >= 3;
      const a = plain ? attr.array : null;
      const s = attr.itemSize;
      for (let i = 0; i < n; i++) {
        const x = plain ? a[i * s] : attr.getX(i);
        const y = plain ? a[i * s + 1] : attr.getY(i);
        const z = plain ? a[i * s + 2] : attr.getZ(i);
        if (!(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z))) bad++;
        else if (zero && x * x + y * y + z * z < 1e-12) zeros++;
      }
      return { bad, zeros };
    };
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes) return;
      geo.meshes++;
      const g = o.geometry;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const lit = mats.some((m) => m && LIT.test(m.type) && !m.flatShading);
      const pos = g.attributes.position;
      if (pos) {
        const r = check(pos, false);
        if (r.bad) geo.badPosition.push({ name: nameOf(o), vertices: r.bad });
      }
      const nor = g.attributes.normal;
      if (nor) {
        const r = check(nor, true);
        if (r.bad) geo.badNormal.push({ name: nameOf(o), vertices: r.bad });
        if (r.zeros && lit) geo.zeroNormal.push({ name: nameOf(o), vertices: r.zeros, material: mats[0] && (mats[0].name || mats[0].type) });
      } else if (lit && pos) {
        geo.missingNormal.push({ name: nameOf(o), material: mats[0] && (mats[0].name || mats[0].type) });
      }
      if (o.isInstancedMesh && o.instanceMatrix) {
        const m = o.instanceMatrix.array;
        let bad = 0;
        for (let i = 0; i < o.count * 16; i++) if (!Number.isFinite(m[i])) bad++;
        if (bad) geo.badInstance.push({ name: nameOf(o), values: bad });
      }
    });
    for (const k of ['badPosition', 'badNormal', 'zeroNormal', 'missingNormal', 'badInstance']) {
      geo[k + 'Count'] = geo[k].length;
      geo[k] = geo[k].slice(0, 12);
    }
    result.geometry = geo;
  }

  /* 1. the scene alone, in float */
  result.scene = renderScene();

  /* 2. one frame through the post chain: what the bloom reads and makes, and the black share of the canvas */
  const post = ctx.post;
  const composer = post && post.composer && post.enabled ? post.composer : null;
  if (composer) {
    let bloom = null;
    for (const p of composer.passes) for (const e of p.effects || []) if (e.name === 'BloomEffect') bloom = e;
    result.post = { passes: composer.passes.map((p) => p.name + (p.enabled ? '' : ' (off)')) };
    let input = null;
    const origUpdate = bloom ? bloom.update : null;
    if (bloom) {
      bloom.update = function (r, inputBuffer, dt) {
        input = inputBuffer;
        return origUpdate.call(this, r, inputBuffer, dt);
      };
    }
    try {
      composer.render(1 / 60);
      if (bloom && input) {
        result.post.bloomInput = analyse(readFloat(input));
        const mb = bloom.mipmapBlurPass;
        result.post.bloomMap = analyse(readFloat(mb.renderTarget));
        const low = mb.downsamplingMipmaps[mb.downsamplingMipmaps.length - 1];
        if (low) result.post.bloomLowestMip = analyse(readFloat(low));
      }
      // the canvas (default framebuffer), right after the frame, before the browser takes it
      const prev = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, prev);
      let black = 0;
      let x0 = w;
      let x1 = -1;
      for (let i = 0, p = 0; i < w * h; i++, p += 4) {
        if (px[p] === 0 && px[p + 1] === 0 && px[p + 2] === 0) {
          black++;
          const x = i % w;
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
        }
      }
      result.post.black = { share: Math.round((black / (w * h)) * 10000) / 100, x0: black ? Math.round((x0 / w) * 1000) / 10 : null, x1: black ? Math.round(((x1 + 1) / w) * 1000) / 10 : null };
    } finally {
      if (bloom) bloom.update = origUpdate;
    }
  }

  /* 3. who draws the bad pixels */
  if (opts.objects) {
    const orig = new Map();
    scene.traverse((o) => orig.set(o, o.visible));
    const restore = () => {
      for (const [o, v] of orig) o.visible = v;
    };
    // show `target` (with its descendants as they were), its ancestors and the lights; hide everything else
    const isolate = (target) => {
      restore();
      for (let o = target; o && o.parent; o = o.parent) {
        for (const s of o.parent.children) if (s !== o && !s.isLight) s.visible = false;
      }
    };
    const label = (o) => {
      const mats = [];
      o.traverse((c) => {
        if (!c.material) return;
        for (const m of Array.isArray(c.material) ? c.material : [c.material]) {
          const name = m.name || m.type;
          if (!mats.includes(name) && mats.length < 6) mats.push(name);
        }
      });
      return { name: o.name || '(unnamed)', type: o.type, materials: mats };
    };
    const hasMesh = (o) => {
      let found = false;
      o.traverse((c) => {
        if (!found && (c.isMesh || c.isLine || c.isPoints || c.isSprite) && orig.get(c)) found = true;
      });
      return found;
    };
    const top = [];
    const culprits = [];
    const drill = (o, depth) => {
      if (renders >= opts.maxRenders) return;
      isolate(o);
      const r = renderScene();
      const entry = { ...label(o), bad: r.bad, nan: r.nan, inf: r.inf, overHalf: r.overHalf, box: r.box, depth };
      if (depth === 0) top.push(entry);
      if (r.bad === 0) return;
      const kids = o.children.filter((c) => orig.get(c) && !c.isLight && hasMesh(c));
      if (depth >= 5 || kids.length === 0) {
        culprits.push(entry);
        return;
      }
      const before = culprits.length;
      for (const c of kids) drill(c, depth + 1);
      // the bad pixels need several children together (or the drill ran out of renders): blame this one
      if (culprits.length === before) culprits.push(entry);
    };
    try {
      for (const o of scene.children) {
        if (!orig.get(o) || o.isLight || o.isCamera || !hasMesh(o)) continue;
        drill(o, 0);
      }
    } finally {
      restore();
    }
    result.objects = { top, culprits, renders };
  }
  rt.dispose();
  return result;
}

/* -------------------------------------------------------------------------------------------- node side */

const args = parseArgs(process.argv.slice(2), {
  flags: ['strict-math', 'objects', 'clean', 'hash', 'dist', 'warnings', 'help'],
  multi: ['param'],
});
if (args.help) {
  console.log('See the header of scripts/nan-scan.mjs for the options.');
  process.exit(0);
}
let width = 960;
let height = 540;
if (args.size) {
  const m = /^(\d+)x(\d+)$/.exec(String(args.size));
  if (!m) {
    console.error('--size must look like 960x540');
    process.exit(2);
  }
  width = +m[1];
  height = +m[2];
}
const out = typeof args.out === 'string' ? path.resolve(ROOT, args.out) : undefined;
const opts = { objects: !!args.objects, maxRenders: Number(args['max-renders']) || 80 };

let server;
let browser;
let code = 0;
try {
  [server, browser] = await Promise.all([startServer({ dist: !!args.dist }), launchBrowser()]);
  const url = buildUrl(server.url, {
    pos: args.pos,
    look: args.look,
    time: args.time,
    day: args.day,
    quality: args.quality,
    systems: args.systems,
    city: args.city,
    at: args.at,
    useHash: !!args.hash,
    params: args.param,
  });
  const r = await runPose(browser, url, {
    width,
    height,
    out,
    wait: args.wait ? Number(args.wait) : 0,
    timeout: args.timeout ? Number(args.timeout) : undefined,
    initScript: args['strict-math'] ? `(${strictMathInit})();` : undefined,
    evalJs: `return (${pageScan})(ctx, ${JSON.stringify(opts)});`,
  });
  reportProblems(r, { warnings: !!args.warnings });
  const res = r.evalResult;
  console.log(JSON.stringify(res, null, 2));
  if (r.bootError || r.pageErrors.length || r.systemErrors.length || !res || res.error) code = 1;
  else {
    const leak = res.post && res.post.bloomInput ? res.post.bloomInput.bad : 0;
    if (leak > 0 || (args.clean && res.scene.bad > 0)) code = 4;
    console.error(
      `scene: ${res.scene.bad} bad pixels (${res.scene.nan} NaN, ${res.scene.inf} Inf, ${res.scene.overHalf} over the half-float range)` +
        (res.post && res.post.bloomInput ? `; bloom input: ${res.post.bloomInput.bad}; bloom map: ${res.post.bloomMap.bad}; black: ${res.post.black.share} %` : '; post chain off') +
        (res.strictMath ? ' [strict math]' : ''),
    );
  }
} catch (err) {
  console.error(err.stack || String(err));
  code = 1;
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server) await server.close().catch(() => {});
}
process.exit(code);
