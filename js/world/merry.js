// 회전목마의 움직이는 몸: 도는 판과 탈것 열여덟, 천장 별자리, 비치는 거울, 비밀 문, 동쪽의 찻잔
// 무엇이 언제 어떻게 움직이는지는 play/carousel.js가 정하고, 여기서는 정해진 값(rot, 탈것마다의 자세)을 그대로 그린다
import * as THREE from 'three';
import { Structure, Local } from './parts.js';
import { merge } from './mesh.js';
import { twin } from './render.js';
import { MOUNTS, buildMount } from './steeds.js';
import { CONS, drawCon, cracks } from './carouselart.js';
import { DECK, GROUND, SKY_R, SKY_Y, CUPS, CUP_AT, NEST, turntable, secretMirror, cupTable, cup } from './carousel.js';

const { PI, sin, cos, hypot, min, max, abs } = Math, TAU = PI * 2, RAD = PI / 180;
export const BOB = 5;            // 판이 한 바퀴 도는 동안 말이 오르내리는 횟수. 봉 위의 크랭크가 판의 회전에 물려 있다
const FAR = 62;                  // 이보다 멀면 탈것을 한 덩어리의 간단한 모형으로 그린다
const PANEL = { w: 1.08, h: 3.7, y: DECK + 2.86, r: 2.7 };   // 기둥 거울 한 장

const build = (mats, fn, neat = true) => { const s = new Structure('merry', 'carousel', 'paint'), g = new THREE.Group(); s.neat = neat; fn(new Local(s, 0, 0, 0, 0)); return solid(mats, s.parts, g); };
function solid(mats, parts, g = new THREE.Group()) { for (const glow of [false, true]) { const q = parts.filter(p => !!p.glow === glow); if (!q.length) continue; const m = new THREE.Mesh(merge(q, glow), glow ? mats.glow : mats.solid); m.castShadow = m.receiveShadow = !glow; m.geometry.computeBoundingSphere(); g.add(m); } return g; }
const canvas = (S, fn) => { const c = document.createElement('canvas'); c.width = c.height = S; fn(c.getContext('2d')); return c; }, tex = c => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

export class Merry {
  constructor(mats, root) {
    this.mats = mats; this.root = new THREE.Group(); this.root.name = 'merry'; root.add(this.root); this.rot = 0; this.owner = null; this.time = 0;
    this.spin = build(mats, turntable); this.spin.name = 'merry_deck'; this.spin.position.y = DECK; this.root.add(this.spin);
    // 탈것: hold = 자리, tilt = 몸 전체, neck = 목과 머리
    const lite = []; this.mounts = MOUNTS.map(def => {
      const b = buildMount({ ...def, a: 0, r: 0, yaw: 0, lift: 0 }, 0), hold = new THREE.Group(), tilt = new THREE.Group(); hold.name = def.id; hold.add(tilt); solid(mats, b.body.parts, tilt); let neck = null; if (b.head) { neck = new THREE.Group(); neck.position.set(...b.pivot); const h = solid(mats, b.head.parts); h.position.set(-b.pivot[0], -b.pivot[1], -b.pivot[2]); neck.add(h); tilt.add(neck); }
      const x = sin(def.a) * def.r, z = cos(def.a) * def.r; hold.position.set(x, def.lift, z); hold.rotation.y = def.yaw; this.spin.add(hold);
      const f = new Structure('far', null, 'ceramic'); for (const s of [b.body, b.head]) if (s) for (const p of s.parts) if ((p.r ?? 1) > .05 && p.ph !== 1) f.parts.push({ ...p, seg: p.seg ? max(4, p.seg >> 1) : undefined }); f.move(0, 0); f.rotate(0, 0, def.yaw); f.move(x, z); f.lift(def.lift); lite.push(...f.parts);
      return { def, hold, tilt, neck, seat: b.seat, x, z, dy: 0, turn: 0, look: 0, nod: 0, roll: 0, ang: 0, sway: 0, free: null, y: 0 };
    });
    this.lite = solid(mats, lite); this.lite.visible = false; this.spin.add(this.lite); this.near = true;
    this.cons = CONS.map((c, k) => { const g = new THREE.Group(), a = c.deg * RAD, face = new THREE.Group(); g.position.set(sin(a) * SKY_R, SKY_Y, cos(a) * SKY_R); const m = new THREE.Mesh(new THREE.CircleGeometry(1.16, 40), new THREE.MeshStandardMaterial({ map: tex(canvas(384, q => drawCon(q, 384, k, true, { kind: 'sky' }))), color: 0xc8c4bc, emissive: 0x000000, roughness: .7 })); twin(m.material, mats, canvas(384, q => drawCon(q, 384, k, false, { kind: 'sky' })), { lit: .75 }); face.rotation.x = PI / 2; m.position.z = .03; face.add(m); g.add(face, build(mats, L => { L.lathe(0, -.02, 0, [[1.18, 0], [1.26, .03], [1.26, .1], [0, .12]], 0xc09a44, { mat: 'paint', seg: 36 }).limb([0, .1, 0], [0, .34, 0], .07, .07, 0xc09a44, { mat: 'paint', seg: 9 }); for (let i = 0; i < 12; i++) L.ball(sin(i / 12 * TAU) * 1.22, -.02, cos(i / 12 * TAU) * 1.22, .045, 0xc09a44, { mat: 'paint', seg: 6 }); })); this.root.add(g); return { c, g, face, a, turn: c.answer, on: 0 }; });   // turn = 가장 밝은 별이 향하는 쪽 (CONS 참고)
    this.door = new THREE.Group(); this.door.add(build(mats, secretMirror)); this.door.position.set(PANEL.w / 2, DECK + 1, -PANEL.r - .02); this.door.rotation.y = PI; this.root.add(this.door); this.open = 0;   // 북쪽 거울의 경첩은 동쪽 끝
    this.cups = new THREE.Group(); this.cups.position.set(CUPS.x, GROUND + .22, CUPS.z); this.cups.add(build(mats, cupTable)); this.cup = CUP_AT.map(([a, r], i) => { const c = build(mats, L => cup(L, i)); c.position.set(sin(a) * r, .1, cos(a) * r); this.cups.add(c); return c; }); this.root.add(this.cups); this.cupA = 0;
    this.glass(); this.pose();
  }

  // ── 거울 ──
  glass() {
    const G = new THREE.PlaneGeometry(PANEL.w, PANEL.h), dull = this.mats.solid; this.panels = []; const back = new THREE.MeshStandardMaterial({ color: 0x73808c, roughness: .16, metalness: .9 });
    for (let i = 1; i < 12; i++) { const a = i / 12 * TAU, m = new THREE.Mesh(G, back), g = new THREE.Group(); g.position.set(sin(a) * PANEL.r, PANEL.y, cos(a) * PANEL.r); g.rotation.y = a; g.add(m); const cr = new THREE.Mesh(G, new THREE.MeshStandardMaterial({ map: tex(cracks(128, 448, i)), transparent: true, opacity: .6, depthWrite: false, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); twin(cr.material, this.mats, null, { gone: 'ruin' }); cr.position.z = .004; cr.renderOrder = 2; g.add(cr); m.receiveShadow = true; if (i === 6) { this.root.add(this.leaf = g); } else this.root.add(g); this.panels.push({ i, a, g, m, cr, back }); }
    this.eyes = [];
  }
  // 비치는 화면을 준비한다. 휴대폰은 한 장, 컴퓨터는 세 장까지 동시에 비친다
  prepare(phone) {
    if (this.eyes.length) return; const n = phone ? 1 : 3, S = phone ? [144, 432] : [256, 768];
    for (let k = 0; k < n; k++) { const rt = new THREE.WebGLRenderTarget(...S, { type: THREE.HalfFloatType }), mat = new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture }, dim: { value: 1 }, warm: { value: new THREE.Color(1, 1, 1) }, wob: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform sampler2D map; uniform float dim, wob; uniform vec3 warm; varying vec2 vU; void main(){ vec2 q = vec2(1. - vU.x, vU.y); q.x += sin(q.y * 9. + wob) * .012 * min(1., wob); vec3 c = texture2D(map, q).rgb; float e = smoothstep(0., .1, vU.x) * smoothstep(0., .1, 1. - vU.x) * smoothstep(0., .04, vU.y) * smoothstep(0., .04, 1. - vU.y); gl_FragColor = vec4(c * warm * dim * mix(.72, 1., e) + vec3(.012, .014, .018), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }); this.eyes.push({ rt, mat, panel: null, cam: new THREE.PerspectiveCamera() }); }
  }
  // 눈에서 가장 잘 보이는 거울 몇 장에만 실제 모습을 비춘다. 창틀(거울의 네 모서리)에 꼭 맞춘 시야로 그려 낭비가 없다
  reflect(renderer, scene, cam, { bright = 0, keep = [], before, after, every = 1 } = {}) {
    if (!this.eyes.length) return; this.beat = (this.beat ?? 0) + 1; const e = cam.position, list = this.panels.map(p => { const nx = sin(p.a), nz = cos(p.a), d = (e.x - p.g.position.x) * nx + (e.z - p.g.position.z) * nz, D = hypot(e.x - p.g.position.x, e.z - p.g.position.z); return { p, d, s: d > .12 ? D / max(.12, d / D) : 1e9 }; }).filter(q => q.s < 26 && !(q.p.i === 6 && this.open > .02)).sort((a, b) => a.s - b.s).slice(0, this.eyes.length);
    for (const p of this.panels) if (p.m.material !== p.back && !list.some(q => q.p === p)) p.m.material = p.back; if (!list.length) return;
    const free = this.eyes.filter(E => !list.some(q => q.p === E.panel)); for (const q of list) if (!this.eyes.some(E => E.panel === q.p)) { const E = free.shift(); E.panel = q.p; E.fresh = true; }
    const hide = [], off = o => { if (o.visible) { o.visible = false; hide.push(o); } }; let ready = false;
    this.eyes.forEach((E, k) => { const p = E.panel; if (!p || !list.some(q => q.p === p)) return; E.mat.uniforms.dim.value = bright ? .92 : 2.1; if (!E.fresh && (this.beat + k) % (every * this.eyes.length)) { p.m.material = E.mat; return; } E.fresh = false;
      if (!ready) { ready = true; for (const o of this.root.parent.children) if (o !== this.root && o.name !== 'carousel' && o.name !== 'ca_floor' && o.name !== 'ca_fence' && o.name !== 'ca_gates' && o.name !== 'terrain') off(o); for (const o of scene.children) if (o !== this.root.parent && !o.isLight && !keep.includes(o) && !(o.geometry?.parameters?.radius > 500)) off(o); for (const q of this.panels) off(q.g); off(this.door); before?.(); }
      // 거울 면을 기준으로 뒤집은 눈에서, 거울의 네 모서리를 창으로 삼아 본다
      const n = [sin(p.a), cos(p.a)], o = p.g.position, d = (e.x - o.x) * n[0] + (e.z - o.z) * n[1], c = E.cam; c.position.set(e.x - 2 * d * n[0], e.y, e.z - 2 * d * n[1]); c.rotation.set(0, p.a + PI, 0); c.updateMatrixWorld(); const r = [cos(p.a + PI), -sin(p.a + PI)], u = (o.x - c.position.x) * r[0] + (o.z - c.position.z) * r[1], v = o.y - e.y, N = max(.06, d), f = 1700, s = (N + .02) / d; c.projectionMatrix.makePerspective((u - PANEL.w / 2) * s, (u + PANEL.w / 2) * s, (v + PANEL.h / 2) * s, (v - PANEL.h / 2) * s, N + .02, f); c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(E.rt); renderer.render(scene, c); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = sh; p.m.material = E.mat; });
    if (ready) { after?.(); for (const o of hide) o.visible = true; }
  }

  // ── 자세 ──
  angle(m) { return m.free ? m.free.a : m.def.a + this.rot; }
  // 말이 지금 있는 자리(발밑)와 등 위의 높이
  at(m) { const a = this.angle(m), r = m.free?.r ?? m.def.r; return { x: sin(a) * r, z: cos(a) * r, y: DECK + m.def.lift + m.y, a, r, yaw: m.def.yaw + this.rot + m.turn + (m.free ? m.free.a - m.def.a - this.rot : 0) }; }
  bob(m, rot = this.rot) { return m.def.amp * sin(rot * BOB + m.def.phase); }
  pose() {
    this.spin.rotation.y = this.rot; for (const m of this.mounts) { m.y = this.bob(m) * (m.still ? 0 : 1) + m.dy; const da = m.free ? m.free.a - m.def.a - this.rot : 0, r = m.free?.r ?? m.def.r, a = m.def.a + da; m.hold.position.set(sin(a) * r, m.def.lift + m.y, cos(a) * r); m.hold.rotation.y = m.def.yaw + da + m.turn; m.tilt.rotation.set(m.nod, 0, m.roll + m.sway + (m.twist ?? 0)); if (m.neck) m.neck.rotation.set(m.dip ?? 0, m.look, 0, 'YXZ'); }
    for (const k of this.cons) k.face.rotation.z = -(k.a + PI - k.turn * PI / 2); this.door.rotation.y = PI - this.open * 1.9; if (this.leaf) { const q = PANEL.w / 2, t = this.open * 1.9, s = PANEL.r + .0; this.leaf.position.set(q - cos(t) * q, PANEL.y, -s - sin(t) * q); this.leaf.rotation.y = PI - t; }
    this.cups.rotation.y = this.cupA; this.cup.forEach((c, i) => c.rotation.y = -this.cupA * (2.2 + i * .35)); this.spin.updateMatrixWorld(true);
  }
  update(dt, cam) {
    this.time += dt; const d = hypot(cam.x, cam.z), near = d < (this.phone ? FAR * .7 : FAR); if (near !== this.near) { this.near = near; for (const m of this.mounts) m.hold.visible = near; this.lite.visible = !near; } this.spin.visible = d < 230; this.cups.visible = hypot(cam.x - CUPS.x, cam.z - CUPS.z) < 110; for (const k of this.cons) k.g.visible = d < 60; for (const p of this.panels) p.g.visible = d < 60;
    if (!this.owner) { this.rot += dt * .16; this.cupA += dt * .3; this.pose(); }   // 시작 화면
  }
}
