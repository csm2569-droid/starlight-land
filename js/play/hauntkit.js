// 환경 점프스케어의 물건들: 모형과 움직임. 언제 움직일지는 haunt.js가 정한다
// 떨어지는 물건은 실제로 떨어진다: 중력, 바닥과 벽에 부딪혀 튀기, 구르기. 소리는 닿는 그 순간에 난다
import * as THREE from 'three';
import * as D from '../data/park.js';
import { shape } from './shape.js';
import { clear } from './sight.js';

const { PI, sin, cos, hypot, abs, min, max, atan2, floor } = Math, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const WOOD = { mat: 'wood' }, PAINT = { mat: 'paint' }, CER = { mat: 'ceramic' }, RUST = { mat: 'rust' }, GLASS = { mat: 'glass' }, CLOTH = { mat: 'fabric' };
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), LIE = new THREE.Quaternion().setFromAxisAngle(Z, PI / 2), FLAT = new THREE.Quaternion().setFromAxisAngle(X, -PI / 2);

// ── 모형. 같은 모양은 한 번만 만들어 나눠 쓴다 ──
// 떨어지는 물건: kind = 재질 소리, r = 누웠을 때 바닥에서 축까지, h = 키, roll = 구르는지
export const THINGS = {
  jar:   { kind: 'glass', r: .075, h: .24, roll: 0, make: L => L.lathe(0, 0, 0, [[.07, 0], [.085, .03], [.085, .15], [.05, .19], [.055, .21], [.045, .21], [.04, .185], [.074, .14], [.074, .04], [0, .03]], 0x8aa6a0, { ...GLASS, seg: 18 }).lathe(0, .205, 0, [[.06, 0], [.06, .025], [0, .03]], 0x6a5a3a, { ...RUST, seg: 16 }).ball(0, .07, 0, .05, 0x7a4a3a, { ...CLOTH, sy: .8, seg: 10 }) },
  vase:  { kind: 'glass', r: .07, h: .28, roll: 0, make: L => L.lathe(0, 0, 0, [[.045, 0], [.075, .06], [.08, .12], [.04, .2], [.035, .24], [.055, .28], [.048, .28], [.028, .24], [0, .2]], 0x9a8c86, { ...CER, seg: 20 }).torus(0, .12, 0, .08, .006, 0x4a5a7a, { axis: 'y', seg: 24, ring: 6, ...CER }) },
  bottle: { kind: 'glass', r: .042, h: .31, roll: 0, make: L => L.lathe(0, 0, 0, [[.036, 0], [.042, .008], [.042, .17], [.036, .205], [.016, .245], [.0145, .29], [.018, .293], [.018, .31], [.011, .31], [.011, .245], [.031, .2], [.036, .17], [.036, .014], [0, .02]], 0x4c6a48, { ...GLASS, seg: 22 }).lathe(0, .06, 0, [[.0426, 0], [.0426, .085]], 0xa89a78, { mat: 'fabric', seg: 22 }).lathe(0, .293, 0, [[.0195, 0], [.0195, .02], [0, .022]], 0x5a4a34, { ...RUST, seg: 14 }) },
  can:   { kind: 'metal', r: .068, h: .2, roll: 1, make: L => { L.lathe(0, 0, 0, [[.06, 0], [.068, .008], [.066, .02], [.066, .18], [.068, .192], [.06, .2], [.055, .192], [0, .192]], 0x7a4238, { ...PAINT, seg: 22 }).lathe(0, .06, 0, [[.0675, 0], [.0675, .08]], 0xb8a884, { ...PAINT, seg: 22 }); for (const v of [.04, .16]) L.torus(0, v, 0, .067, .003, 0x8a8c8a, { axis: 'y', seg: 22, ring: 5, ...RUST }); } },
  pot:   { kind: 'metal', r: .1, h: .2, roll: 1, make: L => L.lathe(0, 0, 0, [[.085, 0], [.1, .02], [.1, .17], [.108, .18], [.1, .185], [.092, .17], [.092, .025], [0, .02]], 0x7e8488, { ...RUST, seg: 22 }).lathe(0, .18, 0, [[.106, 0], [.07, .03], [0, .036]], 0x6e7478, { ...RUST, seg: 22 }).ball(0, .225, 0, .016, 0x2a2422, { ...PAINT, seg: 9 }) },
  pin:   { kind: 'wood', r: .055, h: .32, roll: 1, make: L => L.lathe(0, 0, 0, [[.035, 0], [.055, .05], [.056, .11], [.03, .19], [.024, .23], [.036, .275], [.028, .31], [0, .32]], 0x9a8258, { ...WOOD, seg: 18 }).torus(0, .215, 0, .027, .006, 0x8a3428, { axis: 'y', seg: 18, ring: 6, ...PAINT }) },
  soldier: { kind: 'wood', r: .06, h: .34, roll: 0, make: L => { L.box(0, 0, 0, .12, .025, .1, 0x5a4630, WOOD); for (const e of [-1, 1]) L.limb([e * .025, .025, 0], [e * .025, .13, 0], .018, .02, 0x2e3a52, { ...PAINT, seg: 10 }).limb([e * .058, .225, 0], [e * .062, .13, .01], .014, .013, 0x8a3a30, { ...PAINT, seg: 8 }); L.limb([0, .13, 0], [0, .235, 0], .042, .046, 0x8a3a30, { ...PAINT, seg: 14 }).ball(0, .265, 0, .032, 0xb08a68, { ...WOOD, seg: 12 }).limb([0, .28, 0], [0, .335, 0], .034, .036, 0x1e1e22, { ...PAINT, seg: 14 }); for (let i = 0; i < 3; i++) L.ball(0, .155 + i * .03, .043, .005, 0xc0a050, { ...PAINT, seg: 6 }); } },
};
const MODEL = {
  shelf: L => { L.box(0, 1.52, .13, 1.2, .03, .26, 0x5a4430, WOOD).box(0, 1.4, .012, 1.12, .1, .022, 0x4c3826, WOOD); for (const e of [-1, 1]) L.box(e * .44, 1.28, .014, .035, .24, .022, 0x3c2c1e, WOOD).beam([e * .44, 1.3, .03], [e * .44, 1.5, .21], .03, 0x3c2c1e, WOOD); },
  frame: L => { for (const e of [-1, 1]) L.box(e * .235, -.31, 0, .05, .62, .035, 0x6a5232, WOOD).box(0, e * .285 - .025, 0, .5, .05, .035, 0x6a5232, WOOD).box(e * .205, -.27, .012, .012, .54, .02, 0xa08850, PAINT); L.box(0, -.27, -.006, .42, .54, .01, 0x2a2622, WOOD); },
  shards: L => { for (let i = 0; i < 26; i++) { const a = i * 2.4, r = .05 + (i * 7 % 13) / 13 * .42, s = .02 + (i * 5 % 7) * .007, y = .006 + (i % 3) * .004, x = sin(a) * r, z = cos(a) * r; L.poly([[x - s, y, z], [x + s * .3, y + .012, z + s], [x + s, y, z - s * .7]], 0xa8c0bc, GLASS); } },
  cupboard: L => { const c = 0x56645f; L.box(0, .06, .02, .9, 1.84, .02, c, PAINT).box(0, 1.88, .23, .92, .04, .44, c, PAINT).box(0, .06, .23, .9, .04, .42, c, PAINT).box(0, 1.2, .2, .86, .018, .34, 0x46524e, PAINT).box(0, 0, .22, .84, .06, .36, 0x2c3230, PAINT); for (const e of [-1, 1]) L.box(e * .44, .06, .23, .02, 1.84, .42, c, PAINT); L.box(-.2, 1.218, .2, .3, .012, .2, 0x8a8068, CLOTH); },
  cupdoor: L => { const c = 0x5e6d67; L.box(-.22, 0, 0, .43, 1.78, .022, c, PAINT); for (let i = 0; i < 4; i++) L.box(-.22, 1.5 + i * .05, .013, .26, .014, .008, 0x161a19, PAINT); L.box(-.385, .84, .024, .022, .15, .026, 0x9a9c98, PAINT).box(-.22, .16, .012, .3, .22, .004, 0x7a5a40, RUST); for (const v of [.14, 1.58]) L.limb([0, v, .004], [0, v + .1, .004], .012, .012, 0x3a403e, { ...PAINT, seg: 8 }); },
  tv: L => { L.box(0, .5, .25, .74, .04, .46, 0x4e3a28, WOOD).box(0, .2, .25, .66, .025, .4, 0x4e3a28, WOOD); for (const x of [-.33, .33]) for (const z of [.06, .44]) L.limb([x, 0, z], [x * .97, .5, z], .018, .024, 0x3a2a1c, { ...WOOD, seg: 9 }); L.box(0, .54, .25, .62, .5, .34, 0x4a3626, WOOD).box(0, .57, .425, .56, .44, .02, 0x2c2824, PAINT).loft([[0, .8, .1], [0, .8, .02]], [.2, .1], 0x2a2826, { ...PAINT, seg: 14 }); for (const v of [.7, .79]) L.limb([.225, v, .43], [.225, v, .455], .022, .019, 0x9a9484, { ...PAINT, seg: 14 }); for (let i = 0; i < 5; i++) L.box(.225, .6 + i * .014, .437, .07, .006, .004, 0x14110e, PAINT); for (const e of [-1, 1]) L.limb([e * .02, 1.04, .22], [e * .26, 1.42, .16], .006, .003, 0xa0a2a0, { ...PAINT, seg: 6 }); L.lathe(0, 1.04, .22, [[.05, 0], [.04, .025], [0, .03]], 0x1e1c1a, { ...PAINT, seg: 14 }); },
  glass: L => L.box(-.05, .61, .436, .4, .36, .004, 0x1a211f, GLASS),
  speaker: L => { L.box(0, 2.42, .015, .16, .2, .03, 0x3c4240, PAINT).limb([0, 2.52, .03], [0, 2.56, .16], .018, .018, 0x3c4240, PAINT); L.loft([[0, 2.58, .1], [0, 2.57, .2], [0, 2.545, .3], [0, 2.51, .42]], [.05, .07, .12, .2], 0x767a70, { ...RUST, seg: 20 }).loft([[0, 2.514, .405], [0, 2.509, .4235]], [.176, .176], 0x0e0f0e, { ...PAINT, seg: 18 }).ball(0, 2.51, .425, .05, 0x4c504a, { ...PAINT, seg: 10 }).loft([[-.02, 2.48, .02], [-.12, 2.3, .02], [-.1, 1.9, .015], [-.1, 1.2, .015]], .007, 0x141414, { ...PAINT, seg: 5 }); },
  lamp: L => L.ball(.06, 2.6, .034, .014, 0xff4030, { glow: true, seg: 8 }),
  sign: L => { L.box(0, -.62, .02, 1.1, .56, .02, 0x7a6a50, { mat: 'rust' }).box(0, -.57, .032, 1, .46, .006, 0x8a3e38, PAINT); for (const e of [-1, 1]) L.box(e * .42, -.06, .02, .03, .08, .02, 0x3a3a3a, RUST).ball(e * .42, 0, .03, .018, 0x2a2a2a, { ...RUST, seg: 8 }); for (let i = 0; i < 5; i++) { const a = i * 1.2566, b = a + .628; L.poly([[0, -.34, .037], [sin(b) * .06, -.34 + cos(b) * .06, .037], [sin(a) * .15, -.34 + cos(a) * .15, .037]], 0xd0b46a, PAINT).poly([[0, -.34, .037], [sin(a) * .15, -.34 + cos(a) * .15, .037], [sin(b - 1.2566) * .06, -.34 + cos(b - 1.2566) * .06, .037]], 0xc0a45c, PAINT); } },
  signback: L => { for (const e of [-1, 1]) L.box(e * .42, 3.38, .015, .06, .1, .03, 0x3a3a3a, RUST); },
  car: L => { L.loft([[0, .075, -.16], [0, .085, -.05], [0, .085, .08], [0, .07, .17]], [.05, .07, .07, .045], 0x8a3a34, { ...PAINT, seg: 14 }).loft([[0, .13, -.08], [0, .15, -.02], [0, .135, .05]], [.035, .05, .035], 0x9aa6a0, { ...GLASS, seg: 12 }); for (const x of [-.075, .075]) for (const z of [-.1, .1]) L.limb([x - .012, .036, z], [x + .012, .036, z], .036, .036, 0x1c1a1a, { ...PAINT, seg: 14 }); },
  duck: L => { L.ball(0, .11, 0, .085, 0xb09a48, { ...PAINT, sz: 1.3, sy: .85, seg: 16 }).ball(0, .22, .075, .055, 0xb8a24e, { ...PAINT, seg: 14 }).loft([[0, .21, .12], [0, .205, .16]], [.024, .008], 0x9a5228, { ...PAINT, seg: 9 }); for (const e of [-1, 1]) L.ball(e * .038, .235, .108, .009, 0x141212, { ...CER, seg: 8 }).box(e * .045, 0, .01, .05, .02, .1, 0x9a5228, PAINT); },
  robot: L => { L.box(0, .1, 0, .14, .14, .09, 0x6e7a80, PAINT).box(0, .25, 0, .1, .085, .08, 0x7c888e, PAINT).box(0, .15, .047, .08, .05, .004, 0xa08a48, PAINT); for (const e of [-1, 1]) L.box(e * .035, 0, .01, .05, .1, .08, 0x5a646a, PAINT).limb([e * .085, .22, 0], [e * .09, .11, .03], .014, .013, 0x7c888e, { ...PAINT, seg: 8 }).ball(e * .025, .3, .042, .012, 0xb84a30, { ...GLASS, seg: 8 }); L.limb([0, .335, 0], [0, .385, 0], .004, .003, 0xa0a2a0, PAINT); },
  windkey: L => L.limb([0, 0, 0], [0, 0, -.04], .006, .006, 0xb89a50, PAINT).box(0, -.022, -.045, .012, .044, .008, 0xb89a50, PAINT).torus(0, .03, -.045, .018, .005, 0xb89a50, { axis: 'z', seg: 14, ring: 6, ...PAINT }).torus(0, -.03, -.045, .018, .005, 0xb89a50, { axis: 'z', seg: 14, ring: 6, ...PAINT }),
};
const PICTURE = [
  L => { L.box(0, -.27, .001, .4, .52, .004, 0x8c8468, CLOTH).box(0, -.27, .004, .4, .17, .002, 0x4a5240, CLOTH); L.torus(.03, .04, .006, .12, .006, 0x54403a, { axis: 'z', seg: 26, ring: 5, ...CLOTH }); for (let i = 0; i < 6; i++) { const a = i * PI / 6; L.limb([.03 - cos(a) * .12, .04 - sin(a) * .12, .006], [.03 + cos(a) * .12, .04 + sin(a) * .12, .006], .003, .003, 0x54403a, { ...CLOTH, seg: 4 }); } },
  L => { L.box(0, -.27, .001, .4, .52, .004, 0x6a5e4c, CLOTH); for (let i = 0; i < 5; i++) { const x = -.13 + i * .065, h = .16 + (i * 3 % 4) * .02; L.box(x, -.2, .004, .045, h, .003, [0x3a3438, 0x54424a, 0x3e4648][i % 3], CLOTH).ball(x, -.2 + h + .025, .006, .022, i === 3 ? 0x6a5e4c : 0xa8957a, { ...CLOTH, sz: .15, seg: 10 }); } }, // 다섯 가운데 하나는 얼굴이 없다
  L => { L.box(0, -.27, .001, .4, .52, .004, 0x3c4654, CLOTH).ball(.08, .1, .004, .045, 0xb8ae88, { ...CLOTH, sz: .1, seg: 16 }); for (const [x, w, h] of [[-.12, .07, .2], [-.03, .09, .3], [.07, .06, .22], [.14, .05, .14]]) L.box(x, -.27, .005, w, h, .002, 0x1e2430, CLOTH).poly([[x - w * .6, -.27 + h, .006], [x + w * .6, -.27 + h, .006], [x, -.27 + h + w, .006]], 0x1a1f2a, CLOTH); },
];

let cache = null;
const stamp = (g, key, fn, opt) => { if (cache?.mats !== g.mats) cache = { mats: g.mats, by: {} }; const src = cache.by[key] ??= shape(g.mats, fn, opt), r = new THREE.Group(); for (const m of src.children) { const c = new THREE.Mesh(m.geometry, m.material); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; r.add(c); } return r; };

// 텔레비전 화면의 잡음. 화면 하나의 재질을 모두가 나눠 쓴다
let snow = null;
const snowy = () => { if (snow) return snow; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let i = 0; i < 128 * 128; i++) { const y = floor(i / 128), v = (60 + Math.random() * 150) * (y % 3 ? 1 : .6); d.data.set([v * .86, v * .96, v, 255], i * 4); } g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(1.2, 1); snow = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .9, roughness: .4 }); return snow; };

// ── 떨어지는 물체 하나 ──
//   m = 모형(원점이 밑면 가운데)   thing = THINGS 한 줄 또는 { flat: 1 }(액자, 간판)   v = 처음 속도
export class Faller {
  constructor(H, m, thing, v, o = {}) { this.H = H; this.g = H.g; this.m = m; this.T = thing; this.v = new THREE.Vector3(v.x, v.y, v.z); this.o = o; this.hits = 0; this.t = 0; this.spin = 0; this.lie = 0; this.dir = atan2(v.x, v.z); this.start = m.quaternion.clone(); this.tumble = rnd(3, 6); this.still = false; this.rolling = null; }
  hit(p, k) {
    const g = this.g, n = 'fall_' + this.T.kind, first = !this.hits++; if (first) this.land = { t: g.time, x: p.x, y: p.y, z: p.z };
    const loud = first && this.T.kind === 'glass'; this.H.boom(n, p, { gain: loud ? 3 : first ? 1.15 : .42 * k, rate: first ? rnd(.96, 1.05) : rnd(1.1, 1.25), ref: loud ? 8 : 5.5, strong: first, vital: first }); // 유리는 가장 크게 깨진다
    if (first && this.T.kind === 'glass' && this.o.shards) { const s = this.o.shards; s.visible = true; s.position.set(p.x, p.y, p.z); s.scale.setScalar(.12); this.burst = 0; if (!this.T.flat) this.m.visible = false; }
  }
  update(dt) {
    this.t += dt; const g = this.g, p = this.m.position, v = this.v, r = this.T.flat ? .03 : this.T.r;
    if (this.burst !== undefined) { this.burst += dt; this.o.shards.scale.setScalar(min(1, .12 + this.burst * 7)); if (this.burst > .2 && !this.T.flat) return this.rest(); }
    if (!this.hits || p.y > this.ground + .02 || v.y > 0) v.y -= 13 * dt; const q = { x: p.x + v.x * dt, y: p.y + v.y * dt, z: p.z + v.z * dt };
    if (hypot(v.x, v.z) > .15 && !clear(g.world, { x: p.x, y: p.y + .06, z: p.z }, { x: q.x + v.x * .06, y: q.y + .06, z: q.z + v.z * .06 }, { end: 1 })) { const s = hypot(v.x, v.z); if (s > 1 && this.hits) this.hit(p, .6); v.x *= -.3; v.z *= -.3; q.x = p.x; q.z = p.z; }
    const y = g.world.ground(q.x, q.z, p.y + .25)?.y ?? this.o.floor ?? p.y; this.ground = y + r; if (q.y <= this.ground) { q.y = this.ground; const s = -v.y; if (s > 1.1) { this.hit({ x: q.x, y, z: q.z }, clamp(s / 5)); v.y = s * (this.T.flat ? .18 : .3); v.x *= .7; v.z *= .7; this.tumble *= .5; if (this.T.roll) { v.x *= 1.25; v.z *= 1.25; } } else v.y = 0; }
    p.set(q.x, q.y, q.z); const s = hypot(v.x, v.z), down = this.hits > 0; if (s > .05 && !this.T.flat) this.dir = atan2(v.x, v.z);
    if (this.T.flat) { this.lie = down ? min(1, this.lie + dt * 6) : min(.55, this.lie + dt * 1.6); this.m.quaternion.copy(this.start).slerp(q1.setFromAxisAngle(Y, this.dir + PI).multiply(FLAT), this.lie); }
    else { this.lie = min(1, this.lie + dt * (down ? 7 : 2.6)); this.spin += (down && this.T.roll ? s / r : this.tumble) * dt * (down && !this.T.roll ? 0 : 1); q1.setFromAxisAngle(Y, this.dir).multiply(q2.setFromAxisAngle(X, this.spin)).multiply(LIE); this.m.quaternion.copy(this.start).slerp(q1, this.lie); this.m.children.forEach(c => { c.position.y = -this.T.h / 2 * this.lie; }); }
    if (down) { const f = this.T.roll && !this.T.flat ? .5 : 3.4, k = max(0, 1 - f * dt); v.x *= k; v.z *= k; if (this.T.roll && s > .3 && !this.rolling) this.rolling = this.H.sound('roll', p, { cut: this.T.kind === 'metal' ? 0 : this.T.kind === 'wood' ? 1 : 2, gain: .55, ref: 3.5 }) ?? {}; if (this.rolling?.v) this.g.sound.engine.place(this.rolling.v, p.x, p.y, p.z); if (s < .12 && v.y === 0 && this.lie >= 1 && !(this.burst < .2)) { if (this.rolling?.v && !this.rolling.v.dead) this.g.sound.engine.set(this.rolling.v, 0, .12); return this.rest(); } }
    if (this.t > 9) this.rest();
  }
  rest() { this.still = true; this.o.done?.(this); }
}

// ── 제자리에 놓인 물건 ──
export class Prop {
  constructor(H, i, [kind, home, x, z, yaw]) {
    this.H = H; this.g = H.g; this.i = i; this.id = `${kind}:${home}:${i}`; this.kind = kind; this.home = home; const b = D.BUILDINGS.find(b => b.id === home); this.y = b.y + .14; this.x = x; this.z = z; this.yaw = yaw; this.at0 = this.at(0, { shelf: 1.6, frame: 1.6, cupboard: 1, tv: .8, speaker: 2.5, windup: .15, sign: 3 }[kind], .3);
    const R = this.root = new THREE.Group(); R.name = 'haunt_' + kind; R.position.set(x, this.y, z); R.rotation.y = yaw; this.g.scene.add(R); this.g.cull(R, x, this.y + 1, z, kind === 'sign' ? 60 : 38); this.live = []; this[kind + 'Set'](); this.pose();
  }
  get s() { return this.H.s.p[this.i] ??= {}; }
  add(key, fn, parent = this.root, o) { const m = stamp(this.g, key, fn, o); parent.add(m); return m; }
  at(x = 0, y = 0, z = 0) { const c = cos(this.yaw), n = sin(this.yaw); return { x: this.x + x * c + z * n, y: this.y + y, z: this.z - x * n + z * c }; }
  block(w, h, d, z) { const p = this.at(0, 0, z); this.g.world.add({ type: 'box', id: 'play', x: p.x, z: p.z, hw: w / 2, hd: d / 2, rot: this.yaw, y0: p.y, y1: p.y + h }); }
  // 떨어질 물건은 방이 아니라 세계에 놓여야 구를 수 있다
  loose(m, x, y, z) { const p = this.at(x, y, z); this.g.scene.add(m); m.position.set(p.x, p.y, p.z); m.rotation.set(0, this.yaw, 0); this.g.cull(m, this.x, this.y + 1, this.z, 34); return m; }
  shards() { const m = this.loose(stamp(this.g, 'shards', MODEL.shards, { shadow: false }), 0, 0, 0); m.userData.off = true; m.visible = false; return m; }
  open(m, v = true) { m.userData.off = !v; m.visible = v; }
  pose() { this[this.kind + 'Pose']?.(); }

  // 선반: 물건 셋. 떨어진 것은 떨어진 자리에 남는다
  shelfSet() {
    this.add('shelf', MODEL.shelf); const K = [['jar', 'can', 'pin'], ['vase', 'soldier', 'pot'], ['can', 'jar', 'soldier'], ['pin', 'pot', 'vase']][this.i % 4]; this.items = K.map((k, n) => { const T = THINGS[k], u = -.38 + n * .38 + ((this.i * 7 + n * 5) % 5 - 2) * .02; return { k, T, u, m: this.loose(this.lift(stamp(this.g, k, T.make)), u, 1.55, .14), sh: T.kind === 'glass' ? this.shards() : null }; });
    { const T = THINGS.bottle, u = this.i % 2 ? .19 : -.19; this.items.push({ k: 'bottle', T, u, z: .205, m: this.loose(stamp(this.g, 'bottle', T.make), u, 1.55, .205), sh: this.shards() }); } // 넷째는 언제나 앞쪽 끝에 놓인 유리병
  }
  lift(m) { return m; }
  shelfPose() { const f = this.s.f ?? {}; this.items.forEach((q, n) => { const r = f[n]; if (q.sh) this.open(q.sh, !!r && q.T.kind === 'glass'); if (!r) { const p = this.at(q.u + (this.s.mix ? (n - 1) * -.06 + .03 : 0), 1.55, (q.z ?? .14) + (this.s.mix && !q.z ? .05 : 0)); q.m.position.set(p.x, p.y, p.z); q.m.rotation.set(0, this.yaw + (this.s.mix ? PI * .8 : 0), 0); q.m.children.forEach(c => c.position.y = 0); this.open(q.m); return; } if (q.T.kind === 'glass') { this.open(q.m, false); q.sh.position.set(r[0], r[1], r[2]); q.sh.scale.setScalar(1); return; } q.m.position.set(r[0], r[1] + q.T.r, r[2]); q.m.quaternion.setFromAxisAngle(Y, r[3]).multiply(LIE); q.m.children.forEach(c => c.position.y = -q.T.h / 2); }); }
  get left() { return this.items ? this.items.map((_, n) => n).filter(n => !this.s.f?.[n]) : []; }
  get glass() { return this.items ? this.left.filter(n => this.items[n].T.kind === 'glass') : []; }
  shelfGo(n = this.left[floor(Math.random() * this.left.length)]) {
    const q = this.items?.[n]; if (!q || this.live.length) return false; const g = this.g, c = cos(this.yaw), w = sin(this.yaw), out = rnd(1.1, 1.7), side = rnd(-.5, .5); // 떨기 → 미끄러져 나옴 → 낙하
    this.H.sound('rattle', this.at(q.u, 1.6, .15), { bus: 'machine', from: [0, 1], gain: .16, ref: 2, length: .3 }); let t = 0; const p0 = q.m.position.clone(); this.live.push(dt => { t += dt; if (t < .26) { q.m.position.x = p0.x + sin(t * 90) * .004 + w * t * .5; q.m.position.z = p0.z + cos(t * 83) * .004 + c * t * .5; return true; }
      this.drop(q.m, q.T, { x: w * out + c * side, y: .5, z: c * out - w * side }, { shards: q.sh, floor: this.y, done: f => { const p = f.land && q.T.kind === 'glass' ? { x: f.land.x, y: f.land.y, z: f.land.z } : { x: q.m.position.x, y: q.m.position.y - q.T.r, z: q.m.position.z }; (this.s.f ??= {})[n] = [+p.x.toFixed(2), +p.y.toFixed(3), +p.z.toFixed(2), +f.dir.toFixed(2)]; g.dirty(); } }); return false; }); return true;
  }
  drop(m, T, v, o) { if (o.shards) o.shards.userData.off = false; const f = new Faller(this.H, m, T, v, o); this.last = f; this.live.push(dt => { f.update(dt); return !f.still; }); }

  // 액자: 한쪽 못이 빠져 기울었다가 떨어진다
  frameSet() { this.T = { kind: 'glass', flat: 1 }; this.pic = this.loose(stamp(this.g, 'frame' + this.i % 3, L => { MODEL.frame(L); PICTURE[this.i % 3](L); }), 0, 1.68, .03); this.pic.userData.home = 1; this.sh = this.shards(); }
  frameSetPose(r) { const p = this.at(0, 1.68, .03); this.pic.position.set(p.x, p.y, p.z); this.pic.rotation.set(0, this.yaw, r, 'YXZ'); }
  framePose() { const f = this.s.f; this.open(this.sh, !!f); if (!f) return this.frameSetPose(this.s.mix ? .16 : 0); this.pic.position.set(f[0], f[1] + .03, f[2]); this.pic.quaternion.setFromAxisAngle(Y, f[3] + PI).multiply(FLAT); this.sh.position.set(f[0], f[1], f[2]); this.sh.scale.setScalar(1); }
  frameGo(z = 1.68) {
    if (this.s.f || this.live.length) return false; const from = this.s.mix ? .16 : 0, w = sin(this.yaw), c = cos(this.yaw); let t = 0; this.H.sound('squeak', this.at(0, 1.7, .1), { bus: 'machine', from: [2, 3], gain: .2, ref: 2, rate: 1.4, length: .4 });
    this.live.push(dt => { t += dt; if (t < .42) { this.frameSetPose(from + .42 * sin(min(1, t / .16) * PI / 2) * (1 + .18 * sin(t * 30))); return true; } this.drop(this.pic, this.T, { x: w * .5, y: 0, z: c * .5 }, { shards: this.sh, floor: this.y, done: f => { const p = this.pic.position; this.s.f = [+p.x.toFixed(2), +(p.y - .03).toFixed(3), +p.z.toFixed(2), +f.dir.toFixed(2)]; this.g.dirty(); } }); return false; }); return true;
  }

  // 바깥벽의 양철 간판
  signSet() { this.T = { kind: 'metal', flat: 1 }; this.add('signback', MODEL.signback); this.pic = this.loose(stamp(this.g, 'sign', MODEL.sign), 0, 3.45, .03); }
  signPose() { const f = this.s.f; if (f) { this.pic.position.set(f[0], f[1] + .03, f[2]); this.pic.quaternion.setFromAxisAngle(Y, f[3] + PI).multiply(FLAT); } else { const p = this.at(0, 3.45, .03); this.pic.position.set(p.x, p.y, p.z); this.pic.rotation.set(0, this.yaw, 0); } }
  signGo() {
    if (this.s.f || this.live.length) return false; const w = sin(this.yaw), c = cos(this.yaw), p = this.at(0, 3.45, .03); let t = 0; this.H.sound('squeak', p, { bus: 'machine', from: [0, 1], gain: .45, ref: 4, length: .6 });
    this.live.push(dt => { t += dt; if (t < .5) { this.pic.rotation.set(0, this.yaw, -.5 * min(1, t / .2) + .08 * sin(t * 24), 'YXZ'); return true; } this.drop(this.pic, this.T, { x: w * .9, y: 0, z: c * .9 }, { floor: this.y, done: f => { const q = this.pic.position; this.s.f = [+q.x.toFixed(2), +(q.y - .03).toFixed(3), +q.z.toFixed(2), +f.dir.toFixed(2)]; this.g.dirty(); } }); return false; }); return true;
  }

  // 빈 철제 캐비닛: 벌컥 열림, 여러 번 흔들림, 직접 열어 보기
  cupboardSet() {
    this.add('cupboard', MODEL.cupboard); this.block(.92, 1.92, .46, .23); this.a = [0, 0]; this.leaf = [1, -1].map(e => { const p = new THREE.Group(); p.position.set(e * .44, .08, .44); if (e < 0) p.scale.x = -1; this.add('cupdoor', MODEL.cupdoor, p); this.root.add(p); return p; });
    const kit = { o: { type: 'cupboard', id: this.id }, root: this.root, y: this.y, building: D.BUILDINGS.find(b => b.id === this.home), at: (...a) => this.at(...a) }; this.kitlike = kit; this.g.spots.push({ id: this.id, r: .5, reach: 2.2, pos: this.at(0, 1.05, .46), local: [0, 1.05, .46], kit, name: '철제 캐비닛', get verb() { return '여닫기'; }, on: () => !this.live.length, act: () => this.use() });
  }
  cupboardPose() { const o = this.s.open ?? 0; this.a = [o * 1.9, o * 1.75]; this.turn(); }
  turn() { this.leaf[0].rotation.y = this.a[0]; this.leaf[1].rotation.y = -this.a[1]; }
  use() { // 손으로 여닫기
    const g = this.g, to = this.s.open ? 0 : 1; this.s.open = to; g.dirty(); this.H.sound('squeak', this.at(0, 1, .4), { bus: 'machine', from: [0, 3, 8, 9], gain: .4, ref: 2.4 }); g.noise(7); this.swing(to, 2.6, () => { if (!to) this.H.sound('door_shut', this.at(0, 1, .4), { bus: 'machine', cut: 3, gain: .5, rate: 1.1 }); }); if (to && g.story && !this.H.inspected(this)) g.say('비어 있다. 바닥에 먼지만 쌓여 있다.', 3);
  }
  swing(to, speed, end) { const from = [...this.a], goal = [to * 1.9, to * 1.75]; let t = 0; this.live.push(dt => { t = min(1, t + dt * speed); const k = 1 - (1 - t) ** 2; this.a = from.map((a, i) => a + (goal[i] - a) * k); this.turn(); if (t >= 1) { end?.(); return false; } return true; }); }
  // 문짝은 소리 속의 쇳소리(0.20초)에 맞춰 끝까지 젖혀졌다가 튕겨 돌아온다
  cupboardGo() {
    if (this.s.open || this.live.length) return false; const g = this.g, p = this.at(0, 1.05, .4), n = Math.random() < .5 ? 0 : 1; let t = 0, hit = false; this.H.boom('cabinet', p, { cut: n, gain: 1.15, ref: 4.5, strong: true }); this.s.open = 1; g.dirty();
    this.H.sound('hollow', this.at(0, 1, .2), { cut: floor(Math.random() * 3), gain: .8, ref: 3, delay: .34 }); this.live.push(dt => { t += dt; const u = min(1, t / .2); if (t < .2) this.a = [2.2 * u * u, 2.05 * u * u]; else { if (!hit) { hit = true; this.hitAt = g.time; } const x = t - .2; this.a = [1.9 + .3 * Math.exp(-x * 4) * cos(x * 13), 1.75 + .3 * Math.exp(-x * 3.4) * cos(x * 11.5)]; } this.turn(); return t < 1.7; }); return true;
  }
  cupboardShake() {
    if (this.s.open || this.live.length) return false; const c = 2 + floor(Math.random() * 3), n = [3, 5, 4][c - 2], p = this.at(0, 1.05, .42); let t = 0; this.H.boom('cabinet', p, { cut: c, gain: 1, ref: 4 }); this.live.push(dt => { t += dt; const i = floor(t / .11), u = (t % .11) / .11; const k = i < n ? sin(u * PI) * .16 * (i % 2 ? .7 : 1) : 0; this.a = [k, i % 2 ? k : k * .4]; this.turn(); return t < n * .11 + .02; });
    if (Math.random() < .55) this.H.sound('hollow', this.at(0, .9, .2), { cut: floor(Math.random() * 3), gain: .7, ref: 3, delay: n * .11 + 1.2 }); return true;
  }

  // 텔레비전
  tvSet() { this.add('tv', MODEL.tv); this.add('tvglass', MODEL.glass); this.block(.74, 1.05, .46, .25); const m = this.scr = new THREE.Mesh(new THREE.PlaneGeometry(.38, .34), snowy()); m.position.set(-.05, .79, .4395); m.visible = false; this.root.add(m); }
  tvGo() {
    if (this.live.length) return false; const g = this.g, c = floor(Math.random() * 2), len = [3.1, 3.5][c], p = this.at(0, .8, .5), L = g.light(this.id, { ...this.at(0, .9, 1), color: 0xbcd4e8, power: 0, flicker: .2 }); this.scr.visible = true; this.H.boom('tv_burst', p, { cut: c, gain: 1.05, ref: 4.5, strong: true }); let t = 0, k = 0;
    this.live.push(dt => { t += dt; if ((k -= dt) <= 0) { k = .07; snowy().emissiveMap.offset.set(Math.random(), Math.random()); } const off = t > len; this.scr.visible = !off; this.scr.scale.y = min(1, t / .09); L.power = off ? 0 : .95; if (!off) return true; g.unlight(this.id); this.H.sound('switch', p, { bus: 'machine', cut: 1, gain: .5, ref: 3 }); return false; }); return true;
  }
  speakerSet() { this.add('speaker', MODEL.speaker); this.led = this.add('lamp', MODEL.lamp); this.led.visible = false; }
  speakerGo() { if (this.live.length) return false; const c = floor(Math.random() * 2), p = this.at(0, 2.5, .45); this.led.visible = true; this.H.boom('tv_burst', p, { cut: c, gain: 1.05, rate: .82, ref: 6, tone: 4200, strong: true }); let t = 0; this.live.push(dt => { t += dt; if (t < 3.9) return true; this.led.visible = false; return false; }); return true; }

  // 태엽 장난감: 바닥을 스스로 기어가다 플레이어를 보고 멈춘다
  windupSet() { const k = ['car', 'duck', 'robot'][this.i % 3]; this.toy = this.loose(stamp(this.g, k, MODEL[k]), 0, 0, .55); const w = this.key = stamp(this.g, 'windkey', MODEL.windkey, { shadow: false }); w.position.set(0, k === 'robot' ? .17 : k === 'duck' ? .13 : .1, k === 'robot' ? -.045 : k === 'duck' ? -.1 : -.17); this.toy.add(w); this.toy.rotation.y = this.yaw + (this.i % 5 - 2) * .4; this.k = k; }
  windupPose() { const f = this.s.f; if (!f) return; this.toy.position.set(f[0], f[1], f[2]); this.toy.rotation.set(0, f[3], 0); }
  get spot() { return this.toy ? this.toy.position : this.at0; }
  // 갈 수 있는 쪽을 고른다. 플레이어 앞을 가로지르는 방향이 먼저다
  way() { const g = this.g, m = this.toy.position, e = g.player.body, to = atan2(e.x - m.x, e.z - m.z); for (const a of [.7, -.7, 1.2, -1.2, 1.8, -1.8, 0].map(a => a + to)) { const L = 1.7, q = { x: m.x + sin(a) * L, y: m.y + .12, z: m.z + cos(a) * L }; if (hypot(q.x - e.x, q.z - e.z) > .8 && clear(g.world, { x: m.x, y: m.y + .12, z: m.z }, { x: m.x + sin(a) * (L + .4), y: m.y + .12, z: m.z + cos(a) * (L + .4) }, { end: 1 }) && abs((g.world.ground(q.x, q.z, m.y + .2)?.y ?? 99) - m.y) < .06) return a; } return null; }
  windupGo() {
    if (this.live.length) return false; const a = this.way(); if (a === null) return false; const g = this.g, m = this.toy, y0 = m.position.y, s0 = m.rotation.y; let t = 0; const c = floor(Math.random() * 3), v = this.H.boom('toy_wrong', { x: m.position.x, y: y0 + .2, z: m.position.z }, { cut: c, gain: .95, ref: 3.5 }), turn = x => atan2(sin(x), cos(x));
    this.live.push(dt => { t += dt; const go = t > .35 && t < 2.55; m.rotation.y = t < .35 ? s0 + turn(a - s0) * (t / .35) : go ? a + sin(t * 9) * .08 : m.rotation.y; if (go) { m.position.x += sin(a) * .75 * dt; m.position.z += cos(a) * .75 * dt; m.position.y = y0 + (this.k === 'car' ? 0 : abs(sin(t * 12)) * .012); m.rotation.z = this.k === 'car' ? 0 : sin(t * 12) * .1; } this.key.rotation.z += dt * (t < 2.55 ? 9 : 0); if (v?.v) g.sound.engine.place(v.v, m.position.x, y0 + .2, m.position.z);
      if (t >= 2.55) { m.rotation.z = 0; m.position.y = y0; const b = g.eye, w = atan2(b.x - m.position.x, b.z - m.position.z), d = turn(w - m.rotation.y); m.rotation.y += clamp(d, -dt * 5, dt * 5); if (abs(d) < .04 || t > 3.6) { this.s.f = [+m.position.x.toFixed(2), +y0.toFixed(3), +m.position.z.toFixed(2), +m.rotation.y.toFixed(2)]; g.dirty(); return false; } } return true; }); return true;
  }
  // 불이 꺼진 동안 자리가 미묘하게 바뀐다
  shift() { if (this.live.length || this.kind === 'speaker' || this.kind === 'tv' || this.kind === 'sign') return false; if (this.kind === 'windup') { const m = this.toy, e = this.g.eye; this.s.f = [+m.position.x.toFixed(2), +m.position.y.toFixed(3), +m.position.z.toFixed(2), +atan2(e.x - m.position.x, e.z - m.position.z).toFixed(2)]; } else if (this.kind === 'cupboard') { if (this.s.open) return false; this.s.open = .22; } else { if (this.s.mix || this.kind === 'frame' && this.s.f) return false; this.s.mix = 1; } this.pose(); this.g.dirty(); return true; }
  update(dt) { if (!this.live.length) return; const L = this.live; this.live = []; const keep = L.filter(f => f(dt)); this.live = [...keep, ...this.live]; }
}
