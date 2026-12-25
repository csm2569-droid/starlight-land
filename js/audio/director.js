// 긴장 조절: 정적 → 멀리서 기척 → 가까운 기척 → (드물게) 큰 소리 → 다시 긴 정적
// 다음 소리를 예측할 수 없도록 시간, 종류, 방향을 모두 무작위로 정하고 같은 소리를 연달아 쓰지 않는다
import * as D from '../data/park.js';
import { inBuilding } from '../world/layout.js';
import { Loop, rnd, clamp, mix, smooth } from './engine.js';

const TAU = Math.PI * 2;
// 단계별 길이(초)와 기척 사이 간격(초)
const PHASES = { quiet: { len: [26, 64] }, stir: { len: [30, 65], gap: [7, 21] }, close: { len: [20, 42], gap: [5, 14] } };
const BEAT = .45;       // 추격 북의 한 박(초). tools/sounds.py의 BEAT와 같다
const PEAK_GAP = 165;   // 갑작스러운 큰 소리 사이의 최소 간격
// 장소의 불길함. 가까이 가기만 해도 소리가 먼저 달라진다
const OMEN = { haunted: .85, doll: .65, castle: .7, train: .6, factory: .55, circus: .5, arcade: .4, carousel: .35, wheel: .35, staff: .4, parade: .15, gate: .2, parking: .05, starlight: 1 };

export class Director {
  constructor(engine, space, weather, places) {
    this.e = engine; this.space = space; this.w = weather; this.p = places; this.time = 0; this.phase = 'quiet'; this.left = rnd(16, 26); this.next = 0; this.lastPeak = -60; this.used = new Map(); this.recent = []; this.dread = 0; this.quiet = 1; this.threat = 0; this.threatAt = null; this.steps = null; this.jobs = [{ at: 7, fn: () => this.farGroan() }, { at: 12, fn: () => this.w.strike(rnd(3.5, 5)) }, { at: 31, fn: () => this.fire('toy') }]; this.hushLeft = 0; this.around = 0; // 몬스터가 가까이 있는 정도 (play/presence.js)
    this.low = [0, 1].map(() => new Loop(engine, 'dread', { bus: 'dread', wide: true, solid: false, roll: 0, ref: 1, send: .1, seg: [10, 18], fade: 5 }));
    this.score = Object.fromEntries(['low', 'high', 'near', 'seek'].map(k => [k, new Loop(engine, 'hunt_' + k, { bus: 'hunt', wide: true, solid: false, roll: 0, ref: 1, send: .15, ...(k === 'seek' ? { seg: [11, 17], fade: 4 } : { beat: BEAT, seg: k === 'near' ? [7.2, 10.8] : [14, 21.6], vary: 0 }) })])); this.hunt = 0; this.near = 0; this.mix = {}; this.foes = new Map(); this.fears = new Map();
    const dark = a => a.dark ?? 0, inside = a => (a.b ? 1 : 0);
    // [가중치, 쉬는 시간(초), 실행]. 가중치는 장소와 단계에 따라 달라진다
    this.events = {
      laugh:    { far: a => .9, close: a => .25, rest: 70, run: () => this.laugh() },
      whisper:  { far: a => .15 + dark(a) * .8, close: a => .9 + dark(a) * 2.2, rest: 38, run: () => this.whisper() },
      toy:      { far: a => .8, close: a => .3, rest: 95, run: () => this.toy() },
      echo:     { far: a => 1.1, close: a => .2, rest: 50, run: () => this.echo() },
      walker:   { far: a => 1, close: a => 1.1 + dark(a), rest: 48, run: () => this.walker() },
      follow:   { far: a => 0, close: a => .8 + dark(a) * 1.6, rest: 85, run: () => this.follow() },
      clank:    { far: a => 1, close: a => .5, rest: 34, run: () => this.clank() },
      groan:    { far: a => .7, close: a => .3, rest: 45, run: () => this.farGroan() },
      slam:     { far: a => .5, close: a => .3 + inside(a) * .7, rest: 80, run: () => this.slam() },
      voices:   { far: a => .4, close: a => .5, rest: 110, run: () => this.voices() },
      train:    { far: a => .6, close: a => .4, rest: 130, run: () => this.p.runTrain(9, this.lift(4.5, 14)) },
      hush:     { far: a => .5, close: a => 1, rest: 75, run: () => (this.hushLeft = rnd(4, 8.5)) },
    };
  }
  fire(name) { return this.events[name]?.run(); }

  // 바깥에서는 빗소리에 묻히지 않을 만큼 키우고, 그동안 비를 조금 가라앉힌다. 실내에서는 덜 키운다
  lift(k, s = 4) { this.soft = Math.max(this.soft ?? 0, s); return mix(k, 1 + (k - 1) * .22, this.at?.cover ?? 0); }

  // 시야 밖의 한 점. 플레이어의 등 뒤나 옆, r0~r1 미터
  unseen(r0, r1, back = 1) { const e = this.e.ears, a = e.yaw + (Math.random() < .5 ? 1 : -1) * mix(rnd(0, Math.PI), rnd(1.75, Math.PI), back), r = rnd(r0, r1), x = e.x - Math.sin(a) * r, z = e.z - Math.cos(a) * r, y = e.y < -4 ? D.UNDER.floor : this.at?.b ? this.at.b.y : this.space.park.terrain.surface(x, z); return { x, y: y + 1.4, z, r }; }
  // 같은 공간(건물 안이면 건물 안)에 있는 한 점
  close(r0, r1) { let q; for (let i = 0; i < 9; i++) { q = this.unseen(r0, r1); const b = this.at?.b; if ((!b || inBuilding(b, q.x, q.z, -.4)) && this.space.block(this.e.ears, q) < .5) break; } return q; }

  laugh() { const near = this.phase === 'close' && Math.random() < .3, q = near ? this.unseen(16, 26) : this.unseen(42, 85, .5); return this.e.shot('laugh', { ...q, y: q.y + rnd(0, 5), ref: near ? 5 : 11, gain: (near ? .55 : .62) * this.lift(near ? 1.8 : 2.7), rate: rnd(.72, .95), tone: near ? 3800 : 2300, send: 1, wow: .012, fadeIn: .25, fadeOut: .7 }); }
  whisper() {
    const dark = this.at?.dark ?? 0, q = this.close(dark > .4 ? 1.6 : 3.5, dark > .4 ? 5 : 11), len = rnd(1.6, 5.5), s = this.e.shot('whisper', { ...q, ref: 1.7, roll: 1.3, gain: rnd(.3, .5) * (.8 + dark * .35) * this.lift(2.4, len), rate: rnd(.68, .88), offset: rnd(0, 3), length: len, send: .5, tone: 6500, fadeIn: .5, fadeOut: .8 });
    if (s && Math.random() < .5) { const e = this.e.ears, a = Math.atan2(q.z - e.z, q.x - e.x), dir = Math.random() < .5 ? 1 : -1; for (let i = 1; i <= 8; i++) this.jobs.push({ at: this.time + i * len / 8, fn: () => { if (!s.v.dead) this.e.place(s.v, e.x + Math.cos(a + dir * i * .32) * q.r, q.y, e.z + Math.sin(a + dir * i * .32) * q.r); } }); } // 등 뒤를 돌아 반대쪽 귀로 옮겨 간다
    return s;
  }
  toy() { if (this.p.box.on) return null; const q = this.unseen(18, 48, .7); this.p.box.play({ ...q, notes: Math.floor(rnd(4, 13)), gain: .5 * this.lift(1.5, 6), ref: 7, tone: 3400, send: .9, low: rnd(-3, 1) }); return true; }
  // 정체 모를 소리가 건물 사이를 되돌아온다. 되돌아올수록 어둡고 다른 방향에서
  echo() { const name = Math.random() < .55 ? 'clang' : 'slam', q = this.unseen(45, 75, .3), n = 3 + Math.floor(rnd(0, 3)), rate = rnd(.55, .8); let d = 0, a = Math.atan2(q.z - this.e.ears.z, q.x - this.e.ears.x), s; for (let i = 0; i < n; i++) { const r = 50 + i * 14; s = this.e.shot(name, { x: this.e.ears.x + Math.cos(a) * r, y: q.y + 5, z: this.e.ears.z + Math.sin(a) * r, cut: name === 'clang' ? 2 + (n % 3) : 1, ref: 13, gain: .62 * .58 ** i, rate, tone: 2400 * .66 ** i, delay: d, send: 1, solid: false }) ?? s; d += rnd(.42, .85); a += rnd(1.2, 2.5); } return s; }
  // 아무도 없는 곳을 걸어가는 발소리
  walker() { if (this.steps) return null; const close = this.phase === 'close', q = this.unseen(close ? 13 : 26, close ? 21 : 44), a = rnd(0, TAU); this.steps = { ...q, dx: Math.cos(a) * .8, dz: Math.sin(a) * .8, left: Math.floor(rnd(5, 13)), beat: rnd(.52, .78), wait: 0, gain: (close ? .5 : .7) * this.lift(2.2, 7), ref: close ? 4 : 7 }; return true; }
  // 플레이어의 걸음을 한 박자 늦게 따라오다가, 멈추면 한 걸음 더 딛고 멎는다
  follow() { if (this.time - (this.lastStep ?? -9) > 1) return null; this.tail = { left: Math.floor(rnd(6, 14)), still: 0, heard: 0 }; return true; }
  heardStep(kind, rate) { this.lastStep = this.time; const f = this.tail; if (!f) return; f.still = 0; f.kind = kind; f.heard++; if (f.left-- <= 0) return; this.jobs.push({ at: this.time + rnd(.2, .27), fn: () => this.tailStep(kind, rate) }); }
  tailStep(kind, rate, gain = .4) { const e = this.e.ears, r = rnd(4.5, 6.5), a = e.yaw + rnd(-.35, .35); this.e.shot(kind, { bus: 'step', x: e.x + Math.sin(a) * r, y: e.y - 1.5, z: e.z + Math.cos(a) * r, ref: 2.5, gain, rate: rate * .86, send: .7, tone: 5200 }); }
  clank() { const q = this.unseen(24, 60, .4), m = this.space.nearestWet('metal', q, 24) ?? q; return this.e.shot(Math.random() < .5 ? 'rattle' : 'clang', { bus: 'machine', x: m.x, y: m.y, z: m.z, ref: 7, gain: rnd(.4, .62) * this.lift(3, 2.5), rate: rnd(.6, .85), send: .9, tone: 5200 }); }
  farGroan() { const q = this.unseen(55, 90, .3); return this.e.shot('groan', { bus: 'machine', ...q, y: q.y + 14, ref: 17, gain: .5, rate: rnd(.6, .9), tone: 1500, solid: false, send: 1, fadeIn: .4, fadeOut: 1.5 }); }
  slam() { const q = this.unseen(22, 50, .5); return this.e.shot('slam', { ...q, ref: 8, gain: .55, rate: rnd(.7, .95), tone: 1800, send: 1 }); }
  voices() { const q = this.unseen(35, 60, .4); return this.e.shot('voices', { ...q, ref: 11, gain: .36 * this.lift(3.3, 6), rate: rnd(.55, .8), tone: 1700, send: 1, fadeIn: 1.2, fadeOut: 1.8 }); }
  // 갑작스러운 큰 소리: 한순간 비마저 잦아든 뒤에 터진다
  peak() {
    this.lastPeak = this.time; this.hushLeft = 3.2; const thunder = this.time - (this.w.lastNear ?? -999) > 200 && Math.random() < .5 && this.e.ears.y > -4; this.jobs.push({ at: this.time + rnd(2.4, 3.1), fn: () => { if (thunder) return this.w.strike(rnd(.2, .38)); const q = this.close(5, 9), o = { bus: 'machine', ...q, ref: 5, solid: false, send: 1 }; this.e.duck(.6, 4000, .5, 3); this.e.shot('clang', { ...o, gain: 1, rate: rnd(.72, .9), tone: 12000 }); this.e.shot('rattle', { ...o, from: [0, 1], gain: .7, rate: rnd(.6, .8), delay: rnd(.12, .3) }); } });
  }

  // 나중에 괴물이 생기면 호출: sound.threat(0~1, 위치). 보이기 전에 소리가 먼저 변한다
  // 여럿이면 가장 가까이 다가온 위협을 따른다. id 없이 0을 주면 모두 지운다
  setThreat(level, at = null, id = '') { if (level) this.fears.set(id, { level, at }); else if (id) this.fears.delete(id); else this.fears.clear(); let q = null; for (const f of this.fears.values()) if (!q || f.level > q.level) q = f; this.threat = clamp(q?.level ?? 0); this.threatAt = q?.at ?? null; }

  // 추격 음악: 1 = 쫓기며 보이는 중, .6 = 쫓기지만 시야에서 벗어남, .5 = 발견된 순간, .35 = 수색, .2 = 조사, 0 = 없음. still = 소리 없이 따라오는 중
  setHunt(level, d = 40, still = false, id = '') { if (level) this.foes.set(id, { level, d, still }); else if (id) this.foes.delete(id); else this.foes.clear(); let q = null; for (const f of this.foes.values()) if (!q || f.level > q.level || f.level === q.level && f.d < q.d) q = f; this.hunt = q?.level ?? 0; this.still = !!q?.still; this.near = clamp(1 - ((q?.d ?? 40) - 3) / 32); this.heel = q && q.level >= 1 && !q.still ? clamp((9.5 - q.d) / 6) : 0; }
  // 추격의 시작과 끝을 알리는 한 번의 소리. 방향만 있고 거리로는 줄지 않는다
  sting(name, q, gain) { const p = this.e.ears, a = Math.atan2(q.x - p.x, q.z - p.z); return this.e.shot(name, { bus: 'hunt', x: p.x + Math.sin(a) * 5, y: p.y, z: p.z + Math.cos(a) * 5, wide: true, solid: false, roll: 0, ref: 1, send: .3, gain, vital: true }); }
  playHunt() {
    const h = this.hunt, n = this.near, M = h >= 1 ? this.still ? { low: 0, high: .12 + n * .2, seek: .8 } : { low: .5 + n * .5, high: .15 + n * .75, near: this.heel, seek: 0 } : h >= .6 ? { low: .4, high: 0, seek: .45 } : h >= .5 ? { low: 0, high: 0, seek: 0 } : h >= .3 ? { low: 0, high: 0, seek: .55 + n * .45 } : h > 0 ? { low: 0, high: 0, seek: .3 + n * .25 } : { low: 0, high: 0, seek: 0 };
    M.near ??= 0; for (const k in M) { const was = this.mix[k] ?? 0; if (Math.abs(M[k] - was) < .05 && (M[k] || !was)) continue; this.mix[k] = M[k]; this.score[k].set(M[k], M[k] > was ? h >= 1 ? .5 : 2 : h === .5 ? .5 : k === 'near' ? 1.4 : h ? 3 : 6); }
    const p = this.e.ears, q = this.threatAt ?? p; for (const l of Object.values(this.score)) { const a = Math.atan2(q.x - p.x, q.z - p.z); l.at(p.x + Math.sin(a) * 6, p.y, p.z + Math.cos(a) * 6); }
  }

  pick(kind) {
    const list = Object.entries(this.events).filter(([n, v]) => this.time - (this.used.get(n) ?? -999) > v.rest && !this.recent.includes(n)).map(([n, v]) => [n, v[kind](this.at)]).filter(a => a[1] > 0); let r = Math.random() * list.reduce((s, a) => s + a[1], 0);
    for (const [n, w] of list) if ((r -= w) <= 0) { if (this.events[n].run()) { this.used.set(n, this.time); this.log?.(n); } this.recent = [n, ...this.recent].slice(0, 3); return n; } return null;
  }

  update(dt, at) {
    const e = this.e, p = e.ears, t = (this.time += dt); this.at = at; for (const j of this.jobs) if (j.at <= t) { j.done = true; j.fn(); } this.jobs = this.jobs.filter(j => !j.done);
    // 불길함: 장소에 다가갈수록 조금씩 커진다
    let o = 0; for (const f of D.FACILITIES) { if (!!f.under !== p.y < -4) continue; const [x0, z0, x1, z1] = f.area, d = Math.hypot(Math.max(x0 - p.x, 0, p.x - x1), Math.max(z0 - p.z, 0, p.z - z1)); o = Math.max(o, (OMEN[f.id] ?? .2) * smooth(34, 0, d)); } if (at.b) o = Math.min(1, o + .1); o = Math.max(o, (at.dark ?? 0) * .5, this.threat); this.dread += (o - this.dread) * Math.min(1, dt / 4);
    const k = this.dread, tense = { quiet: 0, stir: .35, close: 1 }[this.phase]; this.quiet += ((this.phase === 'quiet' ? .55 : 1) - this.quiet) * Math.min(1, dt / 5);
    this.low.forEach((l, i) => { const q = this.threatAt ?? { x: p.x + (i ? 9 : -9), y: p.y, z: p.z + (i ? -5 : 5) }; l.at(q.x, q.y, q.z); l.set(clamp(k - .25) * (.16 + tense * .3) + this.threat * .35, 4); });
    if (this.hushLeft > 0) this.hushLeft -= dt; if (this.soft > 0) this.soft -= dt; this.playHunt(); this.w.hushGoal = this.hunt === .5 ? .22 : this.hunt >= 1 ? .55 : this.hunt >= .3 ? .72 : this.hushLeft > 0 ? .3 : this.soft > 0 ? .64 : (1 - k * .16 - tense * k * .14) * (1 - .42 * this.around);

    if (this.calmFor > 0) { this.calmFor -= dt; this.phase = 'quiet'; this.left = Math.max(this.left, 9); this.steps = this.tail = null; } // 연출이 부탁한 고요. 비만 남는다
    if ((this.left -= dt) <= 0) { // 단계 넘기기
      const q = this.phase; if (q === 'quiet') this.phase = 'stir'; else if (q === 'stir') this.phase = Math.random() < .5 + k * .5 ? 'close' : 'quiet'; else { if (t - this.lastPeak > PEAK_GAP && Math.random() < .3 + k * .45) this.peak(); this.phase = 'quiet'; }
      const c = PHASES[this.phase]; this.left = rnd(...c.len) * (this.phase === 'quiet' ? mix(1.1, .7, k) : 1); this.next = c.gap ? rnd(1.5, c.gap[0]) : 0;
    }
    const g = PHASES[this.phase].gap; if (g && this.hunt < .3 && (this.next -= dt) <= 0) { this.pick(this.phase === 'stir' ? 'far' : 'close'); this.next = rnd(...g) * mix(1.15, .8, k) * (Math.random() < .15 ? 2 : 1); }

    const s = this.steps; if (s && (s.wait -= dt) <= 0) { s.x += s.dx; s.z += s.dz; s.wait = s.beat * rnd(.92, 1.1); const kind = p.y < -4 || at.b ? 'step_floor' : 'step_stone'; e.shot(kind, { bus: 'step', x: s.x, y: s.y - 1.3, z: s.z, ref: s.ref, gain: s.gain, rate: rnd(.74, .84), send: 1, tone: 4200 }); if (--s.left <= 0) this.steps = null; }
    const f = this.tail; if (f) { f.still += dt; if (f.still > .85) { if (f.heard > 2 && f.left > 0) this.tailStep(f.kind, .9, .5); this.tail = null; } }
  }
}
