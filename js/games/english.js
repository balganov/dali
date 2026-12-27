// «Английский вдвоём»: короткие уровни по темам. Каждое задание засчитывается, только когда
// справились оба. Ребёнку почти не нужно читать: картинки и озвучка, слова читает взрослый.
// Ошибка ничего не отнимает: задание просто ещё раз встретится в конце уровня.
import { TOPICS } from '../english.js';
import { isMuted, playUrl, stopVoice } from '../fx.js';
import { celebrate, warmPhotos } from '../photos.js';

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const LEVELS = TOPICS.flatMap((t) => [
  { id: `${t.id}-1`, topic: t, n: 1, words: t.words.slice(0, 6) },
  { id: `${t.id}-2`, topic: t, n: 2, words: t.words.slice(4) },
]);
const levelById = (id) => LEVELS.find((l) => l.id === id);
const wordOf = (lvl, en) => lvl.topic.words.find((w) => w.en === en);

// ---------- озвучка (только в этой игре) ----------
// Слова и фразы записаны заранее нейросетевым голосом (sounds/en/*.mp3, tools/tts.py): звучат одинаково
// на обоих компьютерах и не обрезаются. Если файла нет, говорит голос браузера.
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const audioUrl = (t) => `sounds/en/${slug(t)}.mp3`;
let voice = null;
function pickVoice() {
  const vs = (window.speechSynthesis?.getVoices() || []).filter((v) => /^en[-_]/i.test(v.lang));
  voice = vs.find((v) => v.localService && /en[-_]US/i.test(v.lang)) || vs.find((v) => v.localService) || vs[0] || null;
}
if (window.speechSynthesis) { pickVoice(); speechSynthesis.addEventListener?.('voiceschanged', pickVoice); }
function browserSay(text) {
  if (!window.speechSynthesis) return;
  try {
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text + '.');
    u.lang = voice?.lang || 'en-US';
    if (voice) u.voice = voice;
    speechSynthesis.speak(u);
  } catch { /* без озвучки */ }
}
async function say(text) {
  if (isMuted()) return;
  if (!(await playUrl(audioUrl(text)))) browserSay(text);
}
const preload = (texts) => texts.forEach((t) => playUrl(audioUrl(t), { load: true }));

// ---------- уровень ----------
function others(lvl, w, n = 3) {
  const pool = lvl.words.filter((x) => x.en !== w.en);
  const extra = lvl.topic.words.filter((x) => x.en !== w.en && !pool.includes(x));
  return shuffle([...shuffle(pool), ...shuffle(extra)].slice(0, n + 2)).slice(0, n);
}
function makeTasks(lvl) {
  const ws = shuffle([...lvl.words]);
  const w = (i) => ws[i % ws.length];
  const opt = (x) => shuffle([x, ...others(lvl, x)]).map((y) => y.en);
  const pairs = shuffle([...lvl.words]).slice(0, 4).map((x) => x.en);
  return [
    { type: 'listen', word: w(0).en, options: opt(w(0)) },
    { type: 'halves', pairs, hostOrder: shuffle([...pairs]), kidOrder: shuffle([...pairs]) },
    { type: 'say', word: w(1).en, options: opt(w(1)), speaker: 'host' },
    { type: 'listen', word: w(2).en, options: opt(w(2)) },
    { type: 'say', word: w(3).en, options: opt(w(3)), speaker: 'host' },
    { type: 'phrase', word: w(4).en, order: shuffle(lvl.topic.phrase(w(4)).map((_, i) => i)) },
  ];
}
const EMPTY_TASK = { picks: null, wrong: null, matched: '', sel: null, step: 0, pick: null, miss: false };
function startLevel(id, prev) {
  const lvl = levelById(id);
  return { phase: 'play', level: id, tasks: makeTasks(lvl), i: 0, ...EMPTY_TASK, matched: '0000', done: prev?.done || {}, round: (prev?.round || 0) + 1 };
}
const mapState = (prev) => ({ phase: 'map', done: prev?.done || {}, round: (prev?.round || 0) + 1 });
const valid = (s) => s && (s.phase === 'map' || (levelById(s.level) && Array.isArray(s.tasks) && s.tasks[s.i]) || (s.phase === 'done' && levelById(s.level)));

export function mount(el, ctx) {
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar } = ctx;
  const path = base + '/hero/eng';
  const other = me === 'kid' ? 'host' : 'kid';
  let state = null;
  let first = true;
  // Озвучка привязана к текущему заданию: при смене задания, уровня или выходе из игры
  // все отложенные слова отменяются и текущий звук обрывается, чтобы не звучали старые карточки.
  let curKey = null;
  const timers = new Set();
  function speakLater(text, ms) {
    const k = curKey;
    const id = setTimeout(() => { timers.delete(id); if (curKey === k) say(text); }, ms);
    timers.add(id);
  }
  function hush() {
    timers.forEach(clearTimeout); timers.clear();
    stopVoice();
    try { speechSynthesis.cancel(); } catch { /* нет озвучки */ }
  }

  // переход к следующему заданию: делает тот, кто завершил задание; транзакция не даст сделать это дважды
  function advance(fromI) {
    db.transaction(path, (cur) => {
      if (!cur || cur.phase !== 'play' || cur.i !== fromI) return cur;
      const task = cur.tasks[cur.i];
      const tasks = [...cur.tasks];
      if (cur.miss && !task.retry && (task.type === 'listen' || task.type === 'say')) tasks.push({ ...task, retry: true });
      if (cur.i + 1 >= tasks.length) return { ...cur, tasks, phase: 'done', done: { ...(cur.done || {}), [cur.level.replace('-', '_')]: true } };
      return { ...cur, tasks, i: cur.i + 1, ...EMPTY_TASK, matched: '0000' };
    });
  }
  const wrongList = (s, who) => (s.wrong?.[who] ? String(s.wrong[who]).split(',') : []);
  function markWrong(s, who, en) {
    sound('fail');
    db.update(path, { ['wrong/' + who]: [...wrongList(s, who), en].join(','), miss: true });
  }

  // ---------- действия ----------
  function listenPick(en) {
    const s = state; const t = s.tasks[s.i];
    if (s.picks?.[me] === t.word) return;
    if (en !== t.word) { markWrong(s, me, en); return; }
    sound('yay'); if (!s.picks?.[other]) speakLater(en, 1300); // если второй уже нашёл, сразу будет следующее слово
    db.transaction(path, (cur) => {
      if (!cur || cur.i !== s.i || cur.phase !== 'play') return cur;
      return { ...cur, picks: { ...(cur.picks || {}), [me]: en } };
    });
  }
  function halvesPick(idx) {
    const s = state; const t = s.tasks[s.i];
    const order = me === 'host' ? t.hostOrder : t.kidOrder;
    const en = order[idx];
    if (s.matched[t.pairs.indexOf(en)] === '1') return;
    sound('tap');
    if (me === 'host') say(en);
    db.transaction(path, (cur) => {
      if (!cur || cur.i !== s.i || cur.phase !== 'play') return cur;
      const sel = { ...(cur.sel || {}), [me]: en };
      if (!sel.host || !sel.kid) return { ...cur, sel };
      if (sel.host === sel.kid) {
        const m = cur.matched.split(''); m[t.pairs.indexOf(en)] = '1';
        return { ...cur, sel: null, matched: m.join(''), last: en };
      }
      return { ...cur, sel: null, miss: true, flop: (cur.flop || 0) + 1 };
    });
  }
  function sayPick(en) {
    const s = state; const t = s.tasks[s.i];
    if (s.pick === t.word) return;
    if (en !== t.word) { markWrong(s, me, en); return; }
    sound('yay');
    db.update(path, { pick: en });
    setTimeout(() => advance(s.i), 1400);
  }
  function phrasePick(k) {
    const s = state; const t = s.tasks[s.i];
    const lvl = levelById(s.level);
    const pieces = lvl.topic.phrase(wordOf(lvl, t.word));
    const step = s.step || 0;
    const turn = step % 2 === 0 ? 'kid' : 'host';
    if (step >= pieces.length) return;
    if (turn !== me) { sound('wrong'); return; }
    if (k !== step) { sound('fail'); db.update(path, { miss: true }); return; }
    sound('pop'); say(pieces[k][0]);
    db.update(path, { step: step + 1 });
    if (step + 1 >= pieces.length) { setTimeout(() => sound('yay', 'eng-p' + s.round + s.i), 500); setTimeout(() => advance(s.i), 4500); }
  }

  // ---------- картинки ----------
  function pic(w, cls = '') {
    if (!w) return h('span', {});
    if (w.img) return h('div', { class: 'en-pic ' + cls }, h('img', { src: w.img, alt: '', draggable: 'false' }));
    if (w.color) return h('div', { class: 'en-pic ' + cls }, h('span', { class: 'en-color', style: `--c:${w.color}` }));
    if (w.num) return h('div', { class: 'en-pic ' + cls }, h('span', { class: 'en-num' }, String(w.num)), h('span', { class: 'en-dots' }, '●'.repeat(w.num)));
    return h('div', { class: 'en-pic ' + cls }, h('span', { class: 'en-emoji' }, w.pic));
  }
  const speakBtn = (text, label = '🔊') => h('button', { class: 'en-speak', onclick: () => say(text) }, label);
  const who = (w) => h('span', { class: 'en-who', style: `--c:${PLAYERS[w].color}` }, PLAYERS[w].icon);

  function renderMap(s) {
    const done = s.done || {};
    el.replaceChildren(
      h('div', { class: 'turn', style: '--c:#1e88e5' }, 'Английский вдвоём: выберите уровень'),
      h('div', { class: 'en-map' }, TOPICS.map((t) => h('div', { class: 'en-topic' },
        h('div', { class: 'en-topic-icon' }, t.icon), h('div', { class: 'en-topic-title' }, t.title),
        h('div', { class: 'row' }, [1, 2].map((n) => {
          const id = `${t.id}-${n}`;
          return h('button', { class: 'en-lvl' + (done[id.replace('-', '_')] ? ' done' : ''), onclick: () => { sound('tap'); db.set(path, startLevel(id, s)); } },
            done[id.replace('-', '_')] ? `⭐ ${n}` : String(n));
        }))))));
  }
  function header(s, lvl) {
    return h('div', { class: 'en-head' },
      ctx.isHost ? h('button', { class: 'small-btn ghost', title: 'Карта уровней', onclick: () => { sound('tap'); db.set(path, mapState(s)); } }, '🗺️') : null,
      h('span', { class: 'en-title' }, `${lvl.topic.icon} ${lvl.topic.title} ${lvl.n}`),
      h('span', { class: 'en-progress' }, s.tasks.map((_, k) => h('i', { class: k < s.i ? 'ok' : k === s.i ? 'now' : '' }))));
  }

  function renderTask(s) {
    const lvl = levelById(s.level);
    const t = s.tasks[s.i];
    const w = wordOf(lvl, t.word);
    const parts = [header(s, lvl)];
    if (t.type === 'listen') {
      const myWrong = wrongList(s, me);
      parts.push(h('div', { class: 'turn', style: '--c:#00897b' }, '👂 Послушай и нажми картинку'), speakBtn(t.word, '🔊 Ещё раз'),
        h('div', { class: 'en-grid' }, t.options.map((en) => {
          const x = wordOf(lvl, en);
          const pickedBy = ['kid', 'host'].filter((p) => s.picks?.[p] === en);
          return h('button', { class: 'en-card' + (myWrong.includes(en) ? ' wrong' : '') + (pickedBy.length ? ' right' : ''), onclick: () => listenPick(en) },
            pic(x), me === 'host' ? h('span', { class: 'en-word small' }, en) : null,
            pickedBy.length ? h('span', { class: 'en-whos' }, pickedBy.map(who)) : null);
        })),
        h('div', { class: 'en-hint' }, s.picks?.[me] ? (s.picks?.[other] ? '🎉' : `Ждём ${PLAYERS[other].icon}…`) : ''));
    } else if (t.type === 'halves') {
      const order = me === 'host' ? t.hostOrder : t.kidOrder;
      parts.push(h('div', { class: 'turn', style: '--c:#6d4c41' }, me === 'host' ? `🧩 Нажми слово и скажи его — ${PLAYERS.kid.icon} найдёт картинку` : '🧩 Слушай слово и нажми картинку'),
        h('div', { class: 'en-grid' }, order.map((en, idx) => {
          const x = wordOf(lvl, en);
          const ok = s.matched[t.pairs.indexOf(en)] === '1';
          const selected = s.sel?.[me] === en;
          return h('button', { class: 'en-card' + (ok ? ' right' : '') + (selected ? ' sel' : ''), onclick: () => halvesPick(idx) },
            me === 'host' ? h('span', { class: 'en-word' }, en) : pic(x),
            me === 'host' ? h('span', { class: 'en-ru' }, x.ru) : null);
        })));
    } else if (t.type === 'say') {
      // говорит по-английски всегда взрослый: ребёнок пока не читает и не произносит английские слова
      const speaking = me === 'host';
      const solved = s.pick === t.word;
      if (speaking) {
        parts.push(h('div', { class: 'turn', style: '--c:#e53935' }, `🗣️ Скажи по-английски! ${PLAYERS[other].icon} найдёт`),
          h('div', { class: 'en-big' }, pic(w, 'big'), speakBtn(t.word, '🔊 Подсказка')),
          me === 'host' ? h('div', { class: 'en-word' }, `${t.word} — ${w.ru}`) : null,
          h('div', { class: 'en-hint' }, solved ? `🎉 ${PLAYERS[other].icon} понял!` : (s.wrong?.[other] ? `${PLAYERS[other].icon} пока не угадал, скажи ещё` : '')));
      } else {
        const myWrong = wrongList(s, me);
        parts.push(h('div', { class: 'turn', style: '--c:#e53935' }, `👂 Что сказал ${PLAYERS[other].icon}? Нажми`),
          h('div', { class: 'en-grid' }, t.options.map((en) => {
            const x = wordOf(lvl, en);
            return h('button', { class: 'en-card' + (myWrong.includes(en) ? ' wrong' : '') + (solved && en === t.word ? ' right' : ''), onclick: () => sayPick(en) },
              me === 'host' ? h('span', { class: 'en-word' }, en) : pic(x));
          })));
      }
    } else if (t.type === 'phrase') {
      const pieces = lvl.topic.phrase(w);
      const step = s.step || 0;
      const full = pieces.map((p) => p[0]).join(' ');
      const turn = step % 2 === 0 ? 'kid' : 'host';
      const piece = (p, k, placed) => h('button', { class: 'en-piece' + (placed ? ' placed' : ''), onclick: placed ? null : () => phrasePick(k) },
        typeof p[1] === 'object' ? pic(p[1], 'tiny') : h('span', { class: 'en-emoji small' }, p[1] || '·'), h('span', { class: 'en-word small' }, p[0]));
      parts.push(h('div', { class: 'turn', style: '--c:#5e35b1' }, step >= pieces.length ? '🎉 Фраза готова!' : `🧱 Собери фразу. Ходит ${PLAYERS[turn].icon}`),
        speakBtn(full, '🔊 Послушать фразу'),
        h('div', { class: 'en-slots' }, pieces.map((p, k) => (k < step ? piece(p, k, true) : h('span', { class: 'en-slot' }, '?')))),
        h('div', { class: 'en-pieces' }, t.order.filter((k) => k >= step).map((k) => piece(pieces[k], k, false))),
        me === 'host' ? h('div', { class: 'en-ru' }, full) : null);
    }
    el.replaceChildren(...parts.filter(Boolean));
  }
  function renderDone(s) {
    const lvl = levelById(s.level);
    const idx = LEVELS.indexOf(lvl);
    const next = LEVELS[idx + 1];
    el.replaceChildren(
      h('div', { class: 'turn', style: '--c:#1b9e3e' }, '🎉 Уровень пройден! 🎁'),
      h('div', { class: 'en-words-done' }, lvl.words.map((w) => h('button', { class: 'en-card mini', onclick: () => say(w.en) }, pic(w), h('span', { class: 'en-word small' }, w.en)))),
      h('div', { class: 'row' },
        next ? h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, startLevel(next.id, s)); } }, `➡️ ${next.topic.icon} ${next.topic.title} ${next.n}`) : null,
        h('button', { class: 'big-btn ghost', onclick: () => { sound('tap'); db.set(path, mapState(s)); } }, '🗺️ Карта')));
  }

  let last = { key: null, matched: null, phase: null, flop: 0, all: false };
  warmPhotos(ctx);
  let preloaded = null;
  const unsub = db.onValue(path, (s) => {
    if (!valid(s)) { initLater(path, valid, (v) => mapState(v)); return; }
    if (s.phase === 'play' && s.round !== preloaded) {
      preloaded = s.round;
      const t = levelById(s.level).topic;
      preload(t.words.flatMap((w) => { const ps = t.phrase(w); return [w.en, ps.map((p) => p[0]).join(' '), ...ps.map((p) => p[0])]; }));
    }
    const key = `${s.round}:${s.i}:${s.phase}`;
    if (key !== curKey) { hush(); curKey = key; }
    if (!first) {
      if (s.phase === 'done' && last.phase === 'play') {
        // все уровни пройдены впервые — большой праздник с нашей фотографией
        const allNow = LEVELS.every((l) => s.done?.[l.id.replace('-', '_')]);
        if (allNow && !last.all) celebrate(ctx, 'eng-all-' + s.round);
        else { sound('yay', JSON.stringify(s.tasks)); confetti(); }
        if (me === 'host') addStar(2);
      }
      if (s.phase === 'play' && key !== last.key) {
        const t = s.tasks[s.i];
        const lvl = levelById(s.level);
        // небольшая пауза: если состояние сразу поменяется (переход ещё не подтверждён), слово не прозвучит
        if (t.type === 'listen') speakLater(t.word, 500);
        if (t.type === 'phrase') speakLater(lvl.topic.phrase(wordOf(lvl, t.word)).map((p) => p[0]).join(' '), 500);
      }
      if (s.phase === 'play' && key === last.key && s.matched !== last.matched && s.last) { sound('yay', 'eng-' + s.round + s.matched); if (me === 'kid') speakLater(s.last, 1300); }
      if (s.phase === 'play' && key === last.key && (s.flop || 0) > last.flop) sound('fail', 'eng-f' + s.round + s.flop);
      const t = s.tasks?.[s.i];
      if (t?.type === 'phrase' && key === last.key && s.step >= 0 && s.step !== last.step && s.step === t.order.length) speakLater(levelById(s.level).topic.phrase(wordOf(levelById(s.level), t.word)).map((p) => p[0]).join(' '), 1800);
    }
    // задание выполнено обоими: переходим дальше (переход защищён от двойного срабатывания)
    if (s.phase === 'play') {
      const t = s.tasks[s.i];
      if (t.type === 'listen' && s.picks?.host === t.word && s.picks?.kid === t.word) setTimeout(() => advance(s.i), 1000);
      if (t.type === 'halves' && s.matched && !s.matched.includes('0')) setTimeout(() => advance(s.i), 2600); // успеть услышать последнее слово
    }
    last = { key, matched: s.matched, phase: s.phase, flop: s.flop || 0, step: s.step, all: LEVELS.every((l) => s.done?.[l.id.replace('-', '_')]) };
    state = s;
    first = false;
    if (s.phase === 'map') renderMap(s);
    else if (s.phase === 'done') renderDone(s);
    else renderTask(s);
  });
  return () => { unsub(); curKey = 'gone'; hush(); };
}
