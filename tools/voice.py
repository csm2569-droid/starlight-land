"""래빗의 목소리를 만듭니다. 대사는 js/data/rabbitlines.js, 결과는 sounds/rv_<상태>_<상황>.mp3 와 index.json.

  python tools/voice.py <Supertonic 3 모델 폴더> [상태_상황 ...]

사람의 녹음이 아니라 음성 합성(Supertone Supertonic 3)입니다. 필요한 것: sherpa-onnx, numpy, scipy, ffmpeg, node.
세 상태는 서로 다르게 다듬습니다: fair(아이처럼 맑게) / warp(아주 높은 여자, 어긋난 노랫가락, 먼저 말하는 속삭임) / wreck(갈라지는 비명, 어긋난 음의 겹침, 목 긁는 소리). 뒤의 둘에는 고장 난 기계의 말소리와 모터, 톱니, 전기 소리가 섞인다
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


# 음높이만 옮긴다. 울림통은 그대로라 아이가 아니라 높은 소리를 내는 어른 여자로 들린다
def pitch(x, k, tempo=1.0): return ff(x, f'rubberband=pitch={k}:tempo={tempo}:formant=preserved:pitchq=quality')


def rms(x): return max(np.sqrt((x ** 2).mean()), 1e-9)


# 마지막 홀소리를 늘여 끌고 간다. up = 끝에서의 높이, shake = 떨림
def drag(x, R, k, up, shake):
    e = np.sqrt(signal.fftconvolve(x ** 2, np.ones(882) / 882, 'same').clip(0)); on = np.where(e > e.max() * .3)[0]; b = int(on[-1]) - int(.03 * SR); a = max(0, b - int(.17 * SR)); v = ff(x[a:b], f'rubberband=tempo={1 / k}:formant=preserved'); n = len(v)
    if n < 4000: return x
    u = np.linspace(0, 1, n); r = 1 + (up - 1) * u ** 1.6 + shake * u * np.sin(np.arange(n) / SR * 2 * np.pi * R.uniform(5.5, 8)); v = bend(v, np.concatenate([r, np.full(n, r[-1])])); v *= np.linspace(1, .25, len(v)); m = int(.025 * SR); h = x[:a + m].copy(); h[-m:] *= np.linspace(1, 0, m); v[:m] *= np.linspace(0, 1, m)
    o = np.zeros(len(h) + len(v) - m); o[:len(h)] += h; o[len(h) - m:] += v; return o


# 노랫가락처럼 마디마다 음이 바뀌는데, 있어야 할 음에서 조금씩 벗어난다
def tune(n, R, steps, every):
    k = [R.choice(steps) for _ in range(int(n / SR / every) + 2)]; c = np.repeat(2 ** (np.array(k) / 12), int(every * SR))[:n]; c = np.pad(c, (0, max(0, n - len(c))), 'edge'); w = np.hanning(int(.07 * SR)); w /= w.sum(); return np.convolve(np.pad(c, len(w) // 2, 'edge'), w, 'same')[len(w) // 2:][:n]


# 목이 졸린 듯 뚝뚝 끊기는 소리: 고르지 않은 맥박이 목구멍을 울린다
def croak(sec, R):
    n = int(sec * SR); p = np.zeros(n); t = 0
    while t < n: u = t / n; p[int(t)] = R.uniform(.5, 1); t += SR / ((34 - 16 * u) * R.uniform(.72, 1.3))
    y = sum(g * signal.lfilter(*signal.iirpeak(f, q, fs=SR), p) for f, q, g in [(780, 7, 1), (1350, 9, .8), (2900, 10, .6), (4100, 10, .35)]); br = band(R.normal(0, 1, n), 1500, 7000); y = y / rms(y) + .22 * br / rms(br); return fade(y * np.sin(np.linspace(.25, np.pi, n)) ** .6, .03, .1)


LAUGH = {}
TAIL = lambda t: [q.strip() for q in t.replace('!', '.').replace('?', '.').replace(',', '.').split('.') if q.strip()][-1] + '.'
def giggle(say, R, k):
    i = int(R.integers(0, 3)); x = LAUGH.get(i)
    if x is None: x = LAUGH[i] = say(['<laugh> 히히히히히.', '히히, 히히히, 히히히히!', '<laugh> 하하하하하.'][i], 1.2)
    x = pitch(x, k, 1.15); n = len(x); return fade(bend(x, np.linspace(1, 1.3, n * 2)), .02, .12)


def join(*L):
    gap = lambda s: np.zeros(int(s * SR)); return np.concatenate([gap(a) if isinstance(a, (int, float)) else a for a in L])


# ── 고장 난 인형 속의 기계 ──
def buzz(n, f, R):  # 음이 변하지 않는 기계의 울림. 느리게 흔들리고 가끔 주저앉는다
    w = f * (1 + .006 * np.sin(np.arange(n) / SR * 2 * np.pi * R.uniform(.7, 2))) * np.interp(np.arange(n), np.linspace(0, n, 12), np.where(R.random(12) < .14, .84, 1)); return signal.sawtooth(2 * np.pi * np.cumsum(w) / SR)


# 말소리의 모양을 기계의 울림에 입힌다. 억양이 사라지고 또박또박한 기계의 말이 된다
def robot(x, f, R):
    n = len(x); c = buzz(n, f, R) + .7 * buzz(n, f * 2 ** (1 / 12), R) + .35 * R.normal(0, 1, n); E = np.geomspace(140, 9000, 25); y = np.zeros(n); lp = signal.butter(2, 32, 'low', fs=SR, output='sos')
    for a, b in zip(E[:-1], E[1:]): q = signal.butter(2, [a, b], 'band', fs=SR, output='sos'); e = signal.sosfiltfilt(lp, np.abs(signal.sosfiltfilt(q, x))).clip(0); d = signal.sosfilt(q, c); y += d / rms(d) * e
    return y / rms(y)


# 모터가 돌다 걸리는 소리
def servo(sec, R):
    n = int(sec * SR); k = np.sort(R.uniform(0, 1, 4)); f = np.interp(np.linspace(0, 1, n), np.concatenate([[0], k, [1]]), R.uniform(260, 1150, 6)); ph = 2 * np.pi * np.cumsum(f) / SR; y = np.sin(ph) + .5 * np.sin(2.01 * ph) + .35 * np.sin(5.03 * ph) + .25 * R.normal(0, 1, n); y *= .65 + .35 * signal.square(2 * np.pi * np.cumsum(f / 24) / SR); return fade(band(y, 350, 7000), .02, .03) / rms(y)


REC = {}
def rec(name, i, sec):  # 게임에 이미 있는 녹음: 톱니, 전기, 스위치
    if name not in REC: REC[name] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(OUT, name + '.mp3'), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).astype(np.float64), json.load(open(os.path.join(OUT, 'index.json')))[name]['cuts']
    x, C = REC[name]; a, l = C[i % len(C)][:2]; y = x[int(a * SR):int((a + min(l, sec)) * SR)]; return fade(y / max(np.abs(y).max(), 1e-9), .002, .04)


# 전기가 나가듯 느려지며 멎는다
def die(x, sec): n = int(sec * SR); r = np.concatenate([np.ones(max(0, len(x) - n)), np.linspace(1, .12, n * 2) ** 1.3]); y = bend(x, r); return fade(y, .002, .08)


# k = 기계가 얼마나 드러나는지
# src = 겹치기 전의 또렷한 말. 기계의 말은 여기서 떠야 알아들을 수 있다
def machine(x, R, k, f, src=None):
    x = x / rms(x); n = len(x); v = robot(x if src is None else np.pad(src, (0, max(0, n - len(src))))[:n] / rms(src), f, R); ring = x * np.sin(2 * np.pi * R.choice([87, 113, 141]) * np.arange(n) / SR); d = int(R.uniform(.0052, .0074) * SR); y = x * (1 - .45 * k) + v * .75 * k + ring * .28 * k; b = np.zeros(d + 1); b[0] = 1; b[d] = -.52; y = y * .72 + .28 * signal.lfilter([1], b, y)  # 쇠통 속의 울림
    for _ in range(int(R.integers(1, 3)) + (k > .7)):  # 순간순간 신호가 깨져 계단처럼 거칠어진다
        a = int(R.uniform(.05, .9) * n); m = min(n - a, int(R.uniform(.05, .13) * SR)); h = int(R.integers(9, 20)); q = np.repeat(y[a:a + m:h], h)[:m]; y[a:a + m] = q * np.hanning(m) ** .15 + y[a:a + m] * (1 - np.hanning(m) ** .15)
    return y / rms(y)


def warp(say, t, when, R):
    loud, hush = when in LOUD, when in HUSH; x = pitch(body(say(t, .92 if loud else .84), 1.12), 1.55 if loud else 1.45 if not hush else 1.36); n = len(x)
    c = tune(n * 2, R, [0, 2, 4, -1, 5] if loud else [0, 0, 3, -1, 4, -3], .4) * curve(n * 2, R, .3, .03); x = bend(x, c); x = drag(x, R, 2.2 if loud else 3, 1.35 if loud else R.choice([1.3, .72, 1.5]), .035)
    two = pitch(x, 2 ** (.7 / 12)); x, two = fit(x, np.concatenate([np.zeros(int(.012 * SR)), two]))  # 반음도 안 되게 어긋난 또 하나의 같은 목소리
    w = whisper(x, R); y, w = fit(x + .28 * two, w); y = y * (.6 if hush else 1) + w * rms(x) / rms(w) * (.5 if hush else .22); y = y / rms(y)
    if loud: y = np.tanh(y * .5); y = y / rms(y)
    y = machine(y, R, .5 if hush else .62, R.choice([233, 262, 294]), x); q = R.random()
    if not loud and R.random() < .3: y = die(y, .3)
    if not loud and q < .3: h = giggle(say, R, 1.75); y = join(y, .12, h / rms(h) * (.3 if hush else .45))
    elif not loud and q < .55: e = whisper(say(TAIL(t), .8), R); y = join(y, .16, e / rms(e) * .5)  # 끝말을 귓가에서 숨소리로 한 번 더 한다
    elif not loud and q < .85: y = join(y, .04, servo(R.uniform(.3, .55), R) * .32, rec('ratchet', int(R.integers(0, 9)), .4) * .7)
    if R.random() < .5: pre = rec('switch', int(R.integers(0, 9)), .12) * 1.1; y = join(pre, y); lead = len(pre) / SR
    else: lead = 0
    y = signal.sosfilt(signal.butter(2, 200, 'high', fs=SR, output='sos'), y); return level(fade(y), -12 if loud else -15.5), lead


def wreck(say, t, when, R):
    loud, hush = when in LOUD, when in HUSH; x = pitch(say(t, 1.04 if loud else .82), 1.85 if loud else 1.7 if not hush else 1.5); x = bend(x, curve(len(x) * 3, R, .4, .09))
    k = int(R.integers(1, 3)); e = np.abs(signal.hilbert(x)); e = signal.fftconvolve(e, np.ones(1323) / 1323, 'same'); on = [i for i in range(2205, len(x) - 9000, 441) if e[i] < e.max() * .16 and e[i + 1764] > e.max() * .3]
    for i in sorted(R.permutation(on)[:k] if on else [], reverse=True): i = int(i) + 700; c = fade(x[i:i + int(R.uniform(.05, .09) * SR)], .004, .01); x = np.concatenate([x[:i], np.tile(c, int(R.integers(2, 5))), x[i:]])  # 말머리가 걸려 되풀이된다
    x = drag(x, R, 4.2 if loud else 4.6, R.uniform(1.55, 1.95) if loud else R.choice([1.6, .5]), .06)
    off = pitch(x, 2 ** (1.1 / 12)), pitch(x, 2 ** (6 / 12)), pitch(x, .5); w = whisper(x, R); a, b, low, w, x = fit(*off, w, x); s = rms(x); g = lambda q, v: q * v * s / rms(q); late = lambda q, ms: np.concatenate([np.zeros(int(ms * SR / 1000)), q])[:len(q)]
    z = x * (.7 if hush else 1) + g(late(a, 7), .3) + g(late(b, 10), .14 if loud else .1) + g(low, .16 if loud else .22) + g(w, .45 if hush else .2)
    # 갈라지는 비명: 목청이 한 번 걸러 한 번씩만 울린다
    m = len(z); ph = np.cumsum(np.interp(np.arange(m), np.linspace(0, m, 40), R.uniform(58, 96, 40))) / SR; rough = .5 + .5 * np.sign(np.sin(2 * np.pi * ph)) * np.abs(np.sin(2 * np.pi * ph)) ** .4; u = np.linspace(.35, 1, m); z = z * (1 - (.34 if loud else .28) * u * rough) + .16 * band(z, 1800, 6500) * rough
    z = np.tanh(z / rms(z) * (.5 if loud else .4)); z = machine(.75 * z / rms(z) + .55 * x / rms(x), R, .66, R.choice([156, 185, 208]), x); z = np.tanh(z * .45); z = z / rms(z)
    if R.random() < (.25 if loud else .4): z = die(z, .35)  # 말끝에서 전기가 나간다
    head = z[:int(.5 * SR)][::-1]; ir = R.normal(0, 1, int(.4 * SR)) * np.exp(-np.arange(int(.4 * SR)) / SR * 9); s = signal.fftconvolve(head, ir)[:int((.14 if loud else .38) * SR)][::-1]; s = s * np.linspace(0, 1, len(s)) ** 2; s *= .4 / rms(s); pre = s
    if not loud and R.random() < .5: pre = join(croak(R.uniform(.45, .7), R) * .55, s)  # 말하기 전에 목부터 긁힌다
    elif not loud: pre = join(servo(R.uniform(.3, .5), R) * .4, s)
    if R.random() < .55: h = rec('zap', int(R.integers(0, 9)), .22) * (1.2 if loud else .9); pre, h = fit(pre, h); pre = pre + h
    lead = len(pre) / SR; z = np.concatenate([pre, z]); q = R.random()
    if not loud and q < .3: z = join(z, .06, croak(R.uniform(.7, 1.1), R) * .5)
    elif not loud and q < .55 or loud and q < .2: h = giggle(say, R, 2.1); z = join(z, .05, np.tanh(machine(h, R, .8, 330) * .8) * .6)
    elif not loud or q < .5: z = join(z, .03, servo(R.uniform(.3, .6), R) * .38, rec('ratchet', int(R.integers(0, 9)), .45) * .9)
    z = signal.sosfilt(signal.butter(2, 95, 'high', fs=SR, output='sos'), z); return level(fade(z, .008, .09), -10.5 if loud else -14), lead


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
