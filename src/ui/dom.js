/**
 * Tiny DOM helpers of the interface. No framework: the interface is a few hundred nodes.
 */

/**
 * Create an element.
 *
 * ```js
 * h('button', { class: 'vw-btn', onclick: go, 'aria-label': 'Старт' }, 'Начать ', h('b', null, 'прогулку'))
 * ```
 * Attribute rules: `class` and `style` (string) are set as attributes; keys starting with `on` become event
 * listeners; `dataset` is an object; `hidden`, `disabled`, `checked`, `value`, `tabIndex`, `textContent` and
 * friends are set as properties; `null`, `undefined` and `false` are skipped.
 * @param {string} tag
 * @param {Object|null} [attrs]
 * @param {...(Node|string|number|null|undefined|false|Array)} children
 * @returns {HTMLElement}
 */
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const key of Object.keys(attrs)) {
      const v = attrs[key];
      if (v === null || v === undefined || v === false) continue;
      if (key === 'class') el.className = v;
      else if (key === 'style' && typeof v === 'string') el.setAttribute('style', v);
      else if (key === 'dataset') Object.assign(el.dataset, v);
      else if (key.startsWith('on') && typeof v === 'function') el.addEventListener(key.slice(2), v);
      else if (key in el && !key.startsWith('aria-') && key !== 'role' && key !== 'list' && key !== 'type') el[key] = v;
      else el.setAttribute(key, v === true ? '' : String(v));
    }
  }
  add(el, children);
  return el;
}

/** Append children (strings become text nodes, arrays are flattened, empty values skipped). */
export function add(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) add(el, c);
    else el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Remove every child. */
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

/** Set the text of an element only when it changed (keeps the DOM quiet in per-frame code). */
export function setText(el, text) {
  if (el.__t !== text) {
    el.__t = text;
    el.textContent = text;
  }
}

/** Toggle `hidden` only when it changed. */
export function setHidden(el, hidden) {
  if (el.hidden !== hidden) el.hidden = hidden;
}

/** An inline SVG icon from a path string (24 × 24 box, stroked). */
export function icon(d, size = 18) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.6');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('vw-icon');
  for (const part of d.split('|')) {
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', part);
    svg.appendChild(p);
  }
  return svg;
}

/** Icon paths (drawn for this project; `|` separates sub-paths). */
export const ICONS = {
  places: 'M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.500 15.400 12 21 12 21z|M12 12.6a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  map: 'M3.500 6.500l5.500-2 6 2 5.500-2v13l-5.500 2-6-2-5.500 2z|M9 4.500v13|M15 6.500v13',
  time: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z|M12 7v5l3.200 2',
  settings: 'M4 7h9|M17 7h3|M4 12h3|M11 12h9|M4 17h11|M19 17h1|M15 5v4|M9 10v4|M17 15v4',
  help: 'M4 8.500h16v9H4z|M7 11.500h.01|M10.300 11.500h.01|M13.700 11.500h.01|M17 11.500h.01|M8 14.500h8',
  close: 'M6 6l12 12|M18 6L6 18',
  menu: 'M4 7h16|M4 12h16|M4 17h16',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z|M12 11v5.500|M12 7.800h.01',
  reset: 'M4.500 12a7.500 7.500 0 1 0 2.300-5.400|M4 4.500v4.500h4.500',
  plus: 'M12 5v14|M5 12h14',
  minus: 'M5 12h14',
  locate: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7z|M12 2.500v3|M12 18.500v3|M2.500 12h3|M18.500 12h3',
  camera: 'M4 8h3.200l1.500-2.200h6.600L16.800 8H20v10.500H4z|M12 16.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z',
  walk: 'M13 4.800a1.400 1.400 0 1 0 0-2.800 1.400 1.400 0 0 0 0 2.800z|M9.500 21l2-6-2.500-2.500 1-5 3 .800 2 3 2.500 1|M12.500 15.500L15 21|M10 7.500L7 9.500v3',
  route: 'M6 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z|M18 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z|M8.500 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.500',
  wing: 'M3 14c4-1 7-3 9-7 1.200 3.500 4 5.500 9 6-3 1-5.500 1.200-8 .800L11 18l-2-3.500c-2 .300-4 .200-6-.500z',
  search: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13z|M15.500 15.500L20 20',
  chevron: 'M9 6l6 6-6 6',
};

/**
 * `localStorage` that never throws (sandboxed frames and private windows refuse storage).
 * Values are JSON.
 */
export const storage = {
  /** @param {string} key @param {any} fallback */
  get(key, fallback) {
    try {
      const raw = globalThis.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  /** @param {string} key @param {any} value */
  set(key, value) {
    try {
      globalThis.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // storage is unavailable: the value lives for this session only
    }
  },
};

/** True on devices whose main pointer is a finger. */
export function isTouch() {
  try {
    return typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}
