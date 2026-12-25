/**
 * How snow lies on what faces up: the one rule and the one look of walls, roofs and car roofs (weather/surface.js) and
 * of the landmark models (world/landmark/material.js), so that a palace and the house beside it turn white together.
 *
 * `#include <vw_snow>` (after `<vw_noise>`) gives
 * - `vec2 vwSnowOn(vec2 p, float cover, float up)`: x how much snow lies at the world place `p` (east, south), 0..1:
 *   it grows in patches with the cover (`uSnow`, `uWxState.z`: 0..1) and lies closed long before the cover is full;
 *   `up` 0..1 says how far the surface faces up. y is the noise of the patches;
 * - `vec3 vwSnowColor(float noise)`: its albedo.
 */
import { defineChunk } from '../../core/shader.js';

defineChunk('vw_snow', /* glsl */ `
vec2 vwSnowOn(vec2 p, float cover, float up) {
  float c = min(cover, 1.0);
  float n = vwNoise2(p * 0.31 + 5.0) * 0.55 + vwNoise2(p * 2.7) * 0.3 + vwNoise2(p * 11.0) * 0.15;
  return vec2(up * smoothstep(0.0, 0.22, c * 1.5 - n * (1.0 - 0.75 * c)), n);
}
vec3 vwSnowColor(float n) {
  return vec3(0.80, 0.83, 0.88) * (0.95 + 0.07 * n);
}`);
