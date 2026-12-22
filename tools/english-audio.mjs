// Печатает все фразы и слова игры «Английский вдвоём» (по одной в строке) для озвучки:
// node tools/english-audio.mjs > /tmp/en-texts.txt, затем tools/tts.py делает sounds/en/*.mp3
import { TOPICS } from '../js/english.js';
const out = new Set();
for (const t of TOPICS) for (const w of t.words) {
  out.add(w.en);
  const pieces = t.phrase(w);
  for (const [word] of pieces) out.add(word);
  out.add(pieces.map((p) => p[0]).join(' '));
}
for (const s of out) console.log(s);
