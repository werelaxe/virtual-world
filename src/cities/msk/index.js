/** Moscow: the tables the shared code asks for (see ../index.js). Content: docs/style-msk/. */
import banks from './banks.js';
import birds from './birds.js';
import bridges from './bridges.js';
import climate from './climate.js';
import days from './days.js';
import gardens from './gardens.js';
import ice from './ice.js';
import lamps from './lamps.js';
import outer from './outer.js';
import parking from './parking.js';
import people from './people.js';
import plates from './plates.js';
import signage from './signs.js';
import sounds from './sounds.js';
import streets from './streets.js';
import transit from './transit.js';

export default {
  id: 'msk',
  streets,
  lamps,
  people,
  parking,
  gardens,
  /** The line under the name on the start screen (src/ui/start.js). */
  mood: 'Красный кирпич Кремля и золото куполов, бульварное кольцо, переулки и дворы — сердце Москвы в натуральную величину, дом за домом.',
  // a city of golden domes: under a blue sky their shaded side stays gold, not green
  roofs: { gildSky: 0.35 },
  climate,
  outer,
  // «13 к2 с1» is written «13, корп. 2, стр. 1»; «Москва, Тверская 13» is searched as «Тверская 13»
  address: { long: true, self: /^\s*(?:г(?:ород)?\.?\s*)?(?:москва|мск)[\s,]+(?=\S)/ },
  days,
  sounds,
  birds,
  // no drawbridges, no boats (the river trams come with wave 6) and no carriages: `bridges.draw`, `boats`, `carriages` stay null
  bridges,
  banks,
  ice,
  transit,
  signage,
  plates,
  // rental scooters from April to November, 25 km/h (life.md 3); no zones of the operators are drawn yet
  scooter: { season: [91, 334], limit: 25, zones: null, texts: { season: 'с апреля по ноябрь', place: 'В Москве', slow: 'В парках' } },
};
