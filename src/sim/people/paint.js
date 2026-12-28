/**
 * What the fragment shader of the two near levels paints on a person (render.js): the face on the places of the master head, hair in strands, cloth with
 * its folds (cloth.js), seams, pockets, buttons, prints. Everything works in the figure's own metres (`vPedLoc`: the bone's frame) or along the cloth
 * (`vPedUv`), and nothing is drawn finer than a pixel. GLSL only; the codes of the garments are those of outfit.js.
 */
import { BONE, REGION, FEAT } from './model.js';
import { CUT, PATTERN, LEGS, SHOE } from './outfit.js';
import { SLOPE } from './cloth.js';

export const PERSON_FRAG_HEADER = /* glsl */ `
uniform sampler2D uPedCloth;
float pedSpec = 0.0;
float pedGloss = 16.0;
vec2 pedSlope = vec2(0.0);
/** What the light falls on (0 cloth, 1 skin, 2 hair), how open the point is to the light around it, the way of the strands. */
int pedKind = 0;
float pedOcc = 1.0;
vec3 pedStrands = vec3(0.0);

float pedHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float pedNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pedHash(i), pedHash(i + vec2(1.0, 0.0)), f.x), mix(pedHash(i + vec2(0.0, 1.0)), pedHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** Indigo: greyer than its dye, white thread showing where it is worn. */
vec3 pedDenim(vec3 c, float twill, float wear, float k) {
  float l = dot(c, vec3(0.3, 0.55, 0.15));
  c = mix(vec3(l), c, 0.62);
  return mix(c * (0.7 + 0.34 * twill * k + 0.12 * (1.0 - k)), mix(vec3(l), c, 0.6) * 1.9 + 0.014, clamp(wear, 0.0, 0.85));
}
/** A line of half-width w round d = 0, never thinner than a pixel: it fades instead. */
float pedLine(float d, float w, float px) { float s = max(w, 0.55 * px); return (1.0 - smoothstep(s * 0.6, s * 0.6 + max(0.6 * w, 0.7 * px), abs(d))) * min(1.0, w / s); }
/** The hairline on the master head, millimetres (shapes.js, hairline: the hair is cut along the same line). */
float pedHairline(float ax, float z, float rec) {
  float y = 65.0 + rec * (0.45 + 0.55 * smoothstep(12.0, 42.0, ax));
  y = mix(27.0, y, smoothstep(40.0, 66.0, z));
  y = mix(rec < 0.0 ? 5.0 : -14.0, y, smoothstep(21.0, 37.0, z));
  y = mix(31.0, y, smoothstep(3.0, 9.0, z));
  y = mix(6.0, y, smoothstep(-30.0, -17.0, z));
  y = mix(-40.0, y, smoothstep(-37.0, -27.0, z));
  return mix(y, -63.0, (1.0 - smoothstep(-54.0, -42.0, z)) * (1.0 - smoothstep(38.0, 62.0, ax)));
}
/**
 * How a person takes the light of the sun or a lamp, in place of the plain cosine: skin lets some of it in and gives it back red and soft at the edge of the
 * shade; cloth has a nap; hair shines in a band across the strands, once in the light's colour and once, wider, in its own (after Kajiya and Kay).
 */
void RE_Direct_Person(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  float nl = dot(geometryNormal, directLight.direction);
  vec3 w = pedKind == 1 ? vec3(0.42, 0.17, 0.1) : pedKind == 2 ? vec3(0.4) : vec3(0.1);
  // (gone before the light grazes: from there on the steps of the shadow map show as a row of dashes)
  vec3 d = clamp((vec3(nl) + w) / (1.0 + w), 0.0, 1.0) * smoothstep(-0.04, 0.3, nl);
  // on skin the shade begins over a wider band, and red first: the light that went in comes out again beside where it fell
  // The light goes a few millimetres through skin before it comes out: what is smaller than that (the wing of the nose, the lips, the lids) is
  // hardly modelled by it, the red part least. So the face takes it partly as the round of the whole head would (vPedSoft, render.js).
  if (pedKind == 1) {
    vec3 nv = vec3(nl); float sl = dot(vPedSoft, vPedSoft);
    if (sl > 1e-4) nv = mix(nv, vec3(dot(vPedSoft * inversesqrt(sl), directLight.direction)), vec3(0.53, 0.48, 0.45) * min(sqrt(sl), 1.0));
    // (the red keeps to the edge of the shade: wider, and a face in the sun looks burnt and its shaded half too dark)
    d = clamp((nv + w) / (1.0 + w), 0.0, 1.0) * smoothstep(vec3(-0.05, -0.03, -0.02), vec3(0.3, 0.34, 0.36), nv);
  }
  reflectedLight.directDiffuse += d * mix(1.0, pedOcc, 0.45) * directLight.color * BRDF_Lambert(material.diffuseColor);
  if (pedKind == 2) {
    vec3 hv = directLight.direction + geometryViewDir; float hl = dot(hv, hv);
    if (hl > 1e-6) {
      float th = dot(pedStrands, hv * inversesqrt(hl)); float c1 = clamp(1.0 - (th - 0.06) * (th - 0.06), 0.0, 1.0); float c2 = clamp(1.0 - (th + 0.12) * (th + 0.12), 0.0, 1.0);
      float gate = smoothstep(-0.05, 0.35, nl) * pedOcc;
      reflectedLight.directDiffuse += directLight.color * gate * pedSpec * (vec3(0.026) * exp2(-(1.0 - c1) * 110.0) + (material.diffuseColor * mix(0.55, 0.16, smoothstep(0.08, 0.5, material.diffuseColor.g)) + 0.004) * exp2(-(1.0 - c2) * 22.0));
    }
  }
}
#undef RE_Direct
#define RE_Direct RE_Direct_Person
/** Bend a normal by slopes along the two directions of the cloth's sheet. */
vec3 pedBend(vec3 n, vec3 eye, vec2 uv, vec2 slope, float fd) {
  vec3 q0 = dFdx(eye); vec3 q1 = dFdy(eye); vec2 s0 = dFdx(uv); vec2 s1 = dFdy(uv);
  vec3 a = cross(q1, n); vec3 b = cross(n, q0);
  vec3 t = a * s0.x + b * s1.x; vec3 u = a * s0.y + b * s1.y;
  float lt = dot(t, t); float lu = dot(u, u);
  if (lt < 1e-20 || lu < 1e-20) return n;
  pedStrands = u * inversesqrt(lu);
  vec3 r = n - fd * (t * inversesqrt(lt) * slope.x + u * inversesqrt(lu) * slope.y);
  float l = dot(r, r);
  return l > 1e-8 ? r * inversesqrt(l) : n;
}
`;

const near = '#if PED_DETAIL > 1';

/** The face, in millimetres on the master head: x sideways from the middle, y up from the eyes, z forward from the ears. */
const FACE = /* glsl */ `
    if (pb == ${BONE.HEAD} && pr == ${REGION.SKIN}) {
      float fem = step(0.5, vPedBody.x); float old = vPedBody.y; float kid = vPedBody.z;
      vec3 m = vec3(q.x, q.y - 0.183, -q.z - 0.008) * 1000.0;
      float mx = abs(m.x); float mpx = px * 1000.0; float sg = m.x < 0.0 ? -1.0 : 1.0;
      float fr = smoothstep(34.0, 58.0, m.z);
      float s1 = fract(seed * 13.7); float s2 = fract(seed * 29.3); float s3 = fract(seed * 47.9);
      // (render.js: the lids, the glance, the speaking mouth in one number)
      float talk = floor(vPedBody.w / 256.0); float glance = floor((vPedBody.w - 256.0 * talk) * 0.5);
      float lids = clamp((vPedBody.w - 256.0 * talk - 2.0 * glance) / 0.98, 0.0, 1.0);
      talk /= 15.0; glance = glance / 12.0 - 4.0;
      float fine = nearK * (1.0 - smoothstep(0.5, 1.3, mpx));
      // skin is never one colour: blood in the cheeks, the nose and the ears, paler brow, shade round the eyes, a mottle
      float ch = exp(-dot(vec2((mx - 45.0) / 17.0, (m.y + 31.0) / 15.0), vec2((mx - 45.0) / 17.0, (m.y + 31.0) / 15.0))) * fr;
      float no = exp(-dot(vec2(mx / 13.0, (m.y + 41.0) / 14.0), vec2(mx / 13.0, (m.y + 41.0) / 14.0))) * fr;
      float ea = smoothstep(68.0, 78.0, mx) * smoothstep(-40.0, -20.0, m.y) * (1.0 - smoothstep(26.0, 40.0, m.y));
      col *= mix(vec3(1.0), vec3(1.04, 0.85, 0.83), clamp((0.4 + 0.4 * s1) * ch + 0.5 * no + 0.6 * ea, 0.0, 1.0));
      col *= mix(vec3(1.0), vec3(1.03, 1.02, 0.97), smoothstep(24.0, 48.0, m.y) * fr);
      vec2 so = vec2((mx - 27.0) / 19.0, (m.y + 6.0) / 11.0);
      col *= mix(vec3(1.0), vec3(0.86, 0.78, 0.8), exp(-dot(so, so)) * fr * (0.35 + 0.45 * old + 0.2 * s2));
      col *= 0.95 + 0.1 * pedNoise(m.xy * 0.11 + seed * 90.0);
${near}
      col *= 1.0 + 0.06 * (pedNoise(m.xy * 0.9) - 0.5) * nearK;
      {
        // freckles over the nose and the cheeks of some of the fair; the spots of age on a temple and a cheek; a mole
        float lightSkin = smoothstep(0.3, 0.5, vPedSkin.g);
        // (the square as a product: pow() of a negative base is NaN on Metal and D3D, and the lower face went black there)
        float fkY = (m.y + 24.0) / 26.0;
        float fk = smoothstep(0.6, 0.78, pedNoise(m.xy * 1.45 + seed * 211.0)) * exp(-fkY * fkY) * (1.0 - smoothstep(48.0, 64.0, mx)) * fr;
        col *= mix(vec3(1.0), vec3(0.83, 0.7, 0.58), fk * fine * lightSkin * step(0.8, s3) * (0.5 + 0.5 * s1) * (1.0 - 0.6 * old));
        // (a few and faint: more of them, or darker, and the face looks ill)
        float sp = smoothstep(0.86, 0.94, pedNoise(m.xy * 0.3 + seed * 317.0)) * smoothstep(34.0, 52.0, mx + 0.6 * abs(m.y - 20.0));
        col *= mix(vec3(1.0), vec3(0.93, 0.87, 0.8), sp * smoothstep(0.45, 0.9, old) * (0.4 + 0.6 * nearK));
        vec2 mo = m.xy - vec2((s1 - 0.5) * 86.0, -64.0 + 62.0 * s2);
        col *= 1.0 - 0.55 * (1.0 - smoothstep(0.7, 1.3 + mpx, length(mo))) * step(0.62, s3) * fine * fr;
      }
#endif
      // under the jaw, and down in the collar
      pedKind = 1;
      pedOcc *= 1.0 - 0.5 * smoothstep(-84.0, -116.0, m.y - 0.16 * max(m.z - 20.0, 0.0)) * (1.0 - 0.35 * smoothstep(-128.0, -150.0, m.y)) - 0.22 * smoothstep(-150.0, -186.0, m.y);
      pedOcc *= 1.0 - 0.3 * exp(-dot(vec2((mx - 18.0) / 9.0, (m.y + 2.0) / 10.0), vec2((mx - 18.0) / 9.0, (m.y + 2.0) / 10.0))) * fr;
      // (under a hood the throat is wrapped up)
      if ((pflags & ${FEAT.HOOD}) != 0 && m.y < -100.0 - 0.3 * (60.0 - m.z)) { col = vPedInner * 0.7; pedKind = 0; }
      // the beard: stubble on many men, a full one on some (the corners stand out there: render.js)
      if (fem < 0.5 && kid < 0.05) {
        float side = smoothstep(-6.0, 4.0, m.z);
        float edge = mix(-26.0, -60.0, smoothstep(8.0, 74.0, m.z)) + 4.0 * pedNoise(m.xz * 0.12);
        float bm = (1.0 - smoothstep(edge - 7.0, edge + 3.0, m.y)) * side * smoothstep(-140.0, -124.0, m.y);
        bool full = (pflags & ${FEAT.BEARD}) != 0;
        bm = max(bm, (full ? 1.0 : 0.6) * fr * (1.0 - smoothstep(20.0, 33.0, mx)) * smoothstep(-67.0, -62.0, m.y) * (1.0 - smoothstep(-59.0, -51.0, m.y))); // the moustache
        vec2 lq = vec2(mx / 24.0, (m.y + 72.5) / 9.5);
        bm *= smoothstep(0.8, 1.15, dot(lq, lq));
        float hairy = full ? 0.94 : 0.1 + 0.42 * step(0.45, s3) * s1;
        // the hairs of a beard run down and forward from the cheek to the chin, in locks; its edge is single hairs on the skin
        vec2 bd = vec2(m.x * 0.9 + 0.25 * m.y, m.y * 0.2 - 0.12 * m.z);
        float hs = 0.62 + 0.5 * pedNoise(bd) + 0.5 * (pedNoise(bd * vec2(4.2, 1.3) + 9.0) - 0.5) * fine;
        // (a shaven jaw is a little greyer than the cheek; close by it is the dots of the hairs themselves)
        float gr = mix(1.0, 0.8 + 0.4 * pedNoise(m.xy * 1.9 + m.z * 0.7), fine);
        vec3 shave = mix(vec3(dot(col, vec3(0.33))), col, 0.7) * 0.84;
        if (full) {
          float bedge = smoothstep(0.25, 0.75, bm + 0.45 * (pedNoise(vec2(m.x * 1.7 + m.z, m.y * 0.45)) - 0.5) * fine);
          col = mix(col, vPedHair * hs * (0.72 + 0.34 * smoothstep(-128.0, -70.0, m.y)), clamp(bedge * hairy, 0.0, 1.0));
          pedSpec *= 1.0 - bedge;
          pedBumpH += 0.0011 * (pedNoise(bd * vec2(3.0, 1.0)) - 0.5) * bedge * nearK;
        } else col = mix(col, shave, clamp(bm * hairy * gr, 0.0, 1.0));
      }
      // lips: a bow above, fuller below, a dark line between, soft at the corners
      {
        float u2 = clamp(mx / 25.0, 0.0, 1.2); float ly = m.y + 71.4 - 0.9 * u2 * u2;
        float arch = pow(max(1.0 - u2 * u2, 0.0), 0.62);
        // (who speaks: the lower lip goes down with the jaw, the upper one hardly; between them the dark of the mouth and a little of the teeth)
        float gapW = talk * 3.6 * max(1.0 - 1.25 * u2 * u2, 0.0);
        float lyO = ly + (ly < -0.5 * gapW ? gapW : ly < 0.0 ? -ly : 0.0);
        float th = (1.0 - 0.45 * old) * (0.82 + 0.36 * s2);
        float upE = (6.6 * arch - 1.5 * exp(-mx * mx / 9.0)) * th; float loE = -8.4 * arch * th;
        float w = max(0.9, 0.7 * mpx);
        float lip = smoothstep(loE - w, loE + w, lyO) * (1.0 - smoothstep(upE - w, upE + w, lyO)) * step(u2, 1.0) * fr;
        // the red of the lips is blood under thin skin: redder, not darker, and soft towards its edge
        vec3 lc = vPedSkin * mix(vec3(0.9, 0.6, 0.58), vec3(0.86, 0.55, 0.53), step(0.0, ly)) * (0.94 + 0.12 * pedNoise(vec2(m.x * 1.6, m.y * 0.3)));
        if (vPedIn.w > 1.5) lc = mix(vPedSkin * vec3(0.7, 0.24, 0.26), vec3(0.42, 0.045, 0.06), fract(seed * 71.0));
        col = mix(col, lc, lip * mix(0.6, 0.9, step(1.5, vPedIn.w)) * (0.4 + 0.6 * nearK) * (0.7 + 0.3 * smoothstep(0.0, 2.5, min(lyO - loE, upE - lyO))));
        float ln = pedLine(lyO, 0.55, mpx) * (1.0 - smoothstep(0.7, 0.98, u2)) * fr;
        col *= 1.0 - 0.42 * ln;
        if (gapW > 0.05) {
          float inM = (1.0 - smoothstep(-w * 0.6, w * 0.6, abs(ly + 0.5 * gapW) - 0.5 * gapW)) * fr;
          col = mix(col, mix(vec3(0.035, 0.014, 0.013), vec3(0.42, 0.39, 0.34), 0.7 * smoothstep(-0.55 * gapW, -0.1 * gapW, ly) * (1.0 - smoothstep(0.45, 0.75, u2))), inM);
        }
        pedSpec += 0.1 * lip * (1.0 - step(0.0, ly));
        // the furrow from the nose to the mouth, the shade under the lip, the nostrils
        float fx = 17.0 + (m.y + 44.0) * -0.42; float fs = smoothstep(-80.0, -66.0, m.y) * (1.0 - smoothstep(-48.0, -38.0, m.y));
        col *= 1.0 - (0.05 + 0.24 * old + 0.05 * s2) * (1.0 - kid) * exp(-pow(abs(mx - fx) / 2.6, 2.0)) * fs * fr;
        pedOcc *= 1.0 - 0.1 * exp(-dot(vec2(mx / 14.0, (m.y + 86.0 + gapW) / 5.0), vec2(mx / 14.0, (m.y + 86.0 + gapW) / 5.0))) * fr;
        vec2 ns = vec2((mx - 6.8) / 3.4, (m.y + 51.5) / 2.3);
        col *= 1.0 - 0.5 * exp(-dot(ns, ns)) * fr;
      }
      // the eye between its lids: white in the shade of the lashes, the iris resting on the lower lid, a wet light in it
      {
        float ex = mx - 31.2; float u1 = clamp(ex / 14.4, -1.0, 1.0);
        float ar = pow(max(1.0 - u1 * u1, 0.0), 0.72);
        // (nobody's eyes are wide open at rest: the upper lid lies over the top of the iris, lower with the years)
        float lidH = (4.2 + 1.1 * s1 + 0.7 * kid) * (1.0 - 0.25 * old);
        float cn = -1.6 + 0.9 * u1;
        float loY = cn - 4.3 * pow(max(1.0 - u1 * u1, 0.0), 0.85);
        float upY = mix(loY, cn + lidH * ar, lids);
        float w = max(0.35, 0.6 * mpx);
        float inE = smoothstep(loY - w, loY + w, m.y) * (1.0 - smoothstep(upY - w, upY + w, m.y)) * step(abs(ex), 14.4) * fr;
        // the glance: with the head's turn and a little of one's own (render.js); the iris rests on the lower lid
        vec2 gz = vec2((fract(seed * 7.7) - 0.5) * 1.6 + glance, -0.9 - 1.0 * fract(seed * 17.3));
        vec2 ic = vec2(m.x - sg * 31.0 - gz.x, m.y - gz.y);
        float d = length(ic);
        // the white is in the shade of the lid and the lashes and never white; the eye is a ball: it turns away at the corners
        vec3 ey = vec3(0.5, 0.47, 0.45) * (0.55 + 0.3 * dot(vPedSkin, vec3(0.4, 0.4, 0.2)) + 0.15) * mix(0.4, 1.0, smoothstep(0.0, 4.6, upY - m.y)) * (1.0 - 0.3 * u1 * u1);
        ey *= mix(vec3(1.0), vec3(0.9, 0.62, 0.58), smoothstep(0.62, 1.0, abs(u1)));
        vec3 ir = s2 < 0.36 ? mix(vec3(0.1, 0.16, 0.21), vec3(0.17, 0.2, 0.2), s3) : s2 < 0.56 ? vec3(0.11, 0.12, 0.07) : mix(vec3(0.075, 0.04, 0.022), vec3(0.03, 0.018, 0.012), s3);
        if (dot(vPedHair, vec3(0.33)) < 0.018) ir = vec3(0.028, 0.017, 0.012);
        ir *= 0.75 + 0.6 * smoothstep(1.5, 4.6, d) * (1.0 - smoothstep(4.6, 5.9, d));
        ir = mix(ir, vec3(0.006), 1.0 - smoothstep(1.7, 2.3 + mpx * 0.4, d));
        ey = mix(ey, ir * mix(0.6, 1.0, smoothstep(0.0, 3.0, upY - m.y)), 1.0 - smoothstep(5.6 - 0.5 * mpx, 5.9 + 0.6 * mpx, d));
        ey += vec3(0.75) * (1.0 - smoothstep(0.55, 1.15 + 0.3 * mpx, length(vec2(m.x - sg * 31.0 - 0.45 * gz.x + 1.9, m.y - 0.45 * gz.y - 2.3)))) * step(m.y, upY - 0.6) * nearK * min(1.0, 1.0 / max(mpx, 1.0));
        // (the wet rim of the lower lid)
        ey = mix(ey, vec3(0.5, 0.36, 0.33), 0.55 * pedLine(m.y - loY - 0.5, 0.45, mpx) * nearK);
        col = mix(col, ey, inE * min(1.0, 5.0 / max(mpx * 1.6, 1.0)) * (0.55 + 0.45 * nearK));
        // the lashes, thicker on women; the fold of the lid over them; the lower edge catches a little light
        float la = pedLine(m.y - upY - 0.2, 0.75 + 0.55 * fem, mpx) * (1.0 - smoothstep(0.98, 1.12 + 0.1 * fem, abs(ex / 14.4))) * fr;
        col = mix(col, vec3(0.018, 0.013, 0.011), la * (0.62 + 0.26 * fem));
        float fo = pedLine(m.y - cn - 5.9 * ar - 3.4, 0.7, mpx) * (1.0 - smoothstep(0.75, 1.0, abs(u1))) * fr;
        col *= 1.0 - (0.22 + 0.2 * old) * fo;
        float bg = pedLine(m.y - loY + 4.2, 1.3, mpx) * (1.0 - smoothstep(0.6, 1.0, abs(u1))) * fr;
        col *= 1.0 - (0.06 + 0.2 * old) * (1.0 - kid) * bg;
        // crow's feet
        float cf = smoothstep(47.0, 51.0, mx) * (1.0 - smoothstep(58.0, 64.0, mx)) * (1.0 - smoothstep(4.0, 11.0, abs(m.y + 1.0)));
        col *= 1.0 - 0.3 * old * cf * (0.5 + 0.5 * sin(m.y * 1.7 + (mx - 47.0) * 0.25 * sign(m.y))) * nearK;
      }
#if PED_DETAIL == 1
      // spectacles, painted from the middle level on: a rim, a bridge and the sides, never thinner than they can be seen
      if ((pflags & ${FEAT.GLASSES}) != 0) {
        float gr = length(vec2((mx - 31.5) / 23.5, (m.y + 2.0) / 18.5));
        float rim = max(pedLine((gr - 1.0) * 20.0, 1.3, mpx) * step(m.z, 200.0), max(pedLine(m.y - 1.0, 1.3, mpx) * (1.0 - smoothstep(7.0, 9.0, mx)), pedLine(m.y - 3.0, 1.7, mpx) * smoothstep(53.0, 56.0, mx) * smoothstep(0.0, 8.0, m.z)));
        rim *= max(fr, smoothstep(53.0, 56.0, mx));
        if (vPedHa.w > 0.5) rim = max(rim, (1.0 - smoothstep(1.0, 1.0 + mpx / 20.0, gr)) * fr);
        // (dark panes mirror the sky in their upper half, as the panes of the close level do: PERSON_GLOSS)
        col = mix(col, vPedHa.w > 0.5 ? vec3(0.03, 0.033, 0.04) + vec3(0.085, 0.1, 0.125) * smoothstep(-12.0, 14.0, m.y) : vec3(0.013, 0.012, 0.012), rim * (vPedHa.w > 0.5 ? 0.95 : 0.8));
      }
#endif
      // brows: a soft band of hairs, straighter and heavier on men; grey goes with grey hair
      {
        float bu = (mx - 32.0) / 20.0; float by = 16.8 + 3.6 * fem * s1 - (2.4 + 1.8 * fem) * (bu - 0.25) * (bu - 0.25) - 0.8 * step(0.6, bu);
        float hw = mix(3.0, 1.9, fem) * (1.0 - 0.55 * smoothstep(-0.2, 1.0, bu)) * (0.8 + 0.5 * s2) * (1.0 - 0.35 * kid);
        float br = (1.0 - smoothstep(hw * 0.5, hw + 0.5 + 0.5 * mpx, abs(m.y - by))) * smoothstep(-1.02, -0.8, bu) * (1.0 - smoothstep(0.75, 1.05, bu)) * fr;
        // (hairs that lie outwards and a little up, thin at the outer end; one or two astray)
        br *= mix(1.0, 0.45 + 1.1 * pedNoise(vec2((mx - 0.9 * (m.y - by)) * 2.7, (m.y - by) * 0.55 + mx * 0.12)), fine);
        col = mix(col, min(vPedHair * 0.62, vPedSkin * 0.62), clamp(br, 0.0, 1.0) * (0.85 - 0.25 * fem));
      }
      // the lines of age on the brow
      if (old > 0.05) col *= 1.0 - 0.17 * old * fr * smoothstep(24.0, 30.0, m.y) * (1.0 - smoothstep(50.0, 58.0, m.y)) * (1.0 - smoothstep(30.0, 44.0, mx)) * smoothstep(0.55, 0.95, sin((m.y + 2.0 * sin(mx * 0.09 + s1 * 6.0)) * 0.78)) * nearK;
      // (the brow and the ridge of the nose shine a little more than the rest)
      pedSpec += (0.05 + 0.05 * exp(-pow(mx / 15.0, 2.0)) * smoothstep(-58.0, -36.0, m.y) * (1.0 - smoothstep(48.0, 66.0, m.y)) * (0.6 + 0.8 * s2)) * fr; pedGloss = 10.0;
      // the scalp has the colour of the hair up to its line, thinning out over it: the edge of the hair's own shape is lost in it
      if (m.y > -80.0 && vPedLu.w > 0.0) {
        float bald = step(50.0, vPedCu.w);
        float hs = pedNoise(vec2((m.x + m.z) * 0.55, (m.y - 0.6 * m.z) * 0.13) + seed * 31.0);
        float dh = m.y - pedHairline(mx, m.z, vPedCu.w * (1.0 - bald));
        // (the first hairs stand apart: fine lines of them before the line, the skin between them)
        float h2 = pedNoise(vec2((m.x + 0.4 * m.z) * 1.9, (m.y - 0.6 * m.z) * 0.16) + seed * 17.0);
        float in1 = smoothstep(-10.0, 1.0, dh + (m.z < 0.0 ? 4.0 : 7.0) * (hs - 0.5) + 8.0 * (h2 - 0.5) * fine);
        in1 *= 1.0 - bald * 0.9 * smoothstep(38.0, 58.0, m.y + 9.0 * (hs - 0.5));
        in1 *= 1.0 - step(77.0, mx) * step(-34.0, m.z) * step(m.z, 14.0) * (1.0 - smoothstep(27.0, 31.0, m.y)); // (not on the ears)
        float lu = dot(vPedHair, vec3(0.2126, 0.7152, 0.0722));
        col = mix(col, mix(vec3(lu), vPedHair, 0.82) * (mix(0.62, 0.86, clamp(2.0 * vPedHair.g, 0.0, 1.0)) + 0.4 * hs) * (0.7 + 0.3 * smoothstep(-40.0, 40.0, m.y)), in1 * vPedLu.w * (0.86 + 0.14 * smoothstep(4.0, 14.0, dh)));
        pedSpec *= 1.0 - 0.8 * in1;
      }
    }
    if ((pr == ${REGION.UARM} || pr == ${REGION.FARM} || pr == ${REGION.THIGH} || pr == ${REGION.SHIN}) && distance(vPedCol, vPedSkin) < 0.0015) pedKind = 1;
    if (pr == ${REGION.HANDS}) {
      // between the fingers and up the sleeve it is dark
      float fz = q.z / 0.0186 + 0.02; float gp = (1.0 - smoothstep(0.1, 0.24 + px * 60.0, abs(fract(fz) - 0.5) < 0.5 ? min(fract(fz), 1.0 - fract(fz)) : 0.5)) * step(abs(q.z), 0.024) * (1.0 - smoothstep(-0.1, -0.082, q.y));
      pedOcc *= 1.0 - 0.5 * gp * midK;
      pedOcc *= 1.0 - 0.5 * smoothstep(-0.034, -0.004, q.y) * step(0.5, vPedSk.w);
      if (distance(vPedCol, vPedSkin) < 0.12) {
        // knuckles and finger tips are redder, the backs paler, the tendons and the nails just seen
        pedKind = 1;
        col *= mix(vec3(1.0), vec3(1.03, 0.84, 0.8), 0.5 * (1.0 - smoothstep(-0.165, -0.1, q.y)) + 0.35 * exp(-(q.y + 0.088) * (q.y + 0.088) / 0.000144));
        col *= 1.0 - 0.2 * gp * midK;
        col *= 1.0 + 0.1 * (pedNoise(q.yz * 300.0) - 0.5) * nearK;
        pedBumpH += 0.0007 * cos(q.z * 338.0) * smoothstep(-0.1, -0.075, q.y) * (1.0 - smoothstep(-0.05, -0.03, q.y)) * nearK;
        pedSpec += 0.03;
      }
    }
`;

const HAIR = /* glsl */ `
    if (pr == ${REGION.HAIR} && pb == ${BONE.HEAD} && pmask == 0) {
      // strands along the way the hair lies: locks, then hairs; darker at the roots, a soft ring of light over the crown
      float u = vPedUv.x; float v = vPedUv.y;
      // (render.js: 1 what hangs or is tied, and twice the layer of loose strands, 0 the hair itself)
      float layer = floor(vPedHa.w * 0.5 + 0.01); float hang = vPedHa.w - 2.0 * layer;
      float wv = sin(v * 9.0 + seed * 40.0) * 0.006 + sin(v * 23.0 + u * 60.0) * 0.0018;
      // (locks as wide as a finger and, across them, narrower ones; at the whorl, where they all meet, neither)
      float lock = mix(0.5, 0.55 * pedNoise(vec2((u + wv) * 85.0, v * 4.0 + seed * 7.0)) + 0.45 * pedNoise(vec2((u - 0.6 * wv) * 210.0, v * 7.0 + seed * 11.0)), smoothstep(0.03, 0.22, v));
      float hr = pedNoise(vec2((u + wv) * 520.0, v * 9.0));
      float hk = nearK * (1.0 - smoothstep(0.0012, 0.0035, px));
      pedKind = 2;
#if PED_DETAIL > 1
      {
        // Hair does not end on a line: it ends strand by strand, at the hem of what hangs, at a fringe and where it grows out of the skin (the scalp
        // under it has its colour: FACE). Strands of three widths, each left out once it is finer than a pixel; far off the plain edge.
        float see = 1.0 - smoothstep(0.002, 0.005, px);
        float kA = 1.0 - smoothstep(0.0005, 0.0013, px); float kB = 1.0 - smoothstep(0.0016, 0.0042, px);
        float en = 0.24 * pedNoise(vec2(u * 62.0 + 3.0, seed * 77.0)) + 0.44 * mix(0.5, pedNoise(vec2(u * 400.0, seed * 31.0)), kB) + 0.32 * mix(0.5, pedNoise(vec2(u * 1500.0, seed * 55.0)), kA);
        en = clamp((en - 0.22) / 0.56, 0.0, 1.0);
        // (the end of the strands and over how much of their length they thin out: what hangs, the hair on the skull)
        float last = hang > 0.5 ? 1.04 : 0.585; float over = hang > 0.5 ? 0.13 : 0.04;
        float thin = clamp(1.0 - (last - v) / over, 0.0, 1.0);
        if (see > 0.0 && layer < 0.5 && en < thin * thin * see) discard;
        if (layer > 0.5) {
          // the loose strands that stand off the hair: single ones, a pixel or two wide, that begin and end somewhere; more of them towards the ends,
          // none where they would be dots. They have the colour of the hair under them: face on they are lost in it, at its outline they break it.
          float show = see * (1.0 - smoothstep(0.0022, 0.0034, px));
          float st = pedNoise(vec2(u * 330.0 + 37.0 * layer, seed * 91.0 + 3.0 * layer + v * 1.4));
          float along = pedNoise(vec2(u * 55.0 + 9.0 * layer, v * 7.0 + seed * 13.0));
          float cover = (layer > 1.5 ? 0.2 : 0.3) * (0.55 + 0.45 * smoothstep(0.2, 0.6, v)) * smoothstep(0.02, 0.1, v);
          if (show <= 0.0 || st < 1.0 - cover * show * (0.5 + along) || en < thin * 1.2) discard;
        }
      }
#endif
      // the years: grey hairs among the others, more at the sides than on top
      {
        float old = vPedBody.y;
        float gy = smoothstep(0.12, 0.55, old) * (0.35 + 0.65 * smoothstep(0.1, 0.34, v)) * step(0.12, vPedHair.g + vPedHair.r - 2.0 * vPedHair.b);
        col = mix(col, vec3(0.42, 0.42, 0.41), gy * smoothstep(0.52, 0.7, pedNoise(vec2(u * 330.0, seed * 19.0 + v * 2.0))) * 0.8);
      }
      // (between the locks one looks into the hair: dark, close by)
      float gap = (1.0 - smoothstep(0.2, 0.46, lock)) * midK;
      col *= (0.62 + 0.62 * lock + 0.45 * (hr - 0.5) * hk) * (1.0 - 0.3 * gap);
      col = mix(col, col * vec3(1.16, 1.06, 0.92), smoothstep(0.45, 1.0, v));
      col *= 0.78 + 0.22 * smoothstep(0.0, 0.18, v);
      pedSlope = vec2((lock - 0.5) * 0.8 + (hr - 0.5) * 0.7 * hk, 0.0);
      pedOcc *= (0.65 + 0.45 * lock) * (1.0 - 0.25 * gap);
      pedSpec = 0.45 + 0.4 * lock + 0.9 * (hr - 0.5) * hk;
    }
`;

const CLOTH = /* glsl */ `
    float cl = 0.0; // how much of the folds shows
    bool longTop = fract(vPedMF.z * 0.5) > 0.25;
    bool bare = distance(vPedCol, vPedSkin) < 0.0015 || pr == ${REGION.SKIN} || pr == ${REGION.HANDS};
    bool legP = pr == ${REGION.THIGH} || pr == ${REGION.SHIN} || (pr == ${REGION.HIPS} && pb == ${BONE.PELVIS} && vPedMF.z > 1.5);
    bool arm = pr == ${REGION.UARM} || pr == ${REGION.FARM};
    int cut = int(vPedSk.w + 0.5); int pat = int(vPedHa.w + 0.5); int shoe = int(vPedMF.w + 0.5) / 8; int legs = int(vPedMF.w + 0.5) - 8 * shoe;
    float open = fract(vPedIn.w * 0.5) * 2.0;
    float uu = vPedUv.x; // round the garment 0..1
    if (cloth && !legP && !bare && pmask != ${FEAT.HOOD} && midK > 0.0) {
      bool tr = pb == ${BONE.TORSO} && pr == ${REGION.TOP} && pmask == 0;
      bool tail = pb == ${BONE.SKIRT};
      float ax = abs(q.x); float front = tr || tail ? 1.0 - smoothstep(0.17, 0.2, abs(uu - 0.5)) : 0.0;
      float hy = tail ? q.y - 0.13 : q.y; // metres above the waist, on the tail too
      cl = 1.0;
      if (quilt > 0.5) cl = 0.25;
      else if (cut == ${CUT.COAT} || cut == ${CUT.BLAZER}) cl = tail ? 0.8 : 0.55;
      else if (cut == ${CUT.SWEATER}) cl = 0.7;
      // what the cloth is made of
      vec2 cm = arm ? vec2(uu * 0.31, q.y) : tail ? vec2(uu * 1.12, q.y - 0.13) : vec2(uu * 1.0, q.y);
      if (pat == ${PATTERN.STRIPES}) col = mix(col, vPedInner, smoothstep(0.55, 0.62, abs(fract(cm.y / 0.024) - 0.5) * 2.0) * midK);
      else if (pat == ${PATTERN.CHECK}) {
        vec2 g = abs(fract(cm / 0.052) - 0.5) * 2.0; vec2 g2 = abs(fract(cm / 0.052 + 0.31) - 0.5) * 2.0;
        float k = 0.5 * (smoothstep(0.42, 0.5, g.x) + smoothstep(0.42, 0.5, g.y));
        col = mix(col, vPedInner * 0.8 + col * 0.15, k * 0.75 * midK);
        col = mix(col, col * 1.5 + 0.02, 0.5 * (smoothstep(0.9, 0.95, g2.x) + smoothstep(0.9, 0.95, g2.y)) * midK);
      } else if (pat == ${PATTERN.FLORAL}) {
        vec2 c = cm / 0.034; vec2 id = floor(c); vec2 f = fract(c) - 0.5; float h0 = pedHash(id + floor(seed * 97.0)); float h1 = pedHash(id + 17.0);
        f += (vec2(h0, h1) - 0.5) * 0.5; float a = f.x * f.x + f.y * f.y; float pet = 0.05 + 0.03 * sin(5.0 * (f.x + 0.3 * h1) * 6.0) * sin(f.y * 26.0);
        col = mix(col, mix(vPedInner, vec3(0.75, 0.7, 0.62), step(0.6, h1)), (1.0 - smoothstep(pet, pet + 0.03, a)) * 0.85 * midK);
      } else if (pat == ${PATTERN.MELANGE}) col *= 1.0 + 0.32 * (pedNoise(cm * vec2(900.0, 260.0)) - 0.5) * nearK + 0.14 * (pedNoise(cm * 70.0) - 0.5);
      else if (pat == ${PATTERN.BLOCK} && !tail) col = mix(col, vPedInner, smoothstep(0.0, 0.002 + px, (arm ? q.y + 0.09 : hy - 0.24)) * midK);
      if (pat == ${PATTERN.PRINT} && tr && uu > 0.25 && uu < 0.75) {
        // a print on the chest: a block of shapes or two lines of letters
        vec2 c = vec2(q.x, q.y - 0.215); float s1 = fract(seed * 53.0);
        vec2 sz = s1 < 0.5 ? vec2(0.085, 0.022) : vec2(0.07, 0.075);
        vec2 e = c / sz; float inB = step(abs(e.x), 1.0) * step(abs(e.y), 1.0);
        vec2 cell = s1 < 0.5 ? vec2(e.x * 6.0, e.y * 1.0) : e * 2.5; vec2 id = floor(cell); vec2 f = abs(fract(cell) - 0.5);
        float gl = step(f.x, 0.36) * step(f.y, 0.4) * step(0.35, pedHash(floor(cell * vec2(3.0, 3.0)) + floor(seed * 211.0)));
        if (s1 >= 0.5) gl = 1.0 - smoothstep(0.62, 0.66, length(e) + 0.25 * sin(atan(e.y, e.x + 1e-4) * (3.0 + floor(s1 * 8.0))));
        vec3 ink = dot(col, vec3(0.33)) > 0.25 ? vPedInner * 0.7 : mix(vec3(0.75, 0.73, 0.68), vPedInner, 0.35);
        col = mix(col, ink, inB * gl * 0.9 * midK);
      }
      if (cut == ${CUT.DENIM}) {
        float tw = pedNoise(vec2((cm.x + cm.y) * 620.0, (cm.x - cm.y) * 160.0));
        col = pedDenim(col, tw, 0.18 + 0.3 * fract(seed * 37.0) + (pedFold.a - 0.5) * 0.8, nearK);
      }
      // the weave: wool is mottled, cotton even
      if (quilt < 0.5) col *= 1.0 + (cut == ${CUT.COAT} || cut == ${CUT.BLAZER} ? 0.16 : 0.07) * (pedNoise(cm * 420.0) - 0.5) * nearK + 0.09 * (pedNoise(cm * 24.0 + seed * 9.0) - 0.5);
      if (cut == ${CUT.SWEATER}) {
        // stocking stitch: rows of little arrows
        vec2 k = vec2(cm.x / 0.0075, cm.y / 0.0062); float sx = abs(fract(k.x) - 0.5); float st = abs(fract(k.y + sx * 1.3) - 0.5) * 2.0;
        float kk = nearK * (1.0 - smoothstep(0.0015, 0.004, px)); col *= 1.0 + (0.2 * st - 0.1 - 0.25 * smoothstep(0.4, 0.5, sx)) * kk;
        pedBumpH += 0.0008 * st * kk;
      }
      if (quilt > 0.5) {
        // down in channels, narrow ones or as wide as a hand: gone before they are finer than three pixels (from afar they were a sailor's stripes)
        float qn = fract(seed * 19.7); float qw = 0.05 + 0.085 * qn * qn + 0.02 * qn; float qk = (1.0 - smoothstep(0.12, 0.3, px / qw)) * midK;
        float qb = fract((q.y + 0.004 * sin(cm.x * 19.0 + seed * 30.0)) / qw + 0.3); float puff = sqrt(max(sin(qb * 3.14159265), 0.0));
        float qs = 2.0 * qb - 1.0; pedSlope.y += (0.6 + 0.35 * fract(seed * 43.0)) * qs * (0.35 + 0.65 * abs(qs)) * qk; col *= mix(0.98, mix(0.76, 1.03, puff), qk);
        pedSpec = 0.14; pedGloss = 10.0;
        col *= 1.0 + 0.12 * (pedNoise(vec2(cm.x * 40.0, cm.y * 25.0)) - 0.5) * midK; pedSlope += (vec2(pedNoise(cm * vec2(46.0, 60.0)), pedNoise(cm * vec2(60.0, 40.0) + 7.0)) - 0.5) * 0.5 * nearK;
      }
      // seams at the sides and at the armhole, hems, cuffs
      float sm = 0.0;
      if (tr && cut != ${CUT.NONE}) sm = pedLine((abs(uu - 0.5) - 0.25) * 1.0, 0.0012, px);
      if (arm) sm = max(sm, pedLine((uu - 0.5) * 0.31, 0.001, px));
      if (cut != ${CUT.SWEATER} && cut != ${CUT.TEE} && tr) sm = max(sm, pedLine(hy - 0.275, 0.0011, px) * step(0.25, abs(uu - 0.5)) * step(1.5, float(cut)));
      col *= 1.0 - 0.38 * sm * midK; pedBumpH -= 0.0012 * sm * midK;
      if (tr && (pflags & ${FEAT.SKIRT}) == 0) {
        float hem = longTop ? -0.166 : -0.1; // the edge of the jacket or the shirt
        float band = 1.0 - smoothstep(hem, hem + 0.002 + px, q.y);
        bool rib = cut == ${CUT.HOODIE} || cut == ${CUT.SWEATER} || (cut == ${CUT.JACKET} && fract(seed * 31.0) < 0.4);
        col *= 1.0 - 0.12 * band * midK - 0.3 * pedLine(q.y - hem - 0.001, 0.001, px) * midK;
        if (rib) { float rk = band * nearK * (1.0 - smoothstep(0.0012, 0.0028, px)); col *= 1.0 + 0.09 * sin(uu * 754.0) * rk; pedSlope.x += 0.55 * cos(uu * 754.0) * rk; cl *= 1.0 - 0.7 * band; }
      }
      if (arm && q.y < -0.4) {
        float fy = q.y + 0.3; // down the forearm
        float c1 = 1.0 - smoothstep(-0.196, -0.193, fy); bool rib = cut == ${CUT.HOODIE} || cut == ${CUT.SWEATER} || cut == ${CUT.JACKET};
        if (cut != ${CUT.COAT} && cut != ${CUT.TEE}) { col *= 1.0 - 0.3 * pedLine(fy + 0.195, 0.0011, px) * midK; if (rib) { float rk = c1 * nearK * (1.0 - smoothstep(0.0012, 0.0028, px)); col *= 1.0 + 0.09 * sin(uu * 232.48) * rk; pedSlope.x += 0.55 * cos(uu * 232.48) * rk; cl *= 1.0 - 0.7 * c1; } }
        else col *= 1.0 - 0.2 * pedLine(fy + 0.222, 0.0009, px) * nearK;
      }
      // the front: how the garment closes
      if (front > 0.0 && (tr || (tail && (cut == ${CUT.COAT} || cut == ${CUT.JACKET} || cut == ${CUT.PUFFER})))) {
        bool lap = cut == ${CUT.COAT} || cut == ${CUT.BLAZER};
        float vee = lap ? max(0.0, (hy - 0.15) * 0.36) : cut == ${CUT.SHIRT} ? max(0.0, (hy - 0.33) * 0.4) : cut == ${CUT.JACKET} || cut == ${CUT.PUFFER} || cut == ${CUT.DENIM} ? max(0.0, (hy - 0.3) * (0.15 + 0.35 * fract(seed * 23.0))) : 0.0;
        if ((pflags & ${FEAT.HOOD}) != 0) { vee = lap ? max(0.0, (hy - 0.32) * 0.3) : 0.0; open = 0.0; } // (whoever has the hood up has buttoned up)
        float gap = vee + open * (0.026 + 0.03 * (1.0 - smoothstep(-0.2, 0.35, hy)) + 0.006 * sin(hy * 17.0 + seed * 30.0));
        bool closes = lap || cut == ${CUT.SHIRT} || cut == ${CUT.JACKET} || cut == ${CUT.DENIM} || cut == ${CUT.PUFFER} || cut == ${CUT.VEST};
        if (cut == ${CUT.VEST}) gap = vee;
        if (closes) {
          float in1 = gap > 0.002 ? 1.0 - smoothstep(gap, gap + 0.0015 + px, ax) : 0.0;
          vec3 un = vPedInner * (0.62 + 0.3 * (1.0 - smoothstep(0.0, max(gap, 0.001), ax)));
          // under it a T-shirt with its neck, or a jumper, and the throat above
          float nk = cut == ${CUT.SHIRT} ? hy - (0.36 + 0.7 * ax) : hy - (0.43 - (0.02 + 0.03 * fract(seed * 61.0)) * exp(-q.x * q.x / 0.0032) - 1.1 * ax * ax);
          // (a hood up: a jumper to the chin)
          float sk = (pflags & ${FEAT.HOOD}) != 0 ? 0.0 : smoothstep(0.0, 0.001 + px, nk);
          un *= 1.0 - (0.3 * pedLine(nk, 0.0012, px) + 0.16 * pedLine(nk + 0.015, 0.0009, px)) * (1.0 - sk);
          un = mix(un, vPedSkin, sk);
          col = mix(col, un, in1 * midK);
          if (in1 > 0.5) { cl = 0.5 * (1.0 - sk); pedSpec = 0.0; if (sk > 0.5) pedKind = 1; pedOcc *= 1.0 - 0.45 * smoothstep(0.018, 0.0, gap - ax) * step(0.002, gap); }
          float ed = ax - gap;
          col *= 1.0 - 0.45 * pedLine(ed, 0.0016, px) * midK;
          pedBumpH += 0.003 * smoothstep(-0.003, 0.004, ed) * (1.0 - smoothstep(0.012, 0.05, ed)) * midK;
          if (lap) {
            // lapels: the edge of the fold runs out to a notch under the collar
            float t = clamp((hy - 0.15) / 0.2, 0.0, 1.0); float out1 = gap + 0.075 * t - 0.022 * smoothstep(0.315, 0.322, hy) + 0.02 * smoothstep(0.322, 0.36, hy);
            if (hy > 0.15 && ax > gap) { float le = pedLine(ax - out1, 0.0016, px); col *= 1.0 - 0.42 * le * midK; col *= 1.0 + 0.07 * (1.0 - smoothstep(out1, out1 + 0.002, ax)); pedBumpH += 0.0028 * (1.0 - smoothstep(out1 - 0.001, out1 + 0.002, ax)) * midK; }
          }
          if (cut == ${CUT.SHIRT} || cut == ${CUT.DENIM}) { col *= 1.0 - 0.22 * pedLine(ax - gap - 0.017, 0.0008, px) * nearK; }
          if ((cut == ${CUT.JACKET} || cut == ${CUT.PUFFER}) ) {
            float zp = pedLine(ed - 0.002, 0.0028, px); vec3 zc = fract(seed * 83.0) < 0.35 ? vec3(0.32, 0.32, 0.33) : col * 0.45;
            float teeth = 0.75 + 0.25 * step(0.5, fract(hy / 0.004)); col = mix(col, zc * mix(1.0, teeth, nearK), zp * 0.85 * midK);
          } else if (cut != ${CUT.VEST}) {
            // buttons on the overlap: big and few on a coat, small on a shirt, metal on denim
            float st = lap ? 0.115 : 0.078; float r = lap ? 0.0105 : cut == ${CUT.DENIM} ? 0.0075 : 0.005;
            float bx = lap ? (hy < 0.15 ? q.x - gap - 0.018 : 9.0) : q.x - gap - 0.008; float yy = (fract((hy + (lap ? 0.0 : 0.02)) / st) - 0.5) * st;
            float bt = 1.0 - smoothstep(r, r + 0.0006 + 0.7 * px, length(vec2(bx, yy)));
            vec3 bc = cut == ${CUT.DENIM} ? vec3(0.3, 0.2, 0.11) : dot(col, vec3(0.33)) > 0.3 ? col * 0.72 : max(col * 0.5, vec3(0.012));
            col = mix(col, bc, bt * midK * step(-0.36, hy)); pedBumpH += 0.0016 * bt * nearK; pedSpec = max(pedSpec, 0.25 * bt * nearK);
          }
        } else if (tr) {
          // a pullover's neck: scooped a little in front, a ribbed band round it
          float dip = cut == ${CUT.DRESS} ? 0.075 : cut == ${CUT.HOODIE} ? 0.012 : 0.03;
          float ny = 0.43 - dip * exp(-q.x * q.x / 0.0032) - 1.1 * ax * ax;
          float ab = q.y - ny;
          col = mix(col, vPedSkin, smoothstep(0.0, 0.001 + px, ab) * midK);
          col *= 1.0 - 0.35 * pedLine(ab, 0.0012, px) * midK - 0.18 * pedLine(ab + 0.016, 0.0009, px) * nearK;
          if (ab > 0.0) { cl = 0.0; pedKind = 1; }
        }
        // pockets
        if (cut == ${CUT.JACKET} || cut == ${CUT.PUFFER}) { vec2 a = vec2(ax - 0.1, hy); float al = clamp(dot(a, vec2(0.32, -0.947)) / 0.075, -1.0, 1.0); float d = length(a - vec2(0.32, -0.947) * al * 0.075); float pk = pedLine(d, 0.0032, px); col *= 1.0 - 0.5 * pk * midK; pedBumpH -= 0.002 * pk * midK; }
        else if (lap || cut == ${CUT.DENIM}) {
          vec2 c = lap ? vec2(ax - 0.1, hy + 0.055) : vec2(ax - 0.085, hy - 0.215); vec2 hs = lap ? vec2(0.062, 0.022) : vec2(0.045, 0.02);
          float d = max(abs(c.x) - hs.x, abs(c.y) - hs.y); col *= 1.0 - 0.34 * pedLine(d, 0.0011, px) * midK; pedBumpH += 0.0018 * (1.0 - smoothstep(-0.0015, 0.0015, d)) * midK;
          if (!lap) { float sq = pedLine(max(abs(c.x) - 0.045, max(c.y, -c.y - 0.12)), 0.001, px); col *= 1.0 + 0.45 * sq * nearK; col *= 1.0 + 0.4 * pedLine(hy - 0.262, 0.0009, px) * nearK; }
        } else if (cut == ${CUT.HOODIE}) {
          float d = max(max(hy - 0.075, -0.045 - hy), ax - 0.125 + max(0.0, hy) * 0.75); col *= 1.0 - 0.36 * pedLine(d, 0.0013, px) * midK; pedBumpH += 0.002 * (1.0 - smoothstep(-0.002, 0.001, d)) * midK;
          float cr = pedLine(ax - 0.026 - 0.01 * sin(hy * 30.0 + sign(q.x)), 0.0022, px) * step(0.27 + 0.02 * sign(q.x), hy) * step(hy, 0.405); col = mix(col, vec3(0.5, 0.49, 0.46), cr * 0.8 * midK); pedBumpH += 0.002 * cr * nearK;
        } else if (cut == ${CUT.SHIRT}) { vec2 c = vec2(q.x + 0.075, hy - 0.215); float d = max(abs(c.x) - 0.036, max(c.y - 0.02, -c.y - 0.055)); col *= 1.0 - 0.18 * pedLine(d, 0.0008, px) * nearK; }
      }
      if (tail && cut != ${CUT.NONE}) { col *= 1.0 - 0.25 * pedLine(q.y + 0.378, 0.0009, px) * nearK; if (cut == ${CUT.COAT}) col *= 1.0 - 0.35 * pedLine(uu > 0.5 ? uu - 1.0 : uu, 0.0012, px) * step(q.y, -0.12) * midK; }
#if PED_DETAIL == 1
      // the straps of a backpack and of a shoulder bag, painted from the middle level on
      if (tr && (pflags & ${FEAT.BACKPACK | FEAT.CHILD_BAG | FEAT.CUBE | FEAT.SHOULDERBAG}) != 0) {
        float sb = 0.0;
        if ((pflags & ${FEAT.BACKPACK | FEAT.CHILD_BAG | FEAT.CUBE}) != 0) sb = pedLine(ax - 0.1 - 0.05 * smoothstep(0.22, 0.1, q.y), 0.018, px) * smoothstep(0.07, 0.09, q.y) * step(q.z, 0.0);
        if ((pflags & ${FEAT.SHOULDERBAG}) != 0) { vec2 a = vec2(q.x + 0.17, q.y - 0.03); sb = max(sb, pedLine(a.x * 0.797 - a.y * 0.603, 0.015, px) * step(0.0, a.y)); }
        col = mix(col, vPedHa.rgb, sb * midK);
      }
#endif
      // sailcloth and leather shine a little
      if (cut == ${CUT.JACKET} && quilt < 0.5) { pedSpec = max(pedSpec, fract(seed * 91.0) < 0.35 ? 0.2 : 0.04); pedGloss = 14.0; }
    }
    if (legP && !bare && midK > 0.0) {
      cl = legs == ${LEGS.TIGHTS} ? 0.12 : legs == ${LEGS.FORMAL} ? 0.7 : legs == ${LEGS.SWEAT} ? 1.15 : 1.0;
      vec2 cm = vec2(uu * 0.42, q.y);
      bool pel = pb == ${BONE.PELVIS};
      float du = uu > 0.5 ? uu - 1.0 : uu; // the outer seam at 0
      if (legs == ${LEGS.JEANS}) {
        // denim: a twill, white thread showing on the thighs, the knees and every ridge, dark in the furrows and the seams; yellow stitching
        float tw = pedNoise(vec2((cm.x + cm.y) * 620.0, (cm.x - cm.y) * 160.0));
        float bl = 0.35 + 0.75 * (1.0 - smoothstep(-0.16, -0.02, cm.y)) * smoothstep(-0.62, -0.4, cm.y) * (0.5 - 0.5 * sin(uu * 6.2831853)) + 0.35 * exp(-(cm.y + 0.42) * (cm.y + 0.42) / 0.0049) * (0.5 - 0.5 * sin(uu * 6.2831853));
        float wear = fract(seed * 37.0);
        col = pedDenim(col, tw, bl * (0.12 + 0.5 * wear) + (pedFold.a - 0.5) * 0.7 * midK, nearK);
        float dsm = pedLine(du * 0.42, 0.0012, px); col *= 1.0 - 0.4 * dsm * midK;
        float sti = pedLine((uu - 0.5) * 0.42 - 0.004, 0.0007, px) + pedLine((uu - 0.5) * 0.42 + 0.004, 0.0007, px); // the inside seam
        float hem = pedLine(cm.y + 0.415 + 0.386, 0.0008, px); sti += hem;
        if (pel) { sti += pedLine(q.y - 0.075, 0.0008, px) + pedLine(q.x + 0.016, 0.0007, px) * step(q.z, 0.0) * step(-0.05, q.y); }
        // front pockets (a curve from the waistband to the side seam) and the patch pockets behind
        if (!pel && cm.y > -0.16) { float bk = max(abs((uu - 0.27) * 0.42) - 0.048, max(q.y + 0.012, -q.y - 0.13 - 0.2 * max(0.0, 0.03 - abs((uu - 0.27) * 0.42)))); sti += pedLine(bk, 0.0009, px); col *= 1.0 - 0.12 * pedLine(bk - 0.003, 0.0014, px); }
        col = mix(col, vec3(0.34, 0.2, 0.075), clamp(sti, 0.0, 1.0) * 0.55 * nearK * (0.45 + 0.55 * step(0.35, fract(cm.y / 0.0036 + cm.x / 0.0036))));
        if (pel && abs(q.y - 0.098) < 0.02) col *= 1.0 - 0.15;
      } else {
        col *= 1.0 + 0.08 * (pedNoise(cm * 460.0) - 0.5) * nearK + 0.08 * (pedNoise(cm * 21.0) - 0.5);
        if (legs == ${LEGS.SWEAT}) {
          float sp = fract(seed * 19.0) < 0.4 ? 1.0 : 0.0; float d = abs(du * 0.42) - 0.012; col = mix(col, vec3(0.7), sp * (pedLine(d, 0.0036, px)) * midK);
        } else if (legs != ${LEGS.TIGHTS}) {
          col *= 1.0 - 0.3 * pedLine(du * 0.42, 0.001, px) * midK;
          float sl = pedLine((uu - 0.86) * 0.42 - (q.y + 0.03) * 0.3, 0.0011, px) * step(-0.12, q.y) * step(q.y, 0.05); if (!pel && pr == ${REGION.THIGH}) col *= 1.0 - 0.35 * sl * midK; // the slant pocket
          if (legs == ${LEGS.FORMAL}) { float cr = pedLine((uu - 0.75) * 0.42, 0.0016, px); col *= 1.0 + 0.16 * cr * midK; pedBumpH += 0.0025 * exp(-abs((uu - 0.75) * 0.42) / 0.012) * midK; }
        } else { col = mix(col, col + vPedSkin * 0.05, 0.6); pedSpec = 0.03; }
      }
    }
    if (pr == ${REGION.SHOES} || pr == ${REGION.SOLE}) {
      float zf = -q.z; float top = q.y + 0.075; float ax = abs(q.x);
      if (pr == ${REGION.SOLE}) { col *= 0.86 + 0.14 * smoothstep(0.004, 0.016, top); if (shoe == ${SHOE.SNEAKER}) col *= 1.0 - 0.3 * pedLine(top - 0.014, 0.0009, px) * nearK; col *= 0.93 + 0.1 * pedNoise(q.xz * 90.0); }
      else {
        // the tongue between two rows of eyelets, laces across it, a seam round the toe cap and the heel
        float tg = 0.0125 + 0.05 * max(0.0, zf - 0.06); float inn = (1.0 - smoothstep(tg, tg + 0.001 + px, ax)) * smoothstep(0.012, 0.02, zf) * (1.0 - smoothstep(0.112, 0.118, zf));
        float lc = step(0.5, fract(zf / 0.0145));
        if (shoe != ${SHOE.BOOT}) { col *= 1.0 - 0.3 * inn * midK; vec3 lace = shoe == ${SHOE.SNEAKER} ? mix(col * 1.6, vec3(0.72), 0.75) : col * 0.7; col = mix(col, lace, inn * lc * 0.8 * midK); pedBumpH += 0.0018 * inn * lc * nearK; }
        else { col *= 1.0 - 0.35 * pedLine(ax - 0.02, 0.0014, px) * step(0.05, top) * nearK; }
        float se = pedLine(zf - 0.142 + ax * ax * 9.0, 0.0011, px) + pedLine(zf + 0.022 - (top - 0.03) * 0.5, 0.0011, px); col *= 1.0 - 0.32 * clamp(se, 0.0, 1.0) * midK;
        if (shoe == ${SHOE.SNEAKER}) { float sw = pedLine(zf - 0.05 - (top - 0.045) * 1.6, 0.004, px) * step(0.03, ax); vec3 sc = dot(col, vec3(0.33)) > 0.3 ? vPedInner * 0.5 : vec3(0.6); if (fract(seed * 43.0) < 0.6) col = mix(col, sc, 0.7 * sw * midK); pedSpec = 0.05; }
        else { pedSpec = 0.3; pedGloss = 26.0; }
        col *= 1.0 - 0.35 * (1.0 - smoothstep(0.022, 0.032, top));
      }
      // the street on them
      col = mix(col, vec3(0.16, 0.15, 0.135), 0.14 * (1.0 - smoothstep(0.0, 0.05, top)));
    }
    if (pr == ${REGION.BAG} && pmask != ${FEAT.CUBE}) {
      // a bag: zips, a flap, piping, a pocket; canvas or leather
      vec3 b = q; float zl;
      if (pmask == ${FEAT.BACKPACK} || pmask == ${FEAT.CHILD_BAG}) {
        float top = q.y - 0.21; float arcY = 0.12 - 5.0 * q.x * q.x; zl = pedLine(top - arcY, 0.0022, px); float pk = pedLine(abs(q.x) - 0.088, 0.0012, px) * step(top, -0.01);
        col *= 1.0 - 0.45 * zl * midK - 0.25 * pk * midK; pedBumpH -= 0.0015 * zl * midK; if (fract(seed * 67.0) < 0.5) col = mix(col, vec3(0.45), 0.5 * (1.0 - smoothstep(0.012, 0.014 + px, length(vec2(q.x, (top + 0.02) * 1.6)))) * step(0.2, q.z));
      } else { float y0 = pmask == ${FEAT.HANDBAG} ? q.y + 0.175 : q.y + 0.04; zl = pedLine(y0 - 0.02 + 1.2 * q.z * q.z, 0.0013, px); col *= 1.0 - 0.4 * zl * midK; pedBumpH += 0.0015 * smoothstep(-0.001, 0.001, y0 - 0.02 + 1.2 * q.z * q.z) * midK; pedSpec = 0.22; pedGloss = 22.0; vec2 ck = vec2(q.z, y0 - 0.012); col = mix(col, vec3(0.5, 0.42, 0.24), (1.0 - smoothstep(0.007, 0.008 + px, max(abs(ck.x), abs(ck.y)))) * 0.8 * midK); }
      col *= 1.0 + 0.12 * (pedNoise(q.xy * 160.0 + q.z * 90.0) - 0.5) * nearK;
    }
    if (cl > 0.0) {
      pedSlope += (pedFold.rg - 0.50196) * vec2(pedFlip, 1.0) * ${(2 * SLOPE).toFixed(2)} * 1.3 * cl * midK;
      float fs = mix(1.0, 0.36 + 0.7 * pedFold.b, min(cl, 1.0) * midK);
      pedOcc *= fs;
      col *= sqrt(fs);
    }
    // where the body stands in its own light: round the neck, under the hem of the jacket, in the shoe
    if (pb == ${BONE.TORSO} && pr == ${REGION.TOP}) pedOcc *= 1.0 - 0.42 * (1.0 - smoothstep(0.06, 0.135, length(q.xz - vec2(0.0, 0.012)))) * smoothstep(0.3, 0.41, q.y);
    if (legP && (pflags & ${FEAT.SKIRT}) == 0) pedOcc *= 1.0 - 0.5 * (pb == ${BONE.PELVIS} ? 1.0 : smoothstep(-0.13, 0.0, q.y + (longTop ? 0.1 : 0.03))); // (a soft edge: a hard one reads as a stripe on the trousers)
    if (legP && (pflags & ${FEAT.SKIRT}) != 0) pedOcc *= 1.0 - 0.55 * smoothstep(-0.52, -0.36, q.y);
    if (pr == ${REGION.SHOES}) pedOcc *= 1.0 - 0.45 * smoothstep(0.05, 0.082, q.y + 0.075);
    pedOcc = clamp(pedOcc, 0.0, 1.0);
`;

/** `col` in, `col` out; `q px dist nearK midK pb pr pmask pflags bulk quilt cloth seed pedFold` are set. */
/** Spectacles: frames of plastic, horn or thin metal; dark panes that mirror the sky (PERSON_GLOSS) and glint in the sun. */
const GLASS = /* glsl */ `
${near}
    if (pb == ${BONE.HEAD} && pmask == ${FEAT.GLASSES}) {
      if (pr == ${REGION.EYE}) { pedKind = 3; pedSpec = 1.3; pedGloss = 70.0; col = mix(vec3(0.012, 0.01, 0.009), vec3(0.03, 0.017, 0.008), step(0.7, fract(seed * 61.0))); }
      else {
        float fk = fract(seed * 83.0);
        col = fk < 0.5 ? vec3(0.012) : fk < 0.68 ? vec3(0.07, 0.03, 0.012) : fk < 0.86 ? vec3(0.3, 0.3, 0.31) : vec3(0.42, 0.31, 0.12);
        pedSpec = fk < 0.68 ? 0.35 : 0.9; pedGloss = 30.0;
      }
    }
#endif
`;

export const PERSON_PAINT = FACE + HAIR + CLOTH + GLASS;

/** After the lights: the gloss of hair, leather and wet eyes from the sun, in proportion to the light that reached the point (its shadow included). */
export const PERSON_GLOSS = /* glsl */ `
#if PED_DETAIL > 0 && NUM_DIR_LIGHTS > 0
  if (pedSpec > 0.0 && pedKind != 2) {
    vec3 gd = directionalLights[0].direction;
#ifdef VW_LAMP_BODY
    // at night the shine of leather and of a wet eye comes from the lamps (lamps/light.js)
    if (vwLampLum > dot(directionalLights[0].color, vec3(0.3333))) gd = vwLampDir;
#endif
    vec3 hv = gd + geometryViewDir;
    float hl = dot(hv, hv);
    if (hl > 1e-6) {
      float nh = clamp(dot(geometryNormal, hv * inversesqrt(hl)), 0.0, 1.0);
      vec3 lit = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.012));
      reflectedLight.directDiffuse += min(lit, vec3(4.0)) * pedSpec * 0.42 * exp2(-(1.0 - nh) * pedGloss * 1.45);
    }
    float fz = 1.0 - clamp(dot(geometryNormal, geometryViewDir), 0.0, 1.0);
    vec3 amb = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(0.012));
    if (pedKind == 3) {
      // a dark pane mirrors what is before it: the sky in its upper part, the street below, more of both at a glancing angle
      float up = dot(reflect(-geometryViewDir, geometryNormal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
      reflectedLight.indirectDiffuse += min(amb, vec3(4.0)) * (0.1 + 0.6 * fz * fz * fz) * mix(0.3, 1.5, smoothstep(-0.3, 0.3, up));
    } else
    reflectedLight.indirectDiffuse += min(amb, vec3(4.0)) * pedSpec * (0.05 + 0.4 * fz * fz * fz);
  }
#endif
`;
