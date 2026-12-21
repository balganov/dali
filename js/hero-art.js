// Свои герои, нарисованные кодом в одном стиле: круглая голова, большие глаза,
// толстый тёмный контур, плоские цвета. Чтобы добавить нового героя, опишите его
// цвета и детали в ART ниже и добавьте строку в heroes.js.
const O = '#2b2b2b'; // цвет контура
const SW = 5;

function eyes({ y = 100, look = 0, glow = null, angry = false } = {}) {
  const white = glow || '#fff';
  const pupil = glow ? '#fff' : O;
  const brow = angry ? `<path d="M64 ${y - 20} L90 ${y - 12} M136 ${y - 20} L110 ${y - 12}" stroke="${O}" stroke-width="6" stroke-linecap="round"/>` : '';
  return `<ellipse cx="80" cy="${y}" rx="12" ry="15" fill="${white}" stroke="${O}" stroke-width="4"/>
  <ellipse cx="120" cy="${y}" rx="12" ry="15" fill="${white}" stroke="${O}" stroke-width="4"/>
  <circle cx="${82 + look}" cy="${y + 3}" r="6" fill="${pupil}"/><circle cx="${122 + look}" cy="${y + 3}" r="6" fill="${pupil}"/>
  <circle cx="${84 + look}" cy="${y}" r="2" fill="#fff"/><circle cx="${124 + look}" cy="${y}" r="2" fill="#fff"/>${brow}`;
}
const smile = (y = 126) => `<path d="M86 ${y} Q100 ${y + 12} 114 ${y}" fill="none" stroke="${O}" stroke-width="5" stroke-linecap="round"/>`;
const body = (suit, accent) => `
  <path d="M48 236 L56 176 Q100 150 144 176 L152 236 Z" fill="${suit}" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
  <path d="M70 236 L74 196 M130 236 L126 196" stroke="${accent}" stroke-width="8" stroke-linecap="round"/>`;
const wrap = (bg, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240">
  <circle cx="100" cy="112" r="96" fill="${bg}"/>${inner}</svg>`;

export const ART = {
  // Огонь: оранжевый костюм, причёска-пламя
  iskron: () => wrap('#ffe0b2', `${body('#ff7a1a', '#ffd54f')}
    <path d="M100 174 l10 -14 l-4 -2 l6 -12 l-12 10 l3 2 Z" fill="#ffd54f" stroke="${O}" stroke-width="3"/>
    <path d="M52 92 Q40 50 62 34 Q62 52 74 52 Q70 22 96 8 Q92 36 108 40 Q112 18 134 22 Q122 40 136 50 Q150 40 152 60 Q160 74 148 92 Z" fill="#ff5722" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M76 52 Q80 34 96 28 Q94 46 106 50 Q114 36 128 38 Q120 50 130 62 Z" fill="#ffca28"/>
    <circle cx="100" cy="106" r="50" fill="#ffccbc" stroke="${O}" stroke-width="${SW}"/>
    <path d="M52 92 Q100 70 148 92 L148 100 Q100 82 52 100 Z" fill="#ff5722"/>
    ${eyes({ y: 106 })}${smile(130)}`),
  // Кристалл: сиреневый, гранёная корона и наплечники
  kvarts: () => wrap('#e1d5ff', `${body('#7e57c2', '#b39ddb')}
    <path d="M52 176 L40 150 L66 162 Z M148 176 L160 150 L134 162 Z" fill="#b388ff" stroke="${O}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M100 180 l10 10 l-10 12 l-10 -12 Z" fill="#e1f5fe" stroke="${O}" stroke-width="3"/>
    <circle cx="100" cy="108" r="50" fill="#d1c4e9" stroke="${O}" stroke-width="${SW}"/>
    <path d="M58 76 L66 36 L80 64 L92 24 L104 60 L118 28 L126 64 L140 40 L142 78 Q100 62 58 76 Z" fill="#b388ff" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M92 24 L96 58 M118 28 L114 60" stroke="#ede7f6" stroke-width="4"/>
    ${eyes({ y: 108 })}${smile(132)}`),
  // Силач: могучие руки, синий костюм с жёлтым поясом
  bitseps: () => wrap('#fff3c4', `
    <path d="M44 236 L50 170 Q100 146 150 170 L156 236 Z" fill="#1e88e5" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <ellipse cx="34" cy="186" rx="24" ry="30" fill="#ffcc80" stroke="${O}" stroke-width="${SW}"/>
    <ellipse cx="166" cy="186" rx="24" ry="30" fill="#ffcc80" stroke="${O}" stroke-width="${SW}"/>
    <rect x="48" y="214" width="104" height="14" rx="5" fill="#ffca28" stroke="${O}" stroke-width="4"/>
    <circle cx="100" cy="221" r="9" fill="#fff" stroke="${O}" stroke-width="3"/>
    <path d="M88 174 h24 l-6 16 h-12 Z" fill="#ffca28" stroke="${O}" stroke-width="3"/>
    <circle cx="100" cy="106" r="50" fill="#ffcc80" stroke="${O}" stroke-width="${SW}"/>
    <path d="M52 96 Q54 54 100 52 Q146 54 148 96 Q132 72 100 74 Q68 72 52 96 Z" fill="#5d4037" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <path d="M60 98 h80 v16 h-80 Z" fill="#1e88e5" opacity=".9"/>
    ${eyes({ y: 106, angry: true })}${smile(132)}`),
  // Космический пёс: щенок в круглом шлеме
  astropes: () => wrap('#c5cae9', `
    <path d="M52 236 L58 178 Q100 156 142 178 L148 236 Z" fill="#eceff1" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <rect x="80" y="190" width="40" height="26" rx="6" fill="#90caf9" stroke="${O}" stroke-width="4"/>
    <circle cx="90" cy="203" r="4" fill="#f44336"/><circle cx="110" cy="203" r="4" fill="#66bb6a"/>
    <ellipse cx="62" cy="98" rx="16" ry="32" fill="#8d6e63" stroke="${O}" stroke-width="${SW}" transform="rotate(20 62 98)"/>
    <ellipse cx="138" cy="98" rx="16" ry="32" fill="#8d6e63" stroke="${O}" stroke-width="${SW}" transform="rotate(-20 138 98)"/>
    <circle cx="100" cy="110" r="46" fill="#d7a574" stroke="${O}" stroke-width="${SW}"/>
    <ellipse cx="100" cy="132" rx="24" ry="18" fill="#f5deb3" stroke="${O}" stroke-width="4"/>
    <ellipse cx="100" cy="124" rx="9" ry="6" fill="${O}"/>
    <path d="M100 130 v8 M92 140 Q100 146 108 140" fill="none" stroke="${O}" stroke-width="4" stroke-linecap="round"/>
    ${eyes({ y: 102 })}
    <circle cx="100" cy="108" r="66" fill="#b3e5fc" fill-opacity=".25" stroke="${O}" stroke-width="${SW}"/>
    <path d="M58 76 Q70 56 92 50" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".8"/>`),
  // Желейка: прозрачный фиолетовый человечек из желе
  zheleyka: () => wrap('#f3e5f5', `
    <path d="M56 236 Q50 196 64 170 Q100 150 136 170 Q150 196 144 236 Z" fill="#ab47bc" fill-opacity=".85" stroke="${O}" stroke-width="${SW}"/>
    <path d="M60 140 Q46 60 100 52 Q154 60 140 140 Q144 160 132 162 Q126 150 122 164 Q100 172 78 164 Q74 150 68 162 Q56 160 60 140 Z" fill="#ce93d8" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <ellipse cx="78" cy="74" rx="12" ry="7" fill="#fff" opacity=".7" transform="rotate(-30 78 74)"/>
    <circle cx="118" cy="146" r="6" fill="#f3e5f5" opacity=".7"/><circle cx="86" cy="196" r="7" fill="#f3e5f5" opacity=".6"/><circle cx="116" cy="214" r="5" fill="#f3e5f5" opacity=".6"/>
    ${eyes({ y: 104, look: 2 })}
    <path d="M84 128 Q100 144 116 128 Q100 136 84 128 Z" fill="${O}"/>`),
  // Молния: синий костюм, жёлтая молния, волосы-иголки
  voltik: () => wrap('#e3f2fd', `${body('#1565c0', '#ffeb3b')}
    <path d="M106 164 L86 196 h14 l-8 28 l24 -36 h-14 l8 -24 Z" fill="#ffeb3b" stroke="${O}" stroke-width="3" stroke-linejoin="round"/>
    <path d="M50 92 L44 50 L66 66 L70 24 L88 54 L100 14 L112 54 L130 24 L134 66 L156 50 L150 92 Z" fill="#fdd835" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <circle cx="100" cy="106" r="50" fill="#ffe0b2" stroke="${O}" stroke-width="${SW}"/>
    <path d="M54 96 Q100 76 146 96 Q140 84 128 80 L118 88 L110 76 L100 86 L90 76 L82 88 L72 80 Q60 84 54 96 Z" fill="#fdd835"/>
    <path d="M58 100 h84 l-6 18 h-72 Z" fill="#1565c0"/>
    ${eyes({ y: 106, glow: '#80d8ff' })}${smile(134)}`),
  // Плазма: светящийся розовый, вокруг кольца энергии
  plazmoid: () => wrap('#fce4ec', `
    <ellipse cx="100" cy="150" rx="92" ry="26" fill="none" stroke="#ff4081" stroke-width="5" stroke-dasharray="14 10" transform="rotate(-14 100 150)"/>
    <path d="M52 236 L60 176 Q100 152 140 176 L148 236 Z" fill="#ec407a" stroke="${O}" stroke-width="${SW}" stroke-linejoin="round"/>
    <circle cx="100" cy="200" r="14" fill="#fff59d" stroke="${O}" stroke-width="4"/>
    <circle cx="100" cy="200" r="6" fill="#ff80ab"/>
    <circle cx="100" cy="106" r="54" fill="#ff80ab" fill-opacity=".35"/>
    <circle cx="100" cy="106" r="46" fill="#f48fb1" stroke="${O}" stroke-width="${SW}"/>
    <path d="M70 66 Q100 40 130 66 Q116 58 100 60 Q84 58 70 66 Z" fill="#fff" opacity=".6"/>
    ${eyes({ y: 104, glow: '#fff59d' })}${smile(128)}
    <ellipse cx="100" cy="64" rx="92" ry="20" fill="none" stroke="#ff4081" stroke-width="5" stroke-dasharray="14 10" transform="rotate(10 100 64)"/>`),
};

const cache = {};
export function artUrl(id) {
  if (!ART[id]) return null;
  cache[id] ||= 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ART[id]());
  return cache[id];
}
