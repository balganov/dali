// Печатает строки <link rel="modulepreload"> для index.html: все модули сайта.
import { readdirSync } from 'node:fs';
const games = readdirSync('js/games').filter((f) => f.endsWith('.js')).sort().map((f) => 'js/games/' + f);
const data = readdirSync('js').filter((f) => f.endsWith('.js') && !['app.js', 'sync.js', 'fx.js'].includes(f)).sort().map((f) => 'js/' + f);
for (const m of ['js/app.js', 'js/sync.js', 'js/fx.js', 'firebase-config.js', 'vendor/firebase.js', ...games, ...data]) console.log(`  <link rel="modulepreload" href="${m}">`);
