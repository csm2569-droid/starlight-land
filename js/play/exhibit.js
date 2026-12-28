// 여럿이의 첫 등장: 인형의 집 전시 인형들 사이에 처음부터 섞여 서 있다
//   전시(움직이지 않음) → 미묘한 변화(고개와 자세) → 자리바꿈(여럿이가 있던 자리에 다른 인형이 서 있고, 시선이 따라온다) → 임무 완료 → 정전 → 일제히 바라봄 → 정적 → 움직이기 시작 → 전시대에서 내려옴 → 첫 추격 → 완료
//   자리를 옮길 때도 건너뛰지 않는다. 보이지 않는 동안에만 전시대에서 내려와 실제로 걸어가고, 옮기는 도중에 눈에 띄면 그 자리에 그대로 멈춰 선다
//   추격 중에 놓치면 마지막으로 본 곳을 살피고, 전시 인형들 사이의 빈자리에 들어가 인형인 척 서서 지켜본다. 플레이어의 자리는 보거나 들었을 때만 안다 (brain.js의 mem)
// 자료는 data/dolls.js, 인형의 모양은 exhibitkit.js, 추격의 발놀림은 hunters.js의 Doll. 저장은 g.state.exhibit: i 상태, got 거쳐 간 상태, did 끝낸 임무, bout 붙잡힌 횟수, occ 전시대마다 서 있는 인형
import { Affair, clampTo as clamp, pick, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { DOLLS, FIRST, MISSION, SHOW, STANDS } from '../data/dolls.js';
import { Figure, RING, TIER, stands, tag } from './exhibitkit.js';
import { shape } from './shape.js';
import * as P from '../world/props.js';
import { ease } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, PI } = Math, one = (t, a, w) => ease(clamp((t - a) / w, 0, 1));
export const STATES = ['UNSEEN', 'DISPLAYED', 'SHIFTING', 'SWAPPING', 'MISSION_DONE', 'LIGHTS_OUT', 'ALL_STARE', 'SILENCE', 'WAKING', 'STEPPED_DOWN', 'FIRST_CHASE', 'FIRST_CHASE_DONE'];
const [UNSEEN, SHOWN, SHIFT, SWAP, READY, DARK, STARE, HUSH, WAKE, DOWN, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = { [SHOWN]: [UNSEEN], [SHIFT]: [UNSEEN], [SWAP]: [UNSEEN], ...Object.fromEntries([DARK, STARE, HUSH, WAKE, DOWN, CHASE].map(i => [i, [READY]])) };
export const STEPS = [['show', '인형들 사이', SHOWN], ['shift', '미묘한 변화', SHIFT], ['swap', '자리바꿈', SWAP], ['dark', '정전', DARK], ['stare', '일제히 시선', STARE], ['wake', '움직이기 시작', WAKE], ['down', '전시대에서 내려옴', DOWN], ['chase', '첫 추격', CHASE]];
const O = { x: 134, y: 5.14, z: -70 }, FY = O.y + TIER, inside = (p, m = 0) => abs(p.x - O.x) < 20 + m && abs(p.z - O.z) < 17 + m && abs(p.y - O.y) < 8, stand = i => { const [x, z, yaw] = STANDS[i]; return { x, y: FY, z, yaw }; }, front = i => { const s = stand(i); return { x: s.x + sin(s.yaw) * 1.2, y: O.y, z: s.z + cos(s.yaw) * 1.2 }; };

export class Exhibit extends Affair {
  constructor(g) {
    super(g, { key: 'exhibit', who: 'doll', states: STATES, back: BACK, steps: STEPS, label: '여럿이 첫 등장' }); this.s.did ??= {}; this.dim = g.air.dimmer(e => inside(e, 1)); this.glow = 1; this.did = new Set(); this.gz = 0; this.clackIn = 0; this.build(); this.bar(); this.resume();
  }
  get busy() { return this.i >= READY && this.i < DONE; } get on() { return this.i >= DARK && this.i < DONE; }
  // 열쇠를 이미 얻고 이 집을 떠난 이야기에서는 첫 등장을 새로 시작하지 않는다
  get late() { const g = this.g; return !!g.story && (g.flag('below') || g.flag('plaza')); }
  get holds() { return !!this.g.story && !this.over; }
  get key() { return this._key; } set key(v) { this._key = v; }
  get keyed() { const g = this.g; return !!g.story && (g.has('key_factory') || !!g.state.got?.includes('key_factory')); }
  // 오르골이 아직 열리지 않는지 (objects.js의 musicbox가 묻는다)
  get locked() { return !!this.g.story && !this.over && !this.keyed && !this.met; }
  get met() { return MISSION.every(q => this.s.did[q.id]); }
  get left() { return MISSION.filter(q => !this.s.did[q.id]).length; }
  resume() { const g = this.g, i = this.s.i; if (!g.story) return; if (this.fresh && (this.keyed || this.late || (g.state.cast?.met?.doll ?? 0) > 0)) { this.i = DONE; this.gz = 1; this.keep(); return; } this.i = i === DONE ? DONE : i >= READY ? READY : UNSEEN; this.quick = i > DARK; this.gz = i >= SWAP ? 1 : 0; if (i >= READY && i < DONE) this.wait1 = 6; }

  // ── 물건 ──
  build() {
    const g = this.g, me = this, k = this.hall = g.carousel.kit('ex_hall', O.x, O.y, O.z, 0, { range: 70 }); stands(k, STANDS, O); this.figs = DOLLS.map(([slot, h, pose, dress, hair], n) => { const f = new Figure(g, g.scene, { h, pose, dress, hair, seed: n }), s = stand(slot), y0 = pose === 'sit' ? 1 : 0; g.cull(f.root, O.x, O.y + 1, O.z, 70); f.c = this.mover(.25, 1.5); f.slot = f.home = slot; f.put = (x, y, z, yaw) => { f.place(x, y, z, yaw); Object.assign(f.c, { x, z, y0: y, y1: y + max(1.35, h * .92) }); }; f.put(s.x, s.y, s.z, s.yaw); return f; });
    this.bases = STANDS.map(([x, z]) => g.world.add({ type: 'cyl', id: 'play', x, z, r: .64, y0: O.y, y1: FY })); this.ring = RING.map(q => { const p = k.pivot(q.x - O.x, 0, q.z - O.z); p.rotation.y = q.yaw; p.add(shape(g.mats, (L, s) => P.doll(s, 0, 0, 0, 0, 1, 0x8a8078))); return p; }); this.tags = STANDS.map(([x, z, a], n) => tag(g, k, x, z, a, O, `제 ${n + 1} 번`));
    for (const q of MISSION) { const t = this.tags[q.stand]; k.spot('ex_' + q.id, [t.x - O.x, .76, t.z - O.z], .22, { reach: 2, name: q.thing, verb: '읽기', on: () => !me.demo, act: () => me.read(q) }); }
    const N = new Set(MISSION.map(q => q.stand)); this.tags.forEach((t, n) => { if (!N.has(n)) k.spot('ex_plain' + n, [t.x - O.x, .76, t.z - O.z], .2, { reach: 2, name: '전시대 명찰', verb: '읽기', on: () => !me.demo, act: () => g.say(['이름은 지워지고 번호만 남아 있다.', '“만지지 마세요. 돌아봅니다.”', '“전시 인형은 모두 열입니다.” 다시 세어 본다.'][n % 3], 4) }); }); this.occ = STANDS.map(() => null); this.figs.forEach((f, n) => { this.occ[f.slot] = n; }); this.mFrom = FIRST; const S = this.s.occ; if (S?.length === STANDS.length && g.story) { this.occ = STANDS.map(() => null); this.figs.forEach((f, n) => { const at = S.indexOf(n), i = at >= 0 ? at : f.home; f.slot = i; this.occ[i] = n; const s = stand(i); f.put(s.x, s.y, s.z, s.yaw); }); } g.nav.clear();
  }
  // 옮겨 다니는 충돌체. 집 안의 모든 칸에 미리 등록해 둔다
  mover(r, h) { const c = this.g.world.add({ type: 'cyl', id: 'play', x: O.x, z: O.z, r: 24, y0: O.y, y1: O.y + h }); c.r = r; return c; }
  save2() { if (this.g.story) { this.s.occ = this.occ.map(v => v === 'm' ? null : v); this.g.dirty(); } }
  snd(q, name, o = {}) { return this.g.shot(name, { x: q.x, y: (q.y ?? O.y) + 1.4, z: q.z, bus: 'foe', foe: true, ref: 3, gain: .5, solid: false, send: .6, ...o }); }
  once(k, at, fn) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); fn(); } }

  // ── 임무 ── 퍼즐이 정해지면 그 퍼즐에서 finish('단계')를 부른다 (data/dolls.js)
  done(id) { return !!this.s.did[id]; }
  read(q) { const g = this.g; g.say(q.text, 5.5); if (q.temp) this.finish(q.id); }
  finish(id) { if (!MISSION.some(q => q.id === id) || this.done(id)) return false; this.s.did[id] = 1; this.keep(); const g = this.g; this.shiftIn = min(this.shiftIn ?? 9, 1.5); if (this.met && g.story) { const b = { x: 147.6, y: O.y, z: -62 }; g.after(1, () => g.shot('lock', { ...b, y: b.y + 1, cut: 1, gain: .8, rate: 1.4, ref: 6, bus: 'machine', solid: false })); g.after(5.2, () => { if (!this.keyed) g.say('오르골 쪽에서 무언가 풀리는 소리가 났다.', 4); }); } return true; }

  // ── 보이는지 ── 몸통과 머리 가운데 하나라도 화면에 들어오면 보이는 것이다
  eyed(q) { const g = this.g; return !g.hidden && (g.seen(q.x, q.y + 1.5, q.z, 1.05) || g.seen(q.x, q.y + .6, q.z, 1.05)); }
  empties() { return this.occ.map((v, i) => v === null ? i : -1).filter(i => i >= 0); }
  route(a, b) { const P = this.g.nav.now(a, b, { limit: 6000 }); return P.reached ? P.path.map(c => ({ x: c.x, y: O.y, z: c.z })) : null; }
  // 옮기기 시작한다. who = 'm'(여럿이) 또는 전시 인형의 번호. 전시대에서 내려와 길을 따라 걸어가 다시 올라선다
  shift2(who, to, v) { const from = this.occ.indexOf(who), q = this.pos(who); let a = from >= 0 ? front(from) : { x: q.x, y: O.y, z: q.z }; const R = this.route(a, front(to)); if (!R) return false; const e = this.g.eye; if (this.i === SWAP && !this.demo && R.some(c => hypot(c.x - e.x, c.z - e.z) < 3)) return false; if (from >= 0) this.occ[from] = null; this.occ[to] = who; this.moves ??= []; this.moves.push({ who, to, v, path: [...from >= 0 ? [a] : [], ...R.slice(1), front(to), stand(to)], leg: 0, froze: 0 }); return true; }
  pos(who) { if (who === 'm') { const b = this.m.body; return { x: b.x, y: b.y, z: b.z, yaw: this.m.yaw }; } return this.figs[who].at; }
  put(who, x, y, z, yaw) { if (who === 'm') { Object.assign(this.m.body, { x, y, z, vy: 0, grounded: true }); this.m.yaw = yaw; } else this.figs[who].put(x, y, z, yaw); }
  // 보이지 않는 동안에만 나아간다. free = 어두워서 보여도 움직인다
  walkers(dt, free = false) {
    const g = this.g; for (const M of [...this.moves ?? []]) { const q = this.pos(M.who), e = g.eye, hid = free || !this.eyed(q) && (hypot(q.x - e.x, q.z - e.z) > 2.2 || M.wait > 9); M.wait = hid ? 0 : (M.wait ?? 0) + (this.eyed(q) ? 0 : dt); if (M.who === 'm') this.still(!hid); if (!hid) { M.froze = 1; continue; } let left = M.v * dt, { x, y, z, yaw } = q; while (left > 0 && M.leg < M.path.length) { const c = M.path[M.leg], L = hypot(c.x - x, c.z - z); if (L < 1e-3) { M.leg++; continue; } const k = min(1, left / L), a = atan2(c.x - x, c.z - z); if (hypot(c.x - e.x, c.z - e.z) < 1.1) { left = 0; break; } x += (c.x - x) * k; z += (c.z - z) * k; yaw += wrap(a - yaw) * min(1, dt * 9); left -= L; if (k >= 1) M.leg++; } const S = STANDS.some(([a, b]) => hypot(x - a, z - b) < .62); y += clamp((S ? FY : O.y) - y, -dt * 2, dt * 2); if (M.leg >= M.path.length) { const s = stand(M.to); yaw += clamp(wrap(s.yaw - yaw), -dt * 7, dt * 7); y = s.y; if (abs(wrap(s.yaw - yaw)) < .02) { this.moves.splice(this.moves.indexOf(M), 1); if (M.who !== 'm') this.figs[M.who].slot = M.to; else { this.mFrom = M.to; this.m.actor?.spec.change(this.m.actor, false); } this.save2(); } } this.put(M.who, x, y, z, yaw); if ((M.drag = (M.drag ?? .4) - dt) < 0) { M.drag = rnd(.7, 1.3); if (M.who !== 'm') this.snd(q, 'board', { from: [0, 1, 2], gain: .14, rate: rnd(.7, .9), tone: 1400 }); else this.snd(q, 'doll_clack', { gain: .16, rate: rnd(.7, 1), tone: 2200 }); } }
  }
  // 인형처럼 굳어 있는다. 눈에 띄는 동안에는 숨도 쉬지 않는다
  still(v) { const a = this.m?.actor; if (a) a.stop = v; }

  began = {
    [SHOWN]() { this.did.clear(); this.shiftIn = SHOW.still; this.n = 0; },
    [SHIFT]() { this.shiftIn = rnd(2, 4); this.n = 0; },
    [SWAP]() { this.shiftIn = 1; this.gz = 1; },
    [READY]() { const g = this.g; this.rest(); this.calmOthers(); if (g.story) g.save?.(); },
    [DARK]() { const g = this.g, m = this.m; this.did.clear(); this.rest(); this.calmOthers(); g.flick = max(g.flick ?? 0, .5); this.big('doll_show', { cut: 0, gain: .9 }); g.sound.director.hushLeft = max(g.sound.director.hushLeft ?? 0, 16); this.saw = { ...g.player.body }; this.moves = []; this.pickStand(); },
    [STARE]() { this.did.clear(); this.gz = 2; this.big('doll_show', { cut: 1, gain: 1 }); this.g.light('ex_a', { x: O.x + 4, y: O.y + 6.2, z: O.z + 6, color: 0xb8c4e8, power: 0, own: 1 }); this.lamp = this.g.lamps.get('ex_a'); },
    [HUSH]() { this.g.sound.engine.duck(.3, 380, SHOW.hush - .4, 1.4); },
    [WAKE]() { const m = this.m; this.did.clear(); this.still(false); m.actor.stutter = 5; m.looks = false; this.ph = 0; this.beat = 0; },
    [DOWN]() { this.ph = 0; },
    [CHASE]() { const g = this.g, m = this.m; this.free(); m.eerie = 1; m.nooks = 0; m.life = 0; m.limit = 1e6; this.calm = 0; g.hint('ex_chase', '바라보는 동안에는 느려진다. 놓치면 인형들 사이에 섞여 선다. 움직이지 않던 인형을 세어 보자.'); },
    [DONE]() { const g = this.g, m = this.m; this.unlit(); if (m) { this.free(); m.eerie = 0; if (m.live && m.mode !== 'grab') { m.life = 0; m.limit = 40; if (m.mode !== 'leave') m.enter('leave'); } } this.m = null; this.gz = 1; g.events?.rest(40); g.cast?.rest(80); g.scares.rest(30); if (g.story) { g.save?.(); g.after(3.5, () => g.say('달그락거리는 소리가 멎었다. 전시대에는 다시 인형들만 서 있다. 몇 개였는지는 모르겠다.', 6)); } },
  };
  big(name, o) { return this.g.shot(name, { x: O.x + 2, y: O.y + 4, z: O.z + 4, bus: 'foe', foe: true, ref: 13, solid: false, send: .7, ...o }); }
  free() { const m = this.m; if (!m) return; m.posed = 0; this.loose(m); if (m.actor) { m.actor.stop = false; m.actor.stutter = 0; } }
  unlit() { this.g.unlight('ex_a'); this.lamp = null; if (this.shaded) { this.shaded = 0; this.g.shade = 1; this.g.scares.power = 1; } }
  told() { return { [UNSEEN]: '', [SHOWN]: '전시 인형들 사이에 여럿이가 서 있다. 아직은 움직이지 않는다', [SHIFT]: '눈을 뗄 때마다 자세가 조금씩 달라진다', [SWAP]: '서 있던 자리에 다른 인형이 서 있고, 시선이 따라온다', [READY]: '임무가 끝났다', [DARK]: '조명이 꺼진다', [STARE]: '모든 인형이 한꺼번에 이쪽을 본다', [HUSH]: '정적', [WAKE]: '인형처럼 끊어지는 몸짓으로 움직이기 시작한다', [DOWN]: '전시대에서 내려온다', [CHASE]: this.m?.mode === 'perch' ? '인형들 사이에 섞여 서서 지켜본다' : '쫓아온다. 놓치면 인형들 사이에 숨는다', [DONE]: '끝났다' }[this.i]; }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; this.t += dt; if (this.demo) this.watch(dt); this.gear(dt); if (g.act === 'gala' || this.over && !this.demo) return; if (g.frozen) return; const p = g.player.body, d = hypot(p.x - O.x, p.z - O.z), m = this.m; if (this.late && this.i < DARK) { this.unpose(); this.i = DONE; this.keep(); return; }
    if (this.i >= SHOWN && (!m || !m.live) && !(this.i === READY && !m)) return this.lost(); if (g.events?.ending) { while (this.i < DONE - 1) this.i++; return this.to(DONE); } if (this.i && this.i < DARK && d > 62 && !this.demo && !this.keyed) { this.unpose(); return this.i < READY ? this.back(UNSEEN, '떠남') : undefined; } if (this.i >= DARK && this.i < CHASE && d > 48 && !this.demo) { this.unpose(); this.quick = 1; return this.back(READY, '떠남'); }
    [this.arrive, this.shown, this.subtle, this.swapping, this.finished, this.dark, this.stare, this.hush, this.wake, this.down, this.chase, () => {}][this.i].call(this, dt, d);
  }
  unpose() { const m = this.m; this.unlit(); if (m) { const at = this.occ.indexOf('m'); if (at >= 0) this.occ[at] = null; this.free(); if (m.live && m.mode !== 'grab') m.vanish(); } this.m = null; this.moves = (this.moves ?? []).filter(q => q.who !== 'm'); }
  lost() { const m = this.m; if (m) { this.free(); m.eerie = 0; } const at = this.occ.indexOf('m'); if (at >= 0) this.occ[at] = null; this.unlit(); this.m = null; if (this.demo) return this.ended(); if (this.i < READY) return this.back(UNSEEN, '사라짐'); this.s.bout = (this.s.bout ?? 0) + 1; if (this.i === CHASE && this.s.bout >= 2 || this.i === READY) { while (this.i < DONE - 1) this.i++; return this.to(DONE); } this.quick = 1; this.wait1 = this.g.time + 14; this.back(READY, '놓침'); }
  dropped() { if (this.m && !this.over && this.i >= SHOWN) { this.free(); this.m.eerie = 0; } }

  // 집에 들어서기 전, 보이지 않는 사이에 전시대에 세워 둔다
  arrive(dt, d) { const g = this.g; if (d > 46 && !this.demo || g.act === 'gala' || !this.holds && !this.demo) return; if (this.keyed) { this.i = READY - 1; return this.to(READY); } if (this.seat()) this.to(SHOWN); }
  seat(i = this.occ[FIRST] === null ? FIRST : this.empties()[0]) {
    const g = this.g, m = this.foe; if (!m || g.evolve.on) return false; if (!m.ready) { if (m.failed && g.story) { this.i = DONE; this.keep(); } else m.load?.(); return false; } if (m.live) { if (m.hiddenAt(m.body) && !m.tracking) m.vanish(); return false; } const s = stand(i); if (!this.demo && !g.outOfView(s.x, s.y + 1.4, s.z)) return false; m.appear({ x: s.x, y: s.y, z: s.z }, 'idle', { debut: true, life: 0, stage: 2, yaw: s.yaw }); m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; m.posed = 1; m.stoop = 0; m.body.y = s.y; this.occ[i] = 'm'; this.mFrom = i; this.m = m; m.actor.p = m.actor.cur = { y: 0, x: .04, z: .02, tilt: -.12, P: [-.36, .8, .14], X: [.46, .84, .12] }; m.actor.update(.05, { ...m.body, yaw: s.yaw }, { d: 20 }); m.actor.update(.05, { ...m.body, yaw: s.yaw }, { d: 20 }); this.still(true); return true;
  }
  shown(dt) { const p = this.g.player.body; if (!inside(p) && !this.demo) { this.t = min(this.t, 1); return; } if (this.t > SHOW.still || this.left < MISSION.length) this.to(SHIFT); }
  // 고개와 자세, 선 방향이 조금씩만 달라진다. 보고 있으면 아무것도 변하지 않는다
  subtle(dt) {
    const m = this.m, g = this.g; if (!inside(g.player.body) && !this.demo) return; if (this.keyed) return this.to(SWAP); const q = this.pos('m'), hid = !this.eyed(q); this.still(!hid || !(this.loosen > 0)); this.loosen = (this.loosen ?? 0) - dt; if ((this.shiftIn -= dt) > 0 || !hid || hypot(q.x - g.eye.x, q.z - g.eye.z) < 1.8) return; this.shiftIn = rnd(...SHOW.subtle); this.n++; const a = m.actor, s = stand(this.mFrom), c = a.p; a.p = { y: c.y, x: clamp(c.x + rnd(-.05, .09), -.05, .22), z: clamp(c.z + rnd(-.07, .07), -.12, .12), tilt: clamp(c.tilt + pick([-1, 1]) * rnd(.15, .3), -.6, .6), P: [c.P[0], clamp(c.P[1] + rnd(-.05, .16), .7, 1.25), clamp(c.P[2] + rnd(-.05, .14), .05, .4)], X: [c.X[0], clamp(c.X[1] + rnd(-.1, .14), .7, 1.3), c.X[2]] }; this.loosen = .6; m.yaw = s.yaw + rnd(-.22, .22); Object.assign(m.body, { x: s.x + rnd(-.12, .12), z: s.z + rnd(-.12, .12) }); if (this.n === 2) this.snd(q, 'doll_clack', { gain: .22, tone: 2600 }); if (this.n >= SHOW.before || this.left <= 1 && this.n > 0) this.to(SWAP);
  }
  swapping(dt) {
    const g = this.g, m = this.m; if (this.keyed) return this.to(READY); this.walkers(dt); if (this.moves?.length) { if (!this.moves.some(q => q.who === 'm')) this.still(this.eyed(this.pos('m')) || !((this.loosen -= dt) > 0)); return; } this.still(true); if (!inside(g.player.body) && !this.demo) return; if ((this.shiftIn -= dt) > 0) return; const p = g.player.body, D = i => hypot(STANDS[i][0] - p.x, STANDS[i][1] - p.z);
    if (this.fill !== undefined) { const f = this.fill; this.fill = undefined; const L = this.figs.map((q, n) => n).filter(n => !this.eyed(this.figs[n].at) && this.occ[f] === null).sort((a, b) => hypot(this.figs[a].at.x - STANDS[f][0], this.figs[a].at.z - STANDS[f][1]) - hypot(this.figs[b].at.x - STANDS[f][0], this.figs[b].at.z - STANDS[f][1])); if (L.length) this.shift2(L[0], f, 1.9); this.shiftIn = rnd(...SHOW.swap); return; } // 여럿이가 비운 자리에 다른 인형이 선다
    if (this.eyed(this.pos('m'))) { this.shiftIn = .3; return; } const L = this.empties().filter(i => !this.eyed(stand(i)) && D(i) > 3.4).sort((a, b) => abs(D(a) - 8) - abs(D(b) - 8)); if (!L.length) { this.shiftIn = .6; return; } const was = this.mFrom; if (this.shift2('m', L[0], 2.3)) { this.fill = was; this.shiftIn = .4; this.loosen = .5; this.swaps = (this.swaps ?? 0) + 1; if (this.swaps === 1) g.after(6, () => { if (this.i === SWAP && g.story) g.say('저 인형, 아까는 저 자리에 없었던 것 같은데.', 4.5); }); } else this.shiftIn = 2;
  }

  // ── 등장 ── 임무가 끝나는 순간 불이 꺼진다
  finished(dt, d) { const g = this.g, m = this.m; if (this.keyed && !m && !this.demo) { if (this.launched) return; if (g.launch?.i > 1) { this.i = DONE - 1; return this.to(DONE); } if (!inside(g.player.body, -2) || g.time < (this.wait1 ?? 0) || this.crowded) return; if (!this.seat(this.empties().sort((a, b) => hypot(STANDS[b][0] - g.eye.x, STANDS[b][1] - g.eye.z) - hypot(STANDS[a][0] - g.eye.x, STANDS[a][1] - g.eye.z))[0])) return; } if (this.m && this.t > 1.1 && !g.ui.mode && !this.crowded && inside(g.player.body)) this.to(DARK); }
  // 어두운 사이에 가까운 전시대로 걸어가 선다. 달그락거리는 소리로만 알 수 있다
  pickStand() { const g = this.g, e = g.eye, f = g.lookDir, D = i => { const x = STANDS[i][0] - e.x, z = STANDS[i][1] - e.z, L = hypot(x, z); return abs(L - 9.5) + (L < 5 ? 9 : 0) - 3 * (x * f.x + z * f.z) / L; }, L = [...this.empties(), this.mFrom].sort((a, b) => D(a) - D(b)); if (L[0] !== this.mFrom || this.occ[L[0]] !== 'm') this.shift2('m', L[0], 3.6); }
  dark(dt) { const g = this.g; this.walkers(dt, this.t > 1.7); this.once('c', 1.6, () => this.big('switch', { cut: 2, gain: .9, rate: .5 })); if (this.t > 2.9 && (!this.moves.length || this.t > 9)) { for (const M of this.moves) { const s = stand(M.to); this.put(M.who, s.x, s.y, s.z, s.yaw); this.mFrom = M.to; } this.moves = []; this.still(true); this.to(STARE); } }
  stare() { if (this.t > 1.5) this.to(HUSH); }
  hush() { const q = this.pos('m'); this.eyesOn(.35); if (this.t > (this.quick ? 1.6 : SHOW.hush)) this.to(WAKE); }
  // 관절이 하나씩 풀린다. 처음에는 한참 만에 한 번, 점점 자주
  wake(dt) {
    const m = this.m, a = m.actor, g = this.g, B = this.quick ? [.1, .5, .8, 1, 1.2] : [.2, 1.35, 2.2, 2.85, 3.3, 3.65, 3.9, 4.1]; m.looks = this.t > B[1]; while (this.beat < B.length && this.t >= B[this.beat]) { const n = this.beat++; if (n === 0) { a.p = { ...a.p, tilt: a.p.tilt > 0 ? -.9 : .9 }; } else a.spec.change(a, n > 5); m.sing('doll_show', { cut: 2 + n % 3, gain: .7 + n * .05, rate: .9 + n * .04, ref: 8, solid: false }, ['headA', 'armP', 'headB', 'armX'][n % 4]); a.stutter = 5 + n; m.lash = n > 3 ? 1 : 0; } const p = this.saw; if (this.t > B[2]) m.yaw += clamp(wrap(atan2(p.x - m.body.x, p.z - m.body.z) - m.yaw), -dt * .9, dt * .9); this.eyesOn(.6); if (this.t > B.at(-1) + .5) this.to(DOWN);
  }
  // 전시대에서 내려와 다가온다. 끊어지던 걸음이 점점 빨라진다
  down(dt) {
    const m = this.m, g = this.g, b = m.body, a = m.actor, s = this.saw, t = this.t, near = this.sight(m, 30); if (near) this.saw = { ...g.player.body }; const v = .5 + 1.1 * min(1, t / 2.4) + 2 * one(t, 2.6, 1.4), go = sin(t * 5.2) + .5 * sin(t * 8.7) > (t < 2.4 ? -.1 : -.8) ? 1 : 0; a.stutter = 7 + t * 3.4; m.looks = true; const r = atan2(s.x - b.x, s.z - b.z); m.yaw += clamp(wrap(r - m.yaw), -dt * 2.6, dt * 2.6); m.act = 'watch'; if (go) { const y0 = b.y; g.world.move(b, sin(m.yaw) * v * dt, cos(m.yaw) * v * dt, dt); if (y0 - b.y > .1) b.y = y0 - min(y0 - b.y, dt * 1.6); } if (this.occ.indexOf('m') >= 0 && hypot(b.x - STANDS[this.mFrom][0], b.z - STANDS[this.mFrom][1]) > .75) { this.occ[this.occ.indexOf('m')] = null; b.y = min(b.y, O.y + .05); this.snd(b, 'drop', { gain: .6, rate: 1.1 }); } this.once('x' + floor(t * 2.6), 0, () => m.sing('doll_clack', { gain: .5 + t * .08, rate: rnd(.8, 1.3), ref: 6 }, pick(['headA', 'armX', 'headB'])));
    if ((t > 1.2 && near && (t > 3.4 || m.d < 5) || t > 5.5) && !g.cine.out(this)) return; if (t > 1.2 && near && (t > 3.4 || m.d < 5)) { this.to(CHASE); m.enter('alert', { goal: { ...this.saw }, go2: true, for: .3 }); return m.spotted(true); } if (t > 5.5) { this.to(CHASE); m.enter('probe', { goal: { ...this.saw, loud: 1 }, there: 0 }); m.eyes.sus = 1.6; }
  }
  // 첫 추격. 붙잡거나 따돌리거나 지칠 때까지
  chase(dt, d) { const m = this.m, g = this.g; this.calm = m.tracking ? 0 : this.calm + dt; if (this.demo) return; if (m.mode === 'leave' || this.t > SHOW.tire && !m.tracking || this.t > SHOW.tire * 1.7 || this.calm > 58 || m.d > 62 && !m.tracking) this.to(DONE); }

  // ── 인형 사이에 숨기 ── 놓친 뒤에 마지막으로 본 곳을 살피고 나서 부른다 (hunters.js의 Doll). 플레이어의 지금 자리는 쓰지 않는다
  nook(m) {
    const g = this.g, b = m.body, c = m.mem ?? m.centre ?? b; if (!inside(b, 3) || (this.nookIn ?? 0) > g.time) return false; const L = [...this.empties().map(i => ({ ...stand(i), tier: i })), ...this.figs.flatMap(f => f.slot === undefined ? [] : [-1, 1].map(e => { const s = f.at; return { x: s.x + cos(s.yaw) * 1.15 * e, y: O.y, z: s.z - sin(s.yaw) * 1.15 * e, yaw: s.yaw }; }))].filter(q => hypot(q.x - b.x, q.z - b.z) > (m.nooks ? 3 : 0) && hypot(q.x - b.x, q.z - b.z) < 22 && !this.eyed(q) && !this.ring.some(r => hypot(r.position.x + O.x - q.x, r.position.z + O.z - q.z) < .9)).sort((a, z) => abs(hypot(a.x - c.x, a.z - c.z) - 5) - abs(hypot(z.x - c.x, z.z - c.z) - 5) + (a.tier === undefined ? 1.5 : 0) - (z.tier === undefined ? 1.5 : 0)); for (const q of L.slice(0, 4)) { const f = q.tier === undefined ? q : { ...front(q.tier) }, n = g.nav.at(f, 1); if (!n || !g.nav.now(b, n, { limit: 5000 }).reached) continue; m.nookAt = { ...q, step: { x: n.x, y: n.y, z: n.z } }; m.nooks = (m.nooks ?? 0) + 1; if (q.tier !== undefined) this.occ[q.tier] = 'm'; m.enter('lured'); this.nk = { t: 0, st: 'go' }; return true; } this.nookIn = g.time + 4; return false;
  }
  leaveNook() { const at = this.occ.indexOf('m'); if (at >= 0) this.occ[at] = null; }
  // 두뇌가 부른다 (brain.js의 lured, aboard). aboard는 update가 자리를 정한다
  lead(m, dt) {
    if (m.mode === 'aboard') { m.v = m.spin = 0; m.moved = m.faced = true; m.gaze = null; if (this.i < WAKE) m.act = 'idle'; return; } const q = m.nookAt; if (!q) return m.calmDown(); const K = this.nk, E = m.eyes; K.t += dt; m.act = 'watch'; m.looks = true; m.gaze = { x: q.x, y: q.y + 1.2, z: q.z }; if (!this.demo) E.see(dt, 1.4, 1, 1, false); if (!this.demo && (E.sees && E.aware > .5 || m.d < 1.4 && !this.g.hidden)) { this.leaveNook(); m.nookAt = null; m.enter('alert', { goal: null, go2: false, for: .2 }); return m.spotted(true); } const b = m.body;
    if (K.st === 'go') { if (m.travel(q.step, 4, dt) && hypot(b.x - q.step.x, b.z - q.step.z) < 1 || K.t > 16) { if (K.t > 16) { this.leaveNook(); m.nookAt = null; return m.calmDown(); } K.st = 'up'; } return; } if (m.seen && hypot(b.x - q.x, b.z - q.z) > .1) return; const dx = q.x - b.x, dz = q.z - b.z, L = hypot(dx, dz), k = min(1, 1.6 * dt / max(L, 1e-4)); b.x += dx * k; b.z += dz * k; m.moved = true; const on = hypot(b.x - q.x, b.z - q.z) < .62; b.y += clamp((on ? q.y : b.y) - b.y, -dt * 2, dt * 2); if (L > .05) return; m.looks = false; const seat = { t: 0, long: rnd(...SHOW.perch), look: 0, at: () => ({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, act: 'idle', blind: 1 }), act: 'idle', leave: () => { this.leaveNook(); m.posed = 0; m.looks = true; if (m.actor) m.actor.stop = false; }, heard: n => { const h = E.hear(n, 1); if (h && h.loud > .15) { m.mem = { x: h.x, y: h.y, z: h.z, vx: 0, vz: 0 }; seat.long = min(seat.long, seat.t + 2.5); if (h.kind === 'step' && h.d < 3) seat.jump = 1; } }, tick: (_, h, d) => this.perched(m, seat, h, d) }; m.nookAt = null; m.posed = 1; m.settleOn(seat); m.actor?.spec.change(m.actor, false); m.eyes.aware = 0;
  }
  // 인형인 척 서서 본다. 등을 돌렸거나 바로 앞까지 오면 덮친다. 들키지 않으면 다시 자리를 옮긴다
  perched(m, S, dt, d) {
    const g = this.g, E = m.eyes, p = g.player.body; S.t += dt; if (m.actor) m.actor.stop = m.seen || S.t > .8; E.see(dt, 1.1, 1.15, 1, false); if (E.sees) { m.mem = { x: p.x, y: p.y, z: p.z, vx: 0, vz: 0 }; m.lastSaw = m.life; } if (m.seen && d < 9) S.look += dt; const jump = !g.hidden && (!this.demo || S.t > 6) && (d < 1.9 || S.jump || E.sees && (!m.seen && d < 7 && S.t > 1.2 || S.look > 4.5)); if (jump) { m.unseat(); m.enter('alert', { goal: null, go2: false, for: .2 }); m.burst = 1; m.sing('doll_show', { cut: 4, gain: 1, rate: 1.1, ref: 9, solid: false }, 'headA'); return m.spotted(true); }
    if (S.t > S.long && !m.seen) { m.unseat(); if ((m.nooks ?? 0) < 4 && (this.nookIn = 0, this.nook(m))) return; m.nooks = 0; m.enter('search', { for: rnd(9, 15), centre: { ...(m.mem ?? m.body) }, list: [], point: null }); }
  }

  // 시선을 돕는다: 플레이어가 화면을 움직이지 않을 때만, 천천히. 손을 대면 바로 멈춘다
  eyesOn(v) { const g = this.g, P = g.player, m = this.m; if (this.demo || comfort.steady || !m || g.hidden) return; if (this.py !== undefined && abs(wrap(P.yaw - this.py)) + abs(P.pitch - this.px) > .002) this.hands2 = g.time + 1.4; if ((this.hands2 ?? 0) < g.time) { const q = m.body, e = g.eye, da = wrap(atan2(-(q.x - e.x), -(q.z - e.z)) - P.yaw), dp = atan2(q.y + 1.3 - e.y, hypot(q.x - e.x, q.z - e.z)) - P.pitch, h = 1 / 60; if (abs(da) < 2.4) { P.yaw += clamp(da * 1.6 * h, -v * h, v * h); P.pitch = clamp(P.pitch + clamp(dp * 1.6 * h, -v * h, v * h), -1.1, 1.1); } } this.py = P.yaw; this.px = P.pitch; }

  // ── 조명과 시선 ──
  gear(dt) {
    const g = this.g, i = this.i, p = g.player.body, d = hypot(p.x - O.x, p.z - O.z); if (d > 70 && !this.demo) return; if (i !== DARK && i !== SWAP && this.moves?.length) this.walkers(dt); const soft = comfort.steady || comfort.soft, live = i >= DARK && i < DONE; let to = 1; if (i === DARK) { const n = floor(this.t * 2.6), x = sin(n * 12.9898) * 43758.5; to = this.t > 1.6 ? .015 : soft ? 1 - this.t * .6 : x - floor(x) > .45 ? .9 : .12; } else if (i === STARE) to = .02; else if (i === HUSH) to = .06; else if (i === WAKE) to = .1; else if (i === DOWN || i === CHASE) to = .3; else if (i === SWAP) to = soft ? .8 : (this.flk = (this.flk ?? 5) - dt) < .25 ? (this.flk < 0 && (this.flk = rnd(5, 11)), .35) : .82; if (this.sh) to = min(to, this.sh); to = min(to, this.ext ?? 1); this.glow += clamp(to - this.glow, -dt * 9, dt * 5); this.dim(this.glow);
    if (live && inside(p, 4)) { this.shaded = 1; const k = i <= WAKE ? .24 : .62; g.shade = (g.shade ?? 1) + (k - (g.shade ?? 1)) * min(1, dt * 5); g.scares.power = i === DARK ? this.t > 1.6 ? .06 : 1 : i === STARE ? .1 + .5 * one(this.t, .5, .6) : 1; } else if (this.shaded) { this.unlit(); } if (this.lamp) this.lamp.power += ((i === STARE ? one(this.t, .15, .5) * 1.5 : i <= WAKE ? 1.3 : i === DOWN ? .9 : .35) - this.lamp.power) * min(1, dt * 7);
    // 시선: 1 = 보지 않는 사이에 돌아본다, 2 = 보고 있어도 한꺼번에 돌아보고 그 뒤로 계속 따라온다
    if (!this.gz || g.act === 'gala' || !inside(p, 6)) return; const e = g.eye, wave = i === STARE; this.figs.forEach((f, n) => { if (this.moves?.some(q => q.who === n)) return; const A = f.at, see = this.eyed(A), t = wave ? max(0, this.t - .1 - (n % 5) * .05) : 9; if (wave) { if (t > 0) f.aim(e, dt * 11, dt * 5); } else if (!see) f.aim(e, dt * 6, live ? dt * 2 : 0); else if (this.gz > 1 && live) f.aim(e, dt * .55); else if (n % 3 === 0) f.aim(e, dt * .1); }); const C = g.objects?.get('dh_chairs'); if (wave || live) { this.ring.forEach((q, n) => { const x = q.position.x + O.x, z = q.position.z + O.z, r = wrap(atan2(e.x - x, e.z - z) - q.rotation.y), s = wave ? this.t > .1 + n * .04 ? 10 : 0 : g.seen(x, O.y + 1, z) ? .3 : 5; q.rotation.y += clamp(r, -dt * s, dt * s); }); C?.dolls?.forEach((q, n) => { const w = C.at(q.position.x, .8, 0), r = wrap(atan2(e.x - w.x, e.z - w.z) - C.root.rotation.y - q.rotation.y), s = wave ? 10 : .3; q.rotation.y += clamp(r, -dt * s, dt * s); }); }
  }

  // ══ 맵 둘러보기 ══
  stopAll() { const m = this.demo?.m ?? this.m; if (m) { m.eerie = 0; m.nookAt = null; m.seatOf = null; } this.unlit(); this.m ??= m; this.free(); this.m = null; this.moves = []; this.fill = undefined; this.swaps = 0; this.i = UNSEEN; this.t = 0; this.did.clear(); this.gz = 0; this.glow = 1; this.dim(1); this.s.did = {}; this.s.bout = 0; this.quick = 0; this.nookIn = 0; this.occ = STANDS.map(() => null); this.figs.forEach((f, n) => { f.slot = f.home; this.occ[f.home] = n; const s = stand(f.home); f.put(s.x, s.y, s.z, s.yaw); f.yaw = f.pitch = 0; f.pose(); }); this.ring.forEach((q, n) => { q.rotation.y = RING[n].yaw; }); }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, D = this.demo, S = { x: 134.6, z: -63.6 }; D.turn = 0; this.stand(S, PI); if (!this.seat(goal >= DARK ? 4 : FIRST)) return this.ended(); const m = this.m; this.to(SHOWN); if (goal === SHOWN) return this.sync(); this.to(SHIFT); if (goal === SHIFT) return this.sync(); this.to(SWAP); if (goal === SWAP) return this.sync(); this.to(READY); this.to(DARK); this.moves = []; this.leaveNook(); this.occ[this.mFrom] = 'm'; if (goal === DARK) return this.sync(); this.t = 3; this.glow = .02; this.to(STARE); if (goal === STARE) return this.sync(); this.to(HUSH); for (const f of this.figs) f.aim(g.eye, 9, 1); if (goal === WAKE) { this.to(WAKE); return this.sync(); } this.to(WAKE); m.actor.p = m.actor.cur = null; m.actor.spec.init(m.actor); this.to(DOWN); if (goal === DOWN) return this.sync(); Object.assign(m.body, { ...front(this.mFrom) }); this.occ[this.mFrom] = null; this.to(CHASE); m.enter('chase'); m.mem = { ...g.player.body, vx: 0, vz: 0 }; m.sees = true; this.sync();
  }
  mine() { const g = this.g; this.close(false); g.mut.force('doll', 0); this.stand({ x: 117, z: -64.6 }, -PI / 2); g.ui.say('인형들 사이를 걸어 보자. 눈을 뗄 때마다 무언가 달라진다. 명찰 세 개를 모두 읽으면 불이 꺼진다.', 7); this.i = UNSEEN; this.solo = 1; }
  // 가까운 곳과 먼 곳을 번갈아 본다. 눈을 뗀 사이에 달라지는 것을 볼 수 있다
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const D = this.demo, i = this.i, m = D.m, b = m.body, at = { x: b.x, y: O.y + 1.4, z: b.z }; if (i === SHOWN) { H.stop(); H.look({ x: O.x + sin(this.t * .5) * 9, y: O.y + 1.2, z: -58.4 }, 2); return true; } if (i === SHIFT || i === SWAP) { H.stop(); const c = this.t % 5.4, away = c < 2.4 || this.moves?.length; H.look(away ? { x: 134, y: O.y + 1.2, z: -86 } : { x: i === SWAP && this.fill === undefined ? STANDS[FIRST][0] + 2 : at.x, y: O.y + 1.2, z: at.z }, 5); return true; } if (i < CHASE) { H.stop(); H.look({ ...at, y: O.y + 1.3 }, 3); return true; }
    if (this.t > .1 && m.mode === 'chase') H.flee(6.4); else { H.stop(); H.look(m.mode === 'chase' || m.mode === 'perch' || m.mode === 'spot' ? { ...at, y: b.y + 1.3 } : { x: b.x, y: O.y + 1.2, z: b.z > -70 ? -86 : -54 }, 3); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === SHOWN && this.t > 6) this.to(SHIFT); else if (this.i === SHIFT && this.t > 16) { this.n = 9; this.to(SWAP); } else if (this.i === SWAP && (this.swaps ?? 0) > 0 && !this.moves?.length && this.fill === undefined && this.t > 14 || this.i === SWAP && this.t > 34) { this.to(READY); this.t = 2; this.to(DARK); } if (this.i === CHASE) { if (this.t > 6 && !this.hid) { if (m.mode === 'chase') m.lose(); m.eyes.reset(); m.sees = false; this.nookIn = 0; if (this.t > 6.7 && this.nook(m)) this.hid = 1; if (this.t > 11) this.hid = 1; } if (m.mode === 'grab') this.took = 1; if (this.t > 34 || this.took && m.mode !== 'grab') { this.took = 0; this.hid = 0; this.ended(); } } this.line && (this.line.textContent = this.told()); }
}
