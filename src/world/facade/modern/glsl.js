/**
 * Shader code of the modern facade programmes and the present-day layer, spliced into the facade material
 * (material.js): wall finishes 16+ (`MAT_*` of consts.js), the joints of large panels at the flat level,
 * surface code 25 (`SURF_SHEET`: steel doors, garage doors, louvres, shutters, glass blocks, scaffold nets,
 * air conditioners, kiosk fascias), the per-building share of plastic windows (architecture.md 7: 55 % in
 * the historic houses, more in the Soviet ones), the fortochka of old windows, broken and painted panes of
 * factory windows, and graffiti on the lowest two metres of tired walls (7: 15 % of fronts, 30 % of passages).
 *
 * Every function guards its divisions: a NaN here would black out the frame through the bloom.
 */

/** Functions; inserted in the fragment header before the facade's own wall finishes. */
export const MODERN_HEADER = /* glsl */ `
int facKeepJoinery = 0;
// Share of the windows of this building that were replaced by white plastic ones.
float facPlasticShare() {
  float era = floor(vFacSurf.w / 16.0 + 0.01);
  float t = vwHash12(vec2(floor(vFacSeed * 1024.0 + 0.5), 41.3));
  if (era < 0.5) return t < 0.25 ? 0.12 : t < 0.65 ? 0.55 : t < 0.9 ? 0.8 : 0.97;
  if (era < 1.5) return t < 0.15 ? 0.35 : t < 0.6 ? 0.68 : 0.9;
  return 1.0;
}
// Factory panes: x broken (a black hole), y painted over or boarded.
vec2 modPaneState(vec2 p, vec3 h) {
  vec2 pane = floor(p / 0.42);
  float r = vwHash12(pane + h.xy * 31.0 + 0.5);
  // broken panes are few, mostly in the tired windows; painted (opaque) panes fill the low rows of about one
  // window in five (a store behind it), elsewhere single panes: a scatter over every window reads as noise
  float tired = step(0.55, h.z);
  float broken = step(r, (0.008 + 0.05 * h.z) * (0.3 + 0.7 * tired));
  float rowPaint = step(fract(h.y * 7.31), 0.22) * step(pane.y, 1.0 + floor(fract(h.x * 5.17) * 2.0));
  float painted = max(step(0.965, r), rowPaint);
  return vec2(broken, painted * (1.0 - broken));
}
vec3 modWall(int mat, vec3 base, vec2 m, vec3 wp, float seed, float cond, float px, out float rough) {
  rough = 0.9;
  vec3 c = base;
  float far = clamp(px * 6.0 - 0.3, 0.0, 1.0);
  float blot = vwNoise2(m * vec2(0.19, 0.27) + seed * 3.1);
  float fine = vwNoise2(m * vec2(3.1, 3.7) + seed);
  float streak = vwNoise2(vec2(m.x * 1.9 + seed, m.y * 0.09));
  if (mat == 16) {
    // painted or raw concrete panels
    c *= 0.95 + 0.1 * (blot - 0.5) + 0.05 * (fine - 0.5) * (1.0 - far);
    c *= 1.0 - (0.06 + 0.18 * cond) * smoothstep(0.5, 0.95, streak);
  } else if (mat == 17) {
    // 48 mm ceramic tiles; patches where they fell off show the grey concrete
    vec2 q = m / 0.052;
    vec2 f = fract(q);
    float joint = max(facLine(min(f.x, 1.0 - f.x) * 0.052, 0.0016, px), facLine(min(f.y, 1.0 - f.y) * 0.052, 0.0016, px));
    c *= 0.96 + 0.09 * vwHash12(floor(q) + seed) * (1.0 - far);
    c = mix(c, base * 0.72, joint * 0.6);
    c = mix(c, base * 0.9, far * 0.1);
    // (small patches, rarer on fresh fronts; the concrete under them is a lighter grey than the joints)
    float lostZone = smoothstep(0.7, 0.86, vwNoise2(m * vec2(0.08, 0.11) + seed * 1.7));
    float lost = smoothstep(0.82, 0.85, vwNoise2(m * vec2(1.8, 2.4) + seed * 5.3)) * lostZone * (0.3 + 0.7 * cond) * (1.0 - far * 0.6);
    c = mix(c, base * 0.78 + vec3(0.05, 0.05, 0.045), lost);
    c *= 1.0 - (0.04 + 0.1 * cond) * smoothstep(0.55, 0.95, streak);
    rough = mix(0.5, 0.92, lost);
  } else if (mat == 18) {
    // exposed aggregate
    float peb = vwNoise2(m * 38.0 + seed) * 0.6 + vwNoise2(m * 91.0) * 0.4;
    c *= 0.92 + 0.24 * (peb - 0.5) * (1.0 - far) + 0.08 * (blot - 0.5);
    c *= 1.0 - (0.08 + 0.2 * cond) * smoothstep(0.5, 0.95, streak);
    rough = 0.96;
  } else if (mat == 19) {
    // metal cassettes of a ventilated front
    bool tall = fract(seed * 0.37) > 0.5;
    vec2 cs = tall ? vec2(0.6, 1.2) : vec2(1.2, 0.6);
    vec2 q = m / cs;
    vec2 f = fract(q);
    float seam = max(facLine(min(f.x, 1.0 - f.x) * cs.x, 0.008, px), facLine(min(f.y, 1.0 - f.y) * cs.y, 0.008, px));
    c *= 0.95 + 0.08 * vwHash12(floor(q) + seed);
    c = mix(c, c * 0.35, seam * 0.8);
    rough = 0.42;
  } else if (mat == 20 || mat == 23) {
    // limestone or stone-look slabs; polished granite
    float row = floor(m.y / 0.6);
    vec2 q = vec2(m.x / 1.2 + 0.5 * mod(row, 2.0), m.y / 0.6);
    vec2 f = fract(q);
    float seam = max(facLine(min(f.x, 1.0 - f.x) * 1.2, 0.004, px), facLine(min(f.y, 1.0 - f.y) * 0.6, 0.004, px));
    float grain = vwNoise2(m * 25.0 + seed) * 0.6 + vwNoise2(m * 70.0) * 0.4;
    c *= 0.93 + 0.12 * vwHash12(floor(q) + seed) + (mat == 23 ? 0.22 : 0.1) * (grain - 0.5) * (1.0 - far);
    c = mix(c, c * 0.55, seam * 0.7);
    rough = mat == 23 ? 0.22 : 0.75;
    if (mat == 20) c *= 1.0 - (0.04 + 0.12 * cond) * smoothstep(0.55, 0.95, streak);
  } else if (mat == 21) {
    // sandwich panels, one metre high, with fine ribs
    float fy = fract(m.y);
    float seam = facLine(min(fy, 1.0 - fy), 0.006, px);
    float rib = abs(fract(m.y / 0.1) - 0.5);
    c *= 0.95 + 0.07 * smoothstep(0.1, 0.4, rib) * (1.0 - far);
    c = mix(c, c * 0.6, seam);
    c *= 1.0 - (0.04 + 0.1 * cond) * smoothstep(0.6, 0.95, streak);
    rough = 0.5;
  } else if (mat == 22) {
    // worn cement render, the brick showing where it spalled
    c *= 1.0 + 1.1 * (0.11 * (blot - 0.5) + 0.04 * (fine - 0.5) * (1.0 - far));
    c *= 1.0 - (0.08 + 0.2 * cond) * smoothstep(0.45, 0.95, streak);
    // spalls: small (0.3-0.8 m), in a few zones of a tired front, more of them low on the wall; large blobs
    // all over read as camouflage paint, not as wear
    float spZone = smoothstep(0.68, 0.82, vwNoise2(m * vec2(0.07, 0.1) + seed * 2.3)) * (0.15 + 0.85 * cond);
    spZone = max(spZone, (1.0 - smoothstep(0.4, 2.2, wp.y)) * 0.8 * cond);
    float spall = smoothstep(0.8, 0.83, vwNoise2(m * vec2(1.5, 2.1) + seed * 4.1)) * spZone;
    float ch = 0.077;
    float brow = floor(m.y / ch);
    vec2 bq = vec2(m.x / 0.26 + 0.5 * mod(brow, 2.0), m.y / ch);
    vec2 bf = fract(bq);
    float bj = max(facLine(min(bf.x, 1.0 - bf.x) * 0.26, 0.006, px), facLine(min(bf.y, 1.0 - bf.y) * ch, 0.006, px)) * (1.0 - far);
    vec3 brick = mix(vec3(0.4, 0.16, 0.1) * (0.85 + 0.3 * vwHash12(floor(bq))), vec3(0.42, 0.4, 0.35), bj * 0.8);
    c = mix(c, brick, spall);
    c *= 1.0 - (1.0 - smoothstep(0.1, 1.6, wp.y)) * (0.1 + 0.12 * cond);
  }
  return c;
}
// Joints of large panels at the flat level: at the cell edges and at the floor line (y = 0 of a panel).
vec3 modPanelJoints(vec3 wall, float cx, float y, float cw, float pxU, float pxV) {
  float dx = min(cx, 1.0 - cx) * cw;
  float j = max(facLine(dx, 0.016, pxU), facLine(abs(y), 0.018, pxV));
  float seal = max(facLine(abs(dx - 0.034), 0.01, pxU), facLine(abs(y - 0.036), 0.01, pxV));
  wall = mix(wall, wall * 1.1, seal * 0.5 * (1.0 - j));
  return mix(wall, wall * 0.42, j * 0.85);
}
// One spray-painted tag; p metres along the wall and up from its foot. Returns coverage and colour.
float modTag(vec2 p, float seed, out vec3 col) {
  float cell = floor(p.x / 5.5);
  float r = vwHash12(vec2(cell + 0.5, seed + 3.3));
  col = vec3(0.02);
  if (r > 0.6) return 0.0;
  float cx = (cell + 0.25 + 0.5 * fract(r * 7.13)) * 5.5;
  float w = 1.1 + 1.4 * fract(r * 3.7);
  float h = 0.35 + 0.45 * fract(r * 5.3);
  float cy = 0.55 + 0.7 * fract(r * 11.1);
  vec2 q = vec2((p.x - cx) / w, (p.y - cy) / h);
  if (abs(q.x) > 0.5 || abs(q.y) > 0.5) return 0.0;
  float n = 3.0 + floor(fract(r * 17.0) * 4.0);
  float lx = fract((q.x + 0.5) * n);
  float li = floor((q.x + 0.5) * n);
  float lr = vwHash12(vec2(li + 1.5, seed + cell));
  float y = q.y + 0.5;
  float sx = 0.5 + 0.32 * sin(y * (3.0 + 5.0 * lr) + lr * 6.28);
  float d = abs(lx - sx) * w / n;
  float bar = abs(y - (0.25 + 0.5 * lr)) * h;
  float s = max(1.0 - smoothstep(0.018, 0.034, d), (1.0 - smoothstep(0.018, 0.03, bar)) * step(abs(lx - 0.5), 0.42));
  float k = fract(r * 23.0);
  col = k < 0.35 ? vec3(0.015) : k < 0.55 ? vec3(0.55, 0.56, 0.57) : k < 0.7 ? vec3(0.45, 0.03, 0.03) : k < 0.85 ? vec3(0.04, 0.1, 0.4) : vec3(0.75);
  return s * (0.75 + 0.25 * vwNoise2(p * 30.0));
}
// Graffiti on the lowest two metres of a plain wall: passages and courtyards more, tired fronts less.
vec3 modGraffiti(vec3 c, int mat, vec2 uv, float seed, float cond) {
  if (uv.y > 2.4 || uv.y < 0.05) return c;
  int style = int(mod(vFacSurf.w + 0.5, 16.0));
  float p = mat == 14 ? 0.3 : mat == 12 ? 0.18 : mat == 13 ? 0.15 : 0.15 * step(0.4, cond);
  if (style == 14) p = 0.45;
  else if (style == 13) p = 0.35;
  if (vwHash12(vec2(seed, 77.7)) > p) return c;
  vec3 tc;
  float a = modTag(uv, seed, tc);
  return mix(c, tc, a * 0.9);
}
// A yellow warning triangle with a bolt, centred at c, side s.
float modDanger(vec2 p, vec2 c, float s, out float bolt) {
  vec2 q = (p - c) / max(s, 1e-3);
  float tri = step(-0.5, q.y) * step(abs(q.x) * 1.73 + q.y, 0.37);
  float zig = abs(q.x + 0.12 * sin(q.y * 14.0)) - 0.04;
  bolt = tri * step(zig, 0.0) * step(abs(q.y + 0.08), 0.28);
  return tri;
}
`;

/** Body of the `fcode == 25` branch (SURF_SHEET). */
export const MODERN_SHEET = /* glsl */ `
    int pat = int(vFacCell.x + 0.5);
    int marks = int(vFacCell.y + 0.5);
    vec2 size = vec2(max(0.02, vFacCell.z * 0.02), max(0.04, vFacCell.w * 0.04));
    vec2 p = vFacUv * size;
    vec2 pxv = fwidth(vFacUv) * size + 1e-5;
    float px = max(pxv.x, pxv.y);
    float far = clamp(px * 12.0 - 0.3, 0.0, 1.0);
    float hsh = vwHash12(vec2(vFacWin.x + 0.5, fSeed + 0.5));
    float edge = min(min(p.x, size.x - p.x), min(p.y, size.y - p.y));
    vec3 c = fBase * (0.94 + 0.1 * vwNoise2(p * 1.7 + hsh * 9.0));
    float rough = 0.5;
    float rust = (marks / 8) % 2 == 1 ? 1.0 : 0.0;
    if (pat == 0) {
      // a steel door: frame, one leaf (a second fixed one on a wide opening), handle, intercom
      float frame = 1.0 - smoothstep(0.05, 0.05 + px, edge);
      float lw = size.x > 1.3 ? min(1.0, size.x * 0.62) : size.x;
      float lx = p.x;
      c = mix(c, c * 0.7, frame);
      c *= 1.0 - 0.35 * facLine(abs(p.x - lw), 0.012, px) * step(lw + 0.05, size.x);
      // pressed panel lines of the leaf
      vec2 pp = vec2(lx - 0.12, p.y - 0.15);
      vec2 ps = vec2(lw - 0.24, min(size.y, 2.1) - 0.3);
      float ein = min(min(pp.x, ps.x - pp.x), min(pp.y, ps.y - pp.y));
      c *= 1.0 - 0.18 * facLine(abs(ein), 0.008, px) * step(lx, lw);
      // the handle and the lock
      float hx = lw - 0.11;
      c = mix(c, vec3(0.55, 0.55, 0.53), facLine(abs(p.x - hx), 0.014, px) * step(abs(p.y - 1.0), 0.13));
      c = mix(c, vec3(0.03), facLine(length(vec2(p.x - hx, (p.y - 0.86) * 0.6)), 0.012, px));
      if (marks % 2 == 1) {
        // the intercom panel with its keys; backlit at night
        vec2 ip = vec2(p.x - (lw - 0.34), p.y - 1.25);
        float panel = step(0.0, ip.x) * step(ip.x, 0.13) * step(0.0, ip.y) * step(ip.y, 0.22);
        vec2 kp = fract(vec2(ip.x / 0.04, ip.y / 0.04)) - 0.5;
        float keys = panel * step(0.035, ip.y) * step(length(kp), 0.3) * step(ip.y, 0.17);
        c = mix(c, vec3(0.06, 0.065, 0.07), panel);
        c = mix(c, vec3(0.5), keys);
        facEmis += vec3(0.25, 0.5, 0.9) * keys * uNight * 0.6;
      }
      // the bare metal worn round the handle and at the bottom
      c = mix(c, vec3(0.35, 0.33, 0.3), 0.3 * smoothstep(0.3, 0.0, p.y) * (0.5 + 0.5 * vwNoise2(p * 12.0)));
      rough = 0.45;
    } else if (pat == 1) {
      // corrugated sheet
      float ph = p.x / 0.2;
      c *= mix(0.8 + 0.32 * (0.5 + 0.5 * cos(ph * 6.2832)), 0.96, far);
      rough = 0.5;
      rust = max(rust, 0.4 * fCond);
    } else if (pat == 2) {
      // roller shutter: slats, a bottom bar, side guides
      float s = fract(p.y / 0.08);
      c *= mix(0.84 + 0.18 * smoothstep(0.0, 0.5, s) * smoothstep(1.0, 0.6, s), 0.95, far);
      c = mix(c, c * 0.55, step(p.y, 0.06));
      c = mix(c, vec3(0.25), (1.0 - smoothstep(0.04, 0.04 + px, min(p.x, size.x - p.x))));
      rough = 0.45;
    } else if (pat == 3) {
      // louvre: blades every 0.1 m over darkness
      float s = fract(p.y / 0.1);
      c *= mix(0.25 + 0.85 * smoothstep(0.05, 0.6, s), 0.65, far);
      c = mix(c, fBase * 0.8, 1.0 - smoothstep(0.035, 0.035 + px, edge));
      rough = 0.55;
    } else if (pat == 4) {
      // plain painted sheet with seams
      float sx = abs(fract(p.x / 1.25) - 0.5) * 1.25;
      c *= 1.0 - 0.25 * facLine(0.625 - sx, 0.006, px);
      rough = 0.5;
    } else if (pat == 5) {
      // garage doors: two leaves, a frame of angle steel, a hasp; a wicket in some
      float frame = 1.0 - smoothstep(0.05, 0.05 + px, edge);
      float mid = facLine(abs(p.x - 0.5 * size.x), 0.01, px);
      c = mix(c, c * 0.62, max(frame, mid));
      float ribs = facLine(abs(fract(p.y / 0.55) - 0.5) * 0.55, 0.012, px) * 0.25;
      c *= 1.0 - ribs;
      vec2 hp = vec2(p.x - 0.5 * size.x, p.y - 1.05);
      c = mix(c, vec3(0.08), step(abs(hp.x), 0.07) * step(abs(hp.y), 0.05));
      if (hsh > 0.6) {
        vec2 wk = vec2(abs(p.x - 0.27 * size.x) - 0.32, p.y - 1.75);
        c *= 1.0 - 0.45 * facLine(abs(max(wk.x, wk.y)), 0.01, px) * step(p.y, 1.77);
      }
      rust = max(rust, step(0.5, hsh) * 0.6 * fCond);
      rough = 0.55;
    } else if (pat == 6) {
      // sectional door
      float s = fract(p.y / 0.55);
      c *= 1.0 - 0.3 * facLine(min(s, 1.0 - s) * 0.55, 0.01, px) - 0.05 * facLine(abs(fract(p.y / 0.11) - 0.5) * 0.11, 0.004, px);
      if (hsh > 0.45 && p.y > 1.65 && p.y < 1.95) {
        float wx = abs(fract(p.x / 0.8) - 0.5) * 0.8;
        float win = step(wx, 0.28);
        c = mix(c, vec3(0.03, 0.04, 0.05), win);
        facGloss = max(facGloss, win);
      }
      rough = 0.4;
    } else if (pat == 7) {
      // glass blocks: a lit stair glows through them at night
      vec2 g = fract(p / 0.19) - 0.5;
      float j = max(facLine(0.5 - abs(g.x), 0.05, px / 0.19), facLine(0.5 - abs(g.y), 0.05, px / 0.19));
      float glint = 1.0 - smoothstep(0.0, 0.35, length(g));
      c = mix(vec3(0.55, 0.62, 0.64) * (0.8 + 0.3 * glint), fBase * 0.8, j);
      facEmis += (1.0 - j) * vec3(0.9, 0.85, 0.65) * 0.35 * step(0.02, max(uWindowLight, uNight)) * step(0.15, hsh);
      rough = 0.2;
    } else if (pat == 8) {
      // green scaffold net: a dense weave hung in sagging vertical folds, seen as one dull sheet from across the
      // street (a dither read as a screen of bright dots, big tears as holes cut by a cookie cutter); now and
      // then a small torn corner
      float fold = vwNoise2(vec2(p.x * 0.9 + hsh * 7.0, p.y * 0.08));
      float tear = step(0.965, vwNoise2(p * vec2(0.9, 0.6) + hsh * 13.0)) * step(0.5, fract(hsh * 31.0));
      if (tear > 0.5) discard;
      // dusty, faded green; one net in four is grey-blue; the scaffold behind shows through as darker bands
      vec3 netCol = hsh > 0.75 ? vec3(0.07, 0.085, 0.095) : vec3(0.05, 0.1, 0.062);
      float tube = facLine(abs(fract(p.y / 2.0) - 0.5) * 2.0, 0.03, 0.02) + facLine(abs(fract(p.x / 2.5 + 0.5) - 0.5) * 2.5, 0.03, 0.02);
      c = netCol * (0.75 + 0.45 * fold) * (0.92 + 0.12 * vwNoise2(p * 40.0)) * (1.0 - 0.25 * min(1.0, tube));
      rough = 0.95;
    } else if (pat == 9) {
      // front of an air conditioner: a round fan grille, louvres, grime
      vec2 fc = vec2(size.x * 0.62, size.y * 0.5);
      float rr = length(p - fc);
      float fr = min(size.y * 0.42, size.x * 0.3);
      float ring = step(rr, fr) * facLine(abs(fract(rr / 0.035) - 0.5) * 0.035, 0.005, px);
      c = vec3(0.78, 0.78, 0.75) * (0.92 + 0.1 * vwNoise2(p * 9.0 + hsh));
      c = mix(c, vec3(0.12), step(rr, fr) * 0.55);
      c = mix(c, vec3(0.6), ring * 0.7);
      c *= 1.0 - 0.3 * facLine(abs(fract(p.y / 0.05) - 0.5) * 0.05, 0.006, px) * step(p.x, size.x * 0.25);
      c *= 1.0 - 0.25 * smoothstep(size.y * 0.4, 0.0, p.y) * fCond;
      rough = 0.6;
    } else if (pat == 10) {
      // boarded up: weathered plywood sheets with their nail lines
      vec2 b = vec2(p.x / 1.22, p.y / 2.44);
      vec2 bf = fract(b);
      float seam = max(facLine(min(bf.x, 1.0 - bf.x) * 1.22, 0.006, px), facLine(min(bf.y, 1.0 - bf.y) * 2.44, 0.006, px));
      c = vec3(0.42, 0.37, 0.3) * (0.8 + 0.3 * vwHash12(floor(b) + hsh)) * (0.9 + 0.15 * vwNoise2(vec2(p.x * 3.0, p.y * 40.0)));
      c *= 1.0 - 0.5 * seam;
      rough = 0.9;
    } else if (pat == 11) {
      // a fascia sign: coloured band with light letters, lit at dusk
      float lx = fract(p.x / 0.32 + hsh * 3.0);
      float row = step(abs(p.y - 0.5 * size.y), size.y * 0.24);
      float letter = row * step(0.12, lx) * step(lx, 0.78) * step(0.25, vwHash12(vec2(floor(p.x / 0.32 + hsh * 3.0), hsh * 17.0))) * step(0.3, abs(p.x - 0.5 * size.x) / max(0.5 * size.x, 0.01) * 0.0 + 1.0);
      float ends = step(0.18 * size.x, p.x) * step(p.x, 0.82 * size.x);
      vec3 ink = vec3(0.92, 0.9, 0.85);
      c = mix(fBase, ink, letter * ends);
      facEmis += (fBase * 0.4 + ink * letter * ends) * 0.9 * step(0.05, uWindowLight);
      rough = 0.35;
    }
    if ((marks / 2) % 2 == 1) {
      // warning triangle at eye height
      float bolt;
      float tri = modDanger(p, vec2(0.5 * min(size.x, 1.0), min(1.6, size.y * 0.7)), 0.26, bolt);
      c = mix(c, vec3(0.86, 0.66, 0.06), tri);
      c = mix(c, vec3(0.02), bolt);
    }
    if ((marks / 4) % 2 == 1) {
      // a stencilled number: a row of block digits near the top
      vec2 sp = vec2(p.x - 0.12, p.y - (size.y - 0.42));
      float dg = step(0.0, sp.x) * step(sp.x, 0.62) * step(0.0, sp.y) * step(sp.y, 0.16);
      vec2 df = vec2(fract(sp.x / 0.12), sp.y / 0.16);
      float stroke = max(step(abs(df.x - 0.5), 0.18) * step(0.5, vwHash12(vec2(floor(sp.x / 0.12), 3.1 + hsh))), max(step(df.y, 0.15), step(0.85, df.y)) * step(abs(df.x - 0.5), 0.35));
      c = mix(c, vec3(0.85, 0.85, 0.82), dg * stroke);
    }
    if (rust > 0.0) {
      // rust eats the foot of the sheet and leaves a few spots higher up; all over it reads as camouflage
      float rs = vwNoise2(vec2(p.x * 5.0 + hsh * 11.0, p.y * 1.4)) * 0.6 + vwNoise2(p * 11.0 + hsh * 3.0) * 0.4;
      float foot = smoothstep(0.75, 0.05, p.y);
      float amt = rust * max(foot * smoothstep(0.3, 0.6, rs), 0.75 * smoothstep(0.7, 0.84, rs));
      c = mix(c, vec3(0.3, 0.13, 0.05) * (0.8 + 0.4 * rs), clamp(amt, 0.0, 0.8));
    }
    if ((marks / 16) % 2 == 1 || (pat == 5 && vwHash12(vec2(fSeed, 77.7)) < 0.45)) {
      vec3 tc;
      float a = modTag(vec2(p.x + vFacWin.x * 3.1, p.y), fSeed, tc);
      c = mix(c, tc, a * 0.9);
    }
    fCol = c;
    fR = rough;
`;
