/**
 * URL parameters of the page.
 *
 * | parameter | meaning |
 * |---|---|
 * | `city=spb` | city id (directory under `data/`) |
 * | `pos=lat,lon[,alt]` | start position. `alt` is the eye height in metres: omitted or <= 3 stands on the ground (walk mode), above 3 flies with the camera at world y = alt |
 * | `look=yaw,pitch` | view direction in degrees: yaw is a compass bearing (0 north, 90 east), pitch positive up |
 * | `at=<landmark id>` | start at a landmark of the city config (same as a plain hash) |
 * | `time=13.5` | local time of day in hours |
 * | `day=172` | day of the year (sun path), 1..365 |
 * | `quality=low|medium|high|ultra` | quality preset for this session |
 * | `systems=a,b,c` | load only these systems plus their dependencies |
 * | `shot=1` | screenshot mode: no start overlay, no pointer lock, clock frozen, fixed time step, no stored settings |
 * | `debug=1` | show the debug overlay from the start |
 * | `set.<key>=<value>` | override a setting for this session, e.g. `set.render.toneMapping=aces` |
 *
 * Every parameter may also be given in the hash (`#pos=59.94,30.31&time=21`), for hosts that strip query
 * strings; the hash wins. A plain hash such as `#isaac` means "start at that landmark".
 */

/**
 * @typedef {Object} Params
 * @property {string} [city]
 * @property {{lat: number, lon: number, alt: number|undefined}|null} pos
 * @property {{yaw: number, pitch: number}|null} look degrees
 * @property {string} [landmark] landmark id from `at=` or a plain hash
 * @property {number} [time] hours
 * @property {number} [day] day of the year
 * @property {string} [quality]
 * @property {string[]|null} systems ids, or null for "all"
 * @property {boolean} shot
 * @property {boolean} debug
 * @property {Object<string, string>} raw every key/value pair as given
 */

function num(s) {
  if (s === undefined || s === null || s === '') return NaN;
  return Number(s);
}

/**
 * Parse the query string and the hash.
 * @param {string} [search] `location.search`
 * @param {string} [hash] `location.hash`
 * @returns {Params}
 */
export function parseParams(search = '', hash = '') {
  /** @type {Object<string, string>} */
  const raw = {};
  let landmark;
  const read = (str, fromHash) => {
    str = str.replace(/^[?#]/, '');
    if (!str) return;
    for (const part of str.split('&')) {
      if (!part) continue;
      const k = part.indexOf('=');
      let key;
      let value;
      try {
        key = decodeURIComponent(k < 0 ? part : part.slice(0, k));
        value = k < 0 ? '' : decodeURIComponent(part.slice(k + 1).replace(/\+/g, ' '));
      } catch {
        continue; // malformed escape: ignore the pair
      }
      if (k < 0 && fromHash) landmark = key;
      else raw[key] = value;
    }
  };
  read(search, false);
  read(hash, true);

  /** @type {Params} */
  const p = { pos: null, look: null, systems: null, shot: false, debug: false, raw };

  if (raw.city && /^[\w-]+$/.test(raw.city)) p.city = raw.city;

  if (raw.pos) {
    const a = raw.pos.split(',').map(num);
    if (Number.isFinite(a[0]) && Number.isFinite(a[1]) && Math.abs(a[0]) <= 90 && Math.abs(a[1]) <= 180) {
      p.pos = { lat: a[0], lon: a[1], alt: Number.isFinite(a[2]) ? a[2] : undefined };
    }
  }
  if (raw.look) {
    const a = raw.look.split(',').map(num);
    if (Number.isFinite(a[0])) p.look = { yaw: a[0], pitch: Number.isFinite(a[1]) ? Math.max(-89, Math.min(89, a[1])) : 0 };
  }
  if (raw.at) landmark = raw.at;
  if (landmark && /^[\w-]+$/.test(landmark)) p.landmark = landmark.toLowerCase();

  const time = num(raw.time);
  if (Number.isFinite(time)) p.time = ((time % 24) + 24) % 24;
  const day = num(raw.day);
  if (Number.isFinite(day)) p.day = Math.max(1, Math.min(365, Math.round(day)));

  if (raw.quality && ['low', 'medium', 'high', 'ultra'].includes(raw.quality)) p.quality = raw.quality;

  if (raw.systems !== undefined) {
    p.systems = raw.systems
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  p.shot = raw.shot === '1' || raw.shot === 'true';
  p.debug = raw.debug === '1' || raw.debug === 'true';
  return p;
}
