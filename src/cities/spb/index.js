/** Saint Petersburg: the tables the shared code asks for (see ../index.js). Tables come here word for word from the systems that held them. */
import banks from './banks.js';
import { animals, birds } from './birds.js';
import bridges from './bridges.js';
import carriages from './carriages.js';
import climate from './climate.js';
import days from './days.js';
import gardens from './gardens.js';
import ground from './ground.js';
import ice from './ice.js';
import transit from './transit.js';
import lamps from './lamps.js';
import outer from './outer.js';
import parking from './parking.js';
import people from './people.js';
import signage from './signs.js';
import sounds from './sounds.js';
import streets from './streets.js';

export default {
  id: 'spb',
  streets,
  lamps,
  people,
  parking,
  ground,
  gardens,
  /** The line under the name on the start screen (src/ui/start.js). */
  mood: 'Гранит набережных и золото шпилей, парадные проспекты и дворы-колодцы — исторический центр в натуральную величину, дом за домом.',
  climate,
  outer,
  whiteNights: [145, 198],
  days,
  sounds,
  birds,
  animals,
  bridges,
  banks,
  ice,
  carriages,
  transit,
  signage,
  // where the boats go and where the scooters may ride: big, wanted by one system each
  boats: () => import('./boats.js').then((m) => m.default),
  // rental scooters stand in the streets from May to October (street.md §10.12)
  scooter: {
    season: [121, 304],
    limit: 20,
    zones: () => import('./scooterZones.js').then((m) => m.SCOOTER_ZONES),
    texts: { season: 'с мая по октябрь', place: 'В Петербурге', slow: 'На Невском' },
  },
  plates: { regions: ['78', '98', '178', '198', '47', '147', '78', '178'], guests: ['77', '750', '53', '10'], guestShare: 0.06 },
};
