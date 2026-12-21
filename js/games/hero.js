// «Покажи героя»: показывающий видит карточку и изображает героя в камеру,
// угадывающий выбирает одну из 6 карточек.
import { HEROES } from '../heroes.js';

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newRound(shower, round = 0, prevCard = -1) {
  let card;
  do card = (Math.random() * HEROES.length) | 0; while (card === prevCard && HEROES.length > 1);
  const others = shuffle(HEROES.map((_, i) => i).filter((i) => i !== card)).slice(0, 5);
  return { shower, card, options: shuffle([card, ...others]), wrong: null, solved: false, round: round + 1 };
}

function heroCard(h, hero, big = false) {
  return h('div', { class: 'hero-card' + (big ? ' big' : ''), style: `--c:${hero.color}` },
    h('span', { class: 'hero-icon' }, hero.icon),
    h('span', { class: 'hero-name' }, hero.name));
}

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/hero';
  let state = null;
  let first = true;
  let lastRound = null;
  let lastSolved = false;

  function render(s) {
    const showing = s.shower === me;
    const hero = HEROES[s.card];
    const guesser = s.shower === 'kid' ? 'host' : 'kid';
    const header = h('div', { class: 'turn', style: `--c:${PLAYERS[s.shower].color}` },
      showing ? '🙈 Покажи этого героя!' : `🤔 Угадай, кого показывает ${PLAYERS[s.shower].icon}`);
    const body = [];
    if (showing) {
      body.push(heroCard(h, hero, true));
      if (s.solved) body.push(h('div', { class: 'result ok' }, `✅ ${PLAYERS[guesser].icon} угадал!`));
      else if (s.wrong?.length) body.push(h('div', { class: 'result' }, `${PLAYERS[guesser].icon} пока не угадал, покажи ещё!`));
    } else {
      body.push(h('div', { class: 'hero-grid' }, s.options.map((idx) => {
        const card = heroCard(h, HEROES[idx]);
        const btn = h('button', { class: 'hero-btn', onclick: () => guess(idx) }, card);
        if (s.wrong?.includes(idx)) btn.classList.add('wrong');
        if (s.solved && idx === s.card) btn.classList.add('right');
        return btn;
      })));
    }
    const actions = h('div', { class: 'row' },
      h('button', { class: 'big-btn', onclick: next }, s.solved ? '➡️ Следующий' : '⏭️ Другой герой'),
      h('button', { class: 'big-btn ghost', onclick: swap, title: 'Поменяться' }, `🔄 ${PLAYERS[guesser].icon} показывает`),
    );
    el.replaceChildren(header, ...body, actions);
  }

  function guess(idx) {
    if (!state || state.solved || state.wrong?.includes(idx)) return;
    if (idx === state.card) {
      db.set(path, { ...state, solved: true });
      addStar(1);
    } else {
      sound('wrong');
      db.set(path, { ...state, wrong: [...(state.wrong || []), idx] });
    }
  }
  function next() { sound('tap'); db.set(path, newRound(state.shower, state.round, state.card)); }
  function swap() { sound('tap'); db.set(path, newRound(state.shower === 'kid' ? 'host' : 'kid', state.round, state.card)); }

  const unsub = db.onValue(path, (s) => {
    if (!s || s.card == null || !HEROES[s.card] || !['host', 'kid'].includes(s.shower)) { initLater(path, (v) => v && v.card != null && HEROES[v.card] && ['host', 'kid'].includes(v.shower), () => newRound('kid')); return; }
    state = s;
    render(s);
    if (!first && s.round !== lastRound) {
      sound('pop');
    }
    if (!first && s.solved && !lastSolved) {
      sound('win'); confetti();
    }
    first = false;
    lastRound = s.round;
    lastSolved = s.solved;
  });
  return unsub;
}
