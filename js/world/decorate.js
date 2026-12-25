// 장식 배치. 도로, 문, 건물을 막지 않는 자리에만 놓습니다. 난수가 고정이라 매번 같은 결과가 나옵니다.
import * as D from '../data/park.js';
import * as P from './props.js';
import { Local, Structure } from './parts.js';
import { roadPath, segDist, inBuilding, doorPoints, inPlaza, inPark } from './layout.js';
import { trackPoints } from './landmarks.js';
import { inGateSite } from './gate.js';
import { inPlazaSite } from './plaza.js';
import { inCastleSite } from './castle.js';
import { inCarouselSite } from './carousel.js';
const { PI, sin, cos, hypot, abs, max, min, atan2 } = Math;

export function decorate(make, structures, gates, terrain) {
  let seed = 20261224; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = a => a[rnd() * a.length | 0], range = (a, b) => a + rnd() * (b - a);
  const H = (x, z) => terrain.surface(x, z), T = D.TERRACE;
  const base = structures.flatMap(s => s.colliders).filter(c => { if (c.type === 'ramp') return c.y1 > 0; const g = H(c.x, c.z); return c.y1 > g + .35 && c.y0 < g + 3 && c.y1 > 0; }), placed = D.FACILITIES.filter(f => !f.under).map(f => [f.warp.x, f.warp.z, 1]), missed = [];
  const chunks = new Map(), chunk = (x, z) => { const k = `props_${Math.floor(x / 90)}_${Math.floor(z / 90)}`; if (!chunks.has(k)) chunks.set(k, make(k)); return chunks.get(k); };
  // 소품은 높이 0에서 만든 뒤 그 자리의 지표 높이로 올린다
  const lifted = (target, y, fn) => { const t = new Structure(target.id); const r = fn(t); t.lift(y); target.append(t); return r; };

  const paths = D.ROADS.map(r => { const P = roadPath(r), xs = P.map(p => p[0]), zs = P.map(p => p[1]); return { r, P, x0: min(...xs), x1: max(...xs), z0: min(...zs), z1: max(...zs) }; });
  const roadGap = (x, z) => { let d = 60; for (const { r, P, x0, x1, z0, z1 } of paths) { if (max(x0 - x, x - x1, z0 - z, z - z1) - r.w / 2 > d) continue; for (let i = 1; i < P.length; i++) d = min(d, segDist(x, z, P[i - 1], P[i])[0] - r.w / 2); } return d; };
  const plaza = (x, z) => D.PLAZAS.find(p => inPlaza(p, x, z)), top = (x, z) => { const p = plaza(x, z); return p ? p.y + .11 : H(x, z); };
  const OLD = D.BUILDINGS.filter(b => !b.site || b.site === 'castle'), off = (x, z) => inGateSite(x, z) || inPlazaSite(x, z) || inCastleSite(x, z) || inCarouselSite(x, z);   // 정문과 중앙 광장과 별빛성과 회전목마 둘레는 따로 꾸민다
  const indoors = (x, z) => OLD.some(b => inBuilding(b, x, z, 1.5)) || hypot(x - 178, z - 20) < 36 || (abs(x) < 72 && z < -102 && z > -240) || hypot(x, z) < 27 || D.LOOKOUTS.some(l => hypot(x - l.x, z - l.z) < l.r + 1) || D.PONDS.some(p => hypot((x - p.x) / (p.rx + 3), (z - p.z) / (p.rz + 3)) < 1) || D.BRIDGES.some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1) || D.HOLES.some(h => x > h.x0 - 2 && x < h.x1 + 2 && z > h.z0 - 2 && z < h.z1 + 2);
  const doors = OLD.flatMap(doorPoints);
  const free = (x, z, r) => {
    if (!inPark(x, z, 2)) return false;
    for (const g of gates) if (hypot(x - g.x, z - g.z) < g.w / 2 + 3 + r) return false;
    for (const [dx, dz, w] of doors) if (hypot(x - dx, z - dz) < w / 2 + 2.5 + r) return false;
    for (const [px, pz, pr] of placed) if (hypot(x - px, z - pz) < r + pr + .8) return false;
    for (const c of base) { const dx = x - c.x, dz = z - c.z; if (c.type === 'cyl') { if (hypot(dx, dz) < c.r + r) return false; continue; }
      if (c.type === 'ramp') { if (x > c.x0 - r && x < c.x1 + r && z > c.z0 - r - 2 && z < c.z1 + r + 2) return false; continue; }
      const k = cos(c.rot), n = sin(c.rot), u = abs(dx * k - dz * n) - c.hw, v = abs(dx * n + dz * k) - c.hd; if (hypot(max(0, u), max(0, v)) < r) return false; }
    return true;
  };
  const put = (x, z, r, fn) => { if (!free(x, z, r)) return false; placed.push([x, z, r]); lifted(off(x, z) ? spare : chunk(x, z), top(x, z), s => fn(s, x, 0, z)); return true; }, spare = new Structure('spare');   // 정문 구역에 놓일 것은 만들기만 하고 버린다 (world/gate.js가 따로 꾸민다)
  const must = (x, z, r, fn) => { if (!put(x, z, r, fn)) missed.push([x, z]); };
  const lawn = (x, z, gap) => inPark(x, z, 2) && !plaza(x, z) && !indoors(x, z) && roadGap(x, z) > gap;

  // ── 시설마다 정해진 큰 장식 ─────────────────────────────
  must(-92, -30, 7, (s, x, y, z) => P.spiderRide(s, x, z, .4, 1.25, rnd)); must(-98, 36, 7, (s, x, y, z) => P.spiderRide(s, x, z, 1.7, .95, rnd)); must(94, 42, 7, (s, x, y, z) => P.spiderRide(s, x, z, 2.6, 1, rnd));
  must(-26, 116, 6, (s, x, y, z) => P.rocketFloat(s, x, y, z, .25)); must(25, 126, 4, (s, x, y, z) => P.clownFloat(s, x, y, z, PI + .35));
  const cz = new Structure('carousel_horses', 'carousel');   // 예전 말들. 난수 순서를 지키는 데만 쓴다 (지금의 탈것은 steeds.js)
  for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI, r = i % 2 ? 7 : 10.2, f = i === 5; P.horse(cz, cos(a) * r, .4, sin(a) * r, PI - a, pick([0x8d8577, 0x6f6a72, 0x857060]), f); }
  cz.emit(0, 6.4, 5, 0xc77dff, { flicker: .5, size: 5, power: 1.2 }); cz.emit(0, 20.4, 0, 0xffe2a0, { size: 5, power: 0 }); cz.lift(3.9);
  const wh = make('wheel_lights', 'wheel'); wh.only('ruin', () => { wh.emit(-166, 42, 5, 0xff1c24, { size: 46, power: 0, flicker: .06 }); wh.emit(-158, 5, 5, 0xff2028, { size: 9, power: 2.4, flicker: .2 }); wh.emit(-148, 4, -14, 0xff2028, { size: 5, power: 1.5, flicker: .2 }); }); wh.lift(6);
  // 정상: 회전목마의 전구 테두리, 관람차와 정문과 별빛성을 비추는 등
  cz.lift(-3.9); cz.only('bloom', () => { for (let i = 0; i < 96; i++) { const a = i / 96 * 2 * PI; for (const [r, y] of [[15.72, 10], [15.25, 7.55]]) cz.ball(cos(a) * r, y, sin(a) * r, .1, i % 2 ? 0xffe6b0 : 0xffa8bc, { glow: true, seg: 5 }); } for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; cz.emit(cos(a) * 9, 6.6, sin(a) * 9, i % 2 ? 0xffd08a : 0xffb0a0, { size: 6, power: 1.5 }); } }); cz.lift(3.9);
  wh.lift(-6); wh.only('bloom', () => { for (const [x, z, c] of [[-150, 18, 0xffb0d0], [-150, -8, 0xa8d8ff], [-146, 5, 0xffdc9a]]) wh.emit(x, 4, z, c, { size: 7, power: 1.6 }); wh.emit(-166, 42, 5, 0x9a6a88, { size: 44, power: 0 }); }); wh.lift(6);
  // 멀리서도 별빛성이 보이도록 성탑 창에 남은 희미한 불빛
  const cl = make('castle_lights', 'castle'); cl.emit(0, 58, -196, 0x4a62c8, { size: 44, power: 0 });
  for (const [x, z] of [[-28, -163], [28, -163]]) for (const y of [34, 41]) cl.emit(x, y, z + 6.3, y > 40 ? 0xffc47a : 0x9fb4ff, { size: 2.4, power: 0, flicker: .2 });
  for (const [x, y] of [[-7, 40], [7, 40], [0, 45], [-3, 54], [3, 54]]) cl.emit(x, y, y > 50 ? -176.8 : -173.7, 0xffc47a, { size: 2.4, power: 0, flicker: .25 });
  cl.only('bloom', () => { for (const [x, y, z, c] of [[-28, 14, -152, 0xb8a0ff], [28, 14, -152, 0xb8a0ff], [0, 12, -152, 0xffd9a0], [-14, 26, -158, 0x9fc4ff], [14, 26, -158, 0x9fc4ff], [0, 46, -168, 0xffc0e0]]) cl.emit(x, y, z, c, { size: 14, power: y < 20 ? 2 : 0 }); });
  for (const x of [-25, 25]) must(x, -91, 3.8, (s, a, y, z) => P.fountain(s, a, y, z));

  // 판매대
  for (const [x, z, yaw, o] of [
    [-37, 20, 1.9, { light: 0xff3f8e, text: '유령 과녁' }], [40, 14, -1.9, { a: 0x9c6a24, text: '솜사탕' }], [-40, -14, 1.2, { a: 0x2e5a60, text: '사격장' }], [40, -14, -1.2, { light: 0x36c8a8, a: 0x2e5a60, text: '행운의 뽑기' }],
    [-54, 94, .5, { a: 0x9c6a24, text: '팝콘' }], [48, 147, PI + .4, { a: 0x8a2f4a, text: '가면 가게' }], [-40, 176, PI / 2, { light: 0xffa040, a: 0x9c3a24, text: '기념품' }], [40, 176, -PI / 2, { a: 0x5a3a70, text: '풍선' }],
    [-186, -28, .5, { a: 0x8a2f2f, text: '핫도그' }], [-200, 26, 2, { light: 0xff4a30, a: 0x8a2f2f, text: '사과 사탕' }], [160, -17, .4, { a: 0x9c6a24, text: '가면 뽑기' }], [213, 0, -1.9, { light: 0xff3f8e, text: '물풍선' }]])
    must(x, z, 3, (s, a, y, b) => P.stall(s, a, y, b, yaw, o));

  // 길 안내 표지판. yaw는 글자 면이 향하는 방향
  must(-11, 40, .5, (s, x, y, z) => P.signpost(s, x, y, z, [['← 대관람차', 0], ['귀신의 집 ↙', .5], ['↑ 별빛성', 0], ['서커스장 →', 0]]));
  must(12, 147, .5, (s, x, y, z) => P.signpost(s, x, y, z, [['↑ 회전목마', 0], ['오락실 →', 0]]));

  // 만국기: 대로와 광장 위
  const flags = make('bunting'), hang = (y, ...a) => lifted(flags, y, s => P.bunting(s, ...a));
  for (const z of [56, 66, 86]) hang(H(0, z), [-10.5, 7, z], [10.5, 6.6, z + 2], rnd);
  for (const z of [176, 188]) hang(2, [-12, 7, z], [12, 6.6, z + 3], rnd);
  for (const z of [-54, -62, -76]) hang(H(0, z), [-9.5, 7, z], [9.5, 7, z - 2], rnd);
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI; hang(3, [cos(a) * 15, 13.5, sin(a) * 15], [cos(a) * 46, 5.6, sin(a) * 46], rnd, { sag: 2.4, poles: false }); flags.cyl(cos(a) * 46, 3, sin(a) * 46, .1, 5.8, 0x35373e, { seg: 10, r1: .07 }); }
  for (const e of [-1, 1]) lifted(spare, 0, s => P.bunting(s, [-46 * e, 6.5, 218], [46 * e, 6.5, 240], rnd, { sag: 3 }));
  for (const c of [...flags.colliders, ...spare.colliders]) placed.push([c.x, c.z, .3]);

  // 인형과 장난감
  must(109, -56, 1.3, (s, x, y, z) => P.teddy(s, x, y, z, -PI / 2 + .3, 1.4)); must(108, -84, 1, (s, x, y, z) => { P.doll(s, x, y, z, -PI / 2, 1.6); s.box(x, y, z, .9, 2, .9, 0, { visible: false }); });
  must(138, -160, 2.2, (s, x, y, z) => P.teddy(s, x, y, z, -PI / 2, 2.6, 0x4a4038));
  for (const [x, z, k] of [[139, -190, 2], [137, -194, 1.6], [117, -156, 1.8], [114, -195, 2.2]]) must(x, z, k * .7, (s, a, y, b) => P.toyBlock(s, a, y, b, rnd(), k, pick([0x8a3a3a, 0x3f5f80, 0x8a753c])));
  must(180, 222, 2.6, (s, x, y, z) => P.van(s, x, y, z, 1.2));

  // 가로등: 길을 따라 좌우 번갈아. 대부분 꺼졌거나 깜빡인다
  for (const r of D.ROADS) {
    if (r.lane) continue; const pts = roadPath(r), main = r.kind !== 'path' && r.kind !== 'service', gap = main ? 22 : 44; let carry = gap * .4, side = 1;
    for (let i = 1; i < pts.length; i++) {
      const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len; let d = carry;
      for (; d < len; d += gap) {
        side = -side; const o = side * (r.w / 2 + 1), x = ax + ux * d - uz * o, z = az + uz * d + ux * o; if (roadGap(x, z) < .5 || indoors(x, z)) continue;
        const v = rnd(), state = main ? (v < .42 ? 'on' : v < .65 ? 'flicker' : v < .9 ? 'off' : 'fallen') : (v < .22 ? 'on' : v < .42 ? 'flicker' : v < .85 ? 'off' : 'fallen');
        put(x, z, .4, (s, a, y, b) => P.lamp(s, a, y, b, atan2(uz * side, -ux * side), { state: plaza(a, b) && state === 'fallen' ? 'off' : state }));
      }
      carry = d - len;
    }
  }
  // 광장 둘레: 벤치, 쓰레기통, 가로등, 잡동사니
  for (const p of D.PLAZAS) {
    const n = Math.round((p.r ? 2 * PI * p.r : 2 * (p.w + p.d)) / 9);
    for (let i = 0; i < n; i++) {
      let x, z, yaw; const t = (i + .5) / n;
      if (p.r) { const a = t * 2 * PI; x = p.x + cos(a) * (p.r - 2.5); z = p.z + sin(a) * (p.r - 2.5); yaw = -a - PI / 2; }
      else { let q = t * 2 * (p.w + p.d), w = p.w / 2 - 1.8, h = p.d / 2 - 1.8; if (q < p.w) [x, z, yaw] = [p.x - w + q / p.w * 2 * w, p.z - h, 0]; else if ((q -= p.w) < p.d) [x, z, yaw] = [p.x + w, p.z - h + q / p.d * 2 * h, -PI / 2]; else if ((q -= p.d) < p.w) [x, z, yaw] = [p.x + w - q / p.w * 2 * w, p.z + h, PI]; else [x, z, yaw] = [p.x - w, p.z + h - (q - p.w) / p.d * 2 * h, PI / 2]; }
      if (roadGap(x, z) < 1.2) continue;
      put(x, z, 1.3, (s, a, y, b) => { const v = rnd();
        if (v < .34) { P.bench(s, a, y, b, yaw, rnd() < .4); if (rnd() < .3) P.balloon(s, a + .9, y + .5, b); }
        else if (v < .5) P.bin(s, a, y, b, rnd() * 6, rnd() < .5); else if (v < .68) P.lamp(s, a, y, b, yaw, { state: pick(['on', 'flicker', 'off', 'off']) });
        else if (v < .78) P.crates(s, a, y, b, rnd() * 6); else if (v < .86) P.barrel(s, a, y, b); else P.rubble(s, a, y, b, rnd); });
    }
  }
  // 전봇대와 늘어진 전선: 외곽 담장을 따라
  const poleRow = (pts, yaw) => { let prev = null; for (const [x, z] of pts) { if (roadGap(x, z) < .4 || !free(x, z, .3)) { prev = null; continue; } placed.push([x, z, .4]); const s = chunk(x, z), y = H(x, z), now = lifted(s, y, t => P.utilityPole(t, x, z, yaw, range(-.9, .9))).map(p => [p[0], p[1] + y, p[2]]); if (prev) now.forEach((p, i) => P.wire(s, prev[i], p, range(1, 2.6))); prev = now; } };
  const line = (a, b, step) => { const o = []; for (let v = a; v <= b; v += step) o.push(v); return o; };
  poleRow(line(-215, 235, 32).map(z => [-275.5, z]), 0); poleRow(line(-215, 235, 32).map(z => [276, z]), 0); poleRow(line(-255, 255, 32).map(x => [x, -256]), PI / 2); poleRow(line(-122, -74, 24).map(x => [x, 17]), PI / 2);

  // 무덤과 유령 열차
  for (let i = 0; i < 110; i++) { const x = range(-211, -118), z = i < 60 ? range(107, 121) : range(164, 186); if (lawn(x, z, .8)) put(x, z, .9, (s, a, y, b) => P.tomb(s, a, b, range(-.25, .25), rnd)); }
  const track = trackPoints(8), tr = make('ghost_cars', 'train');
  for (const i of [6, 9, 12]) { const p = track[i], q = track[i + 1]; P.trainCar(tr, p[0], p[1] + .05, p[2], atan2(q[0] - p[0], q[2] - p[2]), i === 12); }

  // 숲: 귀신의 집 둘레와 도로 사이 녹지의 죽은 나무
  const plant = (n, x0, x1, z0, z1) => { for (let i = 0, k = 0; i < n * 9 && k < n; i++) { const x = range(x0, x1), z = range(z0, z1); if (lawn(x, z, 1.8) && put(x, z, 1.1, (s, a, y, b) => P.tree(s, a, b, rnd))) k++; } };
  plant(46, -213, -90, 106, 187); plant(26, -258, -218, 80, 190); plant(14, -215, -140, 194, 236); plant(12, 215, 262, 84, 165); plant(180, -274, 274, -255, 256);
  for (let i = 0; i < 90; i++) { const x = range(-274, 274), z = range(-255, 255); if (lawn(x, z, 1.5)) put(x, z, 1.3, (s, a, y, b) => rnd() < .6 ? P.rubble(s, a, y, b, rnd) : rnd() < .5 ? P.crates(s, a, y, b, rnd() * 6) : P.barrel(s, a, y, b)); }

  interiors(make, rnd, pick);

  // 화면 전용 흩뿌림 (충돌 없음): 잡초, 웅덩이, 종이 쓰레기
  const grass = [], puddles = [], litter = [];
  for (let i = 0; i < 12000 && grass.length < 4200; i++) { const x = range(-278, 278), z = range(-258, 258); if (lawn(x, z, .3) && (roadGap(x, z) < 6 || rnd() < .5)) grass.push([x, H(x, z) - .03, z, range(.5, 1.25), rnd() * 6]); }
  const spot = () => { if (rnd() < .65) { const p = pick(D.PLAZAS), r = p.r ? p.r * .7 : 0; return [p.x + range(-1, 1) * (r || p.w / 2 - 3), p.z + range(-1, 1) * (r || p.d / 2 - 3)]; } const { P } = pick(paths), i = 1 + (rnd() * (P.length - 1) | 0), t = rnd(), a = P[i - 1], b = P[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };
  const flat = (x, z) => plaza(x, z) || max(...[[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].map(([a, b]) => abs(H(x + a, z + b) - H(x, z)))) < .03, skin = (x, z) => plaza(x, z) ? top(x, z) + .008 : H(x, z) + .1;
  for (let i = 0; i < 230; i++) { const [x, z] = spot(); if (!indoors(x, z) && flat(x, z)) puddles.push([x, skin(x, z) + .004, z, range(.6, 2.1), rnd() * 6]); }
  for (let i = 0; i < 800; i++) { const [x, z] = spot(), a = x + range(-3, 3), b = z + range(-3, 3); if (!indoors(a, b)) litter.push([a, skin(a, b) + .02, b, range(.12, .3), rnd() * 6]); }
  const out = a => a.filter(([x, , z]) => !off(x, z)); return { grass: out(grass), puddles: out(puddles), litter: out(litter), missed };
}

// 간단한 실내 소품. 건물별 테마만 잡아 두고 가운데 동선은 비워 둔다
function interiors(make, rnd, pick) {
  const Y = .14, room = (id, dx = 0, dz = 0) => { const b = D.BUILDINGS.find(b => b.id === id), s = make(id + '_props', b.facility); todo.push([s, b.y, dx, dz]); return [s, b]; }, todo = [];
  { const [s] = room('arcade_hall'), c = [0xff3f8e, 0x35c9ff, 0x59ff9a, 0xffb040]; for (const z of [118, 124, 136, 142]) for (let i = 0; i < 9; i++) if (rnd() < .85) P.cabinet(s, 142 + i * 4, Y, z, z < 130 ? 0 : PI, pick(c), rnd() < .3); s.emit(160, 6, 130, 0x35c9ff, { size: 0, power: .5, flicker: .5 }); }
  { const [s] = room('doll_house', 6); for (const z of [-84.5, -55.5]) for (let i = 0; i < 6; i++) { const x = 114 + i * 5, f = z < -70 ? 0 : PI; P.shelf(s, x, Y, z, f, 3.6, 2.4, .8); for (let k = 0; k < 3; k++) P.doll(s, x - 1.1 + k * 1.1, Y + 2.4, z, f, .8, pick([0x7d3a55, 0x4a5a7d, 0x7d6a3a])); }
    P.teddy(s, 140, Y, -70, -PI / 2, 2.2, 0x6a4a50); /* 가운데의 일곱 인형은 몸을 돌릴 수 있도록 play/exhibitkit.js의 RING이 같은 자리에 그린다 */ s.emit(128, 4.5, -70, 0xff9ac0, { flicker: .4, size: 3, power: .8 }); }
  { const [s] = room('haunted_house', 0, 2); for (const x of [-190, -183, -167, -160]) for (const z of [124, 156]) { P.coffin(s, x, Y, z); }
    for (const [x, z] of [[-186, 134], [-186, 146], [-164, 134], [-164, 146]]) { P.candelabrum(s, x, Y, z); s.emit(x, Y + 1.95, z, 0xff9a40, { flicker: .45, size: 1.4, power: .6 }); } s.box(-193, Y, 140, .6, 4.5, 5, 0x2a1c24); s.sign({ art: 'skull', x: -192.6, y: 3, z: 140, w: 3, h: 3, side: 'e' }); }
  { const [s] = room('toy_factory'); for (const z of [-190, -160]) { P.conveyor(s, 188, Y, z, 56, .9, 2); for (let i = 0; i < 12; i++) P.doll(s, 164 + i * 4.4, Y + .9, z, rnd() * 6, .7 + rnd() * .3, pick([0x7d3a55, 0x4a5a7d, 0x7d6a3a])); }
    for (let i = 0; i < 5; i++) { P.robotArm(s, 168 + i * 9, Y, -193.5); } P.teddy(s, 220, Y, -168, -PI / 2, 3); for (const [x, z] of [[170, -175], [200, -175]]) s.emit(x, 8, z, 0xff5030, { flicker: .3, size: 3, power: 1.2 }); }
  { const [s] = room('factory_store', 0, -1); for (let i = 0; i < 6; i++) { P.crates(s, 216 + i * 4.2, Y, -134, 0); P.crates(s, 216 + i * 4.2, Y, -116, .4); } }
  { const [s] = room('staff_office', 0, -2); for (let i = 0; i < 7; i++) P.locker(s, 211 + i * 1.1, Y, 222, PI, 0x6c7a7c + (i % 2) * 0x060606); for (const x of [212, 220]) { P.desk(s, x, Y, 211, x === 212); } s.emit(212, 1.6, 211.8, 0x7fd8c0, { flicker: .6, size: 1.6, power: .7 }); }
  { const [s] = room('train_station'); for (const x of [-162, -154, -146, -138]) for (const z of [-140, -120]) P.bench(s, x, Y, z, z < -130 ? 0 : PI, rnd() < .5); s.emit(-150, 6, -130, 0x50ff90, { flicker: .7, size: 2.5, power: .8 }); }
  { const [s] = room('castle_hall'); todo.at(-1)[1] -= 4;  for (const x of [-20, -12, 12, 20]) for (const z of [-200, -186, -172]) P.column(s, x, 4 + Y, z, 17.8); for (const x of [-16, 16]) for (const z of [-193, -179]) s.poly([[x - 1.5, 17, z], [x + 1.5, 17, z], [x + 1.5, 8.5, z], [x, 7, z], [x - 1.5, 8.5, z]], 0x5a3f78, { mat: 'fabric' }); for (const x of [-12, 12]) s.emit(x, 9, -179, 0x8fa0ff, { flicker: .25, size: 2.5, power: 1 });
    for (const x of [-18, 18]) s.poly([[x - 1.6, 19, -162.7], [x + 1.6, 19, -162.7], [x + 1.6, 11, -162.7], [x, 9.5, -162.7], [x - 1.6, 11, -162.7]], 0x6a3f6a, { mat: 'fabric' }); }
  { const s = make('circus_props', 'circus', 'deck'); todo.push([s, 4, 0, 0]); for (let i = 0; i < 26; i++) { const a = i / 26 * 2 * PI; if (abs(sin(a)) < .3) continue; for (let k = 0; k < 4; k++) s.box(178 + cos(a) * (20 + k * 2.2), .12, 20 + sin(a) * (20 + k * 2.2), 2.2, .5 + k * .45, 5 + k * .5, 0x4a2a2e + (k % 2) * 0x0a0a0a, { rot: -a }); }
    s.colliders.push({ type: 'cyl', id: s.id, x: 178, z: 20, r: 1.6, y0: .12, y1: 1.02 }); s.lathe(178, .12, 20, [[1.62, 0], [1.62, .12], [1.5, .16], [1.26, .74], [1.34, .78], [1.34, .9], [0, .9]], 0x9a3640, { seg: 24, mat: 'siding' }); P.teddy(s, 178, 1.02, 20, -PI / 2, .9, 0x7a7068); for (const dz of [-1, 1]) s.limb([184, 17, 20 + dz], [184, 8, 20 + dz], .03, .03, 0x8a8070, { seg: 3 }); s.limb([184, 8, 19], [184, 8, 21], .06, .06, 0x8a8070);
    s.emit(178, 9, 20, 0xffc070, { flicker: .3, size: 4, power: 1.6 }); for (const [x, z] of [[170, 13], [186, 28]]) P.balloon(s, x, .12, z); }
  { const s = make('starlight_props', 'starlight', 'concrete'), F = D.UNDER.floor; for (let i = 0; i < 260; i++) s.emit(-58 + rnd() * 116, -2.6, -143 + rnd() * 86, pick([0xaec4ff, 0xfff0c0, 0xc8a8ff]), { size: .35 + rnd() * .4, power: 0, flicker: .3 });
    for (const [x, z] of [[-30, -120], [30, -120], [0, -100], [-30, -75], [30, -75], [-82, -123], [-82, -77]]) { s.colliders.push({ type: 'cyl', id: s.id, x, z, r: 1.2, y0: F, y1: F + 1 }); s.lathe(x, F, z, [[1.2, 0], [1.2, .15], [1, .22], [.8, .3], [.62, .7], [.75, .82], [.95, .9], [.95, 1], [.4, 1.02], [.32, 1.2], [.5, 1.3]], 0x6a7098, { seg: 20 }); s.ball(x, F + 1.7, z, .55, 0x8fa0ff, { glow: true, seg: 18 }); s.emit(x, F + 1.8, z, 0x7f94ff, { flicker: .2, size: 3, power: 1 }); }
    for (const [x, z] of [[-45, -135], [48, -62], [-90, -140], [-70, -60], [20, -135]]) P.doll(s, x, F, z, rnd() * 6, 1.1, 0x3a4070); for (const x of [75, 95, 115]) s.emit(x, -2.4, -125, 0xff5040, { flicker: .8, size: 1.4, power: .7 }); }
  for (const [s, y, dx, dz] of todo) s.lift(y).move(dx, dz);
}
