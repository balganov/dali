// «Найди пару»: общая игра на память. Карточки лежат рубашкой вверх, игроки по очереди
// открывают по две. Ходят строго по очереди. Проиграть нельзя:
// вы одна команда, и в конце видно, за сколько ходов справились вместе.
import { HEROES } from '../heroes.js';
import { celebrate, warmPhotos } from '../photos.js';
import { ANIMALS } from '../animals.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DECKS = {
  hero: { icon: '🦸', list: HEROES.map((x) => ({ id: 'h:' + x.id, img: x.img, name: x.name })) },
  animal: { icon: '🦁', list: ANIMALS.map((x) => ({ id: 'a:' + x.id, img: x.img, name: x.name })) },
};
const ALL = [...DECKS.hero.list, ...DECKS.animal.list];
const byId = (id) => ALL.find((c) => c.id === id);
const SIZES = [6, 10, 18]; // поля на 12, 20 и 36 карточек
const COLS = { 6: 4, 10: 5, 18: 6 };

function fresh(deck = 'animal', pairs = 6, prev) {
  const picks = shuffle([...DECKS[deck].list]).slice(0, pairs).map((c) => c.id);
  const cards = shuffle([...picks, ...picks]);
  return { deck, pairs, cards, done: '0'.repeat(cards.length), flip: '', turn: prev?.turn === 'kid' ? 'host' : 'kid', moves: 0, won: false, round: (prev?.round || 0) + 1 };
}
const valid = (s) => s && SIZES.includes(s.pairs) && Array.isArray(s.cards) && s.cards.every(byId) && typeof s.done === 'string' && s.done.length === s.cards.length;

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar, onAvatars, isHost } = ctx;
  // картинки загружаем заранее, чтобы открытая карточка не была пустой
  const cache = ALL.map((c) => { const im = new Image(); im.src = c.img; return im; });
  const path = base + '/hero/pair'; // новые игры хранятся в разделе hero, правила базы менять не нужно
  let state = null;
  let first = true;
  let resolving = null;

  const flips = (s) => (s.flip === '' || s.flip == null ? [] : String(s.flip).split(',').map(Number));

  function play(i) {
    const s = state;
    if (!s || s.won) return;
    if (s.turn !== me) { sound('fail'); return; }
    const f = flips(s);
    if (s.done[i] === '1' || f.includes(i) || f.length >= 2) return;
    sound('pop');
    if (!f.length) { db.set(path + '/flip', String(i)); return; }
    const [a] = f;
    const moves = (s.moves || 0) + 1;
    if (s.cards[a] === s.cards[i]) {
      const done = s.done.split('');
      done[a] = done[i] = '1';
      const won = !done.includes('0');
      // ходим строго по очереди, даже если пара найдена
      db.update(path, { flip: '', done: done.join(''), moves, won, turn: s.turn === 'kid' ? 'host' : 'kid' });
      if (won) addStar(s.pairs >= 18 ? 3 : 2, s.pairs >= 18 ? 'pair36' : null);
    } else {
      // не пара: показываем обе карточки чуть больше секунды, потом ход переходит
      const flip = `${a},${i}`;
      db.update(path, { flip, moves });
      clearTimeout(resolving);
      resolving = setTimeout(() => {
        db.transaction(path, (cur) => (cur && cur.flip === flip ? { ...cur, flip: '', turn: cur.turn === 'kid' ? 'host' : 'kid' } : cur));
      }, 1300);
    }
  }

  // какие карточки уже показаны открытыми: переворот проигрываем только у только что открытых,
  // иначе при каждом ходе «прыгает» всё поле
  let shownOpen = new Set(), shownRound = null;
  function render(s) {
    const f = flips(s);
    if (shownRound !== s.round) { shownOpen = new Set(); shownRound = s.round; }
    const mine = s.turn === me;
    const found = s.done.split('').filter((x) => x === '1').length / 2;
    const header = s.won
      ? h('div', { class: 'turn', style: '--c:#1b9e3e' }, `🎉 Все пары найдены за ${s.moves} ходов!`)
      : h('div', { class: 'turn' + (mine ? ' pulse' : ''), style: `--c:${PLAYERS[s.turn].color}` },
        mine ? '👆 Твой ход: открой две карточки' : `${PLAYERS[s.turn].icon} ищет пару…`);
    const cols = COLS[s.pairs] || 6;
    const grid = h('div', { class: 'pair-grid', style: `--cols:${cols};--rows:${Math.ceil(s.cards.length / cols)}` },
      s.cards.map((id, i) => {
        const open = s.done[i] === '1' || f.includes(i);
        const card = byId(id);
        const justOpened = open && !shownOpen.has(i);
        const cls = 'pair-card' + (open ? ' open' : '') + (justOpened ? ' flip' : '') + (s.done[i] === '1' ? ' done' : '') + (f.length === 2 && f.includes(i) && s.done[i] !== '1' ? ' miss' : '');
        return h('button', { class: cls, onclick: () => play(i), title: open ? card.name : '' },
          open ? h('img', { src: card.img, alt: '', draggable: 'false' }) : h('span', { class: 'pair-back' }, '❓'));
      }));
    const info = h('div', { class: 'pair-info' }, `✅ ${found} из ${s.pairs}   👣 ${s.moves || 0}`);
    // колоду, размер поля и «Заново» выбирает взрослый
    const opts = !isHost ? null : h('div', { class: 'row modes' },
      Object.entries(DECKS).map(([k, d]) => h('button', { class: 'small-btn' + (k === s.deck ? ' go' : ''), title: k === 'hero' ? 'Герои' : 'Животные', onclick: () => { sound('tap'); db.set(path, fresh(k, s.pairs, s)); } }, d.icon)),
      SIZES.map((n) => h('button', { class: 'small-btn' + (n === s.pairs ? ' go' : ''), onclick: () => { sound('tap'); db.set(path, fresh(s.deck, n, s)); } }, `${n * 2} 🃏`)),
      h('button', { class: 'small-btn', onclick: () => { sound('tap'); db.set(path, fresh(s.deck, s.pairs, s)); } }, '🔄 Заново'));
    shownOpen = new Set(s.cards.map((_, i) => i).filter((i) => s.done[i] === '1' || f.includes(i)));
    el.replaceChildren(header, grid, h('div', { class: 'pair-foot' }, info, opts));
  }

  let wasWon = false;
  warmPhotos(ctx);
  let lastFlip = '';
  let lastPairs = 0;
  const unsub = db.onValue(path, (s) => {
    if (!valid(s)) { initLater(path, valid, (v) => fresh(DECKS[v?.deck] ? v.deck : 'animal', SIZES.includes(v?.pairs) ? v.pairs : 6, v)); return; }
    if (!first) {
      const f = flips(s);
      const pairsNow = s.done.split('').filter((x) => x === '1').length;
      if (s.won && !wasWon) { if (s.pairs >= 18) celebrate(ctx, 'pair-won-' + s.round); else { sound('yay', 'pair-won-' + s.round); confetti(); } }
      else if (pairsNow > lastPairs) sound('yay', `pair-${s.round}-${pairsNow}`); // нашли пару: один и тот же звук у обоих
      else if (f.length === 2 && s.flip !== lastFlip && s.turn !== me) sound('pop');
      else if (f.length === 1 && s.flip !== lastFlip && s.turn !== me) sound('pop');
    }
    // если игрок, открывший неверную пару, ушёл, через 3 секунды её закроет второй
    if (flips(s).length === 2 && s.turn !== me) {
      const flip = s.flip;
      clearTimeout(resolving);
      resolving = setTimeout(() => db.transaction(path, (cur) => (cur && cur.flip === flip ? { ...cur, flip: '', turn: cur.turn === 'kid' ? 'host' : 'kid' } : cur)), 3000);
    }
    wasWon = s.won; lastFlip = s.flip; lastPairs = s.done.split('').filter((x) => x === '1').length;
    state = s;
    first = false;
    render(s);
  });
  const offAv = onAvatars(() => state && render(state));
  return () => { unsub(); offAv(); clearTimeout(resolving); cache.length = 0; };
}
