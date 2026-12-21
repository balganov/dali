// Проверка уровней квеста: перебирает движения героя (ходьба и прыжки с разным управлением)
// и считает, до каких мест он может добраться при заданных открытых решётках.
// Запуск: node tools/check-levels.mjs [номер уровня]
import { LEVELS } from '../js/levels.js';
import { T, PW, PH, makeWorld, step } from '../js/quest-engine.js';

const DT = 1 / 60;
const PROGRAMS = [];
for (const d1 of [-1, 0, 1]) for (const t1 of [0, 0.1, 0.2, 0.3, 0.45]) for (const d2 of [-1, 0, 1]) PROGRAMS.push({ jump: true, d1, t1, d2 });
for (const d1 of [-1, 1]) for (const t1 of [0.08, 0.2, 0.4]) for (const d2 of [-1, 0, 1]) PROGRAMS.push({ jump: false, d1, t1, d2 });

export function reach(world, who, open = [], partner = null) {
  const forced = new Set(open);
  const startP = { ...world.startPos(who), vx: 0, vy: 0, ground: true, f: 1 };
  const key = (p) => `${Math.round(p.x / 3)},${Math.round(p.y)}`;
  const seen = new Set([key(startP)]);
  const queue = [startP];
  const found = new Set();
  const gemTiles = world.items.filter((it) => it.ch === (who === 'kid' ? 'r' : 'u'));
  const note = (p) => {
    if (p.d) found.add('door');
    for (const it of world.items) if ('123'.includes(it.ch) && world.feetOn(p, it.c, it.r)) found.add(it.ch);
    for (const it of gemTiles) {
      const cx = it.c * T + T / 2, cy = it.r * T + T / 2;
      if (cx > p.x - 8 && cx < p.x + PW + 8 && cy > p.y - 8 && cy < p.y + PH + 8) found.add(`gem ${it.c},${it.r}`);
    }
  };
  while (queue.length) {
    const s = queue.shift();
    note(s);
    for (const pr of PROGRAMS) {
      const p = { ...s, buffer: pr.jump ? 0.15 : 0, coyote: 0.1 };
      let t = 0, dead = false;
      for (let i = 0; i < 200; i++) {
        const d = t < pr.t1 ? pr.d1 : pr.d2;
        const ev = step(world, p, who, { left: d < 0, right: d > 0, jump: pr.jump }, DT, [p, partner], forced);
        t += DT;
        if (ev === 'dead') { dead = true; break; }
        note(p);
        if (p.ground && t > Math.max(pr.t1, 0.05) && (pr.d2 === 0 || !pr.jump || t > 0.2)) break;
      }
      if (dead || !p.ground) continue;
      const k = key(p);
      if (seen.has(k)) continue;
      seen.add(k);
      queue.push({ x: p.x, y: p.y, vx: 0, vy: 0, ground: true, f: p.f });
    }
  }
  return found;
}

// Ожидания для каждого уровня: кто, при каких открытых решётках, куда должен дойти.
export const EXPECT = LEVELS.map((L) => L.check || []);

const only = process.argv[2] != null ? [+process.argv[2]] : LEVELS.map((_, i) => i);
let fail = 0;
for (const i of only) {
  const L = LEVELS[i];
  const world = makeWorld(L);
  console.log(`\nУровень ${i + 1} «${L.name}»`);
  for (const c of L.check || []) {
    const got = reach(world, c.who, c.open || []);
    const missing = c.reach.filter((x) => !got.has(x));
    const bad = (c.not || []).filter((x) => got.has(x));
    const ok = !missing.length && !bad.length;
    if (!ok) fail++;
    console.log(`  ${ok ? 'OK ' : 'ПЛОХО'} ${c.who} открыто[${(c.open || []).join('')}] → ${c.reach.join(', ')}${c.not ? ' / нельзя: ' + c.not.join(', ') : ''}` +
      (missing.length ? `  не дошёл: ${missing.join(', ')}` : '') + (bad.length ? `  но дошёл: ${bad.join(', ')}` : ''));
  }
  const gems = L.map.join('').split('').filter((ch) => ch === 'r' || ch === 'u').length;
  const all = new Set([...reach(world, 'kid', ['I', 'J', 'K']), ...reach(world, 'host', ['I', 'J', 'K'])]);
  const gotGems = [...all].filter((x) => x.startsWith('gem')).length;
  if (gotGems < gems) { fail++; console.log(`  ПЛОХО кристаллы: доступно ${gotGems} из ${gems}`); } else console.log(`  OK  кристаллы ${gems}`);
}
console.log(fail ? `\nПроблем: ${fail}` : '\nВсё проходимо');
process.exit(fail ? 1 : 0);
