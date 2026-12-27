/**
 * What the `meta` of all Kremlin towers has in common, and the names of the OSM objects they replace.
 * Heights and stars: docs/style-msk/landmarks-kremlin.md §2.2–2.3; places: the outlines of the bake (OpenStreetMap).
 */

/**
 * Night: a warm wash from below, the tents darker than the walls. The colour is worked out from the night photograph (brick there / brick by
 * day); the `#FFB066` of the dossier is what one sees on the wall: as the colour of the lamps it turned the brick into neon orange.
 */
export const FLOOD = Object.freeze({ color: '#FFE0A2', strength: 0.6 });
/** The gate towers one looks at: Спасская, Троицкая, Никольская. */
export const FLOOD_GATE = Object.freeze({ color: '#FFE0A2', strength: 0.72 });
/** The curtain wall is lit only in passing: on the night photograph from the embankment it gives a third of the light of its tower. */
export const FLOOD_WALL = Object.freeze({ color: '#FFE0A2', strength: 0.26 });

/** How deep every tower reaches under its ground (metres): the river towers stand on a slope once there is relief. */
export const FOOT = -4;

/**
 * Common fields of a tower's meta.
 * @param {{id: string, name: string, at: [number, number], facing: number, height: number, radius: number, ids: number[], vanes?: Object[]}} o
 */
export function towerMeta(o) {
  const { id, name, at, facing, height, radius, ids, vanes = [], ...rest } = o;
  return {
    id, name,
    replaces: ids,
    at: { e: at[0], n: at[1] },
    facing,
    ground: 'curb',
    radius, height,
    far: 'city',
    pad: 3,
    midTo: Math.max(1400, height * 60),
    flood: FLOOD,
    vanes,
    ...rest,
  };
}

/** The entry of `meta.vanes` of a ruby star whose top is `top` metres over the ground. */
export function starVane(span, top, x = 0, z = 0) {
  const R = span / (2 * Math.sin((72 * Math.PI) / 180));
  return { kind: 'star', x, y: top - R, z, span };
}

/** The entry of a gilt flag whose top is `top`. */
export const flagVane = (top, x = 0, z = 0, w = 0.9, h = 0.6) => ({ kind: 'flag', x, y: top - h, z, w, h });
