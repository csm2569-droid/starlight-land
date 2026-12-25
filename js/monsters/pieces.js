// 여럿이의 떨어져 나온 부품: 솔기가 풀린 팔, 다리, 머리, 몸통이 저마다 따로 떨어져 바닥에 눕는다 (play/pincer.js)
//   막대 하나를 두 점(이음매 a, 끝 b)으로 다루는 간단한 물리. 두 점은 늘 같은 거리를 지키고 바닥과 벽에 부딪힌다. 그래서 긴 팔은 눕고 머리는 구른다
//   몸을 새로 만들지 않는다. 원래 모델의 뼈를 그 자리로 옮겨 놓을 뿐이라, 다시 붙을 때도 같은 부품이다. k = 0이면 바닥에, 1이면 몸에 붙어 있다
import * as THREE from 'three';
const { hypot, max, min, abs, sin, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => max(a, min(b, v));
const Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), T0 = V(), T1 = V();
// [뼈, 이음매에서 끝까지 (기준 자세), 굵기]. 부모가 먼저 온다
export const LOOSE = { hips: [[0, .52, 0], .17], legL: [[-.02, -.9, .02], .06], legR: [[.05, -.88, .02], .06], armP: [[-.34, -.8, .06], .05], armX: [[.5, -.3, .04], .05], armB: [[.12, -.42, .06], .07], armK: [[.11, -.2, .12], .05], headC: [[0, .04, .16], .1], headB: [[.03, .2, 0], .11], headA: [[-.02, .22, 0], .12] };
export const ORDER = Object.keys(LOOSE);

export class Stick {
  constructor(a, b, r, v = V(), spin = V()) { this.a = a.clone(); this.b = b.clone(); this.r = r; this.L = a.distanceTo(b); this.va = v.clone().add(spin); this.vb = v.clone().sub(spin); this.rest = 0; this.still = 0; this.d0 = b.clone().sub(a).normalize(); this.k = 0; }
  // 멎으면 true. ring(세기, this) = 바닥에 부딪힐 때
  step(dt, world, ring) {
    if (this.rest) return true; const n = max(1, Math.ceil(dt * 120)), h = dt / n; let hard = 0; for (let i = 0; i < n; i++) {
      for (const [p, v] of [[this.a, this.va], [this.b, this.vb]]) { v.y -= 13 * h; const q = this.box ??= { x: 0, y: 0, z: 0, r: .1 }; q.x = p.x + v.x * h; q.z = p.z + v.z * h; q.y = p.y - .12; const x = q.x, z = q.z; if (world.resolve(q, c => c.r < .06) && hypot(q.x - x, q.z - z) < .35) { if (abs(q.x - x) > .002) v.x *= -.3; if (abs(q.z - z) > .002) v.z *= -.3; } p.x = q.x; p.z = q.z; p.y += v.y * h; const y = world.ground(p.x, p.z, p.y + .35)?.y; if (y !== undefined && p.y < y + this.r) { p.y = y + this.r; if (v.y < -1) { hard = max(hard, -v.y); v.y *= -.28; } else v.y = max(0, v.y); const f = Math.exp(-h * 6); v.x *= f; v.z *= f; } }
      const d = T0.copy(this.b).sub(this.a), l = d.length() || 1e-4, e = (l - this.L) / l * .5; this.a.addScaledVector(d, e); this.b.addScaledVector(d, -e); const u = T1.copy(d).divideScalar(l), w = (this.vb.dot(u) - this.va.dot(u)) * .5; this.va.addScaledVector(u, w); this.vb.addScaledVector(u, -w);
    }
    if (hard > 1.2) ring?.(hard, this); this.still = this.va.length() + this.vb.length() < .35 ? this.still + dt : 0; if (this.still > .25) this.rest = 1; return !!this.rest;
  }
}
// 지금 자세에서 부품 하나를 떼어 낸다. push = 튀는 속도
export function tear(a, bone, push = V(), spin = V()) { const [ax, r] = LOOSE[bone], b = a.rig.b[bone], P = a.at(bone), E = a.at(bone, ...ax), o = new Stick(V(P.x, P.y, P.z), V(E.x, E.y, E.z), r * (a.R.size ?? 1), push, spin); o.q0 = a.root.quaternion.clone().multiply(b.Q); o.bone = bone; (a.parts ??= {})[bone] = o; return o; }
// 물리를 거치지 않고 변이만 볼 때 (관찰 화면): 둘레의 바닥에 눕혀 둔다
export function strewn(a, w = 1) {
  const R = a.R, S = Math.sin(R.yaw), C = Math.cos(R.yaw), at = (x, z, y) => { const X = R.x + x * C + z * S, Z = R.z + z * C - x * S; return V(X, a.ground(X, Z, R.y) + y, Z); }; a.parts = {}; [['hips', 0, 0, .3], ['legL', -.9, .35, 1.3], ['legR', .75, -.5, 2.6], ['armP', -1.15, .9, -.6], ['armX', 1.25, .55, .9], ['armB', .55, 1.25, 2], ['armK', -.35, 1.35, .4], ['headC', .2, .85, 0], ['headB', 1.3, 1.3, 1], ['headA', -.75, 1.6, -.4]].forEach(([n, x, z, t]) => { x *= w; z *= w; const [ax, r] = LOOSE[n], L = hypot(...ax), o = new Stick(at(x, z, r), at(x + sin(t) * L, z + Math.cos(t) * L, r), r); o.q0 = new THREE.Quaternion().setFromUnitVectors(V(...ax).normalize(), o.d0); o.bone = n; o.rest = 1; a.parts[n] = o; });
}
// 떨어진 부품의 뼈를 바닥의 자리에 놓는다. 자세를 다 만든 뒤에 부른다. 끌려올 때는 바닥을 긁으며 툭툭 끊어져 움직이다가, 몸 가까이에서 들려 올라가 물린다
export function lay(a, g) {
  const D = a.parts ?? {}, R = a.root, z = a.R.size ?? 1; g.fk(); if (a.strain) { const c = g.b.chest.P.clone(); for (const n in a.strain) { const k = a.strain[n]; if (k > 0 && !D[n]) { const p = g.b[n].P.clone(), d = p.clone().sub(c); d.y *= .6; g.put(n, p.addScaledVector(d.normalize(), .085 * k)); g.fk(); } } } /* 솔기가 터지기 전에 벌어진다 (a.strain) */ const inv = Q0.copy(R.quaternion).invert().clone();
  for (const n of ORDER) {
    const o = D[n]; if (!o || o.k >= 1) continue; const b = g.b[n], q = Q1.setFromUnitVectors(o.d0, T0.copy(o.b).sub(o.a).normalize()).multiply(o.q0).clone(), P = o.a.clone().sub(R.position).applyQuaternion(inv).divideScalar(z); q.premultiply(inv); const k = clamp(o.k);
    const torso = n === 'hips', set = (p, r) => { if (torso) { b.add.copy(p).sub(b.o); b.q.copy(r); } else { g.put(n, p); g.face(n, r); } g.fk(); }; if (k <= 0) { set(P, q); continue; } const u = torso ? ease(k) : ease(clamp(k / .72)), s = torso ? u : (Math.floor(u * 5) + ease(clamp((u * 5 % 1) * 1.8))) / 5, up = torso ? ease(k) : ease(clamp((k - .6) / .4)), W = b.P.clone(), J = torso ? 0 : (1 - up) * sin(k * PI); // 바닥에서는 다섯 번에 나누어 끌려온다
    P.set(P.x + (W.x - P.x) * s, P.y + (W.y - P.y) * up + .03 * J * abs(sin(k * 41)), P.z + (W.z - P.z) * s); if (J > .01) q.premultiply(Q1.setFromAxisAngle(T0.set(0, 1, 0), J * .55 * sin(k * 23 + n.length * 2))); set(P, q.slerp(b.Q.clone(), up));
  }
}
