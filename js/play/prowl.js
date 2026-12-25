// 몬스터가 내는 소리의 감독: 발소리, 뒤척임, 발견음, 추격의 시작과 끝, 문을 부수려는 소리
// 화면을 보지 않아도 무엇이, 어디서, 어떤 상태로 오는지 알 수 있게 한다. 상태는 brain.js가 정하고 여기서는 소리만 낸다
//   대기 = 조용함 / 순찰, 복귀 = 발소리 / 경계 = 뒤척임(fidget) / 조사, 수색 = 발소리와 뒤척임 / 발견 = alarm / 추격 = 빠른 발소리, start, director.js의 추격 음악 / 끝 = end
// 녹음은 tools/sounds.py의 tread_*, alarm_*, chase_*, door_bash
import { comfort } from './comfort.js';
import { clamp, mix, smooth, rnd } from '../audio/engine.js';

const { hypot, abs, max, min, atan2, sin, cos } = Math, many = (a, b) => Array.from({ length: b - a }, (_, i) => a + i), any = a => a[Math.floor(Math.random() * a.length)];
export const PROWL = {
  again: 14,      // 같은 몬스터의 발견음은 이만큼(초) 지나야 다시 난다
  apart: 8,       // 그동안 이만큼(초) 이상 정말로 놓치고 있었어야 한다. 잠깐 가려졌다 다시 보인 것은 새로 발견한 것이 아니다
  crowd: 1.5,     // 다른 몬스터의 발견음과 이만큼 안에 겹치면 충격음은 빼고 목소리만 낸다
  restart: 7,     // 추격 시작음 사이의 최소 간격(초)
  letGo: 1.2,     // 놓친 뒤 이만큼(초) 다시 쫓지 않으면 끝난 것으로 본다
  rest: [.45, .75], // 가장 중요한 한 마리가 아닌 몬스터의 소리 크기 [누군가 쫓는 중, 평소]
};
// 저마다의 걸음. step = tread_* 녹음에서 디딤 조각의 수, 나머지는 곁들이는 소리
//   gain, ref = [걸을 때, 달릴 때] 크기와 원래 크기로 들리는 거리(m)   gap = 두 디딤 사이의 최소 간격(초)   late = 박자가 어긋나는 정도(초)   even = 크기의 고른 정도(1이면 늘 같음)
//   floor = 바닥 재질 소리의 [크기, 속도]   more = [곁들이는 소리의 빈도: 걸을 때, 달릴 때], within = 그 소리가 들리는 거리
export const GAIT = {
  rabbit: { step: 7, all: 11, gain: [.95, 1.3], ref: [5, 7.5], gap: .13, late: .07, even: .55, floor: [.35, .55], more: [.24, .12], within: 26 },
  star:   { step: 5, all: 9,  gain: [.85, 1.15], ref: [5, 7], gap: .1, late: .006, even: .97, floor: [.45, .74], more: [.5, .4], within: 17 },
  bear:   { step: 6, all: 9,  gain: [1.15, 1.6], ref: [7.5, 12], gap: .2, late: .035, even: .8, floor: [.25, .5], more: [.3, .15], within: 15 },
  clown:  { step: 7, all: 12, gain: [.8, 1.1], ref: [4.6, 6.5], gap: .07, late: .1, even: .6, floor: [.3, .95], more: [.2, .16], within: 20 },
  sheep:  { step: 7, all: 10, gain: [.55, .95], ref: [4.2, 6.5], gap: .06, late: .03, even: .8, floor: [.3, 1.2], more: [.22, .1], within: 14 },
  doll:   { step: 5, all: 11, gain: [.7, 1], ref: [3.6, 5.5], gap: .07, late: .045, even: .6, floor: [.14, 1.3], more: [.45, .3], within: 9 },
};
// 걸음마다 덧붙는 그 몬스터만의 소리 (gait_* 녹음). 래빗 = 발톱이 바닥을 긁음, 스타페이스 = 쇠 울림, 뭉치 = 땅이 꺼지는 저음, 빙글이 = 뒤틀린 태엽, 목화 = 긴 목과 관절의 마찰, 여럿이 = 부딪치는 작은 관절
//   chance, gain = [걸을 때, 달릴 때] 붙는 비율과 크기   within = 들리는 거리(m)   late = 디딘 뒤 이만큼(초) 사이에   low = 가까이 왔을 때 바닥으로 전해지는 저음의 크기
export const QUIRK = {
  rabbit: { chance: [.55, .4], gain: [.6, .75], within: 34, late: [.05, .15], low: .6 },
  star:   { chance: [1, 1],    gain: [.34, .5], within: 40, late: [0, 0],     low: .4 },
  bear:   { chance: [1, 1],    gain: [.6, .9],  within: 46, late: [0, .02],   low: 1.1 },
  clown:  { chance: [.4, .34], gain: [.45, .6], within: 32, late: [.02, .12], low: .32 },
  sheep:  { chance: [.34, .26], gain: [.55, .7], within: 30, late: [.02, .1], low: .22 },
  doll:   { chance: [.8, .65], gain: [.5, .7],  within: 20, late: [.01, .06], low: .14 },
};
const LOUD = [1.18, 1.32], REACH = 1.3; // 모든 발소리의 크기 [걸을 때, 달릴 때]와 들리는 거리의 배율
for (const G of Object.values(GAIT)) { G.main = many(0, G.step); G.extra = many(G.step, G.all); }
// 공간마다 발소리가 울리는 정도
const RING = { outdoor: .4, alley: .8, room: .6, wood: .5, tile: .85, metal: .95, hall: 1.05, tent: .5, tunnel: 1.15, under: 1.05 };
const RANK = { spot: 5, chase: 4, search: 3, probe: 2, alert: 2, grab: 6 };

export class Prowl {
  constructor(game) { this.g = game; this.t = 0; this.last = {}; this.turnOf = {}; this.begun = -99; this.held = {}; this.ending = undefined; this.main = null; this.log = []; }
  get e() { return this.g.sound.engine; }
  note(id, what, m) { this.log.push([+this.t.toFixed(2), id, what, m?.mode, m ? +m.d.toFixed(1) : 0]); if (this.log.length > 500) this.log.splice(0, 200); }
  all() { const g = this.g; return [...Object.values(g.cast?.who ?? {}), g.stalker, g.gallery?.m].filter(m => m?.live); }
  get chased() { return this.all().some(m => m.tracking && !m.mute); }

  // 여럿이 함께 있을 때는 가장 급한 한 마리의 소리를 앞에 둔다
  update(dt) {
    this.t += dt; const L = this.all(); this.main = L.sort((a, b) => (RANK[b.mode] ?? 1) - (RANK[a.mode] ?? 1) || a.d - b.d)[0] ?? null;
    if (this.ending !== undefined && (this.ending -= dt) <= 0) { this.ending = undefined; this.finish(); }
    for (const m of L) {
      const p = m.prowl ??= { yaw: m.yaw, turn: 0, turned: -9, still: 0, steps: [], stepAt: -9, near: 0 }, dy = abs(atan2(sin(m.yaw - p.yaw), cos(m.yaw - p.yaw))); p.yaw = m.yaw; if (m.tracking) this.held[m.id] = this.t;
      p.turn = max(0, p.turn - dt * .35) + (dy < .6 ? dy : 0); if (dy > dt * .6) p.turned = this.t; if (m.pace > .12) p.still = 0; else p.still += dt;
      if (p.still > .06 && p.steps.length) { for (const s of p.steps) if (!s.v.dead && s.end > this.e.t) this.e.set(s.v, 0, .08); p.steps = []; } // 멈추면 발소리도 그 자리에서 끊긴다
      if (p.turn > 1 && m.pace < .3 && m.mode !== 'idle' && m.mode !== 'show') { p.turn = 0; this.fidget(m, .7); }
    }
  }
  weight(m) { return !this.main || this.main === m ? 1 : PROWL.rest[this.main.tracking ? 0 : 1]; }
  // 몬스터가 있는 곳의 울림과 바닥. 0.4초마다 다시 본다
  place(m) { const p = m.prowl, S = this.g.sound.space, b = m.body; if (!p.at || this.t - p.atT > .4) { p.at = S.where({ x: b.x, y: b.y + 1.5, z: b.z }); p.atT = this.t; [p.floor] = S.ground(b, p.at); } return p; }

  // ── 발소리: 발이 땅에 닿는 순간마다 actor.js가 부른다 ──
  tread(m, o) {
    const G = GAIT[m.id], g = this.g; if (!G || !m.live || m.mode === 'grab') return; if (!m.prowl) this.update(0); const p = this.place(m), d = m.d, settle = o.speed === .6; // 멈춘 뒤 발을 고쳐 디딘 것
    if (settle && this.t - p.turned > .7) return; if (!settle && p.still > .06) return; if (this.t - p.stepAt < G.gap) return; p.stepAt = this.t;
    const top = m.k?.run ?? 5, slow = m.k?.walk ?? 1.2, run = m.mode === 'chase' ? max(.7, smooth(slow, top, o.speed)) : smooth(slow * 1.2, top, o.speed) * .8, W = this.weight(m) * (m.softly ?? 1), close = clamp(1 - d / 13), dolly = m.id === 'doll';
    let k = mix(...G.gain, run) * mix(...LOUD, run) * (1 + close * .8) * mix(rnd(.45, 1.15), 1, G.even) * W * (settle ? .35 : 1) * (o.hand ? .7 : 1), late = rnd(0, G.late) * (run > .5 ? .5 : 1);
    if (dolly) { if (m.mute) { k *= .8; if (d < 7.5 && this.t > p.near) { p.near = this.t + rnd(1.1, 3); this.rub(m, G, .8); } } else if (m.mode !== 'chase') k *= mix(.6, 1, smooth(16, 5, d)); } // 살금살금 올 때도 관절 소리는 먼저 들린다
    const at = { x: o.x, y: o.y + .1, z: o.z };
    const s = { bus: 'foe', foe: true, ...at, ref: mix(...G.ref, run) * REACH, tone: 480 + 13500 * Math.exp(-d / 13), send: (RING[p.at.kind] ?? .6) * mix(.75, 1.5, smooth(6, 30, d)) }, a = g.shot('tread_' + m.id, { ...s, from: G.main, gain: k, rate: rnd(.95, 1.05), delay: late }); // 멀수록 고음이 먼저 사라져 둔탁해진다
    const keep = q => q && p.steps.push(q); p.steps = p.steps.filter(q => q.end > this.e.t); keep(a); this.note(m.id, settle ? 'settle' : run > .5 ? 'run' : 'step', m);
    if (d < 32) keep(g.shot(p.floor, { ...s, gain: G.floor[0] * 1.35 * k, rate: G.floor[1] * rnd(.94, 1.06), delay: late + .012 }));
    if (m.id === 'clown' && !settle && Math.random() < .14) g.shot('tread_clown', { ...s, from: [1, 4, 6], gain: k * .6, delay: late + rnd(.09, .16) }); // 한 발을 두 번 딛는다
    const Q = QUIRK[m.id], own = !settle && d < Q.within && Math.random() < mix(...Q.chance, run); // 가까울수록 몸무게가 바닥으로 전해진다. 저음은 벽을 넘어온다
    if (!settle && d < 17) keep(g.shot('tread_low', { ...s, gain: Q.low * smooth(17, 3, d) * mix(.75, 1.25, run) * W, rate: rnd(.92, 1.08), tone: 520, delay: late, send: .2 }));
    if (own) { keep(g.shot('gait_' + m.id, { ...s, y: s.y + (m.id === 'sheep' ? .9 : 0), gain: mix(...Q.gain, run) * (.6 + close * .6) * W, rate: m.id === 'star' ? 1 : rnd(.9, 1.1) * mix(1, 1.12, run), delay: late + rnd(...Q.late), tone: s.tone * 1.3 })); this.note(m.id, 'gait', m); }
    else if (!settle && d < G.within && Math.random() < mix(...G.more, run)) this.flourish(m, G, s, d, run, W);
  }
  flourish(m, G, s, d, run, W) {
    const g = this.g, near = smooth(G.within, 3, d); if (m.id === 'doll') return this.rub(m, G, W); const k = { rabbit: .7, star: .1 + near * .55, bear: .4, clown: .34, sheep: .45 }[m.id] * W, up = { bear: 1.2, sheep: .8 }[m.id] ?? 0;
    g.shot('tread_' + m.id, { ...s, y: s.y + up, from: G.extra, gain: k, rate: rnd(.92, 1.08), delay: rnd(.05, .16), tone: s.tone * 1.2 });
  }
  rub(m, G, k = 1) { m.sing('tread_doll', { bus: 'foe', foe: true, from: G.extra, gain: .75 * k, rate: rnd(.85, 1.15), ref: 3 }, any(['headA', 'chest', 'hips'])); this.note(m.id, 'joint', m); }

  // ── 뒤척임: 경계하거나 두리번거리거나 제자리에서 몸을 돌릴 때 ──
  fidget(m, k = 1) {
    const p = m.prowl; if (!p || m.d > 34 || this.t < (p.fidget ?? 0)) return; p.fidget = this.t + .55; const o = { bus: 'foe', foe: true, ref: 4, gain: k * this.weight(m) }, S = (n, q, bone) => m.sing(n, { ...o, ...q, gain: o.gain * (q.gain ?? 1) }, bone);
    ({ rabbit: () => { S('rabbit_cloth', { gain: .6, rate: rnd(1.3, 1.8), length: .5 }); if (Math.random() < .5) S('tread_rabbit', { from: [7, 9], gain: .45, delay: .15, rate: 1.15 }, 'hips'); }, star: () => { for (let i = 0; i < 1 + (Math.random() < .6); i++) S('star_click', { gain: .6, rate: rnd(.85, 1.15), delay: i * rnd(.1, .2) }); }, bear: () => S('tread_bear', { from: [6, 7, 8], gain: .7, rate: rnd(.9, 1.1) }, 'hips'),
      clown: () => S(Math.random() < .5 ? 'clown_crack' : 'tread_clown', Math.random() < .5 ? { gain: .5, cut: 1 } : { gain: .5, cut: 0 }), sheep: () => { S('tread_sheep', { from: [7, 8, 9], gain: .6 }, 'chest'); if (Math.random() < .45) S('sheep_bell', { cut: 2, gain: .3, rate: rnd(.95, 1.1) }, 'chest'); }, doll: () => this.rub(m, GAIT.doll, k * .8) })[m.id]?.(); this.note(m.id, 'fidget', m);
  }

  // 새로 알아본 것인지. 잠깐 가려졌다 다시 보인 것이나 쫓는 동안 계속 보이는 것은 아니다
  fresh(m) { const now = this.t; return now - (this.last[m.id] ?? -99) >= PROWL.again && now - (this.held[m.id] ?? -99) >= PROWL.apart; }
  // ── 발견: 정말로 플레이어를 알아본 순간에만 brain.js의 spotted가 부른다 ──
  // 거의 동시에 여럿이 알아보면 더 급한(가까운) 쪽의 충격음 하나만 남기고, 나머지는 뒤늦은 목소리만 낸다
  alarm(m, force = false, fresh = this.fresh(m)) {
    const g = this.g, now = this.t; if (!force && !fresh) { this.note(m.id, 'again', m); return false; } let crowd = !force && now - max(-99, ...Object.entries(this.last).filter(([k]) => k !== m.id).map(q => q[1])) < PROWL.crowd; const L = this.lead; if (crowd && L && now - L.at < .3 && m.d < L.m.d - 3) { for (const s of L.s) if (s && !s.v.dead) this.e.set(s.v, 0, .05); crowd = false; } this.last[m.id] = now;
    const v = this.turnOf[m.id] = 1 - (this.turnOf[m.id] ?? 1), soft = comfort.gentle, b = m.body, o = { bus: 'alarm', vital: true, solid: false, fadeIn: soft ? .16 : .002 }, n = 'alarm_' + m.id;
    const s = []; if (!soft && !crowd) this.e.duck(.2, 1800, .6, 1.2); if (!crowd) s[0] = g.shot(n, { ...o, cut: v, x: b.x, y: b.y + 1.2, z: b.z, wide: true, ref: 7, roll: .22, send: .6, gain: soft ? .5 : 1.3 }); // 충격은 방향을 지닌 채 어디서나 크게
    s[1] = m.sing(n, { ...o, cut: 2 + v, ref: 9, roll: .75, send: .8, gain: (soft ? .5 : { star: .7, bear: .95 }[m.id] ?? .95) * (crowd ? .6 : 1), delay: crowd ? .5 : 0 }); if (!crowd) this.lead = { m, s, at: now }; this.note(m.id, crowd ? 'alarm-voice' : 'alarm', m); return true;
  }

  // ── 추격 ──
  start(m) { this.ending = undefined; if (m.mute || this.t - this.begun < PROWL.restart) return; this.begun = this.t; const go = () => m.live && this.g.sound.director.sting('chase_in', m.body, comfort.gentle ? .45 : .8); this.t - (this.last[m.id] ?? -99) < .6 ? this.g.after(.75, go) : go(); // 발견음의 충격이 지나간 뒤에 이어진다
    this.note(m.id, 'start', m); }
  // 놓치거나 포기했을 때. 북이 멀어지고, 플레이어의 거친 숨이 남는다
  end(m) { if (this.all().some(q => q !== m && q.tracking)) return; this.ending = PROWL.letGo; this.from = { ...m.body }; this.who = m.id; }
  finish() { if (this.all().some(m => m.tracking) || this.g.frozen) return; const s = this.g.sound; s.director.sting('chase_out', this.from, .6); s.effort = max(s.effort, .8); this.note(this.who, 'end'); this.begun = min(this.begun, this.t - PROWL.restart); }
  // 잠긴 문을 몸으로 받거나 손잡이를 비튼다
  bash(m, q) { const g = this.g, n = m.bang ?? 0, twist = n % 3 === 1; g.shot('door_bash', { bus: 'foe', foe: true, vital: true, x: q.x, y: q.y + 1.2, z: q.z, from: twist ? [4, 5, 6] : [0, 1, 2, 3], gain: twist ? .8 : { bear: 1.5, sheep: .9, doll: .8 }[m.id] ?? 1.15, rate: { bear: .82, sheep: 1.08, doll: 1.15 }[m.id] ?? 1, ref: 7, send: 1, solid: false }); if (!twist && m.d < 9) g.quake = max(g.quake ?? 0, .35 * (1 - m.d / 9)); if (n % 3 === 0) this.fidget(m); this.note(m.id, twist ? 'twist' : 'bash', m); }
  // 닫힌 문 앞에 멈춰 섰다. 손잡이를 건드려 보거나, 문 너머에서 숨소리만 난다
  linger(m, q) { const g = this.g, o = { bus: 'foe', foe: true, x: q.x, y: q.y + 1.3, z: q.z, ref: 3.4, send: .8, solid: false }, B = { rabbit: ['rabbit_breath', 1], star: ['star_noise', .5], bear: ['bear_growl', .5, 1], clown: ['clown_laugh', .35, 1], sheep: ['sheep_breath', 1], doll: ['doll_choir', .4, 0] }[m.id]; g.shot(B[0], { ...o, gain: B[1], ...(B[2] !== undefined ? { cut: B[2] } : {}), rate: rnd(.82, .95), delay: .25 }); if (Math.random() < .6) g.shot('door_bash', { ...o, from: [4, 5, 6], gain: .4, rate: rnd(.85, 1), delay: rnd(.5, 1) }); else for (let i = 0; i < 3; i++) g.shot('knock', { ...o, cut: i % 2, gain: .35, rate: .85, delay: .5 + i * .42 }); q.shake = .2; this.note(m.id, 'linger', m); }
  burst(m, q) { this.g.shot('door_bash', { bus: 'foe', foe: true, x: q.x, y: q.y + 1.2, z: q.z, from: [7, 8], gain: 1, ref: 6, send: .9, solid: false }); this.note(m.id, 'burst', m); }
}
