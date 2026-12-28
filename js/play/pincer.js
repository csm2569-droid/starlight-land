// 여럿이와 대형 집게: 후반의 보스 사건. 인형의 집 작업실에서 마네킹의 머리를 떼어 받침대에 올리고, 전원과 작동 조건, 안전핀을 맞춘 다음 종을 울려 여럿이를 부른다. 여럿이는 머리를 탐내 제 발로 온다. 작동 범위에 들어왔을 때 바깥 패널에서 집게를 내리면 붙잡혀 해체되고, 흩어진 부품이 저희끼리 다시 붙어 4차로 변한다
//   발견 → 준비 → 조건 충족 → 작동 가능 → 유인 → 접근 → 범위 안 → 패널 접근 → 작동 → 붙잡음 → 해체 → 재결합 → 4차 → 추격 → 완료. 단추 하나로 모습이 바뀌지 않는다
//   집게가 내려오는 동안에도 여럿이는 빠져나갈 수 있고, 범위가 비어 있으면 집게는 빈손으로 올라온다. 붙잡았는지는 그 순간의 실제 자리(inZone)로 정한다
//   떨어지는 부품은 원래 모델의 뼈다(monsters/pieces.js). 바닥에 누운 바로 그 팔과 머리가 끌려와 다시 붙는다. 갈고리도 집게에서 떨어진 것이 그대로 다리가 된다(monsters/talons.js)
//   피나 상처는 없다. 터지는 것은 솔기이고, 나오는 것은 솜과 단추와 실이다
// 준비 단계와 자리는 data/dolls.js, 물건은 pincerkit.js, 변이 몸짓은 monsters/morphosis.js의 doll_claw, 겉모습은 monsters/wreck.js의 EX.doll, 추격의 발놀림은 hunters.js의 Doll.fury
// 저장은 g.state.pincer: i 상태, got 거쳐 간 상태, prep 끝낸 준비 단계, head 머리의 자리 { st, x, y, z }, broke 집게가 부서졌는지, look 새 외형, ai 새 움직임, bout 붙잡힌 횟수
import * as THREE from 'three';
import { Affair, clampTo as clamp, pick, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { gauge, power } from './crushkit.js';
import { Grip, Head, NECK, RIG, bell, board, cradle, dummy, gantry, pin, plateSign, rack } from './pincerkit.js';
import { shape } from './shape.js';
import { Shard } from './wreckage.js';
import { GRAB, LURES, PINCER, PREP } from '../data/dolls.js';
import { ITEMS } from '../data/story.js';
import { Stick, tear } from '../monsters/pieces.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, PI } = Math, TAU = PI * 2, one = (u, at, w) => ease(clamp((u - at) / w, 0, 1)), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const STATES = ['UNKNOWN', 'FOUND', 'PREPARING', 'CONDITIONS_MET', 'CLAW_READY', 'LURING', 'APPROACHING', 'IN_ZONE', 'PLAYER_AT_PANEL', 'CLAW_OPERATED', 'GRABBED', 'DISMANTLED', 'TRANSFORMING', 'STAGE_4', 'CHASE', 'EVENT_COMPLETE'];
const [UNKNOWN, FOUND, PREPARE, READY, ARMED, LURING, COMING, INSIDE, PANEL, OPERATED, GRABBED, APART, MORPH, MUTATED, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = { [LURING]: [ARMED], [COMING]: [LURING, ARMED], [INSIDE]: [ARMED], [PANEL]: [ARMED], [OPERATED]: [ARMED], [GRABBED]: [ARMED], [APART]: [ARMED], [CHASE]: [MUTATED] };
export const STEPS = [['prep', '준비', FOUND], ['lure', '유인', COMING], ['zone', '범위 안', INSIDE], ['claw', '집게', OPERATED], ['tear', '해체', GRABBED], ['morph', '재결합', MORPH], ['chase', '추격', CHASE]];
const O = { x: PINCER.at[0], y: PINCER.y, z: PINCER.at[1] }, SEAT = [.66, .34], KNOWS = new Set(['alert', 'probe', 'search', 'idle', 'patrol', 'back', 'defend']), room = p => p.x > 113 && p.x < 155.5 && p.z > -88.5 && p.z < -52 && p.y > 3.5 && p.y < 13;
// 붙잡은 뒤의 시간표(초). 닫히고, 톱니가 감기며 들어 올리고, 솔기가 하나씩 터진다. 마지막에 힘을 이기지 못한 갈고리가 집게에서 떨어진다
export const GRIP = { shut: .16, wind: [1.2, 1.9, 2.6], lift: 1.05, tear: [[3.6, 'armP', -1], [4.25, 'headC', 0], [4.8, 'armX', 1], [5.45, 'legL', -1], [5.7, 'legR', 1], [6.35, 'headB', 1], [6.75, 'armB', 1], [6.95, 'armK', 1], [7.45, 'headA', -1]], snap: 8.3, end: 9.6 };
export const DROP = [.9, 3.5]; // 집게가 내려오기 시작해서 다 내려올 때까지 [시작, 걸리는 시간]

export class Pincer extends Affair {
  constructor(g) { super(g, { key: 'pincer', who: 'doll', states: STATES, back: BACK, steps: STEPS, label: '여럿이 대형 집게' }); this.s.prep ??= {}; this.did = new Set(); this.sus = 0; this.bits = []; this.fall = []; this.build(); this.bar(); this.resume(); }
  get busy() { return this.i >= COMING && this.i < DONE; } get on() { return this.i >= LURING && this.i < DONE; }
  // 이야기에서는 유령열차의 일이 끝난 뒤, 중앙 광장으로 돌아가기 전에 시작한다
  get live() { const g = this.g; return !g.story || g.debuts?.done('doll') !== false && (g.has('key_castle') || !!g.state.got?.includes('key_castle')) && g.rail?.open !== false; }
  // 중앙 광장의 사건이 시작될 수 있는지 (echo.js)
  get open() { const g = this.g; return this.over || g.flag('plaza') || g.flag('below'); }
  // 이 사건이 끝나기 전에는 다른 놀이기구로 여럿이가 4차까지 가지 않는다 (mutate.js)
  get keeps() { return !!this.g.story && !this.open; }
  resume() {
    const g = this.g, i = this.s.i, s = this.s; if (s.broke) this.grip.gone = 1; this.setHead(); if (!g.story) return; if (this.fresh && (g.flag('plaza') || g.flag('below'))) { this.i = DONE; this.keep(); return; }
    if (!i || i === DONE || i <= ARMED) { this.i = i; return; } this.i = ARMED; if (i >= MORPH || s.broke || g.mut.rec('doll').evo?.scene === 'pincer') { this.i = MUTATED; this.again = 1; s.broke = 1; this.grip.gone = 1; } // 부르던 중이었으면 머리는 그대로 있고, 종을 다시 울리면 된다
  }

  // ── 물건 ──
  build() {
    const g = this.g, me = this, C = g.carousel, K = (id, x, z, yaw = 0) => C.kit('pn_' + id, x, O.y, z, yaw, { range: 48 }), k = this.kits = { rig: K('rig', O.x, O.z), plate: K('plate', 145.85, -76.4, -PI / 2), cradle: K('cradle', O.x + SEAT[0], O.z + SEAT[1]), panel: K('panel', ...PINCER.panel, PINCER.panelYaw), bell: K('bell', PINCER.panel[0] - .5, PINCER.panel[1] - 1.15, PINCER.panelYaw), rack: K('rack', 150.2, -83.6, 0) }; gantry(k.rig); rack(k.rack); plateSign(k.plate); const D = this.dev = { cradle: cradle(k.cradle), panel: board(k.panel), bell: bell(k.bell) }, MAKE = { dummy, gauge, power: q => power(q, '집게 동력'), pin };
    for (const p of PREP) if (p.at && !k[p.kit]) { k[p.kit] = K(p.kit, ...p.at, p.yaw); D[p.kit] = MAKE[p.kit](k[p.kit]); } this.grip = new Grip(g, O); this.head = new Head(g); this.post = k.panel.at(0, 0, 1); this.cam = null; g.nav.clear(); this.debris();
    const free = () => !me.demo && me.live, sp = (kit, id, p, r, o) => kit.spot('pn_' + id, p, r, Object.assign(o, { reach: 2.4 })), at = { plate: [0, .92, .02], cradle: [0, .78, 0], power: [0, 1.2, .15], gauge: [0, .88, .12], pin: [0, .75, .15] };
    for (const p of PREP) if (p.kit !== 'dummy') sp(k[p.kit], p.id, at[p.kit] ?? [0, .9, .1], p.id === 'seat' ? .32 : .36, { name: p.thing, on: () => free() && !(p.id === 'seat' && me.i >= COMING), get verb() { return me.done(p.id) ? '조사하기' : p.verb; }, act: () => me.touch(p) });
    const H = PREP.find(p => p.kit === 'dummy'); sp(k.dummy, 'dummy', [0, 1.62, 0], .3, { name: H.thing, on: () => free() && me.head.st === 'on', get verb() { return me.done('look') ? H.verb : '조사하기'; }, act: () => me.touch(H) }); const hp = this.hp = { x: 0, y: -99, z: 0 }; g.spots.push({ id: 'pn_head', r: .3, reach: 2.5, pos: hp, local: [0, 0, 0], kit: { o: {}, at: () => hp }, name: H.thing, verb: '들기', on: () => free() && me.head.st === 'free' && !me.held, act: () => me.lift() });
    sp(k.panel, 'face', D.panel.spots.face, .3, { name: '집게 조작 패널', verb: '조사하기', on: free, act: () => g.say(me.s.broke ? '화면에 "갈고리 없음"이라고 떠 있다.' : me.met ? '바닥의 노란 원 안에 하중이 있을 때 덮개를 열고 작동 단추를 누른다. 비어 있으면 집게는 빈손으로 올라온다.' : '"준비되지 않음." 점검표에 적힌 것부터 맞춰야 한다.', 5.5) });
    sp(k.panel, 'fire', D.panel.spots.red, .15, { name: '집게 작동 단추', get verb() { return me.lid ? '누르기' : '덮개 열기'; }, on: () => free() && !me.s.broke && me.i < OPERATED, act: () => me.fire(), more: () => me.lid ? [['Q', '덮개 닫기', () => { me.lid = 0; me.snd(k.panel, 'lock', { cut: 0, gain: .5 }); }]] : [] });
    sp(k.bell, 'bell', [0, 1.05, .2], .3, { name: LURES.bell.name, verb: '울리기', on: () => free() && me.i <= LURING, act: () => me.ring() }); this.whir = g.loop('gears', { bus: 'machine', ref: 6, solid: false, tone: 2200 }).at(O.x, O.y + 4.4, O.z); this.lidK = this.pinK = this.armK = 0;
  }
  snd(k, name, o = {}) { const p = k.at ? k.at(0, .8, .1) : k; return this.g.shot(name, { ...p, bus: 'machine', ref: 4, gain: .7, solid: false, send: .4, ...o }); }
  boom(name, o = {}) { return this.g.shot(name, { x: O.x, y: O.y + (o.up ?? this.grip.h), z: O.z, bus: 'machine', ref: 10, gain: .8, solid: false, send: .6, ...o }); }

  // ── 마네킹의 머리 ── 떼면 손에 들린다. 놓거나 던질 수 있고, 바닥에서 구르며, 떨어진 자리는 저장된다. 받침대에 올리면 걸린다
  get held() { return this.head.st === 'held'; }
  seatAt() { return this.kits.cradle.at(0, .66 + .18 - .03, 0); }
  neckAt() { return this.kits.dummy.at(NECK[0], NECK[1] + .19, NECK[2]); }
  setHead() { const s = this.s.head, H = this.head; if (this.s.broke) { H.st = 'gone'; H.m.visible = false; return; } if (this.done('seat')) return H.put(this.seatAt(), -PI / 2 - .5, 'seat'); if (this.done('head')) { if (s?.st === 'held' && this.g.story) { H.st = 'held'; if (!this.g.has('dc_head')) this.g.state.items.dc_head = 1; return; } if (s && s.y > O.y - 2) return H.put({ x: s.x, y: s.y, z: s.z }, 0, 'free'); const q = this.kits.dummy.at(.55, .14, .5); return H.put(q, .6, 'free'); } H.put(this.neckAt(), this.kits.dummy.o.yaw ?? .35, 'on'); }
  jot() { const H = this.head, p = H.m.position; this.s.head = { st: H.st, x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2) }; if (this.g.story) this.g.dirty(); }
  lift() { const g = this.g; if (this.held) return; this.head.st = 'held'; if (g.story && !g.has('dc_head')) g.give('dc_head', this.head.m.position); this.jot(); g.hint('pn_head', '머리를 들고 있다. 받침대에 올리거나, 던지기로 내려놓을 수 있다.'); }
  // 던지기 단추(toss.js). 천천히 가면 앞에 내려놓는다
  throw() {
    const g = this.g, e = g.eye, d = g.lookDir; if (!this.held || g.frozen || g.hidden) return false; if (g.story) g.spend('dc_head'); const v = d.y < -.5 ? 1.2 : 5.6, L = hypot(d.x, d.z) || 1, a = { x: e.x + d.x / L * .1, y: e.y - .3, z: e.z + d.z / L * .1, r: .16 }; a.x += d.x / L * .42; a.z += d.z / L * .42; g.world.resolve(a); this.head.throw(V3(a.x, a.y, a.z), V3(d.x * v, d.y * v + 1.2, d.z * v)); this.jot(); this.snd(a, 'rabbit_cloth', { cut: 1, gain: .3, rate: 1.4 }); return true;
  }
  drops() { const g = this.g, p = g.player.body; if (!this.held) return; if (g.story) g.spend('dc_head'); this.head.put({ x: p.x, y: p.y + .14, z: p.z }, 0, 'free'); this.jot(); }
  heads(dt) {
    const H = this.head, g = this.g, p = H.m.position; if (H.st === 'held') { if (g.story && !g.has('dc_head')) return this.drops(); if (this.cam) H.hold(this.cam, g.time); return; } if (H.st !== 'free') { this.hp.y = -99; return; }
    const was = H.still > .4; if (!H.step(dt, v => { if ((this.clunk ?? 0) > g.time) return; this.clunk = g.time + .12; const at = { x: p.x, y: p.y, z: p.z }; g.shot('drop', { ...at, bus: 'machine', cut: floor(rnd(0, 2)), gain: clamp(v / 5, .15, .8), rate: rnd(1.1, 1.35), ref: 5 }); g.noise(clamp(v * 5, 6, 28), at, 'thing'); })) this.rolled = 1; else if (this.rolled || !was) { this.rolled = 0; if (p.y < O.y - 3 && !room(p) || !g.nav.at({ x: p.x, y: p.y, z: p.z }, 1.6)) { H.put(this.kits.dummy.at(.55, .14, .5), .6, 'free'); g.say('머리가 굴러 마네킹 발치로 돌아왔다.', 3); } this.jot(); } this.hp.x = p.x; this.hp.y = p.y; this.hp.z = p.z;
  }

  // ── 준비 미션 ── 퍼즐이 정해지면 그 퍼즐에서 finish('단계')를 부른다 (data/dolls.js)
  done(id) { return !!this.s.prep[id]; }
  next() { return PREP.find(p => !this.done(p.id) && p.after.every(a => this.done(a))) ?? null; }
  get met() { return PREP.every(p => this.done(p.id)); }
  touch(p) {
    const g = this.g; if (this.i >= OPERATED && this.i < DONE) return; if (this.done(p.id)) return g.say(p.id === 'seat' && this.s.broke ? '받침대가 비어 있다.' : p.done, 5); if (!p.after.every(a => this.done(a))) { this.snd(this.kits[p.kit], 'switch', { cut: 0, gain: .4 }); return g.say(p.wait ?? '아직 할 수 없다.', 4.5); }
    if (p.id === 'seat' && !this.held && !this.demo) return g.say(this.head.st === 'free' ? '머리를 들고 와야 한다.' : p.wait, 4); if (!p.temp) return g.say(p.wait ?? '아직 할 수 없다.', 4.5); if (this.finish(p.id) && p.done) g.say(p.done, 5.5);
  }
  finish(id) {
    const g = this.g, p = PREP.find(q => q.id === id); if (!p || this.done(id) || this.i >= READY || !p.after.every(a => this.done(a))) return false; if (p.items?.some(k => !g.has(k))) { g.say('필요한 것을 아직 다 모으지 못했다.', 4); return false; } if (this.i === UNKNOWN) this.to(FOUND); if (this.i === FOUND) this.to(PREPARE); this.s.prep[id] = 1; this.keep(); const k = this.kits[p.kit]; g.noise(8);
    ({ plate: () => this.snd(k, 'rabbit_cloth', { cut: 0, gain: .4, rate: 1.6 }), dummy: () => { this.snd(k, 'squeak', { from: [1, 4], gain: .6, rate: 1.1 }); this.snd(k, 'doll_part', { cut: 6, gain: .7, delay: .5 }); this.lift(); }, cradle: () => { if (g.story && g.has('dc_head')) g.spend('dc_head'); this.head.put(this.seatAt(), -PI / 2 - .5, 'seat'); this.jot(); this.press = 1; this.snd(k, 'doll_part', { cut: 7, gain: .9 }); this.snd(k, 'lock', { cut: 1, gain: .7, delay: .15 }); }, power: () => { this.snd(k, 'switch', { cut: 2, gain: 1, rate: .6 }); this.boom('claw_run', { cut: 0, gain: .8, delay: .4 }); g.flick = max(g.flick ?? 0, .3); this.jerk = 1; }, gauge: () => { this.snd(k, 'switch', { cut: 1, gain: .7 }); this.boom('claw_run', { cut: 3, gain: .5, delay: .4 }); }, pin: () => { this.snd(k, 'claw_run', { cut: 6, gain: 1 }); this.jerk = .7; } }[p.kit] ?? (() => {}))(); if (this.met) this.to(READY); else if (this.demo) this.sync(); return true;
  }

  // ── 유인 ── 종소리는 난 곳만 알려 준다. 듣지 못하면 오지 않는다. 받침대의 머리를 탐내 몇 번이고 다시 온다
  ring() { const g = this.g, k = this.kits.bell; if ((this.rung ?? 0) > g.time) return; this.rung = g.time + 1.4; this.bs = 1; const at = k.at(0, 1.2, .2); g.shot('ring', { ...at, cut: 0, gain: .8, rate: .8, ref: 12, bus: 'machine', send: .7, length: 1.6 }); g.noise(40, at, 'bell'); if (this.i === ARMED) return this.lure('bell'); if (this.i === LURING) { this.callIn = 0; return; } if (!this.met) g.say('종소리가 벽을 타고 퍼졌다. 어디선가 도자기 부딪히는 소리가 대답했다. 아직은 부르지 않는 편이 좋겠다.', 5); }
  lure(id = 'bell') { const L = LURES[id], g = this.g; if (!L) return false; if (this.i < ARMED) { g.say('아직 집게가 준비되지 않았다.', 3.5); return false; } if (this.i !== ARMED || this.s.broke) return false; this.lured = { id, ...L }; this.callIn = 1.2; return this.to(LURING); }

  // ── 작동 ──
  get inZone() { const b = this.m?.body; return !!b && hypot(b.x - O.x, b.z - O.z) < GRAB.zone && abs(b.y - O.y) < 1; }
  tell(text, sub, sec = 2.6) { this.note = [text, sub]; this.noteFor = this.g.time + sec; this.drawIn = 0; }
  fire() {
    const g = this.g, q = this.kits.panel; if (this.i >= OPERATED && this.i < DONE || (this.cool ?? 0) > g.time || this.empty || this.s.broke) return false; if (!this.lid) { this.lid = 1; this.snd(q, 'lock', { cut: 1, gain: .6 }); if (this.i >= INSIDE) this.sus += .04; return false; }
    this.poke = 1; this.snd(q, 'switch', { cut: 2, gain: 1, rate: .7 }); const why = !this.met || this.i < ARMED ? '작동 조건이 갖추어지지 않았습니다' : ''; if (why) { this.cool = g.time + 1; this.tell('작동 거부', why, 3); this.snd(q, 'ring', { cut: 1, gain: .35, rate: .5, length: .5 }); g.say('작동 조건이 갖추어지지 않았다.', 3.2); return false; } if (this.i === PANEL && this.inZone) return this.to(OPERATED); return this.miss();
  }
  // 범위가 비어 있는데 작동시켰다: 집게는 실제로 내려왔다가 빈손으로 올라온다. 그 소리를 듣고 여럿이가 멈칫한다
  miss() { const g = this.g, m = this.m; this.empty = { t: 0, h0: this.grip.h }; this.tell('작동 중', '하중 없음', 7); this.boom('claw_run', { cut: 1, gain: .8 }); g.noise(34, O, 'thing'); g.after(5.4, () => g.say('집게가 허공을 쥐고 올라갔다. 노란 원 안에 들어왔을 때 내려야 한다.', 4.5)); if (m && this.i === COMING) { this.ph = 'stop'; this.pt = 0; this.stopFor = 4; m.halt(); } if (this.i >= INSIDE) this.sus += .5; return false; }

  began = {
    [FOUND]() { const g = this.g; this.foe?.load?.(); if (g.story) g.after(.4, () => g.say('천장에 커다란 집게가 매달려 있다. 인형의 집 뒤편은 인형을 고치는 곳이 아니라 뜯는 곳이었다.', 6)); },
    [READY]() { const g = this.g; this.foe?.load?.(); this.boom('claw_run', { cut: 0, gain: .8 }); this.snd(this.kits.panel, 'ring', { cut: 0, gain: .35, rate: 1.4, length: 1 }); if (g.story) g.save?.(); },
    [ARMED]() { this.g.say('집게가 준비되었다. 패널 옆의 작업 종을 울리면 여럿이가 받침대의 머리를 찾아올 것이다.', 7); },
    [LURING]() { this.comeIn = 5; this.sus = 0; this.calmOthers(); this.rest(); this.g.hint('pn_lure', '바라보고 있으면 움직이지 않는다. 등을 돌리거나 패널의 화면을 보면서 기다리자.'); },
    [COMING]() { const m = this.m, g = this.g; g.exhibit?.skip?.(); m.staged = true; this.calmOthers(); this.rest(); m.enter('lured'); for (const q of this.shut) m.ban?.add(q); m.looks = true; m.life = min(m.life, m.limit - 220); this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(3, 5); this.stuckFor = 0; g.sound.hunt(0, 0, false, m.id); m.sing('doll_choir', { cut: 1, gain: .6, rate: .8, ref: 11 }, 'headA'); if (g.story) g.hint('pn_in', '달그락거리는 발소리가 가까워진다. 눈을 떼야 다가온다.'); },
    [INSIDE]() { const m = this.m, g = this.g; m.enter('aboard'); m.halt(); m.staged = true; m.v = 0; this.late = 0; this.poseIn = .6; this.rest(); this.sus *= .5; this.snd(this.kits.panel, 'ring', { cut: 0, gain: .3, rate: 1.7, length: .5 }); this.tell('범위 안에 하중 있음', '작동 가능', 6); g.hint('pn_on', '여럿이가 받침대의 머리를 만지고 있다. 패널에서 덮개를 열고 작동 단추를 누르자.'); },
    [OPERATED]() { const g = this.g; this.s.bout = 0; this.did.clear(); this.lured = null; this.h0 = this.grip.h; this.tell('집게 하강', '물러서십시오', 9); this.boom('claw_run', { cut: 1, gain: 1, ref: 13 }); this.lamps = [['pn_a', 0, 4.1, 0, 0xffb488], ['pn_b', -2, 1.9, -1.9, 0xff8a60]].map(([id, x, y, z, color]) => g.light(id, { x: O.x + x, y: O.y + y, z: O.z + z, color, power: 0, own: 1 })); if (g.story) g.save?.(); },
    [GRABBED]() {
      const g = this.g, m = this.m, a = m.actor; this.did.clear(); m.fixed = true; m.gaze = null; m.looks = false; if (a) a.wreck.set(max(1, g.mut.stage('doll'))); this.grip.h = RIG.low; this.boom('claw_grab', { cut: 0, gain: comfort.gentle ? 1 : 1.3, ref: 16, bus: 'alarm', up: 1.4 }); m.sing('doll_choir', { cut: 0, gain: 1, rate: .62, ref: 13, solid: false }, 'headA'); g.quake = max(g.quake ?? 0, 1.1 * max(0, 1 - m.d / 34)); g.flick = max(g.flick ?? 0, .4); for (let i = 0; i < 4; i++) g.rides.sparks(O.x + cos(i * 1.57) * .4, O.y + 1.3, O.z + sin(i * 1.57) * .4, 8); this.tell('붙잡음', '감아올리는 중', 9);
      const H = this.head; if (H.st === 'seat') { this.kits.cradle.at(); H.throw(H.m.position.clone().add(V3(.05, .12, 0)), V3(1.1, 1.4, .9)); this.press = 0; }
    },
    [APART]() { const g = this.g; this.did.clear(); g.sound.engine.duck?.(.03, 500, 2.2, 2); this.tell('갈고리 없음', '장치 이상', 20); },
    [MORPH]() { const g = this.g, m = this.m, s = g.mut.rec('doll'), was = s.stage, a = m.actor; if (!this.s.broke) this.snap(m); this.still(m); m.aboard = false; m.air = null; a.glue = false; a.stop = false; a.strain = null; m.body.y = g.world.ground(m.body.x, m.body.z, O.y + .5)?.y ?? O.y; g.mut.leap(m, s, { ride: 'claw', scene: 'pincer', kind: 'pincer', at: { from: max(1, was), volt0: 0 }, dir: [0, 1] }); },
    [MUTATED]() { const m = this.m, g = this.g; this.lights(0); this.fall = []; this.loose(m); m.rage = 1; m.rg = null; g.mut.tune(m); this.s.look = this.s.ai = 1; m.life = 0; m.limit = max(m.limit, 240); this.rest(); if (g.story) g.save?.(); },
    [CHASE]() { const m = this.m, g = this.g; m.sing('rage_doll', { cut: 1, gain: 1.2, ref: 22, solid: false, raw: true, vital: true }); g.quake = max(g.quake ?? 0, .6 * max(0, 1 - m.d / 40)); this.music ??= g.loop('hunt_doll', { bus: 'alarm', solid: false, ref: 9, send: .2, gain: 0, whole: true, vary: 0 }); this.music.set(.55, .6); g.warnRun('멎었다가 갑자기 옆으로 튄다. 몸이 바닥으로 무너지면 곧게 미끄러져 온다는 뜻이다. 옆으로 비키고, 다시 붙는 사이에 달아나야 한다'); this.calm = 0; m.home = { ...m.body }; },
    [DONE]() { const g = this.g, m = this.m; this.lights(0); this.music?.set(0, 2.5); if (m) { m.rage = 0; this.loose(m); if (m.live && m.mode !== 'grab') { g.mut.tune(m); m.life = 0; m.limit = 40; m.enter('leave'); } } this.m = null; g.events?.rest(50); g.cast?.rest(100); g.scares.rest(40); if (g.story) { g.save?.(); g.after(3, () => g.say('쇠다리가 마루를 긁는 소리가 멀어졌다. 멀리 중앙 광장에서 다시 음악이 들린다.', 6)); } },
  };
  lights(v) { if (!v) { for (const id of ['pn_a', 'pn_b']) this.g.unlight(id); this.lamps = null; if (this.g.exhibit) this.g.exhibit.ext = 1; } }

  // ── 매 프레임 ──
  update(dt, cam) {
    const g = this.g, m = this.m; this.cam = cam ?? this.cam; if (g.act === 'gala') return; this.t += dt; const near = this.on || this.demo || hypot(g.player.body.x - O.x, g.player.body.z - O.z) < 70; if (near || this.held) this.heads(dt); if (this.demo) this.watch(dt); if (near) this.gear(dt); if (this.over) return; if (this.again) return this.resumed(); if (g.frozen) return;
    if (this.i >= COMING && (!m || !m.live || g.events?.ending)) return this.lost(); if (this.on && (this.restIn = (this.restIn ?? 0) - dt) < 0) { this.restIn = 20; this.rest(); } this[['none', 'none', 'none', 'ready', 'none', 'calling', 'coming', 'aboard', 'aboard', 'lowering', 'gripping', 'apart', 'changing', 'mutated', 'raging'][this.i]](dt, this.m);
    if (this.i === UNKNOWN && this.live && (g.story || g.gallery?.wild) && !this.demo && !(g.story && g.exhibit?.busy) && hypot(g.player.body.x - O.x, g.player.body.z - O.z) < GRAB.found && room(g.player.body)) this.to(FOUND);
  }
  loose(m) { super.loose(m); m.bold = false; }
  none() {}
  ready() { if (this.t > 1.6) this.to(ARMED); }
  still(m) { const w = m.actor?.wreck; if (w) w.brace = w.eat = w.tremor = 0; }
  // 여럿이가 사라졌다. 변이하기 전이면 다시 부르고, 변이한 뒤에는 한 번 더 온다
  lost() {
    const g = this.g, m = this.m; if (m) { this.loose(m); m.rage = 0; this.still(m); this.whole(m); } this.m = null; this.lights(0); if (this.demo) return this.ended(); if (this.i < MORPH && !this.s.broke) { this.lured = null; return this.back(ARMED, '사라짐'); } if (g.evolve.of(m)) g.evolve.stop(); this.music?.set(0, 1.5); while (this.i < CHASE) this.i++; this.s.look = this.s.ai = 1; this.s.bout = (this.s.bout ?? 0) + 1; if (this.s.bout >= 2 || g.events?.ending) return this.to(DONE); this.back(MUTATED, '다시'); this.m = null; this.again = 1; this.wait = g.time + 12; g.after(11, () => this.again && g.say('천장 어딘가에서 쇠가 긁힌다. 아직 나를 찾고 있다.', 5));
  }
  dropped() { this.drops(); if (!this.m || this.i < COMING || this.over) return; const m = this.m; m.staged = m.aboard = false; this.still(m); }
  // 흩어진 몸을 온전하게 되돌린다 (사건이 끊겼을 때)
  whole(m) { const a = m.actor; if (!a) return; a.stop = false; a.stutter = 0; a.slow = 1; a.parts = a.strain = null; if (!a.puppet) { a.wreck.tidy(); if (a.wreck.volt < .5) a.wreck.tal?.hide(); } }
  // 변이한 뒤의 저장, 또는 한 번 붙잡힌 뒤: 인형의 집 가까이에 오면 보이지 않는 곳에서 걸어 나온다
  resumed() {
    const g = this.g, m = this.foe, p = g.player.body; if (g.frozen || g.time < (this.wait ?? 1.5) || hypot(p.x - O.x, p.z - O.z) > 60) return; if (m.failed) { this.again = 0; this.i = CHASE; return this.to(DONE); } if (!m.ready) return void m.load(); if (m.live) { if (m.hiddenAt(m.body)) m.vanish(); return; } g.mut.force('doll', 4); g.mut.rec('doll').evo = { ride: 'claw', scene: 'pincer', t: 0, shown: 1 }; if (!this.come(m, 10, 42)) return; g.mut.tune(m); this.m = m; this.again = 0; this.i = MORPH; this.to(MUTATED);
  }
  // 잠긴 문은 두드리다 돌아가지 않고 처음부터 다른 문으로 온다
  get shut() { return new Set(this.g.doors.list.filter(q => q.locked && !q.room)); }
  come(m, r0, r1) { const g = this.g, p = g.player.body; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), r = rnd(r0, r1), q = g.nav.at({ x: O.x + sin(a) * r, y: O.y, z: O.z + cos(a) * r }, 2); if (!q || q.tight || !m.hiddenAt(q) || hypot(q.x - p.x, q.z - p.z) < 13 || !g.nav.now(q, { x: O.x - 1, y: O.y, z: O.z }, { limit: 9000, ban: this.shut }).reached) continue; m.appear({ x: q.x, y: q.y, z: q.z }, 'idle', { life: 0, yaw: rnd(-PI, PI) }); m.limit = max(m.limit ?? 0, 300); m.home = { x: q.x, y: q.y, z: q.z }; this.from = [+q.x.toFixed(1), +q.z.toFixed(1)]; return true; } return false; }
  // 소리는 두뇌의 귀를 거친다. 알아차리지 못하면 다음 종소리를 기다린다
  calling(dt) {
    const g = this.g, m = this.foe, L = this.lured; if (!L || !m) return; if (!m.ready) return void m.load(); if (m.failed) return void this.back(ARMED, '모델 없음');
    if (!m.live) { if ((this.comeIn = (this.comeIn ?? 3) - dt) > 0 || g.frozen || g.scares.busy || g.evolve.on || g.prowl.all().some(o => o.live && (o.tracking || o.d < 20))) return; this.comeIn = .6; this.calmOthers(); if (g.cast?.active || g.stalker?.live) return; this.come(m, 24, 50); return; }
    if (m.mode === 'perch') { if (this.t > 4) m.vanish(); return; } if ((this.callIn -= dt) > 0) return; this.callIn = 1.5; if (!KNOWS.has(m.mode) || m.air || (this.deaf ?? 0) > g.time) return; m.fresh = null; m.hear({ r: L.far, at: { x: O.x, y: O.y + 1, z: O.z }, kind: 'head' }); if (m.fresh?.kind === 'head') { m.fresh = null; this.m = m; this.to(COMING); }
  }
  // 두뇌가 부른다 (brain.js의 lured, aboard)
  lead(m, dt) { if (m !== this.m) return m.calmDown(); if (this.i === COMING) return this.walkIn(m, dt); if (this.i >= INSIDE && this.i <= APART) this.stand2(m, dt); }
  // 보고 있는 동안에는 전시 인형처럼 굳는다. 눈을 뗀 사이에만 끊어지는 걸음으로 다가온다
  walkIn(m, dt) {
    const b = m.body, L = hypot(b.x - O.x, b.z - O.z), a = m.actor; this.pt += dt; m.act = 'watch'; m.gaze = { x: O.x + SEAT[0], y: O.y + .85, z: O.z + SEAT[1] }; const was = { x: b.x, z: b.z }; if (a) a.stutter = 9; m.bold = false; if (m.seen) { this.eyed = (this.eyed ?? 0) + dt; this.frozen = 1; if (this.eyed < 14) return m.halt(); m.bold = true; } else { if (this.frozen) { this.frozen = 0; a?.spec.change?.(a, L < 4); m.sing('doll_clack', { gain: .5, rate: rnd(.8, 1.1), ref: 5 }, 'headB'); } this.eyed = max(0, (this.eyed ?? 0) - dt * 2); }
    if (this.ph === 'stop') { m.face(atan2(O.x - b.x, O.z - b.z), dt); if (this.pt > this.stopFor) { this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(2, 5); a?.spec.change?.(a, false); } return; }
    m.travel(L < 1.6 ? O : { x: O.x - .3, y: O.y, z: O.z }, m.k.probe * (L > 16 ? 2.1 : L > 5 ? 1.35 : .8), dt); this.stuckFor = hypot(b.x - was.x, b.z - was.z) < .3 * dt ? this.stuckFor + dt * (m.atDoor || m.job ? .2 : 1) : max(0, this.stuckFor - dt); if (L < .4 || L < GRAB.zone * .75 && this.stuckFor > .5) return void this.to(INSIDE); if (this.pt > this.walkFor && L > 6) { this.ph = 'stop'; this.pt = 0; this.stopFor = rnd(.4, 1.3); m.halt(); }
  }
  coming(dt, m) { if (m.tracking) return this.drop('chase'); const g = this.g, p = g.player.body, v = hypot(g.player.vx, g.player.vz), saw = !this.demo && !g.hidden && this.sight(m) && (m.d < 1.5 || !m.seen && m.d < 6 && v > 1.2 && cos(m.head - atan2(p.x - m.body.x, p.z - m.body.z)) > .3 || m.d < 8 && v > 5); if (saw || this.stuckFor > 10 || this.t > 130) this.drop(saw ? 'seen' : 'stuck'); }
  drop(why) { const m = this.m, g = this.g; this.log.push([+g.time.toFixed(2), 'DROP ' + why]); this.loose(m); if (m.actor) m.actor.stutter = 0; if (why !== 'chase') { m.enter('alert', { goal: null, go2: false, for: .8 }); if (why === 'seen') m.spotted(true); } this.deaf = g.time + (why === 'stuck' ? 3 : 9); this.m = null; this.back(LURING, why); if (why === 'seen') g.hint('pn_seen', '들켰다. 따돌리고 나면 여럿이는 다시 머리를 찾아온다.'); }
  // 범위 안. 머리를 만지며 제 머리와 번갈아 본다. 집게가 내려오면 하나씩 위를 올려다본다
  stand2(m, dt) {
    const b = m.body, A = m.actor, i = this.i; m.aboard = true; m.v = m.spin = 0; m.moved = m.faced = true; if (i === APART) return; b.x += (O.x - b.x) * min(1, dt * 2.2); b.z += (O.z - b.z) * min(1, dt * 2.2); if (A) A.glue = i === GRABBED; m.act = 'watch'; const to = atan2(SEAT[0], SEAT[1]); if (i < GRABBED) m.yaw += clamp(wrap(to - m.yaw), -dt * 1.8, dt * 1.8); m.looks = true; const up = i === OPERATED && this.t > 2.2; m.gaze = up ? { x: O.x, y: O.y + this.grip.h, z: O.z + .3 } : { x: O.x + SEAT[0], y: O.y + .85, z: O.z + SEAT[1] }; m.stoop = up ? 0 : .55; m.cock = sin(this.t * .9) * .6; if ((this.poseIn -= dt) < 0 && i < GRABBED) { this.poseIn = i === OPERATED ? .5 : rnd(1.1, 2.6); A?.spec.change?.(A, i < OPERATED && Math.random() < .6); m.sing('doll_clack', { gain: .4, rate: rnd(.9, 1.3), ref: 5 }, pick(['headA', 'headB', 'armX'])); if (A) A.stutter = 11; }
  }
  aboard(dt, m) {
    const g = this.g, p = g.player, v = hypot(p.vx, p.vz), b = p.body, near = hypot(b.x - this.post.x, b.z - this.post.z) < 1.8 && abs(b.y - this.post.y) < 1.6; if (!this.demo) { const see = this.sight(m, 45); this.sus = clamp(this.sus + dt * (see ? (v > 5 ? .22 : v > 2.4 ? .02 : -.04) + (this.lit(m) ? .035 : 0) + (m.d < 3.4 ? .45 : 0) : v > 5 && m.d < 14 ? .07 : -.06), 0, 1.2); if (this.sus > .55 && !this.warned) { this.warned = 1; m.sing('doll_clack', { cut: 1, gain: .9, rate: .7, ref: 9 }, 'headA'); g.say('여럿이의 머리 하나가 이쪽으로 꺾였다. 움직임을 멈추자.', 4); } if (this.sus < .2) this.warned = 0; if (this.sus >= 1) return this.leave('seen'); if (!this.late && this.t > GRAB.stay * .7) { this.late = 1; g.say('여럿이가 머리에서 손을 떼려 한다.', 3); } if (this.i === INSIDE && this.t > GRAB.stay || this.i === PANEL && this.t > GRAB.stay * .8) return this.leave('bored'); }
    if (this.i === INSIDE && near && this.t > (this.demo ? 2.4 : .5)) this.to(PANEL);
  }
  leave(why) {
    const m = this.m, g = this.g, p = g.player.body; this.log.push([+g.time.toFixed(2), 'LEAVE ' + why]); if (this.i === OPERATED) this.empty = { t: 3.4, h0: this.grip.h }; this.lights(0); this.loose(m); if (m.actor) m.actor.stutter = 0; m.eyes.reset(); m.home = { x: 134, y: O.y, z: -66 }; m.life = min(m.life, m.limit - 60); this.sus = this.warned = 0; this.lured = null; this.deaf = g.time + 9; this.m = null; this.back(ARMED, why);
    m.sing('doll_choir', { cut: 0, gain: 1, rate: 1.1, ref: 12, solid: false }, 'headA'); m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; g.after(.8, () => { if (m.live && !m.tracking && !g.frozen && this.sight(m)) m.spotted(true); }); g.say(why === 'bored' ? '여럿이가 머리를 두고 돌아선다. 이제 나를 찾는다!' : '알아챘다! 노란 원에서 나온다.', 3.5);
  }
  once(k, at, f) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); f(); } }

  // ── 집게 ── 천천히 내려온다. 톱니가 한 칸씩 풀릴 때마다 멈칫한다. 다 내려오는 순간 범위 안에 있어야 붙잡힌다
  dropAt(t) { const u = clamp((t - DROP[0]) / DROP[1], 0, 1), n = 7, x = u * n, f = floor(x); return min(1, (f + ease(clamp((x - f) * 1.5, 0, 1))) / n); }
  lowering(dt, m) {
    const g = this.g, t = this.t, p = g.player.body; this.grip.h = mix(this.h0, RIG.low, this.dropAt(t)); this.grip.open = max(this.grip.open, one(t, .2, .6)); const n = floor(clamp((t - DROP[0]) / DROP[1], 0, .999) * 7); if (t > DROP[0] && n !== this.nth) { this.nth = n; this.boom('claw_run', { cut: n % 2 ? 3 : 2, gain: .55 + n * .06, rate: 1 - n * .025, ref: 11 }); if (n % 3 === 2) this.boom('claw_grab', { cut: 1, gain: .3, rate: 1.3, length: 1 }); g.quake = max(g.quake ?? 0, .12 + n * .02); }
    if (!this.demo && m.d < 2.2 && this.sight(m) || !this.inZone) return this.leave('seen'); if (t > DROP[0] + DROP[1] + .25) { this.nth = -1; this.to(GRABBED); }
  }
  gripping(dt, m) {
    const g = this.g, t = this.t, P = GRIP, G = this.grip, a = m.actor, b = m.body, w = a?.wreck, calm = comfort.steady || comfort.soft; if (!a) return; G.open = 1 - one(t, 0, P.shut) + .05 * sin(t * 47) * (t < P.snap ? one(t, P.wind[0], .5) : 0); let lift = 0; P.wind.forEach((at, n) => { lift += one(t, at, .5) / 3; this.once('w' + n, at, () => { this.boom('claw_run', { cut: 5, gain: .9, rate: 1 - n * .06, ref: 13, bus: 'alarm' }); this.boom('claw_grab', { cut: 6, gain: .5 + n * .15, rate: .95, ref: 12 }); g.quake = max(g.quake ?? 0, .45 * max(0, 1 - m.d / 30)); }); });
    this.once('f', .55, () => this.boom('claw_grab', { cut: 1, gain: .95, ref: 13, up: 1.4 })); this.once('v', 1.5, () => m.sing('doll_choir', { cut: 2, gain: .9, rate: .7, ref: 12, solid: false }, 'headB')); this.once('f2', 5.9, () => this.boom('claw_grab', { cut: 1, gain: 1, rate: .85, ref: 13, up: 1.6 })); G.h = RIG.low + P.lift * lift + .02 * sin(t * 39) * (t < P.snap ? 1 : 0); G.tw = .5 * sin(t * 1.1) * one(t, 1.2, 1) + .1 * sin(t * 7) * one(t, 3, 1); if (t < P.snap) { b.y = O.y + max(0, G.h - RIG.low); m.yaw = atan2(...SEAT) - G.tw; if (w) w.tremor = .12 + .2 * one(t, 3, .5); a.stutter = 0; }
    // 솔기: 터지기 전에 먼저 벌어진다
    a.strain ??= {}; for (const [at, n, e] of P.tear) { if (t < at) a.strain[n] = one(t, at - .55, .55) * (.8 + .2 * sin(t * 40)); this.once(n, at, () => this.rip(m, n, e)); }
    this.once('snap', P.snap, () => this.snap(m)); this.litter(dt); if (t > P.end && this.fall.every(q => q.rest) || t > P.end + 4) this.to(APART);
  }
  // 부품 하나가 떨어진다
  rip(m, n, e) {
    const g = this.g, a = m.actor, y = m.yaw, s = sin(y), c = cos(y), k = rnd(.9, 1.7), side = e || pick([-.4, .4]), q = tear(a, n, V3(c * side * k + s * rnd(-.3, .9), rnd(.6, 1.6), -s * side * k + c * rnd(-.3, .9)), V3(rnd(-1, 1), rnd(-1.2, 1.2), rnd(-1, 1))); q.name = n; delete a.strain?.[n]; this.fall.push(q); const at = { x: q.a.x, y: q.a.y, z: q.a.z }; g.shot('claw_grab', { ...at, cut: 2 + (this.nr = (this.nr ?? 0) + 1) % 3, gain: .95, rate: rnd(.9, 1.1), bus: 'alarm', ref: 11, solid: false, send: .5 }); g.quake = max(g.quake ?? 0, .3 * max(0, 1 - m.d / 26)); this.burst(at, n.startsWith('head') ? 4 : 5); g.rides.dust(at.x, at.y - .2, at.z, .35); m.sing('doll_clack', { gain: .7, rate: rnd(.7, 1.1), ref: 8 }, 'headA');
  }
  // 힘을 이기지 못한 갈고리가 부러지고, 몸통이 떨어진다. 이 뒤로 집게는 다시 쓸 수 없다
  snap(m) {
    const g = this.g, a = m.actor, w = a.wreck, G = this.grip; if (this.s.broke) return; for (const [, n, e] of GRIP.tear) if (!a.parts?.[n]) this.rip(m, n, e); a.strain = null; const E = G.ends(); w.metal(); E.forEach(([A, B], i) => { const an = G.f[i].a + G.tw, st = new Stick(A, B, .05, V3(cos(an) * 1.6, 1.2, -sin(an) * 1.6), V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))); st.iron = 1; w.tal.drop(i, st); this.fall.push(st); }); w.tal.acc = 0; w.tal.ready = 0; const hand = this.kits.rig.at(0, G.h - .3, 0), H = this.head;
    this.shards = []; w.scatter(o => { if (o.mask) { if (!this.mask) this.mask = { p: H.m.position.clone(), q: H.m.quaternion.clone(), rest: 1 }; return this.mask; } const q = new Shard(V3(hand.x, hand.y, hand.z), V3(rnd(-1.8, 1.8), rnd(.5, 2.4), rnd(-1.8, 1.8))); this.shards.push(q); return q; }); this.mask = null; H.st = 'gone'; H.m.visible = false; const q = tear(a, 'hips', V3(0, 0, 0), V3(.5, 0, .3)); q.name = 'hips'; this.fall.push(q); m.body.y = O.y; G.gone = 1; this.s.broke = 1; this.keep(); this.jot(); this.boom('claw_grab', { cut: 0, gain: 1.1, rate: .8, ref: 16, bus: 'alarm' }); this.boom('claw_grab', { cut: 5, gain: 1, ref: 13, delay: .35, up: .3 }); g.quake = max(g.quake ?? 0, .9 * max(0, 1 - m.d / 32)); g.flick = max(g.flick ?? 0, .35); for (let i = 0; i < 3; i++) g.rides.sparks(hand.x, hand.y, hand.z, 16); this.burst(hand, 6); G.sw = .16;
  }
  // 떨어진 것들의 물리
  litter(dt) {
    const g = this.g, w = g.world, thud = (v, q) => { if ((this.thud ?? 0) > g.time || v < 1.4) return; this.thud = g.time + .09; const at = { x: q.a?.x ?? q.p.x, y: q.a?.y ?? q.p.y, z: q.a?.z ?? q.p.z }; g.shot(q.iron || q.p ? 'clang' : 'doll_fall', { ...at, cut: floor(rnd(0, 3)), gain: clamp(v / 7, .2, .8), rate: q.iron ? rnd(.8, 1) : rnd(.9, 1.3), bus: 'machine', ref: 7, solid: false }); if (q.name === 'hips') { g.rides.dust(at.x, at.y, at.z, .7); g.quake = max(g.quake ?? 0, .35); } }; for (const q of this.fall) q.step(dt, w, thud); for (const q of this.shards ?? []) q.step(dt, w, thud); this.fluff(dt);
  }
  // 솜과 단추와 실: 정해진 수만 만들어 두고 돌려 쓴다
  debris() { const g = this.g, L3 = [...Array(30)].map((_, i) => { const m = shape(g.mats, L => i % 3 < 2 ? L.ball(0, 0, 0, .035 + .012 * (i % 4), 0x77705f, { mat: 'fur', sy: .7, seg: 7 }).ball(.03, .01, .01, .025, 0x6e6757, { mat: 'fur', seg: 6 }) : i % 2 ? L.limb([0, -.006, 0], [0, .006, 0], .024, .024, [0x6a2a28, 0x9a7a30, 0x2a3a40][i % 5 % 3], { ...{ mat: 'ceramic' }, seg: 12 }) : L.loft([[-.05, 0, 0], [-.02, .012, .03], [.02, 0, -.02], [.06, .008, .02]], .004, 0x7a2028, { mat: 'fabric', seg: 4 }), { shadow: false }); m.visible = false; g.scene.add(m); return { m, q: null, t: 0 }; }); this.bits = L3; this.bn = 0; }
  burst(p, n) { for (let i = 0; i < n; i++) { const b = this.bits[this.bn++ % this.bits.length]; b.q = new Shard(b.m.position.set(p.x + rnd(-.06, .06), p.y + rnd(-.06, .06), p.z + rnd(-.06, .06)), V3(rnd(-1.6, 1.6), rnd(.4, 2.6), rnd(-1.6, 1.6)), b.m.quaternion); b.soft = (this.bn - 1) % this.bits.length % 3 < 2; b.t = 0; b.m.visible = true; } }
  fluff(dt) { for (const b of this.bits) { if (!b.q || b.q.rest) continue; b.t += dt; if (b.soft) { const k = Math.exp(-dt * 2.6); b.q.v.x *= k; b.q.v.z *= k; b.q.v.y = max(-1.1, b.q.v.y); } b.q.step(dt, this.g.world); if (b.t > 6) b.q.rest = 1; } }
  // 해체된 채 정적. 아무것도 움직이지 않는다
  apart(dt, m) { this.litter(dt); const a = m.actor; if (this.t > .4 && a) { a.stop = true; a.wreck.tremor = 0; } if (this.t > 2.6 && (this.g.evolve.free(m, true) || this.t > 7)) this.to(MORPH); }
  changing(dt, m) { this.fluff(dt); if (m.mode === 'evolve' || this.g.evolve.on) return; this.to(MUTATED); }
  // 변이하는 동안의 집게와 조명 (evolve.js의 STAGE.pincer가 매 프레임 부른다)
  storm(E, dt) { const g = this.g, m = E.m, k = E.step === 'stir' ? .3 : E.step === 'change' ? .35 + .65 * (E.kick ?? 0) : 0; if (E.kickNow) { g.rides.dust(m.body.x, m.body.y + .5, m.body.z, .35); this.grip.sw = min(.2, (this.grip.sw ?? 0) + .05); if (!comfort.steady && !comfort.gentle) g.rides.sparks(O.x, O.y + this.grip.h, O.z, 5); } if ((this.puff = (this.puff ?? 0) - dt) < 0 && k > .1) { this.puff = rnd(.8, 1.6); this.boom('claw_grab', { cut: 1, gain: .16 + .15 * k, rate: rnd(1.1, 1.5), length: .8 }); } }
  mutated(dt, m) { if (this.t < .4 || !this.g.cine.out(this)) return; if (!this.demo && m.mode !== 'chase') { if (this.sight(m)) m.spotted(true); else { const q = this.g.player.body; if (m.d < 30) { m.enter('probe', { goal: { x: q.x + rnd(-2, 2), y: q.y, z: q.z + rnd(-2, 2), loud: 1 }, there: 0 }); m.eyes.sus = 2; } } } this.to(CHASE); }
  raging(dt, m) { this.fluff(dt); if (m.tracking) this.calm = 0; else this.calm += dt; if (this.music) { const R = m.rg?.st; this.music.set(m.tracking ? R === 'halt' ? .3 : .55 : .18, .5); this.music.speed(R === 'halt' ? .82 : 1, .25); } if (this.demo) return; if (m.mode === 'leave' || this.calm > 26 && !m.sees || this.t > GRAB.tire && !m.sees || this.t > GRAB.tire * 1.6) this.to(DONE); }

  // ── 장치 ── 집게, 계기, 조명, 표시 화면
  gear(dt) {
    const g = this.g, i = this.i, G = this.grip, D = this.dev, s = this.s, soft = comfort.steady || comfort.soft, k = (v, to, r) => v + (to - v) * min(1, dt * r); let run = 0;
    if (this.empty) { const E = this.empty; E.t += dt; const t = E.t; if (t < DROP[0] + DROP[1]) { G.h = mix(E.h0, RIG.low, max(this.dropAt(t), E.from ?? 0)); G.open = 1; run = 1; } else if (t < 5.6) { if (!E.hit) { E.hit = 1; this.boom('claw_run', { cut: 4, gain: 1, ref: 13 }); g.quake = max(g.quake ?? 0, .3 * max(0, 1 - hypot(g.player.body.x - O.x, g.player.body.z - O.z) / 20)); } G.open = max(0, 1 - (t - DROP[0] - DROP[1]) / .16); } else { G.h = min(RIG.up, G.h + dt * 1.1); G.open = k(G.open, 1, 2); run = .7; if (G.h >= RIG.up) { this.empty = null; this.cool = g.time + 1; } } if (this.i === GRABBED) this.empty = null; } else if (i !== OPERATED && i !== GRABBED && !G.gone) { G.h += clamp(RIG.up - G.h, -dt, dt); G.open = k(G.open, this.done('power') ? .85 : .35, 2); G.tw = k(G.tw, 0, 2); }
    if (i === OPERATED || i === GRABBED && this.t < GRIP.snap) run = 1; this.jerk = max(0, (this.jerk ?? 0) - dt * .7); G.sway += dt * 2.3; G.sw = k(G.sw ?? 0, i === OPERATED ? .012 : i === GRABBED && this.t < GRIP.snap ? .03 : G.gone ? .02 : .014 + .06 * this.jerk, G.gone && i < CHASE ? .35 : 2); G.set(); this.whir.set(run * .55, .15); if (run) this.whir.speed(.7 + .1 * sin(g.time * 3), .2);
    this.lidK = k(this.lidK, this.lid ? 1 : 0, 9); this.pinK = k(this.pinK, this.done('safety') ? 1 : 0, 8); D.pin.pull(this.pinK); D.pin.lamp(this.done('safety') ? 2 : this.done('range') ? 1 : 0); D.panel.cover(this.lidK); this.poke = max(0, (this.poke ?? 0) - dt * 4); D.panel.press(this.poke); D.panel.stick(run * (i === GRABBED ? -1 : 1) * .8); D.power.arm.rotation.x = k(D.power.arm.rotation.x, this.done('power') ? 0 : 2.4, 10); D.power.lamp(this.done('power') ? 2 : 1); this.bs = max(0, (this.bs ?? 0) - dt * .8); D.bell.swing(.6 * this.bs * sin(g.time * 14)); const sat = this.head.st === 'seat'; D.cradle.cup.position.y = k(D.cradle.cup.position.y, sat ? .63 : .66, 9); D.cradle.lamp(sat ? 2 : this.done('head') && !s.broke ? 1 : 0);
    const b = this.foe?.live ? this.foe.body : null, dx = b ? b.x - O.x : 9, dz = b ? b.z - O.z : 9, dot = b && this.done('power') && hypot(dx, dz) < 3.3 && i < APART ? [dx, dz] : null, load = (sat ? .12 : 0) + (dot && hypot(dx, dz) < GRAB.zone && i < GRABBED ? .62 : i === GRABBED && this.t < GRIP.snap ? .8 + .2 * sin(g.time * 20) : 0); this.load = k(this.load ?? 0, load, 5); D.gauge.needle(this.done('power') ? .08 + .8 * this.load + .01 * sin(g.time * 21) : 0); PREP.forEach((p, n) => D.panel.lamps[n]?.(!this.done('power') ? 0 : this.done(p.id) ? 2 : 1));
    // 조명: 집게가 힘을 쓸 때마다 방의 등이 가라앉는다. 초당 세 번을 넘지 않는다
    const E = g.evolve.scene, pulse = v => { const n = floor(g.time * v), x = sin(n * 12.9898) * 43758.5; return x - floor(x) > .4; }; if (g.exhibit && i >= OPERATED && i < DONE) g.exhibit.ext = i === OPERATED ? soft ? .6 : pulse(1.5) ? .75 : .5 : i === GRABBED ? soft ? .4 : this.t > GRIP.snap ? .22 : pulse(2.6) ? .7 : .16 : i === APART ? .16 : i === MORPH ? E?.step === 'dark' ? 0 : soft ? .22 : pulse(1.5) ? .3 : .12 : (this.flickIn = (this.flickIn ?? 1) - dt) < .25 ? (this.flickIn < 0 && (this.flickIn = rnd(1.6, 3.4)), .15) : .5; else if (g.exhibit) g.exhibit.ext = 1;
    if (this.lamps) this.lamps.forEach((L, n) => { const p = i <= APART ? (n ? .7 : 1.6) * (soft ? 1 : i === GRABBED && this.t < GRIP.snap ? pulse(2.6) ? 1.1 : .6 : 1) * (i === APART ? .7 : 1) : E?.step === 'dark' || E?.step === 'show' ? 0 : .3; L.power = k(L.power, p, 9); if (!n) { L.x = O.x + sin(G.sway) * (G.sw ?? 0) * 9; L.z = O.z + cos(G.sway * .8) * (G.sw ?? 0) * 6; } L.color = i === GRABBED && this.t < .5 ? 0xff5a38 : n ? 0xff8a60 : 0xffb488; });
    if ((this.drawIn = (this.drawIn ?? 0) - dt) < 0 && hypot(g.player.body.x - O.x, g.player.body.z - O.z) < 30) { this.drawIn = .2; const n = this.note && this.noteFor > g.time ? this.note : null, w = this.next(); D.panel.draw({ on: this.done('power'), title: n?.[0] ?? (s.broke ? '갈고리 없음' : i < READY ? `준비 ${PREP.filter(p => this.done(p.id)).length} / ${PREP.length}` : i >= INSIDE && i <= PANEL ? '범위 안에 하중 있음' : i > PANEL ? '작동 중' : '작동 가능'), sub: n?.[1] ?? (s.broke ? '장치 이상' : i < READY ? w?.name ?? '' : i <= LURING ? '범위가 비어 있음' : i === COMING ? dot ? '하중 접근 중' : '범위가 비어 있음' : i <= PANEL ? '작동 가능' : '물러서십시오'), bad: n?.[0] === '작동 거부' || s.broke || i > PANEL, dot, load: this.load, h: (G.h - RIG.low) / (RIG.up - RIG.low) }); }
  }
  told() { const p = this.next(); return { [UNKNOWN]: '', [FOUND]: '작업실의 대형 집게를 살펴본다', [PREPARE]: p ? p.name : '준비가 끝났다', [READY]: '작동 조건이 모두 갖추어졌다', [ARMED]: '집게가 준비되었다. 종을 울려 여럿이를 부른다', [LURING]: '종소리가 퍼진다', [COMING]: '눈을 떼는 사이마다 여럿이가 다가온다', [INSIDE]: '여럿이가 받침대의 머리를 만진다. 바깥 패널로 간다', [PANEL]: '덮개를 열고 작동 단추를 누른다', [OPERATED]: '집게가 천천히 내려온다', [GRABBED]: this.t < 3.4 ? '집게가 붙잡아 들어 올린다' : '솔기가 하나씩 터진다', [APART]: '흩어진 채 멎었다', [MORPH]: '부품이 서로 끌려가 다시 붙는다', [MUTATED]: '새로운 모습', [CHASE]: '멎었다가 튀고, 무너져 미끄러진다', [DONE]: '끝났다' }[this.i]; }

  // ══ 맵 둘러보기 ══
  stopAll() { const g = this.g, m = this.demo?.m, G = this.grip; if (g.evolve.on) g.evolve.stop(); this.lights(0); this.music?.set(0, .5); if (m) { this.loose(m); m.air = null; m.rage = 0; m.rg = null; if (m.actor) { this.still(m); this.whole(m); m.actor.wreck.split?.(null); m.actor.wreck.volt = 0; m.actor.smear = 0; m.actor.wreck.tal?.hide(); } } this.fall = []; this.shards = []; this.mask = null; for (const b of this.bits) { b.m.visible = false; b.q = null; } this.s.broke = 0; this.s.prep = {}; this.s.bout = 0; this.i = UNKNOWN; this.t = 0; this.m = null; this.lured = null; this.lid = 0; this.sus = 0; this.note = null; this.empty = null; this.did.clear(); Object.assign(G, { gone: 0, h: RIG.up, open: .4, tw: 0, sw: .014 }); this.setHead(); this.again = 0; this.deaf = this.cool = 0; this.eyed = 0; g.scares.power = 1; }
  ready2() { for (const p of PREP) this.s.prep[p.id] = 1; this.setHead(); }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, m = this.demo.m, P = this.post, at = atan2(-(O.x - P.x), -(O.z - P.z)); if (goal === FOUND) { this.stand({ x: 143.4, z: -78.6 }, atan2(-(O.x - 143.4), -(O.z + 78.6))); this.to(FOUND); return this.sync(); } this.ready2(); this.stand(P, at); g.player.pitch = -.08; this.i = ARMED; this.lure('bell'); m.appear({ x: 131, y: O.y, z: -66 }, 'idle', { life: 0, yaw: 1.8 }); m.limit = 1e6; this.m = m; this.to(COMING); this.ph = 'walk'; this.walkFor = 99; if (goal === COMING) return this.sync(); Object.assign(m.body, { x: O.x, y: O.y, z: O.z }); m.yaw = atan2(...SEAT); this.to(INSIDE); if (goal === INSIDE) { this.stand({ x: 138.6, z: -78.4 }, -PI / 2); return this.sync(); } this.lid = 1; this.to(PANEL); this.to(OPERATED); if (goal === OPERATED) return this.sync(); this.grip.open = 1; this.grip.h = RIG.low; this.to(GRABBED); if (goal === GRABBED) { this.t = 2.4; for (const k of ['w0', 'w1', 'f', 'v']) this.did.add(k); return this.sync(); }
    if (goal === MORPH) { this.t = GRIP.snap - .05; for (const k of ['w0', 'w1', 'w2', 'f', 'v', 'f2']) this.did.add(k); this.grip.h = RIG.low + GRIP.lift; m.body.y = O.y + GRIP.lift; if (m.actor) { m.actor.update(.03, { ...m.body, yaw: m.yaw }); } this.snap(m); for (const [, n] of GRIP.tear) this.did.add(n); this.did.add('snap'); for (let i = 0; i < 160 && !this.fall.every(q => q.rest); i++) for (const q of [...this.fall, ...this.shards]) q.step(1 / 30, g.world); for (const q of this.fall) q.rest = 1; this.t = GRIP.end; this.to(APART); this.t = 1; return this.sync(); }
    this.whole(m); g.mut.force('doll', 4); g.mut.rec('doll').evo = { ride: 'claw', scene: 'pincer', t: 0, shown: 1 }; this.s.broke = 1; this.grip.gone = 1; this.setHead(); this.i = MORPH; this.to(MUTATED); Object.assign(m.body, { x: O.x, y: O.y, z: O.z }); this.to(CHASE); m.enter('chase'); m.mem = { ...g.player.body, vx: 0, vz: 0 }; m.sees = true; this.sync();
  }
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('doll', 0); g.mut.tune(m); this.ready2(); this.i = ARMED; this.stand(this.post, atan2(-(O.x - this.post.x), -(O.z - this.post.z))); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.ui.say('작업 종을 울려 여럿이를 부른다. 눈을 떼야 다가온다. 노란 원 안에 들어서면 패널에서 덮개를 열고 작동 단추를 누른다.', 7); }
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const D = this.demo, i = this.i, m = D.m, g = this.g, top = { x: O.x, y: O.y + 2.4, z: O.z }, P = this.post;
    if (i < READY) { const p = this.next(); if (!p) return true; const k = this.kits[p.kit], q = D.goal?.id === p.id ? D.goal : D.goal = { id: p.id, ...k.at(p.kit === 'cradle' ? -.95 : 0, 0, p.kit === 'cradle' ? -.55 : 1.15), n: 0 }, a = k.at(0, p.kit === 'dummy' ? 1.6 : .85, .1); if (H.walk(q, 4.6)) { H.stop(); H.look(a, 7); q.n += dt; if (q.n > .9) this.finish(p.id); } return true; } D.goal = null;
    if (i <= LURING) { H.stop(); if (i === ARMED) { H.look(this.kits.bell.at(0, 1.1, .2), 5); D.n = (D.n ?? 0) + dt; if (D.n > 1) { D.n = 0; this.ring(); if (this.i === LURING) { m.appear({ x: 131, y: O.y, z: -66 }, 'idle', { life: 0, yaw: 1.8 }); m.limit = 1e6; } } } else H.look(top, 3); return true; }
    if (i === COMING) { if (H.walk(D.p ??= { ...P }, 3)) { H.stop(); const near = hypot(m.body.x - O.x, m.body.z - O.z) < 1.5, away = (this.t % 4.2) < 3 && !near; H.look(away ? this.kits.panel.at(-.3, .75, 0) : { ...H.chest(), y: O.y + 1.2 }, 5); } return true; } if (i === INSIDE) { if (H.walk(D.p ??= { ...P }, 2)) { H.stop(); H.look(H.chest(), 3); } return true; } if (i === PANEL) { H.stop(); H.look(this.t < 1.6 ? this.kits.panel.at(.3, .8, .05) : H.chest(), 4); if (this.t > .7 && !this.lid) this.fire(); if (this.t > 1.9 && !D.hit) { D.hit = 1; this.cool = 0; this.fire(); } return true; } D.hit = 0;
    if (i < CHASE) { H.stop(); H.look(i >= APART ? { x: O.x, y: O.y + .7, z: O.z } : i === GRABBED && this.t > GRIP.snap ? { x: O.x, y: O.y + 1, z: O.z } : { x: O.x, y: O.y + (i === OPERATED ? 1.9 : 1.6 + m.body.y - O.y), z: O.z }, 3.5); return true; } if (this.t > .1 && this.t < 9) H.flee(6.6); else { H.stop(); H.look(H.chest(), 4); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE) { if (m.d < 2.6 && m.live && m.mode === 'chase' && m.rg?.st !== 'halt') m.fury2('halt', 1.2); if (this.t > 19) this.ended(); } this.line && (this.line.textContent = this.told()); }
}
