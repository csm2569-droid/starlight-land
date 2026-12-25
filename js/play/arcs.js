// 전기 줄기: 두 점 사이를 꺾이며 잇는 번개(bolt)와, 지나간 자리에 남아 사그라드는 잔상(trail). 회전목마 감전 사건(waltz.js)이 쓴다
//   모양을 한 덩어리에 모아 한 번에 그린다. 폭은 늘 카메라를 향한다
import * as THREE from 'three';

const { min, max, random, floor } = Math, rnd = (a, b) => a + random() * (b - a), MAX = 30, SEG = 16;
export class Arcs {
  constructor(scene, phone) {
    this.max = phone ? 20 : MAX; const n = this.max * SEG * 4, g = this.geo = new THREE.BufferGeometry(), I = []; this.P = new Float32Array(n * 3); this.C = new Float32Array(n * 3); for (let i = 0; i < n; i += 4) I.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.C, 3)); g.setIndex(I); this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); this.mesh.name = 'arcs'; this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.list = [];
  }
  put(o) { if (this.list.length >= this.max) this.list.shift(); this.list.push(o); return o; }
  // a에서 b로. a와 b는 점이거나 점을 돌려주는 함수(움직이는 것에 붙는다). amp = 꺾이는 폭(길이의 배)
  bolt(a, b, { w = .02, life = .16, amp = .09, power = 1 } = {}) { return this.put({ a, b, w, life, t: 0, amp, power, live: 1, re: 0 }); }
  // 지금의 점들을 그대로 붙들어 두고 사그라든다
  trail(pts, { w = .03, life = .5, power = .55 } = {}) { return this.put({ pts: pts.map(p => [p.x + rnd(-.05, .05), p.y + rnd(-.05, .05), p.z + rnd(-.05, .05)]), w, life, t: 0, power }); }
  shape(o) { const A = typeof o.a === 'function' ? o.a() : o.a, B = typeof o.b === 'function' ? o.b() : o.b; if (!A || !B) return; const L = Math.hypot(B.x - A.x, B.y - A.y, B.z - A.z) * o.amp, P = o.pts = []; for (let i = 0; i <= SEG; i++) { const k = i / SEG, q = L * (.35 + .65 * Math.abs(Math.sin(i * 2.4))) * min(1, k * 5, (1 - k) * 5); P.push([A.x + (B.x - A.x) * k + rnd(-q, q), A.y + (B.y - A.y) * k + rnd(-q, q), A.z + (B.z - A.z) * k + rnd(-q, q)]); } }
  clear() { this.list.length = 0; this.mesh.visible = false; }
  update(dt, eye) {
    if (!this.list.length) { this.mesh.visible = false; return; } const { P, C } = this; let v = 0; this.list = this.list.filter(o => (o.t += dt) < o.life); this.mesh.visible = true;
    for (const o of this.list) {
      if (o.live && (o.re -= dt) <= 0) { o.re = .07; this.shape(o); } const L = o.pts; if (!L) continue; const u = o.t / o.life, f = o.power * (o.live ? 1 - u * u : (1 - u) * (1 - u)), n = min(SEG, L.length - 1);
      for (let i = 0; i < n; i++) {
        const a = L[i], b = L[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], ex = a[0] - eye.x, ey = a[1] - eye.y, ez = a[2] - eye.z, far = Math.hypot(ex, ey, ez); let sx = dy * ez - dz * ey, sy = dz * ex - dx * ez, sz = dx * ey - dy * ex; const s = max(min(o.w, far * .0045), far * .0018) * (1 - .45 * i / n) / (Math.hypot(sx, sy, sz) || 1); sx *= s; sy *= s; sz *= s;
        for (const [q, e] of [[a, 1], [a, -1], [b, 1], [b, -1]]) { const j = v * 3; P[j] = q[0] + sx * e; P[j + 1] = q[1] + sy * e; P[j + 2] = q[2] + sz * e; const k = f * (e > 0 ? 1 : .55); C[j] = .5 * k; C[j + 1] = .76 * k; C[j + 2] = 1.1 * k; v++; }
      }
    }
    P.fill(0, v * 3); this.geo.setDrawRange(0, floor(v / 4) * 6); this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}
