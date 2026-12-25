// 유령열차에 들이받힌 몸과 흩어진 쇠붙이의 물리 (play/rail.js가 쓴다)
//   Hull = 구르는 몸 하나. 무게중심의 자리와 속도, 방향과 회전 속도를 가지고, 열차 앞머리, 객차, 벽, 바닥에 닿은 자리마다 충격량을 받는다. 화면의 몸은 늘 이 자리와 방향을 그대로 따른다
//   lag = 팔다리와 허리가 몸통보다 늦게 따라오는 정도(몸 기준 방향). 자세(clown.js의 hurl)가 이 값만 보고 정해지므로 움직임과 물리가 어긋나지 않는다
//   Shard = 떨어져 나간 쇠붙이 하나. 튀고, 구르다가 납작하게 멎는다
import * as THREE from 'three';
const { sin, cos, abs, min, max, hypot, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => max(a, min(b, v));
export const CRASH = { g: 15, up: .95, r: .34, bounce: .16, grip: .56, inertia: .16, snap: .16, wedge: .95 }; // 중력, 무게중심의 높이, 몸의 반지름, 튀는 정도, 바닥 마찰, 관성, 접착제가 버티는 시간(초), 앞머리가 비스듬히 밀어내는 정도
const R0 = V(), N = V(), J = V(), P = V(), W = V(), DQ = new THREE.Quaternion(), Y = V(0, 1, 0), H = 1 / 240;
const PROBE = [[0, .62, 0], [0, -.6, 0], [.3, .3, 0], [-.3, .3, 0], [.24, -.35, .1], [-.24, -.35, .1], [0, .2, .3], [0, .2, -.28], [0, -.2, .3], [0, -.2, -.26]].map(p => V(...p));

export class Hull {
  constructor(world, at, yaw) { this.w = world; this.c = V(at.x, at.y + CRASH.up, at.z); this.v = V(); this.q = new THREE.Quaternion().setFromAxisAngle(Y, yaw); this.o = V(); this.lag = V(); this.lv = V(); this.pin = { p: V(), q: this.q }; this.t = 0; this.down = 0; this.quiet = 0; this.hits = []; this.touch = 0; this.set = 0; this.seat(); }
  seat() { this.pin.p.set(0, -CRASH.up, 0).applyQuaternion(this.q).add(this.c); return this.pin; }
  get speed() { return this.v.length(); }
  // 한 점에 닿았다. n = 밀어내는 쪽, r = 무게중심에서 그 점까지, vs = 닿은 물체의 속도
  hit(n, r, vs, e, mu) {
    W.copy(this.o).cross(r).add(this.v).sub(vs); const vn = W.dot(n); if (vn >= 0) return 0; const rn = J.copy(r).cross(n), jn = -(1 + e) * vn / (1 + rn.lengthSq() / CRASH.inertia); this.v.addScaledVector(n, jn); this.o.addScaledVector(rn, jn / CRASH.inertia);
    W.addScaledVector(n, -vn); const vt = W.length(); if (vt > 1e-4) { W.multiplyScalar(-1 / vt); const rt = J.copy(r).cross(W), jt = min(mu * jn, vt / (1 + rt.lengthSq() / CRASH.inertia)); this.v.addScaledVector(W, jt); this.o.addScaledVector(rt, jt / CRASH.inertia); } return -vn;
  }
  // nose(u) = 이 프레임 안의 u(0~1)에서 앞머리의 { x, y, z, yaw(달리는 쪽), v }, cars = 객차의 자리
  step(dt, nose, cars = []) {
    const n = max(1, Math.ceil(dt / H)), h = dt / n, C = CRASH, v0 = J.copy(this.v).clone(); for (let i = 0; i < n; i++) {
      this.t += h; this.v.y -= C.g * h; if (this.t < C.snap) { const k = Math.exp(-h * 2.4); this.v.x *= k; this.v.z *= k; } // 접착제가 뜯길 때까지 잡아당긴다
      this.c.addScaledVector(this.v, h); const w = this.o.length(); if (w > 1e-5) this.q.premultiply(DQ.setFromAxisAngle(R0.copy(this.o).divideScalar(w), w * h)).normalize();
      this.push(nose((i + 1) / n), h); for (const c of cars) this.side(c); this.wall(); this.floor(h); if (this.down) { this.o.multiplyScalar(Math.exp(-h * (1.2 + 3.5 * clamp(1 - this.v.length() / 4, 0, 1)))); }
    }
    // 팔다리는 속도가 바뀐 만큼 뒤에 남는다
    DQ.copy(this.q).invert(); const L = R0.copy(this.v).sub(v0).applyQuaternion(DQ); this.lv.addScaledVector(L, -.62); for (let i = 0; i < 3; i++) { const k = dt / 3; this.lv.addScaledVector(this.lag, -85 * k).multiplyScalar(Math.exp(-8 * k)); this.lag.addScaledVector(this.lv, k); } this.lag.clampLength(0, .85);
    if (this.down && this.v.length() < .5 && this.o.length() < 1.6) this.quiet += dt; else this.quiet = max(0, this.quiet - dt); return this.seat();
  }
  // 앞머리: 둥근 해골과 비스듬한 턱. 가운데에서 벗어날수록 옆으로 밀어낸다. 붙은 동안에는 접착제가 발목을 잡아당긴다
  push(q, h) {
    const C = CRASH, s = sin(q.yaw), c = cos(q.yaw), dx = this.c.x - q.x, dz = this.c.z - q.z, f = dx * s + dz * c, l = dx * c - dz * s, y = this.c.y - q.y; if (abs(l) > 1.1 + C.r * .5 || y > 2.3 || f < -1.6) return; const face = -.3 * (abs(l) / 1.1) ** 2, pen = face + C.r - f; if (pen <= 0) return; this.touch = this.t; const k = C.wedge * max(.82, .35 + min(1, abs(l + .22) * 1.6)) * (l < -.5 ? -1 : 1), L = hypot(1, k); // l의 양수는 승강장 쪽
    N.set((s + c * k) / L, .3, (c - s * k) / L).normalize(); this.c.x += s * min(pen, .05); this.c.z += c * min(pen, .05); P.copy(N).multiplyScalar(-C.r); P.y = clamp(q.y + .72 - this.c.y, -.5, .3); const hard = this.hit(N, P, V(s * q.v, 0, c * q.v), C.bounce, .35); if (hard > 1.5) this.hits.push(['train', hard, this.c.x - N.x * C.r, this.c.y + P.y, this.c.z - N.z * C.r]);
  }
  side(q) { const s = sin(q.yaw), c = cos(q.yaw), dx = this.c.x - q.x, dz = this.c.z - q.z, f = dx * s + dz * c, l = dx * c - dz * s, r = 1.08 + CRASH.r * .8; if (abs(f) > 1.75 || abs(l) > r || this.c.y > q.y + 1.9) return; const e = l < 0 ? -1 : 1, d = r - abs(l); if (d > .6) return; this.c.x += c * e * d; this.c.z -= s * e * d; N.set(c * e, 0, -s * e); this.hit(N, P.copy(N).multiplyScalar(-CRASH.r), V(s * q.v, 0, c * q.v), .1, .2); }
  wall() { const b = this.b ??= { x: 0, y: 0, z: 0, r: .3 }; b.x = this.c.x; b.z = this.c.z; b.y = this.c.y - .45; const x = b.x, z = b.z; if (!this.w.resolve(b, c => c.id === 'train' || c.type === 'cyl' && c.r < .06)) return; const d = hypot(b.x - x, b.z - z); if (d < .004 || d > .5) return; N.set((b.x - x) / d, 0, (b.z - z) / d); this.c.x = b.x; this.c.z = b.z; const hard = this.hit(N, P.copy(N).multiplyScalar(-CRASH.r), V(), .2, .4); if (hard > 1.5) this.hits.push(['wall', hard, b.x, this.c.y, b.z]); }
  floor() {
    let low = 0, hard = 0; const y = this.w.ground(this.c.x, this.c.z, this.c.y + .1)?.y; if (y === undefined) return; this.y = y; let best = null, bd = .012; for (const p of PROBE) { R0.copy(p).applyQuaternion(this.q); const d = y - (this.c.y + R0.y); if (d > low) low = d; if (d > bd) { bd = d; best = p; } } if (low <= 0) return; this.c.y += low * .35; for (const p of PROBE) { P.copy(p).applyQuaternion(this.q); if (this.c.y + P.y > y + .015) continue; hard = max(hard, this.hit(Y, P.clone(), W.set(0, 0, 0).clone(), hard > 2 ? CRASH.bounce * 1.6 : 0, CRASH.grip)); } this.down = 1; if (hard > 1.6) this.hits.push(['floor', hard, this.c.x, y, this.c.z]);
  }
}

export class Shard {
  constructor(p, v, q) { this.p = p; this.v = v; this.q = q ?? new THREE.Quaternion(); this.ax = V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); this.w = 4 + Math.random() * 14; this.rest = 0; this.rung = 0; }
  // 멎으면 true. ring = 바닥에 부딪힐 때마다
  step(dt, world, ring) {
    if (this.rest) return true; const n = max(1, Math.ceil(dt / (1 / 90))), h = dt / n; for (let i = 0; i < n; i++) { this.v.y -= 15 * h; const b = { x: this.p.x + this.v.x * h, y: this.p.y - .1, z: this.p.z + this.v.z * h, r: .12 }, x = b.x, z = b.z; if (world.resolve(b, c => c.r < .06) && hypot(b.x - x, b.z - z) < .4) { if (abs(b.x - x) > .002) this.v.x *= -.35; if (abs(b.z - z) > .002) this.v.z *= -.35; } this.p.x = b.x; this.p.z = b.z; this.p.y += this.v.y * h; const y = world.ground(this.p.x, this.p.z, this.p.y + .2)?.y; if (y !== undefined && this.p.y < y + .07) { this.p.y = y + .07; if (this.v.y < -1.4) { ring?.(-this.v.y, this); this.v.y *= -.34; this.w *= .7; } else this.v.y = 0; const f = Math.exp(-h * 5); this.v.x *= f; this.v.z *= f; this.w *= Math.exp(-h * 4); } this.q.premultiply(DQ.setFromAxisAngle(this.ax, this.w * h)).normalize(); }
    if (hypot(this.v.x, this.v.z) < .12 && abs(this.v.y) < .2) this.rest = 1; return !!this.rest;
  }
}
