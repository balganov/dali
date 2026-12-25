// Общая игра «Покажи…» (героя, животное): показывающий видит карточку и изображает её в камеру,
// угадывающий выбирает одну из 6 карточек. Колода = встроенные герои + загруженные взрослым.

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

function resizeImage(file, max = 360) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// cfg: { deck, key, custom (путь своих карточек или null), t: { show, other, add, name, addText } }
export function mountShow(el, ctx, cfg) {
  const DECK = cfg.deck;
  const { initLater, db, base, me, h, PLAYERS, sound, confetti, addStar, isHost } = ctx;
  const path = base + '/hero/' + cfg.key; // все игры «Покажи…» хранятся в разделе hero
  let state = null;
  let custom = {}; // key -> { name, img }
  let first = true;
  let lastRound = null;
  let lastSolved = false;

  const deck = () => [
    ...DECK.map((hr) => ({ ...hr, id: 'b:' + hr.id })),
    ...Object.entries(custom).map(([k, v]) => ({ id: 'c:' + k, name: v.name, img: v.img })),
  ];
  const byId = (id) => deck().find((d) => d.id === id);

  // Карточки идут без повторов, пока не покажут всю колоду; потом круг начинается заново.
  function newRound(shower, prev) {
    const all = deck();
    let used = Array.isArray(prev?.used) ? prev.used.filter((id) => all.some((d) => d.id === id)) : [];
    if (prev?.card && !used.includes(prev.card)) used.push(prev.card);
    let pool = all.filter((d) => !used.includes(d.id));
    if (!pool.length) { used = prev?.card ? [prev.card] : []; pool = all.filter((d) => !used.includes(d.id)); }
    if (!pool.length) pool = all;
    const card = pool[(Math.random() * pool.length) | 0];
    const others = shuffle(all.filter((d) => d.id !== card.id)).slice(0, 5).map((d) => d.id);
    return { shower, card: card.id, used, options: shuffle([card.id, ...others]), wrong: null, solved: false, round: (prev?.round || 0) + 1 };
  }

  function heroCard(hero, big = false) {
    if (!hero) return h('div', { class: 'hero-card' + (big ? ' big' : ''), style: '--c:#bbb' }, h('span', { class: 'hero-icon' }, '❔'));
    const src = hero.img;
    return h('div', { class: 'hero-card' + (big ? ' big' : '') + (src ? ' pic' : ''), style: `--c:${hero.color || '#fff'}` },
      src ? h('img', { class: 'hero-img', src, alt: '', draggable: 'false' }) : h('span', { class: 'hero-icon' }, hero.icon),
      h('span', { class: 'hero-name' }, hero.name));
  }

  function render(s) {
    const showing = s.shower === me;
    const guesser = s.shower === 'kid' ? 'host' : 'kid';
    const header = h('div', { class: 'turn', style: `--c:${PLAYERS[s.shower].color}` },
      showing ? cfg.t.show : `🤔 Угадай, кого показывает ${PLAYERS[s.shower].icon}`);
    const body = [];
    if (showing) {
      body.push(heroCard(byId(s.card), true));
      if (s.solved) body.push(h('div', { class: 'result ok' }, `✅ ${PLAYERS[guesser].icon} угадал!`));
      else if (s.failed) body.push(h('div', { class: 'result' }, `🙈 Не угадал. Сейчас будет следующий…`));
      else if (s.wrong?.length) body.push(h('div', { class: 'tries-left' }, `☝️ ${PLAYERS[guesser].icon} ошибся, осталась одна попытка. Покажи ещё!`));
    } else {
      if (!s.solved && !s.failed && s.wrong?.length === 1) body.push(h('div', { class: 'tries-left' }, '☝️ Осталась одна попытка!'));
      if (s.failed) body.push(h('div', { class: 'result' }, `🙈 Не угадали. Это ${byId(s.card)?.name || ''}`));
      body.push(h('div', { class: 'hero-grid' }, s.options.map((id) => {
        const btn = h('button', { class: 'hero-btn', onclick: () => guess(id) }, heroCard(byId(id)));
        if (s.wrong?.includes(id)) btn.classList.add('wrong');
        if (s.solved && id === s.card) btn.classList.add('right');
        if (s.failed && id === s.card) btn.classList.add('reveal');
        return btn;
      })));
    }
    body.push(h('div', { class: 'row' },
      h('button', { class: 'big-btn', onclick: () => { sound('tap'); db.set(path, newRound(state.shower, state)); } }, s.solved ? '➡️ Следующий' : cfg.t.other),
      // кто показывает, меняет только взрослый
      isHost ? h('button', { class: 'big-btn ghost', onclick: () => { sound('tap'); db.set(path, newRound(guesser, state)); } }, `🔄 ${PLAYERS[guesser].icon} показывает`) : null,
      isHost && cfg.custom ? h('button', { class: 'big-btn ghost', onclick: uploadDialog }, cfg.t.add) : null,
    ));
    el.replaceChildren(header, ...body);
  }

  // Две попытки угадать. После второй ошибки показываем, кто это был, и через пару секунд — следующий.
  function guess(id) {
    if (!state || state.solved || state.failed || state.wrong?.includes(id)) return;
    if (id === state.card) {
      db.set(path, { ...state, solved: true });
      addStar(1, cfg.key === 'h' ? 'hero' : 'animal');
    } else {
      sound('fail');
      const wrong = [...(state.wrong || []), id];
      const failed = wrong.length >= 2;
      db.set(path, { ...state, wrong, failed });
      if (failed) { const r = state.round; setTimeout(() => { if (state?.round === r) db.set(path, newRound(state.shower, state)); }, 3000); }
    }
  }

  function uploadDialog() {
    let dataUrl = null;
    const name = h('input', { class: 'riddle-input', placeholder: cfg.t.name, maxlength: 30 });
    const preview = h('div', { class: 'upload-preview' }, '🖼️');
    const file = h('input', {
      type: 'file', accept: 'image/*', class: 'file-input', onchange: async () => {
        const f = file.files?.[0];
        if (!f) return;
        dataUrl = await resizeImage(f);
        preview.replaceChildren(h('img', { src: dataUrl, alt: '' }));
      },
    });
    const list = h('div', { class: 'custom-list' }, Object.entries(custom).map(([k, v]) =>
      h('div', { class: 'custom-item' }, h('img', { src: v.img, alt: '' }), h('span', {}, v.name),
        h('button', { class: 'small-btn ghost', title: 'Удалить', onclick: (e) => { db.remove(`${base}/${cfg.custom}/${k}`); e.target.closest('.custom-item').remove(); } }, '🗑️'))));
    const close = () => modal.remove();
    const modal = h('div', { class: 'modal', onclick: (e) => e.target === modal && close() },
      h('div', { class: 'modal-box' },
        h('h2', {}, cfg.t.add),
        h('p', {}, cfg.t.addText),
        h('label', { class: 'upload' }, preview, file, h('span', { class: 'small-btn' }, '📁 Выбрать картинку')),
        name,
        h('div', { class: 'row' },
          h('button', {
            class: 'big-btn', onclick: async () => {
              const n = name.value.trim();
              if (!n || !dataUrl) { sound('wrong'); return; }
              if (Object.keys(custom).length >= 40) { alert('Можно загрузить до 40 своих героев. Удалите лишних.'); return; }
              await db.push(`${base}/${cfg.custom}`, { name: n, img: dataUrl });
              sound('pop');
              close();
            },
          }, '✅ Добавить'),
          h('button', { class: 'big-btn ghost', onclick: close }, 'Закрыть')),
        Object.keys(custom).length ? h('h3', {}, 'Загруженные герои') : null,
        list));
    document.body.append(modal);
  }

  const known = (id) => !id.startsWith('b:') || DECK.some((hr) => 'b:' + hr.id === id);
  const valid = (v) => v && typeof v.card === 'string' && Array.isArray(v.options) && ['host', 'kid'].includes(v.shower)
    && known(v.card) && v.options.every((o) => typeof o === 'string' && known(o));
  const unsubs = [
    cfg.custom ? db.onValue(base + '/' + cfg.custom, (v) => { custom = v || {}; if (state) render(state); }) : () => {},
    db.onValue(path, (s) => {
      if (!valid(s)) { initLater(path, valid, (v) => newRound('kid', v)); return; }
      state = s;
      render(s);
      if (!first && s.round !== lastRound) sound('pop');
      if (!first && s.solved && !lastSolved) { sound('yay', JSON.stringify(s)); confetti(); }
      first = false;
      lastRound = s.round;
      lastSolved = s.solved;
    }),
  ];
  unsubs.push(ctx.onAvatars(() => state && render(state)));
  return () => unsubs.forEach((u) => u());
}
