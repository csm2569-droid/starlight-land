// 빙글이의 첫 등장: 서커스장의 인간 대포(rides.js의 Cannon)에서 일어나는 사건. 대포 발견 → 공연 시작 → 모습을 드러냄 → 탑승 → 발사 준비 → 발사 → 비행 → 착지 → 첫 추격 → 완료
//   빙글이는 제 발로 발판을 올라가 포신에 들어간다. 포신이 실제로 착지점을 겨누고, 나온 속도 그대로 포물선을 그리며 날아 플레이어 앞에 내린다. 어느 순간에도 자리를 건너뛰지 않는다
//   첫 추격의 빙글이는 멀쩡한 몸이다. 무대 조명이 바닥을 훑고, 빛에 들면 빙글이가 돌아본다. 놓치면 다시 대포로 달려가 마지막으로 본 곳 가까이로 날아온다(앙코르)
//   추격이 끝나도 사라지지 않는다. 그 뒤로는 cast.js와 realm.js가 공원에 내보내고, 후반의 유령열차 사건(rail.js)에 다시 나온다
// 저장은 g.state.launch. 공통 뼈대는 affair.js, 무대의 물건은 launchkit.js, 몸짓은 monsters/clown.js의 stunt
import * as THREE from 'three';
import { Affair, IDLE, clampTo as clamp, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { Beam, Cape, STEP, drum, poster, sign, steps, waiting } from './launchkit.js';
import { Kit } from './objects.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, PI } = Math, TAU = PI * 2, V = () => new THREE.Vector3(), X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Q = () => new THREE.Quaternion(), one = (t, a, b) => ease(clamp((t - a) / (b - a), 0, 1));
export const STATES = ['UNSEEN', 'CANNON_FOUND', 'SHOW_STARTED', 'REVEALED', 'BOARDING', 'LOADED', 'FIRED', 'IN_FLIGHT', 'LANDED', 'FIRST_CHASE', 'FIRST_CHASE_DONE'];
const [UNSEEN, FOUND, SHOW, REVEAL, BOARD, LOADED, FIRED, FLIGHT, LANDED, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = Object.fromEntries([SHOW, REVEAL, BOARD, LOADED, FIRED, FLIGHT, LANDED, CHASE].map(i => [i, [FOUND]]));
export const LAUNCH = {
  near: 32, show: 21,      // 대포를 알아보는 거리, 공연이 시작되는 거리(m)
  look: 6,                 // 시작하기 전에 둘러보는 최소 시간(초)
  count: 7.2, quick: 3.2,  // 포신에 들어간 뒤 발사까지: 첫 발사, 앙코르(초)
  gravity: 9, ahead: 5.4,  // 나는 동안의 중력(m/s²), 플레이어 앞 몇 m에 내리는지
  encores: 2, tire: 130,   // 다시 날아오는 횟수, 추격이 이어지는 최대 시간(초)
};
export const STEPS = [['found', '대포 발견', FOUND], ['show', '공연 시작', SHOW], ['reveal', '모습', REVEAL], ['board', '탑승', BOARD], ['load', '발사 준비', LOADED], ['fire', '발사와 비행', FIRED], ['land', '착지', LANDED], ['chase', '첫 추격', CHASE]];
const O = { x: 191, y: 4.12, z: 24 }, C = { x: 178, y: 4.12, z: 20 }, AIM = -PI / 2, FOOT = { x: 185.35, y: 4.12, z: 24 }, TOP = { x: 187.75, y: 4.12 + STEP.h, z: 24 }, POST = [[193.4, 20.8], [193.6, 27.6], [189.6, 18.6], [190.2, 30.2]], inTent = b => hypot(b.x - C.x, b.z - C.z) < 33 && abs(b.y - C.y) < 4;

export class Launch extends Affair {
  constructor(g) {
    super(g, { key: 'launch', who: 'clown', states: STATES, back: BACK, steps: STEPS, label: '빙글이 첫 등장' }); this.dim = g.air.dimmer(e => hypot(e.x - C.x, e.z - C.z) < 34); this.glow = 1; this.elev = 0; this.aim = AIM; this.ph = ''; this.did = new Set(); this.pin = { p: V(), q: Q() }; this.a1 = V(); this.a2 = V(); this.build(); this.bar(); this.resume();
  }
  get gun() { return this.g.rides.by.cannon; }
  get busy() { return this.i >= SHOW && this.i < DONE; } get on() { return this.busy; }
  // 후반까지 가 버린 이야기에서는 첫 등장을 새로 시작하지 않는다
  get late() { const g = this.g; return !!g.story && (g.has('key_star') || !!g.state.got?.includes('key_star') || g.flag('below') || g.flag('plaza')); }
  // 첫 등장이 끝나기 전까지 빙글이는 다른 곳에 나오지 않는다 (cast.js, realm.js)
  get holds() { return !!this.g.story && !this.over && !this.late; }
  // 인형의 집에서 공장 열쇠를 얻은 뒤, 회전목마 쪽으로 돌아가는 길
  get live() { const g = this.g; return !g.story || !this.late && (g.has('key_factory') || !!g.state.got?.includes('key_factory')); }
  resume() { const g = this.g, i = this.s.i; if (!g.story) return; if (this.fresh && (g.flag('powered') || this.late || (g.state.cast?.met?.clown ?? 0) > 0)) { this.i = DONE; this.keep(); return; } this.i = i === DONE ? DONE : i ? FOUND : UNSEEN; this.quick = i >= REVEAL; } // 이미 본 뒤였으면 앞부분은 짧게 지나간다
  skip() { if (this.over || this.demo || !this.g.story || this.busy) return; this.i = DONE; this.keep(); }

  // ── 물건 ──
  build() {
    const g = this.g, K = (id, x, z, yaw) => new Kit(g, { id: 'ln_' + id, at: [x, z], yaw, type: 'ride' }); steps(K('steps', TOP.x + .25, O.z, -PI / 2)); this.sign = sign(K('sign', 193.2, 24.4, -PI / 2)); this.drum = drum(K('drum', 189.8, 15.6, -1.2)); waiting(K('wait', 161, 31.5, 2.2));
    [[166.5, 14.6, 1.2], [168.5, 33.6, 2.6], [147, 13.2, -PI / 2], [146.6, 27.4, -PI / 2]].forEach(([x, z, r], i) => { const k = K('poster' + i, x, z, r); poster(k, i); k.spot('ln_poster' + i, [0, 1, .1], .6, { name: '오래된 공연 포스터', verb: '읽기', on: () => !this.demo, act: () => g.say(['“하늘을 나는 빙글이.” 하루 세 번 쏜다고 적혀 있다. 그림 속 얼굴은 어느 쪽에서 봐도 이쪽을 본다.', '“빙글이는 겁이 없어요. 빙글이는 아프지 않아요.” 뒷면에 누군가 연필로 적었다. “그래서 계속 쏘았다.”', '1997년 10월 25일 저녁 9시, 마지막 공연. “착지점은 매번 바뀝니다. 관객석도 예외가 아닙니다.”', '“빙글이를 찾습니다. 공연 도중 대포에 들어간 뒤 돌아오지 않았습니다.” 발견하면 가까이 가지 말라고 적혀 있다.'][i], 6) }); });
    this.beams = [[183.4, 5.6], [184.6, 34.6], [163.6, 29.6]].map(([x, z], i) => new Beam(g, x, C.y, z, { color: [0xfff0d0, 0xffe0b0, 0xffd0d8][i] })); this.cape = new Cape(g); this.hum = g.loop('show_tune', { bus: 'tune', solid: false, ref: 9, send: .5, gain: 0, whole: true, vary: 0 }).at(O.x, O.y + 3.5, O.z); g.nav.clear();
  }
  at(h = 1.3) { return { x: O.x, y: O.y + h, z: O.z }; }
  snd(name, o = {}) { const p = o.at ?? this.at(); return this.g.shot(name, { bus: 'machine', x: p.x, y: p.y, z: p.z, gain: .8, ref: 10, solid: false, send: .6, ...o, at: undefined }); }
  once(k, at, fn) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); fn(); } }
  // 포신 안의 축: z = 포신을 따라 잰 자리(m), 2가 포구
  axis(z, out) { const B = this.gun.barrel; B.updateWorldMatrix(true, false); return B.localToWorld(out.set(0, .11 + .05 * z, z)); }
  hold() { this.gun.guide ??= () => ({ aim: this.aim, elev: this.elev, rate: this.rate ?? .8 }); } free() { this.gun.guide = null; }
  told() { return { [UNSEEN]: '', [FOUND]: '평범해 보이는 대포 무대를 둘러본다', [SHOW]: '불이 꺼지고, 공연을 알리는 음악이 나온다', [REVEAL]: '대포 뒤에서 빙글이가 일어난다', [BOARD]: '발판을 올라가 스스로 포신에 들어간다', [LOADED]: '포신이 이쪽을 겨눈다', [FIRED]: '발사', [FLIGHT]: '포물선을 그리며 날아온다', [LANDED]: '바로 앞에 내려앉아 이쪽을 본다', [CHASE]: this.ph ? '놓치자 다시 대포에 올라탄다' : '쫓아온다. 놓치면 대포를 타고 다시 날아온다', [DONE]: '끝났다' }[this.i]; }

  began = {
    [FOUND]() { this.foe?.load?.(); },
    [SHOW]() { this.did.clear(); this.rest(); this.calmOthers(); this.hold(); this.aim = AIM; this.elev = .1; this.g.flick = max(this.g.flick ?? 0, .4); this.snd('switch', { cut: 2, gain: 1, rate: .6 }); this.lamps = [['ln_a', O.x - 1.6, 6.4, O.z, 0xffe0b0], ['ln_b', O.x - 5, 5.6, O.z, 0xffd0a0]].map(([id, x, y, z, color]) => this.g.light(id, { x, y, z, color, power: 0, own: 1 })); },
    [REVEAL]() { const m = this.m; this.did.clear(); m.looks = true; m.sing('clown_laugh', { cut: 1, gain: .7, rate: .95, ref: 9, solid: false }); },
    [BOARD]() { const m = this.m; m.actor.stunt = null; m.stoop = 0; m.enter('lured'); this.ph = 'foot'; this.pt = 0; this.stuckFor = 0; },
    [LOADED]() { this.did.clear(); this.arm(); },
    [FIRED]() { if (this.g.story) this.g.save?.(); },
    [FLIGHT]() { }, [LANDED]() { },
    [CHASE]() { const g = this.g, m = this.m; m.wound = .12; m.rewind = 2.1; m.sing('clown_wind', { cut: 1, gain: .9, ref: 8 }, 'chest'); // 태엽부터 감는다. 달아날 틈이다
      this.encIn = 11; this.enc = 0; this.calm = 0; m.life = 0; m.limit = 1e6; g.hint('launch_chase', '태엽이 풀릴 때까지 달아나자. 관객석 뒤쪽 통로와 옷장에 숨을 수 있다. 바닥을 훑는 조명에 들면 들킨다.'); },
    [DONE]() { const g = this.g, m = this.m; this.stopShow(); if (m) { this.settle(m); if (m.live && m.mode !== 'grab') { m.life = 0; m.limit = 40; m.enter('leave'); } } this.m = null; g.events?.rest(40); g.cast?.rest(80); g.scares.rest(30); if (g.story) { g.save?.(); g.after(3.5, () => g.say('음악이 멎고 조명이 하나씩 꺼졌다. 빙글이는 어둠 속으로 물러났을 뿐이다. 지금은 퓨즈를 찾으러 갈 수 있다.', 6.5)); } },
  };
  settle(m) { this.loose(m); this.ph = ''; const a = m.actor; if (a) { a.stunt = null; a.pin = null; } this.cape.drop(); }
  stopShow() { this.free(); this.hum.set(0, 2.2); for (const id of ['ln_a', 'ln_b']) this.g.unlight(id); this.lamps = null; this.elev = 0; this.lit3 = 0; }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, p = g.player.body, d = hypot(p.x - O.x, p.z - O.z); this.t += dt; this.gear(dt, d); if (g.act === 'gala') return; if (this.demo) this.watch(dt); if (this.over && !this.demo) return; if (this.i > FOUND && this.i < DONE && (this.i > SHOW || this.m)) { const m = this.m; if (!m || !m.live) return g.frozen || this.lost(); if (g.events?.ending) { while (this.i < DONE - 1) this.i++; return this.to(DONE); } } if (g.frozen) return;
    if (this.i > FOUND && this.i < CHASE && !this.demo && (d > 60 || !inTent(p) && this.i < FIRED && (this.out = (this.out ?? 0) + dt) > 6)) return this.reset('떠남'); if (inTent(p)) this.out = 0;
    [this.wait, this.found, this.opening, this.reveal, this.board, this.loaded, this.flying, this.flying, this.landed, this.chase, () => {}][this.i].call(this, dt, d); if (this.i > SHOW && this.i < CHASE) this.guideEyes(dt);
  }
  reset(why) { const m = this.m; this.quick = this.i >= REVEAL || this.quick; if (m) { this.settle(m); if (m.live && m.mode !== 'grab') m.vanish(); } this.cape.hide(); this.m = null; this.stopShow(); this.wait1 = this.g.time + 9; this.back(FOUND, why); }
  lost() { const m = this.m; if (m) this.settle(m); if (this.demo) return this.ended(); this.s.bout = (this.s.bout ?? 0) + 1; if (this.i === CHASE && this.s.bout >= 2) { this.m = null; return this.to(DONE); } this.reset('놓침'); }
  dropped() { if (!this.m || this.over || this.i < REVEAL) return; this.settle(this.m); this.cape.hide(); this.free(); this.hum.set(.12, 1); }

  wait(dt, d) { if (this.live && d < LAUNCH.near && inTent(this.g.player.body) && !this.g.opening) this.to(FOUND); }
  // 처음에는 평범한 무대다. 다가갈수록 이상해진다: 포신이 조금 움직이고, 안쪽에서 콧노래가 샌다
  found(dt, d) {
    const g = this.g, m = this.foe; if (this.demo) { this.once('c', 1.4, () => this.creak()); this.once('h', 2.6, () => this.snd('clown_fly', { cut: 3, gain: .6, ref: 7 })); if (this.t > 6) this.to(SHOW); return; } if (!inTent(g.player.body) || !this.live) { this.t = min(this.t, 2); return; } if (d < 27) this.once('c', 1, () => this.creak()); if (d < 23) this.once('h', 2.2, () => { this.snd('clown_fly', { cut: 3, gain: .55, ref: 7 }); g.say('포신 안쪽에서 누군가 콧노래를 부르는 것 같다.', 4); });
    if (d > LAUNCH.show || (this.wait1 ?? 0) > g.time || this.crowded || this.t < (this.quick ? 1.5 : LAUNCH.look)) return; if (!m.ready) { if (m.failed && g.story) { this.i = DONE; this.keep(); } else m.load?.(); return; } if (m.live) { if (m.hiddenAt(m.body)) m.vanish(); return; } this.to(SHOW);
  }
  creak() { this.hold(); this.aim = AIM + .09; this.elev = .05; this.rate = .12; this.snd('squeak', { from: [0, 1], gain: .6, rate: .55 }); this.g.after(2.4, () => { if (this.i <= FOUND) this.free(); this.rate = .8; }); }
  // 불이 모두 꺼진다. 어둠 속에서 조명이 하나씩 켜지며 대포를 비춘다. 그 사이 빙글이는 대포 뒤에 웅크려 있다
  opening(dt) {
    const g = this.g, B = this.beams; this.once('b0', .9, () => { this.lit3 = 1; this.snd('show_start', { cut: 1, gain: .9, at: { ...B[0].t, x: 183.4, z: 5.6, y: 7 } }); this.snd('show_start', { cut: 0, gain: .9, bus: 'tune', ref: 14, at: this.at(4) }); }); this.once('b1', 1.7, () => { this.lit3 = 2; this.snd('show_start', { cut: 1, gain: .9, rate: .94, at: { x: 184.6, y: 7, z: 34.6 } }); }); this.once('t', 3.5, () => this.hum.set(.55, .8));
    if (!this.m && this.t > .5) { const m = this.foe, p = g.player.body, q = POST.map(([x, z]) => g.nav.at({ x, y: O.y, z }, 1.6)).filter(Boolean).sort((a, b) => (m.hiddenAt(b) - m.hiddenAt(a)) || hypot(b.x - p.x, b.z - p.z) - hypot(a.x - p.x, a.z - p.z))[0]; if (!q || !m.ready || m.live) { if (this.t > 20) this.reset('자리'); return; } m.appear({ x: q.x, y: q.y, z: q.z }, 'idle', { life: 0, stage: 2, yaw: atan2(p.x - q.x, p.z - q.z) }); m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; m.stoop = 1; m.actor.stunt = { land: 1.05 }; this.cape.wear(m.actor); this.m = m; }
    if (this.m && this.t > 4.4) this.to(REVEAL);
  }
  // 세 번째 조명이 대포 뒤를 훑다가 웅크린 것을 찾아낸다. 천천히 일어나 관객에게 손을 흔든다
  reveal() { const m = this.m, S = m.actor.stunt, t = this.t; this.lit3 = 3; this.once('l', .1, () => this.snd('show_start', { cut: 1, gain: .9, rate: 1.1, at: { x: 163.6, y: 7, z: 29.6 } })); if (S) { S.land = 1.05 * (1 - one(t, .9, 2.1)); S.wave = one(t, 2, 2.5) * (1 - one(t, 3.9, 4.4)); } m.stoop = S?.land > .3 ? .6 : 0; this.once('w', 2.1, () => { m.sing('clown_laugh', { cut: 3, gain: .8, rate: 1.1, ref: 9, solid: false }); m.sing('rabbit_cloth', { gain: .6, rate: 1.1, ref: 6 }); }); if (t > (this.quick ? 3 : 4.5)) this.to(BOARD); }
  board() { if (this.ph === 'in') this.to(LOADED); else if (this.t > 30) this.reset('탑승'); }

  // ── 포신에 들어가고, 겨누고, 날아가고, 내리는 몸 ── 첫 등장과 앙코르가 함께 쓴다. 두뇌의 lured, aboard가 부른다 (brain.js)
  lead(m, dt) {
    if (m !== this.m) return m.calmDown(); const b = m.body, a = m.actor, S = a.stunt ??= {}, fast = this.i === CHASE; this.pt += dt; const t = this.pt, next = (ph) => { this.ph = ph; this.pt = 0; }, walk = (x, y, z, v) => { const dx = x - b.x, dz = z - b.z, L = hypot(dx, dz), k = min(1, v * dt / max(L, 1e-4)); b.x += dx * k; b.z += dz * k; b.y = y; return L < .03 + v * dt; }, face = (y, r) => { m.yaw += clamp(wrap(y - m.yaw), -dt * r, dt * r); };
    if (m.mode === 'lured') { m.act = 'watch'; if (this.ph !== 'foot') return m.calmDown(); this.hold(); this.aim = AIM; this.elev = .1; m.looks = false; const was = { x: b.x, z: b.z }; if (m.travel(FOOT, fast ? m.k.run * .8 : m.k.seek * 1.1, dt) || hypot(b.x - FOOT.x, b.z - FOOT.z) < .7) { m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; return next('steps'); } this.stuckFor = hypot(b.x - was.x, b.z - was.z) < .3 * dt ? this.stuckFor + dt : 0; if (fast && m.sees && m.d < 9) return this.quit(m, true); if (this.stuckFor > 6 || t > 26) fast ? this.quit(m) : this.reset('길'); return; }
    m.aboard = true; m.v = m.spin = 0; m.moved = m.faced = true; m.act = 'watch'; m.stoop = 0; Object.assign(b, { vy: 0, grounded: true }); if (this.i <= REVEAL) { if (this.i === REVEAL && this.t > .9) { const p = this.g.player.body; face(atan2(p.x - b.x, p.z - b.z), 2.2); m.looks = true; } return; } const G = this.gun;
    switch (this.ph) {
      case 'steps': { const v = fast ? 2.6 : 1.5; face(PI / 2, 6); if (t < .25) return; const u = clamp((b.x - (TOP.x - 1.55)) / 1.1, 0, 1); if (walk(TOP.x, O.y + STEP.h * u, TOP.z, v)) { b.y = TOP.y; next('turn'); } return; }
      case 'turn': face(-PI / 2, 5); m.looks = t > .5; S.wave = fast ? 0 : one(t, .7, 1.1) * (1 - one(t, 2, 2.4)); if (!fast) this.once('bow', 0, () => {}); if (t > (fast ? .7 : 2.5)) { S.wave = 0; this.from = { p: V().set(b.x, b.y, b.z), q: Q().setFromAxisAngle(Y1, m.yaw) }; m.looks = false; m.sing('clown_laugh', { cut: 1, gain: .6, rate: 1.2, ref: 8, solid: false }); next('hop'); } return;
      // 엉덩이부터 뛰어올라 발을 포구에 넣고, 미끄러져 들어간다
      case 'hop': case 'slide': { const h = this.ph === 'hop', L = h ? .75 : fast ? .7 : 1.25, u = ease(min(1, t / L)); this.seatAt(h ? 1.35 : mix(1.35, .28, u)); const P = this.pin; if (h) { P.p.lerpVectors(this.from.p, P.p, u); P.p.y += .5 * sin(u * PI); P.q.slerpQuaternions(this.from.q, P.q.clone(), u); S.climb = one(t, 0, .2) * .8; } else { S.climb = .8 * (1 - u); S.duck = u * .55; } this.ride(m); if (t >= L) { if (h) this.snd('clang', { cut: 0, gain: .5, rate: 1.4, ref: 6 }); else { S.climb = 0; this.snd('drop', { gain: .6, rate: .7, ref: 7 }); } next(h ? 'slide' : 'in'); if (!h && fast) { this.t0 = this.t; this.arm(); } } return; }
      case 'in': { const k = this.count, u = this.cd = (this.cd ?? 0) + dt, d2 = one(u, k - 1.9, k - 1.2); S.duck = mix(.55, 1, d2); this.seatAt(mix(.28, -.42, d2)); this.ride(m); m.looks = d2 < .3; return; }
      case 'fly': return this.flight(m, dt);
      case 'land': { const L = this.L, u = t; a.pin = null; Object.assign(b, { x: L.x, y: L.y, z: L.z }); S.fly = S.tuck = 0; S.land = one(u, 0, .07) * (1 - one(u, .55, 1.25)); m.looks = u > .35; if (u > .6) { const p = this.g.player.body; face(atan2(p.x - b.x, p.z - b.z), 3.4); } return; }
    }
  }
  // 포신의 축에 몸을 맞춘다. z = 발이 놓인 자리. 배를 아래로 하고 머리가 포구를 향한다
  seatAt(z) { const P = this.pin; this.axis(z, P.p); this.axis(2, this.a2).sub(P.p).normalize(); const yaw = atan2(this.a2.x, this.a2.z), e = Math.asin(clamp(this.a2.y, -1, 1)); P.q.setFromAxisAngle(Y1, yaw).multiply(Q().setFromAxisAngle(X1, PI / 2 - e)); this.z = z; }
  ride(m) { const P = this.pin, b = m.body; m.actor.pin = P; b.x = P.p.x; b.z = P.p.z; b.y = O.y; m.yaw = this.gun.gun.rotation.y; }
  arm() { this.cd = 0; this.shotT = 0; this.L = null; this.count = this.i === CHASE || this.quick ? LAUNCH.quick : LAUNCH.count; this.hold(); this.did.clear(); }
  // 내려앉을 자리: 플레이어가 보고 있는 쪽의 몇 걸음 앞. 벽과 물건을 피하고, 대포에서 너무 가깝지 않은 곳
  spot(q, yaw, r = LAUNCH.ahead) {
    const g = this.g, p = g.player.body; let best = null; for (const [da, k] of [[0, 1], [.35, 1], [-.35, 1], [0, 1.4], [.7, 1.1], [-.7, 1.1], [1.1, 1.2], [-1.1, 1.2], [1.7, 1.3], [-1.7, 1.3], [PI, 1.3]]) { const a = yaw + da, n = g.nav.at({ x: q.x + sin(a) * r * k, y: O.y, z: q.z + cos(a) * r * k }, 1); if (!n || abs(n.y - O.y) > .6 || hypot(n.x - O.x, n.z - O.z) < 7 || hypot(n.x - C.x, n.z - C.z) > 24 || hypot(n.x - C.x, n.z - C.z) < 2.6 || hypot(n.x - p.x, n.z - p.z) < 3.9) continue; const e = { x: n.x, y: n.y + .02, z: n.z, tight: n.tight }; if (!n.tight) return e; best ??= e; } return best ?? { x: 172, y: O.y, z: 25 };
  }
  // 겨눈다: 그 자리에 떨어지려면 필요한 속도와 각도를 구하고 포신을 그쪽으로 돌린다
  target(L) { const M = this.axis(2, this.a1), dx = L.x - M.x, dz = L.z - M.z, d = hypot(dx, dz), T = clamp(d / 8.2, 1.45, 2.4), G = LAUNCH.gravity, dy = L.y + 1 - M.y, vy = (dy + G * T * T / 2) / T, vh = d / T; this.L = L; this.shot = { T, vh, vy, yaw: atan2(dx, dz) }; this.aim = atan2(L.x - O.x, L.z - O.z); this.elev = atan2(vy, vh); }
  loaded(dt) { if (this.count2(dt)) this.fire(); }
  // 첫 발사와 앙코르가 함께 쓰는 초읽기
  count2(dt) {
    const g = this.g, u = this.cd ?? 0, k = this.count, long = k > 5, p = g.player.body, e = g.player.yaw; if (this.ph !== 'in') return false; const S = (key, at, fn) => { if (u >= at && !this.did.has(key)) { this.did.add(key); fn(); } };
    S('r', .1, () => this.snd('cannon', { cut: 0, gain: .9, length: long ? 3 : 1.6 })); S('f', k - 3.1, () => this.snd('cannon', { cut: 1, gain: .8, ref: 7, at: this.axis(-1.1, V()) })); S('d', max(.2, k - 3.8), () => this.snd('cannon', { cut: 2, gain: .8, bus: 'tune', ref: 13, at: { x: 189.8, y: 5, z: 15.6 } })); S('q', k - .7, () => this.hum.set(0, .35)); if (u > k - 3.1 && u < k && (this.fuse = (this.fuse ?? 0) - dt) < 0) { this.fuse = .16; const q = this.axis(-1.05, this.a1); g.rides.sparks(q.x, q.y + .5, q.z, 3); }
    if (u < k - 1.1 || !this.L) { this.rate = long ? .55 : 1; this.target(this.i === CHASE ? this.goal : this.spot(p, e + PI)); } this.drumRoll = u > k - 3.8 ? 1 : 0; const G = this.gun, off = abs(wrap(this.aim - G.gun.rotation.y)) + abs(this.elev - G.elev); if (u > k - 1.1) this.rate = 2; return u >= k && off < .03 || u > k + 3;
  }
  fire() {
    const g = this.g, G = this.gun, M = this.axis(2, V()); this.ph = 'fly'; this.pt = 0; this.M0 = this.axis(.6, V()); this.M1 = M; this.target(this.L); const near = clamp(1 - hypot(g.eye.x - O.x, g.eye.z - O.z) / 40, 0, 1); G.kick = 1; this.drumRoll = 0; this.snd('cannon', { cut: 3, gain: 1.25, bus: 'alarm', ref: 16 }); this.snd('cannon', { cut: 4, gain: .7, delay: .5 }); for (let i = 0; i < 6; i++) g.rides.dust(M.x + rnd(-.4, .4), M.y + rnd(-.3, .3), M.z + rnd(-.4, .4), 1.2); g.rides.sparks(M.x, M.y, M.z, 44); g.quake = max(g.quake ?? 0, 1.1 * near); this.boom = 1; this.m.sing('clown_fly', { cut: 0, gain: 1, ref: 7, solid: false, send: .3 }, 'chest'); g.noise(40, O, 'ride'); if (this.i === LOADED) this.to(FIRED);
  }
  // 포구를 떠난 뒤로는 던져진 물체와 같다. 속도 방향으로 몸을 뻗고 한 바퀴 비튼 다음, 웅크려 돌아 발부터 내린다
  flight(m, dt) {
    const b = m.body, P = this.pin, S = m.actor.stunt, s = this.shot, E = .09, t = this.pt, G = LAUNCH.gravity, L = this.L; S.duck = 1 - one(t, E * .5, E + .25); if (t < E) { const u = (t / E) ** 1.6, z = mix(-.42, 1.02, u); this.seatAt(z); return this.ride(m); } if (this.i === FIRED) this.to(FLIGHT); const u = min(1, (t - E) / s.T), q = u * s.T, cx = this.M1.x + (L.x - this.M1.x) * u, cz = this.M1.z + (L.z - this.M1.z) * u, cy = this.M1.y + s.vy * q - G * q * q / 2, along = PI / 2 - atan2(s.vy - G * q, s.vh), k = one(u, .42, .95), phi = mix(along, TAU, k), pl = this.g.player.body, yaw = s.yaw + wrap(atan2(pl.x - L.x, pl.z - L.z) - s.yaw) * one(u, .5, .95);
    P.q.setFromAxisAngle(Y1, yaw).multiply(Q().setFromAxisAngle(X1, phi)).multiply(Q().setFromAxisAngle(Y1, TAU * one(u, .04, .46))); P.p.set(0, -1, 0).applyQuaternion(P.q).add(this.a1.set(cx, cy, cz)); m.actor.pin = P; Object.assign(b, { x: cx, y: max(L.y, min(cy - 1, L.y + 9)), z: cz }); m.yaw = yaw; S.fly = one(u, 0, .12) * (1 - one(u, .93, 1)); S.tuck = one(u, .44, .6) * (1 - one(u, .8, .95)); S.land = .35 * one(u, .9, 1); m.looks = false; this.vel = { x: s.vh * sin(s.yaw), y: s.vy - G * q, z: s.vh * cos(s.yaw) };
    if (u >= 1) this.touch(m, yaw);
  }
  touch(m, yaw) {
    const g = this.g, L = this.L, p = g.player.body, d = hypot(p.x - L.x, p.z - L.z), near = clamp(1 - d / 26, 0, 1); this.ph = 'land'; this.pt = 0; this.vel = null; m.yaw = yaw; m.actor.pin = null; m.actor.last = null; Object.assign(m.body, { x: L.x, y: L.y, z: L.z }); this.snd('clown_fly', { cut: 1, gain: 1.15, ref: 11, bus: 'alarm', at: { ...L, y: L.y + .3 } }); g.quake = max(g.quake ?? 0, 1.5 * near); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; g.rides.dust(L.x + sin(a) * .8, L.y + .1, L.z + cos(a) * .8, .8); } this.shock = 1; this.cape.drop(); g.noise(20, L, 'ride'); if (d < 1.7) this.gun.bump(p.x - L.x + .01, p.z - L.z, 6, '바로 옆에 떨어졌다. 바람에 밀려났다.'); this.did.clear(); if (this.i === FIRED || this.i === FLIGHT) { while (this.i < LANDED) this.to(this.i + 1); } this.free(); this.hum.set(.4, 1.2);
  }
  flying() { }
  // 내려앉은 몸을 펴고, 고개만 한 바퀴 돌려 이쪽을 본다. 잠깐의 틈이 달아날 시간이다
  landed() { const m = this.m; if (this.ph !== 'land') return; this.once('s', 1.35, () => m.sing('clown_fly', { cut: 2, gain: 1, ref: 10, solid: false })); if (this.t > 1.35 && this.t < 2.9) m.act = 'spot'; if (this.t > 3) { this.settle(m); if (!this.demo && this.sight(m, 40)) { m.enter('chase'); m.mem = { ...this.g.player.body, vx: 0, vz: 0 }; m.sees = true; m.lastSaw = m.life; } else if (this.demo) { m.enter('chase'); m.mem = { ...this.g.player.body, vx: 0, vz: 0 }; } else { m.enter('probe', { goal: { ...this.g.player.body, loud: 1 }, there: 0 }); m.eyes.sus = 2; } m.home = { x: 172, y: O.y, z: 24 }; this.to(CHASE); } }

  // ── 첫 추격 ── 무대의 조명이 바닥을 훑는다. 빛에 들면 그 자리를 알게 된다. 놓치면 대포로 돌아가 다시 날아온다
  chase(dt, d) {
    const m = this.m, g = this.g, b = m.body, p = g.player.body, home = inTent(b); if (this.ph) { if (this.ph === 'in' && this.count2(dt)) this.fire(); if (this.ph === 'land') { if (this.pt > 1.5) { this.settle(m); this.encIn = 16; m.home = { x: 172, y: O.y, z: 24 }; if (this.sight(m, 40)) m.spotted(true); else { m.enter('probe', { goal: { ...this.goal, loud: 1 }, there: 0 }); m.eyes.sus = 1.8; } this.sync(); } } if (this.ph && this.ph !== 'foot' && m.mode !== 'aboard') this.quit(m); if (this.ph === 'foot' && m.mode !== 'lured') this.ph = ''; return; }
    this.encIn -= dt; if (m.mode === 'leave') { this.calm += dt; if (this.calm > 2 && !this.demo) this.to(DONE); return; } if (!g.hidden && !m.sees && !this.demo) for (const B of this.beams) if (B.k > .5 && hypot(p.x - B.t.x, p.z - B.t.z) < B.r && abs(p.y - B.pool.position.y) < 1.5 && m.d < 45 && (this.spotIn ?? 0) < g.time) { this.spotIn = g.time + 5; this.snd('show_start', { cut: 1, gain: 1, at: { x: p.x, y: p.y + 3, z: p.z } }); if (m.mode !== 'chase') m.notice({ x: p.x, y: p.y, z: p.z, loud: .9, d: m.d, kind: 'ride' }); g.say('조명에 걸렸다. 빛에서 벗어나자.', 3); }
    const hunting = m.mode === 'search' || m.mode === 'alert' || m.mode === 'probe' || IDLE.has(m.mode); if (hunting && !m.sees && this.encIn < 0 && this.enc < LAUNCH.encores && home && m.t > 2.5 && !this.gun.dead && (this.demo || inTent(p) || hypot(p.x - C.x, p.z - C.z) < 40)) { const q = m.mem ?? p, r = atan2(C.x - q.x, C.z - q.z); this.goal = this.spot(q, r + rnd(-.8, .8), this.demo ? 4.6 : rnd(1, 3.4)); this.enc++; this.ph = 'foot'; this.pt = 0; this.stuckFor = 0; this.cape.hide(); m.enter('lured'); g.hint('launch_encore', '빙글이가 대포로 달려간다. 놓친 곳으로 다시 날아올 것이다. 지금 자리를 옮기자.'); this.sync(); return; }
    this.calm = m.tracking ? 0 : this.calm + dt; if (this.demo) return; if (IDLE.has(m.mode) && this.calm > 5 && (this.enc >= LAUNCH.encores || !home) || this.t > LAUNCH.tire && !m.tracking || this.calm > 55 || m.d > 85) this.to(DONE);
  }
  quit(m, saw) { this.settle(m); this.free(); this.encIn = 14; this.L = null; if (m.live && (m.mode === 'lured' || m.mode === 'aboard')) { m.enter('alert', { goal: null, go2: false, for: .5 }); if (saw) m.spotted(true); } }
  // 첫 추격의 빙글이는 변이하지 않는다 (mutate.js의 hit가 묻는다)
  shrug(m) { if (this.over || !this.m || m !== this.m) return false; if (this.i === CHASE && !this.ph && (this.dazed ?? 0) < this.g.time) { this.dazed = this.g.time + 9; m.wait = 4; m.v = 0; m.sing('clown_wind', { cut: 0, gain: 1, ref: 9, solid: false }); this.g.say('태엽이 잠깐 멎었을 뿐이다. 다시 일어선다.', 4); } return true; }

  // 시선을 돕는다: 플레이어가 화면을 움직이지 않을 때만, 천천히. 손을 대면 바로 멈춘다
  guideEyes(dt) {
    const g = this.g, P = g.player, m = this.m; if (this.demo || comfort.steady || !m || g.hidden) return; if (this.py !== undefined && (abs(wrap(P.yaw - this.py)) > .002 || abs(P.pitch - this.px) > .002)) this.hands2 = g.time + 1.4; if ((this.hands2 ?? 0) < g.time) { const q = this.ph && this.ph !== 'foot' && m.actor ? m.actor.at('head') : { x: m.body.x, y: m.body.y + 1.3, z: m.body.z }, e = g.eye, da = wrap(atan2(-(q.x - e.x), -(q.z - e.z)) - P.yaw), dp = atan2(q.y - e.y, hypot(q.x - e.x, q.z - e.z)) - P.pitch, v = this.i >= FIRED ? 1.5 : .7; if (abs(da) < 2.4) { P.yaw += clamp(da * 1.8 * dt, -v * dt, v * dt); P.pitch = clamp(P.pitch + clamp(dp * 1.8 * dt, -v * dt, v * dt), -1.1, 1.1); } } this.py = P.yaw; this.px = P.pitch;
  }

  // ── 조명과 무대의 움직임 ──
  gear(dt, d) {
    const g = this.g, i = this.i, soft = comfort.steady || comfort.soft, B = this.beams, m = this.m; if (d > 95 && !this.on && !this.demo) { if (this.cape.on) this.cape.hide(); return; } const on = i >= SHOW && i < DONE, t = g.time; { const pipe = ['hop', 'slide', 'in'].includes(this.ph) || this.ph === 'fly' && this.pt < .12 ? { p: this.axis(0, this.pp ??= V()), d: this.axis(2, this.pd ??= V()).sub(this.pp).normalize(), r: .46, z: this.ph === 'hop' ? 1 : 2 } : null, w = this.vel; this.cape.update(dt, this.ph === 'fly' ? O.y - 1 : m?.live && this.cape.on === 1 ? m.body.y : this.L?.y ?? O.y, w ? { x: -w.x * 1.6, y: -w.y * 1.6, z: -w.z * 1.6 } : null, pipe); }
    let to = 1; if (i === SHOW) to = .02; else if (on) to = i >= LANDED ? .4 : .2; this.glow += clamp(to - this.glow, -dt * 7, dt * 2); this.dim(this.glow); if (on || this.shaded) { const k = i === SHOW && this.t < 4.4 ? .3 : on && i < LANDED ? .62 : 1; this.shaded = 1; g.shade = (g.shade ?? 1) + (k - (g.shade ?? 1)) * min(1, dt * (k < 1 ? 4 : 1.5)); if (!on && g.shade > .99) { g.shade = 1; this.shaded = 0; } }
    // 전구 간판: 공연이 시작되면 켜지고, 발사가 가까워질수록 빨리 돈다
    const cd = this.ph === 'in' ? clamp((this.cd ?? 0) / this.count, 0, 1) : 0, r = soft ? 1 : 1.6 + cd * 1.4, n = Math.floor(t * r); this.sign.bulbs(!on || i === SHOW && this.t < 2.2 ? 0 : this.boom > .3 && !soft ? 7 : soft ? 7 : 1 << n % 3 | (cd > .6 ? 1 << (n + 1) % 3 : 0)); this.boom = max(0, (this.boom ?? 0) - dt * 1.6); this.shock = max(0, (this.shock ?? 0) - dt * .7); const s = this.shock + this.boom * .6; this.sign.swing(s * .13 * sin(t * 9)); this.drum.shake(s * .05 * sin(t * 31) + (this.drumRoll ? .012 * sin(t * 60) : 0));
    // 조명기: 0과 1은 대포를, 2는 빙글이를 좇는다. 추격에서는 셋이 저마다 바닥을 훑는다
    const q = m?.live ? (this.ph === 'fly' || this.ph === 'in' || this.ph === 'hop' ? m.actor?.at('chest') : { x: m.body.x, y: m.body.y + .9, z: m.body.z }) : null; B.forEach((L, k) => { let v = 0, a = null; if (i === SHOW) { v = k < (this.lit3 ?? 0) ? 1 : 0; a = [O.x - (k ? 1.2 : 0), O.y + 1, O.z, 9]; } else if (on && i < CHASE) { v = 1; a = k === 2 && q ? [q.x, q.y, q.z, i === REVEAL && this.t < .6 ? 5 : 13] : i >= FIRED && this.L ? (k ? [this.L.x, this.L.y, this.L.z, 11] : [O.x, O.y + 1.2, O.z, 6]) : [k ? O.x - 2.6 : O.x, O.y + (k ? .9 : 1.2), O.z, 6]; if (i === LOADED && !soft) v = .8 + .2 * sin(t * (4 + cd * 8) + k * 2); } else if (i === CHASE) { v = .85; const w = t * (.19 + k * .04) + k * 2.1; a = this.ph === 'fly' && k === 2 && q ? [q.x, q.y, q.z, 13] : this.ph === 'in' && k ? [O.x - 2, O.y + 1.2, O.z, 6] : [C.x + sin(w) * (11 + 4 * sin(w * 1.7)), O.y, C.z + cos(w * 1.3) * 12.5, 2.6]; } L.lv = (L.lv ?? 0) + clamp(v - (L.lv ?? 0), -dt * 5, dt * 7); L.set(L.lv); if (a && (v || L.lv > .01)) L.chase(a[0], a[1], a[2], a[3] * dt, O.y); });
    if (this.lamps) { const [A, E] = this.lamps, k = this.lit3 ?? 0, near = min(1, dt * 8); A.power += ((k > 0 ? 1.5 : 0) * (i >= CHASE ? .4 : 1) + this.boom * (soft ? .8 : 3) - A.power) * near; E.power += ((q && i > SHOW ? 1.5 : 0) - E.power) * near; if (q) Object.assign(E, { x: q.x, y: q.y + 1.7, z: q.z }); }
    if (i === CHASE) this.hum.set(this.ph === 'in' ? 0 : m?.tracking ? .5 : .26, 1); 
  }

  // ══ 맵 둘러보기 ══
  stopAll() { const m = this.demo?.m; if (m) { this.settle(m); m.air = null; } this.cape.hide(); this.stopShow(); this.hum.set(0, .3); this.i = UNSEEN; this.t = 0; this.m = null; this.ph = ''; this.did.clear(); this.L = null; this.vel = null; this.quick = 0; this.enc = 0; this.s.bout = 0; this.glow = 1; this.dim(1); this.g.shade = 1; this.shaded = 0; this.boom = this.shock = 0; const G = this.gun; G.elev = 0; G.barrel.rotation.x = 0; G.gun.rotation.y = G.aim; for (const B of this.beams) { B.lv = 0; B.set(0); } }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, m = this.demo.m, S = { x: 175.4, z: 28.4 }; this.stand(S, atan2(-(O.x - S.x), -(O.z - S.z))); if (goal === FOUND) { this.to(FOUND); return this.sync(); } this.i = FOUND; this.to(SHOW); if (goal === SHOW) return this.sync(); this.lit3 = 3; this.hum.set(.55, .3); this.glow = .2; for (const B of this.beams) B.lv = 1; const q = g.nav.at({ x: 193.4, y: O.y, z: 20.8 }, 2) ?? { x: 193.4, y: O.y, z: 20.8 }; m.appear(q, 'idle', { life: 0, stage: 2, yaw: -PI / 2 }); m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.actor.stunt = { land: 1.05 }; m.looks = false; this.m = m; this.cape.wear(m.actor); this.to(REVEAL); if (goal === REVEAL) return this.sync();
    m.aboard = m.staged = false; this.to(BOARD); this.cape.wear(m.actor); if (goal === BOARD) return this.sync(); m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; m.yaw = -PI / 2; this.hold(); const G = this.gun; this.aim = G.gun.rotation.y = AIM; this.ph = 'in'; this.pt = 1; m.actor.stunt = { duck: .55 }; this.to(LOADED); this.seatAt(.28); this.ride(m); this.cape.wear(m.actor); if (goal === LOADED) return this.sync();
    this.target(this.spot(g.player.body, g.player.yaw + PI)); G.gun.rotation.y = this.aim; G.elev = this.elev; G.barrel.rotation.x = -G.elev; if (goal === FIRED) { this.cd = this.count - 1; for (const k of ['r', 'f', 'd', 'q']) this.did.add(k); this.hum.set(0, .1); return this.sync(); } this.M1 = this.axis(2, V()); this.i = FIRED - 1; this.to(FIRED); this.to(FLIGHT); if (goal === LANDED) { this.ph = 'fly'; this.pt = this.shot.T * .55; m.actor.stunt = {}; return this.sync(); } this.touch(m, atan2(g.player.body.x - this.L.x, g.player.body.z - this.L.z)); this.cape.hide(); this.t = 1.3; this.pt = 1.3; this.sync();
  }
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('clown', 0); g.mut.tune(m); this.stand({ x: 158, z: 20.5 }, -PI / 2); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.ui.say('서커스장의 인간 대포 쪽으로 다가가면 공연이 시작된다.', 6); }
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const D = this.demo, i = this.i, m = D.m, gun = { x: O.x, y: O.y + 1.7, z: O.z }; if (i <= SHOW) { H.stop(); H.look(gun, 2.5); return true; } if (i < CHASE) { H.stop(); H.look(this.ph && this.ph !== 'foot' && m.actor ? m.actor.at('chest') : H.chest(), i >= FIRED ? 6 : 3); return true; }
    if (this.ph && this.ph !== 'foot') { H.stop(); H.look(m.actor ? m.actor.at('chest') : H.chest(), 5); return true; } if (this.t > .1 && this.t < 6) H.flee(6.4); else { H.stop(); H.look(H.chest(), 3); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE) { if (!this.enc && !this.ph && m.mode === 'chase' && (m.d < 2.4 || this.t > 6)) { m.lose(); this.encIn = 0; m.t = 3; } if (this.enc && !this.ph && this.encIn < 13 || this.t > 45) this.ended(); } }
}
