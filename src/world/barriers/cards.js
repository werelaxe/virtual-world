/**
 * Cards of the barriers (main thread): alpha patterns of the fine fences — a garden railing, welded bars, the
 * chain-link fabric, the hoops of a lawn fence — drawn on quads where the real geometry is too fine (beyond the
 * detail distance) or is never built (the chain-link fabric). Coverage becomes ordered dither, so a railing far
 * away reads as a see-through haze instead of vanishing under the mipmaps.
 *
 * Texture: 512 × 1024, four bands of 256 px (`CARD`), repeating along u (one period of the pattern per `period`
 * metres of fence).
 */
import { CanvasTexture, SRGBColorSpace, RepeatWrapping, ClampToEdgeWrapping, LinearMipmapLinearFilter, LinearFilter, MeshStandardMaterial, DoubleSide } from 'three';
import { extendMaterial } from '../../core/shader.js';
import { coverageMaterial, coverageUniform } from '../../render/coverage.js';

/** Card bands: id → { band, period (m along the fence), y0, y1 (heights of the band's bottom and top edge, nominal) }. */
export const CARD = Object.freeze({
  G3: 0,
  BARS: 1,
  MESH: 2,
  LAWN: 3,
});

/** Metres of fence per repetition of each card. */
export const CARD_PERIOD = [2.4, 2.5, 2.5, 2.0];

const W = 512;
const H = 1024;
const BAND = 256;
const PAD = 6;

/** v range (bottom, top) of a band in texture coordinates (flipY = false). */
export function cardV(id) {
  const y0 = id * BAND + PAD;
  const y1 = (id + 1) * BAND - PAD;
  return [y1 / H, y0 / H];
}

function drawG3(g) {
  // 0.45 .. 1.8 m mapped to the band; 18 bars per period
  const h = BAND - 2 * PAD;
  const m = (y) => h - ((y - 0.45) / 1.35) * h; // metres → px from the band top
  g.fillStyle = '#1C1E1F';
  const n = 18;
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) * W) / n;
    g.fillRect(x - 3, m(1.72), 6, m(0.45) - m(1.72));
    g.beginPath();
    g.moveTo(x - 6, m(1.72));
    g.lineTo(x + 6, m(1.72));
    g.lineTo(x, m(1.84));
    g.closePath();
    g.fill();
  }
  g.fillRect(0, m(0.58), W, 7);
  g.fillRect(0, m(1.55), W, 7);
  g.fillRect(0, m(1.08), W, 4);
  g.lineWidth = 3;
  g.strokeStyle = '#1C1E1F';
  for (let k = 0; k < n; k += 2) {
    const x = ((k + 1) * W) / n;
    g.beginPath();
    g.arc(x, m(1.29), 12, 0, Math.PI * 2);
    g.stroke();
  }
}

function drawBars(g) {
  const h = BAND - 2 * PAD;
  const m = (y) => h - (y / 1.6) * h;
  g.fillStyle = '#20281F';
  const n = 16;
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) * W) / n;
    g.fillRect(x - 3, m(1.6), 6, m(0.04) - m(1.6));
  }
  g.fillRect(0, m(0.12), W, 6);
  g.fillRect(0, m(1.52), W, 6);
}

function drawMesh(g) {
  const h = BAND - 2 * PAD;
  g.strokeStyle = '#9EA2A4';
  g.lineWidth = 2.5;
  const step = 16;
  for (let x = -h; x < W + h; x += step) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + h, h);
    g.stroke();
    g.beginPath();
    g.moveTo(x + h, 0);
    g.lineTo(x, h);
    g.stroke();
  }
}

function drawLawn(g) {
  const h = BAND - 2 * PAD;
  const m = (y) => h - (y / 0.45) * h;
  g.strokeStyle = '#1C1E1F';
  g.lineWidth = 6;
  for (let k = 0; k < 4; k++) {
    const x0 = (k * W) / 4;
    g.beginPath();
    g.ellipse(x0 + W / 8, m(0), W / 8, m(0) - m(0.4), 0, Math.PI, 2 * Math.PI);
    g.stroke();
  }
  g.fillStyle = '#1C1E1F';
  g.fillRect(0, m(0.38), W, 5);
}

/** Build the card texture. */
export function createCards() {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(W, H);
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, W, H);
  const fns = [drawG3, drawBars, drawMesh, drawLawn];
  fns.forEach((fn, k) => {
    g.save();
    g.beginPath();
    g.rect(0, k * BAND + PAD, W, BAND - 2 * PAD);
    g.clip();
    g.translate(0, k * BAND + PAD);
    fn(g);
    g.restore();
  });
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.flipY = false;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = 4;
  return { canvas, texture };
}

/**
 * The card material: instances carry `aUv` (u0, v0, u1, v1) and `aFace` (flags, seed) like the faces of the
 * furniture; a pattern thinner than a pixel covers its share of it (render/coverage.js), a little thickened with distance.
 * @param {Object} U uniforms of props/material.js `makeUniforms`
 * @param {import('three').Texture} map
 */
export function makeCardMaterial(U, map) {
  const mat = coverageMaterial(new MeshStandardMaterial({ map, roughness: 0.55, metalness: 0.3, side: DoubleSide, alphaTest: 0 }));
  mat.name = 'barrier-cards';
  extendMaterial(mat, {
    id: 'barrier-cards',
    uniforms: { ...U, uVwA2C: coverageUniform },
    vertexHeader: /* glsl */ `
attribute vec4 aUv;
attribute vec2 aFace;
varying vec3 vCardWorld;`,
    vertex: {
      uv_vertex: { after: 'vMapUv = mix(aUv.xy, aUv.zw, uv);' },
      worldpos_vertex: 'vCardWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;',
    },
    fragmentHeader: /* glsl */ `
uniform vec2 uPropFade;
varying vec3 vCardWorld;
float cardDither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
#include <vw_coverage>`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
float cardDist = length(vCardWorld.xz - cameraPosition.xz);
{
  float fade = clamp((uPropFade.y - cardDist) / max(uPropFade.y - uPropFade.x, 1.0), 0.0, 1.0);
  if (fade < cardDither(gl_FragCoord.xy + 17.0)) discard;
}`,
      alphatest_fragment: {
        replace: /* glsl */ `
{
  // (the mip levels of the picture hold the share of a pixel its wires cover)
  float a = clamp(diffuseColor.a * (1.0 + cardDist / (uVwA2C > 0.5 ? 60.0 : 25.0)), 0.0, 1.0);
  diffuseColor.a = vwCoverage(a, cardDither(gl_FragCoord.xy));
  if (diffuseColor.a <= 0.0) discard;
}`,
      },
    },
  });
  return mat;
}
