/** The streets of Saint Petersburg on which the car traffic is counted (src/sim/traffic/census.js, tests/traffic.census.mjs). */

/**
 * The streets of the census: every class of street of the centre. `lat, lon` is a point on the street; the
 * stretch measured is the street of that name within `half` metres of it.
 */
export const STREETS = Object.freeze([
  { id: 'nevsky-kazan', name: 'Невский проспект', lat: 59.93539, lon: 30.32562, what: 'Nevsky at the Kazan Cathedral (N1)' },
  { id: 'nevsky-n2', name: 'Невский проспект', lat: 59.93184, lon: 30.35422, what: 'Nevsky between Liteyny and Vosstaniya (N2)' },
  { id: 'nevsky-old', name: 'Невский проспект', lat: 59.92642, lon: 30.37736, what: 'Old Nevsky (N3, tier B)' },
  { id: 'liteyny', name: 'Литейный проспект', lat: 59.94344, lon: 30.34845, what: 'Liteyny' },
  { id: 'vladimirsky', name: 'Владимирский проспект', lat: 59.93057, lon: 30.34766, what: 'Vladimirsky' },
  { id: 'sadovaya', name: 'Садовая улица', lat: 59.92884, lon: 30.32284, what: 'Sadovaya towards Sennaya' },
  { id: 'ligovsky', name: 'Лиговский проспект', lat: 59.92429, lon: 30.35652, what: 'Ligovsky south of Kuznechny' },
  { id: 'moskovsky', name: 'Московский проспект', lat: 59.91756, lon: 30.31811, what: 'Moskovsky at Technological Institute' },
  { id: 'kamennoostrovsky', name: 'Каменноостровский проспект', lat: 59.96147, lon: 30.31569, what: 'Kamennoostrovsky' },
  { id: 'bolshoy-ps', name: 'Большой проспект П.С.', lat: 59.95964, lon: 30.30210, what: 'Bolshoy of the Petrograd side' },
  { id: 'sredny-vo', name: 'Средний проспект В.О.', lat: 59.94348, lon: 30.27959, what: 'Sredny of Vasilievsky' },
  { id: 'dvortsovaya-nab', name: 'Дворцовая набережная', lat: 59.94146, lon: 30.31364, what: 'Palace Embankment at the Winter Palace' },
  { id: 'universitetskaya-nab', name: 'Университетская набережная', lat: 59.93923, lon: 30.29837, what: 'University Embankment' },
  { id: 'fontanka', name: 'набережная реки Фонтанки', lat: 59.92877, lon: 30.33542, what: 'Fontanka embankment' },
  { id: 'moika', name: 'набережная реки Мойки', lat: 59.93906, lon: 30.31962, what: 'Moika embankment' },
  { id: 'griboedov', name: 'набережная канала Грибоедова', lat: 59.93117, lon: 30.32102, what: 'Griboyedov canal embankment' },
  { id: 'gorokhovaya', name: 'Гороховая улица', lat: 59.92973, lon: 30.32021, what: 'Gorokhovaya' },
  { id: 'marata', name: 'улица Марата', lat: 59.92615, lon: 30.35222, what: 'Marata' },
  { id: 'rubinshteina', name: 'улица Рубинштейна', lat: 59.92992, lon: 30.34447, what: 'Rubinstein' },
  { id: 'bolshaya-morskaya', name: 'Большая Морская улица', lat: 59.93372, lon: 30.31228, what: 'Bolshaya Morskaya' },
  { id: 'bolshaya-konyushennaya', name: 'Большая Конюшенная улица', lat: 59.93699, lon: 30.32283, what: 'Bolshaya Konyushennaya' },
  { id: 'grafsky', name: 'Графский переулок', lat: 59.93076, lon: 30.34465, what: 'Grafsky lane (quiet)' },
  { id: 'repina', name: 'улица Репина', lat: 59.94138, lon: 30.28910, what: 'Repina street (quiet)' },
  { id: 'palace-bridge', name: 'Дворцовый мост', lat: 59.94116, lon: 30.30800, what: 'Palace Bridge' },
  { id: 'trinity-bridge', name: 'Троицкий мост', lat: 59.94878, lon: 30.32757, what: 'Trinity Bridge' },
  { id: 'liteyny-bridge', name: 'Литейный мост', lat: 59.95128, lon: 30.34946, what: 'Liteyny Bridge' },
]);
