// 중앙 광장의 움직이는 것들: 분수의 물과 꼭대기 조각상, 시계탑 바늘과 종, 꼬마 회전목마, 진열창 유리, 아이템 8종의 자리, 기믹과 이벤트 A~F
// 건물과 바닥은 world/plaza.js와 plazashops.js, 글은 data/story.js에 있다. 진행은 g.state.plaza에 저장한다
// 이벤트 F의 토끼는 echo.js가 세우고, 광장의 불을 끄는 일은 여기서 맡는다
import * as THREE from 'three';
import { shape, plate } from './shape.js';
import { Kit } from './objects.js';
import { figure, GRAND } from './gate.js';
import * as P from '../world/props.js';
import { star3 } from '../world/gate.js';
import { gateArt } from '../world/gateart.js';
import { YP, FT, TW, RD, STAGE, LAMPS } from '../world/plaza.js';
import { PANES, mini } from '../world/plazashops.js';

const { sin, cos, hypot, max, min, abs, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), ease = t => t * t * (3 - 2 * t), clamp = v => max(0, min(1, v)), turn = a => Math.atan2(sin(a), cos(a));
const PAINT = { mat: 'paint' }, CLOTH = { mat: 'fabric' }, RUST = { mat: 'rust' }, CER = { mat: 'ceramic' }, WOOD = { mat: 'wood' };
// 조절하는 곳
export const SQUARE = {
  gap: 27,                    // 시계탑이 정문 시계보다 앞선 시간(분). 기록대 퍼즐의 답이기도 하다
  stop: 21 * 60 + 44,         // 폐허에서 멈춘 시각
  bell: [75, 110],            // 정상일 때 종이 울리는 간격(초)
  whisper: [38, 70],          // 물소리에 섞이는 속삭임 간격(초)
  people: 12, shy: 13,        // 정상일 때 멀리 보이는 방문객 수, 이보다 가까이 가면 자리를 뜬다(m)
  jet: [26, 1.9],             // 사건 B: 광장에 들어온 뒤 분수가 멎기까지(초), 멎어 있는 시간(초)
  warp: 11, mute: 5.5,        // 사건 C: 음악이 일그러지는 시간, 그 뒤의 정적(초)
  near: 9,                    // 사건 E: 그림자가 사라지는 거리(m)
};

// ── 물체 (OBJECTS의 중앙 광장 줄. objects.js의 MAKE에 더해진다) ──
export const PLAZA_MAKE = {
  // 분수 안, 떨어진 장식 위에 걸린 동전
  coin(o, k) { k.mk(L => L.rock(0, .1, 0, .2, .12, .16, 0xe2dac8, { ...CER, seg: 8 }).loft([[.12, .02, .1], [.3, .14, .2], [.5, .02, .22]], [.07, .06, .02], 0xcf929e, { ...CER, seg: 7 })); k.item(o.item, 'took', [0, .215, 0], k.root, { yaw: .4 }); },
  // 벽에 붙은 찢어진 행사 포스터. 떼어 낸 자리에는 빛바랜 자국이 남는다
  wallposter(o, k) { k.mk(L => L.box(0, -.7, 0, .98, 1.38, .012, 0x8a8478, { mat: 'plaster' })); const p = plate(gateArt({ art: 'event', k: 1 }, true), .92, 1.29, { clear: true }); p.position.set(0, 0, .02); k.root.add(p); p.visible = !k.s.took; const e = k.spot(o.id, [0, 0, .06], .6, { reach: 3, name: '찢어진 행사 포스터', verb: '획득하기', on: () => !k.s.took, act: () => { k.set('took', 1); p.visible = false; k.g.give(o.item, e); } }); },
  // 관리실 열쇠판의 다섯 번째 고리
  hookkey(o, k) { const p = k.item(o.item, 'took', [.045, 0, 0], k.root); p.rotation.set(0, 0, -PI / 2); },
  // 빈 선반에 홀로 남은 사진
  shelfphoto(o, k) { const p = k.item(o.item, 'took', [0, .06, 0], k.root); p.rotation.set(1.15, 0, 0, 'YXZ'); },
};

// ── 분수의 물: 점으로 된 물방울과 넘쳐흐르는 물막 ──
const JETS = 1500;
function spray(flow) {
  const org = [], vel = [], par = [], push = (x, y, z, vx, vy, vz, T, s) => { org.push(x, y, z); vel.push(vx, vy, vz); par.push(Math.random(), T, s); }, G = 7;
  for (let i = 0; i < JETS; i++) { const u = i / JETS, j = () => rnd(-.12, .12); if (u < .22) { const a = (i % 8) / 8 * TAU, v = rnd(3.2, 3.6); push(cos(a) * .55, 6.45, sin(a) * .55, cos(a) * .55 + j(), v, sin(a) * .55 + j(), v * 2 / G * 1.02, .07); } // 꼭대기 물관
    else if (u < .62) { const a = (i % 12) / 12 * TAU + PI / 12, v = rnd(4.7, 5); push(cos(a) * 6.75, 1.15, sin(a) * 6.75, -cos(a) * 1.75 + j(), v, -sin(a) * 1.75 + j(), (v + Math.sqrt(v * v + 2 * G * .2)) / G, .085); } // 가장자리에서 안쪽으로 휘는 물줄기
    else { const lo = u < .8, a = rnd(0, TAU), r = lo ? 1.75 : 3.18, h = lo ? 1.75 : 3.45; push(cos(a) * r, lo ? 6.1 : 4.36, sin(a) * r, cos(a) * .55 + j(), rnd(0, .5), sin(a) * .55 + j(), Math.sqrt(2 * h / G), .06); } } // 두 그릇에서 떨어지는 물
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(org, 3)); g.setAttribute('vel', new THREE.Float32BufferAttribute(vel, 3)); g.setAttribute('par', new THREE.Float32BufferAttribute(par, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...flow }, vertexShader: `attribute vec3 vel,par; uniform float uTime,uFlow,uPx; varying float a; void main(){ float k=mix(.45,1.,uFlow), t=fract(uTime/(par.y*k)+par.x)*par.y*k; vec3 v=vel; v.y*=k; vec3 p=position+v*t; p.y-=3.5*t*t; a=smoothstep(0.,.25,uFlow)*step(par.x*.8,uFlow)*(1.-.35*t/par.y); vec4 q=modelViewMatrix*vec4(p,1.); gl_PointSize=min(26.,par.z*uPx/-q.z*(1.+.5*t)); gl_Position=projectionMatrix*q; }`,
    fragmentShader: `varying float a; uniform float uDay; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.) discard; gl_FragColor=vec4(mix(vec3(.16,.19,.22),vec3(.86,.94,1.),uDay),a*(1.-d*d)*mix(.5,.62,uDay));
#include <colorspace_fragment>
}` })); m.frustumCulled = false; m.renderOrder = 3; return m;
}
// 그릇 가장자리에서 떨어지는 물막 [위 반지름, 위 높이, 아래 반지름, 아래 높이]
function sheets(flow) {
  const P0 = [], U = [], I = [], n = 48; for (const [r0, y0, r1, y1] of [[1.74, 6.14, 2.2, 4.4], [3.17, 4.4, 3.85, 1.5]]) for (let i = 0; i <= n; i++) for (let j = 0; j <= 5; j++) { const t = j / 5, r = r0 + (r1 - r0) * Math.sqrt(t), y = y0 + (y1 - y0) * t * t, a = i / n * TAU; if (i < n && j < 5) { const q = P0.length / 3; I.push(q, q + 6, q + 1, q + 1, q + 6, q + 7); } P0.push(cos(a) * r, y, sin(a) * r); U.push(i / n * r0 * 9, t); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...flow }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform float uTime,uFlow,uDay; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    void main(){ float s=n(vec2(u.x,u.y*2.2-uTime*3.4))*.6+n(vec2(u.x*3.1,u.y*4.-uTime*5.))*.4, a=smoothstep(.42,.86,s+.16*(1.-u.y))*step(u.y,uFlow*1.15); gl_FragColor=vec4(mix(vec3(.18,.22,.25),vec3(.82,.92,1.),uDay),a*.5*smoothstep(0.,.3,uFlow));
#include <colorspace_fragment>
}` })); m.renderOrder = 3; return m;
}
// 수면과, 둘레 바닥에 일렁이는 물빛
function ripples(flow) {
  const mk = (r0, r1, y, floor) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: floor ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...flow }, vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 p; uniform float uTime,uFlow,uDay; void main(){ vec2 q=p*${floor ? '1.5' : '1.9'}; float t=uTime*.9,c=0.; for(int i=0;i<4;i++){ float k=float(i); q+=vec2(cos(t-q.y+k*1.7),sin(t*.8+q.x-k)); c+=1./length(vec2(sin(q.x+t)+.02,cos(q.y+t)+.02)); } c=pow(clamp(c*.09,0.,1.6),${floor ? '2.6' : '1.6'}); float r=length(p); ${floor ? 'float a=c*.34*smoothstep(13.6,8.4,r)*smoothstep(7.6,8.,r)*uFlow*uDay; gl_FragColor=vec4(vec3(.5,.82,1.)*a,1.);' : 'gl_FragColor=vec4(mix(vec3(.1,.33,.52),vec3(.75,.95,1.),clamp(c*.75,0.,1.)),(.72+.2*c)*uDay);'}
#include <colorspace_fragment>
}` })); m.rotation.x = -PI / 2; m.position.y = y; m.renderOrder = floor ? 1 : 2; return m; }; return [mk(3.9, 7, .93, false), mk(7.6, 13.6, .345, true)];
}
// 진열창 유리 한 벌. 정상은 맑고, 폐허는 금이 가고 빗물과 먼지가 흐른다
function glazing(g) {
  const Q = [], U = [], K = [], I = []; for (const p of PANES) { const c = cos(p.yaw), n = sin(p.yaw), q = Q.length / 3; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { Q.push(p.x + c * u * p.w / 2, p.y + v * p.h / 2, p.z - n * u * p.w / 2); U.push((u + 1) / 2 * p.w, (v + 1) / 2 * p.h); K.push(p.k); } I.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); b.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); b.setIndex(I); b.computeBoundingSphere();
  const u = { uTime: { value: 0 }, uOld: { value: 1 }, uLight: { value: .1 } }, m = new THREE.Mesh(b, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: u, vertexShader: 'attribute float k; varying vec2 u; varying float w; varying vec3 e; void main(){ u=uv; w=k; vec4 p=modelViewMatrix*vec4(position,1.); e=p.xyz; gl_Position=projectionMatrix*p; }',
    fragmentShader: `varying vec2 u; varying float w; varying vec3 e; uniform float uTime,uOld,uLight; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
    void main(){ float a=.05+.1*smoothstep(.08,0.,abs(fract((u.x+u.y)*.32+w*.37)-.5)-.13); vec3 c=vec3(.8,.9,1.)*uLight*4.; if(uOld>.5){ float d=n(u*1.6+w)*.5+n(u*7.)*.3; a=.12+d*.3; c=vec3(.42,.4,.34)*uLight; float x=floor(u.x*13.), r=h(vec2(x,w)), t=fract(uTime*(.05+r*.09)+r); float run=smoothstep(.028,0.,abs(fract(u.x*13.)-.5-.2*sin(u.y*5.+r*9.))/13.)*step(.55,r)*smoothstep(t*3.,t*3.+.02,3.-u.y)*.5; a=max(a-run*.35,.04); c+=run*uLight*2.2;
      if(h(vec2(w,3.))>.45){ vec2 o=vec2(.6+h(vec2(w,1.))*1.4,.5+h(vec2(w,2.))*1.2), q=u-o; float L=length(q), A=atan(q.y,q.x)+.25*sin(L*7.+w); float s=abs(fract(A*1.6)-.5)/1.6*L; float cr=smoothstep(.013,.004,abs(s-.16*L)*step(L,1.7+h(vec2(floor(A*1.6),w))))*step(.05,L); cr=max(cr,smoothstep(.012,.003,abs(L-.24-.05*sin(A*5.)))); a=max(a,cr*.8); c=mix(c,vec3(.75,.82,.88)*uLight*3.,cr); if(L<.16+.05*sin(A*5.)) { a=0.; } } }
      gl_FragColor=vec4(c,a);
#include <colorspace_fragment>
}` })); m.renderOrder = 2; g.scene.add(m); g.cull(m, 40, 4, 120, 70); return { m, u };
}
// 바닥에 드리운 거대한 토끼 그림자
function shade() { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const q = c.getContext('2d'); q.filter = 'blur(7px)'; q.fillStyle = '#000'; q.beginPath(); q.ellipse(128, 250, 44, 50, 0, 0, 7); q.ellipse(104, 150, 15, 66, -.12, 0, 7); q.ellipse(156, 158, 15, 60, .2, 0, 7); q.fill(); q.beginPath(); q.moveTo(94, 285); q.quadraticCurveTo(66, 380, 84, 500); q.lineTo(118, 500); q.lineTo(128, 430); q.lineTo(140, 500); q.lineTo(174, 500); q.quadraticCurveTo(190, 380, 162, 285); q.fill(); q.lineWidth = 17; q.lineCap = 'round'; q.beginPath(); q.moveTo(90, 320); q.lineTo(52, 430); q.moveTo(166, 320); q.lineTo(206, 430); q.stroke(); const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(13, 26), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: true })); m.rotation.order = 'YXZ'; m.rotation.x = -PI / 2; m.visible = false; m.renderOrder = 1; return m; }

export class Plaza {
  constructor(g) {
    this.g = g; const s = this.s = g.state.plaza ??= { v: 0 }; this.time = 0; this.fresh = g.story ? g.act === 'gala' : g.veil.on; this.flow = this.fresh ? 1 : 0; this.here = 0; this.away = 0; this.gone = false; this.force = null; this.spin = 0; this.ang = s.ang ?? .4; this.bellIn = rnd(20, 34); this.whisperIn = rnd(14, 24); this.brokenIn = 9; this.coffeeIn = 6; this.blink = 1; this.dark = 0;
    const mk = (fn, o) => shape(g.mats, (L, q) => { q.neat = true; fn(L, q); }, o), put = (root, x, y, z, range) => { root.position.set(x, y, z); g.scene.add(root); g.cull(root, x, y, z, range); return root; };
    // 분수
    const u = this.u = { uTime: { value: 0 }, uFlow: { value: this.flow }, uDay: { value: 1 }, uPx: { value: 500 } }; const w = this.water = new THREE.Group(); this.pool = ripples(u); w.add(spray(u), sheets(u), ...this.pool); put(w, FT.x, YP, FT.z, 120);
    // 꼭대기: 별을 받든 토끼. 보고 있지 않을 때만 몸을 돌린다
    const top = this.top = new THREE.Group(), R = figure.rabbit, head = new THREE.Group(); head.position.y = R.head; top.add(mk(R.body)); head.add(mk(R.top)); top.add(head); for (const e of [-1, 1]) { const a = new THREE.Group(); a.position.set(e * .3, R.arm[1], 0); a.add(mk(L => L.loft([[0, 0, 0], [e * .3, .3, 0], [e * .26, .8, 0], [e * .16, 1.42, 0]], [.11, .1, .09, .08], 0xcfc0a8, { ...PAINT, seg: 10 }).ball(e * .14, 1.52, 0, .12, 0xdccdb4, { ...PAINT, seg: 12 }))); top.add(a); }
    this.star = new THREE.Group(); this.star.position.y = 3.5; this.star.add(mk(L => { star3(L, 0, 0, 0, .95, .32, 0xb08a3c, PAINT); L.torus(0, 0, 0, 1.12, .045, 0xb08a3c, { axis: 'z', ...PAINT, seg: 36, ring: 6 }).only('bloom', () => star3(L, 0, 0, 0, .8, .36, 0xffe08a, { glow: true })); })); top.add(this.star); top.scale.setScalar(1.35); put(top, FT.x, YP + FT.top, FT.z, 190); this.yaw = s.yaw ?? 0;
    // 시계탑: 네 면의 바늘과 종
    this.hands = [0, PI / 2, PI, -PI / 2].map(yaw => { const root = new THREE.Group(); root.rotation.y = yaw; const h = (len, wd, z) => { const p = new THREE.Group(); p.position.z = z; p.add(mk(L => L.beam([0, -len * .18, 0], [0, len * .8, 0], wd, 0x1a2244, { ...PAINT, w: .04 }).poly([[-wd * 1.5, len * .7, .025], [wd * 1.5, len * .7, .025], [0, len, .025]], 0x1a2244, PAINT), { shadow: false })); root.add(p); return p; }; const a = h(TW.r * .55, .15, .08), b = h(TW.r * .84, .1, .13); root.add(mk(L => L.limb([0, 0, 0], [0, 0, .2], .13, .13, 0xb08a3c, { ...PAINT, seg: 12 }), { shadow: false })); put(root, TW.x + sin(yaw) * TW.out, YP + TW.dial, TW.z + cos(yaw) * TW.out, 170); return [a, b]; });
    this.bell = put(new THREE.Group(), TW.x, YP + 25.2, TW.z, 150); this.bell.add(mk(L => L.lathe(0, -1.75, 0, [[.86, 0], [.8, .1], [.6, .5], [.52, 1], [.36, 1.3], [0, 1.38]], 0xb08a3c, { ...PAINT, seg: 22 }).limb([0, -.4, 0], [0, .3, 0], .05, .05, 0x3a3d46, PAINT).limb([0, -1.2, 0], [0, -1.95, 0], .03, .03, 0x3a3d46, PAINT).ball(0, -2, 0, .13, 0x3a3d46, PAINT)));
    // 꼬마 회전목마. 폐허의 말 몇 마리는 부서졌다
    const rot = this.ride = put(new THREE.Group(), RD.x, YP + .3, RD.z, 100); rot.add(mk((L, q) => this.carousel(L, q))); rot.rotation.y = this.ang; const G = this.gate = g.world.add({ type: 'cyl', id: 'play', x: RD.x, z: RD.z, r: RD.r + .1, y0: YP, y1: YP + 1.4 }); G.enabled = this.fresh; this.steeds = Array.from({ length: RD.seats }, () => g.world.add({ type: 'cyl', id: 'play', x: 0, z: 0, r: .42, y0: YP, y1: YP + 1.9 })); this.seat();
    this.doll = new THREE.Group(); this.doll.position.set(sin(1.5 * TAU / 8 * 2) * RD.seat, .62, cos(1.5 * TAU / 8 * 2) * RD.seat); this.doll.rotation.y = 1.5 * TAU / 4; this.doll.add(mk(L => mini(L, 'rabbit', 0, 0, 0, .74, 0, { seg: 11 }))); this.doll.visible = !!s.doll && !this.fresh; rot.add(this.doll);
    this.glass = glazing(g); this.shadow = shade(); g.scene.add(this.shadow);
    // 폐허에서도 켜져 있던 등
    this.bulbs = new THREE.Group(); this.bulbs.add(shape(g.mats, L => L.only('ruin', () => { for (const [x, y, z, k] of LAMPS) if (k === 1) L.ball(x, y, z, .23, 0xe8b070, { glow: true, seg: 10 }); }))); g.scene.add(this.bulbs); g.cull(this.bulbs, 0, 5, 118, 130);
    this.fridge = put(shape(g.mats, L => L.only('ruin', () => L.box(1.5, 0, 0, 4.2, .05, .05, 0xc8e0f0, { glow: true }))), 32, YP + 2.02, 149.98, 30); this.fcull = g.culls.at(-1);
    this.facade(); if (!g.story) return; this.sounds(); this.spots(); this.visitors();
  }
  carousel(L, q) {
    const G = 0xb08a3c, col = [0xe2dac8, 0xcf929e, 0x7aa2c2, 0xd8c8a0], n = 16; L.lathe(0, 0, 0, [[RD.r, 0], [RD.r, .06], [0, .06]], 0x9a7a5c, { mat: 'deck', seg: 40 }).lathe(0, .06, 0, [[1.25, 0], [1.25, .4], [1.05, .5], [1.05, 3.1], [1.3, 3.3], [2.2, 3.9]], 0xcf929e, { mat: 'siding', seg: 10 }); for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * TAU, y = [sin(a) * 1.02, cos(a) * 1.02]; L.box(y[0], .75, y[1], .5, 1.9, .05, 0x9cb0c0, { mat: 'glass', rot: a }).box(y[0], 2.7, y[1], .56, .1, .08, G, { ...PAINT, rot: a }); }
    for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, g = []; for (const [t, sag] of [[0, 0], [.3, .2], [.65, .22], [1, 0]]) for (const e of [b, a]) { const r = RD.r + .3 - t * (RD.r - .4); g.push([sin(e) * r, 4 + t * 2 - sag, cos(e) * r]); } L.grid(g.map((_, k) => g[k ^ 1]), 2, i % 2 ? 0xcf929e : 0xe2dac8, CLOTH); const R0 = RD.r + .3, u = [sin(a) * R0, cos(a) * R0], v = [sin(b) * R0, cos(b) * R0], m = [(u[0] + v[0]) / 2, (u[1] + v[1]) / 2]; L.poly([[u[0], 4, u[1]], [u[0], 3.55, u[1]], [m[0], 3.3, m[1]], [v[0], 3.55, v[1]], [v[0], 4, v[1]]], i % 2 ? 0x7aa2c2 : 0xe2dac8, CLOTH).poly([[v[0], 4, v[1]], [v[0], 3.55, v[1]], [m[0], 3.3, m[1]], [u[0], 3.55, u[1]], [u[0], 4, u[1]]], i % 2 ? 0x7aa2c2 : 0xe2dac8, CLOTH); L.beam([u[0], 4, u[1]], [v[0], 4, v[1]], .1, G, PAINT); L.only('bloom', () => { for (const k of [.25, .75]) L.ball(u[0] + (v[0] - u[0]) * k, 3.98, u[1] + (v[1] - u[1]) * k, .075, k > .5 ? 0xffb4c8 : 0xffe3a4, { glow: true, seg: 6 }); }); }
    L.lathe(0, 5.9, 0, [[.75, 0], [.8, .15], [.5, .4], [.2, .6], [.1, 1]], G, { ...PAINT, seg: 14 }); star3(L, 0, 7.3, 0, .5, .16, G, PAINT); L.only('bloom', () => { star3(L, 0, 7.3, 0, .4, .19, 0xffe08a, { glow: true }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.ball(sin(a) * 2.6, 3.95, cos(a) * 2.6, .13, 0xfff0c8, { glow: true, seg: 7 }); } });
    for (let i = 0; i < RD.seats; i++) { const a = i / RD.seats * TAU, x = sin(a) * RD.seat, z = cos(a) * RD.seat, yaw = a + PI / 2; if (i === 3 || i === 7) { const B = [x, z]; L.box(B[0], .06, B[1], 1.5, .4, .9, 0xb0607a, { ...PAINT, rot: yaw + PI / 2 }); const C = (u, y, v) => [x + cos(yaw) * u + sin(yaw) * v, y, z - sin(yaw) * u + cos(yaw) * v]; for (const e of [-1, 1]) { L.beam(C(e * .5, .46, .7), C(e * .5, .46, -.7), .1, G, PAINT).loft([C(e * .5, .5, -.75), C(e * .5, 1.2, -.85), C(e * .5, 1.3, -.6), C(e * .5, 1, -.5)], [.09, .08, .07, .03], G, { ...PAINT, seg: 7 }); } L.beam(C(-.5, .95, -.72), C(.5, .95, -.72), .9, 0x8a3a58, { ...CLOTH, w: .12 }); } else for (const ph of i % 3 === 1 ? ['bloom', 'ruin'] : [null]) { const go = () => { const h = (i % 2) * .16; if (ph !== 'ruin') return P.horse(q, x, .06 + h, z, yaw, col[i % 4]); L.limb([x, 0, z], [x, 3.95, z], .04, .04, G, RUST); const C = (u, y, v) => [x + cos(yaw) * u + sin(yaw) * v, y, z - sin(yaw) * u + cos(yaw) * v]; L.loft([C(0, 1, -.86), C(0, 1.24, -.6), C(0, 1.18, -.05), C(0, 1.26, .4), C(0, 1.5, .62)], [.06, .28, .28, .28, .15], col[i % 4], { ...CER, seg: 12 }); for (const [u, v, k] of [[-.16, .4, .5], [.16, -.55, .1], [-.16, -.55, .55]]) L.loft([C(u, 1.1, v), C(u, .7, v + .1), C(u, k, v + .05)], [.14, .08, .05], col[i % 4], { ...CER, seg: 8 }); if (i === 1) L.loft([C(.5, .16, .9), C(.7, .2, 1.15), C(.86, .14, 1.4)], [.12, .15, .06], col[i % 4], { ...CER, seg: 9 }); }; ph ? L.only(ph, go) : go(); } }
    for (const p of q.parts) if (p.shape === 'limb' && p.b[1] > 5) p.b = [p.b[0], 3.95, p.b[2]]; q.colliders.length = 0;   // 말의 봉은 천막 밑까지만
  }
  seat() { this.steeds.forEach((c, i) => { const a = i / RD.seats * TAU + this.ang; c.x = RD.x + sin(a) * RD.seat; c.z = RD.z + cos(a) * RD.seat; c.enabled = !this.fresh && abs(this.spin) < .01; }); }
  get near() { const p = this.g.player.body; return p.y > -4 && abs(p.x) < 62 && p.z > 86 && p.z < 153; }
  get rate() { return this.s.solved && this.g.time < (this.gush ?? 0); }
  // 폐허에서 달라지는 겉모습을 상태에 맞춘다
  facade() { const f = this.fresh; this.star.rotation.set(f ? 0 : .12, 0, f ? 0 : .42); this.star.position.x = f ? 0 : .14; for (const b of this.pool) b.visible = f; this.doll.visible = !!this.s.doll && !f; this.gate.enabled = f; this.seat(); this.g.nav?.clear(); }

  // ── 소리 ──
  sounds() {
    const L = (n, o) => this.g.loop(n, { bus: 'machine', solid: false, send: .4, ...o }), y = YP; this.l = { water: L('rain_near', { ref: 6.5, tone: 7000 }).at(FT.x, y + 2, FT.z), drip: L('drips', { ref: 3.6, send: .8 }).at(FT.x, y + 1, FT.z), ride: L('gala_ride', { ref: 4.6, bus: 'gala', tone: 6000 }).at(RD.x, y + 4, RD.z), stage: L('gala_wheel', { ref: 5, tone: 1500, bus: 'machine', send: .8, solid: true }).at(STAGE.x + 3, y + 2, STAGE.z + 3), hiss: L('radio', { ref: 3.6, tone: 2600 }).at(STAGE.x + 3, y + 2, STAGE.z + 3), gears: L('gears', { ref: 3.4, solid: true, send: .9 }).at(TW.x, y + 5, TW.z), coffee: L('motor', { ref: 1.6, solid: true, tone: 3000 }).at(52.7, y + 1.4, 136.2), fridge: L('fan', { ref: 1.6, solid: true, tone: 1800 }).at(33.2, y + 1, 150), ghost: L('gala_plaza', { ref: 12, tone: 1000, send: 1, bus: 'gala' }).at(0, 9, FT.z) }; this.l.ride.speed(1.18); this.l.ghost.speed(.7);
  }
  ring(n = 1, rate = .55, gain = .9) { for (let i = 0; i < n; i++) this.g.after(i * 2.1, () => { this.g.shot('chime', { x: TW.x, y: YP + 24, z: TW.z, cut: 0, gain, ref: 15, rate, solid: false, send: 1, bus: this.fresh ? 'gala' : 'machine' }); this.swing = 1; }); }

  // ── 조사하는 곳 ──
  spots() {
    const g = this.g, me = this, s = this.s, K = (id, x, z, yaw = 0, y) => new Kit(g, { id, at: [x, z], yaw, ...(y ? { y } : {}) });
    const look = (id, x, z, h, r, name, text, o = {}) => { const k = K(id, x, z, 0, o.y); return k.spot(id, [0, h, 0], r, { gala: 2, reach: 3, name, verb: '조사하기', act: () => { const t = text(g.act === 'gala', k); if (t) g.say(t, 5); }, ...o }); };
    // 분수: 손을 담가 볼 수 있다
    for (const [i, [x, z]] of [[-5.3, 121.3], [5.3, 121.3], [5.3, 110.7], [-5.3, 110.7]].entries()) look('pz_ft' + i, x, z, .55, .9, '중앙 분수', f => { s.ft = (s.ft ?? 0) + 1; if (f) { g.shot('drop', { x, y: YP + 1, z, gain: .5, ref: 2, solid: false }); return ['물이 미지근하다. 바닥에 동전이 반짝인다. 전부 뒷면이다.', '물에 비친 광장에는 사람이 가득하다. 고개를 들면 아무도 없다.', '물에 비친 내 뒤로 귀가 긴 그림자가 서 있다.'][min(s.ft, 3) - 1]; } return me.flow > .3 ? '물이 나온다. 전기도 물도 끊긴 지 오래인데.' : g.has('coin_fountain') || s.coin ? '검은 빗물뿐이다. 낙엽 사이로 내 얼굴이 비친다.' : '빗물이 고여 있다. 떨어진 장식 위에 무언가 반짝인다.'; }, { reach: 3.4 });
    look('pz_top', 0, 116, 8.4, 2, '분수 꼭대기의 토끼', f => f ? '별을 받쳐 든 래빗. 정문 쪽을 보고 있었던 것 같은데.' : s.v > 1 ? '아까와 보는 방향이 다르다. 받침에는 돌아간 자국이 없다.' : '받쳐 든 별이 기울어 있다. 얼굴은 비에 씻겨 깨끗하다.', { reach: 17, wide: 16 });
    // 시계탑
    look('pz_clock', -30, 98.6, 4.6, 1.6, '별빛 시계탑', f => { if (f) return `정문 시계보다 ${SQUARE.gap}분 빠르다. 어느 쪽이 맞는지 물어볼 직원이 없다.`; s.seen = 1; g.dirty(); return '아홉 시 사십사 분에 멈춰 있다. 정문 시계는 정전이 난 아홉 시 십칠 분에 섰는데.'; }, { reach: 5 });
    const d = K('pz_tdoor', TW.x - .67, 97.05), leaf = d.pivot(0, 0, 0); d.mk(L => { L.box(.67, .02, 0, 1.34, 2.36, .07, 0x4a5a78, WOOD); for (const q of [-1, 1]) { L.box(.67, .3, q * .04, .96, 1.6, .02, 0x3a4660, WOOD).ball(1.2, 1.05, q * .08, .036, 0xb08a3c, { ...PAINT, seg: 9 }); for (const y of [.5, 1.7]) L.box(.5, y, q * .045, .9, .07, .02, 0xb08a3c, PAINT); } }, leaf); const dc = g.world.add({ type: 'box', id: 'play', x: TW.x, z: 97.05, hw: .7, hd: .06, rot: 0, y0: YP, y1: YP + 2.4 }); let t = d.s.open ? 1 : 0; const dp = () => { leaf.rotation.y = -t * 1.65; dc.enabled = t < .5; }; dp();
    this.doorTick = q => { const v = d.s.open ? 1 : 0; if (t !== v) { t = v ? min(1, t + q * 1.2) : max(0, t - q * 1.2); dp(); if (t === v) g.nav.clear(); } };
    d.spot('pz_tdoor', [.95, 1.1, .05], .5, { gala: 2, reach: 2.8, name: '시계탑 문', get verb() { return d.s.free ? d.s.open ? '닫기' : '열기' : g.has('key_tower') ? '관리 열쇠로 열기' : '열기'; }, act: () => { if (g.act === 'gala') { d.sound('lock', { cut: 0, gain: .4 }); return g.say('잠겨 있다. 안에서 톱니 돌아가는 소리가 규칙적으로 들린다.', 4); } if (!d.s.free) { if (!g.has('key_tower')) { d.sound('lock', { cut: 0, gain: .5 }); return g.say('잠겨 있다. 문 안쪽에서 기계 소리가 한 번씩 난다. 광장 관리실에 열쇠가 있을지도 모른다.', 5); } d.set('free', 1); d.sound('lock', { cut: 1, gain: .8 }); g.after(.8, () => { d.set('open', 1); d.sound('door_open', { from: [2], gain: .6, rate: .75 }); }); return g.noise(12); } d.set('open', d.s.open ? 0 : 1); d.sound(d.s.open ? 'door_open' : 'door_shut', { from: [0], gain: .5 }); g.noise(9); } });
    // 시차 기록대: 십의 자리와 일의 자리 바퀴, 확인 손잡이
    const b = K('pz_dial', -32.55, 94.4, PI / 2); b.block(1.3, 1.5, .5); b.mk(L => { L.box(0, 0, 0, 1.3, .95, .5, 0x5a4636, WOOD).box(0, .95, -.12, 1.3, .62, .26, 0x4a3a2e, WOOD).box(0, .95, .1, 1.36, .05, .4, 0xb08a3c, PAINT).box(0, 1.5, .02, .9, .14, .03, 0xc8bca0, CLOTH); for (const e of [-1, 1]) L.box(e * .22, 1.05, .015, .34, .4, .03, 0x14161a, PAINT); }); this.wheels = [-.22, .22].map((x, i) => { const p = b.pivot(x, 1.25, .02); b.mk(L => L.limb([-.13, 0, 0], [.13, 0, 0], .15, .15, 0xb08a3c, { ...PAINT, seg: 20 }), p); const c = document.createElement('canvas'); c.width = c.height = 128; const m = plate(c, .24, .24, { lit: .12 }); m.position.set(x, 1.25, .185); b.root.add(m); return { p, c, m, i }; }); const lever = b.pivot(.52, 1.02, .16); b.mk(L => L.limb([0, 0, 0], [0, .34, .06], .02, .02, 0x3a3d46, PAINT).ball(0, .37, .065, .05, 0xa84450, { ...PAINT, seg: 10 }), lever); const N = () => b.s.n ?? [0, 0], face = () => this.wheels.forEach(w => { const q = w.c.getContext('2d'); q.fillStyle = '#d8ccb0'; q.fillRect(0, 0, 128, 128); q.fillStyle = '#2a1c14'; q.font = '700 100px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(N()[w.i], 64, 70); w.m.userData.tex.needsUpdate = true; }); face(); this.lever = 0; this.leverTick = q => { if (this.lever > 0) { this.lever -= q; lever.rotation.x = sin(clamp(this.lever) * PI) * .9; } };
    const cold = () => { if (g.flag('powered') || b.s.done) return false; b.sound('lock', { cut: 0, gain: .4 }); g.say('바퀴가 굳어 있다. 공원에 전기가 돌아와야 움직일 것 같다.', 4); return true; };
    this.wheels.forEach((w, i) => b.spot('pz_w' + i, [i ? .22 : -.22, 1.25, .2], .17, { reach: 2.2, name: i ? '일의 자리' : '십의 자리', verb: '돌리기', on: () => !b.s.done, act: () => { if (cold()) return; const n = [...N()]; n[i] = (n[i] + 1) % (i ? 10 : 6); b.set('n', n); w.p.rotation.x += TAU / 10; b.sound('ratchet', { from: [i], gain: .35, rate: 1.6 }); face(); } })); b.spot('pz_lever', [.52, 1.34, .24], .17, { reach: 2.2, name: '기록 손잡이', verb: '당기기', on: () => !b.s.done, act: () => { if (cold()) return; this.lever = 1; const n = N(); b.sound('lock', { cut: 2, gain: .7, rate: .8 }); g.noise(10); if (n[0] * 10 + n[1] !== SQUARE.gap) return g.after(.7, () => { b.sound('clang', { cut: 0, gain: .25, rate: .7 }); g.say('추가 덜컥 걸렸다가 제자리로 돌아온다. 숫자가 맞지 않는다.', 4); }); b.set('done', 1); this.solve(); } });
    b.spot('pz_dial', [-.1, 1.56, .06], .22, { reach: 2.4, name: '시차 기록대', verb: '읽기', act: () => { if (b.s.done) return g.read('tower_log'); g.say('“정문 시계가 선 때부터 이 시계가 선 때까지, 몇 분인가.” 숫자 바퀴 두 개와 손잡이가 달려 있다.', 6); } });
    look('pz_gears', -31, 92.4, 1.3, .9, '시계 장치', () => g.flag('powered') ? '톱니 사이에 노란 천 조각이 끼어 있다. 비옷에서 찢어진 것 같다.' : '멈춘 톱니가 가끔 한 칸씩 움찔거린다. 안쪽에서 붙잡고 있는 것처럼.', { gala: 0 });
    // 꼬마 회전목마
    const r = K('pz_ride', -37, 112.2, PI / 2); this.box = r; r.block(.5, 1.2, .4); r.mk((L, q) => { q.neat = true; L.lathe(0, 0, 0, [[.26, 0], [.26, .06], [.12, .14], [.1, .7]], 0xb08a3c, { ...PAINT, seg: 14 }).box(0, .7, 0, .42, .48, .3, 0xa84450, PAINT).box(0, .98, .155, .14, .025, .01, 0x14161a, PAINT).box(0, .76, .155, .16, .1, .01, 0x14161a, PAINT); star3(L, 0, 1.32, 0, .14, .05, 0xb08a3c, PAINT); }); r.spot('pz_ride', [0, 1, .1], .45, { gala: 2, reach: 2.8, name: '별똥별 회전목마', get verb() { return g.act !== 'gala' && g.has('coin_fountain') ? '별 동전 넣기' : '조사하기'; }, act: () => { if (g.act === 'gala') return g.say('“지금은 만원입니다.” 말은 모두 비어 있는데, 하나같이 등받이가 눌려 있다.', 4.5); if (this.turning) return; if (!g.has('coin_fountain')) return g.say(s.turned ? '동전 넣는 곳이 안쪽에서 막혔다.' : '“별 동전 1개로 한 바퀴.” 동전 넣는 곳에서 찬 바람이 샌다.', 4.5); const p = g.player.body; if (hypot(p.x - RD.x, p.z - RD.z) < RD.r + .3) return; g.spend('coin_fountain'); s.coin = s.turned = 1; g.dirty(); r.sound('drop', { gain: .6 }); r.sound('tine', { cut: 1, gain: .4, rate: 1.4, delay: .3 }); this.gate.enabled = true; for (const c of this.steeds) c.enabled = false; this.turning = { t: 0 }; g.noise(24, { x: RD.x, y: YP, z: RD.z }); } });
    const D = K('pz_doll', RD.x, RD.z, 0, .4), e = D.spot('pz_doll', [0, 1, 0], .5, { reach: 3.4, name: '낯선 인형', verb: '조사하기', on: () => this.doll.visible && !this.turning, act: () => { s.held = 1; g.dirty(); g.shot('squeak', { ...g.ear(), from: [6], gain: .25, rate: .8 }); g.say('아까는 없던 래빗 인형이다. 젖은 광장 한가운데 있는데 바싹 말라 있다. 목 뒤의 이름표에 내 휴대폰 번호가 적혀 있다.', 6); } }); e.follow = this.doll; e.shift = [0, .4, 0];
    // 무대, 카페, 편의점, 상점, 관리실
    look('pz_mic', -51.8, 134.2, 2.2, .5, '무대 마이크', f => { if (f) return '마이크가 켜져 있다. 숨소리가 광장 전체에 퍼진다. 내 숨과 박자가 다르다.'; if (g.flag('powered')) { g.shot('voices', { x: STAGE.x + 3, y: 5, z: STAGE.z, gain: .25, rate: .55, length: 2.4, tone: 1300, ref: 6 }); return '“…하나, 둘. 마이크 시험 중.” 내가 말하지 않은 말이 먼저 나왔다.'; } return '전원이 없다. 그래도 가까이 대면 아이들 박수 소리가 들린다.'; });
    look('pz_coffee', 52.7, 136.1, 1.35, .4, '커피 기계', f => f ? '김이 오르는데 잔은 모두 차갑다.' : '전원 줄이 잘려 있다. 그런데도 조금 전까지 소리가 났다.'); look('pz_cakes', 52.6, 132.8, 1.4, .8, '디저트 진열장', f => f ? '케이크마다 초가 한 개씩 꽂혀 있다. 초를 끈 자국이 있다.' : '접시 하나만 남았다. 곰팡이 위에 작은 이빨 자국이 나 있다.');
    look('pz_receipt', 51.95, 118.45, 1.15, .4, '낡은 영수증', f => f ? '방금 뽑은 영수증이다. “래빗 인형 1개, 0원.”' : '1997년 10월 25일 21시 31분. 래빗 인형 열두 개를 한 사람이 사 갔다. 받은 돈 칸은 비어 있다.'); look('pz_rabbits', 27.07, 89.9, 1.6, .9, '래빗 진열대', f => f ? '래빗 인형이 줄지어 있다. 맨 끝 하나만 이쪽을 보고 있다.' : g.has('photo_mascot') ? '래빗 인형만 하나도 없다. 먼지에 남은 발자국이 선반 아래로 내려간다.' : '다른 인형은 그대로인데 래빗만 모두 사라졌다. 빈 선반에 사진이 한 장 기대어 있다.', { reach: 3.4 });
    look('pz_fridge', 33.2, 149.9, 1.3, 1, '냉장고', f => f ? '우유의 유통 기한이 모두 10월 25일이다.' : '플러그가 빠져 있다. 불은 안쪽에서 깜빡인다. 유리에 안에서 짚은 손자국이 있다.'); look('pz_mirror', 26.1, 99.2, 3.2, .8, '기둥 위의 뭉치', f => f ? '손을 흔드는 자세다.' : '비에 젖지 않은 것은 이 머리 하나뿐이다.', { reach: 4 });
    const pa = K('pz_pa', -37.4, 149.4, PI); pa.spot('pz_pa', [-.3, 1.05, 0], .6, { gala: 2, reach: 2.8, name: '광장 방송 장비', get verb() { return g.act !== 'gala' && g.has('tape_pa') ? '테이프 틀기' : '조사하기'; }, act: () => { if (g.act === 'gala') return g.say('다음 방송 원고가 놓여 있다. “노란 비옷을 입은…” 날짜 칸은 비어 있다.', 4.5); if (!g.has('tape_pa')) return g.say('재생기 덮개가 열려 있다. 안내 방송 테이프가 옆에 놓여 있다.', 4); if (!g.flag('powered')) return g.say('전기가 들어오지 않는다. 테이프는 손에 든 재생기로 들을 수밖에 없다.', 4.5); this.ring(1, .4, .5); g.after(2, () => g.tape('tape_pa', { at: { ...pa.at(0, 1, .3) }, low: true })); if (!s.aired) { s.aired = 1; g.dirty(); } } });
  }
  // 27분을 맞추면: 기록이 열리고, 바늘이 되감기고, 분수가 잠깐 살아난다
  solve() {
    const g = this.g, s = this.s; s.solved = 1; g.dirty(); this.rewind = { t: 0 }; for (let i = 0; i < 7; i++) g.shot('ratchet', { x: TW.x, y: YP + 6, z: TW.z, from: [i % 4], gain: .6, rate: .7, ref: 5, delay: .8 + i * .5 }); g.say('이십칠 분. 머리 위에서 바늘이 거꾸로 돌기 시작했다.', 4); g.after(4.6, () => this.ring(1, .5, 1)); g.after(6.2, () => { g.read('tower_log'); }); this.gushOn = 1; g.sound.director.hushLeft = 4;
  }

  // ── 사건 A: 멀리 보이는 방문객. 눈을 뗄 때마다 줄어든다 ──
  visitors() {
    if (!this.fresh) return; const g = this.g, col = [0x6a5a80, 0x47607c, 0x8a5a5a, 0x5c7050, 0xa8923c, 0x7a4a5c], PATH = [[-24, 100, 6, 1], [26, 104, 5, 2], [36, 126, 4, 0], [-36, 124, 6, 1], [-47, 132, 0, 0], [-46, 137, 0, 0], [12, 96, 7, 1], [-10, 94, 5, 1], [44, 107, 5, 2], [-52, 104, 4, 2], [30, 130, 5, 1], [13, 103.5, 4, 1]]; const n = this.s.crowd ?? SQUARE.people;
    this.folk = PATH.slice(0, n).map(([x, z, len, dir], i) => { const root = new THREE.Group(), kid = i % 4 === 2; const a = g.figure.child(col[i % 6], kid ? .95 : 1.36 + (i % 3) * .07); a.traverse(o => { o.castShadow = false; }); root.add(a); const yaw = dir * PI / 2; g.scene.add(root); return { root, x, z, len, yaw, u: rnd(0, 9), v: rnd(.5, .9), seen: 0, off: 0, out: false }; }); this.folk.forEach(f => f.root.position.set(f.x, YP, f.z));
  }
  crowd(dt) {
    const g = this.g, e = g.eye, inside = g.sound.space.building(e); if (!this.folk) return; let left = 0;
    for (const f of this.folk) {
      if (f.out) { f.root.visible = false; continue; } const p = f.root.position, d = hypot(p.x - e.x, p.z - e.z); f.root.visible = d < 95; if (!f.root.visible) { left++; continue; } const see = !inside && g.seen(p.x, YP + 1.2, p.z, .85);
      if (d < SQUARE.shy) { const a = Math.atan2(p.x - e.x, p.z - e.z); f.flee = 1; p.x += sin(a) * dt * 2.1; p.z += cos(a) * dt * 2.1; f.root.rotation.y = a; } else if (f.len && !f.flee) { f.u += dt * f.v; const q = f.u % (f.len * 2), back = q > f.len, k = back ? f.len * 2 - q : q; p.x = f.x + sin(f.yaw) * (k - f.len / 2); p.z = f.z + cos(f.yaw) * (k - f.len / 2); f.root.rotation.y = f.yaw + (back ? PI : 0); } else f.root.rotation.y = Math.atan2(FT.x - p.x, FT.z - p.z);
      p.y = YP + abs(sin(f.u * 5.2)) * (f.len ? .035 : 0); f.root.rotation.z = f.len ? sin(f.u * 5.2) * .025 : 0; if (see) { f.seen += dt; f.off = 0; } else f.off += dt;
      if (f.seen > .7 && f.off > .8 && (f.flee || Math.random() < dt * .3) || d < 5.5) { f.out = true; f.root.visible = false; this.s.crowd = (this.s.crowd ?? SQUARE.people) - 1; g.dirty(); if (!this.s.noticed && this.s.crowd <= SQUARE.people - 3 && !g.ui.blocking) { this.s.noticed = 1; g.say('사람이 줄었다. 걸어서 나가는 모습은 한 번도 보지 못했다.', 4.5); } } else left++;
    }
    const k = this.folk.length ? left / SQUARE.people : 0; if (!this.warp) g.sound.gala.people += ((this.near ? .25 + .75 * k : 1) - g.sound.gala.people) * min(1, dt * .5); // 사람이 줄면 웅성거림도 준다
  }

  // ── 매 순간 ──
  update(dt) {
    const g = this.g, p = g.player.body, e = g.eye, V = g.veil; this.time += dt; const f = g.story ? g.act === 'gala' : V.on; if (f !== this.fresh) { this.fresh = f; if (!f) this.fall(); this.facade(); }
    const far = hypot(e.x, e.z - 118), day = V.on ? V.fresh(FT.x, FT.z) : 0; this.u.uTime.value = this.time; this.glass.u.uTime.value = this.time; this.u.uPx.value = g.renderer.domElement.height * .9; this.u.uDay.value = day; this.glass.u.uOld.value = V.on && V.fresh(45, 118) > .5 ? 0 : 1; this.glass.u.uLight.value = V.on ? .22 : g.state.torch && far < 70 ? .22 : .07; for (const b of this.pool) b.visible = day > .02;
    const pour = this.force ?? (this.rate ? .85 : day); this.flow += (pour - this.flow) * min(1, dt * (pour < this.flow ? 2.6 : 1.7)); if (this.flow < .004) this.flow = 0; this.u.uFlow.value = this.flow; this.water.children[0].visible = this.water.children[1].visible = this.flow > .02;
    this.clock(dt); this.turnRide(dt, V.on ? V.fresh(RD.x, RD.z) : 0); if (far > 130) { if (this.l) for (const k in this.l) this.l[k].set(0); return; }
    const on = this.blink > 0; if ((this.blinkIn = (this.blinkIn ?? 0) - dt) < 0) { this.blink = on ? 0 : 1; this.blinkIn = on ? rnd(.05, .3) : Math.random() < .4 ? rnd(.04, .12) : rnd(.6, 3.4); } this.fridge.userData.off = !on; if (!on) this.fridge.visible = false;
    if (!g.story) return; this.doorTick(dt); this.leverTick(dt); if (this.gushOn && g.ui.mode !== 'read' && !this.rewind) { this.gushOn = 0; this.gush = g.time + 24; g.after(3, () => g.say('바깥에서 물소리가 난다.', 3.5)); } const near = this.near;
    if (near) { this.here += dt; this.away = 0; if (this.gone) { this.gone = false; this.back(); } } else { this.away += dt; if (this.here > 4 && (abs(p.x) > 78 || p.z > 168 || p.z < 72) && !this.gone) { this.gone = true; this.here = 0; } }
    this.statue(dt, near); this.mix(dt, near, day); this.shade(dt, near); this.lights(dt); if (this.fresh) this.galaTick(dt, near); else if (!g.opening) this.ruinTick(dt, near);
  }
  fall() { if (this.folk) for (const q of this.folk) { q.out = true; q.root.visible = false; } this.warp = null; this.force = null; const G = this.g.sound?.gala; if (G) { G.people = G.music = 1; } this.shadow.visible = false; this.here = 0; }
  // 폐허의 광장을 다시 찾았을 때
  back() { const g = this.g, s = this.s; if (this.fresh) return; s.v++; g.dirty(); if (s.v >= 1) { s.quiet = 1; if (!s.doll) { s.doll = 1; this.doll.visible = true; } } }

  // 꼭대기의 토끼는 보이지 않을 때에만 나를 향한다
  statue(dt, near) { const g = this.g, e = g.eye; if (near && (this.turnIn = (this.turnIn ?? 5) - dt) < 0 && !g.seen(FT.x, YP + 9, FT.z, .95)) { this.turnIn = rnd(14, 30); this.yaw = Math.atan2(e.x - FT.x, e.z - FT.z); this.s.yaw = this.yaw; } this.top.rotation.y = this.yaw; }
  // 시계. 정상: 정문 시계보다 27분 빠르다. 폐허: 21시 44분에서 바늘이 떨린다
  clock(dt) {
    const g = this.g; let m; if (this.fresh) m = GRAND.gala[0] + (g.grand?.time2 ?? 0) / 60 + SQUARE.gap; else { m = SQUARE.stop; if (this.rewind) { const r = this.rewind; r.t += dt; m -= SQUARE.gap * ease(clamp((r.t - .8) / 4)); if (r.t > 6.4) this.rewind = null; } else if (this.s.solved) m -= SQUARE.gap; const q = this.time % 11; if (q < 1.2) m += (Math.floor(q * 9) % 2) * .7; }
    for (const [h, n] of this.hands) { h.rotation.z = -(m / 720) * TAU; n.rotation.z = -(m % 60) / 60 * TAU; } if (this.swing > 0) { this.swing = max(0, this.swing - dt * .22); } this.bell.rotation.x = sin(this.time * 4) * .34 * (this.swing ?? 0);
  }
  turnRide(dt, day) {
    const g = this.g, T = this.turning; let goal = day * .42; if (T) { T.t += dt; goal = T.t < 13 ? .75 * ease(clamp(T.t / 3)) : 0; if (T.t > 13 && abs(this.spin) < .012) { this.turning = null; this.spin = 0; this.gate.enabled = false; this.s.doll = 1; this.s.ang = this.ang; this.seat(); this.doll.visible = true; g.nav?.clear(); g.after(.8, () => { g.shot('laugh', { x: RD.x, y: YP + 1.5, z: RD.z, cut: 2, gain: .16, rate: .8, ref: 4, tone: 1800 }); g.say('회전목마가 멈췄다. 빈자리에 인형이 앉아 있다.', 4.5); }); g.dirty(); } }
    this.spin += (goal - this.spin) * min(1, dt * .8); if (abs(this.spin) > .001) { this.ang += this.spin * dt; this.ride.rotation.y = this.ang; }
  }
  mix(dt, near, day) {
    const g = this.g, l = this.l, s = this.s, f = this.flow, d = this.dead ? 0 : 1; l.water.set(near || f > .1 ? .62 * f : 0, f < .4 ? .12 : .4); l.drip.set(near && day < .4 && f < .2 ? .5 * d : 0); l.fridge.set(near && day < .5 && this.blink ? .22 : 0, .06);
    const heard = !this.fresh && !g.opening && !s.quiet && near, T = this.turning; l.ride.set(T ? .7 * clamp(T.t / 1.5) * clamp(this.spin / .3) : day > .2 ? .5 * day * d * (this.warp ? 0 : 1) : heard ? .3 : 0, .6); l.ride.speed(T ? .55 + this.spin * .6 : day > .2 ? 1.18 : .74 + sin(this.time * .9) * .05, .3); // 처음 왔을 때에만 음악이 남아 있다
    if (!this.fresh && near) { if ((this.brokenIn -= dt) < 0) { const on = this.broken = !this.broken; this.brokenIn = on ? rnd(3, 7) : rnd(16, 34); l.stage.set(on && d ? .4 : 0, on ? .08 : .05); l.hiss.set(on && d ? .12 : 0, .1); if (on) l.stage.speed(rnd(.55, .8), .05); } else if (this.broken) l.stage.speed(.68 + sin(this.time * 2.3) * .14, .2); if ((this.coffeeIn -= dt) < 0) { const on = this.brew = !this.brew; this.coffeeIn = on ? rnd(1.6, 3.4) : rnd(12, 26); l.coffee.set(on ? .5 : 0, .15); if (on) l.coffee.speed(rnd(.8, 1.1)); } if ((this.gearIn = (this.gearIn ?? 4) - dt) < 0) { const on = this.grind = !this.grind; this.gearIn = on ? rnd(1.2, 4) : rnd(7, 19); l.gears.set(on && d ? .7 : 0, on ? .1 : .5); if (on) l.gears.speed(rnd(.5, .85)); if (!on) g.shot('ratchet', { x: TW.x, y: YP + 5, z: TW.z, from: [1], gain: .4, rate: .6, ref: 3.4, bus: 'machine' }); } } else { l.stage.set(0); l.hiss.set(0); l.coffee.set(0); l.gears.set(this.fresh && near ? .4 : 0); if (this.fresh) l.gears.speed(1); }
  }
  galaTick(dt, near) {
    const g = this.g, s = this.s, G = g.sound.gala; this.crowd(dt); if (g.mount) return; if ((this.bellIn -= dt) < 0) { this.bellIn = rnd(...SQUARE.bell); if (hypot(g.eye.x, g.eye.z - 118) < 110) this.ring(3, .62, .7); } if (!near) return;
    const df = hypot(g.eye.x - FT.x, g.eye.z - FT.z); if (df < 17 && (this.whisperIn -= dt) < 0) { this.whisperIn = rnd(...SQUARE.whisper); g.shot('whisper', { x: FT.x + rnd(-4, 4), y: YP + 1.5, z: FT.z + rnd(-4, 4), gain: .15, ref: 4, rate: .9, length: 2.2, fadeIn: .5, fadeOut: .8, solid: false }); if (!s.whisper) { s.whisper = 1; g.after(1.4, () => g.say('물소리 사이로 누가 숫자를 세고 있다.', 3.5)); } }
    // B: 모든 물줄기가 한꺼번에 멎었다가 돌아온다
    if (!s.jet && this.here > SQUARE.jet[0] && df < 34 && !g.ui.blocking && !this.warp) { s.jet = 1; g.dirty(); this.force = 0; g.sound.director.hushLeft = 2; const v = G.people; G.people = .1; g.after(.8, () => { this.yaw = Math.atan2(g.eye.x - FT.x, g.eye.z - FT.z); s.yaw = this.yaw; this.turnIn = 40; }); g.after(SQUARE.jet[1], () => { this.force = null; G.people = v; g.shot('drop', { x: FT.x, y: YP + 2, z: FT.z, gain: .7, ref: 7, solid: false }); }); g.after(SQUARE.jet[1] + 2.4, () => g.say('분수 위의 토끼가 이쪽을 보고 있다. 아까도 그랬던가.', 4.5)); }
    // C: 음악이 느려지다가 끊어지고, 모든 소리가 사라진다
    if (!s.tune && s.jet && g.state.gala?.photo && this.here > 40 && !g.ui.blocking && !this.warp && !g.greeter.busy) { s.tune = 1; g.dirty(); this.warp = { t: 0 }; }
    const W = this.warp; if (W) { W.t += dt; const T = G.tunes[0]; W.sp ??= T.speed; const k = clamp(W.t / SQUARE.warp); T.speed = W.sp * (1 - .58 * k * k + sin(W.t * 3.1) * .07 * k); if (k >= 1 && !W.q) { W.q = 1; G.music = 0; G.people = 0; g.sound.director.hushLeft = SQUARE.mute; this.force = .0; g.after(1.6, () => g.say('…조용하다.', 2.5)); } if (W.t > SQUARE.warp + SQUARE.mute) { T.speed = W.sp; G.music = 1; G.people = .6; this.force = null; this.warp = null; } }
  }
  ruinTick(dt, near) {
    const g = this.g, s = this.s, S = g.echo?.scene; if (!near) { this.l.ghost.set(0); return; } if (!s.first && this.here > 5 && !g.ui.blocking) { s.first = 1; g.dirty(); g.say('회전목마 음악이 들린다. 돌아가는 것은 아무것도 없는데.', 4.5); }
    if (s.v >= 1 && !s.hushed && this.here > 7 && hypot(g.eye.x - RD.x, g.eye.z - RD.z) < 34 && !g.ui.blocking) { s.hushed = 1; g.dirty(); g.say('음악이 멈춰 있다. 회전목마에 누가 앉아 있다.', 4.5); }
    if (S || g.foe?.live) return; // 폐허의 B와 C: 물이 잠깐 솟았다 멎고, 옛 음악이 늘어지다 끊어진다
    if (s.v >= 2 && !s.jet2 && this.here > 18 && g.seen(FT.x, YP + 9, FT.z, .7) && hypot(g.eye.x, g.eye.z - FT.z) < 32) { s.jet2 = 1; g.dirty(); this.force = 1; g.shot('groan', { x: FT.x, y: YP + 1, z: FT.z, gain: .5, rate: .8, ref: 7 }); g.noise(22, { x: FT.x, y: YP, z: FT.z }); g.after(3.2, () => { this.force = 0; g.sound.director.hushLeft = 5; this.yaw = Math.atan2(g.eye.x - FT.x, g.eye.z - FT.z); g.after(4, () => { this.force = null; }); }); }
    if (s.v >= 3 && !s.tune2 && this.here > 30) { s.tune2 = 1; g.dirty(); this.old = 0; } if (this.old !== undefined) { this.old += dt; const k = clamp(this.old / 14); this.l.ghost.set(k < 1 ? .4 * clamp(this.old / 3) : 0, k < 1 ? .5 : .08); this.l.ghost.speed(.82 - k * k * .5, .3); if (k >= 1) { this.old = undefined; g.sound.director.hushLeft = 8; } }
  }
  // 사건 E: 건물 그림자와 방향이 다른 거대한 그림자. 다가가면 옅어진다
  shade(dt, near) {
    const g = this.g, s = this.s, m = this.shadow, e = g.eye, S = this.cast; if (!S) { if (!near || g.sound.space.building(e) || g.foe?.live || g.echo?.scene || (this.shadeIn = (this.shadeIn ?? (this.fresh ? 60 : 24)) - dt) > 0) return; const n = this.fresh ? s.sh0 : s.sh1; if (n && Math.random() < .8 || this.fresh && !g.state.gala?.photo) { this.shadeIn = 40; return; } const spots = [[-22, 121], [22, 121], [0, 138], [-26, 134], [24, 104]].filter(([x, z]) => hypot(x - e.x, z - e.z) > 19 && hypot(x - e.x, z - e.z) < 44 && g.outOfView(x, YP + .3, z)); if (!spots.length) { this.shadeIn = 3; return; } const [x, z] = spots[Math.random() * spots.length | 0]; m.position.set(x, YP + .06, z); m.rotation.y = Math.atan2(x - e.x, z - e.z) + PI + rnd(-.3, .3); m.visible = true; m.material.opacity = this.fresh ? .55 : .85; this.cast = { t: 0, seen: 0 }; this.fresh ? s.sh0 = 1 : s.sh1 = 1; g.dirty(); return; }
    S.t += dt; const d = hypot(m.position.x - e.x, m.position.z - e.z), see = g.seen(m.position.x, YP + .4, m.position.z, .8); if (see) S.seen += dt; if (S.seen > 1.5 && !S.said && d < 26) { S.said = 1; g.say(this.fresh ? '바닥에 큰 그림자가 드리워 있다. 저런 그림자를 만들 만한 것이 없다.' : '귀가 긴 그림자다. 위를 올려다봐도 하늘뿐이다.', 4.5); }
    if (d < SQUARE.near + 4 || S.t > 70 || !near) S.end = 1; if (S.end) { m.material.opacity -= dt * .7; if (m.material.opacity <= 0) { m.visible = false; this.cast = null; this.shadeIn = rnd(120, 220); } } else if (S.seen < .1 && S.t > 30) S.end = 1;
  }
  // 사건 F: 광장의 불을 모두 끈다 (echo.js가 부른다)
  blackout(v) { if (this.dead === v) return; this.dead = v; const g = this.g; if (v) { g.shot('switch', { x: g.eye.x, y: 5, z: 118, cut: 1, gain: .8, ref: 8, rate: .6, solid: false, send: 1, bus: 'machine' }); g.sound.director.hushLeft = 10; this.shadow.visible = false; this.cast = null; } }
  lights(dt) { const q = this.dead ? 1 : 0; if (this.dark !== q) { this.dark += Math.sign(q - this.dark) * min(abs(q - this.dark), dt * (q ? 1.1 : .4)); this.g.air.blackout?.(this.dark); } const v = this.dark < .5 || sin(this.time * 47) > .9 && this.dark < .95; if (!v) this.bulbs.visible = false; this.bulbs.userData.off = !v; }
}
