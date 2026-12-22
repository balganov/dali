// Загадки: взрослый видит текст и читает его вслух, ребёнок выбирает ответ из 4 картинок.
import { RIDDLES, PICKS } from '../riddles.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function makeRound(r, prev) {
  const others = shuffle(PICKS.filter((p) => p !== r.a)).slice(0, 3);
  return {
    q: r.q, a: r.a, name: r.name || '',
    options: shuffle([r.a, ...others]),
    wrong: [], solved: false,
    n: (prev?.n || 0) + 1,
    used: prev?.used || [],
  };
}
function nextBuiltIn(prev) {
  const used = prev?.used || [];
  let pool = RIDDLES.map((_, i) => i).filter((i) => !used.includes(i));
  if (!pool.length) pool = RIDDLES.map((_, i) => i);
  const idx = pool[(Math.random() * pool.length) | 0];
  const round = makeRound(RIDDLES[idx], prev);
  round.used = [...(pool.length === RIDDLES.length ? [] : used), idx];
  return round;
}

export function mount(el, ctx) {
  const { initLater, db, base, h, PLAYERS, sound, confetti, addStar, isHost } = ctx;
  const path = base + '/riddle';
  let state = null;
  let first = true;
  let lastSolved = false;
  let lastN = null;

  function pick(opt) {
    if (!state || state.solved || state.wrong?.includes(opt)) return;
    if (opt === state.a) {
      db.set(path, { ...state, solved: true });
      addStar(1);
    } else {
      sound('fail');
      db.set(path, { ...state, wrong: [...(state.wrong || []), opt] });
    }
  }

  function render(s) {
    const parts = [];
    if (isHost) {
      parts.push(h('div', { class: 'turn', style: `--c:${PLAYERS.host.color}` }, '📖 Прочитай загадку вслух'));
      parts.push(h('div', { class: 'riddle-text' }, s.q));
      parts.push(h('div', { class: 'riddle-answer' }, `Ответ: ${s.a} ${s.name}`));
    } else {
      parts.push(h('div', { class: 'turn', style: `--c:${PLAYERS.kid.color}` }, s.solved ? '🎉 Правильно!' : '👂 Слушай и выбирай'));
    }
    parts.push(h('div', { class: 'riddle-grid' + (isHost ? ' small' : '') }, s.options.map((o) => {
      const cls = ['riddle-opt'];
      if (s.wrong?.includes(o)) cls.push('wrong');
      if (s.solved && o === s.a) cls.push('right');
      return h('button', { class: cls.join(' '), onclick: () => pick(o) }, o);
    })));
    if (s.solved) parts.push(h('div', { class: 'result ok' }, `${s.a} ${s.name}`));
    if (isHost) {
      parts.push(h('div', { class: 'row' },
        h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, nextBuiltIn(state)); } }, '➡️ Следующая'),
        h('button', { class: 'big-btn ghost', onclick: customDialog }, '✏️ Своя загадка'),
      ));
    } else if (s.solved) {
      parts.push(h('div', { class: 'row' }, h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, nextBuiltIn(state)); } }, '➡️ Ещё')));
    }
    el.replaceChildren(...parts);
  }

  function customDialog() {
    let chosen = null;
    const text = h('textarea', { class: 'riddle-input', rows: 3, placeholder: 'Текст загадки' });
    const name = h('input', { class: 'riddle-input', placeholder: 'Отгадка словом (по желанию)' });
    const grid = h('div', { class: 'emoji-pick' }, PICKS.map((p) => {
      const b = h('button', { onclick: () => { chosen = p; grid.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); } }, p);
      return b;
    }));
    const close = () => modal.remove();
    const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
      h('div', { class: 'modal-box' },
        h('h2', {}, '✏️ Своя загадка'),
        text,
        h('p', {}, 'Выберите картинку-отгадку:'),
        grid,
        name,
        h('div', { class: 'row' },
          h('button', {
            class: 'big-btn', onclick: () => {
              const q = text.value.trim();
              if (!q || !chosen) { sound('wrong'); return; }
              db.set(path, makeRound({ q, a: chosen, name: name.value.trim() }, state));
              close();
            },
          }, '✅ Загадать'),
          h('button', { class: 'big-btn ghost', onclick: close }, 'Отмена'),
        ),
      ));
    document.body.append(modal);
    text.focus();
  }

  const unsub = db.onValue(path, (s) => {
    if (!s || !s.q || !Array.isArray(s.options)) { initLater(path, (v) => v && v.q && Array.isArray(v.options), (v) => nextBuiltIn(v)); return; }
    state = s;
    render(s);
    if (!first && s.solved && !lastSolved) { sound('yay', JSON.stringify(s)); confetti(); }
    if (!first && s.n !== lastN && !s.solved) sound('pop');
    first = false;
    lastSolved = s.solved;
    lastN = s.n;
  });
  return unsub;
}
