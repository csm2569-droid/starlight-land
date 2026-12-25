// 관람차의 미끼 인형: 몸통, 비옷, 머리를 모아 칸에 앉히면 사람처럼 보인다. 스타페이스가 물어뜯는 대로 조각이 떨어져 나간다 (plunge.js)
//   좌표는 칸의 바닥 가운데가 원점이다. 칸이 돌고 흔들리면 함께 움직인다
import * as THREE from 'three';
import { shape } from './shape.js';
import { clamp, ease } from '../monsters/rig.js';

const { sin, cos, PI, min, max, abs, exp } = Math, rnd = (a, b) => a + Math.random() * (b - a), CLOTH = { mat: 'fabric', seg: 12 }, SKIN = 0xb09a78, PATCH = 0x7a5a48, THREAD = 0x2a1c18, COAT = 0xc89a2a, SHOE = 0x7a2a2c, HAIR = 0x4a2c20;
export const PARTS = ['decoy_body', 'decoy_coat', 'decoy_head'];
const stitch = (L, a, b, n = 5, r = .005) => { for (let i = 0; i < n; i++) { const u = (i + .5) / n, p = a.map((v, k) => v + (b[k] - v) * u); L.limb([p[0] - .016, p[1] + .008, p[2]], [p[0] + .016, p[1] - .008, p[2]], r, r, THREAD, CLOTH); } };
// 부위마다의 모양. 붙는 자리(관절)가 원점이다
const TORSO = L => { L.loft([[0, -.06, 0], [0, .06, .01], [0, .22, .03], [0, .38, .01], [0, .47, 0]], [.1, .17, .165, .14, .055], SKIN, { ...CLOTH, seg: 14 }); L.box(.05, .1, .165, .09, .09, .012, PATCH, { mat: 'fabric' }); stitch(L, [0, .02, .178], [0, .36, .15], 7); };
const ARM = q => L => { L.ball(0, 0, 0, .062, SKIN, CLOTH).loft([[0, 0, 0], [q * .06, -.13, .03], [q * .07, -.25, .1]], [.052, .046, .042], SKIN, CLOTH).loft([[q * .07, -.25, .1], [q * .03, -.33, .22], [q * -.01, -.36, .3]], [.042, .038, .034], SKIN, CLOTH).ball(q * -.015, -.365, .33, .05, SKIN, CLOTH); };
const LEG = q => L => { L.loft([[0, 0, 0], [q * .02, .02, .18], [q * .02, 0, .36]], [.075, .066, .056], SKIN, CLOTH).loft([[q * .02, 0, .36], [q * .02, -.18, .39], [q * .02, -.34, .38]], [.056, .048, .042], SKIN, CLOTH).ball(q * .02, -.39, .43, .062, SHOE, { mat: 'ceramic', seg: 12, sz: 1.5, sy: .8 }); };
const HEAD = L => { L.ball(0, .15, 0, .17, SKIN, { ...CLOTH, seg: 20, sy: 1.05 }); for (const e of [-1, 1]) L.limb([e * .062, .17, .152], [e * .064, .172, .172], .027, .027, 0x14100e, { mat: 'ceramic', seg: 12 }).ball(e * .098, .11, .13, .022, 0x9a4a40, { ...CLOTH, sz: .4 }); for (let i = 0; i < 6; i++) { const a = (i / 5 - .5) * 1.3; L.limb([sin(a) * .1, .075 + (1 - cos(a)) * .09, .158 - abs(a) * .035], [sin(a) * .1 + .004, .1 + (1 - cos(a)) * .09, .16 - abs(a) * .035], .005, .005, THREAD, CLOTH); } for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, b = i % 2 ? .1 : .13, back = cos(a) < .35; L.loft([[0, .33, -.01], [sin(a) * b, .3, cos(a) * b], [sin(a) * .178, .21, cos(a) * .172], [sin(a) * .185, back ? .02 : .235, cos(a) * .176]], [.02, .022, .019, .01], HAIR, { ...CLOTH, seg: 5 }); } };
const COATS = L => { L.loft([[0, -.1, .03], [0, .03, .03], [0, .22, .035], [0, .4, .01], [0, .46, 0]], [.26, .225, .2, .175, .1], COAT, { mat: 'paint', seg: 16 }); L.loft([[-.13, .42, -.07], [0, .44, -.17], [.13, .42, -.07]], [.045, .075, .045], COAT, { mat: 'paint', seg: 8 }); for (const y of [.06, .18, .3]) L.ball(.012, y, .245 - max(0, y - .1) * .12, .017, 0x3a2a18, { mat: 'ceramic', seg: 8 }); L.box(-.1, .02, .228, .09, .075, .01, 0xa87f20, { mat: 'paint' }); };
const SLEEVE = q => L => L.loft([[0, .01, 0], [q * .06, -.13, .03], [q * .072, -.25, .1], [q * .045, -.31, .18]], [.082, .074, .07, .078], COAT, { mat: 'paint', seg: 10 });
// 주울 때의 모습 (objects.js의 ITEM). 바닥에 놓여 있다
export const DECOY_ITEM = {
  decoy_body: L => { const M = (f, x, y, z) => f(shift(L, x, y, z)); M(TORSO, 0, .08, 0); for (const q of [-1, 1]) { M(ARM(q), q * .17, .46, 0); L.loft([[q * .08, .08, .04], [q * .13, .07, .3], [q * .17, .06, .56]], [.075, .058, .045], SKIN, CLOTH).ball(q * .175, .08, .62, .06, SHOE, { mat: 'ceramic', seg: 10, sy: 1.3 }); } },
  decoy_coat: L => { L.box(0, .0, 0, .42, .05, .32, COAT, { mat: 'paint', rot: .1 }).box(.02, .05, .01, .38, .035, .28, 0xb88c24, { mat: 'paint', rot: -.08 }).loft([[-.12, .1, -.09], [0, .11, -.13], [.12, .1, -.09]], [.035, .06, .035], COAT, { mat: 'paint', seg: 8 }); for (let i = 0; i < 3; i++) L.ball(.01, .09, -.02 + i * .06, .014, 0x3a2a18, { mat: 'ceramic', seg: 8 }); },
  decoy_head: L => HEAD(shift(L, 0, .01, 0)),
};
// 좌표를 옮겨서 그리는 붓
const mv = (p, d) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]];
function shift(L, ...d) { const S = { limb: (a, b, ...r) => (L.limb(mv(a, d), mv(b, d), ...r), S), ball: (x, y, z, ...r) => (L.ball(x + d[0], y + d[1], z + d[2], ...r), S), box: (x, y, z, ...r) => (L.box(x + d[0], y + d[1], z + d[2], ...r), S), loft: (P, ...r) => (L.loft(P.map(p => mv(p, d)), ...r), S) }; return S; }

const SEAT = [0, .5, -.9]; // 의자 위의 엉덩이 자리
// [이름, 붙는 자리, 모양, 어느 재료에 딸렸는지, 이만큼 뜯기면 떨어진다]
const BITS = [['torso', [0, 0, 0], TORSO, 0, 1], ['legL', [-.085, .02, .06], LEG(-1), 0, .66], ['legR', [.085, .02, .06], LEG(1), 0, .9], ['armL', [-.17, .4, 0], ARM(-1), 0, .2], ['armR', [.17, .4, 0], ARM(1), 0, .5], ['sleeveL', [-.17, .4, 0], SLEEVE(-1), 1, .2], ['sleeveR', [.17, .4, 0], SLEEVE(1), 1, .5], ['coat', [0, 0, 0], COATS, 1, .36], ['head', [0, .47, .01], HEAD, 2, .8]];

export class Decoy {
  constructor(g, whole = false) {
    this.g = g; this.root = new THREE.Group(); this.body = new THREE.Group(); this.body.position.set(...SEAT); this.root.add(this.body); this.hurt = 0; this.age = whole ? 9 : 0; this.lean = [0, 0, 0, 0]; this.puffs = []; g.scene.add(this.root);
    this.bits = BITS.map(([name, at, fn, item, off]) => { const p = new THREE.Group(); p.position.set(...at); p.add(shape(g.mats, fn, { mat: 'fabric' })); this.body.add(p); p.visible = whole; return { name, p, at, item, off, v: null }; });
    const fluff = shape(g.mats, L => L.ball(0, 0, 0, .042, 0xcfc8b4, { ...CLOTH, seg: 7, sy: .7 }).ball(.03, .012, .01, .028, 0xbdb5a0, { ...CLOTH, seg: 6 }), { shadow: false }); for (let i = 0; i < 26; i++) { const q = fluff.clone(); q.visible = false; q.scale.setScalar(rnd(.6, 1.5)); this.root.add(q); this.puffs.push({ q, v: null }); } this.next = 0;
  }
  get left() { return 1 - clamp(this.hurt); } get gone() { return this.hurt >= 1; }
  // 물어뜯긴 순간: 옆으로 휘청이고 솜이 튄다
  hit(side, k = 1) { this.lean[2] += side * rnd(3, 5) * k; this.lean[3] -= rnd(2, 4) * k; this.burst(2 + Math.round(rnd(0, 2) * k)); }
  burst(n) { while (n--) { const u = this.puffs[this.next = (this.next + 1) % this.puffs.length]; u.q.visible = true; u.q.position.set(rnd(-.15, .15), rnd(.7, 1.05), rnd(-.85, -.65)); u.q.rotation.set(rnd(0, 6), rnd(0, 6), 0); u.v = [rnd(-1.3, 1.3), rnd(.8, 2.6), rnd(-.2, 1.7)]; } }
  // 뜯긴 정도 k(0~1). 정해진 만큼 넘으면 그 부위가 떨어진다. 떨어진 이름을 돌려준다
  tear(k) { this.hurt = max(this.hurt, k); let out = null; for (const b of this.bits) if (!b.v && !b.down && this.hurt >= b.off) { this.root.attach(b.p); b.v = [b.name.endsWith('L') ? -rnd(.6, 1.4) : b.name.endsWith('R') ? rnd(.6, 1.4) : rnd(-.6, .6), rnd(1, 2.2), rnd(.5, 1.6)]; b.w = [rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)]; out = b.name; } return out; }
  // 이미 이만큼 뜯긴 모습으로 시작한다
  set(k) { this.tear(k); for (const b of this.bits) if (b.v) { b.p.position.set(rnd(-.7, .7), .16, rnd(-.4, .5)); b.p.rotation.set(rnd(0, 6), rnd(0, 6), rnd(0, 6)); b.v = null; b.down = 1; } }
  // at = 칸의 바닥 가운데, tilt = 칸이 기운 각도
  update(dt, at, tilt) {
    const R = this.root, L = this.lean, t = this.age += dt; R.position.set(at.x, at.y, at.z); R.rotation.x = tilt; if (this.gone) this.body.visible = this.bits.some(b => !b.v && !b.down);
    for (const b of this.bits) { if (b.v) this.toss(b.p, b, dt, .1); else if (!b.down) { const at = [.15, 1.05, 1.9][b.item], u = clamp((t - at) / .35); if (u > 0 && !b.p.visible) b.p.visible = true; b.p.scale.setScalar(.6 + .4 * ease(u)); } } // 앉힐 때는 몸통, 비옷, 머리 순서로 놓인다
    for (const i of [0, 1]) { L[i + 2] += (-L[i] * 60 - L[i + 2] * 5) * dt; L[i] = clamp(L[i] + L[i + 2] * dt, -.6, .6); } this.body.rotation.set(L[1] * .8 - .04, 0, -L[0] + .04); const h = this.bits[8]; if (!h.v && !h.down) h.p.rotation.set(.1 + L[1] * .9, .12, .13 - L[0] * 1.3); for (const i of [3, 4]) if (!this.bits[i].v && !this.bits[i].down) { const a = L[1] * -1.6; this.bits[i].p.rotation.x = a; this.bits[i + 2].p.rotation.x = a; }
    for (const u of this.puffs) if (u.v) this.toss(u.q, u, dt, .05, 5);
  }
  // 칸 안에서 튀어 바닥에 떨어진다. 벽(반지름 1.3m)을 넘지 않는다
  toss(p, b, dt, low, g = 9) { const q = p.position, v = b.v; v[1] -= g * dt; q.x += v[0] * dt; q.y += v[1] * dt; q.z += v[2] * dt; const r = Math.hypot(q.x, q.z); if (r > 1.25) { q.x *= 1.25 / r; q.z *= 1.25 / r; v[0] *= -.3; v[2] *= -.3; } if (b.w) { p.rotation.x += b.w[0] * dt; p.rotation.y += b.w[1] * dt; p.rotation.z += b.w[2] * dt; } if (q.y < low + .02 && v[1] < 0) { q.y = low + .02; if (v[1] < -1.2) { v[1] *= -.25; v[0] *= .5; v[2] *= .5; if (b.w) b.w = b.w.map(x => x * .4); } else { b.v = null; b.down = 1; } } }
  // 사람으로 착각하고 보는 자리
  get face() { const v = this.eye ??= new THREE.Vector3(); return this.root.localToWorld(v.set(0, 1.05, -.86)); }
  dispose() { this.g.scene.remove(this.root); }
}
// 부서진 뒤 승강장에 떨어진 조각 더미. 주우면 다시 꿰매 쓸 수 있다
export const heap = g => { const q = new THREE.Group(); q.add(shape(g.mats, L => { HEAD(shift(L, .3, .0, .15)); COATLESS(L); }, { mat: 'fabric' })); const s = g.glint(); s.position.y = .3; q.add(s); return q; };
const COATLESS = L => { L.loft([[-.3, .12, -.1], [-.12, .13, 0], [.08, .1, .05]], [.1, .16, .06], SKIN, CLOTH).box(-.1, .0, .22, .42, .04, .3, COAT, { mat: 'paint', rot: .5 }).loft([[-.4, .05, .3], [-.25, .05, .42], [-.05, .05, .46]], [.05, .045, .04], SKIN, CLOTH); for (let i = 0; i < 12; i++) L.ball(rnd(-.55, .55), .03, rnd(-.35, .6), rnd(.03, .055), 0xcfc8b4, { ...CLOTH, seg: 7, sy: .7 }); };
