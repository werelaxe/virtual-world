/**
 * Kinds of overhead wire (docs/style/street.md 6.2 L10, 6.5, 6.6) shared by the lamp placement (which makes the
 * lamp cables, the span wires and the data cables of a tile) and the wire renderer. DOM-free.
 *
 * A wire span is 8 floats (`SPAN_STRIDE` of lamps/catalog.js): `x0, y0, z0, x1, y1, z1` world metres of its two
 * ends, `sag` metres (how far the middle hangs below the chord), `kind`.
 */

/** Wire kinds. */
export const WIRE = Object.freeze({
  /** Steel cable of a cable-hung lamp (L10), facade to facade at 9-11 m. */
  LAMP: 0,
  /** Roof-to-roof data cable, black, 2-5 % sag. */
  DATA: 1,
  /** Steel span wire of the trolleybus / tram overhead, pole or wall to the contact wires. */
  SPAN: 2,
  /** Short dropper from a span wire down to a contact wire. */
  DROPPER: 3,
  /** Copper contact wire. */
  CONTACT: 4,
  /** Pull-off wire at curves and the extra wires of junctions. */
  PULL: 5,
  /** Festive light string slung under the span wires of the tier A streets, 1 December to 15 January (street.md 6.3). */
  GARLAND: 6,
});

export const WIRE_KIND_COUNT = 7;

/**
 * Look of each kind: `radius` metres (the renderer keeps every wire at least one pixel wide), sRGB `color`.
 * Diameters of street.md: contact wire 0.012, span and lamp cables 0.008, data cables 0.006-0.012.
 */
export const WIRE_STYLE = Object.freeze([
  { radius: 0.0045, color: 0x34373a },
  { radius: 0.005, color: 0x121212 },
  { radius: 0.0045, color: 0x3c3f42 },
  { radius: 0.003, color: 0x2e2e2e },
  { radius: 0.006, color: 0x2b2622 },
  { radius: 0.004, color: 0x3c3f42 },
  { radius: 0.012, color: 0x24261f },
]);

/** Days of the year (non-leap) with the festive light strings: 1 December .. 15 January (life.md 10.3). */
export function festive(dayOfYear) {
  return dayOfYear >= 335 || dayOfYear <= 15;
}

/** Height of the contact wires above the roadway (street.md 6.5). */
export const CONTACT_HEIGHT = 5.8;
/** Distance of the two wires of a trolleybus pair (street.md 6.5; the poles of src/sim/transit aim at it). */
export const PAIR_SPACING = 0.52;
/** How far a span wire runs above the contact wires it carries (street.md 6.5: 0.3-0.5). */
export const SPAN_ABOVE = 0.38;
