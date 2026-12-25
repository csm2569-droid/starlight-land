// 귀, 목, 손가락, 모자처럼 매달린 것이 몸보다 늦게 따라오는 움직임. 뼈 끝이 실제로 얼마나 빨라지고 느려지는지로 흔들린다
//   LOOSE = [뼈, 끝의 방향(위 1, 아래 -1), 뼈 길이, 뻣뻣함, 잦아드는 정도, 따라오는 크기]
import * as THREE from 'three';
const { min, max, PI } = Math, V = () => new THREE.Vector3(), t1 = V(), t2 = V(), q1 = new THREE.Quaternion(), lim = (v, k) => max(-k, min(k, v));
export const LOOSE = {
  rabbit: [['earAL', 1, .3, 70, 5, 1], ['earAR', 1, .3, 55, 4.4, 1.1], ['earBL', 1, .35, 48, 3.6, 1.1], ['earBR', 1, .3, 42, 3.4, 1.2], ['earCL', 1, .35, 36, 3, 1.2], ['earCR', -1, .2, 34, 3, 1.2], ['handL', -1, .15, 60, 5, .7], ['handR', -1, .15, 52, 4.5, .7], ['fingL', -1, .1, 60, 5, .6], ['fingR', -1, .1, 60, 5, .6]],
  star: [['neckB', 1, .2, 90, 8, .5], ['handL', -1, .13, 60, 5, .7], ['handR', -1, .13, 50, 4.4, .8], ['fingL', -1, .1, 60, 5, .8], ['fingR', -1, .1, 52, 4.6, .8]],
  bear: [['little', -1, .3, 40, 3, 1.4], ['head', 1, .25, 60, 7, .35], ['handL', -1, .2, 60, 8, .3], ['handR', -1, .2, 60, 8, .3]],
  clown: [['hat', 1, .3, 62, 3.2, 1.3], ['neck', 1, .14, 110, 6, .5], ['handL', -1, .14, 80, 4, .9], ['handR', -1, .14, 72, 3.8, .9], ['fingL', -1, .1, 80, 4, .8], ['fingR', -1, .1, 80, 4, .8]],
  sheep: [['bell', -1, .14, 46, 2.2, 1.8], ['tail', -1, .3, 40, 3, 1.3]],
  doll: [['foreP', -1, .4, 90, 7, .4], ['handP', -1, .18, 70, 4, .9], ['armB', -1, .3, 46, 2.6, 1.2], ['foreK', 1, .15, 60, 3, 1], ['headC', -1, .2, 52, 2.8, 1.1], ['handX', -1, .18, 66, 4, .9]],
};
export class Sway {
  constructor(id, rig) { this.rig = rig; this.L = LOOSE[id].filter(l => rig.b[l[0]]).map(([n, d, len, k, c, g]) => ({ b: rig.b[n], n, d, len, k, c, g, x: 0, z: 0, vx: 0, vz: 0, P: V(), U: V(), on: 0 })); }
  reset() { for (const s of this.L) { s.x = s.z = s.vx = s.vz = 0; s.on = 0; } }
  // 자세가 정해진 뒤(fk 뒤)에 부른다. dt가 0이면 지금의 휘어짐만 다시 입힌다
  step(dt) {
    const g = this.rig; for (const s of this.L) {
      const p = g.b[s.b.parent]; if (dt > 0) {
        t1.set(0, s.d * s.len, 0).applyQuaternion(p.Q).add(s.b.P); if (s.on > 1) { t2.copy(t1).sub(s.P).divideScalar(dt); const ax = lim((t2.x - s.U.x) / dt, 160), ay = lim((t2.y - s.U.y) / dt, 160), az = lim((t2.z - s.U.z) / dt, 160); s.U.copy(t2); t2.set(ax, ay, az).applyQuaternion(q1.copy(p.Q).invert()); const fx = -t2.z * s.d * s.g * .5, fz = t2.x * s.d * s.g * .5, n = max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { s.vx += (fx - s.x * s.k - s.vx * s.c) * h; s.vz += (fz - s.z * s.k - s.vz * s.c) * h; s.x = lim(s.x + s.vx * h, 1); s.z = lim(s.z + s.vz * h, 1); } } else { if (s.on) s.U.copy(t1).sub(s.P).divideScalar(dt); s.on++; } s.P.copy(t1);
      } if (s.x || s.z) g.rot(s.n, s.x, 0, s.z);
    } g.fk();
  }
}
