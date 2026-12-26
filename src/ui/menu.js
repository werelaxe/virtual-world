/**
 * The menu window: a list of panels on the left (a tab bar on small screens) and the active panel on the right.
 * Panels are created on first use and may be added at any time (`ctx.ui.addPanel`).
 */
import { h, clear, icon, ICONS } from './dom.js';

/**
 * @typedef {Object} PanelDef
 * @property {string} id
 * @property {string} title Russian title of the tab
 * @property {string} [icon] SVG path data in a 24 × 24 box (`|` separates sub-paths); see `ICONS` in dom.js
 * @property {number} [order] position in the list (built-in panels use 10, 20, 30, 40, 50)
 * @property {string} [key] key shown next to the title, for example `'M'`
 * @property {(body: HTMLElement, ctx: import('../core/engine.js').Ctx) => (void|(() => void))} [mount]
 *   fill the panel body once, on first show; may return a clean-up function
 * @property {() => void} [onShow] called every time the panel becomes visible
 * @property {() => void} [onHide] called when it is hidden (another panel, or the menu closed)
 * @property {(dt: number) => void} [update] called every frame while the panel is visible
 * @property {(e: KeyboardEvent) => boolean} [onKey] key presses while the panel is visible; return true when
 *   the key was used
 */

export function createMenu(app) {
  const { ctx } = app;
  /** @type {Array<PanelDef & {_el?: HTMLElement, _tab?: HTMLElement, _cleanup?: Function|void, _custom?: Object}>} */
  const panels = [];
  let current = null;
  let open = false;
  let lastId = null;

  const tabs = h('div', { class: 'vw-tabs', role: 'tablist', 'aria-orientation': 'vertical' });
  const main = h('div', { class: 'vw-menu-main' });
  const closeBtn = h(
    'button',
    { class: 'vw-btn vw-btn-quiet vw-btn-icon vw-menu-close', 'aria-label': 'Закрыть меню', title: 'Закрыть (Esc)', onclick: () => app.api.closeMenu() },
    icon(ICONS.close, 20),
  );
  const resume = h('button', { class: 'vw-btn vw-btn-primary', onclick: () => app.api.closeMenu() }, 'Продолжить прогулку');
  const side = h(
    'div',
    { class: 'vw-menu-side' },
    h('div', { class: 'vw-menu-city' }, h('small', null, 'Виртуальный город'), h('b', null, ctx.city.name.ru || ctx.city.id)),
    tabs,
    h('div', { class: 'vw-menu-foot' }, resume, h('small', null, 'Esc или Tab — вернуться в город')),
  );
  const win = h('div', { class: 'vw-menu-win', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Меню' }, side, main, closeBtn);
  const el = h('div', { class: 'vw-menu', hidden: true }, win);
  // A click on the dimmed city closes the menu.
  el.addEventListener('pointerdown', (e) => {
    if (e.target === el) app.api.closeMenu();
  });

  /** Back to the choice of the city: the page starts anew without a place in its address. */
  function changeCity() {
    try {
      history.replaceState(null, '', location.pathname);
      location.reload();
    } catch (err) {
      console.warn('[ui] cannot leave the city:', err && err.message);
    }
  }

  function renderTabs() {
    clear(tabs);
    panels.sort((a, b) => (a.order || 100) - (b.order || 100));
    panels.forEach((p, k) => {
      p._tab = h(
        'button',
        {
          class: 'vw-tab',
          role: 'tab',
          id: `vw-tab-${p.id}`,
          'aria-selected': current === p ? 'true' : 'false',
          tabIndex: current === p ? 0 : -1,
          onclick: () => show(p.id),
        },
        icon(p.icon || ICONS.info, 19),
        h('span', null, p.title),
        h('kbd', null, p.key || String(k + 1)),
      );
      tabs.appendChild(p._tab);
    });
    // (a tab, not a line of the head: the head is hidden on phones)
    if ((ctx.city.list || []).length > 1) {
      tabs.appendChild(h('button', { class: 'vw-tab', type: 'button', onclick: changeCity }, icon(ICONS.map || ICONS.info, 19), h('span', null, 'Сменить город')));
    }
  }

  function ensureBuilt(p) {
    if (p._el) return;
    if (p.create) {
      // built-in panel: makes its own element
      p._custom = p.create(app);
      p._el = p._custom.el;
    } else {
      const body = h('div', { class: 'vw-panel-body' });
      p._el = h('section', { class: 'vw-panel' }, h('div', { class: 'vw-panel-head' }, h('h2', null, p.title)), body);
      try {
        p._cleanup = p.mount ? p.mount(body, ctx) : undefined;
      } catch (err) {
        console.error(`[ui] panel "${p.id}" failed to mount`, err);
        body.appendChild(h('div', { class: 'vw-empty' }, 'Эта страница не смогла загрузиться.'));
      }
    }
    p._el.setAttribute('role', 'tabpanel');
    p._el.setAttribute('aria-labelledby', `vw-tab-${p.id}`);
    p._el.hidden = true;
    main.appendChild(p._el);
  }

  const hook = (p, name, ...args) => {
    const target = p._custom || p;
    if (typeof target[name] !== 'function') return undefined;
    try {
      return target[name](...args);
    } catch (err) {
      console.error(`[ui] panel "${p.id}" ${name} threw`, err);
      return undefined;
    }
  };

  function show(id, silent = false) {
    const p = panels.find((x) => x.id === id) || panels[0];
    if (!p) return;
    if (current && current !== p) {
      if (current._el) current._el.hidden = true;
      if (open) hook(current, 'onHide');
    }
    const changed = current !== p;
    current = p;
    lastId = p.id;
    ensureBuilt(p);
    p._el.hidden = false;
    for (const q of panels) {
      if (!q._tab) continue;
      q._tab.setAttribute('aria-selected', q === p ? 'true' : 'false');
      q._tab.tabIndex = q === p ? 0 : -1;
    }
    // On a phone the tabs are one row that scrolls sideways: bring the chosen one into sight.
    const strip = p._tab && p._tab.parentElement;
    if (open && strip && strip.scrollWidth > strip.clientWidth + 1) {
      const sr = strip.getBoundingClientRect();
      const tr = p._tab.getBoundingClientRect();
      if (tr.left < sr.left) strip.scrollLeft -= sr.left - tr.left + 16;
      else if (tr.right > sr.right) strip.scrollLeft += tr.right - sr.right + 16;
    }
    if (open && (changed || silent)) hook(p, 'onShow');
    if (open && changed && !silent) app.emit('ui:menu', { open: true, panel: p.id });
  }

  return {
    el,
    get isOpen() {
      return open;
    },
    /** Id of the visible panel, or null when the menu is closed. */
    get panel() {
      return open && current ? current.id : null;
    },
    get lastPanel() {
      return lastId;
    },
    panels,

    /** @param {PanelDef} def @returns {() => void} remove */
    addPanel(def) {
      const old = panels.findIndex((p) => p.id === def.id);
      if (old >= 0) this.removePanel(def.id);
      const p = { ...def };
      panels.push(p);
      renderTabs();
      return () => this.removePanel(def.id);
    },

    removePanel(id) {
      const k = panels.findIndex((p) => p.id === id);
      if (k < 0) return;
      const p = panels[k];
      panels.splice(k, 1);
      if (p._custom && p._custom.dispose) hook(p, 'dispose');
      if (typeof p._cleanup === 'function') {
        try {
          p._cleanup();
        } catch (err) {
          console.error(`[ui] panel "${id}" clean-up threw`, err);
        }
      }
      if (p._el) p._el.remove();
      if (current === p) {
        current = null;
        if (open && panels.length) show(panels[0].id);
      }
      renderTabs();
    },

    /** @param {string} [id] panel to show; default: the one shown last */
    open(id) {
      const target = id || lastId || (panels[0] && panels[0].id);
      if (open) {
        show(target);
        return;
      }
      open = true;
      el.hidden = false;
      show(target, true);
      app.emit('ui:menu', { open: true, panel: current ? current.id : null });
      // Focus goes into the window so that keys work at once, without drawing a ring around a tab.
      win.tabIndex = -1;
      win.focus({ preventScroll: true });
    },

    close() {
      if (!open) return;
      open = false;
      el.hidden = true;
      if (current) hook(current, 'onHide');
      if (document.activeElement && el.contains(document.activeElement)) document.activeElement.blur();
      app.emit('ui:menu', { open: false, panel: null });
    },

    show,

    /** Per-frame work of the visible panel. */
    update(dt) {
      if (open && current) hook(current, 'update', dt);
    },

    /**
     * Keys while the menu is open. Returns true when the key was used.
     * @param {KeyboardEvent} e
     */
    onKey(e) {
      if (!open) return false;
      const t = /** @type {HTMLElement} */ (e.target);
      const typing = !!t && t.tagName === 'INPUT' && /** @type {HTMLInputElement} */ (t).type !== 'range';
      if (t && t.tagName === 'SELECT' && e.code !== 'Escape') return false; // the list handles its own keys
      if (current && hook(current, 'onKey', e) === true) return true;
      if (e.ctrlKey || e.metaKey || e.altKey) return false;
      if (typing) {
        // Esc empties a search box (an empty one lets the menu close); up and down leave it for the list.
        if (e.code === 'Escape') {
          const input = /** @type {HTMLInputElement} */ (t);
          if (!input.value) return false;
          input.value = '';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          return true;
        }
        if (e.code !== 'ArrowDown' && e.code !== 'ArrowUp') return false;
      }
      if (!typing && /^Digit[1-9]$/.test(e.code)) {
        const p = panels[Number(e.code.slice(5)) - 1];
        if (p) show(p.id);
        return true;
      }
      if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        // Move through everything that can take focus in the panel (or through the tabs).
        const inTabs = tabs.contains(document.activeElement);
        const scope = inTabs ? tabs : current && current._el;
        if (!scope) return false;
        const list = [...scope.querySelectorAll('button, input, select, [tabindex="0"]')].filter(
          (n) => !n.disabled && n.offsetParent !== null && !n.classList.contains('vw-set-reset') && !n.closest('[hidden]'),
        );
        if (!list.length) return false;
        const k = list.indexOf(document.activeElement);
        const next = list[(k + (e.code === 'ArrowDown' ? 1 : -1) + list.length) % list.length] || list[0];
        next.focus();
        if (inTabs) next.click();
        else next.scrollIntoView({ block: 'nearest' });
        return true;
      }
      if (!typing && e.code === 'Space') {
        const a = /** @type {HTMLElement} */ (document.activeElement);
        if (a && a.tagName === 'BUTTON' && el.contains(a)) {
          a.click();
          return true;
        }
      }
      return false;
    },

    dispose() {
      for (const p of panels.slice()) this.removePanel(p.id);
      el.remove();
    },
  };
}
