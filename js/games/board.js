// «Сказочные детективы»: настольная игра с кубиком, где вы одна команда.
// Кто-то из сказочного леса что-то натворил. Игроки по очереди бросают кубик и идут по полю:
// выполняют весёлые задания дома, собирают монетки и улики, строят домики. Каждая улика
// вычёркивает одного невиновного. Когда оба дошли до замка, вместе называете виновника.
// Проиграть нельзя: если ошиблись, этот подозреваемый просто вычёркивается.
import { ANIMALS } from '../animals.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const rnd = (n) => (Math.random() * n) | 0;
const animal = (id) => ANIMALS.find((a) => a.id === id);

const CASES = [
  { icon: '🎂', text: 'Кто съел праздничный торт?' },
  { icon: '🔑', text: 'Кто унёс волшебный ключ?' },
  { icon: '🌈', text: 'Кто спрятал радугу?' },
  { icon: '🧦', text: 'Кто утащил все носки?' },
  { icon: '🍯', text: 'Кто съел весь мёд?' },
  { icon: '👑', text: 'Кто взял корону короля?' },
  { icon: '⭐', text: 'Кто достал звезду с неба?' },
  { icon: '🎈', text: 'Кто унёс воздушные шарики?' },
];

// Задания для того, кто попал на клетку 🎯. Взрослый читает, второй игрок жмёт 👍.
const TASKS = [
  ['🔴', 'Найди дома что-нибудь красное'], ['🟢', 'Найди что-нибудь зелёное'], ['🔵', 'Найди что-нибудь синее'],
  ['🟡', 'Найди что-нибудь жёлтое'], ['⚪', 'Найди что-нибудь круглое'], ['🧸', 'Найди что-нибудь мягкое'],
  ['🧦', 'Принеси один носок'], ['📚', 'Покажи свою любимую книжку'], ['🧩', 'Покажи любимую игрушку'],
  ['🐧', 'Покажи, как ходит пингвин'], ['🦁', 'Порычи, как лев'], ['🐸', 'Попрыгай, как лягушка'],
  ['🐱', 'Покажи, как умывается кошка'], ['🐘', 'Покажи слона хоботом-рукой'], ['🦀', 'Пройди боком, как краб'],
  ['😜', 'Скорчи самую смешную рожицу'], ['😂', 'Рассмеши другого игрока'], ['🗿', 'Замри, как статуя, на 5 секунд'],
  ['💪', 'Покажи мускулы, как супергерой'], ['🦘', 'Подпрыгни 5 раз'], ['🦩', 'Постой на одной ноге, пока считаем до 5'],
  ['👏', 'Похлопай в ладоши 10 раз'], ['🔢', 'Посчитай до 10 по-английски'], ['🎵', 'Спой кусочек любимой песни'],
  ['🤫', 'Прошепчи секретное слово'], ['👃', 'Нарисуй носом в воздухе круг'], ['✋', 'Найди что-нибудь меньше ладошки'],
  ['🥄', 'Принеси ложку'], ['🌀', 'Покружись 3 раза'], ['🤖', 'Поговори голосом робота'],
  ['🐒', 'Покажи обезьянку'], ['🦉', 'Поухай, как сова'],
];

// Поле: 35 клеток змейкой. 4 ряда по 8 клеток, между рядами пустая полоса,
// через которую дорожка переходит одной клеткой на краю — ряды не слипаются.
const COLS = 8, LANES = 4, ROWS = LANES * 2 - 1;
const PATH = (() => {
  const out = [];
  for (let l = 0; l < LANES; l++) {
    const r = l * 2;
    for (let k = 0; k < COLS; k++) out.push({ r, c: l % 2 ? COLS - 1 - k : k });
    if (l < LANES - 1) out.push({ r: r + 1, c: l % 2 ? 0 : COLS - 1 });
  }
  return out;
})();
const N = PATH.length;
const CELLS = (() => {
  const pattern = ['task', 'coin', 'clue', 'land', 'task', 'coin', 'land', 'clue', 'task', 'jump', 'land', 'coin', 'clue', 'task', 'land',
    'coin', 'task', 'clue', 'land', 'jump', 'task', 'coin', 'clue', 'land', 'task', 'coin', 'land', 'clue', 'task', 'coin', 'land', 'task', 'clue'];
  return ['start', ...pattern, 'finish'];
})();
const ICON = { start: '🚩', finish: '🏰', task: '🎯', coin: '🪙', clue: '🔎', land: '🌱', jump: '🚀' };
const HOUSE_PRICE = 3;
// Герои-сыщики (картинки прислал Nursultan). Каждый игрок выбирает своего в начале дела.
const DETECTIVES = [
  { id: 'max', name: 'Макс', img: 'img/detectives/max.webp' },
  { id: 'maria', name: 'Марья Ивановна', img: 'img/detectives/maria.webp' },
  { id: 'dobrynya', name: 'Добрыня', img: 'img/detectives/dobrynya.webp' },
];
const det = (id) => DETECTIVES.find((d) => d.id === id);
const SUSPECTS = 6;
// клетка поля -> строка и столбец змейки
const at = (i) => PATH[i];

function fresh(prev) {
  const suspects = shuffle(ANIMALS.map((a) => a.id)).slice(0, SUSPECTS);
  return {
    round: (prev?.round || 0) + 1, kase: rnd(CASES.length), suspects, thief: rnd(SUSPECTS), out: '0'.repeat(SUSPECTS),
    pos: { host: 0, kid: 0 }, turn: 'kid', coins: 0, houses: '', phase: 'pick', heroes: null, roll: 0, rolls: 0, task: -1, msg: '', stars: 0,
  };
}
const valid = (s) => s && Array.isArray(s.suspects) && s.suspects.every(animal) && s.pos && typeof s.out === 'string' && CASES[s.kase];
const housesOf = (s) => (s.houses ? String(s.houses).split(',').map(Number) : []);

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/hero/board';
  let state = null;
  let first = true;
  const shown = { host: null, kid: null }; // позиции фишек на экране (идут по шагам)
  let stepTimer = null;
  let rolling = false;

  const other = (w) => (w === 'kid' ? 'host' : 'kid');
  const heroOf = (w) => det(state?.heroes?.[w]);
  const nameOf = (w) => heroOf(w)?.name || PLAYERS[w].icon;
  function pickHero(id) {
    const s = state;
    if (!s || s.phase !== 'pick') return;
    if (s.heroes?.[other(me)] === id) { sound('wrong'); return; }
    sound('pop');
    db.transaction(path, (cur) => {
      if (!cur || cur.phase !== 'pick' || cur.round !== s.round) return cur;
      const heroes = { ...(cur.heroes || {}), [me]: id };
      if (heroes[other(me)] === id) return cur;
      return heroes.kid && heroes.host ? { ...cur, heroes, phase: 'roll' } : { ...cur, heroes };
    });
  }
  const done = (s, w) => s.pos[w] >= N - 1;
  // чей ход дальше: по очереди, но тот, кто уже в замке, пропускает
  function nextTurn(s) {
    if (done(s, 'kid') && done(s, 'host')) return { phase: 'guess' };
    const o = other(s.turn);
    return { phase: 'roll', turn: done(s, o) ? s.turn : o };
  }
  function crossOne(s) {
    const free = [...s.out].map((x, i) => (x === '0' && i !== s.thief ? i : -1)).filter((i) => i >= 0);
    if (!free.length) return null;
    const i = free[rnd(free.length)];
    const out = s.out.split(''); out[i] = '1';
    return { out: out.join(''), crossed: i };
  }

  function roll() {
    const s = state;
    if (!s || s.phase !== 'roll' || s.turn !== me || rolling) return;
    rolling = true;
    sound('click');
    let k = 0;
    const face = el.querySelector('.dice');
    const spin = setInterval(() => { if (face) face.textContent = '⚀⚁⚂⚃⚄⚅'[rnd(6)]; if (++k > 7) { clearInterval(spin); finish(); } }, 70);
    function finish() {
      rolling = false;
      const v = 1 + rnd(6);
      const who = s.turn;
      let to = Math.min(N - 1, s.pos[who] + v);
      let msg = '';
      const n = { ...s, roll: v, rolls: (s.rolls || 0) + 1, pos: { ...s.pos, [who]: to }, task: -1, crossed: -1 };
      const cell = CELLS[to];
      const icon = nameOf(who);
      if (cell === 'jump') { to = Math.min(N - 1, to + 2); n.pos[who] = to; msg = `🚀 ${icon} пролетает ещё 2 клетки!`; }
      const c2 = CELLS[to];
      if (c2 === 'coin') { n.coins += 2; msg = `🪙 +2 монетки!`; Object.assign(n, nextTurn(n)); }
      else if (c2 === 'clue') {
        const r = crossOne(n);
        if (r) { n.out = r.out; n.crossed = r.crossed; msg = `🔎 Улика! Это точно не ${animal(n.suspects[r.crossed]).name}`; }
        else { n.coins += 1; msg = '🔎 Все улики уже найдены: +1 монетка'; }
        Object.assign(n, nextTurn(n));
      } else if (c2 === 'task') { n.phase = 'task'; n.task = rnd(TASKS.length); msg = ''; }
      else if (c2 === 'land') {
        if (housesOf(n).includes(to)) { n.coins += 1; msg = '🏠 Здесь ваш домик: +1 монетка'; Object.assign(n, nextTurn(n)); }
        else if (n.coins >= HOUSE_PRICE) { n.phase = 'build'; msg = ''; }
        else { msg = `🌱 Здесь можно построить домик за ${HOUSE_PRICE} 🪙`; Object.assign(n, nextTurn(n)); }
      } else if (c2 === 'finish') { msg = `🏰 ${icon} дошёл до замка!`; Object.assign(n, nextTurn(n)); }
      else { Object.assign(n, nextTurn(n)); }
      if (n.phase === 'guess') msg = '🕵️ Оба в замке! Кто виноват?';
      n.msg = msg;
      db.set(path, n);
    }
  }
  function taskDone() {
    const s = state;
    if (!s || s.phase !== 'task') return;
    sound('star');
    const n = { ...s, coins: s.coins + 2, msg: '👍 Задание выполнено: +2 монетки!', task: -1 };
    Object.assign(n, nextTurn(n));
    if (n.phase === 'guess') n.msg = '🕵️ Оба в замке! Кто виноват?';
    db.set(path, n);
  }
  function otherTask() { const s = state; if (s?.phase === 'task') { sound('tap'); db.set(path + '/task', (s.task + 1 + rnd(TASKS.length - 1)) % TASKS.length); } }
  function build(yes) {
    const s = state;
    if (!s || s.phase !== 'build') return;
    const n = { ...s };
    if (yes) {
      sound('star');
      n.coins -= HOUSE_PRICE;
      n.houses = [...housesOf(s), s.pos[s.turn]].join(',');
      n.msg = '🏠 Построили домик! В конце он принесёт звезду';
    } else n.msg = '';
    Object.assign(n, nextTurn(n));
    if (n.phase === 'guess') n.msg = '🕵️ Оба в замке! Кто виноват?';
    db.set(path, n);
  }
  function accuse(i) {
    const s = state;
    if (!s || s.phase !== 'guess' || s.out[i] === '1') return;
    if (i === s.thief) {
      const stars = 3 + housesOf(s).length;
      db.update(path, { phase: 'won', stars, msg: '' });
      addStar(stars, 'board');
    } else {
      sound('fail');
      const out = s.out.split(''); out[i] = '1';
      db.update(path, { out: out.join(''), msg: `❌ Не ${animal(s.suspects[i]).name}! Подумайте ещё` });
    }
  }

  // ---------- отрисовка ----------
  function token(w) {
    const d = heroOf(w);
    return h('span', { class: 'bd-token', style: `--c:${PLAYERS[w].color}` }, d ? h('img', { src: d.img, alt: d.name, draggable: 'false' }) : PLAYERS[w].icon);
  }
  function render() {
    const s = state;
    if (!s) return;
    const moving = shown.host !== s.pos.host || shown.kid !== s.pos.kid;
    const kase = CASES[s.kase];
    const houses = housesOf(s);
    const cells = [];
    for (let i = 0; i < N; i++) {
      const { r, c } = at(i);
      const type = CELLS[i];
      const here = ['kid', 'host'].filter((w) => shown[w] === i);
      cells.push(h('div', { class: `bd-cell bd-${type}`, style: `grid-row:${r + 1};grid-column:${c + 1}` },
        h('span', { class: 'bd-icon' }, type === 'land' && houses.includes(i) ? '🏠' : type === 'start' ? '🚩' : type === 'finish' ? kase.icon : ICON[type]),
        type === 'finish' ? h('span', { class: 'bd-castle' }, '🏰') : null,
        here.length ? h('div', { class: 'bd-tokens' }, here.map(token)) : null));
    }
    const boardEl = h('div', { class: 'bd-board', style: `--cols:${COLS};--rows:${ROWS}` }, cells);

    const suspects = h('div', { class: 'bd-suspects' }, s.suspects.map((id, i) => {
      const a = animal(id);
      const isOut = s.out[i] === '1';
      const win = s.phase === 'won' && i === s.thief;
      return h('button', { class: 'bd-suspect' + (isOut ? ' out' : '') + (win ? ' thief' : '') + (s.phase === 'guess' && !isOut ? ' pick' : ''), onclick: () => accuse(i), title: a.name },
        h('img', { src: a.img, alt: '', draggable: 'false' }), isOut ? h('span', { class: 'bd-x' }, '✖') : null);
    }));
    const caseBox = h('div', { class: 'bd-case' }, h('span', { class: 'bd-case-icon' }, kase.icon), h('span', {}, kase.text));

    if (s.phase === 'pick') {
      const mineId = s.heroes?.[me];
      el.replaceChildren(
        h('div', { class: 'turn', style: '--c:#43a047' }, mineId ? `Ждём, кого выберет ${PLAYERS[other(me)].icon}…` : '🕵️ Выбери своего сыщика'),
        h('div', { class: 'bd-case big' }, h('span', { class: 'bd-case-icon' }, kase.icon), h('span', {}, kase.text)),
        h('div', { class: 'bd-pick' }, DETECTIVES.map((d) => {
          const by = ['kid', 'host'].filter((w) => s.heroes?.[w] === d.id);
          const taken = by.includes(other(me));
          return h('button', { class: 'bd-hero' + (by.includes(me) ? ' mine' : '') + (taken ? ' taken' : ''), onclick: () => pickHero(d.id) },
            h('img', { src: d.img, alt: '' }), h('span', { class: 'bd-hero-name' }, d.name),
            by.length ? h('span', { class: 'bd-hero-by' }, by.map((w) => h('span', { class: 'en-who', style: `--c:${PLAYERS[w].color}` }, PLAYERS[w].icon))) : null);
        })));
      return;
    }
    let action;
    const mine = s.turn === me;
    if (s.phase === 'won') {
      const a = animal(s.suspects[s.thief]);
      action = h('div', { class: 'bd-panel win' },
        h('div', { class: 'bd-big' }, `🎉 Раскрыли! Это ${a.name}!`),
        h('div', {}, s.stars > 3 ? `🎁 Сундук! Домики сделали его больше: ${s.stars - 3} 🏠` : '🎁 Сундук!'),
        ctx.isHost ? h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, fresh(s)); } }, '🕵️ Новое дело') : h('div', { class: 'bd-wait' }, 'Новое дело начнёт взрослый'));
    } else if (s.phase === 'guess') {
      action = h('div', { class: 'bd-panel' }, h('div', { class: 'bd-big' }, '🕵️ Кто виноват? Нажмите на подозреваемого'));
    } else if (moving) {
      action = h('div', { class: 'bd-panel' }, h('div', { class: 'dice' }, '⚀⚁⚂⚃⚄⚅'[s.roll - 1] || '🎲'));
    } else if (s.phase === 'task') {
      const [ti, tt] = TASKS[s.task] || TASKS[0];
      const doer = 'kid'; // задания всегда выполняет ребёнок, даже на клетке взрослого; взрослый подтверждает
      action = h('div', { class: 'bd-panel task' },
        h('div', { class: 'bd-task-icon' }, ti),
        h('div', { class: 'bd-big' }, `${nameOf(doer)}: ${tt}`),
        h('div', { class: 'row' },
          me === 'host' ? h('button', { class: 'big-btn', onclick: taskDone }, '👍 Выполнено!') : h('div', { class: 'bd-wait' }, `Когда сделаешь, ${nameOf(other(doer))} нажмёт 👍`),
          ctx.isHost ? h('button', { class: 'small-btn ghost', onclick: otherTask }, '🔄 Другое') : null));
    } else if (s.phase === 'build') {
      action = h('div', { class: 'bd-panel' },
        h('div', { class: 'bd-big' }, `🌱 Построить домик за ${HOUSE_PRICE} 🪙?`),
        mine ? h('div', { class: 'row' },
          h('button', { class: 'big-btn', onclick: () => build(true) }, '🏠 Строим!'),
          h('button', { class: 'big-btn ghost', onclick: () => build(false) }, '➡️ Дальше'))
          : h('div', { class: 'bd-wait' }, `Решает ${nameOf(s.turn)}`));
    } else {
      action = h('div', { class: 'bd-panel' },
        s.msg ? h('div', { class: 'bd-msg' }, s.msg, s.crossed >= 0 ? h('img', { class: 'bd-msg-img', src: animal(s.suspects[s.crossed]).img, alt: '' }) : null) : null,
        mine ? h('button', { class: 'dice-btn', onclick: roll }, h('span', { class: 'dice' }, '🎲'), h('span', {}, 'Бросить'))
          : h('div', { class: 'bd-wait' }, `Бросает ${nameOf(s.turn)}`));
    }
    const status = h('div', { class: 'bd-status' },
      h('span', {}, `🪙 ${s.coins}`), h('span', {}, `🏠 ${houses.length}`), h('span', {}, `🔎 ${[...s.out].filter((x) => x === '1').length}/${SUSPECTS - 1}`),
      ctx.isHost ? h('button', { class: 'small-btn ghost', title: 'Новое дело', onclick: () => { sound('tap'); db.set(path, fresh(s)); } }, '🔄') : null);
    // на компьютере подозреваемые и кубик справа от поля, на телефоне под ним
    el.replaceChildren(
      h('div', { class: 'bd-top' }, caseBox, status),
      h('div', { class: 'bd-main' }, boardEl, h('div', { class: 'bd-bottom' }, suspects, action)));
  }

  // фишки идут по одной клетке, чтобы было видно, как они ходят
  function stepTokens() {
    clearTimeout(stepTimer);
    const s = state;
    let moved = false;
    for (const w of ['kid', 'host']) {
      if (shown[w] == null || shown[w] > s.pos[w]) shown[w] = s.pos[w];
      else if (shown[w] < s.pos[w]) { shown[w]++; moved = true; }
    }
    render();
    if (moved) { sound('jump'); stepTimer = setTimeout(stepTokens, 220); }
    else if (!first) afterMove();
  }
  let lastMsg = null, lastPhase = null;
  function afterMove() {
    const s = state;
    if (s.msg && s.msg !== lastMsg) {
      if (s.msg.startsWith('🪙') || s.msg.startsWith('🏠')) sound('gem');
      else if (s.msg.startsWith('🔎')) sound('star');
      else if (s.msg.startsWith('🚀')) sound('pop');
    }
    if (s.phase === 'task' && lastPhase !== 'task') sound('pop');
    lastMsg = s.msg; lastPhase = s.phase;
  }

  let wasWon = false;
  const unsub = db.onValue(path, (s) => {
    if (!valid(s)) { initLater(path, valid, (v) => fresh(v)); return; } // номер дела сохраняется
    if (s.round !== state?.round) { shown.host = s.pos.host; shown.kid = s.pos.kid; }
    if (!first && s.phase === 'won' && !wasWon) { sound('yay', JSON.stringify(s)); confetti(); }
    wasWon = s.phase === 'won';
    state = s;
    if (first) { shown.host = s.pos.host; shown.kid = s.pos.kid; lastMsg = s.msg; lastPhase = s.phase; }
    stepTokens();
    first = false;
  });
  const offAv = ctx.onAvatars(() => render());
  return () => { unsub(); offAv(); clearTimeout(stepTimer); };
}
