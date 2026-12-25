/**
 * From the notes of the robot to a ranked list: notes of one kind about one thing within a few metres are a cluster.
 */

/** How bad a kind is; a cluster ranks by this times its count. */
export const WEIGHT = { nan: 100, trap: 30, below: 30, inside: 10, blocked: 10, fall: 8, lift: 5, water: 4, snag: 1, door: 0.01, dip: 0.01 };
const NEAR = 5;

/** What a set of walls belongs to: `barriers`, `lm:kazan`, `building`... */
export function classOf(set) {
  if (!set) return '';
  const [k, id] = set.split(':');
  return { b: 'building', br: 'bridge parapet', e: 'embankment', lm: `landmark ${id}`, ledge: `ledge (${id})`, g: 'ground parapet', '?': 'unknown' }[k] || k;
}

const GUESS = {
  building: 'the wall of a house of the map stands across the way (a missing passage, an arcade, a shed on the path)',
  'bridge parapet': 'the parapet of a bridge crosses the way onto it',
  embankment: 'the railing or a wall of the embankment crosses the way',
  barriers: 'a fence or a wall of the map without a gate where the path goes through',
  props: 'street furniture in the middle of the way',
  gardenworks: 'garden works or a trellis across the way',
  'ground parapet': 'the parapet of the ground mesh across the way',
};

export function cluster(found) {
  const out = [];
  const grid = new Map();
  for (const f of found) {
    const cls = classOf(f.set);
    const i = Math.floor(f.x / NEAR);
    const j = Math.floor(f.z / NEAR);
    let hit = null;
    for (let di = -1; di <= 1 && !hit; di++) {
      for (let dj = -1; dj <= 1 && !hit; dj++) {
        for (const c of grid.get(`${f.kind}|${cls}|${i + di}|${j + dj}`) || []) if (Math.hypot(c.x - f.x, c.z - f.z) < NEAR) hit = c;
      }
    }
    if (hit) {
      hit.count++;
      continue;
    }
    const c = { kind: f.kind, cls, x: f.x, y: f.y, z: f.z, count: 1, note: f };
    out.push(c);
    const key = `${f.kind}|${cls}|${i}|${j}`;
    if (grid.has(key)) grid.get(key).push(c);
    else grid.set(key, [c]);
  }
  for (const c of out) c.score = c.count * (WEIGHT[c.kind] || 1);
  return out.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
}

const pad = (v, n) => String(v).padEnd(n);

export function report(found, stats, { origin, before, seed }) {
  const clusters = cluster(found);
  const classes = new Map();
  for (const c of clusters) {
    const k = `${c.kind} | ${c.cls.replace(/^landmark .*/, 'landmark')}`;
    const v = classes.get(k) || { places: 0, notes: 0 };
    v.places++;
    v.notes += c.count;
    classes.set(k, v);
  }
  const kinds = {};
  for (const c of clusters) {
    const k = (kinds[c.kind] = kinds[c.kind] || { places: 0, notes: 0 });
    k.places++;
    k.notes += c.count;
  }
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const items = clusters.map((c) => ({
    kind: c.kind,
    what: c.cls,
    count: c.count,
    x: c.x,
    y: c.y,
    z: c.z,
    lat: +(origin.lat - c.z / 111320).toFixed(6),
    lon: +(origin.lon + c.x / (111320 * cosLat)).toFixed(6),
    guess: c.kind === 'snag' || c.kind === 'blocked' || c.kind === 'trap' ? GUESS[c.cls] || (c.cls.startsWith('landmark') ? 'the collision of the model reaches over the way' : c.cls.startsWith('ledge') ? 'a step too high to climb' : '') : '',
    note: c.note,
  }));
  const json = { seed, stats, kinds, classes: Object.fromEntries(classes), clusters: items };
  const text = (n) => {
    const l = [];
    l.push(`Robot walker, seed "${seed}": ${(stats.metres / 1000).toFixed(0)} km on foot, ${stats.lanes} walk lanes, ${stats.wanders} random walkers, ${stats.blocks} blocks, ${stats.wallSeconds} s`);
    l.push('', `${pad('kind', 10)}${pad('places', 8)}${pad('notes', 8)}${before ? 'places before' : ''}`);
    for (const k of Object.keys(WEIGHT)) {
      const v = kinds[k];
      const b = before && before.kinds[k];
      if (v || b) l.push(`${pad(k, 10)}${pad(v ? v.places : 0, 8)}${pad(v ? v.notes : 0, 8)}${before ? (b ? b.places : 0) : ''}`);
    }
    l.push('', 'By class (places):');
    for (const [k, v] of [...classes].sort((a, b) => b[1].places - a[1].places).slice(0, n > 1000 ? 1e9 : 30)) l.push(`  ${pad(v.places, 6)}${k}`);
    l.push('', 'Places, the worst first (world x, z in metres):');
    for (const c of items.slice(0, n)) {
      const f = c.note;
      l.push(`  ${pad(c.kind, 8)}${pad(`x${c.count}`, 5)}${pad(`${c.x}, ${c.z}`, 20)}${pad(c.what, 31)}${f.top !== undefined ? `top ${f.top} ` : ''}${f.h !== undefined ? `h ${f.h} ` : ''}${f.edge !== undefined ? `edge ${f.edge}/${f.side} ` : ''}${f.set || ''}`);
    }
    return l.join('\n');
  };
  return { json, text };
}
