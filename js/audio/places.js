// 장소마다 다른 소리: 놀이기구 기계음, 간판, 관람차, 실내 울림, 오르골
import * as D from '../data/park.js';
import { Loop, rnd, clamp, mix, smooth } from './engine.js';

const TAU = Math.PI * 2, hyp = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
// 오르골 판의 실제 녹음 음 세 개 [조각, 높이 Hz]. 나머지 음은 속도를 바꿔 만든다
const TINES = [[0, 1300.4], [1, 1032.1], [2, 773]], KEY = 1032.1;
// 작은 별 (저작권이 없는 옛 노래). 반음 단위 음높이, 0 = 도
const STAR = [0, 0, 7, 7, 9, 9, 7, null, 5, 5, 4, 4, 2, 2, 0, null, 7, 7, 5, 5, 4, 4, 2, null, 7, 7, 5, 5, 4, 4, 2, null];

// 태엽이 풀려 가는 오르골. 음정이 흔들리고, 이가 빠지고, 도중에 멎는다
export class MusicBox {
  constructor(engine) { this.e = engine; this.left = 0; this.next = 0; }
  get on() { return this.left > 0; }
  play(o) { this.o = { bus: 'tune', gain: .5, ref: 5, send: .5, tone: 5200, ...o }; this.i = Math.floor(rnd(0, 4)) * 8; this.left = o.notes ?? Math.floor(rnd(7, 30)); this.beat = o.beat ?? rnd(.4, .56); this.sag = 0; this.next = this.e.t + .05; this.low = o.low ?? 0; this.wow = rnd(0, 6); }
  stop() { this.left = 0; }
  update() {
    const e = this.e; if (!this.left || !e.ready || e.t < this.next - .1) return; const n = STAR[this.i++ % STAR.length], last = this.left < 7; this.left--; if (last) this.sag += .012; // 끝날수록 느려지고 낮아진다
    if (n !== null && Math.random() > .06) { const s = n + this.low - this.sag * 14 + Math.sin(e.t * .9 + this.wow) * .32 + Math.sin(e.t * 3.7) * .1 + (Math.random() < .05 ? -1 : 0), f = KEY * 2 ** (s / 12), [cut, f0] = TINES.reduce((a, b) => Math.abs(Math.log(b[1] / f)) < Math.abs(Math.log(a[1] / f)) ? b : a); e.shot('tine', { ...this.o, cut, rate: f / f0, gain: this.o.gain * rnd(.65, 1), delay: Math.max(.01, this.next - e.t), wow: .006, fadeOut: .5 }); }
    this.next += this.beat * (1 + this.sag * 5) * (n === null ? 1.4 : 1) * rnd(.94, 1.07) + (Math.random() < .04 ? rnd(.3, .9) : 0);
  }
}

// 저절로 켜졌다 꺼지는 낡은 기계. 힘겹게 돌기 시작해 불규칙하게 돌다가 멎는다
class Machine {
  constructor(engine, { x, y, z, reach = 60, rest = [18, 60], run = [16, 48], parts, extra }) { Object.assign(this, { e: engine, x, y, z, reach, rest, run, extra }); this.power = 0; this.on = false; this.left = rnd(4, 20); this.tick = 0; this.shake = rnd(0, 9); this.parts = parts.map(([name, gain, rate, o = {}]) => { const l = new Loop(engine, name, { bus: 'machine', ref: 7, roll: 1.15, send: .3, seg: [5, 11], ...o }).at(x + (o.dx ?? 0), y + (o.dy ?? 0), z + (o.dz ?? 0)); return { l, gain, rate }; }); }
  update(dt, p, quiet) {
    const near = hyp(this, p) < this.reach && Math.abs(p.y - this.y) < 30; if ((this.left -= dt) <= 0) { this.on = !this.on && near; this.left = this.on ? rnd(...this.run) : rnd(...this.rest); }
    this.power += ((this.on && near ? 1 : 0) - this.power) * Math.min(1, dt / (this.on ? 2.6 : 3.4)); this.shake += dt; const s = this.shake, stumble = Math.sin(s * .83) * Math.sin(s * 1.91) > .72 ? .62 : 1, k = this.power; // 가끔 걸리듯 느려진다
    for (const { l, gain, rate } of this.parts) { l.set(k > .03 ? gain * k * quiet * (.82 + .18 * Math.sin(s * 1.3)) : 0, .5); l.speed(rate * mix(.3, 1, k) * stumble * (1 + .04 * Math.sin(s * .6)), .6); }
    if (k > .45 && this.extra && (this.tick -= dt * stumble) <= 0) this.tick = this.extra(this, quiet);
  }
}

export class Places {
  constructor(engine, space, weather) {
    this.e = engine; this.space = space; this.w = weather; this.time = 0; this.box = new MusicBox(engine); this.signIn = 2; this.groanIn = 5; this.boardIn = 6; this.tuneIn = 7; this.train = null; const e = engine;
    const M = o => new Machine(engine, o), hit = (name, o) => e.shot(name, { bus: 'machine', ref: 6, send: .35, ...o });
    this.machines = [
      // 회전목마의 기계 소리는 실제로 돌 때만 난다 (play/carousel.js)
      M({ x: -168, y: 8, z: 5, reach: 70, rest: [40, 110], run: [10, 24], parts: [['motor', .5, .55, { ref: 9 }]], extra: (m, q) => { hit('ratchet', { x: -164, y: 8, z: 3, gain: .2 * q, rate: rnd(.6, .8), length: 2.5 }); return rnd(3, 7); } }),
      M({ x: -150, y: 4, z: -130, reach: 85, parts: [['motor', .5, .7], ['fan', .32, .7]], extra: (m, q) => { hit('ratchet', { x: rnd(-165, -135), y: 5, z: rnd(-140, -120), gain: .3 * q, rate: rnd(.6, .9), length: rnd(1.5, 4) }); return rnd(4, 11); } }),
      M({ x: 185, y: 5, z: -172, reach: 95, run: [22, 60], parts: [['gears', .7, .5, { ref: 11 }], ['motor', .5, .6, { ref: 12 }]], extra: (m, q) => { hit(Math.random() < .3 ? 'clang' : 'ratchet', { x: rnd(165, 210), y: 5, z: rnd(-190, -155), gain: .3 * q, rate: rnd(.55, .8), length: 3 }); return rnd(3, 9); } }),
      M({ x: 160, y: 4, z: 130, reach: 60, parts: [['radio', .16, .8, { ref: 4 }], ['fan', .35, 1.1]], extra: (m, q) => { if (!this.box.on && Math.random() < .5) this.box.play({ x: rnd(145, 175), y: 3.5, z: rnd(118, 142), notes: Math.floor(rnd(3, 9)), beat: .19, low: 5, gain: .22 * q, tone: 2600 }); return rnd(6, 16); } }),
      M({ x: 178, y: 6, z: 20, reach: 60, rest: [30, 80], run: [10, 22], parts: [['fan', .5, .55, { ref: 9 }]], extra: (m, q) => { hit('squeak', { x: rnd(160, 196), y: 14, z: rnd(4, 36), from: [6, 7], rate: rnd(.4, .55), gain: .2 * q }); return rnd(3, 8); } }),
      M({ x: 215, y: 3, z: 210, reach: 50, rest: [12, 40], parts: [['fan', .4, .9], ['radio', .2, .9, { dx: 6, ref: 3 }]] }),
      M({ x: -80, y: -6, z: -122, reach: 120, rest: [25, 70], run: [14, 40], parts: [['motor', .55, .42, { ref: 14, send: .9 }]] }),
    ];
    const R = (name, o) => new Loop(engine, name, { solid: false, wide: true, roll: 0, ref: 1, seg: [9, 16], fade: 4, ...o });
    this.room = [0, 1].map(() => R('room', { bus: 'wind', send: .25 })); this.steel = new Loop(engine, 'wind_steel', { bus: 'wind', ref: 16, roll: .9, solid: false, send: .4, seg: [9, 17], fade: 4 }).at(-168, 34, 5);
  }
  // 유령 열차: 아무도 없는 선로를 따라 소리만 지나간다
  runTrain(speed = 9, loud = 1) { if (this.train) return false; const T = D.TRACK, p = this.e.ears; let s = 0, bd = 1e9; T.forEach((q, i) => { const d = Math.hypot(q[0] - p.x, q[2] - p.z); if (d < bd) { bd = d; s = i; } }); if (bd > 75) return false; this.train = { i: s - 3, t: 0, life: 0, speed, loud, l: [new Loop(this.e, 'gears', { bus: 'machine', ref: 9, send: .5, seg: [4, 8], rate: 1.05 }), new Loop(this.e, 'motor', { bus: 'machine', ref: 12, send: .4, rate: .9 })] }; return true; }

  update(dt, at, { quiet = 1, dread = 0, fine = 0 } = {}) {
    if (fine > .5) for (const k of ['groanIn', 'signIn', 'tuneIn', 'boardIn']) this[k] = Math.max(this[k], 3); // 정상일 때는 낡은 소리가 나지 않는다
    const e = this.e, p = e.ears, t = (this.time += dt), w = this.w.wind, under = p.y < -4; if (!e.ctx) return; for (const m of this.machines) m.update(dt, p, quiet); this.box.update();
    // 실내의 낮은 울림
    const inside = at.b || under || at.kind === 'tent' ? at.cover : 0; this.room.forEach((l, i) => { l.at(p.x + (i ? -12 : 12), p.y + 1, p.z + (i ? 7 : -7)); l.rate = under ? .72 : 1; l.set(inside * (under ? .2 : .17) * (1 + dread * .4), 2); });
    // 관람차: 바람이 셀수록 자주, 높은 곳에서 신음하듯 삐걱거린다
    const wheel = Math.hypot(p.x + 168, p.z - 5); this.steel.set(under ? 0 : (.2 + w * .6) * smooth(150, 45, wheel) * (1 - at.cover * .6), 2);
    if ((this.groanIn -= dt * (.5 + w)) <= 0) { this.groanIn = rnd(5, 17); if (wheel < 130 && !under) { const a = rnd(0, TAU); e.shot('groan', { bus: 'machine', x: -168 + rnd(-4, 4), y: 48 + Math.sin(a) * 32, z: 5 + Math.cos(a) * 32, ref: 26, roll: .9, solid: false, gain: rnd(.3, .6) * (.55 + w * .6) * mix(.6, 1, quiet), rate: rnd(.78, 1.1), send: .6, fadeIn: .2, fadeOut: 1 }); } }
    // 바람에 흔들리는 간판. 정문에서는 더 잦다
    const gate = p.z > 196 && p.z < 275 && Math.abs(p.x) < 60; if ((this.signIn -= dt * (.35 + w * 1.5)) <= 0) { this.signIn = rnd(gate ? 1.6 : 4, gate ? 5 : 13); const near = this.space.signs.filter(g => hyp(g, p) < (gate ? 45 : 24)); if (gate) near.push({ x: rnd(-5, 5), y: 6.5, z: 258 }, { x: rnd(-6, 6), y: 6.5, z: 258 }); if (near.length && !under) { const g = near[Math.floor(rnd(0, near.length))], big = (g.w ?? 9) > 8; e.shot('squeak', { bus: 'machine', x: g.x, y: g.y + 1, z: g.z, from: big ? [4, 5, 6, 7] : [0, 1, 2, 3, 8, 9], rate: big ? rnd(.42, .66) : rnd(.7, 1), ref: 5, gain: rnd(.2, .5) * (.4 + w * .8) * mix(.65, 1, quiet), send: .4, fadeOut: .3 }); if (w > .7 && Math.random() < .35) e.shot('rattle', { bus: 'machine', x: g.x, y: g.y, z: g.z, from: [2, 3, 4, 5], ref: 4, gain: .22, rate: rnd(.7, .95), delay: rnd(.3, .9), send: .4 }); } }
    // 회전목마의 동요. 가까이 가면 이따금 저절로 흘러나온다
    const cd = Math.hypot(p.x, p.z); if ((this.tuneIn -= dt) <= 0) { this.tuneIn = rnd(26, 75); if (cd < 62 && !under && !this.box.on) this.box.play({ x: 0, y: 8, z: 0, gain: .5 * mix(.55, 1, quiet), ref: 9, low: -7, tone: 3600, notes: Math.floor(rnd(12, 40)) }); }
    // 낡은 건물의 마룻바닥과 인형의 집
    if ((this.boardIn -= dt) <= 0) { this.boardIn = rnd(7, 24); const b = at.b; if (b && b.floors > 1 && !under) e.shot('board', { bus: 'machine', x: p.x + rnd(-8, 8), y: b.y + rnd(3.5, 6), z: p.z + rnd(-8, 8), gain: rnd(.14, .34), rate: rnd(.6, .85), ref: 3, send: .7 }); if (b?.id === 'doll_house' && !this.box.on && Math.random() < .55) this.box.play({ x: 134 + rnd(-14, 14), y: 6, z: -70 + rnd(-12, 12), notes: Math.floor(rnd(3, 11)), gain: .32, low: 0 }); }
    const T = this.train; if (T) { T.life += dt; const N = D.TRACK.length, g = i => D.TRACK[(i % N + N) % N], a = g(T.i), b = g(T.i + 1); T.t += dt * T.speed / Math.hypot(b[0] - a[0], b[2] - a[2]); const k = Math.min(1, T.t), x = mix(a[0], b[0], k), y = mix(a[1], b[1], k) + .8, z = mix(a[2], b[2], k); if (T.t >= 1) { T.t = 0; T.i++; } const env = smooth(0, 4, T.life) * smooth(24, 17, T.life); T.l.forEach((l, i) => l.at(x, y, z).set(T.life > 24 ? 0 : env * (i ? .6 : .85) * T.loud + .003, .3)); if (T.life > 26 && T.l.every(l => !l.v)) { T.l.forEach(l => e.loops.delete(l)); this.train = null; } }
  }
}
