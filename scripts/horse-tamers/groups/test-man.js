import { man } from '../lib/man.js';
export function build() {
  const s = 1;
  return man({
    s, girth: 2.4, pelvis: [0, 0.93, 0], pelvisFront: [0, 0, 1], neck: [0, 1.47, 0], chestFront: [0, 0, 1],
    hip: { L: [0.09, 0.9, 0], R: [-0.09, 0.9, 0] }, knee: { L: [0.12, 0.49, 0.03], R: [-0.13, 0.5, 0.12] }, ankle: { L: [0.13, 0.075, 0], R: [-0.16, 0.075, 0.02] },
    kneeFront: { L: [0.1, 0, 1], R: [-0.3, 0, 1] }, sh: { L: [0.195, 1.44, -0.01], R: [-0.195, 1.44, -0.01] }, el: { L: [0.3, 1.17, -0.03], R: [-0.44, 1.52, 0.12] }, wr: { L: [0.33, 0.93, 0.08], R: [-0.42, 1.75, 0.22] },
    foot: { L: { toe: [0.2, 0, 1] }, R: { toe: [-0.4, 0, 1] } }, hand: { L: { dir: [0, -1, 0.2], back: [1, 0, 0], kind: 'rest' }, R: { dir: [0, 1, 0.2], back: [-0.5, 0, -1], kind: 'grip' } },
    head: { at: [0, 1.665, 0.02], look: [0, 0.05, 1], up: [0, 1, 0], hair: { waved: true, seed: 23, thick: 5.5, amp: 0.007, pitch: 0.026, wave: 0.016, loose: 80, wind: [0.1, -0.7, -0.6], len: 0.1, r: 0.0125 } },
  }).field;
}
