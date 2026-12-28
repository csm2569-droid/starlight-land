"""래빗의 목소리를 만듭니다. 대사는 js/data/rabbitlines.js, 결과는 sounds/rv_<상태>_<상황>.mp3 와 index.json.

  python tools/voice.py <Supertonic 3 모델 폴더> [상태_상황 ...]

사람의 녹음이 아니라 음성 합성(Supertone Supertonic 3)입니다. 필요한 것: sherpa-onnx, numpy, scipy, ffmpeg, node.
세 상태는 서로 다르게 다듬습니다: fair(아이처럼 맑게) / warp(높고 억양이 휘어짐) / wreck(낮은 소리, 높은 소리, 속삭임이 겹치고 끊김)
"""
import json, os, subprocess, sys, zlib
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'sounds'); SR = 44100; SID = 1
LOUD = {'spot', 'chase', 'close', 'born'}; HUSH = {'near', 'hide', 'scan'}


def lines():
    js = "import('file://%s/js/data/rabbitlines.js').then(m => console.log(JSON.stringify(m.LINES)))" % HERE
    return json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True).stdout)


def speaker(D):
    import sherpa_onnx as so
    p = lambda n: os.path.join(D, n)
    m = so.OfflineTtsSupertonicModelConfig(duration_predictor=p('duration_predictor.int8.onnx'), text_encoder=p('text_encoder.int8.onnx'), vector_estimator=p('vector_estimator.int8.onnx'), vocoder=p('vocoder.int8.onnx'), tts_json=p('tts.json'), unicode_indexer=p('unicode_indexer.bin'), voice_style=p('voice.bin'))
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(supertonic=m, num_threads=2)))

    def say(text, speed=1.0, sid=SID):
        g = so.GenerationConfig(); g.sid = sid; g.speed = speed; g.num_steps = 14; g.extra = {'lang': 'ko'}
        return trim(np.array(tts.generate(text, g).samples, np.float64))
    return say


def trim(x, k=.012, pad=.03):
    e = np.sqrt(signal.fftconvolve(x ** 2, np.ones(441) / 441, 'same').clip(0)); on = np.where(e > k * max(e.max(), 1e-6) * 3)[0]
    if not len(on): return x
    p = int(pad * SR); return x[max(0, on[0] - p):on[-1] + p * 3]


def ff(x, af):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', af, '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).astype(np.float64)


# 음높이와 울림통을 함께 옮기되 길이는 그대로 (k > 1이면 작은 몸, k < 1이면 큰 몸)
def body(x, k):
    return ff(x, f'asetrate={int(SR * k)},aresample={SR},atempo={1 / k:.5f}' if .5 <= 1 / k <= 2 else f'asetrate={int(SR * k)},aresample={SR}')


# 곡선 r(t)의 빠르기로 읽는다. 음높이와 속도가 함께 휘어진다
def bend(x, r):
    t = np.cumsum(r); t = t[t < len(x) - 2]; return np.interp(t, np.arange(len(x)), x)


def curve(n, R, step, amp):
    m = max(3, int(n / SR / step) + 3); k = R.normal(0, amp, m); return np.exp(np.interp(np.linspace(0, m - 1, n), np.arange(m), k))


def fit(*L):
    n = max(map(len, L)); return [np.pad(a, (0, n - len(a))) for a in L]


def band(x, lo, hi):
    return signal.sosfilt(signal.butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)


# 목청 없이 숨으로만 말하는 소리: 말소리의 크기만 남기고 위상을 흩뜨린다
def whisper(x, R):
    f, t, Z = signal.stft(x, SR, nperseg=768); M = np.abs(Z); M = signal.fftconvolve(M, np.ones((7, 1)) / 7, 'same').clip(0) * np.clip(f / 900, .05, 1.6)[:, None]
    return signal.istft(M * np.exp(2j * np.pi * R.random(M.shape)), SR, nperseg=768)[1]


def level(x, db, top=.96):
    e = np.sqrt(signal.fftconvolve(x ** 2, np.ones(2205) / 2205, 'same').clip(0)); a = np.sqrt((x[e > e.max() * .2] ** 2).mean()); y = x * 10 ** (db / 20) / a; return top * np.tanh(y / top)


def fade(x, a=.008, b=.05):
    x = x.copy(); n, m = int(a * SR), int(b * SR); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m); return x


def fair(say, t, when, R):
    x = say(t, .80); x = signal.resample_poly(x, 100, 121)  # 음높이 1.21배, 그만큼 빨라져 보통 말 빠르기가 된다
    x = signal.sosfilt(signal.butter(2, 140, 'high', fs=SR, output='sos'), x); return level(fade(x), -17), 0


def warp(say, t, when, R):
    loud, hush = when in LOUD, when in HUSH; x = say(t, .74 if not loud else .86); n = int(len(x) / 1.3)
    r = 1.36 * curve(n * 2, R, .34, .085) * (1 + .018 * np.sin(np.arange(n * 2) / SR * 2 * np.pi * R.uniform(5, 7.5)))
    x = bend(x, r); m = len(x); tail = int(min(.45 * SR, m * .3)); up = R.choice([1.22, 1.3, .8]); q = np.ones(m * 2); q[m - tail:m] = np.linspace(1, up, tail); q[m:] = up; x = bend(x, q)  # 끝소리가 엉뚱하게 치솟거나 꺼진다
    d = int(.021 * SR); two = np.concatenate([np.zeros(d), bend(x, curve(len(x) * 2, R, .5, .02) * 1.012)]); x, two = fit(x, two)
    metal = band(x, 900, 5200) * np.sin(np.arange(len(x)) / SR * 2 * np.pi * 63); y = x + .42 * two + .3 * metal
    if hush: w = whisper(x, R); y, w = fit(y * .75, w); y = y + w * 1.1 * np.std(x) / max(np.std(w), 1e-9)
    if loud: y = np.tanh(y / np.std(y) * .42)
    y = signal.sosfilt(signal.butter(2, 190, 'high', fs=SR, output='sos'), y); return level(fade(y), -12.5 if loud else -16), 0


def wreck(say, t, when, R):
    loud, hush = when in LOUD, when in HUSH; x = say(t, 1.02 if loud else .82, 1); y = say(t, 1.02 if loud else .82, 5) if not hush else None  # 다른 몸에서 나는 두 번째 목소리
    r = curve(len(x) * 3, R, .42, .15); x = bend(x, r)  # 속도와 높이가 제멋대로 오르내린다
    k = int(R.integers(1, 3)); e = np.abs(signal.hilbert(x)); e = signal.fftconvolve(e, np.ones(1323) / 1323, 'same'); on = [i for i in range(2205, len(x) - 9000, 441) if e[i] < e.max() * .16 and e[i + 1764] > e.max() * .3]
    for i in sorted(R.permutation(on)[:k] if on else [], reverse=True):  # 말머리가 걸려 되풀이된다
        i = int(i) + 700; c = fade(x[i:i + int(R.uniform(.055, .1) * SR)], .004, .01); x = np.concatenate([x[:i], np.tile(c, int(R.integers(2, 5))), x[i:]])
    low, high, w = body(x, .60), body(x, 1.62), whisper(x, R); low, high, w, x = fit(low, high, w, x); s = np.std(x); g = lambda a, v: a * v * s / max(np.std(a), 1e-9)
    z = g(low, .8) + g(x, .85 if not hush else .5) + g(high, .3) + g(w, .4 if not hush else 1.1)
    if y is not None: y = body(bend(y, curve(len(y) * 3, R, .5, .1)), .78); y, z = fit(y, z); z = z + g(y, .22)
    grit = band(z, 300, 4200) * (.5 + .5 * signal.sawtooth(np.arange(len(z)) / SR * 2 * np.pi * R.uniform(27, 38))); z = z + .45 * grit; z = np.tanh(z / np.std(z) * (.75 if loud else .5))
    head = z[:int(.5 * SR)][::-1]; ir = R.normal(0, 1, int(.4 * SR)) * np.exp(-np.arange(int(.4 * SR)) / SR * 9); s = signal.fftconvolve(head, ir)[:int((.16 if loud else .42) * SR)][::-1]; s = s * np.linspace(0, 1, len(s)) ** 2; s *= .34 * np.std(z) / max(np.std(s), 1e-9)  # 거꾸로 빨려 드는 숨
    lead = len(s) / SR - .01; z = np.concatenate([s, z]); z = signal.sosfilt(signal.butter(2, 75, 'high', fs=SR, output='sos'), z); return level(fade(z, .008, .09), -11 if loud else -14.5), lead


def build(say, state, when, L):
    marks, seg, at = [], [np.zeros(int(.05 * SR))], .05
    for i, l in enumerate(L):
        R = np.random.default_rng(zlib.crc32(f'{state}{when}{i}'.encode())); x, lead = globals()[state](say, l[1] if isinstance(l, list) else l, when, R); marks.append([round(at, 3), round(len(x) / SR, 3), round(max(0, lead), 3)]); seg += [x, np.zeros(int(.12 * SR))]; at += len(x) / SR + int(.12 * SR) / SR
    name = f'rv_{state}_{when}'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', os.path.join(OUT, name + '.mp3')], input=np.concatenate(seg).astype(np.float32).tobytes(), check=True)
    return name, {'cuts': marks, 'lazy': 1}


if __name__ == '__main__':
    say, only = speaker(sys.argv[1]), sys.argv[2:]; path = os.path.join(OUT, 'index.json')
    for state, W in lines().items():
        for when, L in W.items():
            if only and f'{state}_{when}' not in only and state not in only: continue
            name, v = build(say, state, when, L); import fcntl
            with open('/tmp/voice.lock', 'w') as k: fcntl.flock(k, fcntl.LOCK_EX); index = json.load(open(path)); index[name] = v; json.dump(index, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
            print(name, len(L), 'lines', round(sum(c[1] for c in v['cuts']), 1), 's', flush=True)
