// 배치 데이터를 읽는 공용 계산: 곡선 도로, 건물 안팎 판정, 문 앞 위치
import * as D from '../data/park.js';

const smooth = (pts, step) => { // 점들을 지나는 매끈한 곡선 (양 끝 고정)
  const out = [], P = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < n; j++) { const t = j / n; out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)).concat(b[2] + (c[2] - b[2]) * t * t * (3 - 2 * t) * .5 + (c[2] - b[2]) * t * .5)); }
  }
  out.push(pts.at(-1)); return out;
};
const cache = new Map();
// 도로 중심선 [x, z, y][]. 곡선은 약 6m 간격으로 나눈다
export function roadPath(r) { if (!cache.has(r)) cache.set(r, r.curve ? smooth(r.pts, 6) : r.pts); return cache.get(r); }

export const local = (b, x, z) => { const c = Math.cos(b.yaw ?? 0), n = Math.sin(b.yaw ?? 0), dx = x - b.x, dz = z - b.z; return [dx * c - dz * n, dx * n + dz * c]; };
export const world = (b, u, v) => { const c = Math.cos(b.yaw ?? 0), n = Math.sin(b.yaw ?? 0); return [b.x + u * c + v * n, b.z - u * n + v * c]; };
export function inBuilding(b, x, z, m = 0) { const [u, v] = local(b, x, z); return b.round ? Math.hypot(u, v) < b.r + m : Math.abs(u) < b.w / 2 + m && Math.abs(v) < b.d / 2 + m; }
export function doorPoints(b) {
  if (b.round) return [[...world(b, 0, b.r), 3]];
  return b.doors.map(d => { const h = d.side === 'n' || d.side === 's', k = d.side === 's' || d.side === 'e' ? 1 : -1; return [...world(b, h ? d.at : k * b.w / 2, h ? k * b.d / 2 : d.at), d.w]; });
}
export const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return [Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t]; };
export const inPlaza = (p, x, z, m = 0) => p.r ? Math.hypot(x - p.x, z - p.z) < p.r + m : Math.abs(x - p.x) < p.w / 2 + m && Math.abs(z - p.z) < p.d / 2 + m;
export const inPark = (x, z, m = 0) => { const B = D.BOUNDS, P = D.PARKING; return x > B.x0 + m && x < B.x1 - m && z > B.z0 + m && (z < P.z0 - m || (x > P.x0 + m && x < P.x1 - m && z < P.z1 - m)); };
