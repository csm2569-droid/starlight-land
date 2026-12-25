// 정상과 폐허. 맵은 하나뿐이고, 한 점에서 번져 나가는 원의 안쪽이 '정상', 바깥쪽이 '폐허'로 그려진다
// 원이 커지면 폐허가 되살아나고, 줄어들면 먼 곳부터 썩어 들어와 플레이어에게 닿는다. 화면을 바꾸거나 맵을 갈아 끼우지 않는다
// 재질, 간판, 조명, 소품(parts.js의 only), 비, 소리가 모두 이 값 하나를 본다
import * as THREE from 'three';

export const RUIN = -40, FULL = 900;   // 완전한 폐허, 완전한 정상일 때의 반지름
const clamp = v => Math.max(0, Math.min(1, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// 셰이더 조각. vl = 그 자리가 정상인 정도(0~1). 경계는 얼룩처럼 고르지 않게 번진다
export const VEIL_GLSL = `uniform vec4 uVeil;
float vh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + 1.), f.x), f.y); }
float veil(vec3 p){ if (uVeil.z < -30.) return 0.; if (uVeil.z > 800.) return 1.; float n = vn(p.xz * .31 + p.y * .23) * .65 + vn(p.xz * 1.7 + p.y * 1.3) * .35; return smoothstep(-1., 1., (uVeil.z - length(p.xz - uVeil.xy)) / uVeil.w + (n - .5) * 2.6); }`;

export class Veil {
  constructor() { this.u = { value: new THREE.Vector4(0, 0, RUIN, 9) }; this.r = RUIN; this.job = null; this.moving = 0; }
  get on() { return this.r > -20; }
  // 정상(true)이나 폐허(false)로 곧장 놓는다
  set(v) { this.job = null; this.r = v ? FULL : RUIN; this.u.value.w = 9; this.put(); }
  // 정해 준 반지름에 그대로 둔다 (관람차처럼 매 프레임 정하는 곳)
  hold(r, at, soft = 9) { this.job = null; this.at = at; this.u.value.w = soft; this.r = r; this.follow(); this.put(); }
  put() { this.u.value.z = this.r; }
  // r까지 sec초에 걸쳐 번진다. at = 중심({x, z}, 움직이는 물체여도 된다), curve = 시간에 따른 빠르기
  to(r, sec, { at = null, soft = 9, curve = t => t, then = null } = {}) { const from = Math.max(-12, Math.min(420, this.r)); this.at = at ?? this.at; this.u.value.w = soft; this.r = from; this.job = { from, r: Math.max(-14, Math.min(420, r)), end: r, sec, t: 0, curve, then, up: r > from }; this.follow(); return this.job; }
  follow() { const a = this.at; if (a) { this.u.value.x = a.x; this.u.value.y = a.z; } }
  fresh(x, z) { if (this.r < -30) return 0; if (this.r > 800) return 1; const u = this.u.value; return smooth(-1, 1, (this.r - Math.hypot(x - u.x, z - u.y)) / u.w); }
  update(dt, eye) {
    const J = this.job; if (J) { J.t += dt; const k = clamp(J.t / J.sec); this.r = J.from + (J.r - J.from) * J.curve(k); this.follow(); if (k >= 1) { this.job = null; this.r = J.end <= -14 ? RUIN : J.end >= 420 ? FULL : J.end; J.then?.(); } this.put(); }
    this.moving += ((this.job ? 1 : 0) - this.moving) * Math.min(1, dt * 2); this.near = this.fresh(eye.x, eye.z);
    // 하늘과 안개는 넓게 번졌을 때만, 주변의 밝기는 내가 선 자리를 따라 바뀐다
    this.sky = smooth(20, 260, this.r); this.light = Math.max(this.sky, this.near * smooth(0, 16, this.r) * .62);
  }
}
