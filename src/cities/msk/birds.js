/** The birds of Moscow (docs/style-msk/life.md §7): the hooded crow leads, gulls are few. Shapes: docs/design/scale.md §4. */
export default Object.freeze({
  /** Roosts of 100–300 crows on winter evenings [E]; the points stand among the trees of the two gardens. */
  roosts: Object.freeze([
    Object.freeze({ lat: 55.7527, lon: 37.6138, r: 60 }), // Александровский сад
    Object.freeze({ lat: 55.7195, lon: 37.5915, r: 70 }), // Нескучный сад
  ]),
  /** A tenth of Petersburg's, on the river and the ponds, April to October. */
  gulls: Object.freeze({ share: 0.1, days: Object.freeze([91, 304]), roofs: false }),
  crows: 1.5,
  /** 20 May .. 5 August. */
  swifts: Object.freeze([140, 217]),
});
