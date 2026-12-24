/**
 * Partial coverage of a pixel for things thinner than a pixel (twigs, leaf edges, far cut-outs), without sorting.
 *
 * A cut-out test keeps or drops whole pixels: a web of twigs then falls apart into black and white dots. When the
 * frame is multisampled (`post.aa` with MSAA, or the canvas' own antialiasing without the post chain) the hardware can
 * take the alpha of an opaque fragment as the share of the pixel's samples it covers (alpha to coverage), which gives
 * greys and a depth of its own to each sample. Without multisampling the share is kept by a dither, as before.
 *
 * A material that wants it: `coverageMaterial(material)`, the uniform `uVwA2C: coverageUniform`, `#include <vw_coverage>`
 * in its fragment header, and after its colour
 *
 * ```glsl
 * diffuseColor.a = vwCoverage(share, noise); // share 0..1, noise 0..1 (an ordered dither)
 * if (diffuseColor.a <= 0.0) discard;
 * ```
 *
 * The noise only fills the steps between the five shares four samples can show. The post system switches the mode
 * (`setCoverage`); a pass into a target without samples (the water mirror) wraps itself in `withoutCoverage`.
 */
import { defineChunk } from '../core/shader.js';

/** 1 while the frame is multisampled, shared by every material that takes part. */
export const coverageUniform = { value: 0 };

const materials = new Set();

defineChunk(
  'vw_coverage',
  /* glsl */ `
uniform float uVwA2C;
float vwCoverage(float share, float noise) {
  if (uVwA2C > 0.5) {
    float a = share + (noise - 0.5) * 0.25 * clamp(8.0 * min(share, 1.0 - share), 0.0, 1.0);
    return a < 0.07 ? 0.0 : min(a, 1.0);
  }
  return share > 0.02 + 0.96 * noise ? 1.0 : 0.0;
}
`,
);

/**
 * Let a material take part. Its programs are compiled for the mode of the moment and again when the mode changes.
 * @template {import('three').Material} T
 * @param {T} material opaque (no blending)
 * @returns {T}
 */
export function coverageMaterial(material) {
  if (materials.has(material)) return material;
  materials.add(material);
  material.alphaToCoverage = coverageUniform.value > 0.5;
  material.addEventListener('dispose', () => materials.delete(material));
  return material;
}

/** @param {boolean} on the frame is drawn into a multisampled target */
export function setCoverage(on) {
  const v = on ? 1 : 0;
  if (coverageUniform.value === v) return;
  coverageUniform.value = v;
  for (const m of materials) {
    m.alphaToCoverage = !!on;
    m.needsUpdate = true;
  }
}

/**
 * Draw something into a target without samples: there alpha to coverage would let every fragment through.
 * @param {() => void} draw
 */
export function withoutCoverage(draw) {
  const held = coverageUniform.value;
  coverageUniform.value = 0;
  try {
    draw();
  } finally {
    coverageUniform.value = held;
  }
}
