/**
 * The first screen: which city to open. Nothing of a city is asked for before the choice: the cards come from
 * `data/cities.json` and `cards/<id>.webp` alone.
 *
 * ```js
 * const list = await loadCityList(baseUrl);
 * const id = pickCity(params, list) || (await chooseCity({ list, last: storage.get(LAST_CITY, null), root, cards }));
 * ```
 * Own style sheet, injected here: the sheets of the interface arrive with the `ui` system, after the city.
 */
import { h, storage } from './dom.js';

/** Where the last choice is kept (`localStorage`). */
export const LAST_CITY = 'vw.city';

const inside = (b, p) => !!b && p.lat >= b.minLat && p.lat <= b.maxLat && p.lon >= b.minLon && p.lon <= b.maxLon;

/**
 * The city a link asks for, or null when the visitor has to choose. In order: `city=`, the city whose bounds hold `pos=`, the
 * city that has the landmark (`at=` or a plain hash), then the first city for links and tools older than the choice, or when it is the only one.
 * @param {import('../core/params.js').Params} params
 * @param {Array<{id: string, bbox?: Object, places?: string[]}>} list `cities.json`
 * @returns {string|null} an id outside the list is passed on: the loader reports it (and `_test` is never listed)
 */
export function pickCity(params, list) {
  if (params.city) return params.city;
  const first = (list[0] && list[0].id) || 'spb';
  if (list.length < 2) return first;
  if (params.pos) return (list.find((c) => inside(c.bbox, params.pos)) || { id: first }).id;
  if (params.landmark) return (list.find((c) => (c.places || []).includes(params.landmark)) || { id: first }).id;
  return params.shot ? first : null;
}

/** «около 27 МБ»; empty when unknown. */
export function sizeText(bytes) {
  return bytes > 0 ? `первая загрузка около ${Math.max(1, Math.round(bytes / 1e6))}\u00a0МБ` : '';
}

const CSS = `
.vw-choose{position:fixed;inset:0;z-index:110;overflow:auto;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;
 color:#f4f0e6;background:radial-gradient(ellipse at 50% 20%,#232b52 0%,#141a2e 70%);user-select:none;
 padding:max(24px,env(safe-area-inset-top)) max(24px,env(safe-area-inset-right)) max(24px,env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left));box-sizing:border-box}
.vw-choose-in{margin:auto;width:100%;max-width:1080px}
.vw-choose-over{font-size:13px;letter-spacing:.14em;text-transform:uppercase;opacity:.72}
.vw-choose h1{font:400 clamp(28px,5vw,52px)/1.15 Georgia,'Times New Roman',serif;margin:8px 0 26px}
.vw-choose-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:22px}
.vw-choose-card{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:min(52vh,400px);padding:0;border:1px solid rgba(244,240,230,.24);
 border-radius:6px;overflow:hidden;background:#232b52;color:inherit;font:inherit;text-align:left;cursor:pointer;transition:border-color .2s,transform .2s}
.vw-choose-card:hover,.vw-choose-card:focus-visible{border-color:#dcbd74;outline:none;transform:translateY(-2px)}
.vw-choose-card img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vw-choose-text{position:relative;padding:72px 20px 18px;background:linear-gradient(rgba(12,16,30,0),rgba(12,16,30,.88) 55%)}
.vw-choose-name{display:block;font:400 30px/1.2 Georgia,'Times New Roman',serif}
.vw-choose-line{display:block;margin:6px 0 10px;font-size:15px;line-height:1.45;opacity:.9}
.vw-choose-size{font-size:13px;opacity:.75}
.vw-choose-last{position:absolute;top:14px;left:14px;padding:4px 10px;border-radius:3px;background:rgba(20,26,46,.82);color:#dcbd74;font-size:13px}
.vw-choose-foot{margin-top:22px;font-size:13px;line-height:1.5;opacity:.6}
@media (max-width:640px){.vw-choose-cards{grid-template-columns:1fr;gap:14px}.vw-choose-card{min-height:33vh}.vw-choose h1{margin-bottom:16px}
 .vw-choose-name{font-size:25px}.vw-choose-text{padding:48px 16px 14px}.vw-choose-line{font-size:14px;margin:4px 0 6px}}
@media (prefers-reduced-motion:reduce){.vw-choose-card{transition:none}.vw-choose-card:hover{transform:none}}`;

/**
 * Show the cards and wait for a choice.
 * @param {Object} o
 * @param {Array<{id: string, name: {ru: string}, line?: {ru: string}, first?: number}>} o.list
 * @param {string|null} [o.last] the city of the last visit: marked, and Enter opens it
 * @param {HTMLElement} [o.root]
 * @param {string} [o.cards] address of the folder with the pictures
 * @returns {Promise<string>} the id
 */
export function chooseCity({ list, last = null, root = document.body, cards = 'cards/' }) {
  return new Promise((resolve) => {
    const known = list.some((c) => c.id === last) ? last : null;
    const done = (id) => {
      storage.set(LAST_CITY, id);
      el.remove();
      resolve(id);
    };
    const buttons = list.map((c) => {
      // the picture is an ornament: without it the card stays navy
      const img = h('img', { src: `${cards}${c.id}.webp`, alt: '', decoding: 'async', draggable: false });
      img.addEventListener('error', () => img.remove());
      return h(
        'button',
        { class: 'vw-choose-card', type: 'button', onclick: () => done(c.id) },
        img,
        c.id === known ? h('span', { class: 'vw-choose-last' }, 'Вы здесь уже гуляли') : null,
        h(
          'span',
          { class: 'vw-choose-text' },
          h('span', { class: 'vw-choose-name' }, (c.name && c.name.ru) || c.id),
          c.line && c.line.ru ? h('span', { class: 'vw-choose-line' }, c.line.ru) : null,
          h('span', { class: 'vw-choose-size' }, sizeText(c.first)),
        ),
      );
    });
    const el = h(
      'div',
      { class: 'vw-choose', role: 'dialog', 'aria-label': 'Выбор города' },
      h('style', null, CSS),
      h(
        'div',
        { class: 'vw-choose-in' },
        h('div', { class: 'vw-choose-over' }, 'Виртуальная прогулка · масштаб 1:1'),
        h('h1', null, 'Куда отправимся?'),
        h('div', { class: 'vw-choose-cards' }, ...buttons),
        h('div', { class: 'vw-choose-foot' }, 'Город загружается по частям, пока вы гуляете: сначала то, что рядом. Данные карты © участники OpenStreetMap, лицензия ODbL'),
      ),
    );
    root.appendChild(el);
    const k = Math.max(0, list.findIndex((c) => c.id === known));
    buttons[k].focus({ preventScroll: true });
  });
}
