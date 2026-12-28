/**
 * The grain of the granite and of the asphalt seen close comes from the photo textures (src/render/phototex.js).
 *
 * Materials of the stone frame of the water: one lit granite material for walls, parapets, pedestals, steps,
 * bridge piers and decks (what a vertex is made of is in `aEmb.y`, KIND of patterns.js), one iron material for
 * the real railing geometry, and the alpha-textured material of the far railing cards.
 *
 * `aEmb`: x = metres along the bank or bridge, y = KIND, z = a random number per piece (on bridge decks: the
 * distance from the axis in metres).
 */
import { MeshLambertMaterial, Vector3, DoubleSide, CanvasTexture, LinearMipmapLinearFilter, LinearFilter, ClampToEdgeWrapping, SRGBColorSpace } from 'three';
import { extendMaterial, worldPosExt } from '../../core/shader.js';
import { PHOTO, PHOTO_UNIFORMS } from '../../render/phototex.js';
import { drawPattern } from './patterns.js';

const STONE_EXT = {
  id: 'vw-embankment-stone',
  vertexHeader: /* glsl */ `
    attribute vec3 aEmb;
    varying vec3 vEmb;`,
  vertex: {
    begin_vertex: /* glsl */ `vEmb = aEmb;`,
  },
  fragmentHeader: /* glsl */ `
    uniform float uEmbTop;
    uniform float uEmbWater;
    uniform float uWetness;
    uniform float uSnow;
    uniform float uLampsOn;
    uniform vec3 uLawnTint;
    varying vec3 vEmb;
    varying vec3 vVwWorldPos;
    varying vec3 vVwWorldNormal;
    #include <vw_noise>
    #include <vw_photo>
    vec3 embTilt = vec3(0.0); // tilt of the normal in the world
    `,
  fragment: {
    color_fragment: /* glsl */ `
      float embKind = floor(vEmb.y + 0.5);
      float embU = vEmb.x;
      vec3 embP = vVwWorldPos;
      vec3 embC = diffuseColor.rgb;
      vec3 embGlow = vec3(0.0);
      float embAa = fwidth(embP.y) + fwidth(embU) + 0.0004;
      float embAz = fwidth(vEmb.z) + 0.0004;
      vec2 embCut = vec2(0.0); // where in the photograph a block was cut
      if (embKind < 2.5) {
        // Coursed granite. Canal walls: nine courses of 0.3 m; the Neva: six of 0.46 m; ashlar: one tall course
        // of long blocks (parapets). Running bond, blocks picked from three tones (street.md 7.2).
        float embCh = embKind < 0.5 ? 0.3056 : (embKind < 1.5 ? 0.4583 : 3.0);
        float embBl = embKind < 0.5 ? 0.9 : (embKind < 1.5 ? 1.5 : 2.0);
        float embV = (uEmbTop - embP.y) / embCh;
        float embRow = floor(embV);
        float embRr = vwHash12(vec2(embRow, 7.0 + floor(vEmb.z * 16.0)));
        float embLen = embBl * (0.75 + 0.5 * embRr);
        float embUu = embU / embLen + embRr * 7.0 + 0.5 * mod(embRow, 2.0);
        float embH = vwHash12(vec2(floor(embUu), embRow) + floor(vEmb.z * 64.0));
        embCut = vwHash22(vec2(floor(embUu), embRow) + 5.0);
        vec3 embTone;
        if (embKind < 0.5) embTone = embH < 0.6 ? vec3(0.392, 0.333, 0.287) : (embH < 0.9 ? vec3(0.539, 0.361, 0.296) : vec3(0.333, 0.323, 0.296));
        else embTone = mix(vec3(0.462, 0.301, 0.254), vec3(0.392, 0.291, 0.258), embH);
        // weathered stone: the tones of neighbouring blocks differ less than fresh samples of them would
        embTone = mix(embKind < 0.5 ? vec3(0.42, 0.34, 0.29) : vec3(0.43, 0.297, 0.256), embTone, 0.45) * 0.8;
        embC = embTone * (0.92 + 0.16 * vwHash12(vec2(floor(embUu) + 3.0, embRow)));
        float embJy = min(fract(embV), 1.0 - fract(embV)) * embCh;
        float embJx = min(fract(embUu), 1.0 - fract(embUu)) * embLen;
        float embJoint = 1.0 - smoothstep(0.006, 0.006 + embAa * 1.5, min(embJy, embJx));
        embJoint *= 1.0 - smoothstep(0.03, 0.12, embAa);
        embC = mix(embC, vec3(0.155, 0.122, 0.112), embJoint * 0.85);
        // grain, and streaks of weather running down the face
        embC *= 0.86 + 0.28 * vwNoise2(vec2(embU * 5.0, embP.y * 5.0));
        embC *= 0.88 + 0.24 * vwNoise2(vec2(embU * 0.9, embP.y * 0.12) + vEmb.z * 13.0);
        if (embKind > 1.5) {
          // A parapet is one course of big blocks at eye level, a slab of one colour without its age: blotches a hand
          // to a metre across, dark runs from under the cap, dirt of the road along the foot, greyer than a quarry face.
          embC = mix(vec3(dot(embC, vec3(0.3, 0.59, 0.11))), embC, 0.72);
          embC *= 0.92 + 0.2 * vwHash12(vec2(floor(embUu) + 11.0, 3.0));
          embC *= 0.84 + 0.2 * vwNoise2(vec2(embU * 1.9, embP.y * 2.6) + 3.0) + 0.2 * vwNoise2(vec2(embU * 9.0, embP.y * 7.0));
          embC *= 1.0 - 0.2 * smoothstep(0.5, 0.85, vwNoise2(vec2(embU * 2.7, embP.y * 0.35 + 9.0)));
          embC *= 0.8 + 0.2 * smoothstep(0.02, 0.4, embP.y - uEmbTop - 0.3 + 0.2 * (vwNoise2(vec2(embU * 1.1, 5.0)) - 0.5));
        }
        // The foot of the wall (street.md 7.1): dark and green with algae for 0.35 m over the water, an uneven
        // edge; above it the stone that high water wets, darker than the dry wall up to the high-water mark, and a
        // paler line of salts where that mark dries.
        float embHw = embP.y - uEmbWater + 0.1 * (vwNoise2(vec2(embU * 0.7, 3.0)) - 0.5) + 0.04 * (vwNoise2(vec2(embU * 4.3, 1.0)) - 0.5);
        float embFar = 1.0 - smoothstep(0.02, 0.1, embAa);
        if (embKind < 1.5) {
          // moss in the joints of the lower courses and in damp patches higher up
          float embDamp = smoothstep(0.5, 0.78, vwNoise2(vec2(embU * 0.33, embP.y * 0.5) + vEmb.z * 5.0));
          float embMossy = embJoint * max(1.0 - smoothstep(0.5, 1.3, embHw), embDamp * 0.7);
          embC = mix(embC, vec3(0.085, 0.13, 0.045), embMossy * 0.7);
          // rust that runs down from every mooring ring (rings stand half a pitch in, every 16 m: build.js)
          float embRu = (fract(embU / 16.0) - 0.5) * 16.0;
          float embRy = uEmbTop + 0.3 - 1.33 - (embKind > 0.5 ? 0.2 : 0.0) - embP.y;
          // (never zero or less, as it would be far above a ring on a tall wall: smoothstep between equal edges is a NaN)
          float embRw = max(0.02, 0.07 + 0.05 * embRy + 0.03 * vwNoise2(vec2(embU * 9.0, embP.y * 1.3)));
          float embRust = (1.0 - smoothstep(embRw * 0.4, embRw, abs(embRu + 0.03 * sin(embP.y * 7.0)))) * smoothstep(-0.02, 0.06, embRy) * (1.0 - smoothstep(0.5, 1.9, embRy));
          embC = mix(embC, vec3(0.2, 0.085, 0.035), embRust * 0.62 * embFar);
          // a drain mouth in three of four stretches of 48 m (street.md 7.1: every 40-80 m), half way between two
          // rings and just above the water: a dark hole in an iron rim, a wet run and slime below it
          float embDc = floor(embU / 48.0);
          float embDh = vwHash12(vec2(embDc, 5.0 + floor(vEmb.z * 64.0)));
          if (embDh > 0.25) {
            vec2 embDd = vec2(embU - (embDc * 48.0 + 32.0), embP.y - (uEmbWater + 0.62 + 0.3 * embDh));
            float embDr = length(embDd);
            float embRun = (1.0 - smoothstep(0.08, 0.2 - 0.1 * min(embDd.y, 0.0), abs(embDd.x + 0.02 * sin(embP.y * 9.0)))) * step(embDd.y, 0.0) * embFar;
            embC = mix(embC, vec3(0.16, 0.075, 0.03), embRun * 0.6);
            embC = mix(embC, vec3(0.2, 0.1, 0.05), (1.0 - smoothstep(0.19, 0.22, embDr)) * embFar);
            embC = mix(embC, vec3(0.012, 0.012, 0.011), (1.0 - smoothstep(0.16, 0.18, embDr)) * embFar);
          }
        }
        // (the band of 0.35 m is the bible's; the wet stone and the mark of high water above it are estimates)
        float embWetZone = 1.0 - smoothstep(0.75, 1.0, embHw);
        embC *= 1.0 - 0.24 * embWetZone;
        float embAlgae = 1.0 - smoothstep(0.3, 0.48, embHw);
        embC = mix(embC, vec3(0.085, 0.1, 0.052) * (0.75 + 0.5 * vwNoise2(vec2(embU * 2.0, embP.y * 6.0))), embAlgae * 0.9);
        float embTide = smoothstep(0.9, 0.99, embHw) * (1.0 - smoothstep(1.0, 1.2, embHw));
        embC = mix(embC, embC * 1.14 + 0.018, embTide * 0.5);
      } else if (embKind < 3.5) {
        // dressed granite: crowns, caps, pedestals
        embC *= 0.86 + 0.28 * vwNoise2(embP.xz * 6.0 + embP.y * 6.0);
        embC *= 0.94 + 0.12 * vwNoise2(embP.xz * 0.8 + embP.y * 1.7);
      } else if (embKind < 4.5) {
        // iron: as painted
      } else if (embKind < 5.5) {
        // a grass bank that turns to wet earth at the water
        float embG = vwNoise2(embP.xz * 1.7) * 0.6 + vwNoise2(embP.xz * 9.0) * 0.4;
        // the colour of the lawns, #6A8446 in June (street.md 11.5), as dull as they are (roads/groundShader.js)
        embC = vec3(0.1441, 0.2307, 0.0612) * uLawnTint;
        embC = mix(vec3(dot(embC, vec3(0.3, 0.59, 0.11))), embC, 0.72) * vec3(1.05, 0.98, 1.0) * (0.7 + 0.6 * embG);
        float embWet = 1.0 - smoothstep(0.15, 0.7, embP.y - uEmbWater + 0.3 * (embG - 0.5));
        embC = mix(embC, vec3(0.13, 0.105, 0.07) * (0.7 + 0.5 * embG), embWet);
      } else if (embKind < 6.5) {
        // sand
        embC *= 0.85 + 0.3 * vwNoise2(embP.xz * 3.0);
        embC = mix(embC, embC * 0.6, 1.0 - smoothstep(0.1, 0.5, embP.y - uEmbWater));
      } else if (embKind < 7.5) {
        // lantern glass: lit with the street lamps
        embGlow = vec3(1.0, 0.62, 0.25) * (2.2 * uLampsOn);
        embC = mix(embC, vec3(0.9, 0.8, 0.6), 0.5);
      } else if (embKind < 8.5) {
        // gilding
        embC *= 0.9 + 0.3 * vwNoise2(embP.xz * 20.0 + embP.y * 20.0);
      } else if (embKind < 9.5) {
        // steps and landings: granite slabs with joints across the way
        float embS = embU / 1.2;
        float embJ = 1.0 - smoothstep(0.004, 0.004 + embAa * 1.5, min(fract(embS), 1.0 - fract(embS)) * 1.2);
        embC *= 0.86 + 0.28 * vwNoise2(embP.xz * 6.0);
        embC = mix(embC, vec3(0.155, 0.122, 0.112), embJoint0(embJ, embAa));
      } else if (embKind < 10.5) {
        // painted steel of bridge spans: riveted panels
        float embPanel = fract(embU / 3.0);
        float embRib = 1.0 - smoothstep(0.012, 0.012 + embAa, min(embPanel, 1.0 - embPanel) * 3.0);
        embRib *= 1.0 - smoothstep(0.05, 0.3, embAa);
        embC *= 0.9 + 0.2 * vwNoise2(vec2(embU * 0.6, embP.y * 2.0));
        embC = mix(embC, embC * 0.6, embRib);
        if (vVwWorldNormal.y < -0.5) {
          // a deck from below (x along the bridge, z across it, metres): the bottom flanges of the main girders every
          // 2.4 m and the cross girders between them, the deck plate dark behind them, darkest beside the webs
          float embAcr = abs(fract(vEmb.z / 2.4) - 0.5) * 2.4;
          float embAlo = abs(fract(embU / 4.8) - 0.5) * 4.8;
          float embFl = 1.0 - smoothstep(0.2, 0.21 + embAz, embAcr);
          float embCr = 1.0 - smoothstep(0.11, 0.12 + embAa, embAlo);
          float embIn = 0.22 + 0.3 * smoothstep(0.15, 1.0, embAcr) * smoothstep(0.1, 1.2, embAlo);
          float embSeam = 1.0 - smoothstep(0.02, 0.03 + embAz, abs(embAcr - 0.13));
          embC *= mix(mix(embIn, 0.62, embCr), 1.05 - 0.3 * embSeam * (1.0 - smoothstep(0.02, 0.1, embAz)), embFl);
        }
        // rust weeping from the lower edge
        embC = mix(embC, vec3(0.2, 0.1, 0.05), 0.22 * vwNoise2(vec2(embU * 1.3, embP.y * 0.4)) * smoothstep(0.4, 0.9, vwNoise2(vec2(embU * 0.21, 1.0))));
      } else if (embKind < 11.5) {
        // roadway of a bridge: asphalt
        embC *= 0.88 + 0.24 * vwNoise2(vec2(embU, vEmb.z) * 7.0);
        embC *= 0.93 + 0.14 * vwNoise2(vec2(embU, vEmb.z) * 0.5);
      } else if (embKind < 12.5) {
        // footway of a bridge: granite slabs 0.75 x 0.5 in running bond
        vec2 embQ = vec2(embU / 0.75, vEmb.z / 0.5);
        embQ.x += 0.5 * mod(floor(embQ.y), 2.0);
        vec2 embF = min(fract(embQ), 1.0 - fract(embQ)) * vec2(0.75, 0.5);
        float embJ = 1.0 - smoothstep(0.004, 0.004 + embAa * 1.5, min(embF.x, embF.y));
        embCut = vwHash22(floor(embQ) + 5.0);
        embC *= 0.86 + 0.2 * vwHash12(floor(embQ)) + 0.1 * vwNoise2(vec2(embU, vEmb.z) * 8.0);
        embC = mix(embC, vec3(0.155, 0.122, 0.112), embJoint0(embJ, embAa));
      } else if (embKind < 13.5) {
        // plank deck: boards across the way
        float embB = embU / 0.16;
        float embJ = 1.0 - smoothstep(0.004, 0.004 + embAa * 1.5, min(fract(embB), 1.0 - fract(embB)) * 0.16);
        embC *= 0.75 + 0.4 * vwHash12(vec2(floor(embB), 2.0)) + 0.15 * vwNoise2(vec2(embU * 3.0, vEmb.z * 20.0));
        embC = mix(embC, embC * 0.3, embJoint0(embJ, embAa));
      }
      float embPk = embKind < 3.5 || abs(embKind - 9.0) < 0.5 || abs(embKind - 11.5) < 1.0 ? vwPhotoNear(embP) : 0.0;
      if (embPk > 0.0) {
        // up close the stone is a photograph of flamed granite, cut anew for every block
        bool embFlat = abs(vVwWorldNormal.y) > 0.7;
        vec2 embPl = vec2(embP.x, -embP.z);
        vec2 embPq = embFlat ? embPl : vec2(embU, embP.y);
        VwPhoto embPh;
        if (abs(embKind - 11.0) < 0.5) embPh = vwPhotoSpread(${PHOTO.asphalt}, embPq, dFdx(embPq), dFdy(embPq), embPk);
        else embPh = vwPhoto(embKind < 3.5 ? ${PHOTO.graniteRed} : ${PHOTO.graniteGrey}, embPq, dFdx(embPq), dFdy(embPq), vec2(1.0, 0.0), embCut, embPk);
        embC *= embPh.col;
        vec3 embT = vec3(vVwWorldNormal.z, 0.0, -vVwWorldNormal.x);
        embTilt = embFlat ? vec3(embPh.tilt.x, 0.0, -embPh.tilt.y) : (embT * embPh.tilt.x + vec3(0.0, embPh.tilt.y, 0.0)) * (1.0 - 0.6 * uWetness);
      }
      if (embKind < 3.5 && embPk < 1.0) {
        // rapakivi granite (street.md 7.2): pale feldspar ovoids and dark specks in the pink ground, seen up
        // close only (faded out before they shimmer)
        vec2 embQ2 = vec2(embU + 0.37 * embP.y, embP.y + 0.5 * (embP.x + embP.z));
        float embFine = (1.0 - smoothstep(0.006, 0.03, embAa)) * (1.0 - embPk);
        float embOv = smoothstep(0.64, 0.72, vwNoise2(embQ2 * 34.0 + vEmb.z * 31.0));
        float embDark = smoothstep(0.72, 0.8, vwNoise2(embQ2 * 90.0 + 5.0));
        embC = mix(embC, embC * vec3(1.18, 1.1, 1.04), embOv * embFine * 0.5);
        embC = mix(embC, embC * 0.6, embDark * embFine * 0.35);
      }
      embC *= mix(1.0, 0.72, uWetness * step(embKind, 3.5) + uWetness * step(8.5, embKind));
      embC = mix(embC, vec3(0.86, 0.88, 0.92), uSnow * smoothstep(0.55, 0.9, vVwWorldNormal.y));
      diffuseColor.rgb = embC;`,
    normal_fragment_maps: 'normal = normalize(normal + (viewMatrix * vec4(embTilt, 0.0)).xyz);',
    emissivemap_fragment: /* glsl */ `totalEmissiveRadiance += embGlow;`,
  },
};

// helper function used by the extension above
const STONE_FN = /* glsl */ `
    float embJoint0(float j, float aa) { return j * 0.8 * (1.0 - smoothstep(0.03, 0.12, aa)); }`;

/**
 * The granite material (MeshLambertMaterial with vertex colours).
 * @param {import('../../core/engine.js').Ctx} ctx
 * @returns {MeshLambertMaterial}
 */
export function createStoneMaterial(ctx) {
  const eu = ctx.env.uniforms;
  const m = new MeshLambertMaterial({ vertexColors: true });
  m.name = 'embankment-stone';
  extendMaterial(m, worldPosExt);
  extendMaterial(m, {
    ...STONE_EXT,
    fragmentHeader: STONE_EXT.fragmentHeader + STONE_FN,
    uniforms: {
      // top of the first course: under the crown stone of a wall whose top is the pavement
      uEmbTop: { value: ctx.city.curbHeight - 0.3 },
      uEmbWater: { value: ctx.city.waterLevel },
      uWetness: eu.uWetness,
      uSnow: eu.uSnow,
      ...PHOTO_UNIFORMS,
      uLampsOn: eu.uLampsOn || eu.uNight,
      // the season of the lawns, set by the vegetation (vegetation/ground.js): the banks turn with them
      uLawnTint: eu.uLawnTint || (eu.uLawnTint = { value: new Vector3(1, 1, 1) }),
    },
  });
  return m;
}

/** Iron of the real railing geometry: flat ribbons are drawn double-sided; the colour comes per instance. */
export function createIronMaterial() {
  const m = new MeshLambertMaterial({ color: 0xffffff, side: DoubleSide });
  m.name = 'railing-iron';
  return m;
}

/**
 * Texture of a far railing card: the pattern painted white on transparent.
 * @param {{clear: number, height: number, prims: Array[]}} pattern
 * @returns {CanvasTexture}
 */
export function createCardTexture(pattern) {
  const aspect = pattern.clear / pattern.height;
  const h = 256;
  const w = aspect > 3 ? 1024 : 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  drawPattern(canvas.getContext('2d'), pattern, w, h);
  const tex = new CanvasTexture(canvas);
  tex.name = 'railing-card';
  tex.colorSpace = SRGBColorSpace;
  tex.wrapS = ClampToEdgeWrapping;
  tex.wrapT = ClampToEdgeWrapping;
  tex.minFilter = LinearMipmapLinearFilter;
  tex.magFilter = LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  return tex;
}

/** Material of the far cards: iron colour per instance, coverage from the texture. */
export function createCardMaterial(texture) {
  const m = new MeshLambertMaterial({ color: 0xffffff, map: texture, transparent: true, alphaTest: 0.03, side: DoubleSide, depthWrite: false });
  m.name = 'railing-card';
  return m;
}
