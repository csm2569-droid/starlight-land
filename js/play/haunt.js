// 환경 점프스케어: 몬스터 없이 공원 자체가 놀라게 한다. 물건의 모형과 움직임은 hauntkit.js, 자리와 간격은 data/haunt.js
//   언제  조용한 구간 → 한두 번 몰아침 → 다시 조용한 구간. 아무 일 없이 마음이 놓였을 때(ease)만, 지금 있는 자리에서 실제로 움직일 물건이 있을 때 일어난다
//   안 함  몬스터가 나와 있을 때, 첫 등장이나 보스 사건이 진행 중일 때, 숨거나 읽는 중일 때, 다른 점프스케어 직후
//   첫 등장 전의 몬스터로 오해할 소리(발소리, 목소리, 형체)는 쓰지 않는다. 모든 사건은 물건, 문, 전기, 놀이기구의 소리와 움직임이다
//   저장 = g.state.haunt { n 횟수, by 종류별 횟수, p 물건마다의 상태 }
import { HAUNT, SCENES, PROPS } from '../data/haunt.js';
import { Prop } from './hauntkit.js';
import { comfort } from './comfort.js';
import { clear, facing } from './sight.js';

const { PI, sin, cos, hypot, abs, min, max, atan2, floor } = Math, rnd = (a, b) => a + Math.random() * (b - a), any = a => a[floor(Math.random() * a.length)];
const AFFAIRS = ['orgel', 'aloft', 'meet', 'launch', 'teacup', 'exhibit', 'plunge', 'waltz', 'crush', 'rail', 'pincer', 'clock'];

export class Haunt {
  constructor(g) {
    this.g = g; this.free = !g.story; const s = this.free ? {} : g.state.haunt ??= {}; this.s = s; s.p ??= {}; s.by ??= {}; s.n ??= 0; this.list = PROPS.map((p, i) => new Prop(this, i, p)); this.log = []; this.recent = []; this.waitIn = rnd(...HAUNT.first); this.left = 0; this.calm = 0; this.over = 0; this.look = 0; this.torch = 1; this.used = new Map(); this.passed = []; this.jobs = []; this.big = -99; g.nav.clear();
  }
  // ── 소리: 움직임이 부르는 그 순간에 난다 ──
  sound(name, p, o = {}) { return this.g.shot(name, { bus: 'haunt', x: p.x, y: p.y, z: p.z, solid: false, send: .6, ref: 4, ...o }); }
  // 사건의 중심이 되는 소리. strong이면 나머지 소리를 잠깐 눌러 묻히지 않게 한다. 놀람 줄이기(gentle)에서는 작아진다
  boom(name, p, { strong, ...o } = {}) { const g = this.g, d = hypot(p.x - g.eye.x, p.z - g.eye.z); if (strong && d < 26) { g.sound.engine.duck(.3, 2600, .45, 1.5); g.sound.director.hushLeft = max(g.sound.director.hushLeft ?? 0, 5); if (d < 9) g.quake = max(g.quake ?? 0, .5 * (1 - d / 9)); } if (strong) this.big = g.time; return this.sound(name, p, o); }

  // ── 지금 일어나도 되는지 ──
  get busy() { return this.jobs.length > 0 || this.list.some(p => p.live.length); }
  get clear() {
    const g = this.g; if (this.free) return !g.frozen && !g.evolve?.on; return g.act === 'ruin' && g.flag('gate_shut') && !g.mount && !g.opening && !g.frozen && !g.reading && !g.hidden && !g.peeking && !g.over && !g.events.ending && !g.tapes.length && !g.echo.scene && !g.echo.eyes && !g.greeter.on && !g.scares.busy && !g.cine?.locked && !g.prowl.all().some(m => m.tracking || m.d < HAUNT.near) && !g.events.ghosts.length && !AFFAIRS.some(k => g[k]?.busy) && !g.carousel?.job;
  }
  // 등장을 마친 몬스터가 많을수록, 같은 구역을 여러 번 찾을수록 뜸해진다
  get pace() { const g = this.g; if (this.free) return 1; const n = 6 - g.debuts.left.length, v = min(3, (g.cast.s.visits[g.cast.where(g.player.body)] ?? 1) - 1); return (1 + n * HAUNT.debut) * (1 + v * HAUNT.visit) * (comfort.gentle ? 1.5 : 1); }
  rest(t) { this.waitIn = max(this.waitIn, t); }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; for (const p of this.list) if (p.live.length) p.update(dt); this.jobs = this.jobs.filter(j => (j.t += dt, j.fn(j.t, dt))); if (this.free) return; this.track(); if (!this.clear) { this.calm = 0; this.over = 0; return; }
    const v = hypot(g.player.vx ?? 0, g.player.vz ?? 0); this.calm += dt * (v < 2.6 ? 1.25 : v > 5 ? .7 : 1); if (this.busy) return; if ((this.waitIn -= dt) > 0 || this.calm < HAUNT.ease) return; this.over += dt; if ((this.look -= dt) > 0) return; this.look = .2; this.choose();
  }
  // 지나온 문을 기억한다. 등 뒤에서 닫힌다
  track() { const g = this.g, b = g.player.body; for (const q of g.doors.near(b, 3)) { const [u, v] = g.doors.local(q, b), s = Math.sign(v); if (q.hs && s !== q.hs && abs(u) < q.w / 2 + .4 && abs(v) < 1.6 && g.doors.opened(q)) { q.walked = g.time; q.wside = s; } q.hs = s; } }
  choose() {
    const L = []; for (const [n, S] of Object.entries(SCENES)) { if (!S.object && this.over < HAUNT.wait) continue; if ((this.over > HAUNT.wait * 1.6 ? this.recent[0] === n : this.recent.includes(n)) || S.loud && this.hard >= 2) continue; const at = this['find_' + n]?.() ?? null; if (at) L.push([n, at, S.w / (1 + (this.s.by[n] ?? 0) * .3)]); }
    while (L.length) { let r = Math.random() * L.reduce((a, l) => a + l[2], 0), i = L.findIndex(l => (r -= l[2]) <= 0); if (i < 0) i = 0; const [[n, at]] = L.splice(i, 1); if (this.play(n, at)) return true; } return false;
  }
  play(n, at) {
    if (this['do_' + n](at) === false) return false; const g = this.g, S = SCENES[n]; this.log.push([+g.time.toFixed(1), n, at?.id ?? '']); if (this.log.length > 120) this.log.shift(); if (at && typeof at === 'object') this.used.set(at, g.time); this.recent = [n, ...this.recent].slice(0, 5); this.hard = S.loud ? (this.hard ?? 0) + 1 : 0; this.over = 0; if (this.free) return true;
    this.s.n++; this.s.by[n] = (this.s.by[n] ?? 0) + 1; const k = this.pace; if (this.left > 0) { this.left--; this.waitIn = rnd(...HAUNT.loud) * k; this.calm = min(this.calm, HAUNT.ease * .3); } else { this.left = floor(rnd(HAUNT.burst[0] - 1, HAUNT.burst[1])); this.waitIn = rnd(...(this.left ? HAUNT.loud : HAUNT.quiet)) * k; this.calm = this.left ? 4 : 0; } if (!this.left) this.waitIn = rnd(...HAUNT.quiet) * k;
    g.events.randomIn = max(g.events.randomIn ?? 0, 9); g.cast.rest?.(4); // 자주 일어나므로 몬스터의 순찰과 추격은 미루지 않는다
    g.dirty(); return true;
  }
  // 이름으로 곧장 부른다 (events.js, 맵 둘러보기, 검사). 둘레에 쓸 물건이 없으면 false
  start(n) { if (this.busy) return false; if (!SCENES[n]) return false; const at = this['find_' + n]?.(true); return at ? this.play(n, at) : false; }

  // ── 자리 찾기 ── wide = 맵 둘러보기나 직접 부를 때. 조금 멀거나 등지고 있어도 된다
  ready(o) { return this.g.time - (this.used.get(o) ?? -1e9) > HAUNT.rearm; }
  props(kind, r0, r1, half, wide) {
    const g = this.g, e = g.eye, y = g.player.body.y; if (wide) { r0 = min(r0, .8); r1 *= 2.2; half = PI; } return this.list.filter(p => p.kind === kind && abs(p.y - y) < 2.4 && !p.live.length && (wide || this.ready(p)) && !(p.held)).map(p => { const q = p.spot; return [hypot(q.x - e.x, q.z - e.z), p, q]; }).filter(([d, , q]) => d > r0 && d < r1 && facing(e, q.x, q.z, half) && clear(g.world, e, { x: q.x, y: max(q.y + .1, p0(q)), z: q.z }, { skip: c => c.id === 'play', end: .96 })).sort((a, b) => a[0] - b[0]).map(a => a[1]);
    function p0(q) { return q.y; }
  }
  // 선반 옆을 지나는 순간: 바로 앞이나 막 지나친 자리
  find_drop(w) { return this.props('shelf', 1.1, 4.6, 2, w).find(p => p.left.length > (w ? 0 : 1)); }
  do_drop(p) { return p.shelfGo(); }
  // 병이 저절로 떨어져 깨진다. 등 뒤의 선반이어도 된다
  find_bottle(w) { return this.props('shelf', 1.1, 7, PI, w).find(p => p.glass.length); }
  do_bottle(p) { return p.shelfGo(p.glass.at(-1)); }
  find_frame(w) { return this.props('frame', 1.3, 5.5, 1.5, w).find(p => !p.s.f); }
  do_frame(p) { return p.frameGo(); }
  find_sign(w) { return this.props('sign', 2.2, 9, 1.5, w).find(p => !p.s.f); }
  do_sign(p) { return p.signGo(); }
  find_burst(w) { return this.props('cupboard', 1.2, 4.2, 1.1, w).find(p => !p.s.open); }
  do_burst(p) { return p.cupboardGo(); }
  find_shake(w) { return this.props('cupboard', 2, 7, 1.3, w).find(p => !p.s.open); }
  do_shake(p) { return p.cupboardShake(); }
  find_tv(w) { return this.props('tv', 1.6, 8, 2.2, w)[0]; }
  do_tv(p) { return p.tvGo(); }
  find_speaker(w) { return this.props('speaker', 1.5, 13, PI, w)[0]; }
  do_speaker(p) { return p.speakerGo(); }
  find_toy(w) { return this.props('windup', 1.6, 7, .8, w)[0]; }
  do_toy(p) { return p.windupGo(); }

  // 문: 모두 실제 문이 움직인다. 닫힌 문은 다시 열 수 있다
  doors(r0, r1, half, ok) { const g = this.g, e = g.eye; return g.doors.near(g.player.body, r1).filter(q => { const d = hypot(q.x - e.x, q.z - e.z); return d > r0 && this.ready(q) && !q.rule?.chain && facing(e, q.x, q.z, half) && ok(q); }).sort((a, b) => hypot(a.x - e.x, a.z - e.z) - hypot(b.x - e.x, b.z - e.z)); }
  find_slam(w) { const g = this.g, v = hypot(g.player.vx ?? 0, g.player.vz ?? 0); return this.doors(1.7, w ? 12 : 4.6, w ? PI : .6, q => g.doors.opened(q) && (w || v > .8) && clear(g.world, g.eye, { x: q.x, y: q.y + 1.5, z: q.z }, { end: .9 }))[0]; }
  do_slam(q) { return this.slam(q); }
  slam(q) { const g = this.g; if (!g.doors.swing(q, false, null, { slam: true })) return false; q.boom = 1; return true; }
  find_shut(w) { const g = this.g; if (w) return this.doors(1.5, 14, PI, q => g.doors.opened(q))[0]; return this.doors(1.5, 7, PI, q => g.doors.opened(q) && g.time - (q.walked ?? -99) < 7 && !facing(g.eye, q.x, q.z, 1))[0]; }
  do_shut(q) { q.walked = -99; return this.slam(q); }
  find_gate(w) { const g = this.g; return this.doors(1.8, w ? 14 : 7, w ? PI : 1, q => !g.doors.opened(q) && q.t < .05 && (q.locked || w) && clear(g.world, g.eye, { x: q.x, y: q.y + 1.5, z: q.z }, { skip: c => c.door === q, end: .97 }))[0]; }
  // 잠근 채로 문짝만 벌컥 열렸다 닫힌다. 충돌체는 그대로라 지나갈 수는 없다
  do_gate(q) {
    const g = this.g, b = g.player.body; const [, v] = g.doors.local(q, b); q.dir = v > 0 ? -1 : 1; this.boom('lock', { x: q.x, y: q.y + 1, z: q.z }, { cut: 1, gain: .9, ref: 4 }); this.sound('cabinet', { x: q.x, y: q.y + 1.2, z: q.z }, { cut: 1, gain: .8, rate: .72, ref: 5 }); let t0 = 0, done = false;
    this.jobs.push({ t: 0, fn: (t, dt) => { t0 = t; const k = t < .2 ? .62 * (t / .2) ** .6 : t < .95 ? .62 + .03 * sin(t * 16) * (1 - t) : max(0, .62 * (1 - ((t - .95) / .13) ** 2)); if (q.goal > .06) { return false; } for (const [p, s] of q.leaves) p.rotation.y = s * q.dir * k * 1.5; if (t >= 1.08 && !done) { done = true; this.knock(q); } if (t > 1.1) { g.doors.pose(q); return false; } return true; } }); return true;
  }
  // 문이 닿는 순간 (doors.js의 update가 부른다)
  knock(q) { const p = { x: q.x, y: q.y + 1.2, z: q.z }; this.boom('door_boom', p, { cut: floor(Math.random() * 3), gain: 1.2, ref: 6, strong: true, rate: q.steel ? .9 : 1 }); q.shake = .3; q.slammed = this.g.time; }

  // 조명: 가까운 등과 손전등이 함께 꺼진다. 꺼진 동안 먼 곳에서 소리가 나고, 물건의 자리가 달라져 있다
  lamps(r) { const e = this.g.eye; return this.g.air.sources.filter(s => !s.dread && hypot(s.x - e.x, s.z - e.z) < r && abs(s.y - e.y) < 9 && s.power > .1); }
  find_dark(w) { const g = this.g, L = this.lamps(16); return (L.length || g.torchOn) && (w || g.sound.space.building(g.eye) || Math.random() < .3) ? { id: 'dark', L } : null; }
  do_dark({ L }) {
    const g = this.g, len = rnd(1.9, 2.8), near = this.list.filter(p => hypot(p.x - g.eye.x, p.z - g.eye.z) < 11 && abs(p.y - g.player.body.y) < 2.4 && p.kind !== 'sign'), a = g.eye.yaw + rnd(-.8, .8) + (Math.random() < .5 ? PI : 0), far = { x: g.eye.x - sin(a) * 15, y: g.eye.y - .8, z: g.eye.z - cos(a) * 15 }; let stage = 0, shifted = 0;
    for (const s of L) g.presence.shut.push({ s, t: .6, len: .6 + len }); this.sound('switch', { ...g.eye, y: g.eye.y + 1 }, { cut: 2, gain: .8, rate: .7, ref: 3 }); g.sound.engine.duck(.25, 900, len, 1.2);
    this.jobs.push({ t: 0, fn: t => { const goal = t < len ? (comfort.soft ? .3 : .02) : 1; this.torch = comfort.soft ? this.torch + (goal - this.torch) * .2 : goal; if (!stage && t > .55) { stage = 1; const cry = !this.cried && Math.random() < .4; if (cry) this.cryAt = g.time; this.sound(cry ? 'baby_cry' : any(['in_wall', 'crash_far', 'roll']), far, { cut: floor(Math.random() * 3), gain: cry ? 1.1 : .85, ref: 6, solid: true, send: 1 }); } if (stage === 1 && t > len * .55) { stage = 2; for (const p of near.sort(() => Math.random() - .5)) if (shifted < 3 && p.shift()) shifted++; this.shifted = shifted; }
      if (stage === 2 && t >= len) { stage = 3; const l = L.sort((x, y) => hypot(x.x - g.eye.x, x.z - g.eye.z) - hypot(y.x - g.eye.x, y.z - g.eye.z))[0]; this.boom('shortout', l ?? { ...g.eye, y: g.eye.y + 1 }, { cut: floor(Math.random() * 3), gain: l ? .75 : .4, ref: 4 }); if (l) g.rides.sparks(l.x, l.y, l.z, 8); } if (t > len + .4) { this.torch = 1; return false; } return true; } }); return true;
  }
  find_spark(w) { const e = this.g.eye; return this.lamps(w ? 20 : 9).filter(s => (w || facing(e, s.x, s.z, 1.2)) && this.ready(s) && hypot(s.x - e.x, s.z - e.z) > 1.2 && clear(this.g.world, e, s, { end: .9 }))[0]; }
  // 느리고 불규칙하게 깜빡이다가 터진다. 초당 세 번을 넘지 않는다
  do_spark(s) { const g = this.g, beats = [.0, .5, 1.05, 1.45]; let n = 0; this.jobs.push({ t: 0, fn: t => { const on = t < 1.45 ? beats.filter(b => t > b).length % 2 : t < 2.6 ? 1 : 0; if (on) { s.dread = 1; s.out = true; } else { s.dread = 0; s.out = false; } if (n === 0) { n = 1; this.boom('shortout', s, { cut: 1, gain: .55, ref: 3.5 }); g.rides.sparks(s.x, s.y, s.z, 5); } if (n === 1 && t > 1.45) { n = 2; this.boom('shortout', s, { cut: 0, gain: 1.25, ref: 5, strong: true }); g.rides.sparks(s.x, s.y, s.z, 34); } if (t > 2.7) { s.dread = 0; s.out = false; return false; } return true; } }); return true; }

  find_phone(w) { const g = this.g, e = g.player.body; return g.phones.filter(k => !k.ringing() && (k.s.used ?? 0) < 2 && (w || this.ready(k)) && abs(k.y - e.y) < 5).map(k => [hypot(k.root.position.x - e.x, k.root.position.z - e.z), k]).filter(a => a[0] > 2 && a[0] < (w ? 60 : 24)).sort((a, b) => a[0] - b[0])[0]?.[1]; }
  do_phone(k) { k.ring(26); }

  // 놀이기구: 아무도 없는데 저절로 돌기 시작했다가 멈춘다. 몬스터를 부르는 소음은 내지 않는다
  find_ride(w) {
    const g = this.g, e = g.eye, R = g.rides.by, L = []; if (g.sound.space.building(e) && !w) return null; for (const id of ['cups', 'wheel']) { const r = R[id]; if (!r || r.guide || r.dead || r.s.on && id === 'cups' || abs(r.v) > .05 || abs(r.w ?? 0) > .003 || r.goal) continue; const d = hypot(r.at.x - e.x, r.at.z - e.z); if (d > 17 && d < (w ? 400 : id === 'wheel' ? 85 : 48)) L.push([d, r]); } const C = g.carousel; if (C && !C.job && !C.haunt?.busy && (this.free ? 1 : g.waltz?.over !== undefined) && C.near > 16 && C.near < (w ? 400 : 45)) L.push([C.near, { id: 'carousel', at: { x: 0, y: 5, z: 0 } }]); return L.filter(l => w || this.ready(l[1])).sort((a, b) => a[0] - b[0])[0]?.[1];
  }
  do_ride(r) {
    const g = this.g, p = { x: r.at.x, y: (r.at.y ?? 4) + 2.5, z: r.at.z }; if (r.id === 'carousel') { if (!g.events) { if (!g.carousel.drive) return false; g.carousel.drive({ sec: 7, top: .9, up: 5, down: 6, music: .7 }); } else if (!g.events.spin(1, 12, true)) return false; }
    else { const G = r.guide = { v: r.id === 'wheel' ? .085 : .95, rate: r.id === 'wheel' ? .04 : .45, haunt: 1 }; this.jobs.push({ t: 0, fn: t => { if (r.guide !== G) return false; if (t > 7) G.v = 0; if (t > 11.5) { r.guide = null; return false; } return true; } }); g.light('ride_wake', { x: r.at.x, y: (r.at.y ?? 4) + 3, z: r.at.z, color: 0xffb070, power: 1.3, flicker: .5 }); g.after(9, () => g.unlight('ride_wake')); }
    this.boom('ride_wake', p, { cut: floor(Math.random() * 2), gain: 1.35, ref: 20, strong: hypot(p.x - g.eye.x, p.z - g.eye.z) < 26 }); return true;
  }
  // 뒤쪽에서 큰 쇳덩이가 부딪힌다. 돌아보면 아무것도 없다
  find_clangBehind() { return { id: 'behind' }; }
  do_clangBehind() { const g = this.g, q = g.behind(rnd(7, 13), rnd(-.5, .5)); this.boom('crash_far', { x: q.x, y: g.player.body.y + 1.4, z: q.z }, { cut: floor(Math.random() * 3), gain: 1.25, ref: 6.5, strong: true, send: 1 }); return true; }
  // 큰 유리창 하나가 통째로 무너지는 소리. 등 뒤나 옆에서 난다
  find_glass() { return { id: 'glass' }; }
  do_glass() { const g = this.g, q = g.behind(rnd(8, 14), rnd(-1.1, 1.1)); this.boom('glass_burst', { x: q.x, y: g.eye.y + rnd(0, 2), z: q.z }, { cut: floor(Math.random() * 3), gain: 2.4, ref: 8, strong: true, vital: true, send: 1 }); return true; }
  // 아기 울음: 아무것도 없는 어둠 속에서 느닷없이 터진다. 가까이 가거나 그쪽을 똑바로 바라보면 뚝 그친다. 가끔 조금 뒤 더 가까운 곳에서 한 번 더 들린다
  get cried() { return this.g.time - (this.cryAt ?? -1e9) < HAUNT.cry; }
  find_cry(w) { return w || !this.cried ? { id: 'cry' } : null; }
  do_cry() {
    const g = this.g, inside = g.sound.space.building(g.eye), again = Math.random() < .45; this.cryAt = g.time; let p, s, cut, t0 = 0, seen = 0, step = 0, gap = 0;
    const begin = (near, soft) => { const q = g.behind(near, rnd(-.9, .9)); p = { x: q.x, y: g.player.body.y + .5, z: q.z }; cut = soft ? 5 + floor(Math.random() * 2) : floor(Math.random() * 5); s = this.boom('baby_cry', p, { cut, gain: soft ? .8 : 1.5, ref: soft ? 4 : 7, strong: !soft, vital: true, send: 1 }); seen = 0; this.cry = { p }; };
    const hush = k => { if (s?.v && !s.v.dead) g.sound.engine.set(s.v, 0, k); s = null; }; begin(inside ? rnd(5, 8) : rnd(8, 12), false);
    this.jobs.push({ t: 0, fn: (t, dt) => {
      if (!this.clear) { hush(.4); return false; } const len = g.sound.engine.index.baby_cry?.cuts[cut][1] ?? 5; seen += facing(g.eye, p.x, p.z, .3) ? dt : 0; const near = hypot(p.x - g.eye.x, p.z - g.eye.z) < 3;
      if (step === 0 || step === 2) { if (t - t0 < len && !(near && t - t0 > .5) && seen < 1.1) return true; if (t - t0 < len) hush(.06); this.cry = { p, end: near ? 'near' : seen >= 1.1 ? 'seen' : 'end' }; if (step === 2 || !again) return false; step = 1; t0 = t; gap = rnd(2.5, 4.5); return true; }
      if (t - t0 > gap) { step = 2; t0 = t; begin(3.6, true); } return true; } }); return true;
  }
  // 벽이나 천장 안쪽: 끌림, 할퀴는 소리, 부딪힘
  find_wall(w) { const g = this.g, b = g.sound.space.building(g.eye); if (!b) return null; const e = g.eye, S = [[abs(e.x - (b.x - b.w / 2)), b.x - b.w / 2, e.z], [abs(e.x - (b.x + b.w / 2)), b.x + b.w / 2, e.z], [abs(e.z - (b.z - b.d / 2)), e.x, b.z - b.d / 2], [abs(e.z - (b.z + b.d / 2)), e.x, b.z + b.d / 2]].sort((a, c) => a[0] - c[0])[0]; const up = S[0] > 6 || Math.random() < .35; return { id: 'wall', x: up ? e.x + rnd(-2, 2) : S[1], y: up ? min(b.y + b.h, e.y + 3.4) : e.y + rnd(-.8, .5), z: up ? e.z + rnd(-2, 2) : S[2] }; }
  do_wall(p) { this.boom('in_wall', p, { cut: floor(Math.random() * 4), gain: 1.1, ref: 3.5 }); return true; }

  // ── 물건을 조사하는 순간 ── 조사한 바로 그 물건에서 난다.
  inspect(kit) {
    const g = this.g; if (!kit?.at || !this.clear || this.free || this.calm < HAUNT.ease * .6 || g.time - this.big < 15 || Math.random() > HAUNT.inspect * (this.s.asked === kit.o.id ? .2 : 1)) return false; const p = kit.at(0, .8, .1), n = { desk: 'fall_wood', locker: 'hollow', wardrobe: 'hollow', cupboard: 'hollow', radio: 'shortout', switch: 'shortout', breaker: 'shortout', panel: 'shortout', computer: 'shortout', toy: 'toy_wrong', printer: 'shortout' }[kit.o.type] ?? any(['fall_wood', 'in_wall', 'fall_metal']); this.s.asked = kit.o.id;
    g.after(rnd(.35, .9), () => { if (!this.clear) return; const s = this.props('shelf', .8, 4, PI)[0]; if (s?.left.length && Math.random() < .5) s.shelfGo(); else this.boom(n, p, { cut: floor(Math.random() * 3), gain: 1.05, ref: 3.5, strong: true }); this.log.push([+g.time.toFixed(1), 'inspect', kit.o.id]); }); this.rest(10 * this.pace); return true;
  }
  // 빈 캐비닛을 직접 열었을 때
  inspected(p) { if (!this.clear || this.free || this.g.time - this.big < 12 || Math.random() > .55) return false; this.boom('hollow', p.at(0, 1, .2), { cut: floor(Math.random() * 3), gain: 1.1, ref: 3, strong: true }); this.rest(10); this.g.say('안쪽에서 무언가 긁는 소리가 났다. 하지만 비어 있다.', 3.5); return true; }

  // ── 맵 둘러보기: 누를 때마다 둘레에서 할 수 있는 다음 사건 ──
  next() { const g = this.g; if (this.busy) return; const K = Object.keys(SCENES); for (let i = 1; i <= K.length; i++) { const n = K[((this.turn ?? -1) + i) % K.length]; if (this.start(n)) { this.turn = K.indexOf(n); g.ui.say(SCENES[n].name, 3); return n; } } g.ui.say('이 둘레에는 움직일 물건이 없습니다. 건물 안으로 가 보세요.', 3); return null; }
}
