// 비, 바람, 천둥과 번개
import * as D from '../data/park.js';
import { Loop, rnd, clamp, mix, smooth } from './engine.js';

// 천둥 간격(초)과 거리(km). 가까운 천둥은 드물게, 연출(director)이 허락할 때만 친다
const STORM = { every: [26, 95], far: [2.2, 7], mid: [1.1, 2.4], near: [.22, .5], nearGap: 210 };
const TAU = Math.PI * 2;

export class Weather {
  constructor(engine, space) {
    this.e = engine; this.space = space; this.time = 0; this.rain = .5; this.gust = 0; this.gustIn = rnd(35, 60); this.wind = .4; this.hush = 1; this.hushGoal = 1; this.boltIn = 18; this.lastNear = -120; this.pending = []; this.flash = 0; this.pulses = []; this.phase = rnd(0, 99); this.cover = 0; this.lookIn = 0; this.dropIn = 3; this.bearing = rnd(0, TAU);
    const L = (name, o) => new Loop(engine, name, { bus: 'rain', wide: true, solid: false, send: 0, roll: 0, ref: 1, ...o });
    this.far = [0, 1, 2].map(() => L('rain_far', { seg: [14, 26], fade: 4 }));                    // 공원 전체에 내리는 먼 비. 세계에 고정된 세 방향
    this.near = [0, 1].map(() => L('rain_near', { seg: [6, 12] }));                               // 발치에 떨어지는 굵은 빗방울
    this.heavy = [0, 1].map(() => L('rain_heavy', { seg: [6, 11], fade: 3 }));                    // 빗줄기가 거세질 때만
    this.roof = { metal: L('rain_metal', { send: .14 }), canvas: L('rain_canvas', { send: .1 }), tile: L('rain_roof', { send: .2 }) };  // 머리 위 지붕
    this.door = L('rain_near', { send: .3, ref: 3, roll: .7, tone: 6500 });                      // 실내에서 문 쪽으로 새어 드는 빗소리
    const S = (name, o) => L(name, { wide: false, solid: true, send: .1, ref: 3, roll: 1.3, seg: [6, 12], ...o });
    this.hit = { metal: S('rain_metal'), canvas: S('rain_canvas'), leaves: S('rain_leaves', { ref: 5 }), glass: S('rain_glass', { solid: false }), pond: S('rain_heavy', { ref: 9, solid: false }) }; this.spots = {};
    this.drips = S('drips', { ref: 2 }); const W = (name, o) => L(name, { bus: 'wind', seg: [9, 17], fade: 4, ...o });
    this.blow = [W('wind'), W('wind_trees')]; this.howl = W('wind_howl', { send: .2 });
  }
  get gusting() { return this.gust > .4; }

  // 번개와 천둥. km = 떨어진 거리. 빛이 먼저 번쩍이고, 소리는 초속 343m로 따라온다
  strike(km, { flash = true } = {}) {
    const near = km < .7, angle = rnd(0, TAU), wait = km / .343; this.pending.push({ at: this.time + wait, km, angle }); if (near) { this.lastNear = this.time; this.pending.push({ at: this.time + Math.max(0, wait - .55), calm: true }); }
    if (flash) { const power = near ? 1 : clamp(.5 - km * .06, .1, .45), n = near ? 3 : km < 3 ? 2 : 1; let t = this.time; for (let i = 0; i < n; i++) { this.pulses.push({ at: t, power: power * (i ? rnd(.45, .8) : 1), fall: near ? rnd(.09, .16) : rnd(.12, .3) }); t += rnd(.35, .5); } this.angle = angle; }
    return wait;
  }
  boom({ km, angle }) {
    if (km < 2.5) this.boomAt = this.time; // 이 동안은 몬스터도 다른 소리를 잘 못 듣는다
    const e = this.e, p = e.ears, near = km < .7, mid = km < 2.5, inside = this.cover, at = (a, r, y) => ({ x: p.x + Math.cos(a) * r, y: p.y + y, z: p.z + Math.sin(a) * r }), base = { bus: 'thunder', solid: false, ref: 200, roll: 0, send: 0 };
    const dull = f => mix(f, Math.min(f, 420), inside * .8), roar = (o, a = angle, r = 60, y = 26) => e.shot(o.name, { ...base, ...at(a, r, y), ...o });
    if (near) {
      e.duck(.3, 1500, 1.1, 7); roar({ name: 'thunder', gain: 1.15 * (1 - inside * .4), rate: rnd(.88, 1.04), tone: dull(15000), send: .5 }); roar({ name: 'rumble', cut: 0, gain: .95, rate: rnd(.62, .75), tone: dull(700), delay: .7, fadeIn: .8, fadeOut: 4, send: .4 }, angle + rnd(.6, 1.2));
      roar({ name: 'thunder', gain: .34, rate: rnd(.7, .8), tone: dull(900), delay: rnd(1.5, 2.2), fadeIn: .25 }, angle + Math.PI + rnd(-.5, .5), 90);                // 반대편 건물에 부딪혀 돌아오는 소리
      const m = this.space.nearestWet('metal', p, 40); if (m) e.shot('rattle', { bus: 'machine', x: m.x, y: m.y, z: m.z, ref: 5, gain: .5, delay: .28, send: .5 }); this.gust = Math.max(this.gust, 1); this.gustLeft = rnd(14, 24); this.gustIn = 0;  // 벼락 뒤에는 비가 쏟아진다
    } else if (mid) { e.duck(.72, 7000, 1, 5); roar({ name: 'thunder', gain: .5 * (1 - inside * .35), rate: rnd(.62, .8), tone: dull(1500 - km * 300), fadeIn: rnd(.12, .35), send: .55 }); roar({ name: 'rumble', gain: .62, rate: rnd(.6, .85), tone: dull(520), delay: rnd(.8, 1.8), fadeIn: 1, fadeOut: 2.5, send: .6 }, angle + rnd(-.9, .9)); }
    else { const k = clamp(1.15 - km * .1, .4, .95); roar({ name: 'rumble', from: [0, 1, 2], gain: .8 * k, rate: rnd(.55, .92), tone: dull(mix(620, 230, clamp((km - 2.5) / 5))), fadeIn: rnd(.5, 1.6), fadeOut: 2.6, send: .75 }); if (Math.random() < .45) roar({ name: 'rumble', gain: .4 * k, rate: rnd(.5, .7), tone: dull(260), delay: rnd(2.5, 5), fadeIn: 1.5, fadeOut: 2.5, send: .8 }, angle + rnd(-1.4, 1.4)); }
  }

  update(dt, at, { calm = 1, fine = 0, allowNear = false, still = false } = {}) {
    const e = this.e, p = e.ears, t = (this.time += dt), ph = this.phase, n = f => Math.sin(t * f + ph) * .5 + Math.sin(t * f * 1.7 + ph * 2.3) * .3 + Math.sin(t * f * .37 + ph * .7) * .4;
    // 빗줄기: 느리게 흔들리다가 이따금 한꺼번에 쏟아진다
    if ((this.gustIn -= dt) <= 0) { if (this.gustLeft === undefined) this.gustLeft = rnd(11, 30); this.gustLeft -= dt; if (this.gustLeft <= 0) { this.gustLeft = undefined; this.gustIn = rnd(38, 130); } }
    this.gust += ((this.gustIn <= 0 ? 1 : 0) - this.gust) * Math.min(1, dt / (this.gustIn <= 0 ? 2.2 : 5)); this.hush += (this.hushGoal - this.hush) * Math.min(1, dt / 1.4);
    const I = this.rain = clamp(.46 + n(.043) * .2 + n(.21) * .07 + this.gust * .5) * calm; this.wind = clamp(.4 + n(.11) * .28 + n(.031) * .2 + this.gust * .35);
    // 번개와 천둥
    this.wind *= 1 - fine * .75; if ((this.boltIn -= fine > .4 ? 0 : dt) <= 0) { const near = allowNear && t - this.lastNear > STORM.nearGap && Math.random() < .5, kind = near ? 'near' : Math.random() < .24 ? 'mid' : 'far'; this.strike(rnd(...STORM[kind]), { flash: near || Math.random() < .75 }); this.boltIn = rnd(...STORM.every) + (near ? 40 : 0); }
    for (const q of this.pending) if (q.at <= t) { q.done = true; if (q.calm) { if (e.ctx) e.duck(.5, 5000, .5, 2); } else this.boom(q); } this.pending = this.pending.filter(q => !q.done);
    let fl = 0; this.pulses = this.pulses.filter(q => t - q.at < 1.2); for (const q of this.pulses) if (t >= q.at) { const a = t - q.at; fl = Math.max(fl, still ? q.power * .3 * Math.sin(Math.min(1, a / 1.1) * Math.PI) : q.power * Math.min(1, a / .025) * Math.exp(-Math.max(0, a - .03) / q.fall)); } this.flash = fl;
    if (!e.ctx) return; this.cover += (at.cover - this.cover) * Math.min(1, dt / .35); if ((this.lookIn -= dt) > 0) return; this.lookIn = .2;

    const c = this.cover, out = 1 - c, H = Math.max(this.hush, .85) * (1 - fine), under = p.y < -4 ? 1 : 0, leak = at.open, ring = (l, i, k, r, y) => { const a = i / k * TAU + .5; l.at(p.x + Math.cos(a) * r, p.y + y, p.z + Math.sin(a) * r); };
    e.to(e.busTone.rain.frequency, 15500 * Math.pow(.33, 1 - H), 1);
    this.far.forEach((l, i) => { ring(l, i, 3, 30, 4); l.set((.3 + I * .3) * H * mix(1, .16 + leak * .28, c) * (1 - under * .72)); if (l.v) l.v.tone = mix(15500, 700 + leak * 3200, c); });
    this.near.forEach((l, i) => { const a = i * Math.PI + t * .02; l.at(p.x + Math.cos(a) * 2.5, p.y - 1.2, p.z + Math.sin(a) * 2.5); l.set((.12 + I * .4) * out * H); });
    this.heavy.forEach((l, i) => { ring(l, i, 2, 14, 2); l.set(smooth(.55, 1, I) * .55 * H * mix(1, .1, c)); });
    // 머리 위 지붕. 높은 지붕일수록 작고, 지하에는 들리지 않는다
    const h = Math.max(1, (at.top ?? 0) - p.y); for (const [k, l] of Object.entries(this.roof)) { const on = at.roof === k; if (on) l.at(p.x, p.y + Math.min(h, 9), p.z); l.set(on ? (.45 + I * .85) * H * c / (1 + Math.max(0, h - 3) * .055) : 0, 1); }
    const d = at.door; if (d) this.door.at(d.x, d.y, d.z); this.door.set(d && c > .5 ? (.2 + I * .35) * H : 0, 1);
    // 가까이 있는 재질마다 다른 빗소리. 가장 가까운 물체가 바뀌면 소리를 줄였다가 옮긴다
    const spot = (k, q, g, y = 0) => { const l = this.hit[k], o = this.spots[k]; if (q && o && Math.hypot(q.x - o.x, q.z - o.z) > 9 && l.gain > 0) { l.set(0, .5); this.spots[k] = null; return; } if (q) { l.at(q.x, q.y + y, q.z); this.spots[k] = q; } l.set(q ? g : 0, 1); }, g = (.18 + I * .75) * H;
    if (!under) { const q = { x: p.x, z: p.z }, m = c < .5 ? this.space.nearestWet('metal', q, 18) : null; spot('metal', m, g); let cv = c < .5 ? this.space.nearestWet('canvas', q, 18) : null; const td = Math.hypot(p.x - 178, p.z - 20); if (c < .5 && td > 34 && td < 62) cv = { x: 178 + (p.x - 178) / td * 35, y: 11, z: 20 + (p.z - 20) / td * 35 }; spot('canvas', cv, g); spot('leaves', c < .5 ? this.space.nearestWet('leaves', q, 30) : null, g * .8, 1); spot('glass', this.pane(p, at), g * (c > .5 ? .55 : .5)); const w = D.PONDS[0], px = clamp(p.x, w.x - w.rx, w.x + w.rx), pz = clamp(p.z, w.z - w.rz, w.z + w.rz); spot('pond', Math.hypot(px - p.x, pz - p.z) < 34 && c < .5 ? { x: px, y: 1.6, z: pz } : null, g * .7); }
    else for (const l of Object.values(this.hit)) l.set(0);
    const eave = d ?? (c < .5 ? this.eave(p) : null); if (eave) this.drips.at(eave.x, p.y - 1, eave.z); this.drips.set(eave ? (.14 + (1 - I) * .22) : 0, 1);
    if (c > .5 && (this.dropIn -= .2) <= 0) { this.dropIn = rnd(.7, under ? 5 : 8); const a = rnd(0, TAU), r = rnd(2, under ? 16 : 7); e.shot('drop', { bus: 'rain', x: p.x + Math.cos(a) * r, y: p.y - 1.4, z: p.z + Math.sin(a) * r, gain: rnd(.12, .42), rate: rnd(.75, 1.2), ref: 3, send: under ? 1 : .6 }); }
    // 바람은 천천히 방향을 바꾼다. 높은 곳일수록 세다
    this.bearing += .2 * (.02 + n(.07) * .03); const up = smooth(8, 16, p.y), W = this.wind * (1 - under * .93) * (1 - c * .72); this.blow.forEach((l, i) => { const a = this.bearing + i * 1.9; l.at(p.x + Math.cos(a) * 20, p.y + 5, p.z + Math.sin(a) * 20); l.set(W * (.42 + up * .35) * (i ? .8 : 1), 1.5); if (l.v) l.v.tone = mix(15500, 700, c); });
    this.howl.at(p.x - Math.cos(this.bearing) * 24, p.y + 14, p.z - Math.sin(this.bearing) * 24); this.howl.set((smooth(.5, .95, this.wind) * .3 + up * .32) * (1 - under) * (1 - c * .35), 2);
  }
  // 가장 가까운 창문 쪽 벽
  pane(p, at) { const D2 = this.space, list = at.b ? [at.b] : D.BUILDINGS; let best = null, bd = 9; for (const b of list) { if (!b.windows || Math.hypot(b.x - p.x, b.z - p.z) > 45) continue; const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), dx = p.x - b.x, dz = p.z - b.z; let u = dx * c - dz * s, v = dx * s + dz * c; const hw = b.w / 2, hd = b.d / 2; if (at.b) { if (hw - Math.abs(u) < hd - Math.abs(v)) u = Math.sign(u || 1) * hw; else v = Math.sign(v || 1) * hd; } else { u = clamp(u, -hw, hw); v = clamp(v, -hd, hd); } const x = b.x + u * c + v * s, z = b.z - u * s + v * c, d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; best = { x, y: b.y + 2, z }; } } return best; }
  eave(p) { const q = this.pane(p, {}); return q && Math.hypot(q.x - p.x, q.z - p.z) < 5 ? q : null; }
}
