// 마스코트 몬스터의 공통 몸통: 모델 불러오기, 길 가기, 문 열기, 보고 듣기, 몸에서 나는 소리, 붙잡는 순간
// 보고 듣고 판단하는 일은 senses.js와 brain.js, 저마다의 버릇은 hunters.js와 stalker.js에 있다
import { loadModel } from '../monsters/model.js';
import { Actor } from '../monsters/actor.js';
import { clear, facing } from './sight.js';
import { MOVE, HABIT } from './motion.js';
import { tread } from './apex.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math;
export const rnd = (a, b) => a + Math.random() * (b - a), wrap = a => atan2(sin(a), cos(a)), pick = a => a[Math.floor(Math.random() * a.length)];
const breath = () => new Promise(r => { const t = setTimeout(r, 100); requestAnimationFrame(() => { clearTimeout(t); r(); }); }); // 한 프레임 쉬어 간다
const SOLID = { x: 0, y: 0, z: 0, r: .13 }, skim = c => c.y0 > SOLID.y + .35 || c.id === 'play'; // 끌리는 목이 벽과 가구에 걸리는 판정 (monsters/drag.js)
const noPlay = { skip: c => c.id === 'play' };

export class Monster {
  // face = 붙잡을 때 화면 가운데에 올 뼈와 그 위치, hold = 그때 눈앞까지의 거리
  constructor(game, id, { face = ['head', 0, .1, .1], hold = .8 } = {}) {
    this.g = game; this.id = id; this.faceAt = face; this.holdAt = hold; this.fig = new game.THREE.Group(); this.fig.visible = false; this.fig.name = id; game.scene.add(this.fig); this.body = { x: 0, y: -99, z: 0 }; this.live = false; this.mode = 'hidden'; this.act = 'idle'; this.yaw = 0; this.fear = 0; this.aware = 0; this.pace = 0; this.t = 0; this.sees = this.seen = false; this.tight = 0; this.clock = {}; this.voices = []; this.stuck = 0; this.actor = null; this.M = MOVE[id]; this.H = HABIT[id]; this.v = this.spin = 0;
  }
  // 모델은 필요해질 때 받는다. 휴대폰은 텍스처가 작은 모델(monsters/s)을 쓴다
  load() {
    const g = this.g; return this.loading ??= (async () => {
      const [{ default: spec }, model] = await Promise.all([import(`../monsters/${this.id}.js`), loadModel(this.id, g.phone)]); if (spec.worn) { await breath(); model.worn = await loadModel(spec.worn.id, g.phone); } for (const t of model.pics) { await breath(); g.renderer.initTexture(t); } await breath(); g.warm?.upload(model.geo); if (model.worn) { await breath(); g.warm?.upload(model.worn.geo); } await breath();
      const a = new Actor(model, spec, g.mats.uniforms, { shells: g.phone ? 4 : 9, ground: (x, z, y) => this.flat ? 0 : this.mode === 'grab' || this.aboard ? y : g.world.ground(x, z, y + .6)?.y ?? y, on: (n, d) => this.live && this.signal(n, d) }); a.solid = (q, r) => { const o = SOLID; o.x = q.x; o.y = q.y - .2; o.z = q.z; o.r = r; if (g.world.resolve(o, skim)) { q.x = o.x; q.z = o.z; } }; this.model = model; this.fig.add(a.root); await g.renderer.compileAsync?.(a.root, g.camera, g.scene).catch(() => {}); this.actor = a; g.mut?.wear(this, true); return a;
    })().catch(e => { console.warn('몬스터를 불러오지 못했습니다', this.id, e); this.failed = true; });
  }
  // 재질은 버리지 않는다. 버리면 셰이더까지 지워져 다음 몬스터가 나올 때 다시 만드느라 화면이 멈춘다
  unload() { if (this.live || this.staged || !this.actor) return; const a = this.actor; a.wreck.dispose(); this.fig.remove(a.root); a.root.traverse(o => { o.geometry?.dispose(); o.skeleton?.dispose(); }); for (const t of this.model.pics) { t.image?.close?.(); t.dispose(); } this.actor = this.model = this.loading = null; }
  get ready() { return !!this.actor; }
  get d() { const p = this.g.player.body; return hypot(this.body.x - p.x, this.body.z - p.z, (this.body.y - p.y) * 1.5); }

  appear(p, mode, o = {}) {
    if (!o.debut && this.g.debuts?.stop(this.id, mode)) return false; // 첫 등장 전에는 어디에도 나오지 않는다
    const b = this.body, g = this.g, q = g.player.body; Object.assign(b, { x: p.x, y: p.y, z: p.z, vy: 0, grounded: true }); g.world.move(b, 0, 0); this.live = true; this.mode = mode; this.t = 0; this.aware = o.aware ?? 0; this.lost = this.stuck = 0; this.at = o.at ?? this.closest(); this.clock = {}; this.giveUp = false; this.wait = 0; this.bang = 0; this.lookIn = 0; this.seen = false; this.act = o.act ?? 'idle'; this.looks = true; this.v = this.spin = this.pause = this.stoop = this.cock = this.away = this.stance = this.charge = 0; this.lash = 0; this.glance = this.atDoor = null; this.way = 0; this.yaw = o.yaw ?? atan2(q.x - p.x, q.z - p.z); this.air = null; this.g.mut?.tune(this); this.fig.visible = true; this.actor?.place(b.x, b.y, b.z, this.yaw); this.begin?.(o); this.pose(0);
  }
  vanish() { if (this.live) { this.g.cast?.ended(this); } this.hunted = 0; this.live = false; this.mode = 'hidden'; this.fig.visible = false; this.fear = 0; this.aware = 0; this.sees = this.seen = false; for (const s of this.voices) this.g.sound.engine.set(s.v, 0, .3); this.voices = []; this.hushed?.(); this.g.sound.threat(0, null, this.id); this.prowl = null; }
  // 손전등이 깜빡이는 사이에 사라진다
  blinkOut(then) { if (this.going) return; this.going = true; const g = this.g; g.flick = .55; g.shot('switch', { ...g.ear(), cut: 1, gain: .2, rate: .7, bus: 'machine' }); g.after(.2, () => { this.going = false; if (!this.live) return; then ? then() : this.vanish(); }); }
  closest() { let k = 0, bd = 1e9; this.g.trail.forEach((q, i) => { const d = hypot(q.x - this.body.x, q.z - this.body.z) + abs(q.y - this.body.y) * 3; if (d < bd) { bd = d; k = i; } }); return k; }

  // ── 소리: 몸을 따라다닌다 ──
  sing(name, o = {}, bone = this.skull ?? 'head') { if (this.wild && !o.raw) o = this.g.mut.voice(this, name, o); const q = this.actor?.at(this.actor.rig.b[bone] ? bone : this.skull ?? 'head') ?? this.body, w = o.vital ? 1 : this.g.prowl?.weight(this) ?? 1, s = this.g.shot(name, { x: q.x, y: q.y, z: q.z, ref: 3, send: .6, foe: true, ...o, gain: (o.gain ?? 1) * w }); if (s) { s.bone = bone; this.voices.push(s); } return s; }
  follow() { const e = this.g.sound.engine; this.voices = this.voices.filter(s => !s.v.dead); for (const s of this.voices) { const q = this.actor?.at(s.bone) ?? this.body; e.place(s.v, q.x, q.y, q.z); } }
  // 불규칙한 간격으로 되풀이한다. 간격은 매번 새로 정한다
  every(key, dt, a, b, fn, first = null) { const c = this.clock; c[key] ??= first ?? rnd(a, b); if ((c[key] -= dt) <= 0) { c[key] = rnd(a, b); fn(); } }
  signal(n, d) { if (n === 'fit') { if (this.d < 26) this.g.mut.under(this, { gain: .3 }); return; }  if (n === 'step') { if (this.wild > 3) tread(this); else this.softly = 1; this.g.prowl.tread(this, d); this.footfall?.(d); } else this.noise?.(n, d); }

  // ── 보고 듣기 ──
  // 플레이어의 화면에 보이는지, 좁은 통로에 있는지
  sense(dt) {
    if ((this.lookIn -= dt) > 0) return; this.lookIn = .1; const g = this.g, b = this.body, e = g.eye, h = this.actor?.spec.height ?? 1.9; this.seen = !g.hidden && this.d < 60 && facing(e, b.x, b.z, .95) && [h * .9, h * .4].some(y => clear(g.world, e, { x: b.x, y: b.y + y, z: b.z }, noPlay));
    if (this.seen) this.away = 0; else if ((this.away += .1) > .7 && !this.changed && this.v < .3 && !this.hot) { this.changed = true; let n; do n = Math.floor(rnd(0, 5)); while (n === this.stance); this.stance = n; this.cock = rnd(-1, 1); this.actor?.settle(this.stance); } if (this.seen) this.changed = false; // 눈을 뗀 사이에 자세가 달라져 있다
    let n = 0; for (const s of [-1, 1]) { const q = { x: b.x + cos(this.yaw) * s * 1.15, y: b.y + .05, z: b.z - sin(this.yaw) * s * 1.15 }; if (g.world.resolve(q)) n++; } this.tight = n === 2 ? 1 : n ? .35 : 0;
  }

  // ── 길 가기 ──
  // 문은 열고, 잠긴 문은 두드린다. 도착하면 true. 빠르기와 방향은 몸무게(motion.js)를 따라 서서히 바뀐다
  go(x, z, speed, dt, back = false) {
    const g = this.g, b = this.body, dx = x - b.x, dz = z - b.z, L = hypot(dx, dz); if (L < .55) return true; if (this.wait > 0) { this.wait -= dt; return false; } let a = atan2(dx, dz); if (this.veer) { a += this.veer; if ((this.veerFor -= dt) <= 0) this.veer = 0; }
    if (this.doorway(x, z, dt)) { this.v = 0; return false; } this.face(back ? a + PI : a, dt); const nose = back ? this.yaw + PI : this.yaw, e = wrap(a - nose), M = this.M, hot = this.hot ? 1 : 0, want = speed * max(0, cos(min(PI, abs(e)) * .72)) ** 1.6; // 많이 돌아야 하면 먼저 몸을 돌린다
    this.v += max(-M.stop * dt, min(M.acc[hot] * dt, want - this.v)); this.way = nose + max(-.75, min(.75, e)); this.push(sin(this.way), cos(this.way), min(this.v * dt, L), dt); return false;
  }
  get hot() { return this.mode === 'chase' || this.mode === 'spot'; }
  // 가는 길에 닫힌 문이 있으면 연다. 문을 상대하는 동안 true
  doorway(x, z, dt) { const g = this.g, b = this.body, dx = x - b.x, dz = z - b.z, door = g.doors.near(b, 1.7).find(q => !g.doors.opened(q) && q.t < .5 && (q.x - b.x) * dx + (q.z - b.z) * dz > -.3); if (!door) return false; const [u, v] = g.doors.local(door, b), s = g.doors.local(door, { x, z }); if (v * s[1] >= 0 || abs(u) >= door.w / 2 + .5) return false; this.face(atan2(door.x - b.x, door.z - b.z), dt); this.openDoor(door, dt); return true; }
  push(sx, sz, m, dt) {
    const b = this.body, px = b.x, pz = b.z; this.moved = true; let ex = 0, ez = 0; for (const o of this.g.prowl.all()) { if (o === this) continue; const x = b.x - o.body.x, z = b.z - o.body.z, d = hypot(x, z); if (d < 1.5 && d > .01 && abs(b.y - o.body.y) < 2) { const k = (1.5 - d) * dt * 2.5 / d; ex += x * k; ez += z * k; } } // 여럿이면 서로 겹치지 않게 비켜 간다
    this.g.world.move(b, sx * m + ex, sz * m + ez, dt); const got = hypot(b.x - px, b.z - pz); this.pace = got / dt; if (m < .15 * dt) return false; if (got < m * .35) { this.v = max(.6, this.v * (1 - dt * 3)); this.stuck += dt; if (this.stuck > .35 && !this.veer) { this.veer = (Math.random() < .5 ? -1 : 1) * rnd(.7, 1.4); this.veerFor = rnd(.3, .7); } } else this.stuck = max(0, this.stuck - dt * .6); return false;
  }
  // 공중: 던져지거나 떨어지거나 뛰어오른 몸. 벽에 부딪히면 튕기고, 실제 바닥에 닿으면 land가 불린다. air = { vx, vy, vz }
  fly(dt) {
    const A = this.air, b = this.body, W = this.g.world; if (!A) return; this.moved = true; const n = Math.max(1, Math.ceil(hypot(A.vx, A.vy, A.vz) * dt / .22)), h = dt / n; for (let i = 0; i < n; i++) {
      const px = b.x, pz = b.z, py = b.y; b.x += A.vx * h; b.z += A.vz * h; const wx = b.x, wz = b.z; if (W.resolve(b, c => c.r < .12 || A.pass?.(c)) && hypot(b.x - wx, b.z - wz) > .02) { const nx = b.x - wx, nz = b.z - wz, L = hypot(nx, nz), v = (A.vx * nx + A.vz * nz) / L; if (v < 0) { A.vx -= nx / L * v * 1.35; A.vz -= nz / L * v * 1.35; if (v < -3 && !A.wall) { A.wall = 1; this.thud?.(-v); } } if (hypot(b.x - px, b.z - pz) > hypot(A.vx, A.vz) * h + .5) { b.x = px; b.z = pz; A.vx = A.vz = 0; } }
      A.vy -= 15 * h; b.y += A.vy * h; const g = W.ground(b.x, b.z, Math.max(py, b.y) + .02); if (!g) { b.x = px; b.z = pz; b.y = py; A.vx = A.vz = 0; const q = W.ground(px, pz, py + .4); if (!q) { this.air = null; b.vy = 0; return this.land?.(A, 0); } } else if (A.vy <= 0 && b.y <= g.y) { const v = -A.vy; b.y = g.y; if (v > 5.5 && !A.soft) { A.vy = v * .24; A.vx *= .6; A.vz *= .6; this.bump?.(v); } else { b.vy = 0; b.grounded = true; this.air = null; return this.land?.(A, v); } }
    }
  }
  // 멈추기로 한 뒤에도 몸은 조금 더 밀려간다
  coast(dt) { if (this.v > .08) { this.v = max(0, this.v - this.M.stop * dt); this.push(sin(this.way), cos(this.way), this.v * dt, dt); this.stuck = 0; } else this.v = 0; }
  openDoor(q, dt) {
    const g = this.g, chase = this.mode === 'chase'; this.pace = 0; if (this.atDoor !== q) { this.atDoor = q; this.pause = (q.shutAt !== undefined && g.time - q.shutAt < 25 ? 1 : .35) * this.H.door[chase ? 1 : 0] * rnd(.7, 1.3); if (this.pause > .5) { this.stoop = rnd(.2, .8); this.cock = rnd(-1, 1); g.prowl.linger(this, q); } } if (this.pause > 0) { this.pause -= dt; return false; } // 닫힌 문 앞에 잠시 말없이 서 있는다
    this.knockIn = (this.knockIn ?? .3) - dt; if (this.knockIn > 0) return false; if (q.locked) { if (q.rule?.needs) { this.giveUp = true; return false; } this.bang++; this.knockIn = rnd(.8, 1.7); g.prowl.bash(this, q); g.doors.rattle(q, .5); if (this.bang > 5) { this.giveUp = true; this.bang = 0; } return false; } this.knockIn = undefined; this.atDoor = null; this.stoop = 0; if (chase) g.prowl.burst(this, q); g.doors.swing(q, true, this.body, { slam: false }); this.wait = chase ? .35 : .9; return false;
  }
  // 도는 속도에도 무게가 있다. 제자리에서 크게 돌 때는 고개가 먼저 돌아간다
  face(a, dt) {
    const M = this.M, hot = this.hot ? 1 : 0, e = wrap(a - this.yaw); this.faced = true; if (abs(e) > .55 && this.v < .5 && !hot) { this.leadT = (this.leadT ?? 0) + dt; this.glance = { a, t: .5 }; if (this.leadT < M.lead) { this.spin *= max(0, 1 - dt * 8); this.yaw += this.spin * dt; return; } } else if (abs(e) < .3) this.leadT = 0;
    const T = M.turn[hot] * (this.quick ?? 1), w = max(-T, min(T, e * 6)); this.spin += max(-M.twist[hot] * dt, min(M.twist[hot] * dt, w - this.spin)); const s = this.spin * dt; this.yaw = wrap(this.yaw + (abs(s) > abs(e) && s * e > 0 ? e : s));
  }
  hiddenAt(q) { return this.g.outOfView(q.x, q.y + 1.6, q.z); }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; if (!this.live) { this.fear = max(0, this.fear - dt * .3); return; } if (g.cine?.holds(this)) { this.v = this.spin = 0; this.pose(dt); this.follow(); return; } if (g.frozen) { if (this.mode !== 'grab') this.pose(dt); this.follow(); return; }
    this.t += dt; this.pace = 0; this.moved = this.faced = false; if (this.mode === 'chase') this.hunted = 1; const d = this.d; this.sense(dt); this.think(dt, d, g.player.body); if (!this.live || this.mode === 'grab') return; if (!this.moved) this.coast(dt); if (!this.faced) { this.spin *= max(0, 1 - dt * 9); this.yaw = wrap(this.yaw + this.spin * dt); } if (this.glance && (this.glance.t -= dt) <= 0) this.glance = null; this.lash = max(0, this.lash - dt * 1.7);
    const near = max(0, 1 - d / 32); this.fear += (min(1, near * this.heat() * 1.35) - this.fear) * min(1, dt * 1.6); const b = this.body; g.sound.threat(this.fear, { x: b.x, y: b.y + 1.5, z: b.z }, this.id); this.pose(dt); this.murmur?.(dt, d); this.follow();
    if (this.fear > .45) this.every('heart', dt, 1.15 - this.fear * .5, 1.2 - this.fear * .5, () => g.shot('heart', { ...g.ear(), bus: 'dread', gain: .35 + this.fear * .5, rate: .9 + this.fear * .25, send: 0 }), 0);
  }
  heat() { return this.mode === 'chase' ? 1 : .55; }
  pose(dt) {
    const a = this.actor; if (!a) return this.fallback?.(dt); const g = this.g, b = this.body, e = g.eye, d = this.d; a.set(this.act); this.roofIn = (this.roofIn ?? 0) - dt; if (this.roofIn <= 0) { this.roofIn = .6; this.wet = b.y < -4 ? 0 : g.sound.space.building(b) ? .25 : 1; }
    const lit = g.torchOn && !g.hidden && facing(e, b.x, b.z, .42) && this.seen ? max(0, 1 - d / 32) : 0; a.update(dt || .001, { x: b.x, y: b.y, z: b.z, yaw: this.yaw }, { target: this.looks ? (this.gaze ?? e) : null, tight: this.tight, d, rain: this.wet, seen: this.seen, light: lit, stoop: this.stoop, cock: this.cock, stare: this.fixed ? 1 : 0, charge: this.charge, lash: this.lash, stance: this.stance, peer: this.peer ?? 0 });
  }

  // ── 붙잡기: 장면은 scare.js가 맡는다 ──
  grabs() { const g = this.g, b = this.body, e = g.eye; const L = hypot(b.x - e.x, b.z - e.z); this.dir = L > .1 ? [(b.x - e.x) / L, (b.z - e.z) / L] : [-sin(g.player.yaw), -cos(g.player.yaw)]; this.mode = 'grab'; this.act = 'grab'; this.looks = true; this.gaze = null; this.held = 0; for (const s of this.voices) g.sound.engine.set(s.v, 0, .15); this.voices = []; }
  facePoint() { const [n, x, y, z] = this.faceAt; return this.actor?.at(n, x, y, z) ?? { x: this.body.x, y: this.body.y + 1.7, z: this.body.z }; }
}
