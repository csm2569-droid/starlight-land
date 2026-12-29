// 변이한 몸에서 제대로 붙어 있지 않은 것들
//   래빗: 빠진 오른눈, 뜯긴 가면 조각, 태엽 톱니, 끊어진 전선, 떨어지려는 쇠판
//   스타페이스: 부러진 별의 뿔, 입에서 늘어진 톱니, 가슴과 허리의 전선, 팔과 정강이의 쇠판
// 줄에 매달린 추처럼 몸의 움직임보다 늦게 흔들린다. 재질은 모두가 함께 쓰고 버리지 않는다
import * as THREE from 'three';
const { sin, cos, PI, max, min, floor } = Math, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => max(a, min(b, v)), ease = t => t * t * (3 - 2 * t);
let MATS = null; const GEOS = {};
const mats = () => MATS ??= { rust: new THREE.MeshStandardMaterial({ color: 0x5a3c2a, metalness: .6, roughness: .7, envMapIntensity: .7 }), steel: new THREE.MeshStandardMaterial({ color: 0x55575a, metalness: .85, roughness: .45, envMapIntensity: .7 }), brass: new THREE.MeshStandardMaterial({ color: 0x86682e, metalness: .85, roughness: .42, envMapIntensity: .7 }), red: new THREE.MeshStandardMaterial({ color: 0x5e1a17, metalness: 0, roughness: .55, envMapIntensity: .4 }), black: new THREE.MeshStandardMaterial({ color: 0x100f0f, metalness: 0, roughness: .5, envMapIntensity: .4 }), eye: new THREE.MeshStandardMaterial({ color: 0x6e6344, metalness: 0, roughness: .16, envMapIntensity: .8 }), iris: new THREE.MeshStandardMaterial({ color: 0x1c0a03, metalness: 0, roughness: .12, envMapIntensity: .8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0x33240c, metalness: 0, roughness: .5, envMapIntensity: .4, side: THREE.DoubleSide }), mask: new THREE.MeshStandardMaterial({ color: 0x5f563f, metalness: 0, roughness: .55, envMapIntensity: .4, side: THREE.DoubleSide }), blush: new THREE.MeshStandardMaterial({ color: 0x5a2529, metalness: 0, roughness: .6, envMapIntensity: .4, side: THREE.DoubleSide }) };
const tube = (P, r, n = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => V(...p))), n, r, 6);
const cog = (R, n, w) => { const s = new THREE.Shape(); for (let i = 0; i <= n * 4; i++) { const q = i / (n * 4) * PI * 2, r = i % 4 < 2 ? R : R * .8; s[i ? 'lineTo' : 'moveTo'](cos(q) * r, sin(q) * r); } const h = new THREE.Path(); h.absarc(0, 0, R * .3, 0, PI * 2, true); s.holes.push(h); return new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: true, bevelSize: .004, bevelThickness: .004, bevelSegments: 1, curveSegments: 12 }).translate(0, 0, -w / 2); };
// 깨진 가면 조각: 둥글게 휜 얇은 껍데기, 가장자리는 들쭉날쭉하다
const shard = (R, w, h, s = 0) => { const n = 11, P = [0, 0, 0], I = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, k = .72 + .5 * ((sin(i * 12.9 + s) * 43758.5 % 1 + 1) % 1); P.push(cos(a) * w * k, sin(a) * h * k, 0); I.push(0, i + 1, (i + 1) % n + 1); } for (let i = 0; i < P.length; i += 3) P[i + 2] = R - Math.sqrt(max(0, R * R - P[i] ** 2 - P[i + 1] ** 2)); for (let i = 2; i < P.length; i += 3) P[i] *= -1; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
// [뼈, 매달린 자리, 부위(uShed의 순서), 부품들, 뻣뻣함]
const SETS = { bear: () => [], clown: () => [], rabbit: () => [
  ['eyeR', [.155, 2.09, .3], 0, [['red', tube([[0, .06, -.07], [.012, 0, .02], [.02, -.1, .03], [.004, -.2, .01]], .0065)], ['black', tube([[-.02, .06, -.07], [-.022, -.02, .02], [.006, -.12, .034], [0, -.21, .004]], .0075)], ['eye', new THREE.SphereGeometry(.066, 20, 14).translate(0, -.268, 0)], ['iris', new THREE.SphereGeometry(.036, 14, 8).scale(1, 1, .5).translate(.012, -.282, .052)], ['steel', new THREE.CylinderGeometry(.03, .042, .035, 12).translate(0, -.21, 0)]], 11],
  ['head', [.315, 2.1, .1], 0, [['black', tube([[-.05, .04, 0], [0, .02, .01], [.015, -.05, .01], [0, -.1, .015]], .0065)], ['mask', shard(.2, .105, .12, 3).rotateY(.75).rotateZ(.4).translate(.005, -.2, .02)], ['blush', shard(.2, .036, .04, 8).rotateY(.75).translate(.022, -.2, .042)]], 14],
  ['chest', [.07, 1.29, .27], 3, [['red', tube([[-.02, .1, -.1], [-.01, .02, 0], [.012, -.12, .012], [0, -.27, 0]], .0065)], ['brass', cog(.058, 10, .014).rotateY(.5).translate(0, -.325, 0)]], 8],
  ['hips', [.17, 1.13, .2], 3, [['black', tube([[-.03, .08, -.08], [0, 0, 0], [.02, -.2, .02], [-.015, -.42, 0]], .0095)], ['red', tube([[-.05, .08, -.07], [-.02, .01, .01], [-.03, -.16, .03], [.03, -.33, .02], [.05, -.36, .04]], .0065)], ['steel', new THREE.CylinderGeometry(.017, .013, .06, 8).translate(-.016, -.45, 0)]], 6.5],
  ['foreR', [.47, 1.12, .04], 1, [['rust', new THREE.BoxGeometry(.075, .19, .008, 2, 4, 1).rotateY(.9).rotateZ(.14).translate(.014, -.12, .02)], ['steel', tube([[0, .03, 0], [.004, 0, .01], [.004, -.04, .02]], .007, 6)]], 17],
  ['earDR', [.5, 2.72, .1], 0, [['black', tube([[0, .02, 0], [.01, -.06, .01], [-.012, -.17, 0], [0, -.26, .012]], .0065)], ['steel', new THREE.SphereGeometry(.02, 10, 8).translate(0, -.27, .012)]], 9],
], star: () => [
  ['head', [.6, 2.55, .07], 0, [['red', tube([[0, 0, 0], [.012, -.06, .01], [-.008, -.16, .012], [0, -.24, 0]], .0065)], ['black', tube([[-.01, .01, 0], [-.02, -.09, -.01], [.012, -.17, 0], [.006, -.25, 0]], .0055)], ['gold', new THREE.ConeGeometry(.095, .25, 4, 3, true).rotateY(PI / 4).scale(1, 1, .42).rotateZ(PI - .35).translate(.02, -.35, 0)], ['rust', new THREE.CylinderGeometry(.009, .009, .17, 7).rotateZ(-.35).translate(-.005, -.27, 0)]], 9],
  ['head', [.04, 2.13, .2], 0, [['black', tube([[0, .06, -.08], [0, 0, .02], [.014, -.1, .03], [0, -.2, .02]], .0085)], ['rust', cog(.05, 9, .013).translate(0, -.245, .02)]], 12],
  ['chest', [.12, 1.44, .15], 3, [['red', tube([[-.03, .07, -.07], [0, .01, 0], [.02, -.12, .015], [-.01, -.26, 0]], .0065)], ['steel', new THREE.CylinderGeometry(.013, .017, .05, 8).translate(-.01, -.28, 0)]], 8],
  ['hips', [.09, 1.1, .13], 3, [['black', tube([[-.03, .05, -.06], [0, 0, 0], [.025, -.22, .02], [-.01, -.46, 0]], .0095)], ['red', tube([[-.04, .05, -.05], [-.015, 0, .01], [-.03, -.17, .02], [.03, -.36, .02]], .0065)]], 6],
  ['armL', [-.33, 1.5, .06], 1, [['black', tube([[.03, .06, -.03], [0, 0, 0], [-.02, -.14, .02], [.02, -.3, 0]], .0085)], ['steel', new THREE.SphereGeometry(.018, 10, 8).translate(.02, -.31, 0)]], 9],
  ['foreR', [.51, 1.03, .05], 1, [['rust', new THREE.BoxGeometry(.07, .2, .008, 2, 4, 1).rotateY(.6).translate(.01, -.12, .02)], ['steel', tube([[0, .03, -.01], [.004, 0, .01], [.004, -.04, .02]], .007, 6)]], 17],
  ['shinL', [-.18, .5, .08], 2, [['gold', shard(.2, .06, .1, 5).rotateY(-.5).translate(0, -.11, .01)], ['black', tube([[.02, .04, -.03], [0, 0, 0], [0, -.05, .008]], .006, 6)]], 15],
] };
// 빈 눈구멍 속의 꺼져 가는 불: 자리, 색
const LAMP = { rabbit: [[.15, 2.15, .165], 0xff3a14, .017], bear: [[.05, 1.34, .4], 0xff6a24, .001], star: [[.15, 2.472, .115], 0xffb04a, .02], clown: [[0, 1.71, .03], 0xff9a4a, .001] };
const O = V(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export class Dangle {
  constructor(a) {
    this.a = a; const M = mats(); this.L = (GEOS[a.spec.name] ??= SETS[a.spec.name]()).map(([bone, at, part, P, k]) => { const g = new THREE.Group(); for (const [m, geo] of P) { const q = new THREE.Mesh(geo, M[m]); q.castShadow = true; q.frustumCulled = false; g.add(q); } g.visible = false; a.root.add(g); return { g, bone, at, part, k, x: 0, z: 0, vx: 0, vz: 0 }; });
    const [at, color, r] = LAMP[a.spec.name]; this.lampAt = at; this.lamp = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), new THREE.MeshStandardMaterial({ color: 0x200604, emissive: color, emissiveIntensity: 0, roughness: .2 })); this.lamp.frustumCulled = false; this.lamp.visible = false; a.root.add(this.lamp);
  }
  // S = 부위마다 벗겨진 정도 (uShed)
  show(S) { this.on = false; for (const s of this.L) { const q = clamp((S.getComponent(s.part) - .5) / .4), v = q > .01; if (v && !s.g.visible) { s.o = null; s.x = 0; s.vx = s.vz = 0; } s.g.visible = v; s.g.scale.setScalar(max(.01, ease(q))); this.on ||= v; } const q = clamp((S.x - .55) / .4); this.lamp.visible = q > .01; this.lamp.scale.setScalar(max(.01, q)); }
  update(dt) {
    if (!this.on) return; const a = this.a, t = a.t, W = a.wreck, down = W.lying > .01 ? Q.copy(W.tip).invert() : null;
    for (const s of this.L) {
      if (!s.g.visible) continue; const b = a.rig.b[s.bone], o = O.set(...s.at).sub(b.at).applyQuaternion(b.Q).add(b.P);
      if (dt > 0) { const h = min(dt, .05), m = 1 / max(dt, .004), ux = s.o ? clamp((o.x - s.o.x) * m, -4, 4) : 0, uz = s.o ? clamp((o.z - s.o.z) * m, -4, 4) : 0, ax = s.o ? clamp((ux - s.ux) * m, -45, 45) : 0, az = s.o ? clamp((uz - s.uz) * m, -45, 45) : 0; s.ux = ux; s.uz = uz; (s.o ??= V()).copy(o); const gx = clamp((a.fwd ?? 0) * .13 + az * .05 + uz * .1, -1.2, 1.2), gz = clamp(-(a.turn ?? 0) * .18 - ax * .05 - ux * .1, -1.2, 1.2); s.vx += ((gx - s.x) * s.k * 3 - s.vx * 1.5 + sin(t * 2.7 + s.k) * .6) * h; s.vz += ((gz - s.z) * s.k * 3 - s.vz * 1.5 + sin(t * 2.1 + s.k * 3) * .6 + W.tremor * 30 * sin(t * 71 + s.k * 9)) * h; s.x = clamp(s.x + s.vx * h, -1.4, 1.4); s.z = clamp(s.z + s.vz * h, -1.4, 1.4); }
      s.g.position.copy(o); s.g.quaternion.setFromEuler(E.set(s.x, 0, s.z)); if (down) s.g.quaternion.premultiply(down);
    }
    if (this.lamp.visible) { const b = a.rig.b.head; this.lamp.position.set(...this.lampAt).sub(b.at).applyQuaternion(b.Q).add(b.P); const n = floor(t * 2.6), f = sin(n * 91.7) * 43758.5, v = f - floor(f); this.lamp.material.emissiveIntensity = (v < .2 ? .25 : 1.1 + .7 * v) + .3 * sin(t * 1.7) + 1.4 * (W.surge ?? 0) * (W.volt ?? 0); } // 밝기는 1초에 세 번 이하로만 바뀐다
  }
  dispose() { for (const s of this.L) s.g.removeFromParent(); this.lamp.geometry.dispose(); this.lamp.material.dispose(); this.lamp.removeFromParent(); this.L = []; this.on = false; }
}
