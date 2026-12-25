// 조사하고 조작하는 물체. story.js의 OBJECTS 한 줄이 물체 하나가 된다
// MAKE[종류](o, k, g): o = 데이터, k = 만들기 도우미(Kit), g = 게임
import { DECOY_ITEM } from './decoy.js';
import { WALTZ_ITEM } from './waltzkit.js';
import { CRUSH_ITEM } from './crushkit.js';
import { RAIL_ITEM } from './railkit.js';
import { PINCER_ITEM } from './pincerkit.js';
import { CLOCK_ITEM } from './clockkit.js';
import * as THREE from 'three';
import * as D from '../data/park.js';
import { OBJECTS, ITEMS, DOCS } from '../data/story.js';
import { inBuilding } from '../world/layout.js';
import { shape, plate } from './shape.js';
import { ART } from './art.js';
import * as P from '../world/props.js';
import { facing } from './sight.js';
import { EXTRA } from './zones.js';
import { GATE_MAKE } from './gate.js';
import { PLAZA_MAKE } from './plaza.js';
import { mini } from '../world/plazashops.js';

const { PI, sin, cos, hypot, abs, min, max } = Math, WOOD = { mat: 'wood' }, PAINT = { mat: 'paint' }, CER = { mat: 'ceramic' }, RUST = { mat: 'rust' }, GLASS = { mat: 'glass' };
const rnd = (a, b) => a + Math.random() * (b - a);

// 손에 쥐는 아이템 모형. 원점에 놓인다
const ITEM = {
  torch: L => L.limb([-.13, .035, 0], [.07, .035, 0], .024, .024, 0x24262a, PAINT).limb([.07, .035, 0], [.13, .035, 0], .028, .042, 0x3a3c40, PAINT).ball(.128, .035, 0, .036, 0xffe6b0, { glow: true, sx: .3 }),
  battery: L => { for (const z of [-.028, .028]) L.limb([-.05, .025, z], [.045, .025, z], .022, .022, z < 0 ? 0x8a3a2c : 0x26282c, PAINT).limb([.045, .025, z], [.055, .025, z], .009, .009, 0xa8a498, PAINT); },
  key: L => { L.torus(-.05, .012, 0, .03, .007, 0xa88c48, { axis: 'y', seg: 18, ring: 6, mat: 'rust' }).limb([-.02, .012, 0], [.085, .012, 0], .007, .006, 0xa88c48, RUST).box(.07, .004, .016, .012, .014, .026, 0xa88c48, RUST).box(.048, .004, .013, .01, .014, .02, 0xa88c48, RUST).box(-.11, .004, 0, .07, .006, .035, 0x8a2f2c, PAINT); },
  driver: L => L.limb([-.12, .02, 0], [-.01, .02, 0], .02, .017, 0x8a3a24, PAINT).limb([-.01, .02, 0], [.13, .016, 0], .006, .005, 0x9a9c9c, PAINT),
  cutter: L => { for (const e of [-1, 1]) L.loft([[-.42, .03, e * .11], [-.1, .03, e * .04], [.1, .03, -e * .012], [.2, .03, e * .03]], [.018, .018, .022, .012], 0x8a2c24, PAINT).limb([-.44, .03, e * .115], [-.28, .03, e * .08], .024, .022, 0x1c1c1e, PAINT); L.limb([.06, .0, 0], [.06, .06, 0], .03, .03, 0x5a5c5e, PAINT); },
  can: L => L.limb([-.055, 0, 0], [.055, 0, 0], .033, .033, 0x7a2f2a, { ...PAINT, seg: 12 }).limb([-.061, 0, 0], [-.055, 0, 0], .029, .033, 0x9a9c9a, { ...PAINT, seg: 12 }).limb([.055, 0, 0], [.061, 0, 0], .033, .029, 0x9a9c9a, { ...PAINT, seg: 12 }).box(0, .012, .025, .05, .02, .012, 0xc9b67a, PAINT),
  fuse: L => { L.limb([-.05, .025, 0], [.05, .025, 0], .02, .02, 0xb8b0a0, CER); for (const e of [-1, 1]) L.limb([e * .05, .025, 0], [e * .085, .025, 0], .025, .025, 0xa87c40, PAINT); },
  paper: L => L.box(0, .004, 0, .21, .003, .3, 0xc4b898, { mat: 'fabric' }).box(.03, .008, .02, .2, .002, .28, 0xb4a684, { mat: 'fabric', rot: .2 }),
  photo: L => L.box(0, .004, 0, .15, .003, .11, 0xc8c0ac, { mat: 'fabric' }).box(0, .0065, 0, .125, .002, .085, 0x4a4238, { mat: 'fabric' }),
  tape: L => { L.box(0, 0, 0, .11, .018, .07, 0x2a2a2e, PAINT).box(0, .018, .004, .085, .002, .034, 0xb0a07c, { mat: 'fabric' }); for (const e of [-1, 1]) L.limb([e * .022, .019, .004], [e * .022, .022, .004], .009, .009, 0x121214, { ...PAINT, seg: 9 }); },
  phone: L => L.box(0, 0, 0, .075, .009, .152, 0x16181c, PAINT).box(0, .0092, 0, .068, .0006, .142, 0x26303e, { mat: 'glass' }).box(-.022, -.001, -.055, .02, .003, .03, 0x0c0d10, PAINT).box(0, .0099, .02, .04, .0004, .05, 0xf0d8c8, { mat: 'fabric' }),
  walkie: L => L.box(0, 0, 0, .062, .034, .15, 0x22262a, PAINT).limb([-.02, .017, -.075], [-.02, .02, -.2], .008, .006, 0x101214, PAINT).limb([.017, .017, -.075], [.017, .017, -.09], .009, .009, 0x8a3a24, PAINT).box(0, .034, -.035, .044, .002, .03, 0x5a6a54, { mat: 'glass' }).box(0, .034, .03, .044, .002, .055, 0x101214, PAINT).box(-.036, .005, -.01, .008, .02, .045, 0xa87c30, PAINT),
  invite: L => L.box(0, .003, 0, .2, .003, .28, 0xf0c4c8, { mat: 'fabric' }).box(0, .0065, 0, .17, .001, .25, 0xfaf0dc, { mat: 'fabric' }).ball(0, .008, .08, .016, 0xc8384e, { mat: 'ceramic', sy: .4, seg: 10 }),
  thing: L => L.box(0, .003, 0, .085, .006, .05, 0xb0a888, PAINT).box(0, .009, 0, .07, .001, .02, 0x3a3a44, PAINT).ball(-.034, .012, 0, .008, 0xa89048, PAINT),
  // 중앙 광장
  souvenir_doll: L => { mini(L, 'rabbit', 0, 0, 0, .3, 0, { seg: 12 }); L.box(.05, .07, .075, .035, .05, .003, 0xd8ccac, { mat: 'fabric', rot: .3 }); },
  coin_fountain: L => { L.limb([0, .0, 0], [0, .006, 0], .034, .034, 0xb89a58, { ...RUST, seg: 22 }).torus(0, .006, 0, .031, .003, 0xb89a58, { axis: 'y', ...PAINT, seg: 22, ring: 5 }); for (let i = 0; i < 5; i++) { const a = i / 5 * 2 * PI; L.limb([0, .007, 0], [cos(a) * .022, .007, sin(a) * .022], .006, .002, 0xd0b470, PAINT); } },
  program: L => L.box(0, .003, 0, .16, .004, .24, 0x6a4a78, { mat: 'fabric' }).box(0, .0075, -.03, .12, .001, .1, 0xd8c890, { mat: 'fabric' }).box(.005, .0055, .005, .155, .002, .235, 0xd0c4a4, { mat: 'fabric' }),
  bear: (L, s) => P.teddy(s, 0, 0, 0, 0, .17, 0x7a5a3e),
};
// 별빛성의 아이템은 손에 든 모습이 저마다 다르다
Object.assign(ITEM, {
  castle_guide: L => { for (const e of [-1, 1]) L.box(e * .078, .004, 0, .15, .004, .23, 0xd8cca0, { mat: 'fabric', rot: e * .05 }).box(e * .078, .0085, -.07, .1, .001, .03, 0x35507a, { mat: 'fabric' }); L.box(-.078, .0085, .03, .1, .001, .1, 0x9c8c60, { mat: 'fabric' }).ball(.078, .009, .03, .024, 0xc8a04c, { ...PAINT, sy: .15, seg: 10 }); },
  key_royal: L => { for (let i = 0; i < 5; i++) { const a = i * 1.2566; L.ball(-.075 + Math.cos(a) * .03, .012, Math.sin(a) * .03, .012, 0xd8b050, { ...PAINT, seg: 9 }); } L.torus(-.075, .012, 0, .024, .007, 0xd8b050, { axis: 'y', seg: 20, ring: 6, ...PAINT }).ball(-.075, .013, 0, .011, 0x6a4ab0, { mat: 'glass', seg: 10 }).limb([-.045, .012, 0], [.1, .012, 0], .008, .007, 0xd8b050, PAINT).box(.09, .004, .018, .012, .014, .03, 0xd8b050, PAINT).box(.066, .004, .015, .01, .014, .024, 0xd8b050, PAINT).box(.044, .004, .012, .01, .014, .018, 0xd8b050, PAINT); },
  sky_log: L => { L.box(0, 0, 0, .2, .026, .27, 0x26324e, { mat: 'fabric' }).box(.004, .004, 0, .2, .018, .255, 0xd0c4a0, { mat: 'fabric' }).torus(0, .027, 0, .05, .003, 0xc8a04c, { axis: 'y', seg: 24, ring: 5, ...PAINT }); for (const [x, z] of [[0, -.05], [.045, .02], [-.045, .02], [0, 0]]) L.ball(x, .027, z, .007, 0xd8b050, { ...PAINT, sy: .4, seg: 8 }); },
  mascot_log: L => { L.box(0, 0, 0, .22, .012, .3, 0x8a5a3a, { mat: 'wood' }).box(0, .012, .01, .19, .004, .25, 0xd8d0b4, { mat: 'fabric' }).box(0, .012, -.135, .09, .014, .025, 0x8a8c90, PAINT); for (const e of [-1, 1]) L.ball(e * .028, .016, -.03, .018, 0x6a4a5a, { mat: 'fabric', sy: .1, sz: 2.2, seg: 10 }); L.ball(0, .016, .03, .038, 0x6a4a5a, { mat: 'fabric', sy: .1, seg: 12 }); },
  album: L => { L.box(0, 0, 0, .3, .04, .24, 0x5a2430, { mat: 'fabric' }).box(.006, .006, 0, .3, .028, .226, 0x2a241e, { mat: 'fabric' }).box(0, .0405, 0, .12, .002, .085, 0xc8bc9c, { mat: 'fabric' }).box(0, .0425, 0, .1, .001, .066, 0x4a4238, { mat: 'fabric' }); for (const x of [-1, 1]) for (const z of [-1, 1]) L.box(x * .135, .0395, z * .105, .03, .003, .03, 0xb08c44, PAINT); },
  script: L => { for (let i = 0; i < 4; i++) L.box(i * .004, .001 + i * .004, i * -.003, .21, .003, .3, i === 3 ? 0xd8b8a8 : 0xc8bc9c, { mat: 'fabric', rot: i * .04 - .06 }); L.box(0, .018, -.06, .12, .001, .02, 0x7a2430, { mat: 'fabric' }).limb([-.1, .019, -.12], [-.1, .019, .12], .003, .003, 0x7a2430, PAINT); },
  card_low: L => L.box(0, .002, 0, .1, .004, .064, 0xdcd8cc, PAINT).box(0, .0062, -.02, .1, .0006, .012, 0x1c1c20, PAINT).box(-.03, .0062, .012, .026, .0006, .03, 0x6a6e74, PAINT).box(.02, .0062, .012, .05, .0006, .006, 0x8a2c24, PAINT),
  emblem: L => { const P = i => { const a = -.31 + i * .314, r = i % 2 ? .1 : .045; return [Math.sin(a) * r, .012, Math.cos(a) * r]; }; for (let i = 0; i < 2; i++) L.limb(P(i), P(i + 1), .012, .012, 0xd8b050, PAINT); L.limb([0, .012, -.02], P(0), .012, .012, 0xd8b050, PAINT).limb([0, .012, -.02], P(2), .012, .012, 0xd8b050, PAINT).loft([[0, .012, -.02], [0, .012, .05], [0, .012, .1]], [.01, .034, .004], 0xa8c8f0, { mat: 'glass', seg: 8 }).ball(0, .016, .04, .01, 0xfff0c0, { glow: true, seg: 8 }); },
});
Object.assign(ITEM, DECOY_ITEM, WALTZ_ITEM, CRUSH_ITEM, RAIL_ITEM, PINCER_ITEM, CLOCK_ITEM);
export const modelOf = id => ITEM[id] ?? ITEM[ITEMS[id].kind] ?? ITEM.thing;

export class Kit {
  constructor(game, o) {
    this.g = game; this.o = o; const b = !o.id.startsWith('un_') && D.BUILDINGS.find(b => inBuilding(b, ...o.at)), [x, z] = o.at, T = game.world.terrain;
    const base = o.id.startsWith('un_') ? D.UNDER.floor : b ? b.y + .14 : game.world.ground(x, z, T.surface(x, z) + .9)?.y ?? T.surface(x, z); this.building = b || null;
    this.y = base + (o.on ? .78 : 0) + (o.y ?? 0); this.root = new THREE.Group(); this.root.name = 'obj_' + o.id; this.root.position.set(x, this.y, z); this.root.rotation.y = o.yaw ?? 0; game.scene.add(this.root); game.cull(this.root, x, this.y + 1, z, o.type === 'item' ? 32 : 55); if (/^(item|flyer|poster|stain|glint|toy|frame|costumes|footage|screen)$/.test(o.type)) game.culls.at(-1).quiet = true; this.colliders = [];
  }
  mk(fn, parent = this.root, opt) { const m = shape(this.g.mats, fn, opt); parent.add(m); return m; }
  pivot(x, y, z, parent = this.root) { const p = new THREE.Group(); p.position.set(x, y, z); parent.add(p); return p; }
  at(x = 0, y = 0, z = 0) { const c = cos(this.root.rotation.y), n = sin(this.root.rotation.y), r = this.root.position; return { x: r.x + x * c + z * n, y: r.y + y, z: r.z - x * n + z * c }; }
  block(w, h, d, x = 0, z = 0) { const p = this.at(x, 0, z), c = this.g.world.add({ type: 'box', id: 'play', x: p.x, z: p.z, hw: w / 2, hd: d / 2, rot: this.root.rotation.y, y0: p.y, y1: p.y + h }); this.colliders.push(c); return c; }
  sound(name, o = {}) { const p = this.at(...(o.at ?? [0, 1, 0])); return this.g.shot(name, { bus: 'machine', x: p.x, y: p.y, z: p.z, ref: 2.4, gain: .6, solid: false, send: .5, ...o }); }
  // 조사 지점 하나를 등록한다. on() 이 거짓이면 보이지 않는다
  spot(id, [x, y, z], r, o) { const e = Object.assign(o, { id, r, reach: o.reach ?? 2.4, pos: this.at(x, y, z), kit: this, local: [x, y, z] }); this.g.spots.push(e); return e; } // o에 있는 get은 그대로 살아 있어야 한다
  get s() { return this.g.state.obj[this.o.id] ??= {}; }
  set(k, v) { this.s[k] = v; this.g.dirty(); }
  // 집을 수 있는 물건
  item(id, key, [x, y, z], parent = this.root, { on = () => true, yaw = 0, lit = false } = {}) {
    const p = this.pivot(x, y, z, parent); p.rotation.y = yaw; const kind = modelOf(id); p.add(shape(this.g.mats, (L, s) => kind(L, s))); const glint = this.g.glint(); glint.position.y = .06; p.add(glint); p.visible = !this.s[key];
    const e = this.spot(this.o.id + ':' + key, [x, y + .04, z], .34, { name: ITEMS[id].name, on: () => !this.s[key] && on(), verb: '획득하기', act: () => { this.set(key, 1); p.visible = false; if (lit) this.g.unlight(this.o.id); this.g.give(id, e); } }); e.follow = p; if (lit && !this.s[key]) this.g.light(this.o.id, { ...this.at(.35, .3, 0), color: 0xffe0a8, power: .55 }); return p;
  }
  paper(doc, key, [x, y, z], parent = this.root, { on = () => true, name } = {}) { const p = this.pivot(x, y, z, parent); p.add(shape(this.g.mats, L => ITEM.paper(L))); const e = this.spot(this.o.id + ':' + key, [x, y + .03, z], .32, { name: name ?? DOCS[doc].title, on, verb: '읽기', act: () => this.g.read(doc) }); e.follow = p; return p; }
}

const wallPlate = (k, canvas, w, h, y, opt) => { const m = plate(canvas, w, h, opt); m.position.set(0, y, .012); k.root.add(m); return m; };
const TOPS = {
  cup: (k, L) => L.lathe(-.52, .78, .08, [[.036, 0], [.042, .09], [.034, .09], [.03, .012]], 0x9a4a3c, { ...CER, seg: 12 }).ball(-.3, .784, .2, .075, 0x2a1a10, { ...GLASS, sy: .03, seg: 10 }),
  papers: (k, L) => { for (let i = 0; i < 6; i++) L.box(-.18 + (i % 3) * .13, .78 + i * .002, .02 + (i * 7 % 4) * .06, .2, .002, .28, [0xb8ac90, 0xa89c80, 0xc0b498][i % 3], { mat: 'fabric', rot: i * .7 }); },
  cash: (k, L) => { L.box(.12, .78, -.12, .36, .1, .26, 0x4a5a50, PAINT).box(.12, .82, .1, .34, .05, .22, 0x3a4640, PAINT); for (let i = 0; i < 8; i++) L.limb([.02 + i * .03, .872, .08 + (i % 3) * .05], [.02 + i * .03, .876, .08 + (i % 3) * .05], .012, .012, 0xb09a58, { ...PAINT, seg: 8 }); L.box(-.05, .782, .28, .15, .002, .07, 0x6a8a70, { mat: 'fabric', rot: .4 }).box(.28, .784, .3, .15, .002, .07, 0x6a8a70, { mat: 'fabric', rot: -.5 }); },
  mirror: (k, L) => { L.box(0, .82, -.3, 1, .9, .05, 0x6a4a38, WOOD).box(0, .88, -.27, .88, .78, .01, 0x8c98a0, GLASS); for (const e of [-1, 1]) for (let i = 0; i < 4; i++) L.ball(e * .47, .94 + i * .2, -.25, .03, i % 3 ? 0x8a8068 : 0x2c2824, { ...GLASS, seg: 8 }); L.lathe(-.4, .78, .05, [[.04, 0], [.04, .05], [0, .05]], 0x8a3a4a, { ...CER, seg: 10 }).limb([.3, .79, .05], [.5, .79, .12], .008, .012, 0x3a2a20, WOOD); },
  tools: (k, L) => { L.box(-.42, .78, -.12, .42, .18, .24, 0x8a3028, PAINT).limb([-.58, 1, -.12], [-.26, 1, -.12], .012, .012, 0x3a3a3c, PAINT); for (let i = 0; i < 4; i++) L.limb([.1 + i * .1, .79, -.2], [.12 + i * .1, .79, .02], .008, .012, 0x7a7c7c, RUST); },
};

const MAKE = {
  item(o, k) { k.item(o.item, 'took', [0, .005, 0], k.root, { lit: o.lit }); },

  desk(o, k, g) {
    const c = k.building && /staff|garage|guard|factory/.test(k.building.id) ? 0x5a625e : 0x5b4838, m = c === 0x5b4838 ? WOOD : PAINT; k.block(1.6, .78, .75);
    k.mk(L => { L.box(0, .74, 0, 1.64, .04, .78, c, m).box(0, .1, -.34, 1.5, .6, .03, c, m); for (const e of [-1, 1]) L.box(e * .77, 0, 0, .04, .74, .72, c, m).box(e * .27, .06, 0, .03, .68, .7, c, m).box(e * .52, .06, 0, .48, .03, .7, c, m).box(e * .52, .1, .33, .47, .37, .03, c, m).ball(e * .52, .32, .355, .018, 0x9a8a5a, { ...PAINT, seg: 8 }); for (const t of o.top ?? []) TOPS[t](k, L); });
    o.drawers.forEach((d, i) => {
      const e = i ? 1 : -1, p = k.pivot(e * .52, .52, 0), key = 'd' + i; k.mk(L => { L.box(0, 0, .345, .48, .2, .03, c, m).box(0, .01, 0, .44, .015, .66, 0x6a5a48, WOOD); for (const q of [-1, 1]) L.box(q * .22, .01, 0, .015, .15, .66, 0x6a5a48, WOOD); L.box(0, .09, .375, .14, .02, .025, 0x9a8a5a, PAINT); }, p);
      let t = k.s[key] ? 1 : 0; const pose = () => { p.position.z = t * .4; }; pose(); const front = k.spot(o.id + ':' + key, [e * .52, .62, .36], .3, { name: '서랍', get verb() { return k.s[key] ? '닫기' : '열기'; }, act: () => { k.set(key, k.s[key] ? 0 : 1); k.sound('drawer', { at: [e * .5, .6, .3], from: k.s[key] ? [0, 1] : [2], gain: .5, rate: rnd(.95, 1.1) }); g.noise(4); if (k.s[key] && !d.item && !d.doc) g.say(['비어 있다.', '먼지만 쌓여 있다.', '마른 꽃잎 몇 장뿐이다.'][abs(Math.round(o.at[0])) % 3]); } }); front.follow = p; front.shift = [0, .1, .36];
      const on = () => !!k.s[key] && t > .7; if (d.item) k.item(d.item, 'i' + i, [0, .03, .18], p, { on, yaw: .4 }); if (d.doc) k.paper(d.doc, 'p' + i, [0, .03, .18], p, { on });
      k.tick(dt => { const goal = k.s[key] ? 1 : 0; if (t !== goal) { t = abs(goal - t) < dt * 2.4 ? goal : t + Math.sign(goal - t) * dt * 2.4; pose(); } });
    });
  },

  locker(o, k, g) {
    k.block(1, 2, .5); const c = 0x66727a, d = k.pivot(-.48, .1, .25); k.mk(L => { L.box(0, 0, -.24, 1, 2, .02, c, PAINT).box(0, 0, 0, 1, .08, .5, c, PAINT).box(0, 1.92, 0, 1, .08, .5, c, PAINT); for (const e of [-1, 1]) L.box(e * .49, 0, 0, .02, 2, .5, c, PAINT); L.box(0, 1.5, 0, .96, .02, .46, c, PAINT).limb([-.46, 1.42, 0], [.46, 1.42, 0], .012, .012, 0x8a8c8c, PAINT); });
    k.mk(L => { L.box(.48, 0, 0, .95, 1.8, .025, c, PAINT); for (let i = 0; i < 5; i++) L.box(.48, 1.4 + i * .05, .016, .5, .015, .01, 0x1a1c1e, PAINT); L.box(.86, .85, .03, .03, .14, .04, 0xa0a2a2, PAINT); if (o.tag) L.box(.48, 1.22, .016, .3, .09, .006, 0xb8ac8c, { mat: 'fabric' }); }, d);
    let t = k.s.open ? 1 : 0; const pose = () => { d.rotation.y = -t * 1.75; }; pose(); if (o.item) k.item(o.item, 'took', [.1, .1, .02], k.root, { on: () => t > .6 }); if (o.doc) k.paper(o.doc, 'paper', [0, .1, .02], k.root, { on: () => t > .6 });
    k.spot(o.id, [0, 1.15, .27], .45, { name: o.name ?? '사물함', get verb() { return k.s.open ? '닫기' : '열기'; }, act: () => { k.set('open', k.s.open ? 0 : 1); k.sound('squeak', { from: [0, 3, 8, 9], gain: .35, rate: 1.1 }); k.sound(k.s.open ? 'lock' : 'door_shut', { cut: k.s.open ? 0 : 3, gain: .5, rate: 1.1, delay: k.s.open ? 0 : .4 }); g.noise(7); g.emit('locker', o.id); } });
    k.tick(dt => { const goal = k.s.open ? 1 : 0; if (t !== goal) { t = abs(goal - t) < dt * 2 ? goal : t + Math.sign(goal - t) * dt * 2; pose(); } });
  },

  // 몸을 숨기는 옷장과 간이 화장실
  wardrobe(o, k, g) {
    const metal = /staff|garage|factory|train|parking|arcade/.test(k.building?.id ?? 'arcade') || !k.building, c = metal ? 0x4c5a5c : 0x553c2c, m = metal ? PAINT : WOOD; k.block(1.15, 2.1, .68);
    k.mk(L => { L.box(0, 0, -.33, 1.15, 2.1, .03, c, m).box(0, 0, 0, 1.15, .1, .68, c, m).box(0, 2.02, 0, 1.2, .1, .74, c, m); for (const e of [-1, 1]) L.box(e * .56, 0, 0, .03, 2.1, .68, c, m); L.limb([-.54, 1.86, 0], [.54, 1.86, 0], .014, .014, 0x8a8c8c, PAINT); });
    const doors = [-1, 1].map(e => { const p = k.pivot(e * .55, .1, .33); k.mk(L => { L.box(-e * .275, 0, 0, .54, 1.9, .03, c, m); for (let i = 0; i < 7; i++) L.box(-e * .275, 1.32 + i * .06, .02, .38, .022, .012, 0x0e0c0b, m); L.box(-e * .5, .9, .03, .025, .16, .04, 0x9a8a5a, PAINT); }, p); return [p, e]; }); k.hideSpot(doors, metal);
  },
  toilet(o, k, g) {
    k.block(1.2, 2.3, 1.2); const c = 0x3f5a66, r = 0x8a9290; k.mk(L => { L.box(0, 0, 0, 1.2, .1, 1.2, 0x5a5c5c, PAINT).box(0, .1, -.57, 1.14, 2.1, .05, c, { mat: 'siding' }); for (const e of [-1, 1]) L.box(e * .57, .1, 0, .05, 2.1, 1.14, c, { mat: 'siding' }).box(e * .57, .1, .57, .09, 2.1, .09, r, PAINT); L.box(0, 2.2, 0, 1.26, .08, 1.26, r, PAINT).lathe(0, 2.28, 0, [[.7, 0], [.5, .14], [0, .2]], r, { ...PAINT, seg: 8 }).limb([.44, .1, -.44], [.44, 2.9, -.44], .05, .05, 0x5a5c5c, PAINT); });
    const p = k.pivot(-.54, .1, .58); k.mk(L => { L.box(.54, 0, 0, 1.06, 2.06, .035, 0x4c6a76, { mat: 'siding' }); for (let i = 0; i < 6; i++) L.box(.54, 1.55 + i * .055, .022, .5, .02, .01, 0x0e1012, PAINT); L.box(.98, .95, .03, .05, .1, .03, 0xa0a2a2, PAINT); }, p); k.hideSpot([[p, -1]], false);
  },

  phone(o, k, g) {
    const set = k.pivot(0, 0, 0), ear = k.pivot(0, .1, 0); k.mk(L => { L.loft([[0, 0, -.09], [0, .05, -.05], [0, .075, .02], [0, .03, .1]], [.06, .1, .1, .06], 0x1c1a1c, { ...CER, seg: 10 }).box(0, 0, 0, .22, .045, .2, 0x1c1a1c, CER).limb([0, .06, .055], [0, .085, .075], .058, .052, 0x9a9484, { ...CER, seg: 16 }); L.loft([[-.11, .02, -.05], [-.2, .015, .02], [-.17, .012, .12], [-.26, .01, .16]], .008, 0x121012, { ...CER, seg: 5 }); }, set);
    k.mk(L => L.loft([[-.12, 0, 0], [-.07, .035, 0], [.07, .035, 0], [.12, 0, 0]], [.034, .02, .02, .034], 0x1c1a1c, { ...CER, seg: 9 }), ear); let ringing = 0, next = 0, up = 0;
    const pick = () => { const rang = ringing > 0; ringing = 0; up = 1; k.sound('lock', { cut: 0, gain: .4, rate: 1.4, at: [0, .1, 0] }); k.set('used', (k.s.used ?? 0) + 1); g.tape(rang || k.s.rang ? o.call : 'phone0', { at: k.at(0, .15, 0), end: () => { up = 0; k.sound('lock', { cut: 0, gain: .35, rate: 1.2, at: [0, .1, 0] }); } }); if (rang) g.emit('answered', o.id); k.s.rang = 0; };
    const e = k.spot(o.id, [0, .1, 0], .3, { name: '전화기', get verb() { return ringing > 0 ? '받기' : '수화기 들기'; }, act: () => up || pick() }); e.big = () => ringing > 0;
    k.ring = (t = 45) => { ringing = t; next = 0; k.set('rang', 1); }; k.ringing = () => ringing > 0; k.stop = () => { ringing = 0; }; g.phones.push(k);
    k.tick(dt => { ear.position.y += ((up ? .32 : .1) - ear.position.y) * min(1, dt * 7); ear.rotation.x += ((up ? -.7 : 0) - ear.rotation.x) * min(1, dt * 7); if (ringing > 0) { ringing -= dt; if ((next -= dt) <= 0) { next = 4.4; k.sound('ring', { gain: 1.05, ref: 6, rate: .86, tone: 7500, send: .8, solid: true, at: [0, .1, 0] }); g.noise(16, k.at(0, .1, 0)); } set.position.y = next > 2 ? abs(sin(next * 60)) * .004 : 0; if (ringing <= 0) g.emit('unanswered', o.id); } });
  },
  radio(o, k, g) {
    let on = false; const dial = k.pivot(.1, .14, .083); k.mk(L => { L.box(0, 0, 0, .36, .22, .15, 0x5a3a26, WOOD).box(-.06, .03, .076, .2, .16, .006, 0x8a7a58, { mat: 'fabric' }); for (let i = 0; i < 6; i++) L.box(-.06, .045 + i * .024, .081, .19, .005, .004, 0x2a1e14, WOOD); L.box(.12, .16, .078, .08, .03, .004, 0xc8b070, GLASS).limb([.15, .22, -.05], [.3, .62, -.05], .004, .003, 0x9a9c9c, PAINT); });
    k.mk(L => L.limb([0, 0, 0], [0, 0, .025], .024, .022, 0x2a2624, { ...PAINT, seg: 12 }), dial); const lamp = k.mk(L => L.box(.12, .163, .081, .074, .024, .002, 0xffc060, { glow: true })); lamp.visible = false; k.loop('radio', { gain: 0, ref: 2, tone: 4200, y: .1 });
    k.toggle = (v = !on, quiet) => { on = v; lamp.visible = on; k.sound('switch', { cut: 0, gain: .5, at: [0, .1, 0] }); k.loops[0].set(on ? .42 : 0, .3); if (on) { g.noise(10, k.at()); g.tape('radio', { at: k.at(0, .1, 0), hum: false, low: true, while: () => on }); g.emit('radio', o.id); } }; k.isOn = () => on;
    k.spot(o.id, [0, .12, .05], .28, { name: '라디오', get verb() { return on ? '끄기' : '켜기'; }, act: () => k.toggle() }); g.radios.push(k); k.tick(dt => { dial.rotation.z += ((on ? 2.1 : 0) - dial.rotation.z) * min(1, dt * 6); });
  },
  computer(o, k, g) {
    k.mk(L => { L.box(0, 0, -.12, .42, .07, .36, 0x9a927c, CER).box(0, .07, -.12, .4, .36, .36, 0xa29a84, CER).box(0, .1, .065, .33, .27, .01, 0x16181a, CER).box(0, 0, .2, .44, .025, .15, 0x8e8670, CER); for (let i = 0; i < 4; i++) L.box(0, .026, .145 + i * .033, .4, .008, .024, 0xb0a890, CER); });
    const s = plate(ART.screen(), .3, .235, { lit: .8 }); s.position.set(0, .235, .073); s.visible = false; k.root.add(s); const on = () => g.flag(o.power) && k.s.on; let warm = 0;
    k.spot(o.id, [0, .22, .05], .34, { name: '관리실 컴퓨터', get verb() { return on() ? '화면 읽기' : '전원 켜기'; }, act: () => { if (!g.flag(o.power)) { k.sound('switch', { cut: 0, gain: .5 }); return g.say('전기가 들어오지 않는다. 배전함이 어딘가 있을 것이다.'); } if (!k.s.on) { k.set('on', 1); k.sound('switch', { cut: 2, gain: .5 }); k.sound('keys', { delay: .8, gain: .4 }); warm = 1.6; return; } k.sound('keys', { gain: .5 }); g.read(o.doc); } });
    k.tick(dt => { if (warm > 0 && (warm -= dt) <= 0) g.read(o.doc); s.visible = on() && !(warm > 0 && Math.random() < .5); });
  },
  cctv(o, k, g) {
    k.mk(L => { L.box(0, .5, .1, 2.6, .06, .5, 0x4a5052, PAINT); for (const e of [-1, 1]) L.box(e * 1.25, 0, .1, .06, 2.3, .46, 0x4a5052, PAINT); L.box(0, 1.4, .1, 2.6, .05, .46, 0x4a5052, PAINT); for (let i = 0; i < 6; i++) L.box(-.82 + (i % 3) * .82, i > 2 ? 1.46 : .57, .1, .72, .62, .42, 0x2a2c2e, PAINT); }); k.block(2.6, 2.1, .7, 0, .1);
    const dead = ART.dead(), screens = Array.from({ length: 6 }, (_, i) => { const m = plate(dead, .6, .46, { lit: 0 }); m.position.set(-.82 + (i % 3) * .82, i > 2 ? 1.77 : .88, .315); k.root.add(m); return m; }); g.cctv = { screens, kit: k }; k.spot(o.id, [0, 1.35, .3], .95, { name: o.name, get verb() { return g.flag(o.power) ? '화면 보기' : '조사하기'; }, act: () => { if (g.flag(o.power)) g.emit('cctv'); else g.read(o.doc); } });
  },
  breaker(o, k, g) {
    const p = k.pivot(0, o.h, .1); k.mk(L => { L.box(0, o.h - .3, .06, .5, .66, .12, 0x5a625e, PAINT); for (let i = 0; i < 6; i++) L.box(-.12 + (i % 3) * .12, o.h - .2 + (i > 2 ? .3 : 0), .125, .06, .1, .02, 0x1c1e20, PAINT); L.limb([.2, 0, .04], [.2, o.h - .3, .04], .02, .02, 0x4a4c4c, PAINT); }); k.mk(L => L.box(0, -.02, .05, .05, .2, .05, 0x9a2a22, PAINT), p); const set = () => { p.rotation.x = g.flag(o.power) ? -.8 : .8; }; set();
    k.spot(o.id, [0, o.h, .12], .36, { name: o.name, on: () => !g.flag(o.power), verb: '스위치 올리기', act: () => { k.sound('switch', { cut: 2, gain: .9, rate: .7 }); k.sound('clang', { from: [0, 1], gain: .3, rate: 1.2 }); g.setFlag(o.power); set(); g.noise(12); g.emit('power', o.power); } }); k.restore = set;
  },
  printer(o, k, g) {
    k.mk(L => { L.box(0, 0, 0, .7, .66, .5, 0x5a625e, PAINT).box(0, .66, 0, .5, .2, .36, 0x9a927c, CER).box(0, .72, .18, .4, .03, .06, 0x1c1e20, PAINT); }); k.block(.7, .86, .5); const pic = k.pivot(0, .74, .26); pic.add(shape(g.mats, L => ITEM.photo(L))); const show = () => { pic.visible = !!k.s.out && !k.s.took; }; show();
    k.spot(o.id, [0, .8, .1], .36, { name: o.name, on: () => !k.s.took, get verb() { return k.s.out ? '획득하기' : '조사하기'; }, act: () => { if (!g.flag(o.power)) return g.say('전원이 꺼져 있다. 출력 대기 1장이라고 적힌 종이가 붙어 있다.'); if (!k.s.out) { k.set('out', 1); show(); k.sound('ratchet', { from: [4], gain: .35, rate: 1.5 }); return g.say('멈춰 있던 출력기가 스물아홉 해 만에 마지막 장을 뱉어 낸다.'); } k.set('took', 1); show(); g.give(o.item); } }); k.restore = show;
  },
  keyboard(o, k, g) {
    k.mk(L => { L.box(0, o.h - .3, .02, .8, .6, .03, 0x5b4838, WOOD); for (let i = 0; i < 10; i++) L.limb([-.3 + (i % 5) * .15, o.h + (i > 4 ? -.12 : .14), .03], [-.3 + (i % 5) * .15, o.h + (i > 4 ? -.11 : .15), .07], .006, .006, 0xa89048, RUST).box(-.3 + (i % 5) * .15, o.h + (i > 4 ? -.09 : .17), .038, .09, .025, .003, 0xb8ac8c, { mat: 'fabric' }); });
    const p = k.pivot(.15, o.h + .06, .07); p.rotation.set(0, 0, PI / 2); p.add(shape(g.mats, L => ITEM.key(L))); p.add(g.glint()); const show = () => { p.visible = !k.s.took; }; show(); k.spot(o.id, [0, o.h, .05], .45, { name: o.name, get verb() { return k.s.took || g.crush?.open === false ? '조사하기' : '획득하기'; }, act: () => { if (g.crush?.open === false && !k.s.took) { k.sound('lock', { cut: 2, gain: .5 }); return g.say('열쇠마다 걸쇠가 물려 있다. 걸쇠의 전선은 가운데의 인형 압착기로 이어진다. 압착기를 한 번 끝까지 돌려야 풀릴 것 같다.', 6); } if (k.s.took) return g.say('못마다 이름이 붙어 있다. 나머지 열쇠는 오래전에 사라졌다.'); k.set('took', 1); show(); k.sound('lock', { cut: 1, gain: .4, rate: 1.3 }); g.give(o.item); } }); k.restore = show;
  },

  chair(o, k, g) {
    k.mk(L => { for (const [x, z] of [[-.19, -.19], [.19, -.19], [-.19, .19], [.19, .19]]) L.limb([x, 0, z], [x * .92, .44, z * .92], .016, .018, 0x3a3a3c, PAINT); L.box(0, .43, 0, .44, .04, .42, 0x6a3a34, { mat: 'fabric' }); for (const e of [-1, 1]) L.limb([e * .18, .44, -.19], [e * .18, .88, -.25], .014, .014, 0x3a3a3c, PAINT); L.box(0, .62, -.24, .42, .26, .03, 0x6a3a34, { mat: 'fabric' }); });
    const pose = () => { const up = k.s.moved; k.root.rotation.set(o.fallen && !up && g.act !== 'gala' ? -PI / 2 : 0, (o.yaw ?? 0) + (up ? o.haunt[2] : 0), 0, 'YXZ'); k.root.position.y = k.y + (o.fallen && !up && g.act !== 'gala' ? .24 : 0); k.root.position.x = o.at[0] + (up ? o.haunt[0] : 0); k.root.position.z = o.at[1] + (up ? o.haunt[1] : 0); }; k.pose = pose; pose(); k.haunt();
    k.spot(o.id, [0, .3, 0], .4, { name: '의자', verb: '조사하기', act: () => g.say(k.s.moved ? '아까는 분명히 넘어져 있었다. 지금은 똑바로 서서 문을 향해 있다.' : '급하게 일어난 듯 뒤로 넘어가 있다.') }).follow = k.root;
  },
  toy(o, k, g) {
    const p = k.pivot(0, 0, 0); k.mk((L, s) => o.kind === 'doll' ? P.doll(s, 0, 0, 0, 0, .8, 0x6a3a50) : o.kind === 'block' ? P.toyBlock(s, 0, 0, 0, 0, .5, 0x8a3a3a) : P.teddy(s, 0, 0, 0, 0, .34, 0x4c3424), p); const box = k.block(.4, .6, .4);
    k.pose = () => { const m = k.s.moved ? o.haunt : [0, 0, 0]; k.root.position.x = o.at[0] + m[0]; k.root.position.z = o.at[1] + m[1]; k.root.rotation.y = (o.yaw ?? 0) + m[2]; box.enabled = !k.s.moved; }; k.pose(); k.haunt(); let t = 0;
    k.spot(o.id, [0, .35, 0], .4, { name: o.name, verb: o.kind === 'block' ? '조사하기' : '만져 보기', act: () => { if (o.kind === 'block') { k.sound('door_shut', { cut: 3, gain: .3, rate: 1.6 }); return g.say(k.s.moved ? '블록이 다른 자리에 놓여 있다. 위를 향한 면의 숫자가 11에서 12로 바뀌었다.' : '위를 향한 면에 숫자 11이 새겨져 있다.'); } t = 2.6; k.sound('ratchet', { from: [4], gain: .3, rate: 1.9 }); g.sound.places.box.play?.({ ...k.at(0, .4, 0), notes: 5, gain: .3, ref: 2, tone: 3400, send: .7, low: 0 }); g.noise(8); if (k.s.moved) g.say('아까 있던 자리가 아니다.'); } }).follow = k.root;
    k.tick(dt => { if (t > 0) { t -= dt; p.rotation.z = sin(t * 13) * .09 * min(1, t); p.position.y = abs(sin(t * 13)) * .02; } });
  },
  clock(o, k, g) {
    k.mk(L => L.limb([0, o.h, 0], [0, o.h, .06], .25, .25, 0x4a3a2c, { ...WOOD, seg: 24 })); const f = plate(ART.clock(), .44, .44, { clear: true }); f.position.set(0, o.h, .066); k.root.add(f); const hands = [[(9 + 17 / 60) / 12, .11, .014], [17 / 60, .16, .01], [0, .17, .004]].map(([t, l, w], i) => { const p = k.pivot(0, o.h, .07 + i * .003); k.mk(L => L.box(0, -.02, 0, w, l, .003, i > 1 ? 0x8a2a22 : 0x14110e, PAINT), p, { shadow: false }); p.rotation.z = -t * PI * 2; return p; });
    k.spot(o.id, [0, o.h - .1, .08], .36, { name: '멈춘 시계', verb: '조사하기', reach: 3, act: () => g.read(o.doc) }); let t = 0; k.tock = () => { t = 7; }; g.clocks.push(k); k.tick(dt => { if (t <= 0) return; const a = Math.ceil(t); t -= dt; if (Math.ceil(t) !== a) { hands[2].rotation.z += PI / 30 * (Math.random() < .5 ? 1 : -1); k.sound('tick', { gain: .8, ref: 3, at: [0, o.h, 0] }); } });
  },
  switch(o, k, g) {
    const b = k.pivot(0, o.h, .02); k.mk(L => L.box(0, o.h - .07, .008, .09, .14, .016, 0xa8a08c, CER)); k.mk(L => L.box(0, -.025, 0, .03, .05, .02, 0xc8c0ac, CER), b); const [x, y, z] = o.lamp, by = k.building.y; const bulb = shape(g.mats, L => L.limb([0, .5, 0], [0, .1, 0], .008, .008, 0x1c1c1e, PAINT).lathe(0, 0, 0, [[.17, 0], [.05, .1], [.03, .14]], 0x3a4a44, { ...PAINT, seg: 14 }).ball(0, 0, 0, .05, 0x8a8470, { ...GLASS, seg: 10 })), glow = shape(g.mats, L => L.ball(0, 0, 0, .06, 0xffd890, { glow: true, seg: 10 })); for (const m of [bulb, glow]) { m.position.set(x, by + y, z); g.scene.add(m); g.cull(m, x, by + y, z, 60, m === glow ? () => !!k.s.on : null); }
    const set = () => { b.rotation.x = k.s.on ? -.35 : .35; k.s.on ? g.light(o.id, { x, y: by + y - .15, z, color: 0xffc880, power: 1.15, flicker: .28 }) : g.unlight(o.id); }; set(); k.restore = set; k.flip = v => { k.set('on', v ? 1 : 0); k.sound('switch', { cut: 0, at: [0, o.h, 0], gain: .6 }); set(); }; g.switches.push(k);
    k.spot(o.id, [0, o.h, .03], .3, { name: '전등 스위치', get verb() { return k.s.on ? '끄기' : '켜기'; }, act: () => k.flip(!k.s.on) });
  },

  flyer(o, k, g) { const w = o.stack ? 1.3 : o.art === 'note' ? .34 : .5, h = o.stack ? 1.07 : o.art === 'note' ? .43 : .69; if (o.off) k.root.position.add(new THREE.Vector3(0, 0, o.off).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.yaw)); wallPlate(k, ART[o.art ?? o.doc](), w, h, o.h, { clear: !!o.stack }); k.spot(o.id, [0, o.h, .05], o.stack ? .6 : .36, { name: o.name, verb: '조사하기', act: () => { k.sound('paper', { gain: .4, at: [0, o.h, 0] }); g.read(o.doc); } }); },
  poster(o, k, g) { const cal = o.art === 'calendar'; wallPlate(k, ART[o.art ?? 'poster'](), cal ? .44 : .8, cal ? .55 : 1.15, o.h); k.spot(o.id, [0, o.h, .05], .5, { name: o.name ?? '빛바랜 포스터', verb: '조사하기', act: () => g.read(o.doc) }); },
  stain(o, k, g) { wallPlate(k, ART[o.art ?? 'stain'](), 3.4, 1.7, o.h, { clear: true }); k.spot(o.id, [0, o.h, .05], .9, { name: o.name, verb: '조사하기', reach: 3, act: () => { g.read(o.doc); g.emit('stain', o.id); } }); },
  look(o, k, g) { const m = wallPlate(k, ART.board(), 2.06, 1.16, 1.53); m.position.z = .062; k.spot(o.id, [0, o.h, .1], o.r ?? .5, { name: o.name, verb: '읽기', reach: 3, act: () => g.read(o.doc) }); },
  glint(o, k, g) { k.mk(L => ITEM.thing(L)); k.root.add(g.glint()); k.spot(o.id, [0, .05, 0], .36, { name: o.name, verb: '조사하기', act: () => g.read(o.doc) }); },
  frame(o, k, g) {
    const p = k.pivot(0, o.h, .03); k.mk(L => L.box(0, -.2, 0, .6, .42, .03, 0x5a3c26, WOOD).box(0, -.165, .012, .5, .34, .012, k.s.took ? 0x2a2420 : 0x7a6c54, { mat: 'fabric' }), p); if (k.s.took) p.rotation.z = .5;
    k.spot(o.id, [0, o.h, .05], .4, { name: o.name, get verb() { return k.s.took ? '조사하기' : '획득하기'; }, act: () => { if (k.s.took) return g.say('빈 액자가 비스듬히 걸려 있다.'); k.set('took', 1); k.sound('board', { gain: .5 }); g.give(o.item); } }); k.restore = () => { if (k.s.took) p.rotation.z = .5; }; k.tick(dt => { if (k.s.took) p.rotation.z += (.5 - p.rotation.z) * min(1, dt * 3); });
  },
  coat(o, k, g) { k.mk(L => { L.lathe(0, 0, 0, [[.26, 0], [.24, .04], [.03, .07], [.022, 1.75], [.04, 1.8], [0, 1.84]], 0x4a3626, { ...WOOD, seg: 12 }); for (const e of [-1, 1]) L.loft([[0, 1.62, 0], [e * .16, 1.66, 0], [e * .22, 1.76, 0]], .014, 0x4a3626, { ...WOOD, seg: 6 }).loft([[0, 1.55, .04], [e * .2, 1.44, .05]], .01, 0x8a8c8c, { ...PAINT, seg: 5 }); L.box(0, 1.32, .06, .16, .08, .005, 0xb8ac8c, { mat: 'fabric' }).ball(.1, .004, .3, .34, 0x0c0e10, { ...GLASS, sy: .01, seg: 14 }); }); k.block(.3, 1.8, .3); k.spot(o.id, [0, 1.35, .06], .45, { name: o.name, verb: '조사하기', act: () => g.read(o.doc) }); },
  cabinet(o, k, g) {
    k.block(.9, 1.95, .8); k.mk(L => { L.box(0, 0, -.05, .86, .9, .74, 0x2a2438, { mat: 'siding' }).box(0, .9, -.2, .86, 1, .44, 0x2a2438, { mat: 'siding' }).box(0, .9, .16, .84, .06, .34, 0x1a1822, PAINT).box(0, 1.76, .06, .86, .2, .3, 0x6a2a4a, PAINT).limb([-.2, .96, .18], [-.2, 1.08, .18], .012, .012, 0x9a9c9c, PAINT).ball(-.2, 1.1, .18, .03, 0x9a2a2a, PAINT); for (let i = 0; i < 3; i++) L.limb([.05 + i * .1, .96, .18], [.05 + i * .1, .975, .18], .026, .026, [0xa8842a, 0x2a6a8a, 0x8a2a2a][i], { ...PAINT, seg: 10 }); });
    const s = plate(ART.arcade(), .66, .56, { lit: 1 }); s.position.set(0, 1.4, .035); s.rotation.x = -.12; k.root.add(s); g.light(o.id, { ...k.at(0, 1.4, .6), color: 0x7ac8e8, power: .35, flicker: .5 }); k.spot(o.id, [0, 1.35, .1], .5, { name: o.name, verb: '조사하기', act: () => { k.sound('tine', { rate: 1.6, gain: .4 }); g.read(o.doc); } });
  },

  // 회전목마 배전함과 기둥 속 작은 문
  fusebox(o, k, g) {
    k.mk(L => { L.box(0, 0, 0, .7, 1.35, .3, 0x6a4a58, PAINT).box(0, 1.35, 0, .78, .06, .38, 0xa08a50, PAINT).box(0, .62, .152, .54, .5, .01, 0x1c1e20, PAINT); for (let i = 0; i < 3; i++) L.box(-.17 + i * .17, .68, .165, .06, .05, .03, 0xa87c40, PAINT).box(-.17 + i * .17, .98, .165, .06, .05, .03, 0xa87c40, PAINT); L.box(0, 1.18, .16, .4, .08, .01, 0xb8ac8c, { mat: 'fabric' }); }); k.block(.7, 1.35, .3);
    const fuses = [0, 1, 2].map(i => { const p = k.pivot(-.17 + i * .17, .85, .17); p.rotation.z = PI / 2; p.add(shape(g.mats, L => { L.limb([-.1, 0, 0], [.1, 0, 0], .026, .026, 0xb8b0a0, CER); for (const e of [-1, 1]) L.limb([e * .1, 0, 0], [e * .15, 0, 0], .03, .03, 0xa87c40, PAINT); })); return p; }), show = () => fuses.forEach((p, i) => { p.visible = i < (k.s.n ?? 0); }); show();
    k.spot(o.id, [0, .85, .16], .45, { name: o.name, on: () => !g.flag('powered'), get verb() { return g.count('fuse') ? '퓨즈 끼우기' : '조사하기'; }, act: () => { if (g.debuts?.done('rabbit') === false) { k.sound('lock', { cut: 2, gain: .5, at: [0, .85, 0] }); return g.say('덮개가 꿈쩍하지 않는다. 회전목마 쪽에서 오르골 소리가 새어 나온다. 저것부터 확인해야 할 것 같다.', 5); } if (!g.count('fuse')) return g.say(`퓨즈 자리 세 개 가운데 ${3 - (k.s.n ?? 0)}개가 비어 있다.`); g.spend('fuse'); k.set('n', (k.s.n ?? 0) + 1); show(); k.sound('lock', { cut: 1, gain: .8, at: [0, .85, 0] }); if (k.s.n >= 3) { g.setFlag('powered'); k.sound('switch', { cut: 2, gain: 1, rate: .6, delay: .5 }); g.emit('powered'); } else g.say(`퓨즈를 끼웠다. ${3 - k.s.n}개가 더 필요하다.`); g.noise(8); } }); k.restore = show;
  },
  core(o, k, g) {
    const p = k.pivot(-.22, o.h, .06); k.mk(L => { L.box(0, o.h - .26, .02, .52, .56, .03, 0xa08a50, PAINT).box(0, o.h - .22, .034, .44, .48, .01, 0x0c0a0c, PAINT); }); k.mk(L => { L.box(.22, -.22, 0, .44, .48, .025, 0x7a3a50, PAINT).ball(.39, .02, .025, .02, 0xa89048, PAINT); const S = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .05 : .12; S.push([.22 + cos(a) * r, .02 + sin(a) * r, .016]); } L.poly(S, 0xc9b67a, PAINT); }, p); let t = k.s.open ? 1 : 0; p.rotation.y = -t * 1.9;
    k.item(o.item, 'took', [0, o.h - .19, .08], k.root, { on: () => t > .6 }); k.spot(o.id, [0, o.h, .06], .42, { name: o.name, on: () => !k.s.open, get verb() { return g.flag('powered') && g.waltz?.open !== false ? '열기' : '조사하기'; }, act: () => { if (!g.flag('powered')) { k.sound('lock', { cut: 2, gain: .4 }); return g.say('전자식 잠금이다. 회전목마에 전기가 들어와야 열릴 것 같다.'); } if (g.waltz?.open === false) { k.sound('lock', { cut: 2, gain: .4 }); return g.say('문 안쪽에서 누가 붙잡고 있는 것처럼 꿈쩍하지 않는다. 틈에 회색 털이 끼어 있다. 래빗이 있는 동안에는 열리지 않을 것 같다.', 5); } k.set('open', 1); k.sound('squeak', { from: [0, 1], gain: .4, at: [0, o.h, 0] }); } }); k.restore = () => { t = k.s.open ? 1 : 0; p.rotation.y = -t * 1.9; }; k.tick(dt => { if (k.s.open && t < 1) { t = min(1, t + dt * 1.4); p.rotation.y = -t * 1.9; } });
  },
  // 덮개가 달린 배전반: 덮개를 열면 물건이 있다
  panel(o, k, g) {
    const p = k.pivot(-.34, o.h, .16); k.mk(L => { L.box(0, o.h - .45, .08, .72, .9, .15, 0x5a5c54, PAINT).box(0, o.h - .4, .156, .62, .8, .006, 0x17181a, PAINT); for (const e of [-1, 0, 1]) L.limb([e * .2, o.h + .45, .06], [e * .2, o.h + 1.1, .04], .02, .02, 0x3a3c3e, PAINT); for (let i = 0; i < 4; i++) L.loft([[-.22 + i * .14, o.h + .3, .165], [-.2 + i * .13, o.h + .08, .2], [-.24 + i * .15, o.h - .3, .165]], .007, [0x8a2a22, 0x2a4a7a, 0x9a8a3a, 0x2a2a2a][i], { ...PAINT, seg: 4 }); });
    k.mk(L => { L.box(.34, -.43, 0, .68, .86, .02, 0x6a6c62, PAINT).box(.34, .1, .012, .3, .2, .006, 0xa8842a, PAINT); for (const x of [.04, .64]) for (const y of [-.38, .38]) L.limb([x, y, .01], [x, y, .02], .014, .014, 0x9a9c9c, { ...PAINT, seg: 7 }); }, p); let t = k.s.open ? 1 : 0; p.rotation.y = -t * 2; k.item(o.item, 'took', [.1, o.h - .18, .2], k.root, { on: () => t > .6, yaw: .3 });
    k.spot(o.id, [0, o.h, .17], .5, { name: o.name, on: () => !k.s.open, get verb() { return o.needs && g.has(o.needs) ? '나사 풀기' : '열기'; }, act: () => { if (o.needs && !g.has(o.needs)) { k.sound('lock', { cut: 2, gain: .4, at: [0, o.h, 0] }); return g.say('덮개가 나사로 단단히 막혀 있다. 드라이버가 있어야 한다.'); } k.set('open', 1); if (o.needs) k.sound('ratchet', { from: [4], gain: .4, rate: 1.5, at: [0, o.h, 0] }); k.sound('squeak', { from: [2, 3], gain: .45, delay: o.needs ? .9 : 0, at: [0, o.h, 0] }); if (o.noise) k.sound('ratchet', { from: [0, 1], gain: .7, rate: .7, delay: .8, ref: 8, at: [6, 1, 8] }); g.noise(o.noise ? 26 : 9); } }); k.restore = () => { t = k.s.open ? 1 : 0; p.rotation.y = -t * 2; }; k.tick(dt => { if (k.s.open && t < 1) { t = min(1, t + dt * (o.needs && t === 0 ? .8 : 1.3)); p.rotation.y = -t * 2; } });
  },
  lever(o, k, g) {
    const p = k.pivot(0, .92, 0); k.block(.7, .95, .5); k.mk(L => { L.box(0, 0, 0, .7, .92, .5, 0x4c5054, PAINT).box(0, .92, 0, .74, .04, .54, 0x6a4048, PAINT).box(0, .97, 0, .06, .03, .34, 0x17181a, PAINT); for (let i = 0; i < 3; i++) L.ball(-.24, .97, -.14 + i * .14, .024, [0x8a2a22, 0xa8842a, 0x2a6a3a][i], { ...GLASS, seg: 8 }); }); k.mk(L => L.limb([0, 0, 0], [0, .42, 0], .016, .016, 0x9a9c9c, PAINT).ball(0, .44, 0, .045, 0x8a2a22, PAINT), p); let goal = k.s.on ? -.6 : .6; p.rotation.x = goal;
    k.spot(o.id, [0, 1.15, 0], .4, { name: o.name, verb: '당기기', act: () => { k.set('on', k.s.on ? 0 : 1); goal = k.s.on ? -.6 : .6; k.sound('ratchet', { from: [4], gain: .5, rate: 1.1 }); k.sound('switch', { cut: 2, gain: .7, delay: .35 }); g.noise(16); g.emit('ride', o.ride, !!k.s.on); if (o.doc) setTimeout(() => g.read(o.doc), 900); } }); k.restore = () => { goal = k.s.on ? -.6 : .6; if (k.s.on && o.ride === 'stage') g.emit('ride', o.ride, true, true); }; k.tick(dt => { p.rotation.x += (goal - p.rotation.x) * min(1, dt * 6); });
  },

  chairs(o, k, g) {
    const col = [0x8a742c, 0x3c5068, 0x66403a, 0x4c6044, 0x564a6c, 0x744a4c], dolls = []; k.mk(L => { for (let i = 0; i < 12; i++) { const x = -11 + i * 2; for (const [a, b] of [[-.16, -.16], [.16, -.16], [-.16, .16], [.16, .16]]) L.limb([x + a, 0, b], [x + a, .28, b], .016, .016, 0x6a5038, WOOD); L.box(x, .28, 0, .4, .035, .38, 0x7a4a50, WOOD).box(x, .315, -.18, .38, .34, .025, 0x7a4a50, WOOD).box(x, .5, -.163, .12, .1, .004, 0xb8ac8c, { mat: 'fabric' }); } });
    for (let i = 0; i < 11; i++) { const p = k.pivot(-11 + i * 2, .27, .02); p.add(shape(g.mats, (L, s) => P.doll(s, 0, -.12, 0, 0, .58, col[i % 6]))); dolls.push(p); } for (let i = 0; i < 12; i++) k.block(.4, .9, .4, -11 + i * 2, 0); k.spot(o.id, [11, .4, .05], 1.1, { name: o.name, verb: '조사하기', reach: 3.2, act: () => { g.read(o.doc); g.emit('chairs'); } }); for (const x of [-9, -5, -1, 3, 7]) k.spot(o.id + x, [x, .5, .05], .8, { name: '의자에 앉은 인형', verb: '조사하기', act: () => g.say(`비옷 주머니에 이름표가 있다. ${Math.round((x + 11) / 2) + 1}번.`) });
    k.tick(() => { if (!g.flag('dolls')) return; const b = g.player.body, v = g.eye; dolls.forEach(p => { const w = k.at(p.position.x, .8, 0); if (facing(v, w.x, w.z, 1) && hypot(w.x - b.x, w.z - b.z) < 28) return; const a = Math.atan2(b.x - w.x, b.z - w.z) - k.root.rotation.y; p.rotation.y = a; }); });
  },
  musicbox(o, k, g) {
    k.mk(L => { for (const e of [-1, 1]) for (const z of [-.2, .2]) L.limb([e * .3, 0, z], [e * .3, .72, z], .025, .03, 0x5b4838, WOOD); L.box(0, .72, 0, .8, .04, .6, 0x5b4838, WOOD).box(0, .76, 0, .34, .16, .26, 0x6a2a3a, { mat: 'siding' }); }); k.block(.8, .76, .6); const lid = k.pivot(0, .92, -.13), crank = k.pivot(.18, .84, 0); k.mk(L => L.box(0, 0, .13, .36, .03, .28, 0x6a2a3a, { mat: 'siding' }), lid); k.mk(L => L.limb([0, 0, 0], [.04, 0, 0], .008, .008, 0xa89048, PAINT).limb([.04, 0, 0], [.04, .07, 0], .007, .007, 0xa89048, PAINT).ball(.055, .075, 0, .014, 0x2a1c14, WOOD), crank); const dancer = k.pivot(0, .93, 0); k.mk((L, s) => P.doll(s, 0, 0, 0, 0, .14, 0x8a8478), dancer); let t = 0; const lift = () => { const v = k.s.open ? 1 : 0; lid.rotation.x = -v * 1.7; dancer.visible = !!v; }; lift();
    k.item(o.item, 'took', [.09, .93, .06], k.root, { on: () => !!k.s.open && t < 7.4 }); k.spot(o.id, [0, .88, 0], .32, { name: o.name, verb: '태엽 감기', act: () => { if (!k.s.open && g.exhibit?.locked) { k.sound('ratchet', { from: [4], gain: .3, rate: 1.2 }); return g.say(`태엽이 걸린다. 뚜껑의 빈칸 세 개에 번호를 맞춰야 한다. 남은 번호는 ${g.exhibit.left}개. 전시대의 명찰을 살펴보자.`, 5); } t = 9; k.sound('ratchet', { from: [4], gain: .35, rate: 1.7, at: [0, .9, 0] }); g.sound.places.box.play?.({ ...k.at(0, 1, 0), notes: 16, gain: .5, ref: 2.5, tone: 5200, send: .9, low: 0 }); g.noise(11); if (!k.s.open) { k.set('open', 1); g.say('뚜껑이 저절로 열린다. 안쪽 벨벳 위에 무언가 반짝인다.'); } } }); k.restore = lift; k.tick(dt => { if (t > 0) { t -= dt; crank.rotation.x += dt * 5; dancer.rotation.y += dt * 1.6; } const v = k.s.open ? -1.7 : 0; lid.rotation.x += (v - lid.rotation.x) * min(1, dt * 2); dancer.visible = lid.rotation.x < -.5; });
  },
  projector(o, k, g) {
    const head = k.pivot(0, 1.2, 0); k.block(1.3, 1.2, 1.3); k.mk(L => { L.lathe(0, 0, 0, [[.75, 0], [.75, .1], [.5, .16], [.3, .3], [.22, 1]], 0x4a4e64, { ...PAINT, seg: 20 }).box(0, .9, .34, .6, .06, .3, 0x5a5e74, PAINT); }); k.mk(L => { L.ball(0, .3, 0, .42, 0x2c3044, { ...PAINT, seg: 22 }); for (let i = 0; i < 22; i++) { const a = i * 2.4, y = 1 - i / 21 * 2, r = Math.sqrt(1 - y * y); L.ball(cos(a) * r * .41, .3 + y * .41, sin(a) * r * .41, .035, 0x9aa8c8, { ...GLASS, seg: 7 }); } L.torus(0, .3, 0, .5, .03, 0xa08a50, { axis: 'y', ...PAINT, seg: 30 }); }, head); k.head = head; g.projector = k;
    k.spot(o.id, [0, 1.1, .3], .6, { name: o.name, on: () => !g.flag('ended'), verb: '작동하기', reach: 2.8, act: () => g.finale() });
  },
};

Object.assign(MAKE, EXTRA, GATE_MAKE, PLAZA_MAKE);
export class Objects {
  constructor(game) {
    this.g = game; this.kits = new Map(); const ticks = this.ticks = [], g = game;
    for (const o of OBJECTS) {
      const k = new Kit(g, o); k.tick = fn => ticks.push([k, fn]);
      k.loops = []; k.loop = (name, q) => { const p = k.at(0, q.y ?? 0, 0), l = g.loop(name, { bus: 'machine', x: p.x, y: p.y, z: p.z, solid: true, send: .4, ...q }); k.loops.push(l); return l; };
      k.haunt = () => g.haunts.push(k);
      k.hideSpot = (doors, metal) => { // 문이 달린 숨을 곳
        let t = 0, goal = 0; k.swing = (v, quick) => { goal = v; if (quick) t = v; }; k.metal = metal; k.front = o.type === 'toilet' ? 1.1 : .85; k.spot(o.id, [0, 1.1, .3], .55, { name: o.type === 'toilet' ? '간이 화장실' : metal ? '철제 캐비닛' : '옷장', verb: '숨기', act: () => g.hide(k) }); g.hides.push(k);
        k.tick(dt => { if (t !== goal) { t = abs(goal - t) < dt * 3 ? goal : t + Math.sign(goal - t) * dt * 3; for (const [p, e] of doors) p.rotation.y = e * t * 1.5; } });
      };
      MAKE[o.type](o, k, g); this.kits.set(o.id, k);
    }
  }
  get(id) { return this.kits.get(id); }
  update(dt, p) { for (const [k, fn] of this.ticks) { const r = k.root.position; if (hypot(r.x - p.x, r.z - p.z) < 60) fn(dt); } }
  // 아직 얻지 못한 물건과 단서가 있는 곳
  leads() { const out = []; for (const k of this.kits.values()) { const o = k.o, s = k.s, g = this.g, left = (o.item && !s.took && ITEMS[o.item].kind !== 'part') || (o.doc && DOCS[o.doc] && !['board', 'poster', 'cctv'].includes(o.doc) && !g.state.docs.includes(o.doc)) || o.drawers?.some((d, i) => (d.item && !s['i' + i] && ITEMS[d.item].kind !== 'part') || (d.doc && !g.state.docs.includes(d.doc))); if (left) out.push({ x: o.at[0], z: o.at[1], under: o.id.startsWith('un_') }); } return out; }
  restore() { for (const k of this.kits.values()) { k.restore?.(); k.pose?.(); } }
}
