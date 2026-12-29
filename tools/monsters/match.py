"""변이 전의 몸과 변이한 몸을 잇는다: 두 모델의 꼭짓점마다 '상대의 몸에서 어디에 해당하는지'를 찾아 모양 파일에 적어 둔다.
변이할 때 원래 몸은 이 길을 따라 새 몸의 모양으로 휘어지고, 새 몸은 원래 몸의 모양에서 시작해 제 모양으로 펴진다 (js/monsters/model.js의 TURN).
  turn  = 꼭짓점이 옮겨 갈 거리(기준 자세), turnN = 그 자리의 면 방향, was = 그 자리에 있던 원래 몸의 색
사용: python3 match.py ../../monsters [이름 ...]   (split.py로 모양 파일을 만든 다음에 부른다. 여러 번 불러도 같다)"""
import json, sys, numpy as np
from scipy.interpolate import RBFInterpolator
from scipy.spatial import cKDTree
from scipy import sparse
from PIL import Image
root = sys.argv[1]; ONLY = sys.argv[2:]; A = lambda *v: np.array(v, float)
rx = lambda p, a: np.stack([p[..., 0], p[..., 1] * np.cos(a) - p[..., 2] * np.sin(a), p[..., 1] * np.sin(a) + p[..., 2] * np.cos(a)], -1)

def limbs(P, Q, side):  # 두 몸에서 같은 자리. P = 원래, Q = 변이
    return [(np.array(p) * [side, 1, 1], np.array(q) * [side, 1, 1]) for p, q in zip(P, Q)]
def line(a, b, n): a, b = np.array(a, float), np.array(b, float); return [a + (b - a) * i / (n - 1) for i in range(n)]
def along(C, n):  # 꺾은선을 같은 간격으로
    C = np.array(C, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(C, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); return np.stack([np.interp(t, d, C[:, k]) for k in range(3)], 1)

def star():
    L = []; C = A(0, 2.36, .1); up = lambda m: rx(np.array(m, float), -.06) + C
    H = [[(.0,.24,.0),(.03,.47,.03),(-.01,.585,.17),(-.13,.45,.36)], [(.23,.06,-.03),(.42,.11,-.05),(.5,.13,-.07),(.6,.16,-.05)], [(.15,-.2,0),(.31,-.43,0),(.36,-.64,-.05),(.53,-.82,.04)], [(-.15,-.2,0),(-.27,-.36,.05),(-.22,-.45,.15),(-.09,-.42,.25)], [(-.23,.06,0),(-.49,.13,-.05),(-.71,.31,-.14),(-.75,.62,-.06)]]
    for i, h in enumerate(H):
        a = i * 2 * np.pi / 5; q = along(h, 6); end = .5 if i == 1 else .66
        for r, v in zip(np.linspace(.24, end, 6), q): L.append((up((r * np.sin(a), r * np.cos(a), .015)), up(v)))
    L += [(up((-.15, .02, .1)), up((-.175, .035, .225))), (up((.16, .035, .1)), up((.15, .115, .035))), (up((0, .1, .13)), up((0, .1, .13))), (up((0, .02, -.1)), up((0, .02, -.1)))]
    for x in (-.2, -.1, 0, .1, .2): L.append((up((x, -.155 + 1.1 * x * x, .1)), up((x, -.165 - .42 * x + .7 * x * x, .1))))
    B = [(0, 1.05, 0), (0, 1.24, .02), (0, 1.5, -.02), (0, 1.72, -.035), (0, 1.84, -.03)], [(0, 1.03, 0), (.055, 1.2, .03), (-.05, 1.42, -.03), (-.02, 1.62, -.02), (.03, 1.78, -.035)]; L += list(zip(map(np.array, B[0]), map(np.array, B[1]))); L += [(A(-.2, .9, 0), A(-.2, .72, 0)), (A(.2, .9, 0), A(.17, .95, 0)), (A(0, 2.1, 0), A(0, 2.1, 0)), (A(0, 1.95, -.02), A(0, 1.95, -.02))]
    arm = {-1: [(-.205,1.8,-.03),(-.42,1.29,-.09),(-.54,.79,.02)], 1: [(.205,1.7,-.03),(.42,1.24,-.07),(.57,.68,.03)]}
    FL = [[(-.045,-.12,0),(-.13,-.2,-.03),(-.11,-.33,.06)], [(-.016,-.13,0),(-.03,-.3,.03),(0,-.5,.1)], [(.014,-.13,0),(.03,-.19,0),(.035,-.215,-.005)], [(.042,-.12,0),(.1,-.24,.02),(.05,-.36,.12)]]
    FR = [[(-.045,-.12,0),(-.09,-.29,.04),(-.03,-.45,.14)], [(-.014,-.13,0),(-.02,-.25,-.05),(-.02,-.27,-.2)], [(.016,-.13,0),(.05,-.33,.05),(.04,-.56,.15)], [(.045,-.12,0),(.14,-.19,.03),(.19,-.31,.1)]]
    for s, F in ((-1, FL), (1, FR)):
        a, e, w = map(np.array, arm[s]); m = (e + w) / 2 + (A(-.06, .02, -.05) if s < 0 else A(.045, 0, .03)); L += [(a, a), ((a + e) / 2, (a + e) / 2), (e, e), ((e + w) / 2, m), (w, w)]
        for i, f in enumerate(F):
            o = (i - 1.5) * .025; mid = i in (1, 2); K = [(o, -.12, 0), (o * 1.5, -.24 - .02 * mid, .012), (o * 1.45, -.36 - .035 * mid, .045)]; L += [(w + np.array(k), w + np.array(q)) for k, q in zip(K, f)]
        k, n = A(s * .115, .6, .03), A(s * .12, .14, -.02); L += [(A(s * .09, 1.06, 0),) * 2, (k, k), ((k + n) / 2, (k + n) / 2 + (A(-.055, 0, .04) if s < 0 else A(-.03, 0, -.045))), (n, n)]
        L.append((A(s * .19, .07, .28), A(-.27, .1, .26) if s < 0 else A(.19, .03, .3)))
    return L
def rabbit():
    L = []; eL = [(-.13,2.3,-.02),(-.19,2.6,-.05),(-.2,2.95,-.09),(-.26,3.3,-.08),(-.36,3.56,-.02)]; eR = [(.14,2.3,-.02),(.23,2.62,-.04),(.33,2.86,0),(.49,2.72,.1),(.55,2.42,.17)]
    wL = [(-.13,2.28,-.02),(-.2,2.62,-.07),(-.15,2.98,-.03),(-.31,3.32,-.1),(-.2,3.66,-.02),(-.43,3.98,.1)]; wR = [(.14,2.3,-.02),(.22,2.6,-.04),(.33,2.84,0),(.5,2.74,.1),(.56,2.42,.18)]
    for a, b in ((eL, wL), (eR, wR)): L += list(zip(along(a, 9), along(b, 9)))
    L += [(A(-.145,2.175,.245), A(-.17,2.185,.325)), (A(.15,2.155,.235), A(.15,2.15,.2)), (A(0,2.045,.385), A(-.005,2.055,.395)), (A(0,2.12,-.3), A(0,2.12,-.3)), (A(0,2.42,0), A(0,2.42,0)), (A(-.33,2.1,0),) * 2, (A(.33,2.1,0),) * 2]
    for x in (-.26, -.13, 0, .13, .26): y = 1.905 + 1.35 * x * x; z = .37 - 1.7 * x * x; L += [(A(x, y + .03, z), A(x, y + .035, z)), (A(x * .85, y - .05, z - .01), A(x * .7, 1.7 + 1.6 * x * x, z))]
    for p in [(0,1,0),(0,1.24,.05),(0,1.5,0),(0,1.68,-.03),(0,1.84,0),(.2,1.2,0),(-.2,1.2,0),(0,1.2,.25),(0,1.2,-.2)]: L.append((np.array(p, float),) * 2)
    for s in (-1, 1):
        V = [(.23,1.64,-.01),(.43,1.21,-.05),(.52,.79,.03),(.56,.5,.06)]; w = A(*V[3]); L += limbs(V + [tuple((np.array(V[1]) + V[2]) / 2)], V + [tuple((np.array(V[1]) + V[2]) / 2)], s)
        for i in range(3):
            r = A((i - 1) * .034, -.14, .012); m = r + A((i - 1) * .012, -.115, .01); e = m + A(0, -.11, .03)
            if s < 0: r2 = A((i - 1) * .036, -.14, .012); m2 = r2 + A((i - 1) * .02, -.13, .015); e2 = m2 + A((i - 1) * .004, -.17 - .03 * (i == 1), .05)
            else: z = (-1, 0, 1)[i]; r2 = A(z * .046, -.12, .015); m2 = r2 + A(z * .055, -.13, .035 + .025 * (i == 1)); e2 = m2 + A(z * -.057, -.175, .09)
            L += limbs([w + r, w + m, w + e], [w + r2, w + m2, w + e2], s)
        G = [(.15,1.02,0),(.19,.58,.035),(.2,.18,-.02),(.2,.1,.06),(.26,.1,.38),(.3,.08,.6)]; L += limbs(G, G, s)
    return L

# ── 뭉치 ── 배의 작은 손이 큰 손으로 자란다. 손은 손끼리, 몸은 몸끼리 따로 짝짓고, 원래 몸에 없던 것(엄지, 가는 팔, 가장자리의 손들)은 배 속에 작게 접혀 있다가 펴진다
c = A(.055, .68, .9); F0, Fw = A(-.03, 1.6, 1.12), A(-.385, 1.62, .985); ry = lambda p, a: np.stack([p[..., 0] * np.cos(a) + p[..., 2] * np.sin(a), p[..., 1], -p[..., 0] * np.sin(a) + p[..., 2] * np.cos(a)], -1); rz = lambda p, a: np.stack([p[..., 0] * np.cos(a) - p[..., 1] * np.sin(a), p[..., 0] * np.sin(a) + p[..., 1] * np.cos(a), p[..., 2]], -1)
DG = [[(-.25,.43,1.7),(-.43,.55,1.96),(-.52,.33,2.17),(-.5,.035,2.25)], [(-.15,.465,1.79),(-.22,.66,2.1),(-.27,.43,2.42),(-.23,.035,2.52)], [(-.03,.465,1.8),(.02,.63,2.08),(.05,.39,2.33),(.03,.035,2.4)], [(.09,.43,1.74),(.23,.56,1.97),(.32,.35,2.16),(.36,.035,2.2)]]
small = lambda i: along([c + A((i - 1.5) * .014, -.05, .01), c + A((i - 1.5) * .019, -.088 - .008 * (i == 1), .022)], 4)  # 원래 손가락
HB = [('lit1', 'little', (.07, .8, .8)), ('lit2', 'lit1', tuple(c))] + [q for i in range(5) for q in ((f'dig{i}a', 'lit2', tuple(small(i)[0] if i < 4 else c + A(.018, -.02, .005))), (f'dig{i}b', f'dig{i}a', tuple(small(i)[1] if i < 4 else c + A(.024, -.028, .012))))] + [('crest', 'chest', (.3, 2.0, -.42)), ('twin0', 'spine', (.1, .85, .45)), ('twin1', 'twin0', (.13, .82, .5)), ('twin2', 'twin1', (.12, .8, .53)), ('gripL', 'chest', (-.1, .95, .4)), ('gripR', 'chest', (.14, 1.1, .4))]
def bearBones():  # 원래 모양 파일에 손의 뼈를 더하고, 통짜였던 작은 팔을 마디마다 나눈다
    f = f'{root}/bear.json'; d = json.load(open(f)); n = [b['name'] for b in d['bones']]
    if 'lit1' in n: return
    k = n.index('little')
    for name, up, at in HB: n.append(name); d['bones'].append({'name': name, 'parent': n.index(up), 'at': [round(float(v), 5) for v in at]})
    p = np.array(d['attrs']['position']['data']).reshape(-1, 3) * 1e-5; J = np.array(d['attrs']['skinIndex']['data']).reshape(-1, 4); W = np.array(d['attrs']['skinWeight']['data']).reshape(-1, 4); s = np.where(J[:, 0] == k)[0]
    def seg(q, a, b): a, b = A(*a), A(*b); e = b - a; h = np.clip((q - a) @ e / (e @ e), 0, 1); return np.linalg.norm(q - a - h[:, None] * e, axis=1)
    L = [(k, (.015, .86, .62), (.07, .8, .8), .04), (n.index('lit1'), (.07, .8, .8), tuple(c), .03), (n.index('lit2'), tuple(c), tuple(c + A(0, -.04, .008)), .03)]
    for i in range(4): t = small(i); L += [(n.index(f'dig{i}a'), t[0], t[1], .0085), (n.index(f'dig{i}b'), t[1], t[3], .0085)]
    w = np.stack([1 / np.maximum(1e-3, seg(p[s], a, b) - r + .012) ** 4 for _, a, b, r in L], 1); o = np.argsort(-w, 1)[:, :4]; v = np.take_along_axis(w, o, 1); v = np.rint(v / v.sum(1, keepdims=True) * 255).astype(int); v[:, 0] += 255 - v.sum(1); J[s] = np.array([l[0] for l in L])[o]; W[s] = v
    d['attrs']['skinIndex']['data'] = J.ravel().tolist(); d['attrs']['skinWeight']['data'] = W.ravel().tolist(); json.dump(d, open(f, 'w'), separators=(',', ':')); print('bear bones', len(n), 'arm vertices', len(s))
def bear():
    L = []; cx = lambda y: .02 + .05 * np.sin(y * 5 + 1); half = lambda y: .31 * np.sqrt(max(0, 1 - ((y - .92) / .5) ** 2)); sl = lambda y: .035 * np.sin(y * 9 + 1)
    for y in np.linspace(.66, 1.38, 7):
        yw = .92 + (y - 1.02) * 1.3
        for e in (-1, 1): L.append((A(sl(y) + e * .08, y, .74), A(cx(yw) + e * (half(yw) + .03), yw, .72)))
    for e in range(5): x = .3 + (e - 2) * .17; L += [(A(.24 + (e - 2) * .13, 2.24, -.38), A(x + (e - 2) * .14, 2.62, -.5)), (A(.24 + (e - 2) * .13, 2.24, -.48), A(x, 2.1, -.62))]
    for p, q in [((0,1.5,-.95),(0,1.5,-.95)), ((-.75,1.1,.1),(-1.0,.97,.15)), ((.75,1.1,.1),(.68,1.05,.08)), ((0,.6,.1),(-.15,.38,.15)), ((-.4,1.9,-.2),(-.4,1.9,-.2)), ((0,2.2,.6),(0,2.23,.62)), ((.46,2.14,.5),(.47,2.2,.48)), ((-.46,2.07,.5),(-.57,1.87,.52)), ((0,1.35,1.03),(.04,1.33,1.04)), ((.2,1.85,1.0),(.19,1.83,1.1)), ((-.45,1.7,.9),(-.45,1.7,.9)), (F0,(-.02,1.6,1.05))]: L.append((A(*p), A(*q)))
    J = {-1: [(-.62,1.62,.28),(-.95,.94,.38),(-.86,.34,.56)], 1: [(.62,1.62,.28),(.86,.92,.4),(.78,.27,.58)]}
    for s in (-1, 1):
        for a, b in zip([(.62,1.62,.28),(.86,.92,.4),(.78,.3,.56)], J[s]): L.append((A(s * a[0], *a[1:]), A(*b)))
        for i in range(4):
            x = .61 + i * .108; z = .93 - abs(i - 1.5) * .035 + .12
            if s < 0: L.append((A(-x, .03, z), A(-.72 - i * .15, .03, 1.2)))
            else: f = i - 1.5; L.append((A(x, .03, z), A(.79 + f * .25, .03, 1.1 - .09 * abs(f))))
        for q in [(.42,.95,-.42),(.54,.5,-.38),(.52,.2,-.44),(.54,.1,-.1)]: L.append((A(s * q[0], *q[1:]),) * 2)
    return L
def hands():
    L = list(zip(along([(.015, .86, .62), (.07, .8, .8), tuple(c)], 9), along([(-.02, 1.0, .5), (.13, .7, .95), (-.05, .53, 1.4)], 9)))
    for (a, b) in ((c, A(-.05, .53, 1.4)), (c + A(0, -.03, .008), A(-.07, .455, 1.6))):
        for o, w in (((.028, 0, 0), (.19, 0, 0)), ((0, 0, .024), (0, .09, 0)), ((0, 0, -.024), (0, -.09, 0))): L += [(a + A(*o), b + A(*w)), (a - A(*o) * [1, 0, 0], b - A(*w) * [1, 0, 0])]
    for i in range(4): L += list(zip(small(i), map(np.array, DG[i])))
    return L
faceTo = lambda p: Fw + ry(rz((p - F0) * 1.3, -.55), -.5); faceFrom = lambda p: F0 + rz(ry(p - Fw, .5), .55) / 1.3
FOLD = {'twin': (A(.17, .74, .4), A(.1, .85, .45), .12), 'gripL': (A(-.15, .95, .5), A(-.02, .95, .52), .13), 'gripR': (A(.2, 1.1, .5), A(.04, 1.08, .52), .13), 'dig4': (A(.08, .42, 1.53), c + A(.012, -.02, .004), .035)}

# ── 빙글이 ── 얼굴의 뼈와 손가락의 뼈를 원래 몸에도 더한다. 자리는 원래 몸의 자리, 차례는 clown_w.h의 clownw()와 같다
CC = A(0, 1.82, .03); FO = [[(-.028, -.06, .02), (-.07, -.125, .045), (-.075, -.19, .06)]] + [[((i - 1.5) * .024 + .004, -.125, .015), ((i - 1.5) * .0456 + .01, -.225, .03 + .01 * (i & 1)), ((i - 1.5) * .0552 + .01, -.325 - .02 * (i == 1), .012)] for i in range(4)]
FW = [[[(.05,-.1,.03),(.12,-.19,.08),(.11,-.31,.13)],[(.032,-.145,.015),(.07,-.32,.05),(.05,-.5,.1)],[(.004,-.155,.012),(0,-.36,.02),(-.02,-.57,.08)],[(-.024,-.145,.01),(-.07,-.3,.03),(-.08,-.47,.07)],[(-.045,-.125,.008),(-.13,-.24,.02),(-.17,-.38,.05)]], [[(-.05,-.1,.03),(-.13,-.17,.07),(-.13,-.29,.11)],[(-.032,-.145,.015),(-.08,-.29,.04),(-.07,-.44,.09)],[(-.004,-.155,.012),(-.01,-.33,.03),(.01,-.49,.07)],[(.024,-.145,.01),(.06,-.31,.02),(.08,-.45,.06)],[(.045,-.125,.008),(.12,-.22,.02),(.18,-.32,.05)]]]
W0 = [A(-.4, .78, .06), A(.4, .78, .06)]; W1 = [A(-.62, .84, .06), A(.63, .52, .05)]; CWN = A(.06, 2.63, .07)
def wasFinger(s, i): return [W0[s] + A(*k) * [-1 if s == 0 else 1, 1, 1] for k in FO[i]]  # 안쪽부터 엄지, 넷. 왼손은 거울에 비친 모양
CB = [('jaw', 'head', CC + A(0, -.06, -.03)), ('lipL', 'head', CC + A(-.13, -.04, .08)), ('lipR', 'head', CC + A(.13, -.04, .08)), ('eyeL', 'head', CC + A(-.078, .045, .14)), ('eyeR', 'head', CC + A(.078, .045, .14)), ('nose', 'head', CC + A(0, -.018, .16)), ('tufL', 'head', CC + A(-.16, .06, -.04)), ('tufR', 'head', CC + A(.16, .06, -.04)), ('drum', 'chest', A(0, 1.34, .03))] + [q for s in (0, 1) for i in range(5) for q in ((f'fg{"LR"[s]}{i}a', 'fing' + 'LR'[s], wasFinger(s, i)[0]), (f'fg{"LR"[s]}{i}b', f'fg{"LR"[s]}{i}a', wasFinger(s, i)[1]))]
def clownBones():
    f = f'{root}/clown.json'; d = json.load(open(f)); n = [b['name'] for b in d['bones']]
    if 'jaw' in n: return
    for name, up, at in CB: n.append(name); d['bones'].append({'name': name, 'parent': n.index(up), 'at': [round(float(v), 5) for v in at]})
    p = np.array(d['attrs']['position']['data']).reshape(-1, 3) * d['attrs']['position']['scale']; J = np.array(d['attrs']['skinIndex']['data']).reshape(-1, 4); W = np.array(d['attrs']['skinWeight']['data']).reshape(-1, 4) / 255.; F = np.zeros((len(p), len(n))); np.add.at(F, (np.arange(len(p))[:, None], J), W)
    ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); m = p - CC; h = n.index('head'); far = lambda *c: np.linalg.norm(m - A(*c), axis=1); front = ss(-.02, .06, m[:, 2]); line = -.085 + 2.6 * m[:, 0] ** 2
    def take(name, w): w = np.clip(w, 0, 1) * F[:, h]; F[:, h] -= w; F[:, n.index(name)] += w
    take('nose', ss(.062, .046, far(0, -.018, .212)))
    for q, e in ((-1, 'L'), (1, 'R')): g = m - A(.21 * q, .06, -.04); take('tuf' + e, ss(.13, .16, m[:, 0] * q) * ss(.18, .1, np.linalg.norm(g * [1, .8, 1], axis=1) - .03)); take('lip' + e, ss(.05, .13, m[:, 0] * q) * ss(.075, .03, abs(m[:, 1] - line)) * front); take('eye' + e, ss(.05, .03, far(.078 * q, .045, .17)) * .8)
    take('jaw', ss(.01, -.025, m[:, 1] - line) * front)
    def seg(q, a, b): e = b - a; t = np.clip((q - a) @ e / (e @ e), 0, 1); return np.linalg.norm(q - a - t[:, None] * e, axis=1)
    for s in (0, 1):
        k = n.index('fing' + 'LR'[s]); hd = n.index('hand' + 'LR'[s]); sel = np.where(F[:, k] + F[:, hd] > .5)[0]; q = p[sel]; L = [(hd, W0[s], W0[s] + A(0, -.1, .012), .03)]
        for i in range(5): t = wasFinger(s, i); L += [(n.index(f'fg{"LR"[s]}{i}a'), t[0], t[1], .012), (n.index(f'fg{"LR"[s]}{i}b'), t[1], t[2], .01)]
        w = np.stack([1 / np.maximum(1e-3, seg(q, a, b) - r + .012) ** 5 for _, a, b, r in L], 1); w /= w.sum(1, keepdims=True); G = (F[sel, k] + F[sel, hd]); F[sel, k] = F[sel, hd] = 0; F[np.ix_(sel, [l[0] for l in L])] += w * G[:, None]
    o = np.argsort(-F, 1)[:, :4]; v = np.take_along_axis(F, o, 1); v = np.rint(v / v.sum(1, keepdims=True) * 255).astype(int); v[:, 0] += 255 - v.sum(1); d['attrs']['skinIndex']['data'] = o.ravel().tolist(); d['attrs']['skinWeight']['data'] = v.ravel().tolist(); json.dump(d, open(f, 'w'), separators=(',', ':')); print('clown bones', len(n), {x: int((o[:, 0] == n.index(x)).sum()) for x, *_ in CB})
def clown():
    L = []; add = lambda p, q: L.append((np.array(p, float), np.array(q, float)))
    for p, q in [((0,.86,0),(0,1.13,0)), ((0,1.02,0),(-.03,1.3,.035)), ((0,1.16,0),(.035,1.52,0)), ((0,1.34,0),(0,1.72,-.01)), ((0,1.5,0),(-.01,1.92,-.01)), ((0,1.02,.13),(-.075,1.265,.27)), ((0,1.02,-.12),(-.03,1.25,-.14)), ((0,1.6,0),(.03,2.2,0)), ((0,1.535,.2),(-.02,1.9,.36)), ((0,1.535,-.2),(-.02,2.0,-.36)), ((-.2,1.535,0),(-.36,2.1,0)), ((.2,1.535,0),(.34,1.84,0))]: add(p, q)
    for z in (0, .1, .2): add((0, 1.22, -.17 - z), (-.02, 1.6, -.1 - z * 1.4))
    f = lambda *v: CC + A(*v); g = lambda *v: CWN + A(*v)
    for p, q in [((0,.2,0),(0,.3,-.02)), ((0,0,-.18),(0,0,-.22)), ((-.078,.045,.17),(-.112,.1,.24)), ((.078,.045,.17),(.128,.06,.23)), ((0,-.018,.235),(-.01,-.03,.35)), ((0,-.17,.12),(-.03,-.42,.2)), ((-.17,-.02,.08),(-.24,-.02,.1)), ((.17,-.02,.08),(.24,-.03,.1)), ((0,.1,.17),(0,.2,.2)), ((-.21,.06,-.04),(-.36,.12,-.05)), ((-.26,.17,-.04),(-.5,.45,-.03)), ((-.28,-.02,-.04),(-.5,-.08,-.03)), ((-.21,.17,-.04),(-.4,.35,-.05)), ((.21,.06,-.04),(.25,.1,-.05)), ((.28,.16,-.04),(.42,.24,-.02)), ((.28,-.02,-.04),(.42,-.2,.02)), ((.075,.19,-.01),(.09,.33,-.03)), ((-.03,.43,-.01),(.38,.5,.01)), ((.02,.31,-.01),(.17,.55,-.02))]: add(f(*p), g(*q))
    for a in np.linspace(-1.2, 1.2, 7):  # 웃음: 앞에만 있던 입꼬리가 귀 뒤까지 간다
        x = .165 * a / 1.2; add((x, 1.735 + 2.6 * x * x, .03 + .2 - 1.6 * x * x), g(np.sin(a * 1.2) * .24, -.185 + .175 * (a * 1.2) ** 2 + .03 * a, np.cos(a * 1.2) * .25 - .06))
    J = [[(-.235,2.02,-.01),(-.52,1.44,-.09),W1[0]], [(.2,1.8,0),(.45,1.17,-.07),W1[1]]]; K = [[(-.1,1.18,0),(-.15,.66,.06),(-.14,.1,-.02)], [(.1,1.2,0),(.11,.6,.02),(.14,.1,-.02)]]
    for s, e in ((0, -1), (1, 1)):
        for P, Q, n in (([(.18*e,1.43,0),(.34*e,1.1,-.05),W0[s]], J[s], 5), ([(.09*e,.86,0),(.115*e,.47,.03),(.12*e,.1,-.02)], K[s], 5)):
            for i in range(2): L.extend(zip(line(P[i], P[i + 1], n), line(Q[i], Q[i + 1], n)))
        for i in range(5):
            for p, q in zip(wasFinger(s, i), FW[s][i]): add(p, W1[s] + A(*q))
        for z in (0, .15, .3, .42):
            r = lambda x, y, z, a: (x * np.cos(a) + z * np.sin(a), y, -x * np.sin(a) + z * np.cos(a)); u = r(0, .06 + .12 * (z > .4), z, -.3); p = (.12 * e + u[0] * -e if e < 0 else .12 + -u[0], u[1], u[2])
            if s == 0: q = {0: (-.14,.062,0), .15: (-.17,.066,.3), .3: (-.235,.1,.74), .42: (-.232,.28,.64)}[z]
            else: u = r(0, .1 + .1 * (z > .4), z * .8, -.62); q = (.14 - u[0] * -1, u[1], u[2])
            add(p, q)
    return L
CFOLD = {'drum': (A(0, 1.71, .03), A(0, 1.34, .02), .55)}
def clownGroup(n): return n if n in ('key', 'nose', 'tufL', 'tufR', 'drum', 'hat') else 'head' if n in ('head', 'neck', 'jaw') or n[:3] in ('lip', 'eye') else 'fg' + n[2:4] if n[:2] == 'fg' else 'arm' + n[-1] if n[:4] in ('armL', 'armR', 'fore', 'hand', 'fing') else 'leg' + n[-1] if n[:3] in ('leg', 'shi', 'foo') else 'body'

GROUP = lambda n: 'body' if n in ('hips', 'spine', 'chest') else n[:3] + n[-1] if n.startswith(('arm', 'for', 'wri', 'han', 'fin')) else ('leg' + n[-1]) if n.startswith(('leg', 'shi', 'foo')) else 'head'
def group(n):
    if n.startswith('dig'): return n[:4]
    if n.startswith(('lit', 'twin')): return n[:4]
    if n.startswith('grip') or n == 'face': return n
    if n == 'crest': return 'body'
    g = GROUP(n); return 'arm' + n[-1] if n.startswith(('arm', 'for', 'wri', 'han', 'fin')) else g
def load(id):
    d = json.load(open(f'{root}/{id}.json')); a = {k: np.array(v['data'], float).reshape(-1, v['size']) * v['scale'] for k, v in d['attrs'].items()}; nm = a['normal'][:, :3]; a['normal'] = nm / np.maximum(1e-9, np.linalg.norm(nm, axis=1, keepdims=True)); n = [b['name'] for b in d['bones']]; J = a['skinIndex'].astype(int); W = a['skinWeight']
    a['part'] = np.array([(clownGroup if id.startswith('clown') else group)(x) for x in n])[J[np.arange(len(J)), W.argmax(1)]]; a['index'] = np.array(d['index']).reshape(-1, 3); return d, a
def smoother(a):  # 이음매에서 갈라진 꼭짓점을 하나로 보고 이웃과 섞는다
    _, inv = np.unique(np.rint(a['position'] * 2e4).astype(int), axis=0, return_inverse=True); inv = inv.ravel(); n = inv.max() + 1; I = inv[a['index']]; e = np.concatenate([I[:, [0, 1]], I[:, [1, 2]], I[:, [2, 0]]]); M = sparse.coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); M = ((M + M.T) > 0).astype(float); M = M + sparse.diags((np.asarray(M.sum(1)).ravel() == 0).astype(float)); M = sparse.diags(1 / np.maximum(1, np.asarray(M.sum(1)).ravel())) @ M; c = np.bincount(inv, minlength=n)[:, None]
    def go(v, k):
        u = np.stack([np.bincount(inv, v[:, j], n) for j in range(v.shape[1])], 1) / c
        for _ in range(k): u = .5 * u + .5 * (M @ u)
        return u[inv]
    return go
def nearest(p, part, b, keep, nrm=None):
    q = np.empty((len(p), 3)); at = np.zeros(len(p), int)
    for g in set(part):
        s = np.where(part == g)[0]; ok = np.where((b['part'] == g) & keep)[0]; ok = ok if len(ok) else np.where(keep)[0]; d, i = cKDTree(b['position'][ok]).query(p[s], 6); i = ok[i]
        if nrm is not None: d = d + .05 * (1 - np.einsum('ijk,ik->ij', b['normal'][i], nrm[s])); j = d.argmin(1); i = i[np.arange(len(s)), j]
        else: i = i[:, 0]
        at[s] = i; q[s] = b['position'][i]
    return q, at
def put(d, name, v, kind, scale, norm): v = np.rint(np.asarray(v) / scale).astype(int); d['attrs'][name] = {'size': int(v.shape[1]), 'type': kind, 'norm': norm, 'scale': 1, 'data': v.ravel().tolist()}
pad = lambda v, w=0: np.c_[v, np.full(len(v), float(w))]

for id, marks, cut in (('rabbit', rabbit, None), ('star', star, (.3, 2.82, .08, .27)), ('bear', bear, None), ('clown', clown, None)):
    if ONLY and id not in ONLY: continue
    if id == 'bear': bearBones()
    if id == 'clown': clownBones()
    if id == 'star':  # 별 꼭짓점과 목깃이 맞붙어 구워진 삼각형은 머리가 돌 때 막대처럼 늘어난다. 머리를 돌려 보고 크게 늘어나는 것만 뺀다
        d = json.load(open(f'{root}/{id}.json')); n = [k['name'] for k in d['bones']]; p = np.array(d['attrs']['position']['data']).reshape(-1, 3) * 1e-5; J = np.array(d['attrs']['skinIndex']['data']).reshape(-1, 4); W = np.array(d['attrs']['skinWeight']['data']).reshape(-1, 4) / 255
        h = ((J == n.index('head')) * W).sum(1)[:, None]; I = np.array(d['index']).reshape(-1, 3); bad = np.zeros(len(I), bool); c = np.array([0, 1.95, 0]); L = lambda q: np.linalg.norm(q[I] - q[np.roll(I, 1, 1)], axis=2).max(1); l0 = L(p)
        for ax in range(3):
            for t in (-1.6, 1.6, 3.1): u, v = [k for k in range(3) if k != ax]; q = p - c; r = q.copy(); r[:, u] = q[:, u] * np.cos(t) - q[:, v] * np.sin(t); r[:, v] = q[:, u] * np.sin(t) + q[:, v] * np.cos(t); l = L(p * (1 - h) + (r + c) * h); bad |= (l > .05) & (l > 4 * l0)
        print('star bridge', bad.sum(), 'of', len(I)); d['index'] = I[~bad].ravel().tolist(); json.dump(d, open(f'{root}/{id}.json', 'w'), separators=(',', ':'))
    dA, a = load(id); dB, b = load(id + '_w'); L = marks(); P = np.array([l[0] for l in L]); Q = np.array([l[1] for l in L])
    def field(S, T): _, i = np.unique(np.rint(S * 40).astype(int), axis=0, return_index=True); return RBFInterpolator(S[i], (T - S)[i], kernel='linear', smoothing=.02, neighbors=None)
    F, G = field(P, Q), field(Q, P); far = lambda f, p: np.concatenate([f(p[i:i + 20000]) for i in range(0, len(p), 20000)])
    fold = None
    if id == 'clown': fold = [(g == b['part'], *v) for g, v in CFOLD.items()]
    if id == 'bear':  # 손과 얼굴은 저마다의 길로
        H = hands(); hp = np.array([l[0] for l in H]); hq = np.array([l[1] for l in H]); fine = lambda S, T: RBFInterpolator(S, T - S, kernel='linear', smoothing=1e-6); HF, HG = fine(hp, hq), fine(hq, hp); isHand = lambda P: np.array([g.startswith('dig') or g == 'litt' or g[:3] == 'lit' for g in P]); body = far
        def far(f, p, me=None):
            o = body(f, p); P_ = (a if f is F else b)['part']; m = isHand(P_); o[m] = body(HF if f is F else HG, p[m]); m = P_ == 'face'; o[m] = (faceTo if f is F else faceFrom)(p[m]) - p[m]; return o
        fold = [(g == b['part'], *v) for g, v in FOLD.items()]
    everyA = np.ones(len(a['position']), bool); hold = everyA if cut is None else np.linalg.norm(a['position'] - np.array(cut[:3]), axis=1) > cut[3]
    # 원래 몸 → 새 몸
    p = a['position']; t = p + far(F, p); q, at = nearest(t, a['part'], b, np.ones(len(b['position']), bool), a['normal']); S = smoother(a); res = S(q - t, 14); turn = S(t + res - p, 3); n = S(b['normal'][at], 4); n /= np.maximum(1e-6, np.linalg.norm(n, axis=1, keepdims=True)); put(dA, 'turn', pad(turn), 'i16', 1e-4, False); put(dA, 'turnN', pad(n), 'i8', 1 / 127, True)
    # 새 몸 ← 원래 몸. 속에 든 부품은 원래 몸의 겉 안쪽에 숨어 있다가 드러난다
    p = b['position']; t = p + far(G, p); q, at = nearest(t, b['part'], a, hold); near, an = q, a['normal'][at]; deep = np.einsum('ij,ij->i', near - t, an); inner = np.clip((deep - .015) / .03, 0, 1)[:, None]; goal = near - an * .004; goal = goal * (1 - inner) + np.where(deep[:, None] > .02, t, goal) * inner; S = smoother(b); far2 = np.linalg.norm(goal - t, axis=1) > .3; goal[far2] = t[far2]
    if fold:
        for m, o, to, k in fold: goal[m] = to + (p[m] - o) * k; inner[m] = 1
    print(id, 'unmatched', far2.sum(), set(b['part'][far2]), p[far2][:3].round(2).tolist()); turn = S(goal, 5) - p
    if fold:
        for m, *_ in fold: turn[m] = goal[m] - p[m]
    n = S(an * (1 - inner) + b['normal'] * inner, 3); n /= np.maximum(1e-6, np.linalg.norm(n, axis=1, keepdims=True))
    im = np.asarray(Image.open(f'{root}/s/{id}_color.webp').convert('RGB')); uv = a['uv'] if a['uv'].max() <= 2 else a['uv'] / 65535; X = np.clip((uv[at] * [im.shape[1], im.shape[0]]).astype(int), 0, [im.shape[1] - 1, im.shape[0] - 1]); lin = (im[X[:, 1], X[:, 0]] / 255.) ** 2.2
    put(dB, 'turn', pad(turn), 'i16', 1e-4, False); put(dB, 'turnN', pad(n), 'i8', 1 / 127, True); put(dB, 'was', np.c_[lin ** .5, 1 - inner[:, 0]], 'u8', 1 / 255, True)
    for i, d in ((id, dA), (id + '_w', dB)): json.dump(d, open(f'{root}/{i}.json', 'w'), separators=(',', ':'))
    print(id, 'residual', np.round(np.percentile(np.linalg.norm(res, axis=1), [50, 90, 99, 100]), 3), 'worn', np.round(np.percentile(np.linalg.norm(turn, axis=1), [50, 90, 100]), 3), 'inner %.2f' % inner.mean())
