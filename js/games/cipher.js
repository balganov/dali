// Шифры и ребусы: разгадываем слово и собираем его из плиток-букв, без клавиатуры.
// Режимы: картинка → слово, шифр-картинки, шифр-цифры, слово задом наперёд.
const WORDS = [
  ['КОТ', '🐱'], ['ДОМ', '🏠'], ['СЛОН', '🐘'], ['ЛЕВ', '🦁'], ['ЛУНА', '🌙'], ['РЫБА', '🐟'],
  ['СОВА', '🦉'], ['ЛИСА', '🦊'], ['ВОЛК', '🐺'], ['ЗАЯЦ', '🐇'], ['КИТ', '🐳'], ['СЫР', '🧀'],
  ['ТОРТ', '🎂'], ['МЯЧ', '⚽'], ['ГРИБ', '🍄'], ['СНЕГ', '❄️'], ['РАКЕТА', '🚀'], ['ПОЕЗД', '🚂'],
  ['МАШИНА', '🚗'], ['КНИГА', '📚'], ['ЯБЛОКО', '🍎'], ['БАНАН', '🍌'], ['ЛИМОН', '🍋'], ['АРБУЗ', '🍉'],
  ['СОЛНЦЕ', '☀️'], ['ЗВЕЗДА', '⭐'], ['ЦВЕТОК', '🌸'], ['ДЕРЕВО', '🌳'], ['ПИЦЦА', '🍕'], ['СОБАКА', '🐶'],
  ['ЛОШАДЬ', '🐴'], ['ПИНГВИН', '🐧'], ['ДРАКОН', '🐉'], ['РОБОТ', '🤖'], ['ГЕРОЙ', '🦸'], ['КОРАБЛЬ', '🚢'],
  ['ЗАМОК', '🏰'], ['ПОДАРОК', '🎁'], ['ЧАСЫ', '⏰'], ['ШАР', '🎈'],
];
const ABC = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ';
const SYMBOLS = ['🍎', '🐶', '⭐', '🌙', '🎈', '🚗', '🐟', '🌸', '⚽', '🍀', '🔔', '🎵', '🧩', '🐢', '🍩', '🚀', '🦋', '🌵', '🍄', '🎲', '🐝', '🍓', '🦀', '🎯', '🍉', '🐙', '🔑', '🎩', '🌈', '🐧', '🧸', '⚡', '🥕'];
const MODES = [
  { id: 'pic', icon: '🖼️', title: 'Картинка' },
  { id: 'emoji', icon: '🔣', title: 'Шифр-значки' },
  { id: 'num', icon: '🔢', title: 'Шифр-цифры' },
  { id: 'back', icon: '🔄', title: 'Наоборот' },
];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const randLetters = (n, not) => shuffle(ABC.replace(/[ЁЪЬЙЩ]/g, '').split('').filter((c) => !not.includes(c))).slice(0, n);

function makeRound(mode, word, pic, prev) {
  const letters = word.split('');
  const tiles = shuffle([...letters, ...randLetters(word.length < 5 ? 2 : 3, letters)]);
  const r = { mode, word, pic: pic || '', tiles, placed: [], solved: false, n: (prev?.n || 0) + 1, lastMode: mode };
  if (mode === 'emoji') {
    const uniq = [...new Set([...letters, ...randLetters(4, letters)])];
    const syms = shuffle([...SYMBOLS]).slice(0, uniq.length);
    r.key = Object.fromEntries(uniq.map((c, i) => [c, syms[i]]));
  }
  return r;
}
function randomRound(mode, prev) {
  let w;
  do w = WORDS[(Math.random() * WORDS.length) | 0]; while (prev && w[0] === prev.word && WORDS.length > 1);
  return makeRound(mode, w[0], w[1], prev);
}

export function mount(el, ctx) {
  const { initLater, db, base, h, PLAYERS, sound, confetti, addStar, isHost } = ctx;
  const path = base + '/cipher';
  let state = null;
  let first = true;
  let lastSolved = false;

  function puzzle(s) {
    const w = s.word;
    if (s.mode === 'pic') return h('div', { class: 'cipher-pic' }, s.pic);
    if (s.mode === 'back') return h('div', { class: 'cipher-code' }, w.split('').reverse().map((c) => h('span', { class: 'code-ch' }, c)));
    if (s.mode === 'num') {
      return h('div', {},
        h('div', { class: 'cipher-code' }, w.split('').map((c) => h('span', { class: 'code-ch num' }, String(ABC.indexOf(c) + 1)))),
        h('div', { class: 'legend abc' }, ABC.split('').map((c, i) => h('span', {}, h('b', {}, String(i + 1)), c))));
    }
    const key = s.key || {};
    return h('div', {},
      h('div', { class: 'cipher-code' }, w.split('').map((c) => h('span', { class: 'code-ch sym' }, key[c] || '?'))),
      h('div', { class: 'legend' }, Object.keys(key).sort().map((c) => h('span', {}, key[c], ' = ', h('b', {}, c)))));
  }

  function tapTile(i) {
    const s = state;
    if (s.solved || s.placed.includes(i) || s.placed.length >= s.word.length) return;
    sound('click');
    const placed = [...s.placed, i];
    if (placed.length === s.word.length) {
      const guess = placed.map((k) => s.tiles[k]).join('');
      if (guess === s.word) {
        db.set(path, { ...s, placed, solved: true });
        addStar(1);
        return;
      }
      db.set(path, { ...s, placed });
      setTimeout(() => { sound('fail'); db.set(path + '/placed', null); }, 700);
      return;
    }
    db.set(path + '/placed', placed);
  }
  function untap(slot) {
    const s = state;
    if (s.solved || slot >= s.placed.length) return;
    sound('tap');
    db.set(path + '/placed', s.placed.filter((_, k) => k !== slot));
  }

  function render(s) {
    s.placed = s.placed || [];
    const title = MODES.find((m) => m.id === s.mode);
    const slots = h('div', { class: 'slots' + (s.solved ? ' solved' : s.placed.length === s.word.length ? ' bad' : '') },
      s.word.split('').map((_, k) => h('button', { class: 'slot', onclick: () => untap(k) }, s.placed[k] != null ? s.tiles[s.placed[k]] : '')));
    const tiles = h('div', { class: 'tiles' }, s.tiles.map((c, i) =>
      h('button', { class: 'tile' + (s.placed.includes(i) ? ' used' : ''), onclick: () => tapTile(i) }, c)));
    const modeBtns = h('div', { class: 'row modes' }, MODES.map((m) =>
      h('button', { class: 'small-btn' + (m.id === s.mode ? ' go' : ''), onclick: () => { sound('tap'); db.set(path, randomRound(m.id, state)); } }, `${m.icon} ${m.title}`)));
    el.replaceChildren(...[
      h('div', { class: 'turn', style: `--c:${s.solved ? '#1b9e3e' : '#7e57c2'}` }, s.solved ? `🎉 ${s.word}!` : `${title?.icon || '🔐'} Разгадай слово`),
      puzzle(s),
      slots,
      s.solved ? null : tiles,
      h('div', { class: 'row' },
        h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, randomRound(s.mode, s)); } }, s.solved ? '➡️ Ещё' : '⏭️ Другое слово'),
        isHost ? h('button', { class: 'big-btn ghost', onclick: customDialog }, '✏️ Свой шифр') : null),
      modeBtns,
      isHost && !s.solved ? h('div', { class: 'riddle-answer' }, `Ответ: ${s.word}`) : null,
    ].filter(Boolean));
  }

  function customDialog() {
    const input = h('input', { class: 'riddle-input', placeholder: 'Слово, например МАМА', maxlength: 10 });
    let mode = 'emoji';
    const modeRow = h('div', { class: 'row' }, MODES.filter((m) => m.id !== 'pic').map((m) => {
      const b = h('button', { class: 'small-btn' + (m.id === mode ? ' go' : ''), onclick: () => { mode = m.id; modeRow.querySelectorAll('button').forEach((x) => x.classList.toggle('go', x === b)); } }, `${m.icon} ${m.title}`);
      return b;
    }));
    const close = () => modal.remove();
    const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
      h('div', { class: 'modal-box' },
        h('h2', {}, '✏️ Свой шифр'),
        h('p', {}, 'Напишите слово русскими буквами, сайт сам его зашифрует.'),
        input, modeRow,
        h('div', { class: 'row' },
          h('button', {
            class: 'big-btn', onclick: () => {
              const word = input.value.toUpperCase().replace(/[^А-ЯЁ]/g, '');
              if (word.length < 2) { sound('wrong'); return; }
              db.set(path, makeRound(mode, word, '', state));
              close();
            },
          }, '✅ Зашифровать'),
          h('button', { class: 'big-btn ghost', onclick: close }, 'Отмена'))));
    document.body.append(modal);
    input.focus();
  }

  const unsub = db.onValue(path, (s) => {
    if (!s || !s.word || !Array.isArray(s.tiles)) { initLater(path, (v) => v && v.word && Array.isArray(v.tiles), (v) => randomRound('pic', v)); return; }
    state = s;
    render(s);
    if (!first && s.solved && !lastSolved) { sound('yay', JSON.stringify(s)); confetti(); }
    first = false;
    lastSolved = s.solved;
  });
  return unsub;
}
