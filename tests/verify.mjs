// 맵 검증: node tests/verify.mjs
// 1) 모든 도로와 다리를 실제 충돌 판정으로 끝까지 걸어 본다  2) 처음 상태/전부 해제 상태에서 갈 수 있는 곳을 전부 탐색한다
import * as D from '../js/data/park.js';
import { buildPark } from '../js/world/build.js';
import { CollisionWorld } from '../js/systems/collision.js';
import { LockSystem } from '../js/systems/locks.js';
import { TOWER } from '../js/world/thrill.js';
import { roadPath, inBuilding, inPark, inPlaza } from '../js/world/layout.js';

const t0 = Date.now(), park = buildPark(), world = new CollisionWorld(park.terrain); console.log(`맵 생성 ${Date.now() - t0}ms`);
park.structures.forEach(s => s.colliders.forEach(c => world.add(c)));
const locks = new LockSystem(park.gates, world), only = process.argv[2];
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'OK   ' : 'FAIL ') + msg); };
const surface = (x, z) => park.terrain.surface(x, z) + .3;

function walk(pts, y) {
  const b = { x: pts[0][0], y: y ?? surface(pts[0][0], pts[0][1]), z: pts[0][1] }; world.move(b, 0, 0);
  for (const [x, z] of pts.slice(1)) {
    for (let i = 0; i < 6000 && Math.hypot(x - b.x, z - b.z) > .3; i++) { const d = Math.hypot(x - b.x, z - b.z), s = Math.min(.15, d); world.move(b, (x - b.x) / d * s, (z - b.z) / d * s, .03); if (i > 60 && i % 40 === 0) { if (b.px !== undefined && Math.hypot(b.x - b.px, b.z - b.pz) < .3) break; b.px = b.x; b.pz = b.z; } }
    if (Math.hypot(x - b.x, z - b.z) > .3) return `(${x.toFixed(0)},${z.toFixed(0)})로 가다 (${b.x.toFixed(1)},${b.y.toFixed(1)},${b.z.toFixed(1)})에서 막힘`;
  }
  return b;
}
locks.setAll(false);
if (!only || only === 'walk') {
  const blocked = []; let km = 0;
  const stop = P => P.map(([x, z]) => { const d = Math.hypot(x - TOWER.x, z - TOWER.z); if (d > 3) return [x, z]; const q = P.at(-1)[0] === x && P.at(-1)[1] === z ? P.at(-2) : P[1], L = Math.hypot(q[0] - x, q[1] - z); return [x + (q[0] - x) / L * 3, z + (q[1] - z) / L * 3]; }); // 터 한가운데로 이어지던 길은 드롭 타워 기둥 앞에서 끝난다
  for (const r of D.ROADS) { const P = stop(roadPath(r)); for (let i = 1; i < P.length; i++) km += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); for (const pts of [P, [...P].reverse()]) { const e = walk(pts); if (typeof e === 'string') blocked.push(`${r.id}: ${e}`); } }
  check(!blocked.length, `도로 ${D.ROADS.length}개(${(km / 1000).toFixed(1)}km)를 양방향으로 완주` + (blocked.length ? '\n     ' + blocked.join('\n     ') : ''));
  for (const [name, pts, y] of [
    ['정문에서 별빛성 앞마당까지 대로', [[0, 296], [0, 200], [0, 162], [8, 134], [15, 116], [8, 98], [0, 60], [0, 42], [20.2, 20.2], [28, 9.1], [29.4, 0], [28, -12], [20.5, -20.5], [0, -40], [0, -100], [0, -140]], 14], ['연못 다리', [[-142, 56], [-142, 99]], 3], ['선로 위 육교', [[-150, -38], [-150, -81]], 3.6],
    ['전망대와 서쪽 산책로', [[-206, -30], [-263, -30]], 8], ['성 서쪽 계단', [[-88, -205], [-58, -205]], 14], ['성 동쪽 길', [[72, -184], [66, -192], [56, -192]], 14], ['지하보도', [[-50, 160], [-20, 162], [20, 162], [50, 160]], .8],
    ['성에서 지하 별빛관', [[0, -200], [0, -150], [6, -110], [8, -90]], -8], ['공장에서 지하 별빛관', [[146, -126], [70, -126], [40, -126]], -8], ['공장 연결 통로', [[220, -189], [240, -189]], 2]])
    for (const p of [pts, [...pts].reverse()]) { const back = p !== pts, y0 = back && y !== undefined ? y + .2 : name.startsWith('성에서') ? 14.3 : name.startsWith('공장') ? 2.3 : undefined, e = walk(p, y0); check(typeof e !== 'string' && (back || Math.abs(e.y - y) < 1.2), `${name}${back ? ' (반대로)' : ''}${typeof e === 'string' ? ': ' + e : ` (도착 높이 ${e.y.toFixed(1)}m)`}`); }
  check(!park.missed.length, `정해진 소품이 모두 배치됨 ${park.missed.map(p => `(${p})`).join(' ')}`);
  for (const f of D.FACILITIES) { const w = f.warp, b = { x: w.x, y: w.y ?? surface(w.x, w.z), z: w.z }; const hit = world.resolve(b); check(!hit && world.ground(b.x, b.z, b.y), `지도 이동 위치: ${f.name}`); }
  const hs = []; for (let x = -270; x < 270; x += 6) for (let z = -250; z < 255; z += 6) hs.push(park.terrain.surface(x, z)); console.log(`지표 높이 ${Math.min(...hs).toFixed(1)}m ~ ${Math.max(...hs).toFixed(1)}m`);
}

function explore() {
  const key = (x, y, z) => `${x},${z},${Math.round(y / 2)}`, start = [D.START.x, .11, D.START.z], seen = new Map([[key(...start), start]]), q = [start];
  while (q.length) {
    const [x, y, z] = q.pop();
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const b = { x, y, z, surface: world.ground(x, z, y)?.id }; world.move(b, dx, dz);
      if (Math.hypot(b.x - x - dx, b.z - z - dz) > .05 || !b.grounded) continue;
      const k = key(x + dx, b.y, z + dz); if (!seen.has(k)) { const p = [x + dx, b.y, z + dz]; seen.set(k, p); q.push(p); }
    }
  }
  return [...seen.values()];
}
const interiors = [...D.BUILDINGS, { id: 'circus_tent', x: 178, z: 20, y: 4, w: 44, d: 44 }, ...D.ROOMS.map(r => ({ id: r.id, x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2, w: r.x1 - r.x0, d: r.z1 - r.z0, y: D.UNDER.floor, zone: 'starlight' }))];
const count = (cells, b) => cells.filter(([x, y, z]) => inBuilding(b, x, z, -1) && Math.abs(y - b.y) < 1.2).length, outside = c => c.filter(([x, y, z]) => y > -5 && !inPark(x, z)).length;
for (const mode of ['open', 'locked']) {
  if (only && only !== mode) continue;
  mode === 'open' ? locks.setAll(false) : locks.reset();
  const cells = explore(), name = mode === 'open' ? '해제' : '처음'; check(!outside(cells), `[${name}] 담장 밖으로 나갈 수 없음`);
  const bad = interiors.filter(b => (count(cells, b) > 0) !== (mode === 'open' || !b.zone)); check(!bad.length, `[${name}] 건물과 지하 방 ${interiors.length}곳: ${mode === 'open' ? '모두 진입' : `${interiors.filter(b => !b.zone).length}곳 진입, 나머지 차단`} ${bad.map(b => b.id).join(', ')}`);
  const lost = D.PLAZAS.filter(p => !cells.some(([x, y, z]) => inPlaza(p, x, z, -1) && Math.abs(y - p.y) < 1)); if (mode === 'open') check(!lost.length, `[${name}] 광장과 부지 ${D.PLAZAS.length}곳 도달 ${lost.map(p => p.id).join(', ')}`);
  console.log(`[${name}] 보행 가능 면적 ${cells.length.toLocaleString()}㎡`);
}
console.log(fail ? `실패 ${fail}건` : '모두 통과'); process.exit(fail ? 1 : 0);
