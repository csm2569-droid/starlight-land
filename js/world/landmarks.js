// 상징 시설의 모형. 충돌체는 단순한 형태로 두고, 보이는 모양만 세밀하게 만든다
import { TRACK } from '../data/park.js';
import { Local } from './parts.js';
import { windowUnit } from './facade.js';
const { PI, sin, cos, max, min, round, hypot, abs } = Math, TAU = PI * 2;
const IRON = 0x35373e, BRASS = 0x8a7038, N = { solid: false };
const ring = (n, fn, off = 0) => { for (let i = 0; i < n; i++) fn((i + off) / n * TAU, i); };
// 바람에 접힌 깃발
function flag(s, x, y, z, color, k = 1) { const p = []; for (let i = 0; i <= 6; i++) for (const v of [0, 1]) p.push([x + i * .42 * k, y - v * (1.3 - i * .11) * k - i * .07 * k, z + sin(i * 1.3) * .16 * k]); s.grid(p, 2, color, { mat: 'fabric' }); }

export function carousel(s) {
  s.cyl(0, 0, 0, 13.7, .4, 0x8f7fa3, { seg: 48, mat: 'deck', solid: false }); s.colliders.push({ type: 'cyl', id: s.id, x: 0, z: 0, r: 14, y0: 0, y1: .4 }); s.lathe(0, 0, 0, [[14, 0], [14.15, .05], [14.15, .16], [14.02, .22], [14.02, .34], [14.12, .38], [14.05, .43], [13.6, .43]], 0xa08a50, { seg: 64, mat: 'paint' });
  s.colliders.push({ type: 'cyl', id: s.id, x: 0, z: 0, r: 3, y0: .4, y1: 7.4 });
  // 가운데 기둥: 금테 거울판
  s.lathe(0, .4, 0, [[2.95, 0], [2.95, .5], [2.75, .6], [2.75, 5.6], [2.95, 5.7], [3.1, 6], [4.6, 7]], 0xa492b0, { seg: 12, mat: 'siding' });
  ring(12, (a, i) => { const F = new Local(s, sin(a) * 2.72, .4, cos(a) * 2.72, a); F.box(0, 1.2, .02, 1, 3.6, .06, i % 3 ? 0x8c98a4 : 0x6a7480, { mat: 'glass' }); for (const e of [-1, 1]) F.box(e * .55, .7, .05, .11, 4.7, .12, BRASS, { mat: 'paint' }); F.detail(() => { for (const v of [1.1, 4.8]) F.box(0, v, .06, 1.1, .12, .14, BRASS, { mat: 'paint' }); F.ball(0, 5.2, .12, .18, BRASS, { mat: 'paint', sz: .5 }).box(0, .72, .05, .9, .32, .06, 0x6a3a4c, { mat: 'siding' }); }); }, .5);
  ring(12, a => { const x = cos(a) * 12.6, z = sin(a) * 12.6; s.lathe(x, .4, z, [[.26, 0], [.26, .18], [.16, .3], [.12, .5], [.12, 3.2], [.2, 3.35], [.12, 3.5], [.11, 6.4], [.2, 6.6], [.3, 7]], 0xb8a468, { mat: 'paint', seg: 10 }); s.colliders.push({ type: 'cyl', id: s.id, x, z, r: .14, y0: .4, y1: 7.4 }); s.detail(() => { const p = []; for (let i = 0; i <= 26; i++) { const t = i / 26, q = t * 14; p.push([x + cos(q) * .13, .95 + t * 5.6, z + sin(q) * .13]); } s.loft(p, .028, 0x7a2f3c, { seg: 4, mat: 'paint' }); }); });
  // 천장 서까래와 테두리 간판
  s.cyl(0, 7.4, 0, 14.6, .1, 0x6a5b78, { seg: 48, mat: 'deck' }); ring(24, a => s.beam([cos(a) * 3, 7.3, sin(a) * 3], [cos(a) * 14.4, 7.3, sin(a) * 14.4], .16, 0x7a6a58, { mat: 'wood' }));
  s.lathe(0, 7.4, 0, [[14.5, 0], [15.1, .05], [15.1, .3], [14.9, .4], [15, 1.9], [15.3, 2.1], [15.6, 2.4], [15.6, 2.7], [15.2, 2.9], [14.3, 3]], 0x7a6a9c, { seg: 64, mat: 'siding' }); s.colliders.push({ type: 'cyl', id: s.id, x: 0, z: 0, r: 15.6, y0: 7.4, y1: 10.3 });
  ring(24, (a, i) => { const F = new Local(s, sin(a) * 15, 7.8, cos(a) * 15, a); F.box(0, .1, 0, 2.6, 1.3, .1, i % 2 ? 0x8a4a5c : 0xb8a88c, { mat: 'siding' }); F.poly(Array.from({ length: 9 }, (_, k) => { const q = k / 9 * TAU; return [cos(q) * .55, .75 + sin(q) * .48, .08]; }), 0x8c98a4, { mat: 'glass' }); F.box(1.95, 0, .06, .22, 1.7, .16, BRASS, { mat: 'paint' }); F.poly([[-1.95, -.35, .14], [1.95, -.35, .14], [1.3, -.85, .16], [0, -1.15, .18], [-1.3, -.85, .16]].reverse(), i % 2 ? 0xb8a88c : 0x8a4a5c, { mat: 'fabric' }); F.detail(() => { for (let k = 0; k < 9; k++) { const q = k / 9 * TAU; F.beam([cos(q) * .6, .75 + sin(q) * .53, .1], [cos(q + TAU / 9) * .6, .75 + sin(q + TAU / 9) * .53, .1], .07, BRASS, { mat: 'paint' }); } for (let k = -2; k <= 2; k++) F.ball(k * .78, 1.75, .2, .09, 0xb0a078, { seg: 6, mat: 'glass' }); }); });
  // 처진 줄무늬 지붕과 꼭대기 탑
  ring(32, (a, i) => { const g = []; for (const [t, sag] of [[0, 0], [.2, .32], [.5, .5], [.8, .3], [1, 0]]) for (const e of [1, .5, 0]) { const r = 15.4 + (2.6 - 15.4) * t, q = a + e * TAU / 32; g.push([cos(-q) * r, 10.3 + 4 * t - sag - (e === .5 ? sin(t * PI) * .16 : 0), sin(-q) * r]); } s.grid(g, 3, i % 2 ? 0x5c4c84 : 0xa89c94, { mat: 'fabric' }); });
  s.lathe(0, 14, 0, [[3, 0], [3, .5], [2.6, .6], [2.6, .8]], 0xb8a88c, { seg: 24, mat: 'siding' }); ring(8, a => s.lathe(cos(a) * 2.2, 14.6, sin(a) * 2.2, [[.18, 0], [.11, .2], [.11, 1.4], [.2, 1.6]], 0xb8a468, { mat: 'paint', seg: 8 })); s.lathe(0, 16.2, 0, [[2.7, 0], [2.8, .15], [2.4, .4], [1.5, 1.1], [.7, 2.1], [.25, 2.6], [.35, 2.8], [.12, 3.1], [.08, 3.4]], 0x5c4c84, { seg: 24, mat: 'shingle' }); s.colliders.push({ type: 'cyl', id: s.id, x: 0, z: 0, r: 14.5, y0: 10.3, y1: 13.9 });
  s.torus(0, 20.4, 0, 1.1, .1, 0xe8dcb0, { axis: 'z', glow: true, seg: 40 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2, b = a + TAU * .4; s.beam([cos(a), 20.4 + sin(a), 0], [cos(b), 20.4 + sin(b), 0], .07, 0xe8dcb0, { glow: true }); }
}

const W = { X: -168, Y: 42, Z: 5, R: 36, steel: 0x6a5a5c, st: { mat: 'paint' } }, wat = (dx, r, a) => [W.X + dx, W.Y + sin(a) * r, W.Z + cos(a) * r];
// 받침과 다리는 서 있고, 바퀴(wheelRotor)와 객차(wheelCabin)는 따로 돈다
export function wheelRotor(s) {
  const { X, Y, Z, R, steel, st } = W, red = 0xc8323c, at = wat, M = 40;
  for (const dx of [-3.2, 3.2]) { // 삼각 트러스로 엮은 두 겹 바퀴
    s.torus(X + dx, Y, Z, R, .2, steel, { ...st, seg: 80, ring: 6 }); s.torus(X + dx, Y, Z, R - 2, .16, steel, { ...st, seg: 80, ring: 6 }); s.torus(X + dx, Y, Z, R * .6, .16, steel, { ...st, seg: 60, ring: 6 }); s.torus(X + dx * 1.09, Y, Z, R, .1, red, { glow: true, seg: 80, ring: 5 }); s.torus(X + dx * 1.09, Y, Z, R * .6, .08, red, { glow: true, seg: 60, ring: 5 });
    ring(M, (a, i) => { const h = PI / M; s.beam(at(dx, R - 2, a), at(dx, R, a + h), .13, steel, st).beam(at(dx, R, a + h), at(dx, R - 2, a + h * 2), .13, steel, st); });
    ring(20, (a, i) => { s.beam(at(dx * .55, 1.8, a), at(dx, R - 2, a), .2, steel, st); s.beam(at(dx * 1.09, 3, a), at(dx * 1.09, R, a), .07, red, { glow: true }); s.beam(at(dx, R * .6, a), at(dx, R - 2, a + PI / 20), .07, steel, st).beam(at(dx, R * .6, a), at(dx, R - 2, a - PI / 20), .07, steel, st); });
    s.limb([X + dx * .4, Y, Z], [X + dx * .7, Y, Z], 2.5, 2.5, 0x4a4246, { ...st, seg: 24 });
  }
  ring(M, (a, i) => s.beam(at(-3.2, R - 2, a), at(3.2, i % 2 ? R - 2 : R, a), .1, steel, st));
  ring(20, a => { const [, y, z] = at(0, R, a); s.limb([X - 3.2, y, z], [X + 3.2, y, z], .16, .16, steel, { ...st, seg: 8 }); });
}
// 객차: 난간, 둥근 지붕, 매다는 팔. 매달린 축이 원점. 바퀴의 축과 나란한 양쪽(+x 타는 문, -x 내리는 문)에 문이 있다. open = 문짝을 뺀 모양 (문은 render.js가 따로 달아 여닫는다)
export const DOOR = { half: .36, r: 1.62, y: -3.3 };   // 문 너비의 절반(각도), 문이 달린 반지름, 바닥 높이
const wallArc = (s, a0, a1, c, y = 0) => { const n = Math.max(2, round((a1 - a0) / .2)), P = [[1.62, .38], [1.62, 1.1], [1.55, 1.16], [1.4, 1.16], [1.4, .2]], g = []; for (let k = 0; k <= n; k++) { const q = a0 + (a1 - a0) * k / n; for (const [r, h] of P) g.push([cos(q) * r, y + h, sin(q) * r]); } s.grid(g, P.length, c, { mat: 'paint' }); const T = []; for (let k = 0; k <= n; k++) { const q = a0 + (a1 - a0) * k / n; T.push([cos(q) * 1.64, y + .7, sin(q) * 1.64]); } s.loft(T, .05, 0xa89c84, { mat: 'paint', seg: 5 }); for (const q of [a0, a1]) s.poly(P.map(([r, h]) => [cos(q) * r, y + h, sin(q) * r]), c, { mat: 'paint' }); };
export function wheelCabin(s, i, open = false) {
  const { steel, st } = W, F = new Local(s, 0, 0, 0, 0), c = CABIN[i], Y = DOOR.y, d = DOOR.half;
  for (const e of [-1, 1]) F.limb([e * .5, .1, 0], [e * 1.05, -.75, 0], .07, .07, steel, st);
  F.lathe(0, -.95, 0, [[1.75, -.1], [1.78, 0], [1.5, .16], [.7, .34], [0, .38]], c, { mat: 'paint', seg: 16 }).lathe(0, Y, 0, [[0, 0], [1.2, .02], [1.5, .15], [1.62, .38], [1.4, .38], [1.4, .2], [0, .2]], c, { mat: 'paint', seg: 16 }); ring(8, q => F.limb([cos(q) * 1.55, -2.2, sin(q) * 1.55], [cos(q) * 1.6, -1, sin(q) * 1.6], .05, .05, 0xa89c84, st), .5);
  wallArc(s, d, PI - d, c, Y); wallArc(s, PI + d, TAU - d, c, Y); if (!open) { wallArc(s, -d, d, c, Y); wallArc(s, PI - d, PI + d, c, Y); }
  for (const e of [-1, 1]) { F.box(0, -3.1, e * 1.05, 1.5, .42, .4, 0x7a4a44, { mat: 'fabric' }); for (const x of [-1, 1]) F.limb([x * cos(d) * 1.6, Y + .38, e * sin(d) * 1.6], [x * cos(d) * 1.6, Y + 1.24, e * sin(d) * 1.6], .035, .035, 0xa89c84, st); }
}
// 문짝 하나. 경첩이 원점이고 닫힌 모양이 -z 쪽 경첩에서 +z로 뻗는다
export function wheelDoor(s, i) { const d = DOOR.half, x = cos(d) * DOOR.r, z = -sin(d) * DOOR.r; wallArc(s, -d, d, CABIN[i], 0); s.box(1.6, .78, .36, .1, .07, .2, 0x9a9c9c, { mat: 'paint', solid: false }); s.move(-x, -z); }
const CABIN = [0x8a3a44, 0x9a8c6c, 0x4a5a6c];
// 승강장: 객차 바닥과 같은 높이의 단 둘. 동쪽(광장 쪽)에서 타고 서쪽으로 내린다. 가운데 틈으로 객차가 지나간다
export const DECK = { y: 2.9, in: 1.88, out: 5.4, foot: 9.9, z: 2.4, gate: .7, stair: 1.35 };
export function wheelDeck(s) {
  const { X, Z, steel, st } = W, D = DECK, iron = 0x3c4048, plank = 0x7a6a5c;
  for (const e of [1, -1]) {
    const x = v => X + e * v, mid = (D.in + D.out) / 2, w = D.out - D.in, box = (a, b, z0, z1, y0, y1) => s.colliders.push({ type: 'box', id: s.id, x: x((a + b) / 2), z: Z + (z0 + z1) / 2, hw: abs(b - a) / 2, hd: (z1 - z0) / 2, y0, y1, rot: 0 });
    s.box(x(mid), D.y - .3, Z, w, .24, D.z * 2, iron, { mat: 'paint', solid: false }); for (let i = 0; i < 12; i++) s.box(x(D.in + (i + .5) * w / 12), D.y - .06, Z, w / 12 - .02, .06, D.z * 2, plank, { mat: 'deck', solid: false }); box(D.in, D.out, -D.z, D.z, D.y - .3, D.y);
    s.box(x(D.in + .1), D.y, Z, .2, .012, D.gate * 2, 0xb8902c, { mat: 'paint', solid: false });
    for (const a of [D.in + .25, D.out - .25]) for (const z of [-D.z + .25, D.z - .25]) { s.box(x(a), .4, Z + z, .2, D.y - .7, .2, iron, { mat: 'paint', solid: false }).box(x(a), .4, Z + z, .4, .06, .4, iron, { mat: 'paint', solid: false }); box(a - .1, a + .1, z - .1, z + .1, .4, D.y - .3); } for (const z of [-D.z + .25, D.z - .25]) s.beam([x(D.in + .25), .6, Z + z], [x(D.out - .25), D.y - .35, Z + z], .08, iron, st);
    // 계단: 열 단. 밟는 면은 비탈 하나로 받는다
    const n = 10, run = (D.foot - D.out) / n, rise = (D.y - .4) / n; for (let i = 0; i < n; i++) { const a = D.out + (i + .5) * run, y = D.y - (i + 1) * rise; s.box(x(a), y, Z, run + .04, .07, D.stair * 2, plank, { mat: 'deck', solid: false }); s.box(x(a - run / 2 + .02), y - rise + .07, Z, .03, rise, D.stair * 2, iron, { mat: 'paint', solid: false }); }
    s.colliders.push({ type: 'ramp', id: s.id, x0: min(x(D.out), x(D.foot)), x1: max(x(D.out), x(D.foot)), z0: Z - D.stair, z1: Z + D.stair, y0: .4, y1: D.y, dir: e > 0 ? 'w' : 'e' });
    for (const z of [-D.stair - .06, D.stair + .06]) { s.beam([x(D.out), D.y - .16, Z + z], [x(D.foot), .3, Z + z], .16, iron, { ...st, w: .1 }); const at = t => [x(D.out + (D.foot - D.out) * t), D.y + (.4 - D.y) * t, Z + z]; for (let i = 0; i <= 3; i++) { const p = at(i / 3); s.limb(p, [p[0], p[1] + 1, p[2]], .035, .035, 0xa89c84, st); } for (const h of [1, .55]) { const a = at(0), b = at(1); s.limb([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], .03, .03, 0xa89c84, st); } for (let i = 0; i < 6; i++) { const a = D.out + (D.foot - D.out) * i / 6, b = D.out + (D.foot - D.out) * (i + 1) / 6, y = D.y + (.4 - D.y) * i / 6; box(a, b, z - .05, z + .05, .4, y + .95); } }
    // 난간
    const rail = (a, za, b, zb) => { const L = hypot(b - a, zb - za), m = max(1, round(L / .8)); for (let i = 0; i <= m; i++) s.limb([x(a + (b - a) * i / m), D.y, Z + za + (zb - za) * i / m], [x(a + (b - a) * i / m), D.y + 1.05, Z + za + (zb - za) * i / m], .03, .03, 0xa89c84, st); for (const h of [1.05, .7, .35]) s.limb([x(a), D.y + h, Z + za], [x(b), D.y + h, Z + zb], h > 1 ? .04 : .022, h > 1 ? .04 : .022, 0xa89c84, st); box(min(a, b) - .05, max(a, b) + .05, min(za, zb) - .05, max(za, zb) + .05, D.y, D.y + 1.05); };
    for (const z of [-1, 1]) { rail(D.in, z * D.z, D.out, z * D.z); rail(D.in + .08, z * D.gate, D.in + .08, z * D.z); rail(D.out, z * (D.stair + .06), D.out, z * D.z); }
    // 문 위의 틀과 글씨
    for (const z of [-1.5, 1.5]) s.limb([x(D.out - .1), D.y, Z + z], [x(D.out - .1), D.y + 2.75, Z + z], .06, .05, 0x7a2f3a, st); s.box(x(D.out - .1), D.y + 2.7, Z, .16, .52, 3.3, 0x7a2f3a, { mat: 'paint', solid: false }); s.sign({ text: e > 0 ? '타는 곳' : '내리는 곳', w: 2.2, h: .42, x: x(D.out), y: D.y + 2.96, z: Z, yaw: e * PI / 2, lit: .25 });
    for (const z of [-1.62, 1.62]) s.ball(x(D.out - .1), D.y + 2.84, Z + z, .07, e > 0 ? 0xffd08a : 0xff8a70, { glow: true, seg: 8 }); s.emit(x(5.9), D.y + 3.1, Z, e > 0 ? 0xffc890 : 0xff9a7a, { size: 1.6, power: .45, flicker: .12 });
  }
}
export function wheel(s) {
  const { X, Y, Z, R, steel, st } = W;
  s.box(X, 0, Z, 22, .4, 44, 0x5a5650, { mat: 'concrete' }); s.box(X, .4, Z, 9, .06, 43, 0x7a6a5c, { mat: 'deck', solid: false });
  s.limb([X - 8, Y, Z], [X + 8, Y, Z], 1.1, 1.1, 0x4a4246, { ...st, seg: 20 }); for (const e of [-1, 1]) for (const [d, r] of [[7.7, 1.7], [8.2, 1.2]]) s.limb([X + e * (d - .3), Y, Z], [X + e * (d + .3), Y, Z], r, r, steel, { ...st, seg: 20 });
  for (const dx of [-7, 7]) { for (const dz of [-17, 17]) { // 격자 다리
    const a = [X + dx, Y, Z], b = [X + dx * 1.25, .8, Z + dz], w = t => .35 + t * 1.05, P = (t, i, j) => [a[0] + (b[0] - a[0]) * t + i * w(t) * .7, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + j * w(t)], n = 11, L = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [i, j] of L) s.beam(P(0, i, j), P(1, i, j), .24, steel, st); for (let k = 0; k < n; k++) for (let q = 0; q < 4; q++) { const u = L[q], v = L[(q + 1) % 4]; s.beam(P(k / n, ...u), P((k + 1) / n, ...v), .1, steel, st); if (k) s.beam(P(k / n, ...u), P(k / n, ...v), .1, steel, st); }
    s.box(X + dx * 1.25, 0, Z + dz, 3, 3, 3, 0x5a5650, { visible: false }); s.box(X + dx * 1.25, 0, Z + dz, 3.2, .9, 3.6, 0x6a665e, { mat: 'concrete', solid: false }).box(X + dx * 1.25, .9, Z + dz, 2.5, .5, 3, 0x6a665e, { mat: 'concrete', solid: false }); s.detail(() => { for (const [i, j] of L) s.cyl(X + dx * 1.25 + i * .95, 1.4, Z + dz + j * 1.2, .1, .22, 0x5e3a2c, { seg: 6, solid: false }); });
  } for (const t of [.3, .62]) s.beam([X + dx * (1 + .25 * t), Y * (1 - t), Z - 17 * t], [X + dx * (1 + .25 * t), Y * (1 - t), Z + 17 * t], .3, steel, st); }
}

export function circus(s) {
  const X = 178, Z = 20, R = 34, K = 32, H = 8, red = 0x9a3038, cream = 0xb8ab92, cloth = { mat: 'fabric' }, P = (r, a, y) => [X + cos(a) * r, y, Z + sin(a) * r];
  s.cyl(X, 0, Z, R - .5, .12, 0x7b6a58, { seg: 48, mat: 'dirt' });
  const seg = 2 * R * Math.tan(PI / K) + .1;
  for (let i = 0; i < K; i++) {
    const a = i / K * TAU + PI / K, x = X + cos(a) * R, z = Z + sin(a) * R, c = i % 2 ? red : cream, h = PI / K, open = i === K / 2 || i === K / 2 - 1 || i === 0, y0 = open ? 4.5 : 0; // 서쪽 정문, 동쪽 뒷문
    s.box(x, y0, z, .5, H - y0, seg, c, { rot: -a, visible: false });
    // 주름진 벽
    const g = [], m = 9; for (const v of [H, H * .55, y0 || .02]) for (let j = 0; j < m; j++) { const t = j / (m - 1), q = a - h + t * 2 * h; g.push(P(R + sin(t * TAU * 2) * .16 * (1.3 - v / H) + .06, q, v)); } s.grid(g, m, c, cloth);
    // 처진 지붕, 물결 처마, 솔기 밧줄
    const f = []; for (const [t, sag] of [[0, 0], [.1, .7], [.25, 1.5], [.45, 2.1], [.65, 1.8], [.85, .8], [1, 0]]) for (const e of [0, .5, 1]) f.push(P(R + 1.6 + (1.5 - R - 1.6) * t, a - h + e * 2 * h, H + 20 * t - sag - (e === .5 ? sin(t * PI) * .35 : 0))); s.grid(f, 3, c, cloth);
    for (let k = 0; k < 3; k++) { const p = P(R + 1.6, a - h + k * 2 * h / 3, H), q = P(R + 1.6, a - h + (k + 1) * 2 * h / 3, H), u = P(R + 1.62, a - h + (k + .5) * 2 * h / 3, H - 1.05); s.poly([p, q, [q[0], H - .6, q[2]], u, [p[0], H - .6, p[2]]], k % 2 ? cream : red, cloth); }
    if (!open && i % 2 && abs(i - K / 2) > 2) { const o = P(R + 5.5, a, .1); s.limb(P(R + 1.6, a, H), o, .035, .035, 0x8a7c5c, { mat: 'wood', seg: 4 }); s.limb([o[0], -.2, o[2]], P(R + 5.8, a, .55), .07, .05, 0x4a3a2d); }
    if (i % 2) s.detail(() => { s.limb(P(R - .4, a - h, 0), P(R - .4, a - h, H), .09, .09, 0x6a5c4c, { mat: 'wood' }); }); if (i % 4 === 0) s.beam(P(R, a - h, H - .1), P(2, a - h, 25.4), .1, 0x5a5040, { mat: 'wood' });
  }
  for (const [a0, y] of [[PI, 4.5], [PI / K, 4.5]]) for (const e of [-1, 1]) { const w = a0 === PI ? .2 : .1, g = []; for (const v of [0, .4, 1]) for (let j = 0; j < 4; j++) g.push(P(R + .25 + sin(j * 2.2) * .12, a0 + e * (w - (1 - v) * w * .1 * j - v * .035 * j + v * .02), y * (1 - v) + .05)); s.grid(g, 4, red, cloth); } // 걷어 묶은 입구 천
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; s.box(X + cos(a) * 13, 0, Z + sin(a) * 13, .6, .4, 4.2, red, { rot: -a, mat: 'siding' }); s.box(X + cos(a) * 13, .4, Z + sin(a) * 13, .8, .08, 4.25, cream, { rot: -a, mat: 'siding', solid: false }); }
  for (const [dx, dz] of [[-15, -15], [15, -15], [-15, 15], [15, 15]]) { s.cyl(X + dx, 0, Z + dz, .45, 14, 0x7b6f60, { seg: 12, mat: 'wood', r1: .3 }); s.lathe(X + dx, 0, Z + dz, [[.8, 0], [.8, .3], [.5, .5]], 0x5e3a2c, { seg: 12 }); for (const v of [3, 7, 11.5]) s.lathe(X + dx, v, Z + dz, [[.44, 0], [.5, .05], [.5, .2], [.42, .25]], IRON, { seg: 12 }); }
  for (const [i, j] of [[-1, -1], [-1, 1]]) { s.beam([X + i * 15, 12.8, Z - 15 * j], [X - i * 15, 12.8, Z - 15 * j], .2, IRON); s.beam([X - 15 * j, 12.8, Z - 15], [X - 15 * j, 12.8, Z + 15], .2, IRON); }
  s.cyl(X, 27, Z, .22, 8, 0x6a5c4c, { seg: 8, mat: 'wood' }); s.lathe(X, 27.4, Z, [[1.8, 0], [1.9, .3], [1.2, .9], [.4, 1.4], [.3, 2]], red, { seg: 20, mat: 'paint' }); flag(s, X + .2, 34.6, Z, red, 1.5);
  s.sign({ text: '별빛 서커스', x: X - R - 2.1, y: 7.4, z: Z, w: 20, h: 4, side: 'w', lit: .7 });
  s.sign({ art: 'clown', x: X - R - 2.2, y: 14.6, z: Z, w: 11, h: 11, side: 'w', lit: .15 });
  s.box(X - R - 1.9, 5.2, Z, .3, 4.4, 20.6, 0x3a2c28, { mat: 'wood', solid: false }); s.detail(() => { for (let i = 0; i < 21; i++) for (const v of [5.3, 9.5]) s.ball(X - R - 2.12, v, Z - 10 + i, .1, 0xc0a468, { seg: 6, mat: 'glass' }); });
  for (const dz of [-4, 4]) { s.limb([X - R - 1.75, 0, Z + dz * 2.6], [X - R - 1.75, 15, Z + dz], .22, .18, 0x4a3c33); s.beam([X - R - 1.8, 10, Z + dz * 1.5], [X - R - 1.8, 18, Z + dz * .9], .2, 0x4a3c33); }
  s.emit(X - R - 5, 9, Z, 0xff5a3c, { flicker: .5, size: 7 });
}

const LIT = 0xb07c3c;
// 둥근 성탑: 벌어진 밑동, 돌림띠, 받침돌, 톱니, 고깔지붕, 깃발
function tower(s, x, z, y, r, h, rr, rh, wins = [], pennant) {
  const c = 0x7b83a4, t = 0x8a90ac, roof = 0x3e4478; s.lathe(x, y, z, [[r + .7, -2], [r + .5, .5], [r, 2.4], [r, h * .5 - .2], [r + .22, h * .5], [r + .22, h * .5 + .4], [r, h * .5 + .5], [r, h - 3], [r + 1.1, h - 1.6], [r + 1.1, h]], c, { seg: 28, mat: 'ashlar' }); s.colliders.push({ type: 'cyl', id: s.id, x, z, r, y0: y, y1: y + h });
  ring(20, a => { const F = new Local(s, x + sin(a) * r, y, z + cos(a) * r, a); F.box(0, h - 2.7, .45, .55, 1.1, 1, t, { mat: 'concrete' }).box(0, h, .85, 1.15, .9, .5, c, { mat: 'ashlar' }); });
  s.lathe(x, y + h, z, [[rr - .2, .5], [rr + .3, .4], [rr + .3, .6], [rr * .8, rh * .16], [rr * .5, rh * .45], [rr * .2, rh * .78], [.12, rh]], roof, { seg: 28, mat: 'shingle' }); s.lathe(x, y + h + rh - .3, z, [[.3, 0], [.35, .2], [.12, .5], [.3, .9], [.08, 1.2], [.05, 3]], BRASS, { mat: 'paint', seg: 10 }); if (pennant) flag(s, x + .05, y + h + rh + 2.6, z, 0x6a3a5c, .9);
  for (const [a, v, lit] of wins) { const F = new Local(s, x + sin(a) * (r - .1), y + v, z + cos(a) * (r - .1), a); windowUnit(F, 0, 0, 1.2, 2.6, { win: 'arch', trim: t, trimMat: 'concrete' }, 1); if (lit) F.box(0, .2, .06, .9, 1.7, .02, LIT, { glow: true }); }
}
export function castleTowers(s) {
  const c = 0x7b83a4, t = 0x8a90ac;
  for (const x of [-28, 28]) for (const z of [-207, -163]) { const front = z > -200, o = x < 0 ? -1 : 1; tower(s, x, z, 4, 6, 30, 7.4, 15, [[0, 18.8, front], [0, 24.6 - .8, front], [o * PI / 2, 14], [o * PI / 2, 21], [front ? 0 : PI, 9], [o * PI / 4, 11]], true); }
  s.box(0, 22.6, -185, 26, 16, 22, c, { mat: 'ashlar' });
  for (const [L, D, yaw] of [[26, 22, 0], [26, 22, PI], [22, 26, PI / 2], [22, 26, -PI / 2]]) { // 중앙 성채
    const F = new Local(s, 0, 22.6, -185, yaw), n = round(L / 2.2); F.box(0, 15.2, D / 2 + .3, L + 1.4, 1.4, .9, c, { mat: 'ashlar' }); for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * L / n; F.box(u, 16.6, D / 2 + .35, L / n * .56, 1.1, .8, c, { mat: 'ashlar' }).box(u - L / n / 2, 14.4, D / 2 + .3, .5, .9, .7, t, { mat: 'concrete' }); }
    F.box(0, 7, D / 2 + .1, L + .2, .4, .35, t, { mat: 'concrete' }); for (const e of [-1, 1]) F.box(e * L / 2, 0, D / 2, 1.6, 16, 1.6, t, { mat: 'ashlar' }); const G = new Local(s, ...F.at(0, 0, D / 2), yaw); for (const [u, v] of [[-7, 6.2], [7, 6.2], [0, 11 - .4], [0, 5]]) { windowUnit(G, u, v, 1.6, 3, { win: 'arch', trim: t, trimMat: 'concrete' }, 1); if (!yaw && !(u === 0 && v === 5)) G.box(u, v + .2, .06, 1.2, 2, .02, LIT, { glow: true }); }
  }
  tower(s, 0, -185, 38.6, 8, 10, 9.6, 20, [[-.38, 4, true], [.38, 4, true], [PI / 2, 4], [-PI / 2, 4], [PI, 4]], false); for (const e of [-1, 1]) for (const z of [-175.5, -194.5]) tower(s, e * 12.6, z, 34, 1.7, 9, 2.3, 6, [], false); // 모서리 작은 탑
  s.torus(0, 70.6, -185, 1.5, .12, 0xe8dcb0, { axis: 'z', glow: true, seg: 40 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + PI / 2, b = a + TAU * .4; s.beam([cos(a) * 1.4, 70.6 + sin(a) * 1.4, -185], [cos(b) * 1.4, 70.6 + sin(b) * 1.4, -185], .1, 0xe8dcb0, { glow: true }); }
}

export function hauntedTower(s) {
  const x = -160, z = 128, c = 0x5b5a72, t = 0x3a3440, S = { win: 'sash', trim: t, trimMat: 'siding', shutters: 0x2e2a3a, boards: .5 }; s.box(x, 12, z, 10, 11, 10, c, { mat: 'siding' });
  for (let i = 0; i < 4; i++) { const F = new Local(s, x + sin(i * PI / 2) * 5, 12, z + cos(i * PI / 2) * 5, i * PI / 2); F.box(-4.9, 0, 0, .5, 11, .4, t, { mat: 'siding' }).box(0, 10.2, .1, 10.6, .8, .5, t, { mat: 'siding' }).box(0, 10.8, .4, 11.6, .2, 1.2, t, { mat: 'siding' }); for (const u of [-2.4, 2.4]) windowUnit(F, u, 5.6, 1.3, 2.8, S, i * 3 + (u > 0)); F.detail(() => { for (let k = 0; k < 9; k++) F.beam([-4.6 + k * 1.15, 9.6, .15], [-4.6 + k * 1.15, 10.8, .8], .14, t, { mat: 'wood' }); }); for (let k = 0; k < 9; k++) F.limb([-2 + k * .5, 19.4 - 1.2, -3], [-2 + k * .5, 20.1 - 1.2 + (k % 2) * .3, -3], .04, .015, IRON); }
  s.lathe(x, 23, z, [[8.3, 0], [8.3, .15], [6.2, 1.5], [4.6, 3.8], [3.2, 6.8], [0, 7]], 0x33324a, { seg: 4, rot: PI / 4, mat: 'shingle' }); s.lathe(x, 29.8, z, [[.5, 0], [.2, .6], [.35, 1], [.06, 1.5], [.03, 4]], IRON, { seg: 8, smooth: true }); s.beam([x - .9, 32.6, z], [x + .9, 32.6, z], .06, IRON);
}
export function dollTurret(s) {
  const x = 114, z = -87, S = { win: 'arch', trim: 0xc9b8a8, trimMat: 'siding' }; s.lathe(x, 0, z, [[5.3, -.5], [5.3, .8], [5, .9], [5, 6], [5.2, 6.1], [5.2, 6.5], [5, 6.6], [5, 12.4], [5.2, 12.5], [5.2, 12.9], [5, 13], [5, 18], [5.7, 18.7], [5.7, 19]], 0xb87896, { seg: 28, mat: 'siding' }); s.colliders.push({ type: 'cyl', id: s.id, x, z, r: 5, y0: 0, y1: 19 });
  for (const y of [6.1, 12.5, 18.6]) s.lathe(x, y, z, [[5.05, 0], [5.35, .06], [5.35, .34], [5.05, .4]], 0xc9b8a8, { seg: 28, mat: 'siding' }); ring(6, (a, i) => { for (const v of [2, 8.2, 14.2]) windowUnit(new Local(s, x + sin(a) * 4.92, 0, z + cos(a) * 4.92, a), 0, v, 1.2, 2.6, S, 1); }, .5);
  s.lathe(x, 19, z, [[6.4, -.2], [6.6, 0], [5.4, 1.2], [3.4, 4], [1.6, 7], [.2, 10]], 0x6d3856, { seg: 28, mat: 'shingle' }); s.lathe(x, 28.7, z, [[.4, 0], [.5, .3], [.15, .7], [.35, 1.1], [.05, 1.6], [.03, 3]], BRASS, { seg: 10, mat: 'paint' }); flag(s, x, 31.6, z, 0xc27c9c, .8);
}
export function factoryStacks(s) {
  for (const x of [206, 216]) { s.lathe(x, -1, -207, [[3.2, 0], [3.2, 3.2], [2.7, 3.8], [2.55, 10], [2.7, 10.1], [2.7, 10.5], [2.5, 10.6], [2.15, 30], [2.3, 30.2], [2.3, 30.6], [2.1, 30.7], [2, 34], [2.5, 35.2], [2.5, 36.4], [1.9, 37], [1.6, 37], [1.6, 34]], 0x8a5442, { seg: 24, mat: 'brick' }); s.colliders.push({ type: 'cyl', id: s.id, x, z: -207, r: 2.6, y0: 0, y1: 36 });
    for (const v of [7, 14, 20, 26]) { const r = 2.62 - v * .0172; s.lathe(x, v, -207, [[r, 0], [r + .08, .02], [r + .08, .2], [r, .22]], 0x5e3a2c, { seg: 24 }); } for (const e of [-.25, .25]) s.limb([x + e, .5, -204.2], [x + e, 35.6, -204.7], .03, .03, IRON); s.detail(() => { for (let v = 1; v < 35; v += .5) s.beam([x - .25, v, -204.2 - v * .0145], [x + .25, v, -204.2 - v * .0145], .035, IRON); }); }
}

export function paradeStands(s) {
  for (const side of [-1, 1]) { for (let i = 0; i < 5; i++) { const x = side * (46 + i * 2.5), h = .5 + i * .4; s.box(x, 0, 120, 2.5, h, 44, 0x6d6a72, { mat: 'concrete' }); for (const e of [-.22, 0, .22]) s.box(x + side * .5 + e, h + .34, 120, .18, .05, 43, 0x5b4838, N); s.detail(() => { for (let z = 99; z < 142; z += 2.6) s.box(x + side * .5, h, z, .5, .34, .08, IRON, N); s.box(x - side * 1.22, h - .02, 120, .08, .04, 44, 0x8a7a30, { mat: 'paint', solid: false }); }); }
    const x = side * 57.2; for (let z = 98.2; z <= 142; z += 3.65) s.limb([x, 2, z], [x, 3.4, z], .04, .04, IRON); for (const y of [2.8, 3.4]) s.limb([x, y, 98.2], [x, y, 141.9], .04, .04, IRON); }
}

// 닫힌 Catmull-Rom 곡선 표본
export function trackPoints(step = 8) {
  const n = TRACK.length, out = [];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [0, 1, 2, 3].map(k => TRACK[(i + k) % n]), m = i < 9 || i > n - 6 ? step : max(step, round(hypot(p2[0] - p1[0], p2[2] - p1[2]) / 3));
    for (let j = 0; j < m; j++) { const t = j / m; out.push([0, 1, 2].map(k => .5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t * t + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))); }
  }
  return out;
}

// 유령 열차 선로. 낮은 곳은 바닥에 깔리고, 높은 곳은 나무 기둥 고가가 된다
export function ghostTrack(s, H, clear) {
  const pts = trackPoints(), rail = 0x7a6a60, wood = 0x4a3c33, L = pts.length; let since = 9;
  const frame = i => { const a = pts[(i + L - 1) % L], p = pts[i % L], q = pts[(i + 1) % L], dx = q[0] - a[0], dz = q[2] - a[2], l = hypot(dx, dz) || 1; return { p, nx: -dz / l, nz: dx / l }; }, off = (f, o, y = 0) => [f.p[0] + f.nx * o, f.p[1] + y, f.p[2] + f.nz * o];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % L], dx = q[0] - p[0], dz = q[2] - p[2], len = hypot(dx, dz) || 1, f = frame(i), g = frame(i + 1), { nx, nz } = f, ground = H(p[0], p[2]), y = p[1] - ground;
    for (const o of [-.75, .75]) { s.beam(off(f, o, .02), off(g, o, .02), .09, rail, { mat: 'rust' }).beam(off(f, o, -.08), off(g, o, -.08), .07, rail, { mat: 'rust', w: .18 }); if (y > .5) s.beam(off(f, o, -.4), off(g, o, -.4), .3, wood, { w: .2 }); }
    const n = max(1, round(len / 1)); for (let k = 0; k < n; k++) { const t = k / n, m = [0, 1, 2].map(j => p[j] + (q[j] - p[j]) * t), w = 1.25 + ((i * 7 + k * 3) % 5) * .05; s.beam([m[0] - nx * w, m[1] - .19, m[2] - nz * w], [m[0] + nx * w, m[1] - .19, m[2] + nz * w], .14, wood, { w: .24 }); }
    since += len;
    // 낮게 뜬 구간은 둑으로 막아 몸이 끼지 않게 한다
    if (y > .55 && y < 2.6) s.box((p[0] + q[0]) / 2, ground - 1, (p[2] + q[2]) / 2, len + .4, max(p[1], q[1]) - .28 - ground + 1, 2.4, 0x5a5450, { rot: Math.atan2(-dz, dx), mat: 'ashlar' });
    else if (y >= 2.6 && since > 8 && clear(p[0], p[2])) { // 엇갈린 가새를 댄 목조 교각
      since = 0; const w = 1.2 + y * .09, side = (e, t) => { const o = e * (w + (1 - w) * t); return [p[0] + nx * o, ground - .5 + (p[1] - .5 - ground + .5) * t, p[2] + nz * o]; }, m = max(1, round(y / 3)); for (const e of [-1, 1]) s.limb(side(e, 0), side(e, 1), .24, .2, wood, { seg: 8 });
      for (let k = 0; k <= m; k++) { const t = .06 + k / m * .92; s.beam(side(-1.12, t), side(1.12, t), .2, wood); if (k < m) { const u = .06 + (k + 1) / m * .92; s.beam(side(-1, t), side(1, u), .13, wood); s.beam(side(1, t), side(-1, u), .13, wood); } } s.beam(side(-1.4, 1), side(1.4, 1), .32, wood);
      for (const e of [-1, 1]) { const a = side(e, 0); s.box(a[0], ground - .5, a[2], .5, 3.5, .5, 0, { visible: false }); s.box(a[0], ground - .6, a[2], .9, .9, .9, 0x6a665e, { mat: 'concrete', solid: false, rot: Math.atan2(-dz, dx) }); }
    }
  });
}
