/**
 * Style sheet of the interface, injected once as a `<style>` element (no external files).
 *
 * The look follows the city (docs/style/README.md §3): the navy of the street plates, the paper white of their
 * lettering, the gold of the spires as the only accent; a serif for names and headings, the system grotesque
 * for everything that is read at a glance. Sizes are in `em` of `.vw-ui`, whose font size follows the
 * `ui.scale` setting.
 */

export const STYLE_ID = 'vw-ui-style';

export const CSS = /* css */ `
.vw-ui {
  --vw-ink: #f4f0e6;
  --vw-ink-2: rgba(244, 240, 230, 0.74);
  --vw-ink-3: rgba(244, 240, 230, 0.5);
  --vw-navy: #232b52;
  --vw-night: #141a2e;
  --vw-panel: rgba(19, 24, 42, 0.94);
  --vw-plate: rgba(16, 20, 36, 0.66);
  --vw-line: rgba(244, 240, 230, 0.14);
  --vw-line-2: rgba(244, 240, 230, 0.28);
  --vw-gold: #dcbd74;
  --vw-gold-2: #f1dba0;
  --vw-red: #c8452f;
  --vw-serif: Georgia, 'PT Serif', 'Noto Serif', 'Times New Roman', serif;
  --vw-sans: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  --vw-shadow: 0 1px 2px rgba(0, 0, 0, 0.85), 0 0 10px rgba(0, 0, 0, 0.55);
  position: absolute;
  inset: 0;
  overflow: hidden;
  font: 400 calc(15px * var(--vw-scale, 1)) / 1.45 var(--vw-sans);
  color: var(--vw-ink);
  -webkit-font-smoothing: antialiased;
  font-variant-numeric: tabular-nums;
  user-select: none;
  -webkit-user-select: none;
  -webkit-tap-highlight-color: transparent;
}
.vw-ui[hidden], .vw-ui [hidden] { display: none !important; }
.vw-ui *, .vw-ui *::before, .vw-ui *::after { box-sizing: border-box; }
.vw-ui button, .vw-ui input, .vw-ui select { font: inherit; color: inherit; }
.vw-ui button { cursor: pointer; }
.vw-ui :focus { outline: none; }
.vw-ui :focus-visible { outline: 2px solid var(--vw-gold); outline-offset: 2px; }
.vw-icon { flex: none; display: block; }
.vw-serif { font-family: var(--vw-serif); }
.vw-kbd {
  display: inline-block;
  min-width: 1.7em;
  padding: 0.08em 0.45em;
  border: 1px solid var(--vw-line-2);
  border-bottom-width: 2px;
  border-radius: 0.3em;
  background: rgba(244, 240, 230, 0.07);
  font: 600 0.82em/1.5 var(--vw-sans);
  text-align: center;
  white-space: nowrap;
}

/* ------------------------------------------------------------------------------------------ buttons */
.vw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5em;
  padding: 0.5em 1em;
  border: 1px solid var(--vw-line-2);
  border-radius: 0.2em;
  background: rgba(244, 240, 230, 0.06);
  line-height: 1.3;
  transition: background 0.12s, border-color 0.12s, color 0.12s;
}
.vw-btn:hover { background: rgba(244, 240, 230, 0.14); border-color: rgba(244, 240, 230, 0.45); }
.vw-btn:active { background: rgba(244, 240, 230, 0.2); }
.vw-btn[disabled] { opacity: 0.45; cursor: default; pointer-events: none; }
.vw-btn-primary {
  border-color: var(--vw-gold);
  background: rgba(220, 189, 116, 0.16);
  color: var(--vw-gold-2);
}
.vw-btn-primary:hover { background: rgba(220, 189, 116, 0.3); border-color: var(--vw-gold-2); }
.vw-btn-quiet { border-color: transparent; background: transparent; color: var(--vw-ink-2); }
.vw-btn-quiet:hover { color: var(--vw-ink); }
.vw-btn-icon { padding: 0.42em; }
.vw-seg { display: inline-flex; flex-wrap: wrap; border: 1px solid var(--vw-line-2); border-radius: 0.2em; overflow: hidden; }
.vw-seg > button {
  padding: 0.42em 0.95em;
  border: 0;
  border-right: 1px solid var(--vw-line);
  background: transparent;
  color: var(--vw-ink-2);
  transition: background 0.12s, color 0.12s;
}
.vw-seg > button:last-child { border-right: 0; }
.vw-seg > button:hover { background: rgba(244, 240, 230, 0.1); color: var(--vw-ink); }
.vw-seg > button[aria-pressed='true'] { background: rgba(220, 189, 116, 0.22); color: var(--vw-gold-2); }

/* --------------------------------------------------------------------------------------- start screen */
.vw-start {
  position: absolute;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 1.6em 1.4em;
  overflow: auto;
  pointer-events: auto;
  text-align: center;
  background:
    radial-gradient(ellipse 80% 70% at 50% 42%, rgba(18, 23, 40, 0.5) 0%, rgba(12, 15, 26, 0.9) 100%),
    linear-gradient(to bottom, rgba(12, 15, 26, 0.35), rgba(12, 15, 26, 0.6));
  transition: opacity 0.5s;
}
.vw-start.vw-start-sky {
  background:
    radial-gradient(ellipse 62% 62% at 50% 46%, rgba(14, 18, 32, 0.62) 0%, rgba(12, 15, 26, 0.34) 70%, rgba(12, 15, 26, 0.12) 100%),
    linear-gradient(to bottom, rgba(12, 15, 26, 0.1), rgba(12, 15, 26, 0.42));
}
.vw-start-sky .vw-start-mood, .vw-start-sky .vw-start-label, .vw-start-sky .vw-progress-text, .vw-start-sky .vw-keys, .vw-start-sky .vw-start-foot { color: var(--vw-ink); text-shadow: 0 1px 6px rgba(8, 10, 20, 0.9); }
.vw-start.vw-leaving { opacity: 0; pointer-events: none; }
.vw-start-inner { display: flex; flex-direction: column; align-items: center; gap: 1.15em; max-width: 44em; margin: auto 0; }
.vw-start-over { font-size: 0.8em; letter-spacing: 0.32em; text-transform: uppercase; color: var(--vw-gold); padding-left: 0.32em; }
.vw-start-title {
  margin: 0;
  font: 400 clamp(2.3em, 7.2vw, 4.6em) / 1.05 var(--vw-serif);
  letter-spacing: 0.02em;
  text-shadow: 0 2px 22px rgba(0, 0, 0, 0.65);
}
.vw-rule { width: 9em; height: 1px; background: linear-gradient(to right, transparent, var(--vw-gold), transparent); }
.vw-start-mood { margin: 0; max-width: 34em; font: italic 400 1.12em/1.55 var(--vw-serif); color: var(--vw-ink-2); }
.vw-start-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.7em; }
.vw-start-label { font-size: 0.86em; color: var(--vw-ink-3); }
.vw-start-go { min-width: 15em; padding: 0.85em 1.8em; font-size: 1.14em; letter-spacing: 0.04em; }
.vw-progress { width: min(22em, 78vw); }
.vw-progress-bar { height: 2px; background: rgba(244, 240, 230, 0.16); overflow: hidden; }
.vw-progress-bar > i { display: block; height: 100%; width: 0; background: var(--vw-gold); transition: width 0.3s; }
.vw-progress-text { margin-top: 0.5em; font-size: 0.84em; color: var(--vw-ink-3); min-height: 1.45em; }
.vw-keys {
  display: grid;
  grid-template-columns: repeat(4, auto);
  gap: 0.45em 1.5em;
  margin: 0.2em 0 0;
  padding: 0;
  font-size: 0.86em;
  color: var(--vw-ink-2);
  text-align: left;
}
.vw-keys > div { display: flex; align-items: center; gap: 0.5em; white-space: nowrap; }
.vw-start-foot { margin-top: 1.4em; font-size: 0.74em; color: var(--vw-ink-3); }
.vw-start-other { position: absolute; top: 1.1em; left: 1.2em; display: flex; gap: 0.5em; padding: 0.4em 0.7em; border: 0; background: none; color: var(--vw-ink-2); font-size: 0.9em; }
.vw-start-other:hover { color: var(--vw-gold-2); }

/* ----------------------------------------------------------------------------------------------- hud */
.vw-hud { position: absolute; inset: 0; pointer-events: none; transition: opacity 0.25s; }
.vw-hud.vw-off { opacity: 0; visibility: hidden; }
.vw-slot { position: absolute; display: flex; flex-direction: column; gap: 0.55em; pointer-events: none; }
.vw-slot > * { pointer-events: none; }
.vw-slot-tl { top: 0.95em; left: 1em; align-items: flex-start; }
.vw-slot-tc { top: 0.8em; left: 50%; transform: translateX(-50%); align-items: center; }
.vw-slot-tr { top: 0.95em; right: 1em; align-items: flex-end; }
.vw-slot-bl { bottom: 1em; left: 1em; align-items: flex-start; flex-direction: column-reverse; }
.vw-slot-bc { bottom: 1.1em; left: 50%; transform: translateX(-50%); align-items: center; flex-direction: column-reverse; }
.vw-slot-br { bottom: 1em; right: 1em; align-items: flex-end; flex-direction: column-reverse; }
.vw-chip {
  padding: 0.28em 0.7em;
  border: 1px solid var(--vw-line);
  border-radius: 0.2em;
  background: var(--vw-plate);
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.6);
  white-space: nowrap;
}

/* the street plate: the city's navy name plate with a low arch (docs/style/street.md §3.2) */
.vw-plate-wrap { position: relative; min-width: 9.5em; padding: 0.95em 1.1em 0.5em; text-align: center; filter: drop-shadow(0 2px 5px rgba(0, 0, 0, 0.45)); }
.vw-plate-wrap svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }
.vw-plate-name { position: relative; font: 700 1.02em/1.15 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif; letter-spacing: 0.03em; text-transform: uppercase; color: #f4f4f0; white-space: nowrap; }
.vw-plate-type { position: relative; margin-top: 0.16em; font: 400 0.62em/1.2 'Helvetica Neue', Helvetica, Arial, 'Liberation Sans', sans-serif; letter-spacing: 0.24em; text-transform: uppercase; color: rgba(244, 244, 240, 0.86); padding-left: 0.24em; }

.vw-compass {
  display: block;
  width: 19em;
  height: 2.4em;
  border-radius: 0.2em;
  background: linear-gradient(to right, rgba(16, 20, 36, 0), rgba(16, 20, 36, 0.4) 24%, rgba(16, 20, 36, 0.4) 76%, rgba(16, 20, 36, 0));
}
.vw-heading { margin-top: -0.3em; font-size: 0.78em; letter-spacing: 0.08em; color: var(--vw-ink); text-shadow: var(--vw-shadow); }
.vw-clock { display: flex; align-items: baseline; gap: 0.6em; text-shadow: var(--vw-shadow); }
.vw-clock b { font: 400 1.5em/1 var(--vw-serif); letter-spacing: 0.02em; }
.vw-clock span { font-size: 0.82em; color: var(--vw-ink-2); }
.vw-hud-weather { margin-top: -0.35em; font-size: 0.82em; color: var(--vw-ink-2); text-shadow: var(--vw-shadow); white-space: nowrap; }
.vw-flight { display: flex; gap: 1.1em; }
.vw-flight span { color: var(--vw-ink-3); font-size: 0.8em; margin-right: 0.35em; letter-spacing: 0.04em; }
.vw-hud-btn { pointer-events: auto !important; padding: 0.5em; border: 1px solid var(--vw-line); border-radius: 0.2em; background: var(--vw-plate); line-height: 0; }
.vw-hud-btn:hover { background: rgba(30, 37, 64, 0.9); }
.vw-hud-btns { display: flex; gap: 0.45em; }

.vw-reticle {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 4px;
  height: 4px;
  margin: -2px 0 0 -2px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.85);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
}
.vw-target {
  position: absolute;
  left: 50%;
  top: calc(50% + 1.5em);
  transform: translateX(-50%);
  max-width: min(34em, 92vw);
  padding: 0.3em 0.9em 0.25em;
  border-radius: 0.3em;
  background: rgba(14, 18, 32, 0.46);
  text-align: center;
  text-shadow: 0 1px 2px rgba(0, 0, 0, 0.8);
  opacity: 0;
  transition: opacity 0.3s;
}
.vw-target.vw-on { opacity: 1; }
.vw-target-title { font: 400 1.08em/1.3 var(--vw-serif); }
.vw-target-sub { font-size: 0.82em; color: var(--vw-ink-2); }
.vw-target-hint { margin-top: 0.2em; font-size: 0.76em; color: var(--vw-ink-2); }
.vw-target-hint .vw-kbd { margin-right: 0.45em; background: rgba(16, 20, 36, 0.6); text-shadow: none; }
.vw-target-hint button { pointer-events: auto; border: 0; background: none; padding: 0.3em 0.4em; text-shadow: inherit; color: inherit; }

.vw-minimap {
  position: relative;
  width: var(--vw-mm, 11em);
  height: var(--vw-mm, 11em);
  border: 1px solid rgba(244, 240, 230, 0.4);
  border-radius: 0.25em;
  background: #4a6373;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
  overflow: hidden;
  pointer-events: auto !important;
  cursor: pointer;
}
.vw-minimap canvas { display: block; width: 100%; height: 100%; }
.vw-minimap-n {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1.3em;
  height: 1.3em;
  margin: -0.65em 0 0 -0.65em;
  font: 700 0.68em/1.3em var(--vw-sans);
  text-align: center;
  color: #fff;
  text-shadow: 0 0 3px #000, 0 0 3px #000;
  pointer-events: none;
}
.vw-lookhint { margin-bottom: 0.4em; font-size: 0.86em; color: var(--vw-ink); }

/* -------------------------------------------------------------------------------------------- toasts */
.vw-toasts { position: absolute; left: 50%; bottom: 4.6em; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 0.4em; pointer-events: none; z-index: 60; }
.vw-toast { padding: 0.45em 1em; border: 1px solid var(--vw-line); border-radius: 0.2em; background: rgba(16, 20, 36, 0.86); font-size: 0.9em; animation: vw-toast-in 0.2s ease-out; transition: opacity 0.4s; max-width: 90vw; text-align: center; }
.vw-toast.vw-out { opacity: 0; }
.vw-toast img { display: block; max-width: 13em; margin: 0.4em auto 0.1em; border: 1px solid var(--vw-line-2); pointer-events: auto; cursor: zoom-in; }
@keyframes vw-toast-in { from { opacity: 0; transform: translateY(0.5em); } to { opacity: 1; transform: none; } }

/* ---------------------------------------------------------------------------------------------- card */
.vw-card {
  position: absolute;
  top: 7.1em;
  right: 1em;
  width: min(25em, calc(100vw - 2em));
  max-height: calc(100% - 20.5em);
  display: flex;
  flex-direction: column;
  border: 1px solid var(--vw-line);
  border-top: 2px solid var(--vw-gold);
  border-radius: 0.2em;
  background: var(--vw-panel);
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.5);
  pointer-events: auto;
  z-index: 20;
  animation: vw-card-in 0.22s ease-out;
  user-select: text;
  -webkit-user-select: text;
}
@keyframes vw-card-in { from { opacity: 0; transform: translateX(0.8em); } to { opacity: 1; transform: none; } }
.vw-card-head { display: flex; align-items: flex-start; gap: 0.6em; padding: 0.9em 0.7em 0.2em 1.2em; }
.vw-card-head > div { flex: 1; min-width: 0; }
.vw-card-kicker { font-size: 0.7em; letter-spacing: 0.2em; text-transform: uppercase; color: var(--vw-gold); }
.vw-card-title { margin: 0.15em 0 0; font: 400 1.5em/1.2 var(--vw-serif); overflow-wrap: anywhere; }
.vw-card-body { padding: 0.5em 1.2em 0.9em; overflow: auto; overscroll-behavior: contain; }
.vw-facts { display: grid; grid-template-columns: auto 1fr; gap: 0.3em 1em; margin: 0.4em 0 0.2em; font-size: 0.9em; }
.vw-facts dt { color: var(--vw-ink-3); white-space: nowrap; }
.vw-facts dd { margin: 0; }
.vw-card-text { margin: 0.9em 0 0; font: 400 1.02em/1.6 var(--vw-serif); color: rgba(244, 240, 230, 0.92); }
.vw-card-note { margin: 0.9em 0 0; padding-top: 0.7em; border-top: 1px solid var(--vw-line); font-size: 0.8em; line-height: 1.5; color: var(--vw-ink-3); }
.vw-card-foot { display: flex; align-items: center; justify-content: space-between; gap: 0.8em; padding: 0.55em 1.2em; border-top: 1px solid var(--vw-line); font-size: 0.78em; color: var(--vw-ink-3); }
.vw-card-foot .vw-btn { color: var(--vw-ink); }

/* ---------------------------------------------------------------------------------------------- menu */
.vw-menu {
  position: absolute;
  inset: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 2.2em;
  background: rgba(9, 12, 22, 0.58);
  pointer-events: auto;
  animation: vw-fade 0.16s ease-out;
}
@keyframes vw-fade { from { opacity: 0; } to { opacity: 1; } }
.vw-menu-win {
  position: relative;
  display: flex;
  width: min(74em, 100%);
  height: min(46em, 100%);
  border: 1px solid var(--vw-line);
  border-radius: 0.25em;
  background: var(--vw-panel);
  box-shadow: 0 18px 60px rgba(0, 0, 0, 0.6);
  overflow: hidden;
}
.vw-menu-win:focus, .vw-menu-win:focus-visible { outline: none; }
.vw-menu-side {
  flex: none;
  width: 16em;
  display: flex;
  flex-direction: column;
  padding: 1.3em 0 1em;
  border-right: 1px solid var(--vw-line);
  background: rgba(10, 13, 25, 0.5);
}
.vw-menu-city { padding: 0 1.3em 1em; }
.vw-menu-city small { display: block; font-size: 0.66em; letter-spacing: 0.24em; text-transform: uppercase; color: var(--vw-gold); }
.vw-menu-city b { display: block; margin-top: 0.2em; font: 400 1.4em/1.2 var(--vw-serif); }
.vw-tabs { display: flex; flex-direction: column; flex: 1; min-height: 0; overflow: auto; }
.vw-tab {
  display: flex;
  align-items: center;
  gap: 0.75em;
  padding: 0.62em 1.3em;
  border: 0;
  border-left: 2px solid transparent;
  background: none;
  color: var(--vw-ink-2);
  text-align: left;
  white-space: nowrap;
}
.vw-tab:hover { color: var(--vw-ink); background: rgba(244, 240, 230, 0.05); }
.vw-tab[aria-selected='true'] { color: var(--vw-gold-2); border-left-color: var(--vw-gold); background: rgba(220, 189, 116, 0.09); }
.vw-tab kbd { margin-left: auto; font: 400 0.74em var(--vw-sans); color: var(--vw-ink-3); }
.vw-menu-foot { padding: 0.9em 1.3em 0; display: flex; flex-direction: column; gap: 0.5em; }
.vw-menu-foot .vw-btn { white-space: nowrap; padding-left: 0.6em; padding-right: 0.6em; }
.vw-menu-foot small { font-size: 0.7em; color: var(--vw-ink-3); line-height: 1.4; }
.vw-menu-main { flex: 1; min-width: 0; display: flex; flex-direction: column; position: relative; }
.vw-panel { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.vw-panel-head { display: flex; align-items: center; gap: 0.9em; padding: 1.15em 1.5em 0.8em; flex-wrap: wrap; }
.vw-panel-head h2 { margin: 0; font: 400 1.55em/1.2 var(--vw-serif); margin-right: auto; }
.vw-panel-body { flex: 1; min-height: 0; overflow: auto; padding: 0 1.5em 1.5em; overscroll-behavior: contain; scrollbar-width: thin; scrollbar-color: rgba(244, 240, 230, 0.25) transparent; }
.vw-menu-close { position: absolute; top: 0.8em; right: 0.8em; z-index: 3; }
.vw-panel-head { padding-right: 3.6em; }
.vw-search { position: relative; display: flex; align-items: center; }
.vw-search .vw-icon { position: absolute; left: 0.6em; color: var(--vw-ink-3); pointer-events: none; }
.vw-search input {
  width: 15em;
  max-width: 100%;
  padding: 0.42em 0.7em 0.42em 2.2em;
  border: 1px solid var(--vw-line-2);
  border-radius: 0.2em;
  background: rgba(0, 0, 0, 0.25);
  user-select: text;
  -webkit-user-select: text;
}
.vw-search input::placeholder { color: var(--vw-ink-3); }
.vw-search input:focus { border-color: var(--vw-gold); outline: none; }
.vw-empty { padding: 2em 0; color: var(--vw-ink-3); text-align: center; }

/* walks */
.vw-walk-total { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4em 1em; padding: 0.7em 0; border-bottom: 1px solid var(--vw-line); }
.vw-walk-total > span { flex: 1; min-width: 12em; }
.vw-walk-total small { display: block; font-size: 0.8em; color: var(--vw-ink-3); }
.vw-walk-total b { font-weight: 400; color: var(--vw-gold-2); }
.vw-walks { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(21em, 100%), 1fr)); gap: 0 1.8em; align-items: start; }
.vw-walk { min-width: 0; padding: 1em 0; border-bottom: 1px solid rgba(244, 240, 230, 0.07); }
.vw-walk h3 { margin: 0; font: 400 1.25em/1.3 var(--vw-serif); }
.vw-walk.vw-on h3 { color: var(--vw-gold-2); }
.vw-walk p { margin: 0.35em 0 0; font-size: 0.92em; line-height: 1.5; color: var(--vw-ink-2); }
.vw-walk ol { margin: 0.6em 0 0; padding-left: 1.7em; font-size: 0.92em; line-height: 1.6; color: var(--vw-ink-2); }
.vw-walk li.vw-been::marker { content: '✓  '; color: var(--vw-gold); }
.vw-walk li.vw-next { color: var(--vw-gold-2); }
.vw-walk-acts { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4em; margin-top: 0.8em; }
.vw-walk-acts .vw-btn-quiet { padding-left: 0.6em; padding-right: 0.6em; }
.vw-walk-strip { display: flex; align-items: center; gap: 0.3em; max-width: 92vw; font-size: 0.86em; pointer-events: auto; }
.vw-walk-strip > span { overflow: hidden; text-overflow: ellipsis; }

/* settings */
.vw-set-top { display: flex; flex-wrap: wrap; align-items: center; gap: 0.7em 1.2em; padding: 0.2em 0 1em; border-bottom: 1px solid var(--vw-line); }
.vw-set-top > span { color: var(--vw-ink-3); font-size: 0.86em; }
.vw-set-custom { color: var(--vw-gold); font-size: 0.82em; }
.vw-set-nav { display: flex; flex-wrap: wrap; gap: 0.4em; padding: 0.8em 0 0.2em; position: sticky; top: 0; z-index: 2; background: linear-gradient(to bottom, rgb(20, 25, 43) 80%, rgba(20, 25, 43, 0)); }
.vw-set-nav button { padding: 0.25em 0.75em; border: 1px solid var(--vw-line); border-radius: 2em; background: none; color: var(--vw-ink-2); font-size: 0.84em; }
.vw-set-nav button:hover { color: var(--vw-ink); border-color: var(--vw-line-2); }
.vw-set-group h3 { scroll-margin-top: 3.2em; }
.vw-set-group h3 { margin: 1.5em 0 0.3em; font: 400 1.12em/1.3 var(--vw-serif); color: var(--vw-gold-2); letter-spacing: 0.02em; }
.vw-set-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 17em) 1.9em;
  align-items: center;
  gap: 0.3em 1.1em;
  padding: 0.6em 0;
  border-bottom: 1px solid rgba(244, 240, 230, 0.07);
}
.vw-set-label { min-width: 0; }
.vw-set-label small { display: block; margin-top: 0.1em; font-size: 0.8em; line-height: 1.4; color: var(--vw-ink-3); }
.vw-set-ctl { display: flex; align-items: center; gap: 0.8em; justify-content: flex-end; min-width: 0; }
.vw-set-val { flex: none; min-width: 4.6em; text-align: right; color: var(--vw-ink); font-size: 0.92em; white-space: nowrap; }
.vw-set-reset { padding: 0.25em; border: 0; background: none; color: var(--vw-ink-3); line-height: 0; visibility: hidden; }
.vw-set-row.vw-changed .vw-set-reset { visibility: visible; }
.vw-set-row.vw-mark { animation: vw-mark 3s ease-out; }
@keyframes vw-mark { 0%, 50% { background: rgba(220, 189, 116, 0.2); box-shadow: inset 3px 0 0 var(--vw-gold); } 100% { background: transparent; box-shadow: inset 3px 0 0 transparent; } }
.vw-link { padding: 0; border: 0; background: none; color: var(--vw-gold-2); text-decoration: underline; text-decoration-color: rgba(241, 219, 160, 0.4); text-underline-offset: 0.2em; }
.vw-link:hover { text-decoration-color: currentColor; }
.vw-set-reset:hover { color: var(--vw-gold-2); }
.vw-range { -webkit-appearance: none; appearance: none; flex: 1; min-width: 5em; height: 1.4em; margin: 0; background: transparent; cursor: pointer; }
.vw-range::-webkit-slider-runnable-track { height: 2px; background: linear-gradient(to right, var(--vw-gold) var(--vw-fill, 50%), rgba(244, 240, 230, 0.25) var(--vw-fill, 50%)); }
.vw-range::-moz-range-track { height: 2px; background: rgba(244, 240, 230, 0.25); }
.vw-range::-moz-range-progress { height: 2px; background: var(--vw-gold); }
.vw-range::-webkit-slider-thumb { -webkit-appearance: none; width: 0.95em; height: 0.95em; margin-top: calc(-0.475em + 1px); border: 2px solid var(--vw-gold); border-radius: 50%; background: #1a2038; }
.vw-range::-moz-range-thumb { width: 0.7em; height: 0.7em; border: 2px solid var(--vw-gold); border-radius: 50%; background: #1a2038; }
.vw-range:hover::-webkit-slider-thumb, .vw-range:focus::-webkit-slider-thumb { background: var(--vw-gold); }
.vw-switch { position: relative; flex: none; width: 2.6em; height: 1.4em; padding: 0; border: 1px solid var(--vw-line-2); border-radius: 1em; background: rgba(0, 0, 0, 0.3); transition: background 0.15s, border-color 0.15s; }
.vw-switch::after { content: ''; position: absolute; top: 50%; left: 0.2em; width: 0.9em; height: 0.9em; margin-top: -0.45em; border-radius: 50%; background: var(--vw-ink-3); transition: transform 0.15s, background 0.15s; }
.vw-switch[aria-checked='true'] { background: rgba(220, 189, 116, 0.3); border-color: var(--vw-gold); }
.vw-switch[aria-checked='true']::after { transform: translateX(1.2em); background: var(--vw-gold-2); }
.vw-chips { display: flex; flex-wrap: wrap; gap: 0.4em; }
.vw-chips > button { padding: 0.32em 0.85em; border: 1px solid var(--vw-line-2); border-radius: 2em; background: none; color: var(--vw-ink-2); font-size: 0.9em; transition: background 0.12s, color 0.12s, border-color 0.12s; }
.vw-chips > button:hover { color: var(--vw-ink); border-color: rgba(244, 240, 230, 0.45); }
.vw-chips > button[aria-pressed='true'] { background: rgba(220, 189, 116, 0.22); border-color: var(--vw-gold); color: var(--vw-gold-2); }
.vw-set-row.vw-set-wide { grid-template-columns: minmax(0, 1fr) 1.9em; }
.vw-set-wide .vw-set-label { grid-column: 1; grid-row: 1; }
.vw-set-wide .vw-set-ctl { grid-column: 1; grid-row: 2; justify-content: flex-start; padding-top: 0.3em; }
.vw-set-wide .vw-set-reset { grid-column: 2; grid-row: 1; }
.vw-select { max-width: 100%; padding: 0.36em 0.6em; border: 1px solid var(--vw-line-2); border-radius: 0.2em; background: #171c32; }
.vw-select:focus { border-color: var(--vw-gold); }
.vw-restart { color: var(--vw-gold); }

/* places */
.vw-place-group h3 { margin: 1.3em 0 0.2em; font: 400 1.12em/1.3 var(--vw-serif); color: var(--vw-gold-2); }
.vw-place-group h3 span { margin-left: 0.6em; font: 400 0.72em var(--vw-sans); color: var(--vw-ink-3); }
.vw-places { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(21em, 100%), 1fr)); gap: 0 1.6em; align-items: start; }
.vw-place { min-width: 0; border-bottom: 1px solid rgba(244, 240, 230, 0.07); }
.vw-place-row { display: flex; align-items: stretch; }
.vw-place-go { flex: 1; min-width: 0; display: block; padding: 0.6em 0.5em 0.6em 0; border: 0; background: none; text-align: left; }
.vw-place-go:hover .vw-place-name { color: var(--vw-gold-2); }
.vw-place-top { display: flex; align-items: baseline; gap: 0.8em; }
.vw-place-name { flex: 1; min-width: 0; font: 400 1.08em/1.3 var(--vw-serif); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; transition: color 0.12s; }
.vw-place-dist { flex: none; font-size: 0.8em; color: var(--vw-ink-3); }
.vw-place-meta { font-size: 0.8em; color: var(--vw-gold); opacity: 0.9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-place-line { font-size: 0.84em; color: var(--vw-ink-2); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-place-more { flex: none; align-self: center; padding: 0.5em; border: 0; background: none; color: var(--vw-ink-3); line-height: 0; }
.vw-place-more:hover, .vw-place-more[aria-expanded='true'] { color: var(--vw-gold-2); }
.vw-place-detail { padding: 0 0 0.9em; user-select: text; -webkit-user-select: text; }
.vw-place-detail p { margin: 0.5em 0 0; font: 400 0.98em/1.55 var(--vw-serif); color: rgba(244, 240, 230, 0.9); }

/* map */
.vw-map { position: relative; flex: 1; min-height: 0; margin: 0 1.5em 1.5em; border: 1px solid var(--vw-line); background: #4a6373; overflow: hidden; touch-action: none; cursor: grab; }
.vw-map.vw-drag { cursor: grabbing; }
.vw-map canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
.vw-map-tools { position: absolute; right: 0.7em; top: 0.7em; display: flex; flex-direction: column; gap: 0.35em; }
.vw-map-tools .vw-btn { background: rgba(16, 20, 36, 0.86); }
.vw-map-tools .vw-btn:hover { background: rgba(38, 46, 78, 0.95); }
.vw-map-note { position: absolute; left: 0; bottom: 0; padding: 0.25em 0.7em; background: rgba(16, 20, 36, 0.7); font-size: 0.7em; color: rgba(255, 255, 255, 0.85); pointer-events: none; }
.vw-map-scale { position: absolute; right: 0.7em; bottom: 0.6em; padding: 0.2em 0.5em 0.35em; border-radius: 0.2em; background: rgba(16, 20, 36, 0.7); font-size: 0.72em; color: #fff; text-align: center; pointer-events: none; }
.vw-map-scale i { display: block; height: 0.35em; margin-top: 0.15em; border: 1px solid #fff; border-top: 0; box-shadow: 0 1px 1px rgba(0, 0, 0, 0.5); }
.vw-map-status { position: absolute; left: 50%; top: 0.8em; transform: translateX(-50%); padding: 0.3em 0.8em; background: rgba(16, 20, 36, 0.8); border-radius: 0.2em; font-size: 0.8em; color: var(--vw-ink-2); pointer-events: none; }
.vw-map-pin {
  position: absolute;
  transform: translate(-50%, calc(-100% - 0.9em));
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  min-width: 13em;
  max-width: 19em;
  padding: 0.7em 0.8em 0.75em;
  border: 1px solid var(--vw-line-2);
  border-top: 2px solid var(--vw-gold);
  border-radius: 0.2em;
  background: rgba(19, 24, 42, 0.96);
  box-shadow: 0 6px 22px rgba(0, 0, 0, 0.5);
  cursor: default;
}
.vw-map-pin::after { content: ''; position: absolute; left: 50%; bottom: -0.45em; width: 0.8em; height: 0.8em; margin-left: -0.4em; background: rgba(19, 24, 42, 0.96); border-right: 1px solid var(--vw-line-2); border-bottom: 1px solid var(--vw-line-2); transform: rotate(45deg); }
.vw-map-pin.vw-below::after { bottom: auto; top: -0.45em; border: 0; border-left: 1px solid var(--vw-line-2); border-top: 2px solid var(--vw-gold); }
.vw-map-pin b { font: 400 1.08em/1.25 var(--vw-serif); }
.vw-map-pin small { color: var(--vw-ink-3); font-size: 0.8em; }
.vw-map-pin .vw-btn { font-size: 0.9em; padding: 0.4em 0.7em; justify-content: flex-start; }
.vw-map-dot { position: absolute; width: 0.7em; height: 0.7em; margin: -0.35em 0 0 -0.35em; border: 2px solid #fff; border-radius: 50%; background: var(--vw-red); box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.5); pointer-events: none; }

.vw-map-hint { color: var(--vw-ink-3); font-size: 0.86em; }
.vw-map-route { position: absolute; left: 50%; bottom: 2.6em; transform: translateX(-50%); display: flex; align-items: center; gap: 0.6em; max-width: calc(100% - 1.4em); padding: 0.55em 0.7em; border: 1px solid var(--vw-line-2); border-radius: 0.2em; background: rgba(19, 24, 42, 0.94); cursor: default; }
.vw-map-route > span { min-width: 0; margin-right: 0.5em; }
.vw-map-route b { display: block; font: 400 1.04em/1.25 var(--vw-serif); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.vw-map-route small { color: var(--vw-ink-2); font-size: 0.8em; white-space: nowrap; }
.vw-map-route .vw-btn { flex: none; font-size: 0.9em; padding: 0.4em 0.7em; }
.vw-find { z-index: 5; }
.vw-find-list { position: absolute; top: calc(100% + 0.3em); right: 0; width: max(100%, 21em); max-width: calc(100vw - 2em); max-height: min(24em, 55vh); overflow: auto; border: 1px solid var(--vw-line-2); border-radius: 0.2em; background: #171c32; box-shadow: 0 6px 22px rgba(0, 0, 0, 0.5); }
.vw-find-list button { display: flex; align-items: center; gap: 0.7em; width: 100%; padding: 0.5em 0.8em; border: 0; background: none; color: var(--vw-ink); text-align: left; }
.vw-find-list button .vw-icon { position: static; flex: none; color: var(--vw-gold); }
.vw-find-list button[aria-selected='true'] { background: rgba(220, 189, 116, 0.16); }
.vw-find-list small { display: block; font-size: 0.8em; color: var(--vw-ink-3); }
.vw-find-list p { margin: 0; padding: 0.7em 0.9em; font-size: 0.9em; color: var(--vw-ink-2); }
/* the way on foot (src/world/guide.js) */
.vw-guide { display: flex; align-items: center; gap: 0.5em; max-width: min(34em, 94vw); font-size: 0.92em; }
.vw-guide .vw-icon { flex: none; color: var(--vw-gold); }
.vw-guide b { font-weight: 400; min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.vw-guide > span { color: var(--vw-ink-2); }
.vw-guide-x { pointer-events: auto; display: flex; align-items: center; gap: 0.3em; margin: -0.28em -0.7em -0.28em 0; padding: 0.4em 0.6em; border: 0; background: none; color: var(--vw-ink-2); }
.vw-guide-x .vw-icon { color: inherit; }
.vw-guide-x:hover { color: var(--vw-ink); }
.vw-ui.vw-touch .vw-guide-x { padding: 0.7em 0.8em; }
.vw-ui.vw-touch .vw-guide-x .vw-kbd { display: none; }

/* time and weather */
.vw-time-hero { display: flex; align-items: center; gap: 1.6em; flex-wrap: wrap; padding: 0.3em 0 0.4em; }
.vw-time-now { font: 400 3.3em/1 var(--vw-serif); letter-spacing: 0.02em; min-width: 2.9em; }
.vw-time-info { display: flex; flex-direction: column; gap: 0.15em; color: var(--vw-ink-2); font-size: 0.9em; }
.vw-time-info b { font-weight: 400; color: var(--vw-ink); }
.vw-dial { position: relative; padding: 1.5em 0 0.2em; }
.vw-dial canvas { display: block; width: 100%; height: 2.6em; border-radius: 0.15em; }
.vw-dial .vw-range { position: absolute; left: 0; right: 0; top: 1.5em; width: 100%; height: 2.6em; }
.vw-dial .vw-range::-webkit-slider-runnable-track { height: 2.6em; background: transparent; }
.vw-dial .vw-range::-moz-range-track { height: 2.6em; background: transparent; }
.vw-dial .vw-range::-moz-range-progress { background: transparent; }
.vw-dial .vw-range::-webkit-slider-thumb { width: 3px; height: 3.5em; margin-top: -0.45em; border: 0; border-radius: 1px; background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6); }
.vw-dial .vw-range::-moz-range-thumb { width: 3px; height: 3.5em; border: 0; border-radius: 1px; background: #fff; box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.6); }
.vw-dial-ticks { display: flex; justify-content: space-between; font-size: 0.72em; color: var(--vw-ink-3); padding-top: 0.3em; }
.vw-quick { display: flex; flex-wrap: wrap; gap: 0.45em; padding: 0.7em 0 0.3em; }
.vw-quick .vw-btn { font-size: 0.88em; padding: 0.36em 0.8em; }
.vw-time h3 { margin: 1.5em 0 0.2em; font: 400 1.12em/1.3 var(--vw-serif); color: var(--vw-gold-2); }
.vw-time-absent { color: var(--vw-ink-3); font-size: 0.88em; padding: 0.5em 0; }
.vw-time-weather { color: var(--vw-ink); }
.vw-forecast { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.3em 1.2em; padding: 0.7em 0 0.2em; font-size: 0.88em; color: var(--vw-ink-2); }
.vw-forecast > span { color: var(--vw-ink-3); }
.vw-forecast > b { font-weight: 400; }
.vw-time-note { margin: 0.5em 0 0; font-size: 0.82em; color: var(--vw-ink-3); }

/* help */
.vw-help { display: grid; grid-template-columns: repeat(auto-fit, minmax(17em, 1fr)); gap: 0.4em 2.4em; }
.vw-help h3 { margin: 1em 0 0.4em; font: 400 1.12em/1.3 var(--vw-serif); color: var(--vw-gold-2); }
.vw-help-row { display: flex; align-items: center; justify-content: space-between; gap: 1em; padding: 0.36em 0; border-bottom: 1px solid rgba(244, 240, 230, 0.07); }
.vw-help-row > span:first-child { color: var(--vw-ink-2); }
.vw-help-keys { display: flex; gap: 0.3em; flex-wrap: wrap; justify-content: flex-end; }
.vw-help-keys i { font-style: normal; color: var(--vw-ink-2); font-size: 0.9em; }
.vw-about { margin: 1.6em 0 0; padding-top: 1em; border-top: 1px solid var(--vw-line); font-size: 0.84em; line-height: 1.6; color: var(--vw-ink-3); }

/* ------------------------------------------------------------------------------------------ photo mode */
.vw-photo { position: absolute; left: 50%; bottom: 1.2em; transform: translateX(-50%); display: flex; align-items: center; gap: 0.9em; padding: 0.45em 0.6em 0.45em 1em; border: 1px solid var(--vw-line); border-radius: 0.2em; background: rgba(16, 20, 36, 0.82); pointer-events: auto; transition: opacity 0.6s; z-index: 25; white-space: nowrap; }
.vw-photo.vw-idle { opacity: 0; }
.vw-photo small { color: var(--vw-ink-2); }
.vw-flash { position: absolute; inset: 0; background: #fff; opacity: 0; pointer-events: none; z-index: 70; }
.vw-flash.vw-go { animation: vw-flash 0.35s ease-out; }
@keyframes vw-flash { from { opacity: 0.6; } to { opacity: 0; } }
.vw-viewer { position: absolute; inset: 0; z-index: 80; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.8em; padding: 1.5em; background: rgba(8, 10, 18, 0.92); pointer-events: auto; }
.vw-viewer img { max-width: 100%; max-height: calc(100% - 5em); border: 1px solid var(--vw-line-2); user-select: auto; -webkit-user-select: auto; -webkit-touch-callout: default; }
.vw-viewer p { margin: 0; font-size: 0.86em; color: var(--vw-ink-2); text-align: center; }
.vw-ui.vw-in-photo .vw-card { display: none; }
.vw-ui.vw-in-photo .vw-toasts { bottom: 5.4em; }

/* --------------------------------------------------------------------------------- small screens, touch */
@media (max-width: 760px), (max-height: 520px) {
  .vw-ui { font-size: calc(14px * var(--vw-scale, 1)); }
  .vw-menu { padding: 0; }
  .vw-menu-win { width: 100%; height: 100%; flex-direction: column; border: 0; border-radius: 0; }
  .vw-menu-side { width: auto; flex-direction: row; align-items: center; padding: 0 3.2em 0 0; border-right: 0; border-bottom: 1px solid var(--vw-line); }
  .vw-menu-city, .vw-menu-foot, .vw-tab kbd { display: none; }
  .vw-tabs { flex-direction: row; overflow-x: auto; scrollbar-width: none; }
  .vw-tabs::-webkit-scrollbar { display: none; }
  .vw-tab { flex-direction: column; gap: 0.2em; padding: 0.55em 0.95em 0.45em; border-left: 0; border-bottom: 2px solid transparent; font-size: 0.78em; }
  .vw-tab[aria-selected='true'] { border-left-color: transparent; border-bottom-color: var(--vw-gold); }
  .vw-menu-close { top: 0.45em; right: 0.45em; }
  .vw-panel-head { padding: 0.8em 1em 0.6em; }
  .vw-panel-head h2 { font-size: 1.3em; }
  .vw-panel-body { padding: 0 1em 1.2em; }
  .vw-map { margin: 0; border-width: 1px 0 0; }
  .vw-set-row { grid-template-columns: minmax(0, 1fr) 1.9em; }
  .vw-set-label { grid-column: 1 / 3; }
  .vw-set-ctl { justify-content: flex-start; }
  .vw-places { grid-template-columns: minmax(0, 1fr); }
  .vw-keys { grid-template-columns: repeat(2, auto); }
  .vw-card { top: auto; bottom: 0; left: 0; right: 0; width: auto; max-height: 62%; border-radius: 0; border-left: 0; border-right: 0; animation-name: vw-card-up; }
  .vw-compass { width: 14em; }
  .vw-search input { width: 11em; }
  .vw-map-hint { display: none; }
  .vw-find { flex: 1; }
  .vw-find input { width: 100%; font-size: 16px; }
  .vw-start-go { min-width: 12em; }
}
@keyframes vw-card-up { from { opacity: 0; transform: translateY(1em); } to { opacity: 1; transform: none; } }
@media (max-height: 520px) {
  .vw-start-inner { gap: 0.6em; }
  .vw-start-title { font-size: 2.2em; }
  .vw-keys { display: none; }
}
/* Fingers: the bottom corners belong to the touch controls of the player system. */
.vw-ui.vw-touch .vw-slot-br { bottom: auto; top: 7.6em; flex-direction: column; }
.vw-ui.vw-touch .vw-slot-bl { bottom: auto; top: 5.1em; flex-direction: column; }
.vw-ui.vw-touch .vw-minimap { --vw-mm: 7.6em; }
.vw-ui.vw-touch .vw-keys { display: none; }
/* A narrow screen: the compass gets a row of its own under the street plate and the clock. */
@media (max-width: 560px) {
  .vw-slot-tc { top: 5em; }
  .vw-compass { width: 9em; }
  .vw-plate-wrap { max-width: 58vw; min-width: 0; }
  .vw-plate-name { white-space: normal; }
  .vw-start-over { font-size: 0.7em; letter-spacing: 0.2em; padding-left: 0.2em; }
  .vw-flight { flex-direction: column; gap: 0; }
  .vw-ui.vw-touch .vw-guide { margin-top: 6.7em; } /* under the mini-map */
  .vw-ui.vw-touch .vw-toasts { bottom: 13.5em; width: 92vw; } /* above the stick and the buttons */
  .vw-ui.vw-touch .vw-slot-bl { top: 8.7em; left: 50%; transform: translateX(-50%); align-items: center; }
}
@media (prefers-reduced-motion: reduce) {
  .vw-ui *, .vw-ui { animation: none !important; transition: none !important; }
}
`;

/** Inject the style sheet once. */
export function installStyles() {
  if (typeof document === 'undefined') return;
  let el = document.getElementById(STYLE_ID);
  if (!el) {
    el = document.createElement('style');
    el.id = STYLE_ID;
    document.head.appendChild(el);
  }
  if (el.textContent !== CSS) el.textContent = CSS;
}
