// 래빗 사건의 물건들: CD, 구동 벨트, 음악 재생 장치, 특수 제어판, CD 보관함, 접점 팔. 모양과 움직임만 맡고, 무엇을 할 수 있는지는 waltz.js가 정한다
//   조작하는 사람은 물건의 앞(+z)에 선다. 표시창과 상자는 모두 허리 높이 아래라 회전목마와 래빗을 가리지 않는다
import { plate, shape } from './shape.js';

const { PI, sin, cos, min, max, abs, round } = Math, TAU = PI * 2, PAINT = { mat: 'paint' }, RUST = { mat: 'rust' }, WOOD = { mat: 'wood' }, GLASS = { mat: 'glass' }, RUB = { mat: 'fabric' };
const disc = (L, y = .006, r = .06) => L.limb([0, y - .0012, 0], [0, y + .0012, 0], r, r, 0xc8ccd8, { mat: 'glass', seg: 28 }).limb([0, y - .0005, 0], [0, y + .0022, 0], r * .62, r * .62, 0xb8505e, { ...PAINT, seg: 24 }).limb([0, y, 0], [0, y + .003, 0], r * .17, r * .17, 0x14100e, { ...PAINT, seg: 12 });
export const WALTZ_ITEM = {
  ca_belt: L => { for (const [x, k] of [[0, 1], [.03, .8]]) L.torus(x, .014 + (1 - k) * .05, 0, .095 * k, .009, 0x1a1614, { axis: 'y', seg: 26, ring: 6, mat: 'fabric' }); L.box(.1, .012, .02, .05, .002, .03, 0xb8ac8c, RUB); },
  ca_cd: L => { L.box(0, 0, 0, .15, .012, .135, 0x2a2c34, GLASS).box(0, .012, 0, .13, .001, .118, 0xd8c8a4, RUB); disc(L, .016, .052); },
};
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, FONT = z => `${z}px "Do Hyeon", sans-serif`;
const label = (w, h, W, H, fn) => { const c = canvas(W, H), q = c.getContext('2d'); fn(q); return plate(c, w, h); };

// ── 음악 재생 장치 ── tray 0~1 열림, spin 음반이 도는 각도, belt 벨트가 걸려 있는지, disc 'none' | 'tray'
export function player(k) {
  const g = k.g; k.block(1.0, 1.0, .6);
  k.mk(L => {
    L.box(0, 0, 0, 1.0, .06, .6, 0x2c2422, PAINT).box(0, .06, -.02, .94, .84, .52, 0x6a2a34, WOOD).box(0, .9, 0, 1.0, .04, .6, 0xa8884a, PAINT); for (const e of [-1, 1]) L.box(e * .46, .06, .23, .05, .84, .05, 0xa8884a, PAINT).ball(e * .46, .96, .25, .035, 0xc8a04c, PAINT);
    L.box(0, .12, .243, .46, .34, .006, 0x0d0c0c, PAINT); for (const e of [-1, 1]) { L.box(e * .235, .1, .247, .02, .38, .012, 0xa8884a, PAINT).box(0, e < 0 ? .1 : .46, .247, .48, .02, .012, 0xa8884a, PAINT); for (let i = 0; i < 5; i++) L.box(e * .345, .14 + i * .075, .243, .15, .03, .01, 0x15110f, PAINT); } // 벨트가 보이는 창과 소리 구멍
    L.box(0, .575, .243, .34, .1, .01, 0x1a1c1e, PAINT).box(0, .6, .245, .2, .03, .01, 0x050505, PAINT).box(0, .7, .238, .84, .14, .008, 0xb8a47c, PAINT);
  });
  const name = label(.8, .13, 800, 130, q => { q.fillStyle = '#b8a47c'; q.fillRect(0, 0, 800, 130); q.fillStyle = '#4a1c24'; q.font = FONT(64); q.textAlign = 'center'; q.fillText('래빗과 회전목마 · 음악', 400, 88); }); name.position.set(0, .77, .247); k.root.add(name);
  const tray = k.pivot(0, .605, .03), plat = k.pivot(0, .012, .1, tray); k.mk(L => L.box(0, 0, .1, .19, .012, .2, 0x2a2c30, PAINT).torus(0, .013, .1, .066, .003, 0x5a5c60, { axis: 'y', seg: 24, ring: 5, ...PAINT }).box(0, -.012, .205, .2, .032, .012, 0x3a3c40, PAINT), tray); k.mk(L => disc(L), plat);
  const wheels = [-.13, .13].map((x, i) => { const p = k.pivot(x, .29, .235), r = i ? .055 : .085; k.mk(L => { L.limb([0, 0, 0], [0, 0, .014], r, r, 0x8a8c90, { ...RUST, seg: 20 }).limb([0, 0, .014], [0, 0, .02], .012, .012, 0xc8c8c4, PAINT); for (let j = 0; j < 3; j++) { const a = j * TAU / 3; L.ball(cos(a) * r * .6, sin(a) * r * .6, .013, .011, 0x1a1a1c, { ...PAINT, seg: 8 }); } }, p); return p; });
  const belt = k.pivot(0, .29, .243); k.mk(L => { for (const e of [-1, 1]) L.limb([-.13, e * .088, 0], [.13, e * .058, 0], .007, .007, 0x17120f, RUB); for (const [x, r, s] of [[-.13, .088, -1], [.13, .058, 1]]) for (let i = 0; i < 6; i++) { const A = -PI / 2 + i * PI / 6, B = A + PI / 6; L.limb([x + s * cos(A) * r, sin(A) * r, 0], [x + s * cos(B) * r, sin(B) * r, 0], .007, .007, 0x17120f, RUB); } }, belt);
  const c = canvas(400, 160), pen = c.getContext('2d'), desk = k.pivot(-.2, .945, .04); desk.rotation.x = -PI / 2 + .42; const face = plate(c, .44, .176, { lit: .85 }); face.position.z = .012; desk.add(face); k.mk(L => L.box(0, -.1, -.01, .48, .2, .02, 0x1c1e20, PAINT), desk);
  const btn = [.14, .3].map((x, i) => { const p = k.pivot(x, .945, .12); k.mk(L => L.lathe(0, 0, 0, [[.045, 0], [.045, .018], [.036, .026], [0, .028]], i ? 0x8a3a30 : 0x3c8a4c, { mat: 'ceramic', seg: 16 }), p); return p; });
  const D = { tray: 0, spin: 0, wheels, belt, plat, set(open, has, fitted, w) { tray.position.z = .03 + .2 * open; plat.visible = has; belt.visible = fitted; if (w) { D.spin += w; plat.rotation.y = D.spin; wheels[0].rotation.z = -D.spin * .3; wheels[1].rotation.z = -D.spin * .46; } }, press(i) { btn[i].position.y = .93; g.after(.16, () => { btn[i].position.y = .945; }); },
    draw(a, b, color, bar) { const x = pen; x.fillStyle = '#0c1210'; x.fillRect(0, 0, 400, 160); x.textAlign = 'center'; x.fillStyle = color; x.font = FONT(a.length > 9 ? 40 : 50); x.fillText(a, 200, 66); x.fillStyle = '#b8b49c'; x.font = FONT(b.length > 15 ? 25 : 30); x.fillText(b, 200, 112); if (bar !== undefined) { x.fillStyle = '#26302a'; x.fillRect(24, 134, 352, 10); x.fillStyle = color; x.fillRect(24, 134, 352 * bar, 10); } face.userData.tex.needsUpdate = true; } }; return D;
}

// ── 특수 제어판 ── 차단기 셋(판 위의 순서는 접점, 조명, 회전), 전압 손잡이, 방전 단추, 누워 있는 표시창
export const BREAKS = [['접점', 2], ['조명', 0], ['회전', 1]]; // [이름, 올려야 하는 순서]
export function panel(k) {
  const g = k.g; k.block(1.5, .9, .62); k.mk(L => { L.box(0, 0, 0, 1.44, .05, .6, 0x26282a, PAINT).box(0, .05, -.02, 1.36, .62, .5, 0x4a5a58, PAINT).box(0, .67, -.1, 1.44, .1, .42, 0x4a5a58, PAINT); for (const e of [-1, 1]) L.box(e * .69, .05, .2, .05, .62, .06, 0x8a7a40, PAINT); for (let i = 0; i < 9; i++) L.box(-.56 + i * .14, .3, .232, .07, .1, .004, i % 2 ? 0x1a1a1a : 0xc8a030, PAINT); L.box(.0, .12, .232, .5, .13, .006, 0x20262a, PAINT); });
  const P = k.pivot(0, .77, .06); P.rotation.x = .42; k.mk(L => L.box(0, -.06, 0, 1.44, .06, .5, 0x5a6664, PAINT), P);
  const lab = label(1.4, .46, 1400, 460, q => { q.fillStyle = '#56625f'; q.fillRect(0, 0, 1400, 460); q.strokeStyle = '#c8b070'; q.lineWidth = 5; q.strokeRect(10, 10, 1380, 440); q.strokeRect(40, 40, 570, 380); q.textAlign = 'center'; q.fillStyle = '#e8e0c4'; q.font = FONT(44); BREAKS.forEach(([t], i) => q.fillText(t, 135 + i * 190, 402)); q.fillText('전압', 830, 402); q.fillStyle = '#ffb090'; q.fillText('방전', 1190, 402); }); lab.rotation.x = -PI / 2; lab.position.y = .003; P.add(lab);
  const X = p => -.7 + p / 1000, arm = (x, c, L1 = .12) => { const p = k.pivot(x, .0, .02, P); k.mk(L => L.limb([0, 0, 0], [0, L1, 0], .012, .012, 0xb8b8b4, PAINT).box(0, L1, 0, .075, .035, .035, c, { mat: 'ceramic' }), p); k.mk(L => L.box(x, .002, .02, .06, .008, .2, 0x121416, PAINT), P); return p; };
  const br = BREAKS.map((_, i) => arm(X(135 + i * 190), [0xb83a30, 0x3a68b0, 0xc8a030][i])), lamps = BREAKS.map((_, i) => g.carousel.lamp(k, X(135 + i * 190), .02, -.15, .018, P)), crank = k.pivot(X(830), .02, .0, P); k.mk(L => { L.limb([0, 0, 0], [0, .03, 0], .075, .07, 0x2a2c30, { ...PAINT, seg: 20 }).box(0, .03, -.03, .03, .03, .15, 0xc8c4b4, PAINT).ball(0, .075, -.085, .03, 0x7a2a24, { mat: 'ceramic', seg: 12 }); }, crank);
  const red = k.pivot(X(1190), .0, .0, P); k.mk(L => L.lathe(0, 0, 0, [[.07, 0], [.075, .025], [.05, .05], [0, .055]], 0xc02a20, { mat: 'ceramic', seg: 20 }), red); k.mk(L => L.torus(X(1190), .012, 0, .092, .012, 0xc8a030, { axis: 'y', seg: 26, ring: 6, ...PAINT }), P); const ready = g.carousel.lamp(k, X(1190), .02, -.15, .022, P);
  const c = canvas(640, 300), pen = c.getContext('2d'), desk = k.pivot(0, .93, -.2); desk.rotation.x = -.95; const face = plate(c, .96, .45, { lit: .85 }); face.position.set(0, .1, .02); desk.add(face); k.mk(L => L.box(0, -.14, -.02, 1.02, .5, .035, 0x202426, PAINT), desk);
  const at = (x, y, z) => { P.updateMatrix(); const v = P.position.clone().set(x, y, z).applyMatrix4(P.matrix); return [v.x, v.y, v.z]; }, pose = br.map(() => 0);
  return { br, lamps, crank, red, ready, pen, face, spots: { br: BREAKS.map((_, i) => at(X(135 + i * 190), .08, .02)), volt: at(X(830), .05, 0), red: at(X(1190), .05, 0) }, set(on, dt) { br.forEach((p, i) => { pose[i] += (on[i] - pose[i]) * min(1, dt * 14); p.rotation.x = .75 - 1.5 * pose[i]; }); } };
}

// ── 접점 팔 ── 회전판 가장자리에 서 있다가, 방전할 때 판 쪽으로 붙는다. 굵은 전선이 제어판까지 이어진다
export function contact(k, cable) { k.mk(L => { L.box(0, 0, 0, .34, .08, .34, 0x2a2c2e, PAINT).limb([0, .08, 0], [0, .62, 0], .05, .045, 0x5a5c5e, RUST); for (let i = 0; i < 4; i++) L.limb([0, .2 + i * .1, 0], [0, .23 + i * .1, 0], .085, .085, 0xa89c84, { mat: 'ceramic', seg: 14 }); }); const p = k.pivot(0, .62, 0); k.mk(L => { L.limb([0, 0, 0], [0, .06, -.42], .028, .022, 0x8a8c90, PAINT).box(0, .02, -.46, .22, .1, .05, 0xb87a40, RUST).ball(0, 0, 0, .055, 0x8a8c90, PAINT); }, p); k.mk(L => { for (let i = 1; i < cable.length; i++) L.limb(cable[i - 1], cable[i], .032, .032, 0x141416, RUB); }); return p; }

// ── CD 보관함 ── 두 장치가 모두 정상이면 잠금이 풀린다
export function cabinet(k) {
  k.block(.62, 1.16, .46); k.mk(L => { L.box(0, 0, 0, .6, .62, .44, 0x5a3440, WOOD).box(0, .62, -.2, .6, .5, .04, 0x3a2228, WOOD).box(0, 1.12, 0, .64, .04, .48, 0xa8884a, PAINT).box(0, .62, 0, .56, .02, .4, 0x7a2a3a, RUB); for (const e of [-1, 1]) L.box(e * .285, .62, 0, .03, .5, .44, 0x5a3440, WOOD); L.box(0, .64, -.06, .24, .05, .16, 0x3a2228, RUB).box(0, .3, .222, .44, .16, .008, 0xb8a47c, PAINT); });
  const name = label(.42, .14, 420, 140, q => { q.fillStyle = '#b8a47c'; q.fillRect(0, 0, 420, 140); q.fillStyle = '#4a1c24'; q.textAlign = 'center'; q.font = FONT(44); q.fillText('래빗 주제곡 CD', 210, 58); q.font = FONT(24); q.fillText('재생 장치     제어판', 210, 108); }); name.position.set(0, .38, .231); k.root.add(name);
  const door = k.pivot(-.27, .63, .21); k.mk(L => L.box(.18, 0, 0, .012, .48, .012, 0xa8884a, PAINT).box(.36, 0, 0, .012, .48, .012, 0xa8884a, PAINT).box(.27, 0, .004, .54, .03, .02, 0xa8884a, PAINT).box(.27, .45, .004, .54, .03, .02, 0xa8884a, PAINT).box(.015, 0, .004, .03, .48, .02, 0xa8884a, PAINT).box(.525, 0, .004, .03, .48, .02, 0xa8884a, PAINT).ball(.525, .24, .03, .02, 0xc8a04c, PAINT), door);
  return { door, lamps: [-.12, .12].map(x => k.g.carousel.lamp(k, x, .255, .235, .016)) };
}
