import { db } from './sync.js';
import { say, sound, confetti, toggleMute, isMuted } from './fx.js';
import * as ttt from './games/ttt.js';
import * as draw from './games/draw.js';
import * as hero from './games/hero.js';

const GAMES = [
  { id: 'ttt', icon: '✖️⭕', title: 'Крестики', color: '#ff8a65', mod: ttt },
  { id: 'draw', icon: '🎨', title: 'Рисуем', color: '#4fc3f7', mod: draw },
  { id: 'hero', icon: '🦸', title: 'Покажи героя', color: '#ba68c8', mod: hero },
  { id: 'chess', icon: '♟️', title: 'Шахматы', color: '#90a4ae' },
  { id: 'sea', icon: '🚢', title: 'Морской бой', color: '#90a4ae' },
  { id: 'riddle', icon: '❓', title: 'Загадки', color: '#90a4ae' },
  { id: 'rebus', icon: '🧩', title: 'Ребусы', color: '#90a4ae' },
  { id: 'quest', icon: '🔥💧', title: 'Квест', color: '#90a4ae' },
];
const SPOKEN = { ttt: 'Крестики-нолики!', draw: 'Рисуем вместе!', hero: 'Покажи героя!' };
export const PLAYERS = {
  dad: { icon: '👨', name: 'Папа', color: '#3d7bff' },
  son: { icon: '🦸', name: 'Сын', color: '#ff5a5f' },
};

const $ = (sel, el = document) => el.querySelector(sel);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null) el.append(kid);
  return el;
};
export { h };

const params = new URLSearchParams(location.search);
let room = params.get('r');

// Без комнаты: папа попадает на приветствие, а если комната уже была — сразу в неё.
if (!room) {
  const saved = localStorage.getItem('dali.myRoom');
  if (saved) location.replace('?r=' + saved);
  else showWelcome();
} else {
  startRoom(room);
}

function showWelcome() {
  $('#bar').hidden = true;
  $('#view').replaceChildren(
    h('div', { class: 'welcome' },
      h('div', { class: 'logo' }, '🎲'),
      h('h1', {}, 'Дали'),
      h('p', {}, 'Игры для папы и сына по ссылке'),
      h('button', {
        class: 'big-btn', onclick: () => {
          const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
          localStorage.setItem('dali.myRoom', id);
          localStorage.setItem('dali.role.' + id, 'dad');
          location.href = '?r=' + id;
        },
      }, '🎮 Создать нашу комнату'),
    ),
  );
}

function startRoom(id) {
  localStorage.setItem('dali.myRoom', id);
  // Кто открыл ссылку впервые и не создавал комнату, тот сын. Ничего выбирать не нужно.
  const roleKey = 'dali.role.' + id;
  const me = localStorage.getItem(roleKey) || 'son';
  localStorage.setItem(roleKey, me);
  const other = me === 'dad' ? 'son' : 'dad';
  const base = 'rooms/' + id;

  const ctx = {
    db, base, me, other, PLAYERS, h, say, sound, confetti,
    addStar: (n = 1) => db.transaction(base + '/stars', (v) => (v || 0) + n),
  };

  // Присутствие: раз в 5 секунд отмечаемся.
  const beat = () => db.set(`${base}/presence/${me}`, Date.now());
  beat();
  setInterval(beat, 5000);

  buildBar(ctx, id);

  let current = null; // { id, cleanup }
  db.onValue(base + '/game', (gameId) => {
    if (current && current.id === gameId) return;
    current?.cleanup?.();
    const view = $('#view');
    view.replaceChildren();
    const game = GAMES.find((g) => g.id === gameId && g.mod);
    if (!game) {
      current = { id: null };
      showMenu(ctx, view);
      return;
    }
    if (SPOKEN[game.id]) say(SPOKEN[game.id]);
    const wrap = h('div', { class: 'game game-' + game.id });
    view.append(wrap);
    current = { id: game.id, cleanup: game.mod.mount(wrap, ctx) };
  });
}

function buildBar(ctx, id) {
  const { base, me } = ctx;
  const bar = $('#bar');
  bar.hidden = false;
  const avatars = Object.entries(PLAYERS).map(([key, p]) =>
    h('div', { class: 'avatar' + (key === me ? ' me' : ''), 'data-p': key, style: `--c:${p.color}` },
      h('span', { class: 'face' }, p.icon), h('span', { class: 'dot' })),
  );
  const starNum = h('span', { class: 'num' }, '0');
  const stars = h('div', { class: 'stars', title: 'Наши звёзды' }, '⭐', starNum);
  const muteBtn = h('button', { class: 'icon-btn', title: 'Звук', onclick: () => { muteBtn.textContent = toggleMute() ? '🔇' : '🔊'; } }, isMuted() ? '🔇' : '🔊');
  const homeBtn = h('button', { class: 'icon-btn', title: 'Все игры', onclick: () => { sound('tap'); db.set(base + '/game', null); } }, '🏠');
  const shareBtn = me === 'dad'
    ? h('button', { class: 'icon-btn', title: 'Ссылка для сына', onclick: () => showShare(id) }, '🔗')
    : null;
  bar.replaceChildren(...[homeBtn, h('div', { class: 'players' }, avatars), stars, h('div', { class: 'spacer' }), shareBtn, muteBtn].filter(Boolean));

  db.onValue(base + '/presence', (p) => {
    const now = Date.now();
    for (const el of bar.querySelectorAll('.avatar')) {
      const ts = p?.[el.dataset.p] || 0;
      el.classList.toggle('online', now - ts < 20000);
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

function showMenu(ctx, view) {
  const cards = GAMES.map((g) =>
    h('button', {
      class: 'card' + (g.mod ? '' : ' locked'), style: `--c:${g.color}`,
      onclick: () => {
        if (!g.mod) { sound('wrong'); say('Эта игра скоро появится'); return; }
        sound('pop');
        ctx.db.set(ctx.base + '/game', g.id);
      },
    },
    h('span', { class: 'card-icon' }, g.icon),
    h('span', { class: 'card-title' }, g.title),
    g.mod ? null : h('span', { class: 'lock' }, '🔒')),
  );
  view.append(h('div', { class: 'menu' }, cards));
}

function showShare(id) {
  const url = location.origin + location.pathname + '?r=' + id;
  const close = () => modal.remove();
  const copyBtn = h('button', {
    class: 'big-btn', onclick: async () => {
      try { await navigator.clipboard.writeText(url); copyBtn.textContent = '✅ Скопировано'; }
      catch { copyBtn.textContent = 'Выделите ссылку выше'; }
    },
  }, '📋 Скопировать');
  const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
    h('div', { class: 'modal-box' },
      h('h2', {}, 'Ссылка для сына'),
      h('p', {}, 'Отправьте её в чат звонка. Сын откроет и сразу попадёт в комнату. Ссылка всегда одна и та же.'),
      h('input', { class: 'link', readonly: '', value: url, onclick: (e) => e.target.select() }),
      h('div', { class: 'row' }, copyBtn, h('button', { class: 'big-btn ghost', onclick: close }, 'Закрыть')),
      db.mode === 'local'
        ? h('p', { class: 'warn' }, 'Сейчас локальный режим: игра работает только между вкладками этого браузера. Для игры по интернету нужно подключить Firebase.')
        : null,
    ));
  document.body.append(modal);
}
