// 지형: 자연 언덕 위에 도로, 광장, 건물 부지의 높이를 새겨 넣은 높이 격자.
// 화면과 충돌이 같은 격자를 씁니다.
import * as D from '../data/park.js';
import { roadPath, segDist, world } from './layout.js';

const CELL = 3, BLEND = 13, MARGIN = 3.2;  // 격자 간격, 비탈이 이어지는 거리, 도로 옆 평평한 여유
const ease = t => t * t * (3 - 2 * t);

export class Terrain {
  constructor() {
    const B = D.BOUNDS; this.cell = CELL; this.x0 = Math.floor((B.x0 - 45) / CELL) * CELL; this.z0 = Math.floor((B.z0 - 45) / CELL) * CELL;
    this.nx = Math.ceil((B.x1 + 45 - this.x0) / CELL) + 1; this.nz = Math.ceil((B.z1 + 45 - this.z0) / CELL) + 1;
    const n = this.nx * this.nz; this.h = new Float32Array(n); this.sum = new Float32Array(n); this.weight = new Float32Array(n); this.near = new Float32Array(n);
    this.carve(); delete this.sum; delete this.weight; delete this.near;
  }

  natural(x, z) {
    let h = D.NATURAL + 1.1 * Math.sin(x * .031 + 1.3) * Math.cos(z * .027) + .7 * Math.sin(x * .073 + z * .051);
    for (const [mx, mz, r, k] of D.MOUNDS) { const d = Math.hypot(x - mx, z - mz) / (r * 1.25); if (d < 1) h += k * ease(1 - d); }
    return Math.max(.4, h);
  }

  // dist(x, z) → [바깥으로 떨어진 거리, 그 지점의 높이]
  stamp(x0, x1, z0, z1, dist, priority) {
    const m = BLEND + CELL, C = CELL;
    for (let j = Math.max(0, Math.floor((z0 - m - this.z0) / C)); j <= Math.min(this.nz - 1, Math.ceil((z1 + m - this.z0) / C)); j++)
      for (let i = Math.max(0, Math.floor((x0 - m - this.x0) / C)); i <= Math.min(this.nx - 1, Math.ceil((x1 + m - this.x0) / C)); i++) {
        const [d0, y] = dist(this.x0 + i * C, this.z0 + j * C), d = Math.max(0, d0); if (d >= BLEND) continue;
        const t = 1 - ease(d / BLEND), w = t * priority / (d * d + .004), k = j * this.nx + i; this.sum[k] += w * y; this.weight[k] += w; if (t > this.near[k]) this.near[k] = t;
      }
  }
  rect(x0, x1, z0, z1, y, m = MARGIN, priority = 12) { this.stamp(x0, x1, z0, z1, (x, z) => [Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1)) - m, y], priority); }

  carve() {
    for (const p of D.PLAZAS) p.r ? this.stamp(p.x - p.r, p.x + p.r, p.z - p.r, p.z + p.r, (x, z) => [Math.hypot(x - p.x, z - p.z) - p.r - MARGIN, p.y], 12) : this.rect(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2, p.y);
    for (const b of D.BUILDINGS) { if (b.site) continue;
      if (b.zone === 'castle') continue;
      const c = Math.cos(b.yaw ?? 0), n = Math.sin(b.yaw ?? 0), R = Math.hypot(b.w, b.d) / 2;
      this.stamp(b.x - R, b.x + R, b.z - R, b.z + R, (x, z) => { const dx = x - b.x, dz = z - b.z; return [Math.hypot(Math.max(0, Math.abs(dx * c - dz * n) - b.w / 2), Math.max(0, Math.abs(dx * n + dz * c) - b.d / 2)) - MARGIN, b.y]; }, 12);
    }
    for (const r of D.ROADS) { const P = roadPath(r); for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; this.stamp(Math.min(a[0], b[0]) - r.w / 2, Math.max(a[0], b[0]) + r.w / 2, Math.min(a[1], b[1]) - r.w / 2, Math.max(a[1], b[1]) + r.w / 2, (x, z) => { const [d, t] = segDist(x, z, a, b); return [d - r.w / 2 - MARGIN, a[2] + (b[2] - a[2]) * t]; }, 1); } }
    for (const r of D.RAMPS) { // 경사로가 시작하는 바닥
      if (r.under) continue; const L = 3;
      r.dir === 'n' ? this.rect(r.x0, r.x1, r.z1, r.z1 + L, r.y0) : r.dir === 's' ? this.rect(r.x0, r.x1, r.z0 - L, r.z0, r.y0) : r.dir === 'e' ? this.rect(r.x0 - L, r.x0, r.z0, r.z1, r.y0) : this.rect(r.x1, r.x1 + L, r.z0, r.z1, r.y0);
    }
    for (const p of D.PONDS) this.stamp(p.x - p.rx, p.x + p.rx, p.z - p.rz, p.z + p.rz, (x, z) => [(Math.hypot((x - p.x) / p.rx, (z - p.z) / p.rz) - .72) * p.rz, p.bed], 2);
    for (const h of D.HOLES) if (h.id !== 'castle_shaft') this.rect(h.x0, h.x1, h.z0, h.z1, h.top);
    const S = D.PLATFORM; this.rect(S.x0 - 6, S.x1, S.z0, S.z1, S.y);

    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i, base = this.natural(this.x0 + i * CELL, this.z0 + j * CELL), t = this.near[k]; this.h[k] = t ? base + (this.sum[k] / this.weight[k] - base) * t : base; }
  }

  inHole(x, z) { for (const h of D.HOLES) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) return true; return false; }
  inTerrace(x, z) { const T = D.TERRACE; return x > T.x0 && x < T.x1 && z > T.z0 && z < T.z1; }

  // 격자 삼각형과 정확히 같은 높이
  at(x, z) {
    const u = Math.max(0, Math.min(this.nx - 1.001, (x - this.x0) / CELL)), v = Math.max(0, Math.min(this.nz - 1.001, (z - this.z0) / CELL)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.nx + i, H = this.h;
    return a + b < 1 ? H[k] + (H[k + 1] - H[k]) * a + (H[k + this.nx] - H[k]) * b : H[k + this.nx + 1] + (H[k + this.nx] - H[k + this.nx + 1]) * (1 - a) + (H[k + 1] - H[k + this.nx + 1]) * (1 - b);
  }
  // 걸을 수 있는 지면. 구멍과 성 언덕 안쪽은 지형이 없다
  ground(x, z) { return this.inHole(x, z) || this.inTerrace(x, z) ? null : this.at(x, z); }
  // 물건을 놓을 때 쓰는 지표 높이
  surface(x, z) { return this.inTerrace(x, z) ? D.TERRACE.top : this.at(x, z); }
}
