// 붙잡히는 장면: 소리와 몸짓과 카메라와 빛을 한 순간에 맞추고(장면), 뒤에 남는 불안을 이어 간다(여운)
// 몬스터마다의 얼굴과 몸 변형은 js/monsters/*.js의 scene, 소리는 tools/sounds.py의 scare_*, 설정은 comfort.js
import * as D from '../data/park.js';
import { inBuilding } from '../world/layout.js';
import { comfort } from './comfort.js';
import { clamp, ease, mix } from '../monsters/rig.js';
import { frenzy } from './apex.js';

const { hypot, sin, cos, atan2, abs, min, max, exp, PI } = Math, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)], wrap = a => atan2(sin(a), cos(a));
const PRE = .3;          // 소리 파일 앞의 빨려 드는 숨. 정확히 이만큼 뒤에 충격이 있다 (tools/sounds.py의 PRE)
export const SCARE = { hold: .6 }; // 스쳐 가는 장면에서 걸음을 멈추게 하는 시간(초)
const ORDER = ['rabbit', 'star', 'bear', 'clown', 'sheep', 'doll'];

export class Scares {
  constructor(game) {
    this.g = game; this.scene = null; this.after = null; this.jobs = []; this.trauma = 0; this.kick = 0; this.zoom = 0; this.power = 1; this.dusk = 1; this.fx = null; this.log = []; this.time = 0;
    if (game.story) { game.state.scares ??= { n: 0, last: null, seen: {} }; this.ring = game.loop('scar', { bus: 'dread', wide: true, solid: false, roll: 0, ref: 1, send: 0, seg: [9, 15], fade: 3 }); }
  }
  get s() { return this.g.state.scares; }
  get busy() { return !!this.scene || !!this.g.evolve?.on; }
  get hold() { const S = this.scene; return !!S && !S.kill && S.u > -.06 && S.u < SCARE.hold; }
  who(id) { const g = this.g; return id === 'star' ? g.stalker : g.cast.who[id]; }

  // ── 장면 ──
  // kill = 붙잡힘, 아니면 스쳐 간다. from = 나타나는 방식, dir = 플레이어에게서 몬스터를 보는 방향(라디안), start = 지금 서 있는 곳에서 시작
  play(m, { kill = false, from = 'front', dir = null, start = null, lead = null, out = null, done = null, dist = 3.4 } = {}) {
    const a = m.actor, g = this.g, wild = g.mut?.stage(m.id) > 3, P = a?.spec.scene && (wild ? frenzy(m.id, a.spec.scene) : a.spec.scene); if (!P || this.scene || g.evolve?.on) return null; const e = this.eye(), L = (lead ?? P.lead[kill ? 'kill' : 'pass']) + (comfort.soft && !start ? .25 : 0), yaw = dir ?? g.player.yaw, b = m.body;
    const S = this.scene = { m, a, P, kill, from, dir: yaw, pitch: kill ? 0 : clamp(g.player.pitch, -.5, .35), t: 0, u: -L - PRE, lead: L, T0: L + PRE, done, side: Math.random() < .5 ? -1 : 1, beats: [...P.beats], cam: {}, out: kill ? 1e9 : P.out, exit: out ?? pick(P.exits), flash: 1 };
    m.staged = true; m.mode = 'grab'; m.act = 'grab'; m.looks = true; m.gaze = null; for (const s of m.voices) g.sound.engine.set(s.v, 0, .12); m.voices = []; m.hum?.set(0, .1); m.roar?.set(0, .2); g.sound.hunt(0);
    if (start || kill) S.start = m.facePoint(); else { const f = [-sin(yaw), -cos(yaw)], r = [cos(yaw), -sin(yaw)], at = { front: [dist, 0, .1], side: [1.1, S.side * 2.1, 0], above: [.75, .1, 2.7], below: [.9, 0, -1.05] }[from]; S.start = { x: e.x + f[0] * at[0] + r[0] * at[1], y: e.y + at[2], z: e.z + f[1] * at[0] + r[1] * at[1] }; }
    if (!m.live) { b.x = S.start.x; b.z = S.start.z; b.y = g.player.body.y; m.yaw = atan2(e.x - b.x, e.z - b.z); a.place(b.x, b.y, b.z, m.yaw); S.veil = comfort.soft ? .25 : .06; } // 불이 꺼진 뒤에만 나타난다
    if (!start && !kill) a.w.grab = 1; a.set('grab'); a.body.skin.morph.on(P.mouth); a.scene = (x, r) => P.act(x, r, S.u, S, x.body.skin.morph); this.log.push(`${kill ? 'kill' : 'pass'}:${m.id}:${from}:${S.exit}`);
    // 나타나기 직전의 정적: 주변 소리가 한꺼번에 사라진다
    g.sound.engine.duck(.02, 380, L + PRE, .5); g.sound.director.hushLeft = max(g.sound.director.hushLeft, 14); if (!comfort.soft) this.power = 0; g.shot('switch', { ...g.ear(), cut: 1, gain: .22, rate: .6, bus: 'machine' }); return S;
  }
  eye() { return this.at ?? this.g.eye; }
  // 충격: 소리 파일의 부딪치는 순간과 같은 프레임
  hit(k = 1) { const c = comfort.shake; this.trauma = min(1, this.trauma + k * c); this.kick += k * .17 * c; this.zoom += k * 13 * c; if (this.fx) { this.fx.punch = max(this.fx.punch, k * .5); this.fx.split = max(this.fx.split, k); this.fx.smear = max(this.fx.smear, k * .9); this.fx.wave = max(this.fx.wave, k * .8); } }
  run(S, dt) {
    const { m, a, P } = S, g = this.g, e = this.eye(), E = g.sound.engine; S.t += dt; if (S.veil && S.t > S.veil) { S.veil = 0; m.fig.visible = true; } if (comfort.soft && S.t < S.T0) this.power = max(.06, this.power - dt * 4.5); if (!S.voice && S.t >= S.lead) { S.voice = E.flat('scare_' + m.id, { cut: S.kill ? 0 : 1 }) ?? {}; if (P.ended !== undefined || g.mut?.stage(m.id) > 3) E.flat('scare_' + m.id, { cut: S.kill ? 1 : 0, rate: .62, gain: .5, delay: .3 }); S.from0 = S.t; } // 화면이 느려져도 소리의 시계에 맞춘다
    if (S.voice?.at) S.t = max(S.t, S.from0 + min(E.t - S.voice.at, S.T0 + 9)); const u = S.u = S.t - S.T0; if (u >= 0 && !S.struck) { S.struck = true; this.power = 1; this.fx = { punch: 0, split: 0, wave: 0, smear: 0, dark: .9, grain: 1 }; this.hit(1); E.duck(S.kill ? .12 : .16, 620, S.kill ? 2 : 1.2, S.kill ? 6 : 15); }
    while (S.struck && S.beats.length && u >= S.beats[0][0]) this.hit(S.beats.shift()[1]);
    for (const [i, at] of (P.turn ?? []).entries()) if (S.t >= at * S.lead / .72 && !(S.clicks > i)) { S.clicks = i + 1; g.shot('star_click', { ...S.start, cut: i, gain: 1.5, rate: .8, ref: 4, solid: false, bus: 'scare' }); }
    // 얼굴의 자리: 어둠 속 출발점에서 눈앞까지 점점 빨라지며 온다
    const w = P.path(u, S) ?? {}, near = P.depth + P.gap, slam = u < 0 ? 0 : -.24 * P.gap * exp(-u * 11) + .012 * sin(u * 61); const fit = max(1, .62 / Math.tan(g.camera.userData.fov * PI / 360)); let d = max(P.depth + .13, (P.gap + (w.d ?? 0)) * fit + P.depth + slam), side = w.side ?? 0, up = w.up ?? 0, k = 1; if (u < 0 && !w.eyes) { k = clamp(1 + u / (P.early ?? PRE)); k *= k * k; }
    if (u > S.out) { const x = u - S.out; if (S.exit === 'past') { const q = x / .2; side += S.side * 1.5 * q ** .8; d -= (near + .5) * q ** 2.2; S.flash = max(0, 1 - q * .9); if (q > 1.05) return this.end(S); } else { const q = x / .3; if (S.exit === 'above') up += 2.6 * q * q; else d += 4.5 * q ** 1.6; S.flash = max(0, 1 - q * 1.5); if (!comfort.soft || q > .3) this.power = 0; if (q > 1) return this.end(S); } }
    const f = [-sin(S.dir), -cos(S.dir)], r = [cos(S.dir), -sin(S.dir)], cp = cos(S.pitch), want = { x: e.x + f[0] * d * cp + r[0] * side, y: e.y + up + sin(S.pitch) * d, z: e.z + f[1] * d * cp + r[1] * side }; S.want = want; for (const c of ['x', 'y', 'z']) want[c] = mix(S.start[c], want[c], k);
    // 몸: 자세를 만든 뒤, 얼굴이 정한 자리에 오도록 통째로 옮긴다
    m.yaw = atan2(e.x - want.x, e.z - want.z); if (hypot(e.x - want.x, e.z - want.z) < .35 || S.exit === 'past' && u > S.out) m.yaw = S.dir; const b = m.body; a.R.y = b.y; a.last = { x: b.x, z: b.z }; a.update(max(dt, .001), { x: b.x, y: b.y, z: b.z, yaw: m.yaw }, { target: e, d: 1, seen: true, light: 0, rain: m.wet ?? 1 }); a.w.grab = max(a.w.grab, k); const H = a.at(S.bone ?? P.bone, ...(S.at ?? P.at)); /* 몸이 변해 얼굴이 옮겨 간 몬스터는 장면이 자리를 바꾼다 */ for (const c of ['x', 'y', 'z']) { b[c] += want[c] - H[c]; a.R[c] = b[c]; } a.root.position.set(b.x, b.y, b.z);
    // 빛: 턱 밑에서 올려 비춘다. 어둠에서 시작하는 장면은 눈만 남긴다
    if (S.kill) S.flash = 1 - ease(clamp((u - P.len + .5) / .4)); // 마지막에는 어둠이 삼킨다
    const lit = u < 0 ? P.dark ? 0 : P.turn ? .2 * clamp(S.t * 4) : .12 * k : S.flash * (u < .5 ? 1 : 1 - .45 * max(0, sin(u * 13)) ** 6), near1 = clamp(d / .8, .55, 2.4); this.light = { from: [.13 * S.side, -.24, .12], at: { x: want.x, y: want.y - .03, z: want.z }, power: (comfort.soft ? 13 : 18) * lit * near1, color: S.m.id === 'star' ? 0xdfe6ff : S.m.id === 'sheep' ? 0xe8f0dc : 0xffe2b8, angle: .95 };
    const goal = u < 0 ? P.dark ? .05 : .3 : u > S.out ? .2 : S.kill ? .5 * S.flash : .5; this.dusk += (goal - this.dusk) * min(1, dt * (comfort.soft ? 5 : 16)); S.cam = {}; P.cam(S.cam, max(0, u), S);
  }
  end(S = this.scene) {
    if (!S) return; this.scene = null; const { m, a } = S; a.scene = null; S.P.ended?.(a); a.body.skin.morph.reset(); a.body.skin.u.uShine.value = 0; m.staged = false; m.fig.visible = m.live; this.light = null; if (!m.live) { m.mode = 'hidden'; m.body.y = -99; } if (!S.kill) this.linger(m); S.done?.();
  }

  // ── 카메라 ── game.moveCamera가 매 프레임 부른다
  camera(cam, dt = 1 / 60) {
    const S = this.scene, p = this.g.player; this.at = { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: p.yaw };
    if (S) { const dy = wrap(S.dir - p.yaw), u = S.u; if (S.kill || (abs(dy) > .12 && u < .25)) { const k = S.kill ? min(1, dt * 16) : min(1, dt * 11); p.yaw += dy * k; p.pitch += (S.pitch - p.pitch) * k; cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); } const c = S.cam; cam.rotation.z += (c.roll ?? 0); cam.rotation.x -= c.down ?? 0; cam.position.y += c.lift ?? 0; if (c.lift) this.at.y = cam.position.y; }
    const n = (f, s) => (sin(this.time * f + s) + sin(this.time * f * 1.73 + s * 2.1)) / 2, q = this.trauma * this.trauma; if (q > .0005) { cam.rotation.x += n(47, 1) * .05 * q; cam.rotation.y += n(41, 4) * .045 * q; cam.rotation.z += n(37, 7) * .085 * q; cam.position.x += n(53, 2) * .022 * q; cam.position.y += n(59, 5) * .022 * q; } if (abs(this.kick) > .0005) cam.rotation.x += this.kick;
    const close = S ? .025 : .12; if (cam.near !== close) { cam.near = close; cam.updateProjectionMatrix(); } // 코앞의 얼굴이 잘려 속이 비치지 않게
    if (this.zoom > .02 || this.zoomed) { this.zoomed = this.zoom > .02; cam.fov = cam.userData.fov + this.zoom; cam.updateProjectionMatrix(); }
  }
  // 화면 왜곡 값. 없으면 null
  get lens() { const f = this.fx; if (!f) return null; const k = comfort.soft ? 0 : comfort.shake ? 1 : .35, q = this.fade ?? 1; return { punch: f.punch * k, split: f.split * k * .55, wave: f.wave * k * .16, smear: f.smear * k, dark: f.dark * q, grain: (comfort.soft ? 0 : .05) * f.grain * q }; }

  // ── 여운 ── 소리는 천천히 돌아오고, 불은 떨고, 등 뒤의 물건이 옮겨져 있다
  linger(m) {
    const g = this.g, n = ORDER.indexOf(m.id), len = rnd(32, 46), later = (t, fn) => this.jobs.push({ at: this.time + t, fn }), away = (r0, r1, a = .9) => ({ ...g.behind(rnd(r0, r1), rnd(-a, a)), ref: 3, solid: false, send: 1 }); this.after = { t: 0, len, next: .5, dim: 1 }; this.ring?.set(.55, 1);
    later(rnd(1.3, 2.2), () => g.shot('after', { ...away(3, 5), cut: n, gain: .95 })); later(rnd(7, 11), () => g.shot('after', { ...away(4, 8, 1.4), from: [6, 7, 8, 9], gain: .7 })); later(rnd(15, 22), () => pick([() => g.sound.director.fire('whisper'), () => g.sound.director.fire('follow'), () => g.shot('after', { ...away(5, 9, 2), from: [6, 7, 8, 9, n], gain: .55, rate: .85 }), () => g.events?.steps()])()); later(rnd(25, 32), () => g.shot('after', { ...away(8, 14, 2), cut: n, gain: .5, rate: .82, tone: 2200 }));
    for (let i = 0, t = .8; t < 17; i++, t += .62 + t * .035) later(t, () => g.shot('heart', { ...g.ear(), bus: 'dread', gain: .75 * exp(-t / 9), rate: 1.12 - t * .015, send: 0 })); if (g.story) { later(3, () => this.disturb()); later(12, () => this.disturb()); }
  }
  // 보이지 않는 사이에 가까운 것들이 조금씩 달라진다
  disturb() {
    const g = this.g, p = g.player.body, hid = q => g.outOfView(q.x, q.y + 1, q.z); let n = 0; for (const k of [...(g.objects?.kits.values() ?? [])].sort(() => Math.random() - .5)) {
      const r = k.root.position, d = hypot(r.x - p.x, r.z - p.z); if (n > 3 || d > 16 || abs(r.y - p.y) > 3 || !hid(r)) continue; const t = k.o.type;
      if (k.o.haunt) { if (!k.s.moved && d > 1.5) { k.set('moved', 1); k.pose?.(); n++; } } else if (t === 'desk') { const i = k.o.drawers?.findIndex((o, i) => !k.s['d' + i]); if (i >= 0 && Math.random() < .7) { k.set('d' + i, 1); n++; } } else if (/^(chair|radio|musicbox|toy)$/.test(t)) { k.root.rotation.y += (Math.random() < .5 ? -1 : 1) * rnd(.18, .5); n++; } }
    const q = g.doors.near(p, 15).filter(q => !q.locked && q.goal < .05 && hid(q))[0]; if (q) { q.dir = Math.random() < .5 ? 1 : -1; q.goal = rnd(.12, .3); q.speed = .16; g.shot('door_open', { x: q.x, y: q.y + 1, z: q.z, from: q.steel ? [2] : [0, 1], gain: .3, rate: .62, ref: 3, solid: false, bus: 'machine' }); n++; } this.moved = n;
  }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; this.time += dt; for (const j of [...this.jobs]) if (j.at <= this.time) { this.jobs.splice(this.jobs.indexOf(j), 1); if (!g.events?.ending) j.fn(); }
    this.trauma = max(0, this.trauma - dt * (this.trauma > .5 ? 1.1 : .75)); this.kick *= exp(-dt * 9); this.zoom *= exp(-dt * 7); const f = this.fx; if (f) { f.punch *= exp(-dt * 6); f.split *= exp(-dt * 4.2); f.smear *= exp(-dt * 7); f.wave *= exp(-dt * 2.2); if (!this.scene) this.fade = max(0, (this.fade ?? 1) - dt / 7); else this.fade = 1; if (!this.fade) this.fx = null; }
    if (this.scene) this.run(this.scene, dt); else if (this.g.evolve?.on) this.dusk += (this.g.evolve.dusk - this.dusk) * min(1, dt * (comfort.soft ? 5 : 14)); else this.dusk = min(1, this.dusk + dt * .16); if (this.after) this.unrest(dt); g.air.show = this.scene ? this.light : g.evolve?.light ?? null; g.air.gloom = this.gloom = this.dusk * (this.after?.dim ?? 1);
  }
  // 불은 1초에 세 번보다 빠르게 바뀌지 않는다
  unrest(dt) {
    const A = this.after; A.t += dt; const left = 1 - A.t / A.len; if (left <= 0) { this.after = null; this.power = 1; this.ring?.set(0, 3); return; } this.ring?.set(.55 * left, 1.5); if (this.scene) return; if ((A.next -= dt) <= 0) { const low = !A.low && Math.random() < .55 + left * .3; A.low = low; A.next = low ? rnd(.36, .6) : rnd(.4, 1.2 + (1 - left) * 5); A.goal = low ? (comfort.soft ? .7 : rnd(.08, .45)) : 1 - .25 * left; }
    A.dim += ((A.goal ?? 1) - A.dim) * min(1, dt * (comfort.soft ? 2 : 14)); this.power += (A.dim - this.power) * min(1, dt * 9);
  }

  // 다른 사건이 잠시 조용히 해 달라고 부른다. 몬스터의 돌발은 없앴으므로(38차) 할 일이 없다
  rest() {}
}
