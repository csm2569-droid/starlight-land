// 뼈대 조종: 몸통은 각도로, 팔다리와 목은 끝점(손, 발, 머리)을 정하면 관절이 따라온다. 좌표는 몬스터 기준(발밑이 원점, +z가 앞)
import * as THREE from 'three';
const { sin, cos, hypot, PI, min, max, floor, abs, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), E = new THREE.Euler(), q1 = Q(), q2 = Q(), q3 = Q(), v1 = V(), v2 = V(), v3 = V();
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), rnd = (a, b) => a + Math.random() * (b - a), wrap = a => atan2(sin(a), cos(a)), fract = v => v - floor(v);
export const euler = (x, y = 0, z = 0) => Q().setFromEuler(E.set(x, y, z, 'YXZ'));
// 부드럽게 흔들리는 불규칙한 값 (-1~1)
export const drift = (t, s = 0) => (sin(t * 1.3 + s) + sin(t * 2.17 + s * 2.3) + sin(t * .71 + s * 5.1)) / 3;

export class Rig {
  constructor(body) { this.body = body; this.b = {}; this.ease = 1; this.list = body.list.map((d, i) => { const p = d.parent < 0 ? null : body.list[d.parent], b = { name: d.name, parent: p?.name, at: V(...d.at), o: V(...d.at).sub(p ? V(...p.at) : V()), q: Q(), add: V(), k: 1, P: V(), Q: Q(), node: body.bones[i] }; this.b[d.name] = b; return b; }); this.begin(); this.fk(); }
  forget() { for (const b of this.list) b.ik = null; }
  begin() { for (const b of this.list) { b.q.identity(); b.add.set(0, 0, 0); b.k = 1; } }
  rot(n, x, y = 0, z = 0) { this.b[n].q.multiply(q1.setFromEuler(E.set(x, y, z, 'YXZ'))); return this; }
  move(n, x, y, z) { this.b[n].add.add(v1.set(x, y, z)); return this; }
  long(n, k) { this.b[n].k = k; return this; } // 뼈 길이 늘이기
  one(b) { const p = b.parent && this.b[b.parent]; if (!p) { b.P.copy(b.o).add(b.add); b.Q.copy(b.q); } else { b.P.copy(b.o).multiplyScalar(p.k).add(b.add).applyQuaternion(p.Q).add(p.P); b.Q.copy(p.Q).multiply(b.q); } }
  // 부품을 원하는 자리(몬스터 기준)로 떼어 옮긴다
  put(n, v, w = 1) { const b = this.b[n], p = this.b[b.parent]; b.P.lerp(v, w); b.add.copy(b.P).sub(p.P).applyQuaternion(q2.copy(p.Q).invert()).sub(v1.copy(b.o).multiplyScalar(p.k)); return this; }
  fk() { for (const b of this.list) this.one(b); }
  // 전체 기준 방향을 직접 정한다
  face(n, q, w = 1) { const b = this.b[n]; b.Q.slerp(q, w); b.q.copy(this.b[b.parent]?.Q ?? q2.identity()).invert().multiply(b.Q); }
  // names를 잇는 사슬의 끝(tip = 기준 자세에서의 끝점)을 target으로. pole = 관절이 꺾이는 쪽
  reach(names, tip, target, pole, w = 1) {
    const B = names.map(n => this.b[n]), n = B.length; this.one(B[0]); const P = [B[0].P.clone()], L = [], D = []; for (let i = 0; i < n; i++) { const e = i + 1 < n ? B[i + 1].at : tip; D.push(e.clone().sub(B[i].at)); L.push(D[i].length() * B[i].k); D[i].normalize(); }
    const q = Q().copy(this.b[B[0].parent].Q); for (let i = 0; i < n; i++) { q.multiply(B[i].q); P.push(P[i].clone().add(v1.copy(D[i]).applyQuaternion(q).multiplyScalar(L[i]))); } const T = w < 1 ? P[n].clone().lerp(target, w) : target.clone(), all = L.reduce((a, b) => a + b, 0); for (let i = 1; i < n; i++) P[i].addScaledVector(pole, all * .28);
    const A = P[0].clone(), far = T.distanceTo(A); if (far > all * .998) T.sub(A).multiplyScalar(all * .998 / far).add(A);
    for (let it = 0; it < 9; it++) { P[n].copy(T); for (let i = n - 1; i >= 0; i--) P[i].sub(P[i + 1]).normalize().multiplyScalar(L[i]).add(P[i + 1]); P[0].copy(A); for (let i = 0; i < n; i++) P[i + 1].sub(P[i]).normalize().multiplyScalar(L[i]).add(P[i]); }
    for (let i = 0; i < n; i++) { const b = B[i], pq = this.b[b.parent].Q; b.P.copy(P[i]); const base = q2.copy(pq).multiply(b.q); v1.copy(D[i]).applyQuaternion(base); v2.copy(P[i + 1]).sub(P[i]).normalize(); b.Q.setFromUnitVectors(v1, v2).multiply(base); if (b.ik) { base.copy(pq).multiply(b.ik); v1.copy(D[i]).applyQuaternion(base); q3.setFromUnitVectors(v1, v2).multiply(base); if (q3.angleTo(b.Q) > .02) b.Q.copy(q3.slerp(b.Q, this.ease)); } b.q.copy(pq).invert().multiply(b.Q); (b.ik ??= Q()).copy(b.q); } return P[n]; // 많이 접힌 관절이 한순간에 뒤집히지 않도록 지난 자세에서 이어서 돌린다
  }
  // 사슬의 마디를 정해 준 점마다 그대로 놓는다. 마디의 길이도 점 사이에 맞춘다 (drag.js)
  chain(names, tip, P) { const B = names.map(n => this.b[n]); this.one(B[0]); P[0].copy(B[0].P); for (let i = 0; i < B.length; i++) { const b = B[i], pq = this.b[b.parent].Q; v3.copy(i + 1 < B.length ? B[i + 1].at : tip).sub(b.at); const l = v3.length(); v3.divideScalar(l); b.P.copy(P[i]); v2.copy(P[i + 1]).sub(P[i]); b.k = max(.05, v2.length() / l); v2.normalize(); const base = q2.copy(pq).multiply(b.q); v1.copy(v3).applyQuaternion(base); b.Q.setFromUnitVectors(v1, v2).multiply(base); if (b.ik) { base.copy(pq).multiply(b.ik); v1.copy(v3).applyQuaternion(base); q3.setFromUnitVectors(v1, v2).multiply(base); b.Q.copy(q3.slerp(b.Q, this.ease * .3)); } b.q.copy(pq).invert().multiply(b.Q); (b.ik ??= Q()).copy(b.q); } }
  tip(n, x, y, z) { const b = this.b[n]; return V(x, y, z).sub(b.at).applyQuaternion(b.Q).add(b.P); }
  commit() { for (const b of this.list) { const p = b.parent && this.b[b.parent]; b.node.position.copy(b.o); if (p) b.node.position.multiplyScalar(p.k); b.node.position.add(b.add); b.node.quaternion.copy(b.q); } }
}

// 걸음: 발은 땅을 디딘 자리에 붙어 있다가 차례가 되면 옮긴다. feet = [{ x, z, off }] off는 걸음 순서(0~1)
export class Feet {
  constructor(list, land) { this.f = list.map(o => ({ ...o, w: V(), a: V(), on: false, up: 0, j: V() })); this.land = land; this.phase = 0; this.lone = -1; }
  home(f, R, out) { const c = cos(R.yaw), n = sin(R.yaw), x = f.x * (R.wide ?? 1), z = f.z + (f.dz ?? 0); const k = R.size ?? 1; return out.set(R.x + (x * c + z * n) * k, 0, R.z + (z * c - x * n) * k); }
  reset(R) { for (const f of this.f) { this.home(f, R, f.w); f.w.y = R.ground(f.w.x, f.w.z, R.y); f.on = false; f.up = 0; } }
  update(dt, R, v, g) {
    const sp = hypot(v.x, v.z), t = v1, walk = sp > .15; if (walk) { this.phase += sp * dt / g.len; this.lone = -1; }
    this.f.forEach((f, i) => { f.dz = g.dz?.[i] ?? 0;
      this.home(f, R, t); if (hypot(f.w.x - t.x, f.w.z - t.z) > g.len * 1.7 + .6) { f.w.copy(t); f.w.y = R.ground(t.x, t.z, R.y); }
      if (walk) { const ph = fract(this.phase + (g.off?.[i] ?? f.off)), cyc = g.len / sp, sw = g.swing; if (ph < sw) { if (!f.on) { f.on = true; f.a.copy(f.w); f.j.set(rnd(-1, 1), 0, rnd(-1, 1)).multiplyScalar(g.jit ?? 0); } const u = ph / sw, k = g.snap ? ease(clamp(u * g.snap - (g.snap - 1) * .5)) : ease(u), lead = cyc * ((1 - sw) * .5 + sw - ph); t.x += v.x * lead + f.j.x; t.z += v.z * lead + f.j.z; f.w.lerpVectors(f.a, t, k); f.up = sin(u * PI) * g.lift * (g.drag?.[i] ?? 1); } else { f.up = 0; if (f.on) { f.on = false; this.land?.(i, f, sp); } } f.w.y = R.ground(f.w.x, f.w.z, R.y); }
      else { // 멈춰 있을 때는 한 발씩 제자리로
        if (this.lone === -1 && (f.on || hypot(f.w.x - t.x, f.w.z - t.z) > .13)) { this.lone = i; f.t = 0; f.a.copy(f.w); f.on = false; } if (this.lone === i) { f.t += dt / .34; f.w.lerpVectors(f.a, t, ease(min(1, f.t))); f.up = sin(min(1, f.t) * PI) * g.lift * .6; f.w.y = R.ground(f.w.x, f.w.z, R.y); if (f.t >= 1) { this.lone = -1; f.up = 0; this.land?.(i, f, .6); } }
      }
    });
  }
  // 몬스터 기준 좌표. h = 발목 높이
  at(i, R, h = 0) { const f = this.f[i], dx = f.w.x - R.x, dz = f.w.z - R.z, c = cos(R.yaw), n = sin(R.yaw); return V(dx * c - dz * n, f.w.y - R.y, dx * n + dz * c).divideScalar(R.size ?? 1).add(v2.set(0, f.up + h, 0)); }
}
// 값이 목표로 튕기며 따라간다 (귀, 목, 장식)
export class Spring { constructor(k = 60, d = 7) { this.k = k; this.d = d; this.x = 0; this.v = 0; } to(g, dt) { for (let i = 0; i < 2; i++) { const h = min(dt, .05) / 2; this.v += ((g - this.x) * this.k - this.v * this.d) * h; this.x += this.v * h; } return this.x; } }
export const vec = V;
