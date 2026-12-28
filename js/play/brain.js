// 몬스터의 두뇌. 여섯 마리가 같은 여덟 상태를 쓰고, 능력(senses.js)과 버릇(hunters.js, stalker.js)이 다르다
//   idle 대기 → patrol 순찰 → alert 경계(소리나 낌새 쪽을 살핌) → probe 조사(소리가 난 곳으로 감) → spot 발견(굳어서 발견 동작) → chase 추격
//   → 놓치면 search 수색(마지막으로 본 곳 주변) → alert 경계 → back 복귀 → idle.  그 밖에 tail 미행(거리를 두고 따라옴), haunt 응시(멀리 서서 바라보기만 함), leave 퇴장, stand 결말 장면
// 규칙: 플레이어의 위치는 보이거나 들릴 때만 안다. 그 밖에는 mem(마지막으로 확인한 곳)만 보고 움직인다
import { Monster, rnd, wrap, pick } from './monster.js';
import { Senses, SENSES, HOLD } from './senses.js';
import { clear } from './sight.js';
import { pace, drive, sense, ear, skill, claim } from './apex.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math, CALM = { idle: 1, patrol: 1, back: 1 };
export const STATES = { idle: '대기', patrol: '순찰', alert: '경계', probe: '조사', spot: '발견', chase: '추격', tail: '미행', haunt: '응시', search: '수색', back: '복귀', leave: '퇴장', stand: '서 있음', grab: '붙잡음', show: '보기', hurt: '충격', perch: '잠복', defend: '방어', held: '붙들림', evolve: '변이', lured: '유인됨', aboard: '탑승', hidden: '없음' };
const GRACE = .9; // 놓친 직후 이만큼은 달리던 방향으로 짐작한다(초)
const tricks = {}; // 마리마다 마지막에 쓴 방식. 같은 방식을 잇달아 쓰지 않는다

export class Hunter extends Monster {
  constructor(g, id, o) { super(g, id, o); this.k = SENSES[id]; g.mut?.tune(this); this.skull = id === 'doll' ? 'headA' : 'head'; this.eyes = new Senses(this); this.head = 0; this.life = 0; this.trace = []; this.roar = g.loop('run_' + id, { bus: 'eerie', gain: 0, ref: 4.5, roll: 1.2, send: .5, seg: [6, 9], fade: 1.2 }); this.ban = new Set(); }
  begin(o) {
    this.stage = o.stage ?? 2; this.life = 0; this.hurtBy = this.seatOf = null; this.role = o.role ?? null; this.limit = o.life ?? (1 + (this.wild ?? 0) * .3) * rnd(110, 175) * (this.stage === 1 ? .7 : 1); this.eyes.reset(); this.eyes.aware = o.aware ?? 0; this.home = { x: this.body.x, y: this.body.y, z: this.body.z }; this.mem = this.goal = this.via = this.fresh = null; this.halt(); this.ban.clear(); this.hunts = 0; this.lastSaw = -9; this.leads = 0; this.fixed = this.nose = false; this.fake = null; this.noReach = -99; this.peer = 0; this.staredFor = 0; this.trace = [[0, this.mode]]; if (this.tracking) { const q = this.g.player.body; this.mem = { x: q.x, y: q.y, z: q.z, vx: 0, vz: 0 }; this.blocked = 0; } this.scan = 0; this.swing = 0; this.swingIn = 0; this.head = this.yaw; this.for = rnd(3, 8); this.sees = false; this.fuel = 1; this.start?.(o);
  }
  vanish() { this.unseat(); this.act2 = this.air = null; this.fleeing = 0; const w = this.actor?.wreck; if (w) { w.limp = w.tremor = w.spark = 0; w.lying = 0; } this.halt(); this.roar.set(0, .5); this.g.sound.hunt(0, 0, false, this.id); if (this.tracking && this.mode === 'chase') this.g.prowl.end(this); super.vanish(); }
  enter(mode, o = {}) { const was = this.mode; this.mode = mode; this.t = 0; this.halt(); this.stuck = 0; this.veer = 0; this.giveUp = false; this.fixed = false; this.stoop = 0; this.brace = 0; if (mode !== 'back') this.fake = null; if (mode !== 'patrol') this.nose = false; if (mode !== 'probe') this.hunch = null; Object.assign(this, o); if (was === 'perch') this.unseat(); this.trace.push([+this.life.toFixed(1), mode]); if (this.trace.length > 60) this.trace.shift(); this.shift?.(mode); if (mode === 'chase') this.g.prowl.start(this); else if (was === 'chase') this.g.prowl.end(this); }
  halt() { if (this.job) this.g.nav.cancel(this.job); this.job = this.path = this.dest = null; this.noWay = false; this.straightIn = 0; }
  get calm() { return !!CALM[this.mode]; }
  get tracking() { return this.mode === 'chase' || this.mode === 'spot'; }
  watching(r) { return this.live && (this.tracking || this.eyes.aware > .6 || this.mode === 'tail') && this.life - this.lastSaw < 1 && this.d < r; }
  // 겁주는 방식을 고른다. 만난 횟수가 쌓일수록 자주, 방금 쓴 것은 다시 쓰지 않는다
  trick(name) { const T = this.g.cast ? this.g.cast.s.tricks ??= {} : tricks; if (T[this.id] === name || Math.random() > this.H[name] * [0, .7, 1, 1.25][this.stage]) return false; T[this.id] = name; return true; }
  heat() { return { chase: 1, spot: 1, search: .8, tail: .5, haunt: .3, probe: .6, alert: .55, leave: .25, idle: .16 }[this.mode] ?? .35; }

  // ── 듣기: 소리는 난 곳만 알려 준다 ──
  hear(n) { if (!this.live || this.mode === 'grab' || this.mode === 'hurt' || this.mode === 'held' || this.mode === 'evolve' || this.mode === 'lured' || this.mode === 'aboard') return; if (this.mode === 'perch') { if (n.kind === 'ride') this.seatOf?.heard?.(n); return; } const h = this.eyes.hear(n, (this.ears?.() ?? 1) * (this.wild > 3 ? ear(this) : 1)); if (h && (!this.fresh || h.loud > this.fresh.loud)) this.fresh = h; }
  notice(h) {
    const m = this.mode, step = h.kind === 'step', close = step && h.loud > .68 && h.d < 4.2; this.eyes.sus = min(2.5, this.eyes.sus + .22 + h.loud * .75); if (m === 'leave' || m === 'stand' || m === 'spot' || m === 'show' || m === 'haunt' || m === 'defend' && !close) return;
    if (m === 'chase') { if (!this.sees && this.life - this.lastSaw > GRACE) { this.mem = { x: h.x, y: h.y, z: h.z, vx: 0, vz: 0 }; this.lost = min(this.lost, 1.5); this.leads = min(this.leads, 1); } return; } if (m === 'tail') { if (close) return this.spotted(true); if (!this.sees) { this.mem = { x: h.x, y: h.y, z: h.z, vx: 0, vz: 0 }; this.lost = 0; } return; }
    if (close && !this.g.hidden) return this.spotted(); const near = h.loud > .38 || this.eyes.sus > .85 || !step;
    if (m === 'search') { if (h.loud > .1) { this.point = { x: h.x, y: h.y, z: h.z, stay: rnd(1, 2) }; this.halt(); this.for = max(this.for, this.t + 7); } return; }
    if (m === 'probe') { if (h.loud > .08) { const q = this.goal; this.goal = { x: h.x, y: h.y, z: h.z, loud: h.loud }; this.there = 0; if (this.via && h.d < 9) this.via = null; if (!q || hypot(q.x - h.x, q.z - h.z) > 5) this.dest = null; } return; }
    if (m === 'alert') { this.goal = { x: h.x, y: h.y, z: h.z, loud: h.loud }; this.go2 = true; this.for = min(this.for, this.t + .5); return; }
    this.enter('alert', { goal: { x: h.x, y: h.y, z: h.z, loud: h.loud }, go2: near, for: near ? rnd(.7, 1.3) : rnd(2.4, 4) }); this.perk?.(h); this.g.hint('heard', this.g.phone ? '무언가 소리를 들은 것 같다. 왼쪽 조이스틱을 살짝만 밀면 조용히 걷는다.' : '무언가 소리를 들은 것 같다. C를 누르고 걸으면 조용하다.');
  }

  // ── 생각 ──
  think(dt, d, p) {
    const g = this.g, E = this.eyes, m = this.mode; this.life += dt; if (m === 'stand') { this.act = 'watch'; this.gaze = null; return this.stand?.(dt); } if (m === 'leave') { this.roll(dt); return this.fleeing ? this.flee(dt, d) : this.leaving(dt, d); } if (m === 'evolve') { this.v = this.spin = 0; this.fresh = null; this.moved = this.faced = true; return; } if (m === 'lured' || m === 'aboard') { this.fresh = null; this.moved = m === 'aboard'; this.faced = m === 'aboard'; return (this.id === 'rabbit' ? (g.orgel?.m === this ? g.orgel : g.waltz) : this.id === 'bear' ? (g.crush?.m === this ? g.crush : g.meet) : this.id === 'clown' ? (g.rail?.m === this ? g.rail : g.launch) : this.id === 'doll' ? (g.pincer?.m === this ? g.pincer : g.exhibit) : this.id === 'sheep' ? (g.clock?.m === this ? g.clock : g.teacup) : g.aloft?.m === this ? g.aloft : g.plunge).lead(this, dt, d); } if (m === 'hurt' || m === 'held' || m === 'perch') { this.v = this.spin = 0; this.fresh = null; return this[m](dt, d, p); } if (this.air) return this.fly(dt); if (this.dizzy > 0) this.dizzy -= dt;
    const hot = this.tracking || m === 'tail', up = hot ? 3 : m === 'search' ? 2 : m === 'alert' || m === 'probe' ? 1.5 : 1; E.see(dt, up * (this.stage === 1 ? .7 : this.stage > 2 ? 1.2 : 1) * (this.keen?.() ?? 1) * (this.dizzy > 0 ? .3 : 1) * (m === 'defend' ? this.busy(d) : 1), hot ? HOLD.fov : m === 'search' || m === 'alert' ? 1.2 : 1, m === 'search' ? 1.15 : 1, hot); this.sees = E.sees && (hot || E.aware > .3); E.sus = max(0, E.sus - dt * .07);
    if (this.sees) { this.lastSaw = this.life; if (hot) this.mem = { x: p.x, y: p.y, z: p.z, vx: g.player.vx, vz: g.player.vz }; } if (!hot && m !== 'haunt' && !g.hidden && d < 1.25) E.aware += dt * 2.4; // 몸이 닿으면 어둠 속에서도 안다
    if (this.wild > 3) sense(this, dt, d, p); const h = this.fresh; this.fresh = null; if (h) this.notice(h); if (!this.live || this.mode === 'grab') return;
    if (!hot && m !== 'haunt' && E.aware >= 1) this.spotted(); else if (this.calm && E.aware > .42 && E.glimpse) this.enter('alert', { goal: { ...E.glimpse }, go2: E.aware > .6, for: rnd(1.6, 2.6) }), this.g.prowl.fidget(this);
    this.roll(dt); this[this.mode]?.(dt, d, p); if (this.live && this.calm && !this.fake && (this.life > this.limit || d > 95)) this.retire(d);
  }
  // 고개: 멈춰 있을 때는 이쪽저쪽 살핀다. 시야는 머리가 향한 쪽이다
  roll(dt) {
    const m = this.mode, wide = { alert: 1.15, search: 1.25, probe: .55, idle: .6, patrol: .35, back: .25 }[m] ?? 0; if ((this.swingIn -= dt) <= 0) { const keen = m === 'alert' || m === 'search'; this.swingIn = keen ? rnd(.7, 1.7) : rnd(2, 5); this.swing = wide * rnd(-1, 1); if (keen || m === 'probe') { this.stoop = Math.random() < .4 ? rnd(.35, 1) : 0; this.cock = Math.random() < .5 ? rnd(-1, 1) : 0; } else if (wide) { this.stoop = 0; this.cock = Math.random() < .3 ? rnd(-1, 1) : 0; } } this.scan += (this.swing * (wide ? 1 : 0) - this.scan) * min(1, dt * 3.4);
    const b = this.body, hot = this.tracking || m === 'tail' || m === 'haunt', q = hot ? this.sees || m === 'haunt' ? null : this.mem : m === 'alert' && this.goal && this.t < 1.3 ? this.goal : null; let h = this.yaw + this.scan;
    if (hot && (this.sees || m === 'haunt')) { this.gaze = null; h = atan2(this.g.player.body.x - b.x, this.g.player.body.z - b.z); if (abs(wrap(h - this.yaw)) > 1.5) h = this.yaw + 1.5 * Math.sign(wrap(h - this.yaw)); } else { if (q) h = atan2(q.x - b.x, q.z - b.z); else if (this.glance) h = this.glance.a; this.gaze = { x: b.x + sin(h) * 6, y: (q ? q.y : b.y) + 1.25 - this.stoop * .8, z: b.z + cos(h) * 6 }; }
    const real = this.actor?.headYaw; this.head = !hot && real !== undefined ? this.yaw + max(-1.9, min(1.9, wrap(real - this.yaw))) : h; // 실제로 머리가 향한 쪽만 본다
  }

  idle(dt) { this.act = 'idle'; if (this.t > this.for) { const old = this.trick('late') && this.stale(); if (old) return this.enter('patrol', { point: old, nose: true }); const q = this.around(this.home, 3, this.k.roam); if (q) this.enter('patrol', { point: q }); else { this.t = 0; } } }
  // 플레이어가 한참 전에 지나간 자리 가운데 하나. 지금 있는 곳은 모른다
  stale() { const g = this.g, b = this.body, L = g.trail.filter(q => { const age = g.time - (q.t ?? 0), d = hypot(q.x - b.x, q.z - b.z); return age > 25 && age < 160 && d > 6 && d < 48 && abs(q.y - b.y) < 6; }); return L.length ? { ...pick(L) } : null; }
  patrol(dt) { this.act = 'idle'; if (this.travel(this.point, this.k.walk * (this.nose ? 1.35 : 1), dt) || this.t > (this.nose ? 55 : 40)) { if (!this.nose) return this.rest(); Object.assign(this.home, this.point); this.enter('alert', { goal: null, go2: false, for: rnd(3.5, 6) }); this.stoop = 1; this.swingIn = 1.6; this.g.prowl.fidget(this); } }
  back(dt, d) {
    this.act = 'idle'; const f = this.fake; if (f) { if (!f.at) { if (!this.travel(f, this.k.walk * 1.5, dt) && this.t < 25) return; f.at = this.t; f.wait = rnd(2.5, 7); this.halt(); } this.act = 'watch'; if (this.t - f.at < f.wait) return; const c = f.c; this.eyes.sus = 1; this.enter('probe', { goal: { ...c }, there: 0, sly: true }); this.via = this.flank(c, f); return; } // 물러난 척하다가 다른 길로 되돌아온다
    if (this.travel(this.home, this.k.walk * 1.25, dt) || this.t > 60) this.rest();
  }
  // c로 갈 때 곧장 가지 않고 옆으로 크게 돌아가는 자리
  flank(c, from) { const b = this.body, dx = c.x - b.x, dz = c.z - b.z, L = hypot(dx, dz); if (L < 6) return null; for (const s of Math.random() < .5 ? [1, -1] : [-1, 1]) for (const [k, r] of [[1.05, .75], [.7, .6], [.6, .35]]) { const w = min(16, L * r), q = this.g.nav.at({ x: b.x + dx * k - dz / L * w * s, y: c.y, z: b.z + dz * k + dx / L * w * s }, 2); if (q && !q.tight && abs(q.y - c.y) < 1.6) return { x: q.x, y: q.y, z: q.z }; } return null; }
  rest() { this.enter('idle', { for: rnd(4, 13) }); }
  calmDown() { const b = this.body, q = this.home; hypot(b.x - q.x, b.z - q.z) > 5 ? this.enter('back') : this.rest(); }
  alert(dt) { this.act = 'watch'; const q = this.goal, b = this.body; if (q && this.t < 1.6) this.face(atan2(q.x - b.x, q.z - b.z), dt); if (this.t > this.for) { if (q && this.go2) return this.enter('probe', { there: 0 }); this.goal = null; this.calmDown(); } }
  // 소리가 난 자리까지 가서 둘러본다
  probe(dt) {
    this.act = 'watch'; const q = this.goal; if (!q) return this.calmDown(); if (this.via) { if (this.travel(this.via, this.k.probe, dt) || this.t > 14) { this.via = null; this.halt(); } return; }
    if (this.hunch && this.there && this.t - this.there > 1.6) { const r = this.hunch; this.hunch = null; return this.guard(r); }
    if (this.there || this.travel(q, this.k.probe * (this.eyes.sus > 1.3 ? 1.2 : 1), dt) || this.t > 45) { if (!this.there) { this.there = this.t; this.arrive?.(); } if (this.t - this.there > 2.6) { if (this.eyes.sus > .75) this.seekFrom(q, .55); else { this.goal = null; this.enter('alert', { goal: null, go2: false, for: rnd(2, 3.5) }); } } }
  }

  // ── 발견: 한 번 굳었다가 덮친다 ──
  // 멀리서 알아보면 곧장 덤비지 않고 거리를 둔 채 따라오기도 한다 (tail). 그때는 발견음도 나지 않는다
  // 발견음과 추격은 같은 순간에 시작한다(pounce). 처음 만났을 때는 소리 없이 바라보다가(spot) 덮치기도 하는데, 그때는 덮치는 순간에 난다
  spotted(now = false) {
    if (this.g.cine?.locked || this.tracking || !this.live || this.mode === 'leave' || this.mode === 'hurt' || this.mode === 'held' || this.mode === 'evolve' || this.mode === 'lured' || this.mode === 'aboard') return; const g = this.g, p = g.player.body, d = this.d; this.mem = { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 }; this.lastSaw = this.life; this.eyes.aware = 1.1; this.goal = this.via = null; this.leads = 0;
    if (!now && this.mode !== 'tail' && this.mode !== 'search' && d > 17 && this.trick('tail')) { this.lost = 0; this.eyed = 0; return this.enter('tail', { for: rnd(22, 45), gap: rnd(...this.H.gap) * (g.sound.space.building(this.body) ? .6 : 1), nerve2: rnd(...this.H.nerve), looked: 0 }); }
    const again = this.hunts++, brace = max(.4, this.k.spot * (again ? .5 : 1) * (this.stage === 1 ? 1.25 : 1)), cue = g.prowl.fresh(this); this.fixate = !now && !again && d > 9 && this.trick('stare') ? rnd(1.8, 4.5) : 0;
    if (!this.fixate) return this.pounce(brace, again, cue); this.enter('spot', { for: .4, then: [brace * .35, again, cue] });
  }
  // 발견음이 나는 순간 이미 추격이다. brace(초) 동안은 몸을 낮추며 노려보다가 달려 나온다
  pounce(brace, again, cue) { const g = this.g; g.prowl.alarm(this, false, cue); this.enter('chase', { lost: 0, blocked: 0 }); this.brace = brace; this.fuel = 1; if (!again) { g.flick = .4; g.warnRun(this.cry); } this.seen1?.(again); }
  spot(dt, d) {
    this.act = 'spot'; const q = this.mem, b = this.body, g = this.g; this.face(atan2(q.x - b.x, q.z - b.z), dt); if (this.t < this.for) return; const more = this.t - this.for;
    if (more < this.fixate && this.sees && d > 6.5 && hypot(g.player.vx, g.player.vz) < 5) { this.act = 'watch'; this.fixed = true; return; } // 꼼짝 않고 바라본다. 달아나거나 다가오거나 눈에서 벗어나면 그 순간 덮친다
    const T = this.then ?? [this.k.spot * .2, this.hunts > 1, g.prowl.fresh(this)]; this.then = null; this.pounce(...T); // 사건이 곧바로 spot으로 넣었을 때는 정해 둔 값이 없다
  }

  // ── 미행: 거리를 두고 따라온다. 돌아보면 멈춰 서 있고, 너무 다가오면 덮친다 ──
  tail(dt, d) {
    const g = this.g, M = this.mem, b = this.body, L = hypot(M.x - b.x, M.z - b.z), calm = this.life - this.noReach > 12; this.act = 'watch'; this.fixed = this.seen; if (this.sees) this.lost = 0; else if ((this.lost += dt) > 11) return this.seekFrom(M);
    if (calm && (d < 7.5 && this.sees || this.sees && this.seen && d < 13 && hypot(g.player.vx, g.player.vz) > 5)) return this.spotted(true);
    if (this.seen) { this.face(atan2(M.x - b.x, M.z - b.z), dt); this.looked += dt * (d < 14 ? 1.4 : 1); if (this.looked > this.nerve2) { if (d > 15 && Math.random() < .55) return this.blinkOut(); this.looked = 0; this.nerve2 = rnd(...this.H.nerve); if (this.sees && calm) return this.spotted(true); } return; }
    this.looked = max(0, this.looked - dt * .4); if (!this.sees || L > this.gap + 1.5) this.travel(M, L > this.gap + 10 ? this.k.run * .85 : this.sees ? this.k.probe : this.k.probe * 1.1, dt); else this.face(atan2(M.x - b.x, M.z - b.z), dt);
    if (this.t > this.for) { if (this.sees && calm && Math.random() < .7) return this.spotted(true); this.g.prowl.fidget(this); this.eyes.aware = 0; this.seen ? this.fold() : this.enter('back'); }
  }
  // ── 응시: 먼 곳이나 복도 끝에 서서 바라보기만 한다. 충분히 보았으면 불이 꺼지고, 없다 ──
  haunt(dt, d) {
    this.act = 'watch'; this.fixed = true; const g = this.g, p = g.player.body, b = this.body; if (abs(wrap(atan2(p.x - b.x, p.z - b.z) - this.yaw)) > .5) this.face(atan2(p.x - b.x, p.z - b.z), dt); if (this.seen) this.staredFor += dt; if (d < 4.5 && !g.hidden) { this.eyes.aware = 1; return this.spotted(true); }
    if (this.staredFor > this.for || d < (this.shy ?? 8) && this.staredFor > .4) { this.for = 1e9; this.shy = 0; g.presence?.dark(this); this.blinkOut(); } else if (this.t > 26 && !this.seen) this.vanish();
  }

  // ── 추격: 보이는 동안만 위치가 갱신된다. 가려지면 마지막으로 본 곳까지, 그다음은 달아나던 쪽으로 짚어 간다 ──
  chase(dt, d, p) {
    const g = this.g, b = this.body, hid = g.hidden; if (this.brace > 0) { this.act = 'spot'; const q = this.mem; if (q) this.face(atan2(q.x - b.x, q.z - b.z), dt); if ((this.brace -= dt) <= 0) { this.brace = 0; this.lunge?.(); } return; } this.act = 'chase'; if (hid?.saw) { const q = hid.kit.at(0, 0, hid.kit.front); this.lost += dt * .5; if (this.travel({ x: q.x, y: b.y, z: q.z }, this.k.run * .8, dt) && d < 2.6 || d < 1.5) { g.shot('door_open', { ...hid.kit.at(0, 1, .3), from: [0, 1], gain: .8, solid: false, bus: 'machine' }); return g.caught(this); } if (this.lost > 9) this.lose(); return; }
    const M = this.mem ??= { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 }; if (this.sees) { this.lost = 0; this.leads = 0; } else { this.lost += dt; if (this.lost < GRACE) { M.x += M.vx * dt; M.z += M.vz * dt; } }
    if (g.god && !hid && d < this.k.reach + .5 && abs(p.y - b.y) < 1.6 && (this.sees || d < 1) && this.open()) { this.face(atan2(p.x - b.x, p.z - b.z), dt); this.v = 0; return g.spared(this); }
    if (this.wild && this.special(dt, d)) return; const sp = (this.wild > 3 ? drive(this, dt, d, this.drive(dt, d)) : this.drive(dt, d)) * (this.dizzy > 0 ? .55 : 1), there = sp > 0 && this.travel(M, sp, dt); if (this.mode !== 'chase' || !this.live) return; if (d < 6 && this.sees) this.every('lash', dt, 1.3, 2.8, () => { this.lash = 1; this.menace?.(); }, .3);
    if (!hid && d < this.k.reach && abs(p.y - b.y) < 1.6 && (this.sees || d < 1) && this.open()) return g.caught(this);
    if (there && this.sees && d > this.k.reach) { if ((this.blocked += dt) > 7) { this.noReach = this.life; return this.enter('tail', { for: rnd(18, 30), gap: 6, nerve2: 99, looked: 0, lost: 0 }); } } else this.blocked = max(0, this.blocked - dt); // 닿을 수 없는 곳이면 그 앞에서 지켜본다
    if (this.sees) return; if (there && this.leads < 2 && this.lead(M)) return; if (there || this.lost > this.k.lose || d > 170) this.lose();
  }
  // 마지막으로 본 곳에 왔는데 없다: 달아나던 방향으로 조금 더 가 본다
  lead(M) { this.leads++; const v = hypot(M.vx, M.vz); if (v < 1.2) return false; for (const a of [0, .5, -.5, 1, -1]) { const c = cos(a), n = sin(a), x = (M.vx * c + M.vz * n) / v, z = (M.vz * c - M.vx * n) / v, k = this.k.lead * rnd(.6, 1), q = this.g.nav.at({ x: M.x + x * k, y: M.y, z: M.z + z * k }, 2); if (q && this.g.nav.line(this.body, q, this.ban)) { Object.assign(M, { x: q.x, y: q.y, z: q.z, vx: x * v, vz: z * v }); this.halt(); return true; } } return false; }
  drive() { return this.k.run; }
  // 사이에 벽이나 닫힌 문이 있으면 붙잡을 수 없다
  open() { const b = this.body, p = this.g.player.body; return clear(this.g.world, { x: b.x, y: b.y + 1, z: b.z }, { x: p.x, y: p.y + 1, z: p.z }, { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .2 }); }
  lose() { if (this.wild > 1 && !this.rounds && this.mem && Math.random() < .3 + this.wild * .15) { const q = this.flank(this.mem, this.body); if (q) { this.rounds = 1; this.eyes.sus = 1.5; this.enter('probe', { goal: { ...this.mem }, there: 0 }); this.via = q; return; } } this.rounds = 0; this.eyes.aware = min(this.eyes.aware, .35); this.seekFrom(this.mem); this.missed?.(); }

  // ── 수색: 마지막으로 확인한 곳, 달아난 방향, 가까운 숨을 곳 ──
  seekFrom(q, k = 1) {
    const g = this.g, m = this.mem && q === this.mem ? q : { ...q, vx: 0, vz: 0 }, v = hypot(m.vx, m.vz), L = [{ x: m.x, y: m.y, z: m.z, stay: rnd(.8, 1.6) }]; if (v > 1) { const c = g.nav.at({ x: m.x + m.vx / v * 6, y: m.y, z: m.z + m.vz / v * 6 }); if (c) L.push({ x: c.x, y: c.y, z: c.z, stay: rnd(.8, 1.8) }); }
    const H = g.hides.map(h => ({ h, d: hypot(h.root.position.x - m.x, h.root.position.z - m.z) })).filter(h => h.d < 17 && abs(h.h.y - m.y) < 2).sort((a, c) => a.d - c.d).slice(0, this.hidesToCheck ?? 3); for (const { h } of H) { const s = h.at(0, 0, h.front + .15); L.push({ x: s.x, y: m.y, z: s.z, stay: rnd(2.4, 4), yaw: h.root.rotation.y + PI, kit: h }); }
    this.enter('search', { for: rnd(...this.k.search) * k * (this.stage === 1 ? .7 : 1), centre: { x: m.x, y: m.y, z: m.z }, list: L, point: null });
  }
  search(dt, d) {
    this.act = 'watch'; const b = this.body; if (this.t > this.for && (!this.hunts || this.life - this.lastSaw > this.k.grudge)) { const c = this.centre; if (this.hunts && this.trick('feint')) { const q = this.around(c, 15, 26); if (q) { this.enter('back', { fake: { ...q, c } }); return this.sulk?.(); } } this.enter('alert', { goal: null, go2: false, for: rnd(3, 5) }); return this.sulk?.(); }
    if (!this.point) { this.point = this.list.shift() ?? this.around(this.centre, 3, 6 + this.t * .45); if (!this.point) { this.point = { ...b, stay: 1.5 }; } this.halt(); } const q = this.point;
    if (q.there || this.travel(q, this.k.seek * (q.kit && hypot(q.x - b.x, q.z - b.z) < 4 ? .55 : 1), dt) || (q.on = (q.on ?? 0) + dt) > 12) { if (!q.there) { q.there = true; if (q.kit && hypot(q.x - b.x, q.z - b.z) < 1.7) this.rummage(q.kit); } if (q.yaw !== undefined) this.face(q.yaw, dt); if ((q.stay = (q.stay ?? rnd(.7, 1.8)) - dt) <= 0) this.point = null; }
  }
  // 숨은 곳 앞에 서서 두드려 본다. 들어가는 걸 보지 못했다면 열지는 않는다
  rummage(k) { this.g.shot('knock', { ...k.at(0, 1.3, .3), cut: pick([0, 1]), gain: .5, ref: 2.5, rate: .8, bus: 'machine' }); }
  around(c, r0, r1) { for (let i = 0; i < 10; i++) { const a = rnd(0, PI * 2), r = rnd(r0, r1), q = this.g.nav.at({ x: c.x + sin(a) * r, y: c.y, z: c.z + cos(a) * r }, 1); if (q && !q.tight && abs(q.y - c.y) < 2) return { x: q.x, y: q.y, z: q.z }; } return null; }

  // ── 방어: 놀이기구가 돌아가는 소리를 듣고 그 장치를 망가뜨리러 온다. ride.bait = 장치 앞, 곧 위험한 자리 ──
  // 한 번 당한 장치는 알아본다. 돌아가는 동안에는 바깥에서 기다리다가, 조용해지면 그제야 들어간다. 오래 기다리지는 못한다
  guard(ride) { if (!this.live || this.tracking || ['hurt', 'held', 'perch', 'leave', 'grab', 'stand', 'evolve', 'lured', 'aboard'].includes(this.mode)) return false; if (this.mode === 'defend' || this.hunch) return true; if (this.wild > 3 && ride.owner === this.id && this.once !== ride && claim(this, ride)) return true; this.enter('defend', { ride, work: 0, wait2: 0, at2: 0, wary: this.g.mut.rec(this.id).by[ride.id] ?? 0, nerve3: rnd(7, 13) - (this.wild ?? 0) * 1.3 }); this.life = min(this.life, this.limit - 60); this.perk?.(); return true; }
  // 장치에 정신이 팔려 있다. 가만히 있으면 잘 알아보지 못한다. 변이할수록 곁눈질이 늘고, 당해 본 장치라면 조작반 쪽을 더 살핀다
  busy(d) { const p = this.g.player, v = hypot(p.vx, p.vz); return d < 3 ? 1 : (v > 5 ? .8 : v > 2 ? .4 : .1) + this.wild * .035 + (this.wary ? .04 : 0); }
  defend(dt, d) {
    const r = this.ride, b = this.body, q = r.bait(this), g = this.g; this.act = 'walk'; if (!q || this.t > 75) return this.calmDown(); const L = hypot(q.x - b.x, q.z - b.z); if (this.wary && !this.at2 && L < r.rim + 2.5 && L > r.rim * .5 && r.danger && this.wait2 < this.nerve3) { this.wait2 += dt; this.act = 'watch'; this.face(atan2(q.x - b.x, q.z - b.z), dt); this.every('wary', dt, 2, 4, () => g.prowl.fidget(this)); if (!this.toldWary) { this.toldWary = 1; g.hint('wary', '장치 앞에서 멈춰 섰다. 저것에 당한 걸 기억하고 있다. 소리가 멎으면 다가올지도 모른다.'); } return; }
    if (!this.at2) { if (this.travel(q, L < 7 && this.wary ? this.k.run * .7 : this.k.probe * 1.15, dt) || L < .9) { this.at2 = this.t; this.halt(); } return; } this.act = 'watch'; if (L > (r.slack ?? 2.4)) { this.at2 = 0; return; } const f = r.faceTo?.(this); if (f !== undefined) this.face(f, dt); this.work += dt; this.every('wreck', dt, .7, 1.4, () => { this.lash = 1; g.shot('door_bash', { bus: 'foe', foe: true, x: q.x, y: q.y + 1, z: q.z, from: [0, 1, 2, 3], gain: .8, ref: 6, solid: false }); }, .5);
    if (this.work > r.patience(this)) { r.sabotage(this); if (this.mode !== 'defend') return; const p = r.post; this.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); this.eyes.sus = 1.6; }
  }
  // ── 잠복: 자기 놀이기구의 정해진 자리에 섞여 있다. seat = { at() 자리, act, heard(소리), leave() } ──
  settleOn(seat) { this.unseat(); this.enter('perch'); this.seatOf = seat; this.perch(0, this.d); }
  unseat() { const s = this.seatOf; this.seatOf = null; s?.leave?.(); }
  perch(dt, d) {
    const s = this.seatOf, q = s?.at(this); if (!q) return this.calmDown(); Object.assign(this.body, { x: q.x, y: q.y, z: q.z, vy: 0 }); this.moved = true; if (q.yaw !== undefined) { this.yaw = q.yaw; this.faced = true; } else this.face(atan2(this.g.player.body.x - q.x, this.g.player.body.z - q.z), dt * .6); this.act = q.act ?? s.act ?? 'watch'; this.gaze = q.blind ? { x: q.x + sin(this.yaw) * 5, y: q.y + 1.5, z: q.z + cos(this.yaw) * 5 } : null; this.fixed = !q.blind; s.tick?.(this, dt, d);
  }
  // 놀이기구가 몸을 쥐고 있다. 자리는 놀이기구가 정한다
  held(dt) { this.act = 'spot'; this.moved = this.faced = true; this.gaze = null; const w = this.actor?.wreck; if (w) { w.limp += (.55 - w.limp) * min(1, dt * 4); w.flail = 1.4; w.lying = max(w.lying, .01); } }
  grip() { if (!this.live || this.mode === 'hurt' || this.mode === 'grab') return false; this.air = null; this.enter('held'); return true; }

  // ── 충격: 맞은 방향으로 실제로 날아가고, 떨어진 자리에 쓰러졌다가, 망가진 몸으로 다시 일어난다 ──
  strike(o) {
    const g = this.g, w = this.actor?.wreck, b = this.body; if (this.dash) this.dash = this.coil = this.charge = 0; this.quick = 1; this.rush = 0; this.enter('hurt', { hurtBy: { ...o, step: o.kind === 'shock' ? 'shock' : 'fly', t: 0 } }); this.v = this.spin = 0; this.act = 'spot'; this.looks = true; for (const s of this.voices) g.sound.engine.set(s.v, 0, .08); this.voices = []; this.hum?.set(0, .1); if (w) { w.lying = max(w.lying, .01); w.flail = 1; }
    const L = hypot(...o.dir) || 1; this.push2 = [o.dir[0] / L, o.dir[1] / L]; if (o.kind === 'shock') this.g.sound.hunt(0, 0, false, this.id); else { this.air = { vx: this.push2[0] * o.speed, vz: this.push2[1] * o.speed, vy: o.up, pass: o.pass }; if (o.up > 0 && b.grounded !== false) b.y += .05; }
    this.scream(o); this.tipTo(0);
  }
  scream(o) { const n = { rabbit: 'rabbit_breath', star: 'groan', bear: 'bear_growl', clown: 'clown_laugh', sheep: 'sheep_bleat', doll: 'doll_choir' }[this.id]; this.sing(n, { gain: 1.4, rate: { rabbit: 1.6, star: 1.5, bear: .7, clown: 1.5, sheep: 1.3, doll: 1.5 }[this.id], ref: 14, solid: false, vital: true, raw: true }); this.sing('alarm_' + this.id, { cut: 2, gain: .5, rate: .8 + rnd(0, .2), ref: 12, solid: false, vital: true, raw: true, delay: .12 }); }
  // 몸이 기우는 정도: k = 1이면 완전히 눕는다. 맞은 방향으로 넘어간다
  tipTo(k, roll = 0) { const w = this.actor?.wreck; if (!w) return; const T = this.g.THREE, [x, z] = this.push2 ?? [0, 1]; w.tip.setFromAxisAngle((this.ax ??= new T.Vector3()).set(z, 0, -x).normalize(), k * PI / 2); if (roll) w.tip.premultiply((this.rq ??= new T.Quaternion()).setFromAxisAngle((this.ay ??= new T.Vector3()).set(0, 1, 0), roll)); }
  bump(v) { if (this.falling) return this.g.plunge.struck(v); const h = this.hurtBy; if (h) this.crash(v, h); }
  land(A, v) { if (this.falling) return this.g.plunge.landed(v); const h = this.hurtBy; if (this.mode !== 'hurt' || !h) { this.landed?.(v); return; } if (h.step === 'fly') { if (v > 4) this.crash(v, h); h.step = 'down'; h.t = 0; } }
  thud(v) { const g = this.g, b = this.body; g.shot('slam', { x: b.x, y: b.y + 1, z: b.z, gain: 1, rate: .8, ref: 9, solid: false, vital: true }); }
  crash(v, h) { const g = this.g, b = this.body, k = min(1.4, v / 12); g.shot('drop', { x: b.x, y: b.y, z: b.z, gain: 1.2, rate: .5, ref: 14, solid: false, vital: true }); g.shot('slam', { x: b.x, y: b.y, z: b.z, gain: .8 + k * .6, rate: .55, ref: 14, solid: false, vital: true }); if (k > .7) g.shot('clang', { x: b.x, y: b.y, z: b.z, cut: 1, gain: .7, rate: .6, ref: 10, solid: false }); g.quake = max(g.quake ?? 0, k * max(0, 1 - this.d / 45)); g.rides?.dust(b.x, b.y, b.z, k); this.jolted = 1; h.big = max(h.big ?? 0, v); }
  hurt(dt, d) {
    const h = this.hurtBy, w = this.actor?.wreck, g = this.g, b = this.body, M = g.mut; if (!h) return this.calmDown(); h.t += dt; this.moved = this.faced = true; this.act = 'spot'; this.gaze = null; const go = (k, v, s) => w[k] += (v - w[k]) * min(1, dt * s); if (!w) { if (this.air) this.fly(dt); else if (h.t > 6) this.vanish(); return; }
    if (h.step === 'shock') { // 감전: 제자리에서 굳어 떨다가 무릎부터 무너진다
      const T = 1.7 + h.force * .5, beat = sin(g.time * 43) * sin(g.time * 7.3); w.tremor = 1.3 * (beat > -.3 ? 1 : .15); w.spark = beat > -.2 ? 1 : .25; w.lying = max(.01, w.lying); this.yaw += rnd(-.05, .05); this.every('zap', dt, .12, .32, () => g.shot('ratchet', { x: b.x, y: b.y + 1.2, z: b.z, gain: .5, rate: rnd(2.4, 3.6), length: .14, ref: 7, solid: false })); if (h.t > T) { h.step = 'down'; h.t = 0; this.tipFrom = 0; this.crash(6, h); }
    } else if (h.step === 'fly') { go('limp', .9, 7); w.flail = 1.6; w.lying = 1; h.roll = (h.roll ?? 0) + dt * (h.spin ?? 1) * (h.kind === 'spin' ? 9 : 5); const f = min(1.6, h.t * (h.kind === 'fall' ? 1.2 : 3)); h.tipped = f; this.tipTo(f, h.roll * .5); w.air = .25; if (this.air) this.fly(dt); if (h.t > 9 && this.air) { this.air = null; h.step = 'down'; h.t = 0; } }
    if (h.step === 'down') { // 쓰러져 있다. 잠깐 조용하다가 몸속에서 무언가 어긋나는 소리와 함께 모양이 바뀐다
      w.lying = 1; h.tipped = (h.tipped ?? .1) + ((h.kind === 'shock' && !h.big2 ? .82 : 1) - (h.tipped ?? .1)) * min(1, dt * 7); this.tipTo(h.tipped, (h.roll ?? 0) * .5); go('limp', .75, 6); w.flail = 0; w.air = max(0, (w.air ?? 0) - dt * 2); w.tremor = h.kind === 'shock' ? max(0, .5 - h.t * .2) * (sin(g.time * 9) > .2 ? 1 : 0) : 0; w.spark = h.kind === 'shock' && Math.random() < .25 ? .6 : 0; const lie = { ram: 2.6, fall: 3.6, shock: 1.6, spin: 1.6, crush: 2.8 }[h.kind] ?? 2.4;
      if (h.t > lie) { h.step = h.grow > 0 ? 'turn' : 'rise'; h.t = 0; if (h.grow > 0) { M.wear(this); M.under(this, { gain: .9, ref: 9, solid: false }); for (let i = 0; i < 6; i++) g.shot(i % 2 ? 'clown_crack' : 'tread_bear', { x: b.x, y: b.y + .5, z: b.z, delay: i * rnd(.18, .34), gain: 1, rate: rnd(.6, 1.1), ref: 7, solid: false, ...(i % 2 ? {} : { from: [6, 7, 8] }) }); } }
    } else if (h.step === 'turn') { w.tremor = .55 * (sin(h.t * 11) > -.2 ? 1 : 0); w.limp = .5 + .3 * sin(h.t * 7); w.hot = max(0, 1 - h.t / 2.2); this.tipTo(h.tipped + sin(h.t * 13) * .05, (h.roll ?? 0) * .5); if (h.t > 2.2) { h.step = 'rise'; h.t = 0; M.wear(this); } }
    else if (h.step === 'rise') { // 손을 쓰지 않고, 끊어지듯 일어선다
      const T = 2.1 - (this.wild ?? 0) * .22, u = min(1, h.t / T), st = Math.floor(u * 5) / 5, k = st + (1 - (1 - min(1, (u * 5 % 1) * 2.4)) ** 3) / 5; this.tipTo(h.tipped * (1 - min(1, k)), (h.roll ?? 0) * .5 * (1 - k)); w.limp = .75 * (1 - k); w.tremor = .12; if ((h.beat ?? 0) < st) { h.beat = st; this.sing('tread_' + this.id, { from: [7, 8], gain: .9, rate: .75, ref: 6 }, 'hips'); } if (u >= 1) { this.recover(h, w); } }
    if (h.step === 'reel') { // 균형을 잃고 비틀거린다
      w.limp = max(0, .3 - h.t * .1); w.lying = .01 + max(0, .3 - h.t * .12); const s = sin(g.time * 2.3) * max(.1, 1 - h.t / h.reel); this.tipTo(.16 * s); this.moved = this.faced = false; this.act = 'walk'; this.yaw += sin(g.time * 1.7) * dt * (h.kind === 'spin' ? 2.6 : 1.1); this.v = .9; this.push(sin(this.yaw + s), cos(this.yaw + s), .9 * dt, dt); this.stuck = this.veer = 0; if (h.t > h.reel) { w.limp = w.tremor = w.lying = w.spark = 0; this.after(h, d); } }
  }
  recover(h, w) { h.step = 'reel'; h.t = 0; h.reel = { spin: 4.5, fall: 3, shock: 2.6, ram: 2, crush: 2 }[h.kind] ?? 2; w.tip.identity(); const b = this.body; b.vy = 0; const q = this.g.nav.at(b, 2); this.off = !q; }
  // 정신을 차린 뒤: 어릴 때는 물러난다. 망가질수록 물러나지 않고 장치를 켠 자리로 온다
  after(h, d) {
    const g = this.g, n = this.wild = g.mut.stage(this.id); g.mut.tune(this); this.dizzy = h.kind === 'spin' ? 14 + rnd(0, 8) : h.kind === 'shock' ? 5 : 2; this.hunts = 0; this.eyes.reset(); this.sees = false; this.hurtBy = null; const p = h.mark; if (n >= 3 && p && Math.random() < .35 + (n - 3) * .3) { this.enter('probe', { goal: { ...p, loud: 1 }, there: 0 }); this.eyes.sus = 1.6; this.life = 0; g.hint('rage', '물러나지 않는다. 장치를 켠 자리로 곧장 온다.'); return; } this.enter('leave', { fleeTo: null, done: false }); this.fleeing = 1; g.realm?.beaten(this, h.ride); this.sing('alarm_' + this.id, { cut: 3, gain: .5, rate: .7, ref: 9, raw: true });
  }
  // 물러난다: 보이지 않는 곳까지 실제로 달려간다
  flee(dt, d) {
    this.act = 'walk'; const p = this.g.player.body, b = this.body; if (!this.fleeTo) { let best = null, bs = -1e9; for (let i = 0; i < 14; i++) { const a = rnd(0, PI * 2), q = this.g.nav.at({ x: b.x + sin(a) * 24, y: b.y, z: b.z + cos(a) * 24 }, 2); if (!q) continue; const s = hypot(q.x - p.x, q.z - p.z) + (this.hiddenAt(q) ? 14 : 0); if (s > bs) { bs = s; best = { x: q.x, y: q.y, z: q.z }; } } this.fleeTo = best ?? { ...b }; this.halt(); } if (this.travel(this.fleeTo, this.k.probe * 1.25, dt) || this.t % 12 > 11.9) this.fleeTo = null; if (this.t > 2.5 && !this.seen && (d > 14 || this.hiddenAt(b)) || d > 70 || this.t > 40 && !this.seen) { this.fleeing = 0; this.vanish(); }
  }
  // 변이로 얻은 행동 (hunters.js의 skill). true면 이번 순간은 걷지 않는다
  special(dt, d) {
    const M = this.g.mut; if (this.act2) { const u = this.act2; u.t += dt; const r = u.run(u, dt, d); if (r === false) { this.act2 = null; this.skillIn = rnd(6, 11) * (this.wild > 3 ? .55 : 1); return false; } return r !== 'go'; } this.skillIn = (this.skillIn ?? rnd(2, 5)) - dt; if (this.skillIn > 0 || !this.sees || this.wild < 3) return false; const u = this.wild > 3 && Math.random() < .55 && skill(this, d) || this.skill?.(d); if (!u) { this.skillIn = .5; return false; } this.act2 = { t: 0, ...u }; this.used = (this.used ?? 0) + 1; return false;
  }

  // ── 퇴장: 안 보이면 그냥 사라지고, 보고 있으면 각자의 방식으로 ──
  retire(d) { if (!this.seen) return this.vanish(); if (d < 45) this.fold(); }
  fold() { this.enter('leave'); }
  leaving(dt, d) { this.act = 'leave'; if (this.t > 5 && !this.seen || d > 48) this.vanish(); }

  // ── 길 가기: 곧장 갈 수 있으면 곧장, 아니면 길 찾기. 도착했거나 더 갈 수 없으면 true ──
  travel(q, speed, dt, back = false) {
    if (this.wild > 3 && !this.act2) { speed *= pace(this, dt); if (!speed) return hypot(q.x - this.body.x, q.z - this.body.z) < .75; }
    const g = this.g, b = this.body, L = hypot(q.x - b.x, q.z - b.z), dy = abs(q.y - b.y); if (L < .75 && dy < 1.4) return true; if (this.giveUp) { this.giveUp = false; const x = g.doors.near(b, 2.6).find(o => o.locked && !g.doors.opened(o)); if (x) this.ban.add(x); this.dest = this.path = null; }
    if ((this.straightIn -= dt) <= 0) { this.straightIn = .2; this.straight = L < 68 && dy < 3 && g.nav.line(b, q, this.ban); } if (this.straight) { this.path = this.dest = null; this.go(q.x, q.z, speed, dt, back); return false; }
    const D = this.dest, moved = D ? hypot(D.x - q.x, D.z - q.z) : 99, old = this.life - (this.pathAt ?? -9); if (!this.job && (moved > max(1.4, L * .15) || !this.path && old > .5 || this.stuck > 1.1 && old > .8 || old > 6 && !this.noWay)) { this.stuck = 0; this.dest = { ...q }; this.pathAt = this.life; this.job = g.nav.find(b, q, { ban: this.ban, done: (P, ok) => { this.job = null; if (!P) { this.noWay = true; this.path = []; return; } this.path = P; this.leg = P.length > 1 ? 1 : 0; this.noWay = !ok; } }); }
    const P = this.path; if (!P) return false; let c = P[this.leg]; while (c && hypot(c.x - b.x, c.z - b.z) < .6 && this.leg < P.length) c = P[++this.leg]; if (!c) return this.noWay ? !this.job : (this.path = null, false); this.go(c.x, c.z, speed, dt, back); return false;
  }
  update(dt) {
    super.update(dt); if (!this.live) return; const g = this.g, m = this.mode, q = this.actor?.at(this.skull) ?? this.body, d = this.d; this.roar.at(q.x, q.y, q.z); this.roar.set(m === 'chase' && !this.mute ? (this.pace > .3 ? .6 + .7 * max(0, 1 - d / 15) : .35) * g.prowl.weight(this) : 0, m === 'chase' ? .35 : 1.4);
    if (m !== 'show' && m !== 'stand') g.sound.hunt(m === 'chase' || m === 'grab' ? this.sees || this.lost < 1 ? 1 : .6 : m === 'spot' ? .5 : m === 'search' ? .35 : m === 'probe' && d < 30 ? .22 : 0, d, this.mute, this.id);
    if (m === 'alert') this.every('fidget', dt, .8, 2.3, () => g.prowl.fidget(this), .35); else if (m === 'search') this.every('fidget', dt, 2.6, 5.5, () => g.prowl.fidget(this, .8), 1);
  }
  // 가까울수록 발소리와 숨이 커진다 (거리에 따른 감쇠에 더해)
  near(k = .5) { return 1 + k * max(0, 1 - this.d / 14) * (this.mode === 'chase' ? 1.4 : 1); }
}
