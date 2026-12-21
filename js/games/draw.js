// Общая доска: оба рисуют на одном листе, линии появляются у другого почти сразу.
const COLORS = ['#222222', '#ff3b30', '#ff9500', '#ffcc00', '#34c759', '#00b7ff', '#5856d6', '#ff2d92'];
const SIZES = [6, 14, 30];
const W = 1600, H = 1000; // логический размер листа, одинаковый у обоих

export function mount(el, ctx) {
  const { db, base, h, sound, say } = ctx;
  const path = base + '/draw';
  const clientId = Math.random().toString(36).slice(2, 10);
  let color = ctx.me === 'son' ? '#ff3b30' : '#00b7ff';
  let size = SIZES[1];
  let strokes = [];
  let gen = null;

  const canvas = h('canvas', { class: 'board' });
  const g = canvas.getContext('2d');
  const wrap = h('div', { class: 'board-wrap' }, canvas);

  const colorBtns = COLORS.map((c) => h('button', { class: 'swatch', style: `--c:${c}`, onclick: () => { color = c; sound('tap'); sync(); } }));
  const sizeBtns = SIZES.map((s) => h('button', { class: 'size', onclick: () => { size = s; sound('tap'); sync(); } }, h('span', { style: `width:${s * 0.9 + 4}px;height:${s * 0.9 + 4}px` })));
  const eraser = h('button', { class: 'tool', title: 'Ластик', onclick: () => { color = '#ffffff'; sound('tap'); sync(); } }, '🧽');
  let armed = null;
  const trash = h('button', {
    class: 'tool', title: 'Очистить', onclick: () => {
      if (!armed) {
        trash.classList.add('armed'); trash.textContent = '❓';
        say('Нажми ещё раз, чтобы стереть всё');
        armed = setTimeout(() => { armed = null; trash.classList.remove('armed'); trash.textContent = '🗑️'; }, 3000);
        return;
      }
      clearTimeout(armed); armed = null; trash.classList.remove('armed'); trash.textContent = '🗑️';
      sound('pop');
      db.update(path, { gen: (gen || 0) + 1, strokes: null });
    },
  }, '🗑️');
  const tools = h('div', { class: 'tools' }, colorBtns, h('div', { class: 'sep' }), sizeBtns, h('div', { class: 'sep' }), eraser, trash);
  el.append(wrap, tools);

  function sync() {
    colorBtns.forEach((b, i) => b.classList.toggle('on', COLORS[i] === color));
    sizeBtns.forEach((b, i) => b.classList.toggle('on', SIZES[i] === size));
    eraser.classList.toggle('on', color === '#ffffff');
  }
  sync();

  // Масштаб: лист вписывается в доступное место, пропорции сохраняются.
  let scale = 1;
  function fit() {
    const r = wrap.getBoundingClientRect();
    scale = Math.min(r.width / W, r.height / H);
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = W * scale + 'px';
    canvas.style.height = H * scale + 'px';
    canvas.width = Math.round(W * scale * dpr);
    canvas.height = Math.round(H * scale * dpr);
    g.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    redraw();
  }
  function redraw() {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    strokes.forEach(paint);
  }
  function paint(s) {
    const p = s.pts;
    if (!p || p.length < 2) return;
    g.strokeStyle = g.fillStyle = s.c;
    g.lineWidth = s.w;
    g.lineCap = g.lineJoin = 'round';
    if (p.length === 2) {
      g.beginPath(); g.arc(p[0], p[1], s.w / 2, 0, Math.PI * 2); g.fill();
      return;
    }
    g.beginPath();
    g.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
    g.stroke();
  }
  const ro = new ResizeObserver(fit);
  ro.observe(wrap);

  // Рисование своей рукой.
  let cur = null;
  let timer = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / scale), Math.round((e.clientY - r.top) / scale)];
  };
  function flush() {
    if (!cur || cur.pts.length < 2) return;
    const s = { c: cur.c, w: cur.w, a: clientId, pts: cur.pts.slice() };
    strokes.push(s);
    db.push(path + '/strokes', s);
    cur.pts = cur.pts.slice(-2); // следующий кусок продолжает линию с последней точки
    cur.sent = true;
  }
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    cur = { c: color, w: size, pts: pos(e), sent: false };
    paint({ c: cur.c, w: cur.w, pts: cur.pts });
    timer = setInterval(flush, 60);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!cur) return;
    const [x, y] = pos(e);
    const n = cur.pts.length;
    if (Math.abs(x - cur.pts[n - 2]) + Math.abs(y - cur.pts[n - 1]) < 2) return;
    paint({ c: cur.c, w: cur.w, pts: [cur.pts[n - 2], cur.pts[n - 1], x, y] });
    cur.pts.push(x, y);
  });
  const end = () => {
    if (!cur) return;
    clearInterval(timer);
    if (!(cur.sent && cur.pts.length === 2)) flush();
    cur = null;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // Чужие линии и очистка листа.
  const unsubs = [
    db.onValue(path + '/gen', (v) => {
      v = v || 0;
      if (gen !== null && v !== gen) { strokes = []; redraw(); }
      gen = v;
    }),
    db.onChildAdded(path + '/strokes', (key, s) => {
      if (!s || s.a === clientId) return;
      strokes.push(s);
      paint(s);
    }),
  ];

  return () => { unsubs.forEach((u) => u()); ro.disconnect(); clearInterval(timer); };
}
