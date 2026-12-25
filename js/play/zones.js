// 구역마다 하나씩 있는 특별한 일과, 다시 찾았을 때 달라지는 것들
//   정문: 간판의 글과 매표소의 날짜 / 길: 포스터 속 토끼의 자세 / 관람차: 높이 올라가면 아래가 정상으로 보인다
//   오락실: 옛 화면이 남은 기계와 잠깐 돌아오는 불빛 / 마스코트 보관실: 옷걸이의 위치 / 여러 건물: 칸막이의 위치
// 보고 있는 동안에는 바뀌지 않는다. 떠났다가 돌아왔을 때만 바뀌어 있다
import * as THREE from 'three';
import { shape, plate } from './shape.js';
import { twin } from '../world/render.js';
import { ART, promo, dateBoard } from './art.js';
import { Kit } from './objects.js';

const { sin, cos, hypot, max, min, abs, PI } = Math, ease = t => t * t * (3 - 2 * t), clamp = v => max(0, min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
const PAINT = { mat: 'paint' }, CLOTH = { mat: 'fabric' }, IRON = 0x4a4c50;

// 정문을 떠났다가 돌아올 때마다 한 칸씩 넘어간다 (마지막 것에서 멈춘다)
const SIGNS = ['Starlight Land', '또 오셨네요', 'Starlight Land', '나가는 문 없음', '어서 와'];
const BOARDS = [['1997년 10월 25일', '입장 12명', '퇴장 1명'], ['1997년 10월 25일', '입장 13명', '퇴장 1명'], ['오늘', '입장 1명', '퇴장 없음'], ['오늘', '래빗이', '기다리고 있음'], ['오늘도 오늘', '입장 1명', '퇴장 없음']];
const WELCOME = ['오늘 10월 25일', '입장하신 손님 1명', '즐거운 하루 되세요'];
// 세워 둔 포스터 [x, z, 방향, 그림]
const STANDS = [[7, 249, .2, 0], [-9, 226, -.25, 1], [10, 193, .3, 0], [-17, 139, -.35, 1], [15, 97, .3, 2], [-9, 62, -.2, 2], [24.8, 123.4, -1.1, 0], [-34.6, 121.6, .9, 1]];
const RIDE = { sec: 78, wait: 7 };   // 관람차 한 바퀴와 꼭대기에서 멈추는 시간(초)

// ── 물체 (objects.js의 MAKE에 더해진다) ──
const canvasTex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export function twinPlate(g, w, h, old, fresh, lit = .35) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: canvasTex(old), color: 0xffffff, emissive: 0x000000, roughness: .8 })); twin(m.material, g.mats, fresh, { lit }); m.receiveShadow = true; m.redraw = (a, b) => { m.material.map.dispose(); m.material.map = canvasTex(a); const u = m.material.userData.twin.mapB; u.value.dispose(); u.value = canvasTex(b); }; return m; }

// 의상 하나. kind에 따라 머리와 몸집이 다르다
const SUITS = {
  star: [0x3c3f7a, 1, L => { for (let i = 0; i < 5; i++) { const a = PI / 2 + i * PI * .4; L.loft([[cos(a) * .1, 1.92 + sin(a) * .1, 0], [cos(a) * .3, 1.92 + sin(a) * .3, 0], [cos(a) * .46, 1.92 + sin(a) * .46, 0]], [.2, .13, .03], 0xc8a848, { ...CLOTH, seg: 8 }); } L.ball(0, 1.92, .04, .26, 0xc8a848, { ...CLOTH, sz: .8, seg: 16 }); }],
  bear: [0x7a5234, 1.35, L => { L.ball(0, 1.95, 0, .36, 0x7a5234, { ...CLOTH, seg: 18 }).ball(0, 1.86, .28, .17, 0xc0986a, { ...CLOTH, sz: .7, seg: 12 }).ball(0, 1.92, .4, .05, 0x20160f, { mat: 'ceramic', seg: 8 }); for (const e of [-1, 1]) L.ball(e * .28, 2.24, -.02, .12, 0x6a4428, { ...CLOTH, sz: .6, seg: 10 }); }],
  clown: [0xa8344a, .95, L => { L.ball(0, 1.92, 0, .28, 0xe8dcc8, { mat: 'ceramic', seg: 18 }).ball(0, 1.9, .28, .07, 0xb02430, { mat: 'ceramic', seg: 10 }).limb([0, 2.12, 0], [.05, 2.55, 0], .17, .02, 0x3a6a8a, CLOTH); for (const e of [-1, 1]) for (let i = 0; i < 3; i++) L.ball(e * (.28 + (i % 2) * .05), 1.82 + i * .13, -.05, .12, 0xc8702a, { ...CLOTH, seg: 8 }); }],
  sheep: [0xd8d0c0, 1.15, L => { for (let i = 0; i < 9; i++) L.ball(cos(i * 2.4) * .2, 2 + sin(i * 1.7) * .14, sin(i * 2.4) * .16, .17, 0xe0d8c8, { ...CLOTH, seg: 9 }); L.ball(0, 1.9, .16, .19, 0x2e2826, { ...CLOTH, sy: 1.25, sz: .8, seg: 12 }); }],
  doll: [0x8a7ab0, .85, L => { L.ball(0, 1.9, 0, .25, 0xe2c0a8, { mat: 'ceramic', seg: 18 }).ball(0, 1.98, -.06, .27, 0x5a3826, { ...CLOTH, seg: 14 }); for (const e of [-1, 1]) L.ball(e * .25, 1.72, -.02, .09, 0x5a3826, { ...CLOTH, sy: 2, seg: 8 }); }],
};
const EYES = { star: [.1, 1.96, .26], bear: [.12, 2.02, .31], clown: [.1, 1.97, .25], sheep: [.08, 1.95, .3], doll: [.09, 1.91, .23] };
const stand = L => L.box(0, 0, 0, .6, .05, .5, 0x3a3230, PAINT).limb([0, .05, 0], [0, 1.6, 0], .025, .02, IRON, PAINT).limb([-.24, 1.55, 0], [.24, 1.55, 0], .02, .02, IRON, PAINT);
function suit(L, kind) { const [col, k, head] = SUITS[kind]; stand(L); L.loft([[0, .62, 0], [0, .85, .02], [0, 1.2, .02], [0, 1.5, 0], [0, 1.64, 0]], [.2 * k, .3 * k, .29 * k, .2 * k, .1], col, { ...CLOTH, seg: 16 }); for (const e of [-1, 1]) L.loft([[e * .2 * k, 1.5, 0], [e * .32 * k, 1.2, .03], [e * .33 * k, .86, .08]], [.1, .09, .08], col, { ...CLOTH, seg: 9 }).ball(e * .33 * k, .78, .09, .09, 0xe4dccb, { ...CLOTH, seg: 9 }).loft([[e * .12 * k, .72, 0], [e * .13 * k, .45, .02], [e * .13 * k, .2, .02]], [.13, .11, .1], col, { ...CLOTH, seg: 9 }); head(L); const [x, y, z] = EYES[kind]; for (const e of [-1, 1]) L.ball(e * x, y, z, .035, 0x14100e, { mat: 'ceramic', seg: 9 }); }

const SPOTS = [['star', -4.6, -5.4], ['bear', -4.8, -1.6], ['clown', -4.6, 2.4], ['sheep', 4.6, 2.2], ['doll', 4.6, -1.8], ['rabbit', 4.4, -5.6]];
export const EXTRA = {
  costumes(o, k, g) {
    k.list = SPOTS.map(([id, x, z]) => { const p = k.pivot(x, 0, z); k.mk(L => { if (id === 'rabbit') { stand(L); L.box(0, .62, .05, .34, .18, .02, 0xb8ac8c, PAINT); } else suit(L, id); }, p); k.block(id === 'rabbit' ? .3 : .85, 1.8, id === 'rabbit' ? .3 : .75, x, z); return { id, p, x, z }; });
    k.pose = () => { const v = k.s.visits ?? 0; k.list.forEach((c, i) => { const r = n => { const q = sin((v * 7 + i * 13 + n * 31) * 12.9898) * 43758.5453; return q - Math.floor(q) - .5; }; const wall = c.x < 0 ? PI / 2 : -PI / 2, door = Math.atan2(-c.x, 8.2 - c.z), t = min(1, v / 3); c.p.position.set(c.x + r(1) * .3 * min(1, v), 0, c.z + r(2) * .3 * min(1, v)); c.p.rotation.y = wall + Math.atan2(sin(door - wall), cos(door - wall)) * t + r(3) * .12 * min(1, v); }); };
    const names = { star: ['별님이 의상', '먼지 하나 없다. 방금 누가 닦은 것처럼.'], bear: ['뭉치 의상', '안쪽 솜이 조금 따뜻하다.'], clown: ['빙글이 의상', '주머니에서 태엽 돌아가는 소리가 난다. 손을 대자 멎었다.'], sheep: ['목화 의상', '목 부분이 다른 옷보다 한참 길게 접혀 있다.'], doll: ['여럿이 의상', '왼팔과 오른팔의 크기가 다르다.'], rabbit: ['빈 옷걸이', '이름표만 있다. “래빗”. 옷이 걸렸던 자국은 없다.'] };
    for (const c of k.list) { const e = k.spot(o.id + ':' + c.id, [c.x, 1.2, c.z], .55, { name: names[c.id][0], verb: '조사하기', on: () => !(c.id === 'rabbit' && g.greeter?.on), act: () => { const v = k.s.visits ?? 0; g.say(v && c.id !== 'rabbit' ? '아까와 서 있는 자리가 다르다. 발밑 먼지에는 끌린 자국이 없다.' : names[c.id][1], 4); } }); e.follow = c.p; e.shift = [0, 1.2, 0]; }
  },
  footage(o, k, g) {
    k.block(.9, 1.95, .8); k.mk(L => { L.box(0, 0, -.05, .86, .9, .74, 0x23303a, { mat: 'siding' }).box(0, .9, -.2, .86, 1, .44, 0x23303a, { mat: 'siding' }).box(0, .9, .16, .84, .06, .34, 0x14181c, PAINT).box(0, 1.76, .06, .86, .2, .3, 0x2a5a5a, PAINT).limb([-.2, .96, .18], [-.2, 1.08, .18], .012, .012, 0x9a9c9c, PAINT).ball(-.2, 1.1, .18, .03, 0x9a2a2a, PAINT); for (let i = 0; i < 3; i++) L.limb([.05 + i * .1, .96, .18], [.05 + i * .1, .975, .18], .026, .026, [0xa8842a, 0x2a6a8a, 0x8a2a2a][i], { ...PAINT, seg: 10 }); });
    const c = document.createElement('canvas'); c.width = 128; c.height = 104; const q = c.getContext('2d'); q.fillStyle = '#0a1210'; q.fillRect(0, 0, 128, 104); for (let i = 0; i < 900; i++) { q.fillStyle = `rgba(150,200,175,${Math.random() * .22})`; q.fillRect(Math.random() * 128, Math.random() * 104, 2, 1); } q.fillStyle = '#b8e0c8'; q.font = '13px monospace'; q.fillText(o.doc === 'r_today' ? 'CAM 01' : 'CAM 03', 8, 18); q.fillStyle = 'rgba(190,225,205,.5)'; q.beginPath(); q.ellipse(64, 66, 6, 17, 0, 0, 7); q.ellipse(60, 40, 2.5, 9, -.1, 0, 7); q.ellipse(68, 40, 2.5, 9, .1, 0, 7); q.fill();
    const s = plate(c, .66, .56, { lit: .9 }); s.position.set(0, 1.4, .035); s.rotation.x = -.12; k.root.add(s); g.light(o.id, { ...k.at(0, 1.4, .6), color: 0x9ad8c0, power: .35, flicker: .7 });
    k.spot(o.id, [0, 1.35, .1], .5, { name: o.name, verb: '들여다보기', act: () => { k.sound('tine', { rate: .7, gain: .35 }); g.read(o.doc); if (!k.s.lit) { k.set('lit', 1); g.zones.bubble(k.at(0, 0, 1), 26, 8); } } });
  },
  // 접이식 칸막이. 두 자리 가운데 한 곳에 서 있다
  screen(o, k, g) {
    const [dx, dz, da] = o.shift, col = (x, z, a) => g.world.add({ type: 'box', id: 'screen', x, z, hw: 1.35, hd: .16, rot: a, y0: k.y, y1: k.y + 2.1 }), A = k.root.position.clone(), a0 = o.yaw, c = [col(A.x, A.z, a0), col(A.x + dx, A.z + dz, a0 + da)];
    k.mk(L => { for (let i = 0; i < 3; i++) { const x = -.88 + i * .88, r = i % 2 ? .16 : -.16; L.box(x, .12, 0, .84, 1.9, .05, 0x5a4a3e, { mat: 'wood', rot: r }).box(x, .2, .035, .72, 1.7, .02, 0x7a6e62, { ...CLOTH, rot: r }); for (const e of [-1, 1]) L.limb([x + e * .4, 0, -e * r * .4], [x + e * .4, 2.06, -e * r * .4], .025, .025, 0x4a3a2e, { mat: 'wood' }); } });
    k.pose = () => { const m = k.s.moved ? 1 : 0; k.root.position.set(A.x + dx * m, A.y, A.z + dz * m); k.root.rotation.y = a0 + da * m; c[0].enabled = !m; c[1].enabled = !!m; g.nav?.clear(); }; k.pose(); k.wallAt = c;
  },
};

export class Zones {
  constructor(g) {
    this.g = g; const s = this.s = g.state.zones ??= { gate: 0, poses: STANDS.map(() => 0) }; STANDS.forEach((_, i) => { s.poses[i] ??= 0; }); this.near = {}; this.costumes = g.objects.get('sr_costumes'); this.screens = [...g.objects.kits.values()].filter(k => k.o.type === 'screen');
    // 세워 둔 포스터
    this.stands = STANDS.map(([x, z, yaw, kind], i) => { const k = new Kit(g, { id: 'zo_poster' + i, at: [x, z], yaw }); k.mk(L => { for (const e of [-1, 1]) L.limb([e * .46, 0, .1], [e * .46, 2, -.05], .03, .03, 0x6a4a38, { mat: 'wood' }).limb([e * .46, 0, -.5], [e * .46, 1.8, -.06], .022, .022, 0x6a4a38, { mat: 'wood' }); L.box(0, .62, -.02, .98, 1.4, .04, 0x6a4a38, { mat: 'wood' }); }); const p = twinPlate(g, .9, 1.3, promo(kind, s.poses[i], true), promo(kind, s.poses[i])); p.position.set(0, 1.32, .035); k.root.add(p); k.block(1, 1.9, .5, 0, -.2); k.spot('zo_poster' + i, [0, 1.35, .1], .6, { gala: 2, name: '홍보 포스터', verb: '조사하기', act: () => this.look(i) }); return { k, p, kind, i }; });
    // 매표소 창구
    const t = this.booth = new Kit(g, { id: 'zo_booth', at: [-22, 214.16], yaw: 0 }); this.board = twinPlate(g, 1.5, .82, dateBoard(BOARDS[min(s.gate, 4)], true), dateBoard(WELCOME), .4); this.board.position.set(9.2, 1.62, 1.44); t.root.add(this.board); t.mk(L => { L.box(9.2, 1.16, 1.4, 1.62, .94, .05, 0x5a3a30, { mat: 'wood' }); for (const e of [-1, 1]) L.limb([9.2 + e * .7, 0, 1.36], [9.2 + e * .7, 1.2, 1.38], .04, .04, 0x5a3a30, { mat: 'wood' }); }); t.block(1.6, 2.1, .3, 9.2, 1.36); t.spot('zo_board', [9.2, 1.62, 1.5], .7, { gala: 2, reach: 3, name: '날짜 판', verb: '읽기', act: () => g.say(g.act === 'gala' ? '“오늘 입장하신 손님 1명.” 나까지 합쳐서 한 명이다.' : s.gate ? '아까와 적힌 글이 다르다. 분필 자국은 오래전에 굳은 것이다.' : '날짜가 스물아홉 해 전에 멈춰 있다.', 4.5) });
    t.spot('zo_window', [0, 1.4, .1], 1.3, { gala: 1, reach: 3.4, name: '매표소 창구', verb: '초대장 보여 주기', act: () => { const n = s.ask = (s.ask ?? 0) + 1; t.sound('voices', { at: [0, 1.4, -.6], gain: .3, rate: .95, length: 2.2, tone: 2000, offset: n }); g.ui.sub(['“초대장 확인했습니다. 어린이 한 분이시죠?”', '“어린이 한 분, 확인했습니다.”', '“…아까 들어가셨는데요.”'][min(n, 3) - 1], 3.6); if (n === 1) g.after(3.8, () => g.say('블라인드가 내려져 있어 안이 보이지 않는다. 누가 봐도 나는 어른인데.', 4.5)); } });
    // 관람차 타는 곳
    const w = new Kit(g, { id: 'zo_wheel', at: [-166.2, 5], y: 2.5, yaw: PI / 2 }); w.spot('zo_wheel', [0, 1.2, 0], .9, { gala: 2, reach: 2.6, on: () => !g.plunge?.busy || g.plunge.i === 1, more: () => g.act === 'gala' ? [] : g.plunge.more(), name: '관람차', get verb() { return g.plunge?.i === 1 ? '인형 다시 챙기기' : g.act === 'gala' || !g.objects.get('wb_lever').s.on ? '조사하기' : '타기'; }, act: () => g.plunge?.i === 1 ? g.plunge.take() : this.board1() });
    // 놓친 풍선
    this.balloon = shape(g.mats, L => L.limb([0, -1.5, 0], [0, -.22, 0], .004, .004, 0xb8b0a0, PAINT).ball(0, 0, 0, .22, 0xb0202c, { mat: 'ceramic', sy: 1.2, seg: 16 })); this.balloon.visible = false; g.scene.add(this.balloon); this.airIn = 40;
    if (g.act !== 'gala') this.dress();
  }
  // 저장된 만큼 간판과 날짜를 맞춘다
  dress() { const g = this.g, n = min(this.s.gate, SIGNS.length - 1); g.view.retitle('Starlight Land', { ruin: SIGNS[n] }); this.board.redraw(dateBoard(BOARDS[n], true), dateBoard(WELCOME)); }
  look(i) { const g = this.g, s = this.s, n = s.poses[i]; g.say(g.act === 'gala' ? ['래빗이 활짝 웃고 있다.', '래빗이 손을 내리고 있다. 아까는 흔들고 있지 않았나.', '래빗이 이쪽을 가리키고 있다.', '래빗의 얼굴이 포스터 가득 다가와 있다.'][n] : n > 1 ? '얼굴이 긁혀 있다. 안쪽에서 긁은 것처럼 종이가 바깥으로 일어났다.' : '젖고 해진 포스터다. 얼굴만 누가 긁어 놓았다.', 4); }
  // 떠났다가 돌아왔는지. in 안에 들어왔다가 out 밖으로 나가면 true를 한 번 돌려준다
  left(id, d, inn, out) { if (d < inn) this.near[id] = 1; else if (d > out && this.near[id]) { this.near[id] = 0; return true; } return false; }
  // 그 자리만 잠깐 정상으로 돌아온다
  bubble(at, r, hold = 7, then = null) { const g = this.g; if (g.veil.job || g.act === 'gala') return false; g.veil.to(r, 2.6, { at, soft: 6, curve: ease, then: () => g.after(hold, () => g.veil.to(-40, 3.4, { at, soft: 6, curve: t => t * t, then })) }); return true; }

  update(dt) {
    const g = this.g, p = g.player.body, s = this.s; if ((this.tick = (this.tick ?? 0) - dt) > 0) { this.float(dt); return; } this.tick = .25;
    for (const q of this.stands) { const r = q.k.root.position, d = hypot(r.x - p.x, r.z - p.z); if (d < 15 && g.seen(r.x, q.k.y + 1.3, r.z, .8)) this.near['p' + q.i] = 1; if (this.near['p' + q.i] && s.poses[q.i] < 3 && d > 3 && g.outOfView(r.x, q.k.y + 1.3, r.z) && Math.random() < .3) { this.near['p' + q.i] = 0; const n = ++s.poses[q.i]; q.p.redraw(promo(q.kind, n, true), promo(q.kind, n)); g.dirty(); } }
    if (g.act === 'gala') return; if (this.left('gate', p.y < -4 ? 999 : max(0, 200 - p.z), 1, 62)) { s.gate++; this.dress(); g.dirty(); }
    const c = this.costumes, dc = hypot(c.root.position.x - p.x, c.root.position.z - p.z); if (this.left('store', dc, 10, 27)) { c.set('visits', (c.s.visits ?? 0) + 1); c.pose(); if (this.guest) { this.guest = 0; g.greeter.leave(); } } this.store(dc);
    for (const k of this.screens) { const r = k.root.position; if (this.left(k.o.id, hypot(r.x - p.x, r.z - p.z) + abs(k.y - p.y) * 3, 9, 25) && !g.foe.live) { k.set('moved', k.s.moved ? 0 : 1); k.pose(); } }
    this.float(dt);
  }
  // 보관실의 토끼: 세 번째로 찾으면 빈 옷걸이에 토끼가 서 있다. 그다음에는 다시 없다
  store(d) {
    const g = this.g, c = this.costumes, G = g.greeter; if ((c.s.visits ?? 0) !== 2 || c.s.guest || !g.debuts.done('rabbit')) return; if (d < 60 && !G.ready) G.load(); const q = c.list[5];
    if (!this.guest && d > 12 && d < 34 && G.ready && G.free && !G.on && !g.foe.live) { const at = c.at(q.x, 0, q.z); if (G.stand({ x: at.x, y: at.y, z: at.z }, { yaw: c.root.rotation.y + q.p.rotation.y, act: 'idle', look: false })) { G.dry = .3; this.guest = 1; G.still = true; } }
    if (this.guest && G.on && G.seen > 1.6 && d < 9 && (G.hiddenNow() || G.d < 1.9)) { if (!G.hiddenNow()) g.flick = .5; c.set('guest', 1); g.after(G.hiddenNow() ? 0 : .2, () => { G.leave(); this.guest = 0; g.shot('step_heavy', { ...g.behind(3), gain: .6, ref: 3 }); g.echo.trail(g.behind(3), 5); }); }
  }
  // 손목에 묶었던 풍선. 볼 때마다 다음에 갈 곳 가까이에 떠 있다
  float(dt) {
    const g = this.g, b = this.balloon, p = g.eye; if (!g.state.gala?.balloon || g.act === 'gala') return; if (b.visible) { b.position.y += sin(g.time * 1.3) * .0012; b.rotation.z = sin(g.time * .8) * .06; const d = hypot(b.position.x - p.x, b.position.z - p.z); if (d < 4) this.rise = 1; if (this.rise) { b.position.y += dt * 1.5; if (b.position.y > p.y + 14) { b.visible = false; this.rise = 0; this.airIn = rnd(150, 260); } } else if (d > 60) { b.visible = false; this.airIn = rnd(60, 120); } return; }
    if ((this.airIn -= dt) > 0 || p.y < -4 || g.sound.space.building(p) || g.foe.live) return; this.airIn = 6; const q = g.cast.spot({ r: [16, 28], seen: false, room: .6 }); if (!q) return; b.position.set(q.x, q.y + 1.9, q.z); b.visible = true; if (!g.state.done.balloon) { g.state.done.balloon = 1; }
  }

  // ── 관람차 ──
  board1() {
    const g = this.g, V = g.view; if (g.act === 'gala') return g.say('“관람차는 퍼레이드가 끝난 뒤에 운행합니다.” 아무도 없는데 바퀴는 천천히 돌고 있다.', 4.5); if (!g.objects.get('wb_lever').s.on) return g.say('녹이 슬어 멈춰 있다. 매표소 안의 작동 장치로 움직일 수 있을지도 모른다.', 4); if (g.rides?.by.wheel.danger || g.rides?.by.wheel.rider) return g.say('바퀴가 저절로 움직이고 있다. 지금은 탈 수 없다.', 4); if (g.foe.live || g.scares.busy) return g.say('지금은 안 된다. 가까이에 무언가 있다.', 3); if (g.veil.job) return;
    const p = g.player, first = !g.state.done.wheel, G = g.greeter; let i = 0, low = 1e9; for (let k = 0; k < 20; k++) { const q = V.carAt(k); if (q.y < low) { low = q.y; i = k; } } const a0 = -PI / 2 - i / 20 * 2 * PI, from = V.turn, R = { t: 0 }, lamp = g.state.torch; g.state.torch = false; if (first) G.load(); g.ui.black(.7); p.yaw = -PI / 2; p.pitch = -.05; p.vx = p.vz = 0; g.scares.rest(RIDE.sec + 40); g.events.rest(RIDE.sec + 30); g.cast.rest(RIDE.sec + 30); g.shot('door_shut', { ...g.ear(), cut: 3, gain: .5, bus: 'machine' });
    const T = RIDE.sec, W = RIDE.wait, turn = t => { const k = t < T / 2 ? t / T : t < T / 2 + W ? .5 : (t - W) / T; const h = k < .5 ? ease(k * 2) * .5 : .5 + ease((k - .5) * 2) * .5; return h * 2 * PI; };
    g.mount = {
      control: q => { p.yaw -= q.look.x; p.pitch = max(-1.25, min(1.1, p.pitch - q.look.y)); },
      camera: cam => { const c = V.carAt(i); cam.position.set(c.x + .3, c.y - 1.42, c.z + .3); cam.rotation.set(p.pitch, p.yaw, sin(g.time * .7) * .012, 'YXZ'); },
      update: dt => {
        R.t += dt; const t = R.t; V.wheel(a0 + turn(min(t, T + W))); const y = V.carAt(i).y, top = t > T / 2 + W, k = clamp((y - 40) / 40);
        // 올라가는 동안 아래가 정상으로 번진다. 꼭대기를 지나면 한꺼번에 꺼진다
        if (!top) { if (k > 0) g.veil.hold(k * k * 430, { x: -120, z: 30 }, 16); } else if (!R.down) { R.down = 1; g.veil.to(-40, 5, { at: { x: -120, z: 30 }, soft: 16, curve: q => 1 - (1 - q) ** 2 }); }
        if ((R.creak = (R.creak ?? 1) - dt) < 0) { R.creak = rnd(2.5, 5); g.shot(Math.random() < .5 ? 'groan' : 'squeak', { ...g.behind(4), gain: .3, rate: rnd(.6, .9), ref: 4, solid: false, bus: 'machine' }); }
        if (t > T * .3 && !R.a) { R.a = 1; g.say('…아래에 불이 켜지고 있다.', 4); } if (t > T / 2 + 1 && !R.b) { R.b = 1; g.say(first ? '음악이 들린다. 사람들이 웃는 소리도. 여기서는 전부 그대로인데.' : '위에서 보면 아직도 그날 저녁이다.', 5); }
        if (t > T / 2 + W - 1.6 && !R.c) { R.c = 1; const c = V.carAt(i); for (let n = 0; n < 3; n++) g.after(n * .5, () => g.shot('knock', { x: c.x, y: c.y, z: c.z, cut: n % 2, gain: .8, ref: 3, solid: false, bus: 'machine' })); }
        const next = V.carAt((i + 19) % 20), seat = { x: next.x, y: next.y - 3.05, z: next.z }; if (first && top && !R.g && g.debuts.done('rabbit') && t > T / 2 + W + 2.5 && G.ready && G.free) { R.g = 1; G.stand(seat, { act: 'watch' }); R.lamp = g.light('cabin', { ...seat, y: seat.y + 2.6, color: 0xc8d4ff, power: .9, flicker: .6 }); g.after(.4, () => g.shot('whisper', { ...seat, y: seat.y + 2, gain: .5, ref: 5, length: 2, solid: false })); }
        if (R.g === 1 && G.on) { G.p = seat; Object.assign(R.lamp, { x: seat.x + 1.4, y: seat.y + 2.2, z: seat.z + .6 }); G.yaw = G.toward(seat); G.m.actor.R.y = seat.y; if (G.seen > 2.4 && G.hiddenNow() || y < 34) { if (!G.hiddenNow()) g.flick = .4; G.leave(); g.unlight('cabin'); R.g = 2; } }
        if (t > T + W + .3) { g.mount = null; g.state.torch = lamp; g.veil.set(false); g.unlight('cabin'); if (R.g === 1) G.leave(); V.wheel(from); g.state.done.wheel = 1; g.ui.black(.7); p.teleport({ x: -164.6, y: 8.92, z: 5, yaw: -PI / 2 }); g.dirty(); if (first) g.after(1.6, () => g.say('내려오니 다시 비가 온다. 옆 칸의 문이 흔들리고 있다. 안은 비어 있다.', 5)); }
      },
    };
  }
}
