// Морской бой 8×8. Корабли расставляются кнопкой «Перемешать», стреляем касанием.
// Попал — стреляешь ещё раз. Вокруг потопленного корабля клетки открываются сами.
const N = 8;
const SHIPS = [4, 3, 2, 2, 1, 1];
const EMPTY = '-'.repeat(N * N);
const LETTERS = 'АБВГДЕЖЗ';

function randomFleet() {
  for (;;) {
    const taken = new Set();
    const fleet = [];
    let ok = true;
    for (const len of SHIPS) {
      let placed = false;
      for (let tries = 0; tries < 200 && !placed; tries++) {
        const horiz = Math.random() < 0.5;
        const r = (Math.random() * (horiz ? N : N - len + 1)) | 0;
        const c = (Math.random() * (horiz ? N - len + 1 : N)) | 0;
        const cells = Array.from({ length: len }, (_, k) => (horiz ? r * N + c + k : (r + k) * N + c));
        if (cells.some((i) => around(i).some((j) => taken.has(j)))) continue;
        cells.forEach((i) => taken.add(i));
        fleet.push(cells);
        placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return fleet;
  }
}
function around(i) {
  const r = Math.floor(i / N), c = i % N, out = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < N && cc >= 0 && cc < N) out.push(rr * N + cc);
  }
  return out;
}
const fresh = (prev) => ({
  phase: 'setup',
  fleet: { host: randomFleet(), kid: randomFleet() },
  ready: { host: false, kid: false },
  shots: { host: EMPTY, kid: EMPTY },
  turn: 'kid',
  winner: null,
  score: prev?.score || { host: 0, kid: 0 },
});
const sunkShips = (fleet, shots) => fleet.filter((ship) => ship.every((i) => shots[i] === 'x'));

export function mount(el, ctx) {
  const { initLater, db, base, me, other, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/sea';
  let state = null;
  let prevOtherShots = null;
  let prevWinner = null;
  let first = true;

  function board(kind, s) {
    // kind 'mine': мои корабли и выстрелы соперника; 'enemy': мои выстрелы по сопернику.
    const fleet = kind === 'mine' ? s.fleet[me] : s.fleet[other];
    const shots = kind === 'mine' ? s.shots[other] : s.shots[me];
    const shipCells = new Set(fleet.flat());
    const sunk = new Set(sunkShips(fleet, shots).flat());
    const grid = h('div', { class: 'sea-grid ' + kind });
    grid.append(h('span', { class: 'lbl' }));
    for (let c = 0; c < N; c++) grid.append(h('span', { class: 'lbl' }, LETTERS[c]));
    for (let r = 0; r < N; r++) {
      grid.append(h('span', { class: 'lbl' }, String(r + 1)));
      for (let c = 0; c < N; c++) {
        const i = r * N + c;
        const shot = shots[i];
        const cls = ['sea-cell'];
        let txt = '';
        if (kind === 'mine' && shipCells.has(i)) cls.push('ship');
        if (shot === 'o') { cls.push('miss'); txt = '•'; }
        if (shot === 'x') { cls.push(sunk.has(i) ? 'sunk' : 'hit'); txt = sunk.has(i) ? '🔥' : '💥'; }
        const canShoot = kind === 'enemy' && s.phase === 'battle' && s.turn === me && shot === '-';
        if (canShoot) cls.push('target');
        grid.append(h('button', { class: cls.join(' '), onclick: canShoot ? () => shoot(i) : null }, txt));
      }
    }
    return grid;
  }

  function shoot(i) {
    const s = state;
    const fleet = s.fleet[other];
    let shots = s.shots[me];
    const hit = fleet.some((ship) => ship.includes(i));
    shots = shots.slice(0, i) + (hit ? 'x' : 'o') + shots.slice(i + 1);
    const next = { ...s, shots: { ...s.shots, [me]: shots } };
    if (hit) {
      const ship = fleet.find((sh) => sh.includes(i));
      if (ship.every((k) => shots[k] === 'x')) {
        // корабль потоплен: открываем клетки вокруг
        const arr = shots.split('');
        ship.forEach((k) => around(k).forEach((j) => { if (arr[j] === '-') arr[j] = 'o'; }));
        next.shots[me] = arr.join('');
        if (sunkShips(fleet, next.shots[me]).length === fleet.length) {
          next.phase = 'over';
          next.winner = me;
          next.score = { ...s.score, [me]: (s.score?.[me] || 0) + 1 };
          addStar(2);
        }
      }
    } else {
      next.turn = other;
    }
    db.set(path, next);
  }

  function render(s) {
    const meP = PLAYERS[me], otherP = PLAYERS[other];
    const parts = [];
    if (s.phase === 'setup') {
      const iAmReady = s.ready?.[me];
      parts.push(h('div', { class: 'turn', style: `--c:${meP.color}` }, iAmReady ? `⏳ Ждём ${otherP.icon}` : '🚢 Расставь корабли'));
      parts.push(h('div', { class: 'sea-boards' }, h('div', { class: 'sea-side' }, board('mine', s))));
      if (!iAmReady) {
        parts.push(h('div', { class: 'row' },
          h('button', { class: 'big-btn ghost', onclick: () => { sound('tap'); db.set(`${path}/fleet/${me}`, randomFleet()); } }, '🎲 Перемешать'),
          h('button', { class: 'big-btn', onclick: () => { sound('pop'); db.set(`${path}/ready/${me}`, true); } }, '✅ Готов!'),
        ));
      }
    } else {
      const mine = s.turn === me;
      const head = s.phase === 'over'
        ? h('div', { class: 'turn', style: `--c:${PLAYERS[s.winner].color}` }, `${PLAYERS[s.winner].icon} Победа!`)
        : h('div', { class: 'turn' + (mine ? ' pulse' : ''), style: `--c:${PLAYERS[s.turn].color}` }, mine ? '🎯 Стреляй!' : `Стреляет ${PLAYERS[s.turn].icon}`);
      parts.push(head);
      parts.push(h('div', { class: 'sea-boards' },
        h('div', { class: 'sea-side big' }, h('div', { class: 'sea-title' }, `Корабли ${otherP.icon}`), board('enemy', s)),
        h('div', { class: 'sea-side small' }, h('div', { class: 'sea-title' }, `Мои ${meP.icon}`), board('mine', s)),
      ));
      const score = h('div', { class: 'score' }, `${PLAYERS.kid.icon} ${s.score?.kid || 0} : ${s.score?.host || 0} ${PLAYERS.host.icon}`);
      parts.push(score);
      if (s.phase === 'over' && ctx.isHost) parts.push(h('div', { class: 'row' }, h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, fresh(s)); } }, '🔄 Новая игра')));
    }
    el.replaceChildren(...parts);
  }

  const unsub = db.onValue(path, (s) => {
    if (!s || !s.fleet?.host || !s.fleet?.kid) { initLater(path, (v) => v && v.fleet?.host && v.fleet?.kid, (v) => fresh(v)); return; }
    s.shots = { host: s.shots?.host || EMPTY, kid: s.shots?.kid || EMPTY };
    s.ready = s.ready || {};
    if (s.phase === 'setup' && s.ready.host && s.ready.kid && me === 'host') {
      db.update(path, { phase: 'battle', turn: 'kid' });
    }
    // звуки на выстрелы соперника
    const os = s.shots[other];
    if (!first && prevOtherShots && os !== prevOtherShots) {
      const diff = [...os].findIndex((ch, i) => ch !== prevOtherShots[i]);
      const sankNow = sunkShips(s.fleet[me], os).length > sunkShips(s.fleet[me], prevOtherShots).length;
      sound(sankNow ? 'sink' : diff >= 0 && os[diff] === 'x' ? 'boom' : 'splash');
    }
    const ms = s.shots[me];
    if (!first && state && ms !== state.shots[me]) {
      const before = sunkShips(s.fleet[other], state.shots[me]).length;
      const after = sunkShips(s.fleet[other], ms).length;
      const diff = [...ms].findIndex((ch, i) => ch !== state.shots[me][i]);
      sound(after > before ? 'sink' : diff >= 0 && ms[diff] === 'x' ? 'boom' : 'splash');
    }
    if (!first && s.winner && s.winner !== prevWinner) {
      // после звука потопления
      setTimeout(() => sound(s.winner === me ? 'yay' : 'fail'), 1500);
      if (s.winner === me) confetti();
    }
    prevOtherShots = os;
    prevWinner = s.winner;
    state = s;
    first = false;
    render(s);
  });
  return unsub;
}
