"""래빗의 목소리를 만듭니다. 대사는 js/data/rabbitlines.js, 결과는 sounds/rv_<상태>_<상황>.mp3 와 index.json.

  python tools/voice.py <Supertonic 3 모델 폴더> [상태_상황 ...]
  python tools/voice.py - joint   관절 소리(rabbit_joint.mp3)만. 게임의 녹음을 다시 엮는다

사람의 녹음이 아니라 음성 합성(Supertone Supertonic 3)입니다. 필요한 것: sherpa-onnx, numpy, scipy, ffmpeg, node.
세 상태는 서로 다르게 다듬습니다: fair(아이처럼 맑게) / warp(아주 높은 여자, 어긋난 노랫가락, 먼저 말하는 속삭임) / wreck(갈라지는 비명, 어긋난 음의 겹침, 목 긁는 소리). 뒤의 둘에는 고장 난 기계의 말소리와 모터, 톱니, 전기 소리가 섞인다
"""
import json, os, subprocess, sys, zlib
import numpy as np
from scipy import signal

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(HERE, 'sounds'); SR = 44100; SID = 1
LOUD = {'spot', 'chase', 'close', 'born'}; HUSH = {'near', 'hide', 'scan', 'tune'}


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


# ── 오르골을 들었을 때 (js/play/rabbitvoice.js의 lull) ──
# 처음에는 숨이 섞인 조용한 목소리. a에서 b로 갈수록 음이 흔들리고 기계가 드러난다
def drift(say, t, R, a, b, speed=.78):
    x = pitch(body(say(t, speed), 1.08), 1.3); n = len(x) * 3; g = np.linspace(a, b, n); w = np.cumsum(R.normal(0, 1, n // 441 + 2)); w -= np.linspace(w[0], w[-1], len(w)); w = np.interp(np.arange(n), np.arange(len(w)) * 441, w / max(np.abs(w).max(), 1e-9)); step = tune(n, R, [0, 0, 2, -3, 5, -5], .3) - 1
    x = bend(x, np.exp(.13 * w * g ** 1.2) * (1 + step * np.clip(g - .35, 0, 1)) * (1 + .03 * g * np.sin(np.arange(n) / SR * 2 * np.pi * 6.1))); n = len(x); u = np.linspace(a, b, n)
    h = whisper(x, R)[:n]; h = np.pad(h, (0, n - len(h))); soft = x / rms(x) * .8 + h / rms(h) * .42; m = machine(np.tanh(x / rms(x) * .6) + .4 * np.pad(pitch(x, 2 ** (.9 / 12))[:n], (0, max(0, n - len(pitch(x, 2 ** (.9 / 12))[:n])))) / rms(x), R, .72, R.choice([220, 247, 262]), x)[:n]; k = np.clip(u, 0, 1) ** 1.3; y = soft * np.sqrt(1 - k) + m * np.sqrt(k)
    if b > .6: y = join(y, .03, servo(R.uniform(.25, .5), R) * .3 * b)
    return y


def tune0(say, t, R): return level(fade(drift(say, t, R, 0, .3, .74), .02, .12), -17), 0
def tune1(say, t, R):
    y = drift(say, t, R, .15, .8); y = die(y, .35) if R.random() < .45 else y; return level(fade(y), -15.5), 0
def tune2(say, t, R):
    y = drift(say, t, R, .5, 1.15, .86); i = int(R.uniform(.45, .75) * len(y)); c = fade(y[i:i + int(R.uniform(.09, .14) * SR)], .004, .01); y = np.concatenate([y[:i], np.tile(c, int(R.integers(3, 6))), y[i:]]); q = R.random()
    if q < .5: h = hops(say, R, 5, 1.6, .3); y = join(y, .08, h * .55)
    return level(fade(y), -13), 0


# 뜻을 알 수 없는 중얼거림: 마디의 순서가 섞이고 몇 마디는 거꾸로 나온다
def mumble(say, t, R):
    x = pitch(say(t, .95), 1.25); P = parts(x); o = []
    for i, p in enumerate(P):
        if R.random() < .4: p = p[::-1]
        o += [fade(bend(p, np.full(len(p) * 2, 2 ** (R.choice([0, 0, -4, 3, -7]) / 12))), .008, .02), float(R.choice([.03, .06, .12, .3]))]
        if R.random() < .3: o += [o[-2], .04]
    y = join(*o[:-1])[:int(6.5 * SR)]; h = whisper(y, R); y, h = fit(y, h); y = .6 * machine(y, R, .5, 196) + .5 * h / rms(h); return level(fade(y, .02, .1), -17.5), 0


# 왈츠의 가락(sounds.py의 WALTZ)을 네 마디씩 따라 부른다. 조금씩 모자란 음으로, 뒤로 갈수록 늘어진다
WALTZ = [(76, 2), (77, 1), (76, 2), (72, 1), (74, 1), (72, 1), (71, 1), (69, 3), (76, 2), (77, 1), (81, 2), (77, 1), (76, 3), (76, 3), (74, 2), (76, 1), (77, 2), (74, 1), (72, 1), (74, 1), (76, 1), (69, 3), (71, 1), (72, 1), (71, 1), (68, 2), (64, 1), (69, 3), (69, 2), (0, 1), (81, 1), (84, 1), (83, 1), (81, 2), (76, 1), (77, 1), (81, 1), (79, 1), (76, 3), (74, 1), (77, 1), (76, 1), (74, 2), (71, 1), (72, 3), (76, 3), (81, 1), (84, 1), (83, 1), (81, 2), (76, 1), (77, 1), (76, 1), (74, 1), (72, 2), (69, 1), (71, 1), (72, 1), (74, 1), (76, 1), (71, 1), (68, 1), (69, 3), (69, 2), (0, 1)]; WB = .37
def f0(x):
    y = x[len(x) // 4:len(x) // 4 + 6000]; c = signal.fftconvolve(y, y[::-1])[len(y) - 1:]; a, b = SR // 700, SR // 120; return SR / (a + int(np.argmax(c[a:b])))
def hum(say, i, R):
    v = parts(say('라. 라. 라.', .8))[1]; f = f0(v); t = 0; o = np.zeros(int(4.9 * SR))
    for m, d in WALTZ:
        if m and i * 12 <= t < i * 12 + 12:
            u = (t - i * 12) / 12; w = (440 * 2 ** ((m - 69) / 12) * 2 ** ((R.normal(0, .18) - .5 * u * (i % 3 > 0)) / 12)) / f; n = d * WB; q = ff(v, f'rubberband=pitch={w}:tempo={max(.12, len(v) / SR / (n * 1.02)):.4f}:formant=preserved'); k = np.arange(len(q) * 2) / SR; q = fade(bend(q, 1 + .012 * np.sin(2 * np.pi * 5.2 * k) * np.clip(k * 3, 0, 1)), .03, min(.12, n * .3)); a = int((t - i * 12) * WB * SR); q = q[:len(o) - a]; o[a:a + len(q)] += q / rms(q)
        t += d
    h = whisper(o, R)[:len(o)]; h = np.pad(h, (0, len(o) - len(h))); y = o + .35 * h / rms(h); y = .65 * y / rms(y) + .4 * robot(y, 220 if i % 2 else 330, R); return level(fade(y, .01, .3), -16.5), 0


# 소리의 마디들
def parts(x):
    e = np.sqrt(signal.fftconvolve(x ** 2, np.ones(1100) / 1100, 'same').clip(0)); m = signal.find_peaks(e, height=e.max() * .18, distance=int(.07 * SR))[0]; c = [0] + [int(a + np.argmin(e[a:b])) for a, b in zip(m[:-1], m[1:])] + [len(x)]; P = [x[a:b] for a, b in zip(c[:-1], c[1:]) if b - a > 1500]; return P or [x]


# ── 감전 ──
# 찢어지는 비명. sec 길이로 늘이고, 음이 갑자기 치솟고, 떨리고, 전기에 끊긴다. cut = 끝이 뚝 끊긴다
def scream(say, t, R, sec, cut=False):
    src = say('아아아아아악!' if '꺄' not in t else '꺄아아아아악!', 1.0, SID); P = parts(src); v = max(P, key=lambda p: rms(p) * len(p) ** .5); f = f0(v); n = int(sec * SR); hold = ff(v, f'rubberband=tempo={max(.03, len(v) / n * .5):.4f}:formant=preserved'); hold = np.tile(hold, int(np.ceil(n * 3.2 / max(1, len(hold)))) + 1) if len(hold) < n * 3.2 else hold
    k = np.arange(n) / SR; m = max(5, int(sec / .24)); at = np.sort(R.uniform(0, sec, m)); lv = np.array([R.choice([0, 3, 7, 10, -2, 12, 5]) for _ in at]); st = np.zeros(n)
    for a, l in zip(at, lv): st[int(a * SR):] = l
    w = np.hanning(int(.035 * SR)); st = np.convolve(np.pad(st, len(w) // 2, 'edge'), w / w.sum(), 'same')[len(w) // 2:][:n]; base = 760 / f * (1 - .5 * np.exp(-k * 26)); tr = 1 + .05 * np.sin(2 * np.pi * np.cumsum(R.uniform(8, 17, n // 4410 + 1).repeat(4410)[:n]) / SR) + .02 * np.interp(np.arange(n), np.arange(0, n + 300, 300), R.normal(0, 1, len(range(0, n + 300, 300))))
    r = base * 2 ** (st / 12) * tr; x = np.interp(np.cumsum(r) % (len(hold) - 2), np.arange(len(hold)), hold); x /= rms(x); two = np.interp(np.cumsum(r * 2 ** (1.2 / 12)) % (len(hold) - 2), np.arange(len(hold)), hold); low = np.interp(np.cumsum(r * .5) % (len(hold) - 2), np.arange(len(hold)), hold)
    noise = band(R.normal(0, 1, n), 1800, 7500); x = x + .5 * two / rms(two) + .35 * low / rms(low) + .5 * noise / rms(noise) * (.4 + .6 * np.clip(st / 12, 0, 1))
    ph = np.cumsum(np.interp(np.arange(n), np.linspace(0, n, 30), R.uniform(45, 120, 30))) / SR; x *= 1 - .5 * (.5 + .5 * np.sign(np.sin(2 * np.pi * ph))) * np.interp(np.arange(n), np.linspace(0, n, 12), R.uniform(0, 1, 12)); x = np.tanh(x * .9)  # 목이 갈라진다
    x = x / rms(x); s = signal.sawtooth(2 * np.pi * 120 * k) * signal.square(2 * np.pi * 60 * k, .3); hum_ = band(np.tanh(3 * s + .8 * R.normal(0, 1, n)), 1500, 9000); x = x * (1 - .28 * (.5 + .5 * signal.square(2 * np.pi * 60 * k, .4))) + .22 * hum_ / rms(hum_)  # 전기가 목소리를 흔든다
    for _ in range(int(sec * 1.7)):  # 짧게 끊기거나, 같은 조각에 걸린다
        a = int(R.uniform(.12, .93) * n); d = int(R.uniform(.03, .08) * SR)
        if R.random() < .5: x[a:a + d] *= .02
        else: c = fade(x[a:a + d // 2].copy(), .002, .004); z = np.tile(c, 6)[:max(0, min(len(c) * 6, n - a))]; x[a:a + len(z)] = z
    e = np.clip(k * 90, 0, 1) * (1 if cut else np.interp(k, [0, sec * .75, sec], [1, .9, .35])); x = x * e; x = signal.sosfilt(signal.butter(2, 480, 'high', fs=SR, output='sos'), x); x += .7 * band(x, 2200, 4200); return level(fade(x, .002, .004 if cut else .05), -7.5, .98), 0


def shock(say, t, R): return scream(say, t, R, 3.85, True)
def burst(say, t, R): return scream(say, t, R, float(R.uniform(.75, 1.2)))
def last(say, t, R): return scream(say, t, R, 1.62, True)


# 마디마다 높이가 제멋대로 뛰는 웃음. 어떤 마디는 거꾸로 나오고, 어떤 때는 숨을 참는다. tight = 마디 사이의 틈
HA = {}
def hops(say, R, n, k, back=.25, hold=0., step=(.02, .07), rush=1.0):
    i = int(R.integers(0, 4)); x = HA.get(i)
    if x is None: x = HA[i] = say(['히히히히히히!', '하하하하하하!', '<laugh> 하하하하!', '까하하하하!'][i], 1.15)
    P = parts(pitch(x, k)); o = []
    for j in range(n):
        p = P[int(R.integers(0, len(P)))]; p = p[:int(.24 * SR)]; s = R.choice([0, 0, 2, 5, 9, -5, -9, 14]) + R.normal(0, .5); up = np.linspace(0, R.choice([0, 3, -6, 8]), len(p) * 4); q = bend(p, 2 ** ((s + up) / 12))[:int(.3 * SR)]
        if R.random() < back: q = q[::-1]
        if len(q) < 900: continue
        o += [fade(q / rms(q), .004, .02) * R.uniform(.6, 1), float(R.uniform(*step) * rush ** j)]
        if R.random() < hold: g = band(R.normal(0, 1, int(.3 * SR)), 700, 4500) * np.linspace(0, 1, int(.3 * SR)) ** 2; o += [g / rms(g) * .3, float(R.uniform(.18, .55))]  # 들이쉬고, 참는다
    return join(*o) if o else P[0] / rms(P[0])


# 거꾸로 돌린 여운을 앞뒤에 붙인다
def rewind(x, R, sec): ir = R.normal(0, 1, int(sec * SR)) * np.exp(-np.arange(int(sec * SR)) / SR * 8); return signal.fftconvolve(x, ir)[::1]


def ear(say, t, R):  # 귀 바로 옆: 마르고, 숨이 섞이고, 점점 빨라진다. 끝은 목이 뒤집힌다
    a = hops(say, R, 3, 1.5, 0, 0, (.1, .22)); b = hops(say, R, 13, 1.85, .3, .06, (.012, .06), .93); y = join(a * .7, float(R.uniform(.12, .25)), b); n = int(3.6 * SR); y = y[:n] if len(y) > n else y
    if len(y) < 3.2 * SR: y = join(y, .03, hops(say, R, 8, 2.1, .4, 0, (.01, .04)))[:n]
    h = whisper(y, R)[:len(y)]; h = np.pad(h, (0, len(y) - len(h))); y = y + .35 * h / rms(h); y = .55 * y / rms(y) + .55 * machine(y, R, .55, R.choice([185, 208, 233])); back = y[::-1]; y = y + .16 * back / rms(back) * np.linspace(.2, 1, len(y)); return level(fade(np.tanh(y * .8), .003, .06), -8.5), 0


def laugh(say, t, R):
    y = hops(say, R, int(R.integers(7, 15)), R.uniform(1.55, 2.1), .35, .1, (.012, .09), R.uniform(.9, 1.05))[:int(3.6 * SR)]; y = np.tanh(machine(y, R, .6, R.choice([165, 196, 233, 277])) * .8)
    if R.random() < .5: s = y[:int(.5 * SR)][::-1]; s = rewind(s, R, .3)[:int(.35 * SR)]; s = s / rms(s) * np.linspace(0, .5, len(s)) ** 1.5; y = join(s, y); lead = len(s) / SR
    else: lead = 0
    if R.random() < .4: y = die(y, .4)
    elif R.random() < .5: y = join(y, .02, servo(R.uniform(.2, .45), R) * .35)
    return level(fade(y), -11.5), lead


def giggle2(say, t, R):  # 숨을 들이마시고 참는데, 웃음이 샌다
    g = band(R.normal(0, 1, int(.34 * SR)), 600, 4800) * np.linspace(.05, 1, int(.34 * SR)) ** 2; y = join(g / rms(g) * .5, float(R.uniform(.35, .7)), hops(say, R, int(R.integers(3, 6)), 1.35, .15, .35, (.05, .28)) * .8); h = whisper(y, R)[:len(y)]; h = np.pad(h, (0, len(y) - len(h))); return level(fade(.6 * machine(y, R, .35, 208) + .5 * h / rms(h))[:int(5 * SR)], -16), 0


def hiss(say, t, R):
    x = pitch(say(t, .74), 1.35); h = whisper(x, R)[:len(x)]; x, h = fit(x, h); y = .32 * x / rms(x) + h / rms(h); y = .85 * y / rms(y) + .22 * robot(x, 208, R); return level(fade(y, .02, .1), -15.5), 0


SPECIAL = {'tune0': tune0, 'tune1': tune1, 'tune2': tune2, 'mumble': mumble, 'shock': shock, 'burst': burst, 'last': last, 'ear': ear, 'laugh': laugh, 'giggle': giggle2, 'hiss': hiss}


# ── 관절 소리 ── 목소리가 아니다. 게임에 이미 있는 녹음(목 꺾임, 나무, 톱니, 천)만 자르고 겹친다. 0~5 툭, 6~11 드드득, 12~15 크게 비틀림
def joints():
    R = np.random.default_rng(77); seg, marks, at = [np.zeros(2205)], [], .05; N = lambda i, s, r: (lambda x: bend(x, np.full(int(len(x) / r) + 9, r)))(rec(*i, s))
    put = lambda o, x, t, g: o.__setitem__(slice(int(t * SR), int(t * SR) + len(x[:len(o) - int(t * SR)])), o[int(t * SR):int(t * SR) + len(x[:len(o) - int(t * SR)])] + g * x[:len(o) - int(t * SR)])
    for i in range(16):
        big = i > 11; o = np.zeros(int((.5 if i < 6 else .95 if not big else 1.6) * SR)); n = 1 if i < 6 else int(R.integers(4, 9)); t = .01
        for j in range(n): put(o, N(('neck_crack', int(R.integers(0, 5))), .5, R.uniform(.75, 1.5)), t, R.uniform(.6, 1)); put(o, N((['clown_crack', 'doll_clack', 'volt_step'][int(R.integers(0, 3))], int(R.integers(0, 3))), .3, R.uniform(1, 1.9)), t + .012, .4); t += R.uniform(.035, .13) * (1.5 if big else 1)
        if big: put(o, N(('neck_crack', 5 + i % 2), 1.5, R.uniform(.7, 1.1)), .05, .8); put(o, N(('rabbit_cloth', i % 5), 1.2, .6), .1, .5)
        if i > 5 and R.random() < .6: put(o, N(('ratchet', i % 5), .4, R.uniform(.8, 1.4)), R.uniform(0, .3), .35)
        o = signal.sosfilt(signal.butter(2, 110, 'high', fs=SR, output='sos'), o); o += .5 * band(o, 1800, 5000); o = fade(.9 * np.tanh(o / np.abs(o).max() * 1.8) / np.tanh(1.8), .001, .1); marks.append([round(at, 3), round(len(o) / SR, 3)]); seg += [o, np.zeros(4410)]; at += (len(o) + 4410) / SR
    return seg, {'cuts': marks}


def mp3(name, seg): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', os.path.join(OUT, name + '.mp3')], input=np.concatenate(seg).astype(np.float32).tobytes(), check=True)
def note(name, v):
    import fcntl
    with open('/tmp/voice.lock', 'w') as k: path = os.path.join(OUT, 'index.json'); fcntl.flock(k, fcntl.LOCK_EX); index = json.load(open(path)); index[name] = v; json.dump(index, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))


def build(say, state, when, L):
    marks, seg, at = [], [np.zeros(int(.05 * SR))], .05
    for i, l in enumerate(L):
        R = np.random.default_rng(zlib.crc32(f'{state}{when}{i}'.encode())); q = l[1] if isinstance(l, list) else l; x, lead = hum(say, i, R) if when == 'hum' else SPECIAL[when](say, q, R) if when in SPECIAL else globals()[state](say, q, when, R); marks.append([round(at, 3), round(len(x) / SR, 3), round(max(0, lead), 3)]); seg += [x, np.zeros(int(.12 * SR))]; at += len(x) / SR + int(.12 * SR) / SR
    name = f'rv_{state}_{when}'; mp3(name, seg)
    return name, {'cuts': marks, 'lazy': 1}


if __name__ == '__main__':
    if sys.argv[2:] == ['joint']: seg, v = joints(); mp3('rabbit_joint', seg); note('rabbit_joint', v); sys.exit()
    say, only = speaker(sys.argv[1]), sys.argv[2:]
    for state, W in lines().items():
        for when, L in W.items():
            if only and f'{state}_{when}' not in only and state not in only: continue
            name, v = build(say, state, when, L); note(name, v)
            print(name, len(L), 'lines', round(sum(c[1] for c in v['cuts']), 1), 's', flush=True)
