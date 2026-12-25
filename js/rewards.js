// Награды: алмазы 💎 (в базе по-старому stars), сундуки, альбом стикеров (наши фото) и магазин скинов.
// Всё хранится в комнате: rooms/<id>/stars — общие алмазы, rooms/<id>/hero/rw — остальное:
//   mig        — звёзды старой копилки уже умножены на 10
//   chests/<k> — сундуки { n, stars, sticker, big, daily, t, opened }
//   album/<k>  — сколько раз выпал стикер (ключ = ключ фото)
//   owned/<id> — купленные вещи, equip/{host,kid}/frame, equip/bar — что надето, goal — на что копим
//   daily      — дата последнего сундука дня
import { sound, confetti } from './fx.js';
import { photoList } from './photos.js';

export const SHOP = [
  // значки для аватарки (покупка открывает значок обоим), по возрастанию цены;
  // суперзлодей и супергерой — самые дорогие
  { id: 'i-cat', kind: 'icon', icon: '🐱', name: 'Котик', price: 200 },
  { id: 'i-dog', kind: 'icon', icon: '🐶', name: 'Щенок', price: 200 },
  { id: 'i-panda', kind: 'icon', icon: '🐼', name: 'Панда', price: 250 },
  { id: 'i-frog', kind: 'icon', icon: '🐸', name: 'Лягушонок', price: 250 },
  { id: 'i-lion', kind: 'icon', icon: '🦁', name: 'Лев', price: 300 },
  { id: 'i-fox', kind: 'icon', icon: '🦊', name: 'Лис', price: 300 },
  { id: 'i-tiger', kind: 'icon', icon: '🐯', name: 'Тигр', price: 350 },
  { id: 'i-cook', kind: 'icon', icon: '👨‍🍳', name: 'Повар', price: 350 },
  { id: 'i-builder', kind: 'icon', icon: '👷', name: 'Строитель', price: 350 },
  { id: 'i-dino', kind: 'icon', icon: '🦖', name: 'Динозавр', price: 400 },
  { id: 'i-octo', kind: 'icon', icon: '🐙', name: 'Осьминог', price: 400 },
  { id: 'i-fire', kind: 'icon', icon: '👨‍🚒', name: 'Пожарный', price: 450 },
  { id: 'i-police', kind: 'icon', icon: '👮', name: 'Полицейский', price: 450 },
  { id: 'i-doctor', kind: 'icon', icon: '👨‍⚕️', name: 'Врач', price: 450 },
  { id: 'i-robot', kind: 'icon', icon: '🤖', name: 'Робот', price: 500 },
  { id: 'i-unicorn', kind: 'icon', icon: '🦄', name: 'Единорог', price: 500 },
  { id: 'i-pilot', kind: 'icon', icon: '👨‍✈️', name: 'Пилот', price: 550 },
  { id: 'i-scientist', kind: 'icon', icon: '🧑‍🔬', name: 'Учёный', price: 550 },
  { id: 'i-alien', kind: 'icon', icon: '👽', name: 'Инопланетянин', price: 600 },
  { id: 'i-fairy', kind: 'icon', icon: '🧚', name: 'Фея', price: 600 },
  { id: 'i-astro', kind: 'icon', icon: '👨‍🚀', name: 'Космонавт', price: 650 },
  { id: 'i-detective', kind: 'icon', icon: '🕵️', name: 'Сыщик', price: 650 },
  { id: 'i-genie', kind: 'icon', icon: '🧞', name: 'Джинн', price: 700 },
  { id: 'i-vampire', kind: 'icon', icon: '🧛', name: 'Вампир', price: 700 },
  { id: 'i-strong', kind: 'icon', icon: '🏋️‍♂️', name: 'Силач', price: 800 },
  { id: 'i-dragon', kind: 'icon', icon: '🐉', name: 'Дракон', price: 800 },
  { id: 'i-ninja', kind: 'icon', icon: '🥷', name: 'Ниндзя', price: 900 },
  { id: 'i-wizard', kind: 'icon', icon: '🧙', name: 'Волшебник', price: 1000 },
  { id: 'i-king', kind: 'icon', icon: '🤴', name: 'Принц', price: 1200 },
  { id: 'i-villain', kind: 'icon', icon: '🦹', name: 'Суперзлодей', price: 1800 },
  { id: 'i-hero', kind: 'icon', icon: '🦸', name: 'Супергерой', price: 2000 },
  // рамки вокруг аватарки (у каждого своя)
  { id: 'f-ice', kind: 'frame', name: 'Ледяная', price: 700 },
  { id: 'f-fire', kind: 'frame', name: 'Огненная', price: 900 },
  { id: 'f-star', kind: 'frame', name: 'Звёздная', price: 1100 },
  { id: 'f-rainbow', kind: 'frame', name: 'Радужная', price: 1400 },
  { id: 'f-gold', kind: 'frame', name: 'Золотая', price: 2500 },
  // цвет верхней панели (общий)
  { id: 'b-sky', kind: 'bar', name: 'Небо', price: 800 },
  { id: 'b-forest', kind: 'bar', name: 'Лес', price: 800 },
  { id: 'b-candy', kind: 'bar', name: 'Конфеты', price: 1000 },
  { id: 'b-sea', kind: 'bar', name: 'Море', price: 1200 },
  { id: 'b-space', kind: 'bar', name: 'Космос', price: 1600 },
  { id: 'b-rainbow', kind: 'bar', name: 'Радуга', price: 2000 },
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
// Стикер выпадает за каждую N-ю победу в длинной игре (tag — какая игра).
const EVERY = { quest: 5, board: 7, pz16: 5, pz25: 3, pair36: 2, hero: 10, animal: 10 };
// фиолетовый сундук — когда алмазов много
const BIG = 40;

export async function grant(n = 1, tag) {
  if (!C) return;
  const { db, base } = C;
  // количество всегда делится на 5
  let amount = n * 10 + 5 * rnd(n + 1);
  // первая победа за день — сундук дня (+20)
  let daily = false;
  if (rw.daily !== today()) {
    const r = await db.transaction(P() + '/daily', (cur) => (cur === today() ? undefined : today()));
    daily = !!r?.committed;
  }
  if (daily) amount += 20;
  // счётчик побед этой игры: каждая N-я — со стикером
  let sticker = null;
  if (tag && EVERY[tag]) {
    let cnt = 0;
    await db.transaction(`${P()}/cnt/${tag}`, (v) => { cnt = (v || 0) + 1; return cnt; });
    if (cnt % EVERY[tag] === 0) {
      const photos = (await photoList(C)).map((p) => p.key);
      if (photos.length) {
        const fresh = photos.filter((k) => !rw.album?.[k]);
        sticker = fresh.length && Math.random() < 0.7 ? fresh[rnd(fresh.length)] : photos[rnd(photos.length)];
      }
    }
  }
  if (n <= 1 && !daily && !sticker) {
    // короткая игра: алмазы сразу, без сундука
    await db.transaction(base + '/stars', (v) => Math.min(99999, (v || 0) + amount));
    return;
  }
  await db.push(P() + '/chests', { n, stars: amount, sticker, big: amount >= BIG, daily, t: Date.now() });
}

// ---------- сундук на экране ----------
let showing = null;
function queueChests() {
  if (showing) return;
  const s = seen();
  const next = Object.entries(rw.chests || {})
    // только неоткрытые и свежие: открытый (здесь или у второго игрока) больше не показываем
    .filter(([k, c]) => !s.includes(k) && !c.opened && Date.now() - (c.t || 0) < 10 * 60000)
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
  const color = chest.big ? 'purple' : 'brown';
  const need = chest.big ? 5 : 3;
  let taps = 0;
  const wasCount = chest.sticker ? (rw.album?.[chest.sticker] || 0) : 0;
  const img = h('img', { src: `img/chest/${color}-closed.webp`, alt: '', draggable: 'false' });
  const box = h('button', { class: 'chest ' + color }, img);
  const hint = h('div', { class: 'chest-hint' }, '👆');
  const body = h('div', { class: 'chest-body' }, box, hint);
  const wrap = h('div', { class: 'chest-show' }, body);
  new Image().src = `img/chest/${color}-open.webp`;
  document.body.append(wrap);
  const close = () => { wrap.remove(); showing = null; markSeen(key); setTimeout(queueChests, 300); };
  box.addEventListener('click', async () => {
    if (taps >= need) return;
    taps++;
    if (taps < need) {
      sound('pop'); buzz(40);
      box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit');
      box.style.setProperty('--k', taps / need);
      return;
    }
    // открылся: сундук с алмазами, количество алмазов и стикер, если выпал
    markSeen(key); // уже видели — при новом входе в комнату не покажем
    claim(key, chest);
    buzz(600);
    sound('yay', 'chest-' + key);
    confetti(3500);
    img.src = `img/chest/${color}-open.webp`;
    box.classList.add('opened');
    hint.remove();
    const list = chest.sticker ? await photoList(C) : [];
    const ph = list.find((p) => p.key === chest.sticker);
    const count = wasCount + 1;
    body.append(...[
      h('div', { class: 'chest-stars' }, `+${chest.stars} 💎`),
      ph ? h('div', { class: 'chest-sticker' }, h('img', { src: ph.img, alt: '' }),
        h('span', { class: 'chest-badge' + (count === 1 ? ' new' : '') }, count === 1 ? 'Новый стикер!' : `Стикер ×${count}`)) : null,
      h('button', { class: 'big-btn', onclick: close }, '👍 Забрать')].filter(Boolean));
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
        : h('button', { class: 'small-btn' + (can ? ' go' : ' ghost'), onclick: () => (can ? buy(it) : db.set(P() + '/goal', it.id)) }, can ? `Купить ${it.price} 💎` : `${it.price} 💎`),
      !owned && !can ? h('button', { class: 'rw-goal-btn', title: 'Копим на это', onclick: () => { sound('tap'); db.set(P() + '/goal', isGoal ? null : it.id); } }, isGoal ? '🎯 Копим!' : '🎯') : null);
  }
  async function render() {
    const tabs = h('div', { class: 'rw-tabs' },
      h('button', { class: 'small-btn' + (cur === 'shop' ? ' go' : ''), onclick: () => { cur = 'shop'; render(); } }, '🛍️ Магазин'),
      h('button', { class: 'small-btn' + (cur === 'album' ? ' go' : ''), onclick: () => { cur = 'album'; render(); } }, '📒 Альбом'),
      h('span', { class: 'rw-stars' }, `💎 ${stars}`),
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
    h('span', {}, `🎯 Копим на «${g.name}»${g.icon ? ' ' + g.icon : ''}: ${Math.min(stars, g.price)} из ${g.price} 💎`),
    h('div', { class: 'rw-goal-track' }, h('i', { style: `width:${pct}%` })));
}
export const goalItem = () => item(rw.goal);
