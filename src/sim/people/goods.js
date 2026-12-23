/**
 * Goods: how one model of a stall or of an artist's board stands in a row without looking copied. A vertex of a
 * thing that differs from copy to copy (a doll, a shawl, a hat, a portrait) carries no colour of its own but a
 * *good*: the number of the thing and a list to take its colour from. The instance's seed (its `phase`) and the
 * number of the thing draw the entry, in the vertex shader (gearRender.js), so a hundred stalls with other
 * goods on each are still one draw of one mesh.
 *
 * ```js
 * b.panel(at, w, h, 0, good(12, GOODS.SHAWL));                      // thing 12, a colour of the list
 * b.panel(at, w, h, 0, good(12, GOODS.SHAWL, { k: 0.8 }));          // the same colour in its shade
 * b.face(pts, good(40, GOODS.PORTRAIT, { role: 3 }));               // entry 3 of the row drawn for thing 40
 * b.face(pts, good(40, GOODS.PORTRAIT, { role: 1, opt: 0, of: 2 })) // only on the copies that draw option 0 of 2
 * ```
 *
 * On the vertex: `ctl.x = 3 + 4 * tag` (tint code 3), `ctl.y = 0` (it does not move), `ctl.z` the number of the thing,
 * `ctl.w` the packed code below. Pure, no three.js.
 */
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (s) => {
  const v = parseInt(s.slice(1), 16);
  return [lin(((v >> 16) & 255) / 255), lin(((v >> 8) & 255) / 255), lin((v & 255) / 255)];
};
const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);

/** Every colour of every list, linear. */
export const GOODS_COLOURS = [];
/** A list: `rows` entries of `stride` colours each from `base` on. */
function list(rows, stride = 1) {
  const base = GOODS_COLOURS.length;
  for (const r of rows) for (const c of stride === 1 ? [r] : r) GOODS_COLOURS.push(typeof c === 'string' ? rgb(c) : c);
  return Object.freeze({ base, n: rows.length, stride });
}

const PAPER = rgb('#EDE8DA');
/** A portrait in one ink: the paper is the light on the face. Roles: backdrop, hair, coat, face, dark, mouth, neck. */
function drawn(hex) {
  const ink = rgb(hex);
  const face = mix(ink, PAPER, 0.62);
  const dark = ink.map((v) => v * 0.7);
  return [mix(ink, PAPER, 0.86), ink, mix(ink, PAPER, 0.25), face, dark, dark, mix(face, dark, 0.25)];
}
/** ... and in pastel or oil. */
function painted(back, hair, coat, face) {
  const dark = rgb('#4A2C22');
  return [rgb(back), rgb(hair), rgb(coat), rgb(face), dark, rgb('#A8483E'), mix(rgb(face), dark, 0.25)];
}

export const GOODS = Object.freeze({
  /** Coats and kerchiefs of nesting dolls, painted trays. */
  DOLL: list(['#C22A2A', '#1F4E9C', '#2E6C54', '#7A1E2B', '#E8C21E', '#D9541E', '#5B2E7A', '#1B1A1E', '#2F87A8', '#C2457A']),
  /** Pavlovo Posad shawls and scarves. */
  SHAWL: list(['#B3262B', '#1F2A44', '#2E6C54', '#E8C21E', '#7A1E2B', '#F0EEE8', '#17171A', '#6A2E6E', '#2F7F96', '#C46A2C', '#D8B7A0']),
  FUR: list(['#4A3222', '#8E8A84', '#1E1A18', '#CFC8BA', '#8A5A34', '#3F4636']),
  MUG: list(['#F0EEE8', '#1F4E9C', '#7A1E2B', '#E8C21E', '#1E1F22', '#69A9DA', '#F0EEE8']),
  MAGNET: list(['#E8C21E', '#69A9DA', '#C22A2A', '#F0EEE8', '#2E9C74', '#E58AAE', '#1F4E9C', '#D9541E']),
  PORTRAIT: list(
    [
      drawn('#8A4A32'),
      painted('#B9C2C4', '#5A3A22', '#8A2F3A', '#E2B48F'),
      drawn('#3A3A3C'),
      painted('#CFC3B2', '#C79A55', '#3E5A80', '#EBC3A2'),
      drawn('#4A3A30'),
      painted('#9FB2A4', '#8E3F1E', '#4F6B45', '#EAC0A4'),
      painted('#D8CDBE', '#17120F', '#E8E2D4', '#A8744F'),
      painted('#8FA0AE', '#B9B6B0', '#23262B', '#DDAF90'),
      drawn('#6E4B3A'),
    ],
    7,
  ),
  SKY: list(['#9DB9D6', '#E3B98A', '#C7CBD2', '#6F8FB8', '#D9A9A0', '#4E5F86']),
  WALL: list(['#C99A5C', '#A79C8E', '#8E5846', '#748089', '#D9B255']),
  /** No colour of the list's own: for a face that only shows on some copies. */
  ONE: list([[1, 1, 1]]),
});

/**
 * The colour argument of a face of a good (gear.js `GearBuilder`).
 * @param {number} thing its number: one draw per number and instance
 * @param {{base: number, n: number, stride: number}} list one of `GOODS`
 * @param {{role?: number, k?: number, opt?: number, of?: number}} [o] `role` the entry of the row, `k` <= 1 a shade,
 *   `opt` of `of` (2 or 3): the face shows only on the instances that draw this option for the thing
 */
export function good(thing, list, o = {}) {
  const k = Math.min(1, o.k === undefined ? 1 : o.k); // (a vertex colour over 1 would shine: gearRender.js)
  const col = [k, k, k];
  col.good = [thing, (list.base + (o.role || 0)) | (list.n << 8) | (list.stride << 13) | ((o.opt || 0) << 17) | ((o.of || 0) << 19)];
  return col;
}

/** The dice of the shader. */
export const goodsHash = (thing, seed) => {
  const s = Math.sin(thing * 12.9898 + seed * 78.233) * 43758.5453;
  return s - Math.floor(s);
};

/** What the shader makes of a good on the instance `seed`: its colour, or null where it does not show. */
export function goodOf(thing, code, seed) {
  const of = (code >> 19) & 3;
  if (of > 0 && Math.floor(goodsHash(thing + 37, seed) * of) !== ((code >> 17) & 3)) return null;
  const row = Math.floor(goodsHash(thing, seed) * ((code >> 8) & 31));
  return GOODS_COLOURS[(code & 255) + ((code >> 13) & 15) * row];
}

/** For the vertex shader: `bool gearGood(float thing, float code, float seed, out vec3 colour)`. */
export const GOODS_GLSL = /* glsl */ `
const vec3 GOODS[${GOODS_COLOURS.length}] = vec3[${GOODS_COLOURS.length}](${GOODS_COLOURS.map((c) => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`).join(', ')});
float gearDice(float thing, float seed) { return fract(sin(thing * 12.9898 + seed * 78.233) * 43758.5453); }
bool gearGood(float thing, float codeF, float seed, out vec3 colour) {
  int code = int(codeF + 0.5);
  int of = (code >> 19) & 3;
  int row = min(int(gearDice(thing, seed) * float((code >> 8) & 31)), ((code >> 8) & 31) - 1);
  colour = GOODS[clamp((code & 255) + ((code >> 13) & 15) * row, 0, ${GOODS_COLOURS.length - 1})];
  return of == 0 || int(gearDice(thing + 37.0, seed) * float(of)) == ((code >> 17) & 3);
}
`;
