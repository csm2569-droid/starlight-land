// 다섯 마스코트의 버릇. 여덟 상태와 눈, 귀는 brain.js와 senses.js에 있고, 여기서는 저마다 다르게 구는 부분만 정한다
//   래빗   귀가 아주 밝고 눈은 나쁘다. 몇 걸음 가다 멈춰 귀를 세운다. 느릿하다가 폭발하듯 튀어 나가고, 중간중간 숨을 고른다
//   뭉치   눈과 귀가 모두 좋다. 느리지만 지치지 않는다. 앞이 트이면 고개를 숙이고 돌진한다. 방향을 잘 못 틀어 벽을 들이받는다
//   빙글이 노래하는 동안은 귀가 어둡고, 노래가 멎으면 예민해진다. 걸음이 고르지 않고 갑자기 멈춘다. 소리가 난 곳에 엉뚱한 쪽으로 돌아온다
//   목화   작은 소리까지 듣지만 앞의 좁은 곳만 본다. 느리게 다가오다 갑자기 거리를 좁힌다. 놓치면 어둠 속에서 목을 뻗어 더듬는다
//   여럿이 발견하면 소리 없이 따라온다. 보고 있으면 멈춘다. 가까워지면 더는 멈추지 않는다
// stage = 만난 횟수에 따른 단계 1~3. 1은 둔하고 금방 포기한다
import { Euler, Quaternion, Vector3 } from 'three';
import { rnd, wrap, pick } from './monster.js';
import { Hunter } from './brain.js';
import { creepUp } from './apex.js';
import { clear } from './sight.js';
import { DRAG, LONGNECK } from '../data/sheep.js';
import { clamp } from '../monsters/rig.js';

const { hypot, atan2, sin, cos, abs, min, max, floor, PI } = Math;
const THIN = { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .22 }; // 가는 기둥은 시야를 막지 않는다
const moving = g => hypot(g.player.vx, g.player.vz);
// ── 변이로 얻는 행동: 3차 변이부터 쫓는 동안 쓴다 (brain.js의 special). run이 false면 끝, 'go'면 하면서 계속 달린다 ──
// 래빗: 웅크렸다가 크게 뛰어 덮친다. 뛰는 동안에는 방향을 바꾸지 못한다
export const leap = m => ({ run(u, dt, d) {
  const b = m.body, p = m.g.player.body; if (u.t < .55) { m.act = 'chase'; m.charge = min(1, u.t * 2.4); m.v = 0; m.face(atan2(p.x - b.x, p.z - b.z), dt * 1.6); if (!u.cry) { u.cry = 1; m.sing('rabbit_breath', { cut: 1, gain: 1.3, rate: .6, ref: 8, solid: false }); } return true; }
  if (!u.up) { u.up = 1; m.charge = 0; const L = min(12, d + 1.5), vy = 5.2, T = 2 * vy / 15; m.act = 'chase'; m.air = { vx: sin(m.yaw) * L / T, vz: cos(m.yaw) * L / T, vy, soft: 1 }; b.y += .06; m.sing('rabbit_cloth', { gain: 1.3, rate: .8, ref: 9 }); return true; } if (m.air) { m.fly(dt); if (d < 1.15 && m.open()) { m.air = null; m.g.caught(m); } return true; } m.g.quake = max(m.g.quake ?? 0, .5 * max(0, 1 - d / 14)); m.sing('drop', { gain: 1, rate: .7, ref: 8 }); m.wait = m.wild > 3 ? .25 : .8; m.v = 0; return false; } });
// 스타페이스: 몸을 길게 늘이며 미끄러지듯 다가온다. 별을 세는 소리가 빨라진다
export const stretch = m => ({ run(u, dt) { if (!u.on) { u.on = 1; m.sing('star_turn', { gain: 1.1, rate: 1.5, ref: 8 }); m.sing('groan', { from: [0, 1], gain: .7, rate: 2.1, ref: 9, solid: false }); m.k = { ...m.k, run: m.k.run * 1.16, reach: m.k.reach + .5 }; } m.stoop = 1; m.g.flick = max(m.g.flick ?? 0, .1); if (u.t > 3) { m.stoop = 0; m.g.mut.tune(m); return false; } return 'go'; } });
// 뭉치: 앞발로 땅을 내리쳐 가까이 있는 플레이어의 걸음을 휘청이게 한다. 멀면 닿지 않는다
const quake = m => ({ run(u, dt, d) { m.act = 'spot'; m.v = 0; if (u.t < .9) return true; if (!u.hit) { u.hit = 1; const g = m.g, k = max(0, 1 - d / 17); g.quake = max(g.quake ?? 0, 1.4 * k); m.sing('slam', { gain: 1.4, rate: .45, ref: 14, solid: false }); m.sing('bear_growl', { cut: 2, gain: 1.3, rate: .75, ref: 14, solid: false }); g.rides?.dust(m.body.x + sin(m.yaw), m.body.y, m.body.z + cos(m.yaw), 1); if (k > .15) { g.slow = max(g.slow ?? 0, .8 + k * 1.2); g.flick = .7; } } return u.t < 1.5; } });
// 빙글이: 엉뚱한 쪽에서 웃음소리를 내고, 자신은 소리 없이 반대로 돈다
const decoy = m => ({ run(u, dt, d) { if (!u.on) { u.on = 1; const g = m.g, p = g.player.body, a = atan2(p.x - m.body.x, p.z - m.body.z) + rnd(-.6, .6); g.shot('clown_laugh', { x: p.x + sin(a) * 8, y: p.y + 1.6, z: p.z + cos(a) * 8, gain: 1, ref: 6, solid: false, foe: true, bus: 'foe' }); g.shot('clown_tune', { cut: 1, x: p.x + sin(a) * 10, y: p.y + 1.6, z: p.z + cos(a) * 10, gain: .6, rate: .7, ref: 6, delay: .8, solid: false, foe: true, bus: 'foe' }); m.rewind = 0; m.wound = 1; const q = m.mem && d > 7 && m.flank(m.mem, m.body); if (q) { u.q = q; m.halt(); } } m.mute = true; if (u.q && u.t < 3.5) { m.act = 'chase'; if (!m.travel(u.q, m.k.run * 1.1, dt)) return true; } m.mute = false; return false; } });
// 목화: 멈춰 서서 아이 목소리로 부른다. 소리는 플레이어 가까이에서 나고, 그동안 목만 길게 뻗어 온다
const call = m => ({ run(u, dt, d) { const g = m.g; if (!u.on) { u.on = 1; const q = g.behind(2.6, rnd(-.8, .8)); g.shot('voices', { x: q.x, y: q.y, z: q.z, gain: .4, rate: 1.4, length: 2.2, ref: 3, tone: 3000, solid: false, foe: true, bus: 'foe' }); g.ui.sub(pick(['…여기야. 여기 있어.', '…같이 가자. 손 잡고.', '…뒤에 봐.']), 2.4); m.k = { ...m.k, reach: m.k.reach + 1.1 }; } m.peer = 1; m.surge = 1; if (u.t > 2.6) { g.mut.tune(m); m.peer = 0; return false; } return 'go'; } });
// 여럿이: 불빛이 끊기는 사이마다 자세를 바꾼 채 다가와 있다. 보고 있어도 멈추지 않는다
const swap = m => ({ run(u, dt) { if (!u.on) { u.on = 1; m.rush = max(m.rush, 3.2); m.mute = false; } u.n = (u.n ?? 0) - dt; if (u.n <= 0) { u.n = rnd(.35, .7); m.g.flick = max(m.g.flick ?? 0, .16); m.actor?.spec.change(m.actor, m.d < 4.5); m.sing('doll_clack', { gain: .8, rate: rnd(.7, 1.3), ref: 4 }, 'headA'); } return u.t < 3 ? 'go' : false; } });

export class Rabbit extends Hunter {
  skill(d) { return d > 4.5 && d < 11 && this.straight && this.tight < .5 ? leap(this) : null; }
  constructor(g) { super(g, 'rabbit', { face: ['head', 0, .28, .15], hold: .95 }); this.leap = () => leap(this); this.cry = '소리를 듣고 왔다. 달아나거나 숨어야 한다'; }
  start() { this.eyed = 0; this.nerve = rnd(5, 9); this.pant = 0; this.run = rnd(5, 8); this.hop = 0; }
  // 멈춰 있을 때 더 잘 듣는다
  ears() { return this.pace > .3 ? .8 : 1.1; }
  idle(dt) { super.idle(dt); if (this.seen && this.d > 14) { this.eyed += dt; if (this.eyed > this.nerve && this.life > 12) { this.eyed = 0; this.blinkOut(); } } else this.eyed = max(0, this.eyed - dt * .4); } // 오래 쳐다보면, 어느 순간 없다
  // 몇 걸음 가다 우뚝 멈춰 귀를 기울인다
  travel(q, sp, dt, back) { if (this.rage && this.mode === 'chase' && this.rg?.st === 'surge') return this.surge(q, dt); if (!this.rage && (this.mode === 'probe' || this.mode === 'search')) { if ((this.hop -= dt) < -.9) this.hop = rnd(1.1, 2.2); if (this.hop < 0) return hypot(q.x - this.body.x, q.z - this.body.z) < .8; } return super.travel(q, sp, dt, back); }
  perk() { this.sing('rabbit_cloth', { gain: .8, rate: 1.5, ref: 4 }); }
  lunge() { this.run = rnd(5, 8) + this.stage * .5; this.pant = 0; this.burst = 1.1; this.rg = null; }
  menace() { if (this.rage) return this.sing('rage_rabbit', { cut: pick([2, 3, 4]), gain: .9, rate: rnd(.95, 1.15), ref: 8, solid: false, raw: true }); if (this.g.voice?.speaking) return; this.sing('rabbit_breath', { cut: pick([1, 4]), gain: 1.1, rate: rnd(1.1, 1.3), ref: 4 }); }
  // 감전된 뒤의 추격 (play/waltz.js): 겨누기(lock) → 곧은 돌진(surge), 도중에 한 번 툭 꺾는다 → 멎어서 헐떡임(pant). 벽을 받으면 굳는다(stun). 곧게 갈 수 없으면 길을 따라 온다(path)
  charge2(st, t) { const R = this.rg = { st, t, n: 0, was: this.rg?.st }; if (st === 'lock') { this.fixed = false; this.cock = pick([-1, 1]); this.sing('zap', { cut: 6, gain: .5, rate: 1.9, length: t, ref: 7, raw: true }); } if (st === 'surge') { const M = this.mem; R.a = atan2(M.x - this.body.x, M.z - this.body.z); R.snap = t * rnd(.35, .6); this.charge = 0; this.v = max(this.v, 5); this.sing('rage_rabbit', { cut: pick([2, 3, 4]), gain: 1.05, rate: rnd(.92, 1.1), ref: 11, solid: false, raw: true }); this.actor && (this.actor.wreck.surge = 1); } if (st === 'pant') { this.fixed = true; this.sing('rage_rabbit', { cut: 5, gain: .7, rate: rnd(.95, 1.15), ref: 6, raw: true, length: t + .3 }); } return R; }
  surge(q, dt) {
    const R = this.rg, b = this.body, p = this.mem ?? q, L = hypot(q.x - b.x, q.z - b.z); if (!R.cut && (R.snap -= dt) <= 0) { R.cut = 1; if (L > 2.5) { R.a += max(-.85, min(.85, wrap(atan2(p.x - b.x, p.z - b.z) - R.a))); this.cock = -Math.sign(this.cock || 1); this.sing('volt_step', { cut: pick([5, 6, 7]), gain: .9, rate: rnd(.9, 1.2), ref: 8, raw: true }); this.actor && (this.actor.wreck.surge = 1); } } this.v = min(10.6, this.v + 34 * dt); this.way = R.a; this.yaw += wrap(R.a - this.yaw) * min(1, dt * 16); this.faced = true; this.spin = 0; const v = this.v; this.push(sin(R.a), cos(R.a), v * dt, dt); this.veer = 0; this.stuck = 0; R.n += dt;
    if (R.n > .12 && this.pace < v * .35) { this.v = 0; this.charge2('stun', 1.6); const g = this.g; this.jolted = 1; g.rides?.sparks(b.x + sin(R.a) * .5, b.y + 1.1, b.z + cos(R.a) * .5, 26); this.sing('rage_rabbit', { cut: 6, gain: 1.1, ref: 12, solid: false, raw: true }); g.quake = max(g.quake ?? 0, .6 * max(0, 1 - this.d / 18)); } return L < .8;
  }
  fury(dt, d) {
    const R = this.rg ?? this.charge2('lock', .5); R.t -= dt; const M = this.mem, b = this.body, a = atan2(M.x - b.x, M.z - b.z); if (R.st === 'surge') { if (R.t <= 0) { this.charge2('pant', rnd(.3, .65) * (d > 14 ? .5 : 1)); return 0; } return 10.6; } if (R.st === 'path') { if (this.straight && this.tight < .5 && d > 3 && (R.t <= 0 || this.sees)) this.charge2('lock', rnd(.2, .34)); return this.tight > .5 ? 6 : 7.2; }
    if (R.st === 'stun') { this.act = 'spot'; this.fixed = true; if (R.t <= 0) { this.fixed = false; this.charge2('lock', .4); } return 0; } if (R.st === 'pant') { this.act = 'watch'; this.charge = 0; if (R.t <= 0) this.charge2('lock', rnd(.2, .34)); return 0; }
    this.charge = min(1, this.charge + dt * 4); this.quick = 2; this.face(a, dt); this.quick = 1; if (R.t <= 0) { this.charge = 0; const way = this.g.nav.line(b, { x: b.x + sin(a) * min(hypot(M.x - b.x, M.z - b.z), 7), y: M.y, z: b.z + cos(a) * min(hypot(M.x - b.x, M.z - b.z), 7) }, this.ban); if (way && this.tight < .7) { this.charge2('surge', rnd(.9, 1.6)); return 10.6; } this.charge2('path', .8); return 7.2; } return 0;
  }
  drive(dt, d) { if (this.rage) return this.fury(dt, d); // 몇 초씩 끊어서 덮친다. 숨을 고르는 동안에도 눈은 떼지 않는다
    if (this.pant > 0) { this.pant -= dt; this.act = 'watch'; this.fixed = true; if (this.pant <= 0) { this.fixed = false; this.run = rnd(4.5, 7.5); this.burst = 1.1; this.sing('rabbit_cloth', { gain: 1.1, rate: 1.7, ref: 5 }); } return 0; } if ((this.run -= dt) <= 0 && d > 6) { this.pant = rnd(.8, 1.5); this.sing('rabbit_breath', { cut: pick([1, 4]), gain: 1, ref: 4 }); return 0; }
    this.burst = max(0, (this.burst ?? 0) - dt); return (this.tight > .5 ? 6.7 : this.k.run) * (this.burst > 0 ? 1.12 : 1); }
  fold() { super.fold(); this.sing('rabbit_breath', { cut: 4, gain: .9, rate: .8, ref: 4 }); this.g.after(1.1, () => this.live && this.g.shot('drop', { x: this.body.x, y: this.body.y, z: this.body.z, gain: .8, rate: .55, ref: 4 })); } // 속이 빈 탈처럼 무너져 내린다
  rummage(k) { super.rummage(k); this.g.voice?.knock(this); }
  noise(n) { if (n === 'jerk' && this.d < 14 && Math.random() < .6) this.sing('rabbit_cloth', { gain: .5, rate: rnd(.8, 1), length: .6, ref: 2.6 }); }
  murmur(dt, d) { if (this.mode === 'leave' || this.mode === 'idle' || this.mode === 'lured' || this.mode === 'aboard' || this.rage && this.mode === 'chase' || this.g.voice?.speaking) return; const k = this.near(.7), hunt = this.mode === 'search' || this.mode === 'probe'; if (d < 18 && this.mode !== 'chase') this.every('breath', dt, hunt ? 2.6 : 4.5, hunt ? 5 : 10, () => this.sing('rabbit_breath', { gain: .7 * k, rate: rnd(.9, 1.06), ref: 2.8 }), .8); if (d < 60 && d > 9 && this.calm) this.every('laugh', dt, 14, 34, () => this.sing('rabbit_laugh', { gain: .3 * this.g.sound.director.lift(1.8, 4), rate: rnd(.88, 1), ref: 7, tone: 2600, send: 1 }), 7); }
}

export class Bear extends Hunter {
  special(dt, d) { return this.rage ? false : super.special(dt, d); }
  skill(d) { return d > 3 && d < 13 && !(this.dash > 0) && !(this.coil > 0) ? quake(this) : null; }
  constructor(g) { super(g, 'bear', { face: ['face', 0, 0, .05], hold: 1.05 }); this.hum = g.loop('bear_hum', { bus: 'eerie', gain: 0, ref: 5, roll: 1.1, send: .5, tone: 2200 }); this.cry = '느리지만 지치지 않는다. 시야에서 벗어나야 한다'; }
  start() { this.for = rnd(14, 26); this.dash = 0; this.dashIn = rnd(1.5, 3); }
  vanish() { this.hum.set(0, .8); super.vanish(); }
  rest() { this.enter('idle', { for: rnd(14, 30) }); } // 대부분은 진열 인형처럼 앉아 있다
  perk() { this.sing('bear_growl', { cut: 1, gain: .7, ref: 5 }); this.g.hint('bear', '앉아 있던 인형이 고개를 들었다. 소리를 낸 탓일까.'); }
  menace() { if (this.rage) return this.sing('rage_bear', { cut: pick([2, 3, 4]), gain: 1, rate: rnd(.9, 1.08), ref: 11, solid: false, raw: true }); this.sing('bear_growl', { gain: 1, rate: rnd(.85, 1), ref: 8, solid: false }); }
  lunge() { this.rg = null; this.dash = 0; this.dashIn = rnd(1, 2.5); this.sing('bear_growl', { cut: 2, gain: 1.1, ref: 9, solid: false }); }
  // ── 압착기에서 나온 뒤의 추격 (play/crush.js) ── 웅크림(wind) → 무거운 돌진(ram), 거의 꺾지 못한다 → 지나치면 앞발로 땅을 짚고(plant) 곧바로 돌아 한 번 더 → 증기를 뿜으며 멎는다(vent). 벽을 받으면 벽이 울리고 잠깐 굳는다. 곧게 갈 수 없으면 길을 따라 온다(path)
  fury2(st, t) {
    const R = this.rg = { st, t, n: 0, again: this.rg?.again ?? 0 }, b = this.body, M = this.mem ?? this.g.player.body; this.fixed = st === 'vent' || st === 'stun'; if (st === 'wind') { this.cock = pick([-1, 1]); this.sing('press_step', { cut: pick([5, 6, 7]), gain: .8, rate: .8, ref: 9, raw: true }, 'chest'); this.sing('rage_bear', { cut: pick([2, 3, 4]), gain: .8, rate: .72, ref: 11, solid: false, raw: true }); }
    if (st === 'ram') { R.a = atan2(M.x - b.x, M.z - b.z); this.v = max(this.v, 3.5); this.sing('rage_bear', { cut: pick([2, 3, 4]), gain: 1.15, rate: rnd(.9, 1.05), ref: 14, solid: false, raw: true }); this.actor && (this.actor.wreck.surge = 1); } if (st === 'plant') { this.lash = 1; R.from = this.yaw; this.sing('press_step', { cut: floor(rnd(0, 5)), gain: 1.1, rate: .75, ref: 11, raw: true }); this.sing('slam', { gain: .7, rate: .6, ref: 11, solid: false }); this.g.rides?.dust(b.x, b.y, b.z, .7); this.g.quake = max(this.g.quake ?? 0, .6 * max(0, 1 - this.d / 18)); } if (st === 'vent') { R.again = 0; this.sing('rage_bear', { cut: 5, gain: .8, rate: rnd(.92, 1.08), ref: 9, raw: true, length: t + .5 }); this.g.rides?.dust(b.x, b.y + 1.6, b.z, .5); } return R;
  }
  travel(q, sp, dt, back) { if (this.rage && this.mode === 'chase' && this.rg?.st === 'ram') return this.ram(q, dt); return super.travel(q, sp, dt, back); }
  ram(q, dt) {
    const R = this.rg, b = this.body, p = this.mem ?? q, L = hypot(q.x - b.x, q.z - b.z), e = wrap(atan2(p.x - b.x, p.z - b.z) - R.a), g = this.g; if (abs(e) < 1.2) R.a += clamp(e, -dt * .55, dt * .55); else if (L > 1.6) R.past = 1; this.v = min(10.2, this.v + 17 * dt); this.way = R.a; this.yaw += wrap(R.a - this.yaw) * min(1, dt * 12); this.faced = true; this.spin = 0; const v = this.v; this.push(sin(R.a), cos(R.a), v * dt, dt); this.veer = 0; this.stuck = 0; R.n += dt;
    if (R.n > .16 && this.pace < v * .35) { this.v = 0; this.fury2('stun', 1.5); this.jolted = 1; this.sing('rage_bear', { cut: 6, gain: 1.2, ref: 16, solid: false, raw: true }); g.rides?.sparks(b.x + sin(R.a) * .8, b.y + 1.4, b.z + cos(R.a) * .8, 18); g.rides?.dust(b.x + sin(R.a) * .8, b.y + 1, b.z + cos(R.a) * .8, 1); g.quake = max(g.quake ?? 0, 1 * max(0, 1 - this.d / 24)); g.flick = max(g.flick ?? 0, .4); } return L < .8;
  }
  fury(dt, d) {
    const R = this.rg ?? this.fury2('wind', .6), M = this.mem, b = this.body, a = atan2(M.x - b.x, M.z - b.z), L = hypot(M.x - b.x, M.z - b.z); R.t -= dt; if (R.st === 'ram') { if (R.past || R.t <= 0) { const more = R.again < 1 && this.sees && d < 16; this.v *= .3; if (more) { this.fury2('plant', .55); this.rg.again = R.again + 1; } else this.fury2('vent', rnd(.8, 1.2)); return 0; } return 10.2; }
    if (R.st === 'path') { if (this.straight && this.tight < .5 && d > 3.5 && R.t <= 0) this.fury2('wind', rnd(.5, .8)); this.charge = max(0, this.charge - dt * 2); return this.tight > .5 ? 5.3 : 6.2; } if (R.st === 'stun') { this.act = 'spot'; if (R.t <= 0) { this.fixed = false; this.fury2('path', .6); } return 0; } if (R.st === 'vent') { this.act = 'watch'; this.charge = 0; if (this.actor) this.actor.wreck.tremor = .12; if (R.t <= 0) { this.fixed = false; if (this.actor) this.actor.wreck.tremor = 0; this.fury2('path', rnd(.3, 1)); } return 0; }
    if (R.st === 'plant') { this.act = 'chase'; this.quick = 3.2; this.face(a, dt); this.quick = 1; } else { this.charge = min(1, this.charge + dt * 2.2); this.quick = 1.4; this.face(a, dt); this.quick = 1; } if (R.t > 0) return 0; this.charge = 0; const n = min(L, 7), way = this.g.nav.line(b, { x: b.x + sin(a) * n, y: M.y, z: b.z + cos(a) * n }, this.ban), k = this.rg.again; if (way && this.tight < .7) { this.fury2('ram', rnd(1.1, 1.7)); this.rg.again = k; return 10.2; } this.fury2('path', 1); return 6.2;
  }
  // 앞이 트여 있으면 웅크렸다가 곧장 돌진한다. 돌진하는 동안에는 방향을 거의 바꾸지 못한다
  drive(dt, d) {
    if (this.rage) return this.fury(dt, d); const base = this.tight > .5 ? 3.9 : this.k.run + (this.stage > 2 ? .25 : 0); if (this.dash > 0) { this.dash -= dt; this.quick = .45; this.charge = min(1, this.charge + dt * 4); if (this.dash <= 0) { this.quick = 1; this.dashIn = rnd(4, 7); } return 7.2; }
    if (this.coil > 0) { this.coil -= dt; this.charge = min(.5, this.charge + dt); if (this.coil <= 0) { this.dash = rnd(1.5, 2.4); this.sing('bear_growl', { cut: 2, gain: 1.2, ref: 10, solid: false }); this.v = max(this.v, 4); } return .8; } this.charge = max(0, this.charge - dt * 1.5); this.quick = 1;
    if (this.sees && this.tight < .5 && d > 5 && d < 20 && (this.dashIn -= dt) <= 0 && this.straight && abs(this.spin) < .5 && !(this.wild > 2 && this.skillIn < 1)) { this.coil = .7; this.sing('bear_growl', { cut: 1, gain: 1, rate: .8, ref: 8 }); } return base;
  }
  shift(m) { if (m !== 'chase') { this.rg = null; this.dash = this.coil = this.charge = 0; this.quick = 1; } }
  // 빠르게 부딪히면 벽이 울리고 잠깐 주춤한다
  push(sx, sz, m, dt) { if (this.rage && this.rg?.st === 'ram') return super.push(sx, sz, m, dt); const was = this.stuck, v = this.v; super.push(sx, sz, m, dt); if (this.stuck > was && v > 3 && this.pace < v * .3) { this.v = 0; this.dash = 0; this.dashIn = rnd(3, 6); this.wait = this.wild > 3 ? 2.4 : .5; if (this.wild > 3) this.stunned = this.g.time + 2.4; this.g.quake = max(this.g.quake ?? 0, .6 * max(0, 1 - this.d / 18)); this.sing('slam', { gain: 1, rate: .55, ref: 9 }); this.sing('bear_growl', { cut: 2, gain: .8, ref: 7 }); } return false; }
  fold() { super.fold(); this.looks = false; this.sing('bear_growl', { cut: 1, gain: .7, rate: .8, ref: 5 }); }
  leaving(dt, d) { this.act = 'leave'; if (this.t > 5 && d > 10 && !this.seen || d > 48) this.vanish(); }
  footfall(o) { const g = this.g, c = this.mode === 'chase', d = this.d; if (o.speed === .6) return; if (d < 22) g.quake = max(g.quake ?? 0, (1 - d / 22) * (c ? 1 : .5)); if (c && d < 12 && Math.random() < .4) g.shot('rattle', { x: g.eye.x + rnd(-4, 4), y: g.eye.y + 1, z: g.eye.z + rnd(-4, 4), gain: .12, ref: 2, bus: 'machine' }); }
  murmur(dt, d) { const b = this.body; this.looks = this.mode !== 'leave' && (this.mode !== 'idle' || d < 6); this.hum.at(b.x, b.y + 1, b.z); this.hum.set(d < 32 ? ({ idle: 0, spot: 1, chase: .8, search: .8, alert: .75, probe: .7, leave: .4 }[this.mode] ?? .4) * this.near(.4) : 0, .8); this.hum.speed(this.mode === 'chase' ? 1.25 : 1); if (this.mode === 'search' && d < 24) this.every('sniff', dt, 4, 8, () => this.rage ? this.sing('rage_bear', { cut: 5, gain: .5 * this.near(), rate: rnd(.8, 1), ref: 7, raw: true }) : this.sing('bear_growl', { cut: 1, gain: .5 * this.near(), rate: rnd(.9, 1.1), ref: 4 })); }
}

const TUNE = [0, 1, 2, 3], TURN = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), PI / 2);
export class Clown extends Hunter {
  skill(d) { return d > 6 && d < 20 ? decoy(this) : null; }
  constructor(g) { super(g, 'clown', { face: ['head', 0, .12, .1], hold: .75 }); this.cry = '태엽이 풀릴 때까지 달아나야 한다'; }
  start() { this.round = 0; this.phrase = 0; this.music = false; this.beat = rnd(.4, 1.2); this.quiet = 9; this.dance(false); }
  dance(v) { if (this.actor) this.actor.dance = v; }
  vanish() { this.dance(false); this.caught2(); super.vanish(); }
  // 노래하는 동안은 잘 못 듣고 못 본다. 노래가 멎은 직후가 가장 위험하다
  ears() { if (this.rage) return this.rg?.st === 'run' || this.v > 3 ? .4 : 1.5; return this.music ? .45 : this.quiet < 3.5 ? 1.7 : 1; }
  keen() { if (this.rage) return this.v > 3 ? .8 : 1.3; return this.music ? .45 : this.quiet < 3.5 && moving(this.g) > .6 ? 2.2 : 1; }
  shift(m) { if (m !== 'chase') { this.rg = null; this.quick = 1; } if (m !== 'idle' && m !== 'patrol') { if (this.music) this.stop(true); this.dance(false); } if (m === 'probe' && !this.rage) this.detour(); }
  // 소리가 난 곳으로 곧장 오지 않고 크게 돌아서, 엉뚱한 쪽에서 나타난다
  detour() { this.via = this.goal && this.flank(this.goal); }
  // 걸음의 박자가 맞지 않는다. 가다가 우뚝 멈춰 고개를 꺾고, 다시 잰걸음으로 간다
  travel(q, sp, dt, back) { if (this.rage) return this.mode === 'chase' && (this.rg?.st === 'run' || this.rg?.st === 'brake') ? this.run(q, dt) : super.travel(q, sp, dt, back); if (this.mode === 'chase') return super.travel(q, sp, dt, back); if ((this.limpIn = (this.limpIn ?? 0) - dt) <= 0) { const n = pick([1, .5, 1.6, 0, .75, 1.3, 0]); this.limp = n === this.limp ? 1.2 : n; this.limpIn = this.limp ? rnd(.35, 1.4) : rnd(.3, 1.1); if (!this.limp) { this.cock = (Math.random() < .5 ? -1 : 1) * rnd(.6, 1); if (this.d < 18) this.sing('clown_crack', { gain: .3, rate: rnd(1, 1.2), ref: 3 }); } } if (!this.limp) return hypot(q.x - this.body.x, q.z - this.body.z) < .8; return super.travel(q, sp * this.limp, dt, back); }
  menace() { if (this.rage) return this.sing('rage_clown', { cut: pick([2, 3, 4]), gain: 1, rate: rnd(.9, 1.06), ref: 11, solid: false, raw: true }); this.sing('clown_laugh', { cut: pick([1, 3]), gain: .9, rate: rnd(1, 1.25), ref: 5 }); }
  idle(dt) { this.jig(dt); if (!this.music) super.idle(dt); this.act = this.music || this.quiet > 3 ? 'idle' : 'watch'; }
  patrol(dt) { this.jig(dt); if (!this.music && this.quiet < 2) { this.act = 'watch'; return; } super.patrol(dt); }
  jig(dt) { if (this.rage) { this.music = false; this.quiet = 9; return; } this.beat -= dt; this.quiet += dt; if (this.music) { this.dance(true); if (this.beat <= 0) this.stop(); } else if (this.beat <= 0) this.play(); }
  play() { this.music = true; this.tune = this.sing('clown_tune', { cut: TUNE[this.phrase++ % 4], bus: 'tune', gain: 1.1 * this.g.sound.director.lift(1.5, 4), rate: rnd(.82, 1.02) - min(.15, this.round * .02), wow: .02 + min(.08, this.round * .01), ref: 7, send: .8, solid: false }); this.beat = (this.tune?.length ?? 3.4) - rnd(.2, .9); }
  stop(hush) { this.music = false; this.round++; this.quiet = 0; this.beat = rnd(3.2, 6.5); this.dance(false); if (this.tune) this.g.sound.engine.set(this.tune.v, 0, .06); if (hush) return; this.sing('clown_crack', { gain: .5, ref: 5 }); if (this.d < 30) this.g.hint('clown', '노래가 멎었다. 지금은 소리를 내면 안 될 것 같다.'); }
  perk() { if (this.rage) return this.sing('rage_clown', { cut: 2, gain: .7, rate: .8, ref: 9, solid: false, raw: true }); this.sing('clown_crack', { gain: .8, ref: 5 }); }
  lunge() { if (this.rage) { this.rg = null; return this.sing('rage_clown', { cut: 1, gain: 1.1, rate: rnd(.95, 1.04), ref: 16, solid: false, raw: true }); } this.wound = 1; this.rewind = 0; for (let i = 0; i < 3; i++) this.sing('clown_crack', { cut: i, gain: 1, ref: 5, delay: .1 + i * .16, solid: false }); }
  // ── 유령열차에 들이받힌 뒤의 추격 (play/rail.js) ── 기적을 울려 알리고(blow) → 바퀴가 구르듯 점점 빨라지며 달린다(run). 방향은 조금씩만 틀고, 많이 틀수록 속도를 잃는다 → 지나치면 발을 끌며 미끄러진다(brake). 어깨의 바퀴를 떼어 바닥에 내려놓고 굴려 보내기도 한다(toss) → 김을 뿜으며 멎는다(vent). 벽을 받으면 잠깐 굳는다(stun). 곧게 갈 수 없으면 길을 따라 온다(path)
  fury2(st, t) {
    const R = this.rg = { st, t, n: 0 }, b = this.body, M = this.mem ?? this.g.player.body; this.fixed = st === 'vent' || st === 'stun' || st === 'blow' || st === 'toss'; if (st === 'toss') this.unhook(); if (st === 'blow') { this.sing('rage_clown', { cut: pick([2, 3, 4]), gain: 1, rate: rnd(.92, 1.06), ref: 14, solid: false, raw: true }); this.sing('rail_step', { cut: pick([5, 6, 7]), gain: .8, ref: 9, raw: true }, 'hips'); if (this.actor) this.actor.wreck.surge = 1; }
    if (st === 'run') { R.a = atan2(M.x - b.x, M.z - b.z); this.v = max(this.v, 2.6); } if (st === 'brake') { R.a = this.way ?? this.yaw; this.sing('rage_clown', { cut: 6, gain: .85, rate: rnd(.94, 1.08), ref: 12, solid: false, raw: true }); } if (st === 'vent') { this.v = 0; this.sing('rage_clown', { cut: 5, gain: .8, rate: rnd(.92, 1.06), ref: 9, raw: true, length: t + .5 }); this.g.rides?.dust(b.x, b.y + 1.7, b.z, .5); } return R;
  }
  run(q, dt) {
    const R = this.rg, b = this.body, p = this.mem ?? q, g = this.g, L = hypot(p.x - b.x, p.z - b.z), e = wrap(atan2(p.x - b.x, p.z - b.z) - R.a), slide = R.st === 'brake'; R.n += dt; let w = 0; if (!slide) { if (abs(e) > 1.35 && L > 1.2) R.past = 1; else { w = clamp(e * 2.5, -1, 1) * (1.5 - .085 * this.v); R.a += w * dt; } } this.v = slide ? max(0, this.v - 11 * dt) : clamp(this.v + (2.7 - 4.6 * min(1, abs(w) * 1.1)) * dt, 2.4, 8.7);
    this.way = R.a; this.yaw += wrap(R.a - this.yaw) * min(1, dt * 9); this.faced = true; this.spin = w; const v = this.v; this.push(sin(R.a), cos(R.a), v * dt, dt); this.veer = 0; this.stuck = 0; if (slide && Math.random() < dt * 16 && v > 2) g.rides?.sparks(b.x, b.y + .08, b.z, 3);
    if (R.n > .2 && v > 2.5 && this.pace < v * .35) { const hard = v > 5; this.v = 0; this.fury2('stun', hard ? 1.7 : .9); this.sing('rage_clown', { cut: 7, gain: hard ? 1.1 : .7, ref: 15, solid: false, raw: true }); g.rides?.sparks(b.x + sin(R.a) * .6, b.y + 1.3, b.z + cos(R.a) * .6, hard ? 16 : 6); g.quake = max(g.quake ?? 0, (hard ? .9 : .4) * max(0, 1 - this.d / 22)); if (hard) g.flick = max(g.flick ?? 0, .35); } return L < .8;
  }
  fury(dt, d) {
    const R = this.rg ?? this.fury2('blow', .9), M = this.mem, b = this.body, a = atan2(M.x - b.x, M.z - b.z), L = hypot(M.x - b.x, M.z - b.z); R.t -= dt;
    if (R.st === 'run') { if (R.past || R.t <= 0 || !this.sees && L < 1.4) { this.fury2('brake', .7); return 5; } return 8.7; } if (R.st === 'brake') { if (R.t <= 0 || this.v < .4) { this.fury2('vent', rnd(1.2, 1.6)); return 0; } return 5; }
    this.tossIn = (this.tossIn ?? 4) - dt; if (R.st === 'toss') { this.act = 'watch'; this.v = 0; if (R.t > .3) this.face(a, dt); if (R.t <= 0) { this.fixed = false; this.bowl(M); this.fury2('path', .7); } return 0; }
    if (R.st === 'vent' || R.st === 'stun') { this.act = R.st === 'stun' ? 'spot' : 'watch'; if (this.actor) this.actor.wreck.tremor = .1; if (R.t <= 0) { this.fixed = false; if (this.actor) this.actor.wreck.tremor = 0; this.fury2('path', rnd(.4, 1)); } return 0; }
    const n = min(L, 8), way = () => this.tight < .7 && this.g.nav.line(b, { x: b.x + sin(a) * n, y: M.y, z: b.z + cos(a) * n }, this.ban); if (R.st === 'path') { if (R.t <= 0 && d > 3 && this.straight && way()) { if (this.tossIn < 0 && !this.whl && this.sees && d > 7.5 && d < 21 && this.hook) { this.tossIn = rnd(9, 15); this.fury2('toss', 1.05); return 0; } this.fury2('blow', rnd(.8, 1)); } return this.tight > .5 ? 5 : 5.8; }
    this.quick = 1.3; this.face(a, dt); this.quick = 1; if (R.t > 0) return 0; if (way()) { this.fury2('run', rnd(3.6, 5.2)); return 8.7; } this.fury2('path', 1); return 5.8;
  }
  // 굴려 보내는 바퀴: 뜯어 내려놓는 1초 동안 방향이 정해지고, 그 뒤로는 곧게만 구른다. 부딪히거나 힘이 다하면 바닥에 끌리며 어깨로 돌아온다
  get hook() { return this.actor?.wreck.orn?.find(o => o.toss) ?? null; }
  unhook() {
    const o = this.hook, b = this.body, z = this.actor.R.size ?? 1, s = sin(this.yaw), c = cos(this.yaw), x = b.x + s * .75 + c * .35, z1 = b.z + c * .75 - s * .35; if (!o) return; this.whl = { o, st: 'off', t: 0, r: .24 * z, spin: 0, v: 0, a: this.yaw, run: 0 }; o.away = { p: new Vector3(x, b.y + .24 * z, z1), q: new Quaternion() }; o.k = 1; this.lean(); this.sing('rail_crash', { cut: 10, gain: .95, rate: rnd(.94, 1.06), ref: 12, solid: false, raw: true }, 'armL'); this.g.rides?.sparks(b.x, b.y + 1.5, b.z, 8); this.g.hint('clown_toss', '어깨의 바퀴를 바닥에 내려놓는다. 놓는 순간 곧게 굴러오니 옆으로 비켜야 한다.');
  }
  lean() { const w = this.whl; w.o.away.q.setFromEuler(new Euler(w.spin, w.a, 0, 'YXZ')).multiply(TURN); }
  bowl(M) { const w = this.whl; if (!w) return; const p = w.o.away.p; w.st = 'go'; w.t = 0; w.a = atan2(M.x - p.x, M.z - p.z); w.v = 12.5; w.o.k = 0; this.sing('rail_step', { cut: 5, gain: .9, ref: 10, raw: true }, 'handL'); this.g.shot('rail_crash', { x: p.x, y: p.y, z: p.z, cut: 11, gain: .9, ref: 10, solid: false, bus: 'foe', foe: true }); }
  wheeling(dt) {
    const w = this.whl, o = w.o, g = this.g, p = o.away?.p, P = g.player.body; if (!p) return void (this.whl = null); w.t += dt; if (w.st === 'off') { w.a = this.yaw; o.k = max(0, 1 - w.t / .85); this.lean(); if (w.t > 1.6) w.st = 'back'; return; }
    if (w.st === 'go') {
      const n = max(1, Math.ceil(w.v * dt / .15)); for (let i = 0; i < n; i++) { const q = { x: p.x + sin(w.a) * w.v * dt / n, y: p.y - w.r + .05, z: p.z + cos(w.a) * w.v * dt / n, r: .2 }, x = q.x, z = q.z, hit = g.world.resolve(q) && hypot(q.x - x, q.z - z) > .01, y = g.world.ground(q.x, q.z, q.y + .3)?.y; if (hit || y === undefined || y > p.y - w.r + .4) { g.shot('clang', { x: p.x, y: p.y, z: p.z, cut: 2, gain: .8, rate: .8, ref: 9, bus: 'machine' }); g.rides?.sparks(p.x, p.y, p.z, 10); w.st = 'back'; w.t = -.5; break; } p.x = q.x; p.z = q.z; p.y += (y + w.r - p.y) * min(1, dt / n * 22); w.spin += w.v * dt / n / w.r; w.run += w.v * dt / n;
        if (!w.hit && !g.frozen && !g.hidden && hypot(P.x - p.x, P.z - p.z) < .62 && abs(P.y - p.y + w.r) < 1) { w.hit = 1; w.v *= .5; g.rides?.by.train.bump(sin(w.a), cos(w.a), 6.5, '굴러온 바퀴에 다리를 채였다. 놓는 순간 옆으로 비켜야 한다.'); } }
      w.v = max(0, w.v - 3.2 * dt); if (Math.random() < dt * 14) g.rides?.sparks(p.x, p.y - w.r + .03, p.z, 2); if (w.v < 3 || w.run > 26) { w.st = 'back'; w.t = -.4; } return this.lean();
    }
    if (w.t < 0) return; const b = this.body, L = hypot(b.x - p.x, b.z - p.z); if (L > 1.1) { const s = min(L, (4 + 6 * min(1, w.t)) * dt); w.a = atan2(b.x - p.x, b.z - p.z); p.x += sin(w.a) * s; p.z += cos(w.a) * s; const y = g.world.ground(p.x, p.z, p.y + .6)?.y; if (y !== undefined) p.y += (y + w.r - p.y) * min(1, dt * 14); w.spin += s / w.r; this.lean(); if (w.t > 9) p.set(b.x, b.y + w.r, b.z); return; }
    o.k = min(1, o.k + dt / .6); if (o.k >= 1) { w.end = 1; this.sing('rail_crash', { cut: 6, gain: .6, ref: 8, raw: true }, 'armL'); }
  }
  // 바퀴를 도로 어깨에 단다
  caught2() { const w = this.whl; this.whl = null; if (!w) return; w.o.away = null; w.o.k = 1; if (this.actor) this.actor.root.add(w.o.m); }
  update(dt) { if (this.whl?.end) this.caught2(); super.update(dt); if (this.whl && !this.whl.end) this.wheeling(dt); }
  special(dt, d) { return this.rage ? false : super.special(dt, d); }
  // 태엽이 풀릴수록 느려진다. 다 풀리면 멈춰서 스스로 감는다
  drive(dt, d) { if (this.rage) return this.fury(dt, d); if (!(this.wound > -9)) this.wound = 1; if (this.rewind > 0) { this.rewind -= dt; this.wound = min(1, this.wound + dt / 2.6); return 0; } this.wound -= dt / (8 + this.stage * 2); if (this.wound < .1) { this.rewind = 2.4; this.sing('clown_wind', { cut: pick([0, 1, 2]), gain: .9, ref: 6 }, 'chest'); return 0; } return 1.6 + (this.k.run - 1.6) * max(0, this.wound) ** .5; }
  fold() { super.fold(); this.sing('clown_laugh', { cut: 1, gain: .7, rate: .75, ref: 5 }); this.sing('clown_wind', { cut: 3, gain: .5, rate: .7, offset: 6, length: 3, ref: 4 }, 'chest'); this.g.after(1.9, () => this.live && this.g.shot('drop', { x: this.body.x, y: this.body.y, z: this.body.z, gain: 1, rate: .6, ref: 5 })); }
  noise(n) { if (n === 'crack') this.sing('clown_crack', { gain: .6, rate: rnd(.9, 1.2), ref: 3.5 }); }
  murmur(dt, d) { if (this.rage) { if (this.actor) this.actor.wreck.lampTo = this.mode === 'search' ? .8 + .2 * sin(this.t * 2.3) : 1; if (d < 34 && this.mode !== 'chase') this.every('vent', dt, 3.5, 7, () => { this.sing('rage_clown', { cut: 5, gain: .55 * this.near(), rate: rnd(.8, 1), ref: 7, raw: true }); this.sing('rail_step', { cut: pick([5, 6, 7]), gain: .5, rate: rnd(.8, 1), ref: 6, raw: true }, 'chest'); }); return; }
    if (d < 40 && this.mode !== 'leave' && this.mode !== 'idle' && this.mode !== 'chase') this.every('laugh', dt, 8, 18, () => this.sing('clown_laugh', { cut: pick([1, 3]), gain: .4 * this.near(), rate: rnd(.8, 1.1), ref: 5, tone: 3600 })); if ((this.mode === 'probe' || this.mode === 'search') && d < 20) this.every('joint', dt, 1.5, 4, () => this.sing('clown_crack', { gain: .4 * this.near(), rate: rnd(.9, 1.2), ref: 3.5 })); }
}

export class Sheep extends Hunter {
  skill(d) { return !this.long && d > 3 && d < 16 ? call(this) : null; }
  constructor(g) { super(g, 'sheep', { face: ['head', 0, 0, .12], hold: .9 }); this.hidesToCheck = 1; this.cry = '옆으로 벗어나 소리를 죽여야 한다'; }
  special(dt, d) { return this.rage ? false : super.special(dt, d); }
  start() { this.nk = this.rg = null; this.reach8 = null; this.stand8 = 0; }
  ears() { return this.pace > .3 ? .9 : 1.1; }
  keen() { return this.eyes.lamp ? 1.8 : 1; } // 정면에서 비추는 빛에는 민감하다
  perk() { if (this.rage) return this.sing('rage_sheep', { cut: 6, gain: .8, rate: rnd(.9, 1.05), ref: 9, solid: false, raw: true }); this.sing('sheep_bell', { gain: .5, rate: 1, ref: 5 }, 'chest'); this.g.hint('sheep', '작은 소리에도 고개를 든다. 대신 옆은 잘 보지 못하는 것 같다.'); }
  // ── 첫 추격 (play/teacup.js) ── 목을 몸보다 먼저 부린다. 손잡이는 monsters/sheep.js의 crane
  //   달릴 때는 목이 좌우로 흔들리다 갑자기 방향을 바꾼다(run). 가끔 몸을 세운 채 목만 높이 들거나 길게 뻗어 살핀다(crane, point). 이때가 거리를 벌릴 틈이다
  //   놓치면 모퉁이나 문틈으로 목만 먼저 내밀어 본다(peek). 보는 것은 언제나 실제로 머리가 있는 자리에서이고, 벽은 뚫어 보지 못한다
  get long() { return !!(this.eerie || this.rage); }
  eyeAt() { const a = this.actor, b = this.body; if (!this.long || !a) return null; const q = a.at('head', 0, .05, .2); q.y = max(q.y, b.y + .5); return clear(this.g.world, { x: b.x, y: b.y + 1.7, z: b.z }, q, THIN) ? q : null; }
  crane() { const a = this.actor; if (!a) return { v: {} }; if (!a.crane || a.crane.own !== this) a.crane = { own: this, w: 0, v: { x: 0, y: 2.4, z: 1.1 }, long: 1.9, fast: 6, aim: 1, roll: 0, pitch: 0, yaw: 0 }; return a.crane; }
  // 목이 닿을 수 있는 데까지만. 사이에 벽이 있으면 그 앞에서 멈춘다
  within(q, far) { const b = this.body, y = b.y + 1.75, dx = q.x - b.x, dz = q.z - b.z, L = hypot(dx, dz) || 1, W = this.g.world; let k = min(1, far / L); for (; k > .15; k -= .12) if (clear(W, { x: b.x, y, z: b.z }, { x: b.x + dx * k * 1.08, y: q.y, z: b.z + dz * k * 1.08 }, THIN)) break; return { x: b.x + dx * k, y: q.y, z: b.z + dz * k }; }
  stalk(dt, d) {
    const N = this.nk ??= { st: 'run', t: 0, in: rnd(2.5, 4.5), side: 1, flip: 0, amp: .4, y: 2 }, C = this.crane(), M = this.mem ?? this.g.player.body, b = this.body, r = wrap(atan2(M.x - b.x, M.z - b.z) - this.yaw), ra = max(-1.5, min(1.5, r)); N.t += dt; C.w = min(1, C.w + dt * 2.2); C.p = null; C.aim = 1; this.act = 'chase';
    if (N.st === 'run') {
      if ((N.flip -= dt) < 0) { N.flip = rnd(.28, 1.05); N.side = Math.random() < .8 ? -N.side : N.side; N.amp = rnd(.15, 1); N.y = this.tight > .5 ? 1.6 : rnd(1.15, 2.6); if (N.amp > .65 && d < 30) this.sing('neck_crack', { cut: floor(rnd(0, 5)), gain: .4, rate: rnd(.95, 1.2), ref: 6 }); } const L = max(1.25, min(2.5, d - 1.1)), w = N.side * N.amp * (this.tight > .5 ? .25 : 1); C.fast = 9; C.long = 1.55; C.v = { x: sin(ra) * L + cos(ra) * w * 1.15, y: N.y + .15 * sin(this.t * 7), z: .35 + cos(ra) * L - sin(ra) * w * 1.15 }; C.roll = w * .75; if ((N.in -= dt) < 0 && d > 5.5) { N.st = d < 11 && this.straight && Math.random() < .5 ? 'point' : 'crane'; N.t = 0; N.hold = rnd(...LONGNECK.hold); N.y0 = b.y; this.v *= .4; this.sing('neck_crack', { cut: 6, gain: .7, rate: N.st === 'crane' ? 1.05 : .9, ref: 8, solid: false }); this.g.hint('neck', '몸을 세우고 목만 들었다. 지금 가려진 곳으로 벗어나자.'); return 0; }
      return N.go > 0 ? ((N.go -= dt), 7) : d > 15 ? 6.1 : 5.1 + .6 * sin(this.t * 1.7);
    }
    const u = min(1, N.t / .7); if (N.st === 'crane') { C.fast = 5; C.long = 2.1; C.v = { x: sin(ra) * .8 + .25 * sin(N.t * 2.2), y: 2.2 + 1.5 * u, z: .4 + cos(ra) * .8 }; C.roll = .5 * sin(N.t * 1.3) * N.side; } else { const L = min(LONGNECK.far, max(1.4, d - 1.7)) * u, q = this.within({ x: b.x + sin(this.yaw + ra) * L, y: b.y + 1.65, z: b.z + cos(this.yaw + ra) * L }, L); C.fast = 4.5; C.long = 2.3; C.p = q; C.roll = -1.1 * N.side * max(0, min(1, N.t * 2 - 1)); }
    if (N.t > .7 + N.hold) { N.st = 'run'; N.t = 0; N.in = rnd(...LONGNECK.crane); N.go = rnd(.7, 1.2); N.flip = 0; } return 0;
  }
  // 살피는 중: 다음 모퉁이나 문 너머로 머리를 먼저 보낸다. 몸은 그동안 움직이지 않는다
  peeking(dt) {
    const N = this.nk ??= { st: 'go', t: 0, look: rnd(1, 2.5) }, C = this.crane(), b = this.body, g = this.g; N.t += dt; if (N.st === 'peek' || N.st === 'high') {
      const u = min(1, N.t / .8), out = N.t > N.hold ? max(0, 1 - (N.t - N.hold) / .7) : 1; C.w = max(.001, min(u * 2, out)); C.fast = 4; C.long = 2.3; C.aim = 1; if (N.st === 'peek') { C.p = this.within(N.q, LONGNECK.far); C.roll = N.side * .8; const a = N.a + .7 * sin((N.t - .8) * 2.1); this.gaze = { x: N.q.x + sin(a) * 6, y: N.q.y - .3, z: N.q.z + cos(a) * 6 }; } else { C.p = null; C.v = { x: .3 * sin(N.t * 1.4), y: 2.4 + 1.2 * u, z: .8 }; C.roll = .3 * sin(N.t); const a = this.yaw + 1.3 * sin(N.t * 1.6) * N.side; this.gaze = { x: b.x + sin(a) * 9, y: b.y + 1, z: b.z + cos(a) * 9 }; }
      if (N.t > N.hold + .7) { N.st = 'go'; N.t = 0; N.look = rnd(...LONGNECK.peek); C.w = 0; } return true;
    }
    if ((N.look -= dt) > 0) return false; const P = this.path, c = P?.[this.leg], n = P?.[this.leg + 1], eye = { x: b.x, y: b.y + 1.7, z: b.z }, L = c ? hypot(c.x - b.x, c.z - b.z) : 9; let q = null; if (n && L > .8 && L < 3) { const k = min(1, 1.1 / (hypot(n.x - c.x, n.z - c.z) || 1)), e = { x: c.x + (n.x - c.x) * k, y: c.y + 1.55, z: c.z + (n.z - c.z) * k }; if (!clear(g.world, eye, { x: n.x, y: n.y + 1.4, z: n.z }, THIN)) q = { e, a: atan2(n.x - c.x, n.z - c.z) }; } const door = !q && g.doors.near(b, 3).find(o => g.doors.opened(o) && hypot(o.x - b.x, o.z - b.z) > .9); if (door) { const a = atan2(door.x - b.x, door.z - b.z); if (Math.abs(wrap(a - this.yaw)) < 1.2) q = { e: { x: door.x + sin(a) * .7, y: b.y + 1.5, z: door.z + cos(a) * .7 }, a }; }
    if (!q && (N.look > -2.5 || g.sound.space.building(b))) return false; Object.assign(N, { st: q ? 'peek' : 'high', t: 0, hold: rnd(1.5, 2.4), q: q?.e, a: q?.a, side: pick([-1, 1]) }); this.v *= .3; if (this.d < 28) this.sing('neck_crack', { cut: 5 + (q ? 1 : 0), gain: .45, rate: rnd(.9, 1.05), ref: 6 }); return true;
  }
  travel(q, sp, dt, back) { if (this.rage) return this.haul(q, sp, dt, back); if (this.eerie && this.mode !== 'chase' && this.peeking(dt)) return false; return super.travel(q, sp, dt, back); }
  // 느리게 다가오다가, 어느 순간 한꺼번에 거리를 좁힌다
  drive(dt, d) { if (this.rage) return this.fury(dt, d); if (this.eerie) return this.stalk(dt, d); if ((this.surge = (this.surge ?? 0) - dt) < -this.creep) { this.surge = rnd(1.4, 2.4); this.creep = rnd(1.2, 2.6); this.sing('sheep_bell', { gain: .7, rate: 1.1, ref: 6 }, 'chest'); } return this.surge > 0 ? 7.4 : 2.3; }
  menace() { if (this.rage) return this.sing('rage_sheep', { cut: pick([2, 3, 4]), gain: .9, rate: rnd(.92, 1.08), ref: 11, solid: false, raw: true }); this.sing('sheep_breath', { gain: 1.1, rate: 1.2, ref: 4 }); }
  lunge() { if (this.rage) { this.rg = null; return this.sing('rage_sheep', { cut: 1, gain: 1.1, rate: rnd(.95, 1.05), ref: 16, solid: false, raw: true }); } this.surge = 1.6; this.creep = rnd(1.2, 2.6); this.sing('sheep_bleat', { cut: 4, gain: 1.1, rate: .85, ref: 9, solid: false }); }
  // 어둠 속에서 목만 뻗어 더듬는다. 아주 가까이 지나갈 때 움직이면 들킨다
  search(dt, d) { if (this.reach8) return this.probing(dt, d); super.search(dt, d); if (this.rage) return void (this.act = 'watch'); if (this.mode === 'search') { this.act = 'walk'; this.peer = this.long ? 0 : 1; } if (!this.g.hidden && d < 2 && moving(this.g) > 2.5) this.spotted(); }
  fold() { super.fold(); this.sing('sheep_bleat', { cut: 3, gain: .6, rate: .8, ref: 7 }); }
  leaving(dt, d) { this.act = 'leave'; if (this.t > 4.5 && (!this.seen || d > 20) || d > 50) this.vanish(); }
  shift(m) { if (this.rage) { if (m !== 'chase') { this.rg = null; this.quick = 1; } if (m !== 'search') this.reach8 = null; this.stand8 = 0; this.rest8(); } this.nk = null; const C = this.actor?.crane; if (C?.own === this && m !== 'chase') C.w = 0; this.peer = this.long ? 0 : m === 'probe' || m === 'tail' || m === 'alert' ? .8 : m === 'haunt' ? 1 : 0; }
  footfall(o) { if (this.rage) return; if (o.speed !== .6 && Math.random() < .16) this.sing('sheep_bell', { gain: .25, rate: rnd(.9, 1.05), ref: 5, tone: 3600 }, 'chest'); }
  murmur(dt, d) { if (this.rage) { if (d < 34 && this.mode !== 'chase' && this.mode !== 'leave') this.every('mut', dt, 4, 9, () => this.sing('rage_sheep', { cut: 6, gain: .6 * this.near(.6), rate: rnd(.88, 1.05), ref: 6, raw: true }), 2); return; } const k = this.g.sound.director, hunt = this.mode === 'search' || this.mode === 'probe'; if (this.mode === 'idle') return; if (d < 60 && this.calm) this.every('bleat', dt, 8, 19, () => this.sing('sheep_bleat', { from: [0, 1, 2, 3], gain: .5 * k.lift(1.9, 4), rate: rnd(.8, 1), ref: 8, tone: 3000, send: 1 }), 2); if (d < 20 && this.mode !== 'leave') this.every('breath', dt, hunt ? 3.5 : 6, hunt ? 6.5 : 11, () => this.sing('sheep_breath', { gain: .75 * this.near(.7), rate: rnd(.9, 1.05), ref: 2.8 }), 1.2); }
  // ── 목이 무너진 뒤의 추격 (play/clock.js, monsters/drag.js) ── 목은 바닥에 끌려온다. 보는 것은 여전히 실제로 머리가 있는 자리에서다. 바닥에 있을 때는 낮고, 들면 멀리 본다
  //   끌며 달리기(run): 목이 모퉁이나 가구에 걸리면 느려진다 → 갑자기 멈춰 목을 천천히 들고 머리만 이쪽을 본다(look). 몸은 움직이지 않으니 이때가 거리를 벌릴 틈이다
  //   새 공격 '목 내리치기': 목을 치켜들며 숨을 들이쉬어 알리고(wind) → 정한 방향으로만 내리친다(slam). 맞으면 넘어질 뿐 붙잡히지는 않는다 → 늘어진 목을 다시 끌어모으느라 멎는다(gather). 옆으로 비키면 맞지 않는다
  get rope() { const D = this.actor?.drag; return D && !D.staged && D.p ? D : null; }
  rest8() { const D = this.rope; if (D) { D.goal = null; D.pull = 0; D.free = 0; D.look = 1; } }
  // 머리를 들어 올릴 자리. a = 방향, r = 몸에서의 거리, y = 높이, k = 힘
  raise(a, r, y, k) { const D = this.rope, b = this.body; if (!D) return; const q = this.within({ x: b.x + sin(a) * r, y: b.y + y, z: b.z + cos(a) * r }, r); D.goal = q; D.pull = k; }
  fury2(st, t) {
    const R = this.rg = { st, t, len: t, n: 0, side: Math.random() < .5 ? -1 : 1 }, b = this.body, M = this.mem ?? this.g.player.body; this.fixed = st !== 'run'; if (st === 'run') { this.rest8(); R.flick = rnd(.5, 1.4); if (this.rope) this.rope.side = R.side; } if (st === 'look') { this.v *= .3; this.sing('neck_drag', { cut: 6, gain: .9, rate: rnd(.9, 1.05), ref: 9, solid: false, raw: true }); this.g.hint('sheep_look', '몸이 멈추고 목만 들린다. 지금 가려진 곳으로 벗어나자.'); }
    if (st === 'wind') { this.v = 0; this.sing('rage_sheep', { cut: 5, gain: 1.1, ref: 14, solid: false, raw: true }); this.g.hint('sheep_slam', '목을 치켜들었다. 곧게 내리친다. 옆으로!'); } if (st === 'slam') { R.a = this.aim ?? atan2(M.x - b.x, M.z - b.z); this.sing('neck_drag', { cut: 7, gain: 1, ref: 11, solid: false, raw: true }); } if (st === 'gather') { this.v = 0; this.sing('neck_drag', { cut: pick([0, 1, 2, 3]), gain: .9, rate: .85, ref: 9, raw: true, delay: .5 }); } return R;
  }
  fury(dt, d) {
    const R = this.rg ?? this.fury2('look', this.first8 ?? .7), M = this.mem, b = this.body, a = atan2(M.x - b.x, M.z - b.z), L = hypot(M.x - b.x, M.z - b.z), D = this.rope; R.t -= dt; R.n += dt; this.act = 'chase'; this.slamIn = (this.slamIn ?? rnd(...DRAG.slam)) - dt; this.lookAt = (this.lookAt ?? rnd(...DRAG.look)) - dt;
    if (R.st === 'wind') { if (R.t > .32) { this.face(a, dt); this.aim = a; } const u = 1 - max(0, R.t) / R.len; this.raise((this.aim ?? a) + R.side * .25, 1.1, 1.2 + 2.1 * u, .5 + .5 * u); if (D) D.look = 1; if (R.t <= 0) this.fury2('slam', .34); return 0; }
    if (R.st === 'slam') { this.slam(dt, R, D); if (R.t <= 0) this.fury2('gather', DRAG.gather); return 0; }
    if (R.st === 'gather') { this.act = 'watch'; if (D) { D.pull = max(0, D.pull - dt * 3); if (!D.pull) D.goal = null; } if (R.t <= 0) { this.fixed = false; this.fury2('run', rnd(...DRAG.run)); } return 0; }
    if (R.st === 'look') { this.act = 'watch'; const u = min(1, R.n / max(.5, R.len * .7)), w = R.side * .5 * sin(R.n * 1.3); this.raise(this.yaw + clamp(wrap(a - this.yaw), -1.6, 1.6) + w, 1.5, .5 + 1.7 * u * u, .25 + .6 * u); if (R.t <= 0) { this.sing('neck_drag', { cut: pick([4, 5]), gain: .95, rate: rnd(.92, 1.08), ref: 9, solid: false, raw: true }); this.fury2('run', rnd(...DRAG.run)); } return 0; }
    // 끌며 달리는 동안: 머리가 가끔 저 혼자 튀어 오르거나 옆으로 채인다
    if (D) { if ((R.flick -= dt) < 0) { if (R.up) { R.up = 0; R.flick = rnd(.5, 1.7); D.goal = null; D.pull = 0; if (d < 26) this.sing('neck_drag', { cut: pick([4, 5]), gain: .5, rate: rnd(1.05, 1.25), ref: 6, raw: true }); } else { R.up = 1; R.flick = rnd(.25, .6); const w = rnd(-1.5, 1.5); this.raise(this.yaw + w, rnd(1.2, 2.4), rnd(.4, 1.5), 1); if (d < 30) this.sing('neck_crack', { cut: floor(rnd(0, 5)), gain: .55, rate: rnd(.9, 1.15), ref: 7, raw: true }); if (Math.random() < .4) D.side = -D.side; } } if (R.up) D.pull = min(1, D.pull + dt * 5); }
    if (this.slamIn < 0 && this.sees && d > 2.2 && d < 5 && this.straight && this.tight < .7 && abs(wrap(a - this.yaw)) < .6) { this.slamIn = rnd(...DRAG.slam); this.fury2('wind', DRAG.wind); return 0; } if (this.lookAt < 0 && d > 4.5 || !this.sees && this.lost > .4 && !R.asked && L < 5) { R.asked = 1; this.lookAt = rnd(...DRAG.look); this.fury2('look', rnd(...DRAG.hold)); return 0; } if (R.t <= 0) R.t = rnd(...DRAG.run);
    const v = this.tight > .5 ? DRAG.speed * .85 : DRAG.speed * (1 + .07 * sin(this.t * 2.3)); return v * (1 - .45 * (D?.snag ?? 0));
  }
  // 머리가 실제로 지나가는 자리에 있을 때만 맞는다
  slam(dt, R, D) {
    const g = this.g, b = this.body, u = 1 - max(0, R.t) / R.len, r = 1.2 + 2.9 * u, y = max(.25, 3.3 * cos(min(1, u * 1.08) * PI / 2)), p = g.player.body; if (!D) return; const q = this.within({ x: b.x + sin(R.a) * r, y: b.y + y, z: b.z + cos(R.a) * r }, r); D.goal = q; D.pull = 1; D.p[7].lerp(q, .55); D.p[6].lerp({ x: b.x + (q.x - b.x) * .8, y: q.y + .25, z: b.z + (q.z - b.z) * .8 }, .4); const h = D.p[7];
    if (!R.hit && !g.hidden && abs(p.y - b.y) < 1.3) for (const n of [D.p[7], D.p[6], D.p[5]]) if (hypot(p.x - n.x, p.z - n.z) < .62 && n.y - p.y < 1.8 && n.y > p.y - .3) { R.hit = 1; const s = (p.x - b.x) * cos(R.a) - (p.z - b.z) * sin(R.a) < 0 ? -1 : 1; g.rides?.by.train?.bump(cos(R.a) * s + sin(R.a) * .4, -sin(R.a) * s + cos(R.a) * .4, 6, '내리친 목에 밀려 넘어졌다. 목을 끌어모으는 사이에 달아나자.'); g.slow = min(g.slow ?? 0, 1); break; }
    if (u > .82 && !R.down) { R.down = 1; this.sing('neck_drag', { cut: 8, gain: 1.1, ref: 14, solid: false, raw: true }); g.rides?.dust(h.x, b.y, h.z, .6); g.quake = max(g.quake ?? 0, .7 * max(0, 1 - this.d / 18)); }
  }
  open() { const s = this.rage && this.rg?.st; return s === 'wind' || s === 'slam' || s === 'gather' || s === 'look' ? false : super.open(); }
  haul(q, sp, dt, back) {
    if (this.mode === 'chase') return super.travel(q, sp, dt, back); const D = this.rope, S = this.sw8 ??= { t: 0, in: rnd(2, 4) }; if (D && (this.mode === 'search' || this.mode === 'probe' || this.mode === 'patrol' || this.mode === 'tail')) { // 살피는 동안: 멈춰 서서 목을 들고 크게 훑는다. 다른 몬스터보다 넓게 본다
      if (S.on) { S.t += dt; const u = min(1, S.t / 1.1), out = S.t > S.len ? max(0, 1 - (S.t - S.len) / .5) : 1, w = this.yaw + S.side * 2 * sin(S.t * 1.25); this.raise(w, DRAG.sweep * (.5 + .5 * u), .45 + S.high * u, min(1, u * 1.4) * out); this.gaze = { x: this.body.x + sin(w) * 9, y: this.body.y + 1, z: this.body.z + cos(w) * 9 }; if (S.t > S.len + .5) { S.on = 0; S.in = rnd(...DRAG.sweepIn); this.rest8(); if (this.d < 26) this.sing('neck_drag', { cut: pick([4, 5]), gain: .6, ref: 7, raw: true }); } this.coast(dt); this.moved = true; return hypot(q.x - this.body.x, q.z - this.body.z) < .75; }
      if ((S.in -= dt) < 0) { S.on = 1; S.t = 0; S.len = rnd(2, 3.4); S.side = pick([-1, 1]); S.high = pick([.3, 1.3, 1.9]); if (this.d < 32) this.sing('neck_drag', { cut: 6, gain: .6, rate: rnd(.95, 1.1), ref: 7, raw: true }); } }
    return super.travel(q, sp * (1 - .4 * (D?.snag ?? 0)), dt, back);
  }
  // 숨을 곳 앞: 문틈과 가구 아래로 목을 밀어 넣는다. 안에서 숨을 죽이고 있으면 얼굴 앞까지 왔다가 빠져나간다. 고개를 크게 돌리거나 나오려 하면 들킨다
  rummage(k) { if (!this.rage || !this.rope) return super.rummage(k); const g = this.g, h = g.hidden; this.reach8 = { k, t: 0, len: rnd(...DRAG.reach), yaw: h?.kit === k ? g.player.yaw : 0, stir: 0, inn: h?.kit === k }; this.halt(); this.sing('neck_drag', { cut: 9, gain: .9, rate: rnd(.92, 1.05), ref: 6, solid: false, raw: true }); if (h?.kit === k) g.say('틈으로 무언가 밀려 들어온다. 움직이지 말자.', 3.5); }
  probing(dt, d) {
    const E = this.reach8, g = this.g, D = this.rope, k = E.k, h = g.hidden, inn = h?.kit === k; E.t += dt; this.act = 'watch'; this.v = this.spin = 0; this.moved = true; { const s = k.at(.35, 0, k.front + 1.9), x = s.x - this.body.x, z = s.z - this.body.z, L = hypot(x, z), m = min(L, dt * 2); if (L > .1 && E.t < 2.2) g.world.move(this.body, x / L * m, z / L * m, dt); } // 몸은 물러서고 목만 남긴다
    const face = k.at(0, 0, 0); this.face(atan2(face.x - this.body.x, face.z - this.body.z), dt); if (!D) { this.reach8 = null; return; } const u = clamp(E.t / 1.3), v = clamp((E.t - 1.3) / 1.1), out = clamp((E.t - E.len) / .9), w = sin(E.t * 1.6) * .16, q = k.at(w * (1 - out), .24 + (inn ? .98 : .35) * v * v * (3 - 2 * v) * (1 - out), k.front * (1 - .3 * u) + (inn ? .3 : 0) + .5 * out); D.free = 1; D.goal = q; D.pull = min(1, E.t * 1.4) * (1 - out * .8); D.look = 1; this.gaze = inn ? null : { ...k.at(0, 1, -.3) };
    if (inn) { E.stir += abs(wrap(g.player.yaw - E.yaw)); E.yaw = g.player.yaw; if (E.t > 1.2 && E.t < E.len && E.stir > DRAG.stir) { this.sing('rage_sheep', { cut: 2, gain: 1.2, ref: 9, solid: false, raw: true }); this.reach8 = null; this.rest8(); h.saw = true; this.mem = { ...this.body, vx: 0, vz: 0 }; return this.enter('chase', { lost: 0, blocked: 0 }); } } else if (E.inn) { this.reach8 = null; this.rest8(); return this.spotted(true); }
    if (E.t > E.len + .9) { this.reach8 = null; this.rest8(); if (this.point) this.point.stay = 0; }
  }
  // 끌리는 소리: 목이 실제로 움직인 만큼 난다. 멀면 바닥을 타고 오는 낮은 울림만, 가까우면 천이 쓸리는 소리까지 들린다
  update(dt) { super.update(dt); this.scrape(dt); }
  vanish() { this.slide8?.set(0, .4); super.vanish(); }
  scrape(dt) {
    const D = this.live && this.rage && this.mode !== 'grab' ? this.rope : null; if (!D || this.g.frozen) { if (this.slide8?.on8) { this.slide8.on8 = 0; this.slide8.set(0, .3); } return; } const h = D.p[7], v = min(1, D.speed / 5), low = h.y - this.body.y < .6 ? 1 : .25, d = this.d, near = clamp(1 - (d - 3) / 22), S = this.slide8 ??= this.g.loop('neck_slide', { bus: 'foe', gain: 0, ref: 7, roll: 1.1, send: .5, tone: 900, vary: .06 }); S.on8 = 1; S.at(h.x, h.y, h.z); S.set(v > .04 ? (.25 + .75 * v) * low * .9 : 0, .12); S.speed(.72 + .4 * v, .2); S.spotOptions.tone = 500 + 7500 * near * near; if (S.v) S.v.tone = S.spotOptions.tone;
    this.stroke = (this.stroke ?? 0) - dt * D.speed; if (this.stroke < 0 && low === 1 && d < 48) { this.stroke = rnd(1.7, 2.7); this.sing('neck_drag', { cut: pick([0, 1, 2, 3]), gain: .75 + .25 * near, rate: rnd(.88, 1.1), ref: 8, tone: 700 + 8000 * near, raw: true }); } if (D.snag > .5 && !this.caught8) { this.caught8 = 1; this.sing('neck_drag', { cut: 9, gain: .8, rate: 1.2, ref: 8, raw: true }); this.sing('neck_crack', { cut: 5, gain: .6, ref: 7, raw: true }); } else if (D.snag < .1) this.caught8 = 0;
  }
}

export class Doll extends Hunter {
  skill(d) { return !this.rage && d > 3 && d < 26 ? swap(this) : null; }
  constructor(g) { super(g, 'doll', { face: ['headA', 0, .02, .1], hold: .62 }); this.cry = '눈을 떼면 다가온다'; }
  start() { this.eerie = 0; this.lur = null; this.stare = 0; this.was = true; this.hold = 1; this.rush = 0; this.mute = false; }
  shift(m) { if (m !== 'chase') { this.rush = 0; if (this.rg) { this.rg = null; this.quick = 1; if (m !== 'grab') this.fixed = false; } } this.mute = m === 'chase' || !!this.rage; }
  think(dt, d, p) { if (this.rage || this.posed || this.staged || this.eerie && this.tracking) { this.was = this.seen; this.stare = 0; return super.think(dt, d, p); } // 보이는 동안에는 굳어 있다. 자세는 보이지 않던 사이에 이미 바뀌었다
    if (d > 36) this.seen = false; // 너무 멀면 보고 있어도 알아볼 수 없다
    if (this.seen !== this.was) { this.was = this.seen; if (this.seen) this.g.shot('doll_clack', { x: this.body.x, y: this.body.y + 1.2, z: this.body.z, cut: 1, gain: .5, ref: 3 }); else { this.hold = rnd(.3, .9); this.actor?.spec.change(this.actor, d < 4.5); } }
    if (this.seen && !this.rush && this.mode !== 'leave') { this.stare += dt * (d < 10 ? 1 : .35); if (this.stare > 18) return this.fold(); } else this.stare = max(0, this.stare - dt * .5); if (this.seen && this.mode === 'defend' && !this.at2 && d < 26) this.g.hint('doll_lure', '바라보는 동안에는 다가오지 않는다. 등을 돌려 꾀어내고, 제자리에 왔을 때 돌아봐야 한다.'); super.think(dt, d, p); if (this.seen && !this.rush) this.v = this.spin = 0;
  }
  menace() { if (this.rage) return this.sing('rage_doll', { cut: pick([2, 3, 4]), gain: .9, rate: rnd(.92, 1.08), ref: 11, solid: false, raw: true }); this.sing('doll_choir', { cut: 0, gain: .7, rate: rnd(1.1, 1.3), ref: 5 }, 'headA'); }
  travel(q, sp, dt, back) { if (this.rage) return this.mode === 'chase' ? this.scuttle(q, sp, dt, back) : super.travel(q, sp, dt, back); if (this.eerie && this.mode === 'chase') return this.lur?.st === 'halt' ? hypot(q.x - this.body.x, q.z - this.body.z) < .8 : super.travel(q, sp, dt, back); if (!this.rush && this.seen && this.wild > 3 && creepUp(this, dt)) { this.v = max(this.v, 3.4); return super.travel(q, 5.2, dt, back); } if (!this.rush && !this.bold && (this.seen || (this.hold -= dt) > 0)) return hypot(q.x - this.body.x, q.z - this.body.z) < .8; return super.travel(q, sp, dt, back); }
  // 조용히 따라오다가, 다섯 걸음 안으로 들어오면 덮친다
  drive(dt, d) { if (this.rage) return this.fury(dt, d); if (this.eerie) return this.lurch(dt, d); if (this.rush > 0) { this.rush -= dt; if (this.rush <= 0) { this.rush = 0; this.mute = true; } return this.k.run; } this.act = 'watch'; this.g.hint('doll', '눈을 떼면 움직인다.'); if (this.sees && d < 5.2 && this.t > 1 && (!this.seen || this.stare > 2)) { this.rush = 4 + this.stage; this.mute = false; this.sing('doll_choir', { cut: 0, gain: 1.1, rate: 1.15, ref: 7, solid: false }, 'headA'); this.g.warnRun('더는 멈추지 않는다'); this.g.prowl.start(this); } return 5; }
  // 첫 추격 (play/exhibit.js): 끊어지는 걸음(step)과 정지(halt)를 되풀이하다가, 고개를 꺾는 소리로 알린 뒤 갑자기 빨라진다(burst). 바라보고 있으면 더 자주 멈춘다
  lurch(dt, d) {
    const L = this.lur ??= { st: 'halt', t: .3, n: 0 }, a = this.actor, see = this.seen ? 1 : 0; this.act = 'chase'; if (this.burst) { this.burst = 0; Object.assign(L, { st: 'halt', t: .35, next: 'burst' }); } if ((L.t -= dt) <= 0) {
      if (L.st === 'halt') { L.st = L.next ?? 'step'; L.t = L.st === 'burst' ? rnd(1, 1.5) : rnd(.5, 1.1) - see * .2; L.next = null; if (a) a.stutter = L.st === 'burst' ? 0 : 11; if (L.st === 'burst') this.sing('doll_choir', { cut: 0, gain: .9, rate: rnd(1.1, 1.25), ref: 7, solid: false }, 'headA'); }
      else { L.n++; const go = L.n > 2 && d > 3 && Math.random() < .5 - see * .15; if (go) L.n = 0; L.next = go ? 'burst' : null; L.st = 'halt'; L.t = go ? .55 : rnd(.18, .5) + see * rnd(.1, .4); this.sing('doll_clack', { gain: go ? .95 : .5, rate: go ? .7 : rnd(.85, 1.25), ref: go ? 7 : 4 }, pick(['headA', 'headB', 'armX'])); if (a) a.spec.change(a, d < 5); }
    } return L.st === 'halt' ? 0 : L.st === 'burst' ? this.k.run : this.k.run * (see ? .55 : .72);
  }
  search(dt, d) { if (this.eerie && !this.rage && this.t > 8 && this.g.exhibit?.nook(this)) return; super.search(dt, d); }
  // ── 집게에서 다시 붙은 뒤의 추격 (play/pincer.js) ── 멎는 때(halt), 좌우로 튀며 달리는 때(skit), 기어 오는 때(crawl)가 규칙 없이 바뀐다. 바라보아도 멈추지 않는다
  //   새 공격 '흩어져 미끄러지기': 몸이 와르르 무너지며 알리고(sink) → 바닥에 납작하게 흩어진 채 정한 방향으로 곧게만 미끄러진다(slide). 스치면 넘어뜨릴 뿐 붙잡지는 못한다 → 부품을 다시 맞추느라 멎는다(mend). 이때가 달아날 틈이다
  fury2(st, t) {
    const R = this.rg = { st, t, n: 0, side: this.rg?.side ?? 1, last: this.rg?.st }, b = this.body, M = this.mem ?? this.g.player.body, a = this.actor; this.fixed = st === 'sink' || st === 'mend'; if (a) a.stutter = st === 'halt' ? 8 : st === 'crawl' ? 13 : 0; if (st === 'halt') { this.cock = rnd(-1, 1); a?.spec.change?.(a, this.d < 5); this.sing('claw_step', { cut: pick([5, 6, 7]), gain: .55, rate: rnd(.85, 1.15), ref: 7, raw: true }, 'chest'); } if (st === 'skit') { R.side = -R.side; R.flip = rnd(.16, .42); if (this.d < 34) this.sing('rage_doll', { cut: pick([2, 3, 4]), gain: .75, rate: rnd(.95, 1.12), ref: 11, solid: false, raw: true }); }
    if (st === 'sink') { this.v = 0; this.sing('rage_doll', { cut: 5, gain: 1.1, ref: 14, solid: false, raw: true }); this.g.hint('doll_sink', '무너졌다. 곧게 미끄러져 온다. 옆으로!'); } if (st === 'slide') { R.a = this.aim ?? atan2(M.x - b.x, M.z - b.z); this.v = 9.5; this.sing('rage_doll', { cut: 6, gain: 1, ref: 14, solid: false, raw: true }); this.g.rides?.dust(b.x, b.y + .2, b.z, .5); } if (st === 'mend') { this.v = 0; this.sing('rage_doll', { cut: 7, gain: 1, rate: rnd(.95, 1.05), ref: 11, solid: false, raw: true }); } return R;
  }
  fury(dt, d) {
    const R = this.rg ?? this.fury2('halt', .5), M = this.mem, b = this.body, a = atan2(M.x - b.x, M.z - b.z), L = hypot(M.x - b.x, M.z - b.z); R.t -= dt; this.slideIn = (this.slideIn ?? rnd(3, 6)) - dt; if (R.st === 'sink') { if (R.t > .35) { this.face(a, dt); this.aim = a; } if (R.t <= 0) { this.fixed = false; this.fury2('slide', .95); return 9.5; } return 0; } if (R.st === 'slide') { if (R.t <= 0 || R.hit) { this.fury2('mend', R.hit ? 1.5 : 1.15); return 0; } return 9.5; } if (R.st === 'mend') { this.act = 'watch'; if (R.t <= 0) { this.fixed = false; this.fury2('halt', rnd(.2, .5)); } return 0; }
    if (this.slideIn < 0 && this.sees && d > 4 && d < 10.5 && this.straight && this.tight < .7 && this.g.nav.line(b, { x: b.x + sin(a) * min(L, 7), y: M.y, z: b.z + cos(a) * min(L, 7) }, this.ban)) { this.slideIn = rnd(6, 12); this.fury2('sink', .85); return 0; }
    if (R.t <= 0) { const u = Math.random(); if (R.st === 'halt') u < .62 ? this.fury2('skit', rnd(.45, 1.7)) : this.fury2('crawl', rnd(.6, 2)); else if (R.st === 'crawl' && u < .4) this.fury2('skit', rnd(.4, 1.2)); else this.fury2('halt', Math.random() < .25 ? rnd(.8, 1.4) : rnd(.15, .55)); } if (this.rg.st === 'halt') { this.face(a, dt); return 0; } return this.rg.st === 'crawl' ? 3.3 : this.tight > .5 ? 5.6 : 7.5;
  }
  // 튈 때는 목표를 좌우로 비껴 잡아 지그재그로 온다. 미끄러질 때는 방향을 바꾸지 못한다
  scuttle(q, sp, dt, back) {
    const R = this.rg, b = this.body, g = this.g, dx = q.x - b.x, dz = q.z - b.z, L = hypot(dx, dz); if (R?.st === 'slide') { R.n += dt; const v = this.v = max(4, 9.5 - R.n * 3.2), x = sin(R.a), z = cos(R.a), p = g.player.body; this.way = R.a; this.yaw += wrap(R.a - this.yaw) * min(1, dt * 14); this.faced = true; this.spin = 0; this.push(x, z, v * dt, dt); this.veer = 0; this.stuck = 0; if (Math.random() < dt * 14) g.rides?.sparks(b.x + rnd(-.5, .5), b.y + .06, b.z + rnd(-.5, .5), 2); if (!R.hit && !g.hidden && hypot(p.x - b.x, p.z - b.z) < 1.05 && abs(p.y - b.y) < 1.2) { R.hit = 1; const s = (p.x - b.x) * z - (p.z - b.z) * x < 0 ? -1 : 1; g.rides?.by.train?.bump(z * s + x * .5, -x * s + z * .5, 6.5, '흩어진 몸에 발이 걸려 넘어졌다. 다시 붙기 전에 달아나자.'); g.slow = min(g.slow ?? 0, 1); } if (R.n > .15 && this.pace < v * .3) { R.t = 0; this.sing('claw_step', { cut: 5, gain: 1, ref: 10, solid: false, raw: true }); g.quake = max(g.quake ?? 0, .5 * max(0, 1 - this.d / 18)); } return false; }
    if (R?.st === 'skit' && L > 3) { R.n += dt; if (R.n > R.flip) { R.n = 0; R.flip = rnd(.16, .5); R.side = -R.side; } if (this.straight) { const w = min(2.4, L * .38) * R.side, k = min(1, 4.5 / L), t = { x: b.x + dx * k + dz / L * w, y: q.y, z: b.z + dz * k - dx / L * w }; if (g.nav.line(b, t, this.ban)) { super.travel(t, sp, dt, back); return false; } } } return super.travel(q, sp, dt, back);
  }
  open() { const s = this.rage && this.rg?.st; return s === 'sink' || s === 'slide' || s === 'mend' ? false : super.open(); }
  perk() { if (this.rage) return this.sing('rage_doll', { cut: 1, gain: .7, rate: .95, ref: 11, solid: false, raw: true }); super.perk?.(); }
  lunge() { if (this.rage) { this.rg = null; return this.sing('rage_doll', { cut: 1, gain: 1.1, rate: rnd(.95, 1.05), ref: 16, solid: false, raw: true }); } super.lunge?.(); }
  fold() { super.fold(); this.sing('doll_choir', { cut: 2, gain: .8, ref: 5 }, 'chest'); }
  leaving(dt, d) { this.act = 'leave'; if (this.t > 5 && !this.seen || d > 40) this.vanish(); }
  // 눈을 깜빡일 때마다 조금씩 더 가까이 있다
  noise(n, d) { if (n === 'talon') { if (this.d < 45 && (this.tick2 ?? 0) < this.g.time) { this.tick2 = this.g.time + .07; this.sing('claw_step', { cut: Math.floor(rnd(0, 5)), gain: .75, rate: rnd(.9, 1.12), ref: 8, raw: true }, 'hips'); } return; } if (n === 'drop') { this.sing('doll_fall', { gain: d.n === 'all' ? 1.1 : .8, rate: rnd(.85, 1.1), ref: 4, solid: false }, d.n === 'all' ? 'hips' : d.n); } else if (n === 'jerk' && !this.seen && this.d < 14) this.sing('doll_clack', { gain: .4, rate: rnd(.8, 1.2), ref: 2.6 }, 'headB'); }
  murmur(dt, d) { const A = this.actor; if (A) { const to = this.rage && this.mode === 'chase' ? { sink: 1, slide: 1, mend: (this.rg?.t > .75) ? 1 : 0 }[this.rg?.st] ?? 0 : 0, s = A.smear ?? 0; A.smear = s + max(-dt * 1.5, min(dt * 2.4, to - s)); } if (this.rage) { if (this.mode !== 'leave' && this.mode !== 'chase' && d < 30) this.every('knit', dt, 4, 9, () => this.sing(Math.random() < .5 ? 'claw_step' : 'rage_doll', { cut: Math.random() < .5 ? 6 : 7, gain: .4, rate: rnd(.85, 1.05), ref: 6, raw: true }, 'chest')); return; } if (this.mode !== 'leave' && this.mode !== 'idle' && !this.mute && d < 26) this.every('choir', dt, 7, 15, () => this.sing('doll_choir', { gain: (this.seen ? .22 : .6) * (d < 8 ? 1.2 : .8), rate: rnd(.85, 1.08), ref: 3, tone: 3800, fadeIn: .6 }, 'headA'), 1.5); }
}
