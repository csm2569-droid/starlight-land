// 구조물의 부품 목록을 three.js 메시로 변환. 구조물 하나 = Group 하나 (group.name = 구조물 id)
import * as THREE from 'three';
import { Materials } from './materials.js';
import { merge } from './mesh.js';
import { DOOR } from './landmarks.js';
import { VEIL_GLSL } from './veil.js';
import { GATE_ART, gateArt } from './gateart.js';
import './plazaart.js';
import './castleart.js';
import './carouselart.js';
import { Merry } from './merry.js';

// 정상일 때의 그림: 녹물이 없고 색이 선명하다. 해골과 무서운 광대가 있던 자리에는 웃는 별과 광대가 있다
function freshArt(g, art, S) {
  const E = (x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, 7); g.fill(); }, line = (w, c, fn) => { g.strokeStyle = c; g.lineWidth = w * S; g.lineCap = 'round'; g.beginPath(); fn(); g.stroke(); };
  if (art === 'clown') { for (const k of [-1, 1]) for (let i = 0; i < 6; i++) E(.5 + k * (.33 + (i % 3) * .035), .4 + i * .055, .085, .075, i % 2 ? '#ff8a3c' : '#ffa852'); E(.5, .54, .31, .37, '#fff1dc'); g.fillStyle = '#3f63c8'; g.beginPath(); g.moveTo(.3 * S, .24 * S); g.lineTo(.5 * S, .01 * S); g.lineTo(.7 * S, .24 * S); g.fill(); E(.5, .03, .045, .045, '#ffe27a'); for (const k of [-1, 1]) { E(.5 + k * .125, .44, .045, .06, '#33283a'); E(.5 + k * .115, .42, .014, .018, '#ffffff'); E(.5 + k * .19, .6, .06, .045, '#ffb0a8'); } E(.5, .55, .065, .06, '#ff4d4d'); line(.025, '#d8324a', () => g.arc(.5 * S, .6 * S, .16 * S, .35, Math.PI - .35)); return; }
  g.fillStyle = '#ffd658'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI - Math.PI / 2, r = (i % 2 ? .27 : .49) * S; g.lineTo(.5 * S + Math.cos(a) * r, .52 * S + Math.sin(a) * r); } g.fill(); for (const k of [-1, 1]) { E(.5 + k * .1, .48, .032, .05, '#3a2a20'); E(.5 + k * .17, .57, .04, .026, '#ff9f8a'); } line(.02, '#3a2a20', () => g.arc(.5 * S, .53 * S, .1 * S, .35, Math.PI - .35));
}
export function freshSign(text, w, h, W, H) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), u = H / 128, warm = (text.length * 7 + text.charCodeAt(0)) % 3, [bg, rim, ink] = [['#b3304a', '#ffe0a0', '#fff6dc'], ['#28468f', '#ffd77a', '#fff6dc'], ['#dcc496', '#c8485a', '#8a2038']][warm];
  g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = rim; g.lineWidth = 6 * u; g.strokeRect(8 * u, 8 * u, W - 16 * u, H - 16 * u); for (let i = 0, n = Math.max(4, Math.round(W / 26 / u)); i <= n; i++) for (const y of [8, 120]) { g.fillStyle = i % 2 ? '#fffbe8' : rim; g.beginPath(); g.arc(8 * u + i * (W - 16 * u) / n, y * u, 4.4 * u, 0, 7); g.fill(); }
  let px = 84 * u; const font = () => g.font = `${px}px "Do Hyeon", sans-serif`; font(); while (px > 8 && g.measureText(text).width > W - 44 * u) { px -= 3 * u; font(); } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 4 * u); return c;
}
const tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// 두 그림을 가진 판. 정상이면 b, 폐허면 원래 그림. gone = 'bloom'이나 'ruin'이면 그 상태에서만 보인다
export function twin(m, mats, b, { lit = 0, gone = null } = {}) {
  const u = { mapB: { value: b ? tex(b) : null }, uLitB: { value: lit } }; m.userData.twin = u; m.onBeforeCompile = s => { Object.assign(s.uniforms, u, mats.uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWorld; uniform sampler2D mapB; uniform float uLitB; ${VEIL_GLSL}`).replace('#include <map_fragment>', gone ? `float vl = veil(vWorld); if (vl ${gone === 'ruin' ? '>' : '<'} .5) discard;\n#include <map_fragment>` : `float vl = veil(vWorld); vec4 pic = mix(texture2D(map, vMapUv), texture2D(mapB, vMapUv), vl); diffuseColor.rgb = pic.rgb * mix(diffuse, vec3(1.), vl); diffuseColor.a *= pic.a;`).replace('#include <emissivemap_fragment>', gone ? '#include <emissivemap_fragment>' : `totalEmissiveRadiance = pic.rgb * mix(emissive.r, uLitB, vl);`); };
  m.customProgramCacheKey = () => 'twin' + gone; return m;
}


// 광대 얼굴과 해골 간판 (참고 사진 2, 3)
function drawArt(g, art, S) {
  const E = (x, y, rx, ry, f) => { g.fillStyle = f; g.beginPath(); g.ellipse(x * S, y * S, rx * S, ry * S, 0, 0, 7); g.fill(); };
  if (art === 'clown') {
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) E(.5 + k * (.33 + (i % 3) * .035), .4 + i * .055, .085, .075, i % 2 ? '#8a3414' : '#a5461c');
    E(.5, .54, .31, .37, '#b3a892'); E(.5, .3, .25, .1, '#a39a86'); g.fillStyle = '#16131a'; g.fillRect(.33 * S, .02 * S, .34 * S, .19 * S); E(.5, .21, .29, .045, '#16131a'); g.fillStyle = '#6d1a22'; g.fillRect(.33 * S, .145 * S, .34 * S, .035 * S);
    for (const k of [-1, 1]) { E(.5 + k * .125, .42, .085, .1, '#2a1a24'); E(.5 + k * .125, .43, .045, .05, '#0a0608'); E(.5 + k * .12, .43, .014, .018, '#ffd24a'); g.strokeStyle = '#2a1a24'; g.lineWidth = .02 * S; g.beginPath(); g.moveTo((.5 + k * .04) * S, .335 * S); g.lineTo((.5 + k * .22) * S, .27 * S); g.stroke(); }
    E(.5, .54, .065, .06, '#a5161c'); E(.5, .73, .2, .1, '#6a0e14'); E(.5, .715, .165, .07, '#120507');
    g.fillStyle = '#b8a878'; for (let i = -4; i <= 4; i++) { const x = .5 + i * .034; for (const [y, d] of [[.655 + i * i * .0016, 1], [.785 - i * i * .0016, -1]]) { g.beginPath(); g.moveTo((x - .017) * S, y * S); g.lineTo((x + .017) * S, y * S); g.lineTo(x * S, (y + d * .055) * S); g.fill(); } }
  } else {
    g.fillStyle = '#6e5a34'; for (let i = 0; i < 12; i++) { g.save(); g.translate(.5 * S, .5 * S); g.rotate(i / 12 * 2 * Math.PI); g.beginPath(); g.moveTo(-.05 * S, -.3 * S); g.lineTo(.05 * S, -.3 * S); g.lineTo(0, -.49 * S); g.fill(); g.restore(); }
    E(.5, .5, .34, .34, '#7d683d'); E(.5, .46, .22, .21, '#b0a68e'); g.fillStyle = '#b0a68e'; g.fillRect(.385 * S, .6 * S, .23 * S, .13 * S);
    for (const k of [-1, 1]) { E(.5 + k * .095, .47, .068, .075, '#0c0a0c'); E(.5 + k * .095, .48, .013, .013, '#d8402a'); } g.fillStyle = '#0c0a0c'; g.beginPath(); g.moveTo(.5 * S, .54 * S); g.lineTo(.47 * S, .6 * S); g.lineTo(.53 * S, .6 * S); g.fill(); for (let i = 0; i < 6; i++) g.fillRect((.4 + i * .038) * S, .64 * S, .008 * S, .09 * S);
  }
  g.globalCompositeOperation = 'source-atop'; let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(30,18,12,${.12 + r() * .25})`; const x = r() * S; g.fillRect(x, r() * S, 1 + r() * 4, 10 + r() * 60); }
}

// 폐허일 때의 간판 그림. 글자를 바꿔 다시 그릴 때도 쓴다
function oldSign(o) {
  if (GATE_ART[o.art]) { const c = gateArt(o, true); return [c, c.height]; }
  const c = document.createElement('canvas'), H = o.art ? 512 : o.h < 1.2 ? 64 : 128; c.width = o.art ? H : Math.round(H * o.w / o.h); c.height = H; const g = c.getContext('2d');
  if (o.art) drawArt(g, o.art, H); else {
    const u = H / 128; g.fillStyle = '#2a1f22'; g.fillRect(0, 0, c.width, H); g.strokeStyle = '#8a6a44'; g.lineWidth = 5 * u; g.strokeRect(8 * u, 8 * u, c.width - 16 * u, H - 16 * u);
    let px = 84 * u; const font = () => g.font = `${px}px "Do Hyeon", sans-serif`; font(); while (px > 8 && g.measureText(o.text).width > c.width - 44 * u) { px -= 3 * u; font(); }
    g.fillStyle = '#e8d2a6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(o.text, c.width / 2, H / 2 + 4 * u);
    let s = o.text.length * 97 + 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < c.width / 7 / u; i++) { g.fillStyle = `rgba(${38 + r() * 30 | 0},24,18,${.2 + r() * .4})`; g.fillRect(r() * c.width, r() * H, (1 + r() * 6) * u, (6 + r() * 36) * u); } // 녹물
  }
  return [c, H];
}
function signMesh(o, mats) {
  const [c, H] = oldSign(o); let f; if (GATE_ART[o.art]) f = gateArt(o, false); else if (o.art) { f = document.createElement('canvas'); f.width = f.height = H; freshArt(f.getContext('2d'), o.art, H); } else f = freshSign(o.text, o.w, o.h, c.width, H);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.h), new THREE.MeshStandardMaterial({ roughness: .62, map: tex(c), emissive: 0xffffff, emissiveIntensity: o.lit ?? 0, transparent: !!o.art, alphaTest: o.art ? .3 : 0, side: o.back || o.art && !GATE_ART[o.art] ? THREE.DoubleSide : THREE.FrontSide, ...(o.flat ? { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}) })); m.receiveShadow = true; twin(m.material, mats, f, { lit: o.litB ?? .32 }); m.userData.sign = o;
  m.position.set(o.x, o.y, o.z); m.rotation.y = o.yaw ?? { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[o.side]; if (o.flat) m.rotation.set(-Math.PI / 2, 0, o.yaw ?? 0); if (o.ceil) m.rotation.set(Math.PI / 2, 0, o.yaw ?? 0); return m;
}

// 지형을 구역별 타일로 나눠 화면 밖 타일은 그리지 않는다. 풀, 흙, 바위는 재질이 기울기를 보고 섞는다
function terrainTiles(t, material) {
  const group = new THREE.Group(), N = 26, C = t.cell, P = (i, j) => t.h[Math.max(0, Math.min(t.nz - 1, j)) * t.nx + Math.max(0, Math.min(t.nx - 1, i))]; group.name = 'terrain';
  for (let tj = 0; tj < t.nz - 1; tj += N) for (let ti = 0; ti < t.nx - 1; ti += N) {
    const w = Math.min(N, t.nx - 1 - ti), h = Math.min(N, t.nz - 1 - tj), pos = [], nor = [], tint = [], idx = [];
    for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
      const a = ti + i, b = tj + j, x = t.x0 + a * C, z = t.z0 + b * C, gx = (P(a + 1, b) - P(a - 1, b)) / (2 * C), gz = (P(a, b + 1) - P(a, b - 1)) / (2 * C), l = Math.hypot(gx, 1, gz), k = .5 + .5 * Math.sin(x * .06) * Math.cos(z * .047);
      pos.push(x, P(a, b), z); nor.push(-gx / l, 1 / l, -gz / l); tint.push(104 + k * 22, 108 + k * 8, 92, 12);
      if (i === w || j === h) continue; const mx = x + C / 2, mz = z + C / 2;
      if (t.inHole(mx, mz) || (t.inTerrace(x - .1, z - .1) && t.inTerrace(x + C + .1, z + C + .1))) continue;
      const q = j * (w + 1) + i; idx.push(q, q + w + 1, q + 1, q + 1, q + w + 1, q + w + 2);
    }
    if (!idx.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('tuv', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setAttribute('tint', new THREE.Uint8BufferAttribute(tint, 4)); g.setIndex(idx);
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; group.add(m);
  }
  return group;
}

const LANDMARKS = ['castle_body', 'castle_hall', 'castle_rear', 'castle_garden', 'castle_wingtrim', 'castle_wing_w', 'castle_wing_e', 'castle_terrace', 'ferris_wheel', 'ferris_rotor'];

export class ParkRenderer {
  constructor(park, locks, textures, veil) {
    this.root = new THREE.Group(); this.root.name = 'park'; this.mats = new Materials(textures, veil); this.veil = veil; this.reach = 1; this.items = []; this.bloom = []; this.look = 0; this.turn = 0; this.spin = 0;
    const { solid, far, road, land, glow, beacon } = this.mats; this.root.add(terrainTiles(park.terrain, land)); this.signs = [];
    for (const s of park.structures) {
      const g = new THREE.Group(); g.name = s.id; g.userData.facility = s.facility; const mark = LANDMARKS.includes(s.id), small = s.id.startsWith('props_') || s.id.endsWith('_props'), near = s.near, first = this.items.length;   // near = 이 거리 안에서만 그린다 (상점 실내)
      // 몸체, 가까울 때만 그리는 세부, 빛나는 부분
      for (const [parts, mat, range, only] of [[s.parts.filter(p => p.ph !== 2 && !p.glow && !p.fine), mark ? far : s.parts[0]?.edge ? road : solid, mark ? 0 : small ? 150 : 260], [s.parts.filter(p => p.ph !== 2 && !p.glow && p.fine), mark ? far : solid, mark ? 170 : 75], [s.parts.filter(p => p.ph !== 2 && p.glow), s.id === 'ferris_rotor' ? beacon : glow, mark ? 0 : 200], [s.parts.filter(p => p.ph === 2 && !p.glow), solid, small ? 170 : 200, 1], [s.parts.filter(p => p.ph === 2 && p.glow), glow, 240, 1]]) {
        if (!parts.length) continue; const m = new THREE.Mesh(merge(parts, mat === glow || mat === beacon), mat); m.receiveShadow = m.castShadow = !only && mat !== glow && mat !== beacon && mat !== road; if (only) { m.visible = false; m.userData.bloom = true; } m.geometry.computeBoundingSphere(); g.add(m); if (range) this.items.push([m, m.geometry.boundingSphere, near ? Math.min(near, range) : range]);
      }
      for (const o of s.signs) { const m = signMesh(o, this.mats); g.add(m); this.signs.push(m); this.items.push([m, { center: m.position, radius: o.w / 2 }, near ? Math.min(near, 40) : o.w > 3 ? 220 : 60]); }
      if (s.band) for (const i of this.items.slice(first)) i[3] = s.band;   // 카메라가 이 높이 사이에 있을 때만 그린다 (별빛성의 층)
      this.root.add(g);
    }
    this.time = 0; this.cabins(park.cabins, far, park.doors); this.rotor = this.root.getObjectByName('ferris_rotor'); this.merry = new Merry(this.mats, this.root);
    this.gates = park.gates.map(g => this.gate(g));
    for (const g of this.gates) g.set(locks.isLocked(g.def.lock), true);
    locks.onChange((id, locked) => this.gates.forEach(g => g.def.lock === id && g.set(locked)));
  }

  // 관람차의 객차 스무 개. 바퀴가 돌아도 늘 똑바로 매달려 있다
  cabins(list, far, doors) { const G = list.map(s => { const g = merge(s.parts); g.computeBoundingSphere(); return g; }); this.cars = Array.from({ length: 20 }, (_, i) => { const m = new THREE.Mesh(G[i % G.length], far); m.receiveShadow = true; m.name = 'cabin' + i; this.root.add(m); return m; }); this.cabinG = G; this.openG = doors.map(([a]) => { const g = merge(a.parts); g.computeBoundingSphere(); return g; }); this.doorG = doors.map(([, b]) => merge(b.parts)); this.door = [0, Math.PI].map(a => { const base = new THREE.Group(), hinge = new THREE.Group(), leaf = new THREE.Mesh(this.doorG[0], far); base.rotation.y = a; hinge.position.set(Math.cos(DOOR.half) * DOOR.r, DOOR.y, -Math.sin(DOOR.half) * DOOR.r); leaf.castShadow = leaf.receiveShadow = true; base.add(hinge); hinge.add(leaf); base.visible = false; return { base, hinge, leaf }; }); this.openCar = -1; this.wheel(0); }
  // i번 칸의 문을 여닫을 수 있게 바꾼다. 문짝 둘(0 = 타는 문, 1 = 내리는 문)은 돌려 쓴다. -1이면 모두 닫힌 모양
  doors(i) { if (i === this.openCar) return; const was = this.openCar; if (was >= 0) this.cars[was].geometry = this.cabinG[was % 3]; this.openCar = i; for (const d of this.door) { d.base.removeFromParent(); d.hinge.rotation.set(0, 0, 0); d.base.visible = i >= 0; d.leaf.visible = true; if (i >= 0) { d.leaf.geometry = this.doorG[i % 3]; this.cars[i].add(d.base); } } if (i >= 0) this.cars[i].geometry = this.openG[i % 3]; }
  // 바퀴를 a만큼 돌린다. 축은 (-168, 48, 5)
  wheel(a) { this.turn = a; const c = Math.cos(a), n = Math.sin(a), Y = 48, Z = 5, r = this.rotor; if (r) { r.rotation.x = -a; r.position.set(0, Y - (Y * c + Z * n), Z - (Z * c - Y * n)); } this.cars.forEach((m, i) => { const q = this.carAt(i); m.position.set(q.x, q.y, q.z); m.rotation.x = Math.sin(this.time * .9 + i) * .012 * (1 + this.spin * 8); }); }
  carAt(i, a = this.turn) { const q = i / 20 * 2 * Math.PI + a; return { x: -168, y: 48 + Math.sin(q) * 36, z: 5 + Math.cos(q) * 36 }; }
  // 간판 글자를 바꾼다. ruin = 폐허일 때의 글, bloom = 정상일 때의 글 (없으면 그대로)
  retitle(from, { ruin, bloom }) { for (const m of this.signs) { const o = m.userData.sign; if ((o.key ??= o.text) !== from) continue; if (ruin && ruin !== o.now) { o.now = ruin; m.material.map.dispose(); m.material.map = tex(oldSign({ ...o, text: ruin })[0]); } if (bloom && bloom !== o.nowB) { o.nowB = bloom; const u = m.material.userData.twin.mapB, H = u.value.image.height; u.value.dispose(); u.value = tex(freshSign(bloom, o.w, o.h, u.value.image.width, H)); } } }

  gate(def) {
    const root = new THREE.Group(); root.name = def.id; root.position.set(def.x, def.y, def.z); if (def.axis === 'z') root.rotation.y = -Math.PI / 2;
    const leaves = [], box = (x, y, z, w, h, d, color, mat) => ({ shape: 'box', x, y, z, w, h, d, rot: 0, color, mat }), mesh = parts => { const m = new THREE.Mesh(merge(parts), this.mats.solid); m.castShadow = m.receiveShadow = true; return m; }; let slide = null;
    if (def.style === 'shutter') {
      const parts = []; for (let y = 0; y < def.h - .05; y += .2) parts.push(box(0, y, 0, def.w, .17, .1, 0x9a8a74, 'paint'), box(0, y + .16, .03, def.w, .05, .05, 0x5a5048, 'rust')); parts.push(box(0, 0, 0, def.w, .12, .18, 0x3a3630, 'rust'), box(0, .9, .1, .5, .12, .1, 0x2a2826, 'paint'));
      slide = mesh(parts); root.add(slide);
    } else for (const s of [-1, 1]) {
      const L = def.w / 2, pivot = new THREE.Group(), parts = [], iron = 0x5a4a3c, top = i => def.h + Math.sin(i * Math.PI / 2) * .5; pivot.position.x = s * L;
      for (const y of [.15, def.h * .5, def.h - .15]) parts.push(box(-s * L / 2, y, 0, L, .1, .07, iron, 'rust'));
      const n = Math.max(3, Math.round(L / .22)); for (let i = 0; i <= n; i++) { const x = -s * L * i / n, h = top(i / n), big = !i || i === n; parts.push({ shape: 'limb', a: [x, .05, 0], b: [x, h, 0], r0: big ? .055 : .024, r1: big ? .055 : .024, seg: 6, color: iron, mat: 'rust' }, { shape: 'limb', a: [x, h, 0], b: [x, h + .22, 0], r0: big ? .07 : .045, r1: .004, seg: 6, color: 0x8a6f42, mat: 'rust' }); if (i && i < n && i % 2) parts.push({ shape: 'torus', x, y: def.h * .5 + .22, z: 0, r: .09, t: .012, axis: 'z', seg: 14, ring: 4, color: iron, mat: 'rust' }); }
      parts.push(box(-s * (L - .16), def.h * .42, 0, .22, .4, .14, 0x2c2a2a, 'paint')); pivot.add(mesh(parts)); root.add(pivot); leaves.push([pivot, s]);
    }
    this.root.add(root);
    const G = { def, t: 0, goal: 0, apply() { leaves.forEach(([p, s]) => p.rotation.y = s * this.t * 1.5); if (slide) { slide.position.y = this.t * (def.h - .3); slide.scale.y = 1 - this.t * .9; } },
      set(locked, now) { this.goal = locked ? 0 : 1; if (now) { this.t = this.goal; this.apply(); } } };
    return G;
  }
  update(dt, cam, bright) {
    const V = this.veil, wide = V.on; this.time = (this.time ?? 0) + dt; if (!this.steady) this.mats.uniforms.uTime.value = this.time % 600; if (wide !== this.wide) { this.wide = wide; this.look = 0; } if (this.spin > .0005 || this.spun) { this.spun = this.spin > .0005; this.wheel(this.turn + dt * this.spin); } this.merry.update(dt, cam);
    { const b = .75 * Math.exp(-Math.hypot(cam.x + 168, cam.z - 5) * .0045); this.mats.beacon.color.setScalar(this.flash ?? (bright ? 1 : b + (1 - b) * V.sky)); } this.mats.glow.color.setScalar(bright ? 1 : .8); this.mats.uniforms.uWet.value = bright ? .35 : 1;
    if ((this.look -= dt) <= 0) { this.look = .3; const k = bright ? this.reach * 1.8 : this.reach * (1 + V.sky * .35); for (const [m, { center: c, radius }, range, band] of this.items) m.visible = (wide || !m.userData.bloom) && (!band || cam.y > band[0] && cam.y < band[1]) && Math.hypot(c.x - cam.x, c.y - cam.y, c.z - cam.z) - radius < range * k; } // 멀리 있는 것은 그리지 않는다
    for (const g of this.gates) if (g.t !== g.goal) { const d = g.goal - g.t; g.t = Math.abs(d) < dt * 1.5 ? g.goal : g.t + Math.sign(d) * dt * 1.5; g.apply(); }
  }
}
