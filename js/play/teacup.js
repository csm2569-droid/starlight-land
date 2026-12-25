// 목화의 첫 등장: 찻잔 놀이기구(rides.js의 Cups). 저절로 도는 찻잔에 인형들과 함께 앉아 있다
//   앉아 있음(장식처럼 보인다) → 이상한 시선(보지 않는 사이에 고개가 달라진다) → 목만 반대로 돎 → 임무 완료 → 급정지 → 조명 점멸 → 잔에서 내려옴 → 플레이어를 알아봄 → 첫 추격 → 완료
//   목화는 실제로 도는 판과 잔에 실려 있다. 내릴 때도 테두리를 앞발로 짚고 넘어와 바닥에 선다. 자리를 건너뛰지 않는다
//   추격에서 목을 쓰는 법은 hunters.js의 Sheep(stalk), 목의 손잡이는 monsters/sheep.js의 crane. 플레이어의 자리는 보거나 들었을 때만 안다
// 자료는 data/sheep.js, 물건은 teakit.js. 저장은 g.state.teacup: i 상태, got 거쳐 간 상태, did 끝낸 임무, bout 붙잡힌 횟수
import { Affair, clampTo as clamp, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { MISSION, TEA } from '../data/sheep.js';
import { breaker, brake, log, riders } from './teakit.js';
import { CUPS2 } from '../world/thrill.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, sign, PI } = Math, TAU = PI * 2, one = (t, a, w) => ease(clamp((t - a) / w, 0, 1));
export const STATES = ['UNSEEN', 'SEATED', 'WATCHING', 'TWISTED', 'MISSION_DONE', 'RIDE_STOPPED', 'LIGHTS_FLICKER', 'STEP_DOWN', 'NOTICED', 'FIRST_CHASE', 'FIRST_CHASE_DONE'];
const [UNSEEN, SEATED, WATCH, TWIST, READY, STOPPED, FLICKER, STEP, NOTICE, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = { [SEATED]: [UNSEEN], [WATCH]: [UNSEEN], [TWIST]: [UNSEEN], ...Object.fromEntries([STOPPED, FLICKER, STEP, NOTICE, CHASE].map(i => [i, [READY]])) };
export const STEPS = [['ride', '찻잔 사이', SEATED], ['watch', '이상한 시선', WATCH], ['twist', '목만 반대로', TWIST], ['stop', '급정지', STOPPED], ['light', '조명 점멸', FLICKER], ['down', '찻잔에서 내려옴', STEP], ['chase', '첫 추격', CHASE]];
const O = { x: CUPS2.x, y: CUPS2.y, z: CUPS2.z }, SEAT = 2, FLOOR = O.y + .34, SINK = -.16, BACKW = -.12; // 목화가 앉는 잔, 판의 높이, 잔 안에서 앉은 높이와 뒤로 물러난 정도
const TOY = { x: 0, y: 2.5, z: .92 };

export class Teacup extends Affair {
  constructor(g) { super(g, { key: 'teacup', who: 'sheep', states: STATES, back: BACK, steps: STEPS, label: '목화 첫 등장' }); this.s.did ??= {}; this.dim = g.air.dimmer(e => hypot(e.x - O.x, e.z - O.z) < 17); this.glow = 1; this.did = new Set(); this.build(); this.bar(); this.resume(); }
  get ride() { return this.g.rides.by.cups; }
  get busy() { return this.i >= STOPPED && this.i < DONE; } get on() { return this.busy; }
  // 후반까지 가 버린 이야기에서는 첫 등장을 새로 시작하지 않는다
  get late() { const g = this.g; return !!g.story && (g.flag('powered') || g.flag('below') || g.flag('plaza')); }
  // 첫 등장이 끝나기 전까지 목화는 다른 곳에 나오지 않는다 (cast.js, realm.js)
  get holds() { return !!this.g.story && !this.over && !this.late; }
  // 인형의 집에서 공장 열쇠를 얻은 뒤부터 찻잔이 저절로 돈다
  get live() { const g = this.g; return !g.story || !this.late && (g.has('key_factory') || !!g.state.got?.includes('key_factory')); }
  resume() { const g = this.g, i = this.s.i; if (!g.story) return; if (this.fresh && (this.late || (g.state.cast?.met?.sheep ?? 0) > 0)) { this.i = DONE; this.keep(); return; } this.i = i === DONE ? DONE : i >= READY ? READY : UNSEEN; this.quick = i > STOPPED; }
  skip() { if (this.over || this.demo || !this.g.story || this.busy) return; this.unseat(); this.i = DONE; this.keep(); }

  // ── 물건과 임무 ── 퍼즐이 정해지면 그 퍼즐에서 finish('단계')를 부른다 (data/sheep.js)
  build() {
    const g = this.g, me = this, C = g.carousel, MAKE = { log, breaker, brake }; this.kits = {}; this.dev = {}; for (const q of MISSION) { const [x, z] = q.at, y = g.world.ground(x, z, O.y + 1)?.y ?? O.y, k = this.kits[q.kit] = C.kit('tc_' + q.id, x, y, z, atan2(x - O.x, z - O.z), { range: 60 }), D = this.dev[q.kit] = MAKE[q.kit](k); k.spot('tc_' + q.id, D.at, .34, { reach: 2.4, name: q.thing, on: () => !me.demo && (!g.story || me.live || me.done(q.id)), get verb() { return me.done(q.id) ? '조사하기' : q.verb; }, act: () => me.touch(q) }); } this.dolls = riders(g, this.ride.cup); this.pullK = this.cutK = 0; g.nav.clear();
  }
  done(id) { return !!this.s.did[id]; }
  next() { return MISSION.find(q => !this.done(q.id)) ?? null; }
  get met() { return MISSION.every(q => this.done(q.id)); }
  touch(q) { const g = this.g; if (this.done(q.id)) return g.say(q.id === 'brake' ? '손잡이는 끝까지 당겨져 있다.' : q.done, 5); if (this.i === UNSEEN) return g.say('지금은 아무 일도 없다.', 3); if (q.after && !this.done(q.after)) { this.snd(this.kits[q.kit], 'switch', { cut: 0, gain: .4 }); return g.say(q.wait, 4.5); } if (!q.temp) return; if (this.finish(q.id) && q.done) g.say(q.done, 6); }
  finish(id) {
    const q = MISSION.find(q => q.id === id); if (!q || this.done(id) || this.i >= READY || q.after && !this.done(q.after)) return false; if (this.i === UNSEEN) return false; this.s.did[id] = 1; this.keep(); const k = this.kits[q.kit], g = this.g; g.noise(8);
    if (id === 'power') { this.snd(k, 'switch', { cut: 2, gain: 1, rate: .7 }); this.ride.snd('motor', { from: [0], gain: .5, rate: .45, length: 1.6, fadeOut: 1 }); } else if (id === 'brake') { this.snd(k, 'ratchet', { from: [0, 1], gain: .9, rate: .7 }); this.snd(k, 'lock', { cut: 2, gain: .8, delay: .25 }); } else this.snd(k, 'rabbit_cloth', { cut: 0, gain: .35, rate: 1.6 });
    if (this.met) { if (this.i === SEATED) this.to(WATCH); if (this.i === WATCH) this.to(TWIST); this.to(READY); } else if (id === 'power' && this.i === WATCH) this.shiftIn = min(this.shiftIn, 1); return true;
  }
  snd(k, name, o = {}) { const p = k.at ? k.at(0, .8, .1) : k; return this.g.shot(name, { ...p, bus: 'machine', ref: 4, gain: .7, solid: false, send: .4, ...o }); }
  once(k, at, fn) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); fn(); } }

  // ── 잔에 앉기 ── 자리는 도는 판과 잔에서 그대로 나온다
  cupAt() { const r = this.ride, [R, a0] = CUPS2.cups[SEAT], a = a0 + r.a, p = r.cup[SEAT]; return { x: O.x + sin(a) * R, z: O.z + cos(a) * R, yaw: r.a + p.rotation.y }; }
  hold() { const m = this.m, b = m.body, c = this.cupAt(), y = this.face0 + c.yaw; Object.assign(b, { x: c.x + sin(y) * BACKW, y: FLOOR + SINK, z: c.z + cos(y) * BACKW, vy: 0, grounded: true }); m.yaw = y; m.v = m.spin = 0; m.moved = m.faced = true; }
  seat() {
    const g = this.g, m = this.foe, p = g.player.body; if (!m || g.evolve.on) return false; if (!m.ready) { if (m.failed && g.story) { this.i = DONE; this.keep(); this.free2(); } else m.load?.(); return false; } if (m.live) { if (m.hiddenAt(m.body) && !m.tracking) m.vanish(); return false; } const c = this.cupAt(); if (!this.demo && !g.outOfView(c.x, FLOOR + 1.6, c.z) && hypot(c.x - p.x, c.z - p.z) < 48) return false;
    this.face0 = 0; m.appear({ x: c.x, y: FLOOR + SINK, z: c.z }, 'idle', { life: 0, stage: 2, yaw: c.yaw }); m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; m.stoop = 0; this.m = m; const a = m.actor; a.glue = true; a.slow = 0; this.neck = { w: 1, v: { ...TOY }, long: 1.02, fast: 12, aim: 0, yaw: 0, pitch: .12, roll: .1, sit: 1, hoof: [1.38, 1.1] }; a.crane = this.neck; this.look = { aim: 0, roll: .1, x: 0, y: 0 }; this.hold(); for (let i = 0; i < 6; i++) { a.update(.05, { ...m.body, yaw: m.yaw }, { d: 20 }); a.crane = this.neck; } return true;
  }
  unseat() { const m = this.m; if (m) { this.free(); if (m.live && m.mode !== 'grab') m.vanish(); } this.m = null; this.unlit(); this.free2(); }
  free() { const m = this.m; if (!m) return; this.loose(m); m.eerie = 0; if (m.actor) { m.actor.slow = 1; m.actor.crane = null; } }
  free2() { this.ride.guide = null; }
  unlit() { this.g.unlight('tc_a'); this.lamp = null; if (this.shaded) { this.shaded = 0; this.g.shade = 1; this.g.scares.power = 1; } }
  eyed() { const g = this.g, b = this.m.body; return !g.hidden && (g.seen(b.x, b.y + 2.4, b.z, 1.05) || g.seen(b.x, b.y + 1.2, b.z, 1.05)); }
  headAt() { return this.m?.actor?.at('head') ?? { x: this.m.body.x, y: this.m.body.y + 2.4, z: this.m.body.z }; }

  began = {
    [SEATED]() { this.did.clear(); this.n = 0; this.near = 0; this.g.launch?.i === 1 || this.g.hint?.('tc_ride', '꺼져 있던 찻잔이 혼자 돌고 있다. 어딘가에 멈추는 장치가 있을 것이다.'); },
    [WATCH]() { this.shiftIn = 1.2; this.n = 0; },
    [TWIST]() { this.shiftIn = 1; this.tw = 0; this.look.aim = 1; },
    [READY]() { const g = this.g; this.rest(); this.calmOthers(); if (g.story) g.save?.(); },
    [STOPPED]() { const g = this.g, r = this.ride; this.did.clear(); this.v0 = r.v || TEA.spin; r.guide = { v: 0, rate: 5, tune: 0 }; this.rest(); this.calmOthers(); r.snd('cups_stop', { cut: 0, gain: comfort.gentle ? .8 : 1.1, ref: 13, bus: 'alarm' }); r.snd('cups_stop', { from: [1, 2], gain: .7, ref: 9, delay: .5 }); g.quake = max(g.quake ?? 0, .4 * max(0, 1 - hypot(g.player.body.x - O.x, g.player.body.z - O.z) / 26)); g.noise(20, O, 'ride'); g.sound.director.hushLeft = max(g.sound.director.hushLeft ?? 0, 14); g.sound.engine.duck(.2, 420, 3, 1.6); },
    [FLICKER]() { this.did.clear(); this.lamp = this.g.light('tc_a', { x: O.x, y: O.y + 5.2, z: O.z, color: 0xffb0a0, power: 0, own: 1 }); this.saw = { ...this.g.player.body }; },
    [STEP]() { const m = this.m, b = m.body, c = this.cupAt(); this.did.clear(); this.path = this.wayDown(c); this.A = { x: b.x, y: b.y, z: b.z, yaw: m.yaw }; m.actor.slow = 1; m.looks = true; this.n0 = { ...this.neck.v }; },
    [NOTICE]() { const m = this.m, a = m.actor; this.did.clear(); a.glue = false; this.neck.hoof = null; this.neck.sit = 0; m.looks = true; },
    [CHASE]() { const g = this.g, m = this.m; this.free(); m.eerie = 1; m.nk = null; m.life = 0; m.limit = 1e6; this.calm = 0; this.free2(); g.hint('tc_chase', '목화는 목을 높이 들어 멀리까지 본다. 목을 드는 동안 몸은 멈춘다. 그때 가려진 곳으로 달아나자.'); },
    [DONE]() { const g = this.g, m = this.m; this.unlit(); this.free2(); if (m) { this.free(); if (m.live && m.mode !== 'grab') { m.life = 0; m.limit = 40; if (m.mode !== 'leave') m.enter('leave'); } } this.m = null; g.events?.rest(40); g.cast?.rest(80); g.scares.rest(30); if (g.story) { g.save?.(); g.after(3.5, () => g.say('방울 소리가 멀어졌다. 찻잔 하나가 비어 있다.', 5)); } },
  };
  told() { return { [UNSEEN]: '', [SEATED]: '인형들 사이에 양 인형 하나가 앉아 돌고 있다', [WATCH]: '눈을 뗄 때마다 고개가 조금씩 이쪽을 향한다', [TWIST]: '찻잔은 돌아가는데 목만 반대쪽으로 움직인다', [READY]: '임무가 끝났다', [STOPPED]: '찻잔이 갑자기 멈춘다', [FLICKER]: '조명이 불규칙하게 깜빡이고 목이 솟는다', [STEP]: '테두리를 짚고 찻잔에서 내려온다', [NOTICE]: '플레이어를 알아본다', [CHASE]: this.m?.actor?.crane?.w > .5 ? '몸은 멈추고 목만 뻗어 살핀다' : '쫓아온다', [DONE]: '끝났다' }[this.i]; }
  // 내려설 자리: 플레이어 쪽에 가깝고 비어 있는 곳
  wayDown(c) { const g = this.g, p = g.player.body, a0 = atan2(p.x - c.x, p.z - c.z); for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, x = c.x + sin(a) * 2.5, z = c.z + cos(a) * 2.5, y = g.world.ground(x, z, FLOOR + .3)?.y; if (y === undefined || abs(y - FLOOR) > .6 || hypot(x - O.x, z - O.z) < 2.6 || g.world.resolve({ x, y: y + .05, z, r: .55 }) || hypot(x - p.x, z - p.z) < 1.8) continue; return { x, y, z, a }; } return { x: c.x + sin(a0) * 2.5, y: FLOOR, z: c.z + cos(a0) * 2.5, a: a0 }; }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; this.t += dt; if (this.demo) this.watch(dt); this.gear(dt); if (g.act === 'gala' || this.over && !this.demo || g.frozen) return; const p = g.player.body, d = hypot(p.x - O.x, p.z - O.z), m = this.m; if (this.late && this.i < STOPPED) { this.unseat(); this.i = DONE; this.keep(); return; }
    if (this.i >= SEATED && (!m || !m.live) && !(this.i === READY && !m)) return this.lost(); if (g.events?.ending) { while (this.i < DONE - 1) this.i++; return this.to(DONE); } if (this.i && this.i < READY && d > TEA.near + 14 && !this.demo) { this.unseat(); return this.back(UNSEEN, '떠남'); } if (this.i >= STOPPED && this.i < CHASE && d > 52 && !this.demo) { this.unseat(); this.quick = 1; return this.back(READY, '떠남'); }
    if (m && this.i < STEP) this.hold(); [this.arrive, this.seated, this.watching, this.twisting, this.finished, this.halted, this.flicker, this.stepping, this.noticing, this.chase, () => {}][this.i].call(this, dt, d);
  }
  lost() { const m = this.m; if (m) this.free(); this.unlit(); this.m = null; this.free2(); if (this.demo) return this.ended(); if (this.i < READY) return this.back(UNSEEN, '사라짐'); this.s.bout = (this.s.bout ?? 0) + 1; if (this.i === CHASE && this.s.bout >= 2 || this.i === READY) { while (this.i < DONE - 1) this.i++; return this.to(DONE); } this.quick = 1; this.wait1 = this.g.time + 14; this.back(READY, '놓침'); }
  dropped() { if (this.m && !this.over && this.i >= SEATED) this.free(); }
  // 멀리서 찻잔이 저절로 돌기 시작한다
  spin() { this.ride.guide ??= { v: TEA.spin, rate: .2, tune: .32 }; }
  arrive(dt, d) { const g = this.g; if (d > TEA.near && !this.demo || g.act === 'gala' || !this.live || g.story && (g.launch?.busy || g.exhibit?.on)) { if (this.ride.guide && this.i === UNSEEN) this.free2(); return; } this.spin(); if (this.seat()) this.to(SEATED); }
  // 고개를 정한 쪽으로 천천히. k = 빠르기
  pose2(dt, k) { const N = this.neck, L = this.look, q = min(1, dt * k); N.aim += (L.aim - N.aim) * q; N.roll += (L.roll - N.roll) * q; N.v.x += (TOY.x + L.x - N.v.x) * q; N.v.y += (TOY.y + L.y - N.v.y) * q; N.v.z += (TOY.z + (L.z ?? 0) - N.v.z) * q; }
  seated(dt, d) { if (d < TEA.close || this.demo) this.near += dt; if (this.near > TEA.calm || this.done('log') && this.near > 2) this.to(WATCH); }
  // 보지 않는 사이에만 크게 달라진다. 보고 있으면 알아채기 어려울 만큼 느리게 따라온다
  watching(dt, d) { const m = this.m, see = this.eyed(); m.looks = true; this.pose2(dt, see ? .22 : 5); if (!see || this.demo) this.shiftIn -= dt; if (this.shiftIn < 0) { this.shiftIn = rnd(...TEA.subtle); this.n++; this.look = { aim: min(1, .3 + this.n * .28), roll: rnd(-.35, .35), x: rnd(-.12, .12), y: rnd(-.25, .18), z: rnd(-.15, .1) }; if (this.n > 1 && d < 22) m.sing('neck_crack', { cut: floor(rnd(0, 5)), gain: .16, rate: 1.2, ref: 3, tone: 2600 }); if (this.n > 1 && d < 26) m.sing('sheep_bell', { gain: .14, rate: .9, ref: 5, tone: 2600 }, 'chest'); } if (this.done('power') && this.n > 0 && (this.t > 3 || this.demo) || this.demo && this.n > 3) this.to(TWIST); }
  // 잔이 도는 동안 목은 회전과 반대쪽으로 움직인다. 몸은 그대로 실려 간다
  twisting(dt) {
    const m = this.m, N = this.neck, a = m.actor; this.shiftIn -= dt; if (this.tw <= 0) { this.pose2(dt, 3); if (this.shiftIn < 0) { this.tw = rnd(2.6, 3.6); this.way = -(sign(this.ride.v) || 1); this.ang = 0; this.beat = 0; m.sing('neck_crack', { cut: 5, gain: .5, rate: .9, ref: 6, solid: false }); if (!this.told1 && this.g.story) { this.told1 = 1; this.g.after(3, () => this.i === TWIST && this.g.say('저 양 인형의 목이, 찻잔이 도는 쪽과 반대로 움직이고 있다.', 5)); } } return; }
    this.tw -= dt; this.beat -= dt; if (this.beat < 0) { this.beat = rnd(.2, .55); this.rate = Math.random() < .25 ? .1 : rnd(1, 2.6); if (this.rate > 1.8) m.sing('neck_crack', { cut: floor(rnd(0, 5)), gain: .34, rate: rnd(.9, 1.15), ref: 5 }); } this.ang += this.way * this.rate * dt; const s = this.ang + (m.yaw - this.ride.a - this.ride.cup[SEAT].rotation.y) * 0, e = sin(clamp(this.tw / .8, 0, 1) * PI / 2); N.v.x = mix(TOY.x, sin(s) * 1.05, e); N.v.z = mix(TOY.z, .42 + cos(s) * .8, e); N.v.y = TOY.y + .12 * sin(s * 2); N.yaw = wrap(s) * .8 * e; N.roll = .5 * sin(s * 1.5) * e; N.aim = 1 - e; if (this.tw <= 0) { N.yaw = 0; this.shiftIn = rnd(...TEA.twist); this.look = { aim: 1, roll: rnd(-.5, .5), x: 0, y: .15, z: .1 }; if (a) a.t += .5; }
  }
  finished(dt, d) { const g = this.g; if (!this.m) { if (g.time < (this.wait1 ?? 0) || d > TEA.near) return; this.spin(); if (!this.seat()) return; this.t = 0; this.look = { aim: 1, roll: .3, x: 0, y: .1 }; return; } this.neck.yaw = 0; this.pose2(dt, 2); this.m.looks = true; if (this.t > .55 && !g.ui.mode && !this.crowded && d < 34) this.to(STOPPED); }
  // 판은 멎었는데 고개는 돌던 쪽으로 더 나갔다가 되돌아온다
  halted(dt) { const N = this.neck, t = this.t, s = sign(this.v0), k = Math.exp(-t * 2.2) * sin(min(t * 5.5, PI * 3)); N.v.x = s * .9 * k; N.v.y = TOY.y - .25 * abs(k); N.roll = -s * .9 * k; N.aim = one(t, 1, .8); this.once('b', .35, () => this.m.sing('sheep_bell', { gain: .7, rate: .8, ref: 8 }, 'chest')); if (t > (this.quick ? 1 : 1.9)) this.to(FLICKER); }
  // 목이 마디마디 솟는다. 불이 켜질 때마다 조금씩 더 높다
  flicker(dt) {
    const N = this.neck, m = this.m, T = this.quick ? 1.7 : 3.4, u = clamp(this.t / T, 0, 1), n = floor(u * 6), f = u * 6 - n, k = (n + ease(clamp(f * 4, 0, 1))) / 6; m.actor.slow = 1; N.long = 1.7; N.fast = 14; N.v.x = .14 * sin(n * 5.1); N.v.y = TOY.y + 1.15 * k; N.v.z = TOY.z - .35 * k; N.roll = .55 * sin(n * 2.3) * (1 - u); N.pitch = .1; N.aim = 1; N.kink = .1 * k; if (n !== this.nth) { this.nth = n; m.sing('neck_crack', { cut: n % 5, gain: .5 + n * .05, rate: 1 - n * .04, ref: 8, solid: false }); } this.nudge(this.headAt(), .6); if (this.t > T + .3) { this.nth = -1; this.to(STEP); }
  }
  stepping(dt) {
    const m = this.m, b = m.body, a = m.actor, N = this.neck, A = this.A, B = this.path, T = 3.1, u = clamp(this.t / T, 0, 1), c = this.cupAt(), go = one(u, .3, .62), rise = one(u, .12, .3) * (1 - one(u, .62, .3)); m.moved = m.faced = true; m.v = 0; const yaw = A.yaw + wrap(B.a - A.yaw) * one(u, 0, .34); m.yaw = yaw; b.x = mix(A.x, B.x, go); b.z = mix(A.z, B.z, go); b.y = mix(A.y, B.y, one(u, .3, .6)) + rise * .95; N.sit = 1 - one(u, .66, .24); N.hoof = [mix(1.38, .5, one(u, .55, .3)) - rise * .55, 1.0]; N.hw = 1 - one(u, .74, .2); N.v.x = .3 * sin(this.t * 2.4); N.v.y = mix(TOY.y + 1.1, 2.6, one(u, .3, .5)); N.v.z = mix(.6, 1.3, one(u, .2, .5)); N.roll = .3 * sin(this.t * 1.9); N.kink = .1 * (1 - u); N.aim = 1; m.looks = true;
    this.once('a', .35, () => m.sing('cups_stop', { cut: 4, gain: 1, ref: 9, solid: false }, 'chest')); this.once('b', T * .66, () => { m.sing('sheep_bell', { gain: .9, rate: .85, ref: 8 }, 'chest'); this.ride.snd('cups_stop', { from: [1, 3], gain: .5, at: b }); }); this.once('c', T * .9, () => { this.g.rides.dust(b.x, b.y, b.z, .5); this.snd(b, 'drop', { gain: .5, rate: .8 }); }); this.nudge(this.headAt(), .6); if (u >= 1) { Object.assign(b, { x: B.x, y: B.y, z: B.z }); this.to(NOTICE); }
  }
  // 몸은 가만히 있고 목만 다가온다. 그러고 나서야 달려든다
  noticing(dt) {
    const m = this.m, g = this.g, b = m.body, p = g.player.body, N = this.neck, see = this.sight(m, 40, 2.2), a = atan2(p.x - b.x, p.z - b.z), T = this.quick ? .9 : 1.7, u = clamp(this.t / T, 0, 1), r = wrap(a - m.yaw), L = clamp(m.d - 1.5, 1, 2.6); m.moved = m.faced = true; if (see) this.saw = { ...p }; m.yaw += clamp(r, -dt * 1.2, dt * 1.2); N.fast = 4; N.long = 1.9; N.v.x = sin(clamp(r, -1.4, 1.4)) * L * u; N.v.z = .4 + cos(clamp(r, -1.4, 1.4)) * L * u; N.v.y = mix(2.6, 1.75, u); N.roll = -.9 * one(u, .5, .15); N.kink = 0; this.once('n', T * .5, () => m.sing('neck_crack', { cut: 6, gain: .8, ref: 9, solid: false })); this.nudge(this.headAt(), .5); if (u < 1) return; const seen = see || m.d < 9 && !g.hidden; this.to(CHASE); if (seen) { m.enter('alert', { goal: { ...this.saw }, go2: true, for: .3 }); return m.spotted(true); } m.enter('probe', { goal: { ...this.saw, loud: 1 }, there: 0 }); m.eyes.sus = 1.6;
  }
  chase(dt) { const m = this.m; this.calm = m.tracking ? 0 : this.calm + dt; if (this.t > 2 && this.lamp && !this.demo) this.unlit(); if (this.demo) return; if (m.mode === 'leave' || this.t > TEA.tire && !m.tracking || this.t > TEA.tire * 1.7 || this.calm > 58 || m.d > 66 && !m.tracking) this.to(DONE); }
  // 두뇌가 부른다 (brain.js의 aboard)
  lead(m) { if (m !== this.m) return m.calmDown(); m.v = m.spin = 0; m.moved = m.faced = true; m.gaze = null; m.act = this.i >= STEP ? 'watch' : 'idle'; }

  // ── 장치와 조명 ── 깜빡임은 1초에 세 번을 넘지 않는다
  gear(dt) {
    const g = this.g, i = this.i, D = this.dev, p = g.player.body, k = (v, to, r) => v + (to - v) * min(1, dt * r); if (hypot(p.x - O.x, p.z - O.z) > 80 && !this.demo) return; this.cutK = k(this.cutK, this.done('power') ? 1 : 0, 9); D.breaker.arm.rotation.x = 2.5 * this.cutK; D.breaker.lamp(this.done('power') ? 0 : this.ride.guide ? 2 : 1); this.pullK = k(this.pullK, this.done('brake') ? 1 : 0, 7); D.brake.arm.rotation.x = -.45 + 1 * this.pullK; D.brake.lamp(this.done('brake') ? 1 : 0); if (this.ride.guide && i < STOPPED) this.ride.guide.tune = this.done('power') ? .2 : .32;
    const live = i >= STOPPED && i < DONE, soft = comfort.steady || comfort.soft, n = floor(g.time * 2.6), x = sin(n * 12.9898) * 43758.5, hi = x - floor(x) > .5; let to = 1; if (i === STOPPED) to = .35; else if (i === FLICKER) to = soft ? .35 : hi ? .85 : .06; else if (i === STEP || i === NOTICE) to = soft ? .3 : hi ? .5 : .16; else if (i === CHASE) to = .5; else if (this.done('power') && this.ride.guide) to = .55; this.glow += clamp(to - this.glow, -dt * 9, dt * 7); this.dim(this.glow);
    if (this.lamp) this.lamp.power = k(this.lamp.power, i === FLICKER ? soft ? .8 : hi ? 1.7 : .12 : i <= NOTICE ? soft ? .8 : hi ? 1.3 : .5 : .3, 10); if (live && hypot(p.x - O.x, p.z - O.z) < 30 && i < CHASE) { this.shaded = 1; g.shade = (g.shade ?? 1) + (.6 - (g.shade ?? 1)) * min(1, dt * 4); g.scares.power = soft ? .8 : i === FLICKER && !hi ? .45 : 1; } else if (this.shaded) { this.shaded = 0; g.shade = 1; g.scares.power = 1; }
  }

  // ══ 맵 둘러보기 ══
  stopAll() { const m = this.demo?.m ?? this.m, r = this.ride; this.m ??= m; this.free(); if (m) { m.nk = null; } this.m = null; this.unlit(); r.guide = null; r.v = 0; r.lvl = 0; this.i = UNSEEN; this.t = 0; this.did.clear(); this.s.did = {}; this.s.bout = 0; this.quick = 0; this.glow = 1; this.dim(1); this.n = 0; this.near = 0; this.told1 = 0; this.hid = this.took = 0; }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, r = this.ride; this.spin(); r.v = TEA.spin; r.a = -1.75; r.c = 0; r.pose(true); if (!this.seat()) return this.ended(); const m = this.m, S = { x: O.x + 10.3, z: O.z + 4 }; this.stand(S, atan2(-(O.x - S.x), -(O.z - S.z))); this.to(SEATED); if (goal === SEATED) return this.sync(); this.to(WATCH); if (goal === WATCH) return this.sync(); this.s.did.log = this.s.did.power = 1; this.to(TWIST); if (goal === TWIST) return this.sync(); this.s.did.brake = 1; this.to(READY); this.to(STOPPED); if (goal === STOPPED) return this.sync(); r.v = 0; this.neck.aim = 1; this.to(FLICKER); if (goal === FLICKER) return this.sync(); this.neck.v.y = TOY.y + 1.1; this.neck.long = 1.7; this.to(STEP); if (goal === STEP) return this.sync(); const q = this.path; Object.assign(m.body, { x: q.x, y: q.y, z: q.z }); m.yaw = q.a; this.to(NOTICE); this.to(CHASE); m.enter('chase'); m.mem = { ...g.player.body, vx: 0, vz: 0 }; m.sees = true; this.sync();
  }
  mine() { const g = this.g; this.close(false); g.mut.force('sheep', 0); this.stand({ x: -98, z: 56 }, 0); g.ui.say('찻잔이 저 혼자 돌고 있다. 운전 일지, 차단기, 비상 정지 손잡이를 차례로 찾아보자. 찻잔에 앉은 인형들에서 눈을 떼지 않는 편이 좋다.', 7); this.i = UNSEEN; }
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const i = this.i, m = this.demo.m, h = this.m ? this.headAt() : H.chest(); if (i < CHASE) { H.stop(); const away = i === WATCH && this.t % 5 < 1.6; H.look(away ? { x: O.x + 30, y: O.y + 1.5, z: O.z + 30 } : i === SEATED ? { x: O.x, y: O.y + 1.3, z: O.z } : { x: h.x, y: mix(h.y, m.body.y + 1.3, .5), z: h.z }, away ? 5 : 3); return true; }
    if (this.t > .1 && m.mode === 'chase' && !(m.nk?.st === 'crane')) H.flee(6.4); else { H.stop(); H.look(H.chest(), 3); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === SEATED && this.t > 7) this.to(WATCH); else if (this.i === TWIST && this.t > 13) { this.s.did.brake = 1; this.to(READY); this.t = 1; } if (this.i === CHASE) { if (m.mode === 'grab') this.took = 1; if (this.t > 12 && !this.hid) { this.hid = 1; if (m.mode === 'chase') m.lose(); m.eyes.reset(); m.sees = false; } if (this.t > 26 || this.took && m.mode !== 'grab') { this.took = 0; this.ended(); } } this.line && (this.line.textContent = this.told()); }
}
