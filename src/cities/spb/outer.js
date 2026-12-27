/**
 * The world beyond the data of Saint Petersburg (src/world/far/outer.js), planar metres from the city origin. Geography is
 * approximate (from the coordinates of a few places; estimates marked E in the docs' sense): it only has to be right from afar.
 * - the Gulf of Finland (the Neva Bay) to the west, between the Lakhta shore in the north and the Kirovsky and Strelna shore in
 *   the south; the mouths of the Neva and the Nevkas open into it;
 * - the Neva coming from the south-east, the Bolshaya Nevka north of the data;
 * - the Soviet housing districts, then the Pulkovo and Pargolovo heights;
 * - the Lakhta Center, 462 m, 8.9 km west-north-west of Palace Bridge: the needle that closes every view down the Neva.
 */

/** The Neva Bay with its shores (E). Inside the data rectangle the overview decides; points there are free. */
const sea = [
  [-90000, -9800], [-32000, -8800], [-23200, -7700], [-14800, -9900], [-9200, -9350], [-6600, -8700],
  [-5700, -7600], [-5900, -6000], [-5600, -4700], [-5200, -4100], [-4900, -3912], [-4900, 4582],
  [-5300, 4560], [-5550, 4800], [-5200, 5020], [-4600, 4960], [-4307, 4790], [-4000, 4790],
  [-3931, 4700], [-3800, 4950], [-4300, 5250], [-5000, 5420], [-6500, 5480], [-7700, 5320],
  [-9200, 6200], [-12000, 6800], [-17600, 7900], [-23000, 10100], [-32000, 10600], [-90000, 12500],
];
/** Land that reaches out of the data into the bay: the western ends of the islands and the port (E). */
const lands = [
  // Krestovsky (the stadium stands on its tip)
  [[-4900, 3354], [-5300, 3410], [-5620, 3580], [-5760, 3770], [-5620, 3960], [-5300, 4070], [-4900, 4098]],
  [[-4900, 4189], [-5150, 4220], [-5150, 4290], [-4900, 4313]],
  // Vasilievsky and Dekabristov islands with the new shore
  [[-4900, 2634], [-5400, 2600], [-5900, 2420], [-6250, 2080], [-6550, 1580], [-6700, 900], [-6550, 220], [-6150, -280], [-5600, -460], [-4900, -475]],
  [[-4900, -917], [-5300, -950], [-5460, -1040], [-5300, -1140], [-4900, -1164]],
  // the port
  [[-4900, -3288], [-5600, -3290], [-6250, -3430], [-6350, -3600], [-5650, -3690], [-4900, -3700]],
  // the tip of Yelagin island north of the data
  [[-4900, 4582], [-5150, 4630], [-5250, 4720], [-5050, 4830], [-4650, 4860], [-4307, 4760], [-4307, 4700], [-4900, 4700]],
];
/** Rivers outside the data as centre lines with a width (E). */
const rivers = [
  // the Neva upstream, from the south-east corner of the data towards Rybatskoye and on to the east
  { w: 470, pts: [[6000, -3673], [6800, -4300], [7600, -5300], [8300, -6500], [9000, -7700], [9800, -9200], [10400, -10600], [11200, -11800], [12600, -12600], [14500, -13100], [17000, -13300], [20000, -13800], [26000, -15000], [40000, -16500]] },
  // the Bolshaya Nevka north of Kamenny and Yelagin islands, into the bay
  { w: 210, pts: [[260, 4700], [0, 4860], [-900, 4880], [-1700, 4860], [-2600, 4850], [-3300, 4880], [-3900, 4960], [-4300, 5100]] },
  // the Okhta, east of the data
  { w: 60, pts: [[6200, 2833], [6900, 3020], [7600, 3420], [8300, 3700], [9100, 4300], [9800, 5100]] },
];

/** City districts beyond the data (E): centre and radius of the housing estates, metres. */
const districts = [
  { e: 2500, n: 9000, r: 6000, tall: 0.25 }, // Vyborgsky, Kalininsky
  { e: -3000, n: 8800, r: 4200, tall: 0.45 }, // Primorsky (Komendantsky)
  { e: 10500, n: 2000, r: 4800, tall: 0.3 }, // Krasnogvardeisky, Rzhevka
  { e: 11000, n: -6000, r: 4800, tall: 0.3 }, // Nevsky district, Rybatskoye
  { e: 2000, n: -10500, r: 6000, tall: 0.25 }, // Moskovsky, Kupchino
  { e: -4500, n: -11000, r: 4200, tall: 0.2 }, // Kirovsky, Krasnoselsky shore
  { e: -12500, n: 7600, r: 2500, tall: 0.5 }, // Lakhta, Olgino
];

/** The Lakhta Center (life.md 10.2, landmarks.md 2). */
export const LAKHTA = { e: -7697, n: 5351, h: 462 };

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export default {
  label: 'земля, залив и Лахта-центр',
  sea,
  lands,
  rivers,
  districts,
  needle: LAKHTA,
  /** Relief on top of the slow rise `h` from the edge of the data (E). */
  rise(h, e, n) {
    // Pulkovo heights: a ridge about 14 km south of the centre, 60-70 m
    h += 62 * Math.exp(-(((n + 14500) / 2600) ** 2)) * smooth(-14000, -2000, e) * (1 - smooth(9000, 16000, e));
    // Pargolovo and the Toksovo upland to the north
    h += 45 * smooth(11000, 20000, n) * (0.6 + 0.4 * Math.sin(e / 2300));
    // flat along the bay: the shore plain of the gulf in the west
    return h * (1 - 0.85 * smooth(-4000, -9000, e));
  },
};
