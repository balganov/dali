// «Наши фото»: после длинной игры (все уровни английского, последний уровень квеста,
// «Найди пару» на 36 карточек) на весь экран выезжает одна из семейных фотографий под аплодисменты.
// Фото лежат не на сайте, а в комнате: rooms/<id>/hero/photos. Их видят только те, у кого есть
// ссылка на комнату; загружает и удаляет их взрослый (кнопка 📷 в верхней панели).
import { sound, confetti } from './fx.js';

const MAX = 30;
let cache = null; // { base, list: [{ key, img }] }

async function load(db, base, fresh = false) {
  if (!fresh && cache?.base === base) return cache.list;
  const v = (await db.once(base + '/hero/photos')) || {};
  const list = Object.entries(v).filter(([, p]) => typeof p?.img === 'string').sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, p]) => ({ key, img: p.img }));
  cache = { base, list };
  return list;
}
// список фото (для стикеров)
export async function photoList(ctx, fresh = false) { try { return await load(ctx.db, ctx.base, fresh); } catch { return cache?.list || []; } }
// игры вызывают при открытии, чтобы фото успели загрузиться к концу игры
export function warmPhotos(ctx) { load(ctx.db, ctx.base).catch(() => {}); }

const hash = (s) => { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.codePointAt(0)) >>> 0; return x; };

// seed одинаковый на обоих компьютерах, поэтому и фото у обоих одно и то же
export async function celebrate(ctx, seed) {
  sound('applause');
  confetti(4500);
  setTimeout(() => confetti(4000), 1800);
  let list = [];
  // свежий список: взрослый мог добавить фото, пока игра уже была открыта
  try { list = await Promise.race([load(ctx.db, ctx.base, true), new Promise((r) => setTimeout(() => r(cache?.base === ctx.base ? cache.list : []), 4000))]); } catch { list = cache?.list || []; }
  if (!list.length) return;
  show(ctx.h, list[hash(seed) % list.length].img);
}

function show(h, src) {
  document.querySelector('.photo-show')?.remove();
  const close = () => { wrap.classList.add('bye'); setTimeout(() => wrap.remove(), 400); };
  const img = h('img', { src, alt: '', draggable: 'false' });
  const wrap = h('div', { class: 'photo-show', onclick: close },
    h('div', { class: 'photo-card' }, img, h('div', { class: 'photo-stars' }, '⭐ 🎉 ⭐')),
    h('button', { class: 'photo-close', title: 'Закрыть' }, '✖'));
  document.body.append(wrap);
  setTimeout(close, 15000);
}

// ---------- окно взрослого: загрузить / удалить фото ----------
function shrink(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => {
      const k = Math.min(1, 900 / Math.max(im.width, im.height));
      const c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      let d = c.toDataURL('image/webp', 0.82);
      if (!d.startsWith('data:image/webp')) d = c.toDataURL('image/jpeg', 0.82);
      resolve(d);
    };
    im.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    im.src = url;
  });
}

export async function photoDialog(ctx) {
  const { db, base, h } = ctx;
  const grid = h('div', { class: 'photo-grid' }, '…');
  const note = h('p', { class: 'hint' }, '');
  const input = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true });
  const refresh = async () => {
    const list = await load(db, base, true);
    note.textContent = list.length ? `Фото: ${list.length}. Одно из них покажем после длинной игры.` : 'Пока нет фото. Без них после длинной игры будут только конфетти и аплодисменты.';
    grid.replaceChildren(...list.map((p) => h('div', { class: 'photo-item' },
      h('img', { src: p.img, alt: '' }),
      h('button', { class: 'small-btn ghost', title: 'Удалить', onclick: async () => { await db.remove(`${base}/hero/photos/${p.key}`); refresh(); } }, '🗑️'))));
  };
  input.addEventListener('change', async () => {
    const files = [...input.files];
    input.value = '';
    let n = (cache?.list || []).length;
    for (const f of files) {
      if (n >= MAX) { note.textContent = `Можно до ${MAX} фото. Удалите лишние.`; break; }
      try { await db.push(`${base}/hero/photos`, { img: await shrink(f), t: Date.now() }); n++; } catch (e) { console.error(e); }
    }
    refresh();
  });
  const modal = h('div', { class: 'modal', onclick: (e) => { if (e.target === modal) modal.remove(); } },
    h('div', { class: 'modal-box photo-box' },
      h('h2', {}, '📷 Наши фото'),
      h('p', { class: 'hint' }, 'Фото хранятся только в этой комнате, на самом сайте их нет. Видят их те, у кого есть ссылка на комнату.'),
      note, grid, input,
      h('div', { class: 'row' },
        h('button', { class: 'big-btn', onclick: () => input.click() }, '➕ Добавить фото'),
        h('button', { class: 'big-btn ghost', onclick: () => { modal.remove(); celebrate(ctx, Math.random()); } }, '▶️ Как это выглядит'),
        h('button', { class: 'big-btn ghost', onclick: () => modal.remove() }, 'Готово'))));
  document.body.append(modal);
  refresh();
}
