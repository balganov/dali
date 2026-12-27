import { db } from './sync.js';
import { sound, confetti, toggleMute, isMuted, preloadSamples } from './fx.js';
import * as ttt from './games/ttt.js';
import * as draw from './games/draw.js';
import * as hero from './games/hero.js';
import * as animal from './games/animal.js';
import * as sea from './games/sea.js';
import * as riddle from './games/riddle.js';
import * as cipher from './games/cipher.js';
import * as quest from './games/quest.js';
import * as pair from './games/pair.js';
import * as board from './games/board.js';
import * as english from './games/english.js';
import * as maze from './games/maze.js';
import * as puzzle from './games/puzzle.js';
import { photoDialog } from './photos.js';
import { initRewards, grant, openRewards, ownedIcon, onRewards, rewardsState, SHOP } from './rewards.js';

const GAMES = [
  { id: 'ttt', icon: '✖️⭕', title: 'Крестики', color: '#ff8a65', mod: ttt },
  { id: 'draw', icon: '🎨', title: 'Рисуем', color: '#4fc3f7', mod: draw },
  { id: 'hero', icon: '🦸', title: 'Покажи героя', color: '#ba68c8', mod: hero },
  { id: 'animal', icon: '🦁', title: 'Покажи животное', color: '#8bc34a', mod: animal },
  { id: 'sea', icon: '🚢', title: 'Морской бой', color: '#26a69a', mod: sea },
  { id: 'riddle', icon: '❓', title: 'Загадки', color: '#ffb300', mod: riddle },
  { id: 'cipher', icon: '🔐', title: 'Шифры', color: '#7e57c2', mod: cipher },
  { id: 'quest', icon: '🔥💧', title: 'Квест', color: '#ef5350', mod: quest },
  { id: 'pair', icon: '🃏', title: 'Найди пару', color: '#5c6bc0', mod: pair },
  { id: 'board', icon: '🕵️', title: 'Детективы', color: '#43a047', mod: board },
  { id: 'english', icon: '', img: 'img/us-flag.svg', title: 'Английский', color: '#1e88e5', mod: english },
  { id: 'maze', icon: '🧭', title: 'Лабиринт', color: '#8d6e63', mod: maze },
  { id: 'puzzle', icon: '🧩', title: 'Пазл', color: '#00897b', mod: puzzle },
];
export const PLAYERS = {
  host: { icon: '👨🏻', name: 'Взрослый', color: '#3d7bff' },
  kid: { icon: '👦🏻', name: 'Ребёнок', color: '#ff5a5f' },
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
  // по умолчанию по два значка: брюнеты со светлой кожей; остальные покупаются в магазине
  host: ['👨🏻', '👩🏻'],
  kid: ['👦🏻', '👧🏻'],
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
let onHome = false;
boot();
async function boot() {
  // если связь медленная, экран загрузки подсказывает, что происходит
  const slow = setTimeout(() => { const l = $('.loading div:last-child'); if (l) l.textContent = 'Подключаемся к игре… Ещё чуть-чуть'; }, 4000);
  user = await auth.ready();
  const err = auth.redirectError;
  if (err) alertBox('Вход через Google', 'Не получилось войти: ' + (err.code || err.message));
  // Если вход завершился как-то иначе (другая вкладка, переход, окно не вернуло ответ), главная обновится сама.
  auth.onChange?.(async (u) => {
    const was = user?.uid;
    user = u;
    if (onHome && u && u.uid !== was) {
      $('.modal.signin')?.remove();
      if (isAdult()) await claimLegacyRooms();
      showHome();
    }
  });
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
  'auth/unauthorized-domain': 'Этот адрес сайта не добавлен в Firebase (Authentication → Settings → Authorized domains).',
  'auth/operation-not-allowed': 'Вход через Google не включён в Firebase (Authentication → Sign-in method).',
};
// Вход взрослого. Сначала всплывающее окно Google; пока оно открыто, показываем подсказку
// с запасным способом (переход на страницу Google и обратно), если окно не сработает.
function signInGoogle() {
  $('.modal.signin')?.remove();
  const redirect = () => { modal.querySelector('p').textContent = 'Переходим на страницу Google…'; auth.googleRedirect().catch((e) => fail(e)); };
  const close = () => modal.remove();
  const modal = h('div', { class: 'modal signin' },
    h('div', { class: 'modal-box' },
      h('h2', {}, '🔑 Вход через Google'),
      h('p', {}, 'Выберите аккаунт в открывшемся окне Google.'),
      h('div', { class: 'row' },
        h('button', { class: 'big-btn ghost', onclick: close }, 'Отмена'))));
  document.body.append(modal);
  const fail = (e) => {
    if (!modal.isConnected) return;
    if (e.code === 'auth/popup-blocked') {
      // повторный клик — это действие пользователя, и браузер обычно разрешает окно
      modal.querySelector('p').textContent = 'Браузер не дал открыть окно Google. Нажмите «Открыть окно ещё раз» или разрешите всплывающие окна для этого сайта.';
      if (!modal.querySelector('.retry')) {
        modal.querySelector('.row').prepend(h('button', { class: 'big-btn retry', onclick: () => { modal.remove(); signInGoogle(); } }, 'Открыть окно ещё раз'));
      }
      return;
    }
    if (e.code === 'auth/operation-not-supported-in-this-environment') { redirect(); return; }
    const msg = e.code in AUTH_ERRORS ? AUTH_ERRORS[e.code] : 'Не получилось войти: ' + (e.code || e.message);
    close();
    if (msg) alertBox('Вход через Google', msg);
  };
  auth.google().then(async (u) => {
    user = u;
    close();
    await claimLegacyRooms();
    showHome();
  }, fail);
}

const withTimeout = (p, ms = 6000) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

// Комнаты, созданные до входа через Google, хранились только в этом браузере.
// После входа привязываем их к аккаунту, чтобы они были видны на всех устройствах.
async function claimLegacyRooms() {
  if (!isAdult() || !myRooms().length) return;
  const keep = [];
  for (const r of myRooms()) {
    try {
      const [owner, created, deleted] = await withTimeout(Promise.all(['owner', 'created', 'deleted'].map((k) => db.once(`rooms/${r.id}/${k}`))));
      if (!owner && created && !deleted) {
        await withTimeout(db.update('', { [`rooms/${r.id}/owner`]: user.uid, [`owners/${user.uid}/rooms/${r.id}`]: r.at || Date.now() }));
      }
    } catch (e) { console.warn('claim', r.id, e); keep.push(r); } // не вышло — попробуем при следующем входе
  }
  if (keep.length) store.put('dali.rooms', keep); else localStorage.removeItem('dali.rooms');
}

async function createRoom() {
  const id = newRoomId();
  if (!auth.available) { // вход в проекте не включён: старый режим, комнаты помнит только этот браузер
    store.put('dali.rooms', [{ id, at: Date.now() }, ...myRooms()]);
    await db.set(`rooms/${id}/created`, Date.now());
    return id;
  }
  const denied = (e) => /permission/i.test(String(e?.code || e?.message || e));
  let count;
  try {
    count = Object.keys((await withTimeout(db.once(`owners/${user.uid}/rooms`))) || {}).length;
  } catch (e) {
    console.warn(e);
    alertBox('Комната не создалась', denied(e)
      ? 'База Firebase ещё работает со старыми правилами. Опубликуйте новые правила (Realtime Database → Rules) и попробуйте снова.'
      : 'Нет связи с базой. Проверьте интернет и попробуйте ещё раз.');
    return null;
  }
  if (count >= MAX_ROOMS) { alertBox('Слишком много комнат', `Можно держать до ${MAX_ROOMS} комнат. Удалите ненужные и создайте новую.`); return null; }
  try {
    await withTimeout(db.update('', {
      [`rooms/${id}/owner`]: user.uid,
      [`rooms/${id}/created`]: db.TS,
      [`owners/${user.uid}/rooms/${id}`]: db.TS,
      [`owners/${user.uid}/last`]: db.TS,
    }), 10000);
  } catch (e) {
    console.warn(e);
    alertBox('Комната не создалась', denied(e)
      ? 'Комнаты можно создавать не чаще раза в 5 секунд. Подождите немного и попробуйте снова.'
      : 'Нет связи с базой. Проверьте интернет и попробуйте ещё раз.');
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

// Комната жива, если у неё есть владелец (или, в старом режиме, она не помечена удалённой).
async function roomAlive(id) {
  try {
    if (auth.available) return !!(await withTimeout(db.once(`rooms/${id}/owner`), 5000));
    return !(await withTimeout(db.once(`rooms/${id}/deleted`), 5000));
  } catch { return true; } // нет связи: не выбрасываем комнату из списка
}

let homeUnsub = null;
let homeSeq = 0;
async function showHome() {
  onHome = true;
  const seq = ++homeSeq;
  $('#bar').hidden = true;
  homeUnsub?.();
  homeUnsub = null;
  const fmt = (t) => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const adult = auth.available ? isAdult() : true; // в старом режиме создавать может любой
  const view = $('#view');
  const top = [h('div', { class: 'logo' }, '🎲'), h('h1', {}, 'Дали')];

  // Комнаты, куда этот браузер заходил по ссылке ребёнка: оставляем только живые.
  const joined = joinedRooms();
  view.replaceChildren(h('div', { class: 'welcome' }, ...top, h('p', {}, '⏳')));
  const alive = [];
  for (const j of joined) if (await roomAlive(j.id)) alive.push(j);
  // создавать комнаты могут только учётки из закрытого списка admins/<uid> (ведётся в консоли Firebase)
  const canCreate = !auth.available || (adult && await withTimeout(db.once(`admins/${user.uid}`), 6000).then((v) => v === true, () => false));
  if (seq !== homeSeq) return;
  store.put('dali.joined', alive);

  const listBox = h('div');
  const playBtn = h('button', { class: 'big-btn huge', hidden: true }, '▶️ Играть');
  const renderList = (rooms) => {
    const own = new Set(rooms.map((r) => r.id));
    const kidRooms = alive.filter((j) => !own.has(j.id));
    playBtn.hidden = !kidRooms.length;
    if (kidRooms.length) playBtn.onclick = () => { location.href = '?r=' + kidRooms[0].id; };
    listBox.replaceChildren(rooms.length
      ? h('div', { class: 'room-list' },
        h('h3', {}, 'Мои комнаты'),
        rooms.map((r) => h('div', { class: 'room-row' },
          roomTitle(r.id, 'Комната от ' + fmt(r.at)),
          h('button', { class: 'small-btn ghost', title: 'Переименовать', onclick: () => askName(r.id) }, '✏️'),
          h('button', { class: 'small-btn', onclick: () => showShare(r.id) }, '🔗 Ссылка'),
          h('button', { class: 'small-btn go', onclick: () => { location.href = '?r=' + r.id; } }, '▶ Войти'),
          h('button', { class: 'small-btn ghost', title: 'Удалить комнату', onclick: () => confirmDelete(r.id) }, '🗑️'),
        )))
      : adult && canCreate ? h('p', { class: 'hint' }, 'Создайте комнату и отправьте ссылку ребёнку.') : '');
  };

  let body;
  if (adult) {
    const newBtn = h('button', {
      class: 'big-btn',
      onclick: () => askName(null, async (name) => {
        newBtn.disabled = true;
        const id = await createRoom();
        newBtn.disabled = false;
        if (!id) return;
        if (name) await db.set(`rooms/${id}/hero/name`, name).catch(console.warn);
        showShare(id, true);
      }),
    }, '➕ Новая комната');
    const account = auth.available
      ? h('div', { class: 'account' }, '👤 ' + (user.name || 'Вы вошли'),
        h('button', { class: 'small-btn ghost', onclick: async () => { await auth.signOut(); user = await auth.ready(); showHome(); } }, 'Выйти'))
      : null;
    const noRight = h('div', { class: 'hint' }, 'Создавать комнаты могут только приглашённые взрослые. Если вам прислали ссылку на комнату, откройте её.',
      h('div', { class: 'uid-code' }, 'Код учётной записи: ' + (user?.uid || '')));
    body = [playBtn, canCreate ? newBtn : noRight, listBox, account];
  } else {
    // не вошёл: ребёнку только «Играть» (если есть живая комната), взрослому — вход
    const kidHint = h('p', { class: 'hint big' }, '🔗 Открой ссылку, которую прислал взрослый');
    const signBtn = h('button', { class: 'big-btn' + (alive.length ? ' ghost' : ''), onclick: signInGoogle }, '🔑 Войти через Google');
    body = [playBtn, alive.length ? null : kidHint,
      h('div', { class: 'adult-box' }, h('p', {}, 'Для взрослых: войдите, чтобы создавать комнаты и видеть их на всех устройствах.'), signBtn)];
  }
  view.replaceChildren(h('div', { class: 'welcome' }, ...top,
    h('p', {}, 'Игры для двоих: взрослый создаёт комнату, ребёнок заходит по ссылке'), ...body));

  if (auth.available && isAdult()) {
    homeUnsub = db.onValue(`owners/${user.uid}/rooms`, (v) => renderList(
      Object.entries(v || {}).map(([id, at]) => ({ id, at })).sort((a, b) => b.at - a.at)));
  } else renderList(auth.available ? [] : myRooms());
}

// название комнаты хранится в rooms/<id>/hero/name (правила базы не менялись)
const NAME_MAX = 30;
function roomTitle(id, fallback) {
  const el = h('span', { class: 'room-name' }, fallback);
  db.once(`rooms/${id}/hero/name`).then((v) => { if (typeof v === 'string' && v.trim()) el.textContent = v; }, () => {});
  return el;
}
// окно с полем для названия: id = null — новая комната (onDone получает название), иначе переименование
async function askName(id, onDone) {
  const cur = id ? await db.once(`rooms/${id}/hero/name`).catch(() => null) : null;
  const close = () => modal.remove();
  const input = h('input', { class: 'link room-name-input', maxlength: String(NAME_MAX), placeholder: 'Например: Игры с сыном', value: typeof cur === 'string' ? cur : '' });
  const save = async () => {
    const name = input.value.trim().slice(0, NAME_MAX);
    close();
    if (id) { await db.set(`rooms/${id}/hero/name`, name || null).catch(console.warn); showHome(); } else onDone?.(name);
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(); });
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' },
      h('h2', {}, id ? '✏️ Новое название' : '➕ Новая комната'),
      h('p', {}, id ? 'Как назвать комнату?' : 'Назовите комнату, чтобы не путать (можно оставить пустым).'),
      input,
      h('div', { class: 'row' },
        h('button', { class: 'big-btn', onclick: save }, id ? 'Сохранить' : 'Создать'),
        h('button', { class: 'big-btn ghost', onclick: close }, 'Отмена'))));
  document.body.append(modal);
  setTimeout(() => input.focus(), 50);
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
      // ребёнку кнопку на главную не показываем: ему там делать нечего
      isAdult() ? h('button', { class: 'big-btn', onclick: () => { location.href = location.pathname; } }, '🏠 На главную') : null));
}

async function startRoom(id) {
  onHome = false;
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
    barSlot: h('div', { class: 'bar-slot' }),
    // игра перерисовывается, когда кто-то сменил значок
    onAvatars: (fn) => { window.addEventListener('dali-avatars', fn); return () => window.removeEventListener('dali-avatars', fn); }, // игра может положить сюда свои инструменты
    // победа: звёзды (×10) и сундук, см. rewards.js
    addStar: (n = 1, tag) => (ctx.adultHere?.() === false ? null : grant(n, tag)),
    // Начальное состояние игры создаёт взрослый. Ребёнок делает это сам, только если
    // через 1,5 секунды состояния всё ещё нет (взрослый не в сети). Транзакция не затрёт чужое.
    initLater: (path, valid, make) => {
      const run = () => db.transaction(path, (cur) => (valid(cur) ? cur : make(cur)));
      if (isHost) run(); else setTimeout(run, 1500);
    },
  };

  preloadSamples();
  initRewards(ctx);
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
    ctx.barSlot.replaceChildren();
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
  const stars = h('button', { class: 'stars', title: 'Наши алмазы: магазин и альбом', onclick: () => { sound('tap'); openRewards(); } }, '💎', starNum);
  const muteBtn = h('button', { class: 'icon-btn', title: 'Звук', onclick: () => { muteBtn.textContent = toggleMute() ? '🔇' : '🔊'; } }, isMuted() ? '🔇' : '🔊');
  const homeBtn = h('button', { class: 'icon-btn', title: 'Все игры', onclick: () => { sound('tap'); db.set(base + '/game', null); } }, '🏠');
  const photoBtn = isHost ? h('button', { class: 'icon-btn', title: 'Наши фото', onclick: () => photoDialog(ctx) }, '📷') : null;
  const shareBtn = isHost ? h('button', { class: 'icon-btn', title: 'Ссылка для ребёнка', onclick: () => showShare(id) }, '🔗') : null;
  const exitBtn = isHost ? h('button', { class: 'icon-btn', title: 'Мои комнаты', onclick: () => { location.href = location.pathname; } }, '🚪') : null;
  bar.replaceChildren(homeBtn, h('div', { class: 'players' }, avatars), stars, ctx.barSlot, ...[photoBtn, shareBtn, muteBtn, exitBtn].filter(Boolean));

  // Ребёнок играет только вместе со взрослым: если взрослого нет в комнате, игры закрыты.
  // Короткие пропадания (свернул браузер, телефон заснул на звонке) не мешают: ждём 3 минуты.
  const GRACE = 3 * 60000;
  let hostHere = false, hostLeftAt = 0, waitTimer = 0;
  const waitEl = h('div', { class: 'wait-adult', hidden: true },
    h('div', { class: 'wait-box' }, h('div', { class: 'wait-icon' }, '⏳'), h('div', { class: 'wait-text' }, 'Ждём взрослого…'),
      h('div', { class: 'wait-sub' }, 'Играть можно, когда вы оба в комнате')));
  if (!isHost) document.body.append(waitEl);
  const refreshWait = () => {
    clearTimeout(waitTimer);
    const ok = ctx.adultHere();
    waitEl.hidden = ok;
    if (ok && !hostHere) waitTimer = setTimeout(refreshWait, Math.max(500, GRACE - (Date.now() - hostLeftAt) + 200));
  };
  ctx.adultHere = () => isHost || hostHere || (hostLeftAt > 0 && Date.now() - hostLeftAt < GRACE);
  db.onValue(base + '/presence', (p) => {
    for (const el of bar.querySelectorAll('.avatar')) el.classList.toggle('online', !!p?.[el.dataset.p]);
    const now = !!p?.host;
    if (hostHere && !now) hostLeftAt = Date.now();
    hostHere = now;
    refreshWait();
  });
  // значок: свой из двух бесплатных или купленный в магазине; иначе — значок по умолчанию
  const DEFAULT_ICON = { host: AVATARS.host[0], kid: AVATARS.kid[0] };
  let lastAv = null;
  const showAvatars = () => {
    for (const key of Object.keys(PLAYERS)) {
      const v = lastAv?.[key];
      PLAYERS[key].icon = v && (AVATARS[key].includes(v) || ownedIcon(v)) ? v : DEFAULT_ICON[key];
      const face = bar.querySelector(`.avatar[data-p="${key}"] .face`);
      if (face) face.textContent = PLAYERS[key].icon;
    }
  };
  onRewards(() => {
    const before = PLAYERS.host.icon + PLAYERS.kid.icon;
    showAvatars();
    if (PLAYERS.host.icon + PLAYERS.kid.icon !== before) window.dispatchEvent(new Event('dali-avatars'));
  });
  db.onValue(base + '/avatars', (a) => {
    lastAv = a;
    showAvatars();
    window.dispatchEvent(new Event('dali-avatars')); // игры перерисуются с новыми значками
  });
  // скины из магазина: рамки аватарок, цвет панели, полоска «копим на…»
  const applySkins = () => {
    const { rw } = rewardsState();
    for (const key of Object.keys(PLAYERS)) {
      const el = bar.querySelector(`.avatar[data-p="${key}"]`);
      const f = rw.equip?.[key]?.frame;
      if (el) { if (f && rw.owned?.[f]) el.dataset.frame = f; else delete el.dataset.frame; }
    }
    const t = rw.equip?.bar;
    if (t && rw.owned?.[t]) bar.dataset.theme = t; else delete bar.dataset.theme;
  };
  onRewards(applySkins);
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
      h('div', { class: 'emoji-pick big' }, [...AVATARS[ctx.me], ...SHOP.filter((x) => x.kind === 'icon' && rewardsState().rw.owned?.[x.id]).map((x) => x.icon)].map((a) => h('button', {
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
    g.img ? h('img', { class: 'card-img', src: g.img, alt: '' }) : h('span', { class: 'card-icon' }, g.icon),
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
