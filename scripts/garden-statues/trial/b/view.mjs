#!/usr/bin/env node
/**
 * Look at a sculpt off the browser: one mesh (a baked level `*.bin` or a master `*.mesh`), several views in one
 * picture, rendered by scripts/sculpt/lib/raster.mjs.
 *
 *   node scripts/sculpt/view.mjs <mesh> [<mesh2> ...] --out=x.png [--views=front,three,left,right,back]
 *     [--cam=az,el,dist,tx,ty,tz[,fov]]... [--size=WxH] [--flat] [--key=x,y,z] [--plain] [--info]
 *
 * A view: the camera goes round the statue by `az` degrees (0 = in front of her, 90 = at her left hand),
 * `el` degrees up, `dist` metres from the target. Several meshes are drawn side by side per view (the same
 * camera), to compare two statues or two levels like for like.
 */
import { readMesh, boundsOf } from './lib/meshio.mjs';
import { camera, render, blit } from './lib/raster.mjs';
import { writePng } from './lib/png.mjs';

const args = process.argv.slice(2);
const files = args.filter((a) => !a.startsWith('--'));
const opt = (name, dflt) => {
  const a = args.find((s) => s.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : dflt;
};
const flag = (name) => args.includes(`--${name}`);
const [w, h] = opt('size', '420x760').split('x').map(Number);

/** Named views for a standing statue of height H centred on the origin. */
export function namedView(name, H) {
  const mid = [0, H * 0.5, 0];
  const d = H * 2.6;
  const V = {
    front: [0, 4, d, ...mid, 24],
    three: [-28, 6, d, ...mid, 24],
    threeL: [35, 6, d, ...mid, 24],
    left: [90, 4, d, ...mid, 24],
    right: [-90, 4, d, ...mid, 24],
    back: [180, 4, d, ...mid, 24],
    head: [0, 2, H * 0.55, 0, H * 0.9, 0, 24],
    head3: [-30, 2, H * 0.55, 0, H * 0.9, 0, 24],
    bust: [0, 2, H * 0.9, 0, H * 0.8, 0, 24],
    hips: [-15, 2, H * 0.9, 0, H * 0.52, 0, 24],
    feet: [-15, 12, H * 0.8, 0, H * 0.1, 0, 24],
  };
  return V[name];
}

/** The viewpoints of two photographs of Flora (found by eye from the slab): full frames of 799x1200 and 1280x1707. */
export const PHOTO = {
  M: { eye: [-1.611, 1.12, 3.987], target: [0.0837, 0.959, 0.0335], fov: 28.6, size: [799, 1200] },
  C: { eye: [0.22, 0.42, 3.15], target: [0.009, 1.02, 0], fov: 37.2, size: [1280, 1707] },
};

export function camOf(v) {
  const [az, el, dist, tx, ty, tz, fov] = v;
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const eye = [tx + Math.sin(a) * Math.cos(e) * dist, ty + Math.sin(e) * dist, tz + Math.cos(a) * Math.cos(e) * dist];
  return camera({ eye, target: [tx, ty, tz], fov: fov || 24 });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const meshes = files.map((f) => readMesh(f));
  const H = Math.max(...meshes.map((m) => boundsOf(m.pos)[4]));
  if (flag('info')) {
    for (let i = 0; i < meshes.length; i++) {
      const b = boundsOf(meshes[i].pos);
      console.log(files[i], meshes[i].pos.length / 3, 'vertices', meshes[i].idx.length / 3, 'triangles', 'bounds', b.map((v) => v.toFixed(3)).join(' '));
    }
  }
  const views = [];
  for (const name of opt('views', '').split(',').filter(Boolean)) {
    const v = namedView(name, H);
    if (!v) throw new Error(`no view "${name}"`);
    views.push(v);
  }
  for (const a of args.filter((s) => s.startsWith('--cam='))) views.push(a.slice(6).split(',').map(Number));
  if (!views.length) for (const n of ['front', 'three', 'left', 'back', 'right']) views.push(namedView(n, H));
  const key = opt('key') ? opt('key').split(',').map(Number) : null;
  const cols = views.length, rows = meshes.length;
  const W = w * cols, Ht = h * rows;
  const sheet = new Uint8Array(W * Ht * 3);
  const t0 = Date.now();
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cam = camOf(views[c]);
      // the key light follows the camera (upper left of the viewer), as a photographer would set it
      const k = key || [cam.r[0] * -0.55 + cam.u[0] * 0.6 - cam.f[0] * 0.58, cam.r[1] * -0.55 + cam.u[1] * 0.6 - cam.f[1] * 0.58, cam.r[2] * -0.55 + cam.u[2] * 0.6 - cam.f[2] * 0.58];
      const fl = [cam.r[0] * 0.8 - cam.f[0] * 0.5, 0.15, cam.r[2] * 0.8 - cam.f[2] * 0.5];
      const img = render([meshes[r]], cam, { w, h, key: k, fill: fl, flat: flag('flat'), albedo: flag('plain') ? [0.78, 0.76, 0.72] : null, ss: Number(opt('ss', 2)) });
      blit(sheet, W, Ht, img, w, h, c * w, r * h);
    }
  }
  const out = opt('out', '.shots/sculpt-b/view.png');
  writePng(out, W, Ht, sheet);
  console.log(`saved ${out} (${W}x${Ht}) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
}
