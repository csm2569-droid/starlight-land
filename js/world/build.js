// 배치 데이터 → 구조물 목록. 화면과 충돌이 같은 결과를 공유합니다.
import * as D from '../data/park.js';
import { Structure, subtractRects, spans, slab } from './parts.js';
import { Terrain } from './terrain.js';
import { roadPath, segDist, inBuilding } from './layout.js';
import * as L from './landmarks.js';
import { decorate } from './decorate.js';
import { buildGate, oldGate } from './gate.js';
import { buildPlaza } from './plaza.js';
import { buildCastle, hillFill } from './castle.js';
import { carousel, buildCarousel } from './carousel.js';
import { buildThrill } from './thrill.js';
import { styleOf, facade, roof, inside, windowUnit } from './facade.js';
import { Local } from './parts.js';

const C = { plaza: 0x77747a, lot: 0x3f4044, plot: 0x6d6250, road: 0x515057, path: 0x6f6555, avenue: 0x5e5c64, service: 0x46474a, wall: 0x54494b, stoneWall: 0x5d5a58, iron: 0x3a3d46,
  terrace: 0x5c6178, terraceTop: 0x7d8098, under: 0x464a63, underWall: 0x5a5f80, stone: 0x6d7088, window: 0x141824, rock: 0x4c4a48 };
const T = .5; // 벽 두께
const { PI, sin, cos, hypot, atan2, min, max } = Math;

export function buildPark() {
  const structures = [], gates = [], terrain = new Terrain(), H = (x, z) => terrain.at(x, z);
  const make = (id, facility, mat) => { const s = new Structure(id, facility, mat); structures.push(s); return s; };

  castleHill(make, H);
  ground(make, H);
  for (const f of D.FENCES) fence(make(f.id, null, f.style === 'wall' ? 'brick' : 'ashlar'), f, gates, H);
  roadsideWalls(make, H);
  for (const r of D.ROCKS) rocks(make(r.id), r, H);
  bridges(make, H);
  for (const b of D.BUILDINGS) if (!b.site) { const s = make(b.id, b.facility); s.neat = b.zone === 'castle'; (b.round ? roundBuilding : building)(s, b, gates); }
  underground(make);
  yards(make, H);
  for (const g of D.FREE_GATES) gates.push({ ...g });

  const at = (id, facility, y, fn) => { const s = make(id, facility); fn(s); s.lift(y); };   // 기준 높이 0에서 만든 뒤 제자리로 올린다
  at('carousel', 'carousel', 3.9, carousel);
  at('ferris_wheel', 'wheel', 6, L.wheel); at('ferris_rotor', 'wheel', 6, L.wheelRotor); const cabins = [0, 1, 2].map(i => { const s = new Structure('ferris_cabin' + i, 'wheel'); L.wheelCabin(s, i); return s; }); const doors = [0, 1, 2].map(i => [new Structure('ferris_open' + i, 'wheel'), new Structure('ferris_door' + i, 'wheel')]); doors.forEach(([a, b], i) => { L.wheelCabin(a, i, true); L.wheelDoor(b, i); });
  at('circus_tent', 'circus', 4, L.circus);
  at('haunted_tower', 'haunted', 1.5, L.hauntedTower);
  at('doll_turret', 'doll', 5, L.dollTurret);
  at('factory_stacks', 'factory', 2, L.factoryStacks);
  // 선로 기둥은 길과 건물을 피한다
  const clear = (x, z) => D.ROADS.every(r => { const P = roadPath(r); for (let i = 1; i < P.length; i++) if (segDist(x, z, P[i - 1], P[i])[0] < r.w / 2 + .8) return false; return true; }) && !D.BUILDINGS.some(b => inBuilding(b, x, z, .8)) && hypot(x + 150, z + 59) > 5;
  L.ghostTrack(make('ghost_track', 'train'), H, clear);
  const stands = new Structure('parade_stands'); L.paradeStands(stands); stands.lift(2);   // 예전 관람석. 장식 배치의 난수 순서를 지키는 데만 쓴다
  const hall = new Structure('castle_hall'), towers = new Structure('castle_towers'), wall = new Structure('rocks_castle_w'); building(hall, { ...D.BUILDINGS.find(b => b.id === 'castle_hall'), h: 18 }, []); L.castleTowers(towers); towers.lift(10); rocks(wall, { ...D.ROCKS.find(r => r.id === wall.id), pts: [[-65, -126], [-65, -197]] }, H);   // 예전 성과 암벽도 마찬가지
  const scatter = decorate(make, [...structures.filter(s => s.id !== wall.id), oldGate(new Structure('old_gate')), stands, hall, towers, wall], gates, terrain);   // 장식. 이 줄을 지우면 뼈대만 남습니다
  buildGate(make, structures, terrain, scatter, D.BUILDINGS);   // 정문 구역은 장식이 끝난 뒤에 따로 짓는다
  buildPlaza(make, structures, scatter);   // 중앙 광장도 같은 방식
  buildCastle(make, structures, scatter);   // 별빛성도 같은 방식
  buildCarousel(make, structures, scatter);   // 회전목마 둘레도 같은 방식
  buildThrill(make, structures, H);   // 롤러코스터, 드롭 타워, 찻잔
  at('wheel_deck', 'wheel', 6, L.wheelDeck);   // 관람차 승강장
  return { structures, gates, terrain, cabins, doors, ...scatter };
}

// 별빛성이 서 있는 높은 언덕과 지하로 내려가는 계단 입구
function castleHill(make, H) {
  const t = make('castle_terrace', 'castle', 'ashlar'), R = D.TERRACE, y = R.top, hole = D.HOLES[0]; t.neat = true;
  hillFill(t, hole.shaft, 0x8f897c);   // 언덕 속. 성의 지하층 자리를 비운다
  for (const r of subtractRects(R, [hole])) slab(t, r, y - .6, y, 0xa8a294, { mat: 'paver' });
  const rail = (x0, x1, z0, z1) => slab(t, { x0, x1, z0, z1 }, y, y + 1.1, 0xc4bcaa);
  rail(R.x0, -11, R.z1 - T, R.z1); rail(11, R.x1, R.z1 - T, R.z1); rail(R.x0, R.x1, R.z0, R.z0 + T);
  rail(R.x1 - T, R.x1, R.z0, -195); rail(R.x1 - T, R.x1, -189, R.z1);
  rail(R.x0, R.x0 + T, R.z0, -209); rail(R.x0, R.x0 + T, -201, R.z1);
  // 언덕을 받치는 버팀벽
  for (let x = R.x0 + 6; x < R.x1; x += 12) for (const [z, k] of [[R.z0, -1], [R.z1, 1]]) if (k < 0 || Math.abs(x) > 14) t.box(x, 0, z + k * .5, 2, y, 1.4, 0xaaa394);
  for (let z = R.z0 + 8; z < R.z1; z += 14) if (Math.abs(z + 205) > 7 && Math.abs(z + 192) > 6) for (const k of [-1, 1]) t.box(k * (R.x1 + .3), 0, z, 1.2, y, 2, 0xaaa394);

  const s = make('shaft_rails', null, 'ashlar'), h = hole, f = D.HOLES[1];
  for (const x of [h.x0 - .2, h.x1 + .2]) s.box(x, y, (h.z0 + h.z1) / 2, .4, 1.1, h.z1 - h.z0, C.stone);
  s.box(0, y, h.z1 + .2, 8.8, 1.1, .4, C.stone);
  for (const z of [f.z0 - .2, f.z1 + .2]) s.box((f.x0 + f.x1) / 2, D.UNDER.ceil, z, f.x1 - f.x0, f.top + 1.1 - D.UNDER.ceil, .4, C.stone);
  s.box(f.x0 - .2, D.UNDER.ceil, (f.z0 + f.z1) / 2, .4, f.top + 1.1 - D.UNDER.ceil, f.z1 - f.z0 + .8, C.stone);

  for (const r of D.RAMPS) {
    const q = make(r.id, null, 'ashlar'); const tone = r.tone ?? C.stone; if (r.tone) q.neat = true; if (r.bare) q.colliders.push({ type: 'ramp', ...r }); else q.ramp(r, tone, { mat: 'concrete' });
    if (!r.sides) continue;
    const n = 4, ns = r.dir === 'n' || r.dir === 's', a0 = ns ? r.z0 : r.x0, a1 = ns ? r.z1 : r.x1; // 난간벽도 계단을 따라 층층이 오른다
    for (let i = 0; i < n; i++) {
      const p0 = a0 + (a1 - a0) * i / n, p1 = a0 + (a1 - a0) * (i + 1) / n, up = r.dir === 's' || r.dir === 'e' ? (i + 1) / n : 1 - i / n, top = r.y0 + (r.y1 - r.y0) * up + 1;
      for (const e of ns ? [r.x0 - .25, r.x1 + .25] : [r.z0 - .25, r.z1 + .25]) { const [x, z] = ns ? [e, (p0 + p1) / 2] : [(p0 + p1) / 2, e], base = min(r.y0, H(x, z)) - 1; ns ? q.box(x, base, z, .5, top - base, p1 - p0, tone) : q.box(x, base, z, p1 - p0, top - base, .5, tone); }
    }
  }
}

// 광장, 부지, 도로. 도로는 지형 위에 얹은 얇은 표면이고 발판은 지형이 맡는다
function ground(make, H) {
  for (const p of D.PLAZAS) {
    const s = make(p.id, null, p.kind === 'lot' ? 'asphalt' : p.kind === 'plot' ? 'dirt' : 'paver'), c = C[p.kind ?? 'plaza'];
    if (p.r) { s.cyl(p.x, p.y - .5, p.z, p.r, .61, c, { seg: p.r > 20 ? 64 : 28 }); if (p.kind === 'plot') s.torus(p.x, p.y + .15, p.z, p.r - .4, .16, C.stone, { axis: 'y', mat: 'concrete' }); }
    else s.box(p.x, p.y - .5, p.z, p.w, .61, p.d, c);
  }
  for (const q of D.STEPS) { const s = make(q.id, null, 'paver'); q.rings.forEach((r, i) => s.cyl(q.x, q.y, q.z, r, q.rise * (i + 1), i % 2 ? C.plaza : C.stone, { seg: 48 })); }
  for (const p of D.PONDS) { const s = make(p.id), pts = []; for (let i = 0; i < 40; i++) { const a = -i / 40 * 2 * PI; pts.push([p.x + cos(a) * p.rx * 1.05, p.water, p.z + sin(a) * p.rz * 1.05]); } s.poly(pts, 0x1c2a34, { mat: 'glass' }); const rim = []; for (let i = 0; i <= 44; i++) { const a = i / 44 * 2 * PI; rim.push([p.x + cos(a) * (p.rx + 2), p.z + sin(a) * (p.rz + 1.6)]); } railing(s, rim, H); }
  const lift = { service: .045, path: .055, road: .07, avenue: .085 };
  D.ROADS.forEach((r, n) => {
    const s = make(r.id), P = roadPath(r), up = lift[r.kind] + (n % 6) * .002, pos = [], idx = [], edge = [], across = [0, .7, ...Array.from({ length: Math.max(1, Math.round(r.w / 3) - 1) }, (_, i, n = Math.max(1, Math.round(r.w / 3) - 1)) => r.w * (i + 1) / (n + 1)), r.w - .7, r.w], cols = across.length - 1;
    const put = (x, z, e) => { pos.push(x, H(x, z) + up, z); edge.push(e); return edge.length - 1; }, dir = i => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    let last = null;
    const row = (x, z, ux, uz) => { const now = []; for (let c = 0; c <= cols; c++) { const o = across[c] - r.w / 2; now.push(put(x - uz * o, z + ux * o, c && c < cols ? 1 : 0)); } if (last) for (let c = 0; c < cols; c++) idx.push(last[c], last[c + 1], now[c], now[c], last[c + 1], now[c + 1]); last = now; };
    for (let i = 0; i < P.length - 1; i++) {
      const [x, z] = P[i], [x2, z2] = P[i + 1], len = hypot(x2 - x, z2 - z), k = max(1, Math.round(len / 1.8)), flat = [(x2 - x) / len, (z2 - z) / len], d0 = r.curve ? dir(i) : flat, d1 = r.curve ? dir(i + 1) : flat;
      if (!r.curve) last = null;
      for (let j = r.curve && i ? 1 : 0; j <= k; j++) { const t = j / k; row(x + (x2 - x) * t, z + (z2 - z) * t, d0[0] + (d1[0] - d0[0]) * t, d0[1] + (d1[1] - d0[1]) * t); }
    }
    for (const [x, z] of r.curve ? [P[0], P.at(-1)] : P) { const c = put(x, z, 1), ring = []; for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; ring.push(put(x + cos(a) * r.w / 2, z + sin(a) * r.w / 2, 0)); } ring.forEach((v, i) => idx.push(c, ring[(i + 1) % 16], v)); }
    s.part({ shape: 'mesh', pos, idx, edge, color: C[r.kind] }, { mat: { avenue: 'paver', road: 'asphalt', service: 'asphalt', path: 'dirt' }[r.kind] });
  });
}

function railing(s, pts, H, { h = 1.1, skip = () => false, y } = {}) {
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], mx = (ax + bx) / 2, mz = (az + bz) / 2; if (skip(mx, mz)) continue;
    const ya = y ?? H(ax, az), yb = y ?? H(bx, bz), len = hypot(bx - ax, bz - az), rot = atan2(-(bz - az), bx - ax);
    s.limb([ax, ya - .1, az], [ax, ya + h, az], .06, .06, C.iron, { seg: 8 }); s.detail(() => s.ball(ax, ya + h + .05, az, .09, C.iron, { seg: 8 }));
    for (const k of [.5, 1]) s.limb([ax, ya + h * k, az], [bx, yb + h * k, bz], k < 1 ? .03 : .045, k < 1 ? .03 : .045, C.iron, { seg: 6 });
    s.box(mx, min(ya, yb) - .5, mz, len + .1, Math.abs(ya - yb) + h + .5, .15, 0, { rot, visible: false });
  }
}
// 길을 따라가는 난간과 귀신의 집 진입로의 높은 돌담
function roadsideWalls(make, H) {
  const gap = (x, z, self) => { let d = 1e9; for (const r of D.ROADS) if (r !== self) { const P = roadPath(r); for (let i = 1; i < P.length; i++) d = min(d, segDist(x, z, P[i - 1], P[i])[0] - r.w / 2); } return d; };
  for (const r of D.ROADS) {
    if (!r.rail && !r.lane) continue; const P = roadPath(r), s = make(r.id + '_side', null, 'ashlar');
    for (const side of r.lane ? [-1, 1] : [r.rail]) {
      const o = side * (r.w / 2 + (r.lane ? .35 : .4)), pts = P.map((p, i) => { const a = P[max(0, i - 1)], b = P[min(P.length - 1, i + 1)], u = i && [p[0] - a[0], p[1] - a[1]], v = i < P.length - 1 && [b[0] - p[0], b[1] - p[1]], n = w => { const l = hypot(...w); return [-w[1] / l, w[0] / l]; }, m = u && v ? [n(u), n(v)] : [n(u || v)], q = m.length > 1 ? [(m[0][0] + m[1][0]) / 2, (m[0][1] + m[1][1]) / 2] : m[0], l2 = q[0] ** 2 + q[1] ** 2; return [p[0] + q[0] / l2 * o, p[1] + q[1] / l2 * o]; });
      if (!r.lane) { railing(s, pts, H, { skip: (x, z) => gap(x, z, r) < .6 || D.PLAZAS.some(p => p.r ? hypot(x - p.x, z - p.z) < p.r : Math.abs(x - p.x) < p.w / 2 && Math.abs(z - p.z) < p.d / 2) || x < 64 && z < -180 }); continue; }
      for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], len = hypot(bx - ax, bz - az), n = max(1, Math.round(len / 4)); for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (gap(x, z, r) < .3 || z < 98 || D.PLAZAS.some(p => p.id === 'haunted_plaza' && x < p.x + p.w / 2)) continue; s.box(x, H(x, z) - 1, z, len / n + .3, 4.6 + (k + i) % 3 * .25, .5, C.stoneWall, { rot: atan2(-(bz - az), bx - ax) }); } }
    }
  }
}

function rocks(s, r, H) {
  let seed = r.id.length * 7919 + 13; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 1; i < r.pts.length; i++) {
    const [ax, az] = r.pts[i - 1], [bx, bz] = r.pts[i], len = hypot(bx - ax, bz - az), n = Math.ceil(len / (r.r * 1.15));
    for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n, R = r.r * (.85 + rnd() * .3), h = r.h * (.6 + rnd() * .5); const y = H(x, z); rnd(); s.colliders.push({ type: 'cyl', id: s.id, x, z, r: R, y0: y - 1.5, y1: y + h }); s.rock(x, y + h * .32, z, R * 1.12, h * .72 + .3, R * 1.12, 0x6c6864 + (k % 3) * 0x060606); if (k % 2) s.detail(() => { for (let q = 0; q < 3; q++) { const a = rnd() * 6, e = .25 + rnd() * .5, u = x + cos(a) * R * 1.25, v = z + sin(a) * R * 1.25; s.rock(u, H(u, v) + e * .2, v, e, e * .7, e * 1.1, 0x6c6864, { seg: 8 }); } }); }
  }
  if (r.id === 'rocks_tunnel_n') for (let x = -126, i = 0; x <= -95; x += 6, i++) s.box(x, 9.6 + i % 2 * .5 + (x > -110 ? 1.4 : 0), -60.3, 7, 2.4, 15, C.rock, { rot: (i % 3 - 1) * .08 });
}

function bridges(make, H) {
  for (const b of D.BRIDGES) {
    const s = make(b.id, null, 'ashlar'), cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, w = b.x1 - b.x0, d = b.z1 - b.z0, z = b.along === 'z'; s.box(cx, b.y - .5, cz, w, .5, d, C.stone);
    const inset = b.abut ? 3 : 0; for (const k of [-1, 1]) z ? s.box(cx + k * (w / 2 - .15), b.y, cz, .3, 1.1, d - inset * 2, C.stone) : s.box(cx, b.y, cz + k * (d / 2 - .15), w, 1.1, .3, C.stone);
    for (const a of b.abut ?? []) s.box(cx, -4, a, w, b.y + 3.5, 1, C.stone);
    if (!b.abut) for (const t of [-.42, .42]) { const [x, y] = z ? [cx, cz + d * t] : [cx + w * t, cz], base = H(x, y) - 1; s.box(x, base, y, z ? w - 1 : .9, b.y - .5 - base, z ? .9 : d - 1, C.stone); }
  }
  for (const l of D.LOOKOUTS) {
    const s = make(l.id, null, 'ashlar'), base = H(l.x, l.z) - 4; s.cyl(l.x, base, l.z, l.r, l.y - base, C.terrace, { seg: 28 }); s.cyl(l.x, l.y - .8, l.z, l.r + .4, .5, C.stone, { seg: 28, solid: false });
    const pts = []; for (let i = 0; i <= 36; i++) { const a = i / 36 * 2 * PI; pts.push([l.x + cos(a) * (l.r - .3), l.z + sin(a) * (l.r - .3)]); }
    railing(s, pts, H, { y: l.y, skip: (x, z) => l.gaps.some(g => Math.abs(atan2(sin(atan2(z - l.z, x - l.x) - g), cos(atan2(z - l.z, x - l.x) - g))) < .24) });
  }
}

// 주차장, 승강장, 컨테이너, 안내판 자리
function yards(make, H) {
  const p = make('parking_bays', 'parking', 'concrete');
  for (const z of [281, 309]) for (const k of [-1, 1]) { p.box(k * 72, .11, z, 112, .16, 1.6, C.stone); for (let i = 0; i <= 36; i++) p.box(k * (17 + i * 3.05), .11, z, .12, .02, 11, 0x8d8a80, { solid: false }); }
  const S = D.PLATFORM, s = make('train_platform', 'train', 'concrete'); slab(s, S, S.y - .5, S.y + S.h, C.stone); s.box((S.x0 + S.x1) / 2 + 1, S.y + 4.4, (S.z0 + S.z1) / 2, 7, .25, S.z1 - S.z0, 0x3d342d); for (let z = S.z0 + 3; z < S.z1; z += 7) if (Math.abs(z + 130) > 4) s.box(S.x1 - 2, S.y, z, .3, 4.4, .3, C.iron);
  const c = make('containers', null, 'corrugated'); for (const [x, z, y, w, d, h] of D.CONTAINERS) c.box(x, y + (y > 2.1 && z > 0 ? 0 : .11), z, w - .05, h, d - .05, [0x5a3a32, 0x35505a, 0x4e5a3c][Math.abs(x + z) % 3 | 0]);
  const b = make('info_boards', null, 'wood'); for (const [x, z, yaw] of [[-15, 201, PI], [15, 201, PI], [-14, 50, 0], [19, 41, -2.7], [-19, -41, .4], [-34, -82, .4], [-128, 24, 1.8], [134, 34, -1.9], [78, 94, 0], [-262, 212, 1.5]]) { const y = H(x, z); for (const e of [-1, 1]) b.box(x + cos(yaw) * e, y - .3, z - sin(yaw) * e, .12, 2.6, .12, C.iron); b.box(x, y + .9, z, 2.2, 1.3, .1, 0x4a4238, { rot: yaw }); }
  const v = make('pavilions', null, 'concrete'); for (const [x, z, y, r] of D.PAVILIONS) { for (let i = 0; i < 8; i++) { const a = PI / 4 + (i >> 1) * PI / 2 + (i % 2 ? .3 : -.3); v.cyl(x + cos(a) * r, y, z + sin(a) * r, .18, 3.6, C.stone, { seg: 7 }); } v.cyl(x, y + 3.6, z, r + 1, 2.6, 0x3b3a4c, { r1: .3, seg: 6 }); v.cyl(x, y + .05, z, r + .5, .3, C.stone, { seg: 24 }); }
  // 공장 본관과 별관을 잇는 연결 통로
  const f = make('factory_link', 'factory', 'brick'); for (const z of [-191.6, -186.4]) f.box(228.5, 2, z, 7.2, 4, .4, 0x74503f); f.box(228.5, 6, -189, 7.2, .4, 5.8, 0x454950); f.box(228.5, 1.6, -189, 7.2, .54, 5.2, 0x57505a);
  f.box(236, 11, -146, 3.4, 3.2, 26, 0x5a5048); for (const z of [-152, -141]) f.box(236, 2, z, .5, 9, .5, C.iron);
}

function fence(s, f, gates, H) {
  const alongX = f.a[1] === f.b[1], [a, b] = alongX ? [f.a[0], f.b[0]] : [f.a[1], f.b[1]], fixed = alongX ? f.a[1] : f.a[0], at = p => alongX ? H(p, fixed) : H(fixed, p);
  const style = f.style, [h, t] = { wall: [7, .8], stone: [4.2, .5], iron: [3, .2], rail: [1.1, .15] }[style];
  const put = (p, y, len, hh, th, color, opt) => alongX ? s.box(p, y, fixed, len, hh, th, color, opt) : s.box(fixed, y, p, th, hh, len, color, opt), pt = (p, y) => alongX ? [p, y, fixed] : [fixed, y, p];
  for (const [p0, p1] of spans(a, b, f.openings ?? [])) {
    const step = style === 'wall' ? 10 : style === 'rail' ? 30 : 6, n = max(1, Math.round((p1 - p0) / step)), len = (p1 - p0) / n;
    for (let i = 0; i < n; i++) {
      const p = p0 + len * i, q = p + len, mid = (p + q) / 2, ya = at(p), yb = at(q), lo = min(ya, yb, at(mid)) - 1, hi = max(ya, yb, at(mid)) + h;
      if (style === 'wall' || style === 'stone') { const c = style === 'wall' ? C.wall : C.stoneWall; put(mid, lo, len + .02, hi - lo, t, c); put(p, lo, t + .6, hi - lo + .5, t + .6, c); if (i === n - 1) put(q, lo, t + .6, hi - lo + .5, t + .6, c); if (style === 'wall') put(mid, hi, len, .3, t + .5, 0x7a7670, { solid: false, mat: 'concrete' }); else put(mid, hi, len, .16, t + .22, 0x7a7670, { solid: false, mat: 'concrete' }); for (const e of i === n - 1 ? [p, q] : [p]) put(e, hi + .5, t + .9, .22, t + .9, 0x7a7670, { solid: false, mat: 'concrete' }); if (style === 'wall') s.detail(() => { for (let j = 0; j < 3; j++) { const u = p + len * (j + .5) / 3, c = pt(u, hi + .3), o = pt(u, hi + .8); s.limb(c, o, .025, .025, C.iron); } for (const v of [.5, .75]) s.limb(pt(p, hi + v), pt(q, hi + v), .012, .012, 0x5e3a2c, { seg: 3 }); }); continue; }
      put(mid, lo, len, hi - lo, t, 0, { visible: false });
      const bars = style === 'rail' ? 0 : Math.round(len / .6), post = style === 'rail' ? .1 : .28;
      for (const k of style === 'rail' ? [.5, 1] : [.12, .84]) s.beam(pt(p, ya + h * k), pt(q, yb + h * k), .1, C.iron);
      for (let j = 1; j < bars; j++) { const u = j / bars; s.beam(pt(p + len * u, ya + (yb - ya) * u), pt(p + len * u, ya + (yb - ya) * u + h), .045, C.iron); s.detail(() => { const c = pt(p + len * u, ya + (yb - ya) * u + h); s.limb(c, [c[0], c[1] + .3, c[2]], .055, .005, C.iron, { seg: 4 }); }); }
      put(p, ya - .5, post, h + .7, post, C.iron); if (style === 'iron') { const c = pt(p, ya + h + .2); s.lathe(...c, [[.2, 0], [.2, .08], [.08, .14], [.15, .3], [.1, .45], [0, .55]], C.iron, { seg: 8, smooth: true }); } if (i === n - 1) put(q, yb - .5, post, h + .7, post, C.iron);
    }
  }
  for (const o of f.openings ?? []) if (o.gate) gates.push({ id: o.gate, lock: o.lock, x: alongX ? o.at : fixed, y: at(o.at), z: alongX ? fixed : o.at, w: o.w, h: o.h ?? 3, axis: alongX ? 'x' : 'z' });
}

// 다각형 건물. 문은 정면(yaw 방향) 한 면 전체
function roundBuilding(s, b) {
  const S = styleOf(b), n = b.round, seg = 2 * b.r * Math.tan(PI / n) + .15, y = b.y, tent = S.tent, turn = b.yaw + PI / n - PI / 2, m = { mat: S.trimMat, solid: false }; s.mat = S.wall; s.cyl(b.x, y - .4, b.z, b.r, .54, 0x6a6460, { seg: n * 2, mat: S.floor });
  for (let i = 0; i < n; i++) {
    const a = b.yaw + i / n * 2 * PI, x = b.x + sin(a) * (b.r - .25), z = b.z + cos(a) * (b.r - .25), c = tent && i % 2 ? b.roofColor : b.color, F = new Local(s, b.x + sin(a) * b.r, y, b.z + cos(a) * b.r, a);
    if (i) { s.box(x, y, z, seg, b.h, T, c, { rot: a }); if (!tent && !S.green) { F.box(0, -.3, .05, seg, .85, .14, 0x5c5854, { mat: 'concrete' }); windowUnit(F, 0, 1.15, seg * .42, b.h * .36, S, i); } }
    else s.box(x, y + 2.8, z, seg, b.h - 2.8, T, c, { rot: a });
    if (!tent) { F.box(seg / 2, 0, -.05, .3, b.h, .34, S.trim, { ...m, rot: PI / n }).box(0, b.h - .3, .08, seg, .3, .22, S.trim, m); if (S.green) { if (i) F.box(0, 0, .06, seg, .9, .1, 0x6a5a50, { mat: 'brick' }); for (const v of [.9, 2.4, 3.8]) if (i || v > 2.8) F.box(0, v, .04, seg, .08, .08, S.trim, m); if (i) F.box(0, .9, .04, .07, b.h - .9, .08, S.trim, m); } }
    // 처마 끝: 천막은 물결 장식, 건물은 홈통
    const R = b.r + 1, P = (t, r, h) => { const u = b.yaw + (i + t - .5) / n * 2 * PI, k = r / cos(PI / n); return [b.x + sin(u) * k, y + b.h + h, b.z + cos(u) * k]; };
    if (tent) { for (let k = 0; k < 4; k++) { const p = P(k / 4, R, 0), q = P((k + 1) / 4, R, 0); s.poly([p, [p[0], p[1] - .3, p[2]], [(p[0] + q[0]) / 2, p[1] - .55, (p[2] + q[2]) / 2], [q[0], q[1] - .3, q[2]], q], k % 2 ? b.color : b.roofColor, { mat: 'fabric' }); }
      const g = []; for (const [t, sag] of [[0, 0], [.15, .1], [.35, .13], [.6, .1], [.85, .03], [1, 0]]) for (const e of [1, .5, 0]) { const p = P(e, R * (1 - t) + .15 * t, b.roofH * t - sag * b.roofH); g.push(e === .5 ? [p[0], p[1] - sin(t * PI) * .16, p[2]] : p); } s.grid(g, 3, i % 2 ? b.roofColor : b.color, { mat: 'fabric' });
      const o = P(0, b.r + 3.2, -b.h + .1); if (i % 2) { s.limb(P(0, R, 0), o, .018, .018, 0x8a7a5a, { mat: 'fabric', seg: 4 }); s.limb([o[0], o[1] - .2, o[2]], [o[0], o[1] + .35, o[2]], .04, .03, 0x4a3a2d); } }
    else { s.beam(P(0, R, -.02), P(1, R, -.02), .2, S.trim, m); s.beam(P(0, R, .05), P(0, .5, b.roofH + .02), .13, S.trim, m); }
  }
  if (!tent) s.lathe(b.x, y + b.h, b.z, [[b.r, -.1], [(b.r + 1) / cos(PI / n), -.1], [(b.r + 1) / cos(PI / n), 0], [(b.r + 1) * .5, b.roofH * .52], [.4, b.roofH]], b.roofColor, { mat: S.roof, seg: n, rot: turn });
  s.colliders.push({ type: 'cyl', id: b.id, x: b.x, z: b.z, r: b.r + 1, y0: y + b.h, y1: y + b.h + b.roofH }); s.lathe(b.x, y + b.h + b.roofH - .1, b.z, [[.42, 0], [.5, .2], [.2, .4], [.32, .8], [.08, 1.1], [0, 1.9]], S.trim, { mat: 'paint' });
  if (b.sign) { const o = b.r + .35; s.sign({ text: b.sign.text, w: b.sign.w, h: b.sign.h, x: b.x + sin(b.yaw) * o, z: b.z + cos(b.yaw) * o, y: y + 2.9 + b.sign.h / 2, yaw: b.yaw, lit: b.sign.lit }); }
}

function building(s, b, gates) {
  const y = b.y ?? 0, x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, S = styleOf(b); s.mat = S.wall;
  const holes = D.HOLES.filter(h => b.holes?.includes(h.id));
  for (const r of subtractRects({ x0, x1, z0, z1 }, holes)) slab(s, r, y - .4, y + .14, S.floor === 'deck' ? 0x7a6a5c : 0x6a666a, { mat: S.floor });

  ['n', 's', 'w', 'e'].forEach((side, n) => {
    const alongX = side === 'n' || side === 's', c = alongX ? b.x : b.z, W = alongX ? b.w : b.d, half = W / 2;
    const face = side === 'n' ? z0 + T / 2 : side === 's' ? z1 - T / 2 : side === 'w' ? x0 + T / 2 : x1 - T / 2;
    const doors = b.doors.filter(d => d.side === side).map(d => ({ ...d, at: c + d.at }));
    const put = (p, yy, len, h) => alongX ? s.box(p, yy, face, len, h, T, b.color) : s.box(face, yy, p, T, h, len, b.color);
    for (const [p, q] of spans(c - half, c + half, doors)) put((p + q) / 2, y, q - p, b.h);
    for (const d of doors) {
      put(d.at, y + d.h, d.w, b.h - d.h);
      if (d.gate) gates.push({ id: d.gate, lock: d.lock, x: alongX ? d.at : face, y, z: alongX ? face : d.at, w: d.w, h: d.h, axis: alongX ? 'x' : 'z', style: 'shutter' });
    }
    // 겉면 장식. 로컬 좌표는 벽을 바깥에서 본 방향
    const F = new Local(s, side === 'w' ? x0 : side === 'e' ? x1 : b.x, y, side === 'n' ? z0 : side === 's' ? z1 : b.z, { s: 0, e: PI / 2, n: PI, w: -PI / 2 }[side]), k = side === 'n' || side === 'e' ? -1 : 1, g = b.sign?.side === side ? b.sign : null, h = g?.h ?? 3;
    facade(F, W, b, S, doors.map(d => ({ x: (d.at - c) * k, w: d.w, h: d.h, main: d === doors[0] && b.doors[0].side === side })), g && { x0: -g.w / 2 - .3, x1: g.w / 2 + .3, y0: b.h - h - .7 }, n * 5 + Math.abs(Math.round(b.x)) % 11);
    if (g) { F.box(0, b.h - h - .5, .16, g.w + .3, h + .24, .2, 0x3a3230, { mat: 'wood' }); F.detail(() => { for (let i = 0, m = max(2, Math.round(g.w / 3)); i < m; i++) { const u = (i + .5 - m / 2) * g.w / m; F.limb([u, b.h - .25, .2], [u, b.h + .1, 1], .03, .03, C.iron).cyl(u, b.h - .12, 1.05, .2, .22, 0x4a4a4c, { mat: 'paint', r1: .08 }); } }); }
  });
  s.colliders.push({ type: 'box', id: b.id, x: b.x, z: b.z, hw: b.w / 2 + .5, hd: b.d / 2 + .5, rot: 0, y0: y + b.h, y1: y + b.h + .6 });
  roof(s, b, y + b.h, S, b.doors[0].side === 'e' || b.doors[0].side === 'w'); inside(s, b, y, S); extras(s, b, y, S);
  if (b.sign) {
    const { side, text, w, h = 3 } = b.sign, yy = y + b.h - h / 2 - .4, o = .35;
    s.sign({ text, w, h, side, lit: b.sign.lit, y: yy, x: side === 'w' ? x0 - o : side === 'e' ? x1 + o : b.x, z: side === 'n' ? z0 - o : side === 's' ? z1 + o : b.z });
  }
  if (b.yaw) s.rotate(b.x, b.z, b.yaw);
}

// 상징 건물에만 있는 모양: 현관 지붕, 지붕창, 발코니, 굴뚝 배관
function extras(s, b, y, S) {
  const porch = (F, w, h, out) => { // 기둥이 문 양옆 벽 앞에 서는 현관 지붕
    for (const e of [-1, 1]) { F.lathe(e * w / 2, 0, out, [[.3, 0], [.3, .35], [.2, .45], [.17, h * .5], [.15, h - .35], [.28, h - .2], [.28, h]], S.trim, { mat: S.trimMat, seg: 10 }); F.block(e * w / 2, 0, out, .5, h, .5); F.detail(() => { F.beam([e * w / 2, h - .9, out], [e * (w / 2 - .9), h - .05, out], .12, S.trim, { mat: 'wood' }); for (let i = 0; i < 5; i++) F.lathe(e * (w / 2 + .5 + i * .32), .12, out, [[.07, 0], [.05, .2], [.09, .45], [.04, .7], [.06, .9]], S.trim, { mat: S.trimMat, seg: 7, smooth: true }); F.box(e * (w / 2 + 1.1), 1, out, 1.8, .1, .16, S.trim, { mat: S.trimMat }); }); F.block(e * (w / 2 + 1.1), 0, out, 1.8, 1.1, .2); }
    F.box(0, h, out - .1, w + .8, .3, .4, S.trim, { mat: S.trimMat }).grid([[w / 2 + .6, h + 1.3, 0], [-w / 2 - .6, h + 1.3, 0], [w / 2 + .6, h + .28, out + .5], [-w / 2 - .6, h + .28, out + .5]], 2, b.roofColor, { mat: S.roof }).box(0, h + .12, out + .45, w + 1.3, .18, .1, S.trim, { mat: S.trimMat });
  };
  const dormer = (F, x, yy, z) => { const w = 2.4, h = 2.2, dp = 3.4; F.box(x, yy, z - dp / 2, w, h, dp, b.color, { mat: S.wall }); windowUnit(new Local(F.s, ...F.at(x, yy, z), F.yaw), 0, .5, 1.1, 1.3, S, 1); for (const e of [-1, 1]) F.poly(e > 0 ? [[x + w / 2 + .3, yy + h - .2, z + .3], [x + w / 2 + .3, yy + h - .2, z - dp], [x, yy + h + 1.3, z - dp], [x, yy + h + 1.3, z + .3]] : [[x - w / 2 - .3, yy + h - .2, z - dp], [x - w / 2 - .3, yy + h - .2, z + .3], [x, yy + h + 1.3, z + .3], [x, yy + h + 1.3, z - dp]], b.roofColor, { mat: S.roof }).beam([x + e * (w / 2 + .3), yy + h - .2, z + .3], [x, yy + h + 1.3, z + .3], .14, S.trim, { mat: S.trimMat }); F.poly([[x - w / 2, yy + h, z], [x + w / 2, yy + h, z], [x, yy + h + 1.2, z]], b.color, { mat: S.wall }); };
  if (b.id === 'haunted_house' || b.id === 'doll_house') {
    const d = b.doors[0], e = d.side === 'e' ? 1 : -1, F = new Local(s, b.x + e * b.w / 2, y, b.z + d.at, e * PI / 2); porch(F, 7, 4.6, 3.2);
    // 지붕 경사면(남북쪽)의 지붕창
    for (const k of [1, -1]) { const R = new Local(s, b.x, y + b.h, b.z, k > 0 ? 0 : PI), W = b.d / 2 + 1, z = W * .72; for (const x of [-b.w * .28, 0, b.w * .28]) if (!(b.id === 'haunted_house' && k < 0 && x < -1)) dormer(R, x, b.roofH * .28 - .4, z); }
    if (b.id === 'doll_house') { const B = new Local(s, b.x - b.w / 2, y + 5, b.z, -PI / 2); for (const x of [-10.5, 10.5]) { B.box(x, 0, .8, 5, .25, 1.7, S.trim, { mat: S.trimMat }).box(x, 1.1, 1.55, 5, .1, .14, S.trim, { mat: S.trimMat }); B.detail(() => { for (let i = 0; i <= 14; i++) B.lathe(x - 2.4 + i * .343, .25, 1.55, [[.07, 0], [.04, .2], [.1, .42], [.04, .65], [.06, .86]], S.trim, { mat: S.trimMat, seg: 7, smooth: true }); for (const e of [-2.1, 2.1]) B.beam([x + e, -.9, .1], [x + e, 0, 1.3], .16, S.trim, { mat: S.trimMat }); }); } }
  }
  if (b.id === 'toy_factory') { const F = new Local(s, b.x, y, b.z + b.d / 2, 0); for (const [x, h] of [[-24, 13], [22, 14]]) { F.limb([x, 0, .9], [x, h, .9], .38, .38, 0x7a5a48, { mat: 'rust', seg: 12 }).limb([x, h, .9], [x + 7, h, .9], .38, .38, 0x7a5a48, { mat: 'rust', seg: 12 }); for (const v of [2, 6, 10]) F.cyl(x, v, .9, .5, .16, 0x55504a, { mat: 'rust', seg: 12 }); F.block(x, 0, .9, .8, 3, .8); } F.box(9, 7, .5, 5, .9, .9, 0x74787a, { mat: 'corrugated' }); }
}

function underground(make) {
  const { floor, ceil } = D.UNDER, h = ceil - floor;
  for (const r of D.ROOMS) {
    const s = make(r.id, 'starlight', 'concrete');
    slab(s, { x0: r.x0 - T, x1: r.x1 + T, z0: r.z0 - T, z1: r.z1 + T }, floor - .5, floor, C.under);
    for (const side of ['n', 's', 'w', 'e']) {
      const alongX = side === 'n' || side === 's', a = alongX ? r.x0 : r.z0, b = alongX ? r.x1 : r.z1;
      const f = side === 'n' ? r.z0 - T / 2 : side === 's' ? r.z1 + T / 2 : side === 'w' ? r.x0 - T / 2 : r.x1 + T / 2;
      const ops = (r.openings ?? []).filter(o => o.side === side);
      const list = ops.length ? spans(a, b, ops) : [[a - T, b + T]];
      for (const [p, q] of list) alongX ? s.box((p + q) / 2, floor, f, q - p, h, T, C.underWall) : s.box(f, floor, (p + q) / 2, T, h, q - p, C.underWall);
    }
    // 천장. 계단이 내려오는 자리는 비운다
    for (const q of subtractRects({ x0: r.x0 - T, x1: r.x1 + T, z0: r.z0 - T, z1: r.z1 + T }, D.HOLES.map(h => h.shaft))) slab(s, q, ceil, ceil + .4, C.under, { solid: false });
    if (r.pillars) for (let x = r.x0 + r.pillars / 2; x < r.x1; x += r.pillars) for (let z = r.z0 + 15; z < r.z1; z += r.pillars) s.box(x, floor, z, 1.4, h, 1.4, C.stone);
  }
}
