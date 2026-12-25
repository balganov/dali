// Слой синхронизации. Если в firebase-config.js есть настройки, используем
// Firebase Realtime Database. Иначе работаем локально (вкладки одного браузера
// через BroadcastChannel) — удобно для проверки без интернета.
import { firebaseConfig } from '../firebase-config.js';

const split = (path) => path.split('/').filter(Boolean);
export const newKey = () =>
  Date.now().toString(36).padStart(9, '0') + Math.random().toString(36).slice(2, 7);

function getAt(tree, path) {
  let node = tree;
  for (const k of split(path)) {
    if (node == null || typeof node !== 'object') return null;
    node = node[k];
  }
  return node === undefined ? null : node;
}

function setAt(tree, path, value) {
  const keys = split(path);
  let node = tree;
  for (let i = 0; i < keys.length - 1; i++) {
    if (node[keys[i]] == null || typeof node[keys[i]] !== 'object') node[keys[i]] = {};
    node = node[keys[i]];
  }
  const last = keys[keys.length - 1];
  if (value === null || value === undefined) delete node[last];
  else node[last] = JSON.parse(JSON.stringify(value));
}

function makeLocal() {
  const KEY = 'dali.localdb';
  const chan = 'BroadcastChannel' in window ? new BroadcastChannel('dali-db') : null;
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  let tree = load();
  const valueSubs = new Set();
  const childSubs = new Set();
  const removedSubs = new Set();

  const notify = () => {
    for (const s of valueSubs) {
      const v = JSON.stringify(getAt(tree, s.path));
      if (v !== s.last) { s.last = v; s.cb(JSON.parse(v)); }
    }
    for (const s of childSubs) {
      const obj = getAt(tree, s.path) || {};
      for (const k of Object.keys(obj).sort()) {
        if (!s.seen.has(k)) { s.seen.add(k); s.cb(k, obj[k]); }
      }
      for (const k of [...s.seen]) if (!(k in obj)) s.seen.delete(k);
    }
    for (const s of removedSubs) {
      const obj = getAt(tree, s.path) || {};
      for (const k of [...s.known]) if (!(k in obj)) { s.known.delete(k); s.cb(k); }
      for (const k of Object.keys(obj)) s.known.add(k);
    }
  };
  const commit = () => {
    localStorage.setItem(KEY, JSON.stringify(tree));
    chan?.postMessage('changed');
    notify();
  };
  chan && (chan.onmessage = () => { tree = load(); notify(); });
  // Перед каждой записью перечитываем общее хранилище, чтобы не затереть изменения другой вкладки.
  const fresh = () => { tree = load(); };

  // Вход в локальном режиме: «Google»-пользователь общий для всех вкладок (как одно и то же лицо
  // на разных устройствах), анонимный — свой у каждой вкладки.
  const anonId = 'anon-' + Math.random().toString(36).slice(2, 8);
  const devAs = new URLSearchParams(location.search).get('as');
  const userOf = () => (devAs !== 'kid' && localStorage.getItem('dali.localuser') === 'google'
    ? { uid: 'local-adult', anon: false, name: 'Тестовый взрослый' }
    : { uid: anonId, anon: true });
  const auth = {
    available: true,
    async ready() { return userOf(); },
    async google() { localStorage.setItem('dali.localuser', 'google'); setTimeout(fire); return userOf(); },
    async googleRedirect() { localStorage.setItem('dali.localuser', 'google'); location.reload(); },
    async signOut() { localStorage.removeItem('dali.localuser'); setTimeout(fire); },
    onChange(cb) { authSubs.add(cb); return () => authSubs.delete(cb); },
  };
  const authSubs = new Set();
  const fire = () => authSubs.forEach((cb) => cb(userOf()));
  addEventListener('storage', (e) => { if (e.key === 'dali.localuser') fire(); });

  return {
    mode: 'local',
    auth,
    get TS() { return Date.now(); },
    onValue(path, cb) {
      const s = { path, cb, last: undefined };
      valueSubs.add(s);
      queueMicrotask(notify);
      return () => valueSubs.delete(s);
    },
    onChildAdded(path, cb) {
      const s = { path, cb, seen: new Set() };
      childSubs.add(s);
      queueMicrotask(notify);
      return () => childSubs.delete(s);
    },
    onChildRemoved(path, cb) {
      const s = { path, cb, known: new Set(Object.keys(getAt(tree, path) || {})) };
      removedSubs.add(s);
      return () => removedSubs.delete(s);
    },
    async once(path) { fresh(); return getAt(tree, path); },
    presence(path) {
      const mark = () => { fresh(); setAt(tree, path, { t: Date.now() }); commit(); };
      mark();
      const timer = setInterval(mark, 15000);
      addEventListener('pagehide', () => { fresh(); setAt(tree, path, null); commit(); });
      return () => clearInterval(timer);
    },
    async set(path, value) { fresh(); setAt(tree, path, value); commit(); },
    async update(path, obj) {
      fresh();
      for (const [k, v] of Object.entries(obj)) setAt(tree, (path ? path + '/' : '') + k, v);
      commit();
    },
    async push(path, value) { fresh(); const k = newKey(); setAt(tree, path + '/' + k, value); commit(); return k; },
    async remove(path) { fresh(); setAt(tree, path, null); commit(); },
    async transaction(path, fn) {
      fresh();
      const v = fn(getAt(tree, path));
      if (v === undefined) return { committed: false, snapshot: { val: () => getAt(tree, path) } }; // как в Firebase: undefined = отмена
      setAt(tree, path, v); commit();
      return { committed: true, snapshot: { val: () => v } };
    },
  };
}

async function makeFirebase(config) {
  const fb = await import('../vendor/firebase.js');
  const app = fb.initializeApp(config);
  const db = fb.getDatabase(app);
  const r = (p) => (p ? fb.ref(db, p) : fb.ref(db));
  const fa = fb.getAuth(app);
  const info = (u) => u && { uid: u.uid, anon: u.isAnonymous, name: u.displayName || u.email || '' };
  // Каждый посетитель входит в Firebase: ребёнок анонимно (без экрана входа), взрослый через Google.
  // Если вход в проекте ещё не включён, сайт работает по-старому (available = false).
  let first = null;
  let redirectError = null;
  const auth = {
    available: true,
    ready() {
      first ||= (async () => {
        // возврат со страницы входа Google (запасной способ входа через переход)
        // Только если мы сами уходили на страницу Google: иначе getRedirectResult без нужды
        // грузит служебную страницу Firebase, а в режиме инкогнито может долго ждать её ответа.
        if (sessionStorage.getItem('dali.redirect')) {
          sessionStorage.removeItem('dali.redirect');
          try { await fb.getRedirectResult(fa); } catch (e) { redirectError = e; console.warn('redirect', e.code || e); }
        }
        const u = await new Promise((resolve) => { const off = fb.onAuthStateChanged(fa, (x) => { off(); resolve(x); }); });
        if (u) return info(u);
        try { return info((await fb.signInAnonymously(fa)).user); }
        catch (e) { console.warn('Вход недоступен:', e.code || e); auth.available = false; return null; }
      })();
      return first;
    },
    get redirectError() { const e = redirectError; redirectError = null; return e; },
    async google() {
      const res = await fb.signInWithPopup(fa, new fb.GoogleAuthProvider());
      first = Promise.resolve(info(res.user));
      return info(res.user);
    },
    async googleRedirect() { sessionStorage.setItem('dali.redirect', '1'); await fb.signInWithRedirect(fa, new fb.GoogleAuthProvider()); },
    async signOut() { await fb.signOut(fa); first = null; },
    // любое изменение входа (в том числе если окно входа не смогло сообщить результат)
    onChange(cb) {
      return fb.onAuthStateChanged(fa, (u) => { if (u) { first = Promise.resolve(info(u)); cb(info(u)); } });
    },
  };
  return {
    mode: 'firebase',
    auth,
    get TS() { return fb.serverTimestamp(); },
    onValue: (path, cb) => fb.onValue(r(path), (snap) => cb(snap.val())),
    onChildAdded: (path, cb) => fb.onChildAdded(r(path), (snap) => cb(snap.key, snap.val())),
    onChildRemoved: (path, cb) => fb.onChildRemoved(r(path), (snap) => cb(snap.key)),
    once: async (path) => (await fb.get(r(path))).val(),
    // Присутствие: сервер сам удаляет отметку, как только соединение рвётся (закрыли вкладку).
    presence(path) {
      const me = r(path);
      const mark = () => fb.set(me, { t: fb.serverTimestamp() });
      const unsub = fb.onValue(r('.info/connected'), (snap) => {
        if (!snap.val()) return;
        fb.onDisconnect(me).remove().then(mark);
      });
      const timer = setInterval(mark, 15000);
      const leave = () => fb.remove(me);
      const back = () => { if (document.visibilityState === 'visible') mark(); };
      addEventListener('pagehide', leave);
      addEventListener('pageshow', mark);
      document.addEventListener('visibilitychange', back);
      return () => { unsub(); clearInterval(timer); removeEventListener('pagehide', leave); removeEventListener('pageshow', mark); document.removeEventListener('visibilitychange', back); };
    },
    set: (path, value) => fb.set(r(path), value),
    update: (path, obj) => fb.update(r(path), obj),
    push: async (path, value) => (await fb.push(r(path), value)).key,
    remove: (path) => fb.remove(r(path)),
    transaction: (path, fn) => fb.runTransaction(r(path), fn),
  };
}

// На localhost всегда локальный режим, чтобы проверка не трогала настоящую базу.
const isDev = ['localhost', '127.0.0.1'].includes(location.hostname);
const hasConfig = !isDev && firebaseConfig && firebaseConfig.databaseURL;
export const db = hasConfig ? await makeFirebase(firebaseConfig) : makeLocal();
