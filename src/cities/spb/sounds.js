/**
 * What sounds in Saint Petersburg and nowhere else (docs/style/life.md §11.5): the noon gun, the chimes of the fortress, the
 * bell towers, the touts, the river. What the keys mean: docs/design/scale.md §4.
 * Positions of landmarks in the city manifest win over these (matched by `landmark`).
 * Coordinates without a source are [N] (map knowledge, within about 30 m).
 */
export default Object.freeze({
  /** The city has its own spoken lines and stop names: `data/spb/voices/index.json`. */
  voices: true,
  /** The noon gun on the Naryshkin Bastion of the Peter and Paul Fortress (life.md §11.5). */
  gun: { lat: 59.9488, lon: 30.317, y: 8 },
  /** Where the buses of the city tours stand and call through a loudspeaker [E]; `near` as in the lines of the voices. */
  touts: [
    { lat: 59.9344, lon: 30.3334, near: ['gostiny-dvor'] },
    { lat: 59.9307, lon: 30.3608, near: ['moskovsky-station'] },
  ],
  /** The bell tower of the Peter and Paul Cathedral (carillon, quarter chimes, the hour). */
  chimes: { lat: 59.95035, lon: 30.3163, y: 75, landmark: 'peter-paul' },
  /**
   * Working churches whose bells ring for services: благовест daily at about 09:45 and 17:45 at cathedrals,
   * трезвон on Saturday 17:45-18:00, Sunday 09:40-10:00 and at the end of the liturgy about 12:00.
   * `pitch`: the big bell, Hz (Russian bells are not tuned to a scale); `feasts`: rings only on great feasts.
   */
  towers: [
    { id: 'kazan', lat: 59.9343, lon: 30.3245, y: 35, pitch: 118, landmark: 'kazan' },
    { id: 'isaac', lat: 59.9341, lon: 30.3061, y: 60, pitch: 98, landmark: 'isaac', feasts: true },
    { id: 'nikolsky', lat: 59.9224, lon: 30.3004, y: 35, pitch: 132 },
    { id: 'trinity', lat: 59.9165, lon: 30.3077, y: 45, pitch: 112, landmark: 'trinity' },
    { id: 'vladimirsky', lat: 59.9275, lon: 30.3478, y: 40, pitch: 126 },
    { id: 'transfiguration', lat: 59.9433, lon: 30.3522, y: 35, pitch: 140 },
    { id: 'prince-vladimir', lat: 59.9533, lon: 30.2927, y: 35, pitch: 121 },
    { id: 'st-andrew', lat: 59.9415, lon: 30.2826, y: 35, pitch: 136 },
    { id: 'smolny', lat: 59.9488, lon: 30.3956, y: 50, pitch: 105, landmark: 'smolny' },
    { id: 'lavra', lat: 59.9213, lon: 30.3876, y: 40, pitch: 110, landmark: 'nevsky-lavra' },
  ],
  /** Orthodox Easter Sunday as a day of the year (2026: 12 April). */
  easterDay: 102,
  /** The open river: louder at the wall, with horns while the bridges open (00:45-01:30) in the navigation season. */
  river: /Нева/,
  horns: Object.freeze([100, 334]),
  /** Days of the nights with a guitar by the wall and motorcycles racing along the embankment. */
  guitar: Object.freeze([145, 200]),
  /** The loudest street, dB(A) at the kerb (§11.2). */
  main: Object.freeze({ name: /Невский проспект/, level: 75 }),
});
