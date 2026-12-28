// 스타페이스의 첫 등장: 관람차가 저 혼자 돌고, 불 켜진 칸 하나에서 누군가 손을 흔든다
//   높은 칸에서 손을 흔듦 → 돌며 내려옴(손이 느려지고 주변 소리가 줄어든다) → 가장 낮은 자리에서 멈춤, 정적 → 머리만 정확히 한 바퀴 돎 → 문이 열리고 걸어 나옴 → 바라봄 → 첫 추격 → 구조물 뒤로 사라짐 → 완료
//   스타페이스는 실제로 도는 칸의 의자에 앉아 있고, 문과 승강장을 걸어서 나온다. 자리를 건너뛰지 않는다. 플레이어는 내내 마음대로 움직일 수 있다
// 박자와 머리가 도는 각도는 data/debut.js, 관절마다의 자세는 monsters/debut.js, 바퀴는 rides.js의 Wheel(guide), 문은 plunge.js(guest)의 것을 빌려 쓴다. 저장은 g.state.aloft
import { clampTo as clamp, rnd, wrap } from './affair.js';
import { First } from './first.js';
import { comfort } from './comfort.js';
import { ALOFT, headTurn, TURN_FOR } from '../data/debut.js';
import { Debut, star } from '../monsters/debut.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, sign, sqrt, round, PI } = Math, TAU = PI * 2, one = (t, a, w) => ease(clamp((t - a) / w, 0, 1));
export const STATES = ['UNSEEN', 'ALOFT', 'DESCENDING', 'AT_THE_BOTTOM', 'HEAD_TURN', 'STEP_OUT', 'PLATFORM_STARE', 'FIRST_PURSUIT', 'SLIPPING_AWAY', 'FIRST_MEETING_DONE'];
const [UNSEEN, HIGH, FALLING, BOTTOM, TURN, OUT, STARE, CHASE, SLIP, DONE] = STATES.map((_, i) => i);
export const BACK = Object.fromEntries([HIGH, FALLING, BOTTOM, TURN, OUT, STARE].map(i => [i, [UNSEEN]]));
export const STEPS = [['high', '높은 칸의 손짓', HIGH], ['fall', '내려오는 칸', FALLING], ['turn', '머리 360도 회전', TURN], ['out', '칸에서 나옴', OUT], ['chase', '첫 추격', CHASE]];
const FLOOR = -3.1, SEAT = { x: .62, z: -.72, hip: -.02 }, PLAT = { x: -163.4, y: 8.9, z: 5 }, STEP_A = TAU / 20;

// 맵 둘러보기에서 보는 자리: 승강장 계단 아래
const SPOT = { x: -155.6, z: 5 };

export class Aloft extends First {
  constructor(g) { super(g, { key: 'aloft', who: 'star', states: STATES, back: BACK, steps: STEPS, label: '스타페이스 첫 등장', at: { x: -160, y: 6.4, z: 5 } }); this.reach = 150; this.tune = g.loop('wheel_lull', { bus: 'machine', ref: 15, roll: 1, send: .6, solid: false, vary: 0, whole: true }).at(-168, 40, 5); this.car = -1; this.dim = g.air.dimmer(e => e.x < -150 && e.x > -176 && abs(e.z - 5) < 14); this.glow = 1; this.bar(); this.resume(); }
  get foe() { const g = this.g; return this.demo?.m ?? (g.story ? g.stalker : g.gallery?.wild && g.gallery.m?.id === 'star' ? g.gallery.m : null); }
  get wheel() { return this.g.rides.by.wheel; }
  get V() { return this.g.view; }
  headAt() { return this.m?.actor?.at('head') ?? { ...this.V.carAt(max(0, this.car)) }; }
  // 칸 안의 자리를 맵의 자리로
  inCar(x, y, z, i = this.car) { const c = this.V.carAt(i), t = this.V.cars[i].rotation.x, a = cos(t), b = sin(t); return { x: c.x + x, y: c.y + y * a - z * b, z: c.z + y * b + z * a }; }
  // 가장 낮은 자리까지 남은 각도. 바퀴는 한쪽으로만 돈다
  left(i = this.car) { let a = -PI / 2 - (i * STEP_A + this.V.turn); a = ((a % TAU) + TAU) % TAU; return a > TAU - .01 ? 0 : a; }
  sit() { const m = this.m, b = m.body, q = this.inCar(SEAT.x, FLOOR + SEAT.hip, SEAT.z); Object.assign(b, { x: q.x, y: q.y, z: q.z, vy: 0, grounded: true }); m.yaw = 0; m.v = m.spin = 0; m.moved = m.faced = true; m.act = 'watch'; if (m.actor) m.actor.sitK = 1; }
  seat() {
    const g = this.g, m = this.cast(); if (!m) return false; const p = g.player.body, i = round((-PI / 2 - this.V.turn - 2.25) / STEP_A); this.car = ((i % 20) + 20) % 20; const c = this.V.carAt(this.car); if (!this.demo && hypot(c.x - p.x, c.y - p.y, c.z - p.z) < 75 && !g.outOfView(c.x, c.y - 1.5, c.z)) return false;
    m.appear({ x: c.x, y: c.y + FLOOR, z: c.z }, 'idle', { debut: true, life: 0, stage: 2, yaw: 0 }); this.take(m); this.P = { k: 0, wp: 0, look: 0, up: .44, arm: 1.12, lean: 1 }; this.D = new Debut(m.actor, star, this.P); this.sit(); m.actor.neck = 0; for (let n = 0; n < 5; n++) m.actor.update(.05, { ...m.body, yaw: m.yaw }, { d: 60 }); return true;
  }
  spin() { const W = this.wheel; if (W.guide === this.G && this.G) return true; if (W.dead || W.rider || W.i >= 0 || abs(W.w) > .001 || abs(W.goal) > 0 || this.g.mount) return false; this.G = W.guide = { v: 0, rate: .02 }; return true; }
  still() { if (this.wheel.guide === this.G) this.wheel.guide = null; this.G = null; this.wheel.goal = 0; }
  snd(name, o) { const c = this.inCar(1.2, -1.8, 0); return this.g.shot(name, { ...c, bus: 'machine', ref: 14, solid: false, send: .5, ...o }); }
  hushed(k) { const g = this.g; if (this.hush === k) return; this.hush = k; g.sound.engine.duck(k, mix(600, 15500, k ** 2), k < 1 ? 2.2 : .05, 1.8); }

  began = {
    [HIGH]() { this.did.clear(); this.rest(); this.m.looks = true; this.P.k = 1; this.g.hint?.('al_ride', '멈춰 있던 관람차가 돌고 있다. 불이 켜진 칸에서 누군가 손을 흔든다.'); },
    [FALLING]() { this.rest(); this.calmOthers(); this.duckIn = 0; },
    [BOTTOM]() { this.did.clear(); this.rest(); this.calmOthers(); this.tune.set(0, .6); this.snd('gondola', { cut: 3, gain: .5, rate: .9 }); this.g.sound.director.hushLeft = max(this.g.sound.director.hushLeft ?? 0, 16); },
    [TURN]() { this.did.clear(); this.notch = 0; this.P.look = 1; this.g.sound.engine.duck(.16, 480, TURN_FOR, 2); this.m.sing('head_turn', { cut: 4, gain: .7, ref: 9, solid: false }, 'neckC'); },
    [OUT]() { const m = this.m, b = m.body; this.did.clear(); this.A = { x: b.x, y: b.y, z: b.z, yaw: m.yaw }; this.g.plunge.guest = { car: this.car, want: [1, 0] }; this.snd('gondola', { cut: 1, gain: .9, ref: 11 }); },
    [STARE]() { const m = this.m; this.did.clear(); m.aboard = false; this.g.plunge.guest.want = [0, 0]; m.actor.glue = false; m.act = 'watch'; },
    [CHASE]() { const m = this.m; this.did.clear(); this.P.chase = 0; this.P.roll = 0; this.kick = .4; m.sing('star_turn', { gain: 1, rate: .85, ref: 12, solid: false }); this.g.hint('al_chase', '스타페이스가 쫓아온다. 멀리 달아나거나 시야에서 벗어나자.'); const D = this.D, P = this.P; this.release(); this.D = D; this.P = P; this.unlit(); },
    ...this.shared(SLIP, DONE),
  };
  told() { return { [UNSEEN]: '', [HIGH]: '높은 칸에서 손을 흔든다', [FALLING]: '계속 바라보며 내려온다. 손이 점점 느려진다', [BOTTOM]: '가장 낮은 자리에 멈춘다', [TURN]: '몸은 그대로인데 머리만 한 바퀴 돈다', [OUT]: '문이 열리고 칸에서 나온다', [STARE]: '승강장에 서서 바라본다', [CHASE]: '머리는 이쪽을 향한 채 몸이 달린다', [SLIP]: '구조물 뒤로 사라진다', [DONE]: '끝났다' }[this.i]; }

  // ── 매 프레임 ──
  step(dt, d) { [this.arrive, this.high, this.falling, this.bottom, this.turning, this.out, this.staring, this.chase, this.slip, () => {}][this.i].call(this, dt, d); }
  tick(dt, d) { if (this.m && this.i > UNSEEN && this.i < OUT) this.sit(); const g = this.g, L = this.lamp, i = this.i; if (this.m && i > UNSEEN && i < CHASE) { this.lamp ??= g.light('al_a', { x: 0, y: 0, z: 0, color: 0xffd9a8, power: 0, own: 1, far: 140 }); if (!this.back1) { this.back1 = new g.THREE.Sprite(new g.THREE.SpriteMaterial({ map: g.spark.map, color: 0xffb870, blending: g.THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); this.back1.scale.set(4.4, 3.4, 1); this.back1.visible = false; g.scene.add(this.back1); } const h = this.headAt(), soft = comfort.steady || comfort.soft, n = floor(g.time * 1.4), q = sin(n * 43.7) * 24634.6, off = !soft && i >= FALLING && q - floor(q) > .84; Object.assign(this.lamp, i < OUT ? { x: h.x + 1.3, y: h.y + .75, z: h.z + .5 } : { x: h.x + 1.8, y: h.y + 1, z: h.z + .8 }); this.lamp.color = i < BOTTOM ? 0xffd9a8 : 0xc8d2ee; const to = i === HIGH ? 1.5 : i === FALLING ? mix(.8, 1.4, clamp(this.left() / 2.4, 0, 1)) : i === TURN ? 1.5 : i === BOTTOM ? 1.1 : .8; this.lamp.power += ((off ? .25 : to) - this.lamp.power) * min(1, dt * 5); } else if (L) this.unlit(); if (this.back1) { const B = this.back1, c = this.car >= 0 ? this.V.carAt(this.car) : null, k = c && i > UNSEEN && i < OUT ? (i === HIGH ? 1 : i === FALLING ? mix(.35, 1, clamp(this.left() / 2, 0, 1)) : .3) : 0; if (c) { const e = g.eye, L = hypot(c.x - e.x, c.y - e.y, c.z - e.z), z = 4 + max(0, L - 25) * .085; B.position.set(c.x - 1, c.y - 1.5, c.z - .3); B.scale.set(z, z * .8, 1); } B.material.opacity += (k * .85 - B.material.opacity) * min(1, dt * 3); B.visible = B.material.opacity > .01; } { const to = this.m && i >= BOTTOM && i < CHASE ? .06 : this.m && i === FALLING ? mix(.3, 1, clamp((this.left() - .1) / 1.1, 0, 1)) : 1; if (abs(this.glow - to) > .003) { this.glow += clamp(to - this.glow, -dt * .55, dt * .5); this.dim(this.glow); } } // 붉은 등이 사그라들어야 희미한 칸 등 아래의 얼굴이 보인다
    this.peer(!this.m || this.m.d > 26 ? 0 : i === BOTTOM && this.t > ALOFT.still * .5 ? .3 : i === TURN ? .64 : i === OUT && this.t < 2.4 ? .4 : 0, dt); this.shadeTo(i >= BOTTOM && i < CHASE && d < 60 ? .8 : 1, dt); this.music(dt); }
  unlit() { this.g.unlight('al_a'); this.lamp = null; }
  music(dt) { const i = this.i, c = this.car >= 0 ? this.V.carAt(this.car) : { x: -168, y: 40, z: 5 }; if (i === HIGH || i === FALLING) { this.tune.at(c.x, c.y, c.z); const r = this.left(), k = i === FALLING ? clamp(r / 1.3, 0, 1) : 1; this.tune.set(.85 * k ** 1.3, .6); this.tune.speed(mix(.86, 1, k) + .008 * sin(this.g.time * 1.7), .4); } else if (this.tune.gain) this.tune.set(0, .5); }
  arrive(dt, d) { if (d > ALOFT.near && !this.demo) { if (this.G && d > ALOFT.near + 20) this.still(); return; } if (!this.may) return; if (!this.spin()) return; this.G.v = ALOFT.far; this.G.rate = .012; if (this.seat()) this.to(HIGH); }
  // 손 흔들기: 바닥까지 남은 각도가 줄어들수록 느려진다
  swing(dt) { const r = this.left(), k = mix(.24, 1, clamp((r - .1) / 1.6, 0, 1)); this.P.wp += dt * TAU / ALOFT.wave * k; this.P.arm = mix(.16, 1.12, one(r, .75, .7)); this.P.lean = mix(.45, 1, one(r, .12, .7)); } // 높이 있을 때는 창밖으로 긴 팔을 내민다. 그래야 아래에서도 손이 보인다
  high(dt, d) { const r = this.left(); this.swing(dt); this.G.v = d < ALOFT.close || r < .9 ? ALOFT.spin : ALOFT.far; this.G.rate = .014; if (this.t < 3.5 && this.eyed(130)) this.nudge(this.headAt(), .3); const near = d < ALOFT.close || this.demo; if (near && r > 1 && r < 2.9 && this.t > 2.5 && !this.crowded) this.to(FALLING); }
  falling(dt, d) {
    const r = this.left(), W = this.wheel; this.swing(dt); this.G.rate = .05; this.G.v = min(ALOFT.spin, sqrt(2 * ALOFT.brake * max(0, r)) + .004); const c = this.V.carAt(this.car); if (d < 70 && this.eyed(90)) this.nudge(this.headAt(), .22); if ((this.duckIn -= dt) < 0) { this.duckIn = .5; this.hushed(+(mix(.3, 1, clamp(r / 1.2, 0, 1))).toFixed(2)); } this.P.front = .25 * one(1.2 - r, 0, 1.2);
    if (!this.did.has('halt') && r < .16) { this.did.add('halt'); this.snd('gondola', { cut: 0, gain: .85, ref: 16 }); } if (r < .0025 || r > 6) { this.G.v = 0; W.w = 0; const s = round(this.V.turn / STEP_A) * STEP_A; this.V.wheel(s); W.sway += .05; W.vs += .1; this.did.delete('halt'); this.to(BOTTOM); }
  }
  // 손이 멎는다. 소리도 멎는다. 가슴이 천천히 이쪽으로 돈다
  bottom(dt) { const P = this.P, t = this.t; P.lean = .45 * (1 - one(t, .4, 1.6)); P.k = 1 - one(t, .2, 1.7); P.wp += dt * .5 * (1 - one(t, 0, .8)); P.front = mix(.25, 1, one(t, .5, 1.5)); P.look = one(t, .3, 1); this.nudge(this.headAt(), .4); if (t > ALOFT.still && (this.m.d < ALOFT.face || t > ALOFT.wait || this.demo || this.g.cine.locked)) this.to(TURN); }
  turning(dt) {
    const P = this.P, m = this.m, t = this.t - .25; P.k = 0; P.turn = headTurn(t); const n = floor(P.turn / (PI / 9)); if (n > this.notch) { this.notch = n; m.sing('head_turn', { cut: n % 4, gain: .42 + .02 * n, rate: rnd(.94, 1.04), ref: 9, solid: false }, 'neckC'); } this.nudge(this.headAt(), .4); this.once('mid', 3, () => m.sing('head_turn', { cut: 4, gain: .55, rate: .85, ref: 9, solid: false }, 'neckC'));
    this.once('end', TURN_FOR + .25, () => { m.sing('head_turn', { cut: 5, gain: .9, ref: 11, solid: false }, 'neckC'); this.g.quake = max(this.g.quake ?? 0, .08); }); if (this.t > TURN_FOR + 1.15) { P.turn = 0; this.to(OUT); }
  }
  // 일어서서, 몸을 돌리고, 문턱을 넘어 승강장으로 걸어 나온다
  out(dt) {
    const m = this.m, a = m.actor, b = m.body, P = this.P, A = this.A, T = ALOFT.step, t = this.t, up = one(t, .9, 1.1), k = one(t, 1.75, T - 1.75), aim = atan2(this.g.player.body.x - PLAT.x, this.g.player.body.z - PLAT.z), yaw = PI / 2 + clamp(wrap(aim - PI / 2), -.7, .7); a.sitK = 1 - up; P.rise = one(t, .75, .55) * (1 - one(t, 1.35, .7)); P.front = 1 - one(t, 1, 1); P.look = 1; if (k > 0) a.glue = false; m.moved = m.faced = true; m.act = 'watch'; m.v = 0; m.yaw = A.yaw + wrap(PI / 2 - A.yaw) * one(t, 1.3, 1.2) + wrap(yaw - PI / 2) * one(t, T - 1, 1);
    const z = mix(A.z, 5, min(1, k * 2.2)), x = mix(A.x, PLAT.x, k); Object.assign(b, { x, y: mix(A.y, PLAT.y, one(k, .4, .3)), z, vy: 0, grounded: true }); this.nudge(this.headAt(), .35); this.once('b', 1.9, () => this.snd('gondola', { cut: 3, gain: .4 })); if (x > -165.4) this.once('c', 0, () => this.snd('gondola', { cut: 2, gain: .8, ref: 10 })); if (t > T) this.to(STARE);
  }
  staring(dt) { const m = this.m, P = this.P, t = this.t, T = ALOFT.stare; m.moved = m.faced = true; m.v = 0; m.act = 'watch'; P.look = 1; P.rise = 0; P.tilt = .32 * one(t, .5, 1.1) - .62 * one(t, T * .86, .12); this.nudge(this.headAt(), .4); this.once('v', T * .35, () => m.sing('star_noise', { gain: .5, rate: .8, ref: 6 })); this.once('w', T * .86, () => m.sing('head_turn', { cut: 1, gain: .8, ref: 10, solid: false }, 'neckC')); if (t > T && this.g.cine.out(this)) this.to(CHASE); }
  // 몸과 머리가 따로 논다: 고개가 불규칙하게 꺾이고, 가끔 한 바퀴 가까이 돌아갔다가 되돌아온다
  chase(dt, d) { const P = this.P, m = this.m; if (this.did.size === 0) { this.did.add('x'); this.off = 0; } P.chase = one(this.t, 0, .5); P.look = 0; P.rise = 0; P.tilt = 0; if ((this.kick -= dt) < 0) { this.kick = rnd(.28, 1.15); const big = Math.random() < .2; this.off = big ? sign(rnd(-1, 1)) * rnd(1.6, 2.6) : Math.random() < .35 ? 0 : rnd(-.8, .8); if (m.d < 24) m.sing('head_turn', { cut: floor(rnd(0, 4)), gain: .4, rate: rnd(1, 1.25), ref: 7 }, 'neckC'); } P.roll = (P.roll ?? 0) + (this.off - (P.roll ?? 0)) * min(1, dt * 11); const G = this.g.plunge.guest; if (G && this.t > 2.6) this.g.plunge.guest = null; this.hunting(dt, d); }

  // ══ 맵 둘러보기 ══
  clean() { this.still(); this.tune.set(0, .2); this.unlit(); if (this.demo) { this.glow = 1; this.dim(1); } this.hushed(1); this.hush = undefined; if (this.g.plunge?.guest) this.g.plunge.guest = null; this.P = {}; this.off = 0; if (this.demo && this.wheel) { this.wheel.w = this.wheel.sway = this.wheel.vs = 0; } this.car = -1; }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), S = goal === HIGH ? { x: -112, z: 4 } : goal === FALLING ? { x: -131, z: -2 } : SPOT, V = this.V; this.stand(S, atan2(-(-168 - S.x), -(12 - S.z))); V.wheel(0); this.wheel.w = 0; if (!this.spin() || !this.seat()) return this.ended(); const at = rel => { V.wheel(-PI / 2 - this.car * STEP_A - rel); this.sit(); }; this.G.v = this.wheel.w = ALOFT.far; at(2); this.to(HIGH); if (goal === HIGH) return this.sync(); at(1.5); this.wheel.w = ALOFT.spin; this.to(FALLING); if (goal === FALLING) return this.sync(); this.wheel.w = this.G.v = 0; at(0); this.P.front = 1; this.P.k = 0; this.to(BOTTOM); this.to(TURN); if (goal === TURN) return this.sync(); this.to(OUT); if (goal === OUT) return this.sync(); const b = this.m.body; Object.assign(b, PLAT); this.m.yaw = PI / 2; this.m.actor.sitK = 0; this.P.front = 0; this.to(STARE); this.t = ALOFT.stare * .6; this.sync();
  }
  // 내려오는 동안 계단 아래까지 걸어간다
  control(input, dt) { const b = this.g.player.body; if (this.demo && !this.demo.idle && (this.i === FALLING && this.t > 3 || this.i === BOTTOM) && hypot(b.x - SPOT.x, b.z - SPOT.z) > 1) { const H = this.hands(input, dt); if (H) { H.walk(SPOT, 3); H.look(this.headAt(), 2.5); } return true; } return super.control(input, dt); }
  mine() { const m = this.demo.m; this.close(false); this.g.mut.force('star', 0); this.alone(m); this.stand({ x: -100, z: 20 }, PI / 2); this.g.ui.say('관람차가 저 혼자 돌기 시작한다. 불이 켜진 칸을 보면서 다가가 보자.', 6); this.i = UNSEEN; }
}
