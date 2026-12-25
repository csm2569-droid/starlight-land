// 사실적인 표면 재질. 타일 텍스처 21종을 배열 텍스처 2장에 담아 재질 하나로 모든 모델을 그립니다.
// (모델마다 재질을 나누지 않으므로 그리기 호출이 늘지 않습니다)
import * as THREE from 'three';
import { VEIL_GLSL } from './veil.js';

// tools/textures.py의 층 순서와 같아야 한다. [이름, 타일 한 장의 실제 크기(m), 요철 세기, 금속성, 젖는 정도]
const TABLE = [
  ['plaster', 4, 1.2, 0, .2], ['brick', 2, 2.2, 0, .3], ['siding', 2, 2.6, 0, .2], ['wood', 1.6, 1.3, 0, .3], ['paint', 2.6, 1.1, .25, .4], ['rust', 2, 1.6, .2, .3], ['shingle', 2.8, 2.6, 0, .5],
  ['corrugated', 3.2, 3, .3, .4], ['ashlar', 3.4, 2.4, 0, .3], ['asphalt', 5, 1.5, 0, 1], ['paver', 3.4, 2.2, 0, .9], ['dirt', 4.5, 2, 0, .8], ['grass', 2.6, 1.8, 0, .25], ['fabric', 4, 2.4, 0, .2],
  ['concrete', 4.5, 1.2, 0, .5], ['rock', 4, 2.6, 0, .5], ['bark', 1.3, 2.6, 0, .3], ['fur', .9, 1.7, 0, .1], ['ceramic', 2.2, .7, 0, .3], ['deck', 1.9, 1.8, 0, .2], ['glass', 2.4, .5, 0, 0]];
export const LAYER = Object.fromEntries(TABLE.map(([n], i) => [n, i])), TILE = TABLE.map(t => t[1]);
const COUNT = TABLE.length, list = i => TABLE.map(t => Number(t[i]).toFixed(3)).join(',');

const viaImage = url => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error(url)); i.src = url; });
const load = async src => { const url = new URL('../../' + src, import.meta.url).href; try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return await createImageBitmap(await r.blob()); } catch { return viaImage(url); } };

// 세로로 이어 붙인 그림에서 n번째 타일의 픽셀을 꺼낸다
function reader(img, S) { const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), T = img.width; return n => { g.drawImage(img, 0, n * T, T, T, 0, 0, S, S); return g.getImageData(0, 0, S, S).data; }; }

const array = (data, S, srgb) => { const t = new THREE.DataArrayTexture(data, S, S, COUNT); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };

// 색 배열 + (노멀 xy, 거칠기, 높이) 배열을 만든다. 그림을 못 읽으면 밋밋한 단색으로 대신한다
export async function loadTextures(S, step = () => {}) {
  const px = S * S * 4;
  try {
    const [color, height, rough] = await Promise.all(['textures/color.webp', 'textures/height.webp', 'textures/rough.webp'].map(load)), A = new Uint8Array(px * COUNT), B = new Uint8Array(px * COUNT), rc = reader(color, S), rh = reader(height, S), rr = reader(rough, S), M = S - 1, k = S / 512;
    for (let n = 0; n < COUNT; n++) {
      A.set(rc(n), n * px); const h = rh(n), r = rr(n), power = TABLE[n][2] * 2.2 * k, o = n * px;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const i = (y * S + x) * 4, at = (a, b) => h[((y + b & M) * S + (x + a & M)) * 4] / 255, nx = (at(-1, 0) - at(1, 0)) * power, ny = (at(0, -1) - at(0, 1)) * power, l = 127 / Math.hypot(nx, ny, 1);
        B[o + i] = 128 + nx * l; B[o + i + 1] = 128 + ny * l; B[o + i + 2] = r[i]; B[o + i + 3] = h[i];
      }
      if (n % 4 === 3) { step(n / COUNT); await new Promise(r => setTimeout(r)); }
    }
    return { color: array(A, S, true), detail: array(B, S), ok: true };
  } catch (e) {
    console.warn('재질 그림을 읽지 못해 단색으로 표시합니다', e); const A = new Uint8Array(px / S / S * 16 * COUNT), B = new Uint8Array(A.length);
    for (let i = 0; i < A.length; i += 4) { A.set([200, 196, 190, 255], i); B.set([128, 128, 215, 190], i); } return { color: array(A, 4, true), detail: array(B, 4), ok: false };
  }
}

const VERT_HEAD = `#include <common>
attribute vec3 tuv; attribute vec4 tint; varying vec3 vTuv; varying vec3 vTint; varying vec3 vWorld; varying vec3 vWN; flat varying float vLayer;`;
const VERT_BODY = `#include <begin_vertex>
vTuv = tuv; vTint = pow(tint.rgb / 255., vec3(2.2)); vLayer = tint.a; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;`;
const FRAG_HEAD = `#include <common>
uniform highp sampler2DArray texA, texN; uniform float uWet; varying vec3 vTuv; varying vec3 vTint; varying vec3 vWorld; varying vec3 vWN; flat varying float vLayer;
${VEIL_GLSL}
const float METAL[${COUNT}] = float[](${list(3)}); const float SOAK[${COUNT}] = float[](${list(4)});
float hash2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + 1.), f.x), f.y); }
mat3 tangentFrame(vec3 p, vec3 n, vec2 uv){ vec3 a = dFdx(p), b = dFdy(p), q = cross(b, n), r = cross(n, a); vec2 s = dFdx(uv), t = dFdy(uv); vec3 T = q * s.x + r * t.x, B = q * s.y + r * t.y; float d = max(dot(T, T), dot(B, B)), k = d == 0. ? 0. : inversesqrt(d); return mat3(T * k, B * k, n); }`;
// 큰 얼룩(타일 반복을 감춤), 틈새의 때, 빗물에 젖은 바닥
const FRAG_COLOR = `float mac = soft(vWorld.xz * .11 + vWorld.y * .07) * .6 + soft(vWorld.xz * .43 + vWorld.y * .5) * .4; int L = int(vLayer + .5), ph = L >> 5 & 3; bool neat = L > 127; L &= 31; float vl = veil(vWorld), layer = float(L); if (ph == 1 && vl > .5 || ph == 2 && vl < .5) discard;
#ifdef ROAD
if (vTuv.z < 1. && vTuv.z < soft(vWorld.xz * 1.7) * .55 + soft(vWorld.xz * 6.) * .3) discard;
#endif
#ifdef LAND
vec3 wn = normalize(vWN); float cliff = smoothstep(.86, .74, wn.y + (mac - .5) * .1), bare = smoothstep(.52, .7, soft(vWorld.xz * .09 + 7.) * .7 + mac * .3) * .85; vec2 gu = vWorld.xz / ${TILE[12].toFixed(2)}, du = vWorld.xz / ${TILE[11].toFixed(2)}, ru = vec2(vWorld.x + vWorld.z, vWorld.y * 1.4) / ${TILE[15].toFixed(2)};
vec4 tg = texture(texN, vec3(gu, 12.)), td = texture(texN, vec3(du, 11.)); bare = smoothstep(.35, .65, bare + (td.a - tg.a) * .35);
vec4 tA = mix(mix(texture(texA, vec3(gu, 12.)), texture(texA, vec3(du, 11.)), bare), texture(texA, vec3(ru, 15.)), cliff), tN = mix(mix(tg, td, bare), texture(texN, vec3(ru, 15.)), cliff); vec2 tuvN = gu; float soak = .35, metal = 0.;
#else
vec4 tA = texture(texA, vec3(vTuv.xy, layer)), tN = texture(texN, vec3(vTuv.xy, layer)); vec2 tuvN = vTuv.xy; float soak = SOAK[L], metal = METAL[L];
#endif
float up = smoothstep(.6, .95, normalize(vWN).y * (gl_FrontFacing ? 1. : -1.)), wet = uWet * soak * up * smoothstep(-3.5, -2.5, vWorld.y); wet *= 1. - vl * .82; float pool = wet * smoothstep(.5, .68, mac + (.5 - tN.a) * .25);
diffuseColor.rgb = mix(vec3(dot(vTint, vec3(.3, .59, .11))), vTint, .66) * tA.rgb * 1.9 * mix(.66, 1.2, mac) * mix(.55, 1., tN.a) * (1. - wet * .3 - pool * .25);
// 정상: 때와 얼룩이 걷히고, 녹은 새로 칠한 흰 쇠로, 빛바랜 색은 제 색으로 돌아온다
if (vl > 0.) { float lum = dot(vTint, vec3(.3, .59, .11)); vec3 c = max(mix(vec3(lum), vTint, 1.5), 0.), a = tA.rgb;
#ifdef LAND
c = vec3(.17, .3, .1); a = mix(tA.rgb, texture(texA, vec3(gu, 12.)).rgb, .8 * (1. - cliff)); a = mix(vec3(dot(a, vec3(.33))), a, .5);
#else
if (L == 5) { c = mix(vec3(.62, .6, .55), c * 1.6, .25); a = texture(texA, vec3(vTuv.xy, 4.)).rgb; metal = .1; } if (L == 9 || L == 10) c = mix(c, vec3(.62, .55, .5), .55); c = pow(c, vec3(.74)) * 1.02; if (neat && L != 9 && L != 10 && L != 6) { a = mix(texture(texA, vec3(vTuv.xy, 18.)).rgb, vec3(.5), .82); tN = mix(tN, vec4(.5, .5, .34, 1.), .8 * vl); }
#endif
vec3 n = c * mix(a, vec3(.5), .3) * 1.95 * mix(.93, 1.05, mac) * mix(.8, 1., tN.a); float rim = vl * (1. - vl) * 4.; diffuseColor.rgb = mix(diffuseColor.rgb, n, vl) * (1. - rim * .55); }`;
const FRAG_NORMAL = `vec3 mapN = tN.xyz * 2. - 1.; mapN.xy *= 1. - pool * .92; mapN.z = sqrt(max(.04, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tangentFrame(-vViewPosition, normal, tuvN) * mapN);`;

export class Materials {
  constructor(tex, veil) {
    this.uniforms = { texA: { value: tex.color }, texN: { value: tex.detail }, uWet: { value: 1 }, uVeil: (this.veil = veil).u, uTime: { value: 0 } };
    this.solid = this.make(); this.far = this.make({ fog: .27 }); this.road = this.make({ road: true }); this.land = this.make({ land: true });
    this.far.envMapIntensity = .6; this.glow = this.lit(); this.beacon = this.lit(true); // 안개 너머로도 보이는 대관람차
  }
  // 스스로 빛나는 면. 정상일 때는 밝게 고르게 켜지고, 대관람차(wheel)는 여러 빛깔로 돈다
  lit(wheel = false) {
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: !wheel }); m.onBeforeCompile = s => { Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float ph; flat varying float vPh; varying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPh = ph; vWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nflat varying float vPh; varying vec3 vWorld; uniform float uTime; ${VEIL_GLSL}`).replace('#include <color_fragment>', `float vl = veil(vWorld); if (vPh > .5 && vPh < 1.5 && vl > .5 || vPh > 1.5 && vl < .5) discard; vec3 was = diffuseColor.rgb; diffuseColor.rgb *= vColor; ${wheel ? 'float q = atan(vWorld.y - 48., vWorld.z - 5.) * 3. - uTime * .9; vec3 hue = .62 + .38 * cos(q + vec3(0., 2.1, 4.2)); diffuseColor.rgb = mix(diffuseColor.rgb, hue, vl);' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vColor * 1.15, vl);'} float torn = vl * (1. - vl) * 4.; diffuseColor.rgb *= 1. - torn * step(.5, fract(uTime * 2.4 + vWorld.x * .7)) * .8;`); };
    m.customProgramCacheKey = () => 'lit' + wheel; return m;
  }
  // fog: 멀리서도 윤곽이 보여야 하는 상징물은 안개를 옅게 받는다
  make({ fog = 1, road = false, land = false } = {}) {
    const m = new THREE.MeshStandardMaterial({ side: land ? THREE.FrontSide : THREE.DoubleSide, roughness: 1, metalness: 0 }); if (road) m.defines.ROAD = ''; if (land) m.defines.LAND = '';
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', VERT_HEAD).replace('#include <begin_vertex>', VERT_BODY)
        .replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace(/(vec3 shadowWorldNormal = [^;]+;)/, '$1 shadowWorldNormal *= dot(shadowWorldNormal, cameraPosition - worldPosition.xyz) < 0. ? -1. : 1.;')); // 뒷면이 보이는 천도 스스로 그늘지지 않게 한다
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_HEAD).replace('#include <map_fragment>', FRAG_COLOR).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(tN.b * (1. - wet * .45), .06, pool), .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal * smoothstep(.9, .5, tN.b);').replace('#include <normal_fragment_maps>', FRAG_NORMAL);
      if (fog !== 1) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', THREE.ShaderChunk.fog_fragment.replaceAll('fogDensity', `(fogDensity * ${fog})`));
    };
    m.customProgramCacheKey = () => `park${fog}${road}${land}`; return m;
  }
}
