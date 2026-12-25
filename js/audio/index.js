// Starlight Land 소리 전체. main.js는 이 파일만 사용합니다.
import { Engine, Loop, rnd } from './engine.js';
import { Space } from './space.js';
import { Weather } from './weather.js';
import { Places } from './places.js';
import { Director } from './director.js';
import { Gala } from './gala.js';

const FIRST = ['rain_far', 'rain_near', 'rumble', 'wind', 'step_stone', 'groan', 'rain_metal', 'squeak', 'rain_roof', 'drips', 'rain_heavy', 'tine', 'thunder', 'paper', 'take', 'door_open', 'door_shut', 'step_wood', 'step_grass', 'breath_walk'];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

export class SoundScape {
  constructor(park, world, locks, veil, { phone = false, still = false } = {}) {
    this.veil = veil;
    this.still = still; this.engine = new Engine({ phone }); this.space = this.engine.space = new Space(park, world); this.weather = new Weather(this.engine, this.space); this.places = new Places(this.engine, this.space, this.weather); this.director = new Director(this.engine, this.space, this.weather, this.places); this.gala = new Gala(this.engine, veil);
    this.walked = 0; this.foot = 1; this.at = { kind: 'outdoor', cover: 0, enclosed: 0, open: 1 }; this.lookIn = 0; this.lastPos = null; this.fear = 0; this.effort = 0; this.air = Object.fromEntries(['walk', 'run', 'fear'].map(k => [k, new Loop(this.engine, 'breath_' + k, { bus: 'step', wide: true, solid: false, roll: 0, ref: 1, send: .12, seg: [6, 13], fade: 1.1 })])); const s = store.get('starlight-sound', {}); this.engine.volume = s.volume ?? .9; this.engine.muted = !!s.muted;
    locks.onChange((id, locked) => { const e = this.engine; if (e.t - (this.gateAt ?? -9) < .3) return; let g = null, bd = 60; for (const q of park.gates) if (q.lock === id) { const d = Math.hypot(q.x - e.ears.x, q.z - e.ears.z); if (d < bd) { bd = d; g = q; } } if (!g) return; this.gateAt = e.t; const o = { bus: 'machine', x: g.x, y: g.y + 1.5, z: g.z, ref: 5, send: .8, solid: false }; e.shot('squeak', { ...o, from: [4, 6], rate: rnd(.5, .62), gain: .6 }); e.shot('clang', { ...o, from: [0, 1], rate: .8, gain: .45, delay: locked ? 1.1 : .02 }); });
    document.addEventListener('visibilitychange', () => document.hidden ? this.engine.suspend() : this.engine.resume()); for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => this.live && this.engine.resume());
  }
  load() { return this.engine.fetch(new URL('../../sounds/', import.meta.url), FIRST).catch(e => console.warn('소리를 불러오지 못했습니다', e)); }
  start() { this.live = true; this.engine.start(); }
  get muted() { return this.engine.muted; }
  get volume() { return this.engine.volume; }
  mute(m) { this.engine.mute(m); this.save(); }
  setVolume(v) { this.engine.muted = false; this.engine.volumeTo(v); this.save(); }
  save() { store.set('starlight-sound', { volume: this.volume, muted: this.muted }); }
  threat(level, at, id) { this.director.setThreat(level, at, id); }
  hunt(level, d, still, id) { this.director.setHunt(level, d, still, id); }
  get flash() { return this.weather.flash; }

  // body = 플레이어 위치, view = { x, y, z, yaw, pitch } 눈 위치와 방향, hold = 배치도를 보는 동안
  update(dt, body, view, { hold = false, speed = 0 } = {}) {
    if (!this.live) return; const e = this.engine; if (hold !== this.held) { this.held = hold; if (e.ctx) e.to(e.haze.frequency, hold ? 900 : 15500, .6); } // 배치도를 보는 동안은 소리가 멀어진다
    if (hold) { e.update(dt, view); return; }
    if (this.lastPos && Math.hypot(body.x - this.lastPos.x, body.z - this.lastPos.z) > 6) { this.walked = 0; this.lookIn = 0; this.lastPos = null; } // 배치도로 이동했을 때
    if ((this.lookIn -= dt) <= 0) { this.lookIn = .2; this.at = this.space.where(view); e.room(this.at.kind, this.at.enclosed); }
    e.update(dt, view); const f = view.y < -4 ? 0 : this.veil.near ?? 0; this.gala.update(dt, this.at); if (f < .5) this.director.update(dt, this.at); this.weather.update(dt, this.at, { still: this.still, fine: f, calm: (this.calm ?? 1) * (1 - f), allowNear: this.director.phase === 'close' && view.y > -4 }); this.places.update(dt, this.at, { quiet: this.director.quiet * (1 - f), dread: this.director.dread * (1 - f), fine: f });
    if (body.grounded === false) this.top = Math.max(this.top ?? body.y, body.y); else { if (this.top - body.y > .7 && this.top - body.y < 12) this.engine.shot('land', { bus: 'step', x: body.x, y: body.y + .1, z: body.z, ref: 1.8, solid: false, gain: Math.min(1, .4 + (this.top - body.y) * .25), send: .4 }); this.top = undefined; } // 난간이나 단을 뛰어내렸을 때
    this.breathe(dt, body, view, speed); if (this.lastPos && body.grounded !== false) { this.walked += Math.hypot(body.x - this.lastPos.x, body.z - this.lastPos.z); const run = speed > 5, stride = run ? 2.5 : speed < 2.2 ? 1.15 : 1.75; if (this.walked >= stride) { this.walked %= stride; this.step(body, view, run, speed); } } this.lastPos = { x: body.x, z: body.z };
  }
  // 숨소리: 달릴수록 차오르고, 멈추면 한동안 거칠게 남았다가 가라앉는다. 두려우면 떨린다. fear는 play/stalker.js가 정한다
  breathe(dt, body, view, speed) {
    const run = speed > 5, e = this.effort += ((run ? 1 : 0) - this.effort) * Math.min(1, dt / (run ? 5 : 7)), f = this.fear; for (const l of Object.values(this.air)) l.at(view.x - Math.sin(view.yaw) * .4, view.y - .15, view.z - Math.cos(view.yaw) * .4);
    this.air.run.set(e > .22 ? (e - .15) * .62 : 0, .5); this.air.run.speed(.86 + e * .26, .6); this.air.fear.set(f > .3 ? (f - .2) * .62 * (1 - e * .6) : 0, .8); this.air.fear.speed(.94 + f * .16); this.air.walk.set(e < .4 && f < .4 ? (speed > .5 ? .1 : .055) + e * .2 : 0, 1.2);
  }
  step(body, view, run, speed = 3.6) {
    this.foot *= -1; const [kind, wood] = this.space.ground(body, this.at), a = this.at, s = { bus: 'step', x: body.x + Math.cos(view.yaw) * .22 * this.foot, y: body.y + .05, z: body.z - Math.sin(view.yaw) * .22 * this.foot, ref: 1.6, solid: false }, rate = rnd(.92, 1.07);
    this.engine.shot(kind, { ...s, rate, gain: (run ? .72 : speed < 2.2 ? .15 : .46) * rnd(.85, 1.1) * (1 + (a.dark ?? 0) * .35), send: .12 + a.enclosed * .75 }); if (wood && Math.random() < .09) this.engine.shot('board', { ...s, gain: .16, rate: rnd(.75, 1), send: .4 }); this.director.heardStep(kind, rate); this.onStep?.(kind, speed, body);
  }
}
