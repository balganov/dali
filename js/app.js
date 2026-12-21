import { db } from './sync.js';
import { sound, confetti, toggleMute, isMuted } from './fx.js';
import * as ttt from './games/ttt.js';
import * as draw from './games/draw.js';
import * as hero from './games/hero.js';
import * as sea from './games/sea.js';
import * as riddle from './games/riddle.js';
import * as cipher from './games/cipher.js';
import * as quest from './games/quest.js';

const GAMES = [
  { id: 'ttt', icon: '✖️⭕', title: 'Крестики', color: '#ff8a65', mod: ttt },
  { id: 'draw', icon: '🎨', title: 'Рисуем', color: '#4fc3f7', mod: draw },
  { id: 'hero', icon: '🦸', title: 'Покажи героя', color: '#ba68c8', mod: hero },
  { id: 'sea', icon: '🚢', title: 'Морской бой', color: '#26a69a', mod: sea },
  { id: 'riddle', icon: '❓', title: 'Загадки', color: '#ffb300', mod: riddle },
  { id: 'cipher', icon: '🔐', title: 'Шифры', color: '#7e57c2', mod: cipher },
  { id: 'quest', icon: '🔥💧', title: 'Квест', color: '#ef5350', mod: quest },
];
export const PLAYERS = {
  host: { icon: '👨🏻', name: 'Взрослый', color: '#3d7bff' },
  kid: { icon: '🦸', name: 'Ребёнок', color: '#ff5a5f' },
};

const $ = (sel, el = document) => el.querySelector(sel);
export const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
  return el;
};

// Комнаты, которые создал этот браузер (значит, здесь взрослый), и комнаты, куда заходили по ссылке.
const store = {
  get(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } },
  put(key, list) { localStorage.setItem(key, JSON.stringify(list.slice(0, 8))); },
};
const myRooms = () => store.get('dali.rooms');
const joinedRooms = () => store.get('dali.joined');
const roomLink = (id) => location.origin + location.pathname + '?r=' + id;
const AVATARS = {
  host: ['👨🏻', '👨', '👨🏽', '🧔🏻', '🧔', '👱‍♂️', '👩🏻', '👩', '👵', '👴'],
  kid: ['🦸', '🦸‍♂️', '👦', '👦🏻', '🧒', '👧', '🐱', '🐶', '🦁', '🐼'],
};
const newRoomId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');

// Перенос со старой версии: тогда комната была одна и роли назывались dad/son.
const oldRoom = localStorage.getItem('dali.myRoom');
if (oldRoom) {
  const role = localStorage.getItem('dali.role.' + oldRoom);
  if (role === 'dad') store.put('dali.rooms', [{ id: oldRoom, at: Date.now() }, ...myRooms()]);
  else store.put('dali.joined', [{ id: oldRoom, at: Date.now() }, ...joinedRooms()]);
  localStorage.removeItem('dali.myRoom');
}

const auth = db.auth;
let user = null; // { uid, anon, name } после входа; null, если вход в проекте не включён
const isAdult = () => user && !user.anon;
const MAX_ROOMS = 20;

const room = new URLSearchParams(location.search).get('r');
boot();
async function boot() {
  user = await auth.ready();
  if (room && /^[a-z0-9]{8,20}$/.test(room)) startRoom(room);
  else showHome();
}

function alertBox(title, text) {
  const close = () => modal.remove();
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' }, h('h2', {}, title), h('p', {}, text),
      h('div', { class: 'row' }, h('button', { class: 'big-btn', onclick: close }, 'Понятно'))));
  document.body.append(modal);
}

const AUTH_ERRORS = {
  'auth/popup-closed-by-user': null,
  'auth/cancelled-popup-request': null,
  'auth/popup-blocked': 'Браузер заблокировал окно входа. Разрешите всплывающие окна для этого сайта и попробуйте ещё раз.',
  'auth/unauthorized-domain': 'Этот адрес сайта не добавлен в Firebase (Authentication → Settings → Authorized domains).',
  'auth/operation-not-allowed': 'Вход через Google не включён в Firebase (Authentication → Sign-in method).',
};
async function signInGoogle() {
  try {
    user = await auth.google();
    await claimLegacyRooms();
    return true;
  } catch (e) {
    const msg = e.code in AUTH_ERRORS ? AUTH_ERRORS[e.code] : 'Не получилось войти: ' + (e.code || e.message);
    if (msg) alertBox('Вход через Google', msg);
    return false;
  }
}

// Комнаты, созданные до входа через Google, хранились только в этом браузере.
// После входа привязываем их к аккаунту, чтобы они были видны на всех устройствах.
async function claimLegacyRooms() {
  if (!isAdult()) return;
  for (const r of myRooms()) {
    try {
      const [owner, created, deleted] = await Promise.all(['owner', 'created', 'deleted'].map((k) => db.once(`rooms/${r.id}/${k}`)));
      if (!owner && created && !deleted) {
        await db.update('', { [`rooms/${r.id}/owner`]: user.uid, [`owners/${user.uid}/rooms/${r.id}`]: r.at || Date.now() });
      }
    } catch (e) { console.warn('claim', r.id, e); }
  }
  localStorage.removeItem('dali.rooms');
}

async function createRoom() {
  const id = newRoomId();
  if (!auth.available) { // вход в проекте не включён: старый режим, комнаты помнит только этот браузер
    store.put('dali.rooms', [{ id, at: Date.now() }, ...myRooms()]);
    await db.set(`rooms/${id}/created`, Date.now());
    return id;
  }
  if (!isAdult() && !(await signInGoogle())) return null;
  const count = Object.keys((await db.once(`owners/${user.uid}/rooms`)) || {}).length;
  if (count >= MAX_ROOMS) { alertBox('Слишком много комнат', `Можно держать до ${MAX_ROOMS} комнат. Удалите ненужные и создайте новую.`); return null; }
  try {
    await db.update('', {
      [`rooms/${id}/owner`]: user.uid,
      [`rooms/${id}/created`]: db.TS,
      [`owners/${user.uid}/rooms/${id}`]: db.TS,
      [`owners/${user.uid}/last`]: db.TS,
    });
  } catch (e) {
    console.warn(e);
    alertBox('Комната не создалась', 'Комнаты можно создавать не чаще раза в несколько секунд. Подождите немного и попробуйте снова.');
    return null;
  }
  return id;
}

async function deleteRoom(id) {
  if (auth.available && isAdult()) {
    await db.update('', { [`rooms/${id}`]: null, [`owners/${user.uid}/rooms/${id}`]: null });
  } else {
    await db.set('rooms/' + id, { deleted: Date.now() });
    store.put('dali.rooms', myRooms().filter((x) => x.id !== id));
  }
}

let homeUnsub = null;
function showHome() {
  $('#bar').hidden = true;
  const fmt = (t) => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const joined = joinedRooms();
  const listBox = h('div');
  const renderList = (rooms) => {
    const ids = new Set(rooms.map((r) => r.id));
    const kidRooms = joined.filter((j) => !ids.has(j.id));
    playBtn.hidden = !kidRooms.length;
    if (kidRooms.length) playBtn.onclick = () => { location.href = '?r=' + kidRooms[0].id; };
    newBtn.className = 'big-btn' + (kidRooms.length ? ' ghost' : '');
    listBox.replaceChildren(rooms.length
      ? h('div', { class: 'room-list' },
        h('h3', {}, 'Мои комнаты'),
        rooms.map((r) => h('div', { class: 'room-row' },
          h('span', { class: 'room-name' }, 'Комната от ' + fmt(r.at)),
          h('button', { class: 'small-btn', onclick: () => showShare(r.id) }, '🔗 Ссылка'),
          h('button', { class: 'small-btn go', onclick: () => { location.href = '?r=' + r.id; } }, '▶ Войти'),
          h('button', { class: 'small-btn ghost', title: 'Удалить комнату', onclick: () => confirmDelete(r.id) }, '🗑️'),
        )))
      : '');
  };
  const playBtn = h('button', { class: 'big-btn huge', hidden: true }, '▶️ Играть');
  const newBtn = h('button', {
    class: 'big-btn',
    onclick: async () => { newBtn.disabled = true; const id = await createRoom(); newBtn.disabled = false; if (id) showShare(id, true); else showHome(); },
  }, '➕ Новая комната');

  let account = null;
  if (auth.available && isAdult()) {
    account = h('div', { class: 'account' }, '👤 ' + (user.name || 'Вы вошли'),
      h('button', { class: 'small-btn ghost', onclick: async () => { await auth.signOut(); user = await auth.ready(); showHome(); } }, 'Выйти'));
  } else if (auth.available) {
    account = h('div', { class: 'account' },
      h('button', { class: 'small-btn', onclick: async () => { if (await signInGoogle()) showHome(); } }, '🔑 Войти через Google'),
      h('span', {}, myRooms().length ? 'Войдите, чтобы ваши комнаты были видны на всех устройствах' : 'Для взрослых: свои комнаты на всех устройствах'));
  }

  $('#view').replaceChildren(
    h('div', { class: 'welcome' },
      h('div', { class: 'logo' }, '🎲'),
      h('h1', {}, 'Дали'),
      h('p', {}, 'Игры для двоих: взрослый создаёт комнату, ребёнок заходит по ссылке'),
      playBtn, newBtn, listBox, account,
    ),
  );

  homeUnsub?.();
  homeUnsub = null;
  if (auth.available && isAdult()) {
    homeUnsub = db.onValue(`owners/${user.uid}/rooms`, (v) => renderList(
      Object.entries(v || {}).map(([id, at]) => ({ id, at })).sort((a, b) => b.at - a.at)));
  } else renderList(auth.available ? [] : myRooms());
}

function confirmDelete(id) {
  const close = () => modal.remove();
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' },
      h('h2', {}, '🗑️ Удалить комнату?'),
      h('p', {}, 'Ссылка на неё перестанет работать, звёзды и рисунки этой комнаты удалятся.'),
      h('div', { class: 'row' },
        h('button', {
          class: 'big-btn danger', onclick: async () => {
            await deleteRoom(id);
            close();
            showHome();
          },
        }, 'Удалить'),
        h('button', { class: 'big-btn ghost', onclick: close }, 'Отмена'))));
  document.body.append(modal);
}

function showDeleted(id) {
  store.put('dali.joined', joinedRooms().filter((j) => j.id !== id));
  $('#bar').hidden = true;
  $('#view').replaceChildren(
    h('div', { class: 'welcome' },
      h('div', { class: 'logo' }, '🚪'),
      h('h1', {}, 'Комната закрыта'),
      h('p', {}, 'Эту комнату удалили. Попросите новую ссылку у того, кто её создал.'),
      h('button', { class: 'big-btn', onclick: () => { location.href = location.pathname; } }, '🏠 На главную')));
}

async function startRoom(id) {
  const devRole = db.mode === 'local' && new URLSearchParams(location.search).get('as');
  let isHost;
  if (auth.available && user) {
    // Комната открыта, только пока она есть в базе и у неё есть владелец.
    let owner = null;
    try { owner = await db.once(`rooms/${id}/owner`); } catch (e) { console.warn(e); }
    if (!owner) {
      // старую комнату этого браузера ещё не привязали к аккаунту: на главную, там вход
      if (myRooms().some((r) => r.id === id)) { location.href = location.pathname; return; }
      showDeleted(id);
      return;
    }
    isHost = devRole ? devRole === 'host' : isAdult() && owner === user.uid;
  } else {
    if (await db.once(`rooms/${id}/deleted`)) { showDeleted(id); return; }
    isHost = devRole ? devRole === 'host' : myRooms().some((r) => r.id === id);
  }
  const me = isHost ? 'host' : 'kid';
  const other = isHost ? 'kid' : 'host';
  if (!isHost) store.put('dali.joined', [{ id, at: Date.now() }, ...joinedRooms().filter((j) => j.id !== id)]);
  const base = 'rooms/' + id;

  const ctx = {
    db, base, me, other, PLAYERS, h, sound, confetti, isHost,
    addStar: (n = 1) => db.transaction(base + '/stars', (v) => (v || 0) + n),
    // Начальное состояние игры создаёт взрослый. Ребёнок делает это сам, только если
    // через 1,5 секунды состояния всё ещё нет (взрослый не в сети). Транзакция не затрёт чужое.
    initLater: (path, valid, make) => {
      const run = () => db.transaction(path, (cur) => (valid(cur) ? cur : make(cur)));
      if (isHost) run(); else setTimeout(run, 1500);
    },
  };

  db.presence(`${base}/presence/${me}`);
  // Если комнату удалят, пока мы в ней, сразу показываем, что она закрыта.
  if (auth.available && user) db.onValue(`${base}/owner`, (o) => { if (!o) location.reload(); });
  else db.onValue(`${base}/deleted`, (d) => { if (d) location.reload(); });

  buildBar(ctx, id);

  const view = $('#view');
  let current = { id: undefined };
  const show = (gameId) => {
    if (current.id === gameId) return;
    try { current.cleanup?.(); } catch (e) { console.error(e); }
    view.replaceChildren();
    const game = GAMES.find((g) => g.id === gameId);
    if (!game) {
      current = { id: null };
      showMenu(ctx, view);
      return;
    }
    const wrap = h('div', { class: 'game game-' + game.id });
    view.append(wrap);
    try {
      current = { id: game.id, cleanup: game.mod.mount(wrap, ctx) };
    } catch (e) {
      console.error(e);
      current = { id: null };
      view.replaceChildren();
      showMenu(ctx, view);
    }
  };
  show(null); // меню видно сразу, ещё до ответа базы
  db.onValue(base + '/game', (g) => show(g || null));
}

function buildBar(ctx, id) {
  const { base, me, isHost, db } = ctx;
  const bar = $('#bar');
  bar.hidden = false;
  const avatars = Object.entries(PLAYERS).map(([key, p]) =>
    h('button', { class: 'avatar' + (key === me ? ' me' : ''), 'data-p': key, style: `--c:${p.color}`, title: key === me ? 'Сменить значок' : p.name, onclick: key === me ? () => pickAvatar(ctx) : null },
      h('span', { class: 'face' }, p.icon), h('span', { class: 'dot' })),
  );
  const starNum = h('span', { class: 'num' }, '0');
  const stars = h('div', { class: 'stars', title: 'Наши звёзды' }, '⭐', starNum);
  const muteBtn = h('button', { class: 'icon-btn', title: 'Звук', onclick: () => { muteBtn.textContent = toggleMute() ? '🔇' : '🔊'; } }, isMuted() ? '🔇' : '🔊');
  const homeBtn = h('button', { class: 'icon-btn', title: 'Все игры', onclick: () => { sound('tap'); db.set(base + '/game', null); } }, '🏠');
  const shareBtn = isHost ? h('button', { class: 'icon-btn', title: 'Ссылка для ребёнка', onclick: () => showShare(id) }, '🔗') : null;
  const exitBtn = isHost ? h('button', { class: 'icon-btn', title: 'Мои комнаты', onclick: () => { location.href = location.pathname; } }, '🚪') : null;
  bar.replaceChildren(homeBtn, h('div', { class: 'players' }, avatars), stars, h('div', { class: 'spacer' }), ...[shareBtn, muteBtn, exitBtn].filter(Boolean));

  db.onValue(base + '/presence', (p) => {
    for (const el of bar.querySelectorAll('.avatar')) el.classList.toggle('online', !!p?.[el.dataset.p]);
  });
  db.onValue(base + '/avatars', (a) => {
    for (const key of Object.keys(PLAYERS)) {
      if (a?.[key] && AVATARS[key].includes(a[key])) PLAYERS[key].icon = a[key];
      const face = bar.querySelector(`.avatar[data-p="${key}"] .face`);
      if (face) face.textContent = PLAYERS[key].icon;
    }
  });
  let lastStars = null;
  db.onValue(base + '/stars', (v) => {
    v = v || 0;
    starNum.textContent = v;
    if (lastStars !== null && v > lastStars) {
      stars.classList.remove('bump');
      void stars.offsetWidth;
      stars.classList.add('bump');
      sound('star');
    }
    lastStars = v;
  });
}

function pickAvatar(ctx) {
  const close = () => modal.remove();
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' },
      h('h2', {}, 'Выбери значок'),
      h('div', { class: 'emoji-pick big' }, AVATARS[ctx.me].map((a) => h('button', {
        class: a === PLAYERS[ctx.me].icon ? 'on' : null,
        onclick: () => { ctx.db.set(`${ctx.base}/avatars/${ctx.me}`, a); sound('pop'); close(); },
      }, a)))));
  document.body.append(modal);
}

function showMenu(ctx, view) {
  const cards = GAMES.map((g) =>
    h('button', {
      class: 'card', style: `--c:${g.color}`,
      onclick: () => { sound('pop'); ctx.db.set(ctx.base + '/game', g.id); },
    },
    h('span', { class: 'card-icon' }, g.icon),
    h('span', { class: 'card-title' }, g.title)),
  );
  view.append(h('div', { class: 'menu' }, cards));
}

function showShare(id, isNew = false) {
  const url = roomLink(id);
  const close = () => { modal.remove(); if (isNew) location.href = '?r=' + id; };
  const linkInput = h('input', { class: 'link', readonly: true, value: url, onclick: (e) => e.target.select() });
  const copyBtn = h('button', {
    class: 'big-btn', onclick: async () => {
      try { await navigator.clipboard.writeText(url); copyBtn.textContent = '✅ Скопировано'; }
      catch { linkInput.select(); copyBtn.textContent = 'Нажмите Ctrl+C'; }
    },
  }, '📋 Скопировать');
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' },
      h('h2', {}, isNew ? '🎉 Комната готова!' : 'Ссылка для ребёнка'),
      h('p', {}, 'Отправьте ссылку в чат звонка. Ребёнок откроет её и сразу попадёт в эту комнату.'),
      linkInput,
      h('div', { class: 'row' }, copyBtn, h('button', { class: 'big-btn ghost', onclick: close }, isNew ? '▶ В комнату' : 'Закрыть')),
      db.mode === 'local'
        ? h('p', { class: 'warn' }, 'Локальный режим: игра работает только между вкладками этого браузера.')
        : null,
    ));
  document.body.append(modal);
}
