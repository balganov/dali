// Крестики-нолики 3×3. Сын ставит ❌, папа ⭕.
const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const MARK = { son: '✖', dad: '◯' };

function fresh(starter = 'son', score = { son: 0, dad: 0 }) {
  return { board: '---------', turn: starter, starter, winner: null, line: null, score };
}

function judge(board) {
  for (const l of LINES) {
    const [a, b, c] = l;
    if (board[a] !== '-' && board[a] === board[b] && board[a] === board[c]) return { who: board[a] === 'x' ? 'son' : 'dad', line: l };
  }
  return board.includes('-') ? null : { who: 'draw', line: null };
}

export function mount(el, ctx) {
  const { db, base, me, h, PLAYERS, say, sound, confetti, addStar } = ctx;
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
      if (state && !state.winner && state.turn !== me) say('Сейчас ходит ' + (me === 'son' ? 'папа' : 'сын'));
      return;
    }
    const board = state.board.slice(0, i) + (me === 'son' ? 'x' : 'o') + state.board.slice(i + 1);
    const res = judge(board);
    const next = { ...state, board, turn: me === 'son' ? 'dad' : 'son' };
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
    const starter = state?.starter === 'son' ? 'dad' : 'son';
    db.set(path, fresh(starter, state?.score || { son: 0, dad: 0 }));
  }

  const unsub = db.onValue(path, (s) => {
    if (!s) { db.set(path, fresh()); return; }
    state = s;
    cells.forEach((c, i) => {
      const v = s.board[i];
      c.textContent = v === 'x' ? MARK.son : v === 'o' ? MARK.dad : '';
      c.style.color = v === 'x' ? PLAYERS.son.color : PLAYERS.dad.color;
      c.classList.toggle('filled', v !== '-');
      c.classList.toggle('win', !!s.line?.includes(i));
      c.classList.toggle('mine', !s.winner && s.turn === me && v === '-');
    });
    score.replaceChildren(
      h('span', { style: `color:${PLAYERS.son.color}` }, `${PLAYERS.son.icon} `, h('span', { class: 'mark' }, MARK.son), ` ${s.score?.son || 0}`),
      h('span', {}, ' : '),
      h('span', { style: `color:${PLAYERS.dad.color}` }, `${s.score?.dad || 0} `, h('span', { class: 'mark' }, MARK.dad), ` ${PLAYERS.dad.icon}`),
    );
    again.hidden = !s.winner;
    if (s.winner) {
      const txt = s.winner === 'draw' ? '🤝 Ничья!' : `${PLAYERS[s.winner].icon} Победа!`;
      turnBox.textContent = txt;
      turnBox.style.setProperty('--c', s.winner === 'draw' ? '#888' : PLAYERS[s.winner].color);
      if (!first && lastWinner !== s.winner) {
        if (s.winner === 'draw') { say('Ничья! Звезда за игру!'); sound('star'); }
        else {
          sound('win'); confetti();
          say(s.winner === me ? 'Ура, победа!' : (me === 'son' ? 'Папа выиграл. Звезда за игру!' : 'Сын выиграл!'));
        }
      }
    } else {
      const mine = s.turn === me;
      turnBox.replaceChildren(...(mine ? ['Твой ход ', h('span', { class: 'mark' }, MARK[me])] : [`Ходит ${PLAYERS[s.turn].icon}`]));
      turnBox.style.setProperty('--c', PLAYERS[s.turn].color);
      if (mine && lastTurn !== null && lastTurn !== s.turn) say('Твой ход!');
    }
    turnBox.classList.toggle('pulse', !s.winner && s.turn === me);
    lastWinner = s.winner;
    lastTurn = s.winner ? null : s.turn;
    first = false;
  });
  return unsub;
}
