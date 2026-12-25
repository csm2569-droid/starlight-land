// 길 찾기: 충돌 지도 위에 필요한 칸만 그때그때 만들어 A*로 찾는다. 계단, 비탈, 닫힌 문을 안다
// 한 프레임에 정해진 시간만 쓰고 나머지는 다음 프레임에 이어서 계산한다
const { hypot, abs, max, min, floor, round, sqrt } = Math, S = .6;
export const NAV = { budget: 2.2, max: 16000 }; // 한 프레임에 쓰는 시간(ms), 길 하나에 살펴보는 칸 수의 한도
const NEAR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], isDoor = c => !!c.door;

export class Nav {
  constructor(world) { this.world = world; this.cells = new Map(); this.jobs = []; }
  // 자물쇠가 열리거나 물건이 옮겨지면 지도를 다시 만든다
  clear() { this.cells.clear(); }
  // i, j 칸에 feet 높이에서 들어설 수 있는지. 벽에 조금 걸리면 옆으로 비킨 자리를 쓴다
  cell(i, j, feet) {
    const k = ((i + 1024) * 2048 + j + 1024) * 64 + (round(feet * 2) & 63), old = this.cells.get(k); if (old !== undefined) return old; if (this.cells.size > 60000) this.cells.clear();
    const W = this.world, x = (i + .5) * S, z = (j + .5) * S, g = W.ground(x, z, feet + .05); let c = null;
    if (g && g.y > feet - 1.2) {
      const b = { x, y: g.y + .02, z }; W.resolve(b, isDoor); if (hypot(b.x - x, b.z - z) < .27) { const y = W.ground(b.x, b.z, g.y + .1)?.y ?? g.y, w = { x: b.x, y: y + .02, z: b.z, r: .75 }; c = { i, j, x: b.x, y, z: b.z, id: ((i + 1024) * 2048 + j + 1024) * 64 + (round(y * 2) & 63), tight: W.resolve(w, isDoor), door: this.doorAt(b.x, y, b.z) }; }
    }
    this.cells.set(k, c); return c;
  }
  doorAt(x, y, z) { for (const c of this.world.near(x, z)) { const q = c.door; if (!q || y + 1 < c.y0 || y + 1 > c.y1) continue; const u = (x - c.x) * c.cos - (z - c.z) * c.sin, v = (x - c.x) * c.sin + (z - c.z) * c.cos; if (abs(u) < c.hw + .35 && abs(v) < c.hd + .4) return q; } return null; }
  // 지나갈 수 없는 문: 열쇠가 필요한 문과 두드려도 열리지 않은 문
  shut(q, ban) { return !!q && q.goal < .5 && ((q.locked && !!q.rule?.needs) || !!ban?.has(q)); }
  at(p, spread = 2) { const i = floor(p.x / S), j = floor(p.z / S); let best = null, bd = 1e9; for (let r = 0; r <= spread && !best; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (max(abs(a), abs(b)) !== r) continue; const c = this.cell(i + a, j + b, p.y); if (!c || abs(c.y - p.y) > 1.3) continue; const d = hypot(c.x - p.x, c.z - p.z); if (d < bd) { bd = d; best = c; } } return best; }
  // 이웃 칸으로 옮겨 갈 수 있으면 그 칸
  step(n, di, dj, ban) {
    const c = this.cell(n.i + di, n.j + dj, n.y); if (!c || abs(c.y - n.y) > .62 || this.shut(c.door, ban)) return null; if (di && dj && (!this.cell(n.i + di, n.j, n.y) || !this.cell(n.i, n.j + dj, n.y))) return null;
    if (c.tight || n.tight) { const m = { x: (n.x + c.x) / 2, y: max(n.y, c.y) + .02, z: (n.z + c.z) / 2 }, x = m.x, z = m.z; this.world.resolve(m, isDoor); if (hypot(m.x - x, m.z - z) > .22) return null; } return c;
  }

  // 길을 부탁한다. 끝나면 done(점 목록, 닿았는지)
  find(from, to, { ban, limit = NAV.max, done }) { const job = { from: { ...from }, to: { ...to }, ban, limit, done, n: 0 }; this.jobs.push(job); return job; }
  cancel(job) { const i = this.jobs.indexOf(job); if (i >= 0) this.jobs.splice(i, 1); }
  update(budget = NAV.budget) { const t = performance.now(); while (this.jobs.length) { const j = this.jobs[0]; if (this.run(j, t + budget)) { if (this.jobs[0] === j) this.jobs.shift(); j.done(j.path, j.reached); } if (performance.now() - t > budget) break; } }
  now(from, to, o = {}) { let r = null; const j = { from: { ...from }, to: { ...to }, limit: NAV.max, n: 0, ...o }; this.run(j, Infinity); return r = { path: j.path, reached: j.reached }; }
  run(j, until) {
    if (!j.open) { const a = this.at(j.from), g = this.at(j.to, 3) ?? j.to; j.goal = g; j.path = null; j.reached = false; if (!a) return true; j.open = [[0, a]]; j.cost = new Map([[a.id, 0]]); j.prev = new Map(); j.shutSet = new Set(); j.best = a; j.bh = 1e9; }
    const { open, cost, prev, goal } = j, H = c => { const x = abs(c.x - goal.x), z = abs(c.z - goal.z); return (max(x, z) + min(x, z) * .414 + abs(c.y - goal.y) * .5) * 1.12; };
    for (let k = 0; open.length; k++) {
      if ((k & 15) === 15 && performance.now() > until) return false; const n = pop(open); if (j.shutSet.has(n.id)) continue; j.shutSet.add(n.id); const h = H(n); if (h < j.bh) { j.bh = h; j.best = n; } if (h < 1) { j.reached = true; break; } if (++j.n > j.limit) break;
      const g0 = cost.get(n.id); for (const [a, b] of NEAR) { const c = this.step(n, a, b, j.ban); if (!c || j.shutSet.has(c.id)) continue; const q = c.door, g = g0 + hypot(c.x - n.x, c.z - n.z) + (c.tight ? .45 : 0) + (q && q.goal < .5 ? q.locked ? 14 : 1.6 : 0); if (g < (cost.get(c.id) ?? 1e9)) { cost.set(c.id, g); prev.set(c.id, n); push(open, g + H(c), c); } }
    }
    const P = []; for (let c = j.best; c; c = prev.get(c.id)) P.push(c); P.reverse(); j.path = this.smooth(P, j.ban); j.open = j.cost = j.prev = j.shutSet = null; return true;
  }
  smooth(P, ban) { const out = [P[0]]; let i = 0; while (i < P.length - 1) { let k = min(i + 14, P.length - 1); for (; k > i + 1; k = k - 3 > i + 1 ? k - 3 : k - 1) if (this.line(P[i], P[k], ban)) break; out.push(P[k]); i = k; } return out; }
  // 두 점 사이를 곧장 걸어갈 수 있는지
  line(a, b, ban) {
    const dx = b.x - a.x, dz = b.z - a.z, L = hypot(dx, dz), n = Math.ceil(L / .35); let y = a.y; if (L > 70) return false;
    for (let k = 1; k <= n; k++) { const x = a.x + dx * k / n, z = a.z + dz * k / n, g = this.world.ground(x, z, y + .05); if (!g || y - g.y > .5) return false; y = g.y; const q = { x, y: y + .02, z }; if (this.world.resolve(q, isDoor) && hypot(q.x - x, q.z - z) > .06) return false; const d = this.doorAt(x, y, z); if (this.shut(d, ban) || (d?.locked && d.goal < .5)) return false; } return abs(y - b.y) < 1.1;
  }
}
// 이진 힙
function push(h, k, v) { let i = h.push([k, v]) - 1; while (i) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
function pop(h) { const v = h[0][1], l = h.pop(); if (h.length) { h[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= h.length) break; if (c + 1 < h.length && h[c + 1][0] < h[c][0]) c++; if (h[i][0] <= h[c][0]) break; [h[c], h[i]] = [h[i], h[c]]; i = c; } } return v; }
