// Кооп-квест «Огонь и Вода» (своя игра). Ребёнок играет Огоньком, взрослый — Капелькой.
// Огонёк спокойно ходит по лаве, но гаснет в воде. Капелька наоборот. Зелёная слизь опасна обоим.
// Плиты открывают решётки, пока на них кто-то стоит. Цветные стенки пропускают только своего героя.
// Уровень пройден, когда оба стоят у своих дверей.
import { LEVELS } from '../levels.js';
import { celebrate, warmPhotos } from '../photos.js';
import { T, COLS, ROWS, W, H, PW, PH, HERO, makeWorld, step } from '../quest-engine.js';

const GATE_COLOR = { I: '#ffca28', J: '#ab47bc', K: '#26c6da' };
const PLATE_COLOR = { 1: '#ffca28', 2: '#ab47bc', 3: '#26c6da' };

export function mount(el, ctx) {
  const { initLater, db, base, me, other, h, PLAYERS, sound, confetti, addStar, isHost } = ctx;
  const path = base + '/quest';
  const mine = HERO[me], theirs = HERO[other];

  let qs = { level: 0 };
  let world = null;
  let levelIdx = -1;
  let gems = {};
  const remote = { x: 0, y: 0, tx: 0, ty: 0, f: 1, d: false, seen: 0, l: -1 };
  const p = { x: 0, y: 0, vx: 0, vy: 0, f: 1, ground: false, coyote: 0, buffer: 0, dead: 0, d: false };
  const keys = { left: false, right: false, jump: false };
  if (db.mode === 'local') window.__quest = { p, keys }; // для автоматической проверки

  // ---------- интерфейс ----------
  const canvas = h('canvas', { class: 'quest-canvas' });
  const g = canvas.getContext('2d');
  const stageEl = h('div', { class: 'quest-stage' }, canvas);
  const header = h('div', { class: 'quest-head' });
  const overlay = h('div', { class: 'quest-overlay', hidden: true });
  // Кнопки на экране. Каждое касание помним отдельно и отпускаем по любому сигналу «палец убран»
  // (на телефонах событие отпускания иногда приходит не кнопке, и герой продолжал идти сам).
  const held = new Map(); // pointerId -> key
  const kbd = {};
  const syncKeys = () => { for (const k of ['left', 'right', 'jump']) keys[k] = !!kbd[k] || [...held.values()].includes(k); };
  const release = (e) => { if (held.delete(e.pointerId)) syncKeys(); };
  const releaseAll = () => { held.clear(); syncKeys(); };
  const btn = (label, key, cls) => {
    const b = h('button', { class: 'pad ' + cls }, label);
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { b.releasePointerCapture(e.pointerId); } catch { /* нет захвата */ }
      if (key === 'jump' && !keys.jump) p.buffer = 0.15;
      held.set(e.pointerId, key); syncKeys();
    });
    b.addEventListener('pointerleave', release);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    return b;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  const onTouchEnd = (e) => { if (!e.touches.length) releaseAll(); };
  window.addEventListener('touchend', onTouchEnd);
  window.addEventListener('touchcancel', onTouchEnd);
  const pads = h('div', { class: 'pads' },
    h('div', { class: 'pad-group' }, btn('◀', 'left', 'l'), btn('▶', 'right', 'r')),
    h('div', { class: 'pad-group' }, btn('⬆', 'jump', 'j')));
  stageEl.append(overlay);
  el.append(header, stageEl, pads);

  const KEYMAP = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump' };
  const kd = (e) => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); if (k === 'jump' && !keys.jump) p.buffer = 0.15; kbd[k] = true; syncKeys(); };
  const ku = (e) => { const k = KEYMAP[e.code]; if (!k) return; e.preventDefault(); kbd[k] = false; syncKeys(); };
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

  function goLevel(i) { sound('tap'); db.set(path, { level: i, done: qs.done || {}, won: false, gems: null }); }
  function renderHeader() {
    const done = qs.done || {};
    header.replaceChildren(
      h('div', { class: 'who' }, `${PLAYERS[me].icon} = ${mine.el === 'fire' ? '🔥 Огонёк' : '💧 Капелька'}`),
      h('div', { class: 'levels' }, LEVELS.map((L, i) =>
        h('button', { class: 'lvl' + (i === qs.level ? ' on' : '') + (done[i] ? ' done' : ''), title: L.name, onclick: () => goLevel(i) }, String(i + 1)))),
      h('div', { class: 'lvl-name' }, LEVELS[qs.level]?.name || ''),
      h('button', { class: 'small-btn ghost', title: 'Вернуться в начало', onclick: () => { sound('tap'); respawn(); } }, '🔄'),
    );
  }
  function showOverlay(won) {
    overlay.hidden = !won;
    if (!won) return;
    const next = qs.level + 1 < LEVELS.length ? qs.level + 1 : null;
    overlay.replaceChildren(
      h('div', { class: 'quest-win' },
        h('div', { class: 'big' }, next != null ? '🎉' : '🏆'),
        h('div', {}, next != null ? 'Уровень пройден! 🎁' : 'Все уровни пройдены! 🎁'),
        ...(next != null ? [h('button', { class: 'big-btn', onclick: () => goLevel(next) }, '➡️ Дальше')] : []),
      ));
  }

  // ---------- уровень ----------
  function loadLevel(i) {
    levelIdx = i;
    world = makeWorld(LEVELS[i]);
    respawn();
    const s = world.startPos(other);
    Object.assign(remote, { x: s.x, tx: s.x, y: s.y, ty: s.y, d: false });
  }
  function respawn() { Object.assign(p, world.startPos(me), { vx: 0, vy: 0, ground: false, dead: 0 }); }
  const bodies = () => [p.dead > 0 ? null : p, remote.seen && remote.l === levelIdx ? remote : null];

  function tick(dt) {
    if (p.dead > 0) { p.dead -= dt; if (p.dead <= 0) respawn(); return; }
    const ev = step(world, p, me, keys, dt, bodies());
    if (ev === 'jump') sound('jump');
    if (ev === 'dead') { p.dead = 0.8; sound('die'); return; }
    for (const it of world.items) {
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
      g.fillStyle = t === 'L' ? '#ff7043' : t === 'A' ? '#29b6f6' : '#7cb342';
      g.beginPath(); g.moveTo(x, y + 14);
      for (let k = 0; k <= 4; k++) g.quadraticCurveTo(x + k * 10 - 5, y + 6 + Math.sin(tAnim * 4 + c + k) * 3, x + k * 10, y + 10);
      g.lineTo(x + T, y + 16); g.lineTo(x, y + 16); g.fill();
      g.fillRect(x, y + 10, T, 8);
    } else if (t === 'R' || t === 'U') {
      g.fillStyle = t === 'R' ? 'rgba(255,90,54,.55)' : 'rgba(47,139,255,.55)';
      g.fillRect(x + 6, y, T - 12, T);
      g.strokeStyle = t === 'R' ? '#ff5a36' : '#2f8bff'; g.lineWidth = 3;
      g.strokeRect(x + 6, y + 1, T - 12, T - 2);
      g.font = '18px serif'; g.textAlign = 'center'; g.fillText(t === 'R' ? '🔥' : '💧', x + T / 2, y + T / 2 + 6);
    } else if (t === 'I' || t === 'J' || t === 'K') {
      const open = world.gateOpen(t, bodies());
      g.fillStyle = open ? 'rgba(120,144,156,.18)' : '#78909c';
      for (let k = 0; k < 4; k++) g.fillRect(x + 4 + k * 9, open ? y + T - 6 : y, 5, open ? 6 : T);
      g.fillStyle = GATE_COLOR[t]; g.fillRect(x, y, T, 4);
    } else if (t === '1' || t === '2' || t === '3') {
      const on = world.plateDown(t, bodies());
      g.fillStyle = PLATE_COLOR[t];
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
    g.beginPath();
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
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const t = world.grid[r][c]; if (t !== '.' && t !== 'F' && t !== 'W') drawTile(c, r, t); }
    drawHero(remote.x, remote.y, theirs, remote.f, !remote.seen || Date.now() - remote.seen > 4000 || remote.l !== levelIdx);
    if (p.dead > 0) {
      g.globalAlpha = Math.max(0, p.dead); g.font = '34px serif'; g.textAlign = 'center';
      g.fillText('💨', p.x + PW / 2, p.y + PH); g.globalAlpha = 1;
    } else drawHero(p.x, p.y, mine, p.f, false);
    const total = world.items.filter((it) => it.ch === 'r' || it.ch === 'u').length;
    g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillStyle = '#fff';
    g.fillText(`💎 ${Object.keys(gems).length}/${total}`, 12, 28);
  }

  // ---------- цикл ----------
  let raf = 0, last = performance.now(), acc = 0, sendAt = 0, lastSent = '', lastBeat = 0;
  function frame(now, visible) {
    if (!world) return;
    acc = Math.min(0.25, acc + (now - last) / 1000);
    last = now;
    tAnim = now / 1000;
    while (acc >= 1 / 60) { if (!qs.won) tick(1 / 60); acc -= 1 / 60; }
    remote.x += (remote.tx - remote.x) * 0.35;
    remote.y += (remote.ty - remote.y) * 0.35;
    if (visible) draw();
    if (now > sendAt) {
      sendAt = now + 66;
      const msg = { x: Math.round(p.x), y: Math.round(p.y), f: p.f, d: !!p.d, l: levelIdx, t: Date.now() };
      const key = `${msg.x},${msg.y},${msg.f},${msg.d},${msg.l}`;
      if (key !== lastSent || now - lastBeat > 1000) { lastSent = key; lastBeat = now; db.set(`${base}/questpos/${me}`, msg); }
    }
    // уровень пройден: замечает любой из двоих (звёзды начисляет только взрослый, см. onValue)
    if (!qs.won && p.d && remote.d && remote.l === levelIdx && remote.seen && Date.now() - remote.seen < 3000) {
      qs.won = true;
      db.update(path, { won: true, ['done/' + levelIdx]: true });
    }
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    if (!document.hidden) frame(now, true);
  }
  raf = requestAnimationFrame(loop);
  // Свёрнутая вкладка: браузер останавливает requestAnimationFrame и замедляет таймеры,
  // поэтому игра продолжает идти по сигналам фонового потока (Worker их не замедляет).
  let worker = null;
  try {
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33);'], { type: 'text/javascript' }));
    worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = () => { if (document.hidden) frame(performance.now(), false); };
  } catch { worker = null; }
  const releaseKeys = () => { held.clear(); for (const k in kbd) kbd[k] = false; syncKeys(); };
  const onVis = () => { releaseKeys(); last = performance.now(); acc = 0; };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('blur', releaseKeys);

  // ---------- синхронизация ----------
  let wasWon = false, firstSnap = true;
  warmPhotos(ctx);
  const valid = (v) => v && v.level != null && LEVELS[v.level];
  const unsubs = [
    db.onValue(path, (s) => {
      if (!valid(s)) { initLater(path, valid, (v) => ({ ...(v || {}), level: 0, won: false })); return; }
      const changed = s.level !== levelIdx;
      qs = { level: s.level, done: s.done || {}, won: !!s.won };
      gems = { ...(s.gems || {}) };
      if (changed) loadLevel(s.level);
      renderHeader();
      showOverlay(qs.won);
      if (qs.won && !wasWon && !firstSnap) {
        if (s.level === LEVELS.length - 1) celebrate(ctx, 'quest-' + JSON.stringify(s)); // последний уровень — праздник с фото
        else { sound('yay', JSON.stringify(s)); confetti(); }
        if (isHost) addStar(3, 'quest');
      }
      wasWon = qs.won;
      firstSnap = false;
    }),
    db.onValue(`${base}/questpos/${other}`, (v) => {
      if (!v) return;
      remote.l = v.l;
      if (v.l !== levelIdx) return;
      remote.tx = v.x; remote.ty = v.y; remote.f = v.f; remote.d = !!v.d;
      if (!remote.seen) { remote.x = v.x; remote.y = v.y; }
      remote.seen = Date.now();
    }),
  ];

  return () => {
    cancelAnimationFrame(raf);
    worker?.terminate();
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('blur', releaseKeys);
    unsubs.forEach((u) => u());
    ro.disconnect();
    window.removeEventListener('keydown', kd);
    window.removeEventListener('pointerup', release); window.removeEventListener('pointercancel', release);
    window.removeEventListener('touchend', onTouchEnd); window.removeEventListener('touchcancel', onTouchEnd);
    window.removeEventListener('keyup', ku);
  };
}
