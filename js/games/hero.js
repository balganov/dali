// «Покажи героя»: колода из js/heroes.js + свои герои, которых загружает взрослый.
import { HEROES } from '../heroes.js';
import { mountShow } from './show.js';

export const mount = (el, ctx) => mountShow(el, ctx, {
  deck: HEROES, key: 'h', custom: 'heroes',
  t: { show: '🙈 Покажи этого героя!', other: '⏭️ Другой герой', add: '➕ Свой герой', name: 'Имя героя',
    addText: 'Загрузите картинку героя и напишите имя. Герой появится в колоде этой комнаты.' },
});
