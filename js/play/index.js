// 탐색 시스템의 중심. main.js가 이 클래스만 사용한다
// 상태(state) 하나에 진행을 모두 담아 저장하고, 물체(objects), 문(doors), 별님이(stalker), 다른 마스코트(cast), 사건(events), 화면(ui)을 잇는다
import { RabbitVoice } from './rabbitvoice.js';
import { Cine } from './cine.js';
import * as THREE from 'three';
import * as D from '../data/park.js';
import { ITEMS, DOCS, TRUTHS, CLUES, GOALS } from '../data/story.js';
import { Loop } from '../audio/engine.js';
import { Objects } from './objects.js';
import { Doors } from './doors.js';
import { Stalker } from './stalker.js';
import { Events } from './events.js';
import { Prowl } from './prowl.js';
import { Presence } from './presence.js';
import { Cast, FATES } from './cast.js';
import { Gallery } from './gallery.js';
import { Figures } from './figure.js';
import { PlayUI } from './ui.js';
import { clear, facing } from './sight.js';
import { Nav } from './nav.js';
import { Tosser } from './toss.js';
import { Scares } from './scare.js';
import { Greeter } from './greeter.js';
import { Debuts } from './debuts.js';
import { Opening } from './opening.js';
import { Zones } from './zones.js';
import { Echo } from './echo.js';
import { Grand } from './gate.js';
import { Plaza } from './plaza.js';
import { Castle } from './castle.js';
import { Carousel } from './carousel.js';
import { Gadgets } from './gadgets.js';
import { NOISE, FLOOR } from './senses.js';
import { comfort } from './comfort.js';
import { Mutation } from './mutate.js';
import { Rides } from './rides.js';
import { Realm } from './realm.js';
import { Swarm } from './swarm.js';
import { Evolve } from './evolve.js';
import { Plunge } from './plunge.js';
import { Waltz } from './waltz.js';
import { Lull, Shiver } from './uncanny.js';
import { Meet } from './meet.js';
import { Crush } from './crush.js';
import { Launch } from './launch.js';
import { Rail } from './rail.js';
import { Exhibit } from './exhibit.js';
import { Pincer } from './pincer.js';
import { Teacup } from './teacup.js';
import { Orgel } from './orgel.js';
import { Aloft } from './aloft.js';
import { Clock } from './clock.js';
import { Haunt } from './haunt.js';

const { hypot, sin, cos, min, max, abs, PI } = Math, clamp = (v, a, b) => max(a, min(b, v));
const SAVE = 'starlight-save', VERSION = 1;
export const RULES = {
  battery: 540,       // 손전등 배터리 하나로 버티는 시간(초)
  dim: .22,           // 다 닳았을 때 남는 밝기. 0으로 하면 완전히 꺼진다
};
// 구역 문과 열쇠. 한 번 열면 다시 잠기지 않는다
const KEYFOR = { castle: 'key_castle', train: 'key_train', factory: 'key_factory', staff: 'key_staff', starlight: 'key_star', arcade: 'key_arcade', north: 'cutter' };

export const saved = { read() { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s?.v === VERSION ? s : null; } catch { return null; } }, write(s) { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} }, clear() { try { localStorage.removeItem(SAVE); } catch {} } };
const fresh = () => ({ v: VERSION, act: 'gala', hist: {}, items: { invite: 1, phone: 1 }, got: ['invite', 'phone'], docs: [], clues: {}, truths: {}, flags: {}, obj: {}, done: {}, battery: 1, torch: false, time: 0, caught: 0, pos: null, safe: [] });

export class Game {
  // env = { scene, camera, renderer, world, view, air, player, input, sound, locks, stage, map, phone, daylight, reset }
  constructor(env, { story, state, trial = null, aim = null }) {
    Object.assign(this, env); this.aim = aim; this.story = story; this.trial = trial; this.god = false; this.mats = env.view.mats; this.THREE = THREE; this.spots = []; this.culls = []; this.haunts = []; this.hides = []; this.phones = []; this.radios = []; this.clocks = []; this.switches = []; this.lamps = new Map(); this.jobs = []; this.tapes = [];
    this.state = state ? { ...fresh(), act: 'ruin', ...structuredClone(state) } : fresh(); if (!this.state.items.phone) { this.state.items.phone = 1; this.state.got.unshift('phone'); } this.mount = this.opening = null; this.eye = { x: 0, y: 0, z: 0, yaw: 0 }; this.lookDir = new THREE.Vector3(); this.saveIn = 0; this.cullIn = 0; this.trail = []; this.target = null; this.hidden = this.peeking = null; this.torchDim = 1; this.tremble = 0; this.time = 0; this.figure = new Figures(this.mats);
    const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), gr = q.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,244,214,1)'); gr.addColorStop(.2, 'rgba(255,232,180,.5)'); gr.addColorStop(1, 'rgba(255,220,150,0)'); q.fillStyle = gr; q.fillRect(0, 0, 32, 32); this.spark = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .3 });
    this.nav = new Nav(env.world); env.locks.onChange(() => this.nav.clear()); this.ui = new PlayUI(this); this.doors = new Doors(this); this.sound.onStep = (kind, v, at) => this.step(kind, v, at);
    this.debuts = new Debuts(this); this.mut = new Mutation(this); this.evolve = new Evolve(this); this.cine = new Cine(this); this.lull = new Lull(this); this.shiver = new Shiver(this); this.prowl = new Prowl(this); this.presence = new Presence(this); if (story) { this.stalker = new Stalker(this); this.cast = new Cast(this); this.greeter = new Greeter(this); this.events = new Events(this); this.objects = new Objects(this); this.doors.load(this.state.doors); this.objects.restore(); this.events.restore(); this.zones = new Zones(this); this.grand = new Grand(this); this.grand.goals = GOALS; this.plaza = new Plaza(this); this.castle = new Castle(this); this.carousel = new Carousel(this); this.echo = new Echo(this); this.gadgets = new Gadgets(this); if (this.act === 'gala') this.opening = new Opening(this); else { env.veil.set(false); env.view.spin = 0; } } else { env.veil.set(false); env.view.spin = 0; this.gallery = new Gallery(this); this.grand = new Grand(this); this.plaza = new Plaza(this); this.castle = new Castle(this); this.carousel = new Carousel(this); } this.rides = new Rides(this); this.plunge = new Plunge(this); this.waltz = new Waltz(this); this.meet = new Meet(this); this.crush = new Crush(this); this.launch = new Launch(this); this.rail = new Rail(this); this.exhibit = new Exhibit(this); this.pincer = new Pincer(this); this.teacup = new Teacup(this); this.clock = new Clock(this); this.orgel = new Orgel(this); this.aloft = new Aloft(this); this.haunt = new Haunt(this); this.realm = new Realm(this); this.swarm = new Swarm(this); this.tosser = new Tosser(this); this.scares = new Scares(this); this.voice = new RabbitVoice(this);
    this.ui.refresh(true);
  }

  // ── 진행 상태 ──
  // 'gala' = 처음의 정상적인 공원, 'ruin' = 폐허 (opening.js)
  get act() { return this.story ? this.state.act : 'ruin'; }
  has(id) { return (this.state.items[id] ?? 0) > 0; }
  count(id) { return this.state.items[id] ?? 0; }
  knows(id) { return !!this.state.clues[id]; }
  flag(id) { return !!this.state.flags[id]; }
  setFlag(id, v = 1) { this.state.flags[id] = v; this.dirty(); this.ui.refresh(); }
  get truths() { return TRUTHS.filter(t => this.state.truths[t.id]).length; }
  get goal() { return this.swarm?.goal ?? (this.aim && !this.aim.done(this) ? this.aim : null) ?? (this.opening ? this.opening.goal : this.story ? GOALS.find(g => !g.done(this)) : null); }
  dirty() { this.changed = true; }
  clue(id) { if (!CLUES[id] || this.state.clues[id]) return; this.state.clues[id] = 1; const t = TRUTHS.find(t => !this.state.truths[t.id] && t.need.every(n => this.state.clues[n])); if (t) { this.state.truths[t.id] = 1; this.after(2.5, () => { this.shot('dread', { bus: 'dread', wide: true, solid: false, gain: .3, length: 4, fadeIn: 1, fadeOut: 2 }); this.ui.truth(t); }); } this.dirty(); this.ui.refresh(); }
  give(id) {
    const it = ITEMS[id]; this.state.items[id] = this.count(id) + 1; if (!this.state.got.includes(id)) this.state.got.push(id); if (it.snd) for (const [n, o] of it.snd) this.shot(n, { ...this.ear(), send: .2, bus: 'machine', ...o }); else this.sound.engine.shot('take', { ...this.ear(), gain: .5, send: .2, bus: 'machine' });
    if (it.kind === 'key' && !it.snd) this.sound.engine.shot('lock', { ...this.ear(), cut: 1, gain: .35, rate: 1.5, bus: 'machine' }); this.ui.got(id); if (it.clue) this.clue(it.clue);
    if (it.doc) { if (it.kind === 'tape') this.after(1.2, () => this.tape(it.doc)); else this.read(it.doc, { item: id }); } this.dirty(); this.ui.refresh(); if (it.then) this.events?.item(it.then);
  }
  spend(id) { if (!this.has(id)) return false; this.state.items[id]--; this.dirty(); this.ui.refresh(); return true; }
  read(doc, opt) { if (!this.state.docs.includes(doc)) this.state.docs.push(doc); this.clue(doc); this.dirty(); this.ui.open(doc, opt); }

  // ── 화면과 소리 도우미 ──
  say(text, s) { this.ui.say(text, s); }
  shot(name, o) { return this.sound.engine.shot(name, o); }
  loop(name, o) { return new Loop(this.sound.engine, name, o); }
  ear() { return { x: this.eye.x, y: this.eye.y - .3, z: this.eye.z, ref: 2, solid: false }; }
  emit(name, ...a) { return this.events?.on(name, ...a); }
  after(s, fn) { const j = { at: this.time + s, fn }; this.jobs.push(j); return j; }
  // 소리가 났다. r = 조용한 곳에서 들리는 거리(m), at = 난 곳. 벽, 비, 천둥, 귀가 밝은 정도는 senses.js에서 따진다
  noise(r, at = this.player.body, kind = 'thing') { const n = { r, at: { x: at.x, y: at.y, z: at.z }, kind }; this.stalker?.hear(n); this.cast?.hear(n); this.gallery?.hear(n); this.lastNoise = n; }
  // 한 걸음마다: 빠르기와 바닥에 따라 들리는 거리가 달라진다
  step(kind, v, at) { if (this.hidden || this.frozen || this.opening) return; this.noise((v > 5 ? NOISE.run : v < 2.2 ? NOISE.quiet : NOISE.walk * max(.6, v / 3.6)) * (FLOOR[kind] ?? 1), at, 'step'); if (kind === 'step_puddle' && v > 3) this.hint('puddle', '물 튀는 소리가 크다. 웅덩이는 피하는 편이 낫겠다.'); }
  // 지금 나와 있는 몬스터. 없으면 별님이
  get foe() { const L = this.prowl?.all(); if (L?.length > 1) return L.reduce((a, b) => (b.tracking ? b.d - 1e3 : b.d) < (a.tracking ? a.d - 1e3 : a.d) ? b : a); return this.cast?.active ?? this.stalker ?? this.gallery?.m; }
  warnRun(text = '달아나거나 숨어야 한다') { const k = 'warn_' + text; this.ui.warn(this.state.done[k] ? '' : text); this.state.done[k] = 1; this.events?.busy(); }
  hint(id, text) { const k = 'hint_' + id; if (this.state.done[k] || !this.story) return; this.state.done[k] = 1; this.say(text, 5); }
  behind(r, off = 0) { const a = this.eye.yaw + off; return { x: this.eye.x + sin(a) * r, y: this.eye.y - .4, z: this.eye.z + cos(a) * r }; }
  // 테이프, 전화, 라디오: 자막이 한 줄씩 나오고 그동안 움직일 수 있다
  tape(doc, { at = null, end, low = false } = {}, opt = arguments[1] ?? {}) {
    for (const t of this.tapes) t.end?.(); this.tapes = [{ lines: [...DOCS[doc].lines], at, end, low, live: opt.while, wait: .6, title: DOCS[doc].title }]; if (!this.state.docs.includes(doc)) this.state.docs.push(doc); this.clue(doc); this.dirty();
  }
  stopTape() { for (const t of this.tapes) t.end?.(); this.tapes = []; this.ui.sub(''); }
  runTapes(dt) {
    const t = this.tapes[0]; if (!t) return; if (t.live && !t.live()) return this.stopTape(); if (t.at && hypot(t.at.x - this.eye.x, t.at.z - this.eye.z) > (t.low ? 14 : 6)) return this.stopTape(); if ((t.wait -= dt) > 0) return; const line = t.lines.shift(); if (line === undefined) return this.stopTape();
    const o = t.at ? { ...t.at, ref: 1.6, solid: false, send: .3 } : this.ear(), voice = !line.startsWith('('); this.ui.sub(line); t.wait = 2 + line.length * .085; const child = /아이/.test(line), far = /두드리|닫히/.test(line), n = far ? 'knock' : voice ? (child ? 'laugh' : 'voices') : null;
    if (n === 'knock') this.shot('knock', { ...o, cut: 2, gain: .4, rate: .7, tone: 1600 }); else if (n) this.shot(n, { ...o, bus: 'machine', gain: child ? .1 : .16, rate: child ? .8 : /여자|은정/.test(line) ? .82 : .56, length: t.wait - .8, tone: 1700, fadeIn: .15, fadeOut: .4, offset: Math.random() * 2, wow: .01 });
    this.shot('radio', { ...o, bus: 'machine', gain: .035, length: t.wait, tone: 3200, fadeIn: .1, fadeOut: .2 }); if (/별님이|약속|어디 있어/.test(line) && !t.low) this.noise(9);
  }
  glint() { const s = new THREE.Sprite(this.spark); s.scale.setScalar(.28); return s; }
  light(id, o) { this.unlight(id); const e = { flicker: 0, phase: this.lamps.size * 1.7, power: 1, ...o }; this.lamps.set(id, e); this.air.sources.push(e); return e; }
  unlight(id) { const e = this.lamps.get(id); if (!e) return; this.lamps.delete(id); const i = this.air.sources.indexOf(e); if (i >= 0) this.air.sources.splice(i, 1); this.air.sortIn = 0; }
  cull(root, x, y, z, range, when) { this.culls.push({ root, x, y, z, range, when }); }
  seen(x, y, z, half = .95) { return facing(this.eye, x, z, half) && clear(this.world, this.eye, { x, y, z }, { skip: c => c.id === 'play' }); }
  outOfView(x, y, z) { return !facing(this.eye, x, z, 1.05) || !clear(this.world, this.eye, { x, y, z }, { skip: c => c.id === 'play', end: .99 }); }

  // ── 무엇을 보고 있는지 ──
  pick() {
    if (this.mount) return this.mount.pick?.() ?? null; const gala = this.act === 'gala';
    if (this.hidden) return { kind: 'hide', name: '', acts: [['E', '나오기', () => this.unhide()]] }; if (this.peeking) return { kind: 'peek', name: '', acts: [['Q', '그만 보기', () => this.unpeek()]] };
    const e = this.eye, d = this.lookDir, fat = this.phone ? 1.5 : 1; let best = null, bs = 1e9; const v = new THREE.Vector3();
    for (const s of this.spots) {
      if ((gala ? !s.gala : s.gala === 1) || abs(s.pos.x - e.x) > (s.wide ?? 5) || abs(s.pos.z - e.z) > (s.wide ?? 5) || abs(s.pos.y - e.y) > (s.wide ?? 3) || (s.on && !s.on())) continue; if (s.follow) { v.set(...(s.shift ?? (s.follow === s.kit.root ? s.local : [0, .04, 0]))); s.follow.localToWorld(v); s.pos = { x: v.x, y: v.y, z: v.z }; }
      const dx = s.pos.x - e.x, dy = s.pos.y - e.y, dz = s.pos.z - e.z, L = hypot(dx, dy, dz); if (L - s.r > s.reach || L < .05) continue; const t = dx * d.x + dy * d.y + dz * d.z; if (t < 0) continue; const miss = hypot(dx - d.x * t, dy - d.y * t, dz - d.z * t), r = s.r * fat + .05 + (s.big?.() ? .3 : 0); if (miss > r) continue; const score = miss / r + L * .25 + (s.r > .6 ? .5 : 0);
      if (score < bs && this.touchable(s, L)) { bs = score; best = s; }
    }
    if (this.events?.offer) { const o = this.events.offer(); if (o) return o; }
    let door = null, dd = 1e9; for (const q of this.doors.list) { if (abs(q.x - e.x) > 6 || abs(q.z - e.z) > 6) continue; const t = this.doors.aim(q, e, d); if (t !== null && t < dd) { dd = t; door = q; } }
    if (best && (!door || hypot(best.pos.x - e.x, best.pos.z - e.z) - best.r < dd + .1)) return { kind: 'spot', key: best, name: best.name, acts: [['E', best.verb, best.act], ...(best.more?.() ?? [])] };
    if (door) return { kind: 'door', key: door, name: door.locked ? '잠긴 문' : '', acts: gala && door.room ? door.locked ? [['E', '열기', () => { this.doors.rattle(door, .25); this.say(door.rule?.gala ?? '“이쪽은 손님께 보여 드리지 않는 곳입니다.”', 3.5); }]] : this.doors.choices(door) : gala && door.b.id !== 'gate_office_e' && !door.b.gala ? [['E', '열기', () => { this.doors.rattle(door, .25); this.say('“영업 준비 중입니다. 저녁 퍼레이드가 끝나면 열어 드려요.”', 3.5); }]] : this.doors.choices(door) };
    const gate = this.locks.nearest(this.player.body); if (gate) { const c = this.gateActs(gate); if (c) return { kind: 'gate', key: gate, ...c }; } return null;
  }
  // 손이 닿는지: 벽에 붙은 것은 벽 앞쪽 한 뼘 자리까지, 나머지는 물건 바로 앞까지 막힌 것이 없어야 한다
  touchable(s, L) { const wall = s.kit.o.h !== undefined, to = wall ? s.kit.at(s.local[0], s.local[1], s.local[2] + .3) : s.pos; return clear(this.world, this.eye, to, { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .1, end: wall ? .985 : max(.6, 1 - .3 / L) }); }
  gateActs(gate) {
    const id = gate.lock, locked = this.locks.isLocked(id), name = D.LOCKS[id].name; if (!this.story) return this.locks.isSealed(id) ? { name: '닫힌 출입구', acts: [] } : { name, acts: [['E', locked ? '문 열기' : '문 잠그기', () => this.locks.set(id, !locked)]] };
    if (!locked) return null; const near = this.gateNear(gate); if (!near) return null; if (this.act === 'gala') return { name: `닫힌 구역 (${name})`, acts: [['E', '살펴보기', () => this.say('“이쪽은 퍼레이드가 끝난 뒤에 엽니다.” 문 안쪽에서 웃음소리가 들린다.', 4)]] }; const key = KEYFOR[id]; if (this.locks.isSealed(id)) return { name: '용접으로 막힌 출입구', acts: [['E', '조사하기', () => this.say('바깥에서 용접해 막았다. 이쪽으로는 나갈 수 없다.')]] };
    if (id === 'main') return { name: '정문', acts: [['E', '열기', () => { this.rattleGate(gate); this.say('저절로 잠긴 문이다. 안쪽에는 열쇠 구멍조차 없다.'); }]] };
    const ok = this.has(key); return { name: `잠긴 문 (${name})`, acts: [['E', ok ? (id === 'north' ? '사슬 끊기' : '열쇠로 열기') : '열기', () => { if (!ok) { this.rattleGate(gate); return this.say(id === 'north' ? '쇠사슬이 여러 겹 감겨 있다. 끊을 만한 도구가 필요하다.' : `잠겨 있다. ${ITEMS[key].name}가 필요하다.`.replace(/([가-힣])가 필요/, (m, c) => (c.charCodeAt(0) - 44032) % 28 ? `${c}이 필요` : m)); } this.shot(id === 'north' ? 'rattle' : 'lock', { x: gate.x, y: gate.y + 1.2, z: gate.z, cut: id === 'north' ? 2 : 1, gain: .8, ref: 3, solid: false, bus: 'machine' }); this.after(.7, () => { this.locks.unlock(id); if (id === 'castle') this.locks.unlock('castle_side'); this.noise(18); this.dirty(); this.ui.refresh(); this.emit('gate', id); }); }]] };
  }
  gateNear(g) { const p = this.player.body, d = g.axis === 'x' ? [0, g.z - p.z] : [g.x - p.x, 0]; return hypot(...d) < 3.4; }
  rattleGate(g) { this.shot('rattle', { x: g.x, y: g.y + 1.2, z: g.z, from: [0, 1], gain: .5, ref: 3, solid: false, bus: 'machine' }); this.noise(9); }
  press(key) { if (this.paused || this.frozen || this.cine.locked) return; const a = this.target?.acts.find(a => a[0] === key); if (a) { const s = this.target; a[2](); this.lookIn = 0; if (s.kind === 'spot' && !this.hidden && !this.frozen && !/획득|숨기|읽기/.test(a[1])) this.haunt.inspect(s.key.kit); } }

  // ── 숨기와 문틈 보기 ──
  hide(kit) {
    const st = this.foe, spot = kit.at(0, 0, kit.front), saw = !!st?.watching(14); this.shot(kit.metal ? 'squeak' : 'door_open', { ...kit.at(0, 1, .3), from: kit.metal ? [3, 8, 9] : [0, 1], gain: .3, rate: 1.15, ref: 2, solid: false, bus: 'machine' }); kit.swing(1); this.frozen = true; this.ui.black(.35);
    this.after(.4, () => { this.frozen = false; Object.assign(this.player.body, { x: spot.x, z: spot.z }); this.player.vx = this.player.vz = 0; this.hidden = { kit, t: 0, saw, yaw: kit.root.rotation.y + PI, torch: this.state.torch }; this.player.yaw = this.hidden.yaw; this.player.pitch = -.05; this.state.torch = false; this.light('hide', { ...kit.at(.5, 2.3, 2.6), color: 0x8fa4c4, power: .5 }); kit.root.userData.off = true; kit.root.visible = false; kit.swing(0, true); this.shot('door_shut', { ...kit.at(0, 1, .3), cut: 3, gain: .25, rate: 1.3, ref: 2, solid: false, bus: 'machine' }); this.ui.veil(kit.o.type === 'toilet' ? 'louver slim' : 'louver'); this.ui.refresh(); if (!this.state.done.hideTip) { this.state.done.hideTip = 1; this.say('숨을 죽이면 못 보고 지나갈지도 모른다. 들어오는 걸 들켰다면 소용없다.', 5); } });
  }
  unhide(force) { const h = this.hidden; if (!h || (!force && h.t < .5)) return; this.hidden = null; this.unlight('hide'); const k = h.kit, s = k.at(0, 0, k.front); this.player.teleport({ x: s.x, y: this.player.body.y, z: s.z, yaw: this.player.yaw }); k.root.userData.off = false; k.root.visible = true; k.swing(1, true); k.swing(0); this.state.torch = h.torch; this.ui.veil(''); this.shot('door_shut', { ...k.at(0, 1, .3), cut: 3, gain: .3, rate: 1.1, ref: 2, solid: false, bus: 'machine' }); this.noise(5); this.ui.refresh(); }
  peek(q) {
    const p = this.player.body, [, v] = this.doors.local(q, p), side = v > 0 ? 1 : -1, was = q.goal; if (!q.locked && q.goal < .06) { q.dir = side > 0 ? -1 : 1; q.goal = .1; q.speed = .35; this.shot('door_open', { x: q.x, y: q.y + 1, z: q.z, from: q.steel ? [2] : [0], gain: .16, rate: .7, ref: 2, solid: false, bus: 'machine' }); }
    const u = q.locked ? 0 : q.leaves.length > 1 ? 0 : q.w / 2 - .12, c = cos(q.rot), n = sin(q.rot), far = -side * (q.locked ? .12 : .1 * 1.5 * (q.w / q.leaves.length) + .12), at = (a, b) => ({ x: q.x + a * c + b * n, z: q.z - a * n + b * c }), e = at(u, far); this.peeking = { q, was, t: 0, eye: { ...e, y: q.y + 1.52 }, yaw: q.rot + (side > 0 ? 0 : PI) }; this.peeking.back = this.player.yaw; this.player.yaw = this.peeking.yaw; this.player.pitch = 0; this.player.vx = this.player.vz = 0; this.ui.veil(q.locked ? 'keyhole' : 'slit'); this.emit('peek', q);
  }
  unpeek() { const p = this.peeking; if (!p) return; this.peeking = null; if (!p.q.locked) { p.q.goal = p.was > .06 ? p.was : 0; p.q.speed = .5; } this.ui.veil(''); }
  // 숨거나 엿볼 때는 플레이어 대신 여기서 시점을 움직인다. true를 돌려주면 걷지 않는다
  control(dt, input) {
    if (this.mount) { this.mount.control(input.read()); return true; } if (this.frozen) { input.read(); return true; } if (this.cine.locked) { input.read(); this.player.vx = this.player.vz = 0; return true; } if (this.plunge?.control(input, dt) || this.waltz?.control(input, dt) || this.meet?.control(input, dt) || this.crush?.control(input, dt) || this.launch?.control(input, dt) || this.rail?.control(input, dt) || this.exhibit?.control(input, dt) || this.pincer?.control(input, dt) || this.teacup?.control(input, dt) || this.orgel?.control(input, dt) || this.aloft?.control(input, dt) || this.clock.control(input, dt)) return true; if (this.scares.hold && !this.hidden && !this.peeking) { const i = input.read(), p = this.player; p.yaw -= i.look.x * .5; p.pitch = clamp(p.pitch - i.look.y * .5, -1.45, 1.45); p.vx = p.vz = 0; return true; } const h = this.hidden ?? this.peeking; if (!h) return false; const i = input.read(), p = this.player, w = this.hidden ? .75 : .62; h.t += dt; let a = p.yaw - i.look.x - h.yaw; a = Math.atan2(sin(a), cos(a)); p.yaw = h.yaw + clamp(a, -w, w); p.pitch = clamp(p.pitch - i.look.y, -.45, .4);
    if (h.t > .6 && hypot(i.x, i.z) > .5) this.hidden ? this.unhide() : this.unpeek(); return true;
  }
  moveCamera(cam, dt) {
    if (this.hidden) { const k = this.hidden.kit.at(0, 1.5, .28); cam.position.set(k.x, k.y + sin(this.time * 1.7) * .006, k.z); cam.rotation.set(this.player.pitch, this.player.yaw, 0, 'YXZ'); } else if (this.peeking) { const e = this.peeking.eye; cam.position.set(e.x, e.y, e.z); }
    if (this.mount) this.mount.camera(cam); if (this.grab) this.grab(cam); this.cine.camera(cam, dt); this.evolve.camera(cam, dt); this.scares.camera(cam, dt); this.evolve.lens(cam, dt); this.cine.lens(cam); const s = this.tremble + min(1.6, this.quake ?? 0) * 3 * comfort.shake; this.quake = (this.quake ?? 0) * .9; if (s > .01) { cam.rotation.z += sin(this.time * 31) * .004 * s; cam.rotation.x += sin(this.time * 27 + 1) * .004 * s; }
  }

  // ── 매 프레임 ──
  get paused() { return this.ui.blocking; }
  get reading() { return this.ui.blocking; }
  update(dt, cam) { this.beat(dt, cam); if (!this.paused) this.cine.scan(); }
  beat(dt, cam) {
    const p = this.player, b = p.body; if (this.slow > 0) { this.slow -= dt; const k = max(0, 1 - 9 * min(1, this.slow) * dt); if (b.grounded !== false) { p.vx *= k; p.vz *= k; } } Object.assign(this.eye, { x: cam.position.x, y: cam.position.y, z: cam.position.z, yaw: p.yaw }); cam.getWorldDirection(this.lookDir); if (this.cine.locked && this.cine.eyeAt) { Object.assign(this.eye, this.cine.eyeAt); const c = cos(p.pitch); Object.assign(this.lookDir, { x: -sin(p.yaw) * c, y: sin(p.pitch), z: -cos(p.yaw) * c }); } this.ui.update(dt); this.voice.tick(dt); if (this.paused) return; this.time += dt; this.state.time += dt; this.doors.update(dt);
    for (const j of [...this.jobs]) if (j.at <= this.time) { this.jobs.splice(this.jobs.indexOf(j), 1); j.fn(); }
    if ((this.cullIn -= dt) <= 0) { this.cullIn = .25; const k = this.view.reach, gala = this.act === 'gala'; for (const c of this.culls) c.root.visible = !c.root.userData.off && !(gala && c.quiet) && hypot(c.x - this.eye.x, c.y - this.eye.y, c.z - this.eye.z) < c.range * k && (!c.when || c.when()); }
    if (!this.frozen && (this.lookIn = (this.lookIn ?? 0) - dt) <= 0) { this.lookIn = .08; this.target = this.pick(); this.ui.prompt(this.target); } if (this.frozen) this.ui.prompt(this.target = null); if (!this.story) { this.nav.update(); this.tosser.update(dt); this.gallery.update(dt); this.prowl.update(dt); this.presence.update(dt); this.grand.update(dt); this.plaza.update(dt); this.castle.update(dt); this.carousel.update(dt); this.rides.update(dt); this.plunge.update(dt, cam); this.waltz.update(dt); this.lull.update(dt); this.shiver.update(dt); this.meet.update(dt); this.crush.update(dt); this.launch.update(dt); this.rail.update(dt, cam); this.exhibit.update(dt); this.pincer.update(dt, cam); this.teacup.update(dt); this.clock.update(dt, cam); this.orgel.update(dt); this.aloft.update(dt); this.realm.update(dt); this.swarm.update(dt); this.evolve.update(dt); this.haunt.update(dt); this.scares.update(dt); return; }
    this.spark.opacity = .22 + .16 * sin(this.time * 2.6); this.objects.update(dt, b); this.runTapes(dt);
    const last = this.trail[this.trail.length - 1]; if (!this.hidden && b.grounded !== false && (!last || hypot(last.x - b.x, last.z - b.z) > 1.2 || abs(last.y - b.y) > 1.5)) { this.trail.push({ x: b.x, y: b.y, z: b.z, t: this.time }); if (this.trail.length > 420) this.trail.splice(0, 40); }
    this.greeter.update(dt); this.zones.update(dt); this.grand.update(dt); this.plaza.update(dt); this.castle.update(dt); this.carousel.update(dt); this.rides.update(dt); this.plunge.update(dt, cam); this.waltz.update(dt); this.lull.update(dt); this.shiver.update(dt); this.meet.update(dt); this.crush.update(dt); this.launch.update(dt); this.rail.update(dt, cam); this.exhibit.update(dt); this.pincer.update(dt, cam); this.teacup.update(dt); this.clock.update(dt, cam); this.orgel.update(dt); this.aloft.update(dt); this.gadgets.update(dt); if (this.opening || this.mount) { this.nav.update(); (this.mount ?? this.opening).update(dt); this.battery(dt); this.scares.update(dt); this.sound.fear = this.tremble = 0; if ((this.saveIn += dt) > (this.changed ? 1.5 : 20)) this.save(); return; }
    this.echo.update(dt); this.battery(dt); this.nav.update(); this.tosser.update(dt); this.events.update(dt); this.stalker.update(dt); this.cast.update(dt); this.realm.update(dt); this.swarm.update(dt); this.prowl.update(dt); this.presence.update(dt); this.evolve.update(dt); this.haunt.update(dt); this.scares.update(dt); const fear = max(0, ...this.prowl.all().map(m => m.fear)); this.tremble += ((this.hidden || fear > .5 ? fear : 0) - this.tremble) * min(1, dt * 2); this.sound.fear = max(fear, this.hidden ? .35 : 0);
    if (b.y < -4 && !this.flag('below')) this.setFlag('below');
    if ((this.saveIn += dt) > (this.changed ? 1.5 : 20)) this.save();
  }
  battery(dt) {
    const s = this.state; if (!this.has('torch')) { s.torch = false; this.torchDim = .3; return; } if (s.torch) s.battery = max(0, s.battery - dt / RULES.battery);
    if (s.battery <= .02 && s.torch) { if (this.has('battery')) { this.spend('battery'); s.battery = 1; this.shot('switch', { ...this.ear(), cut: 1, gain: .4, bus: 'machine' }); this.say(`배터리를 갈아 끼웠다. ${this.count('battery') ? `${this.count('battery')}개 남았다.` : '이제 남은 것이 없다.'}`); } else if (!s.done.dead) { s.done.dead = 1; this.say('손전등이 다 되어 간다. 배터리를 찾아야 한다.', 4); } } if (s.battery > .2) s.done.dead = 0;
    let k = s.battery > .12 ? 1 : s.battery > .02 ? .55 + .25 * sin(this.time * 9) : RULES.dim * (sin(this.time * 13) > -.7 ? 1 : .2); if (this.flick > 0) { this.flick -= dt; k *= Math.random() < .5 ? .04 : .8; } // 그가 가까이 있으면 손전등이 힘을 잃는다
    let d = this.stalker.live ? this.stalker.d : 99; for (const h of this.events.ghosts) if (!h.o.child) d = min(d, hypot(h.m.position.x - this.eye.x, h.m.position.z - this.eye.z)); if (d < 13) k *= (.22 + .78 * (d / 13) ** 1.3) * (sin(this.time * 23) * sin(this.time * 7.3) > .72 ? .5 : 1);
    if (this.echo.scene?.step === 3) k *= .16; this.torchDim = k * this.scares.power * this.presence.torch * this.haunt.torch * (this.shade ?? 1); this.ui.charge(s.battery);
  }
  get torchOn() { return this.story ? this.has('torch') ? this.state.torch : this.act === 'ruin' : !!this.lampOn; }
  toggleTorch() { if (!this.has('torch') || this.hidden) return; this.state.torch = !this.state.torch; this.shot('switch', { ...this.ear(), cut: 1, gain: .35, rate: 1.4, bus: 'machine' }); this.dirty(); this.ui.refresh(); }

  // ── 저장 ──
  snapshot() {
    this.realm?.record();
    const b = this.player.body, s = this.state; if (!this.foe?.live && !this.hidden && !this.frozen && !this.mount && b.grounded !== false) { s.pos = { x: b.x, y: b.y, z: b.z, yaw: this.player.yaw }; const l = s.safe[s.safe.length - 1]; if (!l || hypot(l.x - b.x, l.z - b.z) > 20) { s.safe.push({ ...s.pos }); if (s.safe.length > 6) s.safe.shift(); } }
    s.doors = this.act === 'gala' ? undefined : this.doors.save(); s.locks = { ...this.locks.state }; if (this.hidden) return { ...s, torch: this.hidden.torch }; return s;
  }
  save() { if (!this.story || this.trial !== null || this.over || this.mount) return; this.saveIn = 0; this.changed = false; saved.write(this.snapshot()); }

  // 잡혔을 때: 어두워지고, 조금 전에 지나온 곳에서 깨어난다. 물건은 잃지 않고 배터리만 준다. 글은 cast.js의 FATES
  caught(f = this.foe) {
    if (this.cine.locked) return; if (this.god) return this.spared(f); if (this.frozen || this.evolve.on) return; this.plunge.dropped(); this.waltz.dropped(); this.meet.dropped(); this.crush.dropped(); this.launch.dropped(); this.rail.dropped(); this.exhibit.dropped(); this.pincer.dropped(); this.teacup.dropped(); this.clock.dropped(); this.orgel.dropped(); this.aloft.dropped(); if (!this.story) return this.gallery.caught(f); const F = FATES[f.id]; this.frozen = true; this.state.caught++; const n = this.state.cast.fates ??= {}; n[f.id] = (n[f.id] ?? 0) + 1; this.stopTape(); if (this.peeking) this.unpeek(); if (this.hidden) { this.unlight('hide'); this.hidden.kit.root.userData.off = false; this.hidden = null; this.ui.veil(''); } f.hunted = 0; f.grabs(); this.scares.play(f, { kill: true, dir: Math.atan2(-f.dir[0], -f.dir[1]) }); const scene = f.actor?.spec.scene, K = scene ? scene.lead.kill + .3 + scene.len : 1.9, o = K - 1.9;
    if (F.veil) this.after(K - .35, () => this.ui.veil(F.veil)); this.after(K, () => { this.ui.black(5, true); }); for (const [t, line] of F.lines) this.after(t + .3 + o, () => this.ui.fate(line)); this.after(6.5 + o, () => {
      this.scares.end(); this.scares.rest(90); f.vanish(); this.swarm.fell(); this.ui.veil(''); const p = this.player.body, back = [...this.state.safe].reverse().find(q => hypot(q.x - p.x, q.z - p.z) > 25) ?? this.state.safe[0] ?? D.START; this.player.teleport(back); this.player.pitch = 0; this.trail = []; this.state.battery *= .6; this.state.torch = true; this.ui.fate(''); this.frozen = false; this.events.rest(60); this.cast.rest(80); this.say(n[f.id] === 1 ? F.first : F.again, 6); this.dirty(); this.ui.refresh();
    });
  }
  // 무적 모드(chapters.js): 붙잡히지 않는다. 몬스터는 한 걸음 앞에서 멈춰 서 있다가, 이야기에서는 물러간다. 그래야 추격으로 끝나는 사건도 이어진다
  spared(f) {
    const t = this.time; if (t - (f.sparedAt ?? -9) > 2) f.sparedFrom = t; f.sparedAt = t; if (t > (this.sparedSay ?? -1)) { this.sparedSay = t + 12; this.say('무적 모드라서 붙잡히지 않았습니다.', 3); }
    if (this.hidden?.saw) { this.hidden.saw = false; f.lose(); return; } if (this.story && !this.swarm.active && t - f.sparedFrom > 5 && f.mode === 'chase') { f.sparedAt = -9; f.enter('leave'); }
  }
  // 배치도에 표시할, 아직 살펴보지 않은 곳
  leads(under) { if (this.act === 'gala') return []; const w = this.has('map_w'), e = this.has('map_e'); const s = this.has('guide_map'); return this.objects.leads().filter(o => o.under === under && (o.z > 196 && abs(o.x) < 62 && s || (o.x < 0 ? w : e))); }
  finale() { if (this.swarm.begin()) return; this.events.finale(); }
  // 모자란 결말 뒤: 영사기를 켜기 전으로 돌아가 남은 단서를 찾을 수 있다
  resume() { this.state.flags.ended = 0; this.events.ending = null; this.events.faded = 0; this.events.handover = null; this.over = this.frozen = false; this.trail = []; this.player.teleport({ x: 0, y: D.UNDER.floor + .1, z: -140, yaw: 0 }); this.events.rest(60); this.say('아직 이어지지 않은 기록이 있다. 가방의 사건 기록을 확인하자.', 6); this.dirty(); this.ui.refresh(true); this.save(); }
  finish() { if (this.trial === null) saved.clear(); }
  begin() { this.ui.begin(); if (this.opening) return this.opening.begin(); if (this.story && !this.state.done.intro) { this.state.done.intro = 1; this.events.rest(40); this.after(1.2, () => this.read('letter')); } }
}
