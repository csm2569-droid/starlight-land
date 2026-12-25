// 스릴 놀이기구의 서 있는 부분: 롤러코스터 '별똥별', 드롭 타워 '별똥별 떨어지기', 찻잔. 빈 놀이기구 터(ride_plot_e, se, w)에 세운다
// 움직이는 부분(차량, 곤돌라, 회전판)과 조작은 js/play/rides.js가 맡는다. 선로와 자리의 치수는 모두 여기 있다
import { roadPath, segDist, inBuilding } from './layout.js';
import * as D from '../data/park.js';
import { Local } from './parts.js';

const { PI, sin, cos, hypot, atan2, min, max, round, floor } = Math, TAU = PI * 2;
const IRON = 0x4a4c54, RUST = { mat: 'rust' }, PAINT = { mat: 'paint' }, CON = { mat: 'concrete' }, WOOD = { mat: 'wood' }, CLOTH = { mat: 'fabric' };

// 롤러코스터 선로 (닫힌 곡선). 승강장(낮은 곳) → 동쪽으로 끌어올림 → 북쪽 꼭대기 → 서쪽으로 떨어짐 → 승강장
export const COASTER = { x: 94, z: 42, y: 3.71, booth: [94, 32.4], bait: [92, 42.6], home: 0, gap: 2.5,
  pts: [[100, 4.35, 42.3], [109, 4.6, 41.4], [118, 6.4, 36], [125, 9.6, 26], [126, 13.4, 12], [120, 17, -4], [108, 20, -15], [94, 21, -20], [80, 18.6, -17], [70, 13.5, -6], [68, 10.5, 8], [70, 7.8, 22], [74, 5.4, 34], [81, 4.4, 41.2], [90, 4.35, 42.8]] };
export const TOWER = { x: 212, z: 84, y: 4.11, top: 33, booth: [212, 95.4], deck: [1.7, 4.3] };
export const CUPS2 = { x: -98, z: 36, y: 4.11, r: 7.6, h: .34, booth: [-98, 46], cups: [[4.7, 0], [4.7, TAU / 5], [4.7, TAU / 5 * 2], [4.7, TAU / 5 * 3], [4.7, TAU / 5 * 4]] };

// 닫힌 Catmull-Rom 곡선을 일정한 간격(m)으로 다시 자른다. 점 = [x, y, z], 돌려주는 값 = { P, L 전체 길이, step }
export function evenly(pts, step = 1) {
  const n = pts.length, Q = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [0, 1, 2, 3].map(k => pts[(i + k + n - 1) % n]); for (let j = 0; j < 30; j++) { const t = j / 30; Q.push([0, 1, 2].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); } }
  let L = 0; const S = [0]; for (let i = 0; i < Q.length; i++) { const p = Q[i], q = Q[(i + 1) % Q.length]; L += hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); S.push(L); }
  const N = round(L / step), P = []; let i = 0; for (let k = 0; k < N; k++) { const s = k / N * L; while (S[i + 1] < s) i++; const t = (s - S[i]) / (S[i + 1] - S[i]), p = Q[i], q = Q[(i + 1) % Q.length]; P.push([0, 1, 2].map(j => p[j] + (q[j] - p[j]) * t)); } return { P, L, step: L / N };
}
// 선로 위 s(m) 자리: { x, y, z, yaw 나아가는 방향, pitch 오르막이면 + }
export function along(T, s) { const n = T.P.length, f = ((s % T.L + T.L) % T.L) / T.step, i = floor(f) % n, t = f - floor(f), p = T.P[i], q = T.P[(i + 1) % n], a = T.P[(i + n - 1) % n], b = T.P[(i + 2) % n], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2]; return { x: p[0] + (q[0] - p[0]) * t, y: p[1] + (q[1] - p[1]) * t, z: p[2] + (q[2] - p[2]) * t, yaw: atan2(dx, dz), pitch: atan2(dy, hypot(dx, dz)) }; }
export const COASTER_TRACK = evenly(COASTER.pts, 1);

// 조작실: 기둥 넷, 지붕, 등 뒤의 판. yaw 쪽이 트여 있다
export function hut(s, x, y, z, yaw, { color = 0x4a3a5a, roof = 0x7a2f3a, w = 2.6, name = '' } = {}) {
  const L = new Local(s, x, y, z, yaw), h = 2.5; L.box(0, 0, 0, w + .3, .1, 2.3, 0x5a5856, CON); for (const a of [-1, 1]) for (const b of [-1, 1]) { L.limb([a * w / 2, .1, b * 1], [a * w / 2, h, b * 1], .05, .05, IRON, { ...RUST, seg: 8 }); L.block(a * w / 2, 0, b * 1, .1, h, .1); }
  for (const a of [-1, 1]) L.box(a * w / 2, .1, 0, .06, .95, 1.9, color, { mat: 'siding' }).box(a * w / 2, 1.05, 0, .12, .05, 2, 0x2c2a30, PAINT); L.lathe(0, h, 0, [[w * .84, 0], [w * .8, .08], [w * .5, .45], [w * .12, .95], [.04, 1.1]], roof, { mat: 'siding', seg: 8 }).ball(0, h + 1.18, 0, .11, 0xc8a04c, PAINT); L.box(0, h - .32, 1.1, w * .92, .4, .05, 0x2a2430, PAINT);
  s.detail(() => { for (let i = 0; i < 7; i++) L.ball(-w * .42 + i * w * .14, h - .02, 1.22, .035, i % 3 ? 0x8a7a50 : 0xffc070, i % 3 ? PAINT : { glow: true }); }); s.only('ruin', () => L.emit(0, h - .3, .4, 0xffb060, { size: 1, power: .75, flicker: .25 })); if (name) s.sign({ text: name, x: L.x + sin(yaw) * 1.14, y: y + h - .3, z: L.z + cos(yaw) * 1.14, w: w * .88, h: .34, yaw, color: '#e8d2a0', bg: '#2a2430' });
}

function coaster(s, H, ok) {
  const T = COASTER_TRACK, n = T.P.length, F = i => { const p = T.P[(i + n) % n], q = along(T, i * T.step); return { p, nx: cos(q.yaw), nz: -sin(q.yaw) }; }, off = (f, o, y = 0) => [f.p[0] + f.nx * o, f.p[1] + y, f.p[2] + f.nz * o], red = 0x8a3038; let since = 0;
  for (let i = 0; i < n; i++) { const a = F(i), b = F(i + 1); for (const o of [-.55, .55]) s.limb(off(a, o), off(b, o), .06, .06, red, { ...RUST, seg: 7 }); s.limb(off(a, 0, -.34), off(b, 0, -.34), .11, .11, red, { ...RUST, seg: 8 }); for (const o of [-.55, .55]) s.limb(off(a, 0, -.34), off(a, o, -.03), .04, .035, IRON, RUST); if (i % 3 === 0) s.beam(off(a, -.62, -.05), off(a, .62, -.05), .07, IRON, RUST);
    since += T.step; const y = a.p[1] - .45, g = H(a.p[0], a.p[2]); if (y - g < 1.2 || since < 8) continue; const w = .5 + (y - g) * .11, feet = [-1, 1].map(e => [a.p[0] + a.nx * w * e, a.p[2] + a.nz * w * e]); if (!feet.every(([x, z]) => ok(x, z))) continue; since = 0;
    feet.forEach(([x, z], k) => { const q = H(x, z); s.limb([x, q - .4, z], [a.p[0] + a.nx * .18 * (k * 2 - 1), y, a.p[2] + a.nz * .18 * (k * 2 - 1)], .15, .12, 0x6a6660, { ...RUST, seg: 9 }); s.box(x, q - .5, z, .8, .8, .8, 0x6a665e, { ...CON, solid: false }); s.box(x, q - .5, z, .34, 3, .34, 0, { visible: false }); }); for (let h = g + 2.5; h < y - 1; h += 3.4) { const t = (h - g) / (y - g), u = w * (1 - t) + .18 * t; s.limb([a.p[0] + a.nx * u, h, a.p[2] + a.nz * u], [a.p[0] - a.nx * u, h, a.p[2] - a.nz * u], .06, .06, 0x6a6660, { ...RUST, seg: 7 }); } }
  // 끌어올리는 구간의 톱니 사슬
  for (let i = 6; i < n * .47; i += 1) { const a = F(i), b = F(i + 1); s.limb(off(a, .12, -.12), off(b, .12, -.12), .03, .03, 0x2a2a2c, { ...RUST, seg: 5 }); }
  const y = COASTER.y; for (const e of [-1, 1]) for (const x of [84, 91, 98, 104]) { const z = 42.6 + e * 2.5 - (x > 100 ? .8 : 0); s.limb([x, y, z], [x, y + 1.05, z], .035, .035, IRON, { ...RUST, seg: 7 }); if (x === 84 || x === 98) { s.limb([x, y + 1, z], [x + 6, y + 1, z - (x > 97 ? .8 : 0)], .03, .03, IRON, { ...RUST, seg: 7 }); s.limb([x, y + .5, z], [x + 6, y + .5, z - (x > 97 ? .8 : 0)], .025, .025, IRON, { ...RUST, seg: 7 }); s.box(x + 3, y, z - (x > 97 ? .4 : 0), 6, 1.05, .08, 0, { visible: false }); } }
  // 승강장의 별 아치
  for (const z of [39.3, 46]) s.limb([97, y, z], [97, y + 4.6, z], .11, .09, 0x4a3a5a, { ...PAINT, seg: 10 }).box(97, y, z, .24, 4.6, .24, 0, { visible: false }); s.loft([[97, y + 4.5, 39.2], [97, y + 5.5, 41], [97, y + 5.8, 42.6], [97, y + 5.5, 44.3], [97, y + 4.5, 46.1]], .16, 0x7a2f3a, { ...PAINT, seg: 9 }); s.sign({ text: '별똥별', x: 96.8, y: y + 5, z: 42.6, w: 3.6, h: .8, yaw: -PI / 2, color: '#ffd9a0', bg: '#2c2036' });
  hut(s, COASTER.booth[0], y, COASTER.booth[1], PI, { name: '별똥별 조작실' }); s.box(105.6, y - .1, 35.6, 2.2, 1.2, 1.5, 0x4a5a5a, { mat: 'siding' }).cyl(105.6, y + 1.1, 35.6, .5, .5, IRON, { ...RUST, seg: 18 }); // 권양기
}

function tower(s, open) {
  const { x, z, y, top } = TOWER, L = new Local(s, x, y, z, 0), c = 0x5a5470; s.colliders.push({ type: 'cyl', id: s.id, x, z, r: 1.15, y0: y - 1, y1: y + top + 2 }); L.lathe(0, -.1, 0, [[1.5, 0], [1.5, .35], [1.2, .5]], 0x6a665e, { ...CON, seg: 24 });
  for (const a of [-1, 1]) for (const b of [-1, 1]) L.limb([a * .75, 0, b * .75], [a * .75, top, b * .75], .11, .1, c, { ...RUST, seg: 9 }); for (let h = .6; h < top - 1; h += 1.7) for (let i = 0; i < 4; i++) { const q = k => { const a = k * PI / 2 + PI / 4; return [sin(a) * 1.06, cos(a) * 1.06]; }, A = q(i), B = q(i + 1); L.limb([A[0], h, A[1]], [B[0], h + 1.7, B[1]], .04, .04, c, { ...RUST, seg: 6 }).limb([A[0], h, A[1]], [B[0], h, B[1]], .04, .04, c, { ...RUST, seg: 6 }); }
  L.lathe(0, top, 0, [[1.4, 0], [1.9, .5], [2, 1.3], [1.4, 2], [.3, 2.5], [.06, 4]], 0x7a2f3a, { ...PAINT, seg: 20 }); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; L.ball(sin(a) * 1.98, top + .95, cos(a) * 1.98, .1, i % 4 ? 0x8a7a50 : 0xffc070, i % 4 ? PAINT : { glow: true }); } s.only('ruin', () => L.emit(0, top + 4.1, 0, 0xff2028, { size: 7, power: 0, flicker: .4 }));
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = 6.6; if (i === 0 || i === 15 || i === 1 || i === 8) continue; const p = [x + sin(a) * r, z + cos(a) * r]; s.limb([p[0], y, p[1]], [p[0], y + 1, p[1]], .035, .035, IRON, { ...RUST, seg: 7 }); const b = (i + 1) / 16 * TAU; if (i + 1 < 15 && i !== 7 && !open(x + sin((a + b) / 2) * r, z + cos((a + b) / 2) * r)) { const q = [x + sin(b) * r, z + cos(b) * r]; for (const h of [.5, .97]) s.limb([p[0], y + h, p[1]], [q[0], y + h, q[1]], .026, .026, IRON, { ...RUST, seg: 6 }); s.box((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, hypot(q[0] - p[0], q[1] - p[1]), 1, .06, 0, { visible: false, rot: atan2(-(q[1] - p[1]), q[0] - p[0]) }); } }
  hut(s, ...[TOWER.booth[0], y, TOWER.booth[1]], 0, { name: '별똥별 떨어지기 운행실', color: 0x3a4a6a, roof: 0x3a4a7a });
}

function cups(s) {
  const { x, z, y, r } = CUPS2, L = new Local(s, x, y, z, 0); L.lathe(0, -.12, 0, [[r + .5, 0], [r + .5, .2], [r + .12, .24]], 0x7a6a74, { ...CON, seg: 48 }); s.colliders.push({ type: 'cyl', id: s.id, x, z, r: r + .5, y0: y - .5, y1: y + .1 });
  // 천막 지붕 대신 기울어진 꽃 기둥 여섯
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, R = r + 1.5, p = [sin(a) * R, cos(a) * R]; L.limb([p[0], 0, p[1]], [p[0] * .97, 3.3, p[1] * .97], .08, .06, 0x5a6a50, { ...PAINT, seg: 9 }).block(p[0], 0, p[1], .2, 3.2, .2); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; L.ball(p[0] * .97 + sin(b) * .3, 3.42, p[1] * .97 + cos(b) * .3, .2, i % 2 ? 0xa86a80 : 0xb0a070, { ...PAINT, sy: .4, seg: 9 }); } L.ball(p[0] * .97, 3.46, p[1] * .97, .16, 0xffd890, { glow: i % 3 === 0, ...(i % 3 ? PAINT : {}) }); if (i % 3 === 0) s.only('ruin', () => L.emit(p[0] * .97, 3.5, p[1] * .97, 0xffd090, { size: 1.6, power: .8, flicker: .3 })); }
  hut(s, ...[CUPS2.booth[0], y, CUPS2.booth[1]], 0, { name: '찻잔 조작실', color: 0x6a4a5a, roof: 0x8a5a6a });
}

// 빈터에 놓여 있던 잡동사니와 선로가 지나는 자리의 장식을 비우고 세운다
export function buildThrill(make, structures, H) {
  const zones = [[COASTER.x, COASTER.z, 14, 8], [TOWER.x, TOWER.z, 13.5, 12], [CUPS2.x, CUPS2.z, 11.6, 8]], low = COASTER_TRACK.P.filter(p => p[1] < 9), hit = (x, z, y = 0) => y < 40 && (zones.some(([a, b, r]) => hypot(x - a, z - b) < r) || low.some(p => hypot(p[0] - x, p[2] - z) < 2.2)), at = p => p.a ? p.a : p.pts ? p.pts[0] : p.pos ? p.pos : [p.x, p.y ?? 0, p.z];
  for (const s of structures) if (/^props_-?\d/.test(s.id)) { s.parts = s.parts.filter(p => { const [x, y, z] = at(p); return !hit(x, z, y); }); for (const k of ['colliders', 'emitters', 'signs']) s[k] = s[k].filter(o => !hit(o.x, o.z)); }
  const solids = structures.filter(s => !/^props_/.test(s.id)).flatMap(s => s.colliders).filter(c => c.type !== 'ramp' && c.y1 - c.y0 > .8), road = D.ROADS.map(r => [roadPath(r), r.w / 2 + .9]), ok = (x, z) => !solids.some(c => hypot(c.x - x, c.z - z) < min(6, c.r ?? hypot(c.hw, c.hd)) + .5 && c.y1 > H(x, z) + .6) && !D.BUILDINGS.some(b => inBuilding(b, x, z, 1)) && road.every(([P, w]) => { for (let i = 1; i < P.length; i++) if (segDist(x, z, P[i - 1], P[i])[0] < w) return false; return true; });
  coaster(make('coaster', 'coaster'), H, ok); tower(make('drop_tower', 'tower'), (x, z) => road.some(([P, w]) => P.some((p, i) => i && segDist(x, z, P[i - 1], p)[0] < w + .6))); cups(make('tea_cups', 'cups'));
  const cars = structures.find(s => s.id === 'ghost_cars'); if (cars) structures.splice(structures.indexOf(cars), 1); // 유령열차의 차량은 이제 실제로 달린다 (rides.js)
}
