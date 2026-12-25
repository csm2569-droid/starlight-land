// 관찰 화면에서 보는 대기, 이동, 추격, 공격의 필름. 게임에서 쓰는 몸(monsters/actor.js)을 그대로 움직여 한 번 찍어 두고, 어느 시점으로든 돌려 본다
//   몸짓을 따로 만들지 않는다. 걷기와 달리기는 actor.js와 각 몬스터의 pose, 공격은 발견(spot)과 돌진과 점프스케어(scene) 그대로다
import { frenzy } from './apex.js';
import { clamp, ease, mix } from '../monsters/rig.js';

const { sin, min, max, floor, PI } = Math, FPS = 30, PRE = 1.6;
export const FILMS = { idle: ['대기', 8], walk: ['이동', 8], chase: ['추격', 7], attack: ['공격과 위협', 6.4] };
// 최종 폭주의 걸음새: apex.js의 PACE를 시각만으로 정해지게 옮긴 것 [빠르기의 배]
const GAIT = { rabbit: t => t % 1.95 < 1.35 ? 1.16 : 0, star: t => t % 1.25 < .5 ? .12 : 1.45, bear: t => t % 2.3 > 1.96 ? .15 : 1.1, clown: t => t % 2.9 < 2 ? 1.18 : 0, sheep: () => 1.25, doll: t => t % 1.5 < .95 ? 1.35 : .1 };
const SPEED = { rabbit: [1.3, 5.4], star: [1.1, 4.6], bear: [1.5, 5], clown: [1, 4.8], sheep: [1.3, 5], doll: [1.1, 4.4] };
const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export class Reel {
  // a = 찍을 때만 쓰는 대역. 화면에 선 몸과 같은 모델이고 보이지 않는다
  constructor(a, kind, stage) {
    this.a = a; this.kind = kind; this.stage = stage; this.id = a.spec.name; this.len = FILMS[kind][1]; this.n = Math.round(this.len * FPS) + 1; this.i = -Math.round(PRE * FPS); this.cues = []; this.B = a.rig.list.length; this.size = this.B * 8 + 54 + 8 * 8; this.data = new Float32Array(this.n * this.size); this.rand = seeded(this.id.length * 977 + stage * 31 + kind.length * 7 + kind.charCodeAt(0)); this.z = 0;
    const P = a.spec.scene; this.P = stage > 3 ? frenzy(this.id, P) : P; this.marks = kind === 'attack' ? [[0, '위협'], [2, '돌진 준비'], [2.7, '공격'], [5.4, '물러남']] : [];
  }
  get ready() { return this.i >= this.n; }
  // ms만큼만 찍고 돌려준다
  shoot(ms = 10) {
    const a = this.a, end = performance.now() + ms, was = Math.random, on = a.on; Math.random = this.rand; if (this.i === -Math.round(PRE * FPS)) { a.puppet = a.fade = a.scene = null; a.slow = 1; a.stutter = 0; a.stop = false; a.t = 20; a.tick = {}; a.springs = {}; a.dance = 0; a.head = null; a.wreck.split(null); a.wreck.drive = null; a.wreck.fitIn = this.stage > 3 ? 1.1 : 2.6; a.wreck.jitter = 0; a.wreck.set(this.stage, true); a.wreck.hot = this.stage > 3 ? .5 : 0; a.place(0, 0, 0, 0); a.body.skin.morph.reset(); a.sit = 0; this.v = 0; }
    try { while (this.i < this.n && performance.now() < end) this.step(on); } finally { Math.random = was; a.on = on; } if (this.ready) { a.scene = null; a.body.skin.morph.reset(); } return this.ready;
  }
  step() {
    const a = this.a, dt = 1 / FPS, t = this.i * dt, k = this.kind; a.on = (name, d) => { if (t >= 0) this.cues.push([t, name, d.i ?? 0, d.speed ?? 0]); }; let mode = { idle: 'watch', walk: 'walk', chase: 'chase', attack: 'watch' }[k], charge = 0, lash = 0;
    const want = k === 'walk' || k === 'chase' ? SPEED[this.id][k === 'chase' ? 1 : 0] * (this.stage > 3 ? GAIT[this.id](max(0, t)) : 1) : 0; this.v += clamp(want - this.v, -dt * 22, dt * 12);
    if (k === 'attack') { if (t > .1 && t < 2) mode = 'spot'; charge = ease(clamp((t - 2) / .5)) * (1 - ease(clamp((t - 2.75) / .2))); lash = t > 2.65 && t < 3.2 ? 1 - (t - 2.65) / .55 : 0; const T0 = 2.7 + .25, M = a.body.skin.morph; if (t > T0 - .3 && t < 5.4) { const u = t - T0; if (!a.scene) { this.S = { kill: false, t: 0, u, lead: .25, T0: .25, side: 1, flash: 1, out: 9, cam: {} }; M.on(this.P.mouth); a.scene = (x, r) => this.P.act(x, r, this.S.u, this.S, M); } this.S.u = min(u, 1.95); this.S.t = u + .25; } else if (a.scene && t >= 5.4) { a.scene = null; this.P.ended?.(a); M.reset(); a.body.skin.u.uShine.value = 0; a.blend(.6); } if (t > T0 - .3 && t < T0 - .3 + dt * 1.5) a.blend(.22); if (t > T0 - .3 && t < 5.4) mode = 'watch'; }
    this.z += this.v * dt; a.set(mode); const look = k === 'idle' ? .5 * sin(t * .5) * ease(clamp(t)) : 0; a.update(dt, { x: 0, y: 0, z: this.z, yaw: 0 }, { target: { x: 4 * sin(look), y: 1.62, z: this.z + 4 }, d: k === 'attack' ? 4 : 7, seen: false, rain: 0, light: 0, charge, lash, stare: 0 }); if (this.i >= 0) this.write(this.i); this.i++;
  }
  write(i) {
    const D = this.data, a = this.a, u = a.body.skin.u; let o = i * this.size; for (const b of a.rig.list) { D[o++] = b.q.x; D[o++] = b.q.y; D[o++] = b.q.z; D[o++] = b.q.w; D[o++] = b.add.x; D[o++] = b.add.y; D[o++] = b.add.z; D[o++] = b.k; }
    D[o++] = u.uShine.value; D[o++] = u.uGlow.value; D[o++] = u.uJaw.value.x; D[o++] = u.uJaw.value.z; D[o++] = this.z; D[o++] = a.root.position.y; for (let w = 0; w < 16; w++) { const v = u.uWarp.value[w]; D[o++] = v.x; D[o++] = v.y; D[o++] = v.z; } a.wreck.strips.slice(0, 8).forEach((s, j) => { D.set([s.m.position.x, s.m.position.y, s.m.position.z, s.m.quaternion.x, s.m.quaternion.y, s.m.quaternion.z, s.m.quaternion.w], o + j * 8); });
  }
  // 시각 t의 자세를 입힌다. 찍은 장면 사이는 이어서 채운다
  apply(a, t, dt, at = { x: 0, y: 0, z: 0, yaw: 0 }) {
    const D = this.data, x = clamp(t / this.len) * (this.n - 1), i = min(this.n - 2, floor(x)), f = x - i, p = i * this.size, q = p + this.size, u = a.body.skin.u; let o = 0; const L = n => mix(D[p + n], D[q + n], f);
    for (const b of a.rig.list) { let s = 0; for (let j = 0; j < 4; j++) s += D[p + o + j] * D[q + o + j]; const g = s < 0 ? -f : f, e = 1 - f; b.q.set(D[p + o] * e + D[q + o] * g, D[p + o + 1] * e + D[q + o + 1] * g, D[p + o + 2] * e + D[q + o + 2] * g, D[p + o + 3] * e + D[q + o + 3] * g).normalize(); b.add.set(L(o + 4), L(o + 5), L(o + 6)); b.k = L(o + 7); o += 8; }
    u.uShine.value = L(o); u.uGlow.value = L(o + 1); u.uJaw.value.x = L(o + 2); u.uJaw.value.z = L(o + 3); u.uJaw.value.w = 1; const z = L(o + 4), y = L(o + 5); o += 6; for (let w = 0; w < 16; w++, o += 3) u.uWarp.value[w].set(L(o), L(o + 1), L(o + 2)); a.wreck.strips.slice(0, 8).forEach((s, j) => { const k = p + o + j * 8, m = q + o + j * 8; s.m.position.set(mix(D[k], D[m], f), mix(D[k + 1], D[m + 1], f), mix(D[k + 2], D[m + 2], f)); s.m.quaternion.set(mix(D[k + 3], D[m + 3], f), mix(D[k + 4], D[m + 4], f), mix(D[k + 5], D[m + 5], f), mix(D[k + 6], D[m + 6], f)).normalize(); });
    Object.assign(a.R, { x: at.x, y: at.y, z: at.z, yaw: at.yaw }); a.wreck.lying = 0; u.uTime.value = t; if (a.body.coat) a.body.coat.visible = a.constructor.fur && !a.thin; a.rig.fk(); a.finish(dt); a.root.position.y = at.y + y; a.root.updateMatrixWorld(); return z;
  }
}
