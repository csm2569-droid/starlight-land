// 공간 판정: 듣는 사람이 어디에 있는지, 벽이 소리를 막는지, 빗방울이 떨어지는 재질이 어디에 있는지
import * as D from '../data/park.js';
import { inBuilding, doorPoints, roadPath, segDist } from '../world/layout.js';
import { clamp } from './engine.js';
import { roomAt } from '../world/castle.js';

const CASTLE = D.BUILDINGS.find(b => b.id === 'castle_hall');
const TENT = { x: 178, z: 20, r: 34, y: 4 }, CANOPY = { r: 15.4, y: 3 };
const LANES = ['haunted_lane', 'haunted_back', 'shop_alley_e', 'shop_alley_e2', 'shop_alley_w', 'arcade_alley', 'back_lane_w', 'back_lane_e', 'dead_end_circus', 'dead_end_west', 'castle_back_west'];
const METAL_ROOF = /factory|staff|containers|parking|backstage|train_shed|arcade_hall/, WOOD_FLOOR = /haunted|doll|train_station|shop_|main_|parade_|arcade_(gift|cafe|toy)|west_studio/;
const TILE_FLOOR = /restroom|firstaid|cafe|mart|arcade_hall|ticket|gate_office/, METAL_FLOOR = /factory|garage|containers|backstage|train_shed/;
const THIN = new Set(D.FENCES.filter(f => f.style === 'iron' || f.style === 'rail').map(f => f.id));

export class Space {
  constructor(park, world) {
    this.park = park; this.world = world; this.doors = new Map(D.BUILDINGS.map(b => [b, doorPoints(b)])); this.lanes = D.ROADS.filter(r => LANES.includes(r.id)).map(r => [r, roadPath(r)]); this.roads = D.ROADS.map(r => [r, roadPath(r)]);
    this.signs = park.structures.flatMap(s => s.signs.map(g => ({ x: g.x, y: g.y, z: g.z, w: g.w, id: s.id }))).filter(g => g.y > -2);
    // 비가 부딪히는 재질별 위치를 맵의 부품에서 모은다 (4m 칸마다 하나)
    this.wet = { metal: new Map(), canvas: new Map(), leaves: new Map() }; const kind = { rust: 'metal', corrugated: 'metal', fabric: 'canvas', bark: 'leaves' };
    for (const s of park.structures) for (const p of s.parts) {
      const k = kind[p.mat] ?? (p.mat === 'paint' && /ferris|containers|ride|props/.test(s.id) && (p.shape === 'box' || p.shape === 'cyl') ? 'metal' : null); if (!k) continue; const a = p.a ?? p.pts?.[0] ?? [p.x, p.y, p.z]; if (!a || !(a[1] > -2)) continue; const [x, y, z] = a, g = Math.floor(x / 4) * 4096 + Math.floor(z / 4);
      if (k === 'leaves' && y < park.terrain.surface(x, z) + 2.5) continue; if (this.wet[k].has(g) || D.BUILDINGS.some(b => inBuilding(b, x, z, .3) && y < b.y + b.h) || Math.hypot(x - TENT.x, z - TENT.z) < TENT.r - 1) continue; this.wet[k].set(g, { x, y: Math.min(y, park.terrain.surface(x, z) + 7), z });
    }
  }

  nearestWet(kind, { x, z }, R = 24) { let best = null, bd = R; const m = this.wet[kind], i0 = Math.floor(x / 4), j0 = Math.floor(z / 4), n = Math.ceil(R / 4); for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) { const p = m.get(i * 4096 + j); if (!p) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best && { ...best, d: bd }; }
  building(p, m = 0) { return roomAt(p.x, p.y, p.z) ? CASTLE : D.BUILDINGS.find(b => inBuilding(b, p.x, p.z, m) && p.y > b.y - 1 && p.y < b.y + b.h + 1.5) ?? null; }

  // 듣는 사람이 있는 곳. kind = 울림 종류, cover = 머리 위가 막힌 정도, open = 바깥 소리가 들어오는 정도
  where(p) {
    if (p.y < -4) { const long = p.x > 60.5 || (Math.abs(p.x) < 4.5 && p.z < -145.5), d = Math.min(...D.HOLES.map(h => Math.hypot(p.x - (h.x0 + h.x1) / 2, p.z - (h.z0 + h.z1) / 2))); return { kind: long ? 'tunnel' : 'under', cover: 1, enclosed: 1, open: Math.exp(-d / 16) * .5, roof: null, top: D.UNDER.ceil, dark: 1 }; }
    for (const b of D.BRIDGES) if (p.x > b.x0 - .5 && p.x < b.x1 + .5 && p.z > b.z0 && p.z < b.z1 && p.y < b.y - .5) return { kind: 'tunnel', cover: 1, enclosed: .85, open: .55, roof: 'stone', top: b.y, dark: 1, door: { x: p.x < 0 ? -13 : 13, y: p.y, z: p.z } };
    const R = roomAt(p.x, p.y, p.z); if (R) { const d = Math.max(0, Math.min(R.id === 'hall' ? Math.hypot(Math.max(0, Math.abs(p.x) - 4), p.z + 163) : 99, R.id === 'banquet' ? Math.hypot(p.x + 28, p.z + 197) : 99, R.id === 'escape' ? Math.hypot(p.x + 62, p.z + 198) : 99)); return { b: CASTLE, room: R, kind: R.size === 'room' ? R.wood ? 'wood' : 'tile' : R.size, cover: 1, enclosed: 1 - .35 * Math.exp(-d / 2.5), open: Math.max(Math.exp(-d / 6) * .8, R.f === 3 ? .16 : R.f < 0 ? .02 : .1), roof: R.f >= 3 ? 'tile' : null, top: p.y + 5, door: d < 40 ? R.id === 'hall' ? { x: 0, y: 15.6, z: -162 } : R.id === 'banquet' ? { x: -28.5, y: 15.6, z: -197 } : { x: -63, y: 3, z: -198 } : null, dark: R.f < 0 || R.f > 3 ? 1 : .5, high: false }; }
    const b = this.building(p, .1);
    if (b) { let d = 99, door = null; for (const [x, z, w] of this.doors.get(b)) { const q = Math.hypot(x - p.x, z - p.z) - w / 2; if (q < d) { d = q; door = { x, y: b.y + 1.5, z }; } } const big = (b.w ?? 0) * (b.d ?? 0) > 700; return { b, kind: /tunnel/.test(b.id) ? 'tunnel' : METAL_FLOOR.test(b.id) ? 'metal' : big ? 'hall' : WOOD_FLOOR.test(b.id) ? 'wood' : 'room', cover: 1, enclosed: 1 - .35 * Math.exp(-Math.max(0, d) / 2.5), open: Math.exp(-Math.max(0, d) / 6) * .8, roof: METAL_ROOF.test(b.id) ? 'metal' : 'tile', top: b.y + b.h, door, dark: /haunted|tunnel/.test(b.id) ? 1 : .5, high: b.floors > 1 }; }
    const t = Math.hypot(p.x - TENT.x, p.z - TENT.z); if (t < TENT.r) return { kind: 'tent', cover: 1, enclosed: .9, open: .3 + .4 * Math.exp(-(TENT.r - t) / 5), roof: 'canvas', top: TENT.y + 12, dark: .5, door: { x: TENT.x + (p.x < TENT.x ? -TENT.r : TENT.r), y: 6, z: TENT.z } };
    if (p.y < 0 && Math.hypot(p.x, p.z) < 7.4) return { kind: 'under', cover: 1, enclosed: .95, open: .12, roof: null, top: 2.2, dark: 1 };   // 회전목마 아래의 기계실
    if (Math.hypot(p.x, p.z) < CANOPY.r) return { kind: 'tent', cover: .95, enclosed: .3, open: .85, roof: 'canvas', top: CANOPY.y + 8, dark: .2 };
    let near = 0; for (const [r, P] of this.lanes) for (let i = 1; i < P.length; i++) near = Math.max(near, clamp(1.6 - Math.max(0, segDist(p.x, p.z, P[i - 1], P[i])[0] - r.w / 2) / 2)); near = Math.min(1, near);
    return { kind: near > .15 ? 'alley' : 'outdoor', cover: 0, enclosed: near * .6, open: 1, roof: null, dark: near };
  }

  // 두 점 사이를 막는 벽과 언덕. 0 = 뚫림, 1 = 완전히 막힘
  // floors = 바로 위아래 층의 바닥까지 따진다. 귀에 들리는 소리(engine.js)에만 쓰고, 몬스터의 청각은 예전 그대로 둔다
  block(a, b, floors = false) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), slab = floors ? this.slab(a, b) : 0; if (L < .8) return 1 - Math.exp(-slab * .85); const seen = new Set(); let walls = 0; const n = Math.ceil(L / 7);
    for (let i = 0; i <= n; i++) for (const c of this.world.near(a.x + dx * i / n, a.z + dz * i / n)) {
      if (seen.has(c) || !c.enabled || c.type === 'ramp' || c.y1 - c.y0 < 1.9 || THIN.has(c.id)) continue; seen.add(c); let t0 = 0, t1 = .97; const ox = a.x - c.x, oz = a.z - c.z;
      if (c.type === 'cyl') { if (c.r < 1.2) continue; const A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = ox * ox + oz * oz - c.r * c.r, q = B * B - A * C; if (q <= 0 || C < 0) continue; const s = Math.sqrt(q); t0 = Math.max(t0, (-B - s) / A); t1 = Math.min(t1, (-B + s) / A); }
      else { if (Math.max(c.hw, c.hd) < .8 && !c.door) continue; const u = ox * c.cos - oz * c.sin, v = ox * c.sin + oz * c.cos, du = dx * c.cos - dz * c.sin, dv = dx * c.sin + dz * c.cos; let ok = true; for (const [o, d, h] of [[u, du, c.hw], [v, dv, c.hd]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) ok = false; continue; } const p = (-h - o) / d, q = (h - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } if (!ok) continue; }
      if (t0 >= t1) continue; const y = a.y + dy * (t0 + t1) / 2; if (y > c.y0 && y < c.y1) walls += c.door ? 1.1 : 1;
    }
    { const A = roomAt(a.x, a.y, a.z), B = roomAt(b.x, b.y, b.z); if (A && B && A !== B && A.f !== B.f && Math.abs(a.y - b.y) > 4.5) walls += A.id === 'hall' || B.id === 'hall' || !A.f || !B.f ? .5 : 1.7; else if (!A !== !B) walls = Math.max(walls, .5); if (A || B) return 1 - Math.exp(-walls * .85); }
    if (a.y > -4 && b.y > -4) for (const t of [.25, .5, .75]) if (this.park.terrain.surface(a.x + dx * t, a.z + dz * t) > a.y + dy * t + .8) walls += .5;
    if ((a.y < -4) !== (b.y < -4)) walls += 2.2; else { const A = this.building(a), B = this.building(b); if (A !== B) walls = Math.max(walls, .35); else walls += slab; }
    return 1 - Math.exp(-walls * .85);
  }

  slab(a, b) { const y = Math.abs(a.y - b.y); if (y < 3.2) return 0; if ((a.y < -4) !== (b.y < -4)) return 2.2; const A = roomAt(a.x, a.y, a.z), B = roomAt(b.x, b.y, b.z); if (A && B) return A === B || A.f === B.f || y < 4.5 ? 0 : 1.7; const C = this.building(a); return C && C.floors > 1 && C === this.building(b) ? 1.2 : 0; }

  puddle({ x, y, z }) { for (const [px, py, pz, r] of this.park.puddles) { const dx = (x - px) / 1.3, dz = (z - pz) / .85; if (dx * dx + dz * dz < r * r * .8 && Math.abs(py - y) < .6) return true; } return false; }
  // 발밑 재질: 콘크리트, 물웅덩이, 흙, 잔디, 금속, 나무, 실내 바닥
  ground(body, at) {
    if (at.kind === 'under' || body.y < -4) return ['step_floor', 0]; if (at.b === CASTLE) { const r = at.room ?? roomAt(body.x, body.y + .5, body.z); return r?.wood ? ['step_wood', 1] : ['step_tile', 0]; } if (at.b) return WOOD_FLOOR.test(at.b.id) ? ['step_wood', 1] : METAL_FLOOR.test(at.b.id) ? ['step_metal', 0] : TILE_FLOOR.test(at.b.id) ? ['step_tile', 0] : ['step_floor', 0]; if (this.puddle(body)) return ['step_puddle', 0]; if (/overpass|lookout|wheel|containers|loading/.test(body.surface ?? '')) return ['step_metal', 0]; if (/bridge|carousel|deck|platform/.test(body.surface ?? '') || Math.hypot(body.x, body.z) < 14) return ['step_wood', 1]; if (at.kind === 'tent') return ['step_dirt', 0];
    if (body.surface !== 'terrain') return ['step_stone', 0]; for (const [r, P] of this.roads) for (let i = 1; i < P.length; i++) if (segDist(body.x, body.z, P[i - 1], P[i])[0] < r.w / 2 + .2) return [r.kind === 'path' ? 'step_dirt' : 'step_stone', 0]; if (D.PLAZAS.some(p => p.kind === 'plot' && (p.r ? Math.hypot(body.x - p.x, body.z - p.z) < p.r : Math.abs(body.x - p.x) < p.w / 2 && Math.abs(body.z - p.z) < p.d / 2))) return ['step_dirt', 0]; return ['step_grass', 0];
  }
}
