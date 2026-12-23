/**
 * The chariot groups on the roofs: Glory over the arch of the General Staff, Victory on the Narva Gate, Apollo on the
 * Alexandrinsky Theatre, with the statues of the same three fronts. Sculpted by scripts/chariots/ and baked into `.vws`; and
 * `quadriga` and `trophy` of the kit (kit/chariot/). The files and their recipes, the models with and without them, their
 * budgets, and that every figure stands on the pedestal the building makes for it.
 */
import { describe, it, expect, vi } from 'vitest';
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createKit } from '../src/world/landmark/kit/index.js';
import { buildLandmark } from '../src/world/landmark/build.js';
import { loadSidecar } from '../src/world/landmark/registry.js';
import { frameOf, outlineOf } from '../src/world/landmark/frame.js';
import { openSculpt, decodeSculpt, fromBase64 } from '../src/world/landmark/sculptFormat.js';
import * as layout from '../src/cities/spb/landmarks/chariots/layout.js';
import points from '../src/cities/spb/landmarks/chariots/sculpts/points.js';
import { rings } from '../src/cities/spb/landmarks/chariots/draw.js';
import * as staff from '../src/cities/spb/landmarks/general-staff.js';
import * as staffChariot from '../src/cities/spb/landmarks/general-staff-chariot.js';
import * as staffArms from '../src/cities/spb/landmarks/general-staff-arms.js';
import * as gate from '../src/cities/spb/landmarks/narva-gate.js';
import * as gateGroup from '../src/cities/spb/landmarks/narva-gate-group.js';
import * as gateStatues from '../src/cities/spb/landmarks/narva-gate-statues.js';
import * as theatre from '../src/cities/spb/landmarks/alexandrinsky-theatre.js';
import * as apollo from '../src/cities/spb/landmarks/alexandrinsky-apollo.js';

vi.setConfig({ testTimeout: 120000 });

const k = createKit();
const CONST = { origin: { lat: 59.93903, lon: 30.31577 }, curbHeight: 0.15, waterLevel: -2.6 };
const DIR = fileURLToPath(new URL('../src/cities/spb/landmarks/chariots/sculpts/', import.meta.url));
const NAMES = readdirSync(DIR).filter((f) => f.endsWith('.sculpt.json')).map((f) => f.replace('.sculpt.json', ''));
const read = (name, level) => openSculpt(new Uint8Array(readFileSync(`${DIR}${name}.${level}.vws`)));
/** Their spears stand over the head: too thin for the farthest level, which ends at the hand or the crown. */
const LANCE = /young|old|leader|genius-a/;
const SCULPTED = [staffChariot, staffArms, gateGroup, gateStatues, apollo];
const PLAIN = [staff, gate, theatre];
const PLACES = {
  'general-staff-chariot': [...layout.STAFF_TEAM, ...layout.STAFF_CAR, ...layout.STAFF_LEADERS],
  'general-staff-arms': layout.STAFF_ARMS,
  'narva-gate-group': [...layout.NARVA_TEAM, ...layout.NARVA_CAR],
  'narva-gate-statues': layout.NARVA_FACE,
  'alexandrinsky-apollo': [...layout.ALEX_TEAM, ...layout.ALEX_CAR, ...layout.ALEX_FRONT],
};

/** Every file a model asks for at a level, opened. */
async function filesOf(mod, lod) {
  const got = new Map();
  if (mod.sculpts) for (const f of mod.sculpts({ lod, quality: 1 })) got.set(f.name, { level: f.level, mesh: await openSculpt(new Uint8Array(readFileSync(f.url))) });
  return got;
}
const env = (lod, files) => ({ lod, quality: 1, seed: 1, season: 'summer', sculpt: (n) => (files && files.get(n)) || null });
/** The same for a building that reads the outline of its OSM buildings. */
async function siteEnv(mod, lod, files) {
  const side = (mod.meta.replaces || []).length ? await loadSidecar('spb', mod.meta.id) : null, frame = frameOf(mod.meta, CONST);
  return { ...env(lod, files), meta: mod.meta, frame, curbHeight: 0.15, waterLevel: -2.6, outline: (id) => outlineOf(frame, side, id === undefined ? mod.meta.replaces[0] : id) };
}

/** Numbers of a Geo: triangles, broken vertices, the share of its surface whose normals look the other way. */
function check(g) {
  let bad = 0, back = 0, area = 0;
  const { pos, nrm, idx } = g;
  for (let i = 0; i < g.nv; i++) {
    const n = Math.hypot(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
    if (!Number.isFinite(pos[i * 3] + pos[i * 3 + 1] + pos[i * 3 + 2]) || !(Math.abs(n - 1) < 0.03)) bad++;
  }
  for (let t = 0; t < g.ni; t += 3) {
    const [a, b, c] = [idx[t] * 3, idx[t + 1] * 3, idx[t + 2] * 3];
    const u = [0, 1, 2].map((i) => pos[b + i] - pos[a + i]), v = [0, 1, 2].map((i) => pos[c + i] - pos[a + i]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const s = Math.hypot(...n);
    if (s < 1e-10) continue;
    area += s;
    if (n[0] * (nrm[a] + nrm[b] + nrm[c]) + n[1] * (nrm[a + 1] + nrm[b + 1] + nrm[c + 1]) + n[2] * (nrm[a + 2] + nrm[b + 2] + nrm[c + 2]) <= 0) back += s;
  }
  return { tris: g.tris, bad, back: back / area };
}


describe('n', () => { it('counts', async () => { for (const mod of [...SCULPTED, ...PLAIN]) { const n = []; for (const lod of ['near', 'mid', 'far']) { const g = mod.build(k, await siteEnv(mod, lod, await filesOf(mod, lod))); n.push(g.tris); } appendFileSync('/tmp/claude-0/s/435482580254/scratchpad/counts.txt', mod.meta.id + ' ' + n.join(' / ') + '\n'); } }); });
