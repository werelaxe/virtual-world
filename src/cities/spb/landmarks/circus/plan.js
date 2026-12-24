/**
 * The Circus on the Fontanka: the plan and the heights, metres. Local frame: origin = the middle of the front on the pavement,
 * +z = out of it towards Belinsky Square, +x = right (towards the Fontanka).
 *
 * The outline is the OSM one (28691685). The round wall is a true circle (fitted to its corners: 27.5 m, 0.1 m off); heights and the
 * order of the front are read off photographs of 1887, 1903 and 1985 with the 25.2 m of the front as the measure [E, 0.2 m].
 */
export const at = { e: 1439.315, n: -81.955 };
export const facing = 145.837;

/** Half the width of the front, how far its middle steps back, where the corner parts end. */
export const FRONT = { half: 12.6, step: 0.15, corner: 7.9, bay: 5.3 };
/** Heights of the front: the string course over the doors, the sills of the big windows, the entablature, the attic, the parapet. */
export const Y = { foot: -0.6, belt: 6.05, dado: 6.5, sill: 7.35, spring: 10.9, crown: 12.2, order: 13.35, corona: 14.4, attic: 14.97, upper: 16.86, block: 17.2, top: 18.35 };
/** Storeys of the round wall and of the ranges behind it: floors, then the top of the cornice and of the parapet. */
export const S = { h: [6.2, 5.7, 3.4], cornice: 1.2, eaves: 16.5, top: 17.5 };
/** The canopy: how far it stands out, its posts, the arched porches at its ends. */
export const CANOPY = { d: 4.4, wall: 6.0, edge: 4.95, posts: [2.7, 8.25, 12.35], porch: 10.3, rise: 1.0 };
/** The dome over the ring: 49.7 m wide, as Kenel's was; the flat round lantern on it. */
export const DOME = { x: -1.75, z: -35.9, wall: 27.5, r: 24.85, y: 17.2, rise: 6.3, eye: 6 };

const RAD = Math.PI / 180;
/** A point of the round wall at `deg` (0 = +x, 90 = the front). */
export const onDrum = (deg, r = DOME.wall) => [DOME.x + r * Math.cos(deg * RAD), DOME.z + r * Math.sin(deg * RAD)];

/** The arcs of the round wall that show, cut into flat facets: `W` = a window on every storey, `P` = a pier. */
export const ARCS = {
  right: { from: 48.62, to: 17.68, kinds: 'PWWWP' },
  left: { from: 166.21, to: 121.55, kinds: 'PWWWPWWWP' },
};
function arc({ from, to, kinds }) {
  const out = [];
  for (let i = 0; i <= kinds.length; i++) out.push(onDrum(from + ((to - from) * i) / kinds.length));
  return out;
}

/** The corners of the front block that the other walls start from. */
export const RIGHT = [[12.6, 0], [12.59, -6.87], [10.42, -6.87]];
export const LEFT = [[-12.61, -8.39], [-12.6, 0]];
const REAR = [[26.86, -27.55], [26.87, -82.94], [18.31, -82.94], [18.32, -77.09], [-21.07, -77.1], [-21.06, -83.64], [-30.51, -83.64], [-30.51, -29.34], [-28.42, -29.35]];

/**
 * The walls behind the front block, one line from its right side round to its left side, and what every run of it holds:
 * `kind`: blank, W, P (see ARCS), straight (`bays` windows), quay (the long side on the Fontanka), yard.
 */
export const LINE = [];
export const RUNS = [];
{
  const add = (p, run) => { LINE.push(p); if (run) RUNS.push(run); };
  add(RIGHT[2], { kind: 'blank' });
  add([10.49, -12.94], { kind: 'straight', bays: 2, margin: 0.75 });
  arc(ARCS.right).slice(0, -1).forEach((p, i) => add(p, { kind: ARCS.right.kinds[i] }));
  add([24.42, -27.56], { kind: 'blank' });
  const REAR_RUNS = [{ kind: 'quay', bays: 19, margin: 0.9 }, { kind: 'yard' }, { kind: 'yard' }, { kind: 'yard' }, { kind: 'yard' }, { kind: 'yard' }, { kind: 'side' }, { kind: 'blank' }];
  REAR.slice(0, -1).forEach((p, i) => add(p, REAR_RUNS[i]));
  arc(ARCS.left).slice(0, -1).forEach((p, i) => add(p, { kind: ARCS.left.kinds[i] }));
  add([-16.07, -12.5], { kind: 'blank' });
  add([-16.07, -8.39], { kind: 'joint' });
  add(LEFT[0]);
}
/** The ranges behind the round wall, the ring of their roof. */
export const REAR_RING = REAR;
/** The outline of the whole building. */
export const RING = [LEFT[1], ...RIGHT, ...LINE.slice(1)];
/** The outline of the front block above the round wall, which it runs into. */
export const BLOCK = [[-12.6, -13.5], [-12.6, 0], [12.6, 0], [12.59, -6.87], [10.42, -6.87], [10.46, -13.5]];
