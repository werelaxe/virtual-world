/**
 * Roof shading: a shader extension stacked on the building material (`applyRoofMaterial(material, ctx)`).
 *
 * It shades every surface whose code in `aSurf.x` is 64..127 (the roofs and the roofscape written by
 * geom/roofscape.js, where the codes and the meaning of `uv`, `aSurf.y`, `aSurf.z` are documented) and leaves
 * all other surfaces exactly as the extensions before it made them. For its own surfaces it starts again from
 * the vertex colour, so it does not matter what a wall extension did to an unknown code.
 *
 * What it draws (docs/style/architecture.md 2.5, 5.4):
 * - sheet metal: standing seams every 0.55-0.70 m up the slope (the pitch comes with the vertex), lap joints
 *   every 1.4-2.0 m staggered from pan to pan, sheets of slightly different tone, oil-canning (every pan
 *   reflects a slightly different part of the sky), rust streaks, patches of new sheets, faded paint, the
 *   slanted ridge of the built-in gutter on the lowest metre, roof windows on present-day mansards;
 * - felt and gravel on flat roofs, zinc scales, green copper, gilding, glass roofs;
 * - plaster and brick of the chimney stacks with their flues, sheet-metal caps, zinc drainpipes with joints and
 *   clamps, dormer fronts with louvres;
 * - cut-outs: the roof-edge rail, snow guards, aerials, ladders (lines never thinner than a pixel; what is
 *   thinner in truth dissolves by dithering instead of growing heavier).
 *
 * Metal reflects the sky, so a roof gleams towards a low sun and when it is wet (`uWetness`), and gilding is a
 * metal that shows the sky, the city under it and a sharp sparkling sun. When the scene has a reflection
 * environment (`scene.environment`, made by the sky system) three.js reflects it with the roof's own F0 and
 * roughness and this extension only scales that reflection per surface; without one the reflection is added by
 * hand from the sky colours of `ctx.env.uniforms`.
 *
 * Brightness: a roof faces the whole sky and the sun at once, so under the same light it is far brighter than
 * a wall. Sheet metal in a city is also grimy. The palette colours of architecture.md 5.4 are kept in the data
 * (`color` attribute) and weathered down here (`METAL_GRIME`, an estimate tuned until roofs seen from the air
 * read mid-grey and dark red-brown, as in aerial photographs, instead of white).
 *
 * `RAIL` surfaces are raised here in the vertex shader (see roofscape.js); the default depth material does not
 * raise them, so they cast no shadow.
 */
import { Color, Vector3, Vector4 } from 'three';
import { extendMaterial } from '../core/shader.js';
import { coverageMaterial, coverageUniform } from '../render/coverage.js';
import { theCity } from '../cities/index.js';

/** Id of the extension on the material. */
export const ROOF_EXT_ID = 'vw-roof';

const VERTEX_HEADER = /* glsl */ `
attribute vec4 aSurf;
attribute float aSeed;
varying vec4 vRoofSurf;
varying vec2 vRoofUv;
varying float vRoofSeed;
varying vec3 vRoofWPos;`;

const VERTEX_BEGIN = /* glsl */ `
vRoofSurf = aSurf;
vRoofUv = uv;
vRoofSeed = aSeed;
if (aSurf.x > 75.5 && aSurf.x < 76.5) transformed.y += uv.y;
else if (aSurf.x > 76.5 && aSurf.x < 77.5) transformed += normal * 0.06;`;

const VERTEX_PROJECT = /* glsl */ `
#ifdef USE_BATCHING
vRoofWPos = (modelMatrix * batchingMatrix * vec4(transformed, 1.0)).xyz; // mid tiles: facade/midBatch.js
#else
vRoofWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#endif`;

const FRAGMENT_HEADER = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform float uSunIntensity;
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyHorizonSun;
uniform vec3 uSkyGlow;
uniform vec4 uSkyShape;
uniform vec3 uAmbientGround;
uniform float uWetness;
varying vec4 vRoofSurf;
varying vec2 vRoofUv;
varying float vRoofSeed;
varying vec3 vRoofWPos;
#include <vw_noise>
// weathering of sheet metal, see the file header (estimates)
#define METAL_GRIME 0.75
#define METAL_GRIME_FRESH 0.82

// The sky in a direction, from the shared sky colours: what a roof reflects.
vec3 roofSky(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  vec2 sd = uSunDir.xz / max(length(uSunDir.xz), 1e-4);
  vec2 hd = d.xz / max(length(d.xz), 1e-4);
  float az = pow(clamp(dot(hd, sd) * 0.5 + 0.5, 0.0, 1.0), max(uSkyShape.z, 0.5));
  vec3 hor = mix(uSkyHorizon, uSkyHorizonSun, az);
  vec3 c = mix(uSkyZenith, hor, pow(1.0 - up, max(uSkyShape.x, 1.0)));
  c += uSkyGlow * (uSkyShape.w * az * pow(1.0 - up, max(uSkyShape.y, 1.0)));
  // below the horizon: the city, darker than the sky above it
  vec3 below = uAmbientGround * 0.55 + hor * 0.12;
  return mix(c, below, smoothstep(0.0, -0.25, d.y));
}
// Coverage of a line of half width hw (in the units of d) at distance d from its axis; px = units per pixel.
// A line thinner than a pixel keeps a pixel of width and loses strength instead.
float roofLine(float d, float hw, float px) {
  float w = max(hw, 0.5 * px);
  return (1.0 - smoothstep(w - 0.5 * px, w + 0.5 * px, d)) * min(1.0, hw / (0.5 * px));
}
float roofDither(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}
#include <vw_coverage>`;

const FRAGMENT_COLOR = /* glsl */ `
float roofCode = floor(vRoofSurf.x + 0.5);
bool roofOn = roofCode > 63.5 && roofCode < 127.5;
float roofRough = 0.9;
vec3 roofF0 = vec3(0.04);
float roofDiff = 1.0;
float roofEnv = 0.0;
vec2 roofBump = vec2(0.0);
if (roofOn) {
  #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
    diffuseColor.rgb = diffuse * vColor.rgb;
  #endif
  vec3 rc = diffuseColor.rgb;
  float rP = floor(vRoofSurf.y + 0.5);
  int rF = int(floor(vRoofSurf.z + 0.5));
  float rSeed = floor(vRoofSeed * 1024.0 + 0.5);
  vec2 ruv = vRoofUv;
  vec2 rfw = fwidth(ruv) + 1e-5;
  float rPx = max(rfw.x, rfw.y);
  float rWet = clamp(uWetness, 0.0, 1.0);
  float rLuma = dot(rc, vec3(0.3, 0.59, 0.11));

  if (roofCode < 64.5 || (roofCode > 68.5 && roofCode < 69.5)) {
    // ---- standing-seam sheet metal (64), the same on a dome with the seams along the meridians (69)
    bool rDome = roofCode > 68.5;
    bool rLow = (rF & 16) != 0;
    bool rPaint = (rF & 4) != 0;
    bool rFresh = (rF & 32) != 0;
    float pitch = clamp(rP, 40.0, 90.0) * 0.01;
    float s = ruv.x / pitch;
    float fs = rfw.x / pitch;
    float pan = floor(s);
    float ds = fract(s) - 0.5;
    float dSeam = (0.5 - abs(ds)) * pitch;
    float lap = 1.4 + 0.6 * vwHash12(vec2(rSeed, 3.0));
    float lv = ruv.y / lap + vwHash12(vec2(pan, rSeed));
    float sheet = floor(lv);
    float dLap = (0.5 - abs(fract(lv) - 0.5)) * lap;
    float hSheet = vwHash12(vec2(pan * 1.7 + 3.0, sheet * 2.3 + rSeed));
    float hPan = vwHash12(vec2(pan, rSeed + 11.0));
    float fine = 1.0 - smoothstep(0.3, 0.8, max(fs, rfw.y / lap));
    float finePan = 1.0 - smoothstep(0.25, 0.55, fs);
    float fineN = 1.0 - smoothstep(0.08, 0.3, fs);

    // weather: soot and grime, large soft stains, darker towards the eaves where water runs, then the tone of
    // every sheet and of every pan (from afar the pans are what makes the roof read as ribbed metal)
    float stain = vwFbm2(ruv * vec2(0.23, 0.16) + rSeed * 0.71);
    float blot = vwFbm2(ruv * vec2(0.07, 0.05) + rSeed * 0.37 + 17.0);
    rc *= (rFresh ? METAL_GRIME_FRESH : METAL_GRIME) * (0.82 + 0.3 * stain) * (0.86 + 0.24 * blot);
    rc *= 1.0 - 0.1 * (1.0 - smoothstep(0.0, 2.5, ruv.y)) * (rDome || rLow ? 0.0 : 1.0);
    rc *= 1.0 + ((hSheet - 0.5) * 0.12) * fine + (hPan - 0.5) * 0.12 * finePan;

    if (rPaint) {
      // old paint fades and chalks in patches
      float fade = smoothstep(0.35, 0.8, vwFbm2(ruv * vec2(0.5, 0.3) + rSeed * 1.3));
      rc = mix(rc, mix(vec3(rLuma), rc, 0.62) * 1.2 + 0.012, fade * 0.65);
    }
    if ((rF & 2) != 0) {
      // patches of new sheets: single ones and whole repaired fields
      float field = vwHash12(vec2(floor(s / 2.0), floor(lv / 2.0)) + rSeed * 5.0);
      float one = step(0.975, hSheet) * fine;
      float renew = max(step(0.955, field) * (1.0 - smoothstep(1.5, 4.0, rPx)), one);
      rc = mix(rc, vec3(0.27, 0.295, 0.31) * (0.6 + 0.12 * hSheet), renew * 0.8);
      rPaint = rPaint && renew < 0.5;
    }
    float seamOn = 1.0;
    float gutter = 0.0;
    float gutterSide = 0.0;
    if (!rLow && !rDome) {
      // the built-in gutter: a ridge slanting to the funnels across the lowest metre of the slope
      float gl = 13.0 + 7.0 * vwHash12(vec2(rSeed, 7.0));
      float gv = 0.3 + 0.5 * abs(fract(ruv.x / gl + vwHash12(vec2(rSeed, 9.0))) * 2.0 - 1.0);
      float gd = ruv.y - gv;
      gutter = roofLine(abs(gd), 0.03, rfw.y) * (1.0 - smoothstep(0.15, 0.5, rfw.y));
      gutterSide = gd;
      seamOn = smoothstep(-0.02, 0.02, gd);
      rc *= 1.0 - 0.3 * gutter;
      // water and dirt stand behind it
      rc *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.25, gd)) * step(0.0, gd);
    }
    // the seam with the thin shadow it casts: a line that stays as a faint stripe while a pan is 2 px wide
    float seam = roofLine(dSeam, 0.02, rfw.x) * seamOn * (1.0 - smoothstep(0.35, 0.7, fs));
    float lapLine = roofLine(dLap, 0.008, rfw.y) * fine * seamOn;
    float strength = rLow ? 0.55 : 1.0;
    rc *= 1.0 - (0.45 * seam + 0.11 * lapLine) * strength;

    if ((rF & 1) != 0) {
      // rust: streaks down the slope, more along the seams and the joints
      float streak = vwNoise2(vec2(ruv.x * 2.3 + rSeed, ruv.y * 0.21));
      float area = vwNoise2(ruv * 0.19 + rSeed * 0.37);
      float rust = smoothstep(0.62, 0.92, streak * 0.55 + area * 0.62);
      rust = max(rust, (seam + lapLine) * smoothstep(0.4, 0.75, area));
      rc = mix(rc, vec3(0.254, 0.102, 0.045) * (0.8 + 0.4 * streak), rust * 0.65);
      rFresh = rFresh && rust < 0.3;
    }

    // relief: the seams stand 25 mm high; pans are never flat (oil-canning)
    float band = 1.0 - smoothstep(0.012, 0.045, dSeam);
    roofBump.x += sign(ds) * 0.85 * band * fineN * seamOn * strength;
    roofBump += vec2(hPan - 0.5, hSheet - 0.5) * vec2(0.1, 0.07) * fine;
    roofBump += (vec2(vwNoise2(ruv * vec2(1.6, 0.55) + rSeed), vwNoise2(ruv * vec2(1.4, 0.6) + rSeed + 31.0)) - 0.5) * 0.09 * (1.0 - smoothstep(0.4, 1.2, rPx));
    roofBump.y -= sign(gutterSide) * 0.7 * gutter;

    roofRough = rFresh ? 0.52 : rPaint ? 0.72 : 0.66;
    roofF0 = vec3(rFresh ? 0.12 : rPaint ? 0.04 : 0.075);
    roofEnv = rFresh ? 0.62 : rPaint ? 0.3 : 0.42;

    if ((rF & 8) != 0) {
      // roof windows of a present-day mansard, in the steep slope
      float wu = ruv.x / 2.6 + vwHash12(vec2(rSeed, 5.0));
      float wx = (fract(wu) - 0.5) * 2.6;
      float wy = ruv.y - 1.15;
      float has = step(vwHash12(vec2(floor(wu), rSeed + 2.0)), 0.8);
      float glass = (1.0 - smoothstep(0.40 - rfw.x, 0.40 + rfw.x, abs(wx))) * (1.0 - smoothstep(0.58 - rfw.y, 0.58 + rfw.y, abs(wy))) * has;
      float frame = (1.0 - smoothstep(0.47 - rfw.x, 0.47 + rfw.x, abs(wx))) * (1.0 - smoothstep(0.65 - rfw.y, 0.65 + rfw.y, abs(wy))) * has;
      rc = mix(rc, vec3(0.2, 0.21, 0.22), frame);
      rc = mix(rc, vec3(0.03, 0.04, 0.05), glass);
      roofRough = mix(roofRough, 0.12, glass);
      roofF0 = mix(roofF0, vec3(0.06), glass);
      roofEnv = mix(roofEnv, 1.25, glass);
      roofBump *= 1.0 - frame;
    }
    // wet metal is darker and shines
    rc *= 1.0 - 0.16 * rWet;
    roofRough = mix(roofRough, 0.22, rWet * 0.85);
    roofEnv = mix(roofEnv, 1.15, rWet);
    roofF0 = max(roofF0, vec3(0.07 * rWet));
  } else if (roofCode < 65.5) {
    // ---- flat roof: roofing felt in strips, or gravel
    float rNear = 1.0 - smoothstep(0.08, 0.4, rPx);
    float stain = vwFbm2(ruv * 0.21 + rSeed * 0.3);
    float pud = smoothstep(0.6, 0.7, vwFbm2(ruv * 0.11 + rSeed * 1.7 + 40.0));
    if (rP > 0.5) {
      rc *= 0.84 + 0.2 * stain + 0.22 * (vwNoise2(ruv * 11.0) - 0.5) * rNear;
    } else {
      vec2 q = vec2(ruv.x, ruv.y + 3.0 * vwHash12(vec2(floor(ruv.x), rSeed)));
      float strip = roofLine(0.5 - abs(fract(q.x) - 0.5), 0.02, rfw.x) * (1.0 - smoothstep(0.3, 0.8, rfw.x));
      float endJoint = roofLine((0.5 - abs(fract(q.y / 8.0) - 0.5)) * 8.0, 0.02, rfw.y) * (1.0 - smoothstep(0.3, 0.8, rfw.y));
      float blk = vwHash12(floor(ruv / vec2(3.0, 5.0)) + rSeed);
      rc *= 0.78 + 0.42 * stain;
      rc *= blk > 0.86 ? 1.3 : blk < 0.1 ? 0.78 : 1.0;
      rc *= 1.0 - 0.3 * max(strip, endJoint);
      rc *= 0.96 + 0.08 * vwNoise2(ruv * 7.0) * rNear;
    }
    rc *= 1.0 - 0.3 * rWet;
    float water = pud * max(rWet, 0.2);
    rc *= 1.0 - 0.35 * water;
    roofRough = mix(0.94, 0.12, water);
    roofEnv = water * 1.1 + 0.12 * rWet;
  } else if (roofCode < 66.5) {
    // ---- zinc scales
    vec2 cell = vec2(0.24, 0.17);
    float row = floor(ruv.y / cell.y);
    float su = ruv.x / cell.x + 0.5 * mod(row, 2.0);
    vec2 sc = vec2(fract(su) - 0.5, fract(ruv.y / cell.y));
    float fine = 1.0 - smoothstep(0.25, 0.7, rPx / cell.y);
    float notch = smoothstep(0.5 - 0.22 * (1.0 - sc.y), 0.5, abs(sc.x));
    float lip = 1.0 - smoothstep(0.0, 0.3, sc.y);
    float h = vwHash12(vec2(floor(su), row) + rSeed);
    rc *= 1.0 + ((h - 0.5) * 0.22 - 0.3 * lip * (1.0 - notch) - 0.35 * notch * (1.0 - sc.y)) * fine;
    rc *= 0.92 + 0.16 * vwFbm2(ruv * 0.4 + rSeed);
    roofBump.y += (0.5 - sc.y) * 0.5 * fine * (1.0 - smoothstep(0.1, 0.3, rPx / cell.y));
    rc *= 1.0 - 0.15 * rWet;
    roofRough = mix(0.6, 0.25, rWet);
    roofF0 = vec3(0.08);
    roofEnv = mix(0.5, 1.0, rWet);
  } else if (roofCode < 67.5) {
    // ---- gilding: a metal. Leaf laid in sheets over ribs along the meridians, never quite flat
    float s = ruv.x / 0.48;
    float fs = rfw.x / 0.48;
    float ds = fract(s) - 0.5;
    float dSeam = (0.5 - abs(ds)) * 0.48;
    float fineN = 1.0 - smoothstep(0.08, 0.3, fs);
    float band = 1.0 - smoothstep(0.01, 0.04, dSeam);
    roofBump.x += sign(ds) * 0.6 * band * fineN;
    // hammered sheets: facets a few pixels across at any distance, so the sun breaks into sparks
    float lod = exp2(floor(log2(max(rPx * 2.5, 0.02))));
    vec2 gp = floor(ruv / lod);
    roofBump += (vwHash22(gp + rSeed) - 0.5) * 0.3;
    roofBump += (vec2(vwNoise2(ruv * 0.9 + rSeed), vwNoise2(ruv * 0.9 + rSeed + 17.0)) - 0.5) * 0.25;
    rc *= 0.95 + 0.1 * vwHash12(vec2(floor(s), floor(ruv.y / 0.6)) + rSeed) * fineN;
    rc *= 1.0 - 0.25 * roofLine(dSeam, 0.008, rfw.x) * (1.0 - smoothstep(0.4, 1.0, fs));
    roofF0 = vec3(1.0, 0.77, 0.32);
    roofDiff = 0.42;
    roofRough = 0.3;
    roofEnv = 1.0;
  } else if (roofCode < 68.5) {
    // ---- green copper
    float s = ruv.x / 0.6;
    float fs = rfw.x / 0.6;
    float dSeam = (0.5 - abs(fract(s) - 0.5)) * 0.6;
    float run = vwNoise2(vec2(ruv.x * 3.1 + rSeed, ruv.y * 0.27));
    rc *= 0.86 + 0.3 * run;
    rc = mix(rc, rc * vec3(0.72, 0.78, 0.74), smoothstep(0.55, 0.9, vwFbm2(ruv * 0.35 + rSeed)));
    rc *= 1.0 - 0.3 * roofLine(dSeam, 0.014, rfw.x) * (1.0 - smoothstep(0.45, 1.1, fs));
    roofBump.x += sign(fract(s) - 0.5) * 0.7 * (1.0 - smoothstep(0.012, 0.045, dSeam)) * (1.0 - smoothstep(0.08, 0.3, fs));
    rc *= 1.0 - 0.15 * rWet;
    roofRough = mix(0.78, 0.3, rWet);
    roofEnv = mix(0.22, 0.9, rWet);
  } else if (roofCode < 70.5) {
    // ---- glass roof: panes in iron bars
    vec2 q = ruv / vec2(0.75, 1.6);
    vec2 qf = fwidth(q) + 1e-5;
    vec2 qd = 0.5 - abs(fract(q) - 0.5);
    float bars = max(roofLine(qd.x * 0.75, 0.025, rfw.x), roofLine(qd.y * 1.6, 0.025, rfw.y)) * (1.0 - smoothstep(0.4, 1.0, max(qf.x, qf.y)));
    float h = vwHash12(floor(q) + rSeed);
    vec3 glassCol = mix(vec3(0.035, 0.05, 0.058), rc * 0.5, 0.35) * (0.8 + 0.4 * h);
    rc = mix(glassCol, vec3(0.2, 0.21, 0.21), bars);
    roofRough = mix(0.1, 0.6, bars);
    roofF0 = vec3(0.06);
    roofEnv = mix(1.3, 0.3, bars);
    roofBump += (vwHash22(floor(q) + rSeed) - 0.5) * 0.03;
  } else if (roofCode < 72.5) {
    // ---- masonry of the roofscape: chimney stacks, firewall crests, parapets, machine rooms
    float rNear = 1.0 - smoothstep(0.03, 0.15, rPx);
    if (rF == 1) {
      // top of a stack: the flues
      float fx = abs(fract(ruv.x / 0.36 + 0.5) - 0.5) * 0.36;
      float flue = (1.0 - smoothstep(0.09 - rfw.x, 0.09 + rfw.x, fx)) * (1.0 - smoothstep(0.1 - rfw.y, 0.1 + rfw.y, abs(ruv.y)));
      rc *= 0.8;
      rc = mix(rc, vec3(0.012), flue);
    } else if (rP > 0.5 && rP < 1.5) {
      // bare brick
      float course = ruv.y / 0.075;
      float bu = ruv.x / 0.26 + 0.5 * mod(floor(course), 2.0);
      float mortar = max(roofLine((0.5 - abs(fract(course) - 0.5)) * 0.075, 0.006, rfw.y), roofLine((0.5 - abs(fract(bu) - 0.5)) * 0.26, 0.006, rfw.x)) * rNear;
      float h = vwHash12(vec2(floor(bu), floor(course)) + rSeed);
      rc *= 1.0 + (h - 0.5) * 0.3 * rNear;
      rc = mix(rc, vec3(0.42, 0.4, 0.37), mortar * 0.7);
      rc *= 0.85 + 0.25 * vwFbm2(ruv * vec2(1.1, 0.7) + rSeed);
    } else if (rP > 1.5) {
      // concrete panel
      rc *= 0.9 + 0.16 * vwFbm2(ruv * 0.9 + rSeed);
      rc *= 1.0 - 0.3 * roofLine((0.5 - abs(fract(ruv.x / 3.0) - 0.5)) * 3.0, 0.012, rfw.x);
    } else {
      // plaster: uneven, streaked by rain and soot
      rc *= 0.84 + 0.26 * vwFbm2(ruv * vec2(1.7, 1.1) + rSeed);
      rc *= 1.0 - 0.22 * smoothstep(0.5, 0.9, vwNoise2(vec2(ruv.x * 5.0 + rSeed, ruv.y * 0.6)));
    }
    rc *= 1.0 - 0.22 * rWet;
    roofRough = 0.92;
  } else if (roofCode < 73.5) {
    // ---- plain sheet metal, weathered like the roof it stands on
    rc *= METAL_GRIME * (0.9 + 0.18 * vwNoise2(ruv * 1.3 + rSeed));
    rc *= 1.0 - 0.12 * rWet;
    roofRough = mix(0.6, 0.25, rWet);
    roofF0 = vec3(0.09);
    roofEnv = mix(0.5, 1.1, rWet);
  } else if (roofCode < 74.5) {
    // ---- drainpipe: sections pushed into each other, clamps to the wall
    float joint = roofLine((0.5 - abs(fract(ruv.y / 1.25 + 0.3) - 0.5)) * 1.25, 0.012, rfw.y);
    float clamp1 = roofLine((0.5 - abs(fract(ruv.y / 1.8 + 0.1) - 0.5)) * 1.8, 0.02, rfw.y);
    float rFar = smoothstep(0.1, 0.4, rfw.y);
    rc *= 1.0 - (0.3 * joint + 0.45 * clamp1) * (1.0 - rFar);
    if (rP < 0.5) {
      rc *= 0.88 + 0.22 * vwNoise2(ruv * vec2(9.0, 2.5) + rSeed);
      roofRough = 0.5;
      roofF0 = vec3(0.12);
      roofEnv = 0.6;
    } else {
      rc *= 0.92 + 0.12 * vwNoise2(ruv * vec2(6.0, 1.5) + rSeed);
      roofRough = 0.7;
      roofEnv = 0.3;
    }
    roofBump.y += (fract(ruv.y / 1.25 + 0.3) - 0.5 < 0.0 ? 1.0 : -1.0) * 0.4 * joint * (1.0 - rFar);
    roofRough = mix(roofRough, 0.25, rWet);
    roofEnv = mix(roofEnv, 1.0, rWet);
  } else if (roofCode < 75.5) {
    // ---- front of a dormer: a small louvred or glazed opening in a frame
    vec2 p = ruv;
    float open;
    float frame;
    if (rP < 0.5) {
      vec2 c = vec2(0.5, 0.3);
      vec2 q1 = (p - c) / 0.5 + c;
      vec2 q2 = (p - c) / 0.66 + c;
      open = step(0.02, q1.y) * step(q1.y, 1.0 - 2.0 * abs(q1.x - 0.5));
      frame = step(-0.02, q2.y) * step(q2.y, 1.0 - 2.0 * abs(q2.x - 0.5));
    } else {
      vec2 d = vec2(abs(p.x - 0.5), p.y - 0.5);
      float r = d.y > 0.0 ? length(d) : d.x;
      open = step(r, 0.26) * step(0.12, p.y);
      frame = step(r, 0.33) * step(0.06, p.y);
    }
    float glazed = step(0.6, vwHash12(vec2(rSeed, 21.0)));
    vec3 inside = mix(vec3(0.03) + vec3(0.1) * step(0.55, fract(p.y * 9.0)), vec3(0.03, 0.04, 0.05), glazed);
    inside = mix(inside, vec3(0.55), glazed * step(abs(p.x - 0.5), 0.02));
    // sheet metal in the roof colour, a lighter frame round the opening
    rc *= METAL_GRIME;
    vec3 trim = rc * 1.25 + 0.01;
    rc = mix(rc * (0.9 + 0.15 * vwNoise2(p * 3.0 + rSeed)), trim, frame);
    rc = mix(rc, inside, open);
    roofRough = mix(0.62, mix(0.9, 0.12, glazed), open);
    roofEnv = mix(0.45, glazed, open);
    roofF0 = vec3(mix(0.08, 0.05, open));
  } else if (roofCode < 76.5) {
    // ---- cut-outs standing on the roof: edge rail (0), snow guard (1), aerial (2)
    // (centimetre bars, mostly thinner than a pixel: the share of the pixel they cover, not dots of a whole one)
    float share = 0.0;
    if (rP < 0.5) {
      // posts at the integers of uv.x, a top bar and a middle bar
      float post = abs(fract(ruv.x + 0.5) - 0.5);
      float bar = min(abs(ruv.y - 0.6), abs(ruv.y - 0.31));
      share = max(roofLine(post, 0.011, rfw.x), roofLine(bar, 0.012, rfw.y));
    } else if (rP < 1.5) {
      float post = abs(fract(ruv.x + 0.5) - 0.5);
      float bar = min(abs(ruv.y - 0.13), abs(ruv.y - 0.06));
      share = max(roofLine(post, 0.02, rfw.x) * step(ruv.y, 0.14), roofLine(bar, 0.014, rfw.y));
    } else {
      // uv.x runs -1..1 over 1.4 m; the height comes in decimetres
      float hgt = floor(vRoofSurf.z + 0.5) * 0.1;
      float x = abs(ruv.x) * 0.7;
      float px = rfw.x * 0.7;
      float down = hgt - ruv.y;
      share = roofLine(x, 0.018, px);
      // the elements of the aerial, shorter towards the top
      float k = floor(down / 0.28);
      float e = abs(down - (k + 0.5) * 0.28);
      if (k < 4.5 && down > 0.0 && x < 0.62 - 0.08 * k) share = max(share, roofLine(e, 0.01, rfw.y));
    }
    // without samples to share out only what covers a fair part of its pixel is drawn: a tenth is a loose dot
    if (uVwA2C < 0.5) share *= smoothstep(0.12, 0.3, share);
    diffuseColor.a = vwCoverage(share, roofDither(gl_FragCoord.xy));
    if (diffuseColor.a <= 0.0) discard;
    roofRough = 0.6;
    roofEnv = 0.2;
  } else if (roofCode < 77.5) {
    // ---- lying on the roof: a steel ladder (0) or the board walk along the ridge (1)
    if (rP < 0.5) {
      float rail = step(0.5 - max(0.07, 0.6 * rfw.x), abs(ruv.x - 0.5));
      float rung = step(abs(fract(ruv.y / 0.33) - 0.5), max(0.05, 1.2 * rfw.y / 0.33));
      float thin = min(1.0, 0.07 / (0.6 * rfw.x));
      diffuseColor.a = vwCoverage(max(rail, rung) * thin, roofDither(gl_FragCoord.xy));
      if (diffuseColor.a <= 0.0) discard;
      roofRough = 0.6;
    } else {
      float board = abs(fract(ruv.y * 3.0) - 0.5);
      float batten = roofLine((0.5 - abs(fract(ruv.x / 0.6) - 0.5)) * 0.6, 0.03, rfw.x);
      rc *= 0.8 + 0.3 * vwNoise2(vec2(ruv.x * 0.7, ruv.y * 9.0) + rSeed);
      rc *= 1.0 - 0.45 * step(board, 0.06) * (1.0 - smoothstep(0.1, 0.3, rfw.y));
      rc *= 1.0 - 0.3 * batten;
      rc *= 1.0 - 0.3 * rWet;
      roofRough = 0.9;
    }
  }
  diffuseColor.rgb = rc;
}`;

const FRAGMENT_ROUGH = /* glsl */ `
if (roofOn) roughnessFactor = roofRough;`;

const FRAGMENT_METAL = /* glsl */ `
if (roofOn) metalnessFactor = 0.0;`;

const FRAGMENT_NORMAL = /* glsl */ `
if (roofOn && dot(roofBump, roofBump) > 1e-7) {
  // tangent frame of the roof's own uv, from derivatives
  vec3 rq0 = dFdx(-vViewPosition);
  vec3 rq1 = dFdy(-vViewPosition);
  vec2 rs0 = dFdx(vRoofUv);
  vec2 rs1 = dFdy(vRoofUv);
  vec3 rn1 = cross(rq1, normal);
  vec3 rn0 = cross(normal, rq0);
  vec3 rT = rn1 * rs0.x + rn0 * rs1.x;
  vec3 rB = rn1 * rs0.y + rn0 * rs1.y;
  float rDet = max(dot(rT, rT), dot(rB, rB));
  if (rDet > 1e-20) {
    float rScale = inversesqrt(rDet);
    normal = normalize(normal - (rT * roofBump.x + rB * roofBump.y) * rScale);
  }
}`;

const FRAGMENT_EMISSIVE = /* glsl */ `
if (roofOn) totalEmissiveRadiance = emissive;`;

const FRAGMENT_LIGHTS = /* glsl */ `
if (roofOn) {
  material.specularColor = roofF0;
  material.specularColorBlended = roofF0;
  material.specularF90 = 1.0;
  material.metalness = 0.0;
  material.diffuseColor = diffuseColor.rgb * roofDiff;
  material.diffuseContribution = diffuseColor.rgb * roofDiff;
}`;

// With a reflection environment three.js reflects it with roofF0 and roofRough: scale it per surface.
const FRAGMENT_IBL = /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if (roofOn) radiance *= roofEnv * 1.15;
#endif`;

/**
 * In front of FRAGMENT_IBL where the city asks for it (`roofs.gildSky` of its module): wrinkled leaf mirrors half the city, not a
 * pure blue sky, which turns the shaded side of a golden dome green (the landmark models do the same, landmark/glass.js).
 */
const gildIbl = (sky) => /* glsl */ `
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
if (roofOn && roofCode > 66.5 && roofCode < 67.5) radiance = mix(vec3(dot(radiance, vec3(0.3, 0.59, 0.11))), radiance, ${sky.toFixed(2)});
#endif`;

const FRAGMENT_OPAQUE = /* glsl */ `
#ifndef USE_ENVMAP
if (roofOn && roofEnv > 0.0) {
  vec3 roofN = inverseTransformDirection(normal, viewMatrix);
  vec3 roofV = normalize(cameraPosition - vRoofWPos);
  float roofNV = clamp(dot(roofN, roofV), 0.0, 1.0);
  vec3 roofR = reflect(-roofV, roofN);
  // a rough surface mirrors a blurred sky: lean the ray to the normal, and never look far below the horizon
  roofR = normalize(mix(roofR, roofN, roofRough * roofRough * 0.6));
  float roofSmooth = 1.0 - roofRough;
  vec3 roofFres = roofF0 + (vec3(1.0) - roofF0) * pow(1.0 - roofNV, 5.0) * roofSmooth * sqrt(roofSmooth) * 1.6;
  outgoingLight += roofSky(roofR) * roofFres * roofEnv;
}
#endif`;

/**
 * Stack the roof shading on a building material. Call it once for every material that draws the building
 * meshes (the shared `ctx.world.tiles.materials.building` and anything that replaces it), after the wall
 * extensions: the roof code must run last.
 * @template {import('three').Material} T
 * @param {T} material a lit three.js material with vertex colours (MeshStandardMaterial)
 * @param {import('../core/engine.js').Ctx} [ctx] gives the shared uniforms of `ctx.env.uniforms`; without it
 *   (tests, previews) daytime constants are used
 * @returns {T} the same material
 */
export function applyRoofMaterial(material, ctx) {
  const u = (ctx && ctx.env && ctx.env.uniforms) || {};
  const pick = (name, fallback) => u[name] || { value: fallback };
  const horizon = pick('uSkyHorizon', new Color(0.66, 0.78, 0.9));
  const { gildSky = 1 } = theCity().roofs;
  return extendMaterial(coverageMaterial(material), {
    id: ROOF_EXT_ID,
    uniforms: {
      uVwA2C: coverageUniform,
      uSunDir: pick('uSunDir', new Vector3(0.3, 0.8, 0.5).normalize()),
      uSunColor: pick('uSunColor', new Color(1, 0.96, 0.9)),
      uSunIntensity: pick('uSunIntensity', 3),
      uSkyZenith: pick('uSkyZenith', new Color(0.16, 0.36, 0.72)),
      uSkyHorizon: horizon,
      uSkyHorizonSun: u.uSkyHorizonSun || horizon,
      uSkyGlow: pick('uSkyGlow', new Color(1, 0.7, 0.45)),
      uSkyShape: pick('uSkyShape', new Vector4(3, 6, 2, 0)),
      uAmbientGround: pick('uAmbientGround', new Color(0.42, 0.4, 0.37)),
      uWetness: pick('uWetness', 0),
    },
    vertexHeader: VERTEX_HEADER,
    vertex: { begin_vertex: VERTEX_BEGIN, project_vertex: VERTEX_PROJECT },
    fragmentHeader: FRAGMENT_HEADER,
    fragment: {
      color_fragment: FRAGMENT_COLOR,
      roughnessmap_fragment: FRAGMENT_ROUGH,
      metalnessmap_fragment: FRAGMENT_METAL,
      normal_fragment_maps: FRAGMENT_NORMAL,
      emissivemap_fragment: FRAGMENT_EMISSIVE,
      lights_physical_fragment: FRAGMENT_LIGHTS,
      lights_fragment_maps: { after: gildSky < 1 ? gildIbl(gildSky) + FRAGMENT_IBL : FRAGMENT_IBL },
      opaque_fragment: { before: FRAGMENT_OPAQUE },
    },
  });
}
