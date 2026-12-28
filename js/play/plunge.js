// 관람차 추락 사건: 인형을 칸에 앉혀 스타페이스를 속이고, 인형을 물어뜯는 동안 조작반으로 떨어뜨린다. 떨어진 몸은 4차까지 변이해 곧바로 뒤쫓는다
//   인형 설치 → 유인 → 탑승 → 인형 공격 → 조작 → 추락 → 변이 → 추격. 모두 플레이어가 직접 움직이는 동안 실제 자리에서 일어난다
//   인형이 다 부서질 때까지 떨어뜨리지 못하면 속은 것을 알고 플레이어를 찾아 칸에서 뛰어내린다(found)
//   상태는 STATES의 순서로만 넘어간다. 앞 단계가 끝나지 않으면 다음으로 가지 않는다(to)
// 인형은 decoy.js, 바퀴와 조작반은 rides.js의 Wheel, 승강장과 칸의 문은 world/landmarks.js, 변이 몸짓은 monsters/morphosis.js의 star_fall, 변이 장면은 evolve.js
// 맵 둘러보기에서는 같은 상태 기계를 플레이어 대신 auto()가 조작한다. 따로 만든 장면은 없다
import * as THREE from 'three';
import { plate, shape } from './shape.js';
import { clear } from './sight.js';
import { Decoy, PARTS, heap } from './decoy.js';
import { ITEMS } from '../data/story.js';
import { comfort } from './comfort.js';
import { clamp, ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, sign, sqrt, round, floor, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => atan2(sin(a), cos(a)), $ = id => document.getElementById(id), one = (u, at, w) => ease(clamp((u - at) / w));
export const STATES = ['STARFACE_NORMAL', 'DECOY_INSTALLED', 'STARFACE_LURED', 'STARFACE_BOARDING', 'STARFACE_ATTACKING_DECOY', 'PLAYER_AT_CONTROL_PANEL', 'FERRIS_WHEEL_SPECIAL_TRIGGERED', 'STARFACE_FALLING', 'STARFACE_TRANSFORMING', 'STARFACE_MUTATION_STAGE_4', 'STARFACE_ENRAGED_CHASE'];
const [NORMAL, DECOY, LURED, BOARDING, ABOARD, PANEL, TRIGGERED, FALLING, TRANSFORMING, MUTATED, CHASE] = STATES.map((_, i) => i);
export const PLUNGE = {
  lure: 30,           // 이 안에 들어오면 칸에 앉은 인형을 알아본다(m)
  eat: 32,            // 인형을 다 부수는 데 걸리는 시간(초). 칸이 움직이거나 흔들리는 동안에는 slow배로 느려진다
  slow: .55,
  wary: 9,            // 칸에 타기 전에 이 안에서 플레이어를 보면 속지 않는다(m)
  low: 16, high: 45,  // 비상 문이 열리는 높이(m)
  swing: .16,         // 이만큼 흔들려야 매달려 있지 못한다
  far: 95,            // 인형을 다 부쉈을 때 이보다 멀리 있으면 플레이어를 찾지 못한다
};
const FLOOR = -3.1, DECK = { x: -164.4, y: 8.9, z: 5 }, RIM = -164.95, STAND = .2, KNOWS = new Set(['chase', 'spot', 'tail', 'search', 'probe', 'alert', 'defend', 'patrol', 'idle', 'back']), OVER = new Set(['idle', 'patrol', 'back', 'leave', 'perch', 'stand', 'haunt', 'hidden', 'grab', 'hurt', 'held']);
// 맵 둘러보기의 단계
export const STEPS = [['doll', '인형 설치', DECOY], ['lure', '유인', LURED], ['board', '탑승', BOARDING], ['maul', '인형 공격', ABOARD], ['panel', '제어판', PANEL], ['fall', '추락', TRIGGERED], ['morph', '변이', TRANSFORMING], ['chase', '추격', CHASE], ['miss', '놓치면', ABOARD]];

export class Plunge {
  constructor(g) {
    this.g = g; this.i = NORMAL; this.t = 0; this.m = null; this.car = -1; this.doll = null; this.eat = 0; this.demo = null; this.open = [0, 0]; this.want = [0, 0]; this.gate = [0, 0]; this.log = []; this.note = ''; this.noteFor = -1; this.q = new THREE.Quaternion(); this.ax = new THREE.Vector3(); this.dim = g.air.dimmer(e => abs(e.z - 5) < .1 && e.x < -155 && e.x > -212 || abs(e.x + 148) < .1 && abs(e.z + 14) < .1); this.glow = 1; this.build();
  }
  get S() { return STATES; } get state() { return STATES[this.i]; } get on() { return this.i > NORMAL; } get busy() { return this.on; }
  // 스타페이스가 칸 안에 있어서 조작반이 비상 장치로 바뀐 동안
  get held() { return this.i >= DECOY && this.i <= TRIGGERED; }
  get wheel() { return this.g.rides.by.wheel; }
  get star() { const g = this.g; return this.demo?.m ?? (g.story ? g.stalker : g.gallery?.wild && g.gallery.m?.id === 'star' ? g.gallery.m : null); }

  // ── 상태 ── 바로 앞 단계에서만 넘어간다
  to(n) { if (n !== this.i + 1) { console.warn('관람차 사건: 순서가 맞지 않는 상태', STATES[this.i], STATES[n]); return false; } this.i = n; this.t = 0; this.log.push([+this.g.time.toFixed(2), STATES[n]]); if (this.log.length > 60) this.log.shift(); this.began?.[n]?.call(this); this.sync(); return true; }
  // 처음으로 되돌린다. 인형이 아직 칸에 앉아 있으면 다시 기다리는 상태가 된다
  reset() {
    const m = this.m, r = this.wheel, was = this.i; if (m) { this.loose(m); m.rage = 0; if (m.live && m.mode !== 'grab' && m.mode !== 'evolve') this.g.mut.tune(m); } if (r.i === this.car && !r.rider) r.i = -1; this.music?.set(0, 1.6); this.m = null; this.i = NORMAL; this.t = 0; this.ready = false; this.pause = 0; this.log.push([+this.g.time.toFixed(2), STATES[0]]); this.lights(false);
    if (this.doll && !this.doll.gone && was < TRIGGERED) this.to(DECOY); else { this.clearDoll(); this.car = -1; this.want = [0, 0]; } this.sync();
  }
  clearDoll() { this.doll?.dispose(); this.doll = null; this.eat = 0; }
  loose(m) { m.staged = m.falling = m.aboard = false; const a = m.actor; if (a) { a.glue = false; a.sitK = a.maul = 0; const w = a.wreck; if (!a.puppet) { w.heel = w.lying = w.flat = w.limp = w.flail = w.tremor = 0; w.tip.identity(); } } }
  // 속은 것을 알았다. 칸의 문으로 뛰어내려 플레이어에게 온다. 그 자리에서 보이면 바로 쫓고, 보이지 않으면 기척이 난 쪽부터 뒤진다
  found(why) {
    const m = this.m, g = this.g, c = g.view.carAt(this.car), b = m.body, p = g.player.body, q = this.inCar(1.5, FLOOR, 0), high = c.y - 12 > 2.5, near = m.d < PLUNGE.far; this.log.push([+g.time.toFixed(2), 'FOUND ' + why]); this.loose(m); this.want[0] = 1; g.shot('clang', { ...q, y: q.y + 1, cut: 1, gain: 1.1, rate: .7, ref: 24, solid: false, bus: 'machine' }); g.shot('door_bash', { ...q, y: q.y + 1, from: [0, 1], gain: 1, rate: .8, ref: 24, solid: false, bus: 'machine' }); Object.assign(b, { x: q.x, y: q.y + .05, z: q.z, grounded: false }); m.air = { ...(high ? { vx: 4.6, vy: 2.4 } : { vx: 3.6, vy: 3.4 }), vz: 0, soft: 1, pass: q => /^ferris|^wheel/.test(q.id ?? '') && b.x < -164.9 || q.id === 'play' };
    m.eyes.reset(); m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; m.home = { x: -160, y: 6.4, z: 9 }; m.life = min(m.life, m.limit - 90); this.hop = near ? { m, t: 0 } : null; const whole = !this.doll.gone; if (!whole) { this.keep(2); if (this.demo?.miss) this.demo.lost = 1; } this.reset(); this.cool = g.time + (whole ? 10 : 3); if (!whole) g.after(1.2, () => g.say('인형이라는 걸 알아챘다. 이쪽으로 온다!', 4));
  }
  // 뛰어내린 발이 땅에 닿은 뒤
  hopping(dt) { const h = this.hop, m = h.m, g = this.g; h.t += dt; if (!m.live || h.t > 9) { this.hop = null; return; } if (m.air) return; this.hop = null; if (m.tracking || g.frozen) return; if (this.sight(m)) { m.spotted(true); } else { const p = g.player.body; m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; m.sing('star_voice', { gain: 1.2, rate: .75, ref: 14 }); } }

  // ── 물건: 문턱의 가로대, 표시창 ──
  build() {
    const g = this.g; g.scene.add(this.heap = heap(g)); this.heap.position.set(-165.2, 8.91, 6.35); this.heap.visible = false; g.cull(this.heap, -165, 9, 6, 70, () => this.has === 2); this.bars = [1, -1].map(e => { const q = new THREE.Group(); q.position.set(-168 + e * 1.98, 9.75, 4.32); q.add(shape(g.mats, L => { L.limb([0, 0, 0], [0, 0, 1.36], .035, .035, 0xb8902c); for (let i = 0; i < 4; i++) L.limb([0, 0, .16 + i * .34], [0, 0, .3 + i * .34], .038, .038, 0x7a2f3a); L.ball(0, 0, 0, .07, 0x3c4048, { seg: 10 }); })); g.scene.add(q); g.cull(q, q.position.x, 10, 5, 80); g.world.add({ type: 'box', id: 'play', x: -168 + e * 1.9, z: 5, hw: .06, hd: .72, rot: 0, y0: 8.9, y1: 10.0 }); return q; });
    const k = this.wheel.kit, c = document.createElement('canvas'); c.width = 512; c.height = 352; this.pen = c.getContext('2d'); this.face = plate(c, .92, .63, { lit: .85 }); const desk = k.pivot(-1.14, .95, .02); desk.rotation.set(-.95, .42, 0, 'YXZ'); this.face.position.z = .032; desk.add(this.face); k.mk(L => { L.box(0, -.35, -.03, 1, .7, .05, 0x2a2c32).box(-.4, .35, -.02, .1, .05, .06, 0x5a1a16); }, desk); k.mk(L => L.limb([-1.14, 0, -.02], [-1.14, .93, -.02], .045, .04, 0x3c4048).box(-1.14, 0, -.02, .4, .03, .4, 0x3c4048)); this.drawIn = 0;
    if (!g.story) { const at = { x: -166.2, y: 10.1, z: 5 }, me = this; g.spots.push({ id: 'pl_wheel', r: .9, reach: 2.6, pos: at, local: [0, 1.2, 0], kit: { o: {}, at: () => at, root: this.bars[0], swing() {} }, name: '관람차', get verb() { return me.i === DECOY ? '인형 다시 챙기기' : '인형 앉히기'; }, act: () => me.i === DECOY ? me.take() : me.place(), on: () => (!me.on || me.i === DECOY) && !me.demo }); }
    this.bar = $('plunge'); if (this.bar && !g.story) { const mk = (id, text, fn, label) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.id = id; if (label) b.setAttribute('aria-label', label); b.onclick = () => { fn(); b.blur(); }; return b; }; this.chips = STEPS.map(([id, name], n) => mk(id, id === 'miss' ? name : `${n + 1} ${name}`, () => this.play(n))); this.loopB = mk('loop', '반복', () => { this.demo.loop = !this.demo.loop; this.sync(); }); this.line = document.createElement('p'); const row = document.createElement('div'); row.append(...this.chips, this.loopB, mk('mine', '직접 해 보기', () => this.mine()), mk('close', '닫기', () => this.close())); this.bar.replaceChildren(this.line, row); }
  }
  // 칸 i의 안쪽 좌표를 맵 좌표로. 칸은 흔들리면 축을 중심으로 기운다
  inCar(x, y, z, i = this.car) { const V = this.g.view, c = V.carAt(i), t = V.cars[i].rotation.x, a = cos(t), b = sin(t); return { x: c.x + x, y: c.y + y * a - z * b, z: c.z + y * b + z * a }; }
  low() { const V = this.g.view; let i = 0, low = 1e9; for (let k = 0; k < 20; k++) { const q = V.carAt(k); if (q.y < low) { low = q.y; i = k; } } return i; }

  // ── 인형 ── 몸통, 비옷, 머리를 모아 칸에 앉힌다. 이야기 모드에서는 0 없음, 1 앉혀 둠, 2 부서짐으로 저장된다
  get has() { return this.g.story ? this.g.state.flags.decoy ?? 0 : this.kept ?? 0; } keep(v) { this.g.story ? this.g.setFlag('decoy', v) : this.kept = v; }
  get got() { return this.g.story ? PARTS.filter(id => this.g.has(id)).length : 3; }
  // 승강장에서 고를 수 있는 일 (zones.js)
  more() { return this.i === DECOY ? [] : this.has === 2 ? [['Q', '인형 조각 모으기', () => this.mend()]] : [['Q', `인형 앉히기 (${this.got}/3)`, () => this.place()]]; }
  place() {
    const g = this.g, r = this.wheel, V = g.view; if (this.on || g.frozen || g.mount || g.evolve.on) return false; if (g.debuts?.done('star') === false) return g.say('아직은 누구를 속여야 하는지도 모른다. 먼저 관람차에서 손을 흔드는 누군가를 확인하자.', 5); if (!g.story && this.has === 2) this.mend(true); if (g.story && this.got < 3) { const L = PARTS.filter(id => !g.has(id)).map(id => ITEMS[id].name + '(' + ITEMS[id].where + ')'); g.say(this.got ? `사람처럼 보이기에는 모자라다. 남은 것: ${L.join(', ')}.` : `사람만 한 인형을 앉혀 두면 속일 수 있을지도 모른다. 필요한 것: ${L.join(', ')}.`, 7); return false; }
    if (g.mut.stage('star') > 3) return g.say('이제 인형에는 속지 않을 것이다.', 3.5); if (abs(r.w) > .004 || r.goal) return g.say('바퀴가 돌고 있다. 멈춰야 앉힐 수 있다.', 3.5); if (abs(V.carAt(this.low()).y - 12) > .25) return g.say('칸이 승강장 높이에 맞지 않는다. 조작반에서 바퀴를 조금 돌려야 한다.', 4);
    if (g.story) for (const id of PARTS) g.spend(id); this.keep(1); this.seat(); for (const [t, n, o] of [[.15, 'drop', { gain: .5, rate: .8 }], [1.05, 'rabbit_cloth', { cut: 1, gain: .6 }], [1.9, 'squeak', { from: [6], gain: .4, rate: 1.7 }]]) g.after(t, () => this.doll && g.shot(n, { ...this.inCar(.4, -2.2, -.7), ref: 4, solid: false, bus: 'machine', ...o })); this.creak(.6); g.after(2.6, () => this.i === DECOY && g.say('멀리서 보면 사람 같다. 숨거나 조작반 쪽으로 가서 기다린다.', 5)); return true;
  }
  seat(whole = false) { this.clearDoll(); this.car = this.low(); this.g.view.doors(this.car); this.open = [whole ? 1 : 0, 0]; this.want = [1, 0]; this.doll = new Decoy(this.g, whole); this.to(DECOY); }
  take() { if (this.i !== DECOY) return false; const g = this.g, hurt = this.doll.hurt; if (g.story) for (const id of PARTS) g.state.items[id] = 1; this.keep(0); this.clearDoll(); this.reset(); g.shot('rabbit_cloth', { ...g.ear(), cut: 1, gain: .5, bus: 'machine' }); g.dirty(); g.ui.refresh?.(); if (hurt) g.say('뜯긴 자리를 대충 꿰매 두었다.', 3); return true; }
  // 승강장에 떨어진 조각을 주워 다시 꿰맨다
  mend(quiet) { const g = this.g; if (g.story) for (const id of PARTS) g.state.items[id] = 1; this.keep(0); g.shot('rabbit_cloth', { ...g.ear(), cut: 1, gain: .5, bus: 'machine' }); g.dirty(); g.ui.refresh?.(); if (!quiet) g.say('조각을 모아 다시 꿰맸다. 한 번 더 쓸 수 있다.', 4); return true; }
  creak(gain) { const c = this.inCar(0, -2, 0); this.g.shot('squeak', { ...c, from: [3, 8, 9], gain, rate: .7, ref: 5, solid: false, bus: 'machine' }); }
  // 보이지 않는 곳에서 걸어온다
  come(m) { const g = this.g; for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), r = rnd(24, 38), q = g.nav.at({ x: -160 + sin(a) * r, y: 6.4, z: 5 + cos(a) * r }, 2); if (!q || q.tight || !m.hiddenAt(q) || hypot(q.x - g.player.body.x, q.z - g.player.body.z) < 17 || g.sound.space.building(q) || !g.nav.now(q, { x: -157, y: 6.4, z: 5 }, { limit: 7000 }).reached) continue; m.appear({ x: q.x, y: q.y, z: q.z }, 'probe', { life: 200 }); m.enter('probe', { goal: { ...DECK, loud: 1 }, there: 0 }); m.eyes.sus = 1.6; return true; } return false; }
  control(input, dt) { return this.demo ? this.auto(input, dt) : false; }
  // 붙잡혔거나 장면이 끊겼다
  dropped() { const m = this.m; if (this.i >= LURED) { this.reset(); if (m?.live && m.mode === 'aboard') m.vanish(); } this.hop = null; }

  // ── 매 프레임 ──
  update(dt, cam) {
    const g = this.g, V = g.view, m = this.m; this.t += dt; if (!this.woke) { this.woke = 1; if (this.has === 1 && !this.on) this.seat(true); } this.hinge(dt); this.screen(dt); this.shade(dt); this.gazeAt(dt); if (this.demo) this.watch(dt);
    if (this.doll) this.doll.update(dt, this.inCar(0, FLOOR, 0), V.cars[this.car].rotation.x); if (this.hop) this.hopping(dt);
    if (this.i >= LURED && (!m || !m.live) && !g.frozen) return this.reset(); if (g.events?.ending && this.i >= LURED) return this.reset(); this[['idle', 'waiting', 'luring', 'boarding', 'aboard', 'panel', 'shaking', 'falling', 'changing', 'mutated', 'raging'][this.i]](dt, m);
  }
  // 문과 가로대. 열리고 닫히는 데 시간이 걸린다. guest = { car, want }: 스타페이스의 첫 등장(aloft.js)이 문을 빌려 쓰는 동안
  hinge(dt) { const V = this.g.view, G = this.guest; if (this.car >= 0) V.doors(this.car); else if (G) V.doors(G.car); else if (V.openCar >= 0 && this.open[0] < .02 && this.open[1] < .02) V.doors(-1); for (const k of [0, 1]) { const w = G ? G.want[k] : this.want[k], v = G ? .9 : this.i >= TRIGGERED && k === 0 ? 9 : w > this.open[k] ? 1.9 : 3.4; this.open[k] += clamp(w - this.open[k], -dt * v, dt * v); let a = this.open[k] * 1.7; if (this.i >= FALLING && k === 0) a += sin(this.t * 3) * .2 * Math.exp(-this.t * .3); if (V.openCar >= 0) V.door[k].hinge.rotation.y = a; const near = k === 0 && (G?.want[0] || this.i === BOARDING || this.i === DECOY && this.doll.age < 2.6); this.gate[k] += clamp((near ? 1 : 0) - this.gate[k], -dt * 1.6, dt * 3); this.bars[k].rotation.x = -1.35 * ease(this.gate[k]); } }

  // 스타페이스가 칸에 타면 바퀴의 붉은 등은 가라앉고 그 칸만 하얗게 밝다. 변이하는 동안에는 제멋대로 깜빡인다
  shade(dt) { const E = this.g.evolve.scene, flick = this.i === TRANSFORMING && E?.id === 'plunge', want = flick ? this.lamps ? .05 + .3 * min(1, this.lamps[0].power) : .1 : this.i >= ABOARD && this.i <= FALLING ? .3 : 1; this.glow += clamp(want - this.glow, -dt * (flick ? 12 : .7), dt * (flick ? 12 : .7)); this.dim(this.glow); const L = this.wheel.light; if (L) L.vip = this.i >= ABOARD && this.i <= TRIGGERED ? 1 : 0; if (L && this.held) L.power = this.i === TRIGGERED && !comfort.steady ? (sin(floor(this.t * 5) * 12.9) > 0 ? 3.4 : .6) : 3; }

  // 흔들리고 떨어지는 동안 그쪽을 보고 있으면 시선이 조금 모인다. 다른 곳을 보면 바로 풀린다. 떨어지는 몸에는 칸의 불빛이 따라붙는다
  gazeAt(dt) {
    const g = this.g, m = this.m, hot = (this.i === TRIGGERED || this.i === FALLING) && m, V = g.evolve; if (hot) { const b = m.body, e = g.eye, y = b.y + 1.2, L = this.beam ??= g.light('pl_fall', { x: b.x, y, z: b.z, color: 0xe4e8ff, power: 0, own: 1, vip: 1 }), d = hypot(b.x - e.x, y - e.y, b.z - e.z), D = g.lookDir, off = Math.acos(clamp(((b.x - e.x) * D.x + (y - e.y) * D.y + (b.z - e.z) * D.z) / d, -1, 1)); Object.assign(L, { x: b.x + (e.x - b.x) / d * 1.8, y: y + 1, z: b.z + (e.z - b.z) / d * 1.8 }); L.power += ((this.i === FALLING ? 4.5 : 2) - L.power) * min(1, dt * 5); V.full = max(20, 2 * Math.atan(4.2 / d) * 180 / PI); const want = off < .42 && !comfort.gentle ? .9 : 0; this.zoom = (this.zoom ?? 0) + clamp(want - (this.zoom ?? 0), -dt * 2.4, dt * .9); V.zoom = this.zoom; }
    else { if (this.beam) { g.unlight('pl_fall'); this.beam = null; } const C = this.i >= ABOARD && this.i <= PANEL || this.demo && this.i >= LURED && this.i < ABOARD ? m : null; let want = 0; if (C) { const b = C.body, e = g.eye, y = b.y + 1.1, d = hypot(b.x - e.x, y - e.y, b.z - e.z), D = g.lookDir, off = Math.acos(clamp(((b.x - e.x) * D.x + (y - e.y) * D.y + (b.z - e.z) * D.z) / d, -1, 1)); if (d > 9 && off < (this.zoom > .1 ? .2 : .13) && !comfort.gentle) want = this.demo ? .85 : .6; V.full = max(10, 2 * Math.atan(2.3 / d) * 180 / PI); } this.zoom = (this.zoom ?? 0) + clamp(want - (this.zoom ?? 0), -dt * 2.4, dt * .7); if (this.zoom > 0 || C) V.zoom = this.zoom; }
  }
  idle() {}
  // 1 인형이 앉아 있다: 안에서 아이 목소리 같은 소리가 난다. 근처의 스타페이스가 소리를 따라오고, 아무도 없으면 보이지 않는 곳에서 찾아온다
  waiting(dt) {
    const m = this.star, g = this.g, p = g.player.body; if (this.t > 3 && (this.callIn = (this.callIn ?? 0) - dt) < 0) { this.callIn = rnd(5, 8); const c = this.inCar(0, -2, -.8); g.shot('laugh', { ...c, gain: .4, rate: 1.35, length: 1.6, fadeOut: .5, ref: 9, solid: false, bus: 'machine' }); g.shot('squeak', { ...c, from: [6], gain: .3, rate: 1.8, ref: 8, solid: false, bus: 'machine', delay: .3 }); this.doll.lean[2] += rnd(-1, 1); }
    if (!m || this.demo || this.t < 3 || (this.cool ?? 0) > g.time || g.mut.stage('star') > 3 || g.evolve.on || g.frozen || g.flag?.('ended')) return; if ((this.askIn = (this.askIn ?? 0) - dt) > 0) return; this.askIn = .5; const home = hypot(p.x + 168, p.z - 5) < 80;
    if (!m.live) { if (g.story && this.t > 7 && home && !g.foe.live) this.come(m); return; } if (!m.ready) return; if (m.mode === 'perch') { if (home && this.t > 5) { g.flick = .5; m.vanish(); } return; } const L = hypot(m.body.x + 168, m.body.z - 5); if (!KNOWS.has(m.mode) || m.air || m.tracking && (m.sees || this.sight(m))) return;
    if (L < PLUNGE.lure) { this.m = m; return this.to(LURED); } if (!m.tracking && ['idle', 'patrol', 'back', 'alert', 'search'].includes(m.mode)) { if (L < 85) m.enter('probe', { goal: { ...DECK, loud: 1 }, there: 0 }); else if (home && m.hiddenAt(m.body)) m.vanish(); }
  }
  began = {
    [LURED]() { const m = this.m, g = this.g; m.staged = true; m.enter('lured'); m.looks = true; m.eyes.sus = 1; m.life = min(m.life, m.limit - 120); this.pause = 0; this.stuckFor = 0; g.sound.hunt(0, 0, false, m.id); m.sing('star_turn', { gain: .9, rate: .8, ref: 7 }); g.scares.rest(120); g.events?.rest(90); g.cast?.rest(120); g.hint('lured', '칸에 앉은 인형을 보고 있다. 사람인 줄 아는 것 같다.'); this.want[0] = 1; },
    [BOARDING]() { const m = this.m; m.enter('aboard'); m.aboard = true; m.air = null; const c = this.g.view.carAt(this.car); this.from = [m.body.x - c.x, m.body.z - c.z, m.yaw]; m.sing('star_voice', { gain: .9, rate: .8, ref: 5 }); },
    [ABOARD]() { const m = this.m, r = this.wheel, g = this.g; r.i = this.car; r.vs += .08; this.want[0] = 0; const c = this.inCar(1.6, -2, 0); g.shot('door_shut', { ...c, cut: 3, gain: .9, rate: .75, ref: 12, solid: false, bus: 'machine' }); this.creak(.9); this.next = .5; this.blow = null; this.turned = 0; g.scares.rest(120); g.events?.rest(60); m.sing('rage_star', { cut: 2, gain: .9, rate: 1.15, ref: 22, solid: false, raw: true }); g.hint('mauled', '인형을 뜯고 있다. 다 부서지기 전에 조작반으로 떨어뜨려야 한다.'); },
    [PANEL]() { this.g.shot('switch', { ...this.wheel.kit.at(), cut: 2, gain: .8, rate: .8, ref: 5, solid: false, bus: 'machine' }); if (this.g.story) this.g.say(this.wheel.wired ? '인형이 남아 있는 동안 칸을 올려 급히 세우고, 흔들릴 때 특수 작동을 누른다.' : '전원이 없다. 매표소 안의 작동 장치를 올려야 한다.', 6); },
    [TRIGGERED]() { this.keep(0); this.turned = this.cried = 0; const g = this.g, r = this.wheel, c = this.inCar(0, -1, 0); r.goal = 0; r.cool = 4; this.dir = sign(r.vs || r.sway || 1); this.burst = 0; this.tell('특수 작동 성공 · 비상 문 개방', 9); r.wear(.2); g.shot('motor', { ...r.kit.at(), from: [0], gain: 1, rate: 1.5, length: 1.6, fadeOut: .5, ref: 9, solid: false, bus: 'machine' }); g.shot('groan', { ...c, gain: 1.3, rate: .55, ref: 45, solid: false, bus: 'machine' }); g.shot('ring', { ...r.kit.at(), cut: 0, gain: .7, rate: 1.6, length: 2.2, ref: 8, solid: false, bus: 'machine' }); this.m.sing('rage_star', { cut: 2, gain: 1.1, rate: 1.1, ref: 45, solid: false, raw: true, vital: true }); },
    [FALLING]() { this.launch(); },
    [TRANSFORMING]() { this.transform(); },
    [MUTATED]() { const m = this.m, g = this.g; this.lights(false); this.loose(m); m.rage = 1; g.mut.tune(m); m.life = 0; m.limit = max(m.limit, 220); this.last = { ...g.player.body }; this.seenFor = 0; },
    [CHASE]() { const m = this.m, g = this.g, b = m.body; m.sing('rage_star', { cut: 1, gain: 1.6, rate: 1, ref: 26, solid: false, raw: true, vital: true }); g.shot('slam', { x: b.x, y: b.y + 1, z: b.z, gain: 1, rate: .6, ref: 20, solid: false, vital: true }); g.quake = max(g.quake ?? 0, max(0, 1 - m.d / 50)); this.music ??= g.loop('hunt_star', { bus: 'alarm', solid: false, ref: 9, send: .2, gain: 0 }); this.music.set(.75, .12); g.warnRun('달려온다. 시야를 끊고 숨어야 한다'); this.quiet = 0; },
  };
  // 두뇌가 부른다 (brain.js의 lured, aboard)
  lead(m, dt, d) { if (m !== this.m) return m.calmDown(); if (this.i === LURED) return this.walkIn(m, dt); }

  // 1 유인: 제 발로 광장에서 승강장까지 온다. 관람차를 알아보고 멈춰 올려다본 다음, 칸에 앉은 인형을 본다
  walkIn(m, dt) {
    const b = m.body, L = hypot(b.x - DECK.x, b.z - DECK.z), up = abs(b.y - DECK.y) < 1; m.act = 'watch'; const run = this.t < 1.2 && L > 14; if (L < 1.1 && up || this.pause > 0) { this.pause += dt; m.act = 'watch'; m.face(-PI / 2, dt); const q = this.pause; m.gaze = q < .5 || q > 1.9 ? { ...this.doll.face } : { x: -168, y: 34, z: 5 }; m.stoop = q > 2 ? min(.9, (q - 2) * 2) : 0; m.cock = q > .5 && q < 1.9 ? .7 : 0; if (q > .5 && !this.saw) { this.saw = 1; m.sing('star_click', { gain: 1, rate: .7, ref: 5 }); m.sing('star_turn', { gain: .8, rate: .7, ref: 5 }); } if (q > 2.7) this.ready = true; return; }
    this.saw = 0; const was = { x: b.x, z: b.z }; if (m.travel(DECK, run ? m.k.probe * 1.6 : m.k.probe * (L < 9 ? .95 : 1.25), dt)) this.pause = .01; this.stuckFor = hypot(b.x - was.x, b.z - was.z) < .3 * dt ? this.stuckFor + dt : max(0, this.stuckFor - dt);
  }
  luring(dt, m) {
    const g = this.g; if (this.ready) { this.ready = false; return this.to(BOARDING); } const saw = !this.demo && !g.hidden && (m.d < 3 || m.d < PLUNGE.wary && Math.cos(m.head - atan2(g.player.body.x - m.body.x, g.player.body.z - m.body.z)) > .4) && this.sight(m); // 타기 전에 진짜 사람을 가까이서 보면 인형은 잊는다
    if (saw || this.stuckFor > 9 || this.t > 60) { this.log.push([+g.time.toFixed(2), 'CANCEL ' + (saw ? 'seen' : 'stuck')]); this.loose(m); m.enter('alert', { goal: null, go2: false, for: .6 }); this.reset(); this.cool = g.time + (saw ? 6 : 12); if (saw) m.spotted(true); }
  }
  // 2 탑승: 고개를 숙이고 문턱을 넘어 들어와, 의자에 앉은 인형 쪽으로 몸을 돌린다
  boarding(dt, m) {
    const c = this.g.view.carAt(this.car), t = this.t, b = m.body, P = [this.from, [1.9, .1], [.45, .3], [0, STAND]], T = [0, .75, 1.8, 2.4]; let i = 0; while (i < 2 && t > T[i + 1]) i++; const k = clamp((t - T[i]) / (T[i + 1] - T[i])), e = i === 2 ? ease(k) : k; b.x = c.x + mix(P[i][0], P[i + 1][0], e); b.z = c.z + mix(P[i][1], P[i + 1][1], e); b.y = c.y + FLOOR; m.v = 0; const want = t < 1.3 ? -PI / 2 : -PI; m.yaw += wrap(want - m.yaw) * min(1, dt * 6); m.act = 'watch'; m.gaze = { ...this.doll.face }; m.looks = true; m.stoop = 1.1 * one(t, 0, .4) - .7 * one(t, 1.7, .6); m.cock = 0;
    if (t > .75 && !this.tread1) { this.tread1 = 1; this.wheel.vs += .1; this.creak(1); } if (t > 2.6) { this.tread1 = 0; this.to(ABOARD); }
  }
  // 칸 안의 자리에 몸을 붙인다. 칸이 돌고 흔들리는 대로 함께 움직인다
  hold(m, x, z, yaw) { const q = this.inCar(x, FLOOR, z), a = m.actor, t = this.g.view.cars[this.car].rotation.x, b = m.body; Object.assign(b, { x: q.x, y: q.y, z: q.z, vy: 0 }); if (yaw !== undefined) m.yaw = yaw; m.v = m.spin = 0; m.act = 'watch'; m.gaze = null; m.looks = true; m.fixed = true; if (a) { a.glue = true; const w = a.wreck; w.heel = 1; w.flat = 0; w.lying = abs(t) > .003 ? 1 : 0; w.tip.set(sin(t / 2), 0, 0, cos(t / 2)); } }
  // 3 인형 공격: 사람인 줄 알고 할퀴고, 두 손으로 잡아 뜯고, 가면으로 들이받는다. 부위가 하나씩 떨어진다
  maul(dt, m) {
    const g = this.g, r = this.wheel, D = this.doll, a = m.actor, busy = abs(r.w) > .006 || abs(r.sway) > .1; if (this.turned) return this.turning(dt, m); this.eat += dt * (busy ? PLUNGE.slow : 1); let B = this.blow; const n = B ? B.u : 1;
    this.hold(m, .1 * sin(this.t * 1.3) + (B ? .07 * B.side * sin(n * PI) : 0), STAND - (B ? .16 * one(n, .3, .25) * (1 - one(n, .65, .35)) : 0), PI + .12 * sin(this.t * .9)); m.act = 'spot'; m.gaze = { ...D.face }; m.stoop = .45; if (a) { a.sitK = 0; a.maul = min(1, (a.maul ?? 0) + dt * 3); }
    if (!B && (this.next -= dt) <= 0) { const q = Math.random(); B = this.blow = { u: 0, side: q < .36 ? -1 : q < .72 ? 1 : 0, bite: q > .87 }; } if (B) { B.u += dt / (B.side ? .62 : .95); if (B.u > .48 && !B.hit) { B.hit = 1; this.land(m, B); } if (B.u >= 1) { this.blow = B = null; this.next = rnd(.05, .4); } } if (a) { a.blow = B?.u ?? 0; a.blowSide = B?.side ?? 0; a.bite = B?.bite ? 1 : 0; }
    if (this.eat >= PLUNGE.eat) { D.tear(1); D.burst(9); this.turned = .001; const c = this.inCar(0, -2.2, -.7); g.shot('doll_fall', { ...c, cut: 0, gain: 1, rate: .9, ref: 16, solid: false, bus: 'foe', foe: true }); }
    else if (m.d < 4.2 && this.i === ABOARD && !g.hidden && this.sight(m) && !this.demo) this.found('near');
  }
  // 손톱이 닿은 순간
  land(m, B) { const g = this.g, D = this.doll, c = this.inCar(0, -2.1, -.75), far = { ref: 15, solid: false, bus: 'foe', foe: true }; D.hit(B.side || rnd(-1, 1), B.side ? 1 : 1.5); const off = D.tear(clamp(this.eat / PLUNGE.eat, 0, .97)); this.wheel.vs += rnd(-.05, .05); g.shot('rabbit_cloth', { ...c, cut: floor(rnd(0, 2)), gain: .9, rate: rnd(.6, .85), ...far }); g.shot('paper', { ...c, gain: .7, rate: rnd(.5, .7), length: .7, ...far }); if (!B.side) g.shot('doll_clack', { ...c, gain: .7, rate: rnd(.6, .8), ...far }); if (off) { D.burst(5); g.shot('squeak', { ...c, from: [6], gain: .9, rate: 1.5, ...far }); m.sing('rage_star', { cut: floor(rnd(1, 4)), gain: .8, rate: rnd(1, 1.2), ref: 20, solid: false, raw: true }); } }
  // 손에 솜만 남았다. 천천히 고개를 들어 진짜 사람을 찾고, 뛰어내린다
  turning(dt, m) { const t = this.turned += dt, a = m.actor, p = this.g.player.body, c = this.inCar(0, 0, 0); this.hold(m, .55 * one(t, 1.3, .5), STAND * (1 - one(t, 1.3, .5)), PI + wrap(atan2(p.x - c.x, p.z - c.z) - PI) * one(t, .7, .9)); m.act = 'watch'; m.stoop = .7 * (1 - one(t, .6, .6)); m.gaze = t < .7 ? { ...this.doll.face } : null; m.cock = t > .9 ? .8 : 0; if (a) { a.maul = max(0, (a.maul ?? 0) - dt * 2.5); a.blow = 0; } if (t > .7 && !this.cried) { this.cried = 1; m.sing('star_turn', { gain: 1.1, rate: .75, ref: 18, solid: false }); this.g.shot('spotted', { ...this.g.ear(), gain: .35, bus: 'dread' }); } if (t > 2.1) { this.cried = 0; this.turned = 0; this.found('doll'); } }
  aboard(dt, m) { this.maul(dt, m); if (this.i !== ABOARD) return; const p = this.g.player.body, q = this.wheel.post; if (hypot(p.x - q.x, p.z - q.z) < 2.2 && abs(p.y - q.y) < 2 && !(this.demo && (this.demo.miss || this.t < 4))) this.to(PANEL); }

  // ── 5 조작반 ── 바퀴를 실제로 돌려 칸을 옆 높이까지 올리고, 비상 제동으로 흔들고, 그 순간에 비상 문을 연다
  get ok() { const r = this.wheel, h = r.height; return { power: r.on, stop: abs(r.w) < .006, high: h >= PLUNGE.low && h <= PLUNGE.high, swing: abs(r.sway) > PLUNGE.swing }; }
  tell(text, sec = 2.6, bad = 0) { this.note = text; this.noteFor = this.g.time + sec; this.bad = bad; this.drawIn = 0; }
  acts(r) {
    if (this.i === TRIGGERED) return [['작동 중', () => {}]]; if (this.i < ABOARD) return [['기다리기', () => this.g.say('칸에 인형이 앉아 있다. 지금 돌리면 올라타지 못한다.', 3.5)]]; const run = abs(r.goal) > 0, go = s => () => { r.goal = .11 * s; r.hard = 0; r.pull(0); r.noise(55); };
    return [[run ? '멈추기' : '돌리기', run ? () => { r.goal = 0; r.hard = 0; r.pull(0); } : go(1)], [run ? '비상 제동' : '반대로 돌리기', run ? () => { r.goal = 0; r.hard = 1; r.braked = 0; r.pull(1); } : go(-1)], ['특수 작동', () => this.special()]];
  }
  // 특수 작동: 조건이 하나라도 맞지 않으면 실패하고, 까닭을 알려 준다
  special() {
    const g = this.g, r = this.wheel, k = this.ok; if (r.cool > 0) return false; const why = this.i !== PANEL ? '칸에 실린 무게가 없습니다' : !k.power ? '전원이 없습니다' : !k.stop ? '바퀴가 멈춰야 합니다' : !k.high ? `높이 ${PLUNGE.low}m에서 ${PLUNGE.high}m 사이여야 합니다` : !k.swing ? '칸이 흔들려야 합니다' : ''; r.pull(1);
    if (why) { r.cool = 1.4; this.tell('작동 실패 · ' + why, 3, 1); g.shot('switch', { ...r.kit.at(), cut: 0, gain: 1, rate: .6, ref: 6, solid: false, bus: 'machine' }); g.shot('clang', { ...r.kit.at(), cut: 2, gain: .5, rate: .7, ref: 7, solid: false, bus: 'machine' }); r.noise(30); if (k.power && this.i === PANEL && k.high && k.stop) this.m.lash = 1; g.say(`작동 실패. ${why}.`, 3.2); return false; } return this.to(TRIGGERED);
  }
  panel(dt, m) { this.maul(dt, m); }

  // ── 6 특수 작동 ── 칸이 크게 흔들리고, 인형을 뜯던 것이 균형을 잃고 문 쪽으로 쏠린다
  shaking(dt, m) {
    const t = this.t, r = this.wheel, g = this.g, a = m.actor, n = (f, s) => sin(t * f + s) * sin(t * f * .37 + s * 2); r.vs += (cos(t * 5.2) * 3.2 * this.dir - r.sway * 9) * dt; r.sway = clamp(r.sway, -.4, .4); if (a) { a.sitK = 0; a.maul = max(0, (a.maul ?? 0) - dt * 3); a.blow = 0; a.wreck.flail = 1.6 * one(t, .3, .5); a.wreck.limp = .3 * one(t, 1.2, .8); } const slide = one(t, 1.75, .6); this.hold(m, 1.35 * slide + .5 * n(6.1, 1) * one(t, .3, .4) * (1 - slide), STAND * (1 - one(t, .3, .6)) + .55 * n(4.7, 2) * (1 - slide), PI - (PI / 2) * one(t, .5, .9) + .9 * n(5.3, 3) * (1 - slide)); m.act = 'spot'; m.stoop = .5;
    m.every('rattle', dt, .22, .42, () => { const c = this.inCar(rnd(-1, 1), -2, rnd(-1, 1)); g.shot('door_bash', { ...c, from: [0, 1, 2, 3], gain: .9, rate: rnd(.7, 1), ref: 34, solid: false, bus: 'machine' }); g.rides.sparks(c.x, c.y + 3.2, c.z, 6); g.quake = max(g.quake ?? 0, .25 * max(0, 1 - m.d / 70)); }, 0);
    if (t > 1.35 && !this.burst) { this.burst = 1; this.want[0] = 1; const c = this.inCar(1.6, -2, 0); g.shot('lock', { ...c, cut: 2, gain: 1.6, ref: 40, solid: false, bus: 'machine' }); g.shot('clang', { ...c, cut: 1, gain: 1.4, rate: .7, ref: 40, solid: false, bus: 'machine' }); g.rides.sparks(c.x, c.y, c.z, 22); } if (t > 2.4) this.to(FALLING);
  }

  // ── 7 추락 ── 문에서 밀려나 바퀴의 테두리에 부딪히고, 튕겨 나온 속도로 땅까지 떨어진다. 중력과 충돌은 monster.js의 fly
  // 떨어질 자리: 사람이 지나다닐 수 있고 트인 곳
  spotFor(z) { const g = this.g, out = z < 5 ? -1 : 1; let best = null, bs = 1e9; for (let x = -162; x <= -155; x += 1) for (const d of [0, 1.2, -1.2, 2.6, -2.6, 4, 6, 8, 10]) { const q = g.nav.at({ x, y: g.world.ground(x, z + d * out, 9)?.y ?? 6, z: z + d * out }, 1); if (!q || q.tight || g.world.resolve({ x: q.x, y: q.y + .1, z: q.z, r: 1.3 })) continue; const s = abs(x + 159.5) + abs(d) * .8; if (s < bs) { bs = s; best = q; } } return best ?? { x: -159.5, y: 6.4, z: z + out * 3 }; }
  launch() {
    const m = this.m, g = this.g, r = this.wheel, a = m.actor, b = m.body, c = this.inCar(1.5, FLOOR, 0); r.i = -1; Object.assign(b, { x: c.x, y: c.y + .1, z: c.z, vy: 0, grounded: false }); m.falling = true; m.act = 'spot'; m.air = { vx: 2.9, vy: 1.4, vz: clamp(r.vs * 1.2, -.8, .8), pass: q => /^ferris|^wheel/.test(q.id ?? '') || q.id === 'play' }; this.goal = this.spotFor(c.z); this.spinT = 0; this.rail = 0; this.hits = 0; this.yaw1 = m.yaw; this.top = c.y; this.fallT = sqrt(2 * max(4, c.y - this.goal.y) / 15) + .25; if (a) { a.glue = true; a.sitK = 0; const w = a.wreck; w.heel = 0; w.lying = 1; w.limp = .7; w.flail = 1.7; } m.sing('rage_star', { cut: 3, gain: 1.5, rate: 1.25, ref: 45, solid: false, raw: true, vital: true }); g.shot('wind', { ...c, gain: .001, length: .1 });
  }
  falling(dt, m) {
    const g = this.g, b = m.body, A = m.air, w = m.actor?.wreck; if (this.rest !== undefined) { this.rest += dt; if (w) { w.limp = .5; w.flail *= 1 - min(1, dt * 6); } if (this.rest > .3 && g.evolve.free(m, true)) { this.rest = undefined; this.to(TRANSFORMING); } return; } if (!A) return; this.spinT += dt; const x0 = b.x; m.fly(dt); m.moved = m.faced = true;
    // 바퀴의 테두리 면(축에서 3.2m)을 지나는 순간. 몸이 닿는 높이면 부딪혀 튕겨 나온다. 그다음은 정해 둔 땅까지의 포물선이다
    if (!this.rail && x0 <= RIM && b.x > RIM) { this.rail = 1; const R = hypot(b.y + 1.2 - 48, b.z - 5), hit = R > 31.5 && R < 39, h = b.y - this.goal.y, vy = hit ? 1.6 : m.air.vy, T = (vy + sqrt(vy * vy + 30 * max(.5, h))) / 15; Object.assign(m.air, { vx: (this.goal.x - b.x) / T, vz: (this.goal.z - b.z) / T, vy }); this.spin0 = this.spinT; this.fallT = this.spinT + T; if (hit) { const s = { x: b.x, y: b.y + 1.3, z: b.z }; g.shot('fall_star', { ...s, cut: 0, gain: 1.7, ref: 45, solid: false, vital: true, bus: 'alarm' }); g.shot('fall_star', { ...s, cut: 2, gain: .8, ref: 30, solid: false, bus: 'alarm', delay: .08 }); g.rides.sparks(s.x, s.y, s.z, 46); g.quake = max(g.quake ?? 0, .5 * max(0, 1 - m.d / 80)); this.wheel.vs += .25 * this.dir; if (m.actor && g.mut.stage('star') < 1) m.actor.wreck.set(1); } }
    if (w) { const p = g.player.body, face = atan2(p.x - this.goal.x, p.z - this.goal.z), k = clamp(this.spinT / this.fallT); m.yaw = this.hits ? face : this.yaw1 + wrap(face - this.yaw1) * k; const c = cos(m.yaw), n = sin(m.yaw), turns = TAU * (this.fallT > 1.9 ? 1 : 0) + PI / 2, u = this.hits ? 1 : k < .2 ? k * .6 : .12 + .88 * (k - .2) / .8; w.tip.setFromAxisAngle(this.ax.set(-c, 0, n), turns * u); if (!this.hits) w.tip.premultiply(this.q.setFromAxisAngle(this.ax.set(n, 0, c), sin(k * PI) * .5 * this.dir)); w.lying = 1; }
  }
  // 땅에 처음 부딪혔다. 무게가 있어서 조금만 튄다
  struck(v) {
    const m = this.m, g = this.g, b = m.body, near = max(0, 1 - m.d / 85); this.hits++; if (m.air) { m.air.vy = min(m.air.vy, 2.7); m.air.vx *= .35; m.air.vz *= .35; } const s = { x: b.x, y: b.y + .5, z: b.z }; if (this.hits > 1) { g.shot('slam', { ...s, gain: .8, rate: .8, ref: 20, solid: false }); g.rides.dust(b.x, b.y, b.z, .8); return; }
    this.speed = v; g.shot('fall_star', { ...s, cut: 1, gain: 2, ref: 45, solid: false, vital: true, bus: 'alarm' }); g.shot('drop', { ...s, gain: 1.2, rate: .45, ref: 30, solid: false, vital: true }); g.shot('fall_star', { ...s, cut: 2, gain: 1, ref: 26, solid: false, bus: 'alarm', delay: .3 }); g.quake = max(g.quake ?? 0, .5 + 1.5 * near); g.scares.hit?.(.2 * near); g.rides.dust(b.x, b.y, b.z, 2.4); g.rides.dust(b.x, b.y, b.z, 1.2); g.rides.sparks(b.x, b.y + .3, b.z, 24); this.shards(b); if (m.actor && g.mut.stage('star') < 1) m.actor.wreck.set(1, true); m.actor.wreck.soot = max(m.actor.wreck.soot, .35);
  }
  landed(v) { const m = this.m; if (!this.hits) this.struck(max(v, 6)); m.air = null; this.rest = 0; }
  // 가면에서 떨어져 나간 조각. 땅에 남아 있다가 멀어지면 사라진다
  shards(b) { const g = this.g; if (this.bits) g.scene.remove(this.bits); const q = this.bits = shape(g.mats, L => { for (let i = 0; i < 13; i++) { const a = rnd(0, TAU), r = rnd(.5, 2.6), x = sin(a) * r, z = cos(a) * r, s = rnd(.05, .15), y = (g.world.ground(b.x + x, b.z + z, b.y + .6)?.y ?? b.y) - b.y + .012; L.poly([[x, y, z], [x + s, y + rnd(0, .03), z + rnd(-.03, .05)], [x + s * .4, y + rnd(.01, .05), z + s]], [0xc8b48a, 0xb09a70, 0x7a2f3a][i % 3]); } }); q.position.set(b.x, b.y, b.z); g.scene.add(q); }

  // ── 8 변이 ── 누운 자세를 그대로 넘겨주고, 같은 자리에서 이어진다
  transform() {
    const m = this.m, g = this.g, w = m.actor.wreck, s = g.mut.rec('star'), h = m.actor.spec.height * .5 * (m.actor.R.size ?? 1), c = cos(m.yaw), n = sin(m.yaw), was = s.stage; m.body.x += n * h; m.body.z += c * h; const y = g.world.ground(m.body.x, m.body.z, m.body.y + .8)?.y; if (y !== undefined) m.body.y = y; m.body.grounded = true; m.falling = false; m.aboard = false; m.actor.glue = false; m.air = null; // 기준점을 몸 가운데에서 발뒤꿈치로 옮긴다
    g.mut.leap(m, s, { ride: 'wheel', scene: 'plunge', kind: 'fall', at: { from: max(1, was), tip: w.tip.clone() }, dir: [-n, -c] }); this.lights(true);
  }
  changing(dt, m) { if (m.mode === 'evolve' || this.g.evolve.on) return; this.to(MUTATED); }
  // 바퀴의 등이 불규칙하게 깜빡인다. 1초에 세 번을 넘지 않는다
  lights(on) { const g = this.g; if (!on) { for (const k of ['pl_a', 'pl_b']) g.unlight(k); this.lamps = null; return; } const b = this.m.body; this.lamps = [g.light('pl_a', { x: -164.6, y: b.y + 7, z: b.z + 2, color: 0xffd0a0, power: 0, own: 1 }), g.light('pl_b', { x: -165, y: b.y + 5, z: mix(b.z, 5, .45), color: 0xff9a7a, power: 0, own: 1 })]; }
  flicker(E, dt) { if (!this.lamps) return; const t = E.age, soft = comfort.steady || comfort.soft, n = s => { const k = floor(t * 2.6 + s), v = sin(k * 12.9898 + s * 78.2) * 43758.5; return v - floor(v); }, dark = E.step === 'dark'; this.lamps.forEach((L, i) => { const want = dark ? 0 : soft ? .5 : n(i * 3.7) > .52 ? 1.7 - i * .4 : .05; L.power += (want - L.power) * min(1, dt * 22); }); if (!soft && !dark && n(9) > .8 && (this.buzz ?? 0) < t) { this.buzz = t + .8; E.g.shot('ratchet', { x: -165, y: E.m.body.y + 6, z: E.m.body.z, gain: .35, rate: 3, length: .15, ref: 9, solid: false, bus: 'alarm' }); } if (E.step === 'show') this.buzz = 0; }

  // ── 9 4차 변이 ── 보이면 곧바로 덤비고, 보이지 않으면 마지막으로 본 곳부터 뒤진다
  sight(m) { const g = this.g, b = m.body, p = g.player.body; return !g.hidden && m.d < 95 && clear(g.world, { x: b.x, y: b.y + 1.9, z: b.z }, { x: p.x, y: p.y + 1.45, z: p.z }, { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .2 }); }
  mutated(dt, m) { const g = this.g; if (this.t > .35 && !g.cine.out(this)) return; if (this.demo && this.t > .5 || this.t > .35 && (this.sight(m) || m.tracking)) { if (!m.tracking || m.mode === 'chase') { const p = g.player.body; m.mem = { x: p.x, y: p.y, z: p.z, vx: g.player.vx, vz: g.player.vz }; m.lastSaw = m.life; m.eyes.aware = 1.1; m.hunts++; m.enter('spot', { for: .7 }); m.fixate = 0; } return this.to(CHASE); } if (this.t < .1) { const q = this.last; m.enter('probe', { goal: { x: q.x, y: q.y, z: q.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; } if (this.t > 90 || OVER.has(m.mode) && this.t > 25) this.reset(); }
  // ── 10 추격 ── 음악은 쫓는 동안만 크고, 놓치면 가라앉는다. 포기하면 사건이 끝난다
  raging(dt, m) { const g = this.g, e = g.ear(); this.music?.at(e.x, e.y, e.z); const hot = m.tracking, seek = !OVER.has(m.mode); this.music?.set(hot ? .8 : seek ? .22 : 0, hot ? .2 : 2.5); if (hot) this.music?.speed(1 + .06 * clamp(1 - m.d / 20), .3); this.quiet = seek ? 0 : this.quiet + dt; if (this.quiet > 3) { if (this.demo) return; this.reset(); } }

  // ── 표시창 ── 전원, 운행, 탑승 칸의 자리, 흔들림, 비상 문. 실제 바퀴의 값을 그대로 그린다
  screen(dt) {
    if ((this.drawIn -= dt) > 0) return; this.drawIn = .16; const g = this.g, e = g.eye, r = this.wheel, k = r.kit.at(); if (hypot(e.x - k.x, e.z - k.z) > 16) return; const x = this.pen, V = g.view, on = r.on, h = r.height, K = this.ok, load = r.i, T = (s, X, Y, c = '#d9c9a0', z = 25, al = 'left') => { x.font = `${z}px "Do Hyeon", sans-serif`; x.fillStyle = c; x.textAlign = al; x.fillText(s, X, Y); }, G = '#7dffa0', Rd = '#ff6a50', D = '#6d6a5e'; x.fillStyle = '#0d1211'; x.fillRect(0, 0, 512, 352); x.strokeStyle = '#3a4038'; x.lineWidth = 4; x.strokeRect(5, 5, 502, 342);
    if (!on) { T(r.dead ? '고장' : '전원 없음', 256, 165, Rd, 46, 'center'); T(r.dead ? '조작반을 고쳐야 한다' : '매표소의 작동 장치를 올릴 것', 256, 215, D, 25, 'center'); this.face.userData.tex.needsUpdate = true; return; }
    const cx = 122, cy = 160, R = 88; x.lineWidth = 3; x.strokeStyle = '#4a5048'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); const yOf = q => cy - (q - 48) / 36 * R; x.fillStyle = K.high ? 'rgba(125,255,160,.28)' : 'rgba(255,190,90,.2)'; const y0 = yOf(PLUNGE.high + 9.15), y1 = yOf(PLUNGE.low + 9.15); x.fillRect(cx - R - 14, y0, R * 2 + 28, y1 - y0); for (let i = 0; i < 20; i++) { const c = V.carAt(i), X = cx - (c.z - 5) / 36 * R, Y = yOf(c.y), q = i === load; x.fillStyle = q ? (g.time % .6 < .4 ? Rd : '#ffd0a0') : '#8a8674'; x.beginPath(); x.arc(X, Y, q ? 12 : 5, 0, TAU); x.fill(); } T(load < 0 ? '빈 칸' : `${load + 1}번`, cx, cy + 9, load < 0 ? D : '#ffd0a0', 30, 'center');
    const row = (n, a, b, c) => { T(a, 250, 46 + n * 43, D, 23); T(b, 490, 46 + n * 43, c, 26, 'right'); }, turn = abs(r.w) > .006; row(0, '전원', '켜짐', G); row(1, '운행', turn ? r.w > 0 ? '정회전' : '역회전' : '정지', turn ? '#ffc870' : G); row(2, '탑승 칸 높이', load < 0 ? '없음' : `${round(max(0, h))}m`, load >= 0 && K.high ? G : '#ffc870'); row(3, '흔들림', K.swing ? '큼' : '작음', K.swing ? G : D); x.fillStyle = '#23281f'; x.fillRect(250, 188, 240, 10); x.fillStyle = K.swing ? G : '#ffc870'; x.fillRect(250, 188, 240 * clamp(abs(r.sway) / .4), 10); row(4, '비상 제동', r.hard && !r.goal ? '작동' : '대기', r.hard && !r.goal ? '#ffc870' : D);
    const live = g.time < this.noteFor, ready = this.i === PANEL && K.stop && K.high && K.swing; x.fillStyle = live ? this.bad ? '#5a1a14' : '#15512c' : ready ? '#1d6a38' : '#1d211c'; x.fillRect(16, 268, 480, 66); if (this.doll && !live && !ready) { x.fillStyle = this.doll.left > .35 ? '#4a5a3a' : '#7a2a1c'; x.fillRect(16, 268, 480 * this.doll.left, 66); } T(live ? this.note : ready ? '비상 문 준비됨' : this.doll ? `인형 ${round(this.doll.left * 100)}% 남음` : '비상 문 대기', 256, 310, live || ready || this.doll ? '#fff2d0' : D, live && this.note.length > 17 ? 23 : 32, 'center'); this.face.userData.tex.needsUpdate = true;
  }

  // ══ 맵 둘러보기 ══ 위의 상태 기계를 그대로 쓰고, 플레이어의 손만 대신한다. 저장하지 않는다
  sync() { if (!this.demo || !this.bar) return; const D = this.demo, n = D.miss ? 8 : STEPS.findLastIndex((s, i) => i < 8 && this.i >= s[2]); this.chips.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); this.loopB.setAttribute('aria-pressed', !!D.loop); this.line.textContent = D.lost ? '속은 것을 알고 플레이어를 쫓아온다' : { [NORMAL]: '승강장에 선다', [DECOY]: '칸에 인형을 앉히고 멀리 물러난다', [LURED]: '인형을 사람으로 알고 승강장으로 온다', [BOARDING]: '문턱을 넘어 칸에 올라탄다', [ABOARD]: D.miss ? '아무도 조작하지 않으면 인형을 다 부순다' : '사람인 줄 알고 인형을 물어뜯는다', [PANEL]: '그동안 칸을 올려 급히 세운다', [TRIGGERED]: '비상 문이 열리고 균형을 잃는다', [FALLING]: '바퀴에 부딪히고 땅으로 떨어진다', [TRANSFORMING]: '쓰러진 자리에서 4차까지 변한다', [MUTATED]: '플레이어를 찾는다', [CHASE]: '마지막으로 본 곳까지 쫓아온다' }[this.i]; }
  async show(m) { const g = this.g, G = g.gallery; if (this.demo) return; m = await G.fetch('star'); if (!m) return; this.demo = { m, loop: false, stage: g.mut.stage('star'), pos: { ...g.player.body, yaw: g.player.yaw }, turn: g.view.turn }; G.m = m; G.wild = true; G.open = true; this.bar.hidden = false; g.stage.el.classList.add('plunging'); $('zoo').setAttribute('aria-pressed', true); this.play(0); }
  close(back = true) { const D = this.demo, g = this.g; if (!D) return; this.stopAll(); this.demo = null; D.m.vanish(); g.gallery.wild = false; g.gallery.m = null; g.gallery.open = false; g.mut.force('star', D.stage); this.bar.hidden = true; g.stage.el.classList.remove('plunging'); $('zoo').setAttribute('aria-pressed', false); if (back) g.player.teleport(D.pos); }
  // 직접 해 보기: 승강장 앞에 서고, 스타페이스는 광장 쪽에 풀려 있다
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('star', 1); g.view.wheel(0); g.player.teleport({ x: -161.2, y: 9, z: 5, yaw: PI / 2 }); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = 0; if (!this.come(m)) return g.gallery.free(); g.ui.say('칸에 인형을 앉히고, 조작반 쪽으로 물러나 기다린다.', 6); }
  stopAll() { const g = this.g, m = this.demo?.m; if (g.evolve.on) g.evolve.stop(); this.clearDoll(); this.hop = null; if (this.on) this.reset(); this.kept = 0; this.eat = this.turned = this.cried = 0; this.blow = null; this.rest = undefined; this.ready = false; this.pause = 0; if (m) { this.loose(m); m.air = null; m.rage = 0; m.actor.wreck.split?.(null); } const r = this.wheel; r.goal = r.w = r.sway = r.vs = r.hard = 0; r.i = -1; r.cool = 0; r.s.hurt = 0; this.noteFor = 0; this.car = -1; this.open = [0, 0]; this.want = [0, 0]; g.view.doors(-1); if (this.bits) { g.scene.remove(this.bits); this.bits = null; } this.music?.set(0, .2); this.lights(false); g.scares.power = 1; }
  // n번째 단계부터 재생한다. 앞 단계의 결과를 순서대로 갖춘 다음 이어서 돌린다
  play(n) {
    const g = this.g, D = this.demo, m = D.m, p = g.player, r = this.wheel, V = g.view, goal = STEPS[n][2]; if (!D) return; this.stopAll(); Object.assign(D, { at: n, t: 0, path: null, run: 0, wait: 0, idle: false, lost: 0, miss: STEPS[n][0] === 'miss' }); m.vanish(); g.mut.force('star', 1); V.wheel(0); g.nav.jobs.length = 0; p.pitch = 0; const star = (q, mode, o = {}) => { m.appear(q, mode, { life: 1e6, stage: 2, ...o }); g.mut.wear(m, true); }, k = r.post, post = () => p.teleport({ x: k.x, y: k.y + .1, z: k.z, yaw: atan2(-(-168 - k.x), -(5 - k.z)) });
    if (goal === DECOY) { p.teleport({ x: DECK.x - .1, y: DECK.y + .05, z: 6.3, yaw: PI / 2 }); return this.sync(); } post(); this.seat(true); if (goal === LURED) { this.enterStar(m); return this.sync(); }
    star({ x: DECK.x, y: DECK.y, z: 5 }, 'idle', { yaw: -PI / 2 }); this.m = m; this.to(LURED); this.to(BOARDING); if (goal === BOARDING) return this.sync(); const c = this.inCar(0, FLOOR, STAND); Object.assign(m.body, c); m.yaw = PI; this.to(ABOARD); this.want[0] = this.open[0] = 0; if (goal === ABOARD) { if (D.miss) { this.eat = PLUNGE.eat * .6; this.doll.set(.58); } return this.sync(); } this.eat = PLUNGE.eat * .25; this.doll.set(.24); this.to(PANEL); if (goal === PANEL) return this.sync();
    this.eat = PLUNGE.eat * .6; this.doll.set(.58); V.wheel(-1.34); r.hard = 1; r.sway = .3; r.vs = .3; V.cars[this.car].rotation.x = .4; this.hold(m, 0, STAND, PI); m.actor.place(m.body.x, m.body.y, m.body.z, PI); r.tick(0); this.to(TRIGGERED); if (goal === TRIGGERED) return this.sync();
    this.to(FALLING); const q = this.goal; Object.assign(m.body, { x: q.x, y: q.y + .02, z: q.z }); m.yaw = atan2(k.x - q.x, k.z - q.z); m.actor.wreck.tip.setFromAxisAngle(this.ax.set(-cos(m.yaw), 0, sin(m.yaw)), PI / 2); this.hits = 1; m.air = null; this.open[0] = this.want[0] = 1; this.shards(m.body); m.actor.wreck.set(1, true); if (goal === TRANSFORMING) { this.rest = 1; return this.sync(); }
    this.i = TRANSFORMING; this.log.push([+g.time.toFixed(2), STATES[TRANSFORMING]]); g.mut.force('star', 4); this.loose(m); m.enter('probe', { goal: { ...p.body, loud: 1 }, there: 0 }); g.mut.wear(m, true); this.to(MUTATED); this.sync();
  }
  // 바퀴의 다리 옆에서 걸어온다
  enterStar(m) { const g = this.g, q = g.nav.at({ x: -172, y: 6.4, z: -13 }, 3) ?? { x: -172, y: 6.4, z: -13 }; m.appear(q, 'idle', { life: 1e6, stage: 2, yaw: 1.2 }); g.mut.wear(m, true); this.m = m; this.to(LURED); }
  // 손을 대신한다: 앉고, 두드리고, 내리고, 걸어가고, 단추를 누른다
  auto(input, dt) {
    const i = input.read(), g = this.g, D = this.demo, p = g.player, r = this.wheel, m = D.m; D.t += dt; D.yaw = (D.yaw ?? 0) * (1 - min(1, dt * .25)) - i.look.x; D.pitch = clamp((D.pitch ?? 0) * (1 - min(1, dt * .25)) - i.look.y, -.8, .8); if (D.wait > 0) D.wait -= dt; if (D.idle) { p.yaw -= i.look.x; p.pitch = clamp(p.pitch - i.look.y, -1.2, 1.2); p.vx = p.vz = 0; return true; } const look = (q, k = 3) => { const e = g.eye, a = atan2(-(q.x - e.x), -(q.z - e.z)) + D.yaw, t = clamp(atan2(q.y - e.y, hypot(q.x - e.x, q.z - e.z)) + D.pitch, -1.2, 1.2); p.yaw += wrap(a - p.yaw) * min(1, dt * k); p.pitch += (t - p.pitch) * min(1, dt * k); }, chest = () => ({ x: m.body.x, y: m.body.y + 1.5, z: m.body.z });
    const walk = (q, v) => { if (!D.path) { D.path = g.nav.now(p.body, q).path?.map(c => ({ x: c.x, y: c.y, z: c.z })) ?? [q]; D.leg = 1; D.path.push(q); } this.stroll(D, dt, v); }, flee = v => { if (!D.run) { D.run = 1; D.path = null; } if (!D.path || D.leg >= D.path.length) { D.path = this.flee(m); D.leg = 1; } this.stroll(D, dt, v); };
    if (D.lost) { if (D.run || this.hop === null && m.live && !m.air) flee(5.6); else { p.vx = p.vz = 0; look(chest(), 5); } return true; }
    if (this.i === NORMAL) { p.vx = p.vz = 0; look({ x: -168, y: 9.8, z: 4.2 }); if (D.t > .8) this.place(); return true; }
    if (this.i === DECOY) { if (this.t < 3.2) { p.vx = p.vz = 0; look(this.doll.face); return true; } walk(r.post, 4.4); if (D.leg >= D.path.length || hypot(p.body.x - r.post.x, p.body.z - r.post.z) < 1) { D.path = null; this.enterStar(m); } return true; }
    p.vx = p.vz = 0; if (this.i >= LURED && this.i <= ABOARD) { look(chest(), 3); return true; } if (this.i === PANEL) { const c = g.view.carAt(this.car), h = r.height; look({ x: c.x, y: c.y - 1.9, z: c.z }, 3); if (this.t > 1.4 && r.cool <= 0) { if (!r.goal && abs(r.w) < .006 && h < PLUNGE.low + 3) { this.acts(r)[1][1](); } else if (r.goal && h > 25) this.acts(r)[1][1](); else if (!r.goal && abs(r.w) < .006 && abs(r.sway) > .22) this.special(); } return true; }
    if (this.i === TRIGGERED || this.i === FALLING) { look(chest(), 7); return true; } if (this.i === TRANSFORMING) { if (!g.evolve.on) look(chest(), 5); return true; }
    if (this.i === MUTATED) { look(chest(), 4); return true; } if (this.i === CHASE) { if (this.t > .5) flee(6); else look(chest(), 6); return true; } return true;
  }
  // 길을 따라 걷는다. 벽을 지나가지 않는다
  stroll(D, dt, v) { const g = this.g, p = g.player, b = p.body, c = D.path[D.leg]; if (!c) { p.vx = p.vz = 0; return; } const dx = c.x - b.x, dz = c.z - b.z, L = hypot(dx, dz); if (L < .5 || (D.stuck ?? 0) > 1.2) { D.leg++; D.stuck = 0; return; } const px = b.x, pz = b.z; g.world.move(b, dx / L * min(L, v * dt), dz / L * min(L, v * dt), dt); p.vx = dx / L * v; p.vz = dz / L * v; D.stuck = hypot(b.x - px, b.z - pz) < v * dt * .3 ? (D.stuck ?? 0) + dt : 0; p.eyeY = (p.eyeY ?? b.y) + (b.y - (p.eyeY ?? b.y)) * min(1, dt * 14); const m = D.m, back = (this.i === CHASE || D.lost) && this.t % 3.4 > 2 ? m.body : null, a = back ? atan2(-(back.x - b.x), -(back.z - b.z)) : atan2(-dx, -dz); p.yaw += wrap(a + D.yaw - p.yaw) * min(1, dt * 5); p.pitch += ((back && back !== m.body ? .3 : 0) + D.pitch - p.pitch) * min(1, dt * 3); if ((D.step = (D.step ?? 0) - v * dt) < 0) { D.step = v > 5 ? 2.3 : 1.5; g.shot('step_stone', { ...g.ear(), gain: v > 5 ? .35 : .2, bus: 'machine' }); g.noise(v > 5 ? 20 : 8, b, 'step'); } }
  flee(m) { const g = this.g, b = g.player.body, a0 = atan2(b.x - m.body.x, b.z - m.body.z); for (const o of [0, .5, -.5, 1, -1, 1.5, -1.5, 2.2]) { const q = g.nav.at({ x: b.x + sin(a0 + o) * 34, y: b.y, z: b.z + cos(a0 + o) * 34 }, 3); if (!q) continue; const w = g.nav.now(b, q, { limit: 6000 }); if (w.reached) return w.path.map(c => ({ x: c.x, y: c.y, z: c.z })); } return [b, b]; }
  watch(dt) { const D = this.demo, m = D.m, g = this.g; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE || D.lost && !this.on) { const near = m.d < 2.1 && m.live; if (near || this.t > 15) this.done(); } else if (this.i === NORMAL && D.t > 25 && !D.idle) this.play(D.at); }
  done() { const D = this.demo; if (D.loop) return this.play(D.at); this.music?.set(0, .8); const g = this.g; g.ui.black(.5); this.stopAll(); D.m.vanish(); D.idle = true; this.sync(); this.line.textContent = '끝났다. 단계를 누르면 그 자리부터 다시 볼 수 있다'; }
}
