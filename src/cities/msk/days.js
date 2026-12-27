/**
 * Quick dates of the time panel (docs/style-msk/life.md §9.1, §9.5, §12). Only what there is to see now: no fireworks at New Year
 * and on City Day (none since 2022); 9 May comes with its salute. Shape: docs/design/scale.md §4.
 */
export default Object.freeze([
  { label: 'Лето', text: '22 июня: самый длинный день, закат в начале десятого', month: 6, day: 22 },
  { label: 'Новый год', text: '31 декабря, 23:50: в полночь бьют куранты Спасской башни', month: 12, day: 31, hour: 23 + 50 / 60 },
  { label: 'Снежная зима', text: '15 февраля: снег глубже всего', month: 2, day: 15 },
  { label: 'Зимнее солнцестояние', text: '21 декабря: светло всего семь часов', month: 12, day: 21 },
  { label: 'Весна', text: '10 мая: первая листва', month: 5, day: 10 },
  { label: 'Золотая осень', text: '5 октября', month: 10, day: 5 },
]);
