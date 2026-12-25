// 정문 구역의 움직이는 것들: 대형 시계, 마스코트 조형물 두 개, 개찰구, 안내 방송, 아이템 7종의 자리, 다시 찾았을 때의 변화, 공포 이벤트 5종
// 건물과 바닥은 world/gate.js, 글은 data/story.js에 있다. 진행은 g.state.grand에 저장한다
// 단계(stage) = 정문을 떠났다가 돌아온 횟수와 이야기 진행. 보고 있는 동안에는 바뀌지 않는다
import * as THREE from 'three';
import { shape, plate } from './shape.js';
import { promo } from './art.js';
import { Kit } from './objects.js';
import { twinPlate } from './zones.js';
import { CLOCK, GZ, LANES, STATUES, ROOM, star3 } from '../world/gate.js';

const { sin, cos, hypot, max, min, abs, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), ease = t => t * t * (3 - 2 * t);
const PAINT = { mat: 'paint' }, CLOTH = { mat: 'fabric' }, RUST = { mat: 'rust' }, CER = { mat: 'ceramic' };
// 조절하는 곳. 시각은 분 단위
export const GRAND = {
  gala: [9 * 60 + 12, 9 * 60 + 17],                     // 정상일 때 시계가 오가는 시각 (휴대폰의 시각과 맞지 않는다)
  stuck: [9 * 60 + 17, 9 * 60 + 17, 9 * 60 + 18, 10 * 60 + 5, 12 * 60],   // 폐허에서 단계마다 멈춰 있는 시각
  secret: 10 * 60 + 40,                                 // 옛 사진 속 시각. 정비실에서 맞추면 숨은 칸이 열린다
  open: [1.4, .35, 0, .9, 0, 0, 1.15, 0, -1.2, 0, .6],  // 폐허에서 개찰구 날개가 열린 각도. 0은 닫힌 채 멈춘 것
  pa: [70, 130], still: 6,                              // 방송 간격(초), 멈춰 서서 시계 소리가 들리기까지(초)
};
// 폐허의 방송. 지금 할 일(GOALS의 순서)에 맞는 옛 안내 방송이 나온다
const HINTS = ['잃어버린 물건은 정문 동쪽 안내센터 보관함에서 찾아 가시기 바랍니다.', '입장권 문의는 서쪽 매표소에서 도와 드립니다. 직원이 자리를 비웠을 때에도… 도와 드립니다.', '별님이와의 만남은 중앙 광장 서쪽 분장실 앞에서 진행합니다. 사물함에는 손대지 말아 주세요.', '직원 여러분은 남동쪽 관리동으로 모여 주시기 바랍니다. 21시 50분까지입니다.', '인형의 집은 오늘 문을 닫았습니다. 안에 계신 분은 의자에 앉아 기다려 주세요.', '정전으로 유령 열차, 귀신의 집, 장난감 공장의 운행을 멈춥니다. 퓨즈를 점검 중입니다.', '회전목마를 다시 운행합니다. 배전함 앞에서 물러서 주세요.', '회전목마 기둥에 기대지 마세요. 안에 든 것을 꺼내지 마세요.', '별빛성은 열쇠를 가진 직원만 들어갈 수 있습니다. 열쇠는 장난감 공장에 있습니다.', '중앙 광장에서 래빗이 손님을 기다리고 있습니다. 처음부터 기다리고 있었습니다.', '별빛관 견학은 별빛성 계단에서 출발합니다. 한 자리가 남아 있습니다.', '별빛관의 불을 켜 주세요.'];

// ── 물체 (OBJECTS의 정문 구역 줄. objects.js의 MAKE에 더해진다) ──
const gala = (g, v) => { g.spots.at(-1).gala = v; return g.spots.at(-1); };
// 정상일 때 새것처럼 보이는 모형 (world/gate.js의 neat와 같다)
const tidy = k => { const mk = k.mk; k.mk = (fn, p, o) => mk.call(k, (L, s) => { s.neat = true; fn(L, s); }, p, o); };
export const GATE_MAKE = {
  // 정상에서도 폐허에서도 집을 수 있는 물건
  keep(o, k, g) { k.item(o.item, 'took', [0, .005, 0], k.root, { yaw: .3 }); gala(g, 2); },
  // 분실물 보관함의 한 칸. 문틈으로 손전등 불빛이 샌다
  lostbox(o, k, g) {
    tidy(k); const d = k.pivot(-.39, 0, .345); k.mk(L => { L.box(.38, .02, 0, .74, .6, .03, 0x9a7a8c, PAINT).box(.64, .28, .02, .03, .1, .03, 0xb08a3c, PAINT).box(.34, .4, .017, .26, .1, .004, 0xd8ccb0, CLOTH); }, d); let t = k.s.open ? 1 : 0; const pose = () => { d.rotation.y = -.13 - t * 1.9; }; pose();
    k.item(o.item, 'took', [0, .03, .1], k.root, { on: () => t > .6, yaw: 2.4 }); if (!k.s.took) g.light(o.id, { ...k.at(.2, .3, .9), color: 0xffe0a8, power: .9 }); const e = g.spots.at(-1), act = e.act; e.act = () => { g.unlight(o.id); act(); };
    k.spot(o.id, [0, .3, .36], .42, { name: '분실물 보관함', get verb() { return k.s.open ? '닫기' : '열기'; }, on: () => !(k.s.open && !k.s.took && t > .6), act: () => { k.set('open', k.s.open ? 0 : 1); k.sound('squeak', { from: [0, 3, 8], gain: .4, rate: 1.3, at: [0, .3, .3] }); k.sound(k.s.open ? 'lock' : 'door_shut', { cut: k.s.open ? 0 : 3, gain: .45, rate: 1.3, at: [0, .3, .3] }); g.noise(6); } });
    k.tick(dt => { const q = k.s.open ? 1 : 0; if (t !== q) { t = abs(q - t) < dt * 2.4 ? q : t + Math.sign(q - t) * dt * 2.4; pose(); } });
  },
  // 서류함 서랍
  files(o, k, g) {
    tidy(k); const p = k.pivot(0, .44, .27), c = 0x77807a; k.mk(L => { L.box(0, 0, 0, 1.13, .39, .03, c, PAINT).box(0, .18, .025, .24, .04, .03, 0xa89a6a, PAINT).box(0, .02, -.26, 1.05, .02, .5, 0x5c6460, PAINT); for (const e of [-1, 1]) L.box(e * .52, .02, -.26, .02, .28, .5, 0x5c6460, PAINT); for (let i = 0; i < 9; i++) L.box(-.42 + i * .1, .04, -.3, .015, .3, .38, [0xb8a888, 0x9aa88c, 0xa88c8c][i % 3], CLOTH); }, p); let t = k.s.open ? 1 : 0; const pose = () => { p.position.z = .27 + t * .42; }; pose();
    k.item(o.item, 'took', [0, .36, -.12], p, { on: () => t > .7, yaw: .2 }); k.spot(o.id, [0, .62, .3], .45, { name: '서류함', get verb() { return k.s.open ? '닫기' : '열기'; }, on: () => !(k.s.open && !k.s.took && t > .7), act: () => { k.set('open', k.s.open ? 0 : 1); k.sound('drawer', { from: k.s.open ? [2] : [0, 1], gain: .5, rate: .85 }); g.noise(5); if (k.s.open && !k.s.seen) { k.set('seen', 1); g.say('1997년 10월 칸만 비어 있다. 맨 뒤에 사진 한 장이 끼워져 있다.', 4.5); } } });
    k.tick(dt => { const q = k.s.open ? 1 : 0; if (t !== q) { t = abs(q - t) < dt * 2.2 ? q : t + Math.sign(q - t) * dt * 2.2; pose(); } });
  },
  // 직원 기록함: 명찰을 대야 열린다
  records(o, k, g) {
    tidy(k); k.block(1.1, 1.5, .5); const d = k.pivot(-.5, .1, .25); k.mk(L => { L.box(0, 0, 0, 1.1, 1.5, .02, 0x4a5a64, PAINT).box(0, 0, -.24, 1.1, 1.5, .02, 0x4a5a64, PAINT).box(0, 1.48, 0, 1.16, .05, .54, 0x3a4650, PAINT).box(0, 0, 0, 1.1, .1, .5, 0x3a4650, PAINT); for (const e of [-1, 1]) L.box(e * .54, 0, 0, .03, 1.5, .5, 0x4a5a64, PAINT); for (let i = 0; i < 6; i++) L.box(-.36 + i * .1, .72, -.05, .07, .32, .26, [0x6a3a34, 0x3a4c6a, 0x5a6a44][i % 3], CLOTH); L.box(0, .68, 0, 1.04, .03, .44, 0x5c6a74, PAINT).box(.78, 1, .1, .22, .3, .08, 0x22262a, PAINT).box(.78, 1.1, .145, .12, .02, .01, 0x0a0a0a, PAINT); }); const lamp = k.mk(L => L.box(.78, 1.22, .142, .05, .03, .01, 0xff5a3a, { glow: true }));
    k.mk(L => L.box(.5, 0, 0, .98, 1.34, .03, 0x5c6e7a, PAINT).box(.5, .9, .02, .5, .16, .006, 0xc8bca0, CLOTH).box(.9, .6, .03, .03, .16, .04, 0xa0a2a2, PAINT), d); let t = k.s.open ? 1 : 0; const pose = () => { d.rotation.y = -t * 1.85; lamp.visible = !k.s.open; }; pose(); k.item(o.item, 'took', [.02, .73, .1], k.root, { on: () => t > .6 });
    k.spot(o.id, [0, .95, .3], .6, { name: '직원 기록함', get verb() { return g.has('badge_park') ? '명찰 대기' : '조사하기'; }, on: () => !k.s.open, act: () => { if (!g.has('badge_park')) { k.sound('lock', { cut: 0, gain: .4 }); return g.say('“직원 명찰을 대세요.” 판독기의 붉은 불은 아직 살아 있다.', 4.5); } k.sound('tick', { gain: .7, rate: 1.6 }); k.sound('lock', { cut: 1, gain: .6, rate: 1.1, delay: .5 }); g.ui.sub('“박은정 님, 출근 확인되었습니다.”', 3); g.after(.7, () => { k.set('open', 1); lamp.visible = false; k.sound('squeak', { from: [3, 8], gain: .4 }); }); g.noise(7); } }); k.tick(dt => { if (k.s.open && t < 1) { t = min(1, t + dt * 1.6); pose(); } });
  },
  // 시계 장치. 시각을 맞추면 옆의 숨은 칸이 열린다
  works(o, k, g) {
    tidy(k); const w = k.pivot(-1.16, 1.25, .2), d = k.pivot(.62, .42, .56); k.mk(L => { L.torus(0, 0, 0, .26, .028, 0x8a3a2c, { axis: 'x', ...PAINT, seg: 24, ring: 7 }).limb([0, 0, 0], [.14, 0, 0], .03, .03, 0x4a4c50, PAINT).limb([0, .26, 0], [-.14, .26, 0], .022, .02, 0x2a1c14, PAINT); for (let i = 0; i < 4; i++) { const a = i * PI / 2; L.limb([0, 0, 0], [0, sin(a) * .26, cos(a) * .26], .014, .014, 0x8a3a2c, PAINT); } }, w); k.mk(L => L.box(.17, 0, 0, .34, .4, .025, 0x6a5a3c, RUST).box(.29, .17, .02, .03, .06, .02, 0xa88c48, PAINT), d); k.mk(L => L.box(.79, .4, .36, .36, .02, .36, 0x3a3634, RUST).box(.79, .82, .36, .36, .02, .36, 0x3a3634, RUST).box(.79, .4, .18, .36, .44, .02, 0x3a3634, RUST));
    let t = k.s.open ? 1 : 0, turn = 0; const pose = () => { d.rotation.y = -t * 1.9; }; pose(); k.item(o.item, 'took', [.79, .43, .4], k.root, { on: () => t > .6 }); const e = k.spot(o.id, [-1.16, 1.25, .2], .5, { name: '시계 맞추는 바퀴', verb: '돌리기', reach: 3, on: () => !k.s.open && !turn, act: () => { if (!g.state.docs.includes('photo_gate')) { k.sound('ratchet', { from: [0, 1], gain: .5, rate: .7 }); w.rotation.x += .5; return g.say('바퀴를 돌리면 탑 위의 바늘이 움직이는 모양이다. 몇 시에 맞춰야 하는지는 모르겠다.', 4.5); }
      turn = 5; for (let i = 0; i < 6; i++) k.sound('ratchet', { from: [i % 4], gain: .6, rate: .7 + i * .03, delay: i * .75, at: [0, 1.4, 0] }); g.noise(16); g.grand?.wind(); g.say('옛 사진 속 시각, 열 시 사십 분.', 3); g.after(5.2, () => { g.shot('chime', { x: 0, y: CLOCK.y, z: GZ, cut: 1, gain: 1, ref: 16, rate: .8, solid: false, send: 1, bus: 'machine' }); }); g.after(7.4, () => { turn = 0; k.set('open', 1); k.sound('lock', { cut: 2, gain: .8, rate: .7, at: [.6, .6, .5] }); g.say('장치 아래쪽에서 무언가 풀리는 소리가 났다. 숨겨진 칸이 열려 있다.', 5); }); } });
    k.tick(dt => { if (turn) w.rotation.x += dt * 5; if (k.s.open && t < 1) { t = min(1, t + dt); pose(); } });
  },
  // 옛 입장 기록이 남아 있는 개찰구
  gatelog(o, k, g) {
    const p = k.pivot(0, 0, 0), light = k.mk(L => L.box(0, .07, .02, .17, .006, .22, 0xffb45a, { glow: true })); light.visible = !!k.s.read; k.item(o.item, 'took', [0, .1, .34], p, { on: () => !!k.s.read }); p.visible = !!k.s.read; const it = g.spots.at(-1); if (!k.s.took) it.follow.visible = true;
    k.spot(o.id, [0, .1, 0], .34, { name: '8번 개찰구', get verb() { return g.has('ticket_old') ? '입장권 넣기' : '조사하기'; }, on: () => !k.s.read, act: () => { if (!g.has('ticket_old')) return g.say('이 개찰구만 표 넣는 곳에 먼지가 없다. 옛날 입장권이 있으면 읽어 볼 수 있을 것 같다.', 5); k.set('read', 1); light.visible = true; k.sound('paper', { gain: .5 }); g.after(.6, () => k.sound('ratchet', { from: [2], gain: .4, rate: 1.7 })); g.ui.sub('(전기가 없는데 기계가 표를 읽는다)', 3); g.after(2.2, () => { p.visible = true; k.sound('tine', { gain: .4, rate: .8 }); g.say('영수증 같은 긴 종이가 밀려 나왔다.', 3.5); }); } });
  },
};

// ── 조형물의 몸. 원점 = 받침 윗면 ──
export const figure = { // [몸통, 머리, 팔]을 따로 만들어 자세를 바꾼다
  rabbit: { head: 1.33, arm: [.33, 1.18], body: L => { L.loft([[0, .12, 0], [0, .4, .02], [0, .8, .02], [0, 1.15, 0], [0, 1.3, 0]], [.32, .44, .42, .28, .16], 0xcfc0a8, { ...PAINT, seg: 20 }).loft([[0, .45, .14], [0, .75, .17], [0, 1.05, .1]], [.26, .3, .16], 0xdccdb4, { ...PAINT, seg: 14 }); for (const e of [-1, 1]) L.ball(e * .22, .1, .12, .2, 0xcfc0a8, { ...PAINT, sz: 1.5, sy: .6, seg: 14 }); L.loft([[-.34, 1.16, .02], [-.44, .84, .14], [-.3, .62, .34]], [.11, .1, .1], 0xcfc0a8, { ...PAINT, seg: 10 }); L.ball(0, .4, -.42, .15, 0xdccdb4, { ...PAINT, seg: 12 }); },
    top: L => { L.ball(0, .3, 0, .42, 0xcfc0a8, { ...PAINT, sy: .92, sz: .92, seg: 26 }).ball(0, .17, .24, .23, 0xdccdb4, { ...PAINT, sy: .66, sz: .7, seg: 18 }).ball(0, .23, .39, .045, 0xd88a98, { ...CER, seg: 10 }); for (const e of [-1, 1]) { L.loft([[e * .15, .62, -.02], [e * .2, .9, -.04], [e * .24, 1.18, -.02], [e * .24, 1.34, .02]], [.09, .12, .1, .03], 0xcfc0a8, { ...PAINT, seg: 12 }).loft([[e * .16, .7, .07], [e * .205, .92, .065], [e * .235, 1.16, .06]], [.03, .065, .03], 0xd88a98, { ...CER, seg: 8 }).ball(e * .155, .37, .345, .07, 0x1c1416, { ...CER, sy: 1.35, sz: .5, seg: 14 }).ball(e * .27, .22, .3, .06, 0xd88a98, { ...CER, sz: .35, seg: 10 }); const m = []; for (let i = 0; i <= 8; i++) { const t = i / 8; m.push([e * (.005 + t * .11), .13 - sin(t * PI) * .04 + t * .02, .4 - t * t * .03]); } L.loft(m, .011, 0x1c1416, { ...CER, seg: 6 }); } for (const e of [-1, 1]) L.ball(e * .11, -.06, .24, .1, 0xb8384c, { ...PAINT, sx: 1.25, sy: .8, sz: .5, seg: 12 }); L.ball(0, -.06, .28, .05, 0x8a2438, { ...CER, seg: 9 }); },
    limb: (L, c = 0xcfc0a8) => L.loft([[0, 0, 0], [.2, -.16, .08], [.38, -.02, .16], [.46, .2, .18]], [.11, .1, .095, .09], c, { ...PAINT, seg: 10 }).ball(.48, .3, .18, .13, 0xdccdb4, { ...PAINT, seg: 12 }) },
  star: { head: 1.33, arm: [.32, 1.16], body: L => { L.loft([[0, .3, 0], [0, .6, .02], [0, .95, .01], [0, 1.2, 0], [0, 1.34, 0]], [.3, .36, .3, .24, .12], 0x3a4680, { ...PAINT, seg: 20 }); for (const e of [-1, 1]) L.loft([[e * .15, .4, 0], [e * .17, .2, .02], [e * .18, .06, .04]], [.15, .13, .12], 0x3a4680, { ...PAINT, seg: 10 }).ball(e * .19, .06, .13, .16, 0xc8a04a, { ...PAINT, sz: 1.5, sy: .55, seg: 12 }); L.loft([[-.32, 1.14, .02], [-.46, .86, .06], [-.44, .58, .16]], [.1, .09, .085], 0x3a4680, { ...PAINT, seg: 10 }).ball(-.44, .5, .18, .11, 0xcdbfa6, { ...PAINT, seg: 10 }); for (let i = 0; i < 3; i++) star3(L, 0, .62 + i * .2, .33 - i * .03, .06, .03, 0xb8923c, PAINT); L.torus(0, 1.27, 0, .2, .055, 0xcdbfa6, { axis: 'y', ...CER, seg: 20, ring: 7 }); },
    top: L => { for (let i = 0; i < 5; i++) { const a = PI / 2 + i * TAU / 5; L.loft([[cos(a) * .1, .42 + sin(a) * .1, 0], [cos(a) * .36, .42 + sin(a) * .36, 0], [cos(a) * .6, .42 + sin(a) * .6, 0]], [.3, .2, .05], 0xb8923c, { ...PAINT, seg: 12 }); } L.ball(0, .42, .04, .36, 0xb8923c, { ...PAINT, sz: .85, seg: 22 }); for (const e of [-1, 1]) L.ball(e * .13, .48, .315, .055, 0x1c1416, { ...CER, sy: 1.4, sz: .5, seg: 12 }).ball(e * .22, .35, .29, .05, 0xd88a78, { ...CER, sz: .35, seg: 9 }); const m = []; for (let i = 0; i <= 10; i++) { const t = i / 10 * 2 - 1; m.push([t * .13, .3 + t * t * .05, .35 - t * t * .03]); } L.loft(m, .013, 0x1c1416, { ...CER, seg: 6 }); },
    limb: L => L.loft([[0, 0, 0], [.2, -.1, .06], [.36, .08, .12], [.42, .3, .14]], [.1, .09, .085, .08], 0x3a4680, { ...PAINT, seg: 10 }).ball(.43, .4, .14, .11, 0xcdbfa6, { ...PAINT, seg: 10 }) },
};
// 단계마다 별님이 조형물이 있는 곳 [x, z, 방향, 고개, 팔, 받침 위인지]. null = 사라짐
const MOVES = [[11, 243, 0, .5, -1.5, 1], null, [20.6, 238.4, 2.4, -.3, -1.6, 0], [6.3, 216.4, 0, 0, -1.7, 0], [2.2, 254.6, PI, 0, 0, 0]];

export class Grand {
  constructor(g) {
    this.g = g; const s = this.s = g.state.grand ??= { stage: 0, back: 0 }; this.time = 0; this.time2 = 0; this.still = 0; this.paIn = rnd(25, 45); this.tickIn = 0; this.min = GRAND.stuck[0]; this.sec = 17; this.phoneIn = rnd(20, 50); this.fresh = g.story ? g.act === 'gala' : false; const S = g.story;
    // 시곗바늘: 앞면과 뒷면이 함께 움직인다
    this.hands = [0, PI].map(yaw => { const root = new THREE.Group(); root.position.set(0, CLOCK.y, yaw ? CLOCK.north : CLOCK.south); root.rotation.y = yaw; const mk = (len, w, c, z) => { const p = new THREE.Group(); p.position.z = z; p.add(shape(g.mats, (L, s) => { s.neat = true; L.beam([0, -len * .18, 0], [0, len * .8, 0], w, c, { ...PAINT, w: .04 }).poly([[-w * 1.3, len * .72, .025], [w * 1.3, len * .72, .025], [0, len, .025]], c, PAINT); }, { shadow: false })); root.add(p); return p; }; const r = CLOCK.r, h = mk(r * .56, .16, 0x20284a, .1), m = mk(r * .82, .11, 0x20284a, .16), c = mk(r * .86, .035, 0xa8323c, .21); root.add(shape(g.mats, L => L.limb([0, 0, 0], [0, 0, .28], .17, .17, 0xb08a3c, { ...PAINT, seg: 14 }))); g.scene.add(root); g.cull(root, 0, CLOCK.y, GZ, 190); return { h, m, c }; });
    // 조형물
    this.fig = {}; for (const id of ['rabbit', 'star']) { const q = STATUES[id], F = figure[id], root = new THREE.Group(), mk = (fn, p = root) => { const m = shape(g.mats, (L, s) => { s.neat = true; fn(L, s); }); p.add(m); return m; }; mk(F.body); const head = new THREE.Group(), arm = new THREE.Group(); head.position.y = F.head; arm.position.set(...F.arm, 0); root.add(head, arm); mk(F.top, head); mk(L => F.limb(L), arm); root.position.set(q.x, 1.05, q.z); root.scale.setScalar(1.12); g.scene.add(root); g.cull(root, q.x, 2, q.z, 150); const col = g.world.add({ type: 'cyl', id: 'play', x: q.x, z: q.z, r: .55, y0: 0, y1: 3.6 }); this.fig[id] = { root, head, arm, col, cull: g.culls.at(-1), look: 0 }; }
    this.marks = new THREE.Group(); this.marks.add(shape(g.mats, L => { for (const e of [-1, 1]) L.ball(e * .2, .005, .1, .19, 0x14110f, { mat: 'glass', sz: 1.5, sy: .02, seg: 16 }); for (let i = 0; i < 3; i++) L.box(.5 + i * .5, .002, 1.25 + i * .5, .1, .004, .5, 0x2a241e, { mat: 'dirt', rot: .7 }); }, { shadow: false })); this.marks.position.set(11, 1.056, 243); g.scene.add(this.marks);
    // 개찰구 날개
    this.lanes = LANES.map((x, i) => { const p = new THREE.Group(); p.position.set(x - 1, .1, 210); p.add(shape(g.mats, (L, s) => { s.neat = true; L.box(.98, .3, 0, 1.9, .55, .05, 0x9ab4c8, { mat: 'glass' }).box(.98, .84, 0, 1.94, .05, .08, 0xb08a3c, PAINT).box(.98, .26, 0, 1.94, .05, .08, 0xb08a3c, PAINT); if (i % 2 === 0) star3(L, .98, .57, .04, .17, .03, 0xb08a3c, PAINT); })); g.scene.add(p); g.cull(p, x, 1, 210, 60); return { p, x, t: 0, goal: 0, wait: 0, tilt: i === 8 ? .16 : i === 3 ? -.1 : 0, col: g.world.add({ type: 'box', id: 'play', x, z: 210, hw: 1, hd: .07, rot: 0, y0: 0, y1: 1.05 }) }; });
    // 아치 아래에 매달린 별 등. 바람에 흔들린다
    this.sway = [[-4.6, 9.3, 2.1], [0, 10.4, 2.8], [4.6, 9.3, 2.1]].map(([x, y, l], i) => { const p = new THREE.Group(); p.position.set(x, y, GZ); p.add(shape(g.mats, (L, s) => { s.neat = true; L.limb([0, 0, 0], [0, -l, 0], .018, .018, 0x3a3634, RUST); star3(L, 0, -l - .32, 0, .42, .16, 0xc09a48, PAINT); L.only('bloom', () => star3(L, 0, -l - .32, 0, .36, .19, 0xffe6a0, { glow: true })); if (i !== 1) L.limb([0, -l - .75, 0], [0, -l - 1.05, 0], .02, .05, 0xc09a48, PAINT); })); g.scene.add(p); g.cull(p, x, y, GZ, 90); return p; });
    this.pose(); this.setLanes(true); if (!S) return;
    this.spots(); this.sounds(); this.curtain();
  }

  // 단계. 이야기 진행이 정문까지 번져 온다
  get want() { const g = this.g; return min(4, (g.zones?.s.gate ?? 0) + (g.flag('powered') ? 1 : 0) + (g.flag('plaza') ? 1 : 0)); }
  get near() { const p = this.g.player.body; return p.y > -4 && p.z > 196 && abs(p.x) < 62; }
  get star() { return this.fresh ? [11, 243, 0, 0, 0, 1] : MOVES[this.s.stage]; }
  // 폐허로 바뀐 순간
  fall() { this.fresh = false; this.pose(); this.setLanes(true); this.torn(); this.g.objects.get('tw_chair')?.pose(); }
  pose() {
    const m = this.star, F = this.fig.star, R = this.fig.rabbit; F.root.userData.off = !m; F.root.visible = !!m; F.col.enabled = !!m; this.marks.visible = !this.fresh && this.s.stage > 0; if (m) { const y = m[5] ? 1.05 : .11; F.root.position.set(m[0], y, m[1]); F.root.rotation.y = m[2]; F.head.rotation.y = m[3]; F.arm.rotation.z = m[4]; Object.assign(F.col, { x: m[0], z: m[1] }); Object.assign(F.cull, { x: m[0], z: m[1] }); }
    R.root.rotation.z = this.fresh ? 0 : .035; R.arm.rotation.z = 0; if (!this.fresh) { R.head.rotation.y = this.s.stage > 2 ? PI * .93 : 0; } this.g.nav?.clear();
  }
  setLanes(now) { this.lanes.forEach((l, i) => { l.goal = this.fresh || !this.g.story && this.g.veil.on ? 0 : GRAND.open[i]; if (now) l.t = l.goal; this.lane(l); }); this.g.nav?.clear(); }
  lane(l) { l.p.rotation.set(0, l.t, l.tilt * (this.fresh ? 0 : 1), 'YXZ'); l.col.enabled = abs(l.t) < .5; }
  openLane(l) { if (l.goal) return; l.goal = 1.45; l.wait = 2.6; const at = { x: l.x, y: 1, z: 210, ref: 3, solid: false, bus: 'machine' }; this.g.shot('tick', { ...at, gain: .8, rate: 1.9 }); this.g.shot('tick', { ...at, gain: .8, rate: 2.4, delay: .14 }); this.g.shot('ratchet', { ...at, from: [1], gain: .35, rate: 1.5, delay: .25 }); }

  // ── 조사하는 곳 ──
  spots() {
    const g = this.g, me = this, s = this.s, kit = (id, x, z, yaw = 0, y) => new Kit(g, { id, at: [x, z], yaw, ...(y ? { y } : {}) });
    const look = (k, id, p, r, name, text, o = {}) => k.spot(id, p, r, { gala: 2, reach: 3, name, verb: '조사하기', act: () => { const t = text(g.act === 'gala'); if (t) g.say(t, 5); }, ...o });
    const a = kit('gt_rabbit', -11, 243), t = kit('gt_star', 11, 243); look(a, 'gt_rabbit', [0, 1.9, 0], 1.1, '래빗 조형물', f => f ? (s.pet = (s.pet ?? 0) + 1) > 1 ? '아까는 정면을 보고 있었던 것 같은데.' : '반들반들한 도자기 토끼다. 어느 쪽에 서도 눈이 마주친다.' : s.stage > 2 ? '고개가 뒤로 돌아가 있다. 목에는 금 간 자국 하나 없다.' : '칠이 갈라졌지만 웃는 얼굴만은 닦은 것처럼 깨끗하다.', { reach: 3.6 });
    look(t, 'gt_star', [0, 1.6, 0], 1, '별님이 조형물', f => f ? '한 손을 들어 인사하고 있다. 받침에 “함께 사진을 찍어요”라고 적혀 있다.' : s.stage === 0 ? '들고 있던 팔이 내려와 있다. 부러진 자리는 없다.' : '받침 위에 발자국만 두 개 남아 있다. 부서진 조각은 하나도 없다. 걸어서 내려간 것처럼.', { reach: 3.6 });
    const f = kit('gt_moved', 0, 0); const e = look(f, 'gt_moved', [0, 1.2, 0], .9, '별님이 조형물', () => ['', '', '받침에서 스무 걸음쯤 떨어진 곳이다. 안내센터 쪽을 보고 있다.', '개찰구 앞에 줄을 선 손님처럼 서 있다.', '정문 한가운데서 나를 기다리고 있었다. 도자기인데 손이 미지근하다.'][s.stage], { on: () => s.stage > 1 && !me.fresh, reach: 3.4 }); e.follow = this.fig.star.root; e.shift = [0, 1.1, 0];
    // 창구의 직원 (정상, 동쪽)
    const c = kit('gt_clerk', 22, 214.2); c.spot('gt_clerk', [0, 1.5, .1], 1, { gala: 1, reach: 3.4, name: '동쪽 창구', verb: '물어보기', act: () => { const n = s.asked = min(4, (s.asked ?? 0) + 1), v = q => c.sound('voices', { at: [0, 1.5, -.5], gain: .32, rate: .97, length: q, tone: 2100, offset: n }); if (n === 1) { v(2.4); g.ui.sub('“안내 지도는 안내센터에서 무료로 드려요. 정문 바로 옆이에요.”', 4); } else if (n === 2) { v(2); g.ui.sub('“폐장이요? 아홉 시 십칠 분이에요. 딱 맞춰서요.”', 4); } else if (n === 3) { g.ui.sub('(저 말고 다른 손님은 어디 있어요?)', 3); g.after(3.4, () => g.say('대답이 없다. 블라인드 너머의 숨소리도 멎었다.', 4.5)); g.sound.gala && (g.sound.gala.people = .25); g.after(7, () => g.sound.gala && (g.sound.gala.people = 1)); } else g.say('창구 안쪽에서 아무 소리도 나지 않는다.', 3.5); } });
    // 종합 안내도, 접수대, 전화, 방문객 기록, 게시판, CCTV, 구급상자, 방송 장비
    const m = kit('gi_map', 16.8, 251.4, PI / 2); look(m, 'gi_map', [0, 1.5, .1], 1.3, '종합 안내도', f => f ? '북서쪽 끝에 “달빛 유치원”이 그려져 있다. 초대장의 안내에는 없던 곳이다.' : '물에 불어 반쯤 벗겨졌다. 북서쪽 끝, 아무것도 없어야 할 자리만 색이 선명하다.'); g.spots.at(-1).act = (q => () => { q(); if (!s.map) { s.map = 1; g.dirty(); } })(g.spots.at(-1).act);
    const i = kit('gi_misc', 26, 252); this.info = i; tidy(i); const put = (id, p, r, name, tx, o) => look(i, id, p, r, name, tx, o);
    i.mk(L => { L.box(-2.2, 1, 1.35, .34, .05, .26, 0x2a3a5a, CLOTH).box(-2.2, 1.05, 1.35, .3, .004, .23, 0xe0d8c4, CLOTH).loft([[-6.1, 1.02, 2.3], [-6.1, 1.09, 2.36], [-6.1, 1.04, 2.44]], [.08, .1, .06], 0x8a3a3a, { ...CER, seg: 10 }).limb([-6.26, 1.13, 2.36], [-5.94, 1.13, 2.36], .025, .025, 0x8a3a3a, CER); L.box(6.4, .79, 4.75, .9, .5, .5, 0x3a4046, PAINT).box(6.4, .84, 4.49, .8, .36, .02, 0x22262a, PAINT); for (let q = 0; q < 6; q++) L.limb([6.1 + q * .12, 1.05, 4.48], [6.1 + q * .12, 1.05, 4.45], .025, .022, 0xa8a49a, PAINT); L.limb([7.3, .79, 4.6], [7.3, .82, 4.6], .08, .08, 0x22262a, PAINT).loft([[7.3, .82, 4.6], [7.3, 1.1, 4.62], [7.22, 1.22, 4.5]], .012, 0x8a8c8c, PAINT).ball(7.2, 1.23, 4.47, .035, 0x1c1e20, PAINT); L.only('ruin', () => { L.box(4.1, 1.45, 5.35, .24, .34, .004, 0xd8ccac, CLOTH).box(5.2, 1.5, 5.35, .24, .34, .004, 0xc8b898, CLOTH).box(5.6, 1.9, 5.35, .24, .34, .004, 0xd0c4a4, CLOTH).box(-.6, .004, 3.1, .1, .008, .06, 0xb8b0a0, PAINT); }); });
    put('gi_visit', [-2.2, 1.05, 1.35], .32, '방문객 문의 기록', f => { if (f) return '오늘 자 문의는 한 줄뿐이다. “제 사진 보셨어요?” 이름 칸은 비어 있다.'; g.read('visit_log'); }); put('gi_phone', [-6.1, 1.08, 2.36], .3, '안내 전화', f => { i.sound(f ? 'lock' : 'voices', f ? { at: [-6.1, 1, 2.3], cut: 0, gain: .4 } : { at: [-6.1, 1, 2.3], gain: .2, rate: .5, length: 2, tone: 900 }); return f ? '연결음이 울린다. 건너편 매표소에서 똑같은 박자로 벨이 울리고 있다.' : '선이 뽑혀 있다. 그런데도 수화기 너머에서 누가 숫자를 세고 있다.'; });
    put('gi_board', [4.6, 2, 5.3], .9, '직원 게시판', f => { if (f) return '이번 주 근무표다. 25일 칸에만 이름이 하나도 없다.'; g.read('missing_board'); }, { reach: 3.2 }); put('gi_cctv', [1.4, 2.7, 5], .8, 'CCTV 화면', f => f ? '네 화면 모두 텅 빈 광장이다. 내가 서 있어야 할 화면에도 아무도 없다.' : '모두 꺼져 있다. 세 번째 화면의 금은 안쪽에서 난 것이다.', { reach: 3.6 }); put('gi_aid', [9.3, 1.7, 3.2], .4, '구급상자', f => f ? '반창고와 소독약이 새것으로 채워져 있다. 유통 기한은 1998년.' : '비어 있다. 뚜껑 안쪽에 “작은 무릎 반창고 1개”라고 적혀 있다.');
    put('gi_pa', [6.4, 1.1, 4.5], .5, '방송 장비', f => f ? '마이크 앞에 아무도 없는데 빨간 불이 켜져 있다.' : g.flag('powered') ? '전원이 꺼져 있다. 마이크만 따뜻하다.' : '전기가 들어오지 않는다. 그래도 스피커 안쪽에서 쉭쉭거리는 소리가 난다.');
    // 시계 정비실의 문
    const d = this.door = new Kit(g, { id: 'go_door', at: [ROOM.x, ROOM.door - ROOM.w / 2 + .03], yaw: PI / 2 }), leaf = d.pivot(0, 0, 0); d.mk(L => { L.box(-ROOM.w / 2, .02, 0, ROOM.w - .06, 2.24, .06, 0x5a4636, { mat: 'wood' }); for (const q of [-1, 1]) L.box(-ROOM.w / 2, .3, q * .035, ROOM.w * .66, 1.5, .02, 0x46331f, { mat: 'wood' }).ball(-ROOM.w + .16, 1.05, q * .07, .034, 0x9a8a5a, { ...PAINT, seg: 9 }); }, leaf); const dc = g.world.add({ type: 'box', id: 'play', x: ROOM.x, z: ROOM.door, hw: .06, hd: ROOM.w / 2, rot: 0, y0: .1, y1: 2.4 }); let dt = d.s.open ? 1 : 0; const dp = () => { leaf.rotation.y = -dt * 1.6; dc.enabled = dt < .5; }; dp(); this.doorTick = q => { const v = d.s.open ? 1 : 0; if (dt !== v) { dt = v ? min(1, dt + q * 1.3) : max(0, dt - q * 1.3); dp(); if (dt === v) g.nav.clear(); } };
    d.spot('go_door', [-ROOM.w * .75, 1.1, 0], .45, { reach: 2.6, name: '시계 정비실', get verb() { return d.s.free ? d.s.open ? '닫기' : '열기' : g.has('key_old') ? '낡은 열쇠로 열기' : '열기'; }, act: () => { if (!d.s.free) { if (!g.has('key_old')) { d.sound('lock', { cut: 0, gain: .5, at: [-1, 1, 0] }); return g.say('잠겨 있다. 열쇠 구멍 둘레가 닳아 있다. 오래된 열쇠를 쓰는 문이다.', 4.5); } d.set('free', 1); d.sound('lock', { cut: 1, gain: .8, at: [-1, 1, 0] }); g.after(.8, () => { d.set('open', 1); d.sound('door_open', { from: [1], gain: .6, rate: .8 }); }); g.noise(12); return; } d.set('open', d.s.open ? 0 : 1); d.sound(d.s.open ? 'door_open' : 'door_shut', { from: [0], gain: .5 }); g.noise(9); } });
    // 찢어지는 포스터 (서쪽 매표소의 동쪽 벽)
    const p = this.poster = new Kit(g, { id: 'gt_poster', at: [-14.7, 211.4], yaw: PI / 2 }); this.tear = twinPlate(g, .92, 1.33, promo(1, 0, true), promo(1, 0)); this.tear.position.set(0, 1.62, .03); const old = plate(promo(0, 0, true), .5, .72); old.position.set(0, 1.62, .018); p.root.add(old, this.tear); p.mk(L => { L.box(0, .92, -.02, 1.04, 1.44, .04, 0x5b4838, { mat: 'wood' }); }); this.torn();
    p.spot('gt_poster', [0, 1.6, .1], .65, { gala: 2, reach: 3, name: '토끼 포스터', get verb() { return p.s.torn ? '사진 보기' : '조사하기'; }, act: () => { if (g.act === 'gala') return g.say('래빗 포스터다. 새것인데 귀퉁이 아래로 더 오래된 종이가 비친다.', 4.5); if (p.s.torn) return g.read('r_gate'); p.set('torn', 1); p.sound('paper', { gain: .9, rate: .7 }); g.sound.director.hushLeft = 8; g.after(.35, () => { this.torn(); g.say('젖은 포스터가 저절로 찢어지며 흘러내렸다. 밑에 더 오래된 사진이 붙어 있다.', 4); }); g.after(3.6, () => g.read('r_gate')); } });
    // 매표소에 새로 나타나는 표
    const b = this.fresh13 = new Kit(g, { id: 'tw_slip', at: [-18.5, 212.7] }); b.root.position.y = .14 + .925; b.mk(L => { for (let q = 0; q < 4; q++) L.box(q * .09 - .1, .002 + q * .003, .02 * q, .15, .002, .07, 0xe8dcc0, { ...CLOTH, rot: q * .5 }); }); b.spot('tw_slip', [0, .02, 0], .3, { name: '새 입장권', verb: '조사하기', on: () => s.stage > 1, act: () => g.say('방금 뽑은 듯 잉크가 번진다. 번호는 000013. 날짜 칸에는 “오늘”이라고 찍혀 있다.', 5) });
  }
  torn() { if (this.tear) { const t = !!this.poster.s.torn && !this.fresh; this.tear.rotation.set(t ? .12 : 0, 0, t ? .55 : 0); this.tear.position.set(t ? .42 : 0, t ? .78 : 1.62, t ? .07 : .03); } }

  // ── 소리 ──
  sounds() {
    const g = this.g, L = (n, o) => g.loop(n, { bus: 'machine', solid: false, send: .4, ...o }); this.water = [-41, 41].map(x => L('rain_near', { ref: 4.5, tone: 6500 }).at(x, 1, 236)); this.pa = L('radio', { ref: 1.8, tone: 2600, solid: true }).at(32.4, 1, 256.5); this.phone = L('radio', { ref: 1.4, tone: 1500, solid: true }).at(-22.4, 1, 212.7); this.ghost = L('gala_plaza', { ref: 9, tone: 900, send: 1, seg: [9, 14], bus: 'gala' }).at(0, 8, 236); this.gears = L('gears', { ref: 3, solid: true }).at(-18.6, 1.5, 254); this.hiss = L('radio', { ref: 7, tone: 3000, send: .8 }).at(0, 8, 222);
  }
  speak(text, { rate = .8, sec = 2.2 + text.length * .09, kind = 1, chime = true, at = [0, 7, 224] } = {}) { const g = this.g, o = { x: at[0], y: at[1], z: at[2], ref: 11, solid: false, send: 1, bus: 'machine' }; if (chime) g.shot('chime', { ...o, cut: kind, gain: .5, rate: this.fresh ? 1 : .82 }); g.after(chime ? 2 : 0, () => { g.ui.sub('안내 방송: ' + text, sec); g.shot('voices', { ...o, gain: .34, rate, length: sec - .5, tone: this.fresh ? 2400 : 1500, fadeIn: .1, fadeOut: .3, offset: rnd(0, 3), wow: this.fresh ? 0 : .02 }); if (!this.fresh) { this.hiss.set(.09, .2); g.after(sec, () => this.hiss.set(0, .3)); } }); return sec + (chime ? 2 : 0); }

  // ── 공포 이벤트 3: 정문 너머. 처음에는 길이 보이고, 나중에는 안개와 어둠뿐이다 ──
  curtain() {
    const g = this.g, c = document.createElement('canvas'); c.width = 256; c.height = 160; const q = c.getContext('2d'), l = q.createLinearGradient(0, 0, 0, 160); l.addColorStop(0, '#05070b'); l.addColorStop(.7, '#0c1016'); l.addColorStop(1, '#141920'); q.fillStyle = l; q.fillRect(0, 0, 256, 160); for (let i = 0; i < 60; i++) { const x = rnd(0, 256), y = rnd(60, 170), r = rnd(16, 50), k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, 'rgba(60,70,84,.16)'); k.addColorStop(1, 'rgba(60,70,84,0)'); q.fillStyle = k; q.fillRect(x - r, y - r, r * 2, r * 2); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
    const m = this.void = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 11.6), new THREE.MeshBasicMaterial({ map: t, fog: false, side: THREE.DoubleSide })); m.position.set(0, 5.8, 262.4); m.visible = !!this.s.void && !this.fresh; g.scene.add(m);
  }

  // 정비실에서 바늘을 10시 40분까지 돌린다
  wind() { this.s.set = 1; this.winding = { from: this.min, t: 0 }; this.g.dirty(); }
  // 옛 사진 속의 시계
  pictured() { this.put(GRAND.secret, 0); this.hold = 2; if (this.void) this.void.visible = false; }
  put(min, sec) { for (const h of this.hands) { h.h.rotation.z = -(min / 720) * TAU; h.m.rotation.z = -(min % 60) / 60 * TAU; h.c.rotation.z = -sec / 60 * TAU; } }
  clockSeen(k = .93) { const g = this.g, e = g.eye, d = g.lookDir, x = -e.x, y = CLOCK.y - e.y, z = GZ - e.z, L = hypot(x, y, z); return (x * d.x + y * d.y + z * d.z) / L > k && !g.sound.space.building(e); }

  update(dt) {
    const g = this.g, s = this.s, p = g.player.body, e = g.eye; this.time += dt; if (!g.story) { const v = g.veil.on; if (v !== this.fresh) { this.fresh = v; this.pose(); this.setLanes(true); } this.clock(dt); this.swing(); return; }
    if (g.act === 'gala' !== this.fresh) { this.fresh = g.act === 'gala'; this.fall(); } const near = this.near, far = !near && hypot(p.x, p.z - 230) > 160;
    if (this.void) this.void.visible = !!s.void && !this.fresh; if (far && !this.fresh && s.stage === this.want) return; this.clock(dt); this.doorTick(dt); this.swing(); this.flaps(dt, p);
    this.fresh13.root.visible = !this.fresh && s.stage > 1; if (this.fresh) return this.galaTick(dt, p, near); this.ruinTick(dt, p, near);
  }
  swing() { const k = this.fresh ? .05 : .26, t = this.time; this.sway.forEach((q, i) => { q.rotation.x = sin(t * 1.1 + i * 1.9) * k * (.6 + .4 * sin(t * .23 + i)); q.rotation.z = sin(t * .83 + i) * k * .45; }); }
  flaps(dt, p) {
    for (const l of this.lanes) { if (this.fresh) { if (abs(p.x - l.x) < 1.15 && abs(p.z - 210) < 2.1) { if (!l.goal && abs(p.z - 210) < 1.7) { this.openLane(l); if (!this.s.passed) { this.s.passed = 1; this.g.dirty(); this.g.ui.sub('“초대장이 확인되었습니다. 즐거운 하루 되세요.”', 3.2); } } l.wait = 2; } else if (l.goal && (l.wait -= dt) < 0) l.goal = 0; } if (l.t !== l.goal) { const d = l.goal - l.t; l.t = abs(d) < dt * 3.4 ? l.goal : l.t + Math.sign(d) * dt * 3.4; this.lane(l); } }
  }
  clock(dt) {
    const g = this.g, s = this.s; if (this.hold > 0) { this.hold--; return; } if (this.winding) { const w = this.winding; w.t += dt; const k = ease(min(1, w.t / 5)); this.put(w.from + (GRAND.secret - w.from) * k, w.t * 40 % 60); this.min = GRAND.secret; if (w.t > 5) this.winding = null; return; }
    if (this.fresh) { const [a, b] = GRAND.gala; this.time2 += dt; const n = a + this.time2 / 60; if (n >= b + .4) this.time2 = 0; if (n >= b && !this.rung) { this.rung = 1; if (g.story) for (let i = 0; i < 3; i++) g.after(i * 1.7, () => g.shot('chime', { x: 0, y: CLOCK.y, z: GZ, cut: i, gain: .8, ref: 14, rate: .7, solid: false, send: .9, bus: 'gala' })); } if (n < b) this.rung = 0; return this.put(n, 60 - Math.floor(this.time) % 60); } // 초침만 거꾸로 간다
    const near = g.eye && hypot(g.eye.x, g.eye.z - GZ) < 26, base = s.set ? GRAND.secret : GRAND.stuck[s.stage]; if (this.run) { this.run += dt; this.min += dt * 9; this.sec = Math.floor(this.run * 2) * 7 % 60; return this.put(this.min, this.sec); }
    this.min = base; let q = 17; if (near) { const t = this.time % 7; if (t < 1.6) q += (Math.floor(t * 5) % 2) * 1.6; } this.put(base, q); // 가까이 가면 초침이 잠깐 떨린다
    if (near && g.story && (this.tickIn -= dt) < 0) { this.tickIn = 7 - this.time % 7; for (let i = 0; i < 4; i++) g.shot('tick', { x: 0, y: CLOCK.y, z: GZ, gain: .5, ref: 7, rate: .55, delay: i * .4, solid: false, send: .7, bus: 'machine' }); }
  }
  galaTick(dt, p, near) {
    const g = this.g, s = this.s, e = g.eye; for (const w of this.water) w.set(near ? .5 : 0); // 조형물의 시선이 아주 천천히 따라온다. 똑바로 보고 있으면 멈춘다
    const R = this.fig.rabbit; if (near) { const a = Math.atan2(e.x + 11, e.z - 243), v = max(-1.25, min(1.25, a)); if (!g.seen(-11, 2.6, 243, .5) || hypot(e.x + 11, e.z - 243) > 24) R.head.rotation.y += (v - R.head.rotation.y) * min(1, dt * .9); }
    if (near && !s.odd && p.z < 250 && (this.paIn -= dt) < 0 && !g.ui.blocking) { s.odd = 1; g.dirty(); const t = this.speak('어린이 여러분은 보호자의 손을 꼭 잡고 다녀 주세요. 놓치면… 찾지 마세요.', { rate: .98, kind: 0 }); this.hiss.at(0, 7, 224); g.after(t - 2.2, () => { this.hiss.set(.5, .05); g.shot('groan', { x: 0, y: 7, z: 224, gain: .25, rate: 1.7, ref: 9, solid: false, send: 1, length: .5, bus: 'machine' }); }); g.after(t - 1.5, () => this.hiss.set(0, .08)); }
    if (!s.late && near && this.clockSeen(.955) && (this.stare = (this.stare ?? 0) + dt) > 1.6) { s.late = 1; g.dirty(); g.say('탑의 시계는 아홉 시가 넘었다. 휴대폰은 저녁 여섯 시다. 초침이 거꾸로 돌고 있다.', 5); }
  }
  ruinTick(dt, p, near) {
    const g = this.g, s = this.s, e = g.eye, calm = !g.foe.live && !g.scares.busy && !g.tapes.length && !g.mount && !g.frozen && !g.hidden && !g.events.ending;
    for (const w of this.water) w.set(0); if (!near && p.z < 190 && s.stage !== this.want) { s.stage = this.want; s.did = 0; g.dirty(); this.pose(); if (s.stage >= 1 && g.flag('gate_shut')) s.void = 1; } if (!near) { this.pa.set(0); this.phone.set(0); this.ghost.set(0); this.gears.set(0); this.run && this.halt(); this.was = null; return; }
    // 안내센터: 방송 장비의 잡음, 켜졌다가 꺼지는 비상등
    const inInfo = p.x > 16 && p.x < 36 && p.z > 246 && p.z < 258, inBooth = p.x < -15.5 && p.x > -28.5 && p.z > 206.5 && p.z < 213.5; this.pa.set(hypot(p.x - 32.4, p.z - 256.5) < 16 ? .05 + .05 * max(0, sin(this.time * .7)) * (sin(this.time * 3.1) > 0 ? 1 : .2) : 0, .2); this.gears.set(s.set && p.x < -16 && p.z > 246 ? .16 : 0);
    if (inInfo && !this.was2) { const o = { ...this.info.at(0, 3.6, -3), bus: 'machine', ref: 3, solid: false }; const n = g.has('torch') ? 9 : 30; g.after(.8, () => { g.shot('switch', { ...o, cut: 2, gain: .6 }); this.em = g.light('gi_em', { ...this.info.at(1, 3.4, -.5), color: 0xff7a4a, power: 1.5, flicker: .35 }); this.emEnd = this.time + n; }); } this.was2 = inInfo; if (this.em && this.time > this.emEnd) { this.em.flicker = 1; if (this.time > this.emEnd + 1.4) { g.unlight('gi_em'); this.em = null; g.shot('switch', { ...this.info.at(1, 3.4, 0), cut: 1, gain: .6, rate: .7, ref: 3, solid: false, bus: 'machine' }); if (inInfo && g.has('torch')) g.say('비상등이 완전히 꺼졌다.', 2.5); else if (inInfo) this.was2 = false; } }
    // 매표소 전화의 간헐적인 잡음
    if ((this.phoneIn -= dt) < 0) { this.phoneIn = rnd(35, 80); if (hypot(p.x + 22, p.z - 212) < 20) { this.phone.set(.3, .08); g.shot('ring', { x: -22.4, y: 1, z: 212.7, gain: .3, rate: .7, length: .35, tone: 2500, ref: 3, solid: true, bus: 'machine' }); g.after(rnd(1.2, 3), () => this.phone.set(0, .1)); } }
    if ((this.creak = (this.creak ?? 6) - dt) < 0) { this.creak = rnd(7, 16); const q = [-4.6, 0, 4.6][Math.random() * 3 | 0]; g.shot('squeak', { x: q, y: 9, z: GZ, gain: .35, rate: rnd(.5, .75), ref: 7, solid: false, send: .8, bus: 'machine' }); }
    // 돌아왔을 때: 남쪽에서 다가오다 멎는 발소리, 멀리서 울리는 옛 음악
    const south = p.z > 212; if (south && this.was === false && s.stage > 1 && calm && !(s.did & 1)) { s.did |= 1; for (let i = 0; i < 7; i++) g.after(1.2 + i * .62, () => g.shot('step_stone', { x: 1.5, y: .2, z: 257 - i * 1.7, gain: .9, rate: .8, ref: 6, solid: false, send: .8, bus: 'step' })); g.after(7, () => g.say('발소리가 멎었다. 밖에서 안으로 들어오는 걸음이었다.', 4)); } this.was = south;
    this.ghost.set(s.stage > 2 && !g.foe.live && sin(this.time * .11) > .2 ? .11 : 0, 2);
    // 이벤트 4: 멈춰 서면 뒤에서 시계 소리가 난다
    const sp = hypot(g.player.vx ?? 0, g.player.vz ?? 0); this.still = sp < .3 && !inInfo && !inBooth ? this.still + dt : 0; if (!this.run && this.still > GRAND.still && calm && !s.set && !(s.did & 2) && hypot(p.x, p.z - GZ) < 62 && !g.seen(0, CLOCK.y, GZ, 1.25)) { s.did |= 2; this.run = .01; this.eyed = 0; this.beat = 0; }
    if (this.run) { if ((this.beat -= dt) < 0) { this.beat = .5; g.shot('tick', { x: 0, y: CLOCK.y - 6, z: GZ, gain: min(1, .3 + this.run * .12), ref: 12, rate: .5, solid: false, send: .9, bus: 'machine' }); } const look = this.clockSeen(.8); if (look) this.eyed += dt; else if (this.eyed > .7 || this.run > 45) { this.halt(); if (this.eyed > .7) g.after(1.5, () => g.say('다시 보니 시계는 아까 그 시각에 멈춰 있다.', 4)); } }
    // 옛 안내 방송. 처음 돌아온 뒤 한 번은 나를 두고 하는 방송이 된다
    if ((this.paIn -= dt) < 0 && !calm) this.paIn = 12; else if (this.paIn < 0) { this.paIn = rnd(...GRAND.pa); if (s.stage > 0 && !s.wrong) return this.wrong(inInfo, inBooth); const i = g.goal ? this.goalNo() : 0; const q = this.speak(HINTS[i] ?? HINTS[0], { rate: .74 }); if (Math.random() < .5) g.after(q - .8, () => { g.shot('groan', { x: 0, y: 7, z: 224, gain: .3, rate: .6, ref: 9, solid: false, send: 1, bus: 'machine' }); }); }
  }
  goalNo() { const L = this.goals ?? [], i = L.indexOf(this.g.goal); return max(0, L.slice(0, i + 1).filter(q => !q.side).length - 1); } // 안내 방송은 본래의 목표에만 있다. 사건 중에는 바로 앞 목표의 방송이 나온다
  // 이벤트 2: 평범하게 시작해서 지금의 나를 말하고, 정적만 남긴다
  wrong(info, booth) {
    const g = this.g, s = this.s; s.wrong = 1; g.dirty(); const a = this.speak('꿈과 별의 나라, Starlight Land를 찾아 주셔서 감사합니다.', { rate: .9 }); const b = info ? '안내센터에 들어가신 손님,' : booth ? '매표소 안에 서 계신 손님,' : g.torchOn ? '정문 광장에서 손전등을 들고 계신 손님,' : '정문 광장의 어두운 곳에 서 계신 손님,', c = g.count('battery') || g.torchOn ? '일행분께서 바로 뒤에서 기다리고 계십니다.' : '불을 켜지 않으셔도 저희는 잘 보입니다.';
    g.after(a + .6, () => { const n = this.speak(b, { rate: .68, chime: false }); g.after(n + .4, () => { const m = this.speak(c, { rate: .56, chime: false }); g.after(m, () => { g.sound.director.hushLeft = 14; g.flick = .4; g.events.rest?.(20); }); }); });
  }
  halt() { this.run = 0; }
}
