/**
 * Materials and meshes of the signage layer (main thread). Two lit materials shared by every tile:
 *
 * - **body**: plates, lanterns, boards, brackets, awnings, flags, plaques. MeshStandardMaterial with the vertex
 *   colour (sRGB bytes, converted here), roughness and metalness by material class, light by light class
 *   (`uLampsOn`), the flag cloth waving in the wind, awnings shown open or rolled up and holiday flags shown or not
 *   (`uSigAwning`, `uSigFlags`), and a dithered fade towards the draw distance (`uSigFade`).
 * - **glyphs**: every letter and pictogram as an instanced quad on the SDF atlas. MeshStandardMaterial,
 *   alpha-blended, the edge cut from the distance field with a screen-space width so letters stay crisp at
 *   every distance; modes for the sides of volumetric letters, halos, neon tubes, engraved letters and the light
 *   a lit sign throws on the wall round it.
 *
 * Attribute layouts: see writer.js. A NaN would black out the frame through bloom: normals are normalised with
 * a floor and every division is guarded.
 */
import {
  MeshStandardMaterial, DoubleSide, FrontSide, DataTexture, RedFormat, UnsignedByteType, LinearFilter, LinearMipmapLinearFilter,
  ClampToEdgeWrapping, InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, Mesh, Box3, Sphere, Vector3, Vector2,
} from 'three';
import { extendMaterial, defineChunk } from '../../core/shader.js';
import { geometryFromMeshData } from '../meshdata.js';
import { GLOW_EDGE } from './writer.js';
import { SHOP_UNIFORMS } from '../facade/hours.js';

defineChunk(
  'vw_signage',
  /* glsl */ `
vec3 sigLinear(vec3 c) {
  vec3 lo = c / 12.92;
  vec3 hi = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(lo, hi, step(vec3(0.04045), c));
}
float sigDither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
float sigFade(vec3 world, vec2 fade) {
  float d = length(world - cameraPosition);
  return 1.0 - clamp((d - fade.x) / max(fade.y - fade.x, 1.0), 0.0, 1.0);
}
// the visibility byte carries the fade class in its eight: 0 the draw distance, 1 a close thing
float sigClass(float vis) {
  float c = floor(vis / 8.0 + 0.01);
  return c - 2.0 * floor(c * 0.5 + 0.01);
}
// the class of a light or visibility byte: its lowest three bits
float sigLow(float v) {
  return v - 8.0 * floor(v / 8.0 + 0.01);
}
// 1 while a shop trades: its hours ride in the upper bits of the light and the visibility byte (writer.js \`hours\`,
// facade/hours.js \`hoursCode\`); hour: hours since 06:00
float sigOpen(float litByte, float visByte, float hour) {
  float c = floor(litByte / 8.0 + 0.01);
  float o = floor(visByte / 16.0 + 0.01);
  if (c > 30.5) return 1.0;
  if (c > 29.5) return 0.0;
  return step(o * 0.5, hour) * (1.0 - step(11.0 + c * 0.5, hour));
}
`,
);

/**
 * Uniforms shared by both materials (one object per system).
 * @param {Object} envUniforms `ctx.env.uniforms`
 */
export function makeUniforms(envUniforms) {
  const u = envUniforms || {};
  return {
    uSigFade: { value: new Vector2(120, 150) },
    /** Fade of the close things (stair plates, intercoms, service plates). */
    uSigFadeClose: { value: new Vector2(40, 52) },
    uSigAwning: { value: 0 },
    uSigFlags: { value: 0 },
    uSigAtlas: { value: null },
    uSigAtlasInfo: { value: new Vector3(32, 1 / 32, 1 / 36) },
    uLampsOn: u.uLampsOn || u.uNight || { value: 0 },
    /** Hours since 06:00 (facade/hours.js): the door cards and «Открыто» signs of the shops follow it. */
    uShopHour: SHOP_UNIFORMS.uShopHour,
    uTime: u.uTime || { value: 0 },
    uWind: u.uWind || { value: new Vector3() },
  };
}

/**
 * The body material.
 * @param {ReturnType<typeof makeUniforms>} U
 */
export function makeBodyMaterial(U) {
  const mat = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: DoubleSide });
  mat.name = 'signage.body';
  extendMaterial(mat, {
    id: 'signage-body',
    uniforms: { uSigFade: U.uSigFade, uSigFadeClose: U.uSigFadeClose, uSigAwning: U.uSigAwning, uSigFlags: U.uSigFlags, uLampsOn: U.uLampsOn, uShopHour: U.uShopHour, uTime: U.uTime, uWind: U.uWind },
    vertexHeader: /* glsl */ `
attribute vec4 aInfo;
uniform float uSigAwning;
uniform float uSigFlags;
uniform float uShopHour;
uniform float uTime;
uniform vec3 uWind;
varying vec4 vSigInfo;
varying vec3 vSigWorld;
#include <vw_signage>`,
    vertex: {
      begin_vertex: /* glsl */ `
vSigInfo = aInfo;
{
  float vis = sigLow(aInfo.w);
  float keep = 1.0;
  if (vis > 0.5 && vis < 1.5) keep = uSigAwning;
  else if (vis > 1.5 && vis < 2.5) keep = 1.0 - uSigAwning;
  else if (vis > 2.5 && vis < 3.5) keep = uSigFlags;
  else if (vis > 3.5 && vis < 4.5) keep = sigOpen(aInfo.y, aInfo.w, uShopHour);
  else if (vis > 4.5 && vis < 5.5) keep = 1.0 - sigOpen(aInfo.y, aInfo.w, uShopHour);
  float wave = aInfo.z / 255.0;
  if (wave > 0.0) {
    float wind = min(length(uWind), 12.0);
    float ph = dot(position, vec3(0.37, 0.0, 0.61));
    float amp = wave * (0.05 + 0.02 * wind);
    transformed += objectNormal * amp * sin(uTime * (2.2 + 0.25 * wind) - wave * 5.0 + ph);
  }
  if (keep < 0.5) transformed = vec3(0.0);
}`,
      project_vertex: 'vSigWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    },
    fragmentHeader: /* glsl */ `
uniform vec2 uSigFade;
uniform vec2 uSigFadeClose;
uniform float uLampsOn;
uniform float uShopHour;
varying vec4 vSigInfo;
varying vec3 vSigWorld;
#include <vw_signage>`,
    fragment: {
      clipping_planes_fragment: /* glsl */ `
if (sigFade(vSigWorld, sigClass(vSigInfo.w) > 0.5 ? uSigFadeClose : uSigFade) < sigDither(gl_FragCoord.xy)) discard;`,
      color_fragment: /* glsl */ `
diffuseColor.rgb = sigLinear(clamp(diffuseColor.rgb, 0.0, 1.0));
if (vSigInfo.x > 9.5) {
  // the slats of a roller shutter, 8 cm each: a dark joint under every one; from afar their mean
  float rib = abs(fract(vSigWorld.y / 0.08) - 0.5) * 2.0;
  float near = 1.0 - smoothstep(12.0, 40.0, length(vSigWorld - cameraPosition));
  diffuseColor.rgb *= mix(0.86, 0.62 + 0.42 * smoothstep(0.0, 0.55, rib), near);
}`,
      roughnessmap_fragment: /* glsl */ `
{
  float m = vSigInfo.x;
  roughnessFactor = m < 0.5 ? 0.32 : m < 1.5 ? 0.5 : m < 2.5 ? 0.3 : m < 3.5 ? 0.42 : m < 4.5 ? 0.12 : m < 5.5 ? 0.92 : m < 6.5 ? 0.45 : m < 7.5 ? 0.3 : m < 8.5 ? 0.5 : m < 9.5 ? 0.78 : 0.5;
}`,
      metalnessmap_fragment: /* glsl */ `
{
  float m = vSigInfo.x;
  metalnessFactor = (m > 2.5 && m < 3.5) ? 0.55 : (m > 5.5 && m < 6.5) ? 0.35 : (m > 6.5 && m < 7.5) ? 0.7 : m > 9.5 ? 0.3 : 0.0;
}`,
      emissivemap_fragment: /* glsl */ `
{
  float lit = sigLow(vSigInfo.y);
  float lamps = clamp(uLampsOn, 0.0, 1.0);
  vec3 c = diffuseColor.rgb;
  // a white panel at the light of a dark one would burn out and swallow its own lettering
  if (lit > 0.5 && lit < 1.5) totalEmissiveRadiance += c * 1.6 / (1.0 + 1.8 * dot(c, vec3(0.2126, 0.7152, 0.0722))) * lamps;
  else if (lit > 1.5 && lit < 2.5) totalEmissiveRadiance += c * (0.35 + 1.4 * lamps);
  else if (lit > 5.5 && lit < 6.5) totalEmissiveRadiance += c * 0.5 * lamps;
  // (a pale page behind glass glows softly, so that its print stays readable; a coloured tube glows in full)
  else if (lit > 6.5) totalEmissiveRadiance += c * (0.3 + 0.9 * lamps) * mix(1.0, 0.32, smoothstep(0.35, 0.7, min(c.r, min(c.g, c.b)))) * sigOpen(vSigInfo.y, vSigInfo.w, uShopHour);
}`,
    },
  });
  return mat;
}

/**
 * The glyph material.
 * @param {ReturnType<typeof makeUniforms>} U
 */
export function makeGlyphMaterial(U) {
  const mat = new MeshStandardMaterial({
    roughness: 0.55, metalness: 0, transparent: true, depthWrite: false, side: FrontSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  mat.name = 'signage.glyphs';
  extendMaterial(mat, {
    id: 'signage-glyphs',
    uniforms: { uSigFade: U.uSigFade, uSigFadeClose: U.uSigFadeClose, uSigAwning: U.uSigAwning, uLampsOn: U.uLampsOn, uShopHour: U.uShopHour, uSigAtlas: U.uSigAtlas, uSigAtlasInfo: U.uSigAtlasInfo },
    vertexHeader: /* glsl */ `
attribute vec3 iPos;
attribute vec3 iRight;
attribute vec3 iUp;
attribute float iCell;
attribute vec4 iColor;
attribute vec4 iInfo;
uniform float uSigAwning;
uniform float uShopHour;
uniform vec3 uSigAtlasInfo;
varying vec2 vSigUv;
varying vec4 vSigColor;
varying vec4 vSigInfo;
varying vec4 vSigQ;
varying vec3 vSigWorld;
#include <vw_signage>`,
    vertex: {
      beginnormal_vertex: {
        replace: /* glsl */ `
vec3 sigN = cross(iRight, iUp);
vec3 objectNormal = sigN * inversesqrt(max(dot(sigN, sigN), 1e-12));
#ifdef USE_TANGENT
  vec3 objectTangent = vec3(1.0, 0.0, 0.0);
#endif`,
      },
      begin_vertex: {
        replace: /* glsl */ `
vec3 transformed = iPos + iRight * position.x + iUp * position.y;
{
  float cell = floor(iCell + 0.5);
  float cx = mod(cell, uSigAtlasInfo.x);
  float cy = floor(cell / uSigAtlasInfo.x + 1e-4);
  vSigUv = vec2((cx + position.x) * uSigAtlasInfo.y, (cy + 1.0 - position.y) * uSigAtlasInfo.z);
  vSigColor = iColor;
  vSigInfo = iInfo;
  vec2 half2 = 0.5 * vec2(length(iRight), length(iUp));
  vSigQ = vec4((position.xy * 2.0 - 1.0) * half2, half2);
  float gVis = sigLow(iInfo.w);
  if (gVis > 0.5 && gVis < 1.5 && uSigAwning < 0.5) transformed = vec3(0.0);
  if (gVis > 3.5 && gVis < 5.5 && (sigOpen(iInfo.y, iInfo.w, uShopHour) > 0.5) != (gVis < 4.5)) transformed = vec3(0.0);
}`,
      },
      project_vertex: 'vSigWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;',
    },
    fragmentHeader: /* glsl */ `
uniform sampler2D uSigAtlas;
uniform vec2 uSigFade;
uniform vec2 uSigFadeClose;
uniform float uLampsOn;
uniform float uShopHour;
varying vec2 vSigUv;
varying vec4 vSigColor;
varying vec4 vSigInfo;
varying vec4 vSigQ;
varying vec3 vSigWorld;
#include <vw_signage>`,
    fragment: {
      color_fragment: /* glsl */ `
float sigAlpha;
float sigGlow = 0.0;
float sigCore = 1.0; // share of the letter itself in what is drawn, the rest is the dark rim round it
{
  float d = texture2D(uSigAtlas, vSigUv).r;
  float t = 0.5 - (vSigInfo.z - 128.0) / 256.0;
  float w = max(fwidth(d) * 0.75, 1e-3);
  float mode = vSigInfo.x;
  vec3 c = sigLinear(vSigColor.rgb);
  float lamps = clamp(uLampsOn, 0.0, 1.0);
  if (mode > 4.5) {
    // the light of a lit sign on the wall round it, only after dark
    float e = clamp(length(max(abs(vSigQ.xy) - vSigQ.zw + ${GLOW_EDGE.toFixed(2)}, 0.0)) / ${GLOW_EDGE.toFixed(2)}, 0.0, 1.0);
    sigAlpha = 0.42 * (1.0 - e) * (1.0 - e) * lamps;
    sigGlow = 1.0;
  } else if (mode > 1.5 && mode < 2.5) {
    // halo: a soft glow on the wall behind the letters, only after dark
    sigAlpha = smoothstep(t - 0.32, t + 0.02, d) * 0.7 * lamps;
    sigGlow = 1.0;
  } else {
    sigAlpha = smoothstep(t - w, t + w, d);
    float litC = sigLow(vSigInfo.y);
    // the tubes of an «Открыто» sign whose shop is closed are dark glass
    if (litC > 6.5 && sigOpen(vSigInfo.y, vSigInfo.w, uShopHour) < 0.5) c = c * 0.1 + 0.015;
    if (mode < 0.5 && litC > 0.5 && litC < 1.5) {
      // a letter lit from inside sits in a dark can: by night its rim keeps the strokes and the letters apart
      float a = max(sigAlpha, smoothstep(t - 0.17 - w, t, d) * 0.62 * lamps * (1.0 - smoothstep(0.2, 0.42, w)));
      sigCore = sigAlpha / max(a, 1e-3);
      sigAlpha = a;
      c *= sigCore;
    }
    if (mode > 3.5) c *= 0.72 + 0.28 * smoothstep(t + w, t + 0.1, d);
    if (mode > 2.5 && mode < 3.5) c = mix(c, vec3(1.0), 0.35 * (1.0 - lamps));
  }
  sigAlpha *= vSigColor.a * sigFade(vSigWorld, sigClass(vSigInfo.w) > 0.5 ? uSigFadeClose : uSigFade);
  if (sigAlpha < 0.01) discard;
  diffuseColor.rgb = c;
  diffuseColor.a = sigAlpha;
}`,
      roughnessmap_fragment: 'if (vSigInfo.x > 3.5) roughnessFactor = 0.3;',
      metalnessmap_fragment: 'if (vSigInfo.x > 3.5) metalnessFactor = 0.25;',
      emissivemap_fragment: /* glsl */ `
{
  float lit = sigLow(vSigInfo.y);
  float lamps = clamp(uLampsOn, 0.0, 1.0);
  vec3 c = diffuseColor.rgb;
  float k = 0.0;
  // Far down the street a letter is a stroke of a pixel or less, and what the eye keeps of it is its light; from the
  // pavement opposite the same light would melt the letters together (bloom starts at 1.25).
  float far = smoothstep(25.0, 120.0, length(vSigWorld - cameraPosition));
  if (lit > 0.5 && lit < 1.5) {
    // the face is acrylic with lamps behind it: by night its colour is that of the light, not of the paint
    if (vSigInfo.x < 0.5) c *= clamp(0.85 / max(max(c.r, max(c.g, c.b)) / max(sigCore, 1e-3), 0.02), 1.0, 4.0);
    // the sides of the letters let little of it out
    k = (vSigInfo.x > 0.5 && vSigInfo.x < 1.5 ? 0.35 : mix(1.05, 2.4, far)) * lamps;
  }
  else if (lit > 1.5 && lit < 2.5) k = 0.5 + 1.6 * lamps;
  else if (lit > 2.5 && lit < 3.5) k = 0.5 + mix(1.6, 3.0, far) * lamps;
  else if (lit > 3.5 && lit < 4.5) k = 1.8 * lamps;
  else if (lit > 4.5 && lit < 6.5) k = (vSigInfo.x > 4.5 ? 1.0 : mix(1.1, 1.7, far)) * lamps;
  else if (lit > 6.5) k = (0.7 + 1.1 * lamps) * sigOpen(vSigInfo.y, vSigInfo.w, uShopHour);
  totalEmissiveRadiance += c * k;
  if (sigGlow > 0.5) diffuseColor.rgb *= 0.15;
}`,
    },
  });
  return mat;
}

/**
 * The atlas as a texture (one channel, mipmapped).
 * @param {{metrics: Object, data: Uint8Array}} atlas
 * @returns {DataTexture}
 */
export function makeAtlasTexture(atlas) {
  const m = atlas.metrics;
  const tex = new DataTexture(atlas.data, m.width, m.height, RedFormat, UnsignedByteType);
  tex.flipY = false;
  tex.generateMipmaps = true;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.unpackAlignment = 1;
  tex.name = 'signage.atlas';
  tex.needsUpdate = true;
  return tex;
}

let quad = null;
function quadPositions() {
  if (!quad) quad = new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]);
  return quad;
}

/**
 * The body mesh of a tile from the worker's MeshData.
 * @param {Object} data
 * @param {import('three').Material} material
 * @returns {Mesh}
 */
export function bodyMesh(data, material) {
  const g = geometryFromMeshData(data, { aInfo: 4 });
  const mesh = new Mesh(g, material);
  mesh.name = 'signage.body';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * The glyph mesh of a tile: one instanced quad per letter.
 * @param {Object} data GlyphWriter data
 * @param {import('three').Material} material
 * @returns {Mesh}
 */
export function glyphMesh(data, material) {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(quadPositions(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('iPos', new InstancedBufferAttribute(data.iPos, 3));
  g.setAttribute('iRight', new InstancedBufferAttribute(data.iRight, 3));
  g.setAttribute('iUp', new InstancedBufferAttribute(data.iUp, 3));
  g.setAttribute('iCell', new InstancedBufferAttribute(data.iCell, 1));
  g.setAttribute('iColor', new InstancedBufferAttribute(data.iColor, 4, true));
  g.setAttribute('iInfo', new InstancedBufferAttribute(data.iInfo, 4, false));
  g.instanceCount = data.count;
  const b = data.bounds;
  const min = new Vector3(b[0], b[1], b[2]);
  const max = new Vector3(b[3], b[4], b[5]);
  g.boundingBox = new Box3(min, max);
  const c = min.clone().add(max).multiplyScalar(0.5);
  g.boundingSphere = new Sphere(c, c.distanceTo(max) + 0.5);
  g.userData.bytes = data.iPos.byteLength * 3 + data.iCell.byteLength + data.iColor.byteLength * 2;
  const mesh = new Mesh(g, material);
  mesh.name = 'signage.glyphs';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 2;
  return mesh;
}

