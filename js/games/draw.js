// Общая доска. Все действия (линии, заливки, очистки) лежат списком в базе
// и одинаково проигрываются у обоих. Отмена убирает последнее своё действие,
// а если последним была очистка — возвращает рисунок.
const PALETTE = [
  '#ffffff', '#c0c0c0', '#d9382b', '#e8772e', '#f7e04b', '#67c23a', '#86f59a', '#64aefc', '#3131d0', '#9130b3', '#cf72a8', '#f0b08e', '#91573a',
  '#000000', '#505050', '#6a1a12', '#a8401c', '#dba33c', '#1b3f1f', '#3f7a5e', '#2e5799', '#141261', '#4a1660', '#7a3d55', '#c0805a', '#5a3316',
];
const SIZES = [8, 20, 48];
const PW = 6400, PH = 4000; // большой лист: по умолчанию видна его часть, ➖ показывает весь
const ZOOMS = [1, 1.5, 2, 3, 4, 6]; // 1 = весь лист на экране
const START_ZOOM = 4;

export function mount(el, ctx) {
  const { db, base, h, sound, me, barSlot } = ctx;
  const path = base + '/draw/ops';
  const clientId = Math.random().toString(36).slice(2, 10);
  let color = me === 'kid' ? '#d9382b' : '#3131d0';
  let size = SIZES[1];
  let tool = 'pen';
  let zf = ZOOMS[START_ZOOM]; // масштаб: кнопки ➖➕ шагают по ZOOMS, щипок двумя пальцами — плавно
  const ops = new Map(); // key -> op
  let lastKey = '';

  // На телефоне огромный холст 6400×4000 не тянет (iPhone рисует его медленно и с задержкой),
  // поэтому там он хранится в половинном разрешении. Координаты линий у всех одинаковые.
  const phone = Math.min(screen.width, screen.height) <= 600 && matchMedia('(pointer: coarse)').matches;
  const RES = phone ? 0.5 : 1;
  const CW = Math.round(PW * RES), CH = Math.round(PH * RES);
  const canvas = h('canvas', { class: 'board', width: CW, height: CH });
  // без willReadFrequently: холст рисуется видеокартой, линии не отстают от курсора
  const g = canvas.getContext('2d');
  g.setTransform(RES, 0, 0, RES, 0, 0);
  const scroller = h('div', { class: 'board-scroll' }, canvas);

  // ---------- панель ----------
  const toolBtn = (id, icon, title) => h('button', { class: 'tool', title, 'data-tool': id, onclick: () => { tool = id; sound('tap'); sync(); } }, icon);
  const toolBtns = [toolBtn('pen', '✏️', 'Карандаш'), toolBtn('fill', '🪣', 'Заливка'), toolBtn('move', '✋', 'Двигать лист'), toolBtn('eraser', '🧽', 'Ластик')];
  const sizeBtns = SIZES.map((s) => h('button', { class: 'size', title: 'Толщина', onclick: () => { size = s; if (tool !== 'eraser') tool = 'pen'; sound('tap'); sync(); } },
    h('span', { style: `width:${Math.round(s / 2.2) + 4}px;height:${Math.round(s / 2.2) + 4}px` })));
  const undoBtn = h('button', { class: 'tool', title: 'Отменить', onclick: undo }, '↩️');
  let armed = null;
  const trash = h('button', {
    class: 'tool', title: 'Очистить всё', onclick: () => {
      if (!armed) {
        trash.classList.add('armed'); trash.textContent = '❓'; sound('wrong');
        armed = setTimeout(() => { armed = null; trash.classList.remove('armed'); trash.textContent = '🗑️'; }, 3000);
        return;
      }
      clearTimeout(armed); armed = null; trash.classList.remove('armed'); trash.textContent = '🗑️';
      sound('pop');
      // чтобы лист не рос бесконечно, удаляем всё, что было до предыдущей очистки
      // (её саму оставляем: отмена новой очистки вернёт рисунок, нарисованный после неё)
      const keys = [...ops.keys()].sort();
      const clears = keys.filter((k) => ops.get(k).t === 'c');
      if (clears.length) {
        const old = {};
        for (const k of keys) { if (k >= clears[clears.length - 1]) break; old[k] = null; }
        if (Object.keys(old).length) db.update(path, old);
      }
      db.push(path, { t: 'c', sid: newSid(), u: me, a: clientId });
    },
  }, '🗑️');
  const zoomOut = h('button', { class: 'tool', title: 'Уменьшить', onclick: () => setZoom([...ZOOMS].reverse().find((z) => z < zf - 0.01) ?? ZOOMS[0]) }, '➖');
  const zoomIn = h('button', { class: 'tool', title: 'Увеличить', onclick: () => setZoom(ZOOMS.find((z) => z > zf + 0.01) ?? ZOOMS[ZOOMS.length - 1]) }, '➕');
  const swatches = PALETTE.map((c) => h('button', { class: 'swatch', style: `--c:${c}`, onclick: () => { color = c; if (tool === 'move' || tool === 'eraser') tool = 'pen'; sound('tap'); sync(); } }));

  // инструменты и палитра живут в верхней жёлтой панели, весь экран под холст
  barSlot.replaceChildren(h('div', { class: 'draw-bar' },
    h('div', { class: 'draw-tools' }, toolBtns[0], toolBtns[3], toolBtns[1], toolBtns[2], h('i', { class: 'sep' }),
      sizeBtns, h('i', { class: 'sep' }), undoBtn, trash, h('i', { class: 'sep' }), zoomOut, zoomIn),
    h('div', { class: 'palette' }, swatches)));
  el.append(scroller);

  function sync() {
    toolBtns.forEach((b) => b.classList.toggle('on', b.dataset.tool === tool));
    sizeBtns.forEach((b, i) => b.classList.toggle('on', SIZES[i] === size && (tool === 'pen' || tool === 'eraser')));
    swatches.forEach((b, i) => b.classList.toggle('on', PALETTE[i] === color && tool !== 'eraser'));
    canvas.style.cursor = tool === 'move' ? 'grab' : tool === 'fill' ? 'cell' : 'crosshair';
    zoomOut.disabled = zf <= ZOOMS[0] + 0.01;
    zoomIn.disabled = zf >= ZOOMS[ZOOMS.length - 1] - 0.01;
  }

  // ---------- масштаб ----------
  function layout(keepCenter = true) {
    const r = scroller.getBoundingClientRect();
    const cx = (scroller.scrollLeft + scroller.clientWidth / 2) / (canvas.clientWidth || 1);
    const cy = (scroller.scrollTop + scroller.clientHeight / 2) / (canvas.clientHeight || 1);
    const fit = Math.max(0.05, Math.min((r.width - 4) / PW, (r.height - 4) / PH));
    const s = fit * zf;
    canvas.style.width = PW * s + 'px';
    canvas.style.height = PH * s + 'px';
    if (keepCenter) {
      scroller.scrollLeft = cx * PW * s - scroller.clientWidth / 2;
      scroller.scrollTop = cy * PH * s - scroller.clientHeight / 2;
    }
  }
  const clampZ = (z) => Math.max(ZOOMS[0], Math.min(ZOOMS[ZOOMS.length - 1], z));
  function setZoom(z) {
    z = clampZ(z);
    if (Math.abs(z - zf) < 0.01) return;
    zf = z;
    sound('tap');
    layout();
    sync();
  }
  const ro = new ResizeObserver(() => layout(false));
  ro.observe(scroller);
  scroller.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return; // обычная прокрутка двигает лист, с Ctrl — масштаб
    e.preventDefault();
    if (e.deltaY < 0) zoomIn.click(); else if (e.deltaY > 0) zoomOut.click();
  }, { passive: false });

  // ---------- рисование ----------
  function wipe() { g.fillStyle = '#fff'; g.fillRect(0, 0, PW, PH); }
  // Линия рисуется сглаженной кривой через середины отрезков.
  // s.k = 1 — кусок продолжает предыдущий (начинается с середины первого отрезка).
  function paintStroke(s) {
    const p = s.pts;
    if (!p || p.length < 2) return;
    g.strokeStyle = g.fillStyle = s.c;
    g.lineWidth = s.w;
    g.lineCap = g.lineJoin = 'round';
    if (p.length === 2) { if (!s.k) { g.beginPath(); g.arc(p[0], p[1], s.w / 2, 0, Math.PI * 2); g.fill(); } return; }
    g.beginPath();
    if (s.k) g.moveTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2);
    else { g.moveTo(p[0], p[1]); g.lineTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); }
    for (let i = 2; i < p.length - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    if (s.end) g.lineTo(p[p.length - 2], p[p.length - 1]);
    g.stroke();
  }
  // кусочек живой линии: от середины предпоследнего отрезка до середины последнего
  function paintTail(c, w, p) {
    const n = p.length;
    g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    if (n === 4) { g.moveTo(p[0], p[1]); g.lineTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); }
    else {
      g.moveTo((p[n - 6] + p[n - 4]) / 2, (p[n - 5] + p[n - 3]) / 2);
      g.quadraticCurveTo(p[n - 4], p[n - 3], (p[n - 4] + p[n - 2]) / 2, (p[n - 3] + p[n - 1]) / 2);
    }
    g.stroke();
  }
  function floodFill(x, y, hex) {
    // заливка работает с пикселями самого холста (на телефоне их вдвое меньше)
    const PW = CW, PH = CH;
    x = Math.round(x * RES); y = Math.round(y * RES);
    if (x < 0 || y < 0 || x >= PW || y >= PH) return;
    const img = g.getImageData(0, 0, PW, PH);
    const d = img.data;
    const n = parseInt(hex.slice(1), 16);
    const fr = (n >> 16) & 255, fg = (n >> 8) & 255, fb = n & 255;
    const i0 = (y * PW + x) * 4;
    const sr = d[i0], sg = d[i0 + 1], sb = d[i0 + 2];
    if (Math.abs(sr - fr) + Math.abs(sg - fg) + Math.abs(sb - fb) < 8) return;
    const TOL = 90;
    // 0 = не смотрели, 1 = закрашено, 2 = граница
    const mark = new Uint8Array(PW * PH);
    const near = (p) => { const i = p * 4; return Math.abs(d[i] - sr) + Math.abs(d[i + 1] - sg) + Math.abs(d[i + 2] - sb) <= TOL; };
    const stack = [x, y];
    let bx0 = PW, bx1 = 0, by0 = PH, by1 = 0;
    while (stack.length) {
      const yy = stack.pop(), xx = stack.pop();
      const row = yy * PW;
      if (mark[row + xx]) continue;
      // сканируем строку влево и вправо
      let l = xx, r = xx;
      while (l > 0 && !mark[row + l - 1] && near(row + l - 1)) l--;
      while (r < PW - 1 && !mark[row + r + 1] && near(row + r + 1)) r++;
      for (let i = l; i <= r; i++) mark[row + i] = 1;
      if (l < bx0) bx0 = l; if (r > bx1) bx1 = r; if (yy < by0) by0 = yy; if (yy > by1) by1 = yy;
      if (l > 0 && !mark[row + l - 1]) mark[row + l - 1] = 2;
      if (r < PW - 1 && !mark[row + r + 1]) mark[row + r + 1] = 2;
      for (const ny of [yy - 1, yy + 1]) {
        if (ny < 0 || ny >= PH) continue;
        const nrow = ny * PW;
        let inRun = false;
        for (let i = l; i <= r; i++) {
          const q = nrow + i;
          if (mark[q]) { inRun = false; continue; }
          if (near(q)) { if (!inRun) { stack.push(i, ny); inRun = true; } }
          else { mark[q] = 2; inRun = false; }
        }
      }
    }
    // красим область и мягкую кромку линий, чтобы не оставалось светлых ореолов
    const TOL3 = TOL * 3;
    bx0 = Math.max(0, bx0 - 1); by0 = Math.max(0, by0 - 1); bx1 = Math.min(PW - 1, bx1 + 1); by1 = Math.min(PH - 1, by1 + 1);
    for (let yy = by0; yy <= by1; yy++) for (let p = yy * PW + bx0, i = p * 4; p <= yy * PW + bx1; p++, i += 4) {
      const m = mark[p];
      if (!m) continue;
      if (m === 1 || Math.abs(d[i] - sr) + Math.abs(d[i + 1] - sg) + Math.abs(d[i + 2] - sb) <= TOL3) {
        d[i] = fr; d[i + 1] = fg; d[i + 2] = fb; d[i + 3] = 255;
      }
    }
    // через промежуточный холст: putImageData на большом холсте в фоновой вкладке иногда теряется
    const w = bx1 - bx0 + 1, hh = by1 - by0 + 1;
    const tmp = document.createElement('canvas');
    tmp.width = w; tmp.height = hh;
    tmp.getContext('2d').putImageData(img, -bx0, -by0, bx0, by0, w, hh);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(tmp, bx0, by0);
    g.restore();
  }
  function apply(op) {
    if (op.t === 'c') wipe();
    else if (op.t === 'f') floodFill(op.x, op.y, op.c);
    else paintStroke(op);
  }
  let rerenderTimer = 0;
  function rerender() {
    clearTimeout(rerenderTimer);
    rerenderTimer = setTimeout(() => {
      const list = [...ops.keys()].sort().map((k) => ops.get(k));
      let start = 0;
      list.forEach((op, i) => { if (op.t === 'c') start = i + 1; });
      wipe();
      list.slice(start).forEach(apply);
      if (cur && cur.all.length >= 2) paintStroke({ c: cur.c, w: cur.w, pts: cur.all });
    }, 30);
  }
  wipe();

  // ---------- мышь и касания ----------
  let sid = 0;
  const newSid = () => clientId + '-' + (++sid) + '-' + Date.now().toString(36);
  let cur = null, timer = null, pan = null;
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) * PW / r.width), Math.round((e.clientY - r.top) * PH / r.height)];
  };
  function flush(end = false) {
    if (!cur || cur.pts.length < 2) return;
    if (!end && cur.pts.length < 6) return;
    if (!end && performance.now() - cur.t0 < 150) return; // вдруг это начало щипка двумя пальцами
    db.push(path, { t: 's', sid: cur.sid, u: me, a: clientId, c: cur.c, w: cur.w, pts: cur.pts.slice(), k: cur.sent ? 1 : 0, end: end ? 1 : 0 });
    cur.pts = cur.pts.slice(-4);
    cur.sent = true;
  }
  // ---------- два пальца: масштаб и сдвиг листа, а не рисование ----------
  const touches = new Map(); // pointerId -> [x, y]
  let pinch = null, pinchHold = false;
  const two = () => { const [a, b] = [...touches.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; };
  function startPinch() {
    // начатая первым пальцем линия — это не рисунок, убираем её
    if (cur) {
      clearInterval(timer);
      if (cur.raf) cancelAnimationFrame(cur.raf);
      if (cur.sent) { const del = {}; for (const [k, op] of ops) if (op.sid === cur.sid) del[k] = null; db.update(path, del); }
      cur = null;
      rerender();
    }
    pan = null;
    const m = two(), r = scroller.getBoundingClientRect();
    pinch = { d: m.d, zf, ax: (scroller.scrollLeft + m.x - r.left) / canvas.clientWidth, ay: (scroller.scrollTop + m.y - r.top) / canvas.clientHeight };
    pinchHold = true;
  }
  function movePinch() {
    const m = two(), r = scroller.getBoundingClientRect();
    zf = clampZ(pinch.zf * m.d / pinch.d);
    layout(false);
    scroller.scrollLeft = pinch.ax * canvas.clientWidth - (m.x - r.left);
    scroller.scrollTop = pinch.ay * canvas.clientHeight - (m.y - r.top);
  }
  function touchUp(e) {
    if (!touches.delete(e.pointerId)) return;
    if (touches.size < 2 && pinch) { pinch = null; sync(); }
    if (touches.size === 0) pinchHold = false;
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') {
      touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size >= 2) { startPinch(); return; }
    }
    if (pinchHold) return; // после щипка оставшийся палец не рисует
    if (tool === 'move' || e.button === 1) {
      pan = { x: e.clientX, y: e.clientY, l: scroller.scrollLeft, t: scroller.scrollTop };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (tool === 'fill') {
      const [x, y] = pos(e);
      sound('pop');
      db.push(path, { t: 'f', sid: newSid(), u: me, a: clientId, c: color, x, y });
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    cur = { c: tool === 'eraser' ? '#ffffff' : color, w: tool === 'eraser' ? size * 1.5 : size, pts: pos(e), all: pos(e), sent: false, sid: newSid(), t0: performance.now() };
    paintStroke({ c: cur.c, w: cur.w, pts: cur.pts });
    timer = setInterval(flush, 80);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch) { if (touches.size >= 2) movePinch(); return; }
    if (pan) {
      scroller.scrollLeft = pan.l - (e.clientX - pan.x);
      scroller.scrollTop = pan.t - (e.clientY - pan.y);
      return;
    }
    if (!cur) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (evs.length ? evs : [e])) {
      const [x, y] = pos(ev);
      const n = cur.all.length;
      if (Math.abs(x - cur.all[n - 2]) + Math.abs(y - cur.all[n - 1]) < 4) continue;
      cur.pts.push(x, y);
      cur.all.push(x, y);
      cur.pending = (cur.pending || 0) + 1;
    }
    // рисуем один раз за кадр все новые точки
    if (cur.pending && !cur.raf) cur.raf = requestAnimationFrame(paintPending);
  });
  function paintPending() {
    if (!cur) return;
    cur.raf = 0;
    const p = cur.all, n = p.length / 2, k = cur.pending;
    cur.pending = 0;
    if (!k) return;
    g.strokeStyle = cur.c; g.lineWidth = cur.w; g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    for (let i = n - k; i < n; i++) {
      const j = i * 2;
      if (i === 1) { g.moveTo(p[0], p[1]); g.lineTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2); continue; }
      g.moveTo((p[j - 4] + p[j - 2]) / 2, (p[j - 3] + p[j - 1]) / 2);
      g.quadraticCurveTo(p[j - 2], p[j - 1], (p[j - 2] + p[j]) / 2, (p[j - 1] + p[j + 1]) / 2);
    }
    g.stroke();
  }
  const end = () => {
    if (pan) { pan = null; sync(); return; }
    if (!cur) return;
    clearInterval(timer);
    if (cur.raf) { cancelAnimationFrame(cur.raf); cur.raf = 0; }
    paintPending();
    const p = cur.all, n = p.length;
    if (n >= 4) { g.beginPath(); g.moveTo(n >= 6 ? (p[n - 4] + p[n - 2]) / 2 : p[0], n >= 6 ? (p[n - 3] + p[n - 1]) / 2 : p[1]); g.lineTo(p[n - 2], p[n - 1]); g.stroke(); }
    flush(true);
    cur = null;
  };
  canvas.addEventListener('pointerup', (e) => { touchUp(e); end(); });
  canvas.addEventListener('pointercancel', (e) => { touchUp(e); end(); });

  function undo() {
    const keys = [...ops.keys()].sort();
    if (!keys.length) { sound('wrong'); return; }
    const lastOp = ops.get(keys[keys.length - 1]);
    // последнюю очистку может отменить любой, иначе убираем своё последнее действие
    let target = lastOp.t === 'c' ? lastOp.sid : null;
    if (!target) for (let i = keys.length - 1; i >= 0; i--) { const op = ops.get(keys[i]); if (op.u === me) { target = op.sid; break; } }
    if (!target) { sound('wrong'); return; }
    sound('tap');
    const del = {};
    for (const k of keys) if (ops.get(k).sid === target) del[k] = null;
    db.update(path, del);
  }

  // ---------- синхронизация ----------
  const unsubs = [
    db.onChildAdded(path, (key, op) => {
      if (!op) return;
      ops.set(key, op);
      if (key < lastKey) { rerender(); return; }
      lastKey = key;
      if (op.a === clientId && op.t === 's') return; // свою линию уже нарисовали
      apply(op);
    }),
    db.onChildRemoved(path, (key) => { ops.delete(key); lastKey = [...ops.keys()].sort().pop() || ''; rerender(); }),
  ];
  // браузер может выгрузить большой холст из памяти, пока вкладка скрыта: перерисуем при возврате
  const onVis = () => { if (document.visibilityState === 'visible') rerender(); };
  document.addEventListener('visibilitychange', onVis);
  sync();
  requestAnimationFrame(() => { layout(false); scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2; scroller.scrollTop = (scroller.scrollHeight - scroller.clientHeight) / 2; });

  return () => { unsubs.forEach((u) => u()); document.removeEventListener('visibilitychange', onVis); ro.disconnect(); clearInterval(timer); clearTimeout(rerenderTimer); };
}
