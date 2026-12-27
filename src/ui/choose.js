/**
 * The first screen: which city to open. Nothing of a city is asked for before the choice: the cards come from
 * `data/cities.json` and `cards/<id>.webp` alone.
 *
 * ```js
 * const list = await loadCityList(baseUrl);
 * const id = pickCity(params, list) || (await chooseCity({ list, last: storage.get(LAST_CITY, null), root, cards })).id;
 * ```
 * The picture of the chosen card then opens over the page as a curtain (`createCurtain`) and stays behind the words of the
 * loading until the city itself can be seen; a link that names its city gets the same curtain at once.
 *
 * Own style sheet, injected here: the sheets of the interface arrive with the `ui` system, after the city.
 */
import { h, storage } from './dom.js';

/** Where the last choice is kept (`localStorage`). */
export const LAST_CITY = 'vw.city';

/** How far a place lies outside the bounds of a city, roughly, degrees of latitude; 0 inside. */
const outside = (b, p) => (b ? Math.hypot(Math.max(0, b.minLat - p.lat, p.lat - b.maxLat), Math.max(0, b.minLon - p.lon, p.lon - b.maxLon) * Math.cos((p.lat * Math.PI) / 180)) : Infinity);
/** A place this near belongs to the city although its data ends before it: 0.5 degrees, about 55 km. */
const NEAR = 0.5;

/**
 * The city a link asks for, or null when the visitor has to choose. In order: `city=`, the city whose bounds hold `pos=` or lie
 * near it, the city that has the landmark (`at=` or a plain hash), then the first city for links and tools older than the choice, or when it is the only one.
 * @param {import('../core/params.js').Params} params
 * @param {Array<{id: string, bbox?: Object, places?: string[]}>} list `cities.json`
 * @returns {string|null} an id outside the list is passed on: the loader reports it (and `_test` is never listed)
 */
export function pickCity(params, list) {
  if (params.city) return params.city;
  const first = (list[0] && list[0].id) || 'spb';
  if (list.length < 2) return first;
  if (params.pos) {
    const far = list.map((c) => outside(c.bbox, params.pos)), best = Math.min(...far);
    return best < NEAR ? list[far.indexOf(best)].id : first;
  }
  if (params.landmark) return (list.find((c) => (c.places || []).includes(params.landmark)) || { id: first }).id;
  return params.shot ? first : null;
}

/**
 * Does a link typed into the page of a city lead to another one? A place or a landmark the other city certainly has; an unknown
 * one stays with this city.
 * @param {import('../core/params.js').Params} p of the new address
 * @param {Array<{id: string}>} list
 * @param {string} id the city of this page
 */
export function leadsAway(p, list, id) {
  if (p.city) return p.city !== id;
  const here = list.find((c) => c.id === id);
  if (!here || (!p.pos && !p.landmark)) return false;
  const goal = list.find((c) => c.id === pickCity(p, list));
  if (!goal || goal === here) return false;
  return p.pos ? outside(goal.bbox, p.pos) < NEAR : (goal.places || []).includes(p.landmark);
}

/** «около 27 МБ»; empty when unknown. */
export function sizeText(bytes) {
  return bytes > 0 ? `первая загрузка около ${Math.max(1, Math.round(bytes / 1e6))}\u00a0МБ` : '';
}

/** What of an address belongs to one city or one place in it. */
const PLACE = new Set(['city', 'pos', 'look', 'at']);

/**
 * The address of the page as it is before the choice: the city and the place are gone, the rest (`quality`, `set.*`, what
 * the host itself needs in the query) stays.
 * @param {string} search `location.search`
 * @param {string} hash `location.hash`
 * @returns {string} `''`, `'?…'`, `'#…'` or both
 */
export function plainAddress(search = '', hash = '') {
  const keep = (s, bare) => s.replace(/^[?#]/, '').split('&').filter((p) => p && (p.includes('=') || bare) && !PLACE.has(p.split('=')[0])).join('&');
  const q = keep(search, true), f = keep(hash, false); // (a bare word in the hash is a landmark)
  return (q ? `?${q}` : '') + (f ? `#${f}` : '');
}

/** Leave the city for the cards: a page holds one city, so it starts anew. */
export function leaveCity() {
  const anew = () => {
    try {
      history.replaceState(null, '', location.pathname + plainAddress(location.search, location.hash));
    } catch (err) {
      console.warn('[ui] the address keeps the city:', err && err.message);
    }
    location.reload();
  };
  // came from the cards in this visit: go back to them, so that the way back does not fill up with cities (main.js reloads there)
  if (!history.state || !history.state.vwChosen) return anew();
  const late = setTimeout(anew, 700);
  addEventListener('pagehide', () => clearTimeout(late), { once: true });
  history.back();
}

const CSS = `
.vw-choose{--gold:#dcbd74;--ink:#f4f0e6;--serif:Georgia,'PT Serif','Noto Serif','Times New Roman',serif;position:fixed;inset:0;z-index:110;overflow:auto;
 -webkit-overflow-scrolling:touch;color:var(--ink);background:#10152a;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;
 font:400 15px/1.45 system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;outline:none;transition:opacity .45s;animation:vw-choose-in .6s}
@keyframes vw-choose-in{from{opacity:0}}
.vw-choose *{box-sizing:border-box}
.vw-choose-air{position:fixed;inset:-80px;background-size:cover;background-position:center;filter:blur(46px) saturate(1.15) brightness(.42);opacity:0;transition:opacity .9s;pointer-events:none}
.vw-choose-air.on{opacity:1}
.vw-choose-in{position:relative;display:flex;flex-direction:column;min-height:100%;max-width:1560px;margin:0 auto;box-sizing:border-box;
 padding:max(clamp(18px,4vh,44px),env(safe-area-inset-top)) max(clamp(16px,3.4vw,56px),env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(clamp(16px,3.4vw,56px),env(safe-area-inset-left))}
.vw-choose-over{font-size:12px;letter-spacing:.3em;text-transform:uppercase;color:var(--gold)}
.vw-choose h1{font:400 clamp(28px,4.4vw,56px)/1.12 var(--serif);margin:8px 0 clamp(16px,3.2vh,34px);text-shadow:0 2px 22px rgba(0,0,0,.5)}
.vw-choose-cards{flex:1;display:flex;gap:clamp(12px,1.8vw,26px);min-height:0}
.vw-choose-card{flex:1 1 0;position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-width:0;min-height:340px;padding:0;border:0;
 border-radius:5px;overflow:hidden;background:linear-gradient(#2c3766,#171d38);color:inherit;font:inherit;text-align:left;cursor:pointer;outline:none;isolation:isolate;
 box-shadow:0 0 0 1px rgba(244,240,230,.2),0 18px 50px rgba(4,6,14,.45);transition:box-shadow .3s}
.vw-choose-card img{position:absolute;inset:0;z-index:-2;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .7s,transform 1.6s cubic-bezier(.2,.6,.2,1)}
.vw-choose-card img.on{opacity:1}
.vw-choose-card::before{content:'';position:absolute;inset:0;z-index:-1;background:linear-gradient(rgba(10,13,25,.12),rgba(10,13,25,0) 30%,rgba(10,13,25,.2) 52%,rgba(10,13,25,.88));transition:opacity .4s}
.vw-choose-card:focus{box-shadow:0 0 0 2px var(--gold),0 22px 60px rgba(4,6,14,.6)}
.vw-choose-card:focus img{transform:scale(1.045)}
.vw-choose-text{display:block;padding:20px clamp(16px,2.2vw,34px) clamp(16px,2.4vh,28px);text-shadow:0 1px 14px rgba(6,8,18,.9)}
.vw-choose-name{display:block;font:400 clamp(27px,3.3vw,50px)/1.1 var(--serif);letter-spacing:.01em}
.vw-choose-name::after{content:'';display:block;width:64px;height:1px;margin:14px 0 12px;background:var(--gold);transition:width .5s}
.vw-choose-card:focus .vw-choose-name::after{width:128px}
.vw-choose-line{display:block;max-width:34em;font-size:clamp(14px,1.25vw,17px);line-height:1.45}
.vw-choose-low{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:12px;font-size:13px;color:rgba(244,240,230,.74)}
.vw-choose-go{flex:none;display:flex;align-items:center;gap:8px;color:var(--gold);font-size:14px;white-space:nowrap}
.vw-choose-go svg{display:block;transition:transform .3s}
.vw-choose-card:focus .vw-choose-go svg{transform:translateX(5px)}
.vw-choose-last{position:absolute;top:16px;left:16px;padding:5px 12px;border-radius:3px;background:rgba(14,18,34,.78);box-shadow:inset 0 0 0 1px rgba(220,189,116,.4);color:#f1dba0;font-size:13px}
.vw-choose-foot{margin-top:clamp(12px,2.2vh,22px);font-size:12px;line-height:1.5;color:rgba(244,240,230,.6)}
.vw-choose.off{opacity:0;pointer-events:none}
@media (max-width:640px){.vw-choose-over{font-size:10.5px;letter-spacing:.2em}.vw-choose h1{margin:4px 0 14px}.vw-choose-cards{flex-direction:column}.vw-choose-card{min-height:210px}
 .vw-choose-name::after{margin:9px 0 8px}.vw-choose-low{margin-top:8px}}
@media (max-height:480px) and (min-width:641px){.vw-choose-over{display:none}.vw-choose h1{font-size:24px;margin:0 0 12px}.vw-choose-card{min-height:200px}
 .vw-choose-name{font-size:26px}.vw-choose-name::after{margin:8px 0 7px}.vw-choose-line{font-size:14px;line-height:1.35}.vw-choose-low{margin-top:6px;font-size:12px}.vw-choose-size,.vw-choose-low{white-space:nowrap}.vw-choose-foot{margin-top:10px;font-size:11px}}
.vw-curtain{position:fixed;inset:0;z-index:5;overflow:hidden;background:#10152a;pointer-events:none;transition:opacity 1.1s}
.vw-curtain img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity .6s}
.vw-curtain img.on{opacity:1}
.vw-curtain.off{opacity:0}
@media (prefers-reduced-motion:reduce){.vw-choose{animation:none}.vw-choose,.vw-choose *,.vw-choose *::before,.vw-choose *::after,.vw-curtain,.vw-curtain img{transition:none!important}
 .vw-choose-card:focus img{transform:none}}`;

let styled = false;
function style() {
  if (styled) return;
  styled = true;
  document.head.appendChild(h('style', null, CSS));
}

const still = () => {
  try {
    return matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
};

/** The picture of a card, faded in when it is there. An ornament: without the file the card stays navy. */
function picture(src) {
  const img = h('img', { alt: '', decoding: 'async', draggable: false });
  img.addEventListener('load', () => img.classList.add('on'));
  img.addEventListener('error', () => img.remove());
  img.src = src;
  return img;
}

function arrow() {
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
  for (const [k, v] of [['width', 20], ['height', 12], ['viewBox', '0 0 20 12'], ['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 1.5], ['aria-hidden', 'true']]) svg.setAttribute(k, v);
  p.setAttribute('d', 'M0 6h18M13 1l5 5-5 5');
  svg.appendChild(p);
  return svg;
}

/**
 * Show the cards and wait for a choice. The screen stays, without taking part, until `leave` is called.
 * @param {Object} o
 * @param {Array<{id: string, name: {ru: string}, line?: {ru: string}, first?: number}>} o.list
 * @param {string|null} [o.last] the city of the last visit: marked, and Enter opens it
 * @param {HTMLElement} [o.root]
 * @param {string} [o.cards] address of the folder with the pictures
 * @returns {Promise<{id: string, rect: DOMRect, leave: () => void}>} the city, where its card stands on the screen, and the end of this screen
 */
export function chooseCity({ list, last = null, root = document.body, cards = 'cards/' }) {
  style();
  return new Promise((resolve) => {
    const known = list.some((c) => c.id === last) ? last : null;
    let chosen = false;
    const done = (id, button) => {
      if (chosen) return;
      chosen = true;
      storage.set(LAST_CITY, id);
      document.removeEventListener('keydown', keys);
      resolve({
        id,
        rect: button.getBoundingClientRect(),
        leave() {
          el.classList.add('off');
          setTimeout(() => el.remove(), still() ? 0 : 500);
        },
      });
    };
    // the air of the page takes the colours of the city one looks at
    const airs = list.map((c) => h('div', { class: 'vw-choose-air', style: `background-image:url("${cards}${encodeURIComponent(c.id)}.webp")` }));
    const lookAt = (k) => airs.forEach((a, j) => a.classList.toggle('on', j === k));
    const buttons = list.map((c, k) =>
      h(
        'button',
        { class: 'vw-choose-card', type: 'button', dataset: { city: c.id }, onclick: (e) => done(c.id, e.currentTarget), onpointerenter: (e) => e.pointerType === 'mouse' && buttons[k].focus({ preventScroll: true }), onfocus: () => lookAt(k) },
        picture(`${cards}${encodeURIComponent(c.id)}.webp`),
        c.id === known ? h('span', { class: 'vw-choose-last' }, 'Вы здесь уже гуляли') : null,
        h(
          'span',
          { class: 'vw-choose-text' },
          h('span', { class: 'vw-choose-name' }, (c.name && c.name.ru) || c.id),
          c.line && c.line.ru ? h('span', { class: 'vw-choose-line' }, c.line.ru) : null,
          h('span', { class: 'vw-choose-low' }, h('span', { class: 'vw-choose-size' }, sizeText(c.first)), h('span', { class: 'vw-choose-go' }, 'Отправиться', arrow())),
        ),
      ),
    );
    const el = h(
      'div',
      { class: 'vw-choose', role: 'dialog', 'aria-label': 'Выбор города', tabindex: '-1' },
      ...airs,
      h(
        'div',
        { class: 'vw-choose-in' },
        h('div', { class: 'vw-choose-over' }, 'Виртуальная прогулка · масштаб 1:1'),
        h('h1', null, 'Куда отправимся?'),
        h('div', { class: 'vw-choose-cards' }, ...buttons),
        h('div', { class: 'vw-choose-foot' }, 'Город загружается по частям, пока вы гуляете: сначала то, что рядом. Данные карты © участники OpenStreetMap, лицензия ODbL'),
      ),
    );
    // the arrows walk along the cards, Enter (the button's own) opens one
    const keys = (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      const at = buttons.indexOf(document.activeElement);
      buttons[at < 0 ? (step > 0 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length].focus();
    };
    document.addEventListener('keydown', keys);
    root.appendChild(el);
    const k = list.findIndex((c) => c.id === known);
    lookAt(Math.max(0, k));
    (buttons[k] || el).focus({ preventScroll: true }); // (from the page itself the first Tab goes to the first card)
  });
}

/**
 * The picture of the city over the empty canvas, under the interface, until there is a city to see.
 * @param {Object} o
 * @param {string} o.src address of the picture
 * @param {DOMRect} [o.from] where the card stood: the picture opens from there
 * @param {HTMLElement} [o.root]
 * @returns {{el: HTMLElement, lift: () => void}} `lift` fades it out and removes it
 */
export function createCurtain({ src, from, root = document.body }) {
  style();
  const el = h('div', { class: 'vw-curtain' }, picture(src));
  root.appendChild(el);
  if (from && el.animate && !still()) {
    // over the cards while it opens
    el.style.zIndex = '111';
    const w = innerWidth, t = innerHeight;
    const a = `inset(${Math.max(0, from.top)}px ${Math.max(0, w - from.right)}px ${Math.max(0, t - from.bottom)}px ${Math.max(0, from.left)}px round 5px)`;
    const end = () => {
      el.style.zIndex = '';
    };
    el.animate([{ clipPath: a, opacity: 0 }, { clipPath: a, opacity: 1, offset: 0.22 }, { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }], { duration: 760, easing: 'cubic-bezier(.5,0,.2,1)' }).finished.then(end, end);
  }
  let up = false;
  return {
    el,
    lift() {
      if (up) return;
      up = true;
      el.classList.add('off');
      setTimeout(() => el.remove(), still() ? 0 : 1200);
    },
  };
}
