/**
 * «Прогулки»: the guided walks of the city, what has been walked and visited so far, and the way to forget it.
 * The walks themselves run in `../walks.js`.
 */
import { h, clear } from '../dom.js';
import { fmtClock, fmtDist, fmtNum, NBSP } from '../text.js';
import { fmtMinutes, walkMinutes } from '../walks.js';

export function createWalksPanel(app) {
  const { ctx, info, walks } = app;
  let built = '';
  let open = null; // id of the walk whose stops are unfolded
  let asking = false;

  const list = h('div', { class: 'vw-walks' });
  const total = h('div', { class: 'vw-walk-total' });
  const el = h(
    'section',
    { class: 'vw-panel' },
    h('div', { class: 'vw-panel-head' }, h('h2', null, 'Прогулки')),
    h('div', { class: 'vw-panel-body' }, total, list),
  );
  const button = (label, onclick, kind = '') => h('button', { class: `vw-btn ${kind}`, onclick }, label);

  function setTime(hour, day) {
    const { settings, env, events } = ctx;
    if (day && env.dayOfYear !== day) {
      if (settings.get('sky.day') !== undefined) settings.set('sky.day', day);
      env.dayOfYear = day;
    }
    if (settings.get('sky.time') !== undefined) settings.set('sky.time', hour);
    if (Math.abs(env.time - hour) > 0.05) {
      env.setTime(hour);
      events.emit('env:time', { time: env.time });
    }
    draw();
  }

  function drawTotal() {
    clear(total);
    const t = walks.total;
    const on = ctx.settings.get('walks.memory');
    const nothing = !t.metres && !t.places;
    total.append(
      h(
        'span',
        null,
        'Пройдено: ',
        h('b', null, `${fmtNum(t.metres / 1000, 1)}${NBSP}км`),
        ', мест: ',
        h('b', null, String(t.places)),
        ` из${NBSP}${t.of}`,
        h('small', null, on ? 'Считаются улицы, пройденные пешком впервые, и места, к которым вы подошли. Они отмечены на карте.' : 'Сейчас новое не запоминается.'),
      ),
    );
    if (!on) total.append(button('Запоминать', () => ctx.settings.set('walks.memory', true)));
    if (asking) {
      total.append(
        h('div', { class: 'vw-walk-acts', style: 'margin:0' }, 'Забыть все улицы, места и прогулки?', button('Забыть', () => ((asking = false), walks.forget(), draw())), button('Оставить', () => ((asking = false), draw()), 'vw-btn-primary')),
      );
    } else if (!nothing) total.append(button('Забыть всё', () => ((asking = true), draw()), 'vw-btn-quiet'));
  }

  function card(w) {
    const cur = walks.current;
    const on = !!cur && cur.walk === w;
    const at = on ? cur.next : walks.progress(w.id);
    const away = walks.distance(w);
    const time = fmtMinutes(walkMinutes(w));
    const meta = [`${fmtNum(w.length / 1000, 1)}${NBSP}км`, `около ${time}`, `${w.stops.length}${NBSP}${walks.stopsText(w)}`, walks.isDone(w.id) ? 'пройдена' : ''].filter(Boolean).join(' · ');
    const acts = h('div', { class: 'vw-walk-acts' });
    if (on) {
      acts.append(button('Продолжить', () => app.api.closeMenu(), 'vw-btn-primary'), button('Пропустить остановку', () => (walks.skip(), draw())), button('Прервать', () => (walks.stop(), draw())));
    } else {
      acts.append(button(at ? `Продолжить с${NBSP}${at + 1}-й остановки` : 'Начать', () => walks.start(w.id), 'vw-btn-primary'));
      if (at) acts.append(button('Сначала', () => walks.start(w.id, { again: true })));
      if (away > 150 && away < 3000) acts.append(button(`Дойти пешком · ${fmtDist(away)}`, () => walks.start(w.id, { onFoot: true }), 'vw-btn-quiet'));
    }
    const shown = open === w.id || on;
    if (!on) {
      const more = button(shown ? 'Скрыть остановки' : 'Остановки', () => ((open = shown ? null : w.id), draw()), 'vw-btn-quiet');
      more.setAttribute('aria-expanded', String(shown));
      acts.append(more);
    }
    let when = null;
    if (w.when) {
      const clock = fmtClock(w.when.hour);
      const now = Math.abs(ctx.env.time - w.when.hour) < 1 && (!w.when.day || Math.abs(ctx.env.dayOfYear - w.when.day) < 3);
      when = h('p', null, `Хорошее время — ${w.when.label}. ${w.when.why} `, now ? null : h('button', { class: 'vw-link', onclick: () => setTime(w.when.hour, w.when.day) }, `Поставить ${w.when.date ? `${w.when.date}, ` : ''}${clock}`));
    }
    return h(
      'article',
      { class: `vw-walk${on ? ' vw-on' : ''}` },
      h('h3', null, w.name),
      h('div', { class: 'vw-place-meta' }, meta),
      h('p', null, w.about),
      when,
      shown
        ? h(
            'ol',
            null,
            w.stops.map((s, k) => {
              const p = info.placeById.get(s.place);
              return h('li', { class: on && k === at ? 'vw-next' : walks.memory.places.has(s.place) ? 'vw-been' : '' }, p ? p.name : s.place);
            }),
          )
        : null,
      acts,
    );
  }

  const signature = () => `${walks.version}|${info.version}|${Math.round(ctx.env.time * 2)}|${ctx.env.dayOfYear}`;

  function draw() {
    built = signature();
    // the button that was pressed is made anew: a reader of the page by keyboard stays where he was
    const had = el.contains(document.activeElement) ? [...el.querySelectorAll('button')].indexOf(document.activeElement) : -1;
    drawTotal();
    clear(list);
    for (const w of walks.list) list.appendChild(card(w));
    if (!walks.list.length) list.appendChild(h('div', { class: 'vw-empty' }, 'Для этого города прогулок пока нет.'));
    if (had >= 0) {
      const all = el.querySelectorAll('button');
      if (all[had]) all[had].focus({ preventScroll: true });
    }
  }

  walks.ready.then(() => {
    if (!el.hidden) draw();
  });

  return {
    el,
    onShow() {
      asking = false;
      draw();
    },
    update() {
      if (built !== signature()) draw();
    },
  };
}
