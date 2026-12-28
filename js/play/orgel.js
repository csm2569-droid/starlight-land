// 래빗의 첫 등장: 꺼져 있던 회전목마가 오르골 음악을 내며 저 혼자 돈다
//   말에 앉아 정면만 봄 → 눈이 마주침 → 아주 느리게 손을 흔듦 → 음악이 늘어지고 판이 덜컥거리며 멎음 → 불이 한꺼번에 꺼짐 → 말에서 내려옴 → 고개를 기울인 채 바라봄 → 첫 추격 → 구조물 뒤로 사라짐 → 완료
//   래빗은 실제로 도는 판과 말에 실려 있다. 내려올 때도 다리를 넘기고 발을 차례로 디딘다. 자리를 건너뛰지 않는다. 플레이어는 내내 마음대로 움직일 수 있다
// 박자는 data/debut.js, 관절마다의 자세는 monsters/debut.js, 추격은 brain.js와 hunters.js의 Rabbit을 그대로 쓴다. 저장은 g.state.orgel: i 상태, got 거쳐 간 상태. 끝까지 갔을 때만 완료로 남는다
import { clampTo as clamp, rnd, wrap } from './affair.js';
import { First } from './first.js';
import { comfort } from './comfort.js';
import { HUNT, ORGEL } from '../data/debut.js';
import { DECK, RIDE_R, HUB } from '../world/carousel.js';
import { Debut, dash, rabbit } from '../monsters/debut.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, sign, sqrt, round, exp, PI } = Math, TAU = PI * 2, GAP = PI / 6, SEAT_HIP = 1.02, one = (t, a, w) => ease(clamp((t - a) / w, 0, 1));
export const STATES = ['UNSEEN', 'RIDING', 'EYE_CONTACT', 'WAVING', 'MUSIC_SLOWING', 'LIGHTS_OUT', 'CLIMBING_DOWN', 'TILTED_STARE', 'FIRST_RUN', 'SLIPPING_AWAY', 'FIRST_MEETING_DONE'];
const [UNSEEN, RIDING, EYES, WAVING, SLOWING, DARK, DOWN, STARE, CHASE, SLIP, DONE] = STATES.map((_, i) => i);
export const BACK = Object.fromEntries([RIDING, EYES, WAVING, SLOWING, DARK, DOWN, STARE].map(i => [i, [UNSEEN]]));
export const STEPS = [['ride', '도는 회전목마', RIDING], ['wave', '손 흔들기', WAVING], ['slow', '느려지는 오르골', SLOWING], ['dark', '불이 꺼짐', DARK], ['down', '말에서 내려옴', DOWN], ['chase', '첫 추격', CHASE]];
const HORSE = new Set(['star', 'royal', 'mane', 'knight', 'rose']); // 래빗이 앉는 말. 날개나 지느러미가 큰 말은 몸이 가려진다
const LAMPS = [0, 1, 2].map(i => ({ x: sin(i * TAU / 3 + .5) * 8.6, y: 8.3, z: cos(i * TAU / 3 + .5) * 8.6 })), WARM = [0xffd9a0, 0xffb98a, 0xffe2b8];

export class Orgel extends First {
  constructor(g) { super(g, { key: 'orgel', who: 'rabbit', states: STATES, back: BACK, steps: STEPS, label: '래빗 첫 등장', at: { x: 0, y: DECK, z: 0 } }); this.dim = g.air.dimmer(e => hypot(e.x, e.z) < 15 && e.y > 3); this.glow = 1; this.tune = g.loop('orgel', { bus: 'machine', ref: 10, roll: 1.05, send: .6, solid: false, vary: 0, whole: true }).at(0, 7.6, 0); this.lamps = null; this.bar(); this.resume(); }
  get C() { return this.g.carousel; }
  get chasing() { return this.i === CHASE; }
  // 회전목마에 전기가 들어온 예전 저장에서는 감전 사건(waltz.js)과 겹치므로 시작하지 않는다. 지금은 첫 등장을 봐야 퓨즈를 끼울 수 있다 (objects.js의 fusebox)
  get late() { return super.late || !!this.g.story && !!this.g.flag('powered'); }
  get ang() { const M = this.C.M; return M.angle ? M.angle(this.mount) : this.mount.def.a + M.rot; }
  get pa() { const p = this.g.player.body; return atan2(p.x, p.z); }

  // ── 말에 앉기 ── 자리는 도는 판과 오르내리는 말에서 그대로 나온다
  hold() { const m = this.m, b = m.body, H = this.mount, q = this.C.M.at(H), n = sin(q.yaw), c = cos(q.yaw), y = q.y + H.seat + .08 - SEAT_HIP; Object.assign(b, { x: q.x - n * .06, y, z: q.z - c * .06, vy: 0, grounded: true }); m.yaw = q.yaw; m.v = m.spin = 0; m.moved = m.faced = true; this.P.pole = { x: q.x + n * .34, y: q.y + H.seat + .72, z: q.z + c * .34 }; this.P.sway = (H.sway ?? 0) * 1.4; }
  // 플레이어에게서 가장 먼, 가운데 기둥 뒤쪽의 말에 앉아 있다. 돌아 나오면서 처음 보인다
  seat() {
    const g = this.g, C = this.C, m = this.cast(); if (!m) return false; const p = g.player.body, far = hypot(p.x, p.z); this.mount = C.M.mounts.filter(q => HORSE.has(q.def.kind) && !q.free).sort((x, y) => abs(wrap(C.M.angle?.(y) ?? y.def.a + C.M.rot - this.pa)) - abs(wrap((C.M.angle?.(x) ?? x.def.a + C.M.rot) - this.pa)))[0]; const q = C.M.at(this.mount); if (!this.demo && far < 46 && !g.outOfView(q.x, q.y + 2.6, q.z)) return false;
    m.appear({ x: q.x, y: q.y + 1, z: q.z }, 'idle', { debut: true, life: 0, stage: 2, yaw: q.yaw }); this.take(m); const a = m.actor; this.P = { side: -1, look: 0, eyes: 0, tilt: 0, k: 0, wp: 0, drop: .66, wide: .54 }; this.D = new Debut(a, rabbit, this.P); this.D.yaw = 0; a.wv = 0; this.hold(); for (let i = 0; i < 5; i++) a.update(.05, { ...m.body, yaw: m.yaw }, { d: 20 }); return true;
  }
  // 회전목마를 저절로 돌린다. 배전함과 전원은 건드리지 않는다
  run() { const C = this.C; if (this.job && C.job === this.job) return true; if (C.job || C.riding || C.testing || C.w && !this.v) return false; C.haunt.clear(); this.v = this.v || 0; this.job = C.drive({ sec: 1e9, music: 0, steer: dt => this.steer(dt) }); return true; }
  still() { const C = this.C; if (this.job && C.job === this.job) { C.job = null; C.want = 0; } this.job = null; this.v = 0; this.rock = null; }
  steer(dt) {
    if (this.i > SLOWING) return 0; if (this.i < SLOWING) { this.v += clamp(ORGEL.spin - this.v, -dt * .09, dt * .09); return this.v; }
    const rem = this.goal - this.C.M.rot, R = this.rock; if (R) { R.t += dt; const k = exp(-R.t * 2) * .036, w = 5.6; return R.t > 2 ? 0 : k * (w * cos(w * R.t) - 2 * sin(w * R.t)) * -1; } if (rem < .012) { this.rock = { t: 0 }; this.jolt(2, .8); return 0; }
    if (this.nth < ORGEL.jolt.length && rem < ORGEL.jolt[this.nth]) { this.hit = 0; this.jolt(this.nth % 3, .5 + .12 * this.nth); this.nth++; } this.hit = (this.hit ?? 9) + dt; const dip = 1 - .9 * exp(-this.hit * 2.4) * (this.hit < .06 ? 0 : 1) + .22 * exp(-abs(this.hit - .9) * 5); this.v = max(.036, ORGEL.spin * sqrt(max(0, rem) / this.span)) * dip; return min(this.v, rem / max(dt, .001));
  }
  // 덜컥 걸린다: 말이 모두 한 번씩 흔들리고, 톱니와 바닥이 운다
  jolt(n, k) { const C = this.C, g = this.g, a = this.ang; for (const m of C.M.mounts) { m.swayV = max(m.swayV ?? 0, .8 + k); m.swayT = 0; } g.shot('orgel_end', { x: sin(a) * 9, y: 5, z: cos(a) * 9, cut: 2 + n, gain: .55 + .3 * k, rate: rnd(.92, 1.05), ref: 11, solid: false, bus: 'machine' }); this.P.nod = 1; }

  began = {
    [RIDING]() { this.did.clear(); this.n = 0; const g = this.g; this.rest(); g.hint?.('og_ride', '꺼져 있던 회전목마가 돌고 있다. 오래된 오르골 소리가 난다.'); },
    [EYES]() { this.m.looks = true; this.P.eyes = 1; this.rest(); this.calmOthers(); },
    [WAVING]() { this.wp0 = 0; this.P.wp = -PI / 2; },
    [SLOWING]() { const M = this.C.M; this.did.clear(); this.nth = 0; this.hit = 9; this.rock = null; this.goal ??= this.stopAt(); this.span = max(.6, this.goal - M.rot); this.rest(); },
    [DARK]() { const g = this.g; this.did.clear(); this.still(); this.tune.set(0, .05); this.rest(); this.calmOthers(); g.shot('switch', { x: 0, y: 7, z: 0, cut: 2, gain: comfort.gentle ? .6 : .9, rate: .55, ref: 14, solid: false, bus: 'machine' }); g.sound.director.hushLeft = max(g.sound.director.hushLeft ?? 0, 9); g.sound.engine.duck(.14, 460, ORGEL.hush + 1.2, 2.4); },
    [DOWN]() {
      const m = this.m, b = m.body, a = this.ang, p = this.g.player.body, r = 12.45, x = sin(a) * r, z = cos(a) * r, want = a + clamp(wrap(atan2(p.x - x, p.z - z) - a), -.8, .8); this.did.clear(); this.A = { x: b.x, y: b.y, z: b.z, yaw: m.yaw }; this.spot = { x, y: DECK, z, yaw: want, a }; const foot = q => ({ x: x + cos(want) * q * .21, y: DECK, z: z - sin(want) * q * .21 }); Object.assign(this.P, { A: this.A, plant: { L: foot(-1), R: foot(1) }, off: 0 }); this.g.shot('orgel_end', { x: 0, y: 6, z: 0, cut: 1, gain: .34, ref: 9, solid: false, bus: 'machine' });
    },
    [STARE]() { const m = this.m, B = this.spot; this.did.clear(); Object.assign(m.body, { x: B.x, y: B.y, z: B.z, vy: 0, grounded: true }); m.yaw = B.yaw; this.P.off = 1; m.aboard = true; },
    [CHASE]() { const m = this.m, a = m.actor; this.did.clear(); this.ph = 'walk'; this.pt = 0; a.glue = false; m.staged = false; m.aboard = false; m.act = 'idle'; m.looks = true; m.stoop = .8; this.D.end(.55); this.unlit(); this.g.hint('og_chase', '래빗이 쫓아온다. 멀리 달아나거나 시야에서 벗어나자.'); },
    ...this.shared(SLIP, DONE),
  };
  told() { return { [UNSEEN]: '', [RIDING]: '회전목마가 저 혼자 돌고, 래빗은 말에 앉아 정면만 본다', [EYES]: '돌면서 눈이 마주친다', [WAVING]: '지나치게 느리게 손을 흔든다', [SLOWING]: '오르골이 늘어지고 회전목마가 덜컥거리며 멎는다', [DARK]: '불이 한꺼번에 꺼진다', [DOWN]: '말에서 천천히 내려온다', [STARE]: '고개를 기울인 채 바라본다', [CHASE]: this.ph === 'walk' ? '아주 느리게 걸어온다' : '갑자기 달려온다', [SLIP]: '구조물 뒤로 사라진다', [DONE]: '끝났다' }[this.i]; }
  headAt() { return this.m?.actor?.at('head') ?? { x: 0, y: DECK + 3, z: 0 }; }
  // 멈출 자리: 기둥과 기둥 사이이면서 플레이어 쪽에 가장 가까운 곳. 아직 거기까지 slow만큼 남아 있어야 한다
  stopAt() { const M = this.C.M, a = this.ang, to = round(this.pa / GAP) * GAP; let d = wrap(to - a); while (d < 1.15) d += TAU; return M.rot + d; }

  // ── 매 프레임 ──
  step(dt, d) { [this.arrive, this.riding, this.meeting, this.waving, this.slowing, this.dark, this.down, this.staring, this.chase, this.slip, () => {}][this.i].call(this, dt, d); }
  tick(dt, d) { const m = this.m; if (m && this.i < DOWN && this.i > UNSEEN) this.hold(); this.lights(dt, d); this.music(dt, d); this.peer(m && m.d < 34 && (this.i === EYES || this.i === WAVING) ? .3 : 0, dt); if (m && this.i > UNSEEN && this.i < CHASE) { this.P.nod = 0; m.act = 'idle'; } }
  arrive(dt, d) { if (d > ORGEL.near && !this.demo) { if (this.job) this.still(); return; } if (!this.may) return; if (this.run() && this.seat()) this.to(RIDING); }
  // 정면만 본다. 가까이 온 플레이어 앞을 지나갈 때 비로소 고개가 움직인다
  riding(dt, d) { const P = this.P, near = wrap(this.ang - this.pa); P.tilt = .03 * sin(this.t * .4); if (d < 44 && this.n < 3 && this.eyed(60)) { this.n += dt; this.nudge(this.headAt(), .35); } const met = d < ORGEL.close && near > -1.25 && near < .35 && this.t > ORGEL.calm; if (met && !this.crowded && (this.eyed(ORGEL.close + 6) || this.t > 24)) this.to(EYES); }
  meeting(dt) { const P = this.P, t = this.t; P.look = one(t, .25, 1.9); P.slew = .9; P.tilt = .1 * one(t, 1.2, 1.4); this.nudge(this.headAt(), .45); this.once('b', 1.1, () => this.m.sing('rabbit_cloth', { cut: 2, gain: .4, rate: .7, ref: 6 })); if (t > ORGEL.meet) this.to(WAVING); }
  swing(dt, k) { this.P.wp += dt * TAU / ORGEL.wave * k; const n = floor(this.P.wp / PI); if (n !== this.wn) { this.wn = n; if (this.P.k > .5 && this.m.d < 22) this.m.sing('rabbit_cloth', { cut: n % 2 ? 1 : 3, gain: .16, rate: .8, ref: 4 }); } }
  waving(dt, d) { const P = this.P, t = this.t; P.look = 1; P.slew = 1.6; P.k = one(t, .1, 2.6); P.tilt = mix(.1, .5, one(t, 1.4, 4)); if (t > 1.6) this.swing(dt, 1); if (t < 5) this.nudge(this.headAt(), .35); const go = this.stopAt(), rem = go - this.C.M.rot; if (t > 5 && rem < ORGEL.slow && rem > ORGEL.slow - .5 || t > 5 && this.goal === undefined && rem < 1.6) { this.goal = go; this.to(SLOWING); } }
  slowing(dt) { const P = this.P, k = clamp(this.v / ORGEL.spin, 0, 1); P.k = 1; P.look = 1; P.tilt = mix(.5, .68, one(this.t, 2, 6)); this.swing(dt, this.rock ? .25 : .35 + .65 * k); if (this.t > 3) this.nudge(this.headAt(), .3); if (this.rock && this.rock.t > 2.1) this.to(DARK); }
  dark(dt) { const P = this.P; P.k = 1; this.swing(dt, max(0, .2 - this.t)); this.nudge(this.headAt(), .4); if (this.t > ORGEL.hush) this.to(DOWN); }
  down(dt) {
    const m = this.m, b = m.body, A = this.A, B = this.spot, P = this.P, u = clamp(this.t / ORGEL.down, 0, 1), go = one(u, .32, .4), dy = one(u, .36, .28); P.k = 1 - one(u, 0, .3); P.off = u; P.tilt = .68 - .25 * one(u, .2, .5); Object.assign(b, { x: mix(A.x, B.x, go), y: mix(A.y, B.y, dy) + .06 * sin(dy * PI), z: mix(A.z, B.z, go), vy: 0 }); m.yaw = A.yaw + wrap(B.yaw - A.yaw) * one(u, .42, .5); m.v = 0; m.moved = m.faced = true; this.nudge(this.headAt(), .4);
    this.once('a', ORGEL.down * .1, () => m.sing('rabbit_cloth', { cut: 0, gain: .7, rate: .7, ref: 7 }, 'hips')); this.once('b', ORGEL.down * .55, () => { m.sing('tread_rabbit', { gain: .8, rate: .8, ref: 8, solid: false }, 'footL'); this.jolt(1, .1); }); this.once('c', ORGEL.down * .74, () => m.sing('tread_rabbit', { gain: .7, rate: .75, ref: 8, solid: false }, 'footR')); if (u >= 1) this.to(STARE);
  }
  // 고개를 기울인 채 멈춰 있다가, 한순간에 몸을 접는다
  staring(dt) { const m = this.m, P = this.P, T = ORGEL.stare, t = this.t; m.moved = m.faced = true; m.v = 0; P.hunch = one(t, T * .82, .2); P.tilt = mix(.43, .82, one(t, .1, 1.2)) - 1.15 * one(t, T * .82, .14); this.nudge(this.headAt(), .45); this.once('b', T * .3, () => m.sing('rabbit_breath', { cut: 1, gain: .6, rate: .7, ref: 6 })); this.once('c', T * .82, () => { m.sing('neck_crack', { cut: 1, gain: .7, ref: 9, solid: false }); m.sing('rabbit_cloth', { cut: 1, gain: .8, rate: 1.3, ref: 8 }); }); if (t > T + .1) this.to(CHASE); }
  chase(dt, d) {
    const m = this.m, g = this.g, b = m.body, p = g.player.body; this.pt += dt; if (this.ph === 'walk') { // 기둥 사이를 지나 계단 쪽으로 아주 느리게 걸어 나온다
      const B = this.spot, r = min(15.6, 12.45 + this.pt * ORGEL.walk * one(this.pt, 0, .8)), x = sin(B.a) * r, z = cos(B.a) * r, y = g.world.ground(x, z, b.y + .5)?.y ?? b.y; m.moved = m.faced = true; Object.assign(b, { x, y: b.y + clamp(y - b.y, -dt * 1.6, dt * 1.6), z }); m.v = ORGEL.walk; m.act = 'idle'; m.cock = -.8; m.yaw += clamp(wrap((r < 13.9 ? B.a : atan2(p.x - x, p.z - z)) - m.yaw), -dt * 1.4, dt * 1.4); if ((this.pt > ORGEL.walkFor || m.d < 3.4 && this.pt > .7) && g.cine.out(this)) this.burst(); return;
    }
    if (this.ph === 'dash' && this.pt > ORGEL.run) { this.ph = 'run'; this.D?.end(.45); } this.hunting(dt, d);
  }
  burst() { const m = this.m; this.ph = 'dash'; this.pt = 0; this.D = new Debut(m.actor, dash, { tilt: .55 }); this.D.w = 0; this.D.rate = 5; m.stoop = m.cock = 0; m.sing('rabbit_laugh', { gain: 1, rate: 1.15, ref: 12, solid: false }); m.sing('run_rabbit', { gain: .8, ref: 10, solid: false }, 'hips'); this.release(); }

  // ── 조명과 음악 ── 깜빡임은 1초에 세 번을 넘지 않는다
  lights(dt, d) {
    const g = this.g, i = this.i, on = i >= RIDING && i <= SLOWING, soft = comfort.steady || comfort.soft, gone = i >= DARK && i < DONE, k = (v, to, r) => v + (to - v) * min(1, dt * r); if (i && !this.lamps && i <= STARE) { this.lamps = LAMPS.map((q, n) => g.light('og_' + n, { ...q, color: WARM[n], power: 0, own: 1 })); this.key = g.light('og_k', { x: 0, y: 6, z: 0, color: 0xffd0a8, power: 0, own: 1 }); }
    if (!this.lamps) { if (abs(this.glow - 1) > .003) { this.glow += clamp(1 - this.glow, -dt, dt * .6); this.dim(this.glow); } this.shadeTo(1, dt); return; }
    const weak = i === SLOWING ? .55 + .45 * clamp(this.v / ORGEL.spin, 0, 1) : 1; this.lamps.forEach((L, n) => { const c = floor(g.time * (1.15 + .23 * n) + n * 7), x = sin(c * 91.7 + n * 13) * 43758.5, r = x - floor(x), out = !soft && r > (i === SLOWING ? .55 : .78), to = on ? (out ? .18 : 1.15 + .18 * sin(g.time * 1.3 + n * 2)) * weak : 0; L.power = k(L.power, to, gone ? 26 : out ? 12 : 5); });
    { const L = this.key, h = this.m ? this.headAt() : null, a = this.mount ? this.ang : 0; if (h) Object.assign(L, { x: h.x + sin(a) * 1.7, y: h.y + .7, z: h.z + cos(a) * 1.7 }); L.color = gone ? 0x9fb4d8 : 0xffd0a8; L.power = k(L.power, on ? 1.5 * weak : i === DARK ? (this.t > .9 ? .22 : 0) : i === DOWN || i === STARE ? .5 : 0, gone && this.t < .3 && i === DARK ? 26 : 2.4); }
    const to = on ? weak : gone ? .02 : 1; this.glow += clamp(to - this.glow, -dt * (gone ? 9 : 1), dt * .6); this.dim(this.glow); this.shadeTo(gone && d < 44 ? .62 : 1, dt);
  }
  unlit() { for (let n = 0; n < 3; n++) this.g.unlight('og_' + n); this.g.unlight('og_k'); this.lamps = this.key = null; }
  // 오르골의 빠르기와 음높이는 판이 도는 빠르기를 따라간다
  music(dt, d) { const i = this.i, k = clamp(abs(this.C.w) / ORGEL.spin, 0, 1), t = this.g.time, shaky = i === WAVING ? .012 + .02 * one(this.t, 2, 6) : i === SLOWING ? .045 : .006; if (this.g.frozen || i > SLOWING || !this.job || i === UNSEEN && !this.v) return this.tune.set(0, .1); if (i === SLOWING && this.goal - this.C.M.rot < .5) { if (!this.did.has('end')) { this.did.add('end'); this.tune.set(0, .12); this.g.shot('orgel_end', { x: 0, y: 7.6, z: 0, cut: 0, gain: .85, ref: 10, send: .6, solid: false, bus: 'machine' }); } return; } this.tune.set(.8 * mix(.35, 1, k), .3); this.tune.speed(clamp((i === SLOWING ? .5 + .5 * k : .62 + .38 * k) + shaky * (sin(t * 1.9) + .6 * sin(t * 4.7)), .3, 1.1), .12); }

  // ══ 맵 둘러보기 ══
  clean() { this.still(); this.C.w = this.C.want = 0; this.C.haunt.rest(60); for (const m of this.C.M.mounts) { m.sway = m.swayV = 0; } this.tune.set(0, .1); this.unlit(); this.glow = 1; this.dim(1); this.goal = undefined; this.rock = null; this.ph = ''; this.spot = null; }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, C = this.C, S = { x: sin(.12) * 20.5, z: cos(.12) * 20.5 }; this.stand(S, atan2(S.x, S.z)); this.v = ORGEL.spin; C.w = ORGEL.spin; if (!this.run() || !this.seat()) return this.ended(); this.v = ORGEL.spin; const at = rel => { C.M.rot += wrap(this.pa + rel - this.ang); C.M.pose(); C.blocks(); this.hold(); };
    at(-2.3); this.to(RIDING); if (goal === RIDING) return this.sync(); at(-.9); this.t = 0; this.to(EYES); Object.assign(this.P, { look: 1, tilt: .1 }); this.to(WAVING); if (goal === WAVING) return this.sync(); this.P.k = 1; this.P.tilt = .5; at(-2.2); this.goal = this.stopAt(); this.to(SLOWING); if (goal === SLOWING) return this.sync(); C.M.rot = this.goal; C.w = 0; C.M.pose(); C.blocks(); this.hold(); this.P.tilt = .68; this.lights(.03, 20); this.lamps.forEach(L => { L.power = 1; }); this.to(DARK); if (goal === DARK) return this.sync(); this.to(DOWN); if (goal === DOWN) return this.sync(); this.P.k = 0; this.t = 0; this.to(STARE); this.to(CHASE); this.sync();
  }
  mine() { const m = this.demo.m; this.close(false); this.g.mut.force('rabbit', 0); this.alone(m); this.stand({ x: 4, z: 62 }, 0); this.g.ui.say('회전목마가 저 혼자 돌기 시작한다. 가까이 다가가 보자.', 6); this.i = UNSEEN; }
  get edge() { return { x: sin(this.pa) * 40, z: cos(this.pa) * 40 }; }
}
