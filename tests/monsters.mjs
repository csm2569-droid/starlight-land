// 몬스터의 눈 검증: node tests/monsters.mjs
// 트인 곳에서 멀리서도 알아보는지, 한 번 발견하면 거리가 벌어져도 놓치지 않는지, 벽에 가리면 정말로 놓치는지
import { CollisionWorld } from '../js/systems/collision.js';
import { Senses, SENSES, HOLD } from '../js/play/senses.js';

let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'OK   ' : 'FAIL ') + msg); };
const make = (id, wall) => { const world = new CollisionWorld({ surface: () => 0, height: () => 0 }); if (wall) world.add({ type: 'box', id: 'wall', x: 0, z: -3, hw: 40, hd: .2, rot: 0, y0: 0, y1: 5, enabled: true, cos: 1, sin: 0 }); const g = { world, hidden: null, time: 0, torchOn: false, litAt: 0, litness: .12, eye: { x: 0, y: 1.6, z: 0, yaw: 0 }, player: { body: { x: 0, y: 0, z: 0 }, vx: 3, vz: 0 } }; return new Senses({ id, k: SENSES[id], g, body: { x: 0, y: 0, z: 0 }, head: 0 }); };
const reach = (S, hot, turn = 0) => { let best = 0; for (let d = 4; d < 160; d++) { S.m.body.z = -d; S.m.head = turn; if (S.look(hot ? HOLD.fov : 1, 1, hot) > .03) best = d; } return best; };
for (const [id, k] of Object.entries(SENSES)) {
  const S = make(id), first = reach(S, false), keep = reach(S, true), W = make(id, true), hid = reach(W, true), why = (W.m.body.z = -20, W.look(HOLD.fov, 1, true), W.why); S.m.g.hidden = {}; const tucked = reach(S, true);
  check(first >= 12, `${id}: 어두운 곳에서 처음 알아보는 거리 ${first}m`); check(keep >= first * 1.5 && keep >= 35, `${id}: 발견한 뒤 놓치지 않는 거리 ${keep}m`); check(hid <= 4, `${id}: 벽에 가리면 보지 못함 (${why})`); check(tucked === 0, `${id}: 숨은 플레이어는 보지 못함`); check(k.grudge > k.lose && k.search[0] >= 20, `${id}: 가려진 뒤 ${k.lose}초 뒤쫓고, 마지막 확인에서 ${k.grudge}초가 지나야 포기`);
}
console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
