// 환상의 회전목마를 움직인다: 도는 판과 탈것, 태우고 내리기, 운영실 제어판, 비치는 거울, 별자리 퍼즐, 기둥 아래의 기계실
// 모양은 world/carousel.js, steeds.js, merry.js, 그림은 world/carouselart.js, 폐허의 사건과 숨은 이상 현상은 carouselhaunt.js, 글은 data/story.js. 진행은 g.state.carousel에 저장한다
import * as THREE from 'three';
import { shape, plate } from './shape.js';
import { Kit } from './objects.js';
import { Haunt } from './carouselhaunt.js';
import { BOB } from '../world/merry.js';
import { DECK, GROUND, HUB, NEST, NEST_AT, RIDE_R, BOOTH, SHED, TICKET, SHOP, SHOW, PHOTO, CUPS, DOORS, K, place, face } from '../world/carousel.js';
import { CONS, drawCon } from '../world/carouselart.js';

const { sin, cos, hypot, max, min, abs, PI, sign, floor } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => max(a, min(b, v)), wrap = a => Math.atan2(sin(a), cos(a));
const PAINT = { mat: 'paint' }, CLOTH = { mat: 'fabric' }, RUST = { mat: 'rust' }, CER = { mat: 'ceramic' }, WOOD = { mat: 'wood' }, GLASS = { mat: 'glass' };
// 조절하는 곳
export const CAROUSEL = {
  wait: 22, run: 50,           // 정상: 손님을 태우는 시간과 도는 시간(초)
  top: .62,                    // 가장 빠를 때의 속도(초당 라디안). 한 바퀴에 약 10초
  up: 6, down: 8,              // 다 빨라지기까지, 멈추기까지(초)
  notch: [0, .22, .42, .62],   // 운영실 속도 조절 레버의 네 칸
  start: [3, 0, 0, 1, 2, 3],   // 폐허에서 천장 별자리가 처음 놓인 방향. 답은 carouselart.js의 CONS
  loud: 16,                    // 폐허에서 돌아가는 회전목마 소리가 들리는 거리(m). 몬스터도 듣는다
};
const FLOOR = GROUND + .05, SKYVIEW = 0;

export class Carousel {
  constructor(g) {
    this.g = g; const M = this.M = g.view.merry, s = this.s = g.state.carousel ??= { v: 0 }; M.owner = this; M.phone = g.phone; s.h ??= {}; this.free = !g.story; this.time = 0; this.w = 0; this.want = 0; this.rate = CAROUSEL.top / CAROUSEL.up; this.job = null; this.hold = false; this.riding = null; this.cy = { st: 'board', t: 6 }; this.cupW = 0; this.ticks = []; this.level = { music: 0, speed: 1 }; this.jobSeen = 0; this.sel = s.sel ?? 0; this.ch = 0; this.beatIn = 0; this.noiseIn = 0; this.nestT = 0;
    M.rot = 0; for (const m of M.mounts) { Object.assign(m, { turn: 0, look: 0, nod: 0, dip: 0, roll: 0, sway: 0, dy: 0, free: null, still: 0, to: null }); m.hold.visible = true; }
    // 탈것마다의 충돌체. 넓은 자리에 등록한 뒤 실제 크기로 줄여, 판이 돌아도 같은 칸에서 찾을 수 있게 한다
    this.solid = M.mounts.map(m => { const c = g.world.add({ type: 'cyl', id: 'play', x: 0, z: 0, r: 14, y0: DECK, y1: DECK + 2.2 }); c.r = m.def.coach ? .95 : m.def.ring ? .4 : .46; return c; }); this.fresh = this.normal; this.dress(true); this.blocks();
    this.sounds(); this.booth(); this.shed(); this.nest(); this.rides(); this.around(); this.haunt = new Haunt(this); M.prepare(g.phone);
  }
  get normal() { return this.free ? !!this.g.veil?.on : this.g.act === 'gala'; }
  get live() { return this.normal || this.free || this.g.flag('powered'); }                 // 전기가 들어오는지
  get near() { const p = this.g.player.body; return hypot(p.x, p.z); }
  get inNest() { const p = this.g.player.body; return p.y < 0 && p.y > -4 && hypot(p.x, p.z) < 9; }
  // 정상과 폐허가 바뀔 때: 별자리와 비밀 문, 탈것의 자세
  dress(first) {
    const s = this.s, M = this.M; s.cons ??= [...CAROUSEL.start]; M.cons.forEach((c, i) => { c.goal = this.fresh ? CONS[i].answer : s.cons[i]; c.turn = c.goal; }); M.open = this.fresh ? 0 : s.open ? 1 : 0; this.openT = M.open; if (first) return;
    this.want = this.w = 0; this.job = null; this.cy = { st: 'board', t: 6 }; M.rot = 0; for (const m of M.mounts) { Object.assign(m, { turn: 0, look: 0, nod: 0, dip: 0, roll: 0, sway: 0, dy: 0, free: null, still: 0, to: null }); m.hold.visible = true; } this.haunt?.clear(); this.blocks(); this.g.nav?.clear(); this.paint?.();
  }
  kit(id, x, y, z, yaw = 0, { range = 34, ruin = 0 } = {}) { const g = this.g, k = new Kit(g, { id, at: [x, z], yaw }), c = g.culls.at(-1); k.y = k.root.position.y = y; c.y = y + 1; c.range = range; if (ruin) c.when = () => !this.fresh; return k; }
  in(q, id, x, y, z, yaw = 0, o) { const p = place(q, x, y, z); return this.kit(id, p[0], p[1], p[2], q.yaw + yaw, o); }

  // ── 돌리기 ──
  // 판을 da만큼 돌린다. 판 위에 서 있는 사람은 함께 실려 간다
  turn(da) {
    const M = this.M, g = this.g, p = g.player, b = p.body; M.rot += da; if (!da) return; const r = hypot(b.x, b.z);
    if (this.riding || this.hold) p.yaw += da; else if (r < RIDE_R - .1 && r > HUB - .2 && abs(b.y - DECK) < .4 && b.grounded !== false && !g.hidden) { const c = cos(da), n = sin(da), x = b.x, z = b.z; b.x = x * c + z * n; b.z = -x * n + z * c; p.yaw += da; }
  }
  blocks() { this.M.mounts.forEach((m, i) => { const c = this.solid[i], q = this.M.at(m); c.x = q.x; c.z = q.z; c.enabled = m.hold.visible && !(this.riding?.m === m); }); }
  // 사건과 배전함이 부르는 자동 운전: { sec, top, dir, up, music(0~1), end() }
  drive(o) { this.job = { t: 0, sec: 20, top: CAROUSEL.top, dir: 1, up: CAROUSEL.up, music: .8, ...o }; return this.job; }
  halt(hard, quiet) { const was = abs(this.w); this.job = null; this.want = 0; this.rate = hard ? 1.6 : CAROUSEL.top / CAROUSEL.down; if (this.s.gear) { this.s.gear = 0; this.poseBoard?.(); } if (hard) { this.level.music = 0; this.ride.set(0, .05); if (was > .04 && !quiet) this.g.shot('clang', { x: 0, y: 5, z: 0, cut: 1, gain: .75, ref: 9, bus: 'machine', solid: false }); } }
  motion(dt) {
    const g = this.g, M = this.M, J = this.job, s = this.s; if (this.hold) return; let music = 0, speed = 1;
    if (J) { J.t += dt; const goal = J.t < J.sec ? J.top * J.dir : 0; this.want = goal; this.rate = J.t < J.sec ? J.top / J.up : J.top / (J.down ?? CAROUSEL.down); if (J.steer) { this.want = J.steer(dt); this.rate = 1.6; } music = J.music * (J.t < J.sec ? 1 : clamp(abs(this.w) / .2)); if (J.t >= J.sec && abs(this.w) < .003) { this.job = null; g.nav?.clear(); J.end?.(); } }
    else if (this.fresh) this.cycle(dt);
    else if (this.live && s.power && s.gear) { this.want = CAROUSEL.notch[s.gear]; this.rate = .09; music = .75; if ((this.noiseIn -= dt) < 0) { this.noiseIn = 5; g.noise(CAROUSEL.loud, { x: 0, y: DECK + 1, z: 0 }, 'machine'); } }
    else { this.want = 0; this.rate = max(this.rate, .06); }
    const was = this.w, d = this.want - this.w, step = this.rate * dt; this.w = abs(d) <= step ? this.want : this.w + sign(d) * step; this.turn(this.w * dt); if (was && !this.w) { g.nav?.clear(); this.blocks(); }
    if (!this.fresh) { const k = abs(this.w) / CAROUSEL.top; speed = .5 + k * .34 + sin(this.time * .83) * .045 + sin(this.time * 3.1) * .018; if (this.after > 0) { this.after -= dt; music = max(music, .42 * clamp(this.after / 2)); speed = .46 + sin(this.time * 1.3) * .06; } if (music > .05 && (this.skipIn = (this.skipIn ?? 3) - dt) < 0) { this.skipIn = rnd(1.4, 6); this.skip = rnd(.08, .3); } if (this.skip > 0) { this.skip -= dt; music *= .05; } this.level.music = music; this.ride.set(music, .12); this.ride.speed(speed, .15); } else this.ride.set(0, .4);
  }
  // 정상: 종이 울리고, 돌고, 천천히 멈춘다
  cycle(dt) {
    const g = this.g, c = this.cy, T = CAROUSEL; if (g.opening && !g.opening.s?.in && this.near > 150) return; c.t += dt; this.rate = T.top / T.up;
    if (c.st === 'board') { this.want = 0; if (!c.bell && c.t > T.wait - 5) { c.bell = 1; this.bell(0); if (this.near < 48) this.voice(['곧 출발합니다. 안전봉을 꼭 잡아 주세요.', '회전목마가 출발합니다. 한 손은 봉을, 한 손은 옆 사람을 잡아 주세요.'][c.n ? 1 : 0]); } if (c.t > T.wait) Object.assign(c, { st: 'run', t: 0, bell: 0, n: (c.n ?? 0) + 1 }); }
    else { this.want = c.t < T.run - T.down ? T.top : 0; if (!this.want) this.rate = T.top / T.down; if (!c.bell && !this.want) { c.bell = 1; if (this.near < 40) this.voice('곧 멈춥니다. 완전히 멈출 때까지 앉아 계세요.'); } if (!this.want && !this.w) { Object.assign(c, { st: 'board', t: 0, bell: 0 }); this.bell(1); this.riding && (this.riding.done = 1); } }
  }
  bell(k) { const g = this.g; for (let i = 0; i < (k ? 1 : 2); i++) g.shot('chime', { x: 0, y: 7.5, z: 0, cut: k ? 1 : 0, gain: .5, ref: 9, delay: i * .5, rate: 1.25, bus: 'gala', solid: false }); }
  voice(text) { const g = this.g; if (g.ui.blocking) return; g.after(1.3, () => { g.ui.sub('운영실: ' + text, 3.6); g.shot('voices', { x: BOOTH.x, y: 6, z: BOOTH.z, bus: 'gala', gain: .34, rate: 1.02, length: 3, tone: 2300, ref: 8, solid: false, send: .6, fadeIn: .1, fadeOut: .3, offset: rnd(0, 3) }); }); }

  // ── 타고 내리기 ──
  rides() {
    const g = this.g, me = this; this.M.mounts.forEach((m, i) => {
      const k = this.kit(m.def.id, 0, DECK, 0); k.spot(m.def.id, [0, 1.3, 0], m.def.coach ? .85 : .6, {
        gala: 2, reach: m.def.ring ? 2.2 : 2.6, get name() { return m.def.name; }, on: () => m.hold.visible && !me.haunt.owns(m), get verb() { return me.fresh ? '타기' : '살펴보기'; },
        act: () => { if (!me.fresh) return me.inspect(m); if (abs(me.w) > .02) return g.say('도는 동안에는 탈 수 없다. 종이 울리고 멈출 때까지 기다리자.', 3.5); me.board(m); }, more: () => [],
      }); const e = g.spots.at(-1); e.follow = m.hold; e.shift = [0, m.seat * .8, 0]; m.spot = e;
    });
    if (g.story) { // 7번 말의 안장 밑, 달 마차의 의자 틈
      const m = this.mount('knight'), k = this.kit('ca_saddle', 0, DECK, 0), e = k.spot('ca_saddle', [0, 1, 0], .5, { reach: 2.4, name: '7번 말의 안장 밑', verb: '더듬어 보기', on: () => !me.fresh && !!g.state.docs.includes('ca_ticket') && !k.s.took, act: () => { k.set('took', 1); k.sound('squeak', { from: [0], gain: .3, rate: .8 }); g.give('ca_key'); g.after(2.2, () => { m.to = { look: this.haunt.aim(m).look, rate: .5, hold: 9 }; g.shot('squeak', { ...this.M.at(m), y: 6, from: [3], gain: .3, rate: .6, ref: 3, solid: false }); }); } }); e.follow = m.hold; e.shift = [0, m.seat * .72, 0];
      const c = this.mount('moonCoach'), q = this.kit('ca_seat', 0, DECK, 0), f = q.spot('ca_seat', [0, .8, 0], .55, { reach: 2.8, name: '달 마차의 의자 틈', verb: '더듬어 보기', on: () => !me.fresh && !q.s.took, act: () => { q.set('took', 1); g.give('ca_family'); } }); f.follow = c.hold; f.shift = [0, .62, .5];
    }
  }
  mount(kind) { return this.M.mounts.find(m => m.def.kind === kind); }
  inspect(m) {
    const g = this.g, h = m.def; g.shot('squeak', { ...this.M.at(m), y: DECK + 1.6, from: [rnd(0, 4) | 0], gain: .28, rate: .8, ref: 2.5, solid: false, bus: 'machine' }); m.swayV = .5; const L = { white: '하얀 칠이 벗겨진 자리에 다른 색 칠이 또 있다. 몇 번이나 새로 칠한 말이다.', royal: '왕관의 보석이 전부 빠져 있다. 빠진 자리가 눈처럼 나란하다.', knight: g.has('ca_key') || g.state.got.includes('ca_key') ? '고개를 숙인 기사의 말. 아까보다 고개를 더 든 것 같다.' : '목에 7번 표가 달려 있다. 고개를 깊이 숙이고 있다.', pegasus: '한쪽 날개가 부러져 있다. 부러진 끝이 안쪽에서 바깥쪽으로 밀려 있다.', mane: '갈기가 젖어 있다. 지붕 아래인데.', rose: '안장의 장미가 하나만 시들지 않았다.', moonCoach: '의자에 두 사람이 앉았던 자국이 있다. 하나는 아주 작다.', roseCoach: '문에 달린 작은 종이 흔들린 채 멈춰 있다.' };
    g.say(L[h.kind] ?? (h.ring ? '바깥줄의 말이다. 안장이 따뜻하다.' : '아이들이 타던 자리다. 손잡이만 반들반들하게 닳았다.').replace('바깥줄', h.r > 10 ? '바깥줄' : '안쪽 줄'), 4);
  }
  board(m) {
    const g = this.g, p = g.player, me = this, O = g.opening; if (this.riding || g.mount) return; if (O && (O.s.photo || g.greeter.m.failed)) return O.ride(m);
    this.riding = { m, t: 0, done: 0 }; this.blocks(); g.ui.blink(.35); p.vx = p.vz = 0; p.pitch = 0; p.yaw = this.M.at(m).yaw + PI; g.shot('squeak', { ...this.M.at(m), y: 5.6, from: [6], gain: .3, ref: 4, solid: false, bus: 'machine' }); if (this.cy.st === 'board') this.cy.t = max(this.cy.t, CAROUSEL.wait - 6.5);
    g.mount = { control: i => { p.yaw -= i.look.x; p.pitch = clamp(p.pitch - i.look.y, -1.2, 1.2); }, camera: cam => me.seat(cam, m), update() {}, pick: () => abs(me.w) < .004 && me.riding?.t > .8 ? { kind: 'ride', name: m.def.name, acts: [['E', '내리기', () => me.leave()]] } : null };
    g.say(`${m.def.name}. ${m.def.coach ? '의자가 푹신하다.' : '봉을 잡았다.'} 곧 출발한다.`, 3);
  }
  // 탄 사람의 눈높이. 말의 오르내림이 그대로 전해진다
  seat(cam, m) { const p = this.g.player, v = m.def.coach ? new THREE.Vector3(0, m.seat + .92, .1) : new THREE.Vector3(-.27, m.seat + .84, -.4);   // 봉이 얼굴을 가리지 않게 바깥쪽 뒤로 살짝 기댄다
    m.hold.localToWorld(v); cam.position.copy(v); cam.rotation.set(p.pitch, p.yaw, sin(this.M.rot * BOB + m.def.phase) * .008 * clamp(abs(this.w) * 3), 'YXZ'); }
  leave() {
    const g = this.g, R = this.riding, p = g.player; if (!R) return; const q = this.M.at(R.m), r = q.r > 10 ? 12.65 : 9.45, yaw = p.yaw, pitch = p.pitch; this.riding = null; g.mount = null; g.ui.blink(.3); p.teleport({ x: sin(q.a) * r, y: DECK + .02, z: cos(q.a) * r, yaw }); p.pitch = pitch; this.blocks(); g.shot('step_wood', { ...g.ear(), gain: .4, bus: 'machine' });
    if (R.done && !this.s.rode) { this.s.rode = 1; g.dirty(); g.after(1.4, () => g.say('내리고 나서 세어 보니, 도는 동안 나를 보던 말이 한 마리 있었다.', 4.5)); }
  }

  // ── 소리 ──
  sounds() {
    const g = this.g, at = { x: 0, y: 7.6, z: 0 }; this.ride = g.loop('gala_ride', { bus: 'machine', ref: 11, roll: 1.2, send: .6, solid: false, vary: 0, whole: true }).at(at.x, at.y, at.z); this.gear = g.loop('gears', { bus: 'machine', ref: 7, send: .4, solid: false }).at(0, 4.8, 0); this.motor = g.loop('motor', { bus: 'machine', ref: 6, send: .4, solid: false }).at(0, 5, 0); this.drip = g.loop('drips', { bus: 'machine', ref: 5, send: .7, solid: false }).at(6, 5, -5); this.organ = g.loop('gala_ride', { bus: 'machine', ref: 3, send: .8, solid: false, vary: 0, whole: true }).at(-4.4, .2, 1.6); this.tune = g.sound.gala?.tunes?.[2]; this.hush = 0;
  }
  noises(dt) {
    const g = this.g, M = this.M, k = clamp(abs(this.w) / CAROUSEL.top), d = this.near, old = !this.fresh, under = this.inNest; this.gear.set(d < 70 ? k * (old ? .6 : .2) : 0, .4); this.gear.speed(.45 + k * (old ? .3 : .5), .3); this.motor.set(d < 60 ? k * (old ? .34 : .16) : 0, .4); this.motor.speed(.6 + k * .3, .3); this.drip.set(old && d < 24 && !under ? .3 : 0, 1.5);
    if (this.tune) { if (this.hush > 0) this.hush -= dt; const v = this.hush > 0 ? 0 : this.fresh ? .42 + .58 * k : 1; this.tune.gain += (v - this.tune.gain) * min(1, dt * (this.hush > 0 ? 30 : 2.5)); }
    // 말이 꼭대기를 지날 때마다 봉과 크랭크에서 작은 쇳소리가 난다. 가까운 말일수록 잘 들린다
    this.beatIn -= dt; if (k > .06 && d < 34) for (const m of M.mounts) { if (m.def.coach || !m.def.amp) continue; const c = cos(M.rot * BOB + m.def.phase), up = m.was > 0 && c <= 0; m.was = c; if (!up || this.beatIn > 0) continue; const q = M.at(m), e = hypot(q.x - g.eye.x, q.z - g.eye.z); if (e > 13) continue; this.beatIn = old ? .5 : .32; if (old) g.shot(Math.random() < .7 ? 'squeak' : 'ratchet', { x: q.x, y: DECK + 3, z: q.z, from: [m.def.no % 4], length: .7, gain: .3 * clamp(1.3 - e / 13), rate: rnd(.5, .72), ref: 3, solid: false, bus: 'machine' }); else g.shot('lock', { x: q.x, y: DECK + 3, z: q.z, cut: 0, gain: .075, rate: 1.9 + (m.def.no % 5) * .08, ref: 3, solid: false, bus: 'machine' }); }
  }

  // ── 잠긴 문 두 개 ──
  door(id, q, D, h, { key, name, open, locked, gala, card }) {
    const g = this.g, s = this.s, side = D.side === 'right', o = place(q, side ? q.w / 2 : 0, 0, side ? 0 : q.d / 2), F = { x: o[0], z: o[2], yaw: q.yaw + (side ? PI / 2 : 0) }, H = this.in(F, id, D.at - D.w / 2, FLOOR, -.1, 0, { range: 60 }), leaf = H.pivot(0, 0, 0);
    H.mk(L => { L.box(D.w / 2, 0, 0, D.w - .02, D.h, .06, h, WOOD).box(D.w / 2, 1.25, .034, D.w * .62, .66, .012, 0x2c3640, GLASS).box(D.w / 2, .2, .034, D.w * .66, .74, .02, K.gold, PAINT).box(D.w / 2, .24, .042, D.w * .6, .66, .02, h, WOOD).limb([D.w - .12, .98, .02], [D.w - .12, .98, .1], .02, .02, K.gold, PAINT).ball(D.w - .12, .98, .11, .035, K.gold, PAINT).limb([D.w - .12, .98, -.02], [D.w - .12, .98, -.1], .02, .02, K.gold, PAINT).ball(D.w - .12, .98, -.11, .035, K.gold, PAINT); }, leaf);
    let lamp = null; if (card) { H.mk(L => L.box(D.w + .22, 1.1, .16, .13, .2, .06, 0x24282c, PAINT)); lamp = this.lamp(H, D.w + .22, 1.24, .2, .014); }
    const wall = H.block(D.w, D.h, .12, D.w / 2, 0), opened = () => this.free || this.fresh ? !!H.t0 : !!s[id]; let t = opened() ? 1 : 0; const pose = () => { leaf.rotation.y = -t * 1.75; wall.enabled = t < .25; lamp?.(s[id] ? 0x50e070 : this.live ? 0xe04030 : 0x301410); }; pose();
    const e = H.spot(id, [D.w / 2, 1.05, 0], .62, { gala: 2, reach: 2.4, name, get verb() { return opened() ? '닫기' : '열기'; }, act: () => {
      if (!this.free && this.fresh) { H.sound('door_open', { from: [2], gain: .25, rate: 1.3 }); return g.say(gala, 3.6); } if (!this.free && !s[id + 'k']) { if (!g.has(key)) { H.sound('lock', { cut: 2, gain: .5 }); g.noise(5); return g.say(locked, 4); } s[id + 'k'] = 1; H.sound(card ? 'switch' : 'lock', { cut: 1, gain: .7 }); if (card) H.sound('tine', { cut: 2, gain: .2, rate: 1.7 }); g.say(open, 3.4); }
      const v = opened() ? 0 : 1; if (this.free) H.t0 = v; else s[id] = v; g.dirty(); H.sound(v ? 'door_open' : 'door_shut', { gain: .5, rate: .95 }); g.noise(6); g.nav?.clear(); } }); e.hinge = leaf;
    this.ticks.push(dt => { const v = opened() ? 1 : 0; if (t !== v) { t = abs(v - t) < dt * 2 ? v : t + sign(v - t) * dt * 2; pose(); if (t === v) g.nav?.clear(); } }); return H;
  }
  lamp(k, x, y, z, r = .02, parent) { const m = new THREE.Mesh(this.dot ??= new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0x201008 })); m.scale.setScalar(r); m.position.set(x, y, z); (parent ?? k.root).add(m); return c => m.material.color.setHex(c); }
  panelArt(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const q = c.getContext('2d'); fn(q); return c; }

  // ── 운영실 ──
  booth() {
    const g = this.g, s = this.s, B = this.B = this.in(BOOTH, 'ca_booth_in', 0, FLOOR, 0, 0, { range: 26 }), me = this, TOP = .79; this.door('ca_bdoor', BOOTH, DOORS.booth, 0x7a5a44, { key: 'ca_key', name: '운영실 문', open: '제어실 열쇠로 문을 열었다.', locked: '잠겨 있다. 손잡이에 말 모양이 새겨져 있다.', gala: '문틈으로 직원의 뒷모습이 보인다. “운영 중입니다. 손님은 들어오실 수 없어요.”' });
    // 비스듬한 제어판. 사람은 창(+z)을 보고 선다
    const P = B.pivot(0, TOP, 1.42); P.rotation.x = -.5; const TILT = { y: .16, z: 0 };
    B.mk(L => L.box(.02, TOP, 1.72, 2.5, .3, .1, 0x59646a, PAINT).box(-1.22, TOP, 1.5, .04, .24, .5, 0x59646a, PAINT).box(1.26, TOP, 1.5, .04, .24, .5, 0x59646a, PAINT)); P.position.set(.02, TOP + .16, 1.46);
    B.mk(L => { L.box(0, -.03, 0, 2.46, .03, .5, 0x707c80, PAINT); for (const x of [-1.2, 1.2]) for (const z of [-.22, .22]) L.ball(x, 0, z, .012, 0x3a3c3e, { ...PAINT, seg: 6 }); }, P);
    const lab = plate(this.panelArt(1230, 250, q => { q.fillStyle = '#5c686c'; q.fillRect(0, 0, 1230, 250); q.strokeStyle = '#c0b48c'; q.lineWidth = 4; q.strokeRect(8, 8, 1214, 234); q.fillStyle = '#e4dcc0'; q.textAlign = 'center'; q.font = '26px "Do Hyeon", sans-serif'; [['전원', 95], ['속도', 270], ['비상 정지', 450], ['별자리 선택', 690], ['돌림', 900], ['시운전', 1090]].forEach(([t, x]) => q.fillText(t, x, 230)); q.font = '20px "Do Hyeon", sans-serif'; q.fillText('정지  1  2  3', 270, 40); ['전원', '회전', '안전봉', '별자리'].forEach((t, i) => q.fillText(t, 60 + i * 0, -40)); }), 2.42, .48, {}); lab.rotation.x = -PI / 2; lab.rotation.z = PI; lab.position.y = .002; P.add(lab);
    const X = i => 1.21 - i / 1230 * 2.42;   // 그림의 가로 위치를 판의 x로. 판은 사람 쪽에서 보면 좌우가 뒤집힌다
    const lever = (x, c) => { const p = B.pivot(x, .0, .0, P); B.mk(L => L.limb([0, 0, 0], [0, .13, 0], .009, .009, 0xb8b8b4, PAINT).ball(0, .14, 0, .022, c, { ...CER, seg: 10 }), p); B.mk(L => L.box(x, .002, 0, .05, .006, .2, 0x15171a, PAINT), P); return p; }, at = (x, y, z) => { const v = new THREE.Vector3(x, y, z); P.updateMatrix(); v.applyMatrix4(P.matrix); return [v.x, v.y, v.z]; };
    const pw = lever(X(95), 0x3a8a58), sp = lever(X(270), 0xc8a040), rot = lever(X(900), 0x4a6ab0); const stop = B.pivot(X(450), 0, 0, P), go = B.pivot(X(1090), 0, 0, P), dial = B.pivot(X(690), 0, .03, P); B.mk(L => L.limb([0, 0, 0], [0, .05, 0], .03, .03, 0x2a2a2c, PAINT).lathe(0, .045, 0, [[.05, 0], [.06, .02], [.04, .045], [0, .05]], 0xb02a22, { ...CER, seg: 18 }), stop); B.mk(L => L.lathe(0, 0, 0, [[.045, 0], [.045, .022], [.034, .032], [0, .034]], 0x3c8a4c, { ...CER, seg: 18 }), go); B.mk(L => L.lathe(0, 0, 0, [[.055, 0], [.05, .03], [.02, .036], [0, .036]], 0x2a2c30, { ...PAINT, seg: 20 }).box(0, .034, -.024, .012, .01, .044, 0xe8dcb8, PAINT), dial); this.gearPart = B.pivot(X(790), 0, .02, P); B.mk(L => { L.limb([0, 0, 0], [0, .012, 0], .038, .038, 0x8a7a50, { ...RUST, seg: 16 }); for (let i = 0; i < 9; i++) { const a = i / 10 * TAU; L.box(sin(a) * .042, 0, cos(a) * .042, .014, .012, .014, 0x8a7a50, { ...RUST, rot: a }); } }, this.gearPart); B.mk(L => L.limb([X(790), 0, .02], [X(790), .03, .02], .007, .007, 0xa0a0a0, PAINT), P);
    this.lamps = [0, 1, 2, 3].map(i => this.lamp(B, .9 - i * .14, TOP + .335, 1.7, .02)); B.mk(L => L.box(.69, TOP + .3, 1.72, .66, .08, .06, 0x3c4448, PAINT));
    // 별자리 이름과 그림이 뜨는 작은 창. 방향은 알려 주지 않는다
    this.plaque = this.panelArt(256, 128, () => {}); const pl = this.plaqueM = plate(this.plaque, .42, .21, { glow: true }); pl.position.set(-.3, TOP + .42, 1.66); pl.rotation.y = PI; B.root.add(pl); B.mk(L => L.box(-.3, TOP + .3, 1.7, .48, .26, .05, 0x3c4448, PAINT));
    const press = (p, f = .02) => { p.position.y = -f; g.after(.18, () => { p.position.y = 0; }); }, live = () => { if (this.live) return true; g.say('제어판이 죽어 있다. 배전함의 퓨즈가 비어 있을 것이다.', 4); B.sound('switch', { cut: 0, gain: .3, at: [0, 1, 1.4] }); return false; }, on = () => { if (!live()) return false; if (s.power || this.fresh) return true; g.say('전원 스위치부터 올려야 한다.', 3); return false; }, click = (gain = .5, rate = 1) => B.sound('switch', { cut: 1, gain, rate, at: [0, 1, 1.4] });
    const spot = (id, x, r, o) => B.spot('ca_p_' + id, at(x, .05, 0), r, Object.assign(o, { gala: 2, reach: 1.7 }));   // o를 펼쳐 옮기면 get이 굳어 버린다
    this.poseBoard = () => { pw.rotation.x = s.power ? .55 : -.55; sp.rotation.x = -.6 + (s.gear ?? 0) * .4; dial.rotation.y = -this.sel / 6 * TAU; this.gearPart.visible = !!s.part || this.free; const L = this.lamps, p = this.live && s.power; L[0](p ? 0x60ff80 : 0x182018); L[1](abs(this.w) > .01 && this.live ? 0xffc040 : 0x201808); L[2](p ? 0x60ff80 : 0x182018); L[3](s.open ? 0x90b8ff : p && (s.part || this.free) ? 0xff5038 : 0x201010); };
    this.paint = () => { const q = this.plaque.getContext('2d'), p = this.live && s.power && (s.part || this.free); q.fillStyle = p ? '#0e1a2c' : '#0a0b0c'; q.fillRect(0, 0, 256, 128); if (p) { const C = CONS[this.sel]; q.save(); q.translate(66, 64); q.scale(46, 46); q.strokeStyle = '#86a8e8'; q.lineWidth = .04; for (const [a, b] of C.lines) { q.beginPath(); q.moveTo(...C.stars[a].slice(0, 2)); q.lineTo(...C.stars[b].slice(0, 2)); q.stroke(); } C.stars.forEach(([x, y, m], i) => { q.fillStyle = i ? '#dfe8ff' : '#ffd860'; q.beginPath(); q.arc(x, y, .05 * m + (i ? 0 : .06), 0, TAU); q.fill(); }); q.restore(); q.fillStyle = '#e8ecf8'; q.textAlign = 'center'; q.font = '27px "Do Hyeon", sans-serif'; q.fillText(C.name, 184, 74, 122); } this.plaqueM.material.map.needsUpdate = true; this.poseBoard(); };
    spot('power', X(95), .13, { name: '전원 스위치', get verb() { return s.power ? '내리기' : '올리기'; }, act: () => { click(.8, .8); s.power = s.power ? 0 : 1; if (!s.power) { s.gear = 0; if (!this.fresh) this.halt(false); } this.paint(); g.dirty(); g.noise(6); if (!this.live) return g.after(.5, () => { live(); g.after(5, () => { if (Math.random() < .6) this.haunt.creep(); }); }); if (s.power) { B.sound('motor', { gain: .3, length: 1.4, rate: .7, fadeIn: .1, fadeOut: .7 }); if (!s.pwr) { s.pwr = 1; g.after(1, () => g.say('계기판의 불이 하나씩 들어온다. 누군가 어제까지 쓰던 것처럼.', 4)); } } } });
    spot('speed', X(270), .13, { get name() { return `속도 조절 (${['정지', '1단', '2단', '3단'][s.gear ?? 0]})`; }, verb: '한 칸 올리기', act: () => { if (!on()) return; if (this.fresh) return g.say('정해진 순서대로 돌아가는 중이다.', 3); if (this.job) return g.say('레버가 말을 듣지 않는다. 이미 돌고 있다.', 3); s.gear = ((s.gear ?? 0) + 1) % 4; click(.45, 1.2); B.sound('ratchet', { from: [0], gain: .25, at: [.6, 1, 1.4] }); this.poseBoard(); if (s.gear === 1 && !this.w) { this.bell(0); } if (!s.gear) this.halt(false); } });
    spot('stop', X(450), .13, { name: '비상 정지', verb: '누르기', act: () => { press(stop, .02); click(.9, .6); if (this.fresh) { this.cy.st === 'run' && (this.cy.t = CAROUSEL.run); return; } if (abs(this.w) > .01 || this.after > 0) { this.halt(true); this.after = 0; this.haunt.stopped(); g.after(1.6, () => g.say(Math.random() < .5 ? '멈췄다. 창밖의 말들이 이쪽을 보고 있다.' : '멈췄다. 한 마리만 조금 늦게 멈췄다.', 4)); } else g.say('이미 멈춰 있다. 그런데 단추가 따뜻하다.', 3); } });
    spot('dial', (X(690) + X(790)) / 2, .17, { get name() { return !s.part && !me.free ? '빈 축 (별자리 선택기)' : '별자리 선택'; }, get verb() { return s.part || me.free ? '다음 별자리' : g.has('ca_part') ? '톱니바퀴 끼우기' : '조사하기'; }, act: () => { if (!s.part && !this.free) { if (!g.has('ca_part')) return g.say('선택기의 톱니바퀴가 빠져 있다. 축만 헛돈다.', 3.6); g.spend('ca_part'); s.part = 1; g.dirty(); B.sound('lock', { cut: 1, gain: .7, rate: .8, at: [0, 1, 1.4] }); this.paint(); return g.say(this.live ? '이가 빠진 쪽을 돌려 끼웠다. 선택기가 움직인다.' : '이가 빠진 쪽을 돌려 끼웠다. 전기가 들어오면 움직일 것이다.', 4); } if (!on()) return; this.sel = s.sel = (this.sel + 1) % 6; click(.35, 1.5); this.paint(); } });
    spot('turn', X(900), .13, { get name() { return `${CONS[me.sel].name} 돌리기`; }, verb: '한 칸 돌리기', act: () => { if (!on()) return; if (!s.part && !this.free) return g.say('선택기가 빠져 있어서 어느 별도 움직이지 않는다.', 3.4); if (this.fresh) return g.say('별자리는 이미 바닥과 나란하다.', 3); if (s.open) return g.say('별자리가 제자리에 고정됐다.', 3); const i = this.sel, c = this.M.cons[i]; s.cons[i] = (s.cons[i] + 1) % 4; c.goal = c.goal + 1; g.dirty(); rot.rotation.x = .5; g.after(.35, () => { rot.rotation.x = 0; }); click(.3, 1.1); const a = CONS[i].deg * PI / 180; g.shot('ratchet', { x: sin(a) * 11.9, y: 11, z: cos(a) * 11.9, from: [i % 4], gain: .7, rate: .7, ref: 7, solid: false, bus: 'machine' }); } });
    spot('test', X(1090), .13, { name: '시운전', verb: '누르기', act: () => { press(go, .012); click(.6, .9); if (!on()) return; if (this.fresh) return g.say('손님이 타고 있어서 시운전은 할 수 없다.', 3); if (!s.part && !this.free) return g.say('별자리 선택기에 빨간 불이 들어온다. 부품이 빠져 있다.', 3.6); if (this.job || this.testing) return; this.trial(); } });
    this.tv(B, TOP); this.speaker(B, TOP); this.chair(B);
    if (g.story) { const N = this.in(BOOTH, 'ca_desk', -1.02, FLOOR + TOP, 1.16, .2 + PI, { ruin: 1 }), R = this.in(BOOTH, 'ca_hook', -1.35, FLOOR + 1.52, -1.86, 0); N.item('ca_log', 'took', [0, .002, 0]); this.B.mk(L => { L.box(1.7, 1.2, -2.06, .56, .4, .03, 0x6a4c38, WOOD); for (let i = 0; i < 4; i++) L.limb([1.5 + i * .13, 1.5, -2.04], [1.5 + i * .13, 1.49, -1.98], .006, .006, K.gold, PAINT).limb([1.5 + i * .13, 1.48, -1.99], [1.5 + i * .13, 1.36, -1.99], .012, .014, [0x8a8a88, K.gold][i % 2], { ...RUST, seg: 6 }); }); const C = this.in(BOOTH, 'ca_card', 1.96, FLOOR + 1.28, -1.96, 0, { ruin: 1 }), c = C.item('ca_card', 'took', [0, 0, 0]); c.rotation.x = PI / 2; R.paper('ca_record', 'n', [0, .43, -.02]); }
    this.paint(); this.ticks.push(() => { if ((this.lampIn = (this.lampIn ?? 0) - .02) < 0) { this.lampIn = .3; this.poseBoard(); } });
  }
  chair(B) { const p = this.stool = B.pivot(.1, 0, .35); B.mk(L => { L.lathe(0, .45, 0, [[.23, 0], [.25, .04], [.22, .08], [0, .09]], 0x6a2c38, { ...CLOTH, seg: 18 }).limb([0, .05, 0], [0, .46, 0], .03, .03, 0x3a3c40, PAINT).loft([[-.18, .62, -.22], [0, .84, -.27], [.18, .62, -.22]], [.05, .13, .05], 0x6a2c38, { ...CLOTH, seg: 8 }).limb([0, .5, -.16], [0, .76, -.26], .015, .015, 0x3a3c40, PAINT); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; L.limb([0, .08, 0], [sin(a) * .26, .04, cos(a) * .26], .016, .013, 0x3a3c40, PAINT); } }, p); const e = B.spot('ca_chair', [.1, .55, .35], .22, { gala: 2, reach: 1.6, name: '운영자의 의자', verb: '돌려 보기', act: () => { this.chairV = (this.chairV ?? 0) + 5; B.sound('squeak', { from: [2], gain: .3, at: [0, .5, .3] }); } }); e.follow = p; e.shift = [0, .6, 0]; this.ticks.push(dt => { if (abs(this.chairV ?? 0) > .02) { p.rotation.y += this.chairV * dt; this.chairV *= 1 - min(1, dt * .9); } }); }

  // CCTV: 고른 별자리, 말들, 북쪽 거울, 입구. 부스에 사람이 있을 때만 그린다
  tv(B, TOP) {
    const g = this.g, s = this.s; this.rt = new THREE.WebGLRenderTarget(g.phone ? 256 : 384, g.phone ? 192 : 288); this.camera = new THREE.PerspectiveCamera(62, 4 / 3, .1, 120); const T = B.pivot(-1.72, TOP, 1.45); T.rotation.y = PI - .5; B.mk(L => L.box(0, 0, -.18, .62, .5, .42, 0x3a3e40, PAINT).box(0, .04, .035, .56, .42, .02, 0x1a1c1e, PAINT).box(0, -.0, .04, .5, .03, .03, 0x4a4e50, PAINT), T);
    this.tvMat = new THREE.ShaderMaterial({ uniforms: { map: { value: this.rt.texture }, t: { value: 0 }, on: { value: 0 }, bad: { value: 0 }, gain: { value: 2.6 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform sampler2D map; uniform float t,on,bad,gain; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5); } void main(){ vec2 q=u; q.x+=(h(vec2(floor(q.y*60.),floor(t*14.)))-.5)*.02*(bad*4.+.12); vec3 c=pow(texture2D(map,q).rgb*gain,vec3(.62)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,.35)*vec3(.82,1.,.9)*(.86+.14*sin(u.y*520.)); c+=(h(u*300.+t)-.5)*(.09+bad*.5); vec2 e=abs(u-.5)*2.; c*=1.-.35*dot(e*e,e*e); gl_FragColor=vec4(mix(vec3(.012),c,on),1.); }' }); const scr = this.screen = new THREE.Mesh(new THREE.PlaneGeometry(.5, .375), this.tvMat); scr.position.set(0, .25, .05); T.add(scr);
    const e = B.spot('ca_tv', [-1.72, TOP + .25, 1.45], .28, { gala: 2, reach: 1.9, get name() { return `감시 화면 (${['천장 별자리, 위쪽이 바깥', '말들', '북쪽 거울', '입구'][s.ch ?? 0]})`; }, verb: '화면 넘기기', act: () => { s.ch = ((s.ch ?? 0) + 1) % 4; B.sound('switch', { cut: 0, gain: .35, rate: 1.5, at: [-1.7, 1, 1.4] }); this.tvIn = 0; this.tvMat.uniforms.bad.value = .8; } }); this.tvIn = 0;
  }
  stage(fn) { const g = this.g, R = this.M.root.parent, hide = []; for (const o of [...R.children, ...g.scene.children]) if (o.visible && o !== R && !o.isLight && o !== this.M.root && !/^(carousel|ca_|terrain|ground)/.test(o.name) && !this.haunt.keep.includes(o) && !(o.geometry?.parameters?.radius > 500)) { o.visible = false; hide.push(o); } try { fn(); } finally { for (const o of hide) o.visible = true; } }
  watch(dt) {
    const g = this.g, s = this.s, u = this.tvMat.uniforms, k = this.live && (s.power || this.fresh) ? 1 : 0; u.t.value = g.time % 100; u.on.value = k; u.bad.value = max(this.haunt.busy ? .25 : 0, u.bad.value - dt * 1.4); const q = place(BOOTH, -1.7, 0, 1.4), p = g.player.body; if (!k || hypot(p.x - q[0], p.z - q[2]) > 4.6 || (this.tvIn -= dt) > 0) return; this.tvIn = g.phone ? .3 : .12; const c = this.camera, ch = s.ch ?? 0;
    u.gain.value = ch || this.fresh ? this.fresh ? 1.4 : 3.4 : 22; if (ch === 0) { const a = CONS[this.sel].deg * PI / 180; c.fov = 25; c.position.set(sin(a) * 8.2, 7.4, cos(a) * 8.2); c.up.set(sin(a), 0, cos(a)); c.lookAt(sin(a) * 11.2, 11, cos(a) * 11.2); } else { c.up.set(0, 1, 0); if (ch === 1) { c.fov = 70; c.position.set(12.6, 9.4, 6); c.lookAt(-2, 4.6, -1); } else if (ch === 2) { c.fov = 52; c.position.set(2.4, 8.6, -12.6); c.lookAt(0, 6, -2); } else { c.fov = 60; c.position.set(4, 8.4, 24); c.lookAt(0, 4, 36); } } c.updateProjectionMatrix();
    this.haunt.onAir(ch, true); const undo = g.daylight?.('cam', c.position), r = g.renderer, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; this.screen.visible = false; this.stage(() => { r.setRenderTarget(this.rt); r.render(g.scene, c); r.setRenderTarget(null); }); this.screen.visible = true; r.shadowMap.autoUpdate = sh; undo?.(); this.haunt.onAir(ch, false);
  }
  // 오래된 안내 방송 장치: 마이크, 스피커, 테이프 투입구
  speaker(B, TOP) {
    const g = this.g, T = B.pivot(1.72, TOP, 1.42); T.rotation.y = PI + .45; B.mk(L => { L.box(0, 0, -.1, .52, .3, .34, 0x6a5a44, WOOD).box(0, .02, .075, .48, .26, .01, 0x2a2824, PAINT).box(-.12, .16, .085, .2, .09, .01, 0x14161a, GLASS).limb([.12, .16, .08], [.12, .16, .094], .06, .06, 0x3a3630, { ...CLOTH, seg: 18 }).limb([.3, 0, .05], [.3, .2, .08], .008, .008, 0x9a9a96, PAINT).ball(.3, .23, .085, .03, 0x2c2c2e, { ...PAINT, seg: 10 }); for (let i = 0; i < 5; i++) L.box(-.18 + i * .045, .05, .09, .034, .035, .02, i === 2 ? 0x9a3a2c : 0xc8c0a8, PAINT); }, T);
    B.spot('ca_mic', [1.72, TOP + .16, 1.42], .28, { gala: 2, reach: 1.9, name: '안내 방송 장치', get verb() { return g.story && g.state.got.includes('tape_ca') ? '테이프 틀기' : '방송 켜기'; }, act: () => {
      if (this.fresh) return this.voice('…어, 거기 계신 분. 만지지 말아 주세요.'); if (!this.live) return g.say('전기가 없다. 스피커에서 바람 소리만 난다.', 3.4); const o = { x: 0, y: 9, z: 0, ref: 10, solid: false, send: 1, bus: 'machine' }; B.sound('switch', { cut: 0, gain: .5, at: [1.7, 1, 1.4] }); g.shot('chime', { ...o, cut: 2, gain: .4, rate: .72 }); g.noise(34, { x: 0, y: DECK + 2, z: 0 }, 'machine');
      if (g.story && g.state.got.includes('tape_ca')) { g.after(1.6, () => { g.tape('tape_ca', { at: { ...B.at(1.7, 1, 1.4) }, low: true }); this.after = 26; }); if (!this.s.aired) { this.s.aired = 1; g.dirty(); g.after(9, () => this.haunt.listen()); } } else g.after(1.4, () => { g.shot('radio', { ...o, gain: .3, length: 4, tone: 2400, fadeOut: 1 }); g.shot('voices', { ...o, gain: .22, rate: .5, length: 3.4, tone: 1300, fadeIn: .4, fadeOut: .8, offset: rnd(0, 4) }); g.ui.sub('(스피커) …타신 분은… 열한 명… 말은 열두 마리…', 4); }); } });
  }

  // ── 별자리 시운전 ──
  trial() {
    const g = this.g, s = this.s; if (s.open) { this.drive({ sec: 14, top: .4, music: .7 }); return; } const ok = CONS.every((c, i) => (s.cons[i] % 4) === c.answer); this.testing = 1; this.bell(0); this.drive({ sec: ok ? 12 : 5.5, top: ok ? .3 : .2, up: 3, down: ok ? 5 : 1.2, music: ok ? .55 : .3, end: () => { this.testing = 0; if (ok) this.unlock(); } });
    if (!ok) { g.after(5.6, () => { this.halt(true); this.testing = 0; g.after(.9, () => g.shot('ratchet', { x: 0, y: 6, z: -2.6, from: [2], gain: .6, rate: .5, ref: 6, solid: false })); g.after(2, () => g.say('기둥 안에서 무언가 걸리는 소리가 났다. 아직 맞지 않는다.', 4)); }); s.tries = (s.tries ?? 0) + 1; }
  }
  unlock() {
    const g = this.g, s = this.s; s.open = 1; g.dirty(); this.paint(); g.shot('rumble', { x: 0, y: 5, z: -3, gain: .7, ref: 8, length: 3.5, solid: false }); for (let i = 0; i < 5; i++) g.shot('ratchet', { x: 0, y: 6, z: -3, from: [i % 4], gain: .55, rate: .6, delay: .3 + i * .35, ref: 7, solid: false }); g.after(2.2, () => { g.shot('squeak', { x: 0, y: 6, z: -3, from: [6], gain: .6, rate: .55, ref: 7, solid: false }); g.say('천장의 별이 모두 켜졌다. 회전목마 북쪽에서 무거운 것이 열리는 소리가 났다.', 5.5); }); g.ui.refresh?.();
  }

  // ── 정비실 ──
  shed() {
    const g = this.g, s = this.s; this.door('ca_sdoor', SHED, DOORS.shed, 0x5a6470, { key: 'ca_card', name: '정비실 문', card: 1, open: '카드를 대자 초록 불이 들어왔다. 정전 때도 살아 있던 문이다.', locked: '카드 단말기에 빨간 불이 켜져 있다. 직원 출입 카드가 필요하다.', gala: '“직원 전용.” 안쪽에서 망치 소리가 들리다가 멈춘다.' });
    const L0 = this.in(SHED, 'ca_locker', .25, FLOOR, -1.88), d = L0.pivot(-.42, .06, .24); L0.block(.92, 2, .5); L0.mk(L => { L.box(0, 0, -.23, .9, 2, .02, 0x6a7a80, PAINT).box(0, 1.94, 0, .9, .06, .5, 0x6a7a80, PAINT).box(0, 0, 0, .9, .07, .5, 0x6a7a80, PAINT).box(0, 1.2, 0, .86, .02, .44, 0x6a7a80, PAINT); for (const e of [-1, 1]) L.box(e * .44, 0, 0, .02, 2, .5, 0x6a7a80, PAINT); L.loft([[-.2, 1.1, 0], [-.18, .8, .02], [-.22, .3, 0]], [.1, .16, .13], 0xc8b040, { ...CLOTH, seg: 8 }); }); L0.mk(L => { L.box(.43, 0, 0, .85, 1.88, .025, 0x6a7a80, PAINT); for (let i = 0; i < 4; i++) L.box(.43, 1.5 + i * .06, .016, .44, .015, .01, 0x1a1c1e, PAINT); L.box(.77, .9, .03, .03, .13, .04, 0xa0a2a2, PAINT).box(.43, 1.28, .016, .34, .1, .006, 0xb8ac8c, CLOTH); }, d);
    let t = L0.s.open ? 1 : 0; const pose = () => { d.rotation.y = -t * 1.8; }; pose(); L0.spot('ca_locker', [0, 1.1, .26], .42, { gala: 2, name: '직원 사물함 (임정애)', get verb() { return L0.s.open ? '닫기' : '열기'; }, act: () => { L0.set('open', L0.s.open ? 0 : 1); L0.sound('squeak', { from: [3], gain: .35 }); g.noise(7); if (L0.s.open && !L0.s.seen) { L0.set('seen', 1); g.after(.9, () => g.say('안에 아이용 노란 비옷이 걸려 있다. 다 마른 지 오래인데 바닥만 젖어 있다.', 4.5)); } } }); this.ticks.push(dt => { const v = L0.s.open ? 1 : 0; if (t !== v) { t = abs(v - t) < dt * 2 ? v : t + sign(v - t) * dt * 2; pose(); } });
    if (g.story) { L0.item('ca_part', 'took', [.12, 1.23, .06], L0.root, { on: () => t > .6 }); const N = this.in(SHED, 'ca_bench', 1.72, FLOOR + .89, .35, -.3 + PI / 2, { ruin: 1 }); N.item('ca_check', 'took', [0, .005, 0]); }
    // 바닥의 뚜껑: 기계실에서 올라온 뒤에만 쓸 수 있다
    const H = this.in(SHED, 'ca_hatch', -.9, FLOOR, -.5); H.mk(L => { L.box(0, 0, 0, 1, .035, 1, 0x4a4e50, RUST); for (const e of [-1, 1]) L.box(e * .3, .035, 0, .04, .01, .8, 0x5a5e60, RUST); L.torus(0, .045, .34, .07, .012, 0x8a8a86, { ...RUST, axis: 'y', seg: 14, ring: 5 }); }); H.spot('ca_hatch', [0, .1, 0], .5, { name: '바닥 뚜껑', reach: 2.6, get verb() { return s.nested ? '내려가기' : '당겨 보기'; }, act: () => { if (!s.nested && !this.free) { H.sound('lock', { cut: 2, gain: .5, at: [0, .1, 0] }); return g.say('아래쪽에서 빗장이 걸려 있다. 손으로 돌리는 음악 소리가 아주 작게 들린다.', 4.4); } this.climb([...this.under(NEST_AT.up, 1)], '정비실에서 기계실로'); } });
  }
  under([x, z], k = 1) { const r = hypot(x, z), q = (r - k * 1.15) / r; return [x * q, NEST.y + .02, z * q, face(x, z) + PI]; }
  // 사다리. 쫓기는 동안에는 쓸 수 없다
  climb([x, y, z, yaw], why) {
    const g = this.g; if (g.foe?.live && g.foe.hunted) return g.say('등을 보이고 사다리를 탈 틈이 없다.', 3); if (this.climbing) return; this.climbing = 1; g.frozen = true; g.ui.black(.5); for (let i = 0; i < 4; i++) g.shot('step_metal', { ...g.ear(), gain: .4, rate: .9 + i * .03, delay: i * .24, bus: 'machine' }); g.after(.75, () => { this.climbing = 0; g.frozen = false; g.player.teleport({ x, y, z, yaw }); g.trail.length = 0; if (y < 0) this.enter(); else if (g.story) this.haunt.rest(14); });
  }

  // ── 기둥 아래의 기계실 ──
  nest() {
    const g = this.g, s = this.s, Y = NEST.y, me = this; const I = this.kit('ca_secret', 0, DECK, -2.2); I.spot('ca_secret', [0, 1.6, -.95], .8, { reach: 2.6, name: '거울 뒤의 사다리', verb: '내려가기', on: () => !me.fresh && this.M.open > .7, act: () => this.climb(this.under(NEST_AT.in)) });
    const M0 = this.kit('ca_mirror', 0, DECK, -2.7); M0.spot('ca_mirror', [0, 2, -.06], .7, { gala: 2, reach: 2, name: '북쪽 거울', verb: '살펴보기', on: () => this.M.open < .1, act: () => { if (this.fresh) return g.say('거울 속에서 말들이 조금 늦게 돈다. 유리가 두꺼워서일 것이다.', 4); g.shot('knock', { x: 0, y: 6, z: -2.8, cut: 0, gain: .4, rate: .8, ref: 3, solid: false }); g.say('이 거울만 틀에 경첩이 있다. 두드리면 뒤가 빈 소리가 난다.', 4); } });
    // 커다란 기어와 손으로 돌리는 악기
    const W = this.kit('ca_wheel', 0, Y, 0), w = this.wheel = W.pivot(0, .5, 0); W.mk(L => { L.limb([0, 0, 0], [0, 2.9, 0], .16, .16, 0x5a5652, { ...RUST, seg: 14 }).limb([0, .2, 0], [0, .42, 0], 1.3, 1.3, 0x6a5e4c, { ...RUST, seg: 30 }); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU; L.box(sin(a) * 1.36, .2, cos(a) * 1.36, .12, .22, .12, 0x6a5e4c, { ...RUST, rot: a }); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; L.beam([sin(a) * .2, 2.3, cos(a) * .2], [sin(a) * 1.5, 2.75, cos(a) * 1.5], .1, 0x5c4a38, WOOD); } }, w);
    const [ox, oz] = NEST_AT.organ, O = this.kit('ca_organ', ox, Y, oz, face(ox, oz)), crank = O.pivot(.62, .95, .1); O.block(1.3, 1.6, .7); O.mk(L => { L.box(0, 0, 0, 1.2, .14, .62, 0x5a3c2c, WOOD).box(0, .14, -.02, 1.1, 1.05, .52, 0x7a4a3a, WOOD).box(0, 1.19, 0, 1.24, .07, .64, K.gold, PAINT); for (let i = 0; i < 9; i++) L.limb([-.44 + i * .11, 1.26, -.05], [-.44 + i * .11, 1.62 - abs(i - 4) * .045, -.05], .04, .04, K.gold, { ...PAINT, seg: 10 }).box(-.44 + i * .11, 1.32, -.008, .04, .06, .01, 0x14100c, PAINT); L.box(0, .4, .245, .8, .6, .02, 0x2c3c78, PAINT); for (let i = 0; i < 5; i++) L.ball(-.3 + i * .15, .7 + (i % 2) * .16, .26, .024, 0xe8d088, { ...PAINT, seg: 6 }); }); O.mk(L => L.limb([-.06, 0, 0], [.08, 0, 0], .016, .016, 0x8a8a86, RUST).limb([.08, 0, 0], [.08, .22, 0], .013, .013, 0x8a8a86, RUST).limb([.08, .22, 0], [.19, .22, 0], .022, .022, 0x5a3c2c, WOOD), crank); this.crankV = 0;
    O.spot('ca_organ', [0, 1, .3], .55, { reach: 2.6, name: '손으로 돌리는 악기', verb: '돌리기', act: () => { this.crankV = min(7, this.crankV + 5); O.sound('ratchet', { from: [1], gain: .25, at: [.6, 1, 0] }); if (!s.played) { s.played = 1; g.dirty(); g.after(3.5, () => g.say('아는 노래다. 처음 듣는데, 다음에 올 소리를 전부 알고 있다.', 5)); g.after(11, () => { for (let i = 0; i < 3; i++) g.shot('knock', { x: 0, y: 1.4, z: -6.4, cut: i % 2, gain: .4, rate: .6, delay: i * .8, ref: 4, tone: 900, solid: false }); g.ui.sub('(벽 너머, 아주 멀리서 두드리는 소리)', 3.5); }); } } });
    this.ticks.push(dt => { this.crankV *= 1 - min(1, dt * .16); crank.rotation.x += this.crankV * dt; w.rotation.y = this.M.rot + (this.crankT = (this.crankT ?? 0) + this.crankV * dt * .02); this.organ.set(this.crankV > .5 ? .7 * clamp(this.crankV / 3) : 0, .3); this.organ.speed(.42 + clamp(this.crankV / 7) * .5 + sin(this.time * 2) * .03, .2); });
    const [ux, uz] = NEST_AT.up, U = this.kit('ca_up', ux, Y, uz, face(ux, uz)); U.spot('ca_up', [0, 1.5, -.3], .7, { reach: 2.6, name: '정비실로 올라가는 사다리', verb: '올라가기', act: () => { s.nested = 1; g.dirty(); const q = place(SHED, -.9, 0, .7); this.climb([q[0], FLOOR + .02, q[2], SHED.yaw + PI]); } }); const [ix, iz] = NEST_AT.in, V = this.kit('ca_out', ix, Y, iz, face(ix, iz)); V.spot('ca_out', [0, 1.5, -.3], .7, { reach: 2.6, name: '회전목마로 올라가는 사다리', verb: '올라가기', act: () => { this.climb([0, DECK + .02, -4.6, 0]); } });
    if (g.story) { const [cx, cz] = NEST_AT.corner, C = this.kit('ca_corner', cx * .86, Y + .09, cz * .86, face(cx, cz)); C.paper('ca_secret', 'n', [.1, 0, 0]); C.item('battery', 'cell', [-.45, 0, .1], C.root, { yaw: .7 }); }
  }
  enter() { const g = this.g, s = this.s; if (s.found || !g.story) return; s.found = 1; g.dirty(); g.after(1.2, () => g.say('회전목마 밑에 방이 있다. 벽에 짧은 줄이 열두 개 그어져 있다.', 5)); }

  // ── 둘레의 물건들 ──
  around() {
    const g = this.g, s = this.s, me = this, look = (q, id, x, y, z, r, name, fresh, old, verb = '살펴보기', snd) => { const k = this.in(q, id, x, GROUND + y, z); k.spot(id, [0, 0, 0], r, { gala: 2, reach: 2.6, name, verb, act: () => { if (snd) k.sound(...snd); g.say(this.fresh ? fresh : old, 4.4); } }); return k; }, Z = { x: 0, z: 0, yaw: 0 };
    look(TICKET, 'ca_term', -.55, 1.32, 1.3, .26, '탑승권 확인기', '초록 불이 켜져 있다. “한 분, 확인되었습니다.” 표를 대지 않았는데 인사한다.', '숫자판이 011에서 멈춰 있다. 하루에 열한 번만 누른 것처럼.', '살펴보기', ['switch', { cut: 1, gain: .3, rate: 1.6, at: [0, 0, 0] }]);
    look(SHOP, 'ca_shelf', .5, 1.5, -.5, .5, '기념품 선반', '스노볼 안에서 작은 회전목마가 돈다. 말이 열여덟 마리까지 다 들어 있다.', '깨지지 않은 스노볼이 하나 있다. 안의 회전목마에는 말이 한 마리 모자란다.', '살펴보기', ['tine', { cut: 1, gain: .3, at: [0, 0, 0] }]);
    look(SHOW, 'ca_stagebell', 0, 1.1, .3, .7, '작은 무대', '광대 인형이 다음 공연을 기다리며 웃고 있다. 공연 시간은 적혀 있지 않다.', '가운데에 구두 한 켤레만 놓여 있다. 끈이 묶인 채로.');
    // 포토존: 사진을 찍고 나면 어느 말의 자세가 달라져 있다
    const P = this.in(PHOTO, 'ca_photo', 0, GROUND, 1.2); P.spot('ca_photo', [0, 1.2, 0], .8, { gala: 2, reach: 3, name: '포토존', get verb() { return me.fresh && !me.snapped ? '회전목마 찍기' : me.snapped ? '사진 다시 보기' : '살펴보기'; }, act: () => { if (!this.fresh) return g.say('배경 그림의 달이 있던 자리가 찢겨 있다. 바닥에는 새 발자국이 찍혀 있다.', 4.2); if (this.free) { this.snapped = 1; g.ui.flash?.(); g.shot('camera', { ...g.ear(), gain: .6, bus: 'machine' }); return; } if (this.snapped) { g.read('ca_snap'); return g.after(.8, () => g.say(this.haunt.moved() ? '사진 속 하얀 말은 앞을 보고 있다. 지금은 이쪽을 보고 있다.' : '사진과 똑같다. 아직은.', 4.6)); } this.snapped = 1; g.shot('camera', { ...g.ear(), gain: .7, bus: 'machine' }); g.ui.flash?.(); g.after(.6, () => g.read('ca_snap')); g.after(1, () => { this.haunt.pose(); }); } });
    // 찻잔: 밀면 돈다
    const C = this.kit('ca_cups', CUPS.x, GROUND, CUPS.z); C.spot('ca_cups', [0, 1, 0], 3.2, { gala: 2, reach: 1.2, wide: 9, name: '찻잔', verb: '밀어 보기', act: () => { this.cupW = min(1.1, this.cupW + .55); C.sound('squeak', { from: [6], gain: .4, rate: .8 }); if (!this.fresh) { g.noise(10, { x: CUPS.x, y: GROUND, z: CUPS.z }); g.after(3, () => g.say('찻잔 하나에만 빗물이 고여 있지 않다.', 3.6)); } } });
    if (!g.story) return; this.in(TICKET, 'ca_ticketi', .4, GROUND + 1.146, 1.24, .3, { ruin: 1 }).item('ca_ticket', 'took', [0, 0, 0]); this.in(SHOP, 'ca_tapei', 1.2, GROUND + 1.06, .62, .5, { ruin: 1 }).item('tape_ca', 'took', [0, 0, 0]); const N = this.in(PHOTO, 'ca_noticei', 1.95, GROUND + 1.15, -.86, 0, { ruin: 1 }), n = N.item('ca_notice', 'took', [0, 0, 0]); n.rotation.x = PI / 2 - .12; N.mk(L => L.box(0, -.22, -.03, .5, .56, .03, 0x6a4c38, WOOD));
    // 새로 놓은 물건은 폐허에서만 집을 수 있다 (정상일 때는 직원들이 있다)
  }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, M = this.M, s = this.s; this.time += dt; if (this.fresh !== this.normal && !this.hold) { this.fresh = this.normal; this.dress(); } const d = this.near; if (d > 130 && !this.job && !this.riding) { if (!this.away) { this.away = 1; this.haunt.clear(); this.ride.set(0); this.gear.set(0); this.motor.set(0); this.drip.set(0); } return; } this.away = 0;
    if (this.riding) this.riding.t += dt; this.motion(dt); this.haunt.update(dt); for (const f of this.ticks) f(dt); this.settle(dt); const cw = this.fresh ? .34 : 0; this.cupW += (cw - this.cupW) * min(1, dt * .5); M.cupA += this.cupW * dt;
    for (const c of M.cons) if (abs(c.goal - c.turn) > .001) { const st = dt * 1.1; c.turn = abs(c.goal - c.turn) < st ? c.goal : c.turn + sign(c.goal - c.turn) * st; } if (!this.fresh && s.open && M.open < 1) M.open = min(1, M.open + dt * .28);
    M.pose(); if (this.w || this.haunt.moving) this.blocks(); this.noises(dt); this.watch(dt); this.mirror(); if (this.inNest && !this.fresh && (this.nestT -= dt) < 0) { this.nestT = 4; g.events?.rest(16); g.cast?.rest(16); }
  }
  // 탈것의 자세가 목표를 향해 부드럽게 움직인다. m.to = { turn, look, dip, roll, sway, dy, rate, hold }
  settle(dt) {
    for (const m of this.M.mounts) { const T = m.to; if (T) { const k = min(1, dt * (T.rate ?? 1.2)); for (const f of ['turn', 'look', 'dip', 'roll', 'dy']) if (f in T) m[f] += ((f === 'turn' ? m.turn + wrap(T.turn - m.turn) : T[f]) - m[f]) * k; if (T.hold !== undefined && (T.hold -= dt) < 0) m.to = T.back === false ? null : { turn: 0, look: 0, dip: 0, roll: 0, dy: 0, rate: .35, hold: 14, back: false }; } if (m.swayV > .01) { m.swayT = (m.swayT ?? 0) + dt * 5; m.sway = sin(m.swayT) * .035 * m.swayV; m.swayV *= 1 - min(1, dt * .5); } else if (m.swayV) { m.swayV = 0; m.sway = 0; } }
  }
  mirror() { const g = this.g, e = g.eye; if (!(this.M.panels[0].g.visible) || hypot(e.x, e.z) > 12.5 || e.y < 3 || g.phone && hypot(e.x, e.z) > 8) return; this.haunt.reflect({ bright: this.fresh ? 1 : 0, every: g.phone ? 3 : hypot(e.x, e.z) > 8 ? 2 : 1 }); }
}
