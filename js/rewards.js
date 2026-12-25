// Награды: звёзды, сундуки, альбом стикеров (наши фото) и магазин скинов.
// Всё хранится в комнате: rooms/<id>/stars — общие звёзды, rooms/<id>/hero/rw — остальное:
//   mig        — звёзды старой копилки уже умножены на 10
//   chests/<k> — сундуки { n, stars, sticker, big, daily, t, opened }
//   album/<k>  — сколько раз выпал стикер (ключ = ключ фото)
//   owned/<id> — купленные вещи, equip/{host,kid}/frame, equip/bar — что надето, goal — на что копим
//   daily      — дата последнего сундука дня
import { sound, confetti } from './fx.js';
import { photoList } from './photos.js';

export const SHOP = [
  // значки для аватарки (покупка открывает значок обоим)
  { id: 'i-cat', kind: 'icon', icon: '🐱', name: 'Котик', price: 60 },
  { id: 'i-dog', kind: 'icon', icon: '🐶', name: 'Щенок', price: 60 },
  { id: 'i-panda', kind: 'icon', icon: '🐼', name: 'Панда', price: 70 },
  { id: 'i-lion', kind: 'icon', icon: '🦁', name: 'Лев', price: 80 },
  { id: 'i-frog', kind: 'icon', icon: '🐸', name: 'Лягушонок', price: 80 },
  { id: 'i-dino', kind: 'icon', icon: '🦖', name: 'Динозавр', price: 100 },
  { id: 'i-fox', kind: 'icon', icon: '🦊', name: 'Лис', price: 100 },
  { id: 'i-tiger', kind: 'icon', icon: '🐯', name: 'Тигр', price: 100 },
  { id: 'i-octo', kind: 'icon', icon: '🐙', name: 'Осьминог', price: 120 },
  { id: 'i-unicorn', kind: 'icon', icon: '🦄', name: 'Единорог', price: 150 },
  { id: 'i-hero', kind: 'icon', icon: '🦸', name: 'Супергерой', price: 150 },
  { id: 'i-heroine', kind: 'icon', icon: '🦸‍♀️', name: 'Супергероиня', price: 150 },
  { id: 'i-strong', kind: 'icon', icon: '🏋️‍♂️', name: 'Силач', price: 200 },
  { id: 'i-villain', kind: 'icon', icon: '🦹', name: 'Суперзлодей', price: 200 },
  { id: 'i-robot', kind: 'icon', icon: '🤖', name: 'Робот', price: 150 },
  { id: 'i-alien', kind: 'icon', icon: '👽', name: 'Инопланетянин', price: 180 },
  { id: 'i-fairy', kind: 'icon', icon: '🧚', name: 'Фея', price: 180 },
  { id: 'i-genie', kind: 'icon', icon: '🧞', name: 'Джинн', price: 220 },
  { id: 'i-vampire', kind: 'icon', icon: '🧛', name: 'Вампир', price: 220 },
  { id: 'i-dragon', kind: 'icon', icon: '🐉', name: 'Дракон', price: 250 },
  { id: 'i-ninja', kind: 'icon', icon: '🥷', name: 'Ниндзя', price: 250 },
  { id: 'i-wizard', kind: 'icon', icon: '🧙', name: 'Волшебник', price: 300 },
  { id: 'i-king', kind: 'icon', icon: '🤴', name: 'Принц', price: 400 },
  // профессии
  { id: 'i-astro', kind: 'icon', icon: '👨‍🚀', name: 'Космонавт', price: 200 },
  { id: 'i-fire', kind: 'icon', icon: '👨‍🚒', name: 'Пожарный', price: 150 },
  { id: 'i-police', kind: 'icon', icon: '👮', name: 'Полицейский', price: 150 },
  { id: 'i-doctor', kind: 'icon', icon: '👨‍⚕️', name: 'Врач', price: 150 },
  { id: 'i-cook', kind: 'icon', icon: '👨‍🍳', name: 'Повар', price: 120 },
  { id: 'i-pilot', kind: 'icon', icon: '👨‍✈️', name: 'Пилот', price: 180 },
  { id: 'i-builder', kind: 'icon', icon: '👷', name: 'Строитель', price: 120 },
  { id: 'i-scientist', kind: 'icon', icon: '🧑‍🔬', name: 'Учёный', price: 180 },
  { id: 'i-detective', kind: 'icon', icon: '🕵️', name: 'Сыщик', price: 200 },
  // рамки вокруг аватарки (у каждого своя)
  { id: 'f-ice', kind: 'frame', name: 'Ледяная', price: 200 },
  { id: 'f-fire', kind: 'frame', name: 'Огненная', price: 250 },
  { id: 'f-star', kind: 'frame', name: 'Звёздная', price: 300 },
  { id: 'f-rainbow', kind: 'frame', name: 'Радужная', price: 400 },
  { id: 'f-gold', kind: 'frame', name: 'Золотая', price: 500 },
  // цвет верхней панели (общий)
  { id: 'b-sky', kind: 'bar', name: 'Небо', price: 250 },
  { id: 'b-forest', kind: 'bar', name: 'Лес', price: 250 },
  { id: 'b-candy', kind: 'bar', name: 'Конфеты', price: 300 },
  { id: 'b-sea', kind: 'bar', name: 'Море', price: 350 },
  { id: 'b-space', kind: 'bar', name: 'Космос', price: 500 },
  { id: 'b-rainbow', kind: 'bar', name: 'Радуга', price: 600 },
];
const item = (id) => SHOP.find((x) => x.id === id);
export const shopIcons = () => SHOP.filter((x) => x.kind === 'icon').map((x) => x.icon);
// значок из магазина можно носить, только если он куплен
export const ownedIcon = (icon) => SHOP.some((x) => x.kind === 'icon' && x.icon === icon && rw.owned?.[x.id]);
// вибрация на телефоне (Android; iPhone вибрацию из браузера не поддерживает)
const buzz = (p) => { try { navigator.vibrate?.(p); } catch { /* нет вибрации */ } };

const rnd = (n) => (Math.random() * n) | 0;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

let C = null; // ctx комнаты
let rw = {}; // текущее состояние hero/rw
let stars = 0;
const listeners = new Set();
const P = () => C.base + '/hero/rw';
const seenKey = () => 'dali.chests.' + C.base;
const seen = () => { try { return JSON.parse(localStorage.getItem(seenKey()) || '[]'); } catch { return []; } };
const markSeen = (k) => localStorage.setItem(seenKey(), JSON.stringify([k, ...seen().filter((x) => x !== k)].slice(0, 60)));

export function rewardsState() { return { rw, stars }; }
export function onRewards(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function initRewards(ctx) {
  C = ctx;
  const { db, base, isHost } = ctx;
  db.onValue(base + '/stars', (v) => { stars = v || 0; listeners.forEach((f) => f()); });
  db.onValue(P(), (v) => {
    rw = v || {};
    listeners.forEach((f) => f());
    queueChests();
  });
  if (isHost) setTimeout(async () => {
    // один раз: старые звёзды ×10 (теперь за победу дают 10–50 звёзд вместо 1–5)
    const r = await db.transaction(P() + '/mig', (cur) => (cur ? undefined : 1));
    if (r?.committed) await db.transaction(base + '/stars', (v) => Math.min(99999, (v || 0) * 10));
    // старые открытые сундуки убираем
    const old = Object.entries(rw.chests || {}).filter(([, c]) => Date.now() - (c.t || 0) > 86400000);
    if (old.length) db.update(P() + '/chests', Object.fromEntries(old.map(([k]) => [k, null])));
  }, 2500);
}

// ---------- выдача ----------
// n — «размер» победы, как раньше в addStar: 1 короткая игра, 2 обычная, 3+ длинная.
export async function grant(n = 1) {
  if (!C) return;
  const { db, base } = C;
  let amount = n * 10 + rnd(n * 5 + 1);
  // первая победа за день — сундук дня
  let daily = false;
  if (rw.daily !== today()) {
    const r = await db.transaction(P() + '/daily', (cur) => (cur === today() ? undefined : today()));
    daily = !!r?.committed;
  }
  if (n <= 1 && !daily) {
    // короткая игра: звёзды сразу, без сундука
    await db.transaction(base + '/stars', (v) => Math.min(99999, (v || 0) + amount));
    return;
  }
  const big = n >= 3;
  if (daily) amount += 20;
  const photos = (await photoList(C)).map((p) => p.key);
  let sticker = null;
  if (photos.length && (big || daily || Math.random() < 0.5)) {
    const fresh = photos.filter((k) => !rw.album?.[k]);
    sticker = big && fresh.length ? fresh[rnd(fresh.length)] : photos[rnd(photos.length)];
  }
  await db.push(P() + '/chests', { n, stars: amount, sticker, big, daily, t: Date.now() });
}

// ---------- сундук на экране ----------
let showing = null;
function queueChests() {
  if (showing) return;
  const s = seen();
  const next = Object.entries(rw.chests || {})
    .filter(([k, c]) => !s.includes(k) && Date.now() - (c.t || 0) < 30 * 60000)
    .sort(([a], [b]) => (a < b ? -1 : 1))[0];
  if (!next) return;
  // если на экране праздник с фото — сундук подождёт
  if (document.querySelector('.photo-show')) { setTimeout(queueChests, 700); return; }
  showChest(...next);
}

async function claim(key, chest) {
  const { db, base, me } = C;
  const r = await db.transaction(`${P()}/chests/${key}/opened`, (cur) => (cur ? undefined : me));
  if (!r?.committed) return; // уже открыл второй игрок — награда одна на двоих
  await db.transaction(base + '/stars', (v) => Math.min(99999, (v || 0) + (chest.stars || 0)));
  if (chest.sticker) await db.transaction(`${P()}/album/${chest.sticker}`, (v) => (v || 0) + 1);
}

async function showChest(key, chest) {
  const { h } = C;
  showing = key;
  const need = chest.big || chest.daily ? 5 : 3;
  let taps = 0;
  const wasCount = chest.sticker ? (rw.album?.[chest.sticker] || 0) : 0;
  const title = chest.daily ? '🌞 Сундук дня!' : chest.big ? '💎 Большой сундук!' : '🎁 Сундук!';
  const box = h('button', { class: 'chest' + (chest.big ? ' big' : '') + (chest.daily ? ' daily' : '') }, '🎁');
  const hint = h('div', { class: 'chest-hint' }, 'Нажми на сундук!');
  const body = h('div', { class: 'chest-body' }, h('div', { class: 'chest-title' }, title), box, hint);
  const wrap = h('div', { class: 'chest-show' }, body);
  document.body.append(wrap);
  const close = () => { wrap.remove(); showing = null; markSeen(key); setTimeout(queueChests, 300); };
  box.addEventListener('click', async () => {
    taps++;
    if (taps < need) {
      sound('pop'); buzz(40);
      box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
      box.style.setProperty('--k', taps / need);
      hint.textContent = need - taps === 1 ? 'Ещё разок!' : `Ещё ${need - taps}!`;
      return;
    }
    // открылся
    claim(key, chest);
    buzz(600);
    sound('yay', 'chest-' + key);
    confetti(3500);
    const list = chest.sticker ? await photoList(C) : [];
    const ph = list.find((p) => p.key === chest.sticker);
    const count = wasCount + 1;
    body.replaceChildren(
      h('div', { class: 'chest-title' }, '🎉 Ура!'),
      h('div', { class: 'chest-stars' }, `+${chest.stars} ⭐`),
      ph ? h('div', { class: 'chest-sticker' }, h('img', { src: ph.img, alt: '' }),
        h('span', { class: 'chest-badge' + (count === 1 ? ' new' : '') }, count === 1 ? 'Новый стикер!' : `Стикер ×${count}`)) : null,
      h('button', { class: 'big-btn', onclick: close }, '👍 Забрать'));
  });
}

// ---------- магазин и альбом ----------
export function openRewards(tab = 'shop') {
  const { h, db, me } = C;
  let cur = tab;
  const box = h('div', { class: 'modal-box rw-box' });
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) closeM(); } }, box);
  const off = onRewards(() => render());
  const onAv = () => render();
  window.addEventListener('dali-avatars', onAv);
  const closeM = () => { off(); window.removeEventListener('dali-avatars', onAv); modal.remove(); };
  document.body.append(modal);

  async function buy(it) {
    let ok = false;
    const r = await db.transaction(C.base + '/stars', (v) => { ok = (v || 0) >= it.price; return ok ? v - it.price : undefined; });
    if (!r?.committed || !ok) { sound('wrong'); return; }
    await db.update(P(), { ['owned/' + it.id]: true, ...(rw.goal === it.id ? { goal: null } : {}) });
    sound('yay', 'buy-' + it.id); confetti(1800);
    wear(it);
  }
  function wear(it) {
    if (it.kind === 'icon') { C.PLAYERS[me].icon = it.icon; db.set(`${C.base}/avatars/${me}`, it.icon); }
    if (it.kind === 'frame') db.set(`${P()}/equip/${me}/frame`, rw.equip?.[me]?.frame === it.id ? null : it.id);
    if (it.kind === 'bar') db.set(`${P()}/equip/bar`, rw.equip?.bar === it.id ? null : it.id);
    sound('pop');
    render(); // «Надето» видно сразу, не дожидаясь ответа базы
  }
  const preview = (it) => it.kind === 'icon' ? h('span', { class: 'rw-icon' }, it.icon)
    : it.kind === 'frame' ? h('span', { class: 'avatar rw-frame-prev', 'data-frame': it.id, style: `--c:${C.PLAYERS[me].color}` }, h('span', { class: 'face' }, C.PLAYERS[me].icon))
      : h('span', { class: 'rw-bar-prev', 'data-theme': it.id });
  function card(it) {
    const owned = !!rw.owned?.[it.id];
    const on = (it.kind === 'frame' && rw.equip?.[me]?.frame === it.id) || (it.kind === 'bar' && rw.equip?.bar === it.id) || (it.kind === 'icon' && C.PLAYERS[me].icon === it.icon);
    const can = stars >= it.price;
    const isGoal = rw.goal === it.id;
    return h('div', { class: 'rw-card' + (owned ? ' owned' : '') + (on ? ' on' : '') + (isGoal ? ' goal' : '') },
      preview(it), h('div', { class: 'rw-name' }, it.name),
      owned ? h('button', { class: 'small-btn' + (on ? ' go' : ''), onclick: () => wear(it) }, on ? '✅ Надето' : it.kind === 'bar' ? 'Включить' : 'Надеть')
        : h('button', { class: 'small-btn' + (can ? ' go' : ' ghost'), onclick: () => (can ? buy(it) : db.set(P() + '/goal', it.id)) }, can ? `Купить ${it.price} ⭐` : `${it.price} ⭐`),
      !owned && !can ? h('button', { class: 'rw-goal-btn', title: 'Копим на это', onclick: () => { sound('tap'); db.set(P() + '/goal', isGoal ? null : it.id); } }, isGoal ? '🎯 Копим!' : '🎯') : null);
  }
  async function render() {
    const tabs = h('div', { class: 'rw-tabs' },
      h('button', { class: 'small-btn' + (cur === 'shop' ? ' go' : ''), onclick: () => { cur = 'shop'; render(); } }, '🛍️ Магазин'),
      h('button', { class: 'small-btn' + (cur === 'album' ? ' go' : ''), onclick: () => { cur = 'album'; render(); } }, '📒 Альбом'),
      h('span', { class: 'rw-stars' }, `⭐ ${stars}`),
      h('button', { class: 'small-btn ghost', onclick: closeM }, '✖'));
    let content;
    if (cur === 'shop') {
      const g = item(rw.goal);
      content = h('div', {},
        g && !rw.owned?.[g.id] ? goalBar(h, g) : h('p', { class: 'hint' }, 'Нажми 🎯 на вещи, на которую хочешь накопить.'),
        ...[['icon', '😀 Значки'], ['frame', '⭕ Рамки для аватарки'], ['bar', '🎨 Цвет панели']].map(([k, t]) =>
          h('div', {}, h('h3', { class: 'rw-h' }, t), h('div', { class: 'rw-grid' }, SHOP.filter((x) => x.kind === k).map(card)))));
    } else {
      const list = await photoList(C);
      const album = rw.album || {};
      const got = list.filter((p) => album[p.key]).length;
      content = list.length
        ? h('div', {}, h('p', { class: 'rw-h' }, `Собрано ${got} из ${list.length}`),
          h('div', { class: 'rw-album' }, list.map((p) => album[p.key]
            ? h('div', { class: 'rw-st' }, h('img', { src: p.img, alt: '' }), album[p.key] > 1 ? h('span', { class: 'rw-cnt' }, '×' + album[p.key]) : null)
            : h('div', { class: 'rw-st locked' }, h('span', {}, '❓')))))
        : h('p', { class: 'hint big' }, 'Стикеров пока нет: взрослый загружает наши фото кнопкой 📷.');
    }
    box.replaceChildren(tabs, content);
  }
  render();
}

export function goalBar(h, g) {
  const pct = Math.min(100, Math.round((stars / g.price) * 100));
  return h('div', { class: 'rw-goal' },
    h('span', {}, `🎯 Копим на «${g.name}»${g.icon ? ' ' + g.icon : ''}: ${Math.min(stars, g.price)} из ${g.price} ⭐`),
    h('div', { class: 'rw-goal-track' }, h('i', { style: `width:${pct}%` })));
}
export const goalItem = () => item(rw.goal);
