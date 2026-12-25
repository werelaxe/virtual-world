/**
 * Where a rental kick scooter may ride in Saint Petersburg, and how fast (docs/style/street.md §10.12).
 *
 * Sources: the agreement of the city's Transport Committee with the rental services, as retold by spb-gid.ru
 * (bans and 15 / 10 km/h places in force since 20 March 2024) and velodelo.org (31 May 2026: 20 km/h in the city,
 * 10-15 on Nevsky, services switched off in the centre on days of mass events). The two disagree about Nevsky
 * (closed in the first, slow in the second): the later one is taken. The outlines of the areas are drawn by eye
 * on the map ([E]); the services show the exact ones only in their applications.
 *
 * `limit` in km/h, 0: closed, the motor is off. `street`: names of the nav graph. `ring`: planar metres (e, n).
 */
import { cityGardens } from '../../world/vegetation/gardens.js';

const garden = (id) => cityGardens('spb').gardens.filter((g) => g.id === id);
const disc = (e, n, r) => {
  const out = [];
  for (let k = 0; k < 16; k++) out.push(e + Math.cos((k * Math.PI) / 8) * r, n + Math.sin((k * Math.PI) / 8) * r);
  return out;
};
/** Areas, the first that holds the point decides. */
const area = (name, limit, ring) => ({ name, limit, ring });

export const SCOOTER_ZONES = {
  /** Highest speed anywhere in the city, km/h. */
  city: 20,
  /** Parks without cycle lanes (not named one by one). */
  park: 15,
  areas: [
    area('Дворцовая площадь', 0, disc(0, 0, 105)),
    ...garden('summer-garden').map((g) => area('Летний сад', 0, g.ring)),
    ...garden('mikhailovsky-garden').map((g) => area('Михайловский сад', 0, g.ring)),
    ...garden('field-of-mars').map((g) => area('Марсово поле', 10, g.ring)),
    // the island of the fortress
    area('Заячий остров', 0, [-330, 1160, -120, 1010, 180, 960, 420, 1120, 380, 1330, 120, 1480, -150, 1440, -320, 1290]),
    // (west of the garden's beds: the square of the Bronze Horseman)
    area('Сенатская площадь', 0, [-850, -170, -640, -60, -600, -300, -790, -400]),
    ...garden('alexander-garden').map((g) => area('Александровский сад', 15, g.ring)),
    area('Стрелка Васильевского острова', 15, disc(-600, 520, 120)),
  ],
  streets: {
    'Дворцовая площадь': 0,
    'Исаакиевская площадь': 0,
    'Сенатская площадь': 0,
    'Большая Конюшенная улица': 0,
    'Дворцовая набережная': 0,
    'Адмиралтейская набережная': 0,
    'Английская набережная': 0,
    'Марсово поле': 10,
    'Невский проспект': 15,
    'Малая Садовая улица': 15,
    'Садовая улица': 15,
    'Литейный проспект': 15,
    'улица Рубинштейна': 15,
    'Гороховая улица': 15,
    'набережная реки Мойки': 15,
    'набережная канала Грибоедова': 15,
    'Большой проспект П.С.': 15,
    'Каменноостровский проспект': 15,
    '6-7-я линии В.О.': 15,
  },
  /** Days on which the services are switched off, and where: Victory Day in the two central districts. */
  closed: [{ days: [129], ring: [-3500, -1700, -1490, -505, 0, 330, 905, 610, 1880, 1165, 4300, 1400, 4800, -2500, 4000, -5500, -4500, -5500] }],
};
