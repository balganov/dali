// Звук, голос и конфетти.
let muted = localStorage.getItem('dali.muted') === '1';
export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  localStorage.setItem('dali.muted', muted ? '1' : '0');
  return muted;
}

let ctx = null;
function tone(freq, start, dur, type = 'sine', vol = 0.15) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  const t = ctx.currentTime + start;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur);
}
// Взрыв: белый шум через фильтр низких частот с быстрым затуханием и «ударом» внизу.
function explosion(start, dur, vol, cutoff) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  const t = ctx.currentTime + start;
  f.frequency.setValueAtTime(cutoff, t);
  f.frequency.exponentialRampToValueAtTime(60, t + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(ctx.destination);
  src.start(t);
  const o = ctx.createOscillator(); // низкий удар
  const og = ctx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(35, t + 0.4);
  og.gain.setValueAtTime(vol * 0.9, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
  o.connect(og).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.5);
}

// Звуки из файлов. Загружаются заранее; пока файл не готов, играет синтезированный звук.
// yay и fail выбираются случайно из нескольких (без повтора подряд).
const SAMPLES = {
  boom: ['sounds/hit.mp3'],
  sink: ['sounds/sink.mp3'],
  yay: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `sounds/win${i}.mp3`),
  fail: [1, 2, 3, 4, 5, 6].map((i) => `sounds/lose${i}.mp3`),
  applause: ['sounds/applause.mp3'],
};
const buffers = {}; // url -> AudioBuffer | null (грузится)
const lastPick = {};
function loadSamples() {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  for (const url of Object.values(SAMPLES).flat()) {
    if (url in buffers) continue;
    buffers[url] = null;
    fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => { buffers[url] = buf; })
      .catch(() => { delete buffers[url]; });
  }
}
// seed: общая для обоих строка (например, отгаданное слово) — тогда у обоих играет один и тот же звук
function playSample(name, seed) {
  const ready = SAMPLES[name].filter((u) => buffers[u]);
  if (!ready.length) return false;
  let url;
  if (seed != null) {
    let hsh = 0;
    for (const ch of String(seed)) hsh = (hsh * 31 + ch.codePointAt(0)) >>> 0;
    url = SAMPLES[name][hsh % SAMPLES[name].length];
    if (!buffers[url]) url = ready[0];
  } else {
    const choices = ready.length > 1 ? ready.filter((u) => u !== lastPick[name]) : ready;
    url = choices[Math.floor(Math.random() * choices.length)];
  }
  lastPick[name] = url;
  const src = ctx.createBufferSource();
  src.buffer = buffers[url];
  src.connect(ctx.destination);
  src.start();
  return true;
}
// Проиграть звуковой файл (например, озвучку слова). Возвращает false, если файл не загрузился.
// Звучит только последняя просьба: если файл ещё грузился, а уже попросили другой, старый не играет.
let voiceSrc = null;
let voiceSeq = 0;
export function stopVoice() {
  voiceSeq++;
  try { voiceSrc?.stop(); } catch { /* уже закончился */ }
  voiceSrc = null;
}
export async function playUrl(url, { load = false } = {}) {
  const my = load ? 0 : ++voiceSeq;
  try {
    ctx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (!(url in buffers) || buffers[url] === null) {
      buffers[url] = buffers[url] || null;
      const buf = await fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b));
      buffers[url] = buf;
    }
    if (load || muted) return true;
    if (my !== voiceSeq) return true; // пока грузилось, попросили другое — старое не говорим
    if (ctx.state === 'suspended') {
      // Без нажатия браузер может не включить звук. Не копим слова, чтобы потом не выпалить их разом.
      await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 300))]);
      if (ctx.state !== 'running' || my !== voiceSeq) return true;
    }
    try { voiceSrc?.stop(); } catch { /* уже закончился */ }
    const src = ctx.createBufferSource();
    src.buffer = buffers[url];
    src.connect(ctx.destination);
    src.start();
    voiceSrc = src;
    window.__voiceLog?.push(url); // для проверок
    return true;
  } catch { delete buffers[url]; return false; }
}
export function preloadSamples() { try { loadSamples(); } catch { /* без звука */ } }

export function sound(name, seed) {
  if (muted) return;
  try {
    if (ctx?.state === 'suspended') ctx.resume();
    if (name === 'pop') tone(660, 0, 0.12, 'triangle');
    if (name === 'tap') tone(880, 0, 0.06, 'sine', 0.08);
    if (name === 'wrong') { tone(220, 0, 0.18, 'sawtooth', 0.08); tone(180, 0.15, 0.25, 'sawtooth', 0.08); }
    if (name === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle'));
    if (name === 'splash') { tone(300, 0, 0.15, 'sine', 0.1); tone(200, 0.08, 0.2, 'sine', 0.08); }
    if (name in SAMPLES) loadSamples();
    if (name === 'yay' && !playSample('yay', seed)) [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.12, 0.3, 'triangle'));
    if (name === 'applause' && !playSample('applause')) [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.35, 'triangle'));
    if (name === 'fail' && !playSample('fail', seed)) { tone(220, 0, 0.18, 'sawtooth', 0.08); tone(180, 0.15, 0.25, 'sawtooth', 0.08); }
    if (name === 'boom' && !playSample('boom')) explosion(0, 0.9, 0.7, 2500);
    if (name === 'sink' && !playSample('sink')) { explosion(0, 1.4, 0.8, 3200); explosion(0.25, 1.6, 0.6, 1500); explosion(0.55, 1.8, 0.4, 900); }
    if (name === 'gem') [1200, 1600].forEach((f, i) => tone(f, i * 0.06, 0.12, 'sine', 0.1));
    if (name === 'jump') tone(500, 0, 0.08, 'square', 0.04);
    if (name === 'die') [500, 350, 200].forEach((f, i) => tone(f, i * 0.08, 0.15, 'triangle', 0.12));
    if (name === 'click') tone(1000, 0, 0.04, 'square', 0.05);
    if (name === 'star') [988, 1319].forEach((f, i) => tone(f, i * 0.09, 0.25, 'sine', 0.12));
  } catch { /* звук не обязателен */ }
}

export function confetti(ms = 2500) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  document.body.appendChild(c);
  const w = (c.width = innerWidth), h = (c.height = innerHeight);
  const g = c.getContext('2d');
  const colors = ['#ff5a5f', '#ffb400', '#00c2a8', '#5b8cff', '#b45bff', '#ff7ac6'];
  const parts = Array.from({ length: 160 }, () => ({
    x: Math.random() * w, y: -20 - Math.random() * h * 0.5,
    vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 4,
    r: 6 + Math.random() * 8, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.3,
    c: colors[(Math.random() * colors.length) | 0],
  }));
  const t0 = performance.now();
  (function frame(t) {
    g.clearRect(0, 0, w, h);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.a += p.va; p.vy += 0.05;
      g.save(); g.translate(p.x, p.y); g.rotate(p.a);
      g.fillStyle = p.c; g.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
      g.restore();
    }
    if (t - t0 < ms) requestAnimationFrame(frame); else c.remove();
  })(t0);
}
