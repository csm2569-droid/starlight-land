// 찻잔 놀이기구 둘레의 물건들: 운전 일지, 차단기, 비상 정지 손잡이, 찻잔에 앉은 인형들. 모양과 움직임만 맡고, 무엇을 할 수 있는지는 teacup.js가 정한다
//   조작하는 사람은 물건의 앞(+z)에 선다. 모두 허리 높이라 그 너머의 찻잔이 가려지지 않는다
import * as THREE from 'three';
import { plate, shape } from './shape.js';
import { FONT, canvas, label, lamp, stripes } from './crushkit.js';
import { mini } from '../world/plazashops.js';

const PAINT = { mat: 'paint' }, RUST = { mat: 'rust' }, WOOD = { mat: 'wood' }, RUB = { mat: 'fabric' };
const post = (L, h) => L.box(0, 0, 0, .34, .04, .34, 0x33302c, RUST).limb([0, .04, 0], [0, h, 0], .04, .035, 0x6a4a5a, { ...PAINT, seg: 10 });

export function log(k) {
  k.block(.4, .95, .34); k.mk(L => post(L, .84)); const top = k.pivot(0, .88, 0); top.rotation.x = .62; k.mk(L => L.box(0, -.02, 0, .5, .03, .38, 0x5a4228, WOOD).box(0, .01, -.155, .16, .02, .035, 0x8a8c88, PAINT), top); const c = canvas(440, 330), q = c.getContext('2d');
  if (q) { q.fillStyle = '#cbbf9f'; q.fillRect(0, 0, 440, 330); q.fillStyle = '#3a2c20'; q.textAlign = 'center'; q.font = FONT(32); q.fillText('찻잔 운전 일지', 220, 46); q.strokeStyle = '#8a7a60'; q.lineWidth = 2; q.font = FONT(24); q.textAlign = 'left'; ['손님 5   인형 4', '손님 5   인형 4', '손님 0   인형 5'].forEach((t, i) => { const y = 100 + i * 48; q.fillStyle = i === 2 ? '#7a2a20' : '#3a2c20'; q.fillText(t, 60, y); q.beginPath(); q.moveTo(40, y + 12); q.lineTo(400, y + 12); q.stroke(); }); q.fillStyle = '#7a2a20'; q.font = FONT(30); q.save(); q.translate(220, 285); q.rotate(-.04); q.textAlign = 'center'; q.fillText('멈추지 말 것', 0, 0); q.restore(); const f = plate(c, .44, .33); f.rotation.x = -Math.PI / 2; f.position.set(0, .013, .01); top.add(f); }
  return { at: [0, .9, .05] };
}
export function breaker(k) {
  k.block(.5, 1.05, .3); k.mk(L => { post(L, .6); L.box(0, .52, 0, .46, .5, .2, 0x4a5a52, PAINT).box(0, .55, .102, .4, .44, .006, 0x35403c, PAINT).box(-.02, .62, .106, .1, .3, .014, 0x1c1c1e, PAINT).limb([.12, .52, -.02], [.12, 0, -.16], .022, .022, 0x17181a, { ...RUB, seg: 8 }); }); const t = label('찻잔 전원', .3, .07, { z: 120, bg: '#d0c8b0' }); t.position.set(0, .955, .107); k.root.add(t);
  const arm = k.pivot(-.02, .77, .11); k.mk(L => L.box(0, -.02, .02, .045, .04, .05, 0x8a8c88, PAINT).limb([0, 0, .05], [0, .13, .07], .014, .012, 0x8a8c88, PAINT).ball(0, .155, .073, .03, 0xa02a20, PAINT), arm); return { at: [0, .8, .1], arm, lamp: lamp(k, .13, .82, .108, null, .016) };
}
export function brake(k) {
  k.block(.62, .9, .44); k.mk(L => { L.box(0, 0, 0, .6, .05, .44, 0x26221f, PAINT).box(0, .05, 0, .52, .66, .34, 0x8a2f2a, PAINT); stripes(L, .5, .6, .174); L.box(0, .71, 0, .56, .04, .38, 0x3a3034, PAINT).box(0, .752, 0, .07, .004, .26, 0x0c0c0e, PAINT); }); const t = label('비상 정지', .4, .1, { z: 130, bg: '#e0d8c4', ink: '#8a1c14' }); t.position.set(0, .4, .174); k.root.add(t);
  const arm = k.pivot(0, .7, 0); k.mk(L => L.limb([0, 0, 0], [0, .3, 0], .02, .016, 0x9a9c98, { ...PAINT, seg: 10 }).limb([-.085, .315, 0], [.085, .315, 0], .024, .024, 0xc02a1c, { ...PAINT, seg: 12 }), arm); arm.rotation.x = -.45; return { at: [0, .92, 0], arm, lamp: lamp(k, .2, .765, .1, null, .016) };
}
// 찻잔에 먼저 앉아 있는 인형들. 목화를 뺀 네 잔 가운데 셋. 목화도 처음에는 이 가운데 하나로 보인다
export function riders(g, cups) { return [[0, 'rabbit', 1.42, .2], [1, 'bear', 1.5, -.35], [3, 'star', 1.3, .5]].map(([i, kind, k, yaw]) => { const p = new THREE.Group(); p.position.set(0, .3, -.5); p.rotation.set(-.06, yaw * .3, yaw * .12); p.add(shape(g.mats, L => mini(L, kind, 0, 0, 0, k, 0, { seg: 14 }))); cups[i].add(p); return p; }); }
