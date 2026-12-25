// «Лабиринт вслепую»: один ведёт героя по лабиринту, а ловушки видит только второй
// и подсказывает голосом. Попал в ловушку — герой возвращается на старт, ловушка становится видна.
// Дошли до звезды — следующий уровень, ловушек больше. Роли можно поменять.
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const W = 11, H = 7;
const DIRS = [ // бит стены, сдвиг, противоположный бит
  { k: 'up', bit: 1, dx: 0, dy: -1, back: 4, icon: '⬆️' },
  { k: 'right', bit: 2, dx: 1, dy: 0, back: 8, icon: '➡️' },
  { k: 'down', bit: 4, dx: 0, dy: 1, back: 1, icon: '⬇️' },
  { k: 'left', bit: 8, dx: -1, dy: 0, back: 2, icon: '⬅️' },
];
const KEYS = { ArrowUp: 'up', ArrowRight: 'right', ArrowDown: 'down', ArrowLeft: 'left', KeyW: 'up', KeyD: 'right', KeyS: 'down', KeyA: 'left' };

function generate(level, prev) {
  const n = W * H;
  const walls = new Array(n).fill(15);
  // лабиринт обходом в глубину
  const seen = new Array(n).fill(false);
  const stack = [0]; seen[0] = true;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const x = c % W, y = (c / W) | 0;
    const opts = shuffle(DIRS.filter((d) => { const nx = x + d.dx, ny = y + d.dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && !seen[ny * W + nx]; }));
    if (!opts.length) { stack.pop(); continue; }
    const d = opts[0]; const nb = (y + d.dy) * W + x + d.dx;
    walls[c] &= ~d.bit; walls[nb] &= ~d.back; seen[nb] = true; stack.push(nb);
  }
  // несколько лишних проходов, чтобы были развилки и обходные пути
  for (let k = 0; k < 10; k++) {
    const c = (Math.random() * n) | 0; const x = c % W, y = (c / W) | 0;
    const d = DIRS[(Math.random() * 4) | 0]; const nx = x + d.dx, ny = y + d.dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
    walls[c] &= ~d.bit; walls[ny * W + nx] &= ~d.back;
  }
  const start = (H - 1) * W, exit = W - 1; // из левого нижнего угла в правый верхний
  // кратчайший путь: на нём ловушек не будет, так что пройти можно всегда
  const prevOf = new Array(n).fill(-1); prevOf[start] = start;
  const q = [start];
  while (q.length) {
    const c = q.shift(); const x = c % W, y = (c / W) | 0;
    for (const d of DIRS) {
      if (walls[c] & d.bit) continue;
      const nb = (y + d.dy) * W + x + d.dx;
      if (prevOf[nb] < 0) { prevOf[nb] = c; q.push(nb); }
    }
  }
  const path = new Set(); for (let c = exit; c !== start; c = prevOf[c]) path.add(c); path.add(start);
  // ловушки ставим на соседние с путём клетки (там, куда легко свернуть по ошибке)
  const near = [], far = [];
  for (let c = 0; c < n; c++) {
    if (path.has(c)) continue;
    const x = c % W, y = (c / W) | 0;
    const nextToPath = DIRS.some((d) => !(walls[c] & d.bit) && path.has((y + d.dy) * W + x + d.dx));
    (nextToPath ? near : far).push(c);
  }
  const count = Math.min(4 + level * 2, 16);
  const traps = [...shuffle(near), ...shuffle(far)].slice(0, count);
  return {
    level, round: (prev?.round || 0) + 1, walls: walls.map((v) => v.toString(16)).join(''), traps: traps.join(','), seen: '',
    start, exit, pos: start, walker: prev?.walker || 'kid', won: false, moves: 0, falls: 0,
  };
}
const valid = (s) => s && typeof s.walls === 'string' && s.walls.length === W * H && Number.isInteger(s.pos);
const list = (v) => (v === '' || v == null ? [] : String(v).split(',').map(Number));

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/hero/maze';
  let state = null;
  let first = true;
  let bump = null;

  function move(dir) {
    const s = state;
    if (!s || s.won || s.walker !== me) return;
    const d = DIRS.find((x) => x.k === dir);
    const wall = parseInt(s.walls[s.pos], 16);
    if (wall & d.bit) { sound('click'); bump = dir; render(); setTimeout(() => { bump = null; render(); }, 200); return; }
    const x = s.pos % W, y = (s.pos / W) | 0;
    const to = (y + d.dy) * W + x + d.dx;
    const moves = (s.moves || 0) + 1;
    if (list(s.traps).includes(to)) {
      const seen = [...new Set([...list(s.seen), to])].join(',');
      db.update(path, { pos: s.start, seen, falls: (s.falls || 0) + 1, moves, fell: to });
      return;
    }
    if (to === s.exit) { db.update(path, { pos: to, moves, won: true }); addStar(2); return; }
    sound('jump');
    db.update(path, { pos: to, moves });
  }

  function render() {
    const s = state;
    if (!s) return;
    const walking = s.walker === me;
    const traps = list(s.traps), seen = list(s.seen);
    const cells = [];
    for (let c = 0; c < W * H; c++) {
      const w = parseInt(s.walls[c], 16);
      const cls = ['mz-cell'];
      if (w & 1) cls.push('wt'); if (w & 2) cls.push('wr'); if (w & 4) cls.push('wb'); if (w & 8) cls.push('wl');
      let content = null;
      const isTrap = traps.includes(c);
      if (c === s.pos) content = h('span', { class: 'mz-hero' + (bump ? ' bump-' + bump : '') }, PLAYERS[s.walker].icon);
      else if (c === s.exit) content = h('span', { class: 'mz-goal' }, '⭐');
      else if (c === s.start) content = h('span', { class: 'mz-start' }, '🚩');
      else if (isTrap && (!walking || seen.includes(c) || s.won)) content = h('span', { class: 'mz-trap' + (seen.includes(c) ? ' seen' : '') }, '🕳️');
      cells.push(h('div', { class: cls.join(' ') }, content));
    }
    const grid = h('div', { class: 'mz-grid', style: `--w:${W};--h:${H}` }, cells);
    const pad = h('div', { class: 'mz-pad' },
      ...['up', 'left', 'right', 'down'].map((k) => {
        const d = DIRS.find((x) => x.k === k);
        return h('button', { class: 'mz-btn mz-' + k, onclick: () => move(k), disabled: !walking || s.won }, d.icon);
      }));
    const other = s.walker === 'kid' ? 'host' : 'kid';
    const title = s.won
      ? h('div', { class: 'turn', style: '--c:#1b9e3e' }, `🎉 Дошли до звезды! Ловушек: ${s.falls || 0}`)
      : walking
        ? h('div', { class: 'turn', style: `--c:${PLAYERS[me].color}` }, `🧭 Веди героя к ⭐. ${PLAYERS[other].icon} видит ловушки — слушай!`)
        : h('div', { class: 'turn', style: `--c:${PLAYERS[me].color}` }, `🗣️ Ты видишь ловушки 🕳️. Подсказывай ${PLAYERS[other].icon}, куда идти!`);
    const side = h('div', { class: 'mz-side' },
      h('div', { class: 'mz-info' }, `🏁 Уровень ${s.level + 1}`, h('br'), `🕳️ ${traps.length}   💥 ${s.falls || 0}`),
      s.won ? h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, generate(s.level + 1, s)); } }, '➡️ Дальше') : pad,
      // кто ведёт и новый лабиринт выбирает взрослый
      me !== 'host' ? null : h('div', { class: 'row' },
        h('button', { class: 'small-btn', onclick: () => { sound('tap'); db.set(path, { ...generate(s.level, s), walker: other }); } }, `🔄 Ведёт ${PLAYERS[other].icon}`),
        h('button', { class: 'small-btn ghost', title: 'Новый лабиринт', onclick: () => { sound('tap'); db.set(path, generate(s.level, s)); } }, '🎲')));
    el.replaceChildren(title, h('div', { class: 'mz-wrap' }, grid, side));
  }

  const kd = (e) => { const k = KEYS[e.code]; if (!k) return; e.preventDefault(); move(k); };
  window.addEventListener('keydown', kd);
  let last = { pos: null, falls: 0, won: false, round: null };
  const unsub = db.onValue(path, (s) => {
    if (!valid(s)) { initLater(path, valid, (v) => generate(Number.isInteger(v?.level) ? v.level : 0, v)); return; } // уровень сохраняется
    if (!first && s.round === last.round) {
      if ((s.falls || 0) > last.falls) sound('fail', `maze-f-${s.round}-${s.falls}`); // у обоих один и тот же звук
      else if (s.won && !last.won) { sound('yay', `maze-w-${s.round}`); confetti(); }
      else if (s.pos !== last.pos && s.walker !== me) sound('jump');
    }
    last = { pos: s.pos, falls: s.falls || 0, won: s.won, round: s.round };
    state = s;
    first = false;
    render();
  });
  const offAv = ctx.onAvatars(() => render());
  return () => { unsub(); offAv(); window.removeEventListener('keydown', kd); };
}
