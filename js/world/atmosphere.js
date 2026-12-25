// 분위기: 하늘, 빛무리, 주변을 비추는 조명, 손전등, 비, 웅덩이, 잡초
import * as THREE from 'three';
import * as D from '../data/park.js';
import { inBuilding } from './layout.js';
import { VEIL_GLSL } from './veil.js';
import { roomAt, floorY, CY } from './castle.js';

export const POINT_LIGHTS = 5;   // 동시에 켜지는 실제 조명 수 (휴대폰 성능에 맞춘 값)
const FLICKER = (t, phase, k) => { if (!k) return 1; const a = Math.sin(t * 11 + phase * 7) * Math.sin(t * 23.7 + phase * 3) + Math.sin(t * 3.1 + phase); return a < -.9 + k * .5 ? 1 - k * .92 : 1 - k * .18 * (1 + Math.sin(t * 31 + phase)); };

// 정상일 때의 하늘: 해가 막 진 뒤의 보랏빛 저녁. 폐허의 하늘 위에 겹쳐 두고 서서히 나타나게 한다
export function duskSky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 270); for (const [t, v] of [[0, '#131a3e'], [.42, '#2c2f68'], [.68, '#6a4a86'], [.86, '#c0708a'], [.97, '#f0a274'], [1, '#e8a884']]) k.addColorStop(t, v); g.fillStyle = k; g.fillRect(0, 0, 1024, 512);
  let s = 77; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) { const y = r() ** 1.6 * 170, a = (1 - y / 190) * (.35 + r() * .65), q = r() < .06 ? 1.5 : .8; g.fillStyle = `rgba(255,246,226,${a})`; g.fillRect(r() * 1024, y, q, q); }
  for (let i = 0; i < 46; i++) { const x = r() * 1024, y = 170 + r() * 70, w = 50 + r() * 130, q = g.createRadialGradient(0, 0, 0, 0, 0, w); q.addColorStop(0, i % 2 ? 'rgba(255,176,150,.2)' : 'rgba(92,60,120,.24)'); q.addColorStop(1, 'rgba(0,0,0,0)'); for (const o of [-1024, 0, 1024]) { g.save(); g.translate(x + o, y); g.scale(1, .13); g.fillStyle = q; g.fillRect(-w, -w, w * 2, w * 2); g.restore(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.SphereGeometry(790, 32, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, transparent: true, opacity: 0 })); m.renderOrder = -9; m.visible = false; m.name = 'dusk'; return m;
}

export function makeSky() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(800, 32, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false })); mesh.renderOrder = -10; mesh.name = 'sky';
  mesh.userData.paint = (low, high, night) => {
    const h = v => '#' + v.toString(16).padStart(6, '0'), gr = g.createLinearGradient(0, 0, 0, 258); gr.addColorStop(0, h(high)); gr.addColorStop(1, h(low)); g.globalCompositeOperation = 'source-over'; g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    if (night) {
      const blob = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
      const mx = 800, my = 150; g.globalCompositeOperation = 'lighter'; blob(mx, my, 120, 'rgba(60,78,96,.55)'); blob(mx, my, 40, 'rgba(110,125,140,.5)'); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#aeb4b4'; g.beginPath(); g.ellipse(mx, my, 10, 7, 0, 0, 7); g.fill();
      let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 120; i++) { const x = r() * 1024, y = 40 + r() * 190, w = 40 + r() * 110; g.save(); g.translate(x, y); g.scale(1, .28); blob(0, 0, w, i % 3 ? 'rgba(3,5,9,.42)' : 'rgba(30,42,54,.2)'); g.restore(); }
      const f = g.createLinearGradient(0, 200, 0, 256); f.addColorStop(0, h(low) + '00'); f.addColorStop(1, h(low)); g.fillStyle = f; g.fillRect(0, 200, 1024, 56);
    }
    t.needsUpdate = true;
  };
  return mesh;
}

// 젖은 바닥과 금속에 비칠 하늘. 지평선 쪽이 조금 밝은 흐린 하늘
export function environment(renderer) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 128); for (const [t, v] of [[0, '#4a5462'], [.42, '#5e6976'], [.5, '#707b86'], [.52, '#2a2a2c'], [1, '#141414']]) k.addColorStop(t, v); g.fillStyle = k; g.fillRect(0, 0, 256, 128);
  const q = g.createRadialGradient(200, 34, 0, 200, 34, 30); q.addColorStop(0, '#ffffff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(160, 0, 80, 70);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.PMREMGenerator(renderer), e = p.fromEquirectangular(t).texture; t.dispose(); p.dispose(); return e;
}

const FLICKER_GLSL = `float flick(float t,float p,float k){ if(k<=0.) return 1.; float a=sin(t*11.+p*7.)*sin(t*23.7+p*3.)+sin(t*3.1+p); return a<-.9+k*.5 ? 1.-k*.92 : 1.-k*.18*(1.+sin(t*31.+p)); }`;

function sprites(list, flat, veil) { // 빛무리(카메라를 향함) 또는 바닥에 번진 빛(flat)
  const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = list.length;
  const at = [], col = [], par = [], ph = list.map(e => e.ph ?? 0), c = new THREE.Color();
  for (const e of list) { at.push(e.x, flat ? e.floor : e.y, e.z); c.set(e.color); col.push(c.r, c.g, c.b); par.push(flat ? 4 + e.power * 4 : e.size, e.flicker, e.phase); }
  for (const [k, a] of [['at', at], ['col', col], ['par', par]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), 3));
  g.setAttribute('ph', new THREE.InstancedBufferAttribute(new Float32Array(ph), 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uVeil: veil.u, time: { value: 0 }, live: { value: 1 }, haze: { value: .012 }, gloom: { value: 1 }, dark: { value: 0 } },
    vertexShader: `attribute float ph; uniform float dark; ${VEIL_GLSL} attribute vec3 at,col,par; uniform float time,haze,gloom,live; varying vec2 u; varying vec3 c; ${FLICKER_GLSL}
      void main(){ u=position.xy; vec4 p=viewMatrix*vec4(at${flat ? '+vec3(position.x,0.,-position.y)*par.x' : ''},1.); float d=length(p.xyz);
      ${flat ? '' : 'p.xy+=position.xy*par.x; p.z+=min(.5,par.x*.2);'} float vl=veil(at), on=ph>1.5?vl:ph>.5?1.-vl:1.; on*=1.-vl*(1.-vl)*3.4*live*step(.5,fract(time*2.3+par.z)); if(abs(at.x)<62.&&at.z>86.&&at.z<154.&&at.y>-4.&&at.y<14.) on*=1.-dark; c=col*gloom*on*(ph>1.5?.5:1.)*flick(time,par.z,par.y*(1.-vl)*live)*exp(-d*haze*(par.x>20.||at.y>30.?.22:1.))*${flat ? '.16' : '(par.x>20.?.3:.55)'}; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `varying vec2 u; varying vec3 c; void main(){ float d=length(u); if(d>1.) discard; float a=pow(1.-d,${flat ? '2.' : '2.6'})${flat ? '' : '+smoothstep(.13,.02,d)*.8'}; gl_FragColor=vec4(c*a,1.);
#include <colorspace_fragment>
}` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = flat ? 2 : 3; return mesh;
}

// 조명을 고르는 거리. 높이 차이는 두 배로 친다. vip = 멀리서도 꼭 비춰야 하는 등(관람차에 갇힌 것)
const far = (e, c) => e.vip ? Math.hypot(e.x - c.x, e.y - c.y, e.z - c.z) * .4 : Math.hypot(e.x - c.x, (e.y - c.y) * 2, e.z - c.z), abs3 = Math.abs, max3 = Math.max;
export class Atmosphere {
  constructor(scene, camera, park, shadow, veil) {
    this.veil = veil;
    this.camera = camera; this.group = new THREE.Group(); this.group.name = 'atmosphere'; scene.add(this.group);
    this.emitters = park.structures.flatMap(s => s.emitters);
    for (const e of this.emitters) { const b = D.BUILDINGS.find(b => inBuilding(b, e.x, e.z)), r = e.room = roomAt(e.x, e.y, e.z); if (r) { e.floor = CY + (r.f ? floorY(r.f) : Math.floor((e.y - CY + .5) / 7) * 7) + .07; continue; } if (e.z < -207 && e.z > -222 && Math.abs(e.x) < 42 && e.y > CY + 13) { e.floor = CY + 14.07; continue; } e.floor = (e.y < -2.1 ? D.UNDER.floor - .15 : b ? b.y : Math.hypot(e.x, e.z) < 19 ? 3.95 : park.terrain.surface(e.x, e.z)) + .2; }
    this.sources = this.emitters.filter(e => e.power > 0);
    const now = this.emitters.filter(e => e.ph !== 2), gala = this.emitters.filter(e => e.ph === 2); this.halo = sprites(now.filter(e => e.size > 0), false, veil); this.pool = sprites(now.filter(e => e.power > 0), true, veil); this.haloB = sprites(gala.filter(e => e.size > 0), false, veil); this.poolB = sprites(gala.filter(e => e.power > 0), true, veil); this.haloB.visible = this.poolB.visible = false; this.group.add(this.halo, this.pool, this.haloB, this.poolB);
    this.lights = Array.from({ length: POINT_LIGHTS }, () => { const l = new THREE.PointLight(0xffffff, 0, 26, 1.3); this.group.add(l); return l; }); this.near = []; this.sortIn = 0;
    this.torch = new THREE.SpotLight(0xffecc8, 0, 60, .5, .75, 1.15); this.torch.target = new THREE.Object3D(); this.torch.castShadow = true; this.torch.shadow.mapSize.set(shadow, shadow); this.torch.shadow.camera.near = .35; this.torch.shadow.camera.far = 45; this.torch.shadow.bias = -.0006; this.torch.shadow.normalBias = .035; this.torch.shadow.radius = 3; this.group.add(this.torch, this.torch.target); this.torchOn = true; this.aim = null;
    this.ground(park); this.makeRain(); this.time = 0;
  }

  ground({ grass, puddles, litter }) {
    this.meadow = [];
    const o = new THREE.Object3D(), P0 = [], N0 = [], C0 = [], I0 = []; // 풀 한 포기: 휘어진 잎 9장, 밑동은 어둡고 끝은 밝다
    for (let b = 0; b < 9; b++) { const a = b * 2.4, r = .05 + (b % 3) * .09, h = .5 + (b * 7 % 5) * .13, lean = .12 + (b % 4) * .09, w = .022, cx = Math.cos(a), cz = Math.sin(a), k = P0.length / 3; for (const [t, e] of [[0, 1], [.45, .85], [.8, .5], [1, 0]]) for (const q of e ? [-1, 1] : [0]) { const d = r + lean * t * t * 1.6; P0.push(cx * d - cz * w * e * q, h * (t - t * t * .18), cz * d + cx * w * e * q); N0.push(cx * .35, .9, cz * .35); const v = .35 + t * .85; C0.push(v, v, v * .9); } I0.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4, k + 4, k + 5, k + 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N0, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C0, 3)); g.setIndex(I0);
    // 구역별로 나눠 화면 밖은 그리지 않는다
    const cells = new Map(); for (const p of grass) { const k = Math.floor(p[0] / 60) + ',' + Math.floor(p[2] / 60); cells.has(k) ? cells.get(k).push(p) : cells.set(k, [p]); }
    const mat = this.tide(new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, side: THREE.DoubleSide }), 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .34, .08) * (.4 + vColor.g * 1.6), vl);'), tone = [0x8a8358, 0x6a7450, 0x96804e].map(c => new THREE.Color(c));
    for (const list of cells.values()) { const m = new THREE.InstancedMesh(g, mat, list.length); list.forEach(([x, y, z, k, r], i) => { o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, tone[i % 3]); }); m.computeBoundingSphere(); m.receiveShadow = true; this.group.add(m); this.meadow.push(m); }

    const P = [], N = 22; for (const [x, y, z, r, a] of puddles) { const R = i => { const t = i % N / N * 2 * Math.PI, k = r * (.72 + .2 * Math.sin(t * 2 + a) + .14 * Math.sin(t * 3 + a * 5)); return [x + Math.cos(t) * k * 1.3, y, z + Math.sin(t) * k * .85]; }; for (let i = 0; i < N; i++) P.push(x, y, z, ...R(i + 1), ...R(i)); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); pg.computeVertexNormals();
    this.group.add(new THREE.Mesh(pg, this.tide(new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: .04, transparent: true, opacity: .8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'diffuseColor.a *= 1. - vl;')));

    const Q = [], C = [], c = new THREE.Color(); for (const [x, y, z, s, a] of litter) { const u = Math.cos(a) * s, v = Math.sin(a) * s; Q.push(x - u, y, z - v, x - v * .7, y + s * .3, z + u * .7, x + u, y, z + v, x - u, y, z - v, x + u, y, z + v, x + v * .7, y + s * .15, z - u * .7); c.set(a < 2 ? 0x8b8472 : a < 4 ? 0x5a3f28 : 0x6d3230); for (let i = 0; i < 6; i++) C.push(c.r, c.g, c.b); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); lg.computeVertexNormals(); this.group.add(new THREE.Mesh(lg, this.tide(new THREE.MeshStandardMaterial({ roughness: .9, vertexColors: true, side: THREE.DoubleSide }), 'if (vl > .5) discard;')));
  }

  // 웅덩이, 쓰레기, 잡초도 정상과 폐허의 경계를 따른다
  tide(m, code) { m.onBeforeCompile = s => { s.uniforms.uVeil = this.veil.u; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 w = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix * w;\n#endif\nvWorld = (modelMatrix * w).xyz; }'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld; ${VEIL_GLSL}`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat vl = veil(vWorld); ${code}`); }; m.customProgramCacheKey = () => 'tide' + code; return m; }

  makeRain(n = 700) {
    const p = [], e = []; for (let i = 0; i < n; i++) { const a = [Math.random() * 30, Math.random() * 16, Math.random() * 30]; p.push(...a, ...a); e.push(0, 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('end', new THREE.Float32BufferAttribute(e, 1));
    this.rain = new THREE.LineSegments(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, eye: { value: new THREE.Vector3() }, uVeil: this.veil.u },
      vertexShader: `${VEIL_GLSL} attribute float end; uniform float time; uniform vec3 eye; varying float a; void main(){ vec3 B=vec3(30.,16.,30.), p=position; p.y-=time*13.; p.x+=time*1.2; p=mod(p-eye,B)-B*.5; a=(1.-end*.8)*smoothstep(15.,5.,length(p)); p+=eye; a*=1.-veil(vec3(p.x,0.,p.z)); p.y+=end*.42; p.x-=end*.04; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying float a; void main(){ gl_FragColor=vec4(.6,.68,.78,a*.26); }` })); this.rain.frustumCulled = false; this.rain.renderOrder = 4; this.group.add(this.rain);
  }

  // 별빛성은 층이 겹쳐 있다: 바닥 너머의 조명은 이 방에 닿지 않는다
  sees(e, cam, R) { const r = e.room === undefined ? e.room = roomAt(e.x, e.y, e.z) : e.room; if (!r && !R) return true; if (!R) return r.id === 'hall'; if (!r) return R.f === 1 && R.id === 'hall' || cam.z < -198 && R.f === 0; if (r === R) return true; if (r.f === R.f && r.f) return true; return Math.abs(e.y - cam.y) < (r.id === 'hall' || R.id === 'hall' ? 6.5 : 4.2); }
  sheltered({ x, y, z }) { return y < -4 || !!roomAt(x, y, z) || Math.hypot(x, z) < 15.5 || Math.hypot(x - 178, z - 20) < 35 || D.BUILDINGS.some(b => inBuilding(b, x, z, .6) && y < b.y + b.h) || D.BRIDGES.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y < b.y); }

  // 중앙 광장의 등을 모두 끈다 (0~1). play/plaza.js의 blackout
  blackout(k) { this.dark = k; for (const m of [this.halo, this.pool]) m.material.uniforms.dark.value = k; this.sortIn = 0; }
  // 한 구역의 등을 한꺼번에 어둡게 한다. test로 고른 등에만 듣는 함수를 돌려준다: set(0~1) (play/plunge.js)
  dimmer(test) {
    const L = this.emitters.filter(test), base = L.map(e => e.power), parts = [this.halo, this.pool].flatMap(m => { const at = m.geometry.attributes.at, col = m.geometry.attributes.col, ids = []; for (let i = 0; i < at.count; i++) if (L.some(e => abs3(e.x - at.getX(i)) < .01 && abs3(e.z - at.getZ(i)) < .01 && (m === this.pool || abs3(e.y - at.getY(i)) < .01))) ids.push([i, col.getX(i), col.getY(i), col.getZ(i)]); return [[col, ids]]; }); let was = 1;
    return k => { if (abs3(k - was) < .004) return; was = k; L.forEach((e, i) => { e.power = max3(base[i] * k, base[i] ? .001 : 0); }); for (const [col, ids] of parts) { for (const [i, r, g, b] of ids) col.setXYZ(i, r * k, g * k, b * k); col.needsUpdate = true; } };
  }
  unlit(e) { return this.dark > 0 && Math.abs(e.x) < 62 && e.z > 86 && e.z < 154 && e.y > -4 && e.ph !== undefined; }
  near0(near, far, bias) { const s = this.torch.shadow, c = s.camera; if (c.near !== near) { c.near = near; c.far = far; s.bias = bias; s.normalBias = far === 45 ? .035 : .012; s.radius = far === 45 ? 3 : 5; this.torch.distance = far === 45 ? 60 : far; c.updateProjectionMatrix(); } }
  update(dt, { torch, bright, still, power = 1 }) {
    const cam = this.camera.position; this.time += still ? 0 : dt; const t = this.time;
    const V = this.veil; this.haloB.visible = this.poolB.visible = V.on; for (const m of [this.halo, this.pool, this.haloB, this.poolB]) { m.material.uniforms.time.value = t; m.material.uniforms.gloom.value = this.gloom ?? 1; m.material.uniforms.live.value = this.steady ? 0 : 1; m.material.uniforms.haze.value = bright ? .004 : cam.y < -4 ? .02 : .0115 - .006 * V.sky; }
    if ((this.sortIn -= dt) <= 0) { this.sortIn = .25; for (const m of this.meadow) { const { center: c, radius: r } = m.boundingSphere; m.visible = Math.hypot(c.x - cam.x, c.z - cam.z) - r < (bright ? 130 : 60); } const d = e => max3(0, far(e, cam) - (e.far ?? 0)); const R = roomAt(cam.x, cam.y, cam.z); this.near = this.sources.filter(e => this.sees(e, cam, R) && (!e.ph || (e.ph === 2) === V.fresh(e.x, e.z) > .5)).map(e => [d(e), e]).filter(a => a[0] < 60).sort((a, b) => a[0] - b[0]).slice(0, POINT_LIGHTS + 1); }
    const edge = this.near[POINT_LIGHTS]?.[0] ?? 60; // 순위가 바뀔 때 조명이 튀지 않도록 경계에서 서서히 어두워진다
    this.lights.forEach((l, i) => { const n = this.near[i]; if (!n) { l.intensity = 0; return; } const e = n[1], d = max3(0, far(e, cam) - (e.far ?? 0)); l.position.set(e.x, e.y, e.z); l.color.set(e.color); const f = V.on ? V.fresh(e.x, e.z) : 0; l.intensity = 17 * (this.unlit(e) ? 1 - this.dark : 1) * (e.own ? 1 : this.gloom ?? 1) * e.power * (e.dread ? this.steady ? 1 - e.dread * (e.out ? .9 : .35) : 1 - e.dread * (e.out ? 1 : .35 + .6 * (Math.sin(t * 31 + e.phase * 7) * Math.sin(t * 11.3 + e.phase) > .1)) : 1) * (1 + f * .5) * (1 - (!this.steady && f * (1 - f) * 4 > .3 && (t * 2.3 + e.phase) % 1 > .5 ? .85 : 0)) * FLICKER(t, e.phase, this.steady ? 0 : e.flicker * (1 - f)) * Math.min(1, Math.max(0, (edge - d) / 7)); });
    const dir = this.camera.getWorldDirection(new THREE.Vector3()); this.aim ? this.aim.lerp(dir, Math.min(1, dt * 11)) : this.aim = dir.clone(); // 손전등이 시선을 살짝 늦게 따라온다
    this.torch.position.copy(cam).add(new THREE.Vector3(.3, -.34, .1).multiplyScalar(this.close ? .3 : 1).applyQuaternion(this.camera.quaternion)); this.torch.target.position.copy(this.torch.position).addScaledVector(this.aim, 10); this.torch.intensity = torch ? 145 * power * (this.close ? .16 : 1) : 0;
    // 점프스케어가 정한 빛: 아래에서 비추어 얼굴의 골과 벽의 그림자가 커진다 (play/scare.js)
    const w = this.show, L = this.torch; if (w) { if (w.pos) L.position.set(w.pos.x, w.pos.y, w.pos.z); else L.position.copy(cam).add(new THREE.Vector3(...w.from).applyQuaternion(this.camera.quaternion)); L.target.position.set(w.at.x, w.at.y, w.at.z); L.intensity = w.power; L.color.set(w.color); L.angle = w.angle; w.pos ? this.near0(.5, w.far ?? 24, -.001) : this.near0(.12, 9, -.006); this.shown = true; } else if (this.shown) { this.shown = false; L.color.set(0xffecc8); L.angle = .5; this.near0(.35, 45, -.0006); }
    this.rain.visible = !bright && !still && !this.sheltered(cam); this.rain.material.uniforms.time.value = t; this.rain.material.uniforms.eye.value.copy(cam);
  }
}
