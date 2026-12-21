// Физика квеста отдельно от отрисовки: её же использует проверка уровней (tools/check-levels.mjs).
export const T = 40, COLS = 24, ROWS = 16, W = COLS * T, H = ROWS * T;
export const PW = 26, PH = 34;
export const RUN = 230, JUMP = 850, GRAV = 2200, MAXFALL = 900;

// Легенда клеток:
// # стена   L лава (гасит Капельку)   A вода (гасит Огонька)   G слизь (опасна обоим)
// R красная стенка: Огонёк проходит, Капелька нет   U синяя стенка: наоборот
// 1 2 3 плиты, I J K решётки (плита 1 открывает I и т.д.), r u кристаллы, f w двери, F W старт
export const HERO = {
  kid: { el: 'fire', start: 'F', door: 'f', gem: 'r', deadly: 'AG', wall: 'U', color: '#ff5a36', light: '#ffd166' },
  host: { el: 'water', start: 'W', door: 'w', gem: 'u', deadly: 'LG', wall: 'R', color: '#2f8bff', light: '#9ad7ff' },
};
const SOLID = '#LAG';
const GATE_PLATE = { I: '1', J: '2', K: '3' };

export function makeWorld(level) {
  const grid = level.map.map((row) => row.split(''));
  const items = [];
  grid.forEach((row, r) => row.forEach((ch, c) => { if ('ru123fwIJK'.includes(ch)) items.push({ ch, c, r }); }));
  const tileAt = (c, r) => (c < 0 || c >= COLS || r < 0 || r >= ROWS ? '#' : grid[r][c]);
  const find = (ch) => { for (let r = 0; r < ROWS; r++) { const c = grid[r].indexOf(ch); if (c >= 0) return [c, r]; } return [1, 1]; };
  const feetOn = (b, c, r) => b.x + PW > c * T + 4 && b.x < c * T + T - 4 && b.y + PH > r * T + T - 14 && b.y + PH <= r * T + T + 2;
  // bodies: игроки, которые сейчас на уровне; forced: решётки, которые считаем открытыми (для проверки уровней)
  const plateDown = (n, bodies) => items.some((it) => it.ch === n && bodies.some((b) => b && feetOn(b, it.c, it.r)));
  const gateOpen = (g, bodies, forced) => (forced && forced.has(g)) || plateDown(GATE_PLATE[g], bodies);
  const startPos = (who) => { const [c, r] = find(HERO[who].start); return { x: c * T + (T - PW) / 2, y: r * T + T - PH }; };
  return { grid, items, tileAt, find, feetOn, plateDown, gateOpen, startPos };
}

const overlapTiles = (x, y, fn) => {
  for (let r = Math.floor(y / T); r <= Math.floor((y + PH - 0.01) / T); r++)
    for (let c = Math.floor(x / T); c <= Math.floor((x + PW - 0.01) / T); c++) fn(c, r);
};

// Один шаг физики для игрока p. Возвращает 'dead', если наступил на опасную жидкость.
export function step(world, p, who, keys, dt, bodies, forced) {
  const hero = HERO[who];
  const isGate = (t) => t === 'I' || t === 'J' || t === 'K';
  // решётка закрылась, когда игрок стоял внутри: не застреваем в ней
  const ignore = new Set();
  overlapTiles(p.x, p.y, (c, r) => { if (isGate(world.tileAt(c, r))) ignore.add(c + ',' + r); });
  const solid = (c, r) => {
    const t = world.tileAt(c, r);
    if (SOLID.includes(t) || t === hero.wall) return true;
    if (isGate(t)) return !world.gateOpen(t, bodies, forced) && !ignore.has(c + ',' + r);
    return false;
  };

  const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.vx = dir * RUN;
  if (dir) p.f = dir;
  p.coyote = p.ground ? 0.1 : Math.max(0, (p.coyote || 0) - dt);
  p.buffer = Math.max(0, (p.buffer || 0) - dt);
  let jumped = false;
  if (p.buffer > 0 && p.coyote > 0) { p.vy = -JUMP; p.buffer = 0; p.coyote = 0; jumped = true; }
  if (!keys.jump && p.vy < -300) p.vy = -300; // короткий прыжок, если отпустить
  p.vy = Math.min(MAXFALL, (p.vy || 0) + GRAV * dt);

  p.x += p.vx * dt;
  overlapTiles(p.x, p.y, (c, r) => {
    if (!solid(c, r)) return;
    if (p.vx > 0) p.x = c * T - PW; else if (p.vx < 0) p.x = c * T + T;
  });
  p.y += p.vy * dt;
  p.ground = false;
  overlapTiles(p.x, p.y, (c, r) => {
    if (!solid(c, r)) return;
    if (p.vy > 0) { p.y = r * T - PH; p.vy = 0; p.ground = true; } else if (p.vy < 0) { p.y = r * T + T; p.vy = 0; }
  });
  if (!p.ground) {
    const r = Math.floor((p.y + PH + 1) / T);
    for (let c = Math.floor(p.x / T); c <= Math.floor((p.x + PW - 0.01) / T); c++) if (solid(c, r) && Math.abs(p.y + PH - r * T) < 1) p.ground = true;
  }
  if (p.ground) {
    const r = Math.round((p.y + PH) / T);
    for (let c = Math.floor((p.x + 4) / T); c <= Math.floor((p.x + PW - 4) / T); c++) {
      if (hero.deadly.includes(world.tileAt(c, r))) return 'dead';
    }
  }
  const door = world.items.find((it) => it.ch === hero.door);
  p.d = !!door && p.ground && p.x + PW / 2 > door.c * T && p.x + PW / 2 < door.c * T + T && Math.abs(p.y + PH - (door.r * T + T)) < 4;
  return jumped ? 'jump' : null;
}
