"""Starlight Land 재질 텍스처 생성기. 이어 붙여도 경계가 없는 512px 타일을 층마다 계산해 세로 띠 3장으로 저장한다.
사용: python3 tools/textures.py   (numpy, pillow 필요)
color.webp = 색(정점 색과 곱해지므로 밝은 중간 톤), height.webp = 높이(노멀 계산용), rough.webp = 거칠기
층 순서는 js/world/materials.js의 LAYERS와 같아야 한다."""
import numpy as np
from PIL import Image
N = 512
Y, X = np.mgrid[0:N, 0:N] / N
seed = [1]

def noise(beta=2.0, lo=1, hi=256, ax=1.0, ay=1.0):
    """주기적인 잡음 0..1. beta가 클수록 부드럽고, ax/ay로 한쪽 방향으로 늘인다."""
    seed[0] += 1; rng = np.random.default_rng(seed[0])
    fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')
    f = np.hypot(fx * ax, fy * ay); amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1e-6) ** (-beta / 2 - .5), 0)
    v = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * amp).real; v = (v - v.mean()) / v.std()
    return np.clip(.5 + v * .2, 0, 1)

def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = t[..., None] if np.ndim(a) == 1 or np.ndim(a) == 3 else t; return a * (1 - t) + b * t
def rgb(*c): return np.array(c, float) / 255
def cells(n):
    """보로노이: 가장 가까운 점 거리, 두 번째와의 차, 셀 번호"""
    seed[0] += 1; rng = np.random.default_rng(seed[0]); p = rng.random((n, 2)); d1 = np.full((N, N), 9.); d2 = d1.copy(); idx = np.zeros((N, N), int)
    for i, (px, py) in enumerate(p):
        dx = np.abs(X - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(Y - py); dy = np.minimum(dy, 1 - dy); d = np.hypot(dx, dy)
        near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); d1 = np.where(near, d, d1); idx = np.where(near, i, idx)
    return d1, d2 - d1, idx
def blocks(cols, rows, shift=.5, gap=.05, wobble=.0):
    """벽돌 쌓기: 가장자리 0 → 안쪽 1, 벽돌마다 다른 난수 두 개"""
    w1, w2 = (noise(2, 2, 20) - .5) * wobble, (noise(2, 2, 20) - .5) * wobble
    v = (Y + w1) * rows; r = np.floor(v).astype(int) % rows; u = (X + w2) * cols + r % 2 * shift; c = np.floor(u).astype(int) % cols
    fu, fv = u - np.floor(u), v - np.floor(v); ex = np.minimum(fu, 1 - fu) / cols; ey = np.minimum(fv, 1 - fv) / rows; g = gap / rows
    rng = np.random.default_rng(rows * 100 + cols); t = rng.random((rows, cols, 2)); return sm(g * .5, g * 1.6, np.minimum(ex, ey)), t[r, c, 0], t[r, c, 1], fu, fv
def cracks(n, w): _, e, _ = cells(n); e = e + (noise(1.6, 8, 128) - .5) * .02; return 1 - sm(0, w, np.abs(e))

def plaster():
    big, fine, st = noise(2.4), noise(.8, 30), noise(2, 2, 60, .5, 6); peel = sm(.68, .72, noise(2.2, 3) * .75 + fine * .25); cr = cracks(9, .006) * sm(.45, .6, big)
    c = mix(rgb(222, 218, 208), rgb(150, 142, 130), sm(.35, .8, big) * .6); c = mix(c, rgb(120, 110, 98), sm(.5, .85, st) * .55); c = mix(c, rgb(172, 128, 104), peel * .8); c = mix(c, rgb(50, 46, 42), cr * .8)
    return c * (.93 + fine[..., None] * .14), .6 + (fine - .5) * .16 - peel * .28 - cr * .35 + big * .1, .86 - st * .1 + peel * .08
def brick():
    m, a, b, *_ = blocks(8, 24, gap=.10, wobble=.006); fine, big = noise(.9, 20), noise(2.2); stain = sm(.5, .8, noise(2, 2, 40, .6, 4))
    c = mix(rgb(196, 160, 142), rgb(236, 206, 188), a); c = mix(c, rgb(120, 84, 76), (b > .8) * .7); c = c * (.8 + fine[..., None] * .4); c = mix(rgb(150, 146, 138) * (.8 + fine[..., None] * .3), c, m); c = mix(c, rgb(70, 64, 60), stain * .5 + sm(.55, .8, big) * .25)
    return c, m * (.55 + a * .18) + fine * .22, .9 - m * .1
def boards(rows, vertical=False, bevel=.05):
    global X, Y
    if vertical: X, Y = Y, X
    v = Y * rows; r = np.floor(v).astype(int) % rows; f = v - np.floor(v); t = np.random.default_rng(rows).random((rows, 3)); j = (X + t[r, 0]) % 1; joint = 1 - sm(.002, .006, np.minimum(j, 1 - j))
    e = sm(0, bevel, np.minimum(f, 1 - f)) * (1 - joint); out = e, t[r, 1], f, r
    if vertical: X, Y = Y, X
    return out
def siding():
    e, t, f, _ = boards(10); g, chip, big = noise(1.2, 8, 256, 2, .15), noise(1.8, 6), noise(2.3); worn = sm(.64, .70, chip * .7 + g * .3 + (1 - e) * .1)
    paint = mix(rgb(226, 222, 212), rgb(176, 170, 158), t * .6) * (.88 + g[..., None] * .2); wood = mix(rgb(150, 128, 106), rgb(92, 76, 62), g); c = mix(paint, wood, worn); c = mix(c, rgb(60, 54, 48), (1 - e) * .75 + sm(.55, .85, big) * .3)
    return c, f * .28 + e * .4 + g * .12 - worn * .10, .78 + worn * .14
def wood():
    g, b = noise(1.3, 6, 256, 2.2, .1), noise(2, 2, 30, 2, .3); ring = .5 + .5 * np.sin((X * 14 + (b - .5) * 5) * 2 * np.pi); cr = sm(.70, .78, noise(1.6, 10, 200, 3, .06))
    c = mix(rgb(224, 198, 168), rgb(150, 124, 100), g * .8 + ring * .2); c = mix(c, rgb(160, 158, 150), sm(.45, .75, b) * .5); c = mix(c, rgb(44, 36, 30), cr); return c, .5 + g * .3 + ring * .06 - cr * .5, .8 + g * .12
def paintmetal():
    ch, fine, st = noise(1.9, 3), noise(.8, 40), noise(2, 2, 50, .4, 5); k = ch * .8 + fine * .2; rust = sm(.70, .76, k); halo = sm(.60, .69, k); drip = sm(.62, .85, st) * .5
    c = mix(rgb(226, 226, 224), rgb(186, 184, 180), noise(2)); c = mix(c, rgb(166, 108, 70), np.maximum(halo * .55, drip)); c = mix(c, mix(rgb(128, 70, 42), rgb(70, 42, 32), fine), rust); return c, .6 - rust * .16 + fine * (.05 + rust * .25), .42 + halo * .2 + rust * .32
def rust():
    a, f, p = noise(1.9, 3), noise(.8, 24), noise(1.4, 10); c = mix(rgb(206, 156, 128), rgb(128, 92, 78), sm(.3, .7, a)); c = mix(c, rgb(232, 186, 146), sm(.6, .75, p) * .6); c = mix(c, rgb(72, 52, 46), sm(.62, .72, 1 - p) * .7); return c * (.8 + f[..., None] * .4), .4 + a * .2 + f * .3 - sm(.62, .72, 1 - p) * .2, .82 + f * .14
def shingles():
    rows, cols = 12, 10; v = Y * rows; r = np.floor(v).astype(int) % rows; f = v - np.floor(v); u = X * cols + r % 2 * .5; q = np.floor(u).astype(int) % cols; fu = u - np.floor(u); t = np.random.default_rng(3).random((rows, cols, 2)); a, b = t[r, q, 0], t[r, q, 1]
    side = sm(.0, .05, np.minimum(fu, 1 - fu)); low = sm(0, .10, 1 - f - b * .08); g = noise(1.2, 10, 256, 1.4, .3); moss = sm(.6, .72, noise(2, 3)); c = mix(rgb(218, 214, 210), rgb(140, 136, 134), a) * (.8 + g[..., None] * .35); c = mix(c, rgb(40, 38, 38), (1 - side * low) * .85); c = mix(c, rgb(120, 136, 92), moss * .45)
    return c, (f * .5 + .3 + b * .08) * side * low + g * .1, .84 + g * .1 - moss * .02
def corrugated():
    w = .5 + .5 * np.cos(X * 16 * 2 * np.pi); st, ch, f = noise(2, 2, 60, .3, 5), noise(1.9, 3), noise(.8, 40); r = sm(.55, .68, ch * .6 + st * .4); seam = 1 - sm(.003, .008, np.abs(Y - .5)); c = mix(rgb(216, 218, 218), rgb(170, 170, 168), 1 - w); c = mix(c, mix(rgb(176, 108, 66), rgb(96, 58, 42), f), r * .9); c = mix(c, rgb(40, 38, 38), seam * .7)
    return c, w * .8 + f * .03 - seam * .2, .45 + r * .35
def ashlar():
    m, a, b, *_ = blocks(4, 7, gap=.045, wobble=.012); f, big, p = noise(1.1, 10), noise(2.2), noise(1.5, 6); st = sm(.5, .8, noise(2, 2, 40, .5, 4)); c = mix(rgb(222, 220, 216), rgb(166, 164, 164), a) * (.82 + f[..., None] * .32); c = mix(rgb(96, 94, 92), c, m); c = mix(c, rgb(74, 78, 70), st * .5 + sm(.58, .75, big) * .3)
    return c, m * (.5 + b * .14) + f * .18 + p * .12, .88 - m * .06
def asphalt():
    d, e, i = cells(1400); st = 1 - sm(.004, .017, d); f, big = noise(.6, 40), noise(2.2); cr = np.maximum(cracks(6, .007), cracks(14, .003) * sm(.5, .6, big)); t = np.random.default_rng(5).random(1400)[i]; c = mix(rgb(172, 172, 174), rgb(226, 224, 218), st * t); c = c * (.78 + f[..., None] * .4); c = mix(c, rgb(110, 110, 112), sm(.5, .75, big) * .6); c = mix(c, rgb(36, 36, 36), cr); return c, .4 + st * .25 + f * .16 - cr * .4, .82 - sm(.5, .7, big) * .35
def pavers():
    m, a, b, *_ = blocks(10, 14, gap=.09, wobble=.010); f, big = noise(1, 12), noise(2.1, 1, 40); lost = (b > .965); c = mix(rgb(218, 212, 206), rgb(150, 144, 142), a) * (.8 + f[..., None] * .36); c = mix(c, rgb(170, 140, 124), (b > .7) * .35); dirt = rgb(84, 80, 70) * (.8 + f[..., None] * .4); c = mix(dirt, c, m * (1 - lost)); c = mix(c, rgb(92, 104, 72), (1 - m) * sm(.5, .65, big) * .7); c = mix(c, rgb(80, 76, 74), sm(.55, .75, big) * .35)
    return c, m * (1 - lost) * (.52 + a * .16) + f * .12, .8 - sm(.52, .7, 1 - big) * .3 + (1 - m) * .1
def dirt():
    d, e, i = cells(420); st = 1 - sm(.007, .022, d); t = np.random.default_rng(6).random(420)[i]; st = st * (t > .45); a, f = noise(1.9), noise(.9, 16); rut = sm(.55, .7, noise(2, 2, 24, 1, 1)); c = mix(rgb(206, 190, 166), rgb(134, 118, 98), a) * (.76 + f[..., None] * .44); c = mix(c, mix(rgb(190, 186, 180), rgb(120, 116, 112), t), st * .85); c = mix(c, rgb(84, 74, 62), rut * .45); return c, a * .35 + f * .25 + st * .35 - rut * .1, .92 - rut * .38
def grass():
    a, f = noise(1.8), noise(.7, 40, 256); b1, b2 = noise(1, 30, 256, .5, 2), noise(1, 30, 256, 2, .5); k = np.maximum(b1, b2); bare = sm(.6, .72, noise(2, 3)); c = mix(rgb(92, 98, 72), rgb(214, 214, 166), sm(.35, .8, k)); c = mix(c, rgb(200, 172, 124), sm(.45, .75, a) * .5); c = mix(c, rgb(136, 118, 96) * (.8 + f[..., None] * .4), bare * .8); return c, k * .75 * (1 - bare * .7) + f * .1, .93 - bare * .1
def fabric():
    w = .5 + .25 * (np.sin(X * 128 * 2 * np.pi) + np.sin(Y * 128 * 2 * np.pi)); fold, st, s2 = noise(2.2, 2, 20, .4, 3), noise(2.1), noise(2, 2, 50, .4, 5); seam = 1 - sm(.002, .006, np.abs(X - .5)); c = mix(rgb(230, 226, 216), rgb(178, 168, 150), sm(.4, .8, st) * .7); c = mix(c, rgb(120, 104, 86), sm(.55, .85, s2) * .6) * (.94 + w[..., None] * .08); c = mix(c, rgb(90, 80, 70), seam * .5); return c, fold * .8 + w * .05 + seam * .1, .86 + w * .05
def concrete():
    a, f, st = noise(2.1), noise(.7, 40), noise(2, 2, 50, .4, 4); d, e, i = cells(160); pit = (1 - sm(.003, .009, d)) * (np.random.default_rng(8).random(160)[i] > .4); cr = cracks(5, .005); c = mix(rgb(218, 216, 210), rgb(158, 156, 150), a) * (.88 + f[..., None] * .22); c = mix(c, rgb(98, 92, 84), sm(.5, .8, st) * .5); c = mix(c, rgb(56, 54, 52), np.maximum(cr * .85, pit * .6)); return c, .6 + a * .12 + f * .08 - pit * .3 - cr * .35, .88 - sm(.5, .8, st) * .15
def rock():
    a, f = noise(1.7), noise(1.1, 12); d, e, i = cells(26); t = np.random.default_rng(9).random(26)[i]; lay = .5 + .5 * np.sin((Y * 9 + (a - .5) * 6) * 2 * np.pi); cr = 1 - sm(0, .02, e + (f - .5) * .03); moss = sm(.58, .7, noise(2, 3)); c = mix(rgb(206, 202, 196), rgb(128, 124, 120), a * .6 + t * .4) * (.76 + f[..., None] * .46); c = mix(c, rgb(50, 48, 46), cr * .7); c = mix(c, rgb(118, 128, 88), moss * .5); return c, a * .4 + t * .16 + f * .2 + lay * .1 - cr * .3, .9 - moss * .04
def bark():
    r = noise(1.5, 5, 160, .22, 1.4); ridge = 1 - np.abs(r - .5) * 2; ridge = sm(.35, .95, ridge); f = noise(.9, 24); c = mix(rgb(70, 58, 50), rgb(214, 196, 178), ridge) * (.78 + f[..., None] * .44); c = mix(c, rgb(150, 160, 130), sm(.6, .75, noise(2, 3)) * .35); return c, ridge * .8 + f * .15, .94 * np.ones((N, N))
def fur():
    a, b, m = noise(1, 24, 256, .4, 2), noise(1, 24, 256, 2, .4), noise(2, 2, 12); k = np.where(m > .5, a, b); big = noise(2.2); c = mix(rgb(150, 142, 132), rgb(234, 228, 218), sm(.3, .75, k)); c = mix(c, rgb(110, 98, 86), sm(.55, .75, big) * .5); return c, k, .95 * np.ones((N, N))
def ceramic():
    cr, f, g = cracks(40, .0035), noise(.8, 40), noise(2.2); c = mix(rgb(234, 230, 222), rgb(196, 186, 172), sm(.45, .8, g) * .7); c = mix(c, rgb(70, 60, 54), cr * .75); return c * (.97 + f[..., None] * .05), .6 - cr * .3 + f * .03, .32 + sm(.45, .8, g) * .3
def deck():
    e, t, f, r = boards(9, True); g = noise(1.3, 6, 256, .1, 2.2); d = sm(.5, .8, noise(2.2)); c = mix(rgb(216, 192, 162), rgb(140, 116, 94), g * .7 + t * .4); c = mix(c, rgb(38, 32, 28), (1 - e) * .9); c = mix(c, rgb(100, 92, 82), d * .5); return c, e * .55 + g * .2 + t * .08, .78 + g * .1 - d * .2
def glass():
    g, d, f = noise(2.2), noise(2, 2, 50, .4, 4), noise(.8, 40); cr = cracks(5, .003) * sm(.5, .6, g); dirt = np.maximum(sm(.5, .8, g), sm(.5, .85, d)); c = mix(rgb(150, 158, 164), rgb(205, 196, 178), dirt * .7); c = mix(c, rgb(236, 240, 240), cr * .8); return c * (.96 + f[..., None] * .06), .6 + dirt * .08 - cr * .3, .08 + dirt * .42

layers = [plaster, brick, siding, wood, paintmetal, rust, shingles, corrugated, ashlar, asphalt, pavers, dirt, grass, fabric, concrete, rock, bark, fur, ceramic, deck, glass]
C, H, R = [], [], []
for f in layers:
    c, h, r = f(); C.append(np.clip(c, 0, 1)); h = h - np.percentile(h, .5); H.append(np.clip(h / np.percentile(h, 99.5), 0, 1)); R.append(np.clip(r, 0, 1) * np.ones((N, N)))
def save(a, name, q): Image.fromarray((np.concatenate(a) * 255 + .5).astype('uint8')).convert('RGB').save(f'textures/{name}.webp', quality=q, method=5)
save(C, 'color', 78); save(H, 'height', 72); save(R, 'rough', 60)
