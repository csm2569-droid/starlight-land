// 인형의 집 작업실의 물건들: 천장 수레에 매달린 대형 집게, 머리를 얹는 받침대, 머리가 빠지는 마네킹, 안전핀, 점검표, 바깥 조작 패널. 모양과 움직임만 맡고, 무엇을 할 수 있는지는 pincer.js가 정한다
//   조작하는 사람은 물건의 앞(+z)에 선다. 패널은 허리 높이 아래라 집게와 여럿이를 가리지 않는다
import * as THREE from 'three';
import { plate, shape } from './shape.js';
import { FONT, canvas, label, lamp, stripes } from './crushkit.js';
import { FINGER, finger, span } from '../monsters/talons.js';
import { dummyEyes, dummyHead } from '../monsters/wreck.js';

const { PI, sin, cos, hypot, abs, min, max } = Math, PAINT = { mat: 'paint' }, RUST = { mat: 'rust' }, RUB = { mat: 'fabric' }, WOOD = { mat: 'wood' }, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const RIG = { half: 2.25, top: 4.62, up: 3.75, low: 2.5 }; // 기둥까지의 거리, 들보의 높이, 집게가 쉬는 높이, 붙잡는 높이 (집게 머리 기준)

// ── 뼈대 ── 네 기둥과 들보, 바닥의 노란 원, 벽 쪽 작업대와 걸린 부품들
export function gantry(k) {
  const H = RIG.half, T = RIG.top; k.mk(L => {
    for (const x of [-H, H]) for (const z of [-H, H]) { L.limb([x, 0, z], [x, T, z], .085, .075, 0x5a3a34, { ...RUST, seg: 10 }).box(x, 0, z, .36, .05, .36, 0x33302c, RUST); for (const [a, b] of [[-x, z], [x, -z]]) L.limb([x, T - .7, z], [x + (a - x) * .16, T - .05, z + (b - z) * .16], .028, .028, 0x5a3a34, { ...RUST, seg: 6 }); }
    for (const z of [-H, H]) L.box(0, T, z, H * 2 + .3, .2, .13, 0x7a3a30, PAINT); for (const x of [-H, H]) L.box(x, T + .02, 0, .12, .16, H * 2, 0x7a3a30, PAINT); for (const x of [-.42, .42]) L.box(x, T + .2, 0, .1, .12, H * 2 + .2, 0x6a675f, RUST); for (let i = 0; i < 12; i++) L.box(-H + (i + .5) * H / 6, T + .04, H + .068, .16, .12, .006, i % 2 ? 0xb8922c : 0x1c1a18, PAINT);
    for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; L.box(cos(a) * 1.45, .004, sin(a) * 1.45, .2, .004, .09, i % 2 ? 0xa8842a : 0x24211c, { ...PAINT, rot: -a + PI / 2 }); }
    L.loft([[-H, T + .1, -H], [-H - .1, 2.6, -H - .2], [-H - .05, .1, -H - .1]], .03, 0x17181a, { ...RUB, seg: 7 });
  }); for (const x of [-H, H]) for (const z of [-H, H]) k.g.world.add({ type: 'cyl', id: 'pincer', x: k.at(x, 0, z).x, z: k.at(x, 0, z).z, r: .13, y0: k.at().y, y1: k.at().y + T });
}
// 부품을 걸어 둔 틀. 쓰다 남은 인형의 팔과 다리가 매달려 있다
export function rack(k) {
  k.block(1.9, 1.75, .4); const C = { mat: 'ceramic' }, S = 0x6a6052; k.mk(L => { for (const x of [-.9, .9]) L.limb([x, 0, 0], [x, 1.9, 0], .03, .03, 0x4a4844, { ...RUST, seg: 8 }).box(x, 0, 0, .07, .04, .5, 0x33302c, RUST); L.limb([-.95, 1.88, 0], [.95, 1.88, 0], .022, .022, 0x6a675f, { ...RUST, seg: 8 });
    for (let i = 0; i < 7; i++) { const x = -.75 + i * .25, y = 1.84, l = .34 + .05 * (i * 5 % 3), c = [S, 0x5a5246, 0x4a3c34][i % 3], e = i % 2 ? .05 : -.04; L.torus(x, y - .02, 0, .03, .005, 0x8a8c88, { axis: 'x', ...PAINT, seg: 12, ring: 5 }).limb([x, y - .05, 0], [x + e, y - .05 - l, .03], .048, .038, c, { ...C, seg: 10 }).ball(x + e, y - .05 - l, .03, .042, 0x3a3630, { ...C, seg: 9 }).limb([x + e, y - .05 - l, .03], [x + e * 1.4, y - .05 - l * 1.85, i % 2 ? .1 : 0], .036, .026, c, { ...C, seg: 9 }); if (i % 3) L.ball(x + e * 1.5, y - .08 - l * 1.9, i % 2 ? .12 : 0, .036, c, { ...C, sy: 1.4, seg: 8 }); else L.ball(x + e * 1.5, y - .08 - l * 1.9, .04, .04, 0x241c1a, { ...C, sz: 1.8, sy: .7, seg: 8 }); }
    L.box(0, .04, 0, 1.7, .4, .36, 0x4e3a28, WOOD); for (let i = 0; i < 9; i++) L.ball(-.7 + i * .175, .46 + .03 * (i % 3), .06 * (i % 2 ? 1 : -1), .08, [0x7a6a58, 0x5a3430, 0x3a4048][i % 3], { mat: i % 2 ? 'fur' : 'fabric', sy: .7, seg: 9 }); });
}
// 점검표: 집게 기둥에 걸린 집게판
export function plateSign(k) { k.mk(L => L.limb([0, 0, -.03], [0, .84, -.03], .018, .018, 0x4a4844, { ...RUST, seg: 8 }).box(0, 0, -.03, .26, .03, .26, 0x33302c, RUST)); const p = k.pivot(0, .92, 0); p.rotation.x = -.55; k.mk(L => L.box(0, -.21, -.012, .34, .44, .015, 0x5a4228, WOOD).box(0, .19, .004, .1, .04, .02, 0x8a8c88, PAINT), p); const c = canvas(300, 390), q = c.getContext('2d'); if (q) { q.fillStyle = '#c8bea0'; q.fillRect(0, 0, 300, 390); q.fillStyle = '#3a2c20'; q.textAlign = 'center'; q.font = FONT(34); q.fillText('집게 점검표', 150, 52); q.strokeStyle = '#6a5a44'; q.lineWidth = 3; ['받침대에 머리', '전원', '하중 측정', '안전핀'].forEach((t, i) => { const y = 108 + i * 64; q.strokeRect(28, y - 24, 30, 30); q.textAlign = 'left'; q.font = FONT(28); q.fillText(t, 74, y); }); q.fillStyle = '#7a2a20'; q.font = FONT(24); q.textAlign = 'center'; q.fillText('사람이 안에 있을 때 금지', 150, 366); const f = plate(c, .3, .39); f.position.set(0, -.01, .001); p.add(f); } }
// 받침대: 목이 들어갈 홈. 머리가 앉으면 눌린다
export function cradle(k) { k.block(.36, .8, .36); k.mk(L => L.box(0, 0, 0, .44, .05, .44, 0x33302c, RUST).limb([0, .05, 0], [0, .62, 0], .06, .05, 0x5a3a34, { ...RUST, seg: 12 })); const cup = k.pivot(0, .66, 0); k.mk(L => { L.limb([0, -.06, 0], [0, .02, 0], .15, .16, 0x6a675f, { ...RUST, seg: 22 }).torus(0, .025, 0, .1, .016, 0x2a1c18, { axis: 'y', ...RUB, seg: 22, ring: 6 }); for (let i = 0; i < 3; i++) { const a = i * 2.094; L.loft([[cos(a) * .14, .01, sin(a) * .14], [cos(a) * .17, .09, sin(a) * .17], [cos(a) * .14, .13, sin(a) * .14]], .012, 0x8a8c88, { ...PAINT, seg: 6 }); } }, cup); return { cup, lamp: lamp(k, .0, .52, .075) }; }
// 마네킹: 나무 받침에 선 몸통. 머리는 따로 움직이는 물건이다 (Head)
export const NECK = [0, 1.47, 0];
export function dummy(k) {
  k.block(.5, 1.5, .4); const C = { mat: 'ceramic', seg: 20 }, S = 0x2f2a23; k.mk(L => { L.lathe(0, 0, 0, [[0, 0], [.26, 0], [.26, .03], [.22, .05], [.03, .06], [.03, .72], [0, .72]], 0x4a3626, { ...WOOD, seg: 24 }); const T = [[.72, .13, .1], [.8, .165, .12], [.92, .15, .11], [1.02, .125, .095], [1.14, .145, .11], [1.26, .17, .12], [1.34, .175, .1], [1.4, .13, .08], [1.435, .06, .055], [1.47, .055, .052]];
    for (let i = 0; i < T.length - 1; i++) { const [y, a, d] = T[i], [Y, A, D] = T[i + 1], n = 22; for (let j = 0; j < n; j++) { const u = j / n * PI * 2, v = (j + 1) / n * PI * 2; L.poly([[cos(v) * a, y, sin(v) * d], [cos(u) * a, y, sin(u) * d], [cos(u) * A, Y, sin(u) * D], [cos(v) * A, Y, sin(v) * D]], S, { mat: 'ceramic' }); } }
    for (const e of [-1, 1]) L.ball(e * .19, 1.33, 0, .05, 0x3a3630, C).limb([e * .19, 1.33, 0], [e * .235, 1.08, .02], .042, .034, S, C).ball(e * .235, 1.08, .02, .036, 0x3a3630, C).limb([e * .235, 1.08, .02], [e * .22, .86, .09], .033, .024, S, C).ball(e * .22, .82, .1, .032, S, { ...C, sy: 1.5 }); L.limb([0, 1.44, 0], [0, 1.49, 0], .03, .03, 0x8a8c88, { ...RUST, seg: 12 }); for (let i = 0; i < 3; i++) L.torus(0, 1.455 + i * .013, 0, .031, .004, 0x5a5c58, { axis: 'y', ...RUST, seg: 14, ring: 5 }); });
}
export function pin(k) { k.block(.3, .9, .26); k.mk(L => L.limb([0, 0, 0], [0, .62, 0], .04, .04, 0x4a4844, { ...RUST, seg: 10 }).box(0, .6, 0, .28, .3, .16, 0x8a6a24, PAINT).box(0, .64, .082, .22, .2, .006, 0x1c1a18, PAINT)); const p = k.pivot(0, .75, .09); k.mk(L => L.limb([0, 0, -.06], [0, 0, .09], .014, .014, 0xb8bab4, { ...PAINT, seg: 10 }).torus(0, 0, .125, .036, .008, 0xa02a20, { axis: 'x', ...PAINT, seg: 18, ring: 7 }), p); return { pull: v => { p.position.z = .09 + .16 * v; p.rotation.x = .5 * v; p.position.y = .75 - .05 * v * v; }, lamp: lamp(k, .1, .855, .085, null, .013) }; }
// 작업 종: 줄을 당기면 울린다. 패널 옆에 있다
export function bell(k) { k.block(.24, 1.5, .24); k.mk(L => L.box(0, 0, 0, .3, .04, .3, 0x33302c, RUST).limb([0, .04, 0], [0, 1.42, 0], .026, .024, 0x4a4844, { ...RUST, seg: 8 }).loft([[0, 1.42, 0], [0, 1.5, .08], [0, 1.44, .2]], .018, 0x4a4844, { ...RUST, seg: 7 })); const p = k.pivot(0, 1.42, .2); k.mk(L => L.lathe(0, -.17, 0, [[.0, .16], [.03, .16], [.05, .13], [.06, .06], [.095, 0], [.08, 0], [.05, .06], [0, .14]], 0x9a7a30, { ...PAINT, seg: 22 }).ball(0, -.17, 0, .022, 0x3a3630, { ...RUST, seg: 8 }).limb([0, -.17, 0], [0, -.55, 0], .005, .005, 0x9a8a68, { ...RUB, seg: 5 }).ball(0, -.57, 0, .022, 0x7a2a24, { ...RUB, seg: 8 }), p); return { swing: v => { p.rotation.x = v; } }; }
// 바깥 조작 패널: 눕힌 화면, 집게를 내리는 손잡이, 덮개 속의 작동 단추
export function board(k, name = '집게 작동') {
  k.block(1.36, .88, .5); k.mk(L => { L.box(0, 0, 0, 1.3, .05, .46, 0x26221f, PAINT).box(0, .05, -.02, 1.24, .64, .38, 0x6a3a34, PAINT).box(0, .1, .176, 1.08, .48, .006, 0x57302b, PAINT); for (const e of [-1, 1]) L.box(e * .64, .05, 0, .03, .7, .44, 0x3a2a26, PAINT); stripes(L, 1.16, .61, .182); L.limb([.5, .03, -.18], [.5, .03, -.8], .035, .035, 0x17181a, { ...RUB, seg: 8 }); });
  const top = k.pivot(0, .71, .02); top.rotation.x = .34; k.mk(L => L.box(0, -.02, 0, 1.28, .05, .46, 0x3a2c28, PAINT), top); const c = canvas(520, 340), pen = c.getContext('2d'), face = pen ? plate(c, .52, .34, { lit: .85 }) : new THREE.Group(); face.rotation.x = -PI / 2; face.position.set(-.32, .034, 0); top.add(face); const LS = [...Array(6)].map((_, i) => lamp(k, .04 + i * .07, .04, -.17, top, .012));
  const stick = k.pivot(.12, .03, .05, top); k.mk(L => { L.limb([0, 0, 0], [0, .13, 0], .012, .01, 0x8a8c88, { ...PAINT, seg: 9 }).ball(0, .145, 0, .03, 0x241f1c, { ...PAINT, seg: 12 }); }, stick); k.mk(L => L.limb([.12, -.004, .05], [.12, .014, .05], .05, .04, 0x1c1a18, { ...RUB, seg: 16 }), top);
  const red = k.pivot(.44, .035, .05, top); k.mk(L => L.limb([0, -.004, 0], [0, .006, 0], .08, .08, 0xb8922c, { ...PAINT, seg: 24 }).limb([0, .006, 0], [0, .04, 0], .055, .052, 0xc02a1c, { ...PAINT, seg: 24 }), red); const cover = k.pivot(.44, .04, -.055, top); cover.add(new THREE.Mesh(new THREE.BoxGeometry(.2, .085, .2), new THREE.MeshStandardMaterial({ color: 0xffb0a0, transparent: true, opacity: .3, roughness: .15 }))); cover.children[0].position.set(0, .043, .1); k.mk(L => L.limb([-.1, 0, 0], [.1, 0, 0], .011, .011, 0x8a8c88, PAINT), cover); const n2 = label(name, .19, .043, { bg: '#3a2c28', ink: '#ffb090', z: 140 }); n2.rotation.x = -PI / 2; n2.position.set(.44, .032, .18); top.add(n2);
  const D = { spots: { red: [.44, .79, .08], face: [-.32, .8, .05] }, lamps: LS, pen, shown: () => { face.userData.tex.needsUpdate = true; }, cover: v => { cover.rotation.x = -1.9 * v; }, press: v => { red.position.y = .035 - .02 * v; }, stick: v => { stick.rotation.x = .5 * v; } };
  // v = { on, title, sub, bad, dot: [x, z] | null, h: 집게 높이(0~1), load: 하중(0~1) }. 위에서 본 작동 범위와 하중 막대
  D.draw = v => { if (!pen) return; const q = pen; q.fillStyle = v.on ? '#1a100e' : '#0c0a0a'; q.fillRect(0, 0, 520, 340); if (v.on) { q.textAlign = 'left'; q.textBaseline = 'alphabetic'; q.fillStyle = v.bad ? '#ff7a58' : '#ffd28a'; q.font = FONT(44); q.fillText(v.title, 24, 58, 475); q.fillStyle = '#d8c8b0'; q.font = FONT(27); q.fillText(v.sub, 24, 100, 475); const X = 130, Y = 222; q.strokeStyle = '#8a5a44'; q.lineWidth = 3; q.strokeRect(X - 86, Y - 86, 172, 172); const inn = v.dot && hypot(...v.dot) < 1.35; q.strokeStyle = inn ? '#ff8a50' : '#8a5a44'; q.beginPath(); q.arc(X, Y, 50, 0, 7); q.stroke(); q.beginPath(); for (const [a, b] of [[1, 0], [0, 1]]) { q.moveTo(X - a * 14, Y - b * 14); q.lineTo(X + a * 14, Y + b * 14); } q.stroke(); if (v.dot) { const x = max(-2.25, min(2.25, v.dot[0])), z = max(-2.25, min(2.25, v.dot[1])); q.fillStyle = '#ff8a50'; q.beginPath(); q.arc(X + x * 37, Y + z * 37, 12, 0, 7); q.fill(); } q.fillStyle = '#d8c8b0'; q.font = FONT(25); q.fillText('하중', 262, 164); q.fillText('높이', 262, 252); q.strokeRect(262, 176, 220, 26); q.strokeRect(262, 264, 220, 26); q.fillStyle = v.load > .5 ? '#ff8a50' : '#ffd28a'; q.fillRect(265, 179, 214 * min(1, v.load), 20); q.fillStyle = '#ffd28a'; q.fillRect(265, 267, 214 * min(1, max(.02, v.h)), 20); } face.userData.tex.needsUpdate = true; };
  return D;
}

// ── 집게 ── 천장 수레, 쇠줄, 집게 머리와 네 갈고리. 갈고리는 monsters/talons.js의 것과 같다
const MID = [.5, 2.2, 3.7, 5.3].map(a => a + .3);
export class Grip {
  constructor(g, at) {
    this.g = g; this.at = at; const R = this.root = new THREE.Group(); R.position.set(at.x, at.y, at.z); g.scene.add(R); this.car = shape(g.mats, L => { L.box(0, RIG.top + .3, 0, 1.06, .1, .62, 0x4a4844, RUST).box(0, RIG.top + .4, 0, .62, .3, .42, 0x7a3a30, PAINT); for (const x of [-.42, .42]) for (const z of [-.24, .24]) L.limb([x - .05, RIG.top + .38, z], [x + .05, RIG.top + .38, z], .07, .07, 0x2a2a2a, { ...RUST, seg: 14 }); L.limb([-.2, RIG.top + .3, 0], [.2, RIG.top + .3, 0], .13, .13, 0x33302c, { ...RUST, seg: 16 }); }); R.add(this.car);
    this.rope = shape(g.mats, L => { for (const x of [-.05, .05]) L.limb([x, 0, 0], [x, -1, 0], .012, .012, 0x3a3a38, { ...RUST, seg: 6 }); }); R.add(this.rope); const H = this.hand = new THREE.Group(); R.add(H); this.crown = shape(g.mats, L => { L.limb([0, .1, 0], [0, .34, 0], .13, .08, 0x5a5650, { ...RUST, seg: 16 }).limb([0, -.06, 0], [0, .12, 0], .24, .22, 0x7a3428, { ...PAINT, seg: 8 }).limb([0, -.16, 0], [0, -.05, 0], .1, .15, 0x33302c, { ...RUST, seg: 14 }).torus(0, .36, 0, .05, .014, 0x6a675f, { axis: 'z', ...RUST, seg: 16, ring: 7 }); for (const a of MID) L.box(cos(a) * .2, -.06, sin(a) * .2, .12, .13, .12, 0x4a4844, { ...RUST, rot: -a }); }); H.add(this.crown); this.f = MID.map(a => { const f = finger(); f.a = a; H.add(f); return f; }); this.h = RIG.up; this.open = 1; this.x = this.z = 0; this.sway = 0; this.tw = 0; this.gone = 0; this.set();
  }
  tips(f) { const o = this.open, a = .5 + .72 * o, b = .5 - .62 * o, c = cos(f.a), s = sin(f.a), A = V(c * .2, 0, s * .2), r = .2 + FINGER.up * sin(a), E = V(c * r, -FINGER.up * cos(a), s * r), r2 = r - FINGER.low * sin(b), B = V(c * r2, E.y - FINGER.low * cos(b), s * r2); return [A, E, B, V(-c, 0, -s)]; }
  set() {
    const H = this.hand, w = sin(this.sway) * this.swing, w2 = cos(this.sway * .8) * this.swing * .7, L = RIG.top + .3 - this.h - .36; this.car.position.set(this.x, 0, this.z); H.position.set(this.x + w * L, this.h, this.z + w2 * L); H.rotation.set(w2 * -.9, this.tw, w * .9); this.rope.position.set(this.x, RIG.top + .3, this.z); this.rope.scale.y = L + (this.gone ? -.1 : 0); this.rope.rotation.set(-w2, 0, w); this.f.forEach(f => { f.visible = !this.gone; if (this.gone) return; const [A, E, B, o] = this.tips(f); span(f.up, A, E, o.clone().negate()); span(f.low, E, B, o.negate()); }); this.crown.rotation.z = this.gone ? .35 : 0;
  }
  get swing() { return this.sw ?? 0; }
  // 갈고리의 세계 좌표 (떨어져 나갈 때)
  ends() { this.root.updateMatrixWorld(true); return this.f.map(f => { const [A, , B] = this.tips(f), M = this.hand.matrixWorld; return [A.applyMatrix4(M), B.applyMatrix4(M)]; }); }
}

// ── 마네킹의 머리 ── 떼고, 들고, 놓고, 던지고, 굴릴 수 있는 물건. st = on 마네킹 위, held 손에, free 바닥, seat 받침대, gone 몸에 붙음
export class Head {
  constructor(g) { this.g = g; const m = this.m = new THREE.Group(), a = new THREE.Mesh(dummyHead(), new THREE.MeshStandardMaterial({ color: 0x40392f, metalness: .02, roughness: .5, envMapIntensity: .5 })), b = new THREE.Mesh(dummyEyes(), new THREE.MeshStandardMaterial({ color: 0x120e0c, metalness: .1, roughness: .25 })); a.castShadow = a.receiveShadow = true; m.add(a, b); g.scene.add(m); this.v = V(); this.st = 'on'; this.q = new THREE.Quaternion(); this.E = new THREE.Euler(0, 0, 0, 'YXZ'); this.still = 0; this.hits = 0; }
  // 손전등 바로 앞에 들고 있을 때는 덜 밝게, 그림자도 앞을 가리지 않게 한다
  tone(near) { if (this.near === near) return; this.near = near; const a = this.m.children[0]; a.material.color.setHex(near ? 0x14110d : 0x40392f); a.castShadow = !near; }
  put(p, yaw, st) { this.tone(0); this.st = st; this.m.position.set(p.x, p.y, p.z); this.m.rotation.set(0, yaw, 0); this.v.set(0, 0, 0); this.m.visible = true; }
  throw(p, v) { this.tone(0); this.st = 'free'; this.m.position.copy(p); this.v.copy(v); this.still = 0; this.m.visible = true; }
  // 들고 있을 때: 화면 오른쪽 아래. 손은 보이지 않는다
  hold(cam, t) { const m = this.m; m.visible = true; this.tone(1); this.E.set(cam.rotation.x * .6, cam.rotation.y, 0); this.q.setFromEuler(this.E); m.position.set(.33, -.37 + .008 * sin(t * 2.1), -.74).applyQuaternion(this.q).add(cam.position); m.quaternion.copy(this.q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.32, .55, .12))); }
  // 구르고 부딪힌다. ring(세기) = 부딪힐 때. 멎으면 true
  step(dt, ring) {
    if (this.st !== 'free' || this.still > .4) return true; const r = .135, w = this.g.world, p = this.m.position, n = max(1, Math.ceil(dt * 120)), h = dt / n; let hard = 0; for (let i = 0; i < n; i++) {
      this.v.y -= 12 * h; const b = { x: p.x + this.v.x * h, y: p.y - .1, z: p.z + this.v.z * h, r }, x = b.x, z = b.z; if (w.resolve(b, c => c.type === 'cyl' && c.r < .05)) { const dx = b.x - x, dz = b.z - z, d = hypot(dx, dz); if (d > .001 && d < .4) { const nx = dx / d, nz = dz / d, vn = this.v.x * nx + this.v.z * nz; if (vn < 0) { this.v.x -= 1.45 * vn * nx; this.v.z -= 1.45 * vn * nz; hard = max(hard, -vn); } } } const mx = b.x - p.x, mz = b.z - p.z; p.x = b.x; p.z = b.z; p.y += this.v.y * h; const y = w.ground(p.x, p.z, p.y + .25)?.y; let on = false; if (y !== undefined && p.y < y + r) { p.y = y + r; on = true; if (this.v.y < -1) { hard = max(hard, -this.v.y); this.v.y *= -.36; } else this.v.y = 0; const f = Math.exp(-h * 1.5); this.v.x *= f; this.v.z *= f; }
      const s = hypot(mx, mz); if (s > 1e-6) this.m.quaternion.premultiply(this.q.setFromAxisAngle(V(mz / s, 0, -mx / s), (on ? 1 : .6) * s / r));
    }
    if (hard > .8) ring?.(hard); const sp = this.v.length(); this.still = sp < .16 ? this.still + dt : 0; return this.still > .4;
  }
}
export const PINCER_ITEM = { dc_head: L => { const C = { mat: 'ceramic', seg: 20 }; L.ball(0, .15, 0, .13, 0x9a8e80, { ...C, sy: 1.1, sx: .9 }).ball(0, .14, .13, .018, 0x9a8e80, C).limb([0, .0, -.01], [0, .05, -.01], .055, .06, 0x9a8e80, C); for (const e of [-1, 1]) L.ball(e * .041, .174, .108, .018, 0x120e0c, { mat: 'glass', seg: 10 }); } };
