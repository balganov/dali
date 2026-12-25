// «Общий пазл»: вдвоём собираете картинку из кусочков. Нажмите кусочек, а потом клетку на поле
// (или перетащите кусочек). Подходящий кусочек встаёт на место у обоих. На поле видна бледная
// подсказка. Чем больше кусочков, тем больше звёзд.
import { HEROES } from '../heroes.js';
import { ANIMALS } from '../animals.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const PICS = [...ANIMALS.map((a) => ({ id: 'a:' + a.id, img: a.img, name: a.name })), ...HEROES.map((x) => ({ id: 'h:' + x.id, img: x.img, name: x.name }))];
const picById = (id) => PICS.find((p) => p.id === id);
const SIZES = [3, 4, 5];
const BG = 'linear-gradient(135deg, #ffe082 0%, #ffccbc 25%, #f8bbd0 45%, #e1bee7 60%, #b3e5fc 80%, #c8e6c9 100%)';

function fresh(n = 3, prev, kind) {
  const k = kind || prev?.kind || 'a';
  const pool = PICS.filter((p) => p.id.startsWith(k + ':') && p.id !== prev?.pic);
  const pic = pool[(Math.random() * pool.length) | 0].id;
  return { pic, kind: k, n, placed: '0'.repeat(n * n), tray: shuffle([...Array(n * n).keys()]).join(','), won: false, round: (prev?.round || 0) + 1 };
}
const valid = (s) => s && picById(s.pic) && SIZES.includes(s.n) && typeof s.placed === 'string' && s.placed.length === s.n * s.n;

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/hero/puzzle';
  let state = null;
  let first = true;
  let selected = null; // номер кусочка, который держит этот игрок
  let ghost = null;
  let hint = true;

  // кусочек = часть картинки через background-position
  function pieceStyle(s, idx) {
    const r = (idx / s.n) | 0, c = idx % s.n;
    const k = 100 / (s.n - 1);
    // под картинкой цветной фон: так даже кусочки без рисунка отличаются друг от друга
    return `background-image:url(${picById(s.pic).img}),${BG};background-blend-mode:multiply;background-size:${s.n * 100}% ${s.n * 100}%;background-position:${c * k}% ${r * k}%`;
  }

  function tryPlace(piece, cell) {
    const s = state;
    if (!s || s.won || piece == null) return;
    if (s.placed[piece] === '1') return;
    if (piece !== cell) {
      sound('wrong');
      const elCell = el.querySelector(`.pz-cell[data-i="${cell}"]`);
      elCell?.classList.add('nope'); setTimeout(() => elCell?.classList.remove('nope'), 400);
      return;
    }
    selected = null;
    sound('pop');
    db.transaction(path, (cur) => {
      if (!cur || cur.round !== s.round || cur.placed[piece] === '1') return cur;
      const p = cur.placed.split(''); p[piece] = '1';
      const won = !p.includes('0');
      return { ...cur, placed: p.join(''), by: { ...(cur.by || {}), [piece]: me }, won };
    });
  }

  // Кусочек можно перетащить пальцем или мышкой на клетку, а можно нажать на кусочек, потом на клетку.
  function onPieceDown(e, idx) {
    e.preventDefault();
    if (ghost) return;
    selected = idx;
    sound('tap');
    // не перерисовываем всё поле: иначе палец «теряет» кусочек на телефоне
    el.querySelectorAll('.pz-piece.sel').forEach((p) => p.classList.remove('sel'));
    e.currentTarget.classList.add('sel');
    const rect = e.currentTarget.getBoundingClientRect();
    const x0 = e.clientX, y0 = e.clientY, id = e.pointerId;
    let dragging = false;
    const place = (ev) => { ghost.style.left = ev.clientX - rect.width / 2 + 'px'; ghost.style.top = ev.clientY - rect.height / 2 + 'px'; };
    const moveG = (ev) => {
      if (ev.pointerId !== id) return;
      if (!dragging && Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
        dragging = true;
        ghost = h('div', { class: 'pz-ghost', style: pieceStyle(state, idx) + `;width:${rect.width}px;height:${rect.height}px` });
        document.body.append(ghost);
      }
      if (dragging) { ev.preventDefault(); place(ev); }
    };
    const stop = (ev, drop) => {
      if (ev.pointerId !== id) return;
      window.removeEventListener('pointermove', moveG);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      ghost?.remove(); ghost = null;
      if (!dragging || !drop) return;
      const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.pz-cell');
      if (target) tryPlace(idx, Number(target.dataset.i));
    };
    const up = (ev) => stop(ev, true);
    const cancel = (ev) => stop(ev, false);
    window.addEventListener('pointermove', moveG, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
  }

  function render() {
    const s = state;
    if (!s) return;
    const pic = picById(s.pic);
    const size = `--n:${s.n}`;
    const board = h('div', { class: 'pz-board', style: size },
      h('div', { class: 'pz-hint', style: `background-image:url(${pic.img}),${BG};background-blend-mode:multiply;opacity:${hint && !s.won ? 0.22 : 0}` }),
      [...Array(s.n * s.n).keys()].map((i) => {
        const done = s.placed[i] === '1';
        const by = s.by?.[i];
        return h('div', { class: 'pz-cell' + (done ? ' done' : ''), 'data-i': i, style: done ? pieceStyle(s, i) + (by ? `;--c:${PLAYERS[by].color}` : '') : '', onclick: () => { if (selected != null) tryPlace(selected, i); } });
      }));
    const tray = h('div', { class: 'pz-tray', style: size },
      String(s.tray).split(',').map(Number).filter((i) => s.placed[i] !== '1').map((i) =>
        h('div', { class: 'pz-piece' + (selected === i ? ' sel' : ''), style: pieceStyle(s, i), onpointerdown: (e) => onPieceDown(e, i) })));
    const left = s.placed.split('').filter((x) => x === '0').length;
    const title = s.won
      ? h('div', { class: 'turn', style: '--c:#1b9e3e' }, `🎉 Собрали! Это ${pic.name}! 🎁`)
      : h('div', { class: 'turn', style: '--c:#00897b' }, `🧩 Собираем вместе! Осталось ${left}`);
    const hintBtn = h('button', { class: 'small-btn' + (hint ? ' go' : ''), title: 'Подсказка на поле', onclick: () => { hint = !hint; render(); } }, '👁️');
    // картинку, размер и «заново» выбирает взрослый; подсказку каждый включает себе сам
    const opts = !ctx.isHost ? h('div', { class: 'row modes' }, hintBtn) : h('div', { class: 'row modes' },
      h('button', { class: 'small-btn' + (s.kind === 'a' ? ' go' : ''), onclick: () => { sound('tap'); db.set(path, fresh(s.n, s, 'a')); } }, '🦁'),
      h('button', { class: 'small-btn' + (s.kind === 'h' ? ' go' : ''), onclick: () => { sound('tap'); db.set(path, fresh(s.n, s, 'h')); } }, '🦸'),
      SIZES.map((n) => h('button', { class: 'small-btn' + (n === s.n ? ' go' : ''), onclick: () => { sound('tap'); db.set(path, fresh(n, s)); } }, `${n * n} 🧩`)),
      hintBtn,
      h('button', { class: 'small-btn', onclick: () => { sound('tap'); db.set(path, fresh(s.n, s)); } }, s.won ? '➡️ Новая картинка' : '🔄'));
    el.replaceChildren(title, h('div', { class: 'pz-wrap' }, board, s.won ? h('div', { class: 'pz-done-img', style: `background-image:url(${pic.img}),${BG};background-blend-mode:multiply` }) : tray), opts);
  }

  let wasWon = false, lastPlaced = null, lastRound = null;
  const unsub = db.onValue(path, (s) => {
    if (!valid(s)) { initLater(path, valid, (v) => fresh(SIZES.includes(v?.n) ? v.n : 3, v)); return; }
    if (!first && s.round === lastRound) {
      if (s.won && !wasWon) { sound('yay', JSON.stringify(s.pic + s.round)); confetti(); if (me === 'host') addStar(s.n - 1, s.n === 4 ? 'pz16' : s.n === 5 ? 'pz25' : null); }
      else if (s.placed !== lastPlaced) sound('pop');
    }
    if (s.round !== lastRound) selected = null;
    if (selected != null && s.placed[selected] === '1') selected = null;
    wasWon = s.won; lastPlaced = s.placed; lastRound = s.round;
    state = s;
    first = false;
    render();
  });
  const offAv = ctx.onAvatars(() => render());
  return () => { unsub(); offAv(); ghost?.remove(); };
}
