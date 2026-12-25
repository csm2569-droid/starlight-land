// 공포 이벤트: 아이템을 집을 때, 장치를 만질 때, 그리고 아무 이유 없이 일어나는 일들
import * as THREE from 'three';
import * as D from '../data/park.js';
import { TRUTHS } from '../data/story.js';
import { inBuilding } from '../world/layout.js';
import { clear, facing } from './sight.js';
import { Figures, Standin } from './figure.js';

const { hypot, sin, cos, atan2, abs, min, max, PI } = Math, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
export const PACE = {
  random: [38, 85],     // 이유 없는 사건 사이의 간격(초)
  hunt: [110, 230],     // 별님이가 뒤따라오기 시작하는 간격(초). 직원 구역 열쇠를 얻은 뒤부터
};

export class Events {
  constructor(game) {
    this.g = game; this.randomIn = rnd(...PACE.random); this.huntIn = rnd(60, 110); this.recent = []; this.ghosts = []; this.log = [];
  }
  restore() { const g = this.g; if (g.flag('powered')) this.fair(true); if (g.flag('gate_shut')) g.locks.set('main', true); if (g.flag('staff')) this.monitors(); this.moon = null; }
  rest(s) { this.randomIn = max(this.randomIn, s); this.huntIn = max(this.huntIn, s + 40); }
  busy() { this.randomIn = max(this.randomIn, 45); }
  do(name) { this.log.push(name); return this[name]?.(); }

  // ── 아이템을 얻었을 때 (story.js의 then) ──
  item(name) {
    const g = this.g, T = { ...g.behind(5), ref: 4 }; this.log.push('item:' + name); this.randomIn = max(this.randomIn, 25);
    ({
      torch: () => { g.state.torch = true; g.after(1.2, () => g.say(g.phone ? '아직 켜져 있다. 누가 두고 간 걸까. 밖에서 바람이 들어온다.' : '아직 켜져 있다. 누가 두고 간 걸까. (F로 켜고 끄기) 밖에서 바람이 들어온다.', 5)); },
      locker_knock: () => { const k = g.objects.get('ws_l1'), p = k.at(0, 1.2, .3), hit = (d, n) => g.after(d, () => g.shot('knock', { ...p, cut: n, gain: .8, ref: 3, solid: false, bus: 'machine' })); hit(1.6, 0); hit(2.6, 1); hit(5, 2); g.after(6.2, () => { if (!k.s.open) { k.set('open', 1); k.sound('squeak', { from: [3], gain: .5, rate: .7 }); } g.say('옆 사물함이 저절로 열렸다. 안에는 아무것도 없다.'); }); this.huntIn = min(this.huntIn, 45); },
      dolls_turn: () => { g.setFlag('dolls'); if (g.exhibit?.holds) return; g.after(1, () => g.shot('laugh', { ...g.objects.get('dh_chairs').at(6, .5, 0), gain: .45, rate: .8, ref: 5, tone: 3000, send: 1 })); g.after(2.6, () => g.say('…방금 인형들이 이쪽을 보고 있지 않았는데.')); },
      hunt_factory: () => { g.after(2, () => { g.flick = 1.2; g.shot('slam', { ...g.behind(18), gain: .9, ref: 9, rate: .8 }); }); g.after(4, () => { if (!g.stalker.hunt({ near: 16, far: 45, patience: 60, aware: .2 })) this.soon = 6; g.say('공장 안에 나 말고 다른 발소리가 있다. 숨을 곳을 찾아야 한다.', 5); }); },
      count: () => { g.after(1.5, () => { g.shot('voices', { ...g.behind(9), gain: .5, rate: .55, length: 5, tone: 1500, ref: 5, send: 1 }); g.ui.sub('하나, 둘, 셋… 넷…', 4); }); g.after(8, () => this.do('spin')); },
      garage: () => { g.after(1.4, () => { g.shot('clang', { ...g.behind(12, .5), cut: 0, gain: .9, ref: 6, bus: 'machine' }); for (const q of g.doors.list) if (q.b.id.includes('garage') && !q.locked) g.doors.swing(q, !g.doors.opened(q), null, { slam: true }); }); },
      fuse: () => { g.after(1, () => { g.flick = 1.6; }); g.after(2.4, () => g.shot('step_heavy', { ...g.behind(11), gain: .8, ref: 5 })); g.after(3.3, () => g.shot('step_heavy', { ...g.behind(9), gain: .9, ref: 5 })); this.soon = 14; },
      awake: () => { g.after(1, () => g.ui.sub('…그거, 내 거야?', 3)); g.after(1, () => g.shot('whisper', { ...g.behind(2), gain: .7, ref: 2, rate: .7, length: 2.5, fadeOut: .6 })); g.after(4, () => { g.flick = .8; }); },
      behind: () => { this.ghostBehind = 1; g.after(6, () => this.do('behindYou')); },
      phone_firstaid: () => { const k = g.objects.get('fa_phone'); k.set('rang', 1); this.callMe = 'fa_phone'; g.after(2, () => this.ringNear(30)); },
      train: () => g.after(9, () => g.sound.places.runTrain?.(9, 1.4)),
      whisper: () => g.after(1, () => { this.soon = 30; }),
      hush: () => { g.sound.director.hushLeft = 9; g.after(10, () => g.shot('knock', { ...g.behind(6), cut: 2, gain: .9, ref: 5, rate: .8, bus: 'machine' })); },
      laugh: () => g.after(1.2, () => g.shot('laugh', { ...g.behind(3), gain: .45, rate: .86, ref: 3, tone: 4000 })),
    })[name]?.();
  }

  // ── 물체와 장치에서 오는 신호 ──
  on(name, a, b, quiet) {
    const g = this.g, H = {
      power: () => { g.flick = .4; for (const id of ['so_cctv']) g.objects.get(id).root.userData.lit = 1; g.light('staff', { x: 215, y: D.BUILDINGS.find(b => b.id === g.objects.get('so_breaker').building.id).y + 3.2, z: 210, color: 0xbcd8c8, power: .8, flicker: .4 }); this.monitors(); g.after(.8, () => g.say('모니터에 하나씩 불이 들어온다.')); this.randomIn = max(this.randomIn, 20); },
      cctv: () => { g.say(this.cctvSeen ? '화면 속 아이가 고개를 든다. 그 자리에 서 있는 건 나다.' : '가운데 화면은 이 방이다. 내가 서 있을 자리에 비옷 입은 아이가 서 있다. ' + (this.shaped ? '그 뒤에…' : '화면 속의 불만 깜빡인다.'), 5); this.cctvSeen = (this.cctvSeen ?? 0) + 1; g.clue('cctv'); g.after(3, () => g.shot('step_heavy', { ...g.behind(4), gain: .7, ref: 3 })); this.ghostCam = 1; },
      powered: () => { g.say('배전함에서 웅 소리가 나더니, 회전목마에 불이 들어온다.', 4); this.fair(false); g.after(1.5, () => this.spin(3, 26, true)); g.after(29, () => g.say('회전목마가 멈췄다. 정면의 음악 재생 장치에 작은 불이 남아 있다.')); this.rest(35); },
      ride: () => { const on = b; if (a === 'stage') { on ? g.light('stage', { x: 178, y: 12, z: 20, color: 0xffd9a0, power: 2.6, flicker: .3 }) : g.unlight('stage'); if (on && !quiet && !g.state.done.stage) { g.state.done.stage = 1; this.stage(); } } else { this.blink(); g.shot('groan', { x: -168, y: 30, z: 5, gain: .9, ref: 30, rate: .8, bus: 'machine', solid: false }); g.after(1.5, () => g.say('꼭대기의 불이 짧게 깜빡인다. 하나, 둘, 셋… 열둘.', 5)); } },
      answered: () => this.rest(12), unanswered: () => { if (Math.random() < .6) g.shot('knock', { ...g.behind(5), cut: 0, gain: .6, ref: 3, bus: 'machine' }); },
      locker: () => { if (a !== 'ws_l2' && a !== 'ws_l3' && Math.random() < .3) g.shot('whisper', { ...g.behind(1.6), gain: .35, ref: 1.5, length: 1.6 }); },
      stain: () => g.after(1.5, () => g.shot('step_heavy', { ...g.behind(7), gain: .6, ref: 4 })), chairs: () => g.after(1, () => { g.sound.director.hushLeft = 6; }),
      gate: () => { if (a !== 'starlight') g.after(rnd(8, 16), () => this.do('steps')); },
      peek: () => { const q = a; if (g.foe.live || !this.shaped || Math.random() > .3 || this.noPeek > g.time) return; this.noPeek = g.time + 120; const e = g.peeking, d = rnd(5, 9), x = q.x - sin(e.yaw) * d, z = q.z - cos(e.yaw) * d, gr = g.world.ground(x, z, q.y + .5); if (!gr || abs(gr.y - q.y) > .6 || !clear(g.world, e.eye, { x, y: q.y + 1.5, z })) return; this.ghost({ x, y: gr.y, z }, { still: 2.6, black: true }); this.log.push('peek'); },
    }; H[name]?.();
  }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, p = g.player.body, st = g.stalker, s = g.state; this.updateGhosts(dt); this.updateMonitors(dt); if (this.ending) return this.ending(dt); if (g.frozen || g.scares.busy) return;
    if (g.has('torch') && !g.flag('gate_shut') && p.z < 232) { g.setFlag('gate_shut'); g.locks.set('main', true); g.flick = .5; g.after(.6, () => g.shot('slam', { x: 0, y: 3, z: 260, gain: 1, ref: 14, rate: .8, solid: false, send: 1 })); g.after(2, () => g.say('정문이 저절로 닫혔다.')); }
    if (!g.foe.live && !g.reading) { // 들킬 염려가 없을 때만 물건이 움직인다
      for (const k of g.haunts) { const o = k.o, r = k.root.position, d = hypot(r.x - p.x, r.z - p.z), q = k.s; if (q.moved) continue; if (d < 9) k.near = 1; else if (k.near && d > 24) { k.set('moved', 1); k.pose(); this.log.push('moved:' + o.id); } }
    }
    if (g.foe.live) { this.randomIn = max(this.randomIn, 14); this.huntIn = max(this.huntIn, 45); return; } if (g.hidden || g.tapes.length || g.peeking || g.echo.scene || g.echo.eyes) return;
    if (this.soon !== undefined && (this.soon -= dt) <= 0) { this.soon = undefined; if (!st.hunt()) this.soon = 12; return; }
    if (g.has('key_staff') && (this.huntIn -= dt) <= 0) { this.huntIn = st.hunt() ? rnd(...PACE.hunt) : 15; }
    if (g.flag('gate_shut') && (this.randomIn -= dt) <= 0) { this.randomIn = rnd(...PACE.random); this.random(); }
  }
  random() {
    const g = this.g, inside = !!g.sound.space.building(g.eye), R = { ring: 1.2, steps: 1.6, shadow: inside ? .3 : 1.6, flicker: 1, door: 1.1, spin: g.flag('powered') ? .5 : 1, behindYou: g.state.time > 240 ? .8 : 0, radio: .9, lampOff: .8, tock: .7, knocks: inside ? 1.4 : 0, child: inside ? .4 : .8, watcher: inside ? 0 : g.state.zones?.gate || g.has('key_staff') ? 1.8 : .5 }, H = g.state.hist, list = Object.entries(R).map(([n, w]) => [n, w / (1 + (H[n] ?? 0) * .45)]).filter(([n, w]) => w && !this.recent.includes(n)); let done = false;
    for (let tries = 0; tries < 6 && !done && list.length; tries++) { let r = Math.random() * list.reduce((a, b) => a + b[1], 0), i = list.findIndex(a => (r -= a[1]) <= 0); if (i < 0) i = 0; const [[n]] = list.splice(i, 1); if (this.do(n)) { done = true; g.haunt?.rest(14); H[n] = (H[n] ?? 0) + 1; g.dirty(); this.recent = [n, ...this.recent].slice(0, 4); } }
    if (!done) this.randomIn = 12;
  }

  // ── 하나하나의 사건. 할 수 없는 상황이면 false ──
  ringNear(r = 45) { const g = this.g, p = g.player.body, k = g.phones.filter(k => (k.s.used ?? 0) < 2 && !k.ringing()).map(k => [hypot(k.root.position.x - p.x, k.root.position.z - p.z), k]).filter(a => a[0] < r && abs(a[1].y - p.y) < 6).sort((a, b) => a[0] - b[0])[0]; if (!k) return false; k[1].ring(); return true; }
  ring() { return this.ringNear(); }
  watcher() { return this.g.echo.watcher(); }
  // 발자국이 다가오다가, 바로 뒤에서 멎는다. 또는 멀어진다
  steps() { const g = this.g, dir = Math.random() < .65 ? -1 : 1, a = rnd(-.7, .7), n = Math.floor(rnd(6, 11)), kind = g.sound.space.ground(g.player.body, g.sound.at)[0]; let r = dir < 0 ? 15 : 4; for (let i = 0; i < n; i++) g.after(i * .62 + rnd(0, .06), () => { const q = g.behind(max(1.8, r), a); r += dir * rnd(1.1, 1.6); g.shot(kind, { bus: 'step', x: q.x, y: g.player.body.y, z: q.z, ref: 3, gain: .85, rate: rnd(.74, .84), send: .7 }); }); if (dir < 0 && Math.random() < .5) g.after(n * .62 + 1.6, () => g.shot('breath_fear', {}) ?? g.shot('whisper', { ...g.behind(1.2), gain: .4, ref: 1.4, length: 1.3 })); return true; }
  // 헛것도 스타페이스의 모습이다. 첫 등장 전에는 형체를 보이지 않는다 (debuts.js)
  get shaped() { return this.g.debuts?.done('star') !== false; }
  // 멀리 서 있다가 걸어가는 검은 실루엣
  shadow() {
    const g = this.g, e = g.eye; if (!this.shaped) return false; for (let i = 0; i < 24; i++) { const a = e.yaw + rnd(-.5, .5), r = rnd(26, 42), x = e.x - sin(a) * r, z = e.z - cos(a) * r, y = g.world.terrain?.surface(x, z) ?? e.y; if (y > e.y + 4 || y < e.y - 6 || D.BUILDINGS.some(b => inBuilding(b, x, z, 1)) || !g.world.ground(x, z, y + .5)) continue; const b = { x, y: y + .1, z }; if (g.world.resolve(b)) continue; if (!clear(g.world, e, { x, y: y + 1.5, z })) continue; this.ghost(b, { walk: (Math.random() < .5 ? 1 : -1) * 1.1, still: 1.6, black: true, life: 7, lit: r < 34 }); g.shot('step_heavy', { x, y, z, gain: .6, ref: 10 }); return true; } return false;
  }
  child() { const g = this.g; if (!g.has('photo_tour') && g.state.time < 300) return false; const e = g.eye; for (let i = 0; i < 20; i++) { const a = e.yaw + rnd(-.45, .45), r = rnd(13, 22), x = e.x - sin(a) * r, z = e.z - cos(a) * r, q = g.world.ground(x, z, g.player.body.y + 1.2); if (!q || abs(q.y - g.player.body.y) > 1.6) continue; const b = { x, y: q.y, z }; if (g.world.resolve(b) || !clear(g.world, e, { x, y: q.y + 1, z })) continue; this.ghost(b, { child: true, still: 2.2, life: 2.6 }); g.shot('laugh', { x, y: q.y + 1, z, gain: .35, rate: .95, ref: 5, tone: 3600 }); return true; } return false; }
  // 뒤에 서 있다가, 돌아보면 사라진다
  behindYou() { const g = this.g; if (g.foe.live || this.ghosts.length || g.scares.busy) return false; if (g.scares.free && g.scares.cool < 60) { const m = g.scares.cast('turn', 'front'); if (m && g.scares.stalk(m, 'turn')) return true; } if (!this.shaped) return g.haunt?.start('clangBehind') ?? false; for (const r of [3.2, 4.2, 2.6]) { const q = g.behind(r), gr = g.world.ground(q.x, q.z, g.player.body.y + .3); if (!gr || abs(gr.y - g.player.body.y) > .5) continue; const b = { x: q.x, y: gr.y, z: q.z }; if (g.world.resolve(b) || !clear(g.world, g.eye, { x: b.x, y: b.y + 1.6, z: b.z })) continue; this.ghost(b, { behind: true, life: 22 }); g.shot('step_heavy', { x: b.x, y: b.y, z: b.z, gain: .8, ref: 3, solid: false }); g.after(1.6, () => g.shot('whisper', { x: b.x, y: b.y + 1.8, z: b.z, gain: .5, ref: 2, rate: .66, length: 2.6, solid: false, fadeOut: .8 })); return true; } return false; }
  flicker() { const g = this.g; if (!g.torchOn) return false; g.flick = rnd(1.2, 2.4); g.shot('switch', { ...g.ear(), cut: 1, gain: .3, rate: .8, bus: 'machine' }); if (Math.random() < .4) g.after(1.2, () => this.behindYou()); return true; }
  door() { const g = this.g, p = g.player.body, list = g.doors.near(p, 26).filter(q => !q.locked && hypot(q.x - p.x, q.z - p.z) > 5); if (!list.length) return false; const q = pick(list), open = g.doors.opened(q); return g.doors.swing(q, !open, null, { slam: open && Math.random() < .6, quiet: !open }) !== false; }
  radio() { const g = this.g, p = g.player.body, k = g.radios.find(k => !k.isOn() && hypot(k.root.position.x - p.x, k.root.position.z - p.z) < 40); if (!k) return false; k.toggle(true); return true; }
  lampOff() { const g = this.g, p = g.player.body, k = g.switches.find(k => k.s.on && hypot(k.root.position.x - p.x, k.root.position.z - p.z) < 18); if (!k) return false; k.flip(0); if (Math.random() < .5) g.after(3, () => this.behindYou()); return true; }
  tock() { const g = this.g, p = g.player.body, k = g.clocks.find(k => hypot(k.root.position.x - p.x, k.root.position.z - p.z) < 14 && abs(k.y - p.y) < 4); if (!k) return false; k.tock(); return true; }
  knocks() { const g = this.g, b = g.sound.space.building(g.eye); if (!b) return false; const q = g.doors.list.filter(q => q.b === b && !g.doors.opened(q) && abs(q.y + 1.6 - g.eye.y) < 4).sort((a, c) => hypot(a.x - g.eye.x, a.z - g.eye.z) - hypot(c.x - g.eye.x, c.z - g.eye.z))[0]; if (!q) return false; for (let i = 0; i < 3; i++) g.after(i * .55, () => { g.shot('knock', { x: q.x, y: q.y + 1.3, z: q.z, cut: i % 2, gain: .85, ref: 4, solid: false, bus: 'machine' }); q.shake = .15; }); g.after(3.5, () => { if (!q.locked && Math.random() < .5) g.doors.swing(q, true, null, { quiet: true }); }); return true; }
  // 배전함과 열쇠가 부르는 자동 운전. 그 밖의 때에는 회전목마의 사건 가운데 하나를 고른다 (carouselhaunt.js)
  spin(turns = 1, sec = 11, force = false) { const g = this.g, C = g.carousel; if (!C || C.job) return false; if (!force) return C.near < 40 && C.near > 14.5 && !C.haunt.busy && C.haunt.calm() && C.haunt.start('self') !== false; C.haunt.clear(); C.drive({ sec: sec - 7, top: turns * PI * 2 / (sec - 7), up: 6, down: 7, music: .85 }); return true; }
  fair(quiet) { const g = this.g; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + .4; g.light('fair' + i, { x: cos(a) * 11, y: 8, z: sin(a) * 11, color: i % 2 ? 0xffb060 : 0xff8a70, power: 1.2, flicker: .35 }); } }
  blink() { this.blinks = 24; const g = this.g, m = g.view.mats.beacon; const go = () => { if (this.blinks-- <= 0) { g.view.flash = null; return; } g.view.flash = this.blinks % 2 ? 3 : .05; g.after(.42, go); }; go(); }
  stage() { const g = this.g; if (!this.shaped) { g.after(2.4, () => { g.objects.get('ci_lever').set('on', 0); g.unlight('stage'); g.shot('switch', { x: 178, y: 10, z: 20, cut: 2, gain: .9, ref: 10, solid: false, bus: 'machine' }); }); g.after(3.2, () => g.haunt?.start('clangBehind')); return; } this.ghost({ x: 175, y: g.world.ground(175, 22.5, 6)?.y ?? 4, z: 22.5 }, { still: 60, life: 60, face: true, wave: true, onlook: 2.2, end: () => { g.objects.get('ci_lever').set('on', 0); g.unlight('stage'); g.shot('switch', { x: 178, y: 10, z: 20, cut: 2, gain: .9, ref: 10, solid: false, bus: 'machine' }); g.after(1.5, () => g.shot('laugh', { ...g.behind(10), gain: .5, ref: 6, rate: .8 })); } }); }

  // ── 헛것: 부딪히지도 쫓아오지도 않는다 ──
  ghost(p, o) { const g = this.g, m = o.child ? g.figure.child(0xa8923c, .9, true) : g.stalker.ready ? new Standin(g.stalker, o) : g.figure.mascot({ black: o.black, wave: o.wave }); m.position.set(p.x, p.y, p.z); m.rotation.y = atan2(g.eye.x - p.x, g.eye.z - p.z); g.scene.add(m.root ?? m); m.update?.(0); this.ghosts.push({ m, o, t: 0, seen: 0, yaw: m.rotation.y }); return m; }
  updateGhosts(dt) {
    const g = this.g; for (const h of [...this.ghosts]) {
      h.t += dt; const { m, o } = h, r = m.position, d = hypot(r.x - g.eye.x, r.z - g.eye.z), look = facing(g.eye, r.x, r.z, o.behind ? .75 : .42); if (look) h.seen += dt; let gone = h.t > (o.life ?? 12);
      if (o.behind) { if (!look && d > 5.5) gone = true; if (h.seen > .16) { gone = true; g.flick = .35; g.shot('clang', { x: r.x, y: r.y + 1, z: r.z, cut: 3, gain: .5, ref: 4, solid: false, rate: .7 }); } } // 돌아본 순간 0.16초만 보인다
      if (o.onlook && h.seen > o.onlook) gone = true; if (!o.behind && !o.wave && d < 9) gone = true;
      if (o.walk && h.t > (o.still ?? 1)) { const a = atan2(g.eye.x - r.x, g.eye.z - r.z) + PI / 2; const nx = r.x + sin(a) * o.walk * dt, nz = r.z + cos(a) * o.walk * dt; r.x = nx; r.z = nz; r.y = g.world.terrain?.surface(nx, nz) ?? r.y; m.rotation.y = a + (o.walk < 0 ? PI : 0); h.ph = (h.ph ?? 0) + dt * 3.4; if (!m.root) Figures.walk(m, h.ph, .4); } m.update?.(dt);
      if (o.child && h.t > 1.6) m.position.y -= dt * .1; if (gone) { g.scene.remove(m.root ?? m); m.dispose?.(); this.ghosts.splice(this.ghosts.indexOf(h), 1); o.end?.(); }
    }
  }

  // ── CCTV: 공원 곳곳과 이 방을 비춘다. 화면 속에서만 내 뒤에 누가 서 있다 ──
  monitors() {
    const g = this.g, c = g.cctv; if (!c || this.cams) return; const V = [[[0, 7, 30], [0, 5, 0]], [[-70, 6, 128], [-72, 3, 115]], [[134, 7, -50], [134, 4, -70]], [[185, 8, -150], [180, 4, -175]], null, [[0, -3.4, -100], [0, -7, -80]]]; const mk = () => new THREE.WebGLRenderTarget(200, 150, { colorSpace: THREE.LinearSRGBColorSpace });
    this.cams = c.screens.map((m, i) => { const rt = mk(), cam = new THREE.PerspectiveCamera(70, 4 / 3, .1, 120); if (V[i]) { cam.position.set(...V[i][0]); cam.lookAt(...V[i][1]); } m.material = new THREE.ShaderMaterial({ uniforms: { t: { value: rt.texture }, k: { value: 0 }, n: { value: i } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D t;uniform float k,n;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec2 q=u;q.x+=.012*step(.97,h(vec2(floor(u.y*40.),floor(k*9.)+n)));vec3 c=texture2D(t,q).rgb;float l=sqrt(dot(c,vec3(.3,.6,.1)))*2.6;l+=(h(u*vec2(200.,150.)+k)-.5)*.16;l*=.8+.2*sin(u.y*420.);float v=1.-dot(u-.5,u-.5)*1.3;gl_FragColor=vec4(vec3(.62,.86,.74)*max(l,.02)*v*.9,1.);}' }); return { rt, cam, m, room: !V[i] }; }); this.camIn = 0; this.camAt = 0;
    this.kid = g.figure.child(0xa8923c, 1); this.back = g.stalker.ready ? new Standin(g.stalker) : g.figure.mascot({}); for (const m of [this.kid, this.back]) { m.visible = false; g.scene.add(m.root ?? m); } this.camLamp = new THREE.PointLight(0xffffff, 0, 40, 1.1); g.scene.add(this.camLamp);
  }
  updateMonitors(dt) {
    if (!this.cams || !this.g.flag('staff')) return; const g = this.g, k = g.cctv.kit.root.position, d = hypot(k.x - g.eye.x, k.z - g.eye.z); if (d > 26 || !facing(g.eye, k.x, k.z, 1.3)) return; for (const c of this.cams) c.m.material.uniforms.k.value = (g.time * 7) % 50; if ((this.camIn -= dt) > 0) return; this.camIn = g.phone ? .3 : .12; const c = this.cams[this.camAt++ % 6]; if (!c.room && this.camAt % 12 > 5) return;
    const r = g.renderer, p = g.player.body, y = g.objects.get('so_breaker').y; if (c.room) { c.cam.position.set(k.x - 3.5, y + 3, k.z + 9); c.cam.lookAt(p.x, y + 1, p.z); this.kid.position.set(p.x, y, p.z); this.kid.rotation.y = g.eye.yaw + PI; const a = g.eye.yaw; this.back.position.set(p.x + sin(a) * 1.3, y, p.z + cos(a) * 1.3); this.back.rotation.y = a + PI; this.back.update?.(.05); this.kid.visible = true; this.back.visible = d < 9 && this.shaped; }
    const undo = g.daylight('cam', c.cam.position); this.camLamp.position.copy(c.cam.position); this.camLamp.intensity = 30; c.m.visible = false; r.setRenderTarget(c.rt); r.render(g.scene, c.cam); r.setRenderTarget(null); c.m.visible = true; undo(); this.camLamp.intensity = 0; this.kid.visible = this.back.visible = false;
  }

  // ── 마지막: 지하 별빛관의 영사기 ──
  offer() { const o = this.handover; if (!o) return null; const g = this.g, b = g.stalker.body, dx = b.x - g.eye.x, dz = b.z - g.eye.z; return hypot(dx, dz) < 6 && facing(g.eye, b.x, b.z, .5) ? o : null; }
  finale() {
    const g = this.g, st = g.stalker; if (this.ending) return; if (g.foe.live) g.foe.vanish(); g.setFlag('ended'); g.state.torch = false; g.light('stars', { ...g.projector.at(1.5, 3.2, 1.5), color: 0xa9bcff, power: 1.5 }); g.stopTape(); g.jobs = []; const head = g.projector.head, stars = this.stars(), whole = TRUTHS.every(t => t.extra || g.state.truths[t.id]); let t = 0, step = 0, n = 0, given = false, wait = 0; const F = D.UNDER.floor; g.shot('switch', { ...g.projector.at(0, 1, 0), cut: 2, gain: 1, ref: 4, solid: false, bus: 'machine' }); g.sound.places.box.play({ ...g.projector.at(0, 1.5, 0), notes: 70, gain: .7, ref: 9, tone: 6500, send: 1, low: 0, beat: .5 });
    const NUM = ['하나.', '둘.', '셋.', '넷.', '다섯.', '여섯.', '일곱.', '여덟.', '아홉.', '열.', '…열하나.'], at = () => { const a = g.eye.yaw; for (const r of [13, 10, 7.5, 5.5]) for (const w of [0, .5, -.5, 1, -1, 2, -2, 3]) { const q = { x: g.eye.x - sin(a + w) * r, z: g.eye.z - cos(a + w) * r }, gr = g.world.ground(q.x, q.z, F + .4), b = { x: q.x, y: F, z: q.z }; if (gr && !g.world.resolve(b) && clear(g.world, g.eye, { x: b.x, y: F + 1.5, z: b.z })) return b; } return { x: g.eye.x - sin(a) * 5, y: F, z: g.eye.z - cos(a) * 5 }; };
    this.ending = dt => {
      t += dt; head.rotation.y += dt * .35; stars.rotation.y += dt * .035; stars.material.opacity = min(1, t / 5) * (step < 5 ? 1 : max(0, 1 - (t - wait) / 3)); g.stalker.fear = 0;
      if (step === 0 && t > 6) { step = 1; g.say('천장에 별이 켜진다. 스물아홉 해 만에.', 4); }
      if (step === 1 && t > 10) { step = 2; st.appear(at(), 'stand', { debut: true }); g.light('starman', { x: st.body.x + 1, y: F + 3.2, z: st.body.z + 1, color: 0xc8c4ff, power: 1.5 }); wait = t + 2; }
      if (step === 2 && t > wait && n < 11) { g.ui.sub(NUM[n], 1.3); g.shot('voices', { x: st.body.x, y: F + 1.9, z: st.body.z, gain: .45, rate: .56, length: 1, tone: 1200, ref: 5, offset: n * .3, solid: false }); n++; wait = t + (n === 11 ? 2.6 : 1.35); }
      if (step === 2 && n >= 11 && t > wait) { step = 3; wait = t + (whole ? 60 : 7); if (whole) { g.say('별님이가 다시 처음부터 세려고 한다. 주머니 속 입장권이 만져진다.', 6); this.handover = { kind: 'end', key: 'end', name: '별님이', acts: [['E', '입장권 건네기', () => { given = true; this.handover = null; }]] }; } else { g.ui.sub('하나가… 모자라.', 4); g.say(`그가 누구인지, 무슨 일이 있었는지 아직 다 알지 못한다.`, 6); } }
      if (step === 3 && given) { step = 4; n = 0; wait = t + 1.5; st.take = 0; g.spend('ticket'); g.sound.director.hushLeft = 12; }
      if (step === 4 && t > wait) { const L = ['나야. 열두 번째.', '…열둘.', '…다 왔네. 이제 집에 가자.']; if (n < 3) { n === 0 ? g.say(L[0], 3) : g.ui.sub(L[n], 3.5); if (n === 1) g.shot('tine', { ...g.projector.at(0, 2, 0), cut: 1, gain: .6, ref: 6, solid: false }); n++; wait = t + 3.8; } else { step = 5; wait = t; g.setFlag('true_end'); } }
      if (step === 3 && !given && !whole && t > wait) { step = 5; wait = t; g.flick = 3; g.shot('groan', { x: st.body.x, y: F + 2, z: st.body.z, from: [0, 1], gain: .9, rate: 1.2, ref: 8, solid: false }); }
      if (step === 3 && whole && !given && t > wait) { wait = t + 60; g.ui.sub('하나… 둘… 셋…', 3); }
      if (step === 5) { if (t - wait > 1.2 && !this.faded) { this.faded = 1; g.ui.black(9, true); } if (t - wait > 3.4) { step = 6; st.vanish(); g.frozen = true; g.over = true; g.scene.remove(stars); g.unlight('stars'); g.unlight('starman'); g.ui.ending(!!given); } }
      if (st.live && whole && step >= 3 && step < 5 && st.d > 3.2) { st.pace = 0; st.go(g.player.body.x, g.player.body.z, 1.3, dt); } else st.pace = 0; // 진실을 모두 알면 그가 먼저 다가온다
      if (st.live) { const w = step >= 4 && given ? 1.6 : 0; st.face(atan2(g.eye.x - st.body.x, g.eye.z - st.body.z), dt); if (w) st.take = min(1, max(0, t - wait + 2) * .7); }
    };
  }
  stars() { const n = 900, P = [], C = [], r = () => Math.random(), U = D.UNDER; for (let i = 0; i < n; i++) { const a = r() * PI * 2, q = Math.sqrt(r()) * 55; P.push(cos(a) * q, U.ceil - .12 - (r() < .25 ? r() * 2.4 : 0), sin(a) * q); const k = .4 + r() * .6; C.push(k, k * (.86 + r() * .14), k * (.7 + r() * .5)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ size: .34, map: this.g.spark.map, vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); const p = this.g.projector.root.position; m.position.set(p.x, 0, p.z); this.g.scene.add(m); return m; }
}
