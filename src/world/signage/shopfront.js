/**
 * What hangs and stands at the door of a shop (DOM-free, pure; docs/style/street.md 4.5 "At the door"): the hours on
 * the sheet of the door or on a plate beside it, the card that says «Открыто» or «Закрыто» by the game clock, a lit
 * «Открыто» in the window, the «24 часа» box of a shop that never closes, the menu in its case, words on the glass, a
 * sale poster, tubs with a thuja or summer flowers, a mat, a board on the pavement while the shop trades, lanterns at
 * a restaurant's door and the roller shutter of a closed shop.
 *
 * Every `draw*` writes one thing into the tile's body mesh and glyph list (writer.js), in a frame whose origin the
 * caller sets (place.js `shopfront`); none of them is a mesh or a draw call of its own. What follows the clock carries
 * the hours of its tenant (`o.code`, facade/hours.js `hoursCode`) and one of the classes `VIS.SHOP_OPEN`,
 * `VIS.SHOP_SHUT`, `LIT.OPEN`: the material shows, hides and lights it, nothing is rebuilt.
 *
 * Sizes are [E], measured against a door 0.9-1.0 m wide in the photographs of the brief (Nevsky 30, the Griboedov
 * embankment); no trademarks, the words are those of the trade.
 */
import { MAT, LIT, VIS, Frame, hex, shade } from './writer.js';
import { FACE } from './glyphs.js';
import { fitLine } from './text.js';
import { DOOR_SHEET } from '../facade/hours.js';

const TAU = Math.PI * 2;
const INK = hex('#26282B');
const IRON = hex('#1C1E1F');
const STEEL = hex('#9A9DA0');
const OPEN_GREEN = hex('#1E7A3C');
const SHUT_RED = hex('#B3261E');

/** Plates with the hours beside a door: acrylic on steel caps, brass, a dark plate, a blue one (street.md 4.5). */
export const PLATE_STYLES = Object.freeze([
  { bg: hex('#F1F0EA'), fg: INK, mat: MAT.PLASTIC, caps: true },
  { bg: hex('#B08D3C'), fg: hex('#1E1A12'), mat: MAT.GOLD, caps: true },
  { bg: hex('#23262B'), fg: hex('#F1F0EA'), mat: MAT.PLASTIC, caps: false },
  { bg: hex('#1F3E7A'), fg: hex('#F1F0EA'), mat: MAT.ENAMEL, caps: false },
]);

/** Words on the glass by the kind of the tenant (`Poi.k`): what is sold, not a name. */
const GLASS_WORDS = [
  [/^amenity:cafe/, ['КОФЕ', 'ЗАВТРАКИ', 'ДЕСЕРТЫ', 'ВЫПЕЧКА', 'КОФЕ С СОБОЙ']],
  [/^amenity:restaurant/, ['БИЗНЕС-ЛАНЧ', 'ЗАВТРАКИ', 'КУХНЯ', 'БАР']],
  [/^amenity:(bar|pub)/, ['БАР', 'КУХНЯ', 'КОКТЕЙЛИ']],
  [/^amenity:fast_food/, ['ШАВЕРМА', 'БЛИНЫ', 'ПИРОЖКИ', 'ПЫШКИ', 'КОФЕ С СОБОЙ']],
  [/^shop:(bakery|pastry|confectionery)/, ['ХЛЕБ', 'ВЫПЕЧКА', 'ПИРОГИ', 'КОФЕ С СОБОЙ']],
  [/^shop:(convenience|supermarket|greengrocer)/, ['ПРОДУКТЫ', 'ОВОЩИ', 'ФРУКТЫ', 'НАПИТКИ', 'ХЛЕБ']],
  [/^shop:florist/, ['ЦВЕТЫ', 'БУКЕТЫ', 'ДОСТАВКА']],
  [/^shop:books/, ['КНИГИ', 'ОТКРЫТКИ', 'КАРТЫ', 'КАЛЕНДАРИ']],
  [/^amenity:pharmacy/, ['ЛЕКАРСТВА', 'ВИТАМИНЫ', 'КОСМЕТИКА', 'ОПТИКА']],
  [/^shop:hairdresser/, ['СТРИЖКИ', 'УКЛАДКИ', 'ОКРАШИВАНИЕ']],
  [/^shop:beauty/, ['МАНИКЮР', 'ПЕДИКЮР', 'БРОВИ', 'МАССАЖ']],
  [/^shop:(gift|souvenir)/, ['СУВЕНИРЫ', 'МАТРЁШКИ', 'ЯНТАРЬ', 'ПЛАТКИ', 'ФАРФОР', 'МАГНИТЫ']],
  [/^(shop:mobile_phone|craft:electronics_repair)/, ['РЕМОНТ', 'ТЕЛЕФОНЫ', 'ЧЕХЛЫ', 'СТЁКЛА', 'АКСЕССУАРЫ']],
  [/^shop:(clothes|boutique|fashion)/, ['НОВАЯ КОЛЛЕКЦИЯ', 'ОДЕЖДА', 'АКСЕССУАРЫ']],
  [/^shop:shoes/, ['ОБУВЬ', 'СУМКИ', 'НОВАЯ КОЛЛЕКЦИЯ']],
  [/^shop:jewelry/, ['ЗОЛОТО', 'СЕРЕБРО', 'ЯНТАРЬ', 'ЧАСЫ']],
  [/^shop:copyshop/, ['КОПИИ', 'ПЕЧАТЬ', 'ФОТО НА ДОКУМЕНТЫ']],
  [/^shop:optician/, ['ОЧКИ', 'ЛИНЗЫ', 'ПРОВЕРКА ЗРЕНИЯ']],
];
/** Lines of a board on the pavement by the kind of the tenant: one set is picked. */
const BOARD_WORDS = [
  [/^amenity:cafe/, [['КОФЕ', 'С СОБОЙ'], ['ЗАВТРАКИ', 'ВЕСЬ ДЕНЬ'], ['БИЗНЕС-ЛАНЧ', '12–16']]],
  [/^amenity:restaurant/, [['БИЗНЕС-ЛАНЧ', '12–16'], ['ЗАВТРАКИ', 'С 9:00']]],
  [/^amenity:fast_food/, [['ШАВЕРМА', 'БЛИНЫ'], ['ПЫШКИ', 'КОФЕ'], ['ПИРОЖКИ', 'ГОРЯЧИЕ']]],
  [/^shop:(bakery|pastry)/, [['СВЕЖИЙ', 'ХЛЕБ'], ['ВЫПЕЧКА', 'КОФЕ']]],
  [/^shop:hairdresser/, [['СТРИЖКИ', 'БЕЗ ЗАПИСИ']]],
  [/^(shop:mobile_phone|craft:electronics_repair)/, [['РЕМОНТ', 'ТЕЛЕФОНОВ']]],
  [/^shop:copyshop/, [['КОПИИ', 'ПЕЧАТЬ'], ['ФОТО', 'НА ДОКУМЕНТЫ']]],
  [/^shop:florist/, [['ЦВЕТЫ', 'БУКЕТЫ']]],
  [/^(shop:shoe_repair|craft:shoemaker)/, [['РЕМОНТ', 'ОБУВИ']]],
  [/^craft:key_cutter/, [['КЛЮЧИ', 'ЗА 5 МИНУТ']]],
  [/^shop:(gift|souvenir)/, [['СУВЕНИРЫ', 'ОТКРЫТКИ']]],
];
/**
 * Dishes of the menu in a case by a door (ordinary fare of a Russian cafe, the same in every city: a dish that
 * belongs to one city would have to come from its city module; the prices are drawn).
 */
const DISHES = ['Борщ', 'Солянка', 'Уха', 'Пельмени', 'Блины', 'Сырники', 'Котлета', 'Бефстроганов', 'Оливье', 'Пирожки', 'Морс', 'Кофе', 'Чай'];

const pickBy = (table, kind) => {
  for (const [re, v] of table) if (re.test(kind || '')) return v;
  return null;
};
/** Words for the glass of a tenant of kind `k`, or null. */
export const glassWords = (k) => pickBy(GLASS_WORDS, k);
/** Sets of lines for the pavement board of a tenant of kind `k`, or null: such trades put no board out. */
export const boardWords = (k) => pickBy(BOARD_WORDS, k);

/** A line centred on a = 0 with its baseline at b; shrinks to fit `maxW`. */
function put(gw, m, f, text, o, b, c, s) {
  const l = fitLine(m, text, { face: o.face === undefined ? FACE.sansBold : o.face, cap: o.cap, maxW: o.maxW, minCap: o.minCap || o.cap * 0.45, minSx: 0.8 });
  if (l) gw.line(f, l, (o.at || 0) - l.w / 2, b, c, s);
  return l;
}
const rectPts = (hw, hh, cb = 0) => [[-hw, cb - hh], [hw, cb - hh], [hw, cb + hh], [-hw, cb + hh]];

/** A level quad a0..a1 × c0..c1 at height b, facing up. */
function flat(bw, a0, a1, c0, c1, b) {
  bw.q(bw.v(a0, b, c1, 0, 1, 0), bw.v(a1, b, c1, 0, 1, 0), bw.v(a1, b, c0, 0, 1, 0), bw.v(a0, b, c0, 0, 1, 0));
}

/**
 * A surface of revolution about the up axis of the writer's frame: `rings` `[radius, height, colour?]` bottom up
 * (radius 0: a point), `sides` facets.
 */
function lathe(bw, rings, sides, rot = 0) {
  let prev = null;
  for (let i = 0; i < rings.length; i++) {
    const [r, y, col] = rings[i];
    if (col) bw.color(col);
    const p = rings[Math.max(0, i - 1)];
    const q = rings[Math.min(rings.length - 1, i + 1)];
    const dr = q[0] - p[0];
    const dy = q[1] - p[1];
    const L = Math.hypot(dr, dy) || 1;
    const ring = [];
    if (r < 1e-4) ring.push(bw.v(0, y, 0, 0, dr > 0 ? -1 : 1, 0));
    else {
      for (let s = 0; s < sides; s++) {
        const t = rot + (s / sides) * TAU;
        ring.push(bw.v(Math.cos(t) * r, y, Math.sin(t) * r, (Math.cos(t) * dy) / L, -dr / L, (Math.sin(t) * dy) / L));
      }
    }
    if (prev) {
      for (let s = 0; s < sides; s++) {
        const s1 = (s + 1) % sides;
        if (ring.length === 1 && prev.length > 1) bw.tri(prev[s], prev[s1], ring[0]);
        else if (prev.length === 1 && ring.length > 1) bw.tri(prev[0], ring[s1], ring[s]);
        else if (ring.length > 1) bw.q(prev[s], prev[s1], ring[s1], ring[s]);
      }
    }
    prev = ring;
  }
}

/**
 * The hours printed on the sheet of a shop door (the facade shader draws the paper, `DOOR_SHEET`). Frame origin: the
 * centre of the sheet, on the glass. `o`: `days`, `open`, `close` (texts), `all` round the clock, `note`.
 */
export function drawDoorHours(gw, m, f, o) {
  const W = DOOR_SHEET.hw * 2 - 0.03;
  const s = { col: INK };
  put(gw, m, f, 'РЕЖИМ РАБОТЫ', { cap: 0.013, maxW: W }, 0.082, 0, s);
  put(gw, m, f, o.days, { cap: 0.013, maxW: W, face: FACE.sans }, 0.052, 0, s);
  if (o.all) {
    put(gw, m, f, '24 ЧАСА', { cap: 0.03, maxW: W }, -0.004, 0, s);
    put(gw, m, f, 'круглосуточно', { cap: 0.013, maxW: W, face: FACE.sans }, -0.04, 0, s);
  } else {
    put(gw, m, f, `с ${o.open}`, { cap: 0.027, maxW: W }, 0.006, 0, s);
    put(gw, m, f, `до ${o.close}`, { cap: 0.027, maxW: W }, -0.042, 0, s);
  }
  if (o.note) put(gw, m, f, o.note, { cap: 0.011, maxW: W, face: FACE.sans }, -0.092, 0, s);
}

/**
 * The plate with the name and the hours beside a door. Frame origin: its centre on the wall. `o`: `w`, `h`, `style`
 * (index of `PLATE_STYLES`), `name`, `days`, `hours` (text), `note`.
 */
export function drawHoursPlate(bw, gw, m, f, o) {
  const st = PLATE_STYLES[o.style] || PLATE_STYLES[0];
  const hw = o.w / 2;
  const hh = o.h / 2;
  const k = o.h / 0.4;
  bw.frame(f).color(shade(st.bg, 0.7)).info(st.mat);
  bw.box(-hw, hw, -hh, hh, 0.004, 0.012, 60);
  bw.color(st.bg);
  bw.rect(-hw, hw, -hh, hh, 0.012);
  if (st.caps) {
    bw.color(STEEL).info(MAT.STEEL);
    for (const a of [-hw + 0.022, hw - 0.022]) for (const b of [-hh + 0.022, hh - 0.022]) bw.box(a - 0.007, a + 0.007, b - 0.007, b + 0.007, 0.012, 0.018, 61);
  }
  const s = { col: st.fg };
  const c = 0.0135;
  const W = o.w - 0.07;
  put(gw, m, f, o.name, { cap: 0.026 * k, maxW: W, minCap: 0.011 }, 0.115 * k, c, s);
  put(gw, m, f, '————————', { cap: 0.01 * k, maxW: W, face: FACE.sans }, 0.085 * k, c, s);
  put(gw, m, f, 'РЕЖИМ РАБОТЫ', { cap: 0.016 * k, maxW: W, face: FACE.sans }, 0.04 * k, c, s);
  put(gw, m, f, o.days, { cap: 0.016 * k, maxW: W, face: FACE.sans }, 0.005 * k, c, s);
  put(gw, m, f, o.hours, { cap: 0.034 * k, maxW: W, minCap: 0.012 }, -0.065 * k, c, s);
  if (o.note) put(gw, m, f, o.note, { cap: 0.013 * k, maxW: W, face: FACE.sans }, -0.125 * k, c, s);
}

/**
 * The card on a cord behind the glass of a door: «Открыто» while the shop trades, «Закрыто» else. Frame origin: the
 * centre of the card, on the glass. `o.code`: the hours; `o.inverse`: white letters on a coloured card.
 */
export function drawDoorCard(bw, gw, m, f, o) {
  const hw = 0.13;
  const hh = 0.07;
  const white = hex('#F3F1EA');
  bw.frame(f).color(hex('#D2D2CE')).info(MAT.PLASTIC);
  // the cord from a sucker on the glass
  for (const sgn of [-1, 1]) {
    const x = sgn * hw * 0.7;
    bw.q(bw.v(-0.002, hh + 0.085, 0.001, 0, 0, 1), bw.v(0.002, hh + 0.085, 0.001, 0, 0, 1), bw.v(x + 0.002, hh, 0.001, 0, 0, 1), bw.v(x - 0.002, hh, 0.001, 0, 0, 1));
  }
  bw.rect(-0.011, 0.011, hh + 0.078, hh + 0.1, 0.002);
  bw.hours(o.code);
  gw.hours(o.code);
  for (const [vis, ink, word] of [[VIS.SHOP_OPEN, OPEN_GREEN, 'ОТКРЫТО'], [VIS.SHOP_SHUT, SHUT_RED, 'ЗАКРЫТО']]) {
    const bg = o.inverse ? ink : white;
    const fg = o.inverse ? white : ink;
    bw.color(fg).info(MAT.PLASTIC, 0, 0, vis);
    bw.band(rectPts(hw, hh), rectPts(hw - 0.01, hh - 0.01), 0.002);
    bw.color(bg);
    bw.rect(-hw + 0.01, hw - 0.01, -hh + 0.01, hh - 0.01, 0.002);
    put(gw, m, f, word, { cap: 0.048, maxW: 2 * hw - 0.05 }, -0.024, 0.004, { col: fg, vis });
  }
  bw.hours(null);
  gw.hours(null);
}

/**
 * A sign of light in the window: «Открыто» in a ring, lit while the shop trades and dark glass else. Frame origin:
 * its centre, on the glass. `o.code`, `o.ring`, `o.col` (sRGB).
 */
export function drawOpenSign(bw, gw, m, f, o) {
  const ra = 0.27;
  const rb = 0.105;
  const n = 18;
  const el = (a, b) => {
    const P = [];
    for (let k = 0; k < n; k++) P.push([a * Math.cos((k / n) * TAU), b * Math.sin((k / n) * TAU)]);
    return P;
  };
  bw.frame(f).hours(o.code).color(o.ring).info(MAT.PLASTIC, LIT.OPEN);
  bw.band(el(ra, rb), el(ra - 0.016, rb - 0.016), 0.003);
  bw.hours(null);
  gw.hours(o.code);
  put(gw, m, f, 'ОТКРЫТО', { cap: 0.062, maxW: 2 * ra - 0.1 }, -0.031, 0.004, { col: o.col, lit: LIT.OPEN });
  gw.hours(null);
}

/**
 * The light box «24 часа» of a shop that never closes, on an arm at right angles to the wall (it burns day and
 * night). Frame origin: on the wall at the height of its centre. `o.col`, `o.fg`.
 */
export function drawAllDay(bw, gw, m, f, o) {
  const W = 0.48;
  const H = 0.34;
  const th = 0.05;
  const out = 0.16 + W / 2;
  bw.frame(f).color(IRON).info(MAT.STEEL);
  bw.box(-0.04, 0.04, -H / 2 + 0.02, H / 2 - 0.02, 0, 0.02, 61);
  for (const b of [-H / 4, H / 4]) bw.tube([0, b, 0.01], [0, b, 0.17], 0.011, 5);
  const pf = f.sub(0, 0, out, Math.PI / 2);
  const back = pf.sub(0, 0, 0, Math.PI);
  bw.frame(pf).color(shade(o.col, 0.6)).info(MAT.PLASTIC);
  bw.box(-W / 2, W / 2, -H / 2, H / 2, -th, th, 60);
  // the face glows deeper than its figures, or a white box would burn out and swallow them
  bw.color(o.col).info(MAT.PLASTIC, LIT.FACE);
  bw.rect(-W / 2, W / 2, -H / 2, H / 2, th);
  bw.frame(back).rect(-W / 2, W / 2, -H / 2, H / 2, th);
  for (const fr of [pf, back]) {
    const s = { col: o.fg, lit: LIT.ALWAYS };
    put(gw, m, fr, '24', { cap: 0.16, maxW: W - 0.08 }, -0.035, th + 0.003, s);
    put(gw, m, fr, 'ЧАСА', { cap: 0.045, maxW: W - 0.08 }, -0.125, th + 0.003, s);
  }
}

/**
 * The menu in a glazed case beside the door of a cafe. Frame origin: its centre on the wall. `o`: `frame` (sRGB),
 * `code`, `lit` (a lamp inside while the cafe trades), `rows` ([[dish, price]]).
 */
export function drawMenuCase(bw, gw, m, f, o) {
  const hw = 0.17;
  const hh = 0.24;
  const D = 0.045;
  bw.frame(f).color(shade(o.frame, 0.8)).info(MAT.PAINT);
  bw.box(-hw, hw, -hh, hh, 0, D, 60);
  bw.color(o.frame);
  bw.band(rectPts(hw, hh), rectPts(hw - 0.025, hh - 0.025), D);
  bw.hours(o.code).color(hex('#EFE8D6')).info(MAT.ENAMEL, o.lit ? LIT.OPEN : LIT.NONE);
  bw.rect(-hw + 0.025, hw - 0.025, -hh + 0.025, hh - 0.025, D - 0.012);
  bw.hours(null);
  const c = D - 0.0105;
  const s = { col: hex('#3A2A1E') };
  put(gw, m, f, 'МЕНЮ', { cap: 0.03, maxW: 0.2, face: FACE.serifBold }, hh - 0.085, c, s);
  let b = hh - 0.135;
  for (const [dish, price] of o.rows) {
    const l = fitLine(m, dish, { face: FACE.serif, cap: 0.014, maxW: 0.17, minCap: 0.009 });
    if (l) gw.line(f, l, -hw + 0.045, b, c, s);
    const p = fitLine(m, String(price), { face: FACE.serif, cap: 0.014, maxW: 0.06 });
    if (p) gw.line(f, p, hw - 0.045 - p.w, b, c, s);
    b -= 0.036;
    if (b < -hh + 0.04) break;
  }
}
/** `n` rows of a menu, drawn with `r` (core/rng.js). */
export function menuRows(r, n) {
  const left = DISHES.slice();
  const rows = [];
  for (let k = 0; k < n && left.length; k++) rows.push([left.splice(r.int(0, left.length - 1), 1)[0], 10 * r.int(15, 69)]);
  return rows;
}

/**
 * Words in vinyl on the glass of a shop window, one under the other. Frame origin: the middle of the lower edge of
 * the glass, on the glass. `o`: `w` (of the glass), `lines`, `cap`, `y` (baseline of the first line), `col`, `left`.
 */
export function drawGlassWords(gw, m, f, o) {
  let b = o.y;
  for (const t of o.lines) {
    const l = fitLine(m, t, { face: o.face === undefined ? FACE.sansBold : o.face, cap: o.cap, maxW: o.w - 0.36, minCap: o.cap * 0.55, minSx: 0.8, track: 0.03 });
    if (l) gw.line(f, l, o.left ? -o.w / 2 + 0.16 : -l.w / 2, b, 0, { col: o.col });
    b -= o.cap * 1.75;
  }
}

/** A sale poster behind the glass. Frame origin: its centre, on the glass. `o`: `col`, `pct`. */
export function drawPoster(bw, gw, m, f, o) {
  const hw = 0.25;
  const hh = 0.35;
  bw.frame(f).color(o.col).info(MAT.ENAMEL);
  bw.rect(-hw, hw, -hh, hh, 0.002);
  const s = { col: hex('#F6F4EE') };
  put(gw, m, f, 'СКИДКИ', { cap: 0.075, maxW: 2 * hw - 0.08 }, 0.16, 0.004, s);
  put(gw, m, f, `${o.pct}%`, { cap: 0.17, maxW: 2 * hw - 0.08 }, -0.09, 0.004, s);
  put(gw, m, f, 'на всё', { cap: 0.04, maxW: 2 * hw - 0.08, face: FACE.sans }, -0.2, 0.004, s);
}

/**
 * A tub on the pavement by a door. Frame origin: the middle of its foot. `o`: `s` side or diameter, `h`, `col`,
 * `round`, `plant` ('thuja', 'ball', 'flowers' or ''), `leaf`, `bloom` (sRGB), `ph` height of a thuja.
 */
export function drawTub(bw, f, o) {
  const r = o.s / 2;
  const h = o.h;
  bw.frame(f).color(o.col).info(MAT.PAINT);
  if (o.round) lathe(bw, [[r * 0.78, 0], [r, h], [r * 0.9, h], [r * 0.9, h - 0.04]], 8, 0.4);
  else bw.box(-r, r, 0, h, -r, r, 15);
  bw.color(hex('#3A2C22')).info(MAT.FABRIC);
  if (o.round) lathe(bw, [[r * 0.9, h - 0.04], [0, h - 0.04]], 8, 0.4);
  else flat(bw, -r, r, -r, r, h - 0.04);
  if (!o.plant) return;
  const g = o.leaf;
  if (o.plant === 'thuja') lathe(bw, [[r * 0.55, h - 0.03, shade(g, 0.8)], [r * 0.95, h + 0.2, g], [r * 0.7, h + o.ph * 0.55, g], [0, h + o.ph, shade(g, 1.15)]], 7, 0.3);
  else if (o.plant === 'ball') lathe(bw, [[r * 0.4, h - 0.03, shade(g, 0.75)], [r * 0.95, h + 0.1, g], [r * 1.12, h + 0.24, g], [r * 0.9, h + 0.38, shade(g, 1.12)], [0, h + 0.45, shade(g, 1.2)]], 7, 0.3);
  else lathe(bw, [[r * 0.85, h - 0.04, shade(g, 0.8)], [r * 1.15, h + 0.07, g], [r * 0.85, h + 0.15, o.bloom], [0, h + 0.19, shade(o.bloom, 1.1)]], 7, 0.3);
}

/** A mat before a door. Frame origin: on the pavement, the middle of its edge at the door. `o`: `w`, `d`, `col`. */
export function drawMat(bw, f, o) {
  bw.frame(f).color(o.col).info(MAT.FABRIC);
  flat(bw, -o.w / 2, o.w / 2, 0, o.d, 0.012);
}

/**
 * A folding board on the pavement, its two faces along the street; it stands out only while the shop trades. Frame
 * origin: on the pavement under its ridge, r along the wall. `o`: `code`, `col` of the face, `fg`, `frame`, `lines`.
 */
export function drawBoard(bw, gw, m, f, o) {
  const H = 0.95;
  const sp = 0.2;
  const L = Math.hypot(sp, H);
  bw.hours(o.code);
  gw.hours(o.code);
  for (const sgn of [1, -1]) {
    // the face looks along sgn * r and leans back to the ridge
    const pf = new Frame(f.p(sgn * (sp + 0.02), 0, 0), f.d(0, 0, -sgn), f.d((sgn * H) / L, sp / L, 0), f.d((-sgn * sp) / L, H / L, 0));
    bw.frame(pf).color(o.frame).info(MAT.PAINT, 0, 0, VIS.SHOP_OPEN);
    bw.box(-0.3, 0.3, 0.07, L, -0.022, 0, 60);
    bw.band(rectPts(0.3, (L - 0.07) / 2, (L + 0.07) / 2), rectPts(0.27, (L - 0.07) / 2 - 0.03, (L + 0.07) / 2), 0);
    for (const a of [-0.3, 0.26]) bw.box(a, a + 0.04, 0, 0.07, -0.022, 0, 13);
    bw.color(o.col);
    bw.rect(-0.27, 0.27, 0.1, L - 0.03, 0);
    const s = { col: o.fg, vis: VIS.SHOP_OPEN };
    let b = L - 0.27;
    o.lines.forEach((t, i) => {
      const cap = i ? 0.075 : 0.1;
      put(gw, m, pf, t, { cap, maxW: 0.46 }, b, 0.003, s);
      b -= cap + 0.11;
    });
  }
  bw.hours(null);
  gw.hours(null);
}

/** A lantern on a bracket beside a door, lit after dark. Frame origin: on the wall at the height of its glass. */
export function drawLantern(bw, f, o) {
  const out = 0.17;
  bw.frame(f).color(IRON).info(MAT.STEEL);
  bw.box(-0.035, 0.035, -0.08, 0.12, 0, 0.015, 61);
  bw.tube([0, 0.04, 0.01], [0, 0.15, out], 0.009, 5);
  const lf = f.sub(0, 0, out, 0);
  bw.frame(lf);
  lathe(bw, [[0, -0.17], [0.045, -0.13]], 4, Math.PI / 4);
  lathe(bw, [[0.085, 0.07], [0, 0.15]], 4, Math.PI / 4);
  bw.color(o.glass || hex('#FFE2A8')).info(MAT.GLASS, LIT.NIGHT);
  lathe(bw, [[0.045, -0.13], [0.07, 0.07]], 4, Math.PI / 4);
}

/**
 * A roller shutter in an opening: its box under the lintel always, the curtain of slats while the shop is closed.
 * Frame origin: the middle of the foot of the opening on the wall. `o`: `w`, `h`, `depth` of the reveal, `col`, `code`.
 */
export function drawShutter(bw, f, o) {
  const hw = o.w / 2;
  const box = 0.2;
  bw.frame(f).color(shade(o.col, 0.82)).info(MAT.STEEL);
  bw.box(-hw, hw, o.h - box, o.h, -o.depth + 0.01, -0.012, 17);
  bw.hours(o.code).color(o.col).info(MAT.SHUTTER, 0, 0, VIS.SHOP_SHUT);
  bw.rect(-hw, hw, 0, o.h - box, -0.04);
  bw.hours(null);
}
