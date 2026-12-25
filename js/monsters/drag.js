// 무너진 목: 목화가 괘종시계의 추에 맞은 뒤(play/clock.js), 더는 머리를 받치지 못하는 목
//   마디 여덟 개를 잇는 밧줄처럼 실제로 바닥에 떨어지고, 끌리고, 벽과 가구에 걸린다. 몇 마디는 꺾인 채로 굳어 끝까지 펴지지 않는다
//   goal = 머리를 들어 올릴 자리(맵 기준), pull = 들어 올리는 힘 0~1, pins = 붙들린 마디 [번호, 자리], balls = 밀어내는 둥근 물체(시계추) { x, y, z, r, vx, vy, vz }
//   여러 번 돌려 보아야 하는 장면(morphosis.js)에서는 물리 대신 정해 둔 모양(SHAPE)을 시각으로 잇는다. 좌표는 몬스터 기준이고, 두 방식 모두 pts로 목뼈를 놓는다
import { clamp, drift, ease, euler, mix, vec } from './rig.js';
const { sin, cos, hypot, abs, min, max, floor, atan2, PI } = Math;
export const LINK = [.46, .52, .56, .56, .58, .56, .52], NAMES = LINK.map((_, i) => 'neck' + i), LONG = LINK.reduce((a, b) => a + b, 0), THICK = .13, HEAD = .25;
const KINK = { 2: .74, 4: .86, 5: .66 }; // 꺾인 채 굳은 마디: 앞뒤 두 마디를 폈을 때의 길이에 대한 최대 비율
const R0 = i => i === 7 ? HEAD : THICK;

export class Drag {
  constructor(a) { this.a = a; this.p = NAMES.map(() => vec()); this.p.push(vec()); this.q = this.p.map(() => vec()); this.acc = 0; this.side = 1; this.goal = null; this.pull = 0; this.pins = []; this.balls = []; this.trail = []; this.snag = 0; this.roll = 1.2; this.ready = false; this.grow = 1; this.twitch = 0; this.speed = 0; }
  // 지금 목이 있는 자리에서 이어서 시작한다
  seed() { const a = this.a, b = a.rig.b; this.p.forEach((p, i) => { const w = a.world(b[i < 7 ? NAMES[i] : 'head'].P.clone()); p.set(w.x, w.y, w.z); this.q[i].copy(p); }); this.trail = []; this.acc = 0; this.ready = true; return this; }
  kick(i, x, y, z) { this.q[i].x -= x / 60; this.q[i].y -= y / 60; this.q[i].z -= z / 60; } // 마디 하나를 친다 (m/s)
  step() {
    const a = this.a, R = a.R, z = R.size ?? 1, A = a.world(a.rig.b.neck0.P.clone()), P = this.p, Q = this.q, h = 1 / 60; if (!this.ready || hypot(P[0].x - A.x, P[0].z - A.z) > 2.5 || abs(P[0].y - A.y) > 2.5) this.seed(); let n = min(6, floor(this.acc * 60 + .001)); this.acc = min(.03, max(0, this.acc - n * h)); if (n < 1) { P[0].set(A.x, A.y, A.z); return; }
    const T = this.trail; if (!T.length || hypot(T[0].x - A.x, T[0].z - A.z) > .25) { T.unshift({ x: A.x, z: A.z }); if (T.length > 26) T.pop(); } const s = sin(R.yaw), c = cos(R.yaw), ax = (A.x - P[0].x) / n, ay = (A.y - P[0].y) / n, az = (A.z - P[0].z) / n, L = LINK.map(l => l * z * this.grow), lift = this.goal ? ease(clamp(this.pull)) : 0, hx = P[7].x, hz = P[7].z; const G = lift > .01 ? this.arch(this.goal, L) : null;
    while (n--) {
      P[0].x += ax; P[0].y += ay; P[0].z += az; Q[0].copy(P[0]); for (let i = 1; i < 8; i++) { const p = P[i], q = Q[i], air = p.y > this.floorAt(p) + R0(i) + .03, k = air ? .985 : i === 7 ? .8 : .7, vx = clamp((p.x - q.x) * k, -.3, .3), vy = clamp((p.y - q.y) * .985, -.3, .3), vz = clamp((p.z - q.z) * k, -.3, .3); q.copy(p); p.x += vx; p.y += vy - 9.8 * h * h * (1 - lift * .9); p.z += vz; if (G) { const w = lift * .11 * (i > 4 ? 1.5 : 1); p.x += (G[i].x - p.x) * w; p.y += (G[i].y - p.y) * w; p.z += (G[i].z - p.z) * w; q.x += (p.x - q.x) * w; q.y += (p.y - q.y) * w; q.z += (p.z - q.z) * w; } }
      for (const [i, w] of this.pins) { P[i].set(w.x, w.y, w.z); Q[i].copy(P[i]); }
      for (let it = 0; it < 9; it++) {
        for (let i = 0; i < 7; i++) this.tie(P[i], P[i + 1], L[i], i === 0 ? 0 : .5, 1); for (let i = 0; i < 6; i++) { const full = L[i] + L[i + 1], k = KINK[i + 1]; if (k) this.tie(P[i], P[i + 2], full * mix(k, 1, lift * .5), i ? .5 : 0, .5, 1); else this.tie(P[i], P[i + 2], full * .62, i ? .5 : 0, .35, -1); }
        for (const [i, w] of this.pins) P[i].set(w.x, w.y, w.z); if (it % 3 === 2) for (let i = 1; i < 8; i++) this.solid(P[i], Q[i], i, s, c, z, A);
      }
      let long = 0; for (let i = 0; i < 7; i++) long += P[i].distanceTo(P[i + 1]) / L[i] / 7; this.taut = long; // 모퉁이에 걸려 팽팽해지면, 몸이 지나온 길을 따라 끌려 나온다
      if (long > 1.12) { this.snag = min(1, this.snag + h * 2); let u = 0, j = 0; for (let i = 1; i < 8; i++) { u += L[i - 1]; const m = min(T.length - 1, u * .8 / .25), t0 = T[floor(m)]; if (t0) { const w = .12 * min(1, (long - 1.1) * 5); P[i].x += (t0.x - P[i].x) * w; P[i].z += (t0.z - P[i].z) * w; } } } else this.snag = max(0, this.snag - h);
    }
    this.speed = mix(this.speed, hypot(P[7].x - hx, P[7].z - hz) / max(.016, this.dt ?? .033), .3);
  }
  tie(a, b, l, wa, k, only = 0) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4; if (only > 0 && d < l || only < 0 && d > l) return; const e = (d - l) / d * k, wb = 1 - wa; a.x += dx * e * wa; a.y += dy * e * wa; a.z += dz * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb; b.z -= dz * e * wb; }
  floorAt(p) { return this.a.ground(p.x, p.z, p.y - .1); }
  solid(p, q, i, s, c, z, A) {
    const R = this.a.R, r = R0(i) * z, f = this.floorAt(p) + r; if (p.y < f) { p.y = f; if (q.y < f) q.y = f; } for (const b of this.balls) { const dx = p.x - b.x, dy = p.y - b.y, dz = p.z - b.z, d = hypot(dx, dy, dz * 1.6), m = b.r + r; if (d < m) { const k = (m - d) / (d || 1); p.x += dx * k; p.y += dy * k; p.z += dz * k; this.touched = 1; } }
    if (i > 1 && !this.free) { const dx = p.x - R.x, dz = p.z - R.z, x = (dx * c - dz * s) / z, l = (dx * s + dz * c) / z, y = (p.y - R.y) / z, w = .5; if (abs(x) < w && l > -.95 && l < .5 && y < 2.1) { const t = y > 1.95 ? 0 : (abs(x) > .06 ? Math.sign(x) : this.side) * w - x; if (!t) p.y = R.y + 2.1 * z; else { const e = t * .5 * z; p.x += c * e; p.z -= s * e; } } } // 제 몸은 뚫지 않고 옆으로 비껴 끌린다
    const W = this.a.solid; if (W && i > 0) W(p, r);
  }
  // 들어 올릴 때의 모양: 가슴에서 처졌다가 머리 쪽에서 솟는다. 마디마다 꺾인 채다
  arch(g, L) { const P0 = this.p[0], a = this.a, R = a.R, out = [P0], t0 = a.t; let dx = g.x - P0.x, dz = g.z - P0.z; const d = hypot(dx, dz) || 1, px = -dz / d, pz = dx / d, low = min(P0.y, g.y), all = L.reduce((x, y) => x + y, 0), slack = max(0, all - hypot(d, g.y - P0.y)); for (let i = 1; i < 8; i++) { const u = i / 7, sag = sin(u * PI) * min(1.3, slack * .55), z = (i % 2 ? 1 : -1) * .16 * sin(u * PI) + .1 * sin(t0 * 1.7 + i); out.push({ x: P0.x + dx * u + px * z, y: max(R.y + .15, mix(P0.y, g.y, u ** 1.4) - sag * (1 - u * .5)), z: P0.z + dz * u + pz * z }); } return out; }
  pts() { this.step(); return this.p.map(p => this.a.local(p)); }
}

// ── 정해 둔 모양 ── 몬스터 기준 여덟 점 [옆, 높이, 앞]. 첫 점은 늘 가슴의 목뿌리다
export const SHAPE = {
  heap: [[0, 1.5, .5], [.1, 1.25, .95], [.18, .72, 1.15], [.34, .2, 1.3], [-.1, .14, 1.62], [-.42, .16, 1.3], [-.62, .14, .92], [-.98, .24, 1.12]],
  try1: [[0, 1.5, .5], [.04, 1.5, 1], [.1, 1.1, 1.35], [.3, .5, 1.45], [.1, .14, 1.8], [-.3, .3, 1.85], [-.55, .62, 1.6], [-.8, .7, 1.3]],
  try2: [[0, 1.5, .5], [-.1, 1.75, .95], [-.25, 1.62, 1.42], [.05, 1.2, 1.75], [.4, .85, 1.6], [.5, .95, 1.1], [.36, 1.3, .85], [.62, 1.42, 1.2]],
  try3: [[0, 1.5, .5], [.1, 1.95, .8], [.3, 2.4, .95], [.1, 2.6, 1.4], [-.3, 2.25, 1.6], [-.62, 1.8, 1.5], [-.85, 2.02, 1.12], [-1.15, 1.75, 1.35]],
  spill: [[0, 1.55, .5], [.12, 1.3, .98], [.22, .74, 1.24], [.1, .17, 1.5], [-.4, .14, 1.78], [-.1, .14, 2.25], [.42, .14, 2.38], [.85, .25, 2.1]],
  trail: [[0, 1.6, .5], [.32, 1.3, .8], [.62, .74, .7], [.78, .18, .4], [.95, .14, -.1], [.7, .14, -.6], [1.0, .14, -1.05], [.85, .25, -1.5]],
  rear: [[0, 1.6, .5], [.2, 1.55, .98], [.5, 1.4, 1.35], [.8, 1.5, 1.6], [.75, 1.85, 1.95], [.35, 2.15, 1.85], [.1, 2.5, 1.6], [.02, 2.62, 1.95]],
  live: [[0, 1.5, .5], [.1, 1.25, .95], [.18, .72, 1.15], [.34, .2, 1.3], [-.1, .14, 1.62], [-.42, .16, 1.3], [-.62, .14, .92], [-.98, .24, 1.12]], // 추에 맞아 떨어진 실제 자리. 변이가 시작될 때 clock.js가 적어 준다
  gaze: [[0, 1.6, .5], [.14, 1.2, .95], [.24, .64, 1.2], [.02, .16, 1.5], [-.42, .14, 1.86], [-.45, .3, 2.12], [-.2, .74, 2.26], [.02, 1.14, 2.02]],
};
const TMP = Array.from({ length: 8 }, () => vec());
// L = [[때, 걸리는 시간, 모양 이름], ...]. 앞의 모양에서 다음 모양으로 잇고, 마디의 길이를 다시 맞춘다. grow = 늘어난 정도, wob = 흔들림
export function shapeAt(L, t, root, { grow = 1, wob = 0, n = t, floor = () => 0 } = {}) {
  const K = L.filter(k => t >= k[0]), out = TMP; const base = SHAPE[L[0][2]]; for (let i = 0; i < 8; i++) out[i].set(...base[i]); for (const [at, d, name] of K.slice(K[0] === L[0] ? 1 : 0)) { const S = SHAPE[name]; for (let i = 1; i < 8; i++) { const u = clamp((t - at - i * .03 * min(1, d)) / d), w = ease(u); out[i].lerp(TV.set(...S[i]), w); } }
  for (let i = 1; i < 8; i++) { const k = wob * i / 7; out[i].x += k * drift(n * 1.7, i * 1.3) * .5; out[i].y += k * drift(n * 1.3, i * 2.1 + 4) * .35; out[i].z += k * drift(n * 1.5, i * 1.7 + 9) * .4; } out[0].copy(root); for (let it = 0; it < 3; it++) for (let i = 0; i < 7; i++) { const l = LINK[i] * grow; TV.copy(out[i + 1]).sub(out[i]); const d = TV.length() || 1e-4; TV.multiplyScalar(l / d); out[i + 1].copy(out[i]).add(TV); out[i + 1].y = max(floor(out[i + 1]) + R0(i + 1) + .03, out[i + 1].y); }
  return out;
}
const TV = vec();
// 목뼈와 머리를 놓는다. a.neck8 = { pts(root), head: { yaw, pitch, roll } | null }
export function lay8(a, g) {
  const D = a.drag, pts = D.pts(g.b.neck0.P), h = D.pose?.(g); g.chain(NAMES, g.b.head.at, pts); g.fk(); if (h) return g.face('head', euler(h.pitch, h.yaw, h.roll));
  const H = g.b.head.P, low = clamp(1 - (H.y - .25) / .9), at = a.aim(H, 2.7), t = a.t, still = clamp(1 - D.speed / 3), J = a.nk8 ??= { y: 0, r: 0, ty: 0, tr: 0, in: 0 }; if ((J.in -= a.dt) < 0) { J.in = .4 + Math.random() * 2; J.ty = (Math.random() - .5) * 1.1; J.tr = (Math.random() - .5) * .9; } const e = 1 - Math.exp(-a.dt * 11); J.y += (J.ty - J.y) * e; J.r += (J.tr - J.r) * e;
  const look = D.look ?? 1; g.face('head', euler(clamp(at.pitch, -.7, .8) * .8 - .25 * low, at.yaw * look + J.y * (.35 + .3 * (1 - still)), D.side * D.roll * low * (.55 + .45 * still) + J.r * .8 + (1 - low) * .35 * sin(t * .9))); // 바닥에서는 옆으로 누운 채, 얼굴만 플레이어 쪽으로 돈다
}
