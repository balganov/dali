// Кооп-квест «Огонь и Вода» (своя игра). Ребёнок играет Огоньком, взрослый — Капелькой.
// Огонёк спокойно ходит по лаве, но гаснет в воде. Капелька наоборот. Зелёная слизь опасна обоим.
// Плиты открывают решётки, пока на них кто-то стоит. Уровень пройден, когда оба стоят у своих дверей.
import { LEVELS } from '../levels.js';

const T = 40, COLS = 24, ROWS = 16, W = COLS * T, H = ROWS * T;
const PW = 26, PH = 34;
const RUN = 230, JUMP = 850, GRAV = 2200, MAXFALL = 900;
const SOLID = new Set(['#', 'L', 'A', 'G']);
const GATE_OF = { I: '1', J: '2' };
const HERO = {
  kid: { el: 'fire', start: 'F', door: 'f', gem: 'r', deadly: new Set(['A', 'G']), color: '#ff5a36', light: '#ffd166' },
  host: { el: 'water', start: 'W', door: 'w', gem: 'u', deadly: new Set(['L', 'G']), color: '#2f8bff', light: '#9ad7ff' },
};

function parse(level) {
  const grid = level.map.map((row) => row.split(''));
  const find = (ch) => { for (let r = 0; r < ROWS; r++) { const c = grid[r].indexOf(ch); if (c >= 0) return [c, r]; } return [1, 1]; };
  const items = [];
  grid.forEach((row, r) => row.forEach((ch, c) => { if ('ru12fwIJ'.includes(ch)) items.push({ ch, c, r }); }));
  return { grid, find, items };
}

export function mount(el, ctx) {
  const { initLater, db, base, me, other, h, PLAYERS, sound, confetti, addStar, isHost } = ctx;
  const path = base + '/quest';
  const mine = HERO[me], theirs = HERO[other];

  let qs = { level: 0 }; // состояние квеста из базы
  let lvl = null;        // разобранный уровень
  let levelIdx = -1;
  let gems = {};
  const remote = { x: 0, y: 0, tx: 0, ty: 0, f: 1, d: false, seen: 0 };
  const p = { x: 0, y: 0, vx: 0, vy: 0, f: 1, ground: false, coyote: 0, buffer: 0, dead: 0, d: false };
  const keys = { left: false, right: false, jump: false };
  if (db.mode === 'local') window.__quest = { p, keys }; // для автоматической проверки уровней

  // ---------- интерфейс ----------
  const canvas = h('canvas', { class: 'quest-canvas' });
  const g = canvas.getContext('2d');
  const stageEl = h('div', { class: 'quest-stage' }, canvas);
  const header = h('div', { class: 'quest-head' });
  const overlay = h('div', { class: 'quest-overlay', hidden: true });
  const btn = (label, key, cls) => {
    const b = h('button', { class: 'pad ' + cls }, label);
    const on = (e) => { e.preventDefault(); keys[key] = true; if (key === 'jump') p.buffer = 0.15; };
    const off = (e) => { e.preventDefault(); keys[key] = false; };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointerleave', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  const pads = h('div', { class: 'pads' },
    h('div', { class: 'pad-group' }, btn('◀', 'left', 'l'), btn('▶', 'right', 'r')),
    h('div', { class: 'pad-group' }, btn('⬆', 'jump', 'j')));
  stageEl.append(overlay);
  el.append(header, stageEl, pads);

  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
  const kd = (e) => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); if (k === 'jump' && !keys.jump) p.buffer = 0.15; keys[k] = true; };
  const ku = (e) => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); keys[k] = false; };
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);

  let scale = 1;
  function fit() {
    const r = stageEl.getBoundingClientRect();
    scale = Math.max(0.2, Math.min(r.width / W, r.height / H));
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  }
  const ro = new ResizeObserver(fit);
  ro.observe(stageEl);

  function renderHeader() {
    const done = qs.done || {};
    header.replaceChildren(
      h('div', { class: 'who' }, `${PLAYERS[me].icon} = ${mine.el === 'fire' ? '🔥 Огонёк' : '💧 Капелька'}`),
      h('div', { class: 'levels' }, LEVELS.map((L, i) =>
        h('button', {
          class: 'lvl' + (i === qs.level ? ' on' : '') + (done[i] ? ' done' : ''),
          onclick: () => { sound('tap'); db.set(path, { level: i, done, won: false, gems: null }); },
        }, done[i] ? '✅' : String(i + 1)))),
      h('button', { class: 'small-btn ghost', title: 'Вернуться в начало', onclick: () => { sound('tap'); respawn(); } }, '🔄'),
    );
  }

  function showOverlay(won) {
    overlay.hidden = !won;
    if (!won) return;
    const next = qs.level + 1 < LEVELS.length ? qs.level + 1 : null;
    overlay.replaceChildren(
      h('div', { class: 'quest-win' },
        h('div', { class: 'big' }, '🎉'),
        h('div', {}, 'Уровень пройден! +3 ⭐'),
        next != null
          ? h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, { level: next, done: qs.done || {}, won: false, gems: null }); } }, '➡️ Дальше')
          : h('div', {}, '🏆 Все уровни пройдены!'),
      ));
  }

  // ---------- уровень ----------
  function loadLevel(i) {
    levelIdx = i;
    lvl = parse(LEVELS[i]);
    respawn();
    const [rc, rr] = lvl.find(theirs.start);
    remote.x = remote.tx = rc * T + (T - PW) / 2;
    remote.y = remote.ty = rr * T + T - PH;
  }
  function respawn() {
    const [c, r] = lvl.find(mine.start);
    Object.assign(p, { x: c * T + (T - PW) / 2, y: r * T + T - PH, vx: 0, vy: 0, ground: false, dead: 0 });
  }

  const tileAt = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? '#' : lvl.grid[r][c]);
  const feetOn = (x, y, c, r) => x + PW > c * T + 4 && x < c * T + T - 4 && y + PH > r * T + T - 14 && y + PH <= r * T + T + 2;
  function platePressed(n) {
    return lvl.items.some((it) => it.ch === n && (feetOn(p.x, p.y, it.c, it.r) || (remote.seen && feetOn(remote.x, remote.y, it.c, it.r))));
  }
  function gateOpen(ch) { return platePressed(GATE_OF[ch]); }

  let ignore = new Set();
  function solid(c, r) {
    const t = tileAt(c, r);
    if (SOLID.has(t)) return true;
    if (t === 'I' || t === 'J') return !gateOpen(t) && !ignore.has(c + ',' + r);
    return false;
  }
  const overlapTiles = (x, y, fn) => {
    for (let r = Math.floor(y / T); r <= Math.floor((y + PH - 0.01) / T); r++)
      for (let c = Math.floor(x / T); c <= Math.floor((x + PW - 0.01) / T); c++) fn(c, r);
  };

  function step(dt) {
    if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) respawn(); return; }
    // решётка закрылась, когда игрок стоял внутри: не застреваем
    ignore = new Set();
    overlapTiles(p.x, p.y, (c, r) => { const t = tileAt(c, r); if (t === 'I' || t === 'J') ignore.add(c + ',' + r); });

    const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    p.vx = dir * RUN;
    if (dir) p.f = dir;
    p.coyote = p.ground ? 0.1 : Math.max(0, p.coyote - dt);
    p.buffer = Math.max(0, p.buffer - dt);
    if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP; p.buffer = 0; p.coyote = 0; sound('jump'); }
    if (!keys.jump && p.vy < -300) p.vy = -300; // короткий прыжок, если отпустить
    p.vy = Math.min(MAXFALL, p.vy + GRAV * dt);

    // по горизонтали
    p.x += p.vx * dt;
    overlapTiles(p.x, p.y, (c, r) => {
      if (!solid(c, r)) return;
      if (p.vx > 0) p.x = c * T - PW; else if (p.vx < 0) p.x = c * T + T;
    });
    // по вертикали
    p.y += p.vy * dt;
    p.ground = false;
    overlapTiles(p.x, p.y, (c, r) => {
      if (!solid(c, r)) return;
      if (p.vy > 0) { p.y = r * T - PH; p.vy = 0; p.ground = true; } else if (p.vy < 0) { p.y = r * T + T; p.vy = 0; }
    });
    if (!p.ground) { // стоим ровно на полу?
      const r = Math.floor((p.y + PH + 1) / T);
      for (let c = Math.floor(p.x / T); c <= Math.floor((p.x + PW - 0.01) / T); c++) if (solid(c, r) && Math.abs(p.y + PH - r * T) < 1) p.ground = true;
    }

    // опасные жидкости под ногами
    if (p.ground) {
      const r = Math.round((p.y + PH) / T);
      for (let c = Math.floor((p.x + 4) / T); c <= Math.floor((p.x + PW - 4) / T); c++) {
        if (mine.deadly.has(tileAt(c, r))) { p.dead = 0.8; sound('die'); return; }
      }
    }

    // кристаллы
    for (const it of lvl.items) {
      if (it.ch !== mine.gem) continue;
      const key = `${it.c}_${it.r}`;
      if (gems[key]) continue;
      const cx = it.c * T + T / 2, cy = it.r * T + T / 2;
      if (cx > p.x - 8 && cx < p.x + PW + 8 && cy > p.y - 8 && cy < p.y + PH + 8) {
        gems[key] = me;
        db.set(`${path}/gems/${key}`, me);
        sound('gem');
      }
    }

    // у своей двери?
    const door = lvl.items.find((it) => it.ch === mine.door);
    p.d = !!door && p.ground && p.x + PW / 2 > door.c * T && p.x + PW / 2 < door.c * T + T && Math.abs(p.y + PH - (door.r * T + T)) < 4;
  }

  // ---------- рисование ----------
  let tAnim = 0;
  function drawTile(c, r, t) {
    const x = c * T, y = r * T;
    if (t === '#') {
      g.fillStyle = '#8d6e63'; g.fillRect(x, y, T, T);
      g.fillStyle = '#a1887f'; g.fillRect(x + 2, y + 2, T - 4, 6);
      g.strokeStyle = '#6d4c41'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, T - 2, T - 2);
    } else if (t === 'L' || t === 'A' || t === 'G') {
      g.fillStyle = '#6d4c41'; g.fillRect(x, y, T, T);
      const col = t === 'L' ? '#ff7043' : t === 'A' ? '#29b6f6' : '#7cb342';
      g.fillStyle = col;
      g.beginPath(); g.moveTo(x, y + 14);
      for (let k = 0; k <= 4; k++) g.quadraticCurveTo(x + k * 10 - 5, y + 6 + Math.sin(tAnim * 4 + c + k) * 3, x + k * 10, y + 10);
      g.lineTo(x + T, y + 16); g.lineTo(x, y + 16); g.fill();
      g.fillRect(x, y + 10, T, 8);
    } else if (t === 'I' || t === 'J') {
      const open = gateOpen(t);
      g.fillStyle = open ? 'rgba(120,144,156,.18)' : '#78909c';
      for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 9, open ? y + T - 6 : y, 5, open ? 6 : T);
      g.fillStyle = t === 'I' ? '#ffca28' : '#ab47bc'; g.fillRect(x, y, T, 4);
    } else if (t === '1' || t === '2') {
      const on = platePressed(t);
      g.fillStyle = t === '1' ? '#ffca28' : '#ab47bc';
      g.fillRect(x + 4, y + T - (on ? 4 : 9), T - 8, on ? 4 : 9);
    } else if (t === 'f' || t === 'w') {
      const hero = t === 'f' ? HERO.kid : HERO.host;
      g.fillStyle = hero.color; g.globalAlpha = 0.85;
      g.beginPath(); g.roundRect(x + 2, y - T + 6, T - 4, 2 * T - 6, [18, 18, 0, 0]); g.fill();
      g.globalAlpha = 1; g.fillStyle = '#3e2723'; g.beginPath(); g.roundRect(x + 8, y - T + 14, T - 16, 2 * T - 14, [12, 12, 0, 0]); g.fill();
      g.font = '22px serif'; g.textAlign = 'center'; g.fillText(t === 'f' ? '🔥' : '💧', x + T / 2, y + 2);
    } else if ((t === 'r' || t === 'u') && !gems[`${c}_${r}`]) {
      const cx = x + T / 2, cy = y + T / 2 + Math.sin(tAnim * 3 + c) * 3;
      g.fillStyle = t === 'r' ? '#ff3d00' : '#00b0ff';
      g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx + 10, cy - 2); g.lineTo(cx, cy + 12); g.lineTo(cx - 10, cy - 2); g.closePath(); g.fill();
      g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx + 4, cy - 2); g.lineTo(cx - 4, cy - 2); g.fill();
    }
  }
  function drawHero(x, y, hero, facing, ghost) {
    g.globalAlpha = ghost ? 0.4 : 1;
    const cx = x + PW / 2;
    g.fillStyle = hero.color;
    g.beginPath(); g.roundRect(x, y + 8, PW, PH - 8, 10); g.fill();
    g.beginPath(); // макушка: язычки пламени или капля
    if (hero.el === 'fire') {
      const wob = Math.sin(tAnim * 12) * 2;
      g.moveTo(x + 2, y + 12); g.lineTo(x + 6, y - 2 + wob); g.lineTo(x + 11, y + 6); g.lineTo(cx, y - 8 - wob);
      g.lineTo(x + PW - 11, y + 6); g.lineTo(x + PW - 6, y - 2 + wob); g.lineTo(x + PW - 2, y + 12);
    } else {
      g.moveTo(x + 3, y + 14); g.quadraticCurveTo(cx, y - 14, x + PW - 3, y + 14);
    }
    g.fill();
    g.fillStyle = hero.light; g.beginPath(); g.roundRect(x + 4, y + 14, PW - 8, 8, 4); g.fill();
    g.fillStyle = '#fff';
    const ex = facing > 0 ? 3 : -3;
    g.beginPath(); g.arc(cx - 5 + ex, y + 18, 4, 0, 7); g.arc(cx + 5 + ex, y + 18, 4, 0, 7); g.fill();
    g.fillStyle = '#222';
    g.beginPath(); g.arc(cx - 5 + ex * 1.4, y + 18, 2, 0, 7); g.arc(cx + 5 + ex * 1.4, y + 18, 2, 0, 7); g.fill();
    g.globalAlpha = 1;
  }
  function draw() {
    g.fillStyle = '#263238'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#2e3d45';
    for (let r = 0; r < ROWS; r += 2) for (let c = (r / 2) % 2; c < COLS; c += 2) g.fillRect(c * T, r * T, T, T);
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = lvl.grid[r][c]; if (t !== '.' && t !== 'F' && t !== 'W') drawTile(c, r, t); }
    drawHero(remote.x, remote.y, theirs, remote.f, !remote.seen || Date.now() - remote.seen > 4000);
    if (p.dead > 0) {
      g.globalAlpha = Math.max(0, p.dead); g.font = '34px serif'; g.textAlign = 'center';
      g.fillText('💨', p.x + PW / 2, p.y + PH); g.globalAlpha = 1;
    } else drawHero(p.x, p.y, mine, p.f, false);
    // счётчик кристаллов
    const total = lvl.items.filter((it) => it.ch === 'r' || it.ch === 'u').length;
    const got = Object.keys(gems).length;
    g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff';
    g.fillText(`💎 ${got}/${total}`, 12, 28);
  }

  // ---------- цикл ----------
  let raf = 0, last = performance.now(), acc = 0, sendAt = 0, lastSent = '';
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!lvl) return;
    acc = Math.min(0.25, acc + (now - last) / 1000);
    last = now;
    tAnim = now / 1000;
    while (acc >= 1 / 60) { if (!qs.won) step(1 / 60); acc -= 1 / 60; }
    remote.x += (remote.tx - remote.x) * 0.35;
    remote.y += (remote.ty - remote.y) * 0.35;
    draw();
    if (now > sendAt) {
      sendAt = now + 66;
      const msg = { x: Math.round(p.x), y: Math.round(p.y), f: p.f, d: p.d, l: levelIdx, t: Date.now() };
      const key = `${msg.x},${msg.y},${msg.f},${msg.d},${msg.l}`;
      if (key !== lastSent || now % 1000 < 70) { lastSent = key; db.set(`${base}/questpos/${me}`, msg); }
    }
    // уровень пройден: проверяет взрослый, чтобы звёзды не начислились дважды
    if (isHost && !qs.won && p.d && remote.d && remote.l === levelIdx && remote.seen && Date.now() - remote.seen < 3000) {
      qs.won = true;
      db.update(path, { won: true, ['done/' + levelIdx]: true });
      addStar(3);
    }
  }
  raf = requestAnimationFrame(loop);

  // ---------- синхронизация ----------
  let wasWon = false;
  const unsubs = [
    db.onValue(path, (s) => {
      if (!s || s.level == null || !LEVELS[s.level]) { initLater(path, (v) => v && v.level != null && LEVELS[v.level], (v) => ({ ...(v || {}), level: 0, won: false })); return; }
      const changed = s.level !== levelIdx;
      qs = { level: s.level, done: s.done || {}, won: !!s.won };
      gems = { ...(s.gems || {}) };
      if (changed) loadLevel(s.level);
      renderHeader();
      showOverlay(qs.won);
      if (qs.won && !wasWon) { sound('win'); confetti(); }
      wasWon = qs.won;
    }),
    db.onValue(`${base}/questpos/${other}`, (v) => {
      if (!v || v.l !== levelIdx) return;
      remote.tx = v.x; remote.ty = v.y; remote.f = v.f; remote.d = !!v.d; remote.l = v.l;
      if (!remote.seen) { remote.x = v.x; remote.y = v.y; }
      remote.seen = Date.now();
    }),
  ];

  return () => {
    cancelAnimationFrame(raf);
    unsubs.forEach((u) => u());
    ro.disconnect();
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
  };
}
