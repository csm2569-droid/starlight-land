// 집게의 네 갈고리. 작업실의 집게(play/pincerkit.js)와, 변이한 여럿이의 등에서 땅을 짚는 다리가 같은 모양을 쓴다. 떨어져 나간 바로 그 갈고리가 몸에 붙는다
import * as THREE from 'three';
const { sin, cos, hypot, max, min, abs, PI } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = t => t * t * (3 - 2 * t);
export const FINGER = { up: .75, low: 1.02 }; // 두 마디의 길이(m)
let GEO = null, MATS = null;
const join = L => { const P = [], N = [], I = []; for (let q of L) { q = q.index ? q.toNonIndexed() : q; P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g; };
// 마디는 원점에서 -y로 1만큼 뻗는다. 갈고리의 배는 +x 쪽으로 휜다
function geos() {
  if (GEO) return GEO; const disc = (y, r, w) => new THREE.CylinderGeometry(r, r, w, 16).rotateX(PI / 2).translate(0, y, 0), beam = (n, f) => { const g = new THREE.BoxGeometry(1, 1, 1, 1, n, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = .5 - p.getY(i), [w, d, x] = f(u); p.setXYZ(i, p.getX(i) * w + x, -u, p.getZ(i) * d); } g.computeVertexNormals(); return g; };
  const up = join([beam(6, u => [.1 - .02 * u, .035, 0]).translate(0, 0, .035), beam(6, u => [.1 - .02 * u, .035, 0]).translate(0, 0, -.035), disc(0, .075, .13), disc(-1, .065, .13), new THREE.CylinderGeometry(.022, .022, .62, 9).translate(.055, -.48, 0), new THREE.CylinderGeometry(.034, .034, .34, 9).translate(.055, -.3, 0)]);
  const low = join([beam(16, u => [.105 * (1 - .82 * u * u), .06 * (1 - .75 * u * u), .17 * sin(u * PI * .95)]), ...[.25, .42, .58].map(u => new THREE.ConeGeometry(.02, .07, 5).rotateZ(PI / 2).translate(.17 * sin(u * PI * .95) - .09, -u, 0))]); return GEO = { up, low };
}
export function material() { return MATS ??= [new THREE.MeshStandardMaterial({ color: 0x7a3428, metalness: .55, roughness: .52, envMapIntensity: .7 }), new THREE.MeshStandardMaterial({ color: 0x55534e, metalness: .85, roughness: .4, envMapIntensity: .8 })]; }
export function finger() { const G = geos(), M = material(), g = new THREE.Group(), up = new THREE.Mesh(G.up, M[0]), low = new THREE.Mesh(G.low, M[1]); for (const m of [up, low]) { m.castShadow = true; m.frustumCulled = false; g.add(m); } g.up = up; g.low = low; return g; }
const D = V(), X = V(), Z = V(), MM = new THREE.Matrix4();
// a에서 b로 뻗은 마디. out = 배가 휘는 쪽
export function span(m, a, b, out, w = 1) { D.copy(a).sub(b); const L = D.length() || 1e-4; D.divideScalar(L); X.copy(out).addScaledVector(D, -out.dot(D)); if (X.lengthSq() < 1e-6) X.set(1, 0, 0); X.normalize(); Z.crossVectors(X, D); m.position.copy(a); m.quaternion.setFromRotationMatrix(MM.makeBasis(X, D, Z)); m.scale.set(w, L, w); }

// 몸에 붙은 네 다리: 끝은 땅에 박혀 있다가 몸이 멀어지면 번갈아 옮겨 짚는다. 좌표는 모두 세계 좌표로 계산하고 마지막에 몸 기준으로 바꾼다
const HOME = [[-1, .95], [1.05, .85], [1, -.95], [-1.1, -.8]], HUB = [[-.13, 1.56, -.12], [.13, 1.54, -.12], [.11, 1.36, -.16], [-.12, 1.38, -.16]];
export class Talons {
  constructor(a) { this.a = a; this.acc = 0; this.k = [1, 1, 1, 1]; this.L = HOME.map((h, i) => { const f = finger(); a.root.add(f); f.visible = false; return { f, i, w: V(), from: V(), u: 1, stick: null }; }); this.ready = 0; }
  world(x, y, z) { const q = this.a.world(V(x, y, z)); return V(q.x, q.y, q.z); }
  home(i, lead = 0) { const R = this.a.R, z = R.size ?? 1, [x, f] = HOME[i], s = sin(R.yaw), c = cos(R.yaw), w = 1 - .4 * (this.a.tight ?? 0), X0 = R.x + (x * w * c + f * s) * z + this.a.v.x * lead, Z0 = R.z + (f * c - x * w * s) * z + this.a.v.z * lead; return V(X0, this.a.ground(X0, Z0, R.y), Z0); }
  plant() { for (const l of this.L) { l.w.copy(this.home(l.i)); l.u = 1; } this.ready = 1; }
  // 바닥에 떨어진 갈고리의 막대(pieces.js의 Stick)
  drop(i, stick) { this.L[i].stick = stick; this.k[i] = 0; }
  step(show = 1) {
    const a = this.a, dt = min(.12, this.acc), z = a.R.size ?? 1, g = a.rig, inv = this.q ??= new THREE.Quaternion(), R = a.root, smear = a.smear ?? 0; this.acc = 0; if (!this.ready || this.L.some(l => l.w.distanceToSquared(R.position) > 25)) this.plant(); inv.copy(R.quaternion).invert(); const loc = p => p.sub(R.position).applyQuaternion(inv).divideScalar(z);
    for (const l of this.L) {
      const i = l.i, k = this.k[i], f = l.f, own = k > 0 ? show : 0; f.visible = !!l.stick || own > .01; if (!f.visible) continue; const H = this.home(i, .16), far = hypot(l.w.x - H.x, l.w.z - H.z); if (l.u >= 1 && far > .5 * z && this.L[(i + 1) % 4].u >= .55 && this.L[(i + 3) % 4].u >= .55) { l.u = 0; l.from.copy(l.w); } if (l.u < 1) { l.u = min(1, l.u + dt / (far > 1.4 ? .1 : .17)); const e = ease(l.u); l.w.lerpVectors(l.from, H, e); l.w.y += sin(l.u * PI) * .42 * z; if (l.u === 1) this.a.on('talon', { i }); }
      const hub = g.tip('chest', ...HUB[i]), tip = loc(l.w.clone()), U = 1.02, W = 1.5, d = V().subVectors(tip, hub), L = min(d.length(), (U + W) * .995); if (smear) { tip.lerp(V(HOME[i][0] * .5, .05, HOME[i][1] * 1.7), smear); d.subVectors(tip, hub); } const n = d.clone().normalize(), out = V(HOME[i][0], 0, HOME[i][1]).normalize(), up = V(0, 1, 0).multiplyScalar(1 - .75 * smear).addScaledVector(out, .35); up.addScaledVector(n, -up.dot(n)).normalize(); const c = clamp((U * U + L * L - W * W) / (2 * U * L), -1, 1), el = hub.clone().addScaledVector(n, U * c).addScaledVector(up, U * Math.sqrt(1 - c * c)); let A = hub, E = el, B = tip, w = 1;
      if (l.stick && k < 1) { const s = l.stick, sa = loc(s.a.clone()), sb = loc(s.b.clone()), m = sa.clone().lerp(sb, .43).add(V(0, .12, 0)), p = ease(clamp(k * 1.3)), q = ease(clamp(k * 1.5 - .5)), r = (Math.floor(p * 4) + ease(clamp((p * 4 % 1) * 1.7))) / 4; A = sa.lerp(hub, r); E = m.lerp(el, q); B = sb.lerp(tip, q); if (k > 0 && k < 1) { E.y += .16 * sin(k * PI) + .03 * sin(k * 60); } w = 1 / z + (1 - 1 / z) * q; } else if (k >= 1) l.stick = null;
      span(f.up, A, E, out, w); span(f.low, E, B, out, w);
    }
  }
  hide() { for (const l of this.L) { l.f.visible = false; l.stick = null; } this.k.fill(1); this.ready = 0; }
  dispose() { for (const l of this.L) l.f.removeFromParent(); }
}
