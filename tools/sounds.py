"""녹음 원본을 게임용 음원으로 다듬는 스크립트.

    python3 tools/sounds.py <원본 폴더> [파일 이름 ...]

원본은 sounds/CREDITS.txt에 적힌 공개 녹음입니다. 잡음 정리, 자르기, 이어 붙이기, 음량 맞추기만 하고
합성음은 만들지 않습니다. 결과는 sounds/*.mp3 와 sounds/index.json (조각 위치)에 저장됩니다.
필요한 것: ffmpeg, numpy, scipy
"""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import signal

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds')
SRC = sys.argv[1]
rng = np.random.default_rng(7)


def load(name, a=0, b=None, ch=1):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', next((p for p in (os.path.join(SRC, name), os.path.join(OUT, name)) if os.path.exists(p)), name), '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, ch).T.astype(np.float64)
    return x[:, int(a * SR):None if b is None else int(b * SR)]


def filt(x, kind, f, order=2): return signal.sosfiltfilt(signal.butter(order, f, kind, fs=SR, output='sos'), x)
def hp(x, f, o=2): return filt(x, 'highpass', f, o)
def lp(x, f, o=2): return filt(x, 'lowpass', f, o)


def eq(x, f, db, q=1.0):  # 피크 EQ
    A = 10 ** (db / 40); w = 2 * np.pi * f / SR; al = np.sin(w) / (2 * q); c = np.cos(w)
    b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]
    return signal.lfilter(np.array(b) / a[0], np.array(a) / a[0], x)


def loud(x):  # 귀에 들리는 크기에 가까운 음량(dB). 저음과 초고음은 덜 센다
    y = signal.sosfilt(signal.butter(1, [250, 9000], 'bandpass', fs=SR, output='sos'), x)
    p = (y ** 2).mean(0); n = SR // 10; p = p[:len(p) // n * n].reshape(-1, n).mean(1) if len(p) >= n else np.array([p.mean()])
    p = p[p > p.max() * 1e-3]; return 10 * np.log10(p.mean() + 1e-12)


def limit(x, top=.8):  # 튀는 순간만 부드럽게 누른다
    n = int(.004 * SR); e = np.abs(x).max(0); e = signal.convolve(np.maximum.reduce([np.roll(e, k) for k in range(-n, n, n // 4)]), np.hanning(2 * n) / n, 'same')
    return np.clip(x * np.minimum(1, top / np.maximum(e, 1e-9)), -.98, .98)


def level(x, db): return limit(x * 10 ** ((db - loud(x)) / 20))
def peak(x, v=.75): return x / (np.abs(x).max() + 1e-9) * v


def fade(x, a=.01, b=.05):
    x = x.copy(); n, m = int(a * SR), int(b * SR); x[:, :n] *= np.sin(np.linspace(0, np.pi / 2, n)) ** 2
    if m: x[:, -m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return x


def rate(x, r):  # 느리게(r<1) 재생하면 낮고 길어진다: 작은 쇳소리가 거대한 구조물 소리가 됨
    i = np.arange(0, x.shape[1] - 1, r); return np.stack([np.interp(i, np.arange(x.shape[1]), c) for c in x])


def clean(x, over=1.6, floor=.06, q=12):  # 녹음에 깔린 잡음을 줄인다 (주파수별 조용한 순간 기준)
    out = []
    for c in x:
        f, t, S = signal.stft(c, SR, nperseg=2048, noverlap=1536); m = np.abs(S); n = np.percentile(m, q, axis=1, keepdims=True) * over
        g = np.clip((m - n) / np.maximum(m, 1e-9), floor, 1); g = signal.convolve2d(g, np.ones((3, 5)) / 15, 'same', 'symm'); out.append(signal.istft(S * g, SR, nperseg=2048, noverlap=1536)[1][:len(c)])
    n = min(map(len, out)); return np.stack([o[:n] for o in out])


def chain(parts, x=1.2):  # 여러 녹음을 음량을 맞춰 겹쳐 잇는다. 끝과 처음도 이어진다
    n = int(x * SR); up = np.sin(np.linspace(0, np.pi / 2, n)); dn = up[::-1]; parts = [p * 10 ** ((-26 - loud(p)) / 20) for p in parts]; out = parts[0]
    for p in parts[1:]: out = np.concatenate([out[:, :-n], out[:, -n:] * dn + p[:, :n] * up, p[:, n:]], 1)
    return np.concatenate([out[:, -n:] * dn + out[:, :n] * up, out[:, n:-n]], 1)


def shuffle(x, lo=.25, hi=.7):  # 속삭임을 토막 내 섞고 일부를 뒤집어 어느 말도 되지 않게 한다
    cut = [0]
    while cut[-1] < x.shape[1]: cut.append(cut[-1] + int(rng.uniform(lo, hi) * SR))
    seg = [x[:, a:b] for a, b in zip(cut, cut[1:]) if x[:, a:b].shape[1] > .15 * SR]; rng.shuffle(seg)
    n = int(.04 * SR); out = np.zeros((x.shape[0], sum(s.shape[1] for s in seg))); at = 0
    for i, s in enumerate(seg): s = fade(s[:, ::-1] if i % 2 else s, .04, .04); out[:, at:at + s.shape[1]] += s; at += s.shape[1] - n
    return out[:, :at]


rain = lambda *ids: [hp(load(f'rain/{i}-A-10.wav'), 70) for i in ids]
LOOPS, SHOTS = {}, {}
loop = lambda name, db=-26, ch=1: lambda f: LOOPS.__setitem__(name, (f, db))
shot = lambda name, top=.75: lambda f: SHOTS.__setitem__(name, (f, top))

# ── 비 ───────────────────────────────────────────────
loop('rain_far')(lambda: chain([hp(load('summer_storm-bed.opus', 0, 30), 80), lp(hp(load('light_rain-bed.opus', 24, 40), 120), 9000)], 3))
loop('rain_near')(lambda: chain(rain('5-202898', '2-101676', '5-203739', '5-181766', '5-193339', '2-72970', '4-160999', '5-188655')))
loop('rain_heavy')(lambda: chain(rain('1-54958', '4-161127', '5-194892', '4-166661', '1-21189')))
loop('rain_metal')(lambda: chain([hp(x, 160) for x in rain('2-73260', '3-140774', '3-132852', '2-87781')]))
loop('rain_canvas')(lambda: chain([hp(load('rain_tent-bed.opus', 4, 22), 90), *rain('2-117625')], 1.4))
loop('rain_glass')(lambda: chain([hp(load('rain_window-bed.opus', 16, 34), 170), hp(rain('2-73027')[0], 200)], 1.4))
loop('rain_roof')(lambda: chain([lp(x, 5200) for x in rain('2-82367', '3-140774', '5-181766', '4-180380')]))
loop('rain_leaves')(lambda: chain([hp(load('rain_leaves-bed.opus', 2, 26), 200)], 2))
loop('drips')(lambda: chain([hp(x, 400) for x in rain('2-81731', '5-202898')]))
# ── 바람과 바탕음 ────────────────────────────────────
loop('wind')(lambda: chain([hp(load('storm_wind-bed.opus', 0, 26), 60)], 3))
loop('wind_trees')(lambda: chain([hp(load('storm_trees-bed.opus', 10, 34), 60)], 3))
loop('wind_howl')(lambda: chain([hp(load('window_whistle-bed.opus', 45, 63), 110)], 3))
loop('wind_steel')(lambda: chain([eq(hp(load('desert_cliff-bed.opus', 12, 36), 70), 420, 8, .6)], 3))
loop('room')(lambda: chain([rate(hp(load('Air Vent.wav', 4, 20), 45), .74)], 3))
loop('dread')(lambda: chain([hp(load('eerie_ambience.ogg', 4, 30), 38)], 4))
# ── 기계 ─────────────────────────────────────────────
loop('gears')(lambda: chain([hp(load('washing_machine-bed.opus', 13, 25.5), 70), hp(load('washing_machine-bed.opus', 34, 47), 70)], 1.5))
loop('motor')(lambda: chain([hp(load('Outdoor AC Unit.wav', 2, 18), 40)], 2))
loop('fan')(lambda: chain([rate(hp(load('Furnace Fan.wav', 5, 18), 50), .8)], 2))
loop('radio', -28)(lambda: chain([load('radio-static-2.mp3', .2, 5)], .8))

# ── 천둥 ─────────────────────────────────────────────
@shot('thunder', .8)
def _():
    v = load('thunder-crack-2.mp3', ch=2)
    return [fade(clean(v[:, :int(7.25 * SR)], 1.2, .1, 4), .003, 1.6), fade(clean(v[:, int(7.35 * SR):], 1.2, .1, 4), .003, 1.8), fade(load('thunder.wav', ch=2), .004, 1.5)]
@shot('rumble', .75)
def _():
    m = [fade(clean(lp(load(f'passing_thunder-layer0-{i}.opus', ch=2), 2600), 1.7, .05, 10), .12, 1.8) for i in (0, 1)]
    return [fade(load('thunder_long.wav', ch=2), .02, 3), *m, fade(lp(load('sfx100v2_thunder_01.ogg', ch=2), 3000), .03, 1.6)]
# ── 쇠와 나무 ────────────────────────────────────────
@shot('squeak')
def _():
    d, g, f = clean(hp(load('creaky-door-2.mp3'), 350), 1.3), clean(hp(load('creaking-gate.mp3'), 300), 1.3), clean(hp(load('creaky-door-4.mp3'), 300), 1.8, .02)
    return [d[:, int(a * SR):int(b * SR)] for a, b in ((0, 1.35), (1.4, 3.0), (3.15, 4.8), (4.95, 6.45))] + [g[:, int(.1 * SR):int(1.9 * SR)], g[:, int(1.85 * SR):int(3.2 * SR)], f[:, int(.4 * SR):int(3.2 * SR)], f[:, int(4 * SR):int(5.6 * SR)], hp(load('creak1.ogg'), 200), hp(load('creak2.ogg'), 200)]
@shot('groan')
def _():
    g, f = clean(hp(load('creaking-gate.mp3', .1, 3.3), 300), 1.3), clean(hp(load('creaky-door-4.mp3', .4, 5.6), 300), 1.8, .02)
    return [lp(x, 2600, 1) for x in (rate(g, .36), rate(f[:, :int(2.8 * SR)], .42), rate(f[:, int(3 * SR):], .33), rate(clean(hp(load('coffin-lid.mp3', 2.4, 6.9), 120), 1.4), .55), rate(hp(load('susCymb1-bow-4.wav'), 120), .5))]
@shot('clang', .85)
def _():
    pick = [['impactPlate_heavy_004.ogg', 'metal_sheet_06.ogg'], ['impactPlate_heavy_000.ogg', 'metal_slam_01.ogg'], ['impactBell_heavy_001.ogg', 'metal_sheet_03.ogg'], ['impactBell_heavy_000.ogg', 'bfh1_metal_hit_02.ogg'], ['impactPlate_heavy_002.ogg', 'bfh1_metal_falling_01.ogg']]; out = []
    for i, names in enumerate(pick):
        a, b = [peak(hp(load(n), 60)) for n in names]; a = rate(a, .72 + i * .04); b = rate(b, .8); n = max(a.shape[1], b.shape[1] + 400); x = np.zeros((1, n)); x[:, :a.shape[1]] += a; x[:, 400:400 + b.shape[1]] += b * .7; out.append(x)
    return out
shot('rattle')(lambda: [hp(load('metal_falling_01.ogg'), 200), hp(load('metal_falling_02.ogg'), 200), hp(load('chain_03.ogg'), 200), hp(load('chain_drop.wav'), 200), hp(load('chain_02.ogg'), 200), rate(hp(load('metal_sheet_02.ogg'), 100), .8)])
shot('ratchet')(lambda: [rate(clean(hp(load(n), 250)), r) for n, r in (('Ratchet Harsh 2.wav', .62), ('Ratchet Harsh 3.wav', .5), ('Pipe Wrench 3.wav', .6), ('Pipe Wrench 4.wav', .55), ('Ratchet Muted 4.wav', .5))])
@shot('board')
def _(): x = clean(hp(load('floorboard-creaks.mp3'), 120)); return [x[:, int(a * SR):int(b * SR)] for a, b in ((0, .75), (1.8, 2.75), (2.85, 4.2), (5.0, 5.75))]
shot('slam', .85)(lambda: [load('door-slam-2.mp3'), rate(load('door-slam-2.mp3'), .72)])
# ── 목소리와 장난감 ──────────────────────────────────
@shot('laugh')
def _():
    a, b, c, d = clean(hp(load('children-laughing-2.mp3'), 260)), hp(load('children-laughing-3.mp3'), 300), clean(hp(load('creepy-child-giggle-2.mp3', 2.35), 300)), clean(hp(load('creepy-child-giggle.mp3'), 260))
    return [a[:, :int(3.2 * SR)], a[:, int(3.2 * SR):], clean(b[:, :int(3.05 * SR)]), clean(b[:, int(5.95 * SR):int(6.95 * SR)]), clean(b[:, int(7.1 * SR):int(8.6 * SR)]), c, d]
shot('whisper')(lambda: [fade(shuffle(clean(hp(load('creepy-whispers.mp3'), 260), 1.4)), .3, .6), fade(shuffle(clean(hp(load('creepy-whispers-2.mp3', 0, 9), 260), 1.4)), .3, .6), fade(shuffle(clean(hp(load('creepy-whispers-2.mp3', 9), 260), 1.4)), .3, .6)])
shot('voices')(lambda: [fade(load('ethereal-voices.mp3'), .2, .6), fade(clean(hp(load('ghost-moan-2.mp3'), 90)), .4, 1.5)])
@shot('tine')
def _(): x = hp(load('creepy-music-box.mp3'), 300); return [x[:, int(a * SR):int((a + 1.46) * SR)] for a in (0.0, 1.5, 3.0)]
# ── 물방울과 발소리 ──────────────────────────────────
@shot('drop')
def _(): x = hp(load('water_drops.ogg'), 150); e = lp(np.abs(x), 30)[0]; p, _p = signal.find_peaks(e, e.max() * .25, distance=int(.5 * SR)); return [x[:, max(0, i - int(.03 * SR)):i + int(.42 * SR)] for i in p[:7]] + [hp(load('water-drop.wav', 0, .8), 200)]
def steps(kind, wet):
    out = []
    for i in range(5):
        a = peak(load(f'footstep_{kind}_00{i}.ogg')); w = peak(rate(hp(load(f'sfx100v2_footstep_wet_0{i % 3 + 1}.ogg'), 500), .86 + i * .07)); n = max(a.shape[1], w.shape[1]); x = np.zeros((1, n)); x[:, :a.shape[1]] += a; x[:, :w.shape[1]] += w * wet; out.append(x)
    return out
shot('step_stone')(lambda: steps('concrete', .7)); shot('step_wood')(lambda: steps('wood', .16)); shot('step_grass')(lambda: steps('grass', .45)); shot('step_floor')(lambda: steps('concrete', .12))

# ── 탐색 시스템: 바닥별 발소리, 호흡, 문, 전화 ───────────────────────
def hits(x, n, length, gap=.3, before=.02, rel=.25):  # 이어진 녹음에서 또렷한 소리 n개를 골라 자른다
    e = lp(np.abs(x), 25)[0]; p, q = signal.find_peaks(e, e.max() * rel, distance=int(gap * SR)); p = sorted(sorted(p, key=lambda i: -e[i])[:n]); return [x[:, max(0, i - int((before + .05) * SR)):i + int(length * SR)] for i in p if i + int(length * SR) < x.shape[1]]
def mix2(a, b, k): n = max(a.shape[1], b.shape[1]); x = np.zeros((1, n)); x[:, :a.shape[1]] += peak(a); x[:, :b.shape[1]] += peak(b) * k; return x
def ring_out(x, t): return x * np.exp(-np.arange(x.shape[1]) / SR / t)
cut = lambda name, *ab, hz=60, r=1: [rate(hp(load(name), hz)[:, int(a * SR):int(b * SR)], r) for a, b in ab]
shot('step_puddle')(lambda: hits(hp(load('1-51147-A-25.wav'), 120), 7, .34))
shot('step_dirt')(lambda: hits(clean(hp(load('4-117627-A-25.wav'), 90), 1.2), 4, .36, .5) + hits(clean(hp(load('4-218304-B-25.wav', 1.6), 90), 1.2), 3, .34, .5))
shot('step_metal')(lambda: [mix2(load(f'k_footstep_concrete_00{i}.ogg'), ring_out(rate(load(f'k_impactPlate_medium_00{i}.ogg'), .62 + i * .03), .13), .5) for i in range(5)])
shot('step_heavy')(lambda: [mix2(mix2(rate(load(f'k_footstep_concrete_00{i}.ogg'), .62), rate(load(f'k_footstep_wood_00{i}.ogg'), .7), .8), hp(rate(load(f'k_impactSoft_heavy_00{i}.ogg'), .95), 70), .5) for i in range(5)])
loop('breath_run', -24)(lambda: chain([hp(load('1-30709-C-23.wav'), 150)], .35))
loop('breath_walk', -26)(lambda: chain([hp(load('1-18631-A-23.wav', .1, 4.9), 150)], .3))
loop('breath_fear', -24)(lambda: chain([hp(load('3-112557-A-23.wav', 0, 2.3), 150), hp(load('3-112557-A-23.wav', 2.5, 5), 150)], .12))
loop('breath_mask', -24)(lambda: chain([lp(rate(clean(hp(load('4-207116-A-23.wav', 1.4), 60), 1.3), .68), 2600)], .5))
shot('door_open')(lambda: [mix2(a, np.concatenate([np.zeros((1, int(.22 * SR))), b], 1), 1.1) for a, b in zip([hp(load(f'k_doorOpen_{i}.ogg'), 60) for i in (1, 2, 1, 2)], cut('1-51805-A-33.wav', (.75, 1.9), (2.9, 4.8), hz=200, r=.8) + cut('3-94355-A-33.wav', (.3, 2.85), hz=150, r=.9) + cut('4-107120-A-33.wav', (.05, 2.0), hz=150, r=.85))])
shot('door_shut')(lambda: [hp(load(f'k_doorClose_{i}.ogg'), 45) for i in (1, 2, 3, 4)])
shot('drawer')(lambda: cut('3-103401-A-33.wav', (1.95, 3.3), (3.6, 4.15), hz=90) + [rate(load('k_doorClose_4.ogg'), 1.25)])
shot('lock')(lambda: [load('k_metalLatch.ogg'), load('k_metalClick.ogg'), rate(load('k_metalClick.ogg'), .75)])
shot('switch')(lambda: hits(hp(load('1-62849-A-38.wav'), 150), 2, .16) + [load('k_metalLatch.ogg')])
shot('knock', .85)(lambda: cut('4-186518-A-30.wav', (.45, 2.0)) + cut('3-144510-A-30.wav', (0, 1.7)) + [rate(x, .6) for x in cut('2-133889-A-30.wav', (0, 1.9))])
shot('ring')(lambda: [fade(hp(load('3-139958-A-37.wav', 0, 3.6), 300), .01, .8), fade(hp(load('3-139958-A-37.wav', .5, 3.6), 300), .01, .8)])
shot('paper')(lambda: [hp(load(f'k_bookFlip{i}.ogg'), 100) for i in (1, 2, 3)])
shot('take')(lambda: [mix2(load(f'k_cloth{i}.ogg'), load(b), .35) for i, b in ((1, 'k_beltHandle1.ogg'), (2, 'k_metalClick.ogg'), (3, 'k_beltHandle1.ogg'))])
shot('keys')(lambda: [hp(load('5-234923-A-32.wav', 0, 1.8), 120), hp(load('5-234923-A-32.wav', 2.2, 4.4), 120)])
shot('tick')(lambda: hits(hp(load('3-170377-A-38.wav'), 200), 4, .2, .6))
shot('heart')(lambda: [hp(np.concatenate([rate(load('k_impactSoft_heavy_001.ogg'), .9)[:, :int(.3 * SR)], rate(load('k_impactSoft_heavy_002.ogg'), .8)], 1), 60)])

# ── 몬스터 전용. 원본은 VCSL 악기 녹음, 이미 다듬은 sounds/*.mp3, ESC-10 울음소리, 양 울음 녹음 ──
def bend(x, f):  # 재생 속도를 시간에 따라 바꾼다. f(초) = 속도. 태엽이 풀리거나 테이프가 늘어난 소리
    t, out = 0., []; n = x.shape[1]
    while t < n - 2 * SR // 100: step = SR // 100; r = max(.2, f(len(out) * .01)); out.append(t + np.arange(step) * r); t += step * r
    i = np.concatenate(out); i = i[i < n - 1]; return np.stack([np.interp(i, np.arange(n), c) for c in x])
def layer(*parts):  # (소리, 시작 초, 크기)를 한 자리에 겹친다
    n = max(int(a * SR) + x.shape[1] for x, a, _ in parts); o = np.zeros((1, n))
    for x, a, g in parts: i = int(a * SR); o[:, i:i + x.shape[1]] += peak(x) * g
    return o
def pick_cut(name, i): c = json.load(open(os.path.join(OUT, 'index.json')))[name]['cuts'][i]; return load(name + '.mp3', c[0], c[0] + c[1])
def room(x, wet=.35, t=.5): h = rng.standard_normal(int(t * SR)) * np.exp(-np.arange(int(t * SR)) / SR / t * 6); h = lp(h[None], 3200)[0]; y = signal.fftconvolve(x, h[None] / np.sqrt((h ** 2).sum()), 'full'); y[:, :x.shape[1]] += x / wet; return y * wet
def helmet(x): return eq(eq(lp(x, 2100, 1), 310, 9, 1.6), 760, 5, 2)  # 커다란 탈 속에서 나는 소리

# 래빗: 낡은 천이 쓸리는 소리, 탈 속의 고르지 않은 숨
@shot('rabbit_cloth', .6)
def _():
    R = [f'Cabasa1_Rub_v{v}_rr{r}_Mid.wav' for v in (1, 2) for r in (1, 2)]; out = []
    for i in range(6): a, b = load(R[i % 4]), load(f'LShaker_Shake1{"DU"[i % 2]}_rr{(2, 1, 3, 4)[i % 4]}_Mid.wav'); out.append(fade(lp(hp(layer((rate(a, .42 + .05 * i), 0, .8), (rate(b, .34 + .04 * i), .08, .7), (rate(pick_cut('paper', i % 3), .5), .05 * (i % 3), .5)), 130), 1900, 1), .09, .4)[:, :int(1.7 * SR)])
    return out
@shot('rabbit_breath', .7)
def _():
    m = load('breath_mask.mp3'); f = load('breath_fear.mp3'); H = lambda x, r: helmet(rate(x, r)); c = lambda x, a, b: fade(x[:, int(a * SR):int(b * SR)], .12, .2)
    return [fade(H(c(m, .1, 2.4), .92), .1, .3), layer((H(c(m, 2.2, 3.4), 1.05), 0, .9), (H(c(m, 2.3, 2.9), 1.12), 1.25, .5), (H(c(m, 2.3, 2.8), 1.2), 1.75, .7)), H(c(f, .1, 1.9), .52), layer((H(c(m, .3, 1.2), .8), 0, .6), (H(c(m, 1, 4.6), .74), 1.9, 1)), layer((H(c(f, 2.4, 3.2), .6), 0, .8), (H(c(f, 2.4, 3), .66), .95, .6), (H(c(f, 2.4, 4.3), .55), 1.7, 1))]
@shot('rabbit_laugh', .5)
def _(): return [fade(helmet(bend(pick_cut('laugh', k), lambda t, r=r: r * (1 + .07 * np.sin(t * 7) - .05 * t))), .2, .8) for k, r in ((3, .62), (4, .55), (6, .6), (0, .58))]

# 스타페이스: 가면 안의 낮은 목소리, 목이 돌아가는 기계음, 끊기는 전파음
@shot('star_voice', .7)
def _():
    v = load('voices.mp3'); w = load('whisper.mp3'); d = load('Didgeridoo1_Sus2_Main.wav', 1, 7)
    return [fade(lp(layer((eq(rate(v, r), 190, 7, 1.2), 0, 1), (rate(w[:, int(a * SR):int((a + 4) * SR)], .5), .4, .32), (rate(d, r * .95), 0, .4)), 1500, 1)[:, :int(n * SR)], .35, .8) for r, a, n in ((.5, .5, 5), (.42, 6, 6.5), (.56, 11, 4.2))]
@shot('star_turn', .65)
def _():
    a, b = hp(load('Ratchet2_Slow_rr1_Mid.wav'), 120), hp(load('Ratchet1_Slow_rr1_Mid.wav'), 120); g = load('groan.mp3', .3, 6)
    return [fade(lp(layer((bend(x[:, int(s * SR):int((s + 3.2) * SR)], lambda t, r=r: r * (1 + .25 * np.sin(t * 2.1))), 0, .9), (rate(g[:, int(s * SR * .4):int((s * .4 + 2.6) * SR)], .8), 0, .5)), 3600, 1)[:, :int(n * SR)], .05, .3) for x, s, r, n in ((a, .4, .45, 3.4), (b, .5, .5, 2.7), (a, 4, .38, 4.2), (b, 4, .42, 1.6))]
shot('star_click', .8)(lambda: [lp(layer((rate(load('Ratchet1_Crank_rr1_Mid.wav'), .6)[:, :int(.5 * SR)], 0, .7), (rate(load(f'wood_click3_vl{1 + i % 2}.wav'), .55 + .08 * i), .02, 1)), 5200)[:, :int(.7 * SR)] for i in range(3)])
@shot('star_noise', .5)
def _():
    r = load('radio.mp3'); g = load('glass1_Ds4_Slow_1_Main.wav', 6, 14); out = []
    for n in (1.6, 2.6, 3.4, 1.1):
        k = int(n * SR); gate = np.repeat((rng.random(int(n * 22) + 1) > .42) * rng.uniform(.3, 1, int(n * 22) + 1), SR // 22 + 1)[:k]; gate = signal.convolve(gate, np.hanning(300) / 150, 'same'); out.append(fade(hp(r[:, :k] * gate, 500) * .8 + peak(rate(g, .47))[:, :k] * .4, .02, .25))
    return out

# 뭉치: 무거운 발, 몸속에서 울리는 진동
shot('bear_step', .95)(lambda: [lp(layer((rate(load(f'BDrumNew_hit_v{v}_rr{r}_Sum.wav'), q), 0, 1), (rate(load(c), .55), .012, .55), (rate(pick_cut('step_dirt', i), .6), .03, .35), (rate(pick_cut('rattle', i % 3), .7), .05, .07)), 2600, 1)[:, :int(1.7 * SR)] for i, (v, r, q, c) in enumerate(((5, 1, .8, 'Cajon_hit1_f_rr1.wav'), (5, 2, .74, 'Cajon_hit1_fff_rr1.wav'), (7, 1, .7, 'Cajon_hit3_f_rr1.wav'), (3, 2, .78, 'Cajon_hit1_mp_rr1.wav')))])
loop('bear_hum', -22)(lambda: chain([eq(lp(rate(load(f'Didgeridoo1_{n}_Main.wav', 1.2, 10), r), 900), 180, 6, 1) for n, r in (('Sus2', .55), ('Sus8', .5), ('Phrase5', .52))], 2.5))
shot('bear_growl', .85)(lambda: [fade(layer((lp(rate(load('Didgeridoo1_BarkDown2_Main.wav'), .5), 1800), 0, 1), (rate(pick_cut('groan', 3)[:, :int(3 * SR)], .8), 0, .4)), .03, .6), fade(lp(rate(load('Didgeridoo1_Phrase1_Main.wav', 1, 4), .55), 1700), .1, .9), fade(layer((lp(rate(load('Didgeridoo1_Bark1_Main_rr3.wav'), .42), 1800), 0, 1), (lp(rate(load('Didgeridoo1_Sus8_Main.wav', 3, 5), .5), 900), .3, .5)), .02, 1)])

# 빙글이: 음정이 흔들리는 장난감 노래(저작권 없는 옛 노래 Pop Goes the Weasel), 태엽, 웃음
def toy_note(m):
    O = {48: 'C3', 50: 'D3', 52: 'E3', 54: 'Fs3', 56: 'Gs3', 58: 'As3', 60: 'C4', 62: 'D4', 64: 'E4'}; G = {67: 'G4', 72: 'C5', 79: 'G5', 84: 'C6'}; k = min(O, key=lambda q: abs(q - m + 12)); j = min(G, key=lambda q: abs(q - m)); return load(f'RenOrgan_4foot_Room_{O[k]}_rr1.wav', .02, 3), 2 ** ((m - 12 - k) / 12), load(f'glock_medium_{G[j]}_01.wav', 0, 3), 2 ** ((m - j) / 12)
WEASEL = [[(72, 2), (72, 1), (74, 2), (74, 1), (76, 1), (79, 1), (76, 1), (72, 2), (67, 1)], [(72, 2), (72, 1), (74, 2), (74, 1), (76, 3), (72, 2), (67, 1)], [(72, 2), (72, 1), (74, 2), (74, 1), (76, 1), (79, 1), (76, 1), (72, 3)], [(81, 3), (74, 2), (77, 1), (76, 3), (72, 4)]]
@shot('clown_tune', .7)
def _():
    out = []
    for line in WEASEL:
        t, P = 0, []
        for m, n in line:
            o, ro, g, rg = toy_note(m); off = 2 ** (rng.normal(0, .28) / 12); d = n * .235; P += [(fade(rate(o, ro * off)[:, :int((d * .92 + .08) * SR)], .012, .06), t, .5), (fade(rate(g, rg * off * 1.004)[:, :int(1.3 * SR)], .001, .6), t + rng.uniform(0, .02), .42)]; t += d * rng.uniform(.95, 1.07)
        out.append(room(bend(layer(*P), lambda s, T=t: 1 + .022 * np.sin(s * 5.3) + .016 * np.sin(s * 13.1) - .05 * max(0, s / T - .75)), .7, .3))
    return out
shot('clown_wind', .7)(lambda: [fade(hp(load(f), 180)[:, :int(n * SR)], .01, .15) for f, n in (('Ratchet1_Crank_rr1_Mid.wav', 1.3), ('Ratchet2_Crank_v1_rr1_Mid.wav', 1.3), ('Ratchet1_Crank_rr3_Mid.wav', 1.2))] + [fade(bend(hp(load('Ratchet2_Fast_rr1_Mid.wav', .3, 4), 180), lambda t: max(.12, 1 - t * .23)), .01, .4)])
@shot('clown_laugh', .75)
def _():
    L = [pick_cut('laugh', k) for k in (0, 5, 4)]
    return [fade(eq(bend(L[0], lambda t: .85 + .38 * np.sin(t * 2.4)), 1400, 5), .02, .3), fade(bend(L[1], lambda t: 1.25 - .27 * t), .02, .4), layer((bend(L[2], lambda t: .7 + .3 * t), 0, .8), (bend(L[2], lambda t: 1.1 - .2 * t), .13, .7)), fade(bend(np.concatenate([L[0][:, int(.4 * SR):int(1.3 * SR)]] * 3, 1), lambda t: .75 + .12 * np.floor(t * 1.2)), .02, .3)]
shot('clown_crack', .8)(lambda: [layer((rate(load(f'wood_click3_vl{1 + i % 2}.wav'), .8 + .1 * i), 0, 1), (rate(load(f'guiro_short{('', 2, 3)[i]}.wav'), .7), .03, .6), (rate(load('Claves1_Hit_v3_rr1_Mid.wav'), .62), .11, .5))[:, :int(.7 * SR)] for i in range(3)])

# 목화: 사람 울음이 섞인 희미한 양 울음, 끝나지 않는 숨, 목에 달린 방울
@shot('sheep_bleat', .7)
def _():
    s = hp(load('mobs_sheep.ogg'), 180); B = [clean(hp(load(f'{n}-20.wav', a, a + 2.4), 220), 1.3) for n, a in (('1-187207-A', .2), ('4-185575-A', .6), ('3-151081-A', 1), ('1-211527-A', .4))]
    wob = lambda x, r, d: bend(x, lambda t: r * (1 + d * np.sin(t * 2 * np.pi * 7.5)) * (1 - .06 * t)); out = []
    for i, (r, g) in enumerate(((.74, .22), (.52, .4), (.62, .6), (.42, .3), (.85, .9))): out.append(fade(room(lp(layer((wob(s, r, .02), 0, 1 if i < 4 else .5), (wob(B[i % 4], .62 + .05 * i, .035), .06, g)), 3800, 1)[:, :int((1.5 + .5 * (i % 3)) * SR)], .6, .8), .05, .7))
    return out
@shot('sheep_breath', .6)
def _():
    w = load('breath_walk.mp3'); m = load('breath_mask.mp3'); T = lambda x, r: eq(lp(rate(x, r), 1700, 1), 240, 8, 1.4)
    return [fade(T(w[:, int(a * SR):int((a + 2.2) * SR)], r), .5, 1.2) for a, r in ((.1, .36), (1.4, .3))] + [fade(T(m[:, int(.2 * SR):int(3.6 * SR)], .5), .6, 1.4)]
shot('sheep_bell', .6)(lambda: [fade(lp(rate(load(f'Cowbell{i}_{k}_v2_rr1_Mid.wav'), r), 3000, 1), .002, .4) for i, k, r in ((2, 'Normal', .62), (1, 'Normal', .7), (2, 'Muted', .66), (2, 'Normal', .57))])
shot('sheep_hoof', .75)(lambda: [layer((rate(load(f'LogDrum{h}_MedM_v{v}_rr1_Sum.wav'), r), 0, 1), (rate(pick_cut('step_dirt', i), .9), .01, .5))[:, :int(.5 * SR)] for i, (h, v, r) in enumerate((('Hi', 1, .7), ('Hi', 2, .62), ('Lo', 1, .8), ('Hi', 3, .66)))])

# 여럿이: 여러 목소리가 조금씩 어긋나 겹친다. 도자기와 나무가 부딪는 관절
@shot('doll_choir', .7)
def _():
    v, w, L, out = load('voices.mp3'), load('whisper.mp3'), [pick_cut('laugh', k) for k in (0, 4, 5)], []; b = clean(hp(load('4-167077-A-20.wav'), 250), 1.4); P = [load(f'BowedPsaltery_{n}_Main_LongBow_rr1.wav', .3, 6) for n in ('C4', 'Gs4', 'Fs4')]
    for k, n in enumerate((5.5, 7, 4.2)): out.append(fade(room(lp(layer(*[(rate(v[:, int((.4 * i + k) * SR):], r), .17 * i, .55) for i, r in enumerate((.72, .77, 1.02, 1.09))], (rate(w[:, int((2 + 5 * k) * SR):int((8 + 5 * k) * SR)], .9), 0, .5), (rate(w[:, int((4 + 4 * k) * SR):int((10 + 4 * k) * SR)], .7), .3, .5), (rate(L[k], .66), 1.1, .35), (rate(b, .8), .6 + k * .5, .22), *[(rate(p, 1 + .012 * i), .2 * i, .16) for i, p in enumerate(P)])[:, :int(n * SR)], 4200, 1), .7, .6), .5, 1.1))
    return out
@shot('doll_clack', .75)
def _():
    N = ['Claves1_Hit_v2_rr1_Mid.wav', 'Claves2_Hit_v1_rr1_Mid.wav', 'wood_click2_mp.wav', 'wood_click3_vl1.wav', 'LogDrumHi_MedM_v1_rr1_Sum.wav', 'Claves1_Hit_v1_rr1_Mid.wav']; out = []
    for k, n in enumerate((2, 3, 5, 8, 2, 12)): t, P = 0, []; [P.append((rate(load(N[int(rng.integers(6))]), rng.uniform(.55, 1.5))[:, :int(.4 * SR)], t := t + rng.uniform(.02, .11), rng.uniform(.4, 1))) for _ in range(n)]; out.append(hp(layer(*P), 150)[:, :int((t + .4) * SR)])
    return out
shot('doll_fall', .85)(lambda: [layer((rate(load('Cajon_hit3_f_rr1.wav'), .8), 0, 1), (rate(load('Claves2_Hit_v1_rr1_Mid.wav'), .7), .03, .7), (rate(pick_cut('drop', k), .8), .16, .6), (rate(load('wood_click3_vl2.wav'), .9), .34, .4), (rate(load('Claves1_Hit_v1_rr1_Mid.wav'), 1.1), .46, .25)) for k in (0, 2, 5)])


# ── 감지와 추격: 발견하는 순간의 소리, 추격과 수색의 바탕 ──
BEAT = .45  # 추격 북의 한 박(초). director.js의 BEAT와 같아야 한다
def put(o, x, at, g=1):  # 끝을 넘친 소리는 처음으로 돌아가 이어진다
    n = o.shape[1]; i = int(at * SR); idx = (i + np.arange(x.shape[1])) % n; np.add.at(o[0], idx, peak(x)[0] * g)
def drum(v, r, q): return lp(rate(load(f'BDrumNew_hit_v{v}_rr{r}_Sum.wav'), q), 900, 1)[:, :int(1.6 * SR)]
@loop('hunt_low', -20)
def _():  # 달리는 심장처럼 두 번씩 치는 큰북과 낮은 관악기
    n = 48; o = np.zeros((1, int(n * BEAT * SR))); D = [drum(7, 1, .62), drum(7, 2, .66), drum(5, 1, .7), drum(5, 2, .6)]; g = lp(rate(load('Didgeridoo1_Sus8_Main.wav', 1.5, 11), .5), 420, 1); s = lp(rate(pick_cut('slam', 1), .55), 700, 1)
    for i in range(n):
        if i % 2 == 0: put(o, D[(i // 2) % 2], i * BEAT, .9 if i % 8 == 0 else .7); put(o, D[2 + (i // 2) % 2], (i + .42) * BEAT, .42)
        elif i % 8 in (5, 7): put(o, D[3], i * BEAT, .5); put(o, D[2], (i + .5) * BEAT, .3)
    for k in (0, 16, 32): put(o, fade(g[:, int(k * .1 * SR):], 1.2, 3)[:, :int(9.5 * SR)], k * BEAT, .5)
    for k in (15, 47): put(o, s, k * BEAT, .45)
    return o
@loop('hunt_high', -23)
def _():  # 어긋난 음으로 떨리는 활 소리와 긁히는 쇠
    n = 48; o = np.zeros((1, int(n * BEAT * SR))); P = [load(f'BowedPsaltery_{k}_Main_LongBow_rr1.wav', .4, 6.6) for k in ('C4', 'Fs4', 'Gs4', 'D4', 'C5')]; q = hp(load('squeak.mp3'), 500); t = np.arange(int(6 * SR)) / SR
    for i, (k, r, g) in enumerate(((0, .75, .7), (1, .76, .6), (2, 1.02, .5), (3, .74, .7), (4, .98, .45), (1, 1.03, .5), (2, .76, .6), (0, 1.5, .3))):
        x = rate(P[k], r)[:, :int(5.4 * SR)]; m = x.shape[1]; trem = .55 + .45 * np.abs(np.sin(np.pi * np.arange(m) / SR / (BEAT / 2))); put(o, fade(x * trem, .9, 1.6), i * 6 * BEAT, g)
    for i in range(3): put(o, fade(rate(q[:, int((2 + i * 4) * SR):int((3.4 + i * 4) * SR)], .5), .5, 1), (12 + i * 14) * BEAT, .22)
    return hp(room(o, .75, .6)[:, :o.shape[1]], 160)
@loop('hunt_seek', -27)
def _():  # 찾아다니는 동안: 드문드문한 북 하나와 숨 같은 낮은 울림
    o = np.zeros((1, int(26 * SR))); g = [lp(rate(load(f'Didgeridoo1_{k}_Main.wav', 1.2, 9), r), 380, 1) for k, r in (('Sus2', .42), ('Sus8', .4))]; w = load('glass1_Ds4_Slow_1_Main.wav', 3, 13)
    for i, a in enumerate((0, 8.7, 17.2)): put(o, fade(g[i % 2][:, :int(10 * SR)], 3, 4), a, .8)
    for i, a in enumerate((2.1, 6.6, 12.4, 15.9, 21.8)): put(o, drum(3 if i % 2 else 5, 1 + i % 2, .55), a, .5); 
    for a, r in ((4, .5), (18, .47)): put(o, fade(lp(rate(w, r), 1800, 1)[:, :int(7 * SR)], 2.5, 3), a, .3)
    return o
# 발견음: 래빗, 스타페이스, 뭉치, 빙글이, 목화, 여럿이 순서 (hunters.js의 SPOT)
@shot('spotted', .85)
def _():
    H = lambda i, r=1: rate(pick_cut('rabbit_breath', i), r); whoosh = lambda x: fade(x[:, ::-1], .02, .02)
    P = [load(f'BowedPsaltery_{n}_Main_LongBow_rr1.wav', .3, 5) for n in ('C4', 'Fs4', 'C5')]
    return [
        fade(layer((whoosh(H(1, 1.3))[:, -int(1 * SR):], 0, .8), (rate(pick_cut('squeak', 6), 1.5), .72, .6), (helmet(rate(pick_cut('laugh', 5)[:, :int(1.2 * SR)], 1.5)), .8, .5), (rate(pick_cut('rabbit_cloth', 2), 1.7), .75, .8)), .01, .5)[:, :int(2.4 * SR)],
        fade(layer((bend(pick_cut('star_turn', 1), lambda t: .8 + 1.3 * t), 0, .9), (pick_cut('star_noise', 3), .2, .6), *[(pick_cut('star_click', i % 3), .1 + i * (.17 - i * .014), .7) for i in range(7)], (rate(load('glass4_D5_Fast_1_Main.wav', 0, 3), .75), .95, .8)), .01, .8)[:, :int(3 * SR)],
        fade(layer((pick_cut('bear_growl', 0), 0, 1), (rate(load('Didgeridoo1_BarkDown2_Main.wav'), .72), .1, .7), (drum(7, 1, .55), .05, .9), (rate(pick_cut('rattle', 1), .6), .3, .3)), .02, .9)[:, :int(3.4 * SR)],
        fade(layer((pick_cut('clown_wind', 0), 0, .6), *[(pick_cut('clown_crack', i % 3), .3 + i * .13, .7) for i in range(4)], (bend(load('Main_SirenWhistle-005.wav'), lambda t: 1.1)[:, :int(1.6 * SR)], .55, .45), (pick_cut('clown_laugh', 2), .85, .9)), .01, .5)[:, :int(2.7 * SR)],
        fade(layer((bend(pick_cut('sheep_bleat', 2), lambda t: .75 + .3 * t), .25, 1), (rate(pick_cut('sheep_bell', 0), 1.05), 0, .7), (rate(pick_cut('sheep_bell', 3), .8), .16, .6), (whoosh(pick_cut('sheep_breath', 2))[:, -int(1 * SR):], 0, .5)), .01, .8)[:, :int(3 * SR)],
        fade(layer((pick_cut('doll_clack', 3), 0, 1), (pick_cut('doll_clack', 5), .35, .8), *[(fade(p, .3, .8)[:, :int(2 * SR)], .1, .3) for p in P], (whoosh(rate(pick_cut('doll_choir', 2)[:, :int(2 * SR)], 1.2)), 0, .7)), .01, .3)[:, :int(2.3 * SR)]]
# 추격음: 몸에서 쉬지 않고 나는 소리. 몬스터마다 다르다
def rolling(sec, parts):
    o = np.zeros((1, int(sec * SR))); [put(o, x, a, g) for x, a, g in parts]; return o
@loop('run_rabbit', -21)
def _(): return rolling(8.4, [(rate(pick_cut('rabbit_breath', 1), 1.25), i * .7 + rng.uniform(0, .05), .9) for i in range(12)] + [(rate(pick_cut('rabbit_cloth', i % 6), 1.9), i * .35, .5) for i in range(24)])
@loop('run_star', -22)
def _(): return rolling(9.6, [(pick_cut('star_click', i % 3), i * .3 + rng.uniform(-.05, .05), rng.uniform(.4, .9)) for i in range(32)] + [(pick_cut('star_noise', i % 3), i * 2.4, .4) for i in range(4)] + [(rate(pick_cut('star_voice', i % 3), 1.35), i * 3.2, .8) for i in range(3)])
@loop('run_bear', -20)
def _(): return rolling(10, [(rate(lp(load('Didgeridoo1_Bark1_Main_rr3.wav'), 1500), .5 + .04 * (i % 3)), i * 1.25, 1) for i in range(8)] + [(rate(pick_cut('bear_growl', 1), 1.15), i * 5, .7) for i in range(2)] + [(rate(pick_cut('rattle', 4), .7), .6 + i * 1.25, .2) for i in range(8)])
@loop('run_clown', -21)
def _(): return rolling(9, [(rate(hp(load('Ratchet2_Fast_rr1_Mid.wav', .3, 3.3), 180), 1.1), i * 3, .5) for i in range(3)] + [(bend(pick_cut('clown_tune', i % 4), lambda t: 1.65 + .3 * np.sin(t * 4)), i * 2.25, .8) for i in range(4)] + [(rate(pick_cut('clown_laugh', 2), 1.15), 5, .5)])
@loop('run_sheep', -21)
def _(): return rolling(10.5, [(rate(pick_cut('sheep_bell', i % 4), rng.uniform(.95, 1.1)), i * .52, .5) for i in range(20)] + [(rate(pick_cut('sheep_bleat', k), r), a, .9) for k, r, a in ((4, .9, .3), (1, 1.2, 4), (2, 1.1, 7.2))] + [(rate(pick_cut('sheep_breath', 0), 1.7), i * 3.5, .6) for i in range(3)])
@loop('run_doll', -21)
def _(): return rolling(9.8, [(rate(pick_cut('doll_clack', int(rng.integers(6))), rng.uniform(.9, 1.3)), i * .27, rng.uniform(.4, .9)) for i in range(36)] + [(rate(pick_cut('doll_choir', i % 3), 1.18), i * 3.2, .8) for i in range(3)])
# 빈 깡통이 바닥에 떨어져 구른다
shot('can', .85)(lambda: [fade(layer((rate(load(f'Cowbell{1 + k % 2}_Muted_v2_rr1_Mid.wav'), 1.5 + .2 * k), 0, 1), (rate(pick_cut('drop', k), 1.2), 0, .4), *[(rate(load('Cowbell1_Muted_v2_rr1_Mid.wav'), 1.7 + .1 * j), a, g) for j, (a, g) in enumerate(((.21, .6), (.36, .42), (.46, .3), (.53, .2)))], (rate(pick_cut('rattle', 4), 1.6), .5, .15)), .002, .3) for k in range(3)])

# ── 점프스케어: 몬스터마다 한 벌. 0번 = 붙잡힐 때(길다), 1번 = 스쳐 갈 때(짧다) ──
# 앞의 PRE초는 거꾸로 빨려 드는 숨이고, 정확히 PRE초에 모든 층이 한꺼번에 부딪친다. play/scare.js의 PRE와 같아야 한다
# 층: 가슴을 치는 저음(40~120Hz) + 휴대폰 스피커에서도 들리는 몸통(200~500Hz) + 찢어지는 비명(1~3kHz) + 긁히는 쇠(3kHz 위) + 어긋난 현의 잔향
PRE = .3
def sat(x, d=3): return np.tanh(peak(x, 1) * d) / np.tanh(d)  # 녹음을 세게 눌러 거칠게 만든다
def wide(sec, *parts):  # (소리, 시작 초, 크기, 좌우 -1~1). 좌우는 크기와 아주 짧은 시간 차이로 벌린다
    o = np.zeros((2, int(sec * SR)))
    for x, a, g, pan in parts:
        x = peak(np.asarray(x).mean(0, keepdims=True), 1)[0] * g; lag = int(abs(pan) * .0006 * SR)
        for ch in (0, 1):
            far = (pan > 0) == (ch == 0) and pan != 0; i = int(a * SR) + (lag if far else 0); v = x * np.cos((pan * (1 if ch else -1) * -1 + 1) * np.pi / 4) * 1.414; j = max(0, -i); i = max(0, i); n = min(len(v) - j, o.shape[1] - i)
            if n > 0: o[ch, i:i + n] += v[j:j + n]
    return o
def suck(x, n=PRE): y = fade(x[:, ::-1], .005, .001)[:, -int(n * SR):]; k = np.linspace(0, 1, y.shape[1]) ** 2.2; return y * k
def sub(q=.4, v=7): d = rate(load(f'BDrumNew_hit_v{v}_rr1_Sum.wav'), 1); m = lp(bend(d, lambda t: q * (1.5 - .75 * min(1, t * 1.6))), 140); return m[:, :int(2.4 * SR)]
def body(q=.8): return eq(lp(rate(load('BDrumNew_hit_v7_rr2_Sum.wav'), q), 1100), 260, 8, .9)[:, :int(1.2 * SR)]
def crack(n=.7): return fade(hp(load('thunder.mp3', .05, .05 + n), 900), .001, n * .7)
def scream(f, a, b, r, d=4, tone=1500): return hp(eq(eq(sat(bend(clean(hp(load(f, a, b), 200), 1.3), r), d), tone, 7, 1.1), 420, 4, 1), 160)
def cluster(ks, r, n=2.6, trem=0):  # 어긋난 현 여러 개
    o = np.zeros((1, int(n * SR)))
    for i, k in enumerate(ks): x = rate(load(f'BowedPsaltery_{k}_Main_LongBow_rr1.wav', .35, 6.6), r * (1 + .013 * i))[:, :o.shape[1]]; o[:, :x.shape[1]] += x
    return fade(sat(o, 2.2) * (1 - trem * (.5 + .5 * np.sin(np.arange(o.shape[1]) / SR * 2 * np.pi * 11))), .006, n * .7)
def tail(x, t=2.2): return room(x, .5, t)
CRY = ['1-187207-A-20.wav', '1-211527-A-20.wav', '2-66637-A-20.wav', '3-151081-A-20.wav', '3-152007-A-20.wav', '4-167077-A-20.wav', '4-185575-A-20.wav']
def hit(p, q=.4, low=1, metal=0, m=.55):  # 여섯 벌이 함께 쓰는 충격의 뼈대. q와 쇳소리가 저마다 다르다
    return [(sub(q), p, 1.0 * low, 0), (body(.7 + q * .3), p, .85, 0), (crack(), p, .5, .15), (rate(pick_cut('slam', 1), .8), p, .6, -.2), (rate(pick_cut('clang', metal), .55 + q * .4), p, m, .5), (rate(pick_cut('clang', metal), .5 + q * .4), p + .012, m * .8, -.6)]
def both(f, full, short): return [finish(f(full, 0), full), finish(f(short, 1), short)]
def finish(x, n):
    d = np.stack([tail(x[c:c + 1], 1.8 + .2 * c)[0, :x.shape[1]] for c in (0, 1)]); y = x + d * .32; m = int(.012 * SR); k = np.ones(y.shape[1]); i = int(PRE * SR); k[i - m:i] = np.linspace(1, .02, m); y = y * k  # 부딪치기 직전 0.01초는 완전히 비운다
    a, b = y[:, :i], y[:, i:]; b = level(b, -12.5); a = peak(a, .3); return fade(np.concatenate([a, b], 1), .02, n * .3)

@shot('scare_rabbit', .96)
def _():  # 탈 속에서 터지는 웃음이 비명으로 늘어난다. 이가 갈린다
    def f(n, s):
        lau = pick_cut('laugh', 5); teeth = hp(load('Guiro_Fast_rr1_Mid.wav'), 700); P = hit(PRE, .42, 1, 0, .4) + [(suck(rate(pick_cut('rabbit_breath', 1), 1.3)), 0, .8, 0), (scream(CRY[3], .9, 3.4, lambda t: 1.35 - .5 * min(1, t * .7), 5, 1700), PRE, .85, .1), (helmet(bend(lau, lambda t: 1.75 - .75 * t)), PRE, .8, -.35), (bend(lau, lambda t: 2.1 - .9 * t), PRE + .03, .45, .4), (cluster(('C5', 'Gs4', 'Fs4'), 1.02, 1.8, .5), PRE, .4, 0)]
        P += [(rate(teeth, 1.3 + .1 * i), PRE + .35 + i * .13, .4, (-1) ** i * .5) for i in range(3 if s else 11)] + ([] if s else [(helmet(bend(pick_cut('laugh', 0), lambda t: .8 - .16 * t)), PRE + 1.1, .7, 0), (rate(pick_cut('squeak', 6), .6), PRE + .9, .35, .6)]); return wide(n, *P)
    return both(f, 4.6, 2.9)
@shot('scare_star', .96)
def _():  # 목뼈가 돌아가는 소리가 쌓이다가 가면이 울린다. 여러 아이가 한 박에 숨을 들이켠다
    def f(n, s):
        gl = load('glass4_D5_Fast_1_Main.wav', 0, 3); P = hit(PRE, .5, .9, 2, .75) + [(suck(pick_cut('star_noise', 1)), 0, .8, 0), *[(scream(CRY[i], .5 + i * .2, 3.2, lambda t, r=r: r * (1 - .1 * t), 2.5, 900 + 500 * i), PRE + .008 * i, .42, p) for i, (r, p) in enumerate(((.92, -.7), (1.03, .6), (.71, 0), (1.21, .2)))], (rate(gl, .98), PRE, .6, -.4), (rate(gl, 1.04), PRE, .5, .5), (cluster(('C4', 'Fs4', 'C5'), 1.5, 2.2), PRE, .45, 0), (rate(pick_cut('squeak', 1), 1.6), PRE, .5, .3)]
        P += [(rate(pick_cut('star_click', i % 3), .7 + i * .07), PRE + .3 + .09 * i + .006 * i * i, .55, (-1) ** i * .4) for i in range(4 if s else 12)] + ([] if s else [(rate(pick_cut('star_voice', 1), .8), PRE + .9, .8, 0), (rate(pick_cut('groan', 1), 1.6), PRE + .4, .4, -.5)]); return wide(n, *P)
    return both(f, 4.8, 3)
@shot('scare_bear', .96)
def _():  # 몸무게가 통째로 내려앉는다. 낮은 포효 속에 작은 울음이 하나 있다
    def f(n, s):
        bark = load('Didgeridoo1_BarkDown2_Main.wav'); P = hit(PRE, .3, 1.3, 1, .35) + [(suck(rate(pick_cut('bear_growl', 1), 1.2)), 0, .9, 0), (sat(rate(pick_cut('bear_growl', 0), .82), 4), PRE, 1, -.15), (sat(rate(bark, .52), 5), PRE, .95, .15), (sat(rate(pick_cut('groan', 1), 1.35), 3)[:, :int(2.5 * SR)], PRE + .02, .5, 0), (rate(crack(.9), .5), PRE, .5, 0), (sub(.32), PRE + .34, .8, 0), (scream(CRY[6], .6, 3, lambda t: 1.15 - .1 * t, 2, 1300), PRE + (.25 if s else .7), .28, .5)]
        P += [(rate(pick_cut('rattle', i % 2), .7), PRE + .2 + .4 * i, .25, (-1) ** i * .8) for i in range(2 if s else 4)] + ([] if s else [(sat(rate(pick_cut('bear_growl', 2), .7), 3), PRE + 1.4, .8, 0), (rate(pick_cut('rabbit_cloth', 3), .5), PRE + 1, .5, .4)]); return wide(n, *P)
    return both(f, 5, 3.2)
FLIP = [0, .17, .26, .52, .6, .93, 1.02, 1.12, 1.5]  # 광대의 표정이 바뀌는 순간. monsters/clown.js의 FLIP과 같다
@shot('scare_clown', .96)
def _():  # 웃음을 토막 내, 표정이 바뀔 때마다 높이가 달라진다. 태엽이 한꺼번에 풀린다
    def f(n, s):
        L = [pick_cut('laugh', k) for k in (0, 4, 5, 6)]; o, ro, g, rg = toy_note(76); P = hit(PRE, .46, .9, 0, .6) + [(suck(load('Main_SirenWhistle-005.wav')), 0, .7, 0), (hp(load('Ratchet2_Fast_rr1_Mid.wav', .3, 2.2), 200), PRE, .5, .5), (cluster(('C4', 'D4', 'Fs4'), 2, 1.4, .8), PRE, .35, -.3), (scream(CRY[2], .4, 2.8, lambda t: 1.6 + .3 * np.sin(t * 19) - .3 * t, 5, 2000), PRE, .6, 0)]
        for i, t in enumerate(FLIP[:4] if s else FLIP): d = (FLIP + [2.1])[i + 1] - t; x = L[i % 4]; k = int((.1 + .13 * (i % 3)) * SR); P += [(fade(sat(rate(x[:, k:], (1.8, .62, 1.35, .8, 2.2, .5, 1.6, 1.1, .7)[i]), 2.5)[:, :int((d + .03) * SR)], .003, .02), PRE + t, .95, (-1) ** i * .45), (rate(pick_cut('clown_crack', i % 3), 1.1), PRE + t, .7, (-1) ** i * -.5)]
        P += [] if s else [(bend(rate(o, ro), lambda t: 1 - .35 * t), PRE + 1.5, .5, .3), (bend(rate(g, rg), lambda t: 1 - .35 * t), PRE + 1.5, .4, -.3), (bend(L[2], lambda t: .8 - .18 * t), PRE + 1.9, .7, 0)]; return wide(n, *P)
    return both(f, 4.6, 2.8)
@shot('scare_sheep', .96)
def _():  # 양의 울음이 사람의 비명으로 바뀐다. 목이 풀려나는 젖은 소리와 방울
    def f(n, s):
        b = load('mobs_sheep.ogg'); shake = lambda r, d: (lambda t: r * (1 + d * np.sin(t * 2 * np.pi * 9)) * (1 - .12 * t)); P = hit(PRE, .4, 1, 2, .4) + [(suck(rate(pick_cut('sheep_breath', 2), 1.5)), 0, 1, 0), (sat(bend(b, shake(1.15, .06)), 5), PRE, .8, -.2), (sat(bend(b, shake(.6, .05)), 5), PRE + .01, .9, .25), (scream(CRY[1], .5, 4, shake(.86, .09), 6, 1250), PRE + .05, .95, 0), (scream(CRY[4], .5, 4, shake(1.4, .07), 3, 2300), PRE + .12, .4, .6), (cluster(('D4', 'Gs4'), .72, 2.4, .3), PRE, .4, 0)]
        P += [(rate(pick_cut('sheep_bell', i % 4), 1.1 + .06 * i), PRE + .05 + .11 * i, .45, (-1) ** i * .7) for i in range(4 if s else 10)] + ([] if s else [(sat(bend(b, shake(.42, .04)), 4), PRE + 1.3, .8, 0)]); return wide(n, *P)
    return both(f, 4.8, 3)
@shot('scare_doll', .96)
def _():  # 관절 수십 개가 동시에 움직이고, 세 목소리가 서로 다른 말을 외친다
    def f(n, s):
        v = load('voices.mp3'); w = hp(load('whisper.mp3'), 900); P = hit(PRE, .56, .8, 1, .45) + [(suck(rate(pick_cut('doll_choir', 2)[:, :int(2 * SR)], 1.4)), 0, .9, 0), *[(sat(rate(v[:, int((1 + 2.1 * i) * SR):int((4.5 + 2.1 * i) * SR)], r), 6), PRE + .01 * i, .7, p) for i, (r, p) in enumerate(((1.45, -.9), (.66, .9), (1.05, 0)))], (sat(w[:, int(2 * SR):int(5 * SR)], 4), PRE, .5, .7), (sat(rate(w[:, int(6 * SR):int(9 * SR)], .8), 4), PRE, .5, -.7), (scream(CRY[5], .3, 2.6, lambda t: 1.25 - .2 * t, 3, 1800), PRE + .03, .5, 0), (cluster(('C4', 'Gs4', 'D4', 'C5'), 1.26, 2.2), PRE, .4, 0)]
        P += [(rate(pick_cut('doll_clack', int(rng.integers(6))), rng.uniform(.7, 1.6)), PRE + a, rng.uniform(.35, .8), rng.uniform(-1, 1)) for a in np.cumsum(rng.uniform(.03, .13, 9 if s else 24))] + ([] if s else [(pick_cut('doll_fall', 0), PRE + 1.6, .8, -.4), (rate(pick_cut('doll_choir', 0), .75), PRE + 1.2, .6, 0)]); return wide(n, *P)
    return both(f, 4.7, 2.9)
# 놀란 뒤에 남는 소리. 처음 여섯 조각은 몬스터 순서: 멀어지는 웃음, 되돌아가는 목, 바닥을 끄는 몸, 덜 풀린 태엽, 방울, 굴러가는 부품
@shot('after', .7)
def _(): return [fade(x, .15, .9) for x in (
    tail(helmet(bend(pick_cut('laugh', 3), lambda t: .62 - .05 * t))), tail(rate(pick_cut('star_turn', 0), .7)), tail(layer((lp(rate(pick_cut('rabbit_cloth', 1), .45), 900), 0, 1), (rate(pick_cut('bear_growl', 1), .75), .8, .7))), tail(bend(pick_cut('clown_tune', 0), lambda t: .8 - .17 * t)), tail(layer((rate(pick_cut('sheep_bell', 3), .7), 0, .7), (rate(pick_cut('sheep_breath', 1), .9), .5, .8))), tail(layer(*[(rate(pick_cut('doll_clack', i), .8 + .1 * i), t, .8 - .1 * i) for i, t in enumerate((0, .5, .8, 1.02, 1.17))])),
    lp(rate(load('breath_fear.mp3', .2, 2.6), .55), 1500), tail(hp(rate(load('Guiro_Slow_rr2_Mid.wav'), .55), 200)), tail(lp(rate(load('voices.mp3', 3, 6), .5), 900)), tail(rate(pick_cut('squeak', 7), .5)))]
@loop('scar', -31)
def _():  # 귀가 먹먹한 채 남는 높은 울림과 아주 낮은 떨림
    a = [load(f'glass1_Ds4_Slow_1_Main.wav', 2, 14), load('BowedPsaltery_C5_Main_LongBow_rr1.wav', .6, 6.2)]; g = lp(rate(load('Didgeridoo1_Sus2_Main.wav', 1.2, 9), .36), 300, 1); o = np.zeros((1, int(20 * SR)))
    for i, t in enumerate((0, 6.6, 13.2)): put(o, fade(rate(a[0], 1.49 + .02 * i)[:, :int(8 * SR)], 2.4, 3), t, .5); put(o, fade(rate(a[1], 1.98 + .03 * i)[:, :int(2.7 * SR)], 1, 1.5), t + 2.2, .12); put(o, fade(g[:, :int(9 * SR)], 3, 4), t + 1, .8)
    return o

# ── 정상일 때의 공원 (js/audio/gala.js) ── 저작권이 없는 옛 노래를 실제 오르간과 글로켄슈필 녹음으로 한 음씩 이어 붙였다
def organ(m):  # C3..E4 녹음에서 가장 가까운 음을 골라 높이를 맞춘다. 4피트 관이라 적힌 음보다 한 옥타브 높게 울린다
    O = {48: 'C3', 50: 'D3', 52: 'E3', 54: 'Fs3', 56: 'Gs3', 58: 'As3', 60: 'C4', 62: 'D4', 64: 'E4'}; k = min(O, key=lambda q: abs(q - m + 12)); return load(f'RenOrgan_4foot_Room_{O[k]}_rr1.wav', .02, 3.4), 2 ** ((m - 12 - k) / 12)
def ring(m): G = {67: 'G4', 72: 'C5', 79: 'G5', 84: 'C6'}; j = min(G, key=lambda q: abs(q - m)); return load(f'glock_medium_{G[j]}_01.wav', 0, 3), 2 ** ((m - j) / 12)
CHORD = {'C': (48, 64, 67), 'F': (53, 65, 69), 'G': (55, 62, 65), 'A': (57, 64, 72), 'D': (50, 66, 69), 'E': (52, 64, 71), 'M': (45, 60, 64)}
def band(tune, chords, beat, bar=3, lead='organ', bells=.3, bass=.34, swing=0):  # 선율 + 쿵짝짝 반주. 끝의 울림은 처음으로 이어 붙인다
    P, t, total = [], 0, len(chords) * bar * beat; cut = lambda x, d, a=.012, b=.06: fade(x[:, :max(int((a + b + .02) * SR), int(d * SR))], a, b)
    for m, n in tune:
        d = n * beat
        if m:
            o, ro = organ(m); g, rg = ring(m); off = 2 ** (rng.normal(0, .05) / 12)
            if lead == 'organ': P += [(cut(rate(o, ro * off), d * .94), t, .5), (cut(rate(g, rg), 1.4, .001, .7), t, bells)]
            else: P += [(cut(rate(g, rg * off), 2.6, .001, 1.3), t + rng.uniform(0, .012), .62)]
        t += d
    for i, c in enumerate(chords):
        lo, a, b = CHORD[c]
        for k in range(bar):
            at = (i * bar + k) * beat
            for m in ([lo] if k == 0 else [a, b] if bar == 3 or k % 2 else [lo + 7]):
                if lead == 'organ': o, ro = organ(m); P.append((lp(cut(rate(o, ro), beat * (.7 if k == 0 else .38)), 2600), at, bass if k == 0 else bass * .5))
                else: g, rg = ring(m + 12); P.append((cut(rate(g, rg), 1.2, .001, .6), at, .2))
    x = room(layer(*P), .6, .24); n = int(total * SR); out = x[:, :n].copy()
    r = x[:, n:n * 2]; out[:, :r.shape[1]] += r; return out
DAISY = [(79, 3), (76, 3), (72, 3), (67, 3), (69, 1), (71, 1), (72, 1), (69, 2), (72, 1), (67, 6), (74, 3), (79, 3), (76, 3), (72, 3), (69, 1), (71, 1), (72, 1), (74, 2), (76, 1), (74, 5), (76, 1), (77, 1), (76, 1), (74, 1), (79, 2), (76, 1), (74, 1), (72, 4), (74, 1), (76, 2), (72, 1), (69, 2), (72, 1), (69, 1), (67, 4), (67, 1), (72, 2), (76, 1), (74, 2), (67, 1), (72, 2), (76, 1), (74, 1), (76, 1), (77, 1), (79, 1), (76, 1), (72, 1), (74, 2), (67, 1), (72, 6)]
loop('gala_plaza', -25)(lambda: band(DAISY, 'CCCCFFCCGGCMDDGGGCCCMFCCCGCGCGCC', .34))
def _():  # 작은 별을 왈츠로. 회전목마가 한 바퀴 도는 동안 한 번 돈다
    A = [72, 72, 79, 79, 81, 81, 79, 0, 77, 77, 76, 76, 74, 74, 72, 0]; B = [79, 79, 77, 77, 76, 76, 74, 0] * 2; S = A + B + A; T = []
    for a in S: T += [(a, 2), (a + 4 if a in (72, 77, 79) else a - 5 if a else 79, 1)]
    return band(T, 'CCCCFFCCFFCCGGCC' + 'CCFFCCGG' * 2 + 'CCCCFFCCFFCCGGCC', .27, bells=.42)
loop('gala_ride', -24)(_)
RAG = [(74, 1), (75, 1), (76, 1), (84, 2), (76, 1), (84, 2), (76, 1), (84, 7), (84, 1), (86, 1), (87, 1), (88, 1), (84, 1), (86, 1), (88, 2), (83, 1), (86, 2), (84, 6)]
loop('gala_arcade', -25)(lambda: band((RAG[2:-1] + [(84, 5), (74, 1), (75, 1)]) * 2, 'CCFCCGCC' * 2, .14, bar=4, bells=.5))
BLUE = [(0, 2), (72, 1), (72, 1), (76, 1), (79, 1), (79, 2), (91, 1), (91, 2), (88, 1), (88, 2), (72, 1), (72, 1), (76, 1), (79, 1), (79, 2), (91, 1), (91, 2), (89, 1), (89, 2), (71, 1), (71, 1), (74, 1), (81, 1), (81, 2), (93, 1), (93, 2), (89, 1), (89, 2), (71, 1), (71, 1), (74, 1), (81, 1), (81, 2), (93, 1), (93, 2), (88, 1), (88, 3)]
loop('gala_wheel', -27)(lambda: band(BLUE, 'CCCCCCGGGGGGGGCCCC'[:18], .42, lead='box'))
@loop('gala_crowd', -30)
def _():  # 여럿이 웅성거리는 소리: 같은 녹음을 앞뒤로 뒤집고 어긋나게 겹쳐 아무 말도 알아들을 수 없다
    v = load('voices.mp3'); w = load('whisper.mp3'); n = int(24 * SR); o = np.zeros((1, n))
    for i in range(34):
        x = rate(v, rng.uniform(.82, 1.35)); x = x[:, ::-1] if i % 2 else x; L = int(rng.uniform(1.6, 4) * SR); a = int(rng.integers(0, max(1, x.shape[1] - L))); x = fade(x[:, a:a + L], .4, .6); at = int(rng.integers(0, n)); idx = (at + np.arange(x.shape[1])) % n; o[0, idx] += peak(x)[0] * rng.uniform(.3, 1)
    for i in range(7):
        x = rate(pick_cut('laugh', i % 7), rng.uniform(1.05, 1.4)); at = int(rng.integers(0, n)); idx = (at + np.arange(x.shape[1])) % n; o[0, idx] += peak(x)[0] * rng.uniform(.15, .4)
    return room(lp(hp(o, 220), 3800), .7, .3)[:, :n]
@shot('chime', .6)
def _():  # 안내 방송의 종소리: 올바른 순서, 뒤집힌 순서, 아주 느린 것
    def f(N, gap, r=1): return room(layer(*[(rate(ring(m)[0], ring(m)[1] * r), i * gap, .7) for i, m in enumerate(N)]), .7, .35)
    return [f((72, 76, 79, 84), .42), f((84, 79, 76, 71), .5, .97), f((72, 76, 78), .95, .62)]
shot('camera', .7)(lambda: [layer((rate(pick_cut('switch', 1), 1.7), 0, .8), (rate(pick_cut('switch', 0), 2.1), .09, .7), (hp(rate(pick_cut('ratchet', 4)[:, :int(.4 * SR)], 1.9), 600), .2, .25))])


# ── 다가오는 몬스터: 저마다의 발소리(tread_*), 발견음(alarm_*), 추격의 시작과 끝, 문 (js/audio/prowl.js) ──
# 발소리는 앞쪽 조각이 디딤, 뒤쪽 조각이 곁들이는 소리다. 나눈 자리는 prowl.js의 GAIT와 같아야 한다
def clip(x, n, a=.002, b=None): return fade(x[:, :int(n * SR)], a, min(n * .5, b or n * .4))
def drop0(x, f=.12):  # 소리가 터지는 순간이 조각의 맨 앞에 오게 앞의 빈 곳을 자른다
    e = np.abs(x).max(0); i = int(np.argmax(e > e.max() * f)); return x[:, max(0, i - int(.003 * SR)):]
def st(kind, i, r=1.): return rate(drop0(pick_cut('step_' + kind, i)), r)
def kick(v, r, q, hz=700): return lp(rate(drop0(load(f'BDrumNew_hit_v{v}_rr{r}_Sum.wav')), q), hz, 1)
def heard(x, k=1.3, a=140, b=700): return layer((x, 0, 1), (hp(lp(sat(x, 5), b), a), 0, k))  # 작은 휴대폰 스피커에서도 들리게, 저음을 눌러 생긴 중간 소리를 더한다
def wood(n, r): return rate(drop0(load(n)), r)
RUB = lambda i, r: rate(load(f'Cabasa1_Rub_v{1 + i % 2}_rr{1 + i // 2 % 2}_Mid.wav'), r)

@shot('tread_rabbit', .85)
def _():  # 0~6 젖은 털발이 무겁게 얹히는 소리, 7~10 발을 끌거나 발톱으로 바닥을 긁는 소리
    out = []
    for i in range(7): out.append(clip(layer((heard(kick((3, 5, 2, 5, 3, 7, 2)[i], 1 + i % 2, (.95, .82, 1.05, .9, .78, .7, 1)[i], 520), .9), 0, .8), (lp(st('puddle', i, .5 + .03 * i), 2400), .004 + .006 * (i % 3), .8), (lp(st('dirt', (i * 3) % 7, .55), 2800), .03, .5), (lp(rate(pick_cut('rabbit_cloth', i % 6), 1.6), 1700), .05, .28)), (.52, .62, .48, .7, .56, .75, .5)[i]))
    G = [load('Guiro_Slow_rr2_Mid.wav'), load('guiro_long.wav'), load('guiro_long2.wav'), load('Guiro_Med_rr1_Mid.wav')]
    for i in range(4): n = (.9, 1.25, .75, 1.5)[i]; out.append(fade(layer((lp(clip(rate(G[i], .42 + .05 * i), n), 2600), 0, .5), (lp(clip(rate(pick_cut('step_dirt', i), .28), n), 1500), .02, .9), (lp(clip(RUB(i, .3), n), 1400), .04, .6)), .05, n * .4))
    return out
@shot('tread_star', .85)
def _():  # 0~4 굽 있는 구두가 똑같은 무게로 놓이는 소리, 5~8 가까이에서만 들리는 쇠의 울림
    out = [clip(layer((kick(2, 1 + i % 2, 1.25, 900), 0, .3), (heard(st('heavy', i, .9), 1.5, 180, 1100), 0, 1), (hp(st('floor', i, .82), 300), .055 + .004 * i, .5)), .5) for i in range(5)]
    B = [('Cowbell1_Normal_v2_rr1_Mid.wav', .31), ('glock_soft_G4_01.wav', .37), ('Cowbell2_Normal_v2_rr1_Mid.wav', .27), ('glock_soft_C5_02.wav', .33)]
    for i, (n, r) in enumerate(B): a = drop0(load(n)); out.append(fade(room(layer((lp(rate(a, r), 5200), 0, .8), (lp(rate(a, r * 1.063), 5200), .01, .55), (rate(pick_cut('clang', 2 + i % 3), .9), 0, .1)), .7, .7)[:, :int(1.8 * SR)], .02, 1.2))
    return out
@shot('tread_bear', .95)
def _():  # 0~5 몸무게가 내려앉고 바닥이 따라 울리는 소리, 6~8 솜과 가죽이 눌리는 소리
    out = []
    for i in range(6): out.append(clip(lp(layer((heard(kick((7, 5, 7, 5, 7, 5)[i], 1 + i % 2, (.62, .7, .55, .66, .58, .74)[i], 420), 1.6, 110, 520), 0, 1), (wood(('Cajon_hit1_fff_rr1.wav', 'Cajon_hit3_f_rr1.wav', 'Cajon_hit1_f_rr1.wav')[i % 3], .5 + .03 * i), .008, .6), (st('dirt', i, .5), .025, .3), (bend(kick(3, 1, .5, 200), lambda t: 1 - .25 * t), .11, .45), (rate(pick_cut('board', i % 4), .6), .1, .12)), 2400), 1.35, .002, .8))
    for i in range(3): out.append(fade(lp(layer((clip(RUB(i, .24), 1.1), 0, .6), (clip(rate(pick_cut('rabbit_cloth', i + 2), .55), 1.1), 0, .8), (clip(rate(pick_cut('squeak', i), .4), .9), .1, .16)), 1500), .1, .5))
    return out
@shot('tread_clown', .8)
def _():  # 0~6 큰 신발이 철썩이거나 뒤축만 닿는 소리, 7~11 신발 속의 장난감
    out = []
    for i in range(7):
        heel = i in (1, 4, 6); out.append(clip(layer((lp(st('wood', i % 5, 1.15 if heel else .7), 5200), 0, .9), *([] if heel else [(hp(st('puddle', i, .95), 250), .05 + .012 * i, .8), (wood('Cajon_hit3_mp_rr1.wav', .95), .045, .5)]), (wood('Claves1_Hit_v1_rr1_Mid.wav', .5), .012, .18)), .24 if heel else .46))
    W = [('Main_SirenWhistle-002.wav', 1.9, .22), ('Main_SirenWhistle-008.wav', 2.3, .16)]
    for n, r, k in W: x = drop0(load(n), .3); out.append(fade(hp(rate(x, r), 500)[:, :int(k * SR)], .015, .06))
    out.append(clip(layer(*[(rate(pick_cut('tine', k), 1.5 + .4 * k), .09 * k, .8 - .2 * k) for k in range(3)]), .7)); out.append(clip(hp(rate(load('LShaker_Hit_rr1_Mid.wav'), 1.1), 300), .4)); out.append(clip(layer((wood('guiro_short4.wav', 1.2), 0, .7), (rate(pick_cut('clown_wind', 0), 1.5), .06, .5)), .45)); return out
@shot('tread_sheep', .8)
def _():  # 0~6 갈라진 발굽 두 쪽이 따로 닿는 소리, 7~9 젖은 털이 스치는 소리
    out = []; H = ['LogDrumHi_MedM_v1_rr1_Sum.wav', 'LogDrumHi_MedM_v2_rr1_Sum.wav', 'LogDrumLo_MedM_v1_rr1_Sum.wav', 'LogDrumHi_MedM_v3_rr1_Sum.wav']
    for i in range(7): out.append(clip(layer((wood(H[i % 4], 1.05 + .09 * (i % 5)), 0, .8), (wood(H[(i + 1) % 4], 1.3 + .07 * (i % 3)), .024 + .006 * (i % 4), .5), (hp(st('grass', i % 5, 1.1), 400), .01, .5), (wood('wood_click2_mp.wav', .9), .001, .25)), .32))
    for i in range(3): out.append(fade(hp(lp(layer((clip(RUB(i + 1, .7), .7), 0, .7), (clip(st('grass', i, .5), .8), .05, .7)), 3400), 200), .08, .3))
    return out
@shot('tread_doll', .8)
def _():  # 0~4 도자기 발끝, 5~10 마른 관절이 비벼지는 소리
    out = [clip(layer((wood('glock_soft_G5_01.wav', .31 + .02 * i), 0, .35), (wood(('Claves2_Hit_v1_rr1_Mid.wav', 'wood_click3_vl1.wav')[i % 2], .85 + .06 * i), 0, .8), (wood('wood_click_f_rr1.wav', 1.25), .03 + .008 * i, .35)), .26) for i in range(5)]
    G = ['guiro_short.wav', 'guiro_short2.wav', 'guiro_short3.wav', 'guiro_short4.wav', 'guiro_short5.wav', 'Guiro_Hit_rr2_Mid.wav']
    for i, n in enumerate(G): out.append(clip(hp(layer((bend(load(n), lambda t, i=i: .5 + .06 * i + .5 * t), 0, .8), (rate(pick_cut('squeak', i), 1.7), .02, .22), (wood('Claves1_Hit_v2_rr1_Mid.wav', 1.3), .18 + .03 * i, .4)), 260), .5, .02))
    return out

# 발견음. 조각 0, 1 = 충격(플레이어 둘레에서 크게), 2, 3 = 그 몬스터의 목소리(몬스터 자리에서). 0과 2, 1과 3이 한 벌이다
def gut(q, v=7, n=1.1): return clip(layer((sub(q, v), 0, 1), (body(.6 + q * .4), 0, .8)), n, .002)  # 짧은 저음 충격
def blow(parts, n, t=1.1): x = room(hp(layer(*parts), 34), .62, t); return fade(x[:, :int(n * SR)], .002, n * .5)
def call(parts, n, t=.9): x = room(hp(layer(*parts), 90), .7, t); return fade(sat(x[:, :int(n * SR)], 1.6), .004, n * .4)
def psal(k, r, n): return clip(rate(load(f'BowedPsaltery_{k}_Main_LongBow_rr1.wav', .35, 6), r), n, .004)
# 발견음의 충격마다 덧입히는 한 겹: 어긋난 현을 한꺼번에 긁은 소리와 쇠가 터지는 소리. 음과 높이는 몬스터마다 다르다
STAB = {'rabbit': ((('C4', 1), ('Fs4', 1.03), ('D4', .97)), 1.5, 4, 1.25), 'star': ((('C5', 1.4), ('Gs4', 1.62), ('C5', 1.49)), 1.5, 3, 1.7), 'bear': ((('C4', .5), ('D4', .47), ('Fs4', .42)), 1, 1, .62), 'clown': ((('C4', 1.26), ('Fs4', 1.33), ('Gs4', 1.12)), 1.6, 0, 1.45), 'sheep': ((('D4', .75), ('Gs4', .56), ('C5', .59)), 1.2, 2, .8), 'doll': ((('C5', 1.02), ('Fs4', 1.5), ('Gs4', 1.41)), 1.8, 4, 1.9)}
def stab(id, k=0): ns, r, c, m = STAB[id]; return layer((jar(ns, r * (1 + .07 * k), 1.15, 5), 0, 1), (hp(sat(rate(drop0(pick_cut('clang', (c + k) % 5)), m), 3), 200)[:, :int(1.2 * SR)], 0, .9), (hp(crack(.18), 1000), 0, .6))
@shot('alarm_rabbit', .97)
def _():  # 북이 터지고, 젖은 천이 뒤집히고, 탈 속의 웃음이 짧게 뭉개진다
    lau = lambda k, a, b: helmet(sat(bend(pick_cut('laugh', k), lambda t: a - b * t), 3))
    return [blow(((stab('rabbit', 0), 0, .85), (gut(.44), 0, 1), (crack(.25), 0, .3), (rate(pick_cut('rabbit_cloth', 2), 2.2), .02, .7), (rate(pick_cut('squeak', 6), .8), .06, .5)), 1.9), blow(((stab('rabbit', 1), 0, .85), (gut(.5, 5), 0, 1), (kick(7, 2, .6), .16, .8), (rate(pick_cut('rabbit_cloth', 4), 1.9), .03, .7), (rate(pick_cut('squeak', 9), .7), .1, .5)), 1.7),
            call(((lau(5, 1.55, .5), .1, 1), (lau(3, .75, .2), .16, .6), (rate(load('Guiro_Fast_rr1_Mid.wav'), 1.3), .12, .3)), 1.6), call(((lau(6, 1.2, .55), .06, 1), (lau(4, .6, 0), .1, .7), (H_breath(1.5), .5, .5)), 1.5)]
def H_breath(r): return helmet(rate(pick_cut('rabbit_breath', 1), r))
@shot('alarm_star', .97)
def _():  # 쇠판 두 장이 맞부딪치고, 음정이 흔들리는 아주 높은 울림이 남는다
    g4, g3 = load('glass4_D5_Fast_1_Main.wav', 0, 3), load('glass3_As4_Fast_1_Main.wav', 0, 3); wob = lambda x, r, h: bend(x, lambda t: r * (1 + .035 * np.sin(t * h) + .02 * np.sin(t * h * 2.7)))
    return [blow(((stab('star', 0), 0, .85), (gut(.55, 5, .7), 0, .7), (rate(drop0(pick_cut('clang', 3)), 1.15), 0, 1), (rate(drop0(pick_cut('clang', 0)), 1.5), .012, .8), (hp(crack(.2), 1500), 0, .3)), 2, 1.5), blow(((stab('star', 1), 0, .85), (gut(.6, 5, .7), 0, .7), (rate(drop0(pick_cut('clang', 2)), 1.3), 0, 1), (rate(drop0(pick_cut('clang', 1)), 1.25), .07, .8)), 1.9, 1.5),
            call(((wob(g4, 1.9, 23), .04, .7), (wob(g4, 2.03, 17), .06, .6), (rate(pick_cut('squeak', 1), 2.1), .02, .4), *[(pick_cut('star_click', i % 3), .15 + i * (.13 - i * .009), .6) for i in range(7)], (pick_cut('star_noise', 3), .25, .4)), 1.9), call(((wob(g3, 2.4, 29), .03, .7), (wob(g3, 2.55, 21), .05, .6), (rate(pick_cut('squeak', 2), 1.9), .05, .4), (pick_cut('star_noise', 0), .2, .5), *[(pick_cut('star_click', i % 3), .1 + i * .07, .6) for i in range(6)]), 1.8)]
@shot('alarm_bear', .97)
def _():  # 땅이 한 번 꺼지고, 배 속에서 포효가 올라온다
    b2, b3 = load('Didgeridoo1_BarkDown2_Main.wav'), load('Didgeridoo1_Bark1_Main_rr3.wav')
    return [blow(((stab('bear', 0), 0, .85), (gut(.33), 0, 1), (sub(.28), .09, .8), (rate(pick_cut('slam', 1), .6), 0, .6), (rate(pick_cut('rattle', 0), .7), .12, .16)), 2.3, 1.3), blow(((stab('bear', 1), 0, .85), (gut(.36), 0, 1), (gut(.3), .24, .9), (rate(pick_cut('slam', 0), .6), .24, .5)), 2.2, 1.3),
            call(((sat(rate(b2, .62), 4), .12, 1), (sat(rate(pick_cut('bear_growl', 0), .95), 3), .15, .8), (rate(pick_cut('groan', 1), 1.5)[:, :int(1.8 * SR)], .2, .3)), 2.3), call(((sat(rate(b3, .55), 4), .1, 1), (sat(rate(b3, .47), 4), .48, 1), (sat(rate(pick_cut('bear_growl', 2), 1.05), 3), .3, .6)), 2.2)]
@shot('alarm_clown', .97)
def _():  # 신나던 가락이 한 음 만에 뚝 끊기고, 건반을 한꺼번에 누른 불협화음이 뒤틀린다
    T = lambda k, a, n: clip(rate(pick_cut('clown_tune', k)[:, int(a * SR):], 1.25), n, .004, .008)
    org = lambda ns, f, n: clip(lp(sum_pad([bend(load(f'RenOrgan_4foot_Room_{k}_rr1.wav', .02, 3), lambda t, i=i: (1 + .02 * i) * f(t)) for i, k in enumerate(ns)]), 4200), n, .003)
    return [blow(((stab('clown', 0), 0, .85), (gut(.5, 5, .8), .2, 1), (rate(drop0(pick_cut('clown_crack', 1)), .9), .19, .7), (T(0, .5, .19), 0, .5)), 1.9), blow(((stab('clown', 1), 0, .85), (gut(.54, 5, .8), .14, 1), (rate(drop0(pick_cut('clown_crack', 2)), .8), .13, .8), (T(2, .9, .13), 0, .5)), 1.8),
            call(((org(('C4', 'Fs3', 'D4', 'Gs3'), lambda t: 1.5 - .3 * min(1, t), 1.1), .2, .9), (org(('E4', 'As3'), lambda t: 2.1 + .5 * np.sin(t * 9), .8), .24, .5), (bend(pick_cut('clown_laugh', 2), lambda t: 1.3), .55, .7)), 1.9), call(((org(('D4', 'Gs3', 'E4', 'As3'), lambda t: 1.2 + .5 * t, .9), .14, .9), (rate(load('vibraslap_rr1.wav'), .8), .14, .4), (bend(pick_cut('clown_laugh', 0), lambda t: 1.7 - .5 * t)[:, :int(1.2 * SR)], .5, .6)), 1.8)]
def sum_pad(xs): n = max(x.shape[1] for x in xs); o = np.zeros((1, n)); [np.add(o[:, :x.shape[1]], peak(x), out=o[:, :x.shape[1]]) for x in xs]; return o
@shot('alarm_sheep', .97)
def _():  # 짧은 울음 하나. 뒤이어 방 전체가 낮게 우는 것 같은 저음이 번진다
    s = hp(load('mobs_sheep.ogg'), 180); d = load('Didgeridoo1_Sus2_Main.wav', 1.2, 6); w = lambda r, k: bend(s, lambda t: r * (1 + k * np.sin(t * 47)) * (1 - .1 * t)); swell = lambda r, n: (lambda x: x * np.minimum(1, np.arange(x.shape[1]) / SR / .3))(clip(lp(rate(d, r), 330), n, .01))
    return [blow(((stab('sheep', 0), 0, .85), (gut(.4, 5), 0, 1), (rate(drop0(load('Cowbell2_Normal_v2_rr1_Mid.wav')), .5), 0, .5), (swell(.5, 2), .08, 1), (swell(.53, 2), .1, .7)), 2.4, 1.9), blow(((stab('sheep', 1), 0, .85), (gut(.45, 5), 0, 1), (rate(drop0(load('Cowbell1_Normal_v2_rr1_Mid.wav')), .44), 0, .5), (swell(.44, 1.9), .05, 1), (swell(.62, 1.6), .1, .6)), 2.3, 1.9),
            call(((w(1.02, .05), .06, 1), (hp(clean(load('1-211527-A-20.wav', .4, 1.8)), 220), .12, .5), (rate(s, .55), .1, .5)), 1.5), call(((w(.82, .08), .04, 1), (hp(clean(load('4-185575-A-20.wav', .6, 2)), 220), .1, .5), (rate(s, .47), .08, .5)), 1.6)]
@shot('alarm_doll', .97)
def _():  # 관절이 한꺼번에 맞물리고, 서로 다른 목소리가 같은 순간에 숨을 들이켠다
    v = load('voices.mp3'); w = hp(load('whisper.mp3'), 700)
    def rattle(n, seed): q = np.random.default_rng(seed); t = 0; P = []; [P.append((rate(drop0(pick_cut('doll_clack', int(q.integers(6)))), q.uniform(.8, 1.7)), t := t + q.uniform(.012, .05), q.uniform(.4, 1))) for _ in range(n)]; return layer(*P)
    crowd = lambda a, rs, n: sum_pad([clip(rate(v[:, int((a + 1.7 * i) * SR):], r), n, .03) for i, r in enumerate(rs)])
    return [blow(((stab('doll', 0), 0, .85), (gut(.58, 5, .7), 0, .9), (clip(rattle(12, 3), .8), 0, .9), (wood('Cajon_hit3_f_rr1.wav', .8), 0, .6)), 1.6), blow(((stab('doll', 1), 0, .85), (gut(.62, 5, .7), 0, .9), (clip(rattle(9, 8), .7), .05, .9), (wood('Cajon_hit3_f_rr1.wav', .7), 0, .6)), 1.5),
            call(((crowd(1, (.62, 1.05, 1.5, .83), 1.1), .02, 1), (suck(w[:, int(2 * SR):int(4 * SR)], .3), 0, .6), *[(psal(k, r, 1.1), .05, .28) for k, r in (('C4', 1), ('Fs4', 1.02), ('Gs4', .97))]), 1.6), call(((crowd(5, (.7, 1.2, 1.38, .55), 1), .02, 1), (sat(w[:, int(7 * SR):int(8 * SR)], 3), .1, .4), *[(psal(k, r, 1), .04, .28) for k, r in (('D4', 1.01), ('Gs4', 1.03), ('C5', .96))]), 1.5)]
# 추격의 시작: 빨려 들듯 차올라 북이 떨어진다. 추격의 끝: 북 하나가 멀어지고 긴 숨이 남는다
@shot('chase_in', .85)
def _():
    def f(k, r, q): rise = suck(layer((psal(k, r, 2), 0, .8), (rate(pick_cut('squeak', 6), .7), .2, .5), (rate(load('Ratchet2_Fast_rr1_Mid.wav', .3, 2), .8), 0, .3)), .55); return fade(layer((rise, 0, .55), (kick(7, 1, q), .55, 1), (kick(7, 2, q * 1.06), .55 + BEAT * .42, .7), (rate(pick_cut('slam', 1), .8), .55, .4), (kick(7, 1, q), .55 + BEAT, .9))[:, :int(2.6 * SR)], .01, 1)
    return [f('C4', .75, .62), f('Fs4', .74, .58), f('D4', .7, .66)]
@shot('chase_out', .7)
def _(): return [fade(room(layer((kick(7, 1 + i, .5), 0, 1), (kick(5, 1, .48), .95 + .1 * i, .5), (kick(3, 2, .46), 2.1 + .2 * i, .28), (lp(psal(('C4', 'D4')[i], .37, 3.6), 900), 0, .35), (lp(rate(load('Didgeridoo1_Sus8_Main.wav', 3, 7), .38), 320), .1, .5)), .75, 2.4)[:, :int(5.5 * SR)], .02, 3) for i in range(2)]
# 바로 뒤까지 왔을 때: 두 배로 빠른 북과 귀 뒤의 숨
@loop('hunt_near', -20)
def _():
    n = 24; o = np.zeros((1, int(n * BEAT * SR))); D = [kick(5, 1, .95, 1100), kick(5, 2, .88, 1100), kick(3, 1, 1.05, 1100), kick(3, 2, .98, 1100)]; H = hp(load('breath_fear.mp3'), 500)
    for i in range(n * 4): put(o, D[i % 4], i * BEAT / 4 + rng.uniform(0, .006), .85 if i % 4 == 0 else .55 if i % 4 == 2 else .36)
    for i in range(n // 2): put(o, clip(hp(wood('Claves1_Hit_v2_rr1_Mid.wav', .7), 400), .2), (i * 2 + 1) * BEAT, .22)
    for i in range(6): put(o, fade(rate(H[:, int(.3 * SR):int(1.7 * SR)], 1.15), .1, .3), i * 4 * BEAT, .3)
    for i in range(4): put(o, fade(psal(('Fs4', 'C5', 'Gs4', 'C5')[i], 1.5 + .02 * i, 2.4) * (.5 + .5 * np.abs(np.sin(np.pi * np.arange(int(2.4 * SR)) / SR / (BEAT / 4)))), .5, .6), i * 6 * BEAT, .22)
    return o
# 문: 0~3 몸으로 들이받음, 4~6 손잡이를 비틀고 문틀이 갈라짐, 7~8 벌컥 열림
@shot('door_bash', .92)
def _():
    out = [clip(layer((wood('Cajon_hit1_fff_rr1.wav', .55 + .05 * i), 0, .9), (kick(7, 1 + i % 2, .85), 0, .8), (drop0(pick_cut('slam', i % 2)), 0, .6), (rate(pick_cut('rattle', 4 + i % 2), .9), .03, .3), (rate(pick_cut('board', i), .9), .06, .25)), 1.1) for i in range(4)]
    out += [clip(layer((rate(pick_cut('lock', 2), .8), 0, .6), (rate(pick_cut('lock', 0), .7), .24, .7), (rate(pick_cut('lock', 2), 1), .42, .6), (rate(pick_cut('board', (i + 1) % 4), .55), .1, .7), (rate(pick_cut('squeak', i), .6), .15, .4)), 1.5) for i in range(3)]
    return out + [clip(layer((rate(pick_cut('door_open', i), 1.5), 0, .7), (drop0(pick_cut('slam', 0)), .2, .9), (wood('Cajon_hit3_f_rr1.wav', .6), .2, .7)), 1.3) for i in range(2)]
# 뛰어내려 두 발로 떨어지는 소리
shot('land', .7)(lambda: [clip(layer((st('heavy', i, 1), 0, .9), (st('dirt', i, .8), .02, .7), (st('floor', i, .9), .035, .5)), .5) for i in range(3)])

# ── 관람차에서 떨어진 스타페이스 ── 원본 폴더 없이도 sounds/의 음원만으로 만들 수 있다
@shot('fall_star', .92)
def _():  # 0 난간과 살에 부딪히는 쇳소리, 1 땅에 떨어지며 사기 가면이 갈라지는 소리, 2 가면 조각이 흩어지는 소리
    low = lp(sat(rate(pick_cut('slam', 1), .5), 4), 900); metal = lambda i, r: rate(pick_cut('clang', i), r); glass = lambda r: hp(rate(pick_cut('tine', 0), r), 1200)
    bits = [(glass(1.4 + .5 * rng.random()), .05 + .8 * rng.random() ** 1.4, .12 + .3 * rng.random()) for _ in range(16)] + [(hp(rate(pick_cut('clown_crack', i % 3), 1.7), 900), .03 + i * .11, .3) for i in range(5)]
    return [fade(room(layer((metal(2, .62), 0, 1), (metal(3, .5), .06, .8), (low, 0, .5)), .55, 1.3)[:, :int(2.4 * SR)], .001, 1.2), fade(room(layer((low, 0, 1), (metal(1, .42), .02, .55), (sat(rate(pick_cut('drop', 0), .6), 3), 0, .8), *[(x, a, g * .8) for x, a, g in bits]), .5, 1)[:, :int(2.6 * SR)], .001, 1.3), fade(room(layer(*bits), .6, .5)[:, :int(1.8 * SR)], .001, .9)]
@shot('rage_star', .9)
def _():  # 0 가면 안에서 여러 목소리가 거꾸로 살아난다, 1 추격을 알리는 비명, 2~3 달리는 동안 터지는 짧은 목소리, 4 코앞의 헐떡임
    v = lambda i, r: rate(pick_cut('star_voice', i), r); w = v(1, .55)[:, ::-1]; torn = lambda x, d=6: eq(sat(hp(x, 160), d), 900, 6, 1); wob = lambda x, a, f: bend(x, lambda t: 1 + a * np.sin(t * f) * (1 if np.sin(t * 2.3) > -.4 else -1.6))
    wake = layer((torn(wob(w[:, :int(3.2 * SR)], .28, 9)), 0, 1), (lp(rate(pick_cut('groan', 1), .55), 700)[:, :int(4 * SR)], 0, .7), (pick_cut('star_click', 0), 1.1, .5), (rate(pick_cut('star_click', 1), .7), 2.2, .6), (hp(rate(pick_cut('star_noise', 1), .6), 500), .6, .4))
    cry = layer((torn(bend(v(0, 1.5), lambda t: 1.9 - .55 * min(2, t)), 9), 0, 1), (torn(bend(pick_cut('groan', 0), lambda t: 2.6 - .5 * min(3, t)), 7)[:, :int(2.6 * SR)], .03, .85), (sat(rate(pick_cut('clang', 2), .8), 4), 0, .5), (hp(rate(pick_cut('squeak', 6), .8), 700), .05, .6), (lp(rate(pick_cut('slam', 0), .42), 500), 0, .9))
    s = [fade(torn(wob(clip(v(i, r), n, .004), .4, 17), 8), .003, .12) for i, r, n in ((2, 1.7, .55), (0, 2.1, .8), (1, .72, 1.5))]
    return [fade(room(wake, .6, 1.4)[:, :int(4.2 * SR)], .25, 1.1), fade(room(cry, .55, 1.6)[:, :int(3 * SR)], .002, 1)] + [room(x, .7, .5) for x in s]
@shot('rage_step', .9)
def _():  # 0~4 부러진 다리가 바닥을 찍고 쇠를 끄는 소리, 5~6 길게 끌리는 소리
    a = [fade(layer((lp(sat(rate(pick_cut('tread_star', i), .62), 4), 1500), 0, 1), (rate(pick_cut('clang', i % 2), .55 + .07 * i), .015, .42), (hp(rate(pick_cut('ratchet', i % 3), .8), 700), .06, .3), (rate(pick_cut('clown_crack', i % 3), .7), .01, .35)), .001, .2)[:, :int(.62 * SR)] for i in range(5)]
    return [fade(x, .001, .2) for x in a] + [fade(layer((hp(rate(pick_cut('squeak', i), .55), 260), 0, 1), (lp(rate(pick_cut('clang', 3), .4), 1200), 0, .3)), .05, .4)[:, :int(1.3 * SR)] for i in (1, 7)]
@loop('hunt_star', -19)
def _():  # 관람차의 왈츠가 낮게 늘어나고 어긋난 채 달린다. 발밑에서는 쇠를 두드리는 셋잇단 북이 쉬지 않는다
    n = 66; b = .25; L = n * b; o = np.zeros((1, int(L * SR))); W = rate(load('gala_wheel.mp3', 0, 22), .56); k = lp(sat(rate(pick_cut('slam', 1), .75), 3), 420); m = rate(pick_cut('clang', 0), .5); h = pick_cut('heart', 0); c = hp(rate(pick_cut('ratchet', 1), 1.3), 1200)
    for r, g, a in ((1, .5, 0), (1.059, .3, .02), (.5, .35, 0)): put(o, fade(sat(bend(rate(W, r), lambda t: 1 + .05 * np.sin(t * 4.1) + (.12 if t % 4.1 > 3.9 else 0)), 3)[:, :int((L - .1) * SR)], .3, .6), a, g)
    for i in range(n): put(o, fade(k[:, :int(.5 * SR)], .001, .2), i * b, (1, .3, .45)[i % 3]); i % 3 == 0 and put(o, fade(m[:, :int(.4 * SR)], .001, .25), i * b, .3 + .15 * (i % 6 == 0)); put(o, fade(c[:, :int(.1 * SR)], .001, .05), i * b + .01, .12)
    for i in range(0, n, 11): put(o, fade(hp(rate(pick_cut('squeak', i % 5), .7), 500)[:, :int(1.4 * SR)], .3, .5), i * b, .3)
    return o


# ── 회전목마에서 감전되는 래빗 ── 이것도 sounds/의 음원만으로 만든다. 가락은 이 게임을 위해 새로 쓴 단조 왈츠다
def toy(m, n=1.4): k = min(((0, 87.76), (1, 83.76), (2, 78.76)), key=lambda q: abs(q[1] - m)); return clip(rate(pick_cut('tine', k[0]), 2 ** ((m - k[1]) / 12)), n, .002, n * .5)
def pipe(m, n): x = pick_cut('clown_tune', 0)[:, int(.3 * SR):int(.72 * SR)]; r = 2 ** ((m - 84.1) / 12); return clip(lp(rate(x, r), 2400), min(n, .4 / r), .03, .1)
WALTZ = [(76, 2), (77, 1), (76, 2), (72, 1), (74, 1), (72, 1), (71, 1), (69, 3), (76, 2), (77, 1), (81, 2), (77, 1), (76, 3), (76, 3), (74, 2), (76, 1), (77, 2), (74, 1), (72, 1), (74, 1), (76, 1), (69, 3), (71, 1), (72, 1), (71, 1), (68, 2), (64, 1), (69, 3), (69, 2), (0, 1), (81, 1), (84, 1), (83, 1), (81, 2), (76, 1), (77, 1), (81, 1), (79, 1), (76, 3), (74, 1), (77, 1), (76, 1), (74, 2), (71, 1), (72, 3), (76, 3), (81, 1), (84, 1), (83, 1), (81, 2), (76, 1), (77, 1), (76, 1), (74, 1), (72, 2), (69, 1), (71, 1), (72, 1), (74, 1), (76, 1), (71, 1), (68, 1), (69, 3), (69, 2), (0, 1)]
WCH = {'a': (57, 72, 76), 'd': (50, 69, 77), 'e': (52, 68, 74), 'f': (53, 69, 72), 'c': (48, 67, 76), 'g': (55, 71, 74)}; WB = .37
def waltz(bend_by=None):
    P, t = [], 0; H = 'aaeaafeeddcaeeaa' + 'aafcdgcaaadfeeaa'
    for m, n in WALTZ:
        if m: P += [(toy(m + 12, 1.5), t * WB + .004, .62), (toy(m, 1.2), t * WB, .34), (pipe(m, n * WB * .92), t * WB, .2)]
        t += n
    for i, c in enumerate(H):
        lo, a, b = WCH[c]; P.append((pipe(lo, .5), i * 3 * WB, .5)); P.append((toy(lo + 12, 1), i * 3 * WB, .22))
        for k in (1, 2): P += [(pipe(a, .2), (i * 3 + k) * WB, .17), (pipe(b, .2), (i * 3 + k) * WB, .17), (hp(rate(pick_cut('ratchet', 0)[:, :int(.05 * SR)], 1.6), 1500), (i * 3 + k) * WB, .05)]
    n = int(len(H) * 3 * WB * SR); x = room(layer(*P), .62, .5); o = x[:, :n].copy(); r = x[:, n:n * 2]; o[:, :r.shape[1]] += r; return o
loop('waltz', -23)(waltz)
@loop('waltz_bad', -22)
def _():  # 전기가 새는 동안: 두 겹의 왈츠가 서로 다른 빠르기로 늘어지고, 바늘이 같은 자리를 되풀이한다
    x = load('waltz.mp3', 0, 35.4); n = int(24 * SR); o = np.zeros((1, n)); w = lambda r, s: bend(rate(x, r), lambda t: 1 + .16 * np.sin(t * 1.7 + s) + .07 * np.sin(t * 11 + s) - .5 * (t % 5.3 > 4.7))
    for r, s, g in ((.62, 0, 1), (.655, 2, .6), (.31, 1, .55)): put(o, fade(sat(hp(w(r, s)[:, :int(23.8 * SR)], 90), 5), .3, .5), 0, g)
    for i in range(7): a = int((3.4 * i + 1) * SR) % n; q = o[:, a:a + int(.14 * SR)].copy(); [put(o, fade(q, .003, .01), a / SR + k * .14, .8) for k in range(1, 5)]
    return o
def crackle(n, seed, dens=40): q = np.random.default_rng(seed); L = int(n * SR); o = np.zeros((1, L + SR)); T = [hp(rate(pick_cut('ring', 0)[:, :int(.2 * SR)], .8), 900), hp(rate(pick_cut('ratchet', 2)[:, :int(.3 * SR)], 2.4), 1400), hp(load('radio.mp3', 0, 2), 1200)]; [np.add(o[:, a:a + y.shape[1]], y * q.uniform(.15, 1), out=o[:, a:a + y.shape[1]]) for _ in range(int(n * dens)) for a, y in [(int(q.integers(0, L)), (lambda z, b, k: fade(z[:, b % max(1, z.shape[1] - k):][:, :k], .0008, .004))(T[int(q.integers(3))], int(q.integers(1 << 20)), int(q.uniform(.006, .035) * SR)))]]; return o[:, :L]
@shot('zap', .85)
def _():  # 0~3 짧게 튀는 불꽃, 4 회로가 통째로 물리며 터지는 방전, 5 몸에 남아 지글거리는 전기, 6 전압이 올라가는 웅웅거림
    buz = lambda r, n: clip(sat(eq(rate(load('motor.mp3', 1, 9), r), 120 * r, 9, 2), 6), n, .02, .2); s = [fade(room(layer((sat(crackle(.22 + .05 * i, i, 130), 5), 0, 1), (hp(rate(pick_cut('switch', i % 3), 1.6), 600), 0, .6)), .8, .25), .0008, .12)[:, :int(.6 * SR)] for i in range(4)]
    big = layer((lp(sat(rate(pick_cut('slam', 1), .5), 4), 700), 0, .9), (sat(crackle(1.6, 21, 110), 6) * np.exp(-np.arange(int(1.6 * SR)) / SR * 1.6), 0, 1), (sat(rate(pick_cut('thunder', 0)[:, :int(4 * SR)], 1.8), 3)[:, :int(2 * SR)], 0, .8), (buz(2.1, 2), .1, .5), (rate(pick_cut('clang', 1), .6), .01, .6))
    return s + [fade(room(big, .6, 1.2)[:, :int(3 * SR)], .001, 1.5), fade(layer((sat(crackle(3.4, 33, 45), 4), 0, .7), (buz(1.7, 3.4), 0, .45)), .05, .8), fade(layer((bend(buz(1, 7), lambda t: .7 + .55 * t)[:, :int(2.6 * SR)], 0, 1), (sat(crackle(2.6, 40, 16), 3), 0, .3)), .15, .3)]
@shot('disc', .7)
def _():  # 0 받침이 밀려 나온다, 1 디스크가 놓인다, 2 받침이 들어가며 물린다, 3 돌기 시작한다, 4 멎는다
    m = load('motor.mp3', 2, 8); tray = lambda r: layer((hp(rate(pick_cut('drawer', 0), r), 300), 0, .8), (clip(hp(rate(m, 2.2), 300), .9, .05, .2), .05, .5), (pick_cut('switch', 1), 0, .7))
    spin = layer((bend(hp(m, 200), lambda t: .4 + 2.6 * min(1, t / 1.6))[:, :int(1.9 * SR)], 0, .7), (clip(hp(load('radio.mp3', 0, 2), 900), 1.4, .3, .5), .4, .22), (rate(pick_cut('switch', 2), 1.4), 0, .5))
    return [clip(tray(1.25), 1.2), clip(layer((hp(rate(pick_cut('tine', 1), 1.9), 900), 0, .35), (rate(pick_cut('lock', 0), 1.6), .02, 1)), .5), clip(layer((tray(1.05), 0, .9), (rate(pick_cut('lock', 1), 1.1), .78, 1)), 1.4), clip(spin, 1.9, .02, .6), clip(bend(hp(m, 200), lambda t: max(.25, 2.4 - 2 * t))[:, :int(1.3 * SR)], 1.3, .01, .5)]
@shot('rage_rabbit', .9)
def _():  # 0 태엽과 웃음이 감전된 채 늘어난다, 1 변이가 끝난 뒤의 비명, 2~4 돌진할 때 터지는 짧은 소리, 5 멎은 동안의 숨, 6 벽에 부딪힌다
    L = lambda i, r: rate(pick_cut('rabbit_laugh', i), r); torn = lambda x, d=6: eq(sat(hp(x, 170), d), 1300, 6, 1); gate = lambda x, f, k=.8: x * (1 - k * (np.sin(np.arange(x.shape[1]) / SR * 2 * np.pi * f) > .2)); C = lambda n, s, d=60: sat(crackle(n, s, d), 5)
    wake = layer((torn(gate(bend(L(1, .5), lambda t: 1 + .3 * np.sin(t * 13)), 13)[:, :int(3.6 * SR)]), 0, 1), (C(3.4, 5, 35), .2, .4), (lp(rate(pick_cut('groan', 1), .6), 600)[:, :int(3.6 * SR)], 0, .7), (rate(pick_cut('squeak', 6), .6)[:, :int(2 * SR)], 1.2, .4))
    cry = layer((torn(bend(pick_cut('scare_rabbit', 1), lambda t: 1.5 - .5 * min(1.4, t))[:, :int(2.4 * SR)], 9), 0, 1), (torn(gate(bend(L(0, 1.6), lambda t: 1.9 - .6 * min(2, t)), 24), 8), .02, .8), (C(1.8, 9, 90), 0, .6), (rate(pick_cut('squeak', 1), .55), .05, .6), (lp(rate(pick_cut('slam', 0), .45), 500), 0, .9))
    s = [fade(torn(layer((gate(clip(L(i, r), n, .003), 19 + 6 * i), 0, 1), (C(n * .7, 50 + i, 80), 0, .5)), 8), .002, .12) for i, r, n in ((0, 1.8, .6), (2, 2.2, .75), (1, .8, 1.1))]
    pant = layer((torn(gate(rate(pick_cut('rabbit_breath', 1), .75)[:, :int(1.6 * SR)], 9, .6), 4), 0, 1), (C(1.6, 71, 22), 0, .5), (rate(pick_cut('ratchet', 0)[:, :int(1.2 * SR)], .7), .1, .35)); hit = layer((lp(sat(rate(pick_cut('slam', 1), .6), 4), 900), 0, 1), (rate(pick_cut('clang', 2), .8), 0, .6), (C(.9, 81, 120), .03, .7), (rate(pick_cut('clown_crack', 1), .8), .02, .7))
    return [fade(room(wake, .6, 1.4)[:, :int(4.2 * SR)], .25, 1.1), fade(room(cry, .55, 1.6)[:, :int(3.2 * SR)], .002, 1.1)] + [room(x, .7, .4) for x in s] + [fade(pant, .1, .4), fade(room(hit, .6, .8)[:, :int(1.8 * SR)], .001, .9)]
@shot('volt_step', .9)
def _():  # 0~4 어긋난 관절이 맞물리고 쇠가 바닥을 긁는 걸음, 5~7 관절이 긁히며 도는 마찰음
    a = [layer((lp(sat(rate(pick_cut('tread_rabbit', i), .72), 4), 1700), 0, 1), (rate(pick_cut('lock', i % 3), .7 + .06 * i), .012, .6), (hp(rate(pick_cut('ratchet', i % 4)[:, :int(.3 * SR)], .9), 800), .05, .4), (sat(crackle(.16, 90 + i, 110), 4), .02, .45)) for i in range(5)]
    return [fade(x[:, :int(.55 * SR)], .001, .18) for x in a] + [fade(layer((hp(rate(pick_cut('squeak', i), r), 420)[:, :int(1.1 * SR)], 0, 1), (hp(rate(pick_cut('ratchet', 1)[:, :int(.8 * SR)], 1.5), 900), .03, .45)), .03, .3) for i, r in ((0, .85), (3, .7), (7, 1.1))]
@loop('hunt_rabbit', -19)
def _():  # 왈츠의 셋잇단 박자만 남는다. 두 박을 달리고 한 박을 비운다. 그 빈 박에 전기가 튄다
    b = .2; n = 96; L = n * b; o = np.zeros((1, int(L * SR))); W = load('waltz.mp3', 0, 35.4); k = lp(sat(rate(pick_cut('slam', 1), .9), 3), 480); t = rate(pick_cut('clang', 0), .7); c = hp(rate(pick_cut('ratchet', 1), 1.4), 1300)
    for r, g, a in ((WB / b * .5, .34, 0), (WB / b * .5 * 1.06, .22, .015), (WB / b * .25, .4, 0)): put(o, fade(sat(bend(rate(W, r), lambda x: 1 + .03 * np.sin(x * 7)), 5)[:, :int((L - .1) * SR)], .2, .4), a, g)
    for i in range(n):
        if i % 6 in (0, 1, 3): put(o, clip(k, .34), i * b, (1, .55, 0, .85)[i % 6]); put(o, clip(t, .2), i * b, .22)
        if i % 6 == 5: put(o, clip(sat(crackle(.17, 200 + i, 120), 4), .17), i * b, .4)
        put(o, clip(c, .07), i * b + .008, .1 + .05 * (i % 3 == 0))
    for i in range(0, n, 24): put(o, fade(gate_all(rate(pick_cut('groan', 0), 1.5)[:, :int(3 * SR)]), .4, .8), i * b, .3)
    return o
def gate_all(x, f=15): return hp(x, 200) * (1 - .8 * (np.sin(np.arange(x.shape[1]) / SR * 2 * np.pi * f) > 0))

# ── 뭉치의 두 사건 (play/meet.js, crush.js) ── 별똥별 떨어지기는 높고 비어 있는 울림, 인형 압착기는 가깝고 눌린 기계음
def steam(n, seed, f=1800):  # 세찬 빗소리 녹음을 걸러 김이 빠지는 소리로 쓴다
    x = peak(load('rain_heavy.mp3', seed % 7, seed % 7 + n), 1); x = hp(x, f) + .35 * lp(hp(x, 300), 1200); return fade(x * (.75 + .25 * np.sin(np.arange(x.shape[1]) / SR * 31)), .03, n * .6)
def cable(m, r, n): return layer((lp(rate(drop0(pick_cut('clang', m)), r), 1500)[:, :int(n * SR)], 0, 1), (bend(rate(pick_cut('groan', 1), 1.3)[:, :int(n * SR * 1.3)], lambda t: 1.25 - .28 * min(1.6, t)), .03, .7), (lp(rate(load(f'BowedPsaltery_C4_Main_LongBow_rr1.wav', .35, 5), .5), 900)[:, :int(n * SR)], .05, .5))
@shot('tower_moan', .85)
def _():  # 0 팽팽한 줄 하나가 튕기고 탑 전체가 길게 운다, 1 권양기가 헛돌며 감긴다, 2 줄이 짧게 튄다, 3 좌석이 바닥을 치고 철골이 아래에서 위로 울린다
    wind = layer((rate(pick_cut('ratchet', 3)[:, :int(1.8 * SR)], .55), 0, .8), (lp(rate(pick_cut('squeak', 6), .5), 1600)[:, :int(2 * SR)], .1, .8), (rate(pick_cut('groan', 3), 1.4)[:, :int(2.2 * SR)], 0, .6))
    boom = layer((sub(.42), 0, 1), (lp(rate(pick_cut('slam', 1), .5), 700), 0, .8), (lp(rate(pick_cut('clang', 3), .42), 1300), .04, .6), (rate(pick_cut('groan', 0), 1.1)[:, :int(3 * SR)], .25, .5))
    return [fade(tail(cable(2, .42, 3.4), 2.4)[:, :int(4.2 * SR)], .002, 1.8), fade(room(wind, .6, 1.2)[:, :int(2.4 * SR)], .12, .8), fade(tail(cable(4, .6, 1.1), 1.4)[:, :int(1.8 * SR)], .002, .9), fade(tail(boom, 2.4)[:, :int(4 * SR)], .001, 2)]
@shot('press_run', .88)
def _():  # 0 걸쇠가 풀리고 유압이 차오르는 준비음, 1 톱니 한 칸이 물린다, 2 판이 버티는 것을 밀며 우는 소리, 3 톱니가 걸려 통째로 덜컥 멎는다, 4 증기가 빠진다
    up = layer((rate(pick_cut('lock', 2), .5), 0, 1), (bend(rate(pick_cut('ratchet', 1)[:, :int(2.6 * SR)], .7), lambda t: .5 + .35 * min(2, t)), .3, .7), (lp(rate(pick_cut('groan', 0), 1.7)[:, :int(2.6 * SR)], 900), .3, .7), (steam(1.2, 5, 2400), .1, .18))
    notch = layer((lp(sat(rate(pick_cut('clang', 0), .5), 3), 2200), 0, 1), (kick(7, 1, .55), 0, .9), (rate(pick_cut('lock', 1), .6), .02, .7), (steam(.35, 6), .05, .15))
    strain = layer((bend(rate(pick_cut('squeak', 6), .42), lambda t: 1 + .18 * np.sin(t * 3)), 0, .8), (rate(pick_cut('groan', 2), 1.1)[:, :int(3 * SR)], 0, 1), (lp(rate(pick_cut('ratchet', 2)[:, :int(2 * SR)], .5), 1500), .2, .4))
    stall = layer((sub(.5), 0, 1), (sat(rate(pick_cut('clang', 2), .6), 4), 0, .8), (rate(pick_cut('ratchet', 4), 1.5), .06, .6), (rate(pick_cut('slam', 0), .7), 0, .7), (steam(1.6, 7), .2, .35))
    return [fade(room(up, .4, .6)[:, :int(3 * SR)], .002, .5), fade(room(notch, .4, .5)[:, :int(1.1 * SR)], .001, .5), fade(room(strain, .45, .7)[:, :int(3 * SR)], .12, .8), fade(room(stall, .5, 1)[:, :int(2.6 * SR)], .001, 1.3), steam(1.8, 8)]
@shot('rage_bear', .9)
def _():  # 0 천 속에서 톱니가 돌기 시작하고 울음이 아래로 끌려 내려간다, 1 추격을 알리는 소리, 2~4 돌진할 때 터지는 짧은 소리, 5 몸에서 증기가 빠지는 숨, 6 벽을 들이받는다
    G = lambda i, r: sat(rate(pick_cut('bear_growl', i), r), 5); D = lambda r: lp(sat(rate(load('Didgeridoo1_Bark1_Main_rr3.wav'), r), 4), 1600)
    wake = layer((bend(G(1, .7), lambda t: 1.1 - .12 * min(3, t)), 0, 1), (rate(pick_cut('ratchet', 0)[:, :int(3 * SR)], .8), .3, .35), (rate(pick_cut('scare_bear', 1), .7)[:, :int(3 * SR)], .9, .5), (rate(pick_cut('groan', 1), .9)[:, :int(4 * SR)], 0, .5))
    cry = layer((bend(rate(pick_cut('scare_bear', 0), .9), lambda t: 1.35 - .35 * min(1.5, t)), 0, 1), (G(2, .8)[:, :int(2.6 * SR)], .02, .9), (D(.6), 0, .8), (lp(rate(pick_cut('clang', 2), .5), 1500), 0, .6), (sub(.42), 0, .7))
    s = [fade(layer((G(i, r)[:, int(a * SR):int((a + n) * SR)], 0, 1), (D(q), 0, .8), (rate(pick_cut('ratchet', 4)[:, :int(n * SR)], 1.1), 0, .35), (lp(rate(pick_cut('clang', c), .7), 1800), 0, .35)), .004, .2) for i, r, a, n, q, c in ((0, 1.0, .4, .8, .7, 0), (2, .9, .3, .95, .55, 1), (1, 1.15, .8, 1.1, .62, 0))]
    vent = layer((steam(1.3, 21), 0, .7), (rate(pick_cut('bear_growl', 1), .8)[:, :int(1.4 * SR)], .1, .8), (rate(pick_cut('lock', 2), .8), 0, .4)); hit = layer((lp(sat(rate(pick_cut('slam', 1), .5), 4), 900), 0, 1), (sat(rate(pick_cut('clang', 3), .55), 3), 0, .6), (rate(pick_cut('rattle', 0), .8), .08, .5), (sub(.5), 0, .8))
    return [fade(room(wake, .55, 1.4)[:, :int(4.4 * SR)], .15, 1.2), fade(room(cry, .55, 1.6)[:, :int(3.4 * SR)], .002, 1.2)] + [room(x, .6, .4) for x in s] + [fade(vent, .02, .4), fade(room(hit, .6, .9)[:, :int(2 * SR)], .001, 1)]
@shot('press_step', .9)
def _():  # 0~4 쇠판이 박힌 앞발이 내려찍히고 사슬이 따라 끌린다, 5~7 매달린 고리와 판이 바닥을 긁는다
    a = [layer((rate(pick_cut('tread_bear', i), .8), 0, 1), (lp(sat(rate(pick_cut('clang', i % 2), .5 + .04 * i), 3), 2000), .008, .6), (hp(rate(pick_cut('rattle', 1 + i % 4), 1.2), 900)[:, :int(.4 * SR)], .1, .4), (steam(.22, 40 + i), .03, .12)) for i in range(5)]
    return [fade(x[:, :int(.8 * SR)], .001, .3) for x in a] + [fade(layer((lp(rate(pick_cut('squeak', i), r), 2600)[:, :int(1.2 * SR)], 0, 1), (hp(rate(pick_cut('rattle', 0), .9), 500)[:, :int(1.1 * SR)], .02, .6)), .03, .35) for i, r in ((1, .55), (4, .6), (7, .5))]
@shot('bear_eat', .85)
def _():  # 0 얼어 있던 고기를 덥석 문다, 1 고개를 흔들며 뜯어낸다, 2~3 솜과 가죽으로 된 입이 우물거린다, 4 먹으면서 낮게 그르렁거린다
    W = lambda i, r: lp(st('puddle', i, r), 1500); C = lambda i, r: lp(rate(pick_cut('rabbit_cloth', i), r), 1900); g = lambda i, r, n: lp(rate(pick_cut('bear_growl', i), r), 900)[:, :int(n * SR)]
    bite = layer((heard(kick(3, 1, .8, 500), .8), 0, .7), (W(1, .5), .01, .8), (C(0, .7)[:, :int(.7 * SR)], .02, .8), (rate(pick_cut('clown_crack', 1), .6), .05, .3)); tear = layer((C(2, .5), 0, 1), (C(4, .8), .35, .7), (W(3, .45), .1, .5), (W(5, .4), .75, .6), (g(2, .8, 1.6), 0, .5))
    chew = [layer(*[(W((i * 2 + j) % 7, .42 + .05 * ((i + j) % 3)), j * .27 + .03 * (j % 2), .8 - .1 * (j % 3)) for j in range(5)], *[(C((i + j) % 6, 1.1)[:, :int(.25 * SR)], j * .27, .35) for j in range(5)]) for i in range(2)]
    return [fade(bite[:, :int(.8 * SR)], .001, .3), fade(tear[:, :int(1.7 * SR)], .02, .5), fade(chew[0][:, :int(1.4 * SR)], .01, .3), fade(chew[1][:, :int(1.4 * SR)], .01, .3), fade(layer((g(1, .72, 2.4), 0, 1), (chew[0], .5, .4))[:, :int(2.6 * SR)], .15, .8)]
@shot('press_break', .9)
def _():  # 0 유압 호스가 터진다, 1 압력을 이기지 못한 쇠가 길게 비틀린다, 2 기둥이 꺾이고 판이 갈라진다, 3 판 조각이 바닥에 떨어져 구른다
    C = lambda i, r, d=3: sat(rate(pick_cut('clang', i), r), d); hose = layer((crack(.3), 0, .5), (rate(pick_cut('slam', 0), 1.3), 0, .7), (steam(1.7, 31, 1500), .01, .9), (rate(pick_cut('squeak', 9), 1.2), .05, .3))
    twist = layer((bend(rate(pick_cut('groan', 1), 1)[:, :int(3 * SR)], lambda t: .8 + .28 * t), 0, 1), (bend(rate(pick_cut('squeak', 6), .5), lambda t: 1 + .3 * t), .3, .6), (lp(C(1, .5), 1800), 1.0, .4), (lp(C(0, .6), 1800), 1.7, .5))
    snap = layer((sub(.45), 0, 1), (kick(7, 1, .5), 0, .9), (C(2, .55, 4), 0, .9), (crack(.4), 0, .4), (C(3, .42), .1, .7), (rate(pick_cut('rattle', 0), .7), .2, .4), (rate(pick_cut('groan', 0), 1.3)[:, :int(2 * SR)], .1, .4), (steam(1.6, 33), .1, .3))
    fall = layer((lp(C(3, .5), 2600), 0, 1), (kick(5, 1, .6), 0, .9), (lp(C(1, .62), 2600), .42, .6), (lp(C(0, .7), 2600), .68, .4), (rate(pick_cut('rattle', 2), .8), .1, .4))
    return [fade(room(hose, .4, .6)[:, :int(1.9 * SR)], .001, .9), fade(room(twist, .45, .8)[:, :int(2.7 * SR)], .15, .4), fade(room(snap, .55, 1.4)[:, :int(3 * SR)], .001, 1.5), fade(room(fall, .5, .9)[:, :int(1.9 * SR)], .001, .8)]
@loop('hunt_bear', -19)
def _():  # 압착기의 박자로 달린다: 무거운 내려찍기, 톱니 두 칸, 그리고 빈 박에 빠지는 증기
    b = .24; n = 80; L = n * b; o = np.zeros((1, int(L * SR))); k = lp(sat(rate(pick_cut('slam', 1), .75), 3), 420); t = lp(rate(pick_cut('clang', 0), .5), 1600); c = rate(pick_cut('ratchet', 1), .9); d = lp(rate(load('Didgeridoo1_Bark1_Main_rr3.wav'), .5), 900)
    for i in range(n):
        j = i % 8
        if j in (0, 3, 6): put(o, clip(k, .5), i * b, (1, .6, .8)[j // 3])
        if j in (0, 6): put(o, clip(t, .35), i * b, .3)
        if j in (1, 2, 4): put(o, clip(c, .14), i * b, .32)
        if j == 7: put(o, steam(.3, 60 + i, 2600), i * b, .1)
        if j == 0: put(o, clip(d, 1.4), i * b, .55)
    for i in range(0, n, 16): put(o, fade(rate(pick_cut('groan', i // 16 % 3), 1.25)[:, :int(3.6 * SR)], .5, 1), i * b, .34); put(o, fade(lp(rate(pick_cut('bear_growl', 1), .6), 700)[:, :int(3 * SR)], .5, 1), (i + 8) * b, .35)
    return o

# ── 빙글이의 두 사건 (play/launch.js, rail.js) ── 인간 대포는 오르간과 북의 서커스, 유령열차는 낡은 증기와 관 울음
def drum(n, f0, f1, seed=0, q=.95):  # 작은북 굴리기: 북 녹음을 점점 촘촘하게 친다. f = 1초에 치는 횟수
    o = np.zeros((1, int((n + .6) * SR))); t, i = 0, 0
    while t < n:
        k = t / n; f = f0 + (f1 - f0) * k; x = clip(hp(rate(drop0(load(f'BDrumNew_hit_v{2 + i % 2}_rr{1 + i % 2}_Sum.wav')), q * (1.9 + .12 * ((i * 7 + seed) % 3))), 170), .13); a = int(t * SR); o[:, a:a + x.shape[1]] += x * (.35 + .65 * k); t += 1 / f; i += 1
    return o
def pipes(ms, n, r=1.0, f=3800):  # 오르간 관을 한꺼번에 분다. 기차의 기적과 팡파르
    P = []
    for m in ms: x, q = organ(m); x = rate(x, q * r); x = np.concatenate([x[:, :int(.5 * SR)]] + [fade(x[:, int(.45 * SR):int(1.7 * SR)], .05, .05)] * 5, 1); P.append((x[:, :int(n * SR)], 0, 1 / len(ms) ** .5))
    return lp(layer(*P), f)
SHOWTUNE = [(76, 2), (75, 1), (76, 2), (72, 1), (69, 3), (0, 3), (76, 1), (77, 1), (76, 1), (74, 2), (71, 1), (68, 3), (0, 3), (74, 2), (73, 1), (74, 2), (71, 1), (68, 2), (71, 1), (74, 3), (76, 1), (75, 1), (74, 1), (73, 1), (72, 1), (71, 1), (69, 3), (0, 3)]
CHORD.setdefault('H', (52, 62, 68))
loop('show_tune', -25)(lambda: bend(band(SHOWTUNE, 'MMMMHHHHHHHHHHMM', .25, bells=.38), lambda t: 1 + .012 * np.sin(t * 2 * np.pi / 12 * 3)))
@shot('show_start', .8)
def _():  # 0 공연을 알리는 팡파르: 오르간, 북, 심벌 대신 쇠판, 1 조명이 켜지는 묵직한 스위치
    F = [((57, 64, 69), 0, .26), ((57, 64, 69), .3, .16), ((59, 64, 71), .5, .16), ((60, 64, 72), .7, .5), ((62, 65, 68, 74), 1.3, .5), ((64, 68, 76), 1.95, 1.5)]
    x = layer(*[(fade(pipes(c, n + .1), .012, .08), a, .8) for c, a, n in F], *[(kick(5, 1, .9), a, .5) for a in (0, .7, 1.3, 1.95)], (drum(1.9, 9, 19, 1), 0, .5), *[(rate(pick_cut('clang', 1), 2.1)[:, :int(1.3 * SR)], a, .12) for a in (.7, 1.95)])
    on = layer((rate(pick_cut('switch', 2), .55), 0, 1), (lp(rate(pick_cut('clang', 0), .9), 2400)[:, :int(.7 * SR)], .02, .3), (kick(3, 1, .7), 0, .4)); return [fade(room(bend(x, lambda t: .97 + .012 * np.sin(t * 6)), .6, 1.1)[:, :int(4.4 * SR)], .002, 1), fade(room(on, .45, .7)[:, :int(1.2 * SR)], .001, .5)]
@shot('cannon', .92)
def _():  # 0 포신이 톱니에 걸리며 들린다, 1 심지가 탄다, 2 북이 굴러가며 관이 떨리는 발사 직전, 3 발사, 4 포신이 되돌아와 앉는다
    up = layer(*[(rate(pick_cut('ratchet', i % 3)[:, :int(.32 * SR)], .62 + .03 * (i % 4)), i * .3, .7) for i in range(9)], (bend(rate(pick_cut('groan', 1), 1.5)[:, :int(3 * SR)], lambda t: .8 + .14 * t), 0, .7), (lp(rate(pick_cut('squeak', 6), .45), 1500)[:, :int(2.6 * SR)], .2, .5))
    fuse = hp(rate(load('rain_metal.mp3', 2, 8), 1.7), 2600) * 1.0; fuse = fuse[:, :int(3.4 * SR)]; fuse = fuse * (.7 + .3 * np.sin(np.arange(fuse.shape[1]) / SR * 47) * np.sin(np.arange(fuse.shape[1]) / SR * 5.3))
    P = pipes((45, 52), 3.8, .75, 900); P = P * np.linspace(.2, 1, P.shape[1]) ** 1.5; tense = layer((drum(3.8, 11, 30, 2), 0, 1), (P, 0, .55), (bend(rate(pick_cut('rattle', 0), .8), lambda t: 1 + .2 * t), 1.6, .35), (bend(lp(rate(load('BowedPsaltery_Fs4_Main_LongBow_rr1.wav', .3, 5), .6), 2400), lambda t: .8 + .16 * t)[:, :int(3.7 * SR)], .1, .35))
    boom = layer((sub(.42), 0, 1.1), (kick(7, 1, .55), 0, 1), (sat(rate(pick_cut('slam', 1), .55), 4), 0, .8), (crack(.8), 0, .45), (lp(rate(load('thunder.mp3', .05, 3.2), 1.2), 900), .05, .7), (rate(pick_cut('clang', 2), .5), .01, .35), (steam(1.6, 71, 1100), .06, .35))
    sit = layer((rate(pick_cut('groan', 0), 1.5)[:, :int(1.4 * SR)], 0, .6), (rate(pick_cut('clang', 3), .7), .35, .5), (rate(pick_cut('ratchet', 4), .8), .5, .5)); return [fade(room(up, .4, .6)[:, :int(3 * SR)], .02, .5), fade(fuse, .15, .3), fade(room(tense, .4, .8)[:, :int(3.9 * SR)], .1, .08), fade(room(heard(boom, .6), .55, 1.8)[:, :int(3.6 * SR)], .001, 1.8), fade(room(sit, .4, .6)[:, :int(1.8 * SR)], .02, .6)]
@shot('clown_fly', .9)
def _():  # 0 바람을 가르며 옷자락이 펄럭인다(점점 가까워진다), 1 두 발로 내려앉는 충격, 2 고개가 한 바퀴 도는 태엽과 웃음, 3 대포 속에서 울리는 콧노래
    w = load('wind_howl.mp3', 2, 9); w = bend(hp(rate(w, 1.5), 260), lambda t: .8 + .5 * np.sin(min(1, t / 2.4) * np.pi))[:, :int(2.6 * SR)]; e = np.linspace(0, 1, w.shape[1]); w = peak(w, 1) * (.25 + .75 * np.sin(e * np.pi * .8) ** 2); flap = [(clip(rate(pick_cut('rabbit_cloth', i % 5), 1.3 + .1 * (i % 3)), .16), .15 + i * .11, .3 + .02 * i) for i in range(20)]
    fly = layer((w, 0, 1), *flap, (bend(pick_cut('clown_laugh', 1), lambda t: 1.35 - .12 * t)[:, :int(2.2 * SR)], .25, .28)); land = layer((sub(.55), 0, .9), (kick(5, 1, .8), 0, 1), (rate(pick_cut('board', 2), .6), .01, .7), (rate(pick_cut('tread_clown', 0), .7), 0, .7), (rate(pick_cut('rattle', 1), .9), .08, .5), (rate(pick_cut('clown_crack', 1), .8), .12, .4), (lp(rate(pick_cut('squeak', 2), .8), 2500), .3, .2))
    turn = layer((bend(pick_cut('clown_wind', 1), lambda t: 1.3 - .3 * t), 0, .8), *[(pick_cut('clown_crack', i % 3), .15 + i * .2, .45) for i in range(4)], (pick_cut('clown_laugh', 2), .95, 1), (kick(3, 1, 1.1), .92, .4)); hum = lp(rate(pick_cut('clown_tune', 0), .8), 850); hum = hp(room(hum, .7, .35), 180)
    return [fade(fly[:, :int(2.6 * SR)], .1, .3), fade(room(land, .5, .9)[:, :int(2 * SR)], .001, .9), fade(room(turn, .4, .6)[:, :int(3 * SR)], .005, .6), fade(hum[:, :int(4 * SR)], .1, .8)]
@shot('rail_run', .9)
def _():  # 0 낡은 발전기가 돌며 전조등이 켜진다, 1 관이 갈라진 기적, 2 바퀴가 처음 도는 묵직한 증기, 3 열차가 지나가며 공간 전체가 울린다, 4 등이 버티다 꺼진다, 5 식어 가는 선로의 잔광, 6 땅 밑에서 도는 이상한 기계음
    dyn = layer((bend(rate(pick_cut('ratchet', 1), .6), lambda t: .4 + .3 * t)[:, :int(2.4 * SR)], 0, .7), (bend(lp(load('motor.mp3', 0, 6), 1800), lambda t: .3 + .28 * min(2.5, t))[:, :int(2.8 * SR)], 0, .8), (rate(pick_cut('switch', 2), .6), .02, .8), (rate(pick_cut('switch', 0), .7), .7, .6), (crackle(1.6, 5, 24), .7, .3))
    wh = lambda n, r=1: layer((bend(sat(pipes((69, 73, 76, 79), n + .4, r, 4600), 1.6), lambda t: .93 + .07 * min(1, t * 5) - .05 * max(0, t - n * .75)), 0, 1), (steam(n, 81, 1500), 0, .22)); chug = lambda i, r=1.: layer((lp(steam(.34, 90 + i, 700), 3200), 0, .7), (kick(5, 1 + i % 2, .55), 0, .7), (lp(rate(pick_cut('clang', i % 3), .5), 1300)[:, :int(.4 * SR)], .02, .4))
    start = layer(*[(chug(i), a, .8) for i, a in enumerate((0, .85, 1.55, 2.1, 2.55))], (rate(pick_cut('groan', 0), .9)[:, :int(3 * SR)], 0, .6), (rate(pick_cut('clang', 3), .6), .1, .4)); R = np.linspace(0, 1, int(3 * SR)); env = np.minimum(1, R * 9) * (1 - np.clip((R - .45) / .55, 0, 1) ** .7)
    roar = layer((peak(bend(load('rumble.mp3', 0, 6), lambda t: 1.9 - .22 * t)[:, :int(3 * SR)], 1) * env, 0, .9), (peak(rate(load('gears.mp3', 0, 4), 1.2)[:, :int(3 * SR)], 1) * env, 0, .5), *[(kick(7, 1 + i % 2, .7), .1 + i * .31, .7) for i in range(4)], *[(lp(rate(pick_cut('clang', i % 4), .62), 2200), .1 + i * .31, .5) for i in range(4)], (sub(.4), .1, 1), (bend(pipes((69, 73, 76, 79), 3), lambda t: 1.06 - .2 * min(1, max(0, t - .1) * 1.6)), 0, .4), (crack(.6), .12, .4))
    die = layer((crackle(1.4, 9, 50), 0, .7), (bend(lp(load('motor.mp3', 0, 6), 1400), lambda t: max(.12, .8 - .5 * t))[:, :int(1.9 * SR)], 0, .8), (rate(pick_cut('switch', 1), .6), 1.5, .8)); cool = layer((crackle(3, 13, 14), 0, .7), *[(rate(pick_cut('tine', i % 2), 1.7 + .2 * i), .3 + .55 * i, .16) for i in range(5)], (steam(2.6, 97, 3000), 0, .16))
    odd = layer((bend(rate(pick_cut('groan', 2), .8), lambda t: 1 + .2 * np.sin(t * 2.2))[:, :int(3.6 * SR)], 0, .8), *[(lp(rate(pick_cut('ratchet', i % 4)[:, :int(.4 * SR)], .5), 1600), .4 + i * .62, .6) for i in range(5)], (pipes((45, 46), 3.4, .7, 700), .2, .35))
    return [fade(room(dyn, .4, .7)[:, :int(3 * SR)], .01, .5), fade(room(wh(1.9), .6, 1.8)[:, :int(3.6 * SR)], .03, 1.3), fade(room(start, .45, .9)[:, :int(3.6 * SR)], .02, .8), fade(room(heard(roar, .5), .5, 1.6)[:, :int(4 * SR)], .04, 1.4), fade(die, .01, .1), fade(cool[:, :int(3.2 * SR)], .02, 1), fade(room(odd, .5, 1)[:, :int(4 * SR)], .25, .9)]
@shot('glue', .8)
def _():  # 0 통에서 되직한 풀이 흘러 바닥에 퍼진다, 1 신발 밑창이 처음 달라붙는다, 2~4 떼려고 잡아당기면 길게 늘어난다, 5 끝내 뜯겨 나간다
    W = lambda i, r: lp(st('puddle', i, r), 1300); C = lambda i, r, n: lp(rate(pick_cut('rabbit_cloth', i), r), 1500)[:, :int(n * SR)]
    pour = layer(*[(W(i % 7, .3 + .04 * (i % 3)), i * .24, .6 + .1 * (i % 3)) for i in range(9)], (C(1, .45, 2), .2, .3)); stick = layer((W(2, .4), 0, 1), (kick(2, 1, 1), 0, .4), (C(0, .6, .5), .05, .5)); pull = [layer((bend(C(i, .5, 1.6), lambda t: .8 + .5 * t), 0, .9), (bend(rate(pick_cut('squeak', 3 + i), .5), lambda t: .7 + .4 * t)[:, :int(1 * SR)], .1, .25), (W(3 + i, .38), .75, .9)) for i in range(3)]
    snap = layer(*[(W(i, .5 + .1 * i), i * .07, .9) for i in range(4)], (C(4, .9, .8), 0, .9), (kick(3, 1, 1), .2, .6)); return [fade(pour[:, :int(2.6 * SR)], .05, .5), fade(stick[:, :int(.7 * SR)], .001, .3)] + [fade(x[:, :int(1.4 * SR)], .02, .3) for x in pull] + [fade(snap[:, :int(1.2 * SR)], .001, .5)]
@shot('rage_clown', .9)
def _():  # 0 변이의 완성: 태엽 노래가 기적으로 바뀐다, 1 추격을 알리는 기적과 웃음, 2~4 가속할 때 짧은 기적, 5 증기를 빼며 멎는다, 6 바퀴를 잠그고 미끄러진다, 7 벽을 들이받는다
    T = lambda k, r: rate(pick_cut('clown_tune', k), r); H = lambda ms, n, r: sat(pipes(ms, n, r, 3600), 2.2); L = lambda i, r: sat(rate(pick_cut('clown_laugh', i), r), 3)
    wake = layer((bend(T(0, .8), lambda t: 1.0 - .17 * min(4, t))[:, :int(3 * SR)], 0, .7), (bend(H((57, 61, 64, 68), 3, .8), lambda t: .6 + .16 * min(2.5, t)) * 1, .9, .9), (rate(pick_cut('ratchet', 0)[:, :int(3 * SR)], .7), .2, .4), (L(2, .55), 2.2, .6)); call = layer((bend(H((66, 70, 73, 77), 2.4, 1), lambda t: 1.12 - .16 * min(1.4, t)), 0, 1), (L(0, .62), .25, .8), (sub(.5), 0, .6), (lp(rate(pick_cut('clang', 2), .6), 1700), 0, .4))
    toot = [layer((fade(bend(H(m, .6, r), lambda t: 1.06 - .2 * t), .008, .15), 0, 1), (L(i, .8)[:, int(.2 * SR):int(.9 * SR)], .1, .5), (clip(steam(.4, 110 + i, 900), .4), 0, .3)) for m, r, i in (((69, 73, 76), 1, 0), ((66, 70, 75), .92, 1), ((71, 74, 77), 1.04, 2))]
    vent = layer((steam(1.5, 121), 0, .8), (bend(T(2, .6), lambda t: max(.3, .9 - .35 * t))[:, :int(1.6 * SR)], .05, .4), (rate(pick_cut('lock', 2), .7), 0, .4)); brake = layer((lp(sat(rate(pick_cut('squeak', 6), .75), 2), 4200)[:, :int(1.3 * SR)], 0, .8), (lp(sat(rate(pick_cut('squeak', 9), .6), 2), 3600)[:, :int(1.3 * SR)], .03, .6), (rate(pick_cut('groan', 1), 1.6)[:, :int(1.2 * SR)], 0, .4)); hit = layer((lp(sat(rate(pick_cut('slam', 1), .6), 4), 1100), 0, 1), (sat(rate(pick_cut('clang', 1), .6), 3), 0, .7), (rate(pick_cut('rattle', 0), .9), .06, .5), (T(1, .6)[:, :int(.7 * SR)], .1, .4), (sub(.55), 0, .7))
    return [fade(room(wake, .55, 1.4)[:, :int(4.6 * SR)], .1, 1.2), fade(room(call, .55, 1.5)[:, :int(3.2 * SR)], .004, 1.1)] + [room(x, .5, .5) for x in toot] + [fade(vent, .01, .4), fade(room(brake, .4, .6)[:, :int(1.5 * SR)], .01, .4), fade(room(hit, .6, .9)[:, :int(1.9 * SR)], .001, 1)]
@shot('rail_crash', .93)
def _():  # 0 열차가 들이받는 순간, 1 바퀴를 잠근 열차가 길게 미끄러지는 마찰, 2~3 몸이 바닥에 부딪혀 우그러진다, 4 쇠붙이가 흩어져 구른다, 5 마지막 조각이 멎고 구조가 내려앉는다, 6~8 흩어진 쇠붙이가 끌려와 몸에 물린다, 9 찌그러진 몸통이 펴진다, 10 쇠바퀴를 떼어 던진다, 11 쇠바퀴가 침목 위를 구른다
    C = lambda i, r, d=3: sat(rate(pick_cut('clang', i), r), d); S = lambda i, r, d=3: sat(rate(pick_cut('squeak', i), r), d); cloth = lambda i, r, n=1: lp(rate(pick_cut('rabbit_cloth', i), r), 2600)[:, :int(n * SR)]
    slam = layer((sub(.36), 0, 1.2), (kick(7, 1, .45), 0, 1), (kick(7, 2, .8), .012, .7), (sat(rate(pick_cut('slam', 1), .6), 5), 0, 1), (C(2, .55, 5), 0, .9), (C(1, .8, 4), .016, .7), (C(3, .4, 3), .05, .7), (crack(.6), 0, .6), (rate(pick_cut('rattle', 0), .8), .07, .5), (cloth(4, .7, .9), .02, .5), (rate(pick_cut('press_break', 1), 1.5)[:, :int(1.5 * SR)], .1, .55), (S(9, .7)[:, :int(1.6 * SR)], .16, .4), *[(rate(pick_cut('tine', 0), 1.1 + .3 * i), .1 + .09 * i, .14) for i in range(5)])
    n = 4.6; grind = layer((bend(lp(S(6, .6, 2), 4300), lambda t: 1.1 - .12 * t), 0, .8), (bend(lp(S(9, .5, 2), 3600), lambda t: 1.15 - .14 * t), .5, .7), (bend(lp(S(6, .5, 2), 3600), lambda t: .95 - .1 * t), 1.5, .7), (bend(lp(S(9, .42, 2), 3000), lambda t: .9 - .08 * t), 2.6, .6), (bend(rate(pick_cut('groan', 0), 1.3), lambda t: 1.1 - .1 * t)[:, :int(4 * SR)], 0, .6), (bend(load('gears.mp3', 0, 6), lambda t: max(.25, 1.2 - .22 * t))[:, :int(4.4 * SR)], 0, .4), *[(lp(rate(pick_cut('clang', i % 4), .6), 1800), .2 + i * .34 * (1 + i * .06), .4) for i in range(8)]); grind = grind[:, :int(n * SR)]; grind = grind * np.linspace(1, .25, grind.shape[1])
    drops = [layer((sub(.5 + .1 * i), 0, .7), (kick(5, 1 + i, .7), 0, 1), (sat(rate(pick_cut('drop', 0), .55 + .1 * i), 3), 0, .9), (lp(C(i, .6), 2400), .01, .6), (cloth(1 + i, .7), 0, .6), (rate(pick_cut('rattle', 1), .8 + .1 * i), .05, .5), (rate(pick_cut('clown_crack', i), .7), .06, .5)) for i in range(2)]
    bits = layer(*[(hp(rate(pick_cut('clang', i % 4), 1.3 + .7 * rng.random()), 500)[:, :int(.7 * SR)], .02 + 1.7 * rng.random() ** 1.3, .12 + .3 * rng.random()) for i in range(15)], *[(rate(pick_cut('tine', i % 2), 1.2 + rng.random()), .1 + .22 * i, .12) for i in range(6)], (rate(pick_cut('ratchet', 2), 1.4), .3, .3), (rate(pick_cut('rattle', 2), 1.1), .1, .4))
    settle = layer((lp(C(3, .55), 2200), 0, .6), (lp(rate(pick_cut('groan', 1), .8), 1600)[:, :int(2.6 * SR)], .15, .8), (bend(rate(pick_cut('clown_wind', 3), .8), lambda t: max(.25, 1 - .4 * t))[:, :int(1.6 * SR)], .2, .5), (rate(pick_cut('tine', 1), 1.6), 1.2, .14))
    pull = [layer((bend(rate(pick_cut('rattle', i), .9), lambda t: .6 + .9 * t), 0, .5), (lp(S(1 + 2 * i, .6, 2), 3000)[:, :int(.7 * SR)], .02, .4), (C(i, .72 + .1 * i), .5, 1), (kick(3, 1 + i % 2, .7), .5, .8), (rate(pick_cut('lock', i), .6), .56, .6)) for i in range(3)]
    swell = layer((bend(rate(pick_cut('press_break', 1), .9), lambda t: .7 + .25 * t)[:, :int(2 * SR)], 0, .8), (cloth(2, .5, 1.6), .1, .7), (lp(sat(rate(pick_cut('drop', 0), .5), 3), 900), .9, .8), (steam(1.2, 175, 900), .3, .3))
    throw = layer((bend(rate(pick_cut('ratchet', 1), 1), lambda t: .8 + 1.2 * t)[:, :int(.5 * SR)], 0, .5), (C(1, .9), .16, .9), (steam(.5, 181, 700), .16, .5), (kick(5, 1, .8), .16, .8)); wheel = layer((bend(load('gears.mp3', 1, 5), lambda t: 1.5 - .14 * t)[:, :int(2.6 * SR)], 0, .6), *[(lp(rate(pick_cut('clang', i % 3), .95), 2600)[:, :int(.3 * SR)], i * .17, .5) for i in range(14)], (lp(S(1, .8, 2), 3800)[:, :int(2 * SR)], .1, .3))
    return [fade(room(heard(slam, .7), .55, 1.9)[:, :int(4 * SR)], .001, 2), fade(room(grind, .45, .9)[:, :int(4.8 * SR)], .03, 1.6)] + [fade(room(heard(x, .5), .4, .7)[:, :int(1.6 * SR)], .001, .8) for x in drops] + [fade(room(bits, .5, .6)[:, :int(2.4 * SR)], .002, .8), fade(room(settle, .45, .8)[:, :int(2.8 * SR)], .002, 1.1)] + [fade(room(x, .4, .5)[:, :int(1.3 * SR)], .02, .5) for x in pull] + [fade(room(swell, .45, .7)[:, :int(2.3 * SR)], .06, .7), fade(room(throw, .35, .4)[:, :int(.95 * SR)], .004, .4), fade(wheel, .02, .5)]
@shot('rail_step', .85)
def _():  # 0~4 쇠테를 두른 발이 침목을 딛는 소리와 짧은 증기, 5~7 팔에 붙은 연결봉이 한 바퀴 도는 소리
    a = [layer((lp(sat(rate(pick_cut('tread_clown', i), .72), 2), 2600), 0, .8), (lp(rate(pick_cut('clang', i % 3), .78 + .05 * i), 2300)[:, :int(.45 * SR)], .004, .5), (lp(steam(.26, 130 + i, 900), 3600), .02, .35), (kick(3, 1 + i % 2, .7), 0, .6)) for i in range(5)]
    return [fade(x[:, :int(.6 * SR)], .001, .25) for x in a] + [fade(layer((rate(pick_cut('ratchet', i), .85)[:, :int(.6 * SR)], 0, .8), (lp(rate(pick_cut('squeak', i + 1), .7), 2600)[:, :int(.6 * SR)], .05, .5), (rate(pick_cut('clown_crack', i), .8), .2, .4)), .01, .2) for i in range(3)]
@loop('train_engine', -20)
def _():  # 낡은 증기 기관: 네 박의 증기와 이음매를 밟는 바퀴
    b = .22; n = 32; o = np.zeros((1, int(n * b * SR)))
    for i in range(n): put(o, clip(lp(steam(.3, 140 + i % 9, 600), 2600), .2), i * b, (.75, .4, .55, .4)[i % 4]); put(o, clip(kick(5, 1 + i % 2, .6), .3), i * b, .5 if i % 2 == 0 else .25)
    for i in range(0, n, 4):
        for d in (0, .09): put(o, clip(lp(rate(pick_cut('clang', i // 4 % 3), .6), 1500), .3), i * b + .1 + d, .32)
    put(o, fade(rate(pick_cut('groan', 2), 1)[:, :int(4 * SR)], .8, 1.4), 1, .3); return o
@loop('hunt_clown', -19)
def _():  # 기차가 된 서커스: 칙칙폭폭 네 박 위에서 오르간 왈츠가 박자를 놓치며 따라온다
    b = .176; n = 96; o = np.zeros((1, int(n * b * SR)));
    for i in range(n):
        j = i % 4; put(o, clip(lp(steam(.24, 160 + i % 11, 1000), 4000), .13), i * b, (.7, .3, .5, .3)[j])
        if j == 0: put(o, clip(kick(7, 1 + i // 4 % 2, .75), .32), i * b, .8)
        if j == 2: put(o, clip(lp(rate(pick_cut('clang', i // 4 % 3), .7), 1900), .2), i * b, .34)
    t = 0; T = [m for m in SHOWTUNE if m[1] < 9]
    for k in range(2):
        for m, d in T:
            if t >= n * b - .2: break
            if m: x = pipes((m - 12, m - 6), .5, 1 - .02 * (k + 1), 2600); put(o, clip(sat(x, 1.8), min(.42, d * .176 * 1.1), .008), t, .3)
            t += d * .176 * (1 + .12 * ((int(t * 5) % 3) - 1))
    for at in (7.6, 15.2): put(o, fade(bend(pipes((66, 70, 73), 1.1), lambda t: 1.08 - .14 * t), .02, .4), at, .3)
    return o
# ── 여럿이의 두 사건 (play/exhibit.js, pincer.js) ── 첫 등장은 마른 나무와 사기그릇, 집게는 공장의 쇠사슬과 톱니, 변이 뒤는 실이 뜯기고 쇠발톱이 바닥을 두드리는 소리
@shot('doll_show', .85)
def _():  # 0 집 안의 전기가 통째로 내려간다, 1 수십 개의 고개가 한꺼번에 돌아간다, 2~4 굳어 있던 관절이 하나씩 풀린다
    W = lambda i, r: hp(rate(pick_cut('doll_clack', i), r), 140); N = ['Claves1_Hit_v2_rr1_Mid.wav', 'Claves2_Hit_v1_rr1_Mid.wav', 'wood_click2_mp.wav', 'wood_click3_vl1.wav', 'LogDrumHi_MedM_v1_rr1_Sum.wav']
    off = layer((rate(pick_cut('switch', 2), .42), 0, .9), (bend(lp(load('motor.mp3', 0, 5), 900), lambda t: max(.08, .9 - .42 * t))[:, :int(2.4 * SR)], 0, .6), (sub(.5), .02, .5), (lp(rate(pick_cut('groan', 1), .7), 700)[:, :int(3 * SR)], .5, .5), (rate(pick_cut('tine', 1), .5), 1.5, .1))
    wave = layer(*[(rate(load(N[int(rng.integers(5))]), rng.uniform(.5, 1.25))[:, :int(.4 * SR)], .04 + .3 * rng.random() ** .8, rng.uniform(.35, 1)) for _ in range(26)], (lp(rate(pick_cut('board', 1), .7), 1500), .02, .5), (kick(5, 1, .6), .16, .5))
    J = [layer((bend(rate(load(f'Guiro_{g}.wav'), .5 + .08 * i), lambda t: .7 + .5 * t)[:, :int(1.1 * SR)], 0, .6), (W(i, .75), .3, .9), (lp(rate(pick_cut('squeak', 3 + i), .6), 2300)[:, :int(1 * SR)], .08, .3), (W(3, .6 + .1 * i), .62, .6)) for i, g in enumerate(('Med_rr1_Mid', 'Fast_rr1_Mid', 'Hit_rr1_Mid'))]
    return [fade(room(off, .6, 1.6)[:, :int(4.2 * SR)], .001, 1.6), fade(room(heard(wave, .4), .6, 1.2)[:, :int(2 * SR)], .001, 1)] + [fade(room(x, .4, .6)[:, :int(1.5 * SR)], .004, .5) for x in J]
@shot('claw_run', .85)
def _():  # 0 전원이 들어와 전동기가 깨어난다, 1 대차가 레일을 따라 움직인다, 2 사슬이 풀리며 집게가 천천히 내려온다, 3 톱니 한 칸, 4 빈 집게가 헛물린다, 5 사슬을 감아올린다, 6 안전핀이 빠진다
    C = lambda i, r, d=2: sat(rate(pick_cut('clang', i), r), d); G = lambda a, b, r: rate(load('gears.mp3', a, b), r); S = lambda i, r: lp(sat(rate(pick_cut('squeak', i), r), 2), 3200); chain_ = lambda n, step, k=.5: layer(*[(hp(rate(pick_cut('rattle', i % 3), .8 + .12 * (i % 4)), 260)[:, :int(.3 * SR)], i * step, k * (.7 + .3 * (i % 2))) for i in range(int(n / step))], *[(lp(C(i % 3, .8), 2000)[:, :int(.25 * SR)], i * step * 2, .22) for i in range(int(n / step / 2))])
    up = layer((bend(lp(load('motor.mp3', 0, 5), 1500), lambda t: min(1, .2 + .6 * t))[:, :int(2.4 * SR)], 0, .8), (rate(pick_cut('switch', 2), .55), 0, .9), (lp(C(1, .6), 1600), .35, .4)); roll = layer((bend(G(0, 4, .8), lambda t: 1 + .1 * np.sin(t * 5))[:, :int(2.8 * SR)], 0, .8), (S(6, .55)[:, :int(2.4 * SR)], .1, .35), (lp(load('motor.mp3', 1, 4), 1200), 0, .4), (lp(C(0, .55), 1700), 0, .6), (lp(C(2, .5), 1500), 2.4, .7))
    low = layer((chain_(3.8, .17), 0, .8), (S(9, .42)[:, :int(3.6 * SR)], .1, .5), (bend(S(6, .4), lambda t: .8 + .12 * t)[:, :int(3 * SR)], .8, .5), (lp(load('motor.mp3', 2, 6), 800)[:, :int(3.8 * SR)], 0, .4), (rate(pick_cut('groan', 2), .8)[:, :int(3.6 * SR)], .1, .5)); notch = layer((lp(C(0, .62, 3), 2400), 0, 1), (rate(pick_cut('ratchet', 4), .8)[:, :int(.4 * SR)], 0, .6), (kick(5, 1, .7), 0, .6))
    miss = layer((C(1, .7, 3), 0, .9), (C(3, .85, 3), .03, .7), (rate(pick_cut('rattle', 0), .8), .08, .6), (kick(7, 1, .7), 0, .7), (rate(pick_cut('ratchet', 2), 1.1), .5, .4)); wind = layer((chain_(2.6, .13, .45), 0, .8), (bend(G(1, 5, 1.1), lambda t: .8 + .2 * t)[:, :int(2.6 * SR)], 0, .6), (lp(C(2, .6), 1700), 2.6, .6)); pin = layer((S(2, .7)[:, :int(.7 * SR)], 0, .6), (rate(pick_cut('lock', 1), .8), .35, .9), (rate(pick_cut('ratchet', 1), 1.2)[:, :int(.7 * SR)], .5, .5), (rate(pick_cut('tine', 0), 1.9), .55, .15))
    return [fade(room(up, .4, .7)[:, :int(2.8 * SR)], .002, .7), fade(room(roll, .45, .7)[:, :int(3.2 * SR)], .01, .6), fade(room(low, .5, .9)[:, :int(4.3 * SR)], .02, .8), fade(room(notch, .4, .5)[:, :int(.9 * SR)], .001, .4), fade(room(miss, .5, .9)[:, :int(1.9 * SR)], .001, .9), fade(room(wind, .4, .6)[:, :int(3.1 * SR)], .01, .5), fade(room(pin, .3, .4)[:, :int(1.5 * SR)], .002, .5)]
@shot('claw_grab', .93)
def _():  # 0 네 발톱이 맞물려 닫힌다, 1 쇠와 쇠가 어긋나며 우는 긴 마찰, 2~4 봉제선이 한 줄씩 뜯어진다, 5 사기와 나무 부품이 바닥에 쏟아진다, 6 붙든 채로 들어 올린다
    C = lambda i, r, d=3: sat(rate(pick_cut('clang', i), r), d); S = lambda i, r, d=3: sat(rate(pick_cut('squeak', i), r), d); cloth = lambda i, r, n=1: lp(rate(pick_cut('rabbit_cloth', i), r), 3200)[:, :int(n * SR)]
    slam = layer((sub(.4), 0, 1.1), (kick(7, 1, .5), 0, 1), (sat(rate(pick_cut('slam', 1), .7), 4), 0, .8), (C(2, .5, 5), 0, .9), (C(1, .74, 4), .02, .8), (C(3, .46, 3), .06, .8), (C(0, .9, 3), .1, .5), (rate(pick_cut('ratchet', 4), 1.3), .12, .5), (cloth(4, .8, .8), .03, .5), (rate(pick_cut('rattle', 0), .8), .1, .5), (rate(pick_cut('doll_clack', 5), .8), .05, .5))
    grind = layer((bend(lp(S(6, .5, 2), 4200), lambda t: .85 + .14 * t), 0, .8), (bend(lp(S(9, .46, 2), 3600), lambda t: 1.1 - .1 * t), .3, .7), (rate(pick_cut('groan', 0), 1.2)[:, :int(3 * SR)], 0, .6), (bend(load('gears.mp3', 0, 5), lambda t: .5 + .2 * t)[:, :int(3 * SR)], 0, .35), *[(lp(C(i % 4, .6), 1900), .3 + i * .52, .4) for i in range(5)])
    rip = [layer(*[(hp(rate(load(('wood_click2_mp.wav', 'Claves1_Hit_v1_rr1_Mid.wav')[j % 2]), 1.5 + rng.random()), 700)[:, :int(.08 * SR)], .05 + j * (.075 - .003 * j), .3 + .02 * j) for j in range(9)], (bend(cloth(i, .9, 1.2), lambda t: .7 + .9 * t), 0, 1), (bend(rate(load('Guiro_Fast_rr1_Mid.wav'), .9), lambda t: .6 + t)[:, :int(.8 * SR)], .04, .4), (cloth(i + 2, .6, .8), .45, .8), (rate(pick_cut('doll_fall', i), 1.1), .62, .45)) for i in range(3)]
    fall = layer(*[(rate(pick_cut('doll_fall', i % 3), .85 + .4 * rng.random()), .02 + .16 * i, .5 + .4 * rng.random()) for i in range(7)], *[(rate(pick_cut('doll_clack', i), 1 + .2 * i), .3 + .24 * i, .4) for i in range(5)], (rate(pick_cut('tine', 0), 1.4), .5, .12), (rate(pick_cut('tine', 2), 1.8), .95, .1), (cloth(5, .5, 1.2), 0, .5))
    lift = layer((bend(lp(S(9, .44, 2), 3000), lambda t: .75 + .15 * t)[:, :int(2 * SR)], 0, .7), *[(hp(rate(pick_cut('rattle', i % 3), .9), 260)[:, :int(.3 * SR)], i * .15, .4) for i in range(13)], (cloth(1, .45, 2), .1, .6), (rate(pick_cut('groan', 2), 1.1)[:, :int(2 * SR)], 0, .5))
    return [fade(room(heard(slam, .6), .55, 1.7)[:, :int(3.6 * SR)], .001, 1.8), fade(room(grind, .5, .9)[:, :int(3.3 * SR)], .05, .9)] + [fade(room(x, .35, .5)[:, :int(1.6 * SR)], .003, .5) for x in rip] + [fade(room(fall, .5, .7)[:, :int(2.3 * SR)], .001, .8), fade(room(lift, .4, .6)[:, :int(2.3 * SR)], .03, .5)]
@shot('doll_part', .85)
def _():  # 0~2 떨어진 부품이 저 혼자 움찔거린다, 3~5 바닥을 긁으며 끌려온다, 6~8 엉뚱한 자리에 끼워져 물린다, 9 실이 팽팽하게 당겨진다
    W = lambda i, r: rate(pick_cut('doll_clack', i), r); cloth = lambda i, r, n=1: lp(rate(pick_cut('rabbit_cloth', i), r), 2400)[:, :int(n * SR)]; tw = [layer(*[(W(j % 6, .9 + .15 * i + .05 * j)[:, :int(.16 * SR)], .02 + .07 * j + .06 * (j % 2), .8 - .1 * (j % 3)) for j in range(4 + i)], (lp(rate(pick_cut('board', 0), 1.3), 1800)[:, :int(.4 * SR)], 0, .4)) for i in range(3)]
    dr = [layer((bend(rate(load('guiro_superlong.wav'), .4 + .1 * i), lambda t: .5 + .6 * t)[:, :int(1.2 * SR)], 0, .4), (cloth(i, .6, 1.2), 0, .9), (lp(rate(pick_cut('squeak', 4 + i), .5), 1900)[:, :int(1.1 * SR)], .1, .35), *[(W(j, .8)[:, :int(.14 * SR)], .15 + .27 * j, .4) for j in range(4)]) for i in range(3)]
    on = [layer((W(5, .7 + .1 * i), 0, .7), (rate(pick_cut('lock', i), .75), .1, .8), (lp(sat(rate(pick_cut('clang', i), .9), 2), 2600)[:, :int(.7 * SR)], .1, .5), (kick(3, 1, .9), .1, .7), (cloth(3 + i, 1.1, .4), .16, .5)) for i in range(3)]; thread = layer((bend(rate(load('BowedPsaltery_Gs4_Main_LongBow_rr1.wav', .3, 5), .5), lambda t: .7 + .3 * t)[:, :int(1.8 * SR)], 0, .6), (bend(cloth(2, .7, 2), lambda t: .6 + .5 * t), 0, .8), (rate(load('Guiro_Med_rr1_Mid.wav'), .7), .5, .4))
    return [fade(room(x, .3, .4)[:, :int(.9 * SR)], .001, .3) for x in tw] + [fade(room(x, .35, .5)[:, :int(1.4 * SR)], .03, .4) for x in dr] + [fade(room(x, .35, .5)[:, :int(1.1 * SR)], .001, .5) for x in on] + [fade(room(thread, .4, .6)[:, :int(2 * SR)], .06, .6)]
@shot('rage_doll', .9)
def _():  # 0 변이의 완성: 세 목소리가 한 목으로 모이고 쇠발톱이 펼쳐진다, 1 추격을 알리는 소리, 2~4 갑자기 튀어나올 때, 5 몸이 스스로 무너져 흩어진다, 6 흩어진 부품이 바닥을 미끄러져 온다, 7 다시 맞물려 일어선다
    H = lambda i, r, a=.4, n=3: sat(rate(pick_cut('doll_choir', i), r), 3)[:, int(a * SR):int((a + n) * SR)]; C = lambda i, r, d=2: sat(rate(pick_cut('clang', i), r), d); W = lambda i, r: rate(pick_cut('doll_clack', i), r); B = lambda n, r: rate(load(f'BowedPsaltery_{n}_Main_LongBow_rr1.wav', .2, 6), r)
    wake = layer((bend(H(0, .6, .3, 4), lambda t: .8 + .14 * t), 0, .8), (bend(H(1, .85, .5, 3), lambda t: 1.2 - .1 * t), .5, .6), (bend(B('Fs4', .5), lambda t: .8 + .15 * t)[:, :int(3 * SR)], 0, .35), *[(lp(C(i % 4, 1.0), 3600)[:, :int(.5 * SR)], 1.5 + .17 * i, .45) for i in range(4)], (rate(pick_cut('ratchet', 1), 1)[:, :int(1.2 * SR)], 1.3, .4), (W(5, .7), .2, .5), (rate(pick_cut('laugh', 4), .55), 2.4, .5))
    call = layer((bend(H(0, 1.15, .5, 2.4), lambda t: 1.35 - .3 * min(1.3, t)), 0, 1), (bend(H(2, .7, .4, 2.4), lambda t: 1.1 - .1 * t), .03, .8), (bend(B('Gs4', 1.4), lambda t: 1.1 - .2 * min(1.5, t))[:, :int(1.8 * SR)], 0, .4), (W(5, .8), 0, .7), (sub(.5), 0, .5), (lp(C(3, .8), 2600), .05, .4))
    burst = [layer((fade(bend(H(i, r, .6, .7), lambda t: 1.3 - .4 * t), .008, .2), 0, 1), (W(3 + i % 3, 1.1 + .1 * i), 0, .8), (rate(load('Guiro_Fast_rr1_Mid.wav'), .8 + .1 * i)[:, :int(.5 * SR)], .05, .4), (hp(C(i, 1.5), 500)[:, :int(.25 * SR)], .02, .35)) for i, r in ((0, 1.3), (1, 1.5), (2, 1.1))]
    drop_ = layer((rate(pick_cut('claw_grab', 5), 1.1), 0, 1), (rate(pick_cut('claw_grab', 2), 1.2), 0, .6), (H(2, .6, .4, 1.2), .1, .4)); slide = layer(*[(rate(pick_cut('doll_part', 3 + i % 3), 1.5 + .1 * i), .1 * i, .7) for i in range(5)], (bend(rate(pick_cut('ratchet', 0), 1.5), lambda t: .8 + .5 * t)[:, :int(1.2 * SR)], 0, .35), *[(W(i % 6, 1.3)[:, :int(.12 * SR)], .08 * i, .4) for i in range(12)])
    back = layer(*[(rate(pick_cut('doll_part', 6 + i % 3), 1 + .08 * i), .14 * i, .7) for i in range(5)], (H(1, 1.2, .5, .8), .4, .5))
    return [fade(room(wake, .55, 1.4)[:, :int(4.6 * SR)], .08, 1.2), fade(room(call, .55, 1.3)[:, :int(2.9 * SR)], .004, 1.1)] + [room(x, .45, .5) for x in burst] + [fade(room(drop_, .4, .6)[:, :int(1.9 * SR)], .001, .7), fade(room(slide, .35, .5)[:, :int(1.5 * SR)], .01, .4), fade(room(back, .35, .5)[:, :int(1.5 * SR)], .002, .5)]
@shot('claw_step', .85)
def _():  # 0~4 어긋난 다리와 등에 붙은 쇠발톱이 함께 바닥을 짚는다, 5~7 쇠발톱 끝이 바닥을 긁는다
    a = [layer((rate(pick_cut('tread_doll', i), .85), 0, .8), (hp(lp(sat(rate(pick_cut('clang', i % 4), 1.25 + .08 * i), 2), 4200), 300)[:, :int(.3 * SR)], .03, .6), (rate(load('Claves2_Hit_v1_rr1_Mid.wav'), .6 + .07 * i)[:, :int(.2 * SR)], .09, .5), (kick(3, 1 + i % 2, .9), 0, .5)) for i in range(5)]
    return [fade(x[:, :int(.5 * SR)], .001, .2) for x in a] + [fade(layer((lp(rate(pick_cut('squeak', i), r), 3000)[:, :int(.9 * SR)], 0, .8), (rate(load('Guiro_Slow_rr2_Mid.wav'), .7 + .1 * i % 1)[:, :int(.8 * SR)], 0, .4)), .03, .3) for i, r in ((2, .7), (5, .65), (8, .6))]
@loop('hunt_doll', -20)
def _():  # 박자를 세지 못하는 추격: 태엽 소리가 다섯과 일곱으로 끊기고, 빈 자리마다 여럿이 한꺼번에 숨을 들이쉰다
    b = .15; n = 105; o = np.zeros((1, int(n * b * SR))); t = 0; k = 0; P = (5, 7, 5, 3, 7, 5, 5, 3, 7, 7, 5, 5, 7, 5, 7, 5, 7, 10)
    for m in P:
        if t >= n - 1: break
        put(o, clip(kick(7, 1 + k % 2, .7), .32), t * b, .85); put(o, clip(lp(sat(rate(pick_cut('clang', k % 4), .7), 2), 2200), .25), t * b, .35)
        for j in range(m - 1): put(o, clip(rate(pick_cut('doll_clack', (j + k) % 6), .9 + .1 * (j % 3)), .13), (t + j) * b + .012 * ((j * 7 + k) % 5), .2 + .28 * (j / m))
        if k % 3 == 1: put(o, fade(bend(rate(pick_cut('doll_choir', k % 3), .8)[:, int(.5 * SR):int(1.9 * SR)], lambda u: 1.2 - .2 * u), .3, .4), t * b, .32)
        t += m; k += 1
    put(o, fade(rate(load('BowedPsaltery_Fs4_Main_LongBow_rr1.wav', .3, 6), .45)[:, :int(7 * SR)], 1.4, 2.4), .5, .14); put(o, fade(rate(load('BowedPsaltery_C4_Main_LongBow_rr1.wav', .3, 6), .45)[:, :int(7 * SR)], 1.4, 2.4), 8, .14); return o

# ── 목화의 두 사건 (play/teacup.js, clock.js) ── 첫 등장은 찻잔의 사기와 작은 종, 괘종시계는 낮은 종과 거대한 톱니, 변이 뒤는 젖은 솜 자루 같은 목이 바닥에 끌리는 소리
CLOTH = lambda i, r, n=1, f=2600: lp(rate(pick_cut('rabbit_cloth', i % 6), r), f)[:, :int(n * SR)]
IRONS = lambda i, r, d=2: sat(rate(pick_cut('clang', i % 5), r), d)
def toll(r=.5, n=5): return fade(layer((rate(pick_cut('chime', 0), r), 0, 1), (rate(pick_cut('chime', 1), r * 1.5), .005, .4), (rate(load('glock_loud_G4_01.wav'), r * .5), 0, .5), (lp(IRONS(2, r * .7), 1400), 0, .35), (sub(.45), 0, .3))[:, :int(n * SR)], .001, n * .5)
@shot('cups_stop', .88)
def _():  # 0 톱니가 물려 판이 갑자기 멎는다, 1~3 사기그릇과 받침이 덜컥거린다, 4 앞굽이 찻잔 테를 넘는다
    S = lambda i, r: lp(sat(rate(pick_cut('squeak', i), r), 2), 3400); halt = layer((bend(S(6, .7), lambda t: max(.25, 1.1 - .7 * t))[:, :int(1.5 * SR)], 0, .8), (IRONS(1, .6, 3), .02, .9), (kick(7, 1, .6), 0, .9), (rate(pick_cut('ratchet', 4), .8), .1, .5), (lp(IRONS(3, .5), 1600), .5, .6), (rate(pick_cut('groan', 1), 1)[:, :int(2 * SR)], .1, .5)); C = lambda i, r: hp(rate(load(('glass2_Fs4_Fast_1_Main.wav', 'glass3_As4_Fast_1_Main.wav', 'glass4_D5_Fast_1_Main.wav')[i]), r), 300)
    rock = [layer(*[(clip(C((i + j) % 3, .8 + .12 * j), .22, .002, .15), .02 + j * (.11 - .012 * j), .7 - .1 * j) for j in range(5)], (lp(rate(pick_cut('board', i), .8), 1600)[:, :int(.6 * SR)], 0, .5)) for i in range(3)]; over = layer((clip(C(0, .55), .5), .05, .7), (rate(pick_cut('sheep_hoof', 0), .7), .3, .9), (CLOTH(1, .6, 1), 0, .7), (kick(3, 1, .9), .3, .7))
    return [fade(room(heard(halt, .4), .45, .9)[:, :int(2.6 * SR)], .001, 1)] + [fade(room(x, .35, .5)[:, :int(.9 * SR)], .001, .4) for x in rock] + [fade(room(over, .35, .5)[:, :int(1.2 * SR)], .002, .5)]
@shot('neck_crack', .86)
def _():  # 0~4 목마디가 하나씩 어긋난다, 5~6 목이 길게 늘어나며 솔기가 당겨진다
    N = ['wood_click2_mp.wav', 'Claves2_Hit_v1_rr1_Mid.wav', 'wood_click3_vl1.wav', 'LogDrumLo_MedM_v1_rr1_Sum.wav', 'Claves1_Hit_v2_rr1_Mid.wav']; pop = [layer((lp(sat(rate(load(N[i]), .45 + .08 * i), 3), 3000)[:, :int(.4 * SR)], .02, 1), (rate(pick_cut('clown_crack', i % 3), .6 + .07 * i)[:, :int(.7 * SR)], 0, .7), (CLOTH(i, .7, .7), 0, .7), (kick(3, 1 + i % 2, .8), .02, .6)) for i in range(5)]
    pull = [layer((bend(CLOTH(i + 2, .6, 2.4, 2200), lambda t: .6 + .35 * t), 0, 1), (bend(rate(load('guiro_superlong.wav'), .32 + .06 * i), lambda t: .5 + .3 * t)[:, :int(1.8 * SR)], .05, .4), (lp(rate(pick_cut('squeak', 4 + i), .42), 1500)[:, :int(1.8 * SR)], 0, .4)) for i in range(2)]
    return [fade(room(x, .3, .4)[:, :int(.9 * SR)], .001, .4) for x in pop] + [fade(room(x, .35, .5)[:, :int(2 * SR)], .06, .6) for x in pull]
@shot('neck_drag', .85)
def _():  # 0~3 늘어진 목이 한 번씩 쓸린다, 4~5 들렸던 목이 바닥에 떨어진다, 6 천천히 들려 올라간다, 7 휘두른다, 8 내리친다, 9 문틈을 비집고 들어온다
    dr = [layer((bend(CLOTH(i, .55 + .05 * i, 1.4, 1900), lambda t: .7 + .5 * np.sin(min(1, t) * np.pi)), 0, 1), (lp(rate(load(('Cabasa1_Rub_v1_rr1_Mid.wav', 'Cabasa1_Rub_v2_rr1_Mid.wav')[i % 2]), .4), 1700)[:, :int(1.1 * SR)], .05, .5), (lp(rate(pick_cut('board', i % 3), .6), 1100)[:, :int(1 * SR)], .1, .4), *[(clip(kick(3, 1 + j % 2, .8, 420), .12), .12 + .2 * j + .03 * ((j * i) % 3), .28) for j in range(4)]) for i in range(4)]
    flop = [layer((kick(5, 1 + i, .6), 0, 1), (CLOTH(3 + i, .5, .9, 1700), 0, .9), (clip(kick(3, 1, .7), .2), .16, .6), (clip(kick(3, 2, .8), .2), .29, .4), (lp(rate(pick_cut('sheep_bell', 1), .8), 2600)[:, :int(1 * SR)], .02, .2)) for i in range(2)]
    lift = layer((bend(CLOTH(2, .42, 3, 1500), lambda t: .6 + .2 * t), 0, .9), (lp(rate(pick_cut('squeak', 9), .3), 1300)[:, :int(2.6 * SR)], .1, .6), *[(rate(pick_cut('neck_crack', j % 5), .8), .3 + .42 * j, .35) for j in range(5)]); swing = layer((fade(bend(hp(lp(load('wind.mp3', 2, 5), 1400), 160), lambda t: .6 + 2.6 * t)[:, :int(.6 * SR)], .25, .1), 0, 1), (bend(CLOTH(4, 1.1, .7), lambda t: .6 + t), 0, .7)); hit = layer((kick(7, 1, .55), 0, 1), (CLOTH(0, .55, .8), 0, .8), (rate(pick_cut('board', 1), .55), 0, .5), (clip(kick(5, 2, .8), .25), .12, .5), (rate(pick_cut('neck_crack', 1), .8), .05, .5))
    gap = layer((bend(CLOTH(5, .5, 2.4, 1700), lambda t: .8 - .15 * t), 0, 1), (lp(rate(pick_cut('squeak', 6), .35), 1500)[:, :int(2 * SR)], .1, .5), (rate(pick_cut('neck_crack', 3), .7), .7, .4), (rate(pick_cut('neck_crack', 0), .8), 1.5, .3))
    return [fade(room(x, .22, .35)[:, :int(1.35 * SR)], .12, .5) for x in dr] + [fade(room(heard(x, .5), .3, .5)[:, :int(1 * SR)], .001, .5) for x in flop] + [fade(room(lift, .3, .5)[:, :int(2.8 * SR)], .15, .8), fade(room(swing, .2, .3)[:, :int(.75 * SR)], .1, .15), fade(room(heard(hit, .6), .4, .7)[:, :int(1.3 * SR)], .001, .6), fade(room(gap, .3, .4)[:, :int(2.4 * SR)], .1, .7)]
@loop('neck_slide', -21)
def _():  # 바닥에 이어서 끌리는 마찰음. 빠르기는 끄는 빠르기에 맞춰 바뀐다
    n = 6.6; o = np.zeros((1, int(n * SR))); [put(o, fade(CLOTH(i, .45 + .05 * (i % 3), 1.8, 1500), .5, .7), i * .6, .8) for i in range(11)]; [put(o, clip(lp(rate(load(('Cabasa1_Rub_v2_rr2_Mid.wav', 'Cabasa1_Rub_v1_rr2_Mid.wav')[i % 2]), .4), 1500), .7, .2, .3), .3 + i * .73, .3) for i in range(9)]; [put(o, clip(kick(3, 1 + i % 2, .7, 380), .16), .1 + i * .47 + .1 * ((i * 5) % 3), .22) for i in range(14)]; return o
@shot('clock_run', .88)
def _():  # 0 시계가 깨어난다, 1 부품이 물린다, 2 목걸이 쇠고리가 닫힌다, 3 태엽이 급히 감긴다, 4~5 추가 지나간다, 6 바늘이 넘어간다, 7 헛돈다
    G = lambda a, b, r: rate(load('gears.mp3', a, b), r); R = lambda i, r: rate(pick_cut('ratchet', i), r)
    wake = layer((bend(G(0, 6, .6), lambda t: min(1, .25 + .4 * t))[:, :int(3 * SR)], 0, .9), (rate(pick_cut('switch', 2), .5), 0, .8), (lp(IRONS(0, .5), 1700), .4, .5), (rate(pick_cut('groan', 0), .8)[:, :int(3 * SR)], .1, .5), *[(rate(pick_cut('knock', j % 2), .5), 1 + .8 * j, .7) for j in range(3)]); fit = layer((lp(IRONS(3, .7, 3), 2600), 0, .9), (R(4, .9)[:, :int(.7 * SR)], .1, .7), (rate(pick_cut('lock', 1), .6), .35, .9), (kick(5, 1, .7), .35, .7))
    ring_ = layer((R(1, 1.2)[:, :int(.9 * SR)], 0, .6), (lp(sat(rate(pick_cut('squeak', 2), .6), 2), 2600)[:, :int(.9 * SR)], 0, .5), (IRONS(1, .55, 4), .8, 1), (kick(7, 1, .6), .8, .9), (rate(pick_cut('lock', 2), .5), .85, .8)); wind = layer(*[(R(i % 4, .9 + .09 * i)[:, :int(.4 * SR)], .32 * i, .5 + .06 * i) for i in range(8)], (bend(G(2, 8, .8), lambda t: .8 + .35 * t)[:, :int(2.9 * SR)], 0, .8), (bend(lp(load('motor.mp3', 0, 5), 1300), lambda t: .7 + .2 * t)[:, :int(2.8 * SR)], 0, .4))
    W = [layer((fade(bend(lp(load('wind.mp3', 1 + i, 4 + i), 900), lambda t: 1.2 + 1.8 * np.sin(min(1, t * 1.2) * np.pi))[:, :int(.95 * SR)], .35, .4), 0, 1), (rate(pick_cut('knock', i), .42), .42, .7), (lp(IRONS(4, .45), 900), .42, .3)) for i in range(2)]; hand = layer((rate(pick_cut('knock', 0), .7), 0, .7), (R(4, 1)[:, :int(.5 * SR)], .05, .7), (rate(pick_cut('tine', 0), .8), .4, .3), (lp(IRONS(2, .9), 2400), .4, .4)); miss = layer((IRONS(1, .7, 3), 0, .8), (bend(G(0, 5, 1), lambda t: max(.1, 1 - .3 * t))[:, :int(2.4 * SR)], .1, .7), (R(2, .8)[:, :int(1.4 * SR)], .2, .5))
    return [fade(room(wake, .4, .9)[:, :int(3.6 * SR)], .002, .8), fade(room(fit, .4, .6)[:, :int(1.5 * SR)], .001, .6), fade(room(heard(ring_, .5), .4, .8)[:, :int(2 * SR)], .001, .8), fade(room(wind, .4, .6)[:, :int(3 * SR)], .01, .4)] + [fade(room(x, .3, .6)[:, :int(1.2 * SR)], .05, .3) for x in W] + [fade(room(hand, .35, .5)[:, :int(1.2 * SR)], .001, .5), fade(room(miss, .4, .7)[:, :int(2.6 * SR)], .001, .9)]
@shot('clock_bell', .92)
def _():  # 0 시계의 낮은 종, 1 특수 작동의 첫 종(더 크고 길다), 2 종 안쪽의 목화 종
    return [room(toll(.52, 4.6), .5, 1.4), room(layer((toll(.42, 6.4), 0, 1), (toll(.63, 4), .06, .4)), .55, 1.8), fade(rate(pick_cut('sheep_bell', 3), .7)[:, :int(3 * SR)], .001, 1)]
@shot('clock_hit', .95)
def _():  # 0 추가 목을 친다(가장 큰 충돌), 1 되돌아온 두 번째, 2 목 안의 뼈대가 차례로 무너진다, 3 고리가 벌어진다
    big = layer((sub(.38), 0, 1.1), (kick(7, 1, .48), 0, 1), (sat(rate(pick_cut('slam', 1), .65), 4), 0, .8), (IRONS(2, .42, 5), 0, 1), (IRONS(1, .6, 4), .015, .7), (IRONS(3, .38, 3), .04, .8), (toll(.4, 5), .01, .7), (CLOTH(4, .8, .8), .03, .5), (rate(pick_cut('neck_crack', 1), .7), .06, .8), (rate(pick_cut('neck_crack', 3), .8), .16, .6), (rate(pick_cut('sheep_bell', 0), 1.3), .02, .3)); two = layer((kick(7, 2, .55), 0, 1), (IRONS(0, .5, 4), 0, .9), (toll(.5, 3), 0, .4), (rate(pick_cut('neck_crack', 2), .7), .04, .8), (CLOTH(1, .7, .8), .02, .5))
    fall = layer(*[(rate(pick_cut('neck_crack', j % 5), .75 + .05 * j), .05 + .17 * j - .006 * j * j, .7 + .04 * j) for j in range(8)], (CLOTH(2, .45, 2.2), .1, .8), (kick(5, 1, .6), 1.3, .9), (clip(kick(3, 1, .7), .2), 1.5, .5)); ope = layer((IRONS(1, .5, 3), 0, .9), (lp(sat(rate(pick_cut('squeak', 9), .5), 2), 2600)[:, :int(1.2 * SR)], .05, .6), (IRONS(4, .7), .9, .6))
    return [fade(room(heard(big, .6), .55, 2)[:, :int(5 * SR)], .001, 2.4), fade(room(heard(two, .5), .5, 1.2)[:, :int(2.6 * SR)], .001, 1.2), fade(room(fall, .35, .6)[:, :int(2.5 * SR)], .002, .7), fade(room(ope, .4, .8)[:, :int(2.1 * SR)], .001, .8)]
@shot('rage_sheep', .9)
def _():  # 0 변이의 완성: 꺾인 목으로 숨이 새고 울음이 거꾸로 넘어간다, 1 추격을 알린다, 2~4 짧게 터지는 울음, 5 목을 치켜들며 숨을 들이켠다, 6 늘어진 목이 풀리며 웅얼거린다
    B = lambda i, r, a=.1, n=2.4: sat(rate(pick_cut('sheep_bleat', i), r), 3)[:, int(a * SR):int((a + n) * SR)]; H = lambda i, r, n=3: lp(rate(pick_cut('sheep_breath', i), r), 2600)[:, :int(n * SR)]; D = lambda f, r: rate(load(f), r); ps = lambda k, r, n: rate(load(f'BowedPsaltery_{k}_Main_LongBow_rr1.wav', .2, 6), r)[:, :int(n * SR)]
    wake = layer((H(1, .6, 4), 0, .9), (bend(B(2, .42, .1, 4), lambda t: .6 + .22 * t), .4, .9), (bend(B(4, .36, .1, 4), lambda t: 1.1 - .12 * t), 1.1, .7), (lp(D('Didgeridoo1_Phrase1_Main.wav', .7), 900)[:, :int(4 * SR)], .2, .5), *[(rate(pick_cut('neck_crack', j), .7), .6 + .5 * j, .5) for j in range(5)], (bend(ps('Fs4', .4, 4), lambda t: .8 + .1 * t), .3, .25)); call = layer((bend(B(4, .62, .05, 2.6), lambda t: 1.3 - .35 * min(1.4, t)), 0, 1), (bend(B(2, .4, .1, 2.6), lambda t: 1.15 - .15 * t), .04, .8), (lp(D('Didgeridoo1_Bark1_Main_rr3.wav', .8), 1200), 0, .7), (sub(.5), 0, .5), (rate(pick_cut('sheep_bell', 0), .6), .02, .4))
    burst = [layer((fade(bend(B(i, r, .1, .9), lambda t: 1.35 - .5 * t), .006, .3), 0, 1), (rate(pick_cut('neck_crack', i), 1.1), 0, .6), (lp(D('Didgeridoo1_BarkDown2_Main.wav', 1), 1200)[:, :int(.7 * SR)], 0, .4)) for i, r in ((0, .75), (1, .62), (3, .85))]
    suck = layer((fade(H(0, 1.1, 1.6)[:, ::-1], .7, .1), 0, 1), (bend(CLOTH(2, .6, 1.5), lambda t: .6 + .5 * t), 0, .6), (rate(pick_cut('neck_crack', 0), .9), .15, .5), (rate(pick_cut('neck_crack', 4), 1), .6, .6), (fade(bend(B(1, .6, .2, 1.2), lambda t: .7 + .6 * t), .5, .1), .1, .6)); loosen = layer((bend(B(3, .5, .1, 2.2), lambda t: 1 - .2 * t), 0, .8), (H(2, .8, 2.4), .1, .7), (rate(pick_cut('sheep_bell', 1), .7), .3, .3))
    return [fade(room(wake, .5, 1.3)[:, :int(4.8 * SR)], .1, 1.3), fade(room(call, .5, 1.3)[:, :int(3 * SR)], .004, 1.2)] + [fade(room(x, .4, .6)[:, :int(1.4 * SR)], .003, .5) for x in burst] + [fade(room(suck, .3, .4)[:, :int(1.5 * SR)], .05, .1), fade(room(loosen, .35, .5)[:, :int(2.4 * SR)], .03, .8)]
@loop('hunt_sheep', -20)
def _():  # 고장 난 시계의 추격: 똑딱이 넷에 한 번씩 비고, 그 자리마다 무언가 끌린다. 여덟 마디마다 낮은 종
    b = .31; n = 64; o = np.zeros((1, int(n * b * SR)))
    for i in range(n):
        j = i % 4; u = i * b + (.05 if j == 2 else 0)
        if j == 3: put(o, fade(CLOTH(i // 4, .6, .5, 1700), .12, .25), u - .1, .75)
        else: put(o, clip(rate(pick_cut('knock', i % 2), .5 + .06 * (j == 1)), .4), u, (.9, .55, .7)[j]); put(o, clip(hp(IRONS(i, 1.1), 500), .08), u, .16)
        if j == 0: put(o, clip(kick(7, 1 + i // 8 % 2, .62), .4), u, .85)
        if j == 2 and i % 8 == 6: put(o, clip(kick(5, 1, .7), .3), u + b / 2, .5)
        if i % 16 == 0: put(o, toll(.44 + .03 * (i // 16 % 2), 4.4), u, .36)
        if i % 16 == 11: put(o, fade(bend(sat(rate(pick_cut('sheep_bleat', i // 16), .42), 2)[:, :int(1.8 * SR)], lambda t: 1.1 - .2 * t), .2, .7), u, .3)
    put(o, fade(rate(load('BowedPsaltery_C4_Main_LongBow_rr1.wav', .3, 6), .4)[:, :int(8 * SR)], 1.6, 2.6), 1, .15); put(o, fade(rate(load('BowedPsaltery_Fs4_Main_LongBow_rr1.wav', .3, 6), .4)[:, :int(8 * SR)], 1.6, 2.6), 10.5, .15); return o


# ── 래빗과 스타페이스의 첫 등장 (play/orgel.js, aloft.js) ── 가락은 이 게임을 위해 새로 지었다. 글로켄슈필과 유리잔 녹음을 한 음씩 이어 붙인다
TOOTH = {83: -38, 76: 26, 80: -24, 72: 14, 69: -10}  # 오르골 빗살마다 어긋난 정도(100이 반음). 같은 음은 늘 똑같이 틀린다
def comb(m, n=2.6): g, r = ring(m); x = rate(g, r * 2 ** ((TOOTH.get(m, 0) + rng.normal(0, 4)) / 1200)); return lp(fade(x[:, :int(n * SR)], .001, n * .55), 5200, 1)
STUCK = [(76, 1), (75, 1), (76, 1)]
ORGEL = [(81, 2), (84, 1), (83, 3), (80, 2), (83, 1), (81, 3), (77, 2), (81, 1), (79, 1), (77, 1), (76, 1), *STUCK, (72, 3), (81, 2), (84, 1), (83, 3), (80, 2), (83, 1), (81, 3), (77, 1), (76, 1), (74, 1), *STUCK, *STUCK, *STUCK, (76, 1), (75, 2), (74, 1), (72, 1), (71, 1), (69, 3), (0, 3)]
ORGEL_BASS = [57, 52, 52, 57, 53, 55, 52, 57, 57, 52, 52, 57, 50, 52, 52, 52, 51, 52, 57, 57]
def pin(i): return hp(clip(rate(load(('wood_click2_mp.wav', 'wood_click3_vl1.wav')[i % 2]), 1.7 + .2 * (i % 3)), .06), 900)
@loop('orgel', -25)
def _():  # 느린 왈츠. 일곱째 마디에서 바늘이 걸린 듯 같은 세 음을 되풀이하고, 겨우 빠져나온다
    b, bars = .56, len(ORGEL_BASS); n = int(bars * 3 * b * SR); o = np.zeros((1, n)); t = 0
    for m, d in ORGEL:
        if m: put(o, comb(m), t * b + rng.uniform(0, .022), .62 if m > 80 else .7)
        t += d
    for i, r in enumerate(ORGEL_BASS): put(o, comb(r + 12, 3), i * 3 * b, .4); [put(o, comb(q, 1.5), (i * 3 + 1 + k) * b + .012 * k, .17) for k, q in enumerate((r + 19 if r != 52 else r + 16, r + 24 if r != 52 else r + 19))]
    for i in range(bars * 6): put(o, pin(i), i * b / 2, .035 + .02 * (i % 6 == 0))
    x = room(np.concatenate([o, o], 1), .62, .5)[:, n:n * 2]; w = np.arange(n) / SR; i = np.arange(n) + SR * .0035 * (np.sin(2 * np.pi * w * round(n / SR * .45) / (n / SR)) + .5 * np.sin(2 * np.pi * w * round(n / SR * 1.3) / (n / SR))); return x[:, np.floor(i).astype(int) % n]
@shot('orgel_end', .7)
def _():  # 0 태엽이 풀려 늘어지다 같은 음에 걸리고, 용수철이 끊긴다, 1 멎은 뒤에 혼자 한 번 울리는 음, 2~4 회전판이 덜컥 걸리며 흔들린다
    P, t = [], 0
    for i, (m, d) in enumerate([(76, .5), (75, .56), (76, .66), (76, .3), (76, .24), (75, .9), (76, .34), (76, .2), (76, .14), (76, .12), (74, .95)]): P.append((bend(comb(m), lambda s, k=i: max(.3, 1 - .035 * k - s * .05 * k)), t, .8)); t += d
    snap = layer((bend(rate(pick_cut('ratchet', 2), 1.3), lambda s: max(.2, 1.4 - s * 1.3))[:, :int(.9 * SR)], 0, .5), (hp(rate(pick_cut('ring', 0), 1.9), 500)[:, :int(.9 * SR)], 0, .35), (rate(load('wood_click3_vl2.wav'), .6), .02, .6)); tune = layer(*P, (snap, t, .8))
    J = [layer((bend(lp(rate(pick_cut('squeak', 1 + i), .5), 2200), lambda s: max(.3, 1 - .5 * s))[:, :int(1.3 * SR)], 0, .6), (rate(pick_cut('ratchet', i), .55)[:, :int(.7 * SR)], .04, .5), (kick(3, 1 + i % 2, .7), .02, .7), (lp(IRONS(i, .55), 1300)[:, :int(1.2 * SR)], .03, .4)) for i in range(3)]
    return [fade(room(tune, .5, 1)[:, :int((t + 1.4) * SR)], .001, .9), fade(room(bend(comb(76, 3), lambda s: .74 - .03 * s), .4, 1.4)[:, :int(3.2 * SR)], .001, 1.8)] + [fade(room(x, .4, .7)[:, :int(1.5 * SR)], .002, .7) for x in J]
LULL = [(77, 2), (81, 2), (84, 3), (82, 1), (81, 2), (77, 2), (79, 4), (77, 2), (81, 2), (86, 3), (84, 1), (82, 2), (79, 2), (81, 4), (82, 2), (81, 2), (79, 2), (78, 2), (77, 3), (79, 1), (77, 4), (0, 4)]
def cup(m, n): S = {63: 'glass1_Ds4_Slow', 66: 'glass2_Fs4_Slow', 70: 'glass3_As4_Slow'}; k = min(S, key=lambda q: abs(q - m)); x = rate(load(S[k] + '_1_Main.wav', .4), 2 ** ((m - k) / 12)); return fade(hp(x, 160)[:, :int(n * SR)], min(.7, n * .3), min(1.4, n * .45))
@loop('wheel_lull', -27)
def _():  # 높은 곳에서 들려오는 자장가. 유리잔이 화음을 길게 깔고, 종이 가락을 짚는다. 끝에서 셋째 마디의 반음이 풀리지 않는다
    b = .62; total = sum(d for _, d in LULL); n = int(total * b * SR); o = np.zeros((1, n)); t = 0
    for m, d in LULL:
        if m: g, r = ring(m - 12); put(o, lp(fade(rate(g, r)[:, :int(2.8 * SR)], .004, 1.6), 3600, 1), t * b + rng.uniform(0, .03), .6); put(o, cup(m - 12, d * b + .8), t * b, .16)
        t += d
    for i in range(int(total // 4)): [put(o, cup(q, 4 * b + 1.4), i * 4 * b, .2) for q in ((65, 72), (65, 69), (65, 70), (64, 70), (65, 72), (62, 70), (63, 70), (65, 69), (66, 70), (66, 69), (65, 72), (65, 71))[i % 12]]
    return room(np.concatenate([o, o], 1), .5, 1.3)[:, n:n * 2]
@shot('head_turn', .8)
def _():  # 0~3 목이 한 눈금씩 돌아가며 걸린다, 4 천이 길게 비틀린다, 5 한 바퀴를 돌아 제자리에 물린다
    N = [layer((rate(load(f'Claves{1 + i % 2}_Hit_v1_rr1_Mid.wav'), .5 + .05 * i), 0, .8), (rate(pick_cut('ratchet', i % 3), .7 + .06 * i)[:, :int(.22 * SR)], 0, .7), (rate(load('wood_click3_vl2.wav'), .55), .025, .6), (CLOTH(i, .6, .5, 1800), 0, .5)) for i in range(4)]
    twist = layer((bend(CLOTH(2, .5, 3, 1900), lambda t: .5 + .16 * np.sin(t * 5)), 0, 1), (bend(lp(rate(load('guiro_superlong.wav'), .3), 1800), lambda t: .4 + .1 * np.sin(t * 3))[:, :int(2.4 * SR)], .1, .4)); lock = layer((rate(pick_cut('lock', 2), .6), 0, .8), (rate(load('LogDrumLo_MedM_v1_rr1_Sum.wav'), .5), .02, .9), (lp(IRONS(2, .6), 1500)[:, :int(1 * SR)], .02, .35))
    return [fade(room(x, .3, .4)[:, :int(.6 * SR)], .001, .3) for x in N] + [fade(room(twist, .35, .6)[:, :int(2.6 * SR)], .15, .8), fade(room(lock, .4, .8)[:, :int(1.6 * SR)], .001, .9)]
@shot('gondola', .8)
def _():  # 0 관람차가 삐걱이며 천천히 선다, 1 걸쇠가 풀리고 문이 열린다, 2 쇠 발판을 딛는다, 3 빈 칸이 앞뒤로 흔들린다
    S = lambda i, r, f=2400: lp(rate(pick_cut('squeak', i), r), f); halt = layer((bend(S(1, .42), lambda t: max(.3, .95 - .16 * t))[:, :int(3.4 * SR)], 0, .8), (rate(pick_cut('groan', 1), .75)[:, :int(3 * SR)], .3, .6), (kick(5, 1, .55), 2.3, .8), (lp(IRONS(3, .45), 1200)[:, :int(1.6 * SR)], 2.3, .5))
    door = layer((rate(pick_cut('lock', 1), .8), 0, .8), (bend(S(4, .6, 3200), lambda t: .8 + .22 * np.sin(t * 4))[:, :int(1.8 * SR)], .35, .8), (rate(pick_cut('door_bash', 0), .8)[:, :int(.6 * SR)], 1.65, .35)); step = layer((rate(pick_cut('step_metal', 0), .65), 0, 1), (kick(3, 1, .8), 0, .5), (CLOTH(1, .7, .7), 0, .5)); rock = layer((bend(S(7, .55), lambda t: .8 + .3 * np.sin(t * 2.6))[:, :int(2.4 * SR)], 0, .8))
    return [fade(room(halt, .4, 1)[:, :int(4.2 * SR)], .15, 1.2), fade(room(door, .35, .6)[:, :int(2.5 * SR)], .001, .5), fade(room(step, .35, .6)[:, :int(1 * SR)], .001, .5), fade(room(rock, .35, .7)[:, :int(2.6 * SR)], .1, 1)]

def save(name, x, kbps):
    x = np.asarray(x, np.float32); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[0]), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', os.path.join(OUT, name + '.mp3')], input=x.T.tobytes(), check=True)


# ── 34차: 몬스터마다 다른 걸음의 버릇(gait_*), 가까이 왔을 때의 저음, 타일 바닥, 환경 점프스케어(play/haunt.js) ──
def far_in(x): return x[:, ::-1]
def mid(x, g=8): return eq(hp(x, 75), 650, g, .6)  # 휴대폰 스피커에서도 충격이 살도록 중간 음을 올린다
def tone_down(x, a, b): return hp(lp(x, b), a)
def bounce(f, gaps, g=1., k=.72):  # 떨어진 물건이 점점 잦아들며 튀는 소리. f(i) = i번째 부딪힘
    t, P = 0, []
    for i, d in enumerate(gaps): P.append((f(i), t, g * k ** i)); t += d
    return P
def jar(ns, r, n, d=3.): return clip(sat(sum_pad([rate(load(f'BowedPsaltery_{k}_Main_LongBow_rr1.wav', .35, 5), r * q) for k, q in ns]), d), n, .002, n * .75)  # 어긋난 현을 한꺼번에 긁은 불협화음
@shot('tread_low', .95)
def _(): return [clip(layer((heard(kick(7, 1 + i % 2, (.5, .44, .55, .47)[i], 260), 1.5, 70, 420), 0, 1), (lp(rate(pick_cut('slam', i % 2), .5), 240, 1), .004, .5)), .95, .002, .7) for i in range(4)]
shot('step_tile')(lambda: [clip(layer((hp(st('floor', i, 1.16), 220), 0, 1), (hp(rate(drop0(load('wood_click_f_rr1.wav')), 1.5 + .1 * i), 900), .002, .4), (hp(st('stone', i, 1.45), 1200), .004, .35)), .4) for i in range(5)])
@shot('gait_rabbit', .8)
def _():  # 디딘 발을 끌며 발톱이 바닥을 긁는다
    G = ['guiro_long.wav', 'Guiro_Slow_rr2_Mid.wav', 'guiro_superlong.wav', 'guiro_long2.wav']
    return [fade(layer((tone_down(clip(rate(load(n), .5 + .05 * i), 1.1 + .2 * (i % 2)), 180, 3400), .05, .8), (lp(clip(rate(pick_cut('step_dirt', i), .32), 1), 1500), 0, .9), (tone_down(clip(rate(pick_cut('squeak', 6)[:, int(.3 * i * SR):], .42), .9), 200, 1800), .12, .28)), .02, .5) for i, n in enumerate(G)]
@shot('gait_star', .75)
def _():  # 구두 밑창의 쇠가 바닥에 울린다. 네 조각의 길이와 세기가 같다
    return [fade(room(layer((hp(rate(drop0(pick_cut('clang', c)), r), 420), 0, .8), (rate(drop0(load('glock_soft_C5_02.wav')), .42 + .012 * i), .004, .5), (rate(drop0(load('Cowbell1_Normal_v2_rr1_Mid.wav')), .5 + .01 * i), 0, .5)), .6, .8)[:, :int(1.25 * SR)], .001, .95) for i, (c, r) in enumerate(((2, .92), (3, .9), (2, .97), (3, .95)))]
@shot('gait_bear', .95)
def _(): return [clip(layer((heard(kick(7, 1 + i % 2, .42 + .05 * i, 200), 1.7, 60, 360), 0, 1), (lp(wood('Cajon_hit1_fff_rr1.wav', .38 + .03 * i), 500), .006, .8), (lp(rate(pick_cut('rattle', i), .5), 1600), .09, .16), (lp(rate(pick_cut('rabbit_cloth', i), .5), 700), .1, .35)), 1.5, .002, 1) for i in range(3)]
@shot('gait_clown', .75)
def _():  # 태엽이 헛돌다 엉뚱하게 되감긴다
    a, b = hp(load('Ratchet2_Fast_rr1_Mid.wav', .3, 4), 200), hp(load('Ratchet1_Slow_rr1_Mid.wav', .3, 4), 200)
    F = [(a, lambda t: .5 + 2.6 * t), (b, lambda t: 1.9 - 3 * t), (a, lambda t: 1 + .9 * np.sin(t * 31)), (b, lambda t: .6 + 1.6 * (t % .17) / .17)]
    return [clip(layer((bend(x, f)[:, :int(.62 * SR)], 0, .8), (rate(drop0(pick_cut('clown_crack', i % 3)), .8 + .1 * i), .02 + .07 * i, .7), (bend(pick_cut('squeak', 8 + i % 2), lambda t: 1.3 - 1.1 * t), .1, .3)), .62, .004, .25) for i, (x, f) in enumerate(F)]
@shot('gait_sheep', .7)
def _():  # 긴 목의 마디가 하나씩 밀리며 마른 가죽과 뼈가 쓸린다
    return [fade(layer((tone_down(bend(pick_cut('squeak', c), lambda t, r=r: r * (.55 + .5 * np.sin(t * 2.4) ** 2)), 170, 2400)[:, :int(1.6 * SR)], .05, .7), *[(rate(drop0(load(f'wood_click3_vl{1 + j % 2}.wav')), .5 + .07 * j), .12 + j * (.23 - .018 * j), .55 - .06 * j) for j in range(5)], (lp(RUB(i, .42), 1800)[:, :int(1.5 * SR)], 0, .4)), .05, .6) for i, (c, r) in enumerate(((1, .6), (2, .52), (7, .58), (0, .66)))]
@shot('gait_doll', .75)
def _():  # 작은 관절 여럿이 제각각 부딪친다
    q = np.random.default_rng(34); N = ['Claves1_Hit_v2_rr1_Mid.wav', 'Claves2_Hit_v1_rr1_Mid.wav', 'wood_click2_mp.wav', 'wood_click3_vl1.wav', 'glock_soft_G5_01.wav']; out = []
    for n in (3, 4, 2, 5, 3): t, P = 0, []; [P.append((clip(rate(drop0(load(N[int(q.integers(5))])), q.uniform(.7, 1.7)), .22), t := t + q.uniform(.015, .13), q.uniform(.35, 1))) for _ in range(n)]; out.append(hp(layer(*P), 240)[:, :int((t + .3) * SR)])
    return out
# 떨어지는 물건. 첫 순간이 가장 크고 날카롭다
# 유리가 깨지는 실제 녹음 셋(CC BY 3.0)과 유리를 치는 녹음(Kenney, CC0). 휴대폰 스피커에서도 날카롭게 들리도록 3kHz대를 올린다
SMASH = lambda i, r=1., d=3: sat(eq(lp(hp(rate(drop0(load(f'glass_break_{i}.ogg')), r), 260), 11000), 3200, 6, .8), d)
KNOCK = lambda i, r=1.: rate(drop0(load(f'impactGlass_heavy_00{i}.ogg')), r)
@shot('fall_glass', .97)
def _():  # 병과 액자: 바닥을 치는 순간 터지고, 조각이 튀어 흩어진 뒤 하나씩 멎는다
    q = np.random.default_rng(5); T = ['glock_loud_C7_01.wav', 'glock_loud_Gs6_01.wav', 'glass4_D5_Fast_1_Main.wav']; sh = lambda: clip(hp(rate(drop0(load(T[int(q.integers(3))], 0, 1.2)), q.uniform(1.6, 3.4)), 1500), q.uniform(.05, .22), .0006)
    def one(a, b, c, r): return fade(room(layer((SMASH(a, r, 5), 0, 1), (SMASH(b, r * .92), .006, .7), (KNOCK((0, 1, 3)[c - 1], .8), 0, .7), (SMASH(c, r * 1.12), .11, .5), (SMASH(3, 1.35 * r), .27, .3), (SMASH(1, 1.6 * r)[:, :int(.3 * SR)], .46, .16), *[(sh(), .1 + 1.1 * q.random() ** 1.6, q.uniform(.05, .17)) for _ in range(16)]), .85, .5)[:, :int(1.9 * SR)], .0006, .8)
    return [one(1, 2, 3, 1), one(2, 1, 3, .94), one(1, 3, 2, 1.07)]
@shot('glass_burst', .97)
def _():  # 어딘가의 큰 유리창이 통째로 무너진다: 터지고, 큰 조각이 떨어져 다시 깨진다
    def one(r, at): return fade(room(layer((SMASH(1, .72 * r, 6), 0, 1), (SMASH(2, .8 * r, 4), .01, .9), (KNOCK(1, .5), 0, .8), (crack(.35), 0, .4), *[(SMASH(1 + i % 3, r * (.8 + .13 * i)), t, .8 - .11 * i) for i, t in enumerate(at)]), .8, 1.1)[:, :int(2.8 * SR)], .0006, 1.3)
    return [one(1, (.16, .34, .6, .95, 1.3)), one(.92, (.1, .42, .55, 1.05, 1.5)), one(1.08, (.24, .3, .74, 1.2))]
@shot('baby_cry', .97)
def _():  # 아기 울음(ESC-10의 CC0 녹음). 음높이는 바꾸지 않는다. 첫 소리부터 울음이 터진다. 0~4 크게 우는 소리, 5~6 잦아드는 소리
    def one(f, a, b, d=2.2, wet=.6): return fade(room(sat(eq(clean(hp(load(f + '-20.wav', a, b), 210), 1.3), 1500, 3, .8), d), wet, 1.3), .012, .5)
    return [one('3-152007-B', .1, 5), one('3-152007-D', .85, 5), one('4-185575-B', 0, 5), one('3-151080-A', .5, 5), one('4-185575-C', .05, 4.4), one('3-151081-B', 1.0, 5, 1.4, .5), one('2-66637-B', .5, 4.6, 1.4, .5)]
@shot('fall_wood', .97)
def _():  # 나무 상자와 선반 물건
    return [fade(room(layer(*bounce(lambda i, k=k: clip(layer((wood(('Cajon_hit1_fff_rr1.wav', 'Cajon_hit3_f_rr1.wav')[(i + k) % 2], .72 + .1 * k + .12 * i), 0, 1), (rate(drop0(pick_cut('slam', 1)), .95 + .15 * i), 0, .8 if i < 1 else .2), (hp(crack(.2), 900), 0, .7 if i < 1 else 0), (wood('Claves1_Hit_v3_rr1_Mid.wav', .5 + .1 * i), .004, .5)), .7), g)), .75, .5)[:, :int(1.8 * SR)], .0008, .5) for k, g in enumerate(((.24, .15, .1, .07), (.31, .12, .08, .05, .04), (.2, .2, .11)))]
@shot('fall_metal', .97)
def _():  # 양철통, 쟁반, 공구
    return [fade(room(layer(*bounce(lambda i, k=k: clip(layer((rate(drop0(pick_cut('clang', (k + i) % 5)), 1.15 + .2 * i + .1 * k), 0, 1), (rate(drop0(load(f'Cowbell{1 + k % 2}_Normal_v2_rr1_Mid.wav')), 1.1 + .15 * i), 0, .6), (hp(crack(.15), 1500), 0, .7 if i < 1 else 0), (rate(pick_cut('rattle', i % 4), 1.1), .02, .35)), 1.1, .0008), g)), .8, .9)[:, :int(2.4 * SR)], .0008, .9) for k, g in enumerate(((.27, .19, .13, .1, .07), (.36, .2, .12, .08), (.22, .16, .16, .1, .06, .05)))]
@shot('roll', .6)
def _():  # 0 쇠붙이가 구르다 멎는다, 1 나무 조각이 구른다, 2 유리병이 구른다
    F = [('Cowbell1_Muted_v2_rr1_Mid.wav', 1.6), ('Claves2_Hit_v1_rr1_Mid.wav', .8), ('glock_soft_G6_01.wav', .8)]; out = []
    for n, r in F: q = np.random.default_rng(len(out)); t, P = 0, []; [P.append((clip(rate(drop0(load(n)), r * q.uniform(.92, 1.1)), .16), t := t + .075 + .011 * i, max(.08, .8 - .034 * i) * q.uniform(.6, 1))) for i in range(18)]; out.append(fade(layer(*P, (tone_down(clip(rate(load('guiro_superlong.wav'), .5), 2.2), 200, 1600), 0, .25)), .01, .5))
    return out
@shot('door_boom', .97)
def _():  # 문이 틀을 때린다: 묵직한 충격, 뒤늦게 떨리는 경첩과 문고리
    return [fade(room(mid(layer((drop0(pick_cut('slam', k % 2)), 0, 1), (sub(.42 + .05 * k), 0, .5), (wood('Cajon_hit1_fff_rr1.wav', .8), 0, .8), (hp(crack(.25), 500), 0, .7), (rate(pick_cut('rattle', 4 + k % 2), .8), .05, .5), (rate(pick_cut('squeak', 8 + k % 2), .7), .22, .22))), .7, 1.1)[:, :int(2.3 * SR)], .0008, 1.2) for k in range(3)]
@shot('cabinet', .95)
def _():  # 0, 1 문짝이 벌컥 열린다: 녹슨 경첩 뒤의 쇠 부딪힘. 2~4 안에서 흔들린다. 5 문짝이 도로 닫힌다
    op = [fade(room(layer((hp(rate(pick_cut('squeak', c)[:, :int(.9 * SR)], 2.3), 350), 0, .55), (rate(drop0(pick_cut('clang', m)), 1.05), .2, 1), (rate(drop0(pick_cut('slam', 1)), 1.4), .2, .8), (jar((('C4', 1), ('Fs4', 1.02)), 1.9, .8), .2, .5), (rate(pick_cut('rattle', 1), .9), .3, .5), (rate(pick_cut('squeak', c), .8), .5, .35)), .7, .7)[:, :int(2 * SR)], .001, .8) for c, m in ((3, 1), (7, 4))]; op = [mid(x) for x in op]
    sh = [clip(layer(*[(rate(drop0(pick_cut(('rattle', 'lock')[j % 2], (0, 2)[j % 2])), .8 + .1 * j), .11 * j + .02 * (j % 3), 1 - .1 * j) for j in range(n)], *[(wood('Cajon_hit3_f_rr1.wav', .9 + .06 * j), .11 * j, .7) for j in range(n)]), .18 + .11 * n + .2) for n in (3, 5, 4)]
    return op + [mid(x) for x in sh] + [clip(layer((hp(rate(pick_cut('squeak', 3), 1.6), 300)[:, :int(.3 * SR)], 0, .4), (rate(drop0(pick_cut('slam', 1)), 1.5), .26, 1), (rate(drop0(pick_cut('clang', 4)), 1.2), .26, .5)), 1.3)]
@shot('hollow', .85)
def _():  # 캐비닛 안쪽에서 난다: 0 숨이 거꾸로 빨린다, 1 태엽이 혼자 돈다, 2 여럿이 속삭이다 끊긴다
    w, v = load('whisper.mp3'), load('voices.mp3'); return [fade(helmet(layer((far_in(rate(pick_cut('sheep_breath', 1), 1.3)), 0, 1), (rate(v[:, int(2 * SR):int(5 * SR)], .45), .3, .7))), .05, .1)[:, -int(2.4 * SR):], fade(helmet(layer((bend(hp(load('Ratchet1_Fast_rr1_Mid.wav', .3, 4), 160), lambda t: .8 + .7 * np.sin(t * 3)), 0, 1), (rate(pick_cut('tine', 1), .5), .5, .6), (rate(pick_cut('tine', 2), .53), .52, .6))), .02, .4)[:, :int(2.2 * SR)], fade(helmet(sat(layer((w[:, int(1 * SR):int(3.2 * SR)], 0, 1), (rate(w[:, int(4 * SR):int(7 * SR)], 1.3), .1, .8), (rate(v[:, int(1 * SR):int(4 * SR)], 1.4), .1, .5)), 3)), .02, .01)[:, :int(1.9 * SR)]]
@shot('shortout', .95)
def _():  # 전등이 나간다: 불꽃이 튀고 낮은 진동이 남는다
    m = load('motor.mp3', 1, 9); hum = lambda r, n: clip(hp(sat(eq(rate(m, r), 110 * r, 10, 2), 9), 110), n, .01, n * .7)
    return [fade(room(layer((sat(crackle(.5, 60 + i, 150), 6), 0, 1), (rate(drop0(pick_cut('switch', i % 3)), .6), 0, .8), (hp(crack(.2), 1200), 0, .7), (hum(1.1 + .2 * i, 1.9), .03, .4), (sat(crackle(1.2, 70 + i, 26), 4), .4, .4)), .7, .6)[:, :int(2.3 * SR)], .0008, 1) for i in range(3)]
@shot('toy_wrong', .85)
def _():  # 귀여운 가락과 전혀 맞지 않는 음이 함께 울린다
    T = lambda k, r, w: bend(pick_cut('clown_tune', k), lambda t: r * (1 + w * np.sin(t * 6)) * (1 - .06 * t)); return [fade(sat(room(layer((T(k, a, .02), 0, 1), (T(k, a * 1.06, .05), .03, .8), (jar(j, .75, 2.4, 2), .5, .35), (rate(pick_cut('laugh', 4), .7), 1.1, .3)), .5, .4), 1.8)[:, :int(3.2 * SR)], .004, .5) for k, a, j in ((1, 1.2, (('C4', 1), ('D4', .96))), (2, .8, (('Gs4', .7), ('D4', 1))), (3, 1.4, (('Fs4', 1), ('C5', .74))))]
@shot('tv_burst', .95)
def _():  # 잡음이 터지고 늘어진 목소리가 섞인다
    r, v = load('radio.mp3', 0, 4), load('voices.mp3'); r = np.concatenate([r, r[:, ::-1]], 1); L = pick_cut('laugh', 6)
    def one(i): n = 3.1 + .4 * i; x = clip(r[:, int(.4 * i * SR):], n, .0008, .03); g = np.repeat(np.random.default_rng(i).choice([1, 1, 1, .25, .05], int(n * 14) + 1), SR // 14 + 1)[:x.shape[1]]; return clip(layer((sat(hp(x, 300) * signal.convolve(g, np.hanning(200) / 100, 'same'), 3), 0, 1), (eq(sat(bend(v[:, int((1 + 2 * i) * SR):], lambda t: 1.15 - .8 * min(1, t / 2.4) + .12 * np.sin(t * 19)), 4), 1500, 8, 1)[:, :int(2.4 * SR)], .25, .8), (sat(rate(L, .6), 4), 1.4, .4), (rate(drop0(pick_cut('switch', 2)), .7), 0, .8)), n, .0008, .02)
    return [one(0), one(1)]
@shot('ride_wake', .97)
def _():  # 거대한 기계가 갑자기 깨어난다: 접점이 물리고, 축이 끌리고, 바닥이 떤다
    m, g = load('motor.mp3', 0, 12), load('gears.mp3', 0, 14); return [fade(room(mid(layer((sub(.32), 0, .6), (rate(drop0(pick_cut('clang', c)), .55), 0, 1), (rate(drop0(pick_cut('switch', 2)), .4), 0, .7), (bend(lp(m, 900), lambda t: .22 + .5 * min(1, t / 2.6))[:, :int(5 * SR)], .15, .9), (bend(g, lambda t: .2 + .42 * min(1, t / 3))[:, :int(4.8 * SR)], .3, .7), (rate(pick_cut('groan', k)[:, :int(4 * SR)], .8), .4, .8), (sub(.26), .9, .4), (sub(.28), 1.7, .3))), .6, 1.4)[:, :int(5.2 * SR)], .001, 1.8) for c, k in ((1, 0), (4, 2))]
@shot('crash_far', .97)
def _():  # 등 뒤의 커다란 쇠 부딪힘
    return [fade(room(layer((rate(drop0(pick_cut('clang', c)), r), 0, 1), (rate(drop0(pick_cut('clang', (c + 2) % 5)), r * 1.19), .05, .8), (mid(rate(drop0(pick_cut('slam', 1)), .8)), 0, .6), (sub(.38), 0, .3), (rate(pick_cut('rattle', 0), .7), .25, .5), (rate(drop0(pick_cut('clang', 3)), r * 1.5), .55, .4)), .85, 1.8)[:, :int(3.4 * SR)], .001, 1.9) for c, r in ((1, .62), (0, .7), (4, .55))]
@shot('in_wall', .85)
def _():  # 천장과 벽 안쪽: 0 무언가 길게 끌린다, 1 빠르게 기어간다, 2 세 번 긁는다, 3 안에서 몸으로 받는다
    q = np.random.default_rng(9); M = lambda x, f=1500: tone_down(x, 90, f); s = rate(load('guiro_superlong.wav'), .33); d = [lp(rate(pick_cut('step_dirt', i), .5), 1200) for i in range(4)]
    run = layer(*[(rate(wood('Cajon_hit3_mp_rr1.wav', 1), q.uniform(.9, 1.3)), .085 * i + q.uniform(0, .02), q.uniform(.4, 1) * (1 - i / 30)) for i in range(22)], (M(rate(load('guiro_long2.wav'), .8), 2200), .1, .5)); run = mid(run, 12); claw = layer(*[(M(clip(rate(load('Guiro_Med_rr1_Mid.wav'), .55 + .05 * i), .5), 3000), .62 * i, 1 - .1 * i) for i in range(3)])
    return [fade(M(layer((s[:, :int(3 * SR)], 0, .8), (d[0], .1, .9), (d[1], 1, .8), (d[2], 1.9, .8), (lp(rate(pick_cut('groan', 2), 1.1), 700)[:, :int(3 * SR)], 0, .5))), .2, .8), clip(M(run), 2.3), clip(claw, 2), clip(M(layer((sub(.5), 0, .8), (wood('Cajon_hit1_fff_rr1.wav', .5), 0, 1), (rate(pick_cut('board', 1), .7), .1, .5), (rate(pick_cut('rattle', 1), .6), .08, .3)), 1900), 1.4)]

def make(name):
    if name in LOOPS:
        f, db = LOOPS[name]; x = level(f(), db); save(name, x, 112); return name, {'loop': round(x.shape[1] / SR, 2)}
    f, top = SHOTS[name]; at, marks, seg = .05, [], []
    for x in f():
        if name.startswith('step_') or name in ('laugh', 'whisper', 'squeak', 'board', 'drop'): x = limit(x * 10 ** ((-19 - loud(x)) / 20), top)
        x = fade(peak(x, top) if name not in ('laugh', 'whisper') else x, .004, min(.12, x.shape[1] / SR * .25)); d = x.shape[1] / SR; marks.append([round(at, 3), round(d, 3)]); seg += [x, np.zeros((x.shape[0], int(.15 * SR)))]; at += (x.shape[1] + int(.15 * SR)) / SR
    x = np.concatenate([np.zeros((seg[0].shape[0], int(.05 * SR))), *seg], 1); save(name, x, 112 if x.shape[0] == 1 else 160); return name, {'cuts': marks}


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); path = os.path.join(OUT, 'index.json'); index = json.load(open(path)) if os.path.exists(path) else {}
    names = sys.argv[2:] or [*LOOPS, *SHOTS]
    with ThreadPoolExecutor(4) as pool: index.update(pool.map(make, names))
    json.dump(dict(sorted(index.items())), open(path, 'w'), separators=(',', ':')); print(len(names), '개', round(sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) / 1e6, 2), 'MB')
