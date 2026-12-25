// Крестики-нолики 3×3. Ребёнок ставит ✖, взрослый ◯.
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const MARK = { kid: '✖', host: '◯' };

function fresh(starter = 'kid', score = { kid: 0, host: 0 }) {
  return { board: '---------', turn: starter, starter, winner: null, line: null, score };
}

function judge(board) {
  for (const l of LINES) {
    const [a, b, c] = l;
    if (board[a] !== '-' && board[a] === board[b] && board[a] === board[c]) return { who: board[a] === 'x' ? 'kid' : 'host', line: l };
  }
  return board.includes('-') ? null : { who: 'draw', line: null };
}

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/ttt';
  let state = null;
  let lastWinner = null;
  let lastTurn = null;
  let first = true;

  const turnBox = h('div', { class: 'turn' });
  const grid = h('div', { class: 'ttt-grid' });
  const cells = Array.from({ length: 9 }, (_, i) => {
    const c = h('button', { class: 'ttt-cell', onclick: () => play(i) });
    grid.append(c);
    return c;
  });
  const score = h('div', { class: 'score' });
  const again = h('button', { class: 'big-btn again', hidden: '', onclick: restart }, '🔄 Ещё раз');
  el.append(turnBox, grid, score, again);

  function play(i) {
    if (!state || state.winner || state.turn !== me || state.board[i] !== '-') {
      if (state && !state.winner && state.turn !== me) sound('wrong');
      return;
    }
    const board = state.board.slice(0, i) + (me === 'kid' ? 'x' : 'o') + state.board.slice(i + 1);
    const res = judge(board);
    const next = { ...state, board, turn: me === 'kid' ? 'host' : 'kid' };
    if (res) {
      next.winner = res.who;
      next.line = res.line;
      if (res.who !== 'draw') next.score = { ...state.score, [res.who]: (state.score?.[res.who] || 0) + 1 };
      addStar(1); // звезда в общую копилку за каждую партию
    }
    sound('pop');
    db.set(path, next);
  }

  function restart() {
    sound('tap');
    const starter = state?.starter === 'kid' ? 'host' : 'kid';
    db.set(path, fresh(starter, state?.score || { kid: 0, host: 0 }));
  }

  const unsub = db.onValue(path, (s) => {
    if (!s || !['host', 'kid'].includes(s.turn)) { initLater(path, (v) => v && ['host', 'kid'].includes(v.turn), (v) => fresh('kid', v?.score || undefined)); return; } // счёт сохраняется
    state = s;
    cells.forEach((c, i) => {
      const v = s.board[i];
      c.textContent = v === 'x' ? MARK.kid : v === 'o' ? MARK.host : '';
      c.style.color = v === 'x' ? PLAYERS.kid.color : PLAYERS.host.color;
      c.classList.toggle('filled', v !== '-');
      c.classList.toggle('win', !!s.line?.includes(i));
      c.classList.toggle('mine', !s.winner && s.turn === me && v === '-');
    });
    score.replaceChildren(
      h('span', { style: `color:${PLAYERS.kid.color}` }, `${PLAYERS.kid.icon} `, h('span', { class: 'mark' }, MARK.kid), ` ${s.score?.kid || 0}`),
      h('span', {}, ' : '),
      h('span', { style: `color:${PLAYERS.host.color}` }, `${s.score?.host || 0} `, h('span', { class: 'mark' }, MARK.host), ` ${PLAYERS.host.icon}`),
    );
    again.hidden = !s.winner || !ctx.isHost; // новую партию начинает взрослый
    if (s.winner) {
      const txt = s.winner === 'draw' ? '🤝 Ничья!' : `${PLAYERS[s.winner].icon} Победа!`;
      turnBox.textContent = txt;
      turnBox.style.setProperty('--c', s.winner === 'draw' ? '#888' : PLAYERS[s.winner].color);
      if (!first && lastWinner !== s.winner) {
        if (s.winner === 'draw') sound('star');
        else {
          if (s.winner === me) { sound('yay'); confetti(); } else sound('fail');
        }
      }
    } else {
      const mine = s.turn === me;
      turnBox.replaceChildren(...(mine ? ['Твой ход ', h('span', { class: 'mark' }, MARK[me])] : [`Ходит ${PLAYERS[s.turn].icon}`]));
      turnBox.style.setProperty('--c', PLAYERS[s.turn].color);
      if (mine && lastTurn !== null && lastTurn !== s.turn) sound('tap');
    }
    turnBox.classList.toggle('pulse', !s.winner && s.turn === me);
    lastWinner = s.winner;
    lastTurn = s.winner ? null : s.turn;
    first = false;
  });
  return unsub;
}
