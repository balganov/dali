# Озвучка слов для игры «Английский вдвоём»: нейросетевой голос Piper (en_US lessac) через sherpa-onnx.
# python3 tools/tts.py /tmp/en-texts.txt sounds/en  (модель: vits-piper-en_US-lessac-medium из релизов sherpa-onnx)
import re, subprocess, sys, os
import numpy as np, sherpa_onnx, soundfile as sf
src, out = sys.argv[1], sys.argv[2]
d = os.environ.get('PIPER_DIR', '/tmp/tts/vits-piper-en_US-lessac-medium/')
tts = sherpa_onnx.OfflineTts(sherpa_onnx.OfflineTtsConfig(model=sherpa_onnx.OfflineTtsModelConfig(
    vits=sherpa_onnx.OfflineTtsVitsModelConfig(model=d + 'en_US-lessac-medium.onnx', tokens=d + 'tokens.txt', data_dir=d + 'espeak-ng-data'), num_threads=2)))
os.makedirs(out, exist_ok=True)
slug = lambda t: re.sub(r'^-|-$', '', re.sub(r'[^a-z0-9]+', '-', t.lower()))
for text in open(src).read().splitlines():
    if not text.strip(): continue
    a = tts.generate(text + '.', sid=0, speed=1.0)
    sr = a.sample_rate
    pad = np.zeros(int(sr * 0.12), dtype=np.float32)
    wav = np.concatenate([pad, np.array(a.samples, dtype=np.float32), pad, pad])  # тишина в конце: слово не обрезается
    sf.write('/tmp/tts-one.wav', wav, sr)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '/tmp/tts-one.wav', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '44100', '-ac', '1', '-c:a', 'libmp3lame', '-b:a', '64k', f'{out}/{slug(text)}.mp3'], check=True)
