/**
 * Photo mode: the interface steps aside, a small bar (which fades while the mouse rests) offers to save the
 * frame as a PNG file. The picture is read from the WebGL canvas right after the engine has drawn a frame.
 *
 * A sandboxed page may forbid downloads; the saved frame is therefore also shown as a thumbnail that opens
 * at full size, from where the browser's own «save image» works.
 */
import { h, clear, icon, ICONS } from './dom.js';
import { keyName } from './text.js';

function dataUrlToBlob(url) {
  const comma = url.indexOf(',');
  const bin = atob(url.slice(comma + 1));
  const bytes = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) bytes[k] = bin.charCodeAt(k);
  return new Blob([bytes], { type: 'image/png' });
}

const two = (n) => String(n).padStart(2, '0');

export function createPhoto(app) {
  const { ctx } = app;
  let active = false;
  let idleAt = 0;
  let saving = false;
  let lastUrl = '';

  const saveKey = h('span', { class: 'vw-kbd' });
  const exitKey = h('span', { class: 'vw-kbd' });
  const saveBtn = h('button', { class: 'vw-btn vw-btn-primary', onclick: () => api.save() }, icon(ICONS.camera, 17), 'Сохранить снимок', saveKey);
  const exitBtn = h('button', { class: 'vw-btn', onclick: () => app.api.setPhotoMode(false) }, 'Выйти', exitKey);
  const el = h('div', { class: 'vw-photo', hidden: true, role: 'toolbar', 'aria-label': 'Фоторежим' }, h('small', null, 'Фоторежим'), saveBtn, exitBtn);
  const flash = h('div', { class: 'vw-flash' });

  const viewerImg = h('img', { alt: 'Сохранённый снимок' });
  const viewer = h(
    'div',
    { class: 'vw-viewer', hidden: true, role: 'dialog', 'aria-label': 'Снимок' },
    viewerImg,
    h('p', null, 'Если файл не скачался сам, сохраните картинку через меню браузера: правая кнопка мыши или долгое нажатие.'),
    h('button', { class: 'vw-btn', onclick: () => api.closeViewer() }, 'Закрыть'),
  );
  viewer.addEventListener('pointerdown', (e) => {
    if (e.target === viewer) api.closeViewer();
  });

  const wake = () => {
    idleAt = performance.now() + 3500;
    el.classList.remove('vw-idle');
  };
  const onMove = () => {
    if (active) wake();
  };
  window.addEventListener('pointermove', onMove, { passive: true });

  function fileName() {
    const d = new Date();
    return `virtual-world-${ctx.city.id}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;
  }

  /** Read the canvas. Must run in the same task as a render: the drawing buffer is not kept between frames. */
  function grab() {
    let url = '';
    try {
      url = ctx.renderer.domElement.toDataURL('image/png');
    } catch (err) {
      console.warn('[ui] cannot read the canvas:', err && err.message);
    }
    return url && url.length > 200 ? url : '';
  }

  function deliver(url) {
    const name = fileName();
    let href = url;
    let blobUrl = '';
    try {
      blobUrl = URL.createObjectURL(dataUrlToBlob(url));
      href = blobUrl;
    } catch {
      /* a data URL downloads as well */
    }
    try {
      const a = h('a', { href, download: name, style: 'display:none' });
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.warn('[ui] download refused:', err && err.message);
    }
    if (blobUrl) setTimeout(() => URL.revokeObjectURL(blobUrl), 20000);
    lastUrl = url;
    flash.classList.remove('vw-go');
    void flash.offsetWidth;
    flash.classList.add('vw-go');
    const thumb = h('img', { src: url, alt: '', title: 'Открыть снимок', onclick: () => api.openViewer() });
    app.api.toast(h('span', null, `Снимок сохранён: ${name}`, thumb), { ms: 6000, id: 'photo' });
    app.emit('ui:photo', { active, saved: name });
  }

  const api = {
    el,
    flash,
    viewer,
    get active() {
      return active;
    },
    get viewerOpen() {
      return !viewer.hidden;
    },

    set(on) {
      on = !!on;
      if (on === active) return;
      active = on;
      el.hidden = !on;
      if (on) {
        saveKey.textContent = keyName(ctx.input.bindingOf('photoSave')[0] || 'Enter');
        exitKey.textContent = keyName(ctx.input.bindingOf('photo')[0] || 'KeyP');
        wake();
      } else if (document.activeElement && el.contains(document.activeElement)) {
        document.activeElement.blur();
      }
      app.emit('ui:photo', { active });
    },

    /**
     * Save the current view as a PNG file.
     * @returns {Promise<boolean>} true when a picture was taken
     */
    save() {
      if (saving) return Promise.resolve(false);
      saving = true;
      const engine = ctx.engine;
      const frame = engine.frame;
      return new Promise((resolve) => {
        const take = () => {
          saving = false;
          // Our callback runs after the engine's frame of this tick; when the loop is not running, draw one.
          if (engine.frame === frame) {
            try {
              engine.step(0, true);
            } catch (err) {
              console.warn('[ui] could not draw a frame for the snapshot:', err && err.message);
            }
          }
          const url = grab();
          if (!url) {
            app.api.toast('Не удалось получить снимок', { id: 'photo' });
            resolve(false);
            return;
          }
          deliver(url);
          resolve(true);
        };
        if (typeof requestAnimationFrame === 'function' && engine.running) requestAnimationFrame(take);
        else take();
      });
    },

    openViewer() {
      if (!lastUrl) return;
      viewerImg.src = lastUrl;
      viewer.hidden = false;
    },
    closeViewer() {
      viewer.hidden = true;
      viewerImg.removeAttribute('src');
    },

    update() {
      if (active && idleAt && performance.now() > idleAt && !el.matches(':hover') && !el.contains(document.activeElement)) {
        idleAt = 0;
        el.classList.add('vw-idle');
      }
    },

    dispose() {
      window.removeEventListener('pointermove', onMove);
      el.remove();
      flash.remove();
      viewer.remove();
      clear(viewer);
    },
  };
  return api;
}
