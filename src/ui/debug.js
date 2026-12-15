/**
 * Debug overlay (system `debug`): toggle with F3 (action `debug`), or start with `?debug=1`.
 * Shows frame statistics, the player's position, the loading state and every system with its state and
 * errors. It reads everything from `ctx.engine.getStats()`.
 */

const MODE = { walk: 'ходьба', fly: 'полёт' };
const STATE = {
  ready: '',
  pending: ' (ожидание)',
  missing: ' (нет)',
  failed: ' (ОШИБКА)',
  blocked: ' (нет зависимости)',
  disabled: ' (ОТКЛЮЧЕНА)',
};

/** @type {{el: HTMLElement, visible: boolean, timer: number, off: Function[]}|null} */
let state = null;

function fmtInt(n) {
  if (n >= 1e6) return (n / 1e6).toFixed(2) + ' млн';
  if (n >= 1e4) return (n / 1e3).toFixed(1) + ' тыс';
  return String(n);
}

function fmtTime(h) {
  const m = Math.floor((h % 1) * 60);
  return String(Math.floor(h)).padStart(2, '0') + ':' + String(m).padStart(2, '0');
}

function render(ctx) {
  const s = ctx.engine.getStats();
  const p = s.player;
  const lines = [];
  lines.push(`${ctx.city.name.ru || ctx.city.id} · качество: ${s.preset} · ${fmtTime(ctx.env.time)} · ночь ${s.env.night.toFixed(2)} · солнце ${s.env.sunAltitudeDeg.toFixed(1)}°`);
  lines.push(`${s.fps.toFixed(0)} к/с · кадр ${s.frameMs.toFixed(1)} мс · cpu ${s.cpuMs.toFixed(1)} мс · ${s.size.width}×${s.size.height} @${s.size.pixelRatio}`);
  lines.push(`отрисовка: вызовов ${s.drawCalls} · треугольников ${fmtInt(s.triangles)} · геометрий ${s.geometries} · текстур ${s.textures} · программ ${s.programs}`);
  lines.push(`позиция: ${p.lat.toFixed(6)}, ${p.lon.toFixed(6)} · x ${p.x.toFixed(1)}  y ${p.y.toFixed(2)}  z ${p.z.toFixed(1)}`);
  lines.push(`взгляд: азимут ${p.yaw.toFixed(1)}°  наклон ${p.pitch.toFixed(1)}° · ${MODE[p.mode] || p.mode} · ${ctx.player.velocity.length().toFixed(1)} м/с${p.mode === 'fly' ? ` (крейсерская ${ctx.player.flySpeed.toFixed(0)})` : ''}`);
  lines.push(`тайл ${p.tile} · чанк ${ctx.city.chunkKeyOf(...p.tile.split('_').map(Number))}`);
  const w = s.workers;
  lines.push(`загрузка: задач ${s.busy}${s.busyLabels.length ? ' [' + s.busyLabels.join(', ') + ']' : ''} · очередь кадра ${s.scheduler} · воркеры ${w.running}/${w.alive} (ждут ${w.queued})${w.inline ? ' inline' : ''}`);
  const sys = s.systems.filter((x) => x.state !== 'missing').map((x) => `${x.id}${STATE[x.state] ?? ' ' + x.state}${x.state === 'ready' ? ' ' + x.ms.toFixed(1) : ''}`);
  lines.push(`системы (мс): ${sys.join(' · ')}`);
  for (const x of s.systems) {
    if (x.error && x.state !== 'missing' && !(x.state === 'blocked')) lines.push(`  ! ${x.id} [${x.phase}] ${x.error}`);
  }
  if (s.city.error) lines.push(`  ! город: ${s.city.error}`);
  state.el.textContent = lines.join('\n');
}

export default {
  id: 'debug',
  deps: [],

  /** @param {import('../core/engine.js').Ctx} ctx */
  init(ctx) {
    const el = document.createElement('pre');
    el.id = 'debug-overlay';
    el.style.cssText =
      'position:absolute;left:8px;top:8px;margin:0;padding:8px 10px;max-width:calc(100% - 36px);' +
      'font:12px/1.45 ui-monospace,Menlo,Consolas,monospace;color:#e8f0e8;background:rgba(10,14,20,0.72);' +
      'border-radius:4px;white-space:pre-wrap;pointer-events:none;z-index:50;';
    el.hidden = !ctx.params.debug;
    ctx.ui.root.appendChild(el);
    state = { el, visible: !!ctx.params.debug, timer: 0, off: [] };
    state.off.push(
      ctx.input.onAction('debug', () => {
        state.visible = !state.visible;
        state.el.hidden = !state.visible;
        state.timer = 0;
      }),
    );
  },

  /** @param {number} dt @param {import('../core/engine.js').Ctx} ctx */
  update(dt, ctx) {
    if (!state.visible) return;
    // Wall-clock pacing: in screenshot mode dt is a fixed step and frames are slow.
    const now = performance.now();
    if (now < state.timer) return;
    state.timer = now + 250;
    render(ctx);
  },

  dispose() {
    if (!state) return;
    for (const fn of state.off) fn();
    state.el.remove();
    state = null;
  },
};
