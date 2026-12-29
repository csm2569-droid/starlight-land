// 몬스터 모델: 모양(JSON: 뼈대, 털 길이)과 텍스처 3장을 읽어 재질을 입힌다
// 봉제 재질 = 구운 텍스처 + 맵과 같은 결 텍스처(가까이서 올이 보임) + 빗물 + 여러 겹으로 쌓은 털(가까울 때만)
import * as THREE from 'three';
import { LAYER } from '../world/materials.js';

import { unpack } from './unpack.js';

const get = async (url, how) => { const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); return r[how](); };
const picture = async url => createImageBitmap(await get(url, 'blob'), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

// 모양은 워커에서 푼다. 워커를 쓸 수 없는 곳에서는 여기서 바로 푼다
let helper = null, turn = 0; const asked = new Map();
const quit = () => { helper?.terminate?.(); helper = false; for (const q of asked.values()) q.no(new Error('worker')); asked.clear(); };
async function shape(url) {
  if (helper === null) try { helper = new Worker(new URL('./unpack.js', import.meta.url), { type: 'module' }); helper.onmessage = ({ data: { id, g, error } }) => { const q = asked.get(id); asked.delete(id); clearTimeout(q?.late); error ? q?.no(new Error(error)) : q?.ok(g); }; helper.onerror = quit; } catch { helper = false; }
  if (helper) try { return await new Promise((ok, no) => { const id = ++turn; asked.set(id, { ok, no, late: setTimeout(quit, 45000) }); helper.postMessage({ id, url: String(url) }); }); } catch {} return (await unpack(url))[0];
}

// 모양과 뼈대는 monsters/이름.json, 그림 세 장은 monsters/(s/)이름_color, _bump, _rough.webp
export async function loadModel(id, small) {
  const at = f => new URL('../../monsters/' + f, import.meta.url), [g, ...pics] = await Promise.all([shape(at(id + '.json')), ...['color', 'bump', 'rough'].map(k => picture(at(`${small ? 's/' : ''}${id}_${k}.webp`)))]), geo = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(g.attrs)) geo.setAttribute(name, new THREE.BufferAttribute(a.data, a.size, a.norm)); geo.setIndex(new THREE.BufferAttribute(g.index, 1));
  const maps = pics.map((im, i) => { const t = new THREE.Texture(im); t.flipY = false; t.anisotropy = 4; if (!i) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
  return { name: g.name, geo, maps, bones: g.bones, hair: g.hair, get pics() { return this.worn ? [...maps, ...this.worn.maps] : maps; } }; // worn = 변이한 뒤의 몸. 뼈대는 같다
}

const HEAD_V = `#include <common>
varying vec3 vRest; varying vec3 vRestN; varying vec3 vW;`;
const REST = 'vRest = position; vRestN = normal; vW = (modelMatrix * vec4(transformed, 1.)).xyz;';
const NOISE = `float mh(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float mn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(mh(i), mh(i + vec3(1,0,0)), f.x), mix(mh(i + vec3(0,1,0)), mh(i + vec3(1,1,0)), f.x), f.y), mix(mix(mh(i + vec3(0,0,1)), mh(i + vec3(1,0,1)), f.x), mix(mh(i + vec3(0,1,1)), mh(i + 1.), f.x), f.y), f.z); }`;

// 점프스케어 때 얼굴이 늘어나고 벌어지는 변형. 몸, 털, 그림자가 같은 식을 쓴다. 좌표는 모두 기준 자세(뼈가 움직이기 전)
// uWarp = 부분을 키우거나 밀기 일곱 개 (중심, 반지름, 배율-1, 이동. 앞의 넷은 점프스케어, 뒤의 셋은 변이로 굳은 모양), uMouth = 입 선 (높이, 휘어짐, 반폭, 앞쪽 경계 z), uJaw = (벌어짐 m, 턱 길이, 입꼬리, 켜짐)
// uDent = 들이받혀 찌그러진 모양 (정도, 눌린 쪽 x, z, 잔주름의 크기). 얇은 쇠판처럼 접힌 자국이 남고, 몸통과 머리는 맞은 쪽이 납작해진다
const MORPH = `uniform vec3 uWarp[28]; uniform vec4 uMouth, uJaw, uDent;
vec3 fold3(vec3 p){ return abs(fract(vec3(p.y * 5.3 + p.z * 3.1, p.x * 6.7 + p.z * 4.3 + .3, p.y * 6.1 - p.x * 4.7 + .6)) - .5) - .25; }
vec3 dented(vec3 o){ if (uDent.x <= 0.) return o; float k = uDent.x; vec2 d = uDent.yz; float w = smoothstep(.4, .2, abs(o.x)) * smoothstep(.72, .95, o.y), s = dot(o.xz, d); o.xz -= d * (s > 0. ? s * .72 : s * .22) * w * k; float b = fract(o.y * 2.1 + o.x * .6); o.y -= (abs(b - .5) - .25) * .16 * k * w; o.x += (abs(fract(o.y * 1.35 + .2) - .5) - .25) * .2 * k * w; return o + fold3(o) * vec3(.12, .08, .12) * k * uDent.w * (1.15 - .5 * smoothstep(.3, .45, abs(o.x))); }
vec3 morph(vec3 p){ vec3 o = p; for (int i = 0; i < 7; i++) { vec3 e = p - uWarp[i * 4], q = e / uWarp[i * 4 + 1]; float w = exp(-dot(q, q) * 1.3); o += w * (e * uWarp[i * 4 + 2] + uWarp[i * 4 + 3]); }
float a = abs(p.x) / uMouth.z, front = smoothstep(uMouth.w - .1, uMouth.w + .04, p.z), line = uMouth.x + uMouth.y * p.x * p.x, d = line - p.y; o.y += uJaw.z * min(a * a, 2.) * exp(-d * d * 60.) * front;
float j = smoothstep(-.006, .014, d) * (1. - smoothstep(uJaw.y * .55, uJaw.y, d)) * (1. - smoothstep(.75, 1.7, a)) * front; o.y -= uJaw.x * j; o.z -= uJaw.x * j * .22 * clamp(d / uJaw.y, 0., 1.); return dented(o); }`;
const BENT = `if (uJaw.w + uDent.x > 0.) { vec3 n0 = normalize(normal), t0 = normalize(cross(n0, abs(n0.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b0 = cross(n0, t0), m0 = morph(position); vec3 n1 = cross(morph(position + t0 * .004) - m0, morph(position + b0 * .004) - m0); if (dot(n1, n1) > 1e-14) { n1 = normalize(n1); if (dot(n1, n0) > -.2) objectNormal = normalize(mix(n0, n1, .75)); } }`;
// 놀이기구에 다친 몸: 찢긴 구멍 여섯(중심, 반지름), 떨어져 나간 자리 둘, 금, 그을음, 감전 불꽃. 모두 기준 자세의 좌표 (wreck.js가 정한다)
const TORN = `uniform vec4 uHole[6], uCut[2]; uniform float uCrack, uSoot, uSpark, uHot, uGlow, uGlowY; uniform vec3 uGlowColor;
float frayed(vec3 p){ return mn(p * 9.) * .45 + mn(p * 27.) * .35 + mn(p * 74.) * .2 - .5; }
float ripped(vec3 p, float f){ float k = -1.; for (int i = 0; i < 6; i++) { vec3 e = p - uHole[i].xyz; if (uHole[i].w > .001) k = max(k, 1. - length(e) / uHole[i].w - f * 1.5); } return k; }
float severed(vec3 p, float f){ float k = -1.; for (int i = 0; i < 2; i++) if (uCut[i].w > .001) k = max(k, 1. - length(p - uCut[i].xyz) / uCut[i].w - f * .9); return k; }`;
// uRip = 솔기가 뜯긴 몸: 떨어져 나간 부품과 몸통 사이에서 원래보다 크게 늘어난 천은 그리지 않는다. 부품이 다시 붙으면 저절로 메워진다 (pieces.js)
const RIP = `uniform float uRip; bool torn(vec3 r, vec3 w){ if (uRip < .5) return false; vec3 a = dFdx(r), b = dFdy(r), c = dFdx(w), d = dFdy(w); float aa = dot(a, a), bb = dot(b, b), ab = dot(a, b), D = max(aa * bb - ab * ab, 1e-7 * aa * bb + 1e-30), cd = dot(c, d), T = (dot(c, c) * bb - 2. * cd * ab + dot(d, d) * aa) / D, k = .5 * (T + sqrt(max(0., T * T - 4. * (dot(c, c) * dot(d, d) - cd * cd) / D))); return k > uRip; }`;
// uShed = 부위마다 변이가 나아간 정도 (머리, 팔, 다리, 몸통. 0~1). 뼈가 같은 두 몸이 같은 길을 따라 함께 휘어진다:
//   원래 몸(uSide = 0)은 제 모양에서 새 몸의 모양으로 찌그러지고, 새 몸(uSide = 1)은 원래 몸의 모양에서 제 모양으로 펴진다. 꼭짓점마다 옮겨 갈 거리(turn)는 tools/monsters/match.py가 구워 둔다
//   휘어지는 도중에 겉이 갈라져 찢기고, 찢긴 틈으로 바로 그 자리에 있던 새 몸이 드러난다. 두 몸이 같은 자리에 겹쳐 있으므로 튀어나오거나 사라지는 순간이 없다. 새 몸의 색도 원래 몸의 색(was)에서 이어진다
// uSeed = 몸통의 변이가 시작되는 자리(xyz)와 번져 나가는 정도(w). 뭉치는 배의 손에서 시작해 등과 엉덩이로 번진다. 0이면 온몸이 함께 변한다
//   배에서 자라는 손(vHand)은 갈라지지 않고 작은 손의 모양에서 그대로 자란다. 자라는 속도는 관절의 자리(wreck.js의 sprouting)와 같다
// GROWN = 뼈의 자리가 온몸에서 옮겨 가는 몸(빙글이). 뼈마다 자라난 정도(w)와, 뼈가 옮겨 간 만큼 더 밀어 줄 거리(xyz)를 uGrow로 받는다. 꼭짓점은 제가 매달린 뼈와 같은 빠르기로 옮겨 가므로 입꼬리, 코, 눈, 팔, 손가락이 저마다 다른 때에 자라도 끊어지지 않는다
const PART = `uniform vec4 uShed, uSeed; uniform float uSide; varying float vHand;
#ifdef GROWN
varying float vGrow;
float partly(vec3 p){ return vGrow; }
#else
float partly(vec3 p){ if (uSeed.w > 0.) { float x = abs(p.x), b = clamp(uShed.w * (1. + uSeed.w) - uSeed.w * smoothstep(.15, 1.5, distance(p, uSeed.xyz)), 0., 1.), h = smoothstep(.42, .7, p.z) * smoothstep(1.18, 1.42, p.y) * smoothstep(.72, .55, x), m = smoothstep(.42, .62, x) * smoothstep(-.1, .2, p.z) * (1. - h), l = smoothstep(.95, .7, p.y) * smoothstep(0., -.25, p.z) * smoothstep(.15, .3, x); return mix(mix(mix(b, uShed.z, l), uShed.y, m), uShed.x, h); }
float x = abs(p.x), a = mix(.4, .22, smoothstep(.9, 1.3, p.y)), h = smoothstep(1.76, 1.94, p.y), m = smoothstep(a - .04, a + .1, x) * (1. - h), l = smoothstep(1.1, .86, p.y); return mix(mix(mix(uShed.w, uShed.z, l), uShed.y, m), uShed.x, h); }
#endif
`;
const SHED = PART + `
float shed(vec3 p){ float s = smoothstep(.14, 1., partly(p)) * 1.32 - .16 - mn(p * 6.) * .7 - mn(p * 21.) * .3; return vHand > 0. ? mix(s, uShed.w > .02 ? 1. : -1., smoothstep(.3, .7, vHand)) : s; }`;
const TURN = `attribute vec4 turn, turnN, was; varying vec4 vWas; varying vec3 vShed; ` + SHED + `
#ifdef GROWN
uniform vec4 uGrow[51];
vec4 growOf(){ return uGrow[int(skinIndex.x)] * skinWeight.x + uGrow[int(skinIndex.y)] * skinWeight.y + uGrow[int(skinIndex.z)] * skinWeight.z + uGrow[int(skinIndex.w)] * skinWeight.w; }
#endif
float handOf(){
#ifdef GROWN
vGrow = growOf().w; return 0.;
#endif
#ifdef USE_SKINNING
if (uSeed.w > 0.) { vec4 i = skinIndex; return dot(skinWeight, vec4(greaterThan(i, vec4(17.5))) * vec4(notEqual(i, vec4(30.))) + vec4(equal(i, vec4(5.)))); }
#endif
return 0.; }
float turnAt(vec3 p){
#ifdef GROWN
return vGrow;
#endif
float k = clamp((partly(p) - mn(p * 2.6 + 4.) * .2) / .8, 0., 1.); if (vHand > 0.) k = mix(k, clamp((uShed.w * 1.35 - .04) / .92, 0., 1.), vHand); return mix(k, k * k * (3. - 2. * k), .6); }
vec3 turned(vec3 from, float k){ vec3 to = position + turn.xyz * 1e-4; return uSide > .5 ? mix(to, from, k) : mix(from, to, k); }
bool turning(){ return uSide > .5 ? min(min(uShed.x, uShed.y), min(uShed.z, uShed.w)) < 1. : uShed.x + uShed.y + uShed.z + uShed.w > 0.; }`;
// 찢긴 가장자리는 겉껍질이 말리듯 바깥으로 조금 들린다
const BEND = `vHand = handOf(); vShed = position; vWas = vec4(0.); if (turning()) { if (uSide > .5) vShed += turn.xyz * 1e-4; float tk = turnAt(vShed), sk = shed(vShed); transformed = turned(transformed, tk);
#ifdef GROWN
transformed += growOf().xyz;
#endif
if (uSide > .5) vWas = vec4(was.rgb * was.rgb, was.a * (1. - smoothstep(.3, .95, tk))); else transformed += turnN.xyz * .022 * smoothstep(-.16, 0., sk) * (1. - tk * .5); }`;
const TURNED = `vHand = handOf(); if (turning()) { vec3 q = uSide > .5 ? position + turn.xyz * 1e-4 : position; float tk = turnAt(q); vec3 n1 = mix(uSide > .5 ? turnN.xyz : objectNormal, uSide > .5 ? objectNormal : turnN.xyz, tk); if (dot(n1, n1) > 1e-4) objectNormal = normalize(n1); }`;
const PEEL = 'if (uSide > .5) { if (min(min(uShed.x, uShed.y), min(uShed.z, uShed.w)) < 1. && shed(vShed) <= 0.) discard; } else if (uShed.x + uShed.y + uShed.z + uShed.w > 0.) { float sk = shed(vShed); if (sk > 0.) discard; ';
export class Morph {
  constructor() { this.u = { uWarp: { value: Array.from({ length: 28 }, () => new THREE.Vector3()) }, uMouth: { value: new THREE.Vector4(0, 0, 1, 99) }, uJaw: { value: new THREE.Vector4(0, .3, 0, 0) }, uDent: { value: new THREE.Vector4(0, 0, 1, 1) }, uRip: { value: 0 }, uShed: { value: new THREE.Vector4(0, 0, 0, 0) }, uSide: { value: 0 }, uSeed: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrow: { value: Array.from({ length: 51 }, () => new THREE.Vector4()) } }; this.base = null; for (let i = 4; i < 7; i++) this.none(i); this.reset(); }
  none(i) { const W = this.u.uWarp.value; W[i * 4].set(0, -99, 0); W[i * 4 + 1].set(1, 1, 1); W[i * 4 + 2].set(0, 0, 0); W[i * 4 + 3].set(0, 0, 0); }
  // 변이로 굳은 얼굴: { mouth, jaw, grin }. 점프스케어가 끝나면 이 얼굴로 돌아온다
  keep(b) { this.base = b; if (!this.busy) this.reset(); }
  reset() { this.busy = false; const W = this.u.uWarp.value; for (let i = 0; i < 4; i++) { W[i * 4].set(0, -99, 0); W[i * 4 + 1].set(1, 1, 1); W[i * 4 + 2].set(0, 0, 0); W[i * 4 + 3].set(0, 0, 0); } this.u.uJaw.value.set(0, .3, 0, 0); const b = this.base; if (b) { if (b.mouth) this.mouth(b.mouth); this.u.uJaw.value.x = b.jaw ?? 0; this.u.uJaw.value.z = b.grin ?? 0; this.u.uJaw.value.w = 1; } }
  mouth(m) { this.u.uMouth.value.set(m.y, m.k, m.w, m.z); this.u.uJaw.value.y = m.fall; }
  on(mouth) { this.reset(); this.busy = true; this.u.uJaw.value.w = 1; if (mouth) this.mouth(mouth); }
  warp(i, c, r, grow, by) { const W = this.u.uWarp.value; W[i * 4].set(...c); W[i * 4 + 1].set(...r); W[i * 4 + 2].set(...(grow ?? [0, 0, 0])); W[i * 4 + 3].set(...(by ?? [0, 0, 0])); return this; }
  jaw(v) { this.u.uJaw.value.x = v; return this; }
  grin(v) { this.u.uJaw.value.z = v; return this; }
}

export class Skin {
  constructor(uniforms, spec) {
    this.u = { texN: uniforms.texN, uTime: { value: 0 }, uRain: { value: 1 }, uGrain: { value: spec.grain ?? .5 }, uTile: { value: spec.tile ?? 5 }, uLayer: { value: LAYER[spec.cloth ?? 'fabric'] }, uShine: { value: 0 }, uEye: { value: (spec.shine ?? [[0, -9, 0, 0], [0, -9, 0, 0]]).map(e => new THREE.Vector4(...e)) }, uShineColor: { value: new THREE.Color(spec.shineColor ?? 0xffffff) }, uFur: { value: spec.fur ?? 1 }, uBlack: { value: 0 }, uFresh: { value: 0 }, uNeck: { value: spec.neck ?? 99 }, uClean: { value: new THREE.Color(spec.clean ?? 0xffffff) }, uHole: { value: Array.from({ length: 6 }, () => new THREE.Vector4()) }, uCut: { value: Array.from({ length: 2 }, () => new THREE.Vector4()) }, uCrack: { value: 0 }, uSoot: { value: 0 }, uSpark: { value: 0 }, uHot: { value: 0 }, uGlow: { value: 0 }, uGlowY: { value: -9 }, uGlowColor: { value: new THREE.Color(0xffffff) } }; this.morph = new Morph(); Object.assign(this.u, this.morph.u); this.spec = spec; if (spec.worn?.seed) this.u.uSeed.value.set(...spec.worn.seed);
  }
  // 변이한 몸이 쓰는 값: 빗물, 빛, 점프스케어의 변형은 함께 쓰고, 상처와 턱은 따로 둔다 (이미 그 모양으로 빚었으므로)
  worn() {
    const S = this.spec.worn, none = [[0, -99, 0], [1, 1, 1], [0, 0, 0], [0, 0, 0]], v = this.u.uWarp.value; return this.w = { ...this.u, uSide: { value: 1 }, uWarp: { value: v.map((q, i) => i < 16 && !S.grown ? q : new THREE.Vector3(...none[i % 4])) }, uMouth: { value: new THREE.Vector4(S.mouth.y, S.mouth.k, S.mouth.w, S.mouth.z) }, uJaw: { value: new THREE.Vector4(0, S.mouth.fall, 0, 0) }, uCrack: { value: 0 }, ...(S.dark ? { uGlow: { value: 0 } } : {}), uShine: { value: S.shine ?? 0 }, uEye: { value: S.eyes.map(e => new THREE.Vector4(...e)) }, uShineColor: { value: new THREE.Color(S.glow ?? 0xffffff) } };
  }
  // 그리기 직전에 턱을 맞춘다. 벌어진 채로 빚은 입이므로 말하거나 놀라게 할 때 더 벌어지는 만큼만 움직인다
  follow() { const a = this.u.uJaw.value, b = this.w.uJaw.value, x = Math.max(0, a.x - (this.morph.base?.jaw ?? 0)); b.x = x; b.w = a.w; const G = this.spec.worn.warp; if (G) { const [f, t, k] = G, A = this.u.uWarp.value, B = this.w.uWarp.value; for (let i = 0; i < 4; i++) { const c = A[i * 4]; if (c.y < -50) B[i * 4].copy(c); else B[i * 4].set(t[0] + (c.x - f[0]) * k, t[1] + (c.y - f[1]) * k, t[2] + (c.z - f[2]) * k); B[i * 4 + 1].copy(A[i * 4 + 1]).multiplyScalar(k); B[i * 4 + 2].copy(A[i * 4 + 2]); B[i * 4 + 3].copy(A[i * 4 + 3]).multiplyScalar(k); } } } // warp = 원래 얼굴의 가운데, 새 얼굴의 가운데, 배율. 얼굴의 변형을 새 얼굴의 같은 자리로 옮긴다
  // 뼈마다 따로 자라는 몸은 셰이더가 다르다
  kind(m) { if (this.spec.worn?.grown) m.defines = { ...m.defines, GROWN: '' }; return m; }
  body(maps, u = this.u) {
    const m = new THREE.MeshStandardMaterial({ map: maps[0], normalMap: maps[1], normalScale: new THREE.Vector2(1.15, -1.15), aoMap: maps[2], roughnessMap: maps[2], metalnessMap: maps[2], roughness: 1, metalness: 1, side: THREE.DoubleSide, shadowSide: THREE.BackSide });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', HEAD_V + MORPH + NOISE + TURN).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + BENT + TURNED).replace('#include <begin_vertex>', '#include <begin_vertex>\nif (uJaw.w + uDent.x > 0.) transformed = morph(position);\n' + BEND).replace('#include <project_vertex>', '#include <project_vertex>\n' + REST);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vShed; varying vec4 vWas; uniform highp sampler2DArray texN; uniform float uTime, uRain, uGrain, uTile, uLayer, uShine, uBlack, uFresh, uNeck; uniform vec3 uClean; uniform vec4 uEye[2]; uniform vec3 uShineColor; varying vec3 vRest, vRestN, vW; ${NOISE}
${RIP}
${SHED}
${TORN}
vec4 grainAt(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(5.)); w /= w.x + w.y + w.z; return texture(texN, vec3(p.zy, uLayer)) * w.x + texture(texN, vec3(p.xz, uLayer)) * w.y + texture(texN, vec3(p.xy, uLayer)) * w.z; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
float edge = 1.; if (torn(vRest, vW)) discard; ${PEEL} edge = smoothstep(0., .07, -sk); diffuseColor.rgb *= .25 + .75 * edge; } if (vWas.a > 0.) diffuseColor.rgb = mix(diffuseColor.rgb, vWas.rgb, vWas.a); if (uFresh > .5 && vRest.y > uNeck) discard; diffuseColor.rgb = mix(diffuseColor.rgb, uClean * (.42 + 1.5 * sqrt(dot(diffuseColor.rgb, vec3(.33)))), uFresh);
vec4 gr = grainAt(vRest * uTile, vRestN); float near = smoothstep(9., 1.2, length(vViewPosition)), up = clamp(normalize(vWorldN()).y, 0., 1.); diffuseColor.rgb *= mix(1., .62 + gr.a * .76, uGrain * near);
float run = uRain * smoothstep(.56, .74, mn(vec3(vRest.x * 38., vRest.y * 5. + uTime * .55, vRest.z * 38.))) * .55, wet = uRain * (.32 + up * .5) + run; float pit = smoothstep(.0012, .006, dot(diffuseColor.rgb, vec3(.33))); wet *= pit; diffuseColor.rgb *= 1. - min(.42, wet * .34);
float fray = uCrack > 0. ? frayed(vRest) : 0., rip = uCrack > 0. ? ripped(vRest, fray) : -1.; if (uCrack > 0.) { if (severed(vRest, fray) > 0.) discard; float open = smoothstep(0., .05, rip), lip = smoothstep(-.14, -.01, rip) * (1. - open);
vec3 inner = mix(vec3(.012, .007, .007), vec3(.3, .25, .17), smoothstep(.52, .78, mn(vRest * 31.)) * .5 * (1. - smoothstep(.1, .5, rip))); diffuseColor.rgb = mix(mix(diffuseColor.rgb, diffuseColor.rgb * .5 + vec3(.1, .085, .06) * mn(vRest * 90.), lip), inner, open);
float vein = abs(mn(vRest * 10. + 3.) - .5) + abs(mn(vRest * 21. + 8.) - .5) * .4; diffuseColor.rgb *= 1. - .92 * smoothstep(.055 * uCrack, .012 * uCrack, vein) * min(1., uCrack); diffuseColor.rgb *= 1. - uSoot * .82 * smoothstep(.36, .7, mn(vRest * 3.6 + 5.)); }
if (!gl_FrontFacing) { diffuseColor.rgb *= .1; float all = dot(uShed, vec4(1.)); if (all > 0. && all < 4.) { diffuseColor.rgb *= .35; edge = 0.; } } diffuseColor.rgb *= 1. - uBlack;`)
        .replace('void main() {', `vec3 vWorldN(){ return cross(dFdx(vW), dFdy(vW)); }
void main() {`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (1. - min(.55, wet * .5)) + (gr.b - .6) * .25 * uGrain * near, .05, 1.);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif (vWas.a > 0.) { roughnessFactor = mix(roughnessFactor, .92, vWas.a); metalnessFactor *= 1. - vWas.a; }')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ vec3 dN = vec3((gr.xy * 2. - 1.) * uGrain * near * .85, 0.); vec3 tA = normalize(cross(normal, vec3(.13, 1., .21))), tB = cross(normal, tA); normal = normalize(normal + tA * dN.x + tB * dN.y); }`)
        .replace('#include <lights_fragment_begin>', 'if (pit < 1.) { material.specularColor *= pit; if (dot(uShed, vec4(1.)) > 0.) material.specularF90 *= pit; material.roughness = mix(1., material.roughness, pit); }\nif (edge < 1.) { material.specularColor *= edge; material.specularF90 *= edge; material.roughness = mix(1., material.roughness, edge); }\n#include <lights_fragment_begin>').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
if (uShine > 0.) for (int i = 0; i < 2; i++) { float e = smoothstep(uEye[i].w, uEye[i].w * .86, distance(vRest, uEye[i].xyz)); totalEmissiveRadiance += uShineColor * e * uShine * smoothstep(.02, .16, dot(diffuseColor.rgb, vec3(.6))); }
if (uSpark > 0.) { float z = abs(mn(vRest * 7. + vec3(uTime * 13., uTime * 31., floor(uTime * 22.) * 3.7)) - .5); totalEmissiveRadiance += vec3(.42, .66, 1.) * smoothstep(.02, .002, z) * smoothstep(.45, .7, mn(vRest * 3. + uTime * 5.)) * uSpark * (1.4 + 2.6 * mh(vec3(floor(uTime * 26.), 1., 2.))); }
if (uHot > 0.) totalEmissiveRadiance += vec3(.6, .16, .035) * smoothstep(-.02, .12, rip) * (.25 + 1.1 * smoothstep(.3, .75, mn(vRest * 9.)) * mn(vRest * 23. + 4.)) * uHot * (.5 + .5 * sin(uTime * 3. + vRest.y * 8.));
if (uGlow > 0.) { float v = abs(mn(vRest * 10. + 3.) - .5) + abs(mn(vRest * 21. + 8.) - .5) * .4; totalEmissiveRadiance += uGlowColor * (smoothstep(.075, .015, v) * smoothstep(.3, .62, mn(vRest * 2.6 + vec3(0., -uTime * .5, 0.)) * .6 + .28) + (1. - smoothstep(0., .035, abs(rip))) * .6) * uGlow * smoothstep(.003, .03, dot(diffuseColor.rgb, vec3(.33))) * smoothstep(uGlowY - .08, uGlowY + .08, vRest.y); }`);
    }; m.customProgramCacheKey = () => 'monster'; return this.kind(m);
  }
  // 털: 같은 모양을 조금씩 부풀려 겹겹이 그리고 가닥이 아닌 곳을 버린다. 젖어서 아래로 처지고 뭉친다
  coat(maps, u = this.u) {
    const m = new THREE.MeshStandardMaterial({ map: maps[0], roughness: .72, metalness: 0 });
    m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', HEAD_V + MORPH + NOISE + TURN + '\nattribute vec4 fur; attribute float shell; uniform float uFur; varying float vH; varying float vL;').replace('#include <begin_vertex>', `vec3 transformed = uJaw.w + uDent.x > 0. ? morph(position) : position; ${BEND} transformed += (normal + vec3(0., -.75, 0.) * shell) * fur.x * .05 * uFur * shell; vH = shell; vL = fur.x;`).replace('#include <project_vertex>', '#include <project_vertex>\n' + REST);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vRest, vRestN, vW, vShed; varying float vH, vL; uniform float uRain, uBlack, uFresh, uNeck; uniform vec3 uClean; ${NOISE}
${SHED}
${TORN}`).replace('#include <map_fragment>', `#include <map_fragment>
${PEEL} } if (uCrack > 0.) { float f = frayed(vRest); if (ripped(vRest, f) > -.05 || severed(vRest, f) > 0.) discard; } if (vL < .04 || uFresh > .5 && vRest.y > uNeck) discard; diffuseColor.rgb = mix(diffuseColor.rgb, uClean * (.42 + 1.5 * sqrt(dot(diffuseColor.rgb, vec3(.33)))), uFresh); vec3 clump = vec3(mn(vRest * 46.), mn(vRest * 46. + 7.), mn(vRest * 46. + 15.)) - .5, q = vRest * 430. + clump * vH * 7.; vec3 cell = floor(q), f = fract(q) - .5; float h = mh(cell), tuft = mn(vRest * 60.); if (vH > (.35 + .65 * h) * (.45 + .75 * tuft) || length(f) > .78 - .42 * vH) discard;
diffuseColor.rgb *= mix(.42, 1.32, vH) * mix(.78, 1.18, h) * (1. - uRain * .22) * (1. - uSoot * .6) * (1. - uBlack);`);
    }; m.customProgramCacheKey = () => 'monsterfur'; return this.kind(m);
  }
  shade(u = this.morph.u) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vW;\n' + MORPH + NOISE + TURN).replace('#include <project_vertex>', '#include <project_vertex>\nvRest = position; vW = (modelMatrix * vec4(transformed, 1.)).xyz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif (uJaw.w + uDent.x > 0.) transformed = morph(position);\n' + BEND); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest, vW, vShed;\n' + NOISE + '\n' + RIP + '\n' + SHED).replace('#include <map_fragment>', '#include <map_fragment>\nif (torn(vRest, vW)) discard; ' + PEEL + '}'); }; m.customProgramCacheKey = () => 'monstershade'; return this.kind(m); }
}

// 화면에 놓을 수 있는 한 마리를 만든다
export function makeBody(model, uniforms, spec, { shells = 9 } = {}) {
  const root = new THREE.Group(), skin = new Skin(uniforms, spec), bones = model.bones.map(b => { const n = new THREE.Bone(); n.name = b.name; return n; });
  model.bones.forEach((b, i) => { const p = b.parent < 0 ? [0, 0, 0] : model.bones[b.parent].at; bones[i].position.set(...b.at.map((v, k) => v - p[k])); if (b.parent >= 0) bones[b.parent].add(bones[i]); }); root.add(bones[0]); bones[0].updateMatrixWorld(true);
  const sk = new THREE.Skeleton(bones), mesh = new THREE.SkinnedMesh(model.geo, skin.body(model.maps)); mesh.bind(sk, new THREE.Matrix4()); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.customDepthMaterial = skin.shade(); root.add(mesh); let coat = null;
  const furry = (geo, keep, mat) => { const g = new THREE.InstancedBufferGeometry(); for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(keep, 1)); g.instanceCount = shells; g.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array(shells).map((_, i) => (i + 1) / shells), 1)); const c = new THREE.SkinnedMesh(g, mat); c.bind(sk, new THREE.Matrix4()); c.receiveShadow = true; c.frustumCulled = false; root.add(c); return c; };
  if (shells && (spec.fur ?? 1) > 0) coat = furry(model.geo, model.hair, skin.coat(model.maps));
  // 변이한 뒤의 몸. 보이는 때는 wreck.js가 정한다
  let worn = null, wool = null; const W = spec.worn ? model.worn : null; if (W) { const u = skin.worn(), sync = () => skin.follow(); worn = new THREE.SkinnedMesh(W.geo, skin.body(W.maps, u)); worn.bind(sk, new THREE.Matrix4()); worn.receiveShadow = true; Object.defineProperty(worn, 'castShadow', { get: () => mesh.castShadow, set() {} }); worn.frustumCulled = false; worn.customDepthMaterial = skin.shade(u); worn.onBeforeRender = worn.onBeforeShadow = sync; worn.visible = false; root.add(worn); if (coat) { wool = furry(W.geo, W.hair, skin.coat(W.maps, u)); wool.onBeforeRender = sync; wool.visible = false; } }
  if (W) root.userData = { was: model.bones.map(b => b.at), will: W.bones.map(b => b.at) };
  root.name = model.name; const grow = W ? model.bones.map((b, i) => ({ i, a: b.at, b: W.bones[i].at })).filter(q => q.a.some((v, k) => Math.abs(v - q.b[k]) > 1e-4)) : []; return { root, mesh, coat, worn, wool, skin, bones, sk, grow, list: model.bones };
}
