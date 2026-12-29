// 몬스터 한 마리의 몸. 행동(mode)과 위치를 받아 몸짓을 만들고, 발이 닿거나 관절이 꺾이는 순간을 알린다
// mode: idle 진열 인형처럼 / watch 알아봄 / spot 발견(각 파일의 spot이 watch 위에 덧붙는다) / walk 걸음 / chase 추격 / leave 퇴장 / grab 붙잡음. 몸짓 자체는 rabbit.js 등 각 파일의 pose
import { lay, strewn } from './pieces.js';
import * as THREE from 'three';
import { Rig, Feet, Spring, clamp, mix, rnd, wrap, vec, drift, ease } from './rig.js';
import { makeBody } from './model.js';
import { Wreck } from './wreck.js';
import { perform, plan, release } from './morphosis.js';
const { hypot, atan2, min, max, exp, abs, sin, cos, floor, sign } = Math;
// 눈을 뗀 사이에 바뀌는 자세: 몸 낮추기, 앞뒤 기울기, 좌우 기울기, 상체 비틀기, 고개 꺾기 (저마다의 body.stance배)
const STANCE = [{ y: 0, x: 0, z: 0, t: 0, c: 0 }, { y: .9, x: .45, z: 0, t: .15, c: .3 }, { y: .1, x: -.14, z: .12, t: -.2, c: 1 }, { y: .25, x: .1, z: -.1, t: .75, c: -.4 }, { y: .5, x: .3, z: .08, t: -.5, c: -1.1 }], WALK = { w: { chase: 0 } }, RUN = { w: { chase: 1 } };
// 관성과 버릇의 크기. 각 파일의 body가 덮어쓴다
//   lean = 빨라지고 느려질 때 앞뒤로 쏠림   bank = 방향을 틀 때 안쪽으로 기움   twist = 상체가 하체보다 늦게 돎   wobble = 흔들림이 잦아드는 정도(작을수록 오래)   stoop = [숙일 때 낮아지는 높이, 각도]
//   tilt = 바라보는 동안 서서히 기우는 고개(라디안)   live = 가만히 있을 때의 잔움직임   jab = 가까워졌을 때 몸을 내미는 정도   head, neck, fingers = 뼈 이름
const BODY = { lean: .035, bank: .035, twist: .16, wobble: 5, stiff: 42, stoop: [.24, .5], tilt: .8, live: 1, jab: 1, stance: 1, head: 'head', neck: null, lag: .1, chest: 'chest', fingers: ['fingL', 'fingR'] };

// 최종 변이에서 실제로 커지는 몸 (배율 - 1)
const GROWN = { bear: .3, rabbit: .2, star: .17, sheep: .07 };
const UP = new THREE.Vector3(0, 1, 0), UP2 = new THREE.Vector3();

export class Actor {
  static fur = true; // 기기가 느리면 main.js가 끈다
  constructor(model, spec, uniforms, { shells, ground, on } = {}) {
    this.spec = spec; this.body = makeBody(model, uniforms, spec, { shells }); this.root = this.body.root; this.rig = new Rig(this.body); this.on = on ?? (() => {}); this.ground = ground ?? (() => 0); this.t = rnd(0, 50); this.w = { watch: 0, walk: 0, chase: 0, leave: 0, grab: 0, spot: 0 }; this.s = {}; this.springs = {}; this.hold = 0; this.R = { x: 0, y: 0, z: 0, yaw: 0, ground: this.ground }; this.v = { x: 0, z: 0 }; this.speed = 0; this.look = { yaw: 0, pitch: 0 }; this.tick = {}; this.mode = 'idle'; this.since = 0; this.dt = 0; this.B = { ...BODY, ...spec.body }; this.a = { f: 0, s: 0 }; this.turn = this.dyaw = this.creep = 0; this.st = { ...STANCE[0] }; this.twitch = 0; this.nod = 0;
    this.feet = new Feet(spec.feet, (i, f, sp) => this.on('step', { i, x: f.w.x, y: f.w.y, z: f.w.z, speed: sp, hand: !!f.hand })); this.wreck = new Wreck(this); this.spec.init?.(this);
  }
  place(x, y, z, yaw) { this.flowed = null; Object.assign(this.R, { x, y, z, yaw }); this.last = { x, z }; this.v.x = this.v.z = 0; this.speed = this.turn = this.creep = this.a.f = this.a.s = 0; this.lastYaw = yaw; this.headYaw = yaw; this.st = { ...STANCE[0] }; for (const k in this.w) this.w[k] = 0; for (const s of Object.values(this.springs)) s.x = s.v = 0; this.feet.reset(this.R); this.rig.forget(); const q = this.wreck; q.limp = q.tremor = q.lying = q.spark = 0; q.tidy(); q.tip.identity(); this.spec.init?.(this); this.hold = 0; this.set('idle'); }
  set(mode) { if (mode === this.mode) return; this.was = this.mode; this.mode = mode; this.since = 0; this.spec.enter?.(this, mode); }
  // 털. 변이하며 겉이 벗겨지는 동안에는 두 몸의 털이 함께 보인다
  fuzz(on) { const b = this.body, k = this.wreck.bare ?? [0, 0]; if (b.coat) b.coat.visible = on && k[0] < 1; if (b.wool) b.wool.visible = on && k[1] > 0; }
  // 보이지 않는 사이에 자세를 바꾼다
  settle(n) { this.st = { ...STANCE[n % STANCE.length] }; this.nod++; }
  spring(n, goal, k, d) { return (this.springs[n] ??= new Spring(k, d)).to(goal, this.dt); }
  // 불규칙한 간격으로 값이 툭툭 바뀐다: 고개를 갑자기 돌리는 동작에 쓴다
  jerk(n, every, pick, fast = 14) { const j = (this.tick[n] ??= { left: rnd(...every), x: pick(), g: 0 }); if ((j.left -= this.dt) <= 0) { j.left = rnd(...every); j.g = pick(); this.on('jerk', { n }); } j.x += (j.g - j.x) * (1 - exp(-this.dt * fast)); return j.x; }

  // p = { x, y, z, yaw }, target = 바라볼 곳(플레이어의 눈) 또는 null, tight = 좁은 통로 정도, d = 플레이어와의 거리
  update(dt, p, { target = null, tight = 0, d = 20, rain = 1, seen = false, light = 0, stoop = 0, cock = 0, stare = 0, charge = 0, lash = 0, peer = 0 } = {}) {
    if (this.puppet) return this.play(dt, p); if (this.glue) { this.last = { x: p.x, z: p.z }; this.R.y = p.y; } dt = min(dt, .06); if (this.wreck.tal) this.wreck.tal.acc += dt; if (this.drag) { this.drag.acc = (this.drag.acc ?? 0) + dt; this.drag.dt = dt; } this.dt = dt; this.t += dt * (this.slow ?? 1); this.since += dt; const R = this.R, r = 1 - exp(-dt * 9), l = this.last ?? (this.last = { x: p.x, z: p.z }), W = this.w, ox = this.v.x, oz = this.v.z; this.v.x += ((p.x - l.x) / max(dt, .001) - this.v.x) * r; this.v.z += ((p.z - l.z) / max(dt, .001) - this.v.z) * r; l.x = p.x; l.z = p.z; this.speed = hypot(this.v.x, this.v.z);
    { const q = 1 - exp(-dt * 12), n = sin(p.yaw), c = cos(p.yaw), ax = (this.v.x - ox) / max(dt, .001), az = (this.v.z - oz) / max(dt, .001); this.a.f += (clamp(ax * n + az * c, -14, 14) - this.a.f) * q; this.a.s += (clamp(ax * c - az * n, -14, 14) - this.a.s) * q; this.dyaw = wrap(p.yaw - (this.lastYaw ?? p.yaw)); this.lastYaw = p.yaw; this.turn += (clamp(this.dyaw / max(dt, .001), -8, 8) - this.turn) * q; this.fwd = this.v.x * n + this.v.z * c; }
    this.creep = stare ? min(1, this.creep + dt * .22) : max(0, this.creep - dt * 2.5); if (this.speed > .25 || this.mode === 'chase' || this.mode === 'leave' || this.mode === 'grab') for (const k in this.st) this.st[k] *= exp(-dt * 3);
    if (this.since < .02 || dt > 0) for (const k in W) { const g = k === 'walk' ? clamp(this.speed / 1.2) : k === 'chase' && this.mode !== 'chase' ? (this.runK ?? 0) * clamp(this.speed / .8) : this.mode === k || (k === 'watch' && this.mode === 'spot') ? 1 : 0, sp = this.wreck.limp > .5 ? 6 : k === 'spot' ? this.mode === 'spot' ? 9 : 3 : this.spec.blend?.[k] ?? 3; W[k] = clamp(W[k] + Math.sign(g - W[k]) * min(abs(g - W[k]), dt * sp)); }
    R.size = this.grown(this.wreck.r); this.root.scale.setScalar(R.size); R.x = p.x; R.z = p.z; R.y += (p.y - R.y) * min(1, dt * 14); if (abs(p.y - R.y) > 1.2) R.y = p.y; R.yaw = p.yaw; this.s = { target, d, seen, light, stoop, cock, stare, charge, lash, peer }; this.s.tight = this.tight = (this.tight ?? 0) + (tight - (this.tight ?? 0)) * min(1, dt * 3); R.wide = mix(1, .62, this.tight); this.gait = this.stride(); this.wreck.tick(dt); if (this.wreck.limp > .25 || this.glue) { this.feet.reset(R); for (const f of this.feet.f) f.w.y = max(R.y, min(f.w.y, R.y + .3)); } else this.feet.update(dt, R, this.v, this.gait);
    this.body.skin.u.uTime.value = this.t; this.body.skin.u.uRain.value += (rain - this.body.skin.u.uRain.value) * min(1, dt * .3); this.fuzz(Actor.fur && !this.thin && d < 11);
    // 끊어 움직이기: 정한 간격마다만 자세를 바꾼다. 새 몸을 따로 가진 래빗과 스타페이스는 관절의 움직임만으로 기괴함을 내므로 끊지 않는다
    if (this.stop) return; const q = this.wreck.r, f = this.stutter || (this.spec.frames?.(this) ?? 0) || (q > 2.5 && !this.body.worn && this.wreck.limp < .1 && sin(this.t * 1.3) + sin(this.t * 2.9) > (q > 3.5 ? .1 : .8) ? 13 : 0); if (this.wreck.strips.length) this.wreck.late(dt); this.hold -= dt; if (f && this.hold > 0 && !this.scene) return void this.wreck.hang?.update(dt); this.hold = f ? rnd(.7, 1.3) / f : 0; this.pose(); this.wreck.hang?.update(dt);
  }
  grown(r) { const k = GROWN[this.spec.name], X = this.wreck.EX, v = X?.grow ? 1 + X.grow * ease(clamp(this.wreck.volt)) : 1; return k ? (1 + k * ease(clamp(r - 3))) * v : v; }
  // ── 진화 장면 ── puppet = { T, env }가 있는 동안은 morphosis.js가 시각 T의 자세를 정한다. dt는 매달린 것이 흔들리는 데만 쓴다
  play(dt, p) {
    const R = this.R, q = this.puppet; Object.assign(R, { x: p.x, y: p.y, z: p.z, yaw: p.yaw }); this.last = { x: p.x, z: p.z }; this.lastYaw = p.yaw; this.since += dt; this.body.skin.u.uTime.value = q.T; this.fuzz(Actor.fur && !this.thin); perform(this, q.T, q.env, dt); this.suppleAct(q, dt); this.finish(dt); if (this.wreck.tal) { this.wreck.tal.acc += max(0, dt); this.limbs4(); } if (this.wreck.strips.length && dt >= 0) this.wreck.late(dt); this.wreck.hang?.update(max(0, dt)); this.root.updateMatrixWorld();
  }
  // 관절이 한 프레임에 튀지 않게 잇는다. 뼈마다 바로 앞 자세에서 이어서 돌고, 도는 빠르기에 한계(top, 초당 라디안)가 있다. soft = 따라붙는 빠르기
  supple(dt, soft, top) {
    const g = this.rig, S = this.flowed; if (!S || dt <= 0) { this.flowed = g.list.map(b => ({ q: b.q.clone(), a: b.add.clone(), k: b.k })); return; }
    const w = 1 - exp(-dt * soft); g.list.forEach((b, i) => { const s = S[i], d = s.q.angleTo(b.q), k = d > 1e-4 ? min(w, top * dt / d) : 1; s.q.slerp(b.q, k); s.a.lerp(b.add, w); s.k = mix(s.k, b.k, w); b.q.copy(s.q); b.add.copy(s.a); b.k = s.k; }); g.fk();
  }
  // 변이 장면. 시각을 건너뛰면(관찰 화면) 새로 시작한다
  suppleAct(q, dt) { const P = plan(q.env.score ?? this.spec.name), was = this.flowT; this.flowT = q.T; if (!P.S.flow || dt <= 0 || was === undefined || q.T < was - 1e-4 || q.T - was > .25) this.flowed = null; if (P.S.flow) this.supple(dt, mix(48, 19, clamp(q.T / P.len.hit)), 11); }
  // 지금 자세를 기억했다가 sec초 동안 다음 자세로 잇는다. 모델이 갑자기 다른 자세로 튀지 않게 한다
  blend(sec) { this.fade = { len: sec, left: sec, S: this.rig.list.map(b => ({ q: b.q.clone(), a: b.add.clone(), k: b.k })), y: this.root.position.y }; }
  finish(dt) { const g = this.rig, F = this.fade; if (F) { F.left -= dt; const w = ease(clamp(F.left / F.len)); if (w <= 0) this.fade = null; else { g.list.forEach((b, i) => { const s = F.S[i]; b.q.slerp(s.q, w); b.add.lerp(s.a, w); b.k = mix(b.k, s.k, w); }); g.fk(); } } g.commit(); this.seat(); }
  act(env) { this.flowed = null; this.blend(.16); this.sway?.reset(); this.puppet = { T: 0, env: env ?? {} }; }
  rest(sec = .6) { this.blend(sec); this.puppet = null; release(this); this.last = null; this.hold = 0; }
  // 걷기와 달리기의 걸음을 이어서 섞는다. 빠를수록 보폭이 길어진다
  stride() {
    const kind = (this.iron ? 2 : 0) + ((this.wreck.sprout ?? 0) > .6 ? 1 : 0); if (this.ironed !== kind) { this.ironed = kind; this.A = this.Z = null; } const A = this.A ??= this.spec.gait(WALK, this), B = this.Z ??= this.spec.gait(RUN, this), k = ease(this.w.chase), F = this.spec.feet, m = (n, d) => mix(A[n] ?? d, B[n] ?? d, k), g = this.gait ?? {}; g.len = m('len') * mix(mix(.62, 1.12, clamp(this.speed / 2.2)), mix(.7, 1.12, clamp(this.speed / 6)), k) * (this.spec.uneven?.(this) ?? 1); g.swing = m('swing'); g.lift = m('lift') * (this.speed < .6 ? .7 : 1); g.snap = m('snap', 1); g.jit = m('jit', 0); { const w = this.wreck, c = w.r > .01 ? w.w.gait(w.r) : null; g.drag = c?.drag; this.limpK = c?.limp ?? 0; this.runK = c?.run ?? 0; if (c) { g.len *= c.len ?? 1; g.jit += c.jit ?? 0; g.swing = clamp(g.swing + (c.swing ?? 0), .15, .75); } }
    g.off = F.map((f, i) => mix(A.off?.[i] ?? f.off, B.off?.[i] ?? f.off, k)); g.dz = F.map((f, i) => mix(A.dz?.[i] ?? 0, B.dz?.[i] ?? 0, k)); return g;
  }
  // 몸 전체에 걸리는 관성: 출발하고 멈추고 틀 때 상체와 목이 늦게 따라오고, 멈춘 뒤에도 조금 흔들린다. 몸짓(spec.pose)보다 먼저 깔아 두면 발은 땅에 붙은 채 남는다
  heave(g) {
    const B = this.B, S = this.s, W = this.w, t = this.t, k = (1 - W.grab) * (1 - W.leave * .8), P = this.st, calm = (1 - clamp(this.speed / 1.2)) * B.live, soft = 1 - .45 * W.chase; const lean = this.spring('lean', clamp(this.a.f * B.lean, -.3, .3) * soft, B.stiff, B.wobble) * k, bank = this.spring('bank', clamp(-this.turn * this.speed * B.bank - this.a.s * .004, -.28, .28), B.stiff, B.wobble) * k, twist = this.spring('twist', clamp(-this.turn * B.twist, -.55, .55), B.stiff * .7, B.wobble * .8) * k;
    const low = this.spring('stoop', clamp(S.stoop + P.y * B.stance, 0, 1.2) * (1 - W.chase), 16, 6.5) * k, jab = B.jab * (S.lash > 0 ? sin(min(1, (1 - S.lash) * 2.4) * Math.PI) : 0) * k, see = S.target ? clamp(this.aim(this.rig.b[B.head].P, 2.4).yaw, -1.6, 1.6) * .22 * (1 - W.chase) * k * B.stance : 0, ch = this.spring('charge', S.charge, 30, 9) * k;
    g.move('hips', drift(t * .23, 3) * .03 * calm, -low * B.stoop[0] - abs(lean) * .12 - ch * .1 + sin(t * 1.1) * .004 * calm, drift(t * .19, 8) * .02 * calm); g.rot('hips', lean * .55 + low * B.stoop[1] * .4 + P.x * .4 * B.stance * k + ch * .16, 0, bank * .6 + P.z * B.stance * k + drift(t * .23, 3) * .02 * calm);
    g.rot(B.chest, lean * .6 + low * B.stoop[1] * .6 + P.x * .6 * B.stance * k + jab * .32 + sin(t * 1.25) * .012 * calm, twist + see + P.t * B.stance * k, bank * .5 + drift(t * .8, 6) * .014 * calm); if (B.neck) g.rot(B.neck, -lean * .5 + jab * .2, this.spring('nk', clamp(-this.turn * B.lag, -.5, .5), 20, 2.8) * k, this.spring('nr', clamp(-this.a.s * .012 - bank, -.25, .25), 18, 2.6) * k); this.jab = jab;
  }
  // 고개 기울기와 손가락. 머리의 방향이 정해진 뒤에 덧붙인다
  tail(g) {
    const B = this.B, S = this.s, W = this.w, t = this.t, k = (1 - W.grab) * (1 - W.leave) * (1 - W.spot), roll = this.spring('cock', (S.cock * .5 + this.st.c * B.stance * .55) * (1 - W.chase * .6), 26, 6) + ease(this.creep) * B.tilt * (this.nod % 2 ? -1 : 1); g.rot(B.head, this.jab * -.12, 0, (roll + sin(t * 51) * .05 * this.jab) * k); if (this.jab > .01) g.move(B.head, 0, 0, .06 * this.jab);
    const tw = this.jerk('fg', [1.2, 5], () => rnd(-1, 1), 18); B.fingers.forEach((n, i) => { if (g.b[n]) g.rot(n, (drift(t * 1.9, i * 4 + 2) * .14 + (i ? tw : -tw) * .1) * B.live * k); }); g.fk();
    const h = vec(0, 0, 1).applyQuaternion(g.b[B.head].Q); if (hypot(h.x, h.z) > .35) this.headYaw = wrap(atan2(h.x, h.z) + this.R.yaw - (this.whirl ?? 0)); // 실제로 얼굴이 향한 쪽. 두뇌의 시야가 이것을 쓴다
  }
  pose() { const g = this.rig, R = this.R; g.ease = 1 - exp(-this.dt * 9); g.begin(); if (!this.scene) { this.heave(g); this.wreck.pre(g); } this.spec.pose(this, g, this.w); if (!this.scene) { this.tail(g); this.wreck.post(g); } if (this.w.spot > .001) { if (this.mode === 'spot') this.jolt = this.since; this.spec.spot?.(this, g, ease(this.w.spot), this.jolt ?? 0); g.fk(); } if (this.scene) { this.scene(this, g); g.fk(); } if (this.debut && !this.scene) this.debut.apply(this, g); if (this.smear > 0 && !this.scene) { strewn(this, .6); const k = 1 - this.smear; for (const n in this.parts) this.parts[n].k = k; this.slid = 1; } else if (this.slid) { this.slid = 0; this.parts = null; } if (this.parts || this.body.skin.u.uRip.value) this.body.skin.u.uRip.value = this.parts ? 3.4 * (this.R.size ?? 1) ** 2 : 0; if (this.parts || this.strain) lay(this, g); if (this.body.worn && this.wreck.r > 1.2 && !this.scene && !this.debut && this.w.grab < .01) this.supple(this.dt, 60, 13); else this.flowed = null; this.finish(this.dt); this.limbs4(); }
  // 등에서 땅을 짚는 네 갈고리 (talons.js). 몸의 자세가 정해진 뒤에 맞춘다
  limbs4() { const W = this.wreck, T = W.tal; if (!T) return; if (this.scene || !W.scrap && W.volt < .05 && !T.L.some(l => l.stick)) return T.hide(); this.root.updateMatrixWorld(); T.step(W.volt >= .05 ? 1 : 0); }
  // 쓰러지거나 날아갈 때는 몸 가운데를 축으로 통째로 기운다. 누우면 등이 바닥에 닿는 높이가 된다
  // pin = { p, q }: 몸을 통째로 붙드는 자리와 방향. 대포 속과 공중에서 쓴다 (play/launch.js). 원점은 발밑
  seat() { const R = this.R, q = this.wreck, r = this.root; if (this.pin) { r.position.copy(this.pin.p); r.quaternion.copy(this.pin.q); return; } r.quaternion.setFromAxisAngle(UP, R.yaw); if (q.lying < .001) return r.position.set(R.x, R.y, R.z); const z = R.size ?? 1, m = this.spec.height * .5 * z, T = UP2.set(0, 1, 0).applyQuaternion(q.tip), hx = T.x * m * (q.heel ?? 0), hz = T.z * m * (q.heel ?? 0), up = T.y, c = mix((this.spec.thick ?? .34) * z, m, abs(up)) + (q.air ?? 0); r.quaternion.premultiply(q.tip); UP2.set(0, m, 0).applyQuaternion(r.quaternion); r.position.set(R.x + hx - UP2.x, R.y + c - UP2.y, R.z + hz - UP2.z); if (q.heel && q.flat > .01) { let low = 9; for (const b of this.rig.list) low = min(low, UP2.copy(b.P).multiplyScalar(z).applyQuaternion(r.quaternion).y + (/^(arm|fore|hand|fing|neck|head)/.test(b.name) ? .3 : 0)); r.position.y += (R.y + .1 * z - low - r.position.y) * min(1, q.flat * 4); } } // 쓰러진 채 몸을 비틀어도 가장 낮은 뼈가 바닥에 닿는다
  // 머리(b 위치)에서 target을 보는 각도, 몬스터 기준. 목표가 없으면 앞
  aim(P, limit = 1.2) { const q = this.s.target; if (!q) return { yaw: 0, pitch: 0, raw: 0 }; const R = this.R, K = R.size ?? 1, dx = (q.x - R.x) / K, dz = (q.z - R.z) / K, c = cos(R.yaw), n = sin(R.yaw), x = dx * c - dz * n - P.x, z = dx * n + dz * c - P.z, y = (q.y - R.y) / K - P.y, raw = atan2(x, z); let yaw = raw; if (abs(yaw) > 2.2 && this.side && sign(yaw) !== this.side) yaw = this.side * 3.1; else this.side = sign(yaw); return { yaw: clamp(yaw, -limit, limit), pitch: clamp(atan2(-y, hypot(x, z)), -1, 1.1), raw }; }
  at(name, x = 0, y = 0, z = 0) { const v = vec(x, y, z).applyQuaternion(this.rig.b[name].Q).add(this.rig.b[name].P); return this.world(v); }
  // 맵의 자리를 몬스터 기준으로
  local(p) { const R = this.R, K = R.size ?? 1, dx = (p.x - R.x) / K, dz = (p.z - R.z) / K, c = cos(R.yaw), n = sin(R.yaw); return vec(dx * c - dz * n, (p.y - R.y) / K, dx * n + dz * c); }
  world(v) { const R = this.R; if (this.wreck.lying > .001 || this.pin) { const q = UP2.copy(v).multiplyScalar(R.size ?? 1).applyQuaternion(this.root.quaternion).add(this.root.position); return { x: q.x, y: q.y, z: q.z }; } const K = R.size ?? 1, c = cos(R.yaw), n = sin(R.yaw); return { x: R.x + (v.x * c + v.z * n) * K, y: R.y + v.y * K, z: R.z + (v.z * c - v.x * n) * K }; }
}
