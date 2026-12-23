/**
 * The mermaid of the railing of Anichkov Bridge, the left one of the pair: a seated woman, a scaled fish body rolling
 * away behind her into two leafy flukes, one hand on the ground, the other on the shell between the two.
 * Read from rail-mermaid.jpg (Wikipedia, "Аничков мост Чугунные перила с изображениями русалок"), pixels of its 500 px version.
 */
import { K, at, roll, egg, tail, leaf, withTails, V, union, add, sphere } from '../lib/cast.js';
import { M3, move, carve, scale } from '../lib/sdf.js';
import { head } from '../lib/head.js';
import { lock, furrow } from '../lib/clay.js';

/** Her head: parted hair in waves over the ears, gathered behind the neck. */
function headWithHair() {
  const face = head({ cheek: 1.12, jaw: 1.06, smile: 0.0014 });
  // on the skull: th from the crown down, ph from the front (0) to the side (90) and behind
  const D = Math.PI / 180, on = (s, th, ph, r = 1) => [s * 0.087 * r * Math.sin(th * D) * Math.sin(ph * D), 0.03 + 0.099 * r * Math.cos(th * D), -0.012 + 0.104 * r * Math.sin(th * D) * Math.cos(ph * D)];
  const hair = [];
  for (const s of [1, -1]) {
    [[52, 46, 88, 96], [44, 56, 96, 108], [35, 70, 104, 122], [25, 88, 116, 134], [14, 108, 128, 146]].forEach(([th0, ph1, ph2, ph3], i) => {
      const p = [[...on(s, th0, 7), 0.011], [...on(s, 58 - i * 4, ph1 * 0.72, 1.03), 0.017], [...on(s, 80 - i * 2, ph1 + 14, 1.05), 0.018], [...on(s, 106, ph2, 1.05), 0.017], [...on(s, 128, ph3, 0.98), 0.012]];
      hair.push(lock(p, { n: 4, seed: 5 + i + (s > 0 ? 0 : 20), wave: 0.5, waves: 2.2, flat: 0.75, steps: 18, full: 1.45, tip: 0.5 }));
    });
  }
  return union(0.003, face, union(0.002, ...hair));
}

export function build() {
  const back = (x, y, z) => at(x, y, z);
  // the trunk: ribs, waist, broad hips; the soft belly lies on them with a fold above and below
  let body = union(6 * K, egg(200.5, 142.5, -1, 17.5, 18.5, 11.5), egg(201.5, 157, -1, 15.5, 12, 11), egg(197, 188, -1, 24, 15, 13), roll([[183, 132, 7.8, -1], [201, 129.5, 8, -1], [218, 132, 7.8, -1]]), roll([[201, 131, 9, -1], [201, 118, 8.4, 0]]));
  body = add(body, [
    [egg(181, 188, 0, 13, 16.5, 12), 7 * K],
    [egg(202, 172.5, 1, 18.8, 12.8, 14.6), 2.4 * K],
    // the breasts hang from the collar bones
    ...[[191.6, 146], [212.4, 146]].flatMap(([x, y]) => [[egg(x, y - 6, 5, 6.5, 9, 5), 5 * K], [egg(x, y + 0.5, 8.4, 7.8, 7.3, 7), 2.6 * K], [egg(x + 0.4, y + 1.2, 14.9, 0.9, 0.9, 0.9), 1.4 * K]]),
    [roll([[199, 129.5, 1.3, 7.6], [191, 129.3, 1.5, 8.4], [184, 128.6, 1.4, 5]]), 2.2 * K],
    [roll([[204, 129.5, 1.3, 7.6], [212, 129.3, 1.5, 8.4], [219, 128.6, 1.4, 5]]), 2.2 * K],
  ]);
  body = carve(body, [
    [egg(205, 171, 16.4, 1.4, 1.9, 2.6), 1.6 * K],
    furrow(body, [back(202, 136, 14), back(202, 148, 14), back(203, 156, 14)], 2 * K, 3 * K, 0.6),
    furrow(body, [back(203, 163, 15), back(204, 168, 16)], 1.4 * K, 2 * K, 0.6),
  ]);
  const limbs = [
    // the arm she leans on, its hand spread on the ground
    [[[182, 134, 8.6, 1], [172, 148, 8, 4], [164, 162, 6.9, 6], [160.5, 172, 6.9, 7], [158.5, 184, 5.8, 8], [156, 192, 4.6, 8]], 3],
    [[[156, 191, 4.8, 8], [151, 197, 5, 8], [147, 201, 3.6, 8]], 2],
    // the arm to the shell
    [[[219, 134, 8.2, 0], [225, 145, 7.3, 3], [231, 155, 6.1, 5], [237, 150, 6, 5], [242, 143, 4.7, 6], [245, 137.5, 3.4, 7]], 3],
    // the leg drawn up behind, and the one lying in front
    [[[209, 183, 12, 0], [220, 172, 9.6, 2], [229.5, 160.5, 7.3, 4]], 4],
    [[[229.5, 160.5, 7.2, 4], [236, 171, 7, 3], [241, 181, 5, 3], [245.5, 189, 4.2, 3], [252, 194, 4, 3], [259, 197, 3, 3]], 2],
    [[[184, 192, 14, 5], [198, 196, 12.4, 6], [211, 192, 10.4, 7], [221.5, 185.5, 8.2, 7]], 2],
    [[[221.5, 185.5, 7.8, 7], [230, 191, 6.9, 7], [238, 197.5, 4.8, 7], [243, 200.5, 4.4, 7], [250, 202, 4, 7], [258, 203.6, 2.8, 7]], 2],
  ];
  let f = body;
  for (const [pts, k] of limbs) f = union(k * K, f, roll(pts));
  // fingers and toes
  const digits = [];
  for (let i = 0; i < 4; i++) {
    digits.push(roll([[151 - i * 1.2, 194.5 + i * 2.3, 2, 11 - i * 0.8], [146 - i * 0.6, 197 + i * 2, 1.8, 12 - i], [141.5 + i * 0.8, 199.5 + i * 1.4, 1.4, 11 - i]]));
  }
  for (let i = 0; i < 5; i++) digits.push(roll([[251 + i * 1.5, 200.5 + i * 0.4, 1.7, 10 - i], [257 + i * 1.3, 202.6 + i * 0.5, 1.35, 9.6 - i]]));
  // the hand under the shell; its fingers belong to the shell (anichkovRail.js)
  digits.push(egg(247, 135.5, 6.5, 4.4, 3, 3.4));
  f = union(1 * K, f, ...digits);
  f = union(2.2 * K, f, move(scale(headWithHair(), 1.16), M3.euler(12, 5, -3), at(201, 111.5, -2.5)));
  // locks behind the neck, down to the shoulder
  const px = ([x, y, r, z]) => [...at(x, y, z), r * K];
  f = union(1 * K, f, ...[[[[187, 114, 2.4, 3], [184.5, 119, 2.6, 1.5], [187, 124, 2.4, 3], [184, 129, 1.4, 6]]], [[[190, 116, 2.2, 1], [189, 122, 2.4, 1.5], [192, 127, 1.6, 4]]]].map(([p], i) => lock(p.map(px), { n: 3, seed: 40 + i, wave: 0.6, waves: 1.6, flat: 0.8, steps: 14, full: 1.4 })));
  // the fish: rolling up behind her, round, and back under itself; two stalks come up out of the coil
  const fish = tail([[176, 187, 15], [160, 184, 17], [145, 179, 18.6], [128, 171, 19.4], [110, 160, 18], [91, 153.5, 14.6], [74, 158, 13.3], [66, 172, 13], [69, 187, 11.4], [82, 195, 9.6], [97, 193.5, 9], [109, 187, 8, -5]], { across: 4.5, pitch: 0.62, amp: 1.2 });
  const stalks = [tail([[113, 150, 7.5, -4], [108, 139, 6.4], [100, 130, 5.4], [91, 121, 4.6]], { across: 3, pitch: 0.75, amp: 0.7, n: 40 }), tail([[116, 150, 7.5, -4], [116.5, 138, 6.2], [118, 128, 5.2], [121, 119, 4.6]], { across: 3, pitch: 0.75, amp: 0.7, n: 40 })];
  const c = (rib, x, y) => Object.assign(rib, { curl: [x, y] });
  const fins = [
    // left fluke
    leaf([c([[91, 121, 1], [84, 113, 3], [75, 105, 3.5], [62, 99, 3]], -4, -3), [[91, 121, 0], [80, 114, 2], [67, 107, 1.5], [57, 104, 1]], [[91, 122, 0], [78, 117.5, 3], [66, 113, 3], [56, 111, 2]], [[91, 122, 0], [78, 121, 1.5], [66, 119, 1.5], [57, 118, 1]], [[91, 123, 0], [80, 125, 3], [69, 123.5, 3.5], [59, 122, 2]]]),
    leaf([c([[91, 121, 1], [86, 112, 3], [84.5, 103, 4], [87, 95.5, 4]], 5, -1.5), [[91, 121, 0], [90, 111, 1.5], [90, 103, 2.5], [94, 96, 3]], c([[92, 121, 1], [95, 111, 3], [96, 103, 4], [97, 97, 4]], 2.5, 3.5)]),
    // right fluke
    leaf([c([[121, 118, 1], [115, 110, 3], [108.5, 103, 4], [105.5, 97, 4]], 4, -3), [[121, 118, 0], [117, 108, 1.5], [112, 100, 2.5], [111, 95, 3]], c([[121, 118, 1], [120, 108, 3], [117.5, 101, 4], [115, 96, 4]], -1, 4)]),
    leaf([c([[121, 118, 1], [126, 109, 3], [135, 102, 3.5], [142, 95, 3]], 3.5, -2), [[121, 118, 0], [129, 110.5, 1.5], [138, 105, 2], [146, 101, 2]], [[121, 119, 0], [130, 114, 3], [139, 110, 3], [147, 107, 2]], [[121, 119, 0], [131, 118, 1.5], [142, 116.5, 2], [150, 119, 2]], c([[121, 120, 0], [131, 122.5, 3], [142, 123, 3.5], [150, 122.5, 3]], 6, -3), c([[121, 121, 0], [130, 126, 1.5], [141, 126, 2], [148, 127, 2]], 2, 5)]),
    // the frill along the frame, the leaf on the back, the fin on the ground
    leaf([[[62, 121, 0], [55, 127, 1], [56, 135, 1.5]], [[57, 133, 0], [54.5, 141, 1], [58, 148, 1.5]], [[58, 146, 0], [54.5, 153, 1], [60, 160, 1.5]], [[66, 190, 2], [61, 197, 2], [60, 203, 1.5]], [[70, 192, 2], [66, 199, 2], [66, 203.5, 1.5]]], { r0: 2.8, r1: 4.2, end: 2, fill: false }),
    leaf([c([[151, 178, 10], [146.5, 167, 13], [146, 157, 12], [147.5, 151, 11]], 3, -1), c([[149, 180, 10], [142, 169, 13], [138, 159, 12], [137, 153, 10]], -1, -2), [[148, 182, 10], [140, 174, 13], [135, 167, 11]]], { r0: 2.4, r1: 3.6 }),
    leaf([[[152, 196, 8], [140, 193, 11], [128, 190.5, 10]], [[152, 198, 8], [138, 197, 9], [121, 195, 9]], [[152, 200, 8], [136, 200, 10], [116, 200.5, 9]], [[152, 202, 7], [134, 203, 8], [113, 203.5, 7]]], { r0: 2, r1: 3 }),
  ];
  return withTails(union(0.8 * K, f, union(1.5 * K, fish, ...stalks), ...fins), [fish, ...stalks]);
}
