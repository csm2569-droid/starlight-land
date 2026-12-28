// 뭉치의 첫 등장: 놀이기구 '별똥별 떨어지기'(rides.js의 Tower)에서 일어나는 사건. 둘러보기 → 이상한 기계음 → 빈 좌석의 움직임 → 조명과 운행이 어긋남 → 윤곽 → 알아봄 → 첫 추격 → 완료
//   뭉치는 화면에 갑자기 놓이지 않는다. 좌석이 어둠 속 꼭대기에 닿았을 때 올라타 있고, 실제 승강 장치가 그 몸을 싣고 내려온다
//   첫 추격의 뭉치는 멀쩡한 몸이다. 플레이어의 자리는 제 눈과 귀(senses.js)로만 안다. 놓치면 좌석을 타고 올라가 내려다보며 찾는다: 지붕 아래나 벽 뒤에서는 보이지 않는다
//   추격이 끝나도 뭉치는 사라지지 않는다. 그 뒤로는 cast.js와 realm.js가 공원에 내보내고, 후반의 인형 압착기 사건(crush.js)에 다시 나온다
// 저장은 g.state.meet. 공통 뼈대는 affair.js, 놓치기 전까지의 버릇은 hunters.js의 Bear
import { Affair, IDLE, clampTo as clamp, pick, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { Kit } from './objects.js';
import { plate } from './shape.js';
import { clear } from './sight.js';
import { TOWER } from '../world/thrill.js';

const { sin, cos, atan2, hypot, abs, min, max, PI } = Math, TAU = PI * 2, PAINT = { mat: 'paint' }, RUST = { mat: 'rust' };
export const STATES = ['UNSEEN', 'APPROACHED', 'STRANGE_SOUND', 'SEAT_MOVED', 'LIGHTS_BROKEN', 'SILHOUETTE', 'NOTICED', 'FIRST_CHASE', 'FIRST_CHASE_DONE'];
const [UNSEEN, NEAR, SOUND, SEAT, LIGHTS, SHAPE, NOTICED, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = { [SOUND]: [NEAR], [SEAT]: [NEAR], [LIGHTS]: [NEAR], [SHAPE]: [NEAR], [NOTICED]: [NEAR], [CHASE]: [NEAR] };
export const MEET = {
  near: 25, far: 46,    // 가까이 왔다고 보는 거리, 떠났다고 보는 거리(m)
  look: [7, 20],        // 둘러보는 시간: 돌아다녔을 때와 가만히 있을 때(초)
  hang: 5.4,            // 뭉치가 실려 내려와 멈추는 높이(m)
  climb: 9.5, scan: 6,  // 놓친 뒤 올라가 내려다보는 높이(m)와 시간(초)
  climbs: 2, tire: 150, // 올라가 보는 횟수, 추격이 이어지는 최대 시간(초)
};
export const STEPS = [['near', '둘러보기', NEAR], ['sound', '기계음', SOUND], ['seat', '좌석', SEAT], ['light', '조명', LIGHTS], ['shape', '윤곽', SHAPE], ['notice', '발견', NOTICED], ['chase', '첫 추격', CHASE]];
const SEATR = 3.2, dT = b => hypot(b.x - TOWER.x, b.z - TOWER.z), ringAt = (a, r = SEATR, h = 0) => ({ x: TOWER.x + sin(a) * r, y: TOWER.y + h + .27, z: TOWER.z + cos(a) * r }), LOW = { x: TOWER.x, y: TOWER.y, z: TOWER.z };

export class Meet extends Affair {
  constructor(g) {
    super(g, { key: 'meet', who: 'bear', states: STATES, back: BACK, steps: STEPS, label: '뭉치 첫 등장' }); this.dim = g.air.dimmer(e => hypot(e.x - TOWER.x, e.z - TOWER.z) < 17); this.glow = 1; this.a = 0; this.spin = 0; this.build(); this.bar(); this.resume();
  }
  get tower() { return this.g.rides.by.tower; }
  get busy() { return this.i >= LIGHTS && this.i < DONE; } get on() { return this.i >= SOUND && this.i < DONE; }
  // 이야기에서 첫 등장이 끝나기 전까지 뭉치는 다른 곳에 나오지 않는다 (cast.js, realm.js)
  get holds() { return this.g.story && !this.over; }
  // 직원 관리실을 다녀온 뒤에 시작한다. 이야기의 순서는 story.js의 GOALS
  get live() { const g = this.g; return !g.story || g.state.got?.includes('cutter') || g.has('cutter'); }
  resume() {
    const g = this.g, i = this.s.i; if (!g.story) return; if (this.fresh && (g.state.got?.includes('key_factory') || g.has('key_factory') || g.flag('powered') || g.count('fuse') > 0)) { this.i = DONE; this.keep(); return; } // 이 사건이 생기기 전에 이미 지나간 저장
    this.i = i === DONE ? DONE : i ? NEAR : UNSEEN; this.quick = i >= SHAPE; // 뭉치를 이미 본 뒤였으면 앞부분은 짧게 지나간다
  }

  // ── 물건 ── 대기 줄, 이용 안내판, 저절로 내려오는 안전바 셋
  build() {
    const g = this.g, K = (id, x, z, yaw) => new Kit(g, { id, at: [x, z], yaw, type: 'ride' }), q = K('mt_queue', 219.6, 92.6, 0); q.mk(L => { for (let r = 0; r < 3; r++) { for (const x of [-2, 0, 2]) L.limb([x, 0, r * 1.25], [x, 1, r * 1.25], .035, .035, 0x4a4c54, { ...RUST, seg: 7 }).ball(x, 1.02, r * 1.25, .05, 0xb08a3c, PAINT); for (const h of [.5, .97]) L.limb([-2, h, r * 1.25], [2, h, r * 1.25], .024, .024, r % 2 ? 0x7a3038 : 0x4a4c54, { ...PAINT, seg: 6 }); } }); for (let r = 0; r < 3; r++) q.block(4, 1, .08, 0, r * 1.25);
    const s = K('mt_sign', 201.6, 92.4, .5), c = document.createElement('canvas'); if (c.getContext) { c.width = 640; c.height = 460; const x = c.getContext('2d'), T = (t, y, z, k = '#e8d9b0') => { x.font = `${z}px "Do Hyeon", sans-serif`; x.fillStyle = k; x.fillText(t, 320, y); }; x.fillStyle = '#232b46'; x.fillRect(0, 0, 640, 460); x.strokeStyle = '#b08a3c'; x.lineWidth = 8; x.strokeRect(14, 14, 612, 432); x.textAlign = 'center'; T('별똥별 떨어지기', 84, 58, '#ffd98a'); T('키 120cm 이상 · 한 번에 열두 명', 146, 30); T('안전바가 잠긴 뒤에 출발합니다', 216, 30); T('뭉치 인형은 안고 탈 수 없습니다', 268, 30); T('올라간 좌석 아래에 서지 마십시오', 320, 30); T('직원 외 운행실 출입 금지', 396, 27, '#c86a58'); for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(20,16,14,${.05 + (i % 5) * .04})`; x.fillRect((i * 97) % 640, (i * 53) % 460, 30 + i % 7 * 14, 4 + i % 4 * 3); } s.mk(L => { for (const e of [-1, 1]) L.limb([e * .62, 0, 0], [e * .62, 1.75, 0], .045, .04, 0x4a4c54, { ...RUST, seg: 8 }); L.box(0, .78, -.02, 1.4, 1, .04, 0x2a2e3c, PAINT); }); const f = plate(c, 1.32, .94); f.position.set(0, 1.28, .012); s.root.add(f); s.block(1.4, 1.75, .12); }
    s.spot?.('mt_sign', [0, 1.28, .1], .6, { name: '이용 안내판', verb: '읽기', on: () => !this.demo, act: () => g.say(this.over ? '“뭉치 인형은 안고 탈 수 없습니다.” 그 줄만 손톱으로 긁혀 있다.' : '키 120cm 이상, 한 번에 열두 명. 맨 아래에 “뭉치 인형은 안고 탈 수 없습니다”라고 적혀 있다.', 5) });
    // 안전바: 좌석 고리에 달려 함께 오르내린다. 평소에는 들려 있다
    this.bars = [0, 2, 9].map((n, i) => { const a = n / 12 * TAU, arm = q.pivot(0, 0, 0), p = q.pivot(0, 1.95, 2.1, arm); arm.rotation.y = a; q.root.remove(arm); this.tower.ring.add(arm); q.mk(L => { for (const e of [-1, 1]) L.loft([[e * .24, 0, 0], [e * .26, -.08, .42], [e * .24, -.62, .62], [e * .2, -1, .5]], .035, 0xb08a3c, { ...PAINT, seg: 7 }); L.limb([-.2, -1, .5], [.2, -1, .5], .045, .045, 0x1c1a1c, { mat: 'fabric', seg: 8 }); }, p); p.rotation.x = -1.5; return { p, a, x: -1.5, v: 0, want: -1.5 }; });
    // 등 뒤의 뿌연 불빛: 앞에 앉은 것의 윤곽만 보이게 한다
    const M = g.spark.clone(); M.color.setHex(0xffc48a); M.opacity = 0; M.fog = false; this.haze = new g.THREE.Sprite(M); this.haze.scale.setScalar(9); this.haze.visible = false; g.scene.add(this.haze);
    this.breath = g.loop('wind_steel', { bus: 'machine', ref: 14, solid: false, send: .4 }).at(TOWER.x, TOWER.y + 18, TOWER.z); g.nav.clear();
  }
  at(h = 1) { return { x: TOWER.x, y: TOWER.y + h, z: TOWER.z }; }
  snd(name, o = {}) { const p = o.at ?? this.at(this.tower.h + .6); return this.g.shot(name, { bus: 'machine', x: p.x, y: p.y, z: p.z, gain: .8, ref: 9, solid: false, send: .55, ...o, at: undefined }); }
  once(k, at, fn) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); fn(); } }
  // 좌석을 움직이는 손: 바라는 빠르기를 정한다
  drive(v, a = 4) { this.pull = { v, a }; this.tower.guide ??= () => ({ ...this.pull, hit: s => this.slam(s) }); }
  free() { this.tower.guide = null; this.pull = null; }
  slam(v) { const g = this.g, k = clamp(v / 14, 0, 1.2); if (k < .15) return this.snd('lock', { cut: 1, gain: .6 }); const near = clamp(1 - hypot(g.eye.x - TOWER.x, g.eye.z - TOWER.z) / 45, 0, 1); this.snd('slam', { cut: 0, gain: .7 + .8 * k, rate: .42, ref: 20 }); this.snd('tower_moan', { cut: 3, gain: .7 * k, ref: 18 }); g.quake = max(g.quake ?? 0, 1.7 * k * near); g.rides.dust(TOWER.x, TOWER.y, TOWER.z, 1.5 * k); g.rides.sparks(TOWER.x + 2, TOWER.y + .4, TOWER.z, 26); this.shake = .05 * k; }
  told() { return { [UNSEEN]: '', [NEAR]: '평범하게 멈춰 있는 놀이기구를 둘러본다', [SOUND]: '줄이 저 혼자 감기는 소리가 난다', [SEAT]: '아무도 타지 않은 좌석의 안전바가 내려온다', [LIGHTS]: '좌석이 멋대로 오르내리고 조명이 어긋난다', [SHAPE]: '무언가를 싣고 좌석이 내려온다', [NOTICED]: '뭉치가 몸을 일으켜 이쪽을 찾는다', [CHASE]: '쫓아온다. 놓치면 좌석을 타고 올라가 내려다본다', [DONE]: '끝났다' }[this.i]; }

  began = {
    [NEAR]() { this.walked = 0; this.was = null; },
    [SOUND]() { this.rest(); this.calmOthers(); this.foe?.load?.(); },
    [SEAT]() { this.g.say('감기는 소리가 멎었다. 아무도 타지 않은 좌석에서 안전바가 덜컹거린다.', 4.5); },
    [LIGHTS]() { const g = this.g; this.rest(); this.lamps = [['mt_a', 0, 0xffb070], ['mt_b', 2.1, 0xffd0a0], ['mt_c', 4.2, 0xff8060]].map(([id, a, color]) => g.light(id, { ...ringAt(a, 5.2, 2.2), color, power: .9, own: 1 })); this.flick = 0; },
    [SHAPE]() { const g = this.g, m = this.m, p = g.player.body; this.a = atan2(p.x - TOWER.x, p.z - TOWER.z) + .5 * (Math.random() < .5 ? -1 : 1); m.appear(ringAt(this.a, SEATR, this.tower.h), 'idle', { debut: true, life: 0, stage: 2, yaw: this.a }); m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; if (m.actor) m.actor.sit = 1; this.calmOthers(); this.rest(); const b = this.a, L = this.lamps[0]; Object.assign(L, { x: TOWER.x + sin(b) * 1.25, z: TOWER.z + cos(b) * 1.25, color: 0xffd8a8, power: 0 }); m.sing('groan', { gain: .7, rate: .5, ref: 22, solid: false }); },
    [NOTICED]() { const m = this.m; this.bright(); m.sing('bear_growl', { cut: 1, gain: 1, rate: .8, ref: 14, solid: false }); this.heard = { ...this.g.player.body }; },
    [CHASE]() { const g = this.g, m = this.m; this.loose(m); this.free(); this.climbed = 0; this.climbIn = 16; this.ph = ''; this.calm = 0; m.life = 0; m.limit = 1e6; g.hint('meet_chase', '네 발로 달리지만 방향을 잘 바꾸지 못한다. 난간과 기둥을 끼고 돌거나, 지붕 아래로 숨자.'); },
    [DONE]() { const g = this.g, m = this.m; this.lights(0); this.free(); if (m) { this.loose(m); if (m.live && m.mode !== 'grab') { m.life = 0; m.limit = 40; m.enter('leave'); } } this.m = null; g.events?.rest(40); g.cast?.rest(70); g.scares.rest(30); if (g.story) { g.save?.(); g.after(3.5, () => g.say('발소리가 멀어졌다. 놓친 것이지, 끝난 것이 아니다. 지금은 인형의 집으로 가는 길이 비어 있다.', 6)); } },
  };
  lights(v) { if (!v) { for (const id of ['mt_a', 'mt_b', 'mt_c']) this.g.unlight(id); this.lamps = null; } }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, d = dT(g.player.body); this.t += dt; this.gear(dt, d); if (g.act === 'gala') return; if (this.demo) this.watch(dt); if (this.over && !this.demo) return; if (this.i >= SHAPE && this.i < DONE) { const m = this.m; if (!m || !m.live) return g.frozen || this.lost(); if (g.events?.ending) return this.to2(DONE); } if (g.frozen) return;
    if (this.i >= SOUND && this.i < NOTICED && d > MEET.far + 10 && !this.demo) return this.reset('떠남'); this[['wait', 'near', 'sound', 'seat', 'broken', 'shape', 'notice', 'chase', 'none'][this.i]](dt, d);
  }
  none() {}
  to2(n) { while (this.i < n) { this.i++; } this.i = n - 1; return this.to(n); }
  // 멀어졌거나 붙잡혔다. 다시 다가오면 이어진다
  reset(why) { const m = this.m, g = this.g; if (this.i === SHAPE) this.bright(); this.quick = this.i >= SHAPE || this.quick; if (m) { this.loose(m); if (m.live && m.mode !== 'grab') m.vanish(); } this.m = null; this.lights(0); this.drive(-2.4); this.sink = 1; this.wait1 = g.time + 9; for (const b of this.bars) b.want = -1.5; this.back(NEAR, why); }
  lost() { const m = this.m; if (m) this.loose(m); if (this.demo) return this.ended(); this.s.bout = (this.s.bout ?? 0) + 1; if (this.s.bout >= 2 && this.i >= CHASE) { this.m = null; return this.to(DONE); } this.reset('놓침'); }
  dropped() { if (this.i < SHAPE || this.over || !this.m) return; if (this.i === SHAPE) this.bright(); const m = this.m; this.ph = ''; this.loose(m); this.free(); if (this.tower.h > .1) { this.drive(-3); this.sink = 1; } }

  wait(dt, d) { if (this.live && d < MEET.near && !this.g.opening && !this.crowded) this.to(NEAR); }
  // 처음에는 아무 일도 없다. 주변을 돌아볼 시간을 준다
  near(dt, d) {
    const p = this.g.player.body; if (this.was) this.walked += min(1, hypot(p.x - this.was.x, p.z - this.was.z)); this.was = { x: p.x, z: p.z }; if (this.demo) { if (this.t > 5) this.to(SOUND); return; } if (d > MEET.near + 4 || (this.wait1 ?? 0) > this.g.time) { this.t = min(this.t, 2); return; } if (this.crowded) { this.t = 0; return; }
    if (this.t > (this.quick ? 2.5 : MEET.look[0]) && this.walked > (this.quick ? 0 : 9) || this.t > MEET.look[1]) this.to(SOUND);
  }
  // 줄 하나가 튕기고, 권양기가 저 혼자 몇 칸 감긴다. 좌석은 한 뼘 들렸다가 내려앉는다
  sound() {
    this.did ??= new Set(); if (this.t < .05) this.did.clear(); const S = (k, t, ...a) => this.once(k, t, () => this.snd(...a)); S('a', .2, 'tower_moan', { cut: 0, gain: .7, at: this.at(16) }); S('b', 1.7, 'ratchet', { from: [0], gain: .5, rate: .6 }); S('c', 2.5, 'ratchet', { from: [1], gain: .55, rate: .62 }); S('d', 3, 'ratchet', { from: [2], gain: .6, rate: .58 }); this.once('e', 3.3, () => this.drive(.5, 3)); S('f', 3.5, 'tower_moan', { cut: 1, gain: .8 }); this.once('g', 4.1, () => this.drive(-3, 14)); this.once('say', 1, () => this.g.say('기계 소리다. 전기가 끊긴 지 오래된 놀이기구인데, 어디선가 줄이 감기고 있다.', 4.5)); if (this.t > 6) this.to(SEAT);
  }
  // 안전바가 하나씩 저절로 내려와 잠기고, 좌석이 조금씩 돈다
  seat() {
    if (this.t < .05) this.did.clear(); const near = [...this.bars].sort((a, b) => abs(wrap(a.a + this.spin - this.face)) - abs(wrap(b.a + this.spin - this.face))), B = (k, t, b, want) => this.once(k, t, () => { b.want = want; this.snd('squeak', { from: [0, 1, 2], gain: .5, rate: .7, at: this.at(1.6) }); }); this.once('sway', .1, () => { near[0].v = 5; this.snd('rattle', { gain: .4, at: this.at(1.6) }); }); B('b0', 1.4, near[0], 0); B('b1', 2.5, near[1], 0); B('b2', 3.1, near[2], 0); this.once('turn', 3.4, () => { this.turn = .22; this.snd('groan', { cut: 0, gain: .5, rate: .6 }); }); this.once('up', 4.4, () => { this.drive(1.1, 1.2); this.snd('tower_moan', { cut: 1, gain: .8 }); }); this.once('hold', 6.2, () => this.drive(0, 6)); if (this.t > 7 && (this.foe?.ready || this.t > 30)) { if (!this.foe?.ready) { if (this.g.story && this.foe?.failed) return this.to2(DONE); return this.reset('모델'); } this.to(LIGHTS); }
  }
  get face() { const p = this.g.player.body; return atan2(p.x - TOWER.x, p.z - TOWER.z); }
  // 좌석이 울컥거리며 꼭대기까지 올라간다. 위에서 무거운 것이 내려앉는다
  broken(dt) {
    const T = this.tower, g = this.g; if (this.t < .05) { this.did.clear(); this.topT = 0; } const top = T.h > TOWER.top - 4.6; if (!top) this.drive(this.t < 1.2 ? -1.4 : (sin(this.t * 1.9) > .72 ? -1.2 : 5.2 + 1.6 * sin(this.t * 2.7)), 7); else { this.topT += dt; this.drive(0, 9); }
    if (!top && (this.jolt = (this.jolt ?? 0) - dt) < 0) { this.jolt = rnd(.9, 1.7); this.snd('tower_moan', { cut: pick([1, 2]), gain: .7, rate: rnd(.85, 1.1) }); }
    if (top) { this.once('t1', 0, () => { this.top1 = this.t; }); const u = this.t - (this.top1 ?? 0); if (u > .7 && !this.did.has('s1')) { this.did.add('s1'); this.snd('slam', { cut: 1, gain: 1.2, rate: .4, ref: 26 }); this.snd('tread_bear', { cut: 1, gain: 1, rate: .8, ref: 26 }); this.shake = .05; g.rides.dust(TOWER.x, TOWER.y + 3, TOWER.z, .6); } if (u > 1.7 && !this.did.has('s2')) { this.did.add('s2'); this.snd('slam', { cut: 0, gain: 1.1, rate: .45, ref: 26 }); this.shake = .07; g.say('꼭대기에서 무거운 것이 내려앉았다. 줄이 팽팽하게 떤다.', 4.5); } if (u > 3.4) { const m = this.foe; if (this.crowded) return; if (m.live) { m.vanish(); return; } this.m = m; this.to(SHAPE); } }
  }
  // 등 뒤의 불빛을 가린 채 내려온다. 인형처럼 앉아 있다가 고개만 돈다
  shape(dt) {
    const T = this.tower, m = this.m, h = T.h, g = this.g; if (this.t < .05) this.did.clear(); if (!this.did.has('stop')) { const v = h > 14 ? -7 - 2 * sin(this.t * 1.7) : h > MEET.hang + 2 ? -2.8 : -1.1; this.drive(sin(this.t * 2.3) > .86 && h > 9 ? .3 : v, 6); if ((this.jolt -= dt) < 0) { this.jolt = rnd(1, 2); this.snd('tower_moan', { cut: pick([1, 2]), gain: .6, rate: rnd(.8, 1) }); } if (h < MEET.hang) { this.did.add('stop'); this.stopT = this.t; this.drive(0, 9); this.snd('lock', { cut: 1, gain: 1, rate: .7 }); this.shake = .035; } return; }
    const u = this.t - this.stopT; if (u > 1.1 && !this.did.has('look')) { this.did.add('look'); m.looks = true; m.sing('rabbit_cloth', { gain: .8, rate: .55, ref: 10 }); } if (u > 2.4 && !this.did.has('growl')) { this.did.add('growl'); m.sing('bear_growl', { cut: 0, gain: .7, rate: .7, ref: 12, solid: false }); } if (u > 3.4 && !this.did.has('cut')) { this.did.add('cut'); this.snd('switch', { cut: 2, gain: 1, rate: .6 }); this.dark = 1; g.flick = max(g.flick ?? 0, .5); } if (u > 3.9) this.drive(-13, 26); if (u > 3.9 && h <= .01 || u > 8) { this.dark = 0; this.to(NOTICED); }
  }
  // 바닥에 닿으면 몸을 일으킨다. 두리번거리다가 제 눈으로 찾아낸다. 못 보면 마지막으로 소리가 난 쪽을 살핀다
  notice(dt) {
    const m = this.m, b = m.body, g = this.g; if (this.t < .05) this.did.clear(); this.drive(0); if (m.mode === 'aboard') { if (this.t > 1.5) { this.loose(m); m.enter('alert', { goal: { ...this.heard }, go2: true, for: 2.6 }); m.home = { ...ringAt(this.a, 6) }; this.free(); m.eyes.sus = 1.2; } return; } const see = this.t > 1.9 && !m.tracking && this.sight(m, 40) && m.d < 34 && abs(wrap(m.head - atan2(g.player.body.x - b.x, g.player.body.z - b.z))) < 1.2; if ((see || m.tracking || this.t > 9) && g.cine.out(this)) { if (see) m.spotted(true); if (m.tracking || this.t > 9) this.to(CHASE); }
  }

  // ── 두뇌가 부른다 (brain.js의 lured, aboard) ──
  lead(m, dt) {
    if (m !== this.m) return m.calmDown(); const T = this.tower, b = m.body; if (m.mode === 'aboard') { Object.assign(b, ringAt(this.a, SEATR, T.h), { vy: 0, grounded: true }); m.v = m.spin = 0; m.aboard = true; if (this.i === SHAPE || this.i === NOTICED) { m.act = this.i === NOTICED && this.t > .3 ? 'watch' : 'idle'; m.yaw = this.i === NOTICED ? m.yaw + clamp(wrap(this.face - m.yaw), -dt * 1.6, dt * 1.6) : this.a; if (m.actor && this.i === SHAPE) m.actor.sit = 1; m.cock = this.t % 5 > 3.4 ? .6 : 0; return; } return this.lookout(m, dt); }
    // 좌석까지 걸어가 올라탄다
    m.act = 'watch'; const q = this.go; this.climbT += dt; if (m.sees || this.climbT > 14 || T.h > .3) return this.off(m); if (m.travel(q, m.k.seek * 1.15, dt) || hypot(b.x - q.x, b.z - q.z) < 1) { this.a = atan2(b.x - TOWER.x, b.z - TOWER.z); m.staged = true; m.enter('aboard'); this.ph = 'up'; this.pt = 0; this.climbed++; m.sing('bear_growl', { cut: 1, gain: .8, rate: .8, ref: 10 }); this.snd('tower_moan', { cut: 1, gain: .9 }); this.g.hint('meet_up', '좌석을 타고 올라간다. 위에서 내려다보며 찾고 있다. 지붕 아래나 벽 뒤에 붙어 움직이지 말자.'); }
  }
  // 위에서 내려다본다. 실제로 가려지지 않은 곳만 보인다
  lookout(m, dt) {
    const g = this.g, T = this.tower, b = m.body, p = g.player.body; this.pt += dt; m.act = 'watch'; if (this.ph === 'up') { this.drive(3.4, 3); if (T.h > MEET.climb) { this.ph = 'scan'; this.pt = 0; this.drive(0, 8); this.yaw0 = m.yaw; this.eye2 = 0; } return; }
    if (this.ph === 'scan') { this.drive(0, 8); const a = this.yaw0 + sin(this.pt * 1.05) * 2.4; m.yaw += clamp(wrap(a - m.yaw), -dt * 1.8, dt * 1.8); m.gaze = { x: b.x + sin(m.yaw) * 14, y: TOWER.y, z: b.z + cos(m.yaw) * 14 }; const da = abs(wrap(atan2(p.x - b.x, p.z - b.z) - m.yaw)), L = hypot(p.x - b.x, p.z - b.z), mv = hypot(g.player.vx, g.player.vz), see = !g.hidden && L < 42 && da < .8 && clear(g.world, { x: b.x + sin(m.yaw), y: b.y + 1.2, z: b.z + cos(m.yaw) }, { x: p.x, y: p.y + 1.45, z: p.z }, { skip: c => c.id === 'play' || c.id === 'tower_deck' || c.type === 'cyl' && c.r < .22 }); this.eye2 = clamp(this.eye2 + dt * (see ? (g.torchOn ? 1.6 : .5) + (mv > 4 ? 1.4 : mv > 1 ? .5 : 0) : -.5), 0, 1.1); if (this.eye2 >= 1) { this.found = { x: p.x, y: p.y, z: p.z }; m.gaze = null; m.sing('bear_growl', { cut: 2, gain: 1.2, ref: 16, solid: false }); this.ph = 'down'; this.pt = 0; } else if (this.pt > MEET.scan) { this.found = null; this.ph = 'down'; this.pt = 0; } return; }
    if (this.pt < .35) return this.drive(0); this.drive(this.found ? -12 : -5, 16); if (T.h <= .02) { this.off(m); if (this.found) { m.mem = { ...this.found, vx: 0, vz: 0 }; m.lastSaw = m.life; if (this.sight(m)) m.spotted(true); else { m.enter('probe', { goal: { ...this.found, loud: 1 }, there: 0 }); m.eyes.sus = 2; } } else m.seekFrom(m.mem ?? { ...b }, .5); }
  }
  off(m) { this.ph = ''; this.loose(m); this.free(); this.climbIn = 18; if (m.mode === 'aboard' || m.mode === 'lured') m.enter('alert', { goal: null, go2: false, for: .6 }); }
  chase(dt, d) {
    const m = this.m, g = this.g, b = m.body; if (this.ph === 'up' || this.ph === 'scan' || this.ph === 'down') { if (m.mode !== 'aboard') this.off(m); return; } if (this.ph === 'go') { if (m.mode !== 'lured') this.ph = ''; else return; } this.climbIn -= dt; if (m.mode === 'leave') { this.calm += dt; if (this.calm > 2 && !this.demo) this.to(DONE); return; }
    // 놓쳤다. 탑이 가까우면 올라가서 찾고, 두 번 올라가도 못 찾으면 물러난다
    const hunting = m.mode === 'search' || m.mode === 'alert' || m.mode === 'probe' || IDLE.has(m.mode); if (hunting && !m.sees && this.climbIn < 0 && this.climbed < MEET.climbs && dT(b) < 42 && m.t > 2.5 && this.tower.h < .1 && !this.tower.job && !this.tower.dead) { const a = atan2(b.x - TOWER.x, b.z - TOWER.z), q = g.nav.at(ringAt(a, 3.4), 1.6) ?? ringAt(a, 3.4); this.go = { x: q.x, y: q.y, z: q.z }; this.ph = 'go'; this.climbT = 0; m.enter('lured'); return; }
    this.calm = m.tracking ? 0 : this.calm + dt; if (this.demo) return; if (IDLE.has(m.mode) && (this.climbed >= MEET.climbs || dT(b) >= 42 || this.tower.dead) && this.calm > 3 || this.t > MEET.tire && !m.tracking || this.calm > 60 || m.d > 85) this.to(DONE);
  }
  // 이 사건을 건너뛰고 후반까지 간 경우: 압착기 사건이 뭉치를 넘겨받는다
  skip() { if (this.over || this.demo || !this.g.story || this.i >= SHAPE) return; this.free(); this.i = DONE; this.keep(); }
  // 첫 추격의 뭉치는 변이하지 않는다. 좌석을 떨어뜨려 맞히면 잠깐 멈출 뿐이다 (mutate.js의 hit가 묻는다)
  shrug(m, o) { if (this.over || !this.m || m !== this.m) return false; if (this.i === CHASE && !this.ph && (this.dazed ?? 0) < this.g.time) { this.dazed = this.g.time + 9; m.wait = 4; m.v = 0; m.dash = m.coil = 0; m.sing('bear_growl', { cut: 2, gain: 1.2, rate: .7, ref: 14, solid: false }); this.g.say('좌석에 맞고도 다시 일어선다. 잠깐 멈췄을 뿐이다.', 4); } return true; }

  // ── 장치의 움직임, 조명 ──
  gear(dt, d) {
    const g = this.g, T = this.tower, i = this.i, soft = comfort.steady || comfort.soft; if (this.sink && T.h <= .02) { this.sink = 0; this.free(); } if (d > 90 && !this.on && !this.demo) return; for (const b of this.bars) { b.v += ((b.want - b.x) * 26 - b.v * 3.2) * dt; b.x += b.v * dt; if (b.want === 0 && b.x > .04) { if (b.v > 1.2) this.snd('lock', { cut: 1, gain: .9, rate: .8, at: this.at(T.h + 1.4) }); b.x = .04; b.v *= -.2; } b.p.rotation.x = b.x; }
    if (this.turn && i >= SEAT && i < NOTICED) { this.spin += this.turn * dt * (i === SHAPE ? 0 : 1); } T.ring.rotation.y = this.spin; if (this.shake > .001) { T.lean = this.shake * sin(g.time * 17); T.pose(); this.shake *= Math.exp(-dt * 2.4); }
    this.breath.set(i === LIGHTS || i === SHAPE ? .55 : i === CHASE && this.ph && this.ph !== 'go' ? .4 : d < 40 && !this.over ? .12 : 0, 1.5); let want = 1; if (i === SOUND) want = this.t > 3.3 && this.t < 3.7 ? .3 : 1; else if (i === SEAT) want = .75; else if (i === LIGHTS) want = soft ? .5 : this.blip(2.1) ? 1.1 : .12; else if (i === SHAPE) want = this.dark ? 0 : .1; else if (i === NOTICED) want = .35; else if (i === CHASE) want = .6; this.glow += clamp(want - this.glow, -dt * 9, dt * 7); this.dim(this.glow); if (this.shaded || i === SHAPE) { const to = i === SHAPE ? (this.dark ? .12 : .6) : 1; this.shaded = true; g.shade = (g.shade ?? 1) + (to - (g.shade ?? 1)) * min(1, dt * (to < 1 ? 3 : 1.6)); if (to === 1 && g.shade > .99) { g.shade = 1; this.shaded = false; } } // 하늘은 그대로 두고 둘레만 어두워져 몸의 윤곽만 보인다
    { const H = this.haze, M = H.material, to = i === SHAPE && !this.dark ? .62 : 0; M.opacity += (to - M.opacity) * min(1, dt * (this.dark ? 16 : 2.5)); H.visible = M.opacity > .01; if (H.visible && this.m) { const b = this.m.body, e = g.eye, L = hypot(b.x - e.x, b.y - e.y, b.z - e.z), k = 1 + 2.6 / max(4, L); H.position.set(e.x + (b.x - e.x) * k, e.y + (b.y + 1.3 - e.y) * k, e.z + (b.z - e.z) * k); } }
    if (this.lamps) this.lamps.forEach((L, n) => { let to = 0; if (i === LIGHTS) to = (soft ? .6 : this.blip(1.3 + n * .7, n * 3) ? 1.3 : .1); else if (i === SHAPE) { to = this.dark ? 0 : n ? 0 : 8; if (!n) L.y = TOWER.y + T.h + 1.5; g.scares.power = this.dark ? 0 : .06; if (!g.story) g.torchDim = g.scares.power; } else if (i >= NOTICED) to = n ? .8 : .5; L.power += (to - L.power) * min(1, dt * 10); if (i !== SHAPE && n === 0 && i >= NOTICED) L.y = TOWER.y + 2.6; });
  }
  blip(r, s = 0) { const n = Math.floor(this.t * r), v = sin(n * 12.9898 + s) * 43758.5; return v - Math.floor(v) > .42; } // 1초에 세 번을 넘지 않는다

  // ══ 맵 둘러보기 ══
  stopAll() { const g = this.g, m = this.demo?.m, T = this.tower; if (m) { this.loose(m); m.air = null; m.rage = 0; } this.lights(0); this.free(); T.job = null; T.h = 0; T.v = 0; T.pose(); this.i = UNSEEN; this.t = 0; this.m = null; this.ph = ''; this.dark = 0; this.sink = 0; this.turn = 0; this.spin = 0; this.did = new Set(); this.glow = 1; this.dim(1); this.quick = 0; this.wait1 = 0; this.jolt = 0; this.shake = 0; this.climbed = 0; g.shade = 1; this.s.bout = 0; for (const b of this.bars) { b.x = b.want = -1.5; b.v = 0; } g.shade = 1; this.bright(); }
  bright() { const g = this.g; g.scares.power = 1; if (!g.story) g.torchDim = 1; }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), D = this.demo, m = D.m, T = this.tower, spot = { x: 206.5, z: 97.6 }; this.stand(spot, atan2(-(TOWER.x - spot.x), -(TOWER.z - spot.z))); this.did = new Set(); if (goal === NEAR) { this.to(NEAR); return this.sync(); } this.i = goal === SHAPE ? LIGHTS : goal - 1; if (goal >= LIGHTS) { for (const b of this.bars) b.x = b.want = 0; this.turn = .22; } if (goal >= SHAPE) { this.i = LIGHTS - 1; this.to(LIGHTS); this.m = m; T.h = TOWER.top - 4.3; T.pose(); }
    if (goal >= NOTICED) { this.to(SHAPE); T.h = MEET.hang; this.did.add('stop').add('look').add('growl'); this.stopT = -3.2; T.pose(); if (goal === NOTICED) { this.t = .06; return this.sync(); } T.h = 0; T.pose(); this.free(); this.to(NOTICED); this.t = 1.6; this.loose(m); m.enter('alert', { goal: { ...this.g.player.body }, go2: true, for: 2 }); m.home = ringAt(this.a, 6); this.to(CHASE); m.spotted(true); return this.sync(); } this.to(goal);
  }
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('bear', 0); g.mut.tune(m); this.stand({ x: 224, z: 97 }, atan2(12, 13)); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.ui.say('별똥별 떨어지기 주변을 둘러본다. 잠시 뒤 장치가 저 혼자 움직이기 시작한다.', 6); }
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const T = this.tower, i = this.i, D = this.demo, m = D.m, top = { x: TOWER.x, y: TOWER.y + min(T.h + 1.2, 22), z: TOWER.z }; if (i === NEAR) { D.spot ??= { x: 203.6, y: 4.1, z: 94.6 }; if (H.walk(D.spot, 2)) { H.stop(); H.look(top); } return true; } D.spot = null; if (i < SHAPE) { H.stop(); H.look(top, 2.4); return true; } if (i < CHASE) { H.stop(); H.look(H.chest(), 4); return true; } if (this.ph && this.ph !== 'go') { H.stop(); H.look(H.chest(), 3); return true; } if (this.t > .3 && this.t < 4.6) H.flee(6); else { H.stop(); H.look(H.chest(), 3); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE) { if (m.mode === 'chase' && (m.d < 2.6 || this.t > 5)) { m.lose(); this.climbIn = 0; m.t = 3; } if (this.t > 34) this.ended(); } }
}
