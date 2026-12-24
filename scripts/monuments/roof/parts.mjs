/** What the roof sculpture consists of: name of the baked file: { work: folder of the model, group: module here, part, title, levels, head: share of the triangles in a head }. */
const WP = 'Зимний дворец, фигуры на балюстраде (выколотная медь, 1892–1902)', fig = { near: 1000, lite: 560, mid: 175, far: 18 }, seat = { near: 1200, lite: 820, mid: 235, far: 24 };
const winter = (part, title, levels = fig, head = 0.17) => ({ work: 'winter-palace', group: 'winter', part, title: `${WP}: ${title}`, levels, head });
const IS = 'Исаакиевский собор (И. Витали, 1841–1846)';
const isaac = (part, title, near, head = 0.12, more = {}) => ({ work: 'isaac', group: 'isaac', part, title: `${IS}: ${title}`, levels: { near, lite: Math.round(near * 0.55), mid: Math.round(near * 0.15), far: Math.max(12, Math.round(near * 0.014)) }, head, ...more });
const relief = (part, title) => ({ work: 'isaac', group: 'pediments', part, title: `Исаакиевский собор, горельеф фронтона: ${title}`, levels: { near: 12000, lite: 6800, mid: 1300, far: 130 }, head: 0.0085, cell: 0.05 });
const tower = (part, title, near, head, more = {}) => ({ work: 'admiralty', group: 'admiralty', part, title: `Башня Адмиралтейства: ${title}`, levels: { near, lite: Math.round(near * 0.56), mid: Math.round(near * 0.16), far: Math.max(12, Math.round(near * 0.014)) }, head, cell: 0.024, ...more });
export const PARTS = {
  'roof-youth': winter('youth', 'юноша с плодами'), 'roof-goddess': winter('goddess', 'богиня в плаще'), 'roof-mars': winter('mars', 'воин со щитом'), 'roof-minerva': winter('minerva', 'Минерва с копьём'),
  'roof-sage': winter('sage', 'старец со свитком'), 'roof-flora': winter('flora', 'девушка с цветами'), 'roof-hunter': winter('hunter', 'юноша с копьём'),
  'roof-leana': winter('leana', 'сидящая на склоне фронтона', seat, 0.14), 'roof-leano': winter('leano', 'бородатый муж на склоне фронтона', seat, 0.14), 'roof-crown': winter('crown', 'императорская корона над часами', { near: 700, lite: 400, mid: 150, far: 20 }, 0),
  'roof-shield': winter('shield', 'золочёный картуш фронтона', { near: 850, lite: 560, mid: 165, far: 16 }, 0), 'roof-arms': winter('arms', 'картуш с трофеями в большом фронтоне', { near: 1900, lite: 1100, mid: 370, far: 30 }, 0),
  'roof-vase': winter('vase', 'ваза с головой в венце из листьев и гирляндой', { near: 800, lite: 440, mid: 130, far: 16 }, 0), 'roof-trophy': winter('trophy', 'арматура с двумя путти на углах ризалитов', { near: 1350, lite: 1000, mid: 235, far: 26 }, 0),
  'isaac-lamp': isaac('lamp', 'коленопреклонённые ангелы у светильника на углу аттика', 4200, 0.06, { cell: 0.034 }),
  'isaac-matthew': isaac('matthew', 'евангелист Матфей с ангелом', 2600, 0.09), 'isaac-john': isaac('john', 'евангелист Иоанн с орлом', 2200), 'isaac-mark': isaac('mark', 'евангелист Марк со львом', 2200), 'isaac-luke': isaac('luke', 'евангелист Лука с тельцом', 2200),
  'isaac-peter': isaac('peter', 'апостол Пётр с ключами', 1200, 0.15), 'isaac-paul': isaac('paul', 'апостол Павел с мечом', 1200, 0.15), 'isaac-andrew': isaac('andrew', 'апостол Андрей с крестом', 1200, 0.15), 'isaac-elder': isaac('elder', 'апостол с книгой', 1200, 0.15),
  'isaac-watch': isaac('watch', 'ангел балюстрады с молитвенно сложенными руками', 700, 0.16), 'isaac-guard': isaac('guard', 'ангел балюстрады с трубой', 700, 0.16),
  'isaac-passion': isaac('passion', 'ангел аттика с терновым венцом и пальмовой ветвью', 1700, 0.13), 'isaac-gospel': isaac('gospel', 'ангел аттика с книгой', 1700, 0.13),
  'isaac-south': relief('south', '«Поклонение волхвов» (И. Витали), южный'), 'isaac-west': relief('west', '«Исаакий Далматский благословляет императора Феодосия» (И. Витали), западный'),
  'isaac-north': relief('north', '«Воскресение Христово» (Ф. Лемер), северный'), 'isaac-east': relief('east', '«Исаакий Далматский останавливает императора Валента» (Ф. Лемер), восточный'),
  'tower-pyrrhus': tower('pyrrhus', 'воин на углу куба, рука на щите (Ф. Щедрин)', 3400, 0.16), 'tower-ajax': tower('ajax', 'воин на углу куба с копьём (Ф. Щедрин)', 3400, 0.16),
  'tower-water': tower('water', 'статуя над колоннадой: Вода', 800, 0.15), 'tower-bacchus': tower('bacchus', 'статуя над колоннадой: Осень', 800, 0.15), 'tower-fire': tower('fire', 'статуя над колоннадой: Огонь', 800, 0.13),
  'tower-winter': tower('winter', 'статуя над колоннадой: Зима', 800, 0.15), 'tower-isis': tower('isis', 'статуя над колоннадой: Изида', 800, 0.13),
  'tower-glory': tower('glory', 'две летящие Славы со скрещёнными знамёнами над аркой (И. Теребенёв)', 7600, 0.045, { cell: 0.02 }), 'tower-fleet': tower('fleet', 'горельеф «Заведение флота в России» (И. Теребенёв)', 13500, 0.0075, { cell: 0.016 }),
  ...Object.fromEntries([['painter', 'молодой живописец в плаще'], ['master', 'старый мастер в берете с книгой'], ['sculptor', 'ваятель древности с молотом и бюстом']].map(([part, title]) => [`artist-${part}`, { work: 'atlantes', group: 'hermitage', part, title: `Новый Эрмитаж, статуи художников на стенах (цинк, 1840-е): ${title}`, levels: { near: 1500, lite: 820, mid: 190, far: 16 }, head: 0.17, cell: 0.016 }])),
  'exchange-neptune': { work: 'exchange', group: 'exchange', part: 'neptune', title: 'Биржа, восточный аттик: Нептун с двумя реками', levels: { near: 11000, lite: 6200, mid: 1700, far: 150 }, head: 0.035, cell: 0.036 },
  'exchange-navigation': { work: 'exchange', group: 'exchange', part: 'navigation', title: 'Биржа, западный аттик: Навигация с Меркурием и двумя реками', levels: { near: 9000, lite: 5000, mid: 1500, far: 130 }, head: 0.035, cell: 0.036 },
  'isaac-door': { work: 'isaac', group: 'door', part: 'door', title: 'Исаакиевский собор, бронзовая дверь портика (по типу дверей И. Витали)', levels: { near: 14000, lite: 7500, mid: 600, far: 12 }, head: 0.009, cell: 0.022 },
};
