// 회전목마의 이상한 일: 정상일 때의 아주 작은 이상 현상, 폐허의 저절로 움직이는 말, 사건 A~E, 말 사이에 섞여 있는 몬스터
// 한 번에 하나씩만 일어난다. 쫓기거나 숨어 있거나 글을 읽는 동안, 다른 연출이 진행되는 동안에는 시작하지 않고, 하던 것도 조용히 거둔다
import { Standin } from './figure.js';
import { CONS } from '../world/carouselart.js';
import { DECK, GROUND, CUPS } from '../world/carousel.js';

const { sin, cos, hypot, max, min, abs, PI, sign, atan2 } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => max(a, min(b, v)), wrap = a => atan2(sin(a), cos(a)), any = a => a[Math.random() * a.length | 0];
// 조절하는 곳
export const UNREST = {
  first: 7,                    // 폐허의 회전목마에 처음 다가간 뒤 첫 사건까지(초)
  event: [18, 38],             // 사건과 사건 사이(초). 볼 때마다 조금씩 길어진다
  small: [6, 15],              // 작은 움직임 사이(초)
  odd: [26, 55],               // 정상일 때의 이상 현상 사이(초)
  range: 38,                   // 이 거리(m) 안에 있을 때만 일어난다
  lane: 9.45,                  // 바깥줄과 안쪽 줄 사이. 말이 걸어 다니고 몬스터가 서 있는 자리
};
// 사건마다의 비중과 조건. d = 회전목마 중심까지의 거리
const EVENTS = {
  self: { w: 1.2, on: q => q.d > 14.5 && q.d < 38 },
  shift: { w: 1.1, on: q => q.d < 34 && q.d > 6 },
  mirror: { w: 2.4, on: q => q.d < 8.4 && q.facing },
  face: { w: 1, on: q => q.d > 12 && q.d < 32 },
  rider: { w: 1, on: q => q.d < 28 },
  rabbit: { w: .9, on: q => q.d > 14.5 && q.d < 34, who: 'rabbit' },
  clown: { w: .8, on: q => q.d > 14.5 && q.d < 34, who: 'clown' },
  doll: { w: .8, on: q => q.d < 30, who: 'doll' },
};

export class Haunt {
  constructor(C) { this.C = C; this.g = C.g; this.M = C.M; this.keep = []; this.ev = null; this.wait = UNREST.first; this.smallIn = 5; this.oddIn = 14; this.last = []; this.odd = null; this.small = null; this.men = {}; this.photo = 0; this.time = 0; this.air = null; }
  get busy() { return !!this.ev; }
  get moving() { return !!this.ev || !!this.small || this.M.mounts.some(m => m.free); }
  owns(m) { return this.ev?.mount === m && !!m.free; }
  rest(s) { this.wait = max(this.wait, s); }
  calm() { const g = this.g; return !(g.foe?.live) && !g.scares?.busy && !g.scares?.hold && !g.frozen && !g.hidden && !g.peeking && !g.echo?.scene && !g.tapes?.length && !g.veil?.job && !g.mount && !this.C.inNest && !this.C.testing; }
  // 이 말이 플레이어를 보려면 몸과 고개를 얼마나 돌려야 하는지
  aim(m, lim = .85) { const q = this.M.at(m), e = this.g.eye, a = wrap(atan2(e.x - q.x, e.z - q.z) - (q.yaw - m.turn)), look = m.neck ? clamp(a, -lim, lim) : 0; return { turn: a - look, look, full: a }; }
  unseen(m) { const q = this.M.at(m); return this.g.outOfView(q.x, q.y + 1.3, q.z); }
  looked(m, half = .5) { const q = this.M.at(m); return this.g.seen(q.x, q.y + 1.4, q.z, half); }
  sound(name, m, o = {}) { const q = m.def ? this.M.at(m) : m; return this.g.shot(name, { x: q.x, y: (q.y ?? DECK) + (m.def ? 1.3 : 0), z: q.z, ref: 3.5, solid: false, bus: 'machine', ...o }); }
  // 판 위에서, 플레이어 쪽에서 본 각도
  side(off = 0) { const p = this.g.player.body; return atan2(p.x, p.z) + off; }

  update(dt) {
    this.time += dt; const g = this.g, C = this.C, d = C.near, calm = this.calm(); for (const k in this.men) { const S = this.men[k]; if (S.root.visible) S.update(dt); }
    if (C.fresh) { if (this.ev) this.clear(); return this.tidy(dt, d); } if (this.odd) { this.odd = null; }
    if (g.orgel?.on) { if (this.ev || this.small) this.clear(); this.wait = max(this.wait, 12); return; }
    if (this.ev) { if (!calm && !this.ev.free) return this.abort(); this.ev.t += dt; if (this.ev.run(dt, this.ev) === false) this.finish(); return; }
    if (this.small) { this.small.t += dt; if (!calm || this.small.run(dt, this.small) === false) { this.small = null; C.want = C.job || C.s.gear ? C.want : 0; } }
    if (!calm || d > UNREST.range || C.free) return; if (d < 46) for (const w of ['rabbit', 'clown', 'doll']) { const m = g.cast?.who?.[w]; if (m && !m.ready && d < 40 && !this.asked?.[w]) { (this.asked ??= {})[w] = 1; m.load?.(); break; } }
    if (!this.small && !C.job && !C.w && (this.smallIn -= dt) < 0) { this.smallIn = rnd(...UNREST.small); this.stir(d); }
    if (C.job || C.s.gear && C.live && C.s.power) { return; } if ((this.wait -= dt) < 0) this.choose(d);
  }
  choose(d) {
    const g = this.g, H = this.C.s.h, e = g.eye, q = { d, facing: cos(e.yaw) * e.z + sin(e.yaw) * e.x > d * .5 }, L = Object.entries(EVENTS).filter(([n, v]) => !this.last.includes(n) && v.on(q) && (!v.who || g.cast?.who?.[v.who]?.ready) && !(v.who === 'rabbit' && g.orgel?.holds)).map(([n, v]) => [n, v.w / (1 + (H[n] ?? 0) * 1.3)]); let r = Math.random() * L.reduce((a, b) => a + b[1], 0); const n = L.find(([, w]) => (r -= w) < 0)?.[0]; if (!n) return void (this.wait = 4); this.start(n);
  }
  start(n) { const H = this.C.s.h; this.clear(); this.last = [n, ...this.last].slice(0, 3); H[n] = (H[n] ?? 0) + 1; this.small = null; this.ev = { n, t: 0, step: 0 }; if (this[n](this.ev) === false) { this.ev = null; this.wait = 5; return false; } this.g.events?.rest?.(22); this.g.dirty(); return true; }
  finish() { const n = Object.values(this.C.s.h).reduce((a, b) => a + b, 0); this.ev = null; this.hideAll(); this.dark(0); this.wait = rnd(...UNREST.event) * (1 + min(1.2, n * .08)); }
  abort() { const C = this.C; C.job = null; C.want = 0; C.rate = .5; C.after = 0; this.finish(); for (const m of this.M.mounts) if (m.free || !m.hold.visible) this.home.push(m); }
  home = [];
  hideAll() { for (const k in this.men) this.men[k].visible = false; if (this.trace) this.trace.visible = false; this.air = null; }
  clear() { this.ev = null; this.small = null; this.hideAll(); this.dark(0); this.home = []; for (const m of this.M.mounts) { m.free = null; m.hold.visible = true; m.dy = 0; m.still = 0; if (m.to && m.to.hold === undefined) m.to = null; } }
  // 보이지 않을 때 제자리로 돌려놓는다
  homing() { this.home = this.home.filter(m => { if (!this.unseen(m)) return true; m.free = null; m.hold.visible = true; m.turn = m.dy = 0; m.to = null; return false; }); }

  // ── 조명 ──
  glow(k = 1) { const g = this.g; for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .3; g.light('ca_ev' + i, { x: sin(a) * 9, y: 8.4, z: cos(a) * 9, color: [0xffc070, 0xff9a70, 0xffd8a0][i], power: 1.25 * k, flicker: .6 }); } }
  dark(torch) { const g = this.g; for (let i = 0; i < 3; i++) g.unlight('ca_ev' + i); if (torch) g.flick = torch; }

  // ── 정상일 때의 아주 작은 이상 현상 ──
  tidy(dt, d) {
    const g = this.g, C = this.C, M = this.M; if (d > 60 || g.ui.blocking) return; const O = this.odd;
    if (O) { O.t += dt; if (O.run(dt, O) === false) { this.odd = null; this.oddIn = rnd(...UNREST.odd); } return; } if ((this.oddIn -= dt) > 0) return;
    const pick = any(['gaze', 'gaze', 'gap', 'bell']); if (pick === this.lastOdd) return void (this.oddIn = 2); this.lastOdd = pick; C.s.v = (C.s.v ?? 0) + 1;
    if (pick === 'gap') { C.hush = rnd(.5, .9); this.oddIn = rnd(...UNREST.odd); if (!C.s.gap && d < 40) { C.s.gap = 1; } return; }
    if (pick === 'bell') { if (d > 34) return void (this.oddIn = 6); const c = C.mount('roseCoach'); for (let i = 0; i < 3; i++) this.sound('tine', c, { cut: 2, gain: .34, rate: 1.9, delay: i * .22, ref: 4 }); this.oddIn = rnd(...UNREST.odd); return; }
    // 한 마리가 고개를 돌려 이쪽을 본다. 똑바로 바라보면 천천히 앞을 본다
    if (d > 34 || d < 7) return void (this.oddIn = 5); const L = M.mounts.filter(m => m.neck && m !== C.riding?.m && abs(this.aim(m).full) < 1.7 && !this.looked(m, .22)); if (!L.length) return void (this.oddIn = 3); const m = any(L); this.odd = { t: 0, run: (dt, o) => { const a = this.aim(m), back = o.back || o.t > 11; m.look += ((back ? 0 : clamp(a.full, -.95, .95)) - m.look) * min(1, dt * (back ? 1.6 : .9)); m.to = null; if (!o.back && o.t > 2 && this.looked(m, .1)) { o.look = (o.look ?? 0) + dt; if (o.look > 1.3) o.back = 1; } if (back && abs(m.look) < .02) { m.look = 0; return false; } } };
  }
  // 포토존에서 찍은 뒤: 하얀 말이 고개를 돌린 채로 있다
  pose() { const m = this.C.mount('white'); const go = () => { if (!this.C.fresh || this.photo) return; if (!this.unseen(m)) return void this.g.after(.5, go); this.photo = 1; m.to = { turn: PI, look: .5, rate: 9 }; }; go(); }
  moved() { return !!this.photo; }

  // ── 폐허의 작은 움직임. 매번 다른 말이 다른 만큼 움직인다 ──
  stir(d) { const L = ['turn', 'turn', 'bob', 'creep', 'against', 'nod', 'after']; const n = any(L.filter(x => x !== this.lastStir)); this.lastStir = n; this[n === 'turn' ? 'turnBack' : n === 'after' ? 'linger' : n]?.(d); if (Math.random() < .5) this.homing(); }
  creep() { if (this.small || this.C.job) return; const s = any([-1, 1]), top = rnd(.03, .075), sec = rnd(9, 20), C = this.C; this.g.shot('groan', { x: 0, y: 6, z: 0, gain: .34, rate: .8, ref: 9, solid: false, bus: 'machine', fadeIn: .3, fadeOut: 1 }); this.small = { t: 0, run: (dt, o) => { if (C.job) return false; const pulse = sin(o.t * 1.7) * sin(o.t * .63); C.w = s * top * clamp(o.t / 3) * clamp((sec - o.t) / 2.5) * (.62 + .5 * pulse); C.want = C.w; if (o.t > sec) { C.w = C.want = 0; this.g.nav?.clear(); return false; } } }; }
  bob() { const L = this.M.mounts.filter(m => m.def.amp && !m.free), m = any(L), n = rnd(2, 5), v = rnd(1.1, 2.6); this.sound('squeak', m, { from: [any([0, 1, 2, 3])], gain: .4, rate: .6 }); this.small = { t: 0, run: (dt, o) => { const e = o.t * v / TAU; if (e > n) { m.dy = 0; return false; } m.dy = (cos(o.t * v) - 1) * .1 * clamp((n - e) * 1.5); if ((o.c = (o.c ?? 1.2) - dt) < 0) { o.c = TAU / v / 2; this.sound('ratchet', m, { from: [any([0, 1, 2])], length: .5, gain: .24, rate: .6 }); } } }; }
  nod() { const L = this.M.mounts.filter(m => m.neck && !this.unseen(m)), m = any(L); if (!m) return; m.to = { dip: rnd(.12, .26) * any([-1, 1]), look: rnd(-.5, .5), rate: .5, hold: rnd(3, 7) }; this.sound('squeak', m, { from: [3], gain: .22, rate: .55 }); }
  turnBack() { const L = this.M.mounts.filter(m => !m.def.coach && this.unseen(m) && !m.free); if (!L.length) return; const m = any(L); m.to = null; const a = this.aim(m); if (Math.random() < .55) { m.turn = a.turn; m.look = a.look; } else { m.turn = rnd(-PI, PI); m.look = rnd(-.5, .5); } if (Math.random() < .5) this.sound('squeak', m, { from: [0], gain: .2, rate: .7, delay: .2 }); this.C.blocks(); }
  // 판은 멈춰 있는데 한 마리만 도는 방향과 반대로 미끄러진다
  against() { const L = this.M.mounts.filter(m => !m.def.coach && !m.free), m = any(L), a0 = m.def.a + this.M.rot, to = rnd(.12, .24) * (m.def.r > 10 ? 1 : 1.2); m.free = { a: a0, r: m.def.r }; this.sound('ratchet', m, { from: [1], gain: .34, rate: .5, length: 3 }); this.small = { t: 0, run: (dt, o) => { const k = clamp(o.t / 6); m.free.a = a0 - to * k * k * (3 - 2 * k) + (this.M.rot - (o.rot ??= this.M.rot)); if (k >= 1) { this.home.push(m); return false; } } }; }
  // 멈춘 기계에서 음악만 이어진다
  linger() { this.C.after = max(this.C.after ?? 0, rnd(5, 10)); }

  // ── A. 저절로 도는 회전목마 / D. 갑작스러운 정지 ──
  self(E, hard = false) {
    const g = this.g, C = this.C, sec = rnd(13, 18); this.glow(.9); E.mount = null; g.shot('switch', { x: 0, y: 5, z: 0, cut: 2, gain: .6, rate: .6, ref: 8, solid: false, bus: 'machine' }); C.drive({ sec: 99, top: rnd(.5, .7), up: sec * .8, dir: 1, music: .9 });
    E.run = (dt, E) => { if (E.t > sec * .45 && !E.m) { E.m = this.M.mounts.filter(m => m.neck).sort((a, b) => this.gap(a) - this.gap(b))[0]; } if (E.m && E.step < 1) { const a = this.aim(E.m); E.m.to = null; E.m.look += (clamp(a.full, -1.1, 1.1) - E.m.look) * min(1, dt * 1.6); }
      if (E.step < 1 && E.t > sec) { E.step = 1; E.at = E.t; C.halt(true); this.dark(hard ? 1.1 : .8); if (hard) this.stare(); else { E.m.to = { ...E.m.to, look: E.m.look, rate: 1, hold: 9 }; g.after(1.6, () => { if (Math.random() < .5) this.linger(); }); } } if (E.step === 1 && hard) return this.silence(dt, E); return !(E.step && E.t - E.at > 5) || false; };
  }
  face(E) { this.self(E, true); }
  gap(m) { const q = this.M.at(m), e = this.g.eye; return hypot(q.x - e.x, q.z - e.z); }
  // 불이 나간 사이에 모든 말이 이쪽을 본다
  stare() { for (const m of this.M.mounts) if (!m.def.coach) { const a = this.aim(m, .3); m.to = { turn: a.turn, look: a.look, rate: 13, hold: 26 }; } this.C.after = 0; const D = this.g.sound.director; if (D) D.hushLeft = 7; this.g.sound.places.tuneIn = max(this.g.sound.places.tuneIn, 30); }
  silence(dt, E) {
    const g = this.g, t = E.t - E.at; if (t > 5 && !E.far) { E.far = 1; g.shot('groan', { x: 0, y: 6, z: -8, gain: .4, rate: .6, ref: 9, solid: false, bus: 'machine', fadeIn: .4, fadeOut: 1.4 }); g.shot('ratchet', { x: 4, y: 5, z: -9, from: [2], gain: .4, rate: .45, ref: 8, delay: 1.2, solid: false }); }
    if (t > 8 && !E.step2) { E.step2 = 1; for (let i = 0; i < 5; i++) { const q = g.behind(7 - i * 1.1, .3); g.shot('step_wood', { ...q, y: g.eye.y - 1.4, gain: .3 + i * .05, rate: .74, ref: 3, delay: i * .52, solid: false }); } }
    if (t > 12) for (const m of this.M.mounts) if (m.to?.hold && m.to.hold < 14 && this.unseen(m)) { m.to = null; m.turn = m.look = 0; } return t < 17;
  }
  // 비상 정지를 눌렀을 때: 한 마리만 늦게 멈춘다
  stopped() { if (this.ev || !this.calm()) return; if (Math.random() < .55) this.stare(); const m = any(this.M.mounts.filter(m => m.def.amp && !m.free)); this.g.after(.9, () => { m.swayV = 1; this.sound('squeak', m, { from: [6], gain: .4, rate: .7 }); }); }
  // 방송을 들은 뒤, 말들이 스피커 쪽을 본다
  listen() { for (const m of this.M.mounts) if (m.neck) m.to = { dip: -.2, look: 0, rate: .8, hold: rnd(9, 14) }; }

  // ── B. 말이 조금씩 다가온다 ──
  shift(E) {
    const g = this.g, M = this.M, m = E.mount = ['mane', 'chestnut', 'night', 'rearing', 'sea'].map(k => this.C.mount(k)).filter(m => m && !m.free).sort((a, b) => this.gap(a) - this.gap(b))[any([0, 0, 1])]; if (!m) return false; E.stage = 0; E.seenIt = 0;
    E.run = (dt, E) => {
      if (this.C.near > 48) { this.home.push(m); return false; } const un = this.unseen(m); if (!un && this.looked(m, .7)) { E.seenIt += dt; E.gone = 0; } else if (un) E.gone = (E.gone ?? 0) + dt;
      if (E.stage < 5 && un && E.gone > .5 && (E.seenIt > .35 || E.t > 9 + E.stage * 9)) { E.seenIt = E.gone = 0; E.stage++; const p = this.side(), cur = m.free ? m.free.a : m.def.a + M.rot, left = wrap(p - cur); m.free ??= { a: cur, r: m.def.r }; m.to = null;
        if (E.stage === 1) { const a = this.aim(m); m.look = a.look; m.turn = a.turn * .6; } else if (E.stage < 5) { m.free.a = cur + left * [0, 0, .35, .6, .85][E.stage]; m.free.r = UNREST.lane; const a = this.aim(m); m.turn = a.turn; m.look = a.look; this.sound('squeak', m, { from: [E.stage % 4], gain: .26 + E.stage * .05, rate: .62, delay: .1 }); }
        else { m.hold.visible = false; this.C.blocks(); const q = g.behind(3.4, .4); g.shot('ratchet', { ...q, y: g.eye.y - .4, from: [1], gain: .5, rate: .55, ref: 2.6, length: 2.4, solid: false }); g.shot('gears', { x: 0, y: 5, z: 0, gain: .4, rate: .5, length: 5, ref: 7, fadeIn: .6, fadeOut: 2, solid: false }); E.end = E.t; if (!this.C.s.lost) { this.C.s.lost = 1; g.after(2.6, () => g.say('말 한 마리가 있던 자리가 비어 있다. 봉만 남아 있다.', 4.4)); } } }
      if (E.stage >= 5 && E.t - E.end > 20) { this.home.push(m); return false; } if (E.t > 72) { this.home.push(m); return false; } this.C.blocks();
    };
  }

  // ── C. 거울 ──
  mirror(E) {
    E.off = 0; E.late = any(this.M.mounts.filter(m => !m.def.coach && m.def.r > 10)); const W = ['rabbit', 'clown', 'doll'].filter(k => this.g.cast?.who?.[k]?.ready && this.g.debuts?.done(k) !== false), S = W.length ? this.man(any(W)) : null; E.man = S;
    E.run = (dt, E) => { const g = this.g, e = g.eye, d = this.C.near; if (d > 13) return false; const toward = (cos(e.yaw) * e.z + sin(e.yaw) * e.x) / max(.1, d); if (E.t > 1.2) E.off += dt * min(.42, (E.t - 1.2) * .12); if (toward > .45) E.look = (E.look ?? 0) + dt;
      if (S && E.look > 5 && !E.there) { E.there = 1; E.y = g.player.body.y; g.shot('tine', { x: 0, y: 6, z: 0, cut: 1, gain: .2, rate: .6, ref: 5, solid: false }); } if (E.there && !E.over) { const l = 2.6 - min(1, E.near = (E.near ?? 0) + dt * .14), A = atan2(e.x, e.z), q = { x: e.x + sin(A) * l + cos(A) * .2, z: e.z + cos(A) * l - sin(A) * .2 }; E.lamp ??= g.light('ca_ev0', { x: q.x * .8, y: DECK + 2.7, z: q.z * .8, color: 0xffc890, power: .8, flicker: .5 }); S.position.set(q.x, DECK, q.z); S.rotation.y = atan2(e.x - q.x, e.z - q.z); S.update(dt); if (toward < .1) { E.over = E.t; this.dark(0); g.shot('whisper', { ...g.behind(1.6), gain: .4, length: 1.8, rate: .7, ref: 2, solid: false }); this.C.after = 0; if (g.sound.director) g.sound.director.hushLeft = 4; } }
      return !(E.over && E.t - E.over > 4) && E.t < 34; };
  }
  // 거울 속에서만 다른 모습을 그린다
  reflect(o) {
    const g = this.g, M = this.M, E = this.ev?.n === 'mirror' ? this.ev : null, S = E?.there && !E.over ? E.man : null, keep = [...this.keep, ...Object.values(this.men).map(s => s.root)]; let rot = 0, was = null; if (!E) return M.reflect(g.renderer, g.scene, g.camera, { ...o, keep });
    M.reflect(g.renderer, g.scene, g.camera, { ...o, keep, before: () => { rot = M.rot; was = E.late.free; M.rot = rot - E.off; E.late.free = { a: E.late.def.a + rot - E.off * .55, r: E.late.def.r }; M.pose(); if (S) S.root.visible = true; }, after: () => { M.rot = rot; E.late.free = was; M.pose(); if (S) S.root.visible = false; } });
  }

  // ── E. 아무도 타지 않은 말 ──
  rider(E) {
    const g = this.g, C = this.C, L = this.M.mounts.filter(m => m.neck && m.def.r > 10 && !m.free), m = L.sort((a, b) => this.gap(a) - this.gap(b))[any([1, 2, 3])]; if (!m) return false; E.m = m; this.stain(m); const O = this.M.mounts.filter(o => o !== m && o.neck);
    E.run = (dt, E) => { const d = this.gap(m), k = clamp(E.t / 2) * (E.end ? clamp(1 - (E.t - E.end) / 1.2) : 1); m.dy = sin(E.t * 2.4) * .13 * k; m.sway = sin(E.t * 2.4 + .8) * .035 * k; m.dip = -.06 * sin(E.t * 2.4 + 1) * k; m.to = null; if ((E.c = (E.c ?? .6) - dt) < 0 && !E.end) { E.c = 1.31; this.sound('squeak', m, { from: [E.f = ((E.f ?? 0) + 1) % 4], gain: .3, rate: .66 }); }
      if (d < 6.5 && !E.song) { E.song = 1; g.sound.places.box.play({ ...this.M.at(m), y: DECK + 2, notes: 18, gain: .36, ref: 2.6, tone: 3000, send: .5, low: -5, beat: .36 }); } if (d < 2.6 && !E.end) { E.end = E.t; g.sound.places.box.stop(); m.swayV = 0; g.say('안장에 작은 손자국이 젖은 채로 남아 있다. 방금까지 누가 타고 있었다.', 4.4); if (!C.s.sat) C.s.sat = 1; }
      if (E.end && !E.other && E.t - E.end > 1.5) { const o = O.find(o => this.unseen(o) && this.gap(o) < 12); if (o) { E.other = o; const a = this.aim(o); o.to = null; o.turn = a.turn; o.look = a.look; this.sound('ratchet', o, { from: [0], gain: .3, rate: .6, length: .8 }); } } return !(E.end && E.t - E.end > 9) && E.t < 30; };
  }
  stain(m) { const T = this.g.THREE; if (!this.trace) { this.trace = new T.Group(); const mat = new T.MeshStandardMaterial({ color: 0x16100e, roughness: .12, transparent: true, opacity: .72, depthWrite: false }); for (const [x, y, z, r] of [[-.07, .012, .02, .075], [.07, .012, .02, .075], [.11, .0, .26, .035], [-.11, 0, .27, .035]]) { const q = new T.Mesh(new T.SphereGeometry(r, 12, 6), mat); q.scale.y = .22; q.position.set(x, y, z); this.trace.add(q); } } m.tilt.add(this.trace); this.trace.position.set(0, m.seat, 0); this.trace.visible = true; }

  // ── 말 사이의 몬스터 ──
  man(id) { const st = this.g.cast?.who?.[id]; if (!st?.ready) return null; let S = this.men[id]; if (S && S.actor.dead) S = null; if (!S) { S = this.men[id] = new Standin(st); this.g.scene.add(S.root); S.visible = false; } return S; }
  hush(S, E) { this.dark(.7); S.visible = false; E.gone = E.t; this.C.halt(true, true); }
  // 달아나면 음악과 발소리가 따라온다
  chase(E, id, S) { const g = this.g, p = g.player, v = hypot(p.vx, p.vz), d = this.C.near; if (E.fled || v < 4.2 || E.t < 3 || d < (E.d ?? 99) + 2) { E.d = min(E.d ?? 99, d); return; } E.fled = 1; g.sound.places.box.play({ x: 0, y: 7, z: 0, notes: 26, gain: .6, ref: 12, tone: 4200, send: .8, low: -3, beat: .17 }); for (let i = 0; i < 7; i++) g.after(.5 + i * .42, () => { const q = g.behind(max(3.6, 8 - i * .7), rnd(-.2, .2)); g.shot('tread_' + id, { ...q, y: p.body.y + .2, gain: .5, ref: 4, rate: rnd(.95, 1.08), solid: false }); }); }

  // 토끼: 말들 사이에 가만히 서 있다. 판이 돌 때마다 그림자처럼 지나간다
  rabbit(E) {
    const g = this.g, C = this.C, S = this.man('rabbit'); if (!S) return false; let a = this.side(PI * .8) - this.M.rot; this.glow(.55); C.drive({ sec: 99, top: rnd(.24, .34), up: 5, dir: any([-1, 1]), music: .5 }); const laps = rnd(1.1, 1.9) * TAU, r0 = this.M.rot;
    E.run = (dt, E) => { if (E.gone) return E.t - E.gone < 5; const A = a + this.M.rot, x = sin(A) * UNREST.lane, z = cos(A) * UNREST.lane; S.position.set(x, DECK, z); const e = g.eye, still = abs(C.w) < .01; S.rotation.y = still || E.stop ? atan2(e.x - x, e.z - z) : A + PI / 2; if (!S.visible && g.outOfView(x, DECK + 1.6, z)) S.visible = true; if (!S.visible && E.t > 3) S.visible = true; const d = hypot(e.x - x, e.z - z);
      if (!E.stop && abs(this.M.rot - r0) > laps && g.seen(x, DECK + 1.6, z, .8)) { E.stop = E.t; C.halt(true); g.sound.director && (g.sound.director.hushLeft = 5); } this.chase(E, 'rabbit', S); if (d < 4.6) { g.shot('rabbit_cloth', { x, y: DECK + 1.2, z, gain: .5, ref: 2.5, solid: false }); this.hush(S, E); } if (E.stop && E.t - E.stop > 4.5) this.hush(S, E); return E.t < 60; };
  }
  // 광대: 비어 있던 장미 마차에 앉아 있다. 지나갈 때마다 조금 더 몸을 내민다
  clown(E) {
    const g = this.g, C = this.C, S = this.man('clown'), c = C.mount('roseCoach'); if (!S) return false; this.glow(.8); C.drive({ sec: 99, top: rnd(.36, .5), up: 4, dir: 1, music: .7 }); E.pass = 0;
    E.run = (dt, E) => { if (E.gone) return E.t - E.gone < 6; const q = this.M.at(c), e = g.eye, un = g.outOfView(q.x, DECK + 1.5, q.z), d = hypot(e.x - q.x, e.z - q.z), out = min(.75, E.pass * .32); if (un && !E.was) { E.pass++; if (E.pass >= 1) S.visible = true; if (E.pass >= 2) this.sound('clown_laugh', c, { gain: .2 + E.pass * .08, rate: .9, ref: 5 }); } E.was = un; const o = (q.r + out) / q.r; S.position.set(q.x * o, DECK + .12, q.z * o); S.rotation.y = atan2(e.x - q.x, e.z - q.z); this.chase(E, 'clown', S);
      if ((E.pass >= 4 || E.t > 34) && !un && S.visible) { E.stop ??= E.t; if (E.stop === E.t) C.halt(true); } if (d < 4.2 || E.stop && E.t - E.stop > 3) { this.hush(S, E); g.after(2.4, () => this.sound('tine', c, { cut: 2, gain: .4, rate: 1.7 })); } return E.t < 70; };
  }
  // 인형: 말 한 마리에 타고 있다. 보고 있지 않을 때에만 자리를 바꾼다
  doll(E) {
    const g = this.g, S = this.man('doll'); if (!S) return false; const L = this.M.mounts.filter(m => !m.def.coach && m.def.r < 9 && !m.free); let m = L.filter(m => this.unseen(m)).sort((a, b) => this.gap(a) - this.gap(b))[0]; if (!m) return false; this.glow(.45); this.C.drive({ sec: 99, top: .13, up: 3, dir: any([-1, 1]), music: .28 }); E.n2 = 0; const sit = () => { const q = this.M.at(m), e = g.eye; S.position.set(q.x, q.y + m.seat * .42, q.z); S.rotation.y = atan2(e.x - q.x, e.z - q.z); }; sit(); S.visible = true; this.sound('doll_clack', m, { gain: .3, rate: .9 });
    E.run = (dt, E) => { if (E.gone) return E.t - E.gone < 6; sit(); const un = this.unseen(m); if (!un) { E.saw = (E.saw ?? 0) + dt; E.hid = 0; } else E.hid = (E.hid ?? 0) + dt; if (un && E.hid > .6 && E.saw > .5) { E.saw = 0; E.n2++; const near = L.filter(x => x !== m && this.unseen(x)).sort((a, b) => this.gap(a) - this.gap(b))[0]; if (near) { m = near; sit(); this.sound('doll_clack', m, { gain: .34 + E.n2 * .06, rate: .85 }); } } this.chase(E, 'doll', S); if (!un && this.gap(m) < 4 || E.n2 > 4 && !un && E.saw > 1.6) { this.sound('doll_fall', m, { gain: .3, rate: .9 }); this.hush(S, E); m.swayV = 1; } return E.t < 55; };
  }

  // ── CCTV에만 비치는 것 ──
  onAir(ch, on) { const g = this.g; if (this.C.fresh || !this.C.live || g.free) return; if (on) { if (this.airCh !== ch) { this.airCh = ch; const ids = ['rabbit', 'doll', 'clown'].filter(k => g.cast?.who?.[k]?.ready); this.air = ch && ids.length && !this.ev && Math.random() < .34 ? { S: this.man(any(ids)), at: [[], [5, DECK, 7.6], [2.1, DECK, -9.4], [1.5, GROUND, 24]][ch], t: g.time } : null; } const A = this.air; if (A?.S && g.time - A.t < 7) { A.S.position.set(...A.at); A.S.rotation.y = atan2(this.C.camera.position.x - A.at[0], this.C.camera.position.z - A.at[2]); A.S.update(.1); A.S.root.visible = true; this.keep = [A.S.root]; } } else { if (this.air?.S) this.air.S.root.visible = false; this.keep = []; } }
}
