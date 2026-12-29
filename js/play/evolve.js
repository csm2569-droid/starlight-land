// 강제 변이: 1차 손상을 입은 몬스터를 놀이기구로 '정확한 순간'에 맞히면 2차와 3차를 건너뛰고 최종 폭주로 간다. 그 과정을 처음부터 끝까지 보여 주는 장면
//   hit 충격 → stir 전조 → change 외형 변화 → dark 모든 불이 꺼지고 정적 → show 윤곽이 먼저 드러나며 등장 → gaze 고개를 돌려 바라본다 → 움직인다
//   몸짓, 부위마다의 변이, 소리, 흔들림, 카메라 자리는 모두 monsters/morphosis.js 하나에서 나온다. 맵 둘러보기의 관찰 화면(studio.js)도 같은 것을 쓴다. 여기서는 놀이기구의 움직임, 서는 자리, 빛, 플레이어의 시점만 맡는다
// 정확한 순간의 조건은 rides.js의 edge(), 기록은 mutate.js의 rec().evo, 변이한 뒤의 행동은 apex.js
import { comfort } from './comfort.js';
import { clear } from './sight.js';
import { clamp, ease, mix } from '../monsters/rig.js';
import { Halo } from '../monsters/halo.js';
import { J, PHASES, VOICE, camera as frameShot, lightAt, loopAt, plan, rootAt } from '../monsters/morphosis.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, sign, exp, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => atan2(sin(a), cos(a)), on = (u, at, w = .1) => ease(clamp((u - at) / w));
// 놀이기구마다의 빛과 충격 구간의 길이. pace = 나머지 구간을 줄이는 정도(드롭 타워는 떨어지는 시간이 길다). from = 변하는 동안 빛이 오는 쪽(몬스터 기준 [옆, 높이, 앞])
export const SET = {
  train: { hit: 1.7, tint: 0x6dffa8, from: [-3, 1.2, 1.5] },
  wheel: { hit: 1.6, tint: 0xc4d2ff, from: [2.6, 1.4, 1.6] },
  plunge: { ride: 'wheel', score: 'star_fall', tint: 0xffc9a0, from: [2.2, 2.6, 1.8] }, // 관람차에서 떨어진 스타페이스. 자리와 앞뒤 순서는 plunge.js
  waltz: { ride: 'carousel', score: 'rabbit_shock', len: { stir: 4, dark: 1.2, show: 2.25, gaze: .65 }, tint: 0x8cc4ff, from: [1.6, 3.2, 1.8] }, // 음악에 이끌려 온 래빗. 자리와 앞뒤 순서는 waltz.js
  crush: { ride: 'press', score: 'bear_press', tint: 0xffa860, from: [2.4, 1.2, 2.2] }, // 압착기에 걸린 뭉치. 자리와 앞뒤 순서는 crush.js
  rail: { ride: 'train', score: 'clown_rail', tint: 0x8dffba, from: [2.2, 1.4, 1.8] }, // 유령열차에 들이받혀 무너진 빙글이. 자리와 앞뒤 순서는 rail.js
  pincer: { ride: 'claw', score: 'doll_claw', tint: 0xff9a78, from: [-2.4, 1.3, 2.1] }, // 집게에 해체되어 흩어진 여럿이. 자리와 앞뒤 순서는 pincer.js
  clock: { ride: 'pendulum', score: 'sheep_clock', tint: 0xffc98a, from: [2.6, 1.6, 1.9] }, // 괘종시계의 추에 목이 무너진 목화. 자리와 앞뒤 순서는 clock.js
  carousel: { tint: 0x8cc4ff, from: [1.6, 4.2, 1.4] },
  coaster: { tint: 0xffc27a, from: [3.2, .7, 1.2] },
  tower: { hit: 2.5, pace: .77, tint: 0xff6a5c, from: [0, 5.5, 1.2] },
  cups: { tint: 0xffa6cc, from: [2.4, 1.2, 2.2] },
  cannon: { tint: 0xffd9a0, from: [1.6, 4.4, 2.4] },
  claw: { tint: 0xff9ad8, from: [-1.4, 5, 1.4] },
  press: { tint: 0xffa860, from: [2.8, .5, 1.8] },
  pendulum: { tint: 0xb8d8a8, from: [2.2, 3.2, 1.5] },
};
const LINE = { rabbit: '웃는 얼굴이 굳은 채로 귀만 자라난다.', star: '금이 간 가면 안쪽에 불이 켜졌다.', bear: '솔기가 버티지 못한다. 속에 든 것이 더 크다.', clown: '태엽이 풀리는데 노래는 멈추지 않는다.', sheep: '목이 끝나야 할 자리에서 끝나지 않는다.', doll: '조각마다 다른 쪽으로 움직인다.' };

// ── 놀이기구마다의 연출 ── spot = 굳어 서는 자리, seat = 놀이기구가 실어 나르는 자리, tick = 매 프레임, over = 끝난 뒤 내려오는 방식
const spread = (E, n = 1) => { const b = E.m.body; E.g.rides.dust(b.x, b.y, b.z, n); };
const STAGE = {
  // 승강장 쪽으로 밀려나 굳는다. 등 뒤로 열차가 지나가는 동안 초록 불빛만 남는다
  train: { spot: E => ({ x: -179.1, z: clamp(E.m.body.z, -139, -118) }), begin(E) { E.cry('ring', 0, .6, 1.2); }, tick(E, r, dt) { if (E.step === 'hit' && E.t > .25) E.floor = .05; const h = r.head; if (abs(h.z - E.m.body.z) < 8 && abs(r.v) > 3 && Math.random() < dt * 14) E.g.rides.sparks(-181, E.m.body.y + .3, E.m.body.z + rnd(-3, 3), 4); }, change(E, r) { r.snd('groan', { gain: 1, rate: .55, ref: 20, bus: 'alarm', at: E.m.body }); } },
  // 칸 안에서 변한다. 칸이 흔들리고 등이 깜빡인다. 끝나면 뛰어내린다
  wheel: { begin(E, r) { E.car = E.at.i; r.i = E.car; r.goal = 0; r.hard = 1; r.vs = .9 * (Math.random() < .5 ? -1 : 1); }, seat(E, r) { const c = E.g.view.carAt(E.car), k = r.sway * 1.5, w = E.w; w.tip.set(sin(k / 2), 0, 0, cos(k / 2)); w.lying = abs(k) > .004 ? 1 : 0; return { x: c.x, y: c.y - 3.05 * cos(k), z: c.z - 3.05 * sin(k) }; }, tick(E, r, dt) { r.i = E.car; r.goal = 0; { const c = E.g.view.carAt(E.car), near = E.step !== 'hit' && !(E.step === 'gaze' && E.u > .8); if (near !== !!E.near) { E.near = near; E.g.evolve.blink(() => { if (E.g.evolve.scene === E) { E.van = near ? {} : null; E.yaw0 = E.g.player.yaw; E.g.evolve.tail = null; if (near) this.tick(E, r, 0); } }); } if (E.van) Object.assign(E.van, { x: c.x + 3.9, y: c.y - 1.35, z: c.z + 1.3 }); } if (E.kickNow) r.vs += .5 * (sign(r.vs) || 1); if (abs(r.sway) > .3 && r.sway * r.vs > 0) r.vs *= .5; r.sway = clamp(r.sway, -.36, .36); if (r.light) { r.light.own = 1; r.light.power = E.step === 'dark' ? 0 : E.step === 'show' ? 1.6 : comfort.steady ? 1 : J(E.age, 2.6, 3, 9) > -.2 ? 1.8 : .1; } }, lurch(E, r) { r.snd('squeak', { from: [0, 1], gain: 1, rate: rnd(.4, .7), ref: 40, at: E.m.body, bus: 'alarm' }); r.snd('clang', { cut: 1, gain: .7, rate: .6, ref: 40, at: E.m.body, bus: 'alarm' }); }, over(E, r) { const m = E.m, c = E.g.view.carAt(E.car); r.i = -1; m.body.x = -163.5; m.air = { vx: 5.6, vz: clamp((6 - c.z) * .3, -4, 4), vy: 3.5, soft: 1, pass: c => /^ferris/.test(c.id ?? '') }; E.leapt = 1; } },
  // 떨어진 자리에 쓰러진 채로 시작한다. 몸을 돌려 세우지 않고, 다 일어선 뒤에야 플레이어 쪽을 본다. loose = 움직이면 곧바로 플레이어의 눈으로 돌아온다
  plunge: { loose: 1, begin(E) { Object.assign(E.env, E.at, { score: 'star_fall' }); E.after = '저건 더 이상 탈을 쓴 무언가가 아니다. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.plunge.flicker(E, dt); } },
  // 회전목마 위에 선 채로 감전된다. 번개와 음악, 뒤틀리는 말들은 waltz.js의 storm이 맡는다
  waltz: { loose: 1, quiet: 1, begin(E) { Object.assign(E.env, E.at, { score: 'rabbit_shock' }); E.after = '음악이 멎었다. 래빗이 이쪽을 보고 있다. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.waltz.storm(E, dt); } },
  // 압착기 아래에서 변한다. 판과 두 팔, 조명은 crush.js의 storm이 맡는다. 새 몸으로 앞으로 걸어 나온다
  crush: { loose: 1, begin(E) { Object.assign(E.env, E.at, { score: 'bear_press' }); E.after = '압착기가 부서졌다. 그 안에서 일어선 것은 아까의 뭉치가 아니다. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.crush.storm(E, dt); } },
  // 유령열차에 들이받혀 떨어진 그 자리에서, 무너진 자세 그대로 변한다. 김과 불꽃, 등은 rail.js의 storm이 맡는다
  rail: { loose: 1, begin(E) { Object.assign(E.env, E.at, { score: 'clown_rail' }); E.after = '기적이 울렸다. 열차는 저기 부서져 있는데, 소리는 빙글이의 몸에서 난다. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.rail.storm(E, dt); } },
  // 집게 아래에 흩어진 그대로, 부품이 저희끼리 끌려와 다시 붙는다. 소리와 조명은 pincer.js의 storm과 gear가 맡는다
  pincer: { loose: 1, begin(E) { Object.assign(E.env, E.at, { score: 'doll_claw' }); E.after = '흩어진 것이 저희끼리 다시 붙었다. 떨어진 갈고리까지 다리로 삼아서. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.pincer.storm(E, dt); } },
  // 괘종시계 앞에 목이 쏟아진 그대로 변한다. 소리와 조명, 아직 흔들리는 추는 clock.js의 storm과 gear가 맡는다
  clock: { loose: 1, begin(E) { Object.assign(E.env, E.at, { score: 'sheep_clock' }); E.after = '목을 들지 못한다. 그런데도 머리는 이쪽을 보고 있다. 달아나야 한다.'; E.m.looks = true; }, spot: () => null, tick(E, r, dt) { E.g.clock.storm(E, dt); } },
  // 전기가 온몸을 훑는다. 둘레의 말들이 뒤틀린다
  carousel: { begin(E) { E.shock = 1; }, tick(E, r, dt) { const k = E.step === 'hit' || E.step === 'stir' ? 1 : E.step === 'change' ? 1 - E.u * .6 : 0, w = E.m.actor.wreck, b = E.m.body; w.spark = k * .5 * (comfort.steady ? .55 : J(E.age, 9, 1, 9) > -.3 ? 1 : .2); w.tremor = k * (J(E.age, 5, 2, 9) > -.2 ? .8 : .12); if (Math.random() < dt * 16 * k) E.g.rides.sparks(b.x + rnd(-.4, .4), b.y + rnd(.4, 2), b.z + rnd(-.4, .4), 5); const T = E.step === 'dark' ? 1 - E.u : E.step === 'show' || E.step === 'gaze' ? 0 : min(1, E.age / 3), M = E.g.view.merry; if (M) { M.mounts.forEach((h, i) => { const q = M.at(h), near = clamp(1.6 - hypot(q.x - b.x, q.z - b.z) / 7); h.twist = T * near * .45 * J(E.age, 1.6, i, 3); }); M.pose(); } }, over(E) { const M = E.g.view.merry; if (M) { for (const h of M.mounts) h.twist = 0; M.pose(); } E.m.actor.wreck.spark = E.m.actor.wreck.tremor = 0; }, spot: () => null },
  // 연기와 먼지가 몸을 가린다. 걷히면서 드러난다
  coaster: { spot: E => ({ x: E.m.body.x, z: E.m.body.z + (E.g.player.body.z > E.m.body.z ? 1.7 : -1.7) }), begin(E, r) { spread(E, 2); r.v *= .35; r.brake = 1; E.cry('rumble', 1, .8, 1.3); }, tick(E, r, dt) { if (E.step !== 'show' && E.step !== 'gaze' && (E.puffIn = (E.puffIn ?? 0) - dt) < 0) { E.puffIn = E.step === 'change' ? .3 : .55; const b = E.m.body, a = rnd(0, TAU); E.g.rides.dust(b.x + sin(a) * 1.6, b.y, b.z + cos(a) * 1.6, .7); } if (E.step === 'hit') E.g.quake = max(E.g.quake ?? 0, .5 * (1 - E.u)); }, lurch(E) { E.jolt(.4); E.cry('clang', 2, .4, .8); } },
  // 불이 꺼진 채 바닥까지 떨어진다. 올라왔을 때와 다른 것이 앉아 있다
  tower: { begin(E, r) { E.ang = E.at.a; E.floor = .03; }, seat(E, r) { return { x: r.at.x + sin(E.ang) * 3.2, y: r.at.y + r.h + .27, z: r.at.z + cos(E.ang) * 3.2, yaw: E.ang }; }, tick(E, r) { if (E.step === 'hit') { E.dusk = .06; if (r.h > .1 && E.u > .92) E.t -= .03; } }, over(E, r) { const b = E.m.body, q = E.g.nav.at({ x: r.at.x + sin(E.ang) * 5.4, y: r.at.y, z: r.at.z + cos(E.ang) * 5.4 }, 3); if (q) { E.m.air = { vx: (q.x - b.x) * 1.8, vz: (q.z - b.z) * 1.8, vy: 3, soft: 1 }; E.leapt = 1; } } },
  // 잔들이 저마다 다른 쪽으로 돈다. 회전이 멎는 순간 드러난다
  cups: { begin(E, r) { r.lvl = 0; const b = E.m.body, e = E.g.eye, d = atan2(e.x - r.at.x, e.z - r.at.z) + (b.x * e.z > b.z * e.x ? .8 : -.8); E.ang = atan2(b.x - r.at.x, b.z - r.at.z) - r.a; E.r = hypot(b.x - r.at.x, b.z - r.at.z); E.rim2 = r.floor.r - .95; E.face = d - E.ang; E.spot = { x: r.at.x + sin(d) * E.rim2, y: r.at.y + .06, z: r.at.z + cos(d) * E.rim2 }; },
    seat(E, r) { const a = E.ang + r.a; return { x: r.at.x + sin(a) * E.r, y: r.at.y + .06, z: r.at.z + cos(a) * E.r }; },
    // 처음에는 돌던 대로 돌다가, 몬스터가 보이는 쪽에서 앞뒤로 제멋대로 흔들린다
    tick(E, r, dt) { const calm = E.step === 'dark' || E.step === 'show' || E.step === 'gaze'; r.mad = calm ? max(0, (r.mad ?? 0) - dt * 1.4) : min(1, (r.mad ?? 0) + dt * 1.2); r.lvl = 0; E.r += clamp(E.rim2 - E.r, -dt * 3, dt * 3); const off = wrap(E.face - r.a), want = E.step === 'hit' && E.t < .6 ? 1.3 * sign(r.v || 1) : clamp(off * 2.6, -1.9, 1.9) + (calm ? 0 : J(E.age, 1.1, 3, 3) * (E.step === 'change' ? 1.1 : .7)); r.v += clamp(want - r.v, -dt * 5, dt * 5); if (E.step === 'show' && abs(off) < .02) r.v = 0; }, over(E, r) { r.mad = 0; r.lvl = 0; } },
  // 연기 속의 조명 하나만 남는다
  cannon: { begin(E) { spread(E, 1.6); }, spot: () => null, tick(E, r, dt) { if (E.step === 'hit' || E.step === 'stir') if ((E.puffIn = (E.puffIn ?? 0) - dt) < 0) { E.puffIn = .5; spread(E, .8); } }, change(E) { E.cry('laugh', 1, .5, .4); } },
  // 떨어져 부서진 채 굳는다. 빈 집게가 머리 위에서 흔들린다
  claw: { begin(E) { E.m.air = { vx: 0, vz: 0, vy: 0 }; }, land(E) { E.cry('doll_fall', 1, .6, 1.4); E.jolt(.6); }, tick(E, r) { r.shake = max(r.shake, .1); } },
  // 눌린 자리에서 판을 밀어 올리며 부푼다
  press: { spot: () => null, tick(E, r, dt) { r.slam = 0; r.h += clamp(3.35 - r.h, -dt * 2, dt * .9); r.ph = PI / 2; r.v = 0; if (E.step === 'dark') { const b = E.m.body, e = E.g.eye; if (!E.out) { const L = hypot(e.x - b.x, e.z - b.z) || 1, q = E.g.nav.at({ x: b.x + (e.x - b.x) / L * 2.6, y: b.y, z: b.z + (e.z - b.z) / L * 2.6 }, 1.2); E.out = { a: { x: b.x, z: b.z }, b: q ?? { x: b.x, z: b.z } }; } const k = ease(clamp(E.u * 1.15)); b.x = mix(E.out.a.x, E.out.b.x, k); b.z = mix(E.out.a.z, E.out.b.z, k); b.y = E.g.world.ground(b.x, b.z, b.y + .6)?.y ?? b.y; } if (E.step === 'hit') E.squash = .5 * (1 - E.u * .3); else if (E.step === 'stir') E.squash = .35 * (1 - E.u); else E.squash = 0; }, lurch(E) { E.cry('clang', 2, .5, .8); } },
  // 종이 한 번 울릴 때마다 몸이 한 번 바뀐다
  pendulum: { spot: () => null, begin(E, r) { r.w *= -.2; E.way = r.a >= 0 ? 1 : -1; }, tick(E, r, dt) { r.free = 1; r.w = 0; r.seen?.add(E.m); r.a += clamp(E.way * (E.step === 'hit' ? .5 : 1.05) - r.a, -dt * 1.6, dt * 1.6); }, lurch(E) { E.cry('chime', E.n % 3, .5, .8); } },
};

const F0 = E => E.focus;
export class Evolve {
  constructor(g) { this.g = g; this.scene = null; this.zoom = 0; this.dusk = 1; this.light = null; this.blinks = []; this.log = []; }
  get on() { return !!this.scene; }
  of(m) { return this.scene?.m === m; }
  // 지금 장면을 시작할 수 있는지
  free(m, loose) { const g = this.g; return !this.scene && !!m.actor && !g.scares.scene && !g.frozen && !g.mount && (loose || !g.hidden) && g.player.body.y > m.body.y - 60; }

  // ── 시작 ── mutate.js가 부른다. 기록은 이미 최종 단계로 저장되어 있다. dir = 맞아서 밀려나는 쪽(맵 기준)
  begin(m, { ride, at = {}, kind, dir }) {
    const g = this.g, K = SET[ride] ?? SET.cannon, P = STAGE[ride] ?? {}, a = m.actor, w = a.wreck, r = g.rides?.by[K.ride ?? ride], A = plan(K.score ?? m.id), len = PHASES.map(p => p === 'hit' ? max(A.len.hit, K.hit ?? 0) : K.len?.[p] ?? A.len[p] * (K.pace ?? 1)), c0 = cos(m.yaw), n0 = sin(m.yaw), D = dir ?? [-n0, -c0], L = hypot(...D) || 1;
    const E = this.scene = { g, m, a, w, A, K: { ...K, t: len }, P, ride: r, id: ride, kind, at, step: 'hit', i: 0, t: 0, u: 0, age: 0, T: 0, len: len[0], kickNow: 0, kick: 0, n: 0, floor: 0, dusk: .5, yaw0: g.player.yaw, r0: w.r, root: 0, cw: 0 };
    E.cry = (name, cut, rate, gain = 1, delay = 0) => { const q = m.facePoint(), far = this.far; g.shot(name, { bus: 'alarm', x: q.x, y: q.y, z: q.z, cut, rate: rate * rnd(.97, 1.03), gain: gain * .8, ref: far ? 45 : 11, solid: false, send: .7, delay }); }; E.jolt = k => { g.quake = max(g.quake ?? 0, k); if (k > .8) g.scares.hit(.25 * k); }; E.puff = k => { if (E.car === undefined) g.rides?.dust(m.body.x, m.body.y, m.body.z, k); }; E.say = (when, o) => g.voice?.cry(when, o); E.still = sec => { E.loop?.set(0, .05); g.sound.engine.still(sec, 5); }; E.hush = (sec = .7) => { E.loop?.set(0, .05); g.sound.engine.duck(.004, 200, sec, .6); }; E.lurch = () => { E.kick = E.kickNow = 1; E.n++; P.lurch?.(E, r); };
    m.enter('evolve'); m.air = null; m.act2 = null; m.hurtBy = null; m.dizzy = 0; m.charge = m.stoop = m.cock = m.lash = 0; m.looks = false; m.gaze = null; m.act = 'watch'; m.v = m.spin = 0; m.peer = 0; m.mute = false; for (const s of m.voices) g.sound.engine.set(s.v, 0, .1); m.voices = []; m.hum?.set(0, .2); m.roar?.set(0, .2); g.sound.hunt(0, 0, false, m.id);
    w.limp = w.tremor = w.spark = w.lying = 0; w.flail = 0; w.tip.identity(); w.goal = 4; w.drive = null; a.stop = false; a.stutter = 0; a.slow = 1; E.from = { x: m.body.x, y: m.body.y, z: m.body.z }; const s = P.spot?.(E); if (s) { const q = g.nav.at({ x: s.x, y: m.body.y, z: s.z }, 2); if (q && abs(q.y - m.body.y) < 1.4) E.spot = { x: q.x, y: q.y, z: q.z }; }
    E.env = { dir: [(D[0] * c0 - D[1] * n0) / L, (D[0] * n0 + D[1] * c0) / L], tint: K.tint, root: !P.seat, eye: g.eye }; a.act(E.env); // 하던 동작이 충격으로 끊기고 그대로 이어진다
    // 음악과 주변 소리가 끊긴다
    g.sound.engine.duck(.05, 420, len.reduce((a, b) => a + b) - .4, 3); g.sound.director.hushLeft = max(g.sound.director.hushLeft, 18); g.scares.jobs.length = 0; g.scares.pend = null; g.scares.rest(45); g.events?.rest(30); g.cast?.rest(40); g.stopTape?.(); if (!P.loose) m.scream({ kind }); P.begin?.(E, r); this.far = E.car !== undefined; this.halo ??= new Halo(g.scene);
    E.loop = g.loop(A.voice.loop[0], { bus: 'alarm', solid: false, ref: this.far ? 45 : 9, send: .6, gain: 0 }); this.log.push([+g.time.toFixed(1), m.id, ride]); E.film = E.car === undefined && P !== STAGE.tower && P !== STAGE.cups && comfort.shake > 0 && !g.hidden; if (g.hidden) E.mine = 1; else this.view(E); return E;
  }

  // ── 진행 ── 장면의 시각(E.step, E.u)을 원본의 시각 E.T로 옮긴다. 놀이기구가 충격 구간을 늘려도 몸짓의 순서는 같다
  update(dt) {
    for (const b of [...this.blinks]) if ((b.t -= dt) <= 0) { this.blinks.splice(this.blinks.indexOf(b), 1); b.fn(); } const E = this.scene; if (!E) { if (this.zoom > 0) this.zoom = max(0, this.zoom - dt * 1.1); return; } const g = this.g, { m, a, A, P, ride: r } = E; if (!m.live || m.mode !== 'evolve' || g.events?.ending) return this.stop();
    E.age += dt; E.t += dt; E.u = clamp(E.t / E.len); E.kick *= exp(-dt * 5.5); E.kickNow = 0; this.others(); if (!P.loose) g.slow = max(g.slow ?? 0, .3); const was = E.T; E.T = A.at[E.step] + E.u * A.len[E.step]; for (const [t, f] of A.cues) if (t >= was && t < E.T) f(E);
    const L = E.L = lightAt(A, E.T, comfort.steady || comfort.soft); E.dusk = E.step === 'hit' && (E.floor && E.t < .3 || P === STAGE.tower) ? E.floor || .05 : L.dusk; E.squash = 0; P.tick?.(E, r, dt); this.place(E, dt); Object.assign(E.env, { squash: E.squash, shock: E.shock, eye: E.film && !E.mine && E.face !== undefined && !(E.step === 'gaze' && E.u > .68) ? { x: m.body.x + sin(E.face) * 5, y: m.body.y + 1.6, z: m.body.z + cos(E.face) * 5 } : this.eye() }); a.puppet.T = E.T; this.lamp(E, dt); this.sing(E); if (E.t >= E.len) this.next(E);
  }
  next(E) { E.i++; E.t = 0; E.u = 0; E.step = PHASES[E.i]; if (!E.step) return this.finish(); E.len = E.K.t[E.i]; const { m, g } = E;
    if (E.step === 'stir') g.ui.say?.(LINE[m.id], 4);
    if (E.step === 'change') E.P.change?.(E, E.ride);
    if (E.step === 'dark') { E.loop.set(0, .12); g.sound.engine.duck(.004, 200, E.len + .15, .5); }
    if (E.step === 'show') { g.sound.engine.duck(.1, 700, 2.6, 5); m.looks = true; if (!comfort.gentle && !E.P.quiet) E.cry('slam', 0, .4, 1.5); }
  }

  // 자리: 놀이기구가 실어 나르거나, 밀려나 굳은 자리. 맞은 뒤에는 비틀거리며 플레이어 쪽으로 돌고, 등장할 때는 제 발로 걸어 나온다
  place(E, dt) {
    const m = E.m, b = m.body, q = E.P.seat?.(E, E.ride), late = E.step === 'dark' || E.step === 'show' || E.step === 'gaze', turn = k => { const e = this.eye(); m.yaw += wrap((E.film && !E.mine && E.face !== undefined && !(E.step === 'gaze' && E.u > .68) ? E.face : atan2(e.x - b.x, e.z - b.z)) - m.yaw) * min(1, dt * k); }; m.moved = m.faced = true; if (q) { Object.assign(b, { x: q.x, y: q.y, z: q.z, vy: 0 }); if (q.yaw !== undefined && !late) m.yaw = q.yaw; } else if (m.air) { m.fly(dt); if (!m.air) E.P.land?.(E); } else if (E.spot && E.step === 'hit') { const k = 1 - (1 - min(1, E.t / .45)) ** 3; b.x = mix(E.from.x, E.spot.x, k); b.z = mix(E.from.z, E.spot.z, k); b.y = E.g.world.ground(b.x, b.z, max(E.from.y, E.spot.y) + .5)?.y ?? b.y; }
    if (E.P.loose) { if (E.step === 'show' && E.t > 2.4 || E.step === 'gaze') turn(2.2); } else if (q?.yaw === undefined && (E.step === 'hit' && E.t > .15 || E.step === 'stir')) turn(E.step === 'hit' ? 3.4 : 2); if (late && !E.P.loose) turn(E.step === 'dark' ? 9 : E.step === 'gaze' ? 2.6 : 5);
    if (E.env.root) { const z = rootAt(E.A, E.T), d = z - E.root; E.root = z; if (d > 0) { E.g.world.move(b, sin(m.yaw) * d, cos(m.yaw) * d, dt); } }
  }

  // ── 빛 ── 깜빡임은 1초에 세 번을 넘지 않는다. '조명 깜빡임 줄이기'를 켜면 천천히 어두워지기만 한다. 등장할 때는 등 뒤의 빛이 먼저 윤곽만 드러낸다
  lamp(E, dt) {
    const { g, m, K, L } = E, b = m.body, S = g.scares, z = E.a.R.size ?? 1, hd = m.facePoint(), c = cos(m.yaw), n = sin(m.yaw), at = (x, y, q) => ({ x: b.x + (x * c + q * n) * z, y: b.y + y, z: b.z + (q * c - x * n) * z }); this.dusk = max(0, E.dusk); S.power = E.step === 'hit' ? S.power * max(0, 1 - dt * 6) : 0; const soft = comfort.soft ? .7 : 1, flow = E.A.S.flow, show = E.step === 'show' || E.step === 'gaze' || flow && E.step === 'dark', up = { x: mix(b.x, hd.x, .5), y: b.y + min(E.a.spec.height, 2.2) * .55, z: mix(b.z, hd.z, .5) }; let p = 0, pos;
    if (show) { const e = E.film && !E.mine && E.face !== undefined ? { x: b.x + sin(E.face) * 5, z: b.z + cos(E.face) * 5 } : this.eye(), dx = e.x - b.x, dz = e.z - b.z, D = hypot(dx, dz) || 1, s = E.sideL ??= [1, -1].find(s => clear(g.world, { x: b.x + dx / D * 3.4 + dz / D * 1.9 * s, y: b.y + 1.2, z: b.z + dz / D * 3.4 - dx / D * 1.9 * s }, { x: b.x, y: b.y + 1.4, z: b.z })) ?? 1; pos = { x: b.x + dx / D * 3.4 + dz / D * 1.9 * s, y: b.y + .5 + 1.2 * L.front, z: b.z + dz / D * 3.4 - dx / D * 1.9 * s }; p = 78 * L.front * L.power * soft; } else { pos = at(...K.from); p = 95 * L.power * soft; if (E.step === 'hit') p *= clamp(E.t * 3 - .4); }
    if (flow) { const Q = E.lampAt ??= { ...pos, p }, k = min(1, dt * 2.2); for (const c of ['x', 'y', 'z']) pos[c] = Q[c] += (pos[c] - Q[c]) * k; p = Q.p += (p - Q.p) * min(1, dt * (E.step === 'hit' ? 12 : 5)); } // 빛도 자리를 건너뛰지 않는다
    this.light = { pos, at: up, power: p, color: show ? (m.id === 'star' ? 0xdfe6ff : m.id === 'sheep' ? 0xe8f0dc : 0xffe2c0) : K.tint, angle: .62, far: 22 };
    const q = at(0, show ? 2.9 : 2.6, show ? -1.7 : -2.2); E.rim ??= g.light('evo', { ...q, color: K.tint, power: 0, own: 1 }); Object.assign(E.rim, q, { power: (E.step === 'dark' && !flow ? 0 : show ? .35 + 1.5 * L.back : .35 + E.kick * .6) * soft });
  }
  sing(E) { const [v, r] = loopAt(E.A, E.T), q = E.m.facePoint(); E.loop.at(q.x, q.y, q.z); if (E.step === 'dark') return; E.loop.set(v, .15); if (v) E.loop.speed(r, .06); }
  // 장면이 끝날 때까지 아무도 덤비지 않는다
  others() { const g = this.g; for (const o of g.prowl.all()) if (!this.of(o) && o.d < 60) { o.wait = max(o.wait ?? 0, .25); if (o.skillIn !== undefined) o.skillIn = max(o.skillIn, 1.5); } }

  // ── 카메라 ── 벽에 가려 보이지 않으면 불이 꺼진 틈에 잘 보이는 자리로 옮긴다
  eye() { return this.scene?.van ?? this.g.eye; }
  view(E) {
    const g = this.g, b = E.spot ?? E.m.body, h = E.a.spec.height, e = { ...g.eye }; if (E.car !== undefined) return; if (E.P === STAGE.tower) return this.tall(E, e);
    // 몸통의 여섯 곳(왼쪽, 가운데, 오른쪽 × 위, 아래)이 얼마나 보이는지. 기둥 하나에 가려도 안 된다
    const own = c => c.id === 'train' || c.type === 'cyl' && c.r < .06 || c.type === 'cyl' && hypot(c.x - b.x, c.z - b.z) < c.r, see = q => { const L = hypot(b.x - q.x, b.z - q.z) || 1, sx = (b.z - q.z) / L, sz = -(b.x - q.x) / L; let n = 0; for (const y of [.85, .4]) for (const s of [0, -.55, .55]) if (clear(g.world, q, { x: b.x + sx * s, y: b.y + h * y, z: b.z + sz * s }, { skip: own })) n += s ? 1 : 2; return n / 8; };
    const now = E.rim2 ? 0 : see(e), far = hypot(e.x - b.x, e.z - b.z); if (now >= .95 && far < 13) return; const a0 = atan2(e.x - b.x, e.z - b.z); let best = null, bs = now > .7 && far < 13 ? 1.2 : 1e9;
    for (const r of [4.2, 5, 3.6, 6, 7.5]) for (let i = 0; i < 24; i++) { const a = a0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .26, x = b.x + sin(a) * r, z = b.z + cos(a) * r, y = g.world.ground(x, z, b.y + 1)?.y; if (y === undefined || abs(y - b.y) > 1.6 || g.world.resolve({ x, y: y + .05, z }) || E.rim2 && (hypot(x - E.ride.at.x, z - E.ride.at.z) < E.rim2 + 1.4 || hypot(x - e.x, z - e.z) < 3.4)) continue; const q = { x, y: y + 1.62, z }, v = see(q), s = (1 - v) * 9 + abs(wrap(a - a0)) * .7 + abs(r - 4.2) * .4; if (v > .45 && s < bs) { bs = s; best = q; } }
    if (best) this.blink(() => { if (this.scene === E) { E.van = best; E.cut = 1; E.yaw0 = g.player.yaw; } });
  }
  // 높은 데서 떨어지는 동안 지붕에 가리지 않는 땅 위의 자리
  tall(E, e) {
    const g = this.g, r = E.ride, a0 = atan2(e.x - r.at.x, e.z - r.at.z), up = { x: r.at.x + sin(E.at.a) * 3.2, y: r.at.y + 20, z: r.at.z + cos(E.at.a) * 3.2 }, low = { ...up, y: r.at.y + 1.6 }, own = c => c.id === 'tower' || hypot(c.x - r.at.x, c.z - r.at.z) < 3.5, see = q => clear(g.world, q, up, { skip: own }) && clear(g.world, q, low, { skip: own }); let best = null, bs = 1e9;
    for (const R of [8.5, 9.5, 7.5, 11]) for (let i = 0; i < 20; i++) { const a = E.at.a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * .14, x = r.at.x + sin(a) * R, z = r.at.z + cos(a) * R, y = g.world.ground(x, z, r.at.y + 1)?.y; if (y === undefined || abs(y - r.at.y) > 1.6 || g.world.resolve({ x, y: y + .05, z })) continue; const q = { x, y: y + 1.62, z }, s = abs(wrap(a - E.at.a)) + abs(wrap(a - a0)) * .4 + abs(R - 8.5) * .1; if (s < bs && see(q)) { bs = s; best = q; } }
    if (best) this.blink(() => { if (this.scene === E) { E.van = best; E.yaw0 = g.player.yaw; } });
  }
  // 불이 꺼진 틈에 시점을 옮긴다
  blink(fn) { const S = this.g.scares; this.hide = .3; S.dusk = min(S.dusk, .05); this.blinks.push({ t: .16, fn }); }
  // 카메라는 플레이어의 눈에서 출발해 몬스터를 돌고(원본의 shots), 끝날 때 다시 눈으로 돌아온다. 직접 둘러보거나 움직이면 그 자리에서 놓아준다
  camera(cam, dt = 1 / 60) {
    const E = this.scene, g = this.g, p = g.player; if (!E) { this.halo?.set(cam, p.body, 1, 0, 0); const T = this.tail; if (T) { cam.position.set(T.x, T.y, T.z); cam.rotation.set(T.q, T.a, 0, 'YXZ'); } return; } const f = E.car !== undefined ? { ...E.m.body, y: E.m.body.y + 1.3 } : E.m.facePoint(), b = E.m.body, h = E.a.spec.height * (E.a.R.size ?? 1), to = { x: mix(b.x, f.x, .6), y: mix(b.y + h * .5, f.y, .55), z: mix(b.z, f.z, .6) }, F = E.focus ??= { ...to }, s = min(1, dt * 5); for (const c of ['x', 'y', 'z']) F[c] += (to[c] - F[c]) * (E.P.seat && !E.rim2 ? min(1, dt * 16) : s);
    const c = cam.position, moved = E.last ? hypot(wrap(p.yaw - E.last[0]), p.pitch - E.last[1]) > .004 || hypot(p.vx ?? 0, p.vz ?? 0) > .6 : false; if (moved) { E.own = 1.4; E.mine = 1; } if (E.P.loose && E.mine) { if (E.van && !E.back2) { E.back2 = 1; this.blink(() => { E.van = null; E.film = false; }); } if (!E.van) { E.film = false; E.last = [p.yaw, p.pitch]; E.dist = 99; E.off = 9; return; } } E.own = max(0, (E.own ?? 0) - dt);
    if (E.van && !(E.film && E.cut)) { cam.position.set(E.van.x, E.van.y, E.van.z); const y = atan2(-(F.x - E.van.x), -(F.z - E.van.z)), q = atan2(F.y - E.van.y, hypot(F.x - E.van.x, F.z - E.van.z)); const a = y + clamp(wrap(p.yaw - E.yaw0), -.5, .5); cam.rotation.set(q, a, 0, 'YXZ'); E.last2 = { ...E.van, q, a }; this.back(E, cam, b, h); return; }
    if (E.van) cam.position.set(E.van.x, E.van.y, E.van.z);
    const dy = wrap(atan2(-(F.x - c.x), -(F.z - c.z)) - p.yaw), dp = atan2(F.y - c.y, hypot(F.x - c.x, F.z - c.z)) - p.pitch, pull = (E.step === 'hit' ? 3.2 : E.step === 'show' ? 2.6 : 1.8) * clamp(E.age / .5) * (E.own > 0 ? 0 : 1), k = min(1, dt * pull); if (!E.van) { p.yaw += dy * k; p.pitch = clamp(p.pitch + dp * k, -1.3, 1.3); E.last = [p.yaw, p.pitch]; cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); } else { E.last = [p.yaw, p.pitch]; cam.rotation.set(atan2(F.y - c.y, hypot(F.x - c.x, F.z - c.z)), atan2(-(F.x - c.x), -(F.z - c.z)), 0, 'YXZ'); E.last2 = { x: c.x, y: c.y, z: c.z, q: cam.rotation.x, a: cam.rotation.y }; } E.dist = hypot(F.x - c.x, F.y - c.y, F.z - c.z); E.off = hypot(dy, dp); if (E.film) this.film(E, cam, dt); this.back(E, cam, b, h);
  }
  back(E, cam, b, h) { this.halo.set(cam, b, h, E.L && (E.step === 'show' || E.step === 'gaze') ? E.L.back * (comfort.soft ? .55 : .85) : 0, 0x9fb4d8, E.m.id === 'bear' ? 1.8 : E.m.id === 'sheep' ? 1.3 : 1); }
  // 몬스터를 가운데에 둔 각도, 거리, 높이로 이어서 움직인다. 벽에 막히면 그만큼 다가온다
  film(E, cam, dt) {
    const g = this.g, b = E.m.body, c = cam.position, R = E.a.R, out = E.step === 'gaze' ? on(E.u, .55, .45) : 0, go = E.mine ? 0 : on(E.age, .3, 1.1) * (1 - out); E.cw = E.mine ? max(0, E.cw - dt * 2) : go; if (E.cw < .002) return; if (E.face === undefined) this.aim(E); const face = E.face, dirE = atan2(c.x - b.x, c.z - b.z), rE = hypot(c.x - b.x, c.z - b.z), Q = frameShot(E.a, E.A, E.T, cam.aspect, face, E.sgn), az = atan2(Q.eye.x - R.x, Q.eye.z - R.z), w = ease(E.cw) * (E.wt ?? 1);
    let d = Q.dist;
    if ((E.armIn = (E.armIn ?? 0) - dt) <= 0) { E.armIn = .1; E.armTo = this.reach(b, az, max(.3, Q.eye.y - b.y), d + .6); } E.arm = (E.arm ?? E.armTo) + (E.armTo - (E.arm ?? E.armTo)) * min(1, dt * (E.armTo < E.arm ? 12 : 3)); const fit = d; d = min(d, E.arm); if (d < 1.35) E.wt = max(0, (E.wt ?? 1) - dt * 3); else E.wt = min(1, (E.wt ?? 1) + dt * 1.5); const a = dirE + wrap(az - dirE) * w, r = mix(rE, d, w), y = mix(c.y, Q.eye.y, w), look = { x: mix(F0(E).x, Q.look.x, w), y: mix(F0(E).y, Q.look.y, w), z: mix(F0(E).z, Q.look.z, w) }, px = cam.rotation.x, py = cam.rotation.y; c.set(b.x + sin(a) * r, y, b.z + cos(a) * r);
    const ty = atan2(-(look.x - c.x), -(look.z - c.z)), tx = atan2(look.y - c.y, hypot(look.x - c.x, look.z - c.z)); cam.rotation.set(mix(px, tx, w), py + wrap(ty - py) * w, 0, 'YXZ'); E.fov = clamp(2 * Math.atan(Math.tan(Q.fov * PI / 360) * min(1.7, fit / d)) * 180 / PI, 20, 74);
  }
  // a 쪽으로 D만큼 물러날 수 있는지. 벽이나 기둥 앞에서 멈춘 거리를 돌려준다
  reach(b, a, y, D) { const g = this.g; for (let r = .9; r <= D; r += .3) { const x = b.x + sin(a) * r, z = b.z + cos(a) * r, gy = g.world.ground(x, z, b.y + 1.2)?.y; if (gy === undefined || gy > b.y + y - .1 || g.world.resolve({ x, y: max(gy, b.y) + .05, z }, q => q.r < .08)) return max(.6, r - .45); } return D; }
  // 카메라가 돌 쪽: 플레이어가 선 쪽에서 크게 벗어나지 않으면서 원본의 자리들이 가장 트인 방향을 고른다
  aim(E) { const b = E.m.body, e = this.eye(), f0 = atan2(e.x - b.x, e.z - b.z), h = E.a.spec.height, L = E.A.shots; let best = -1e9; for (const o of [0, .3, -.3, .6, -.6, .9, -.9, 1.25, -1.25, 1.7, -1.7, 2.3, -2.3, 3]) for (const s of [1, -1]) { let v = -abs(o) * .3; for (const q of L) { const D = min(4.6, q[2] * h); v -= (1 - this.reach(b, f0 + o + q[1] * s, max(.3, q[3] * h), D) / D) * (q[2] > 1.2 ? 1.6 : 1); } if (v > best) { best = v; E.face = f0 + o; E.sgn = s; } } }
  // 멀리 있으면 조금씩 당겨 본다. 다른 곳을 보고 있으면 당기지 않는다
  lens(cam, dt = 1 / 60) {
    const E = this.scene, base = cam.userData.fov ?? cam.fov; if (E) { const d = E.van ? hypot(E.van.x - E.m.body.x, E.van.z - E.m.body.z) : E.dist ?? 9, h = E.a.spec.height * (E.a.R.size ?? 1) + .7, full = clamp(2 * Math.atan(h / (E.car !== undefined ? 1.15 : 1.05) / d) * 180 / PI, 5, base); this.full = full; const want = E.film && !E.mine ? 0 : (E.off ?? 0) > .7 && !E.van ? 0 : E.step === 'gaze' ? .75 * (1 - E.u) : E.step === 'hit' ? .45 : .8 + (E.step === 'show' ? .1 : 0); this.zoom += clamp(want - this.zoom, -dt * 1.3, dt * (comfort.shake ? .75 : .4)); }
    const w = E?.film && E.fov ? ease(E.cw) * (E.wt ?? 1) : 0; if (this.zoom > .002 || w) { cam.fov = mix(base * (min(base, this.full ?? base) / base) ** ease(this.zoom), E?.fov ?? base, w) + this.g.scares.zoom; cam.updateProjectionMatrix(); this.zoomed = true; } else if (this.zoomed) { this.zoomed = false; this.zoom = 0; cam.fov = base; cam.updateProjectionMatrix(); }
  }

  // ── 끝 ── 여기서부터 최종 단계로 싸운다. 마지막 자세에서 평소의 움직임으로 이어진다
  clean(E, sec = .6) { const { g, a, w } = E; if (a.puppet) a.rest(sec); w.drive = null; w.glow = 0; w.spark = w.tremor = w.lying = 0; w.tip.identity(); w.r = w.goal = 4; w.shown = -1; w.paint(); E.loop?.set(0, .3); g.after(1, () => g.sound.engine.loops.delete(E.loop)); g.unlight('evo'); this.light = null; g.scares.power = 1; this.scene = null; }
  finish() {
    const E = this.scene, { g, m, P, ride } = E; this.clean(E); if (E.van) { this.tail = E.last2; this.blink(() => { this.tail = null; }); } P.over?.(E, ride); const s = g.mut.rec(m.id); if (s.evo) s.evo.shown = 1; g.mut.tune(m); m.actor.wreck.hot = .5; m.safeUntil = g.time + 1.5; m.wild = 4; m.eyes.reset(); m.sees = false; m.hunts = 0; m.life = 0; m.dizzy = 3; m.looks = true; m.skillIn = rnd(5, 8); const p = ride?.post ?? g.player.body; m.mode = 'probe'; m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 1.6; m.wait = .6;
    g.after(1.2, () => g.say(E.after ?? '한 번에 끝까지 가 버렸다. 이제 저건 다르게 움직인다.', 5)); g.dirty(); g.save?.();
  }
  // 장면이 끊겼다 (사라짐, 결말). 기록은 남는다
  stop() { const E = this.scene; if (!E) return; if (E.car !== undefined && E.ride) E.ride.i = -1; this.clean(E); if (E.ride) E.ride.mad = 0; const M = this.g.view.merry; if (M && E.id === 'carousel') for (const h of M.mounts) h.twist = 0; if (E.m.actor) this.g.mut.tune(E.m); }
}
