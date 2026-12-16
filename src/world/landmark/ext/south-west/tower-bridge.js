/**
 * The granite tower-pavilions of the Fontanka's towered bridges (Lomonosov, 1785–1787; its twin Staro-Kalinkin):
 * docs/style/street.md §8.2 "tower-pavilion" and §8.3, docs/style/landmarks.md §4.5. Pure and DOM-free.
 *
 * A pavilion is square in plan, 2.9 × 2.9 m, 5.8 m to the top of the dome [V:P3 in street.md]: four corner piers
 * of lightly rusticated granite carrying a Doric entablature (triglyphs and guttae), open on all four sides so
 * that the footway passes through it, roofed by a low spherical granite dome on a plain ring, a gilded urn on
 * top. Heavy iron chains sag between the two pavilions of each side across the middle span (once they lifted
 * the draw span).
 *
 * Drawn in the current frame: origin = the middle of the pavilion on the deck surface, +z = outwards (away from
 * the roadway), +x along the bridge.
 */

/** Sizes of a pavilion, metres. */
export const PAVILION = Object.freeze({ w: 2.9, pier: 0.72, pierH: 3.55, ent: 0.78, ring: 0.32, dome: 0.95, urn: 0.75 });

/**
 * One pavilion. `m` = `{ granite, rustic, gold }` materials. `foot` = how far the piers go below the deck surface
 * (the footway kerb and the hump of the deck hide the joint).
 * @param {import('../../kit/geo.js').Geo} g
 * @param {{granite: Object, rustic: Object, gold: Object}} m
 * @param {{foot?: number, tablet?: string}} [o]
 */
export function pavilion(g, m, o = {}) {
  const P = PAVILION;
  const half = P.w / 2, pw = P.pier, foot = o.foot === undefined ? 0.35 : o.foot;
  const yE = P.pierH, yR = yE + P.ent, yD = yR + P.ring;
  if (g.far) {
    g.mat(m.granite);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.box({ w: pw, d: pw, h: yE + foot, x: sx * (half - pw / 2), z: sz * (half - pw / 2), y: -foot, open: 'b' });
    g.box({ w: P.w + 0.2, d: P.w + 0.2, h: P.ent + P.ring, y: yE });
    g.lathe({ profile: [[half * 0.95, yD], [half * 0.7, yD + P.dome * 0.7], [0, yD + P.dome]], segments: 6 });
    return;
  }
  // the corner piers: a moulded base, the shaft in rusticated courses, a capital band (Doric necking and abacus)
  g.mat(m.rustic);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const x = sx * (half - pw / 2), z = sz * (half - pw / 2);
      g.mat(m.granite);
      g.box({ w: pw + 0.12, d: pw + 0.12, h: foot + 0.28, x, z, y: -foot, open: 'b' });
      g.box({ w: pw + 0.06, d: pw + 0.06, h: 0.1, x, z, y: 0.28, open: 'b' });
      g.mat(m.rustic);
      g.box({ w: pw, d: pw, h: yE - 0.38 - 0.42, x, z, y: 0.38, open: 'bt' });
      if (g.near) {
        // rustication: chamfered joints as thin recessed bands every 0.45 m on the two outer faces
        g.mat(m.granite);
        for (let y = 0.38 + 0.45; y < yE - 0.6; y += 0.45) {
          g.box({ w: pw + 0.02, d: pw + 0.02, h: 0.035, x, z, y, open: 'bt' });
        }
      }
      g.mat(m.granite);
      // necking, echinus, abacus
      g.box({ w: pw - 0.04, d: pw - 0.04, h: 0.16, x, z, y: yE - 0.42, open: 'bt' });
      g.box({ w: pw + 0.08, d: pw + 0.08, h: 0.12, x, z, y: yE - 0.26, open: 'b' });
      g.box({ w: pw + 0.16, d: pw + 0.16, h: 0.14, x, z, y: yE - 0.14, open: 'b' });
    }
  }
  // the entablature round all four sides: architrave, frieze with triglyphs, cornice
  g.mat(m.granite);
  const arch = P.ent * 0.3, fr = P.ent * 0.42, cor = P.ent - arch - fr;
  g.box({ w: P.w + 0.08, d: P.w + 0.08, h: arch, y: yE });
  g.box({ w: P.w, d: P.w, h: fr, y: yE + arch, open: 'bt' });
  g.box({ w: P.w + 0.36, d: P.w + 0.36, h: cor, y: yE + arch + fr });
  if (g.near) {
    // triglyphs over the piers and in the middle of each side, guttae under them
    const tri = g.part((p) => {
      p.box({ w: 0.26, h: fr - 0.02, d: 0.05, y: 0.01, open: 'k' });
      for (const gx of [-0.065, 0, 0.065]) p.box({ w: 0.025, h: fr - 0.1, d: 0.02, x: gx, y: 0.06, z: 0.04, open: 'k' });
    });
    for (let side = 0; side < 4; side++) {
      g.push().rotY(side * 90);
      for (const x of [-(half - pw / 2), 0, half - pw / 2]) g.put(tri, x, yE + arch, P.w / 2);
      g.pop();
    }
  }
  // the ring and the low spherical dome with the gilded urn
  g.mat(m.granite);
  g.box({ w: P.w - 0.1, d: P.w - 0.1, h: P.ring * 0.5, y: yR });
  g.lathe({ profile: [[half * 0.98, yR + P.ring * 0.5], [half * 0.98, yD - 0.06], [half * 1.02, yD - 0.03], [half * 1.02, yD]], segments: g.seg(28, 12) });
  const dm = g.seg(28, 12);
  const prof = [];
  const n = g.seg(8, 4);
  const R = half * 0.98;
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * (Math.PI / 2);
    prof.push([R * Math.cos(t), yD + P.dome * Math.sin(t)]);
  }
  prof[n][0] = 0;
  g.lathe({ profile: prof, segments: dm });
  // the urn: foot, body, lid, knob (gilded)
  g.flood(1.5);
  g.mat(m.gold);
  const yu = yD + P.dome - 0.02, U = P.urn;
  const urn = g.near
    ? [[U * 0.16, yu], [U * 0.2, yu + U * 0.06], [U * 0.09, yu + U * 0.14], [U * 0.12, yu + U * 0.2], [U * 0.27, yu + U * 0.42], [U * 0.25, yu + U * 0.58], [U * 0.15, yu + U * 0.66], [U * 0.18, yu + U * 0.72], [U * 0.07, yu + U * 0.82], [U * 0.06, yu + U * 0.92], [U * 0.07, yu + U], [0, yu + U]]
    : [[U * 0.18, yu], [U * 0.1, yu + U * 0.16], [U * 0.27, yu + U * 0.45], [U * 0.16, yu + U * 0.7], [U * 0.07, yu + U * 0.9], [0, yu + U]];
  g.lathe({ profile: urn, segments: g.seg(14, 6) });
  g.flood(1);
}

/** Height above the deck where the chains hang from a pavilion, and how far inside its outer face. */
export const CHAIN_AT = Object.freeze({ y: PAVILION.pierH - 0.15, inset: 0.4 });
