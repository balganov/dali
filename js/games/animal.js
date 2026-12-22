// «Покажи животное»: та же игра, что «Покажи героя», но с колодой животных из js/animals.js.
import { ANIMALS } from '../animals.js';
import { mountShow } from './show.js';

export const mount = (el, ctx) => mountShow(el, ctx, {
  deck: ANIMALS, key: 'a', custom: null,
  t: { show: '🙈 Покажи это животное!', other: '⏭️ Другое животное' },
});
