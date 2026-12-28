// 뭉치와 인형 압착기: 후반의 보스 사건. 준비 미션으로 압착기를 되살리고, 고기로 뭉치를 불러들여 먹는 동안 바깥 제어판으로 특수 작동을 건다. 유압기는 뭉치를 이기지 못하고 부서지고, 뭉치는 4차까지 변이해 플레이어를 쫓는다
//   발견 → 준비 → 조건 충족 → 작동 가능 → 유인 → 접근 → 구역 진입 → 제어판 접근 → 작동 → 압착기 → 변이 → 4차 → 추격 → 완료. 단추 하나로 모습이 바뀌지 않는다
//   앞으로는 바로 다음 상태로만 넘어간다. 뭉치가 떠나면 정해 둔 상태로만 되돌아간다. 뭉치의 자리를 옮겨 놓는 곳은 없다: 냄새를 맡고 제 발로 길을 찾아온다
//   압착기의 판은 정해진 시간표가 아니라 뭉치의 실제 머리 높이를 따라 멈춘다(plateAt). 판이 닿은 만큼 몸이 버티고(wreck.brace), 몸이 밀어 올리면 판도 밀려 올라간다. 끝내 뭉치가 몸을 일으키며 호스가 터지고 기둥이 꺾이고 판이 갈라진다. 몸이 눌려 망가지는 모습은 없다
// 준비 단계와 유인 방법의 자료는 data/press.js, 물건은 crushkit.js, 판은 rides.js의 Press, 변이 몸짓은 monsters/morphosis.js의 bear_press, 겉모습은 monsters/wreck.js의 EX.bear, 추격의 발놀림은 hunters.js의 Bear.fury
// 저장은 g.state.crush: i 상태, got 거쳐 간 상태, prep 끝낸 준비 단계, look 새 외형, ai 새 움직임, bout 붙잡힌 횟수, meat 판 아래에 고기가 있는지, ate 먹힌 시간, broke 유압기가 부서졌는지
import { Affair, IDLE, clampTo as clamp, pick, rnd, wrap } from './affair.js';
import { comfort } from './comfort.js';
import { Arms, Meat, cart, crates, freezer, gauge, lockbox, panel, power, rail } from './crushkit.js';
import { CRUSH, FREEZER, LURES, PREP } from '../data/press.js';
import { ITEMS } from '../data/story.js';
import { ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, PI } = Math, TAU = PI * 2, one = (u, at, w) => ease(clamp((u - at) / w, 0, 1));
export const STATES = ['UNKNOWN', 'FOUND', 'PREPARING', 'CONDITIONS_MET', 'ARMED', 'LURING', 'APPROACHING', 'IN_ZONE', 'PLAYER_AT_PANEL', 'PANEL_OPERATED', 'SPECIAL_EVENT', 'TRANSFORMING', 'STAGE_4', 'CHASE', 'EVENT_COMPLETE'];
const [UNKNOWN, FOUND, PREPARE, READY, ARMED, LURING, COMING, INSIDE, PANEL, OPERATED, PRESSING, MORPH, MUTATED, CHASE, DONE] = STATES.map((_, i) => i);
const BACK = { [LURING]: [ARMED], [COMING]: [LURING, ARMED], [INSIDE]: [ARMED], [PANEL]: [ARMED], [OPERATED]: [ARMED], [PRESSING]: [ARMED], [CHASE]: [MUTATED] };
export const STEPS = [['prep', '준비', FOUND], ['lure', '고기 놓기', LURING], ['zone', '고기 먹기', COMING], ['panel', '제어판', INSIDE], ['press', '압착기', OPERATED], ['break', '파손', PRESSING], ['morph', '변이', MORPH], ['chase', '추격', CHASE]];
const O = { x: 190, y: 2.14, z: -175 }, REST = 3.35, KNOWS = new Set(['alert', 'probe', 'search', 'idle', 'patrol', 'back', 'defend']), inside = p => p.x > 146 && p.x < 225 && p.z > -199.5 && p.z < -151 && p.y < 14;
// 특수 작동의 시간표(초). 판이 내려오고, 톱니가 세 칸 물리고, 뭉치가 한 번 밀어 올린다. 압력이 한계에 닿으면(stall) 뭉치가 몸을 일으키고(rise), 호스가 하나씩 터지고(burst), 기둥이 꺾인다(snap)
export const PRESS = { hook: .1, fall: [.5, 1.7], notch: [1.75, 2.75, 4.5], push: [3.3, 4.4], stall: 5.4, rise: [5.9, 1.9], burst: [6.6, 7.2], snap: 7.8, end: 10.2 };
// 그 시각에 몸이 얼마나 웅크려 버티는지 (0~1). 0보다 작으면 등을 곧추세워 밀어 올리는 중이다
export const braceAt = t => (.34 * one(t, PRESS.notch[0], .22) + .3 * one(t, PRESS.notch[1], .22) - .26 * bump(t, PRESS.push[0], PRESS.push[1]) + .36 * one(t, PRESS.notch[2], .2)) * (1 - one(t, ...PRESS.rise)) - .08 * bump(t, 6.5, 6.9) - .24 * one(t, 7.45, .4) * (1 - one(t, 8.1, .9));
const bump = (t, a, b) => t < a || t > b ? 0 : sin((t - a) / (b - a) * PI);

export class Crush extends Affair {
  constructor(g) { super(g, { key: 'crush', who: 'bear', states: STATES, back: BACK, steps: STEPS, label: '뭉치 압착기' }); this.s.prep ??= {}; this.H = 3; this.lured = null; this.glow = 1; this.dim = g.air.dimmer(e => inside(e) && e.y > 2.5); this.sus = 0; this.fan = 0; this.build(); this.bar(); this.resume(); }
  get press() { return this.g.rides.by.press; }
  get busy() { return this.i >= COMING && this.i < DONE; } get on() { return this.i >= LURING && this.i < DONE; }
  // 이야기에서는 회전목마의 일이 끝난 뒤, 별빛성 열쇠를 찾으러 다시 공장에 왔을 때 시작한다
  get live() { const g = this.g; return !g.story || !g.waltz || g.debuts?.done('bear') !== false && (g.has('key_star') || !!g.state.got?.includes('key_star')); }
  // 벽의 열쇠함이 열리는지 (objects.js의 keyboard)
  get open() { const g = this.g; return this.over || g.flag('plaza') || g.flag('below'); }
  // 이 사건이 끝나기 전에는 다른 놀이기구로 뭉치가 4차까지 가지 않는다 (mutate.js)
  get keeps() { return !!this.g.story && !this.open; }
  resume() {
    const g = this.g, i = this.s.i; if (!g.story) return; if (this.fresh && (g.flag('plaza') || g.flag('below') || (g.has('key_castle') && (g.has('key_star') || g.state.got?.includes('key_star'))))) { this.i = DONE; this.keep(); return; }
    if (this.s.look) this.s.broke = 1; if (!i || i === DONE || i <= ARMED) { this.i = i; return; } this.i = ARMED; if (i >= MORPH || this.s.broke || g.mut.rec('bear').evo?.scene === 'crush') { this.i = MUTATED; this.again = 1; } else if (this.s.meat === undefined) this.s.meat = 1; // 유인하던 중이었으면 고기는 그대로 있고, 뭉치는 다시 걸어서 온다
  }

  // ── 물건 ──
  build() {
    const g = this.g, me = this, C = g.carousel, y = (x, z) => g.world.ground(x, z, 3.4)?.y ?? O.y, K = (id, x, z, yaw = 0) => C.kit('cr_' + id, x, y(x, z), z, yaw, { range: 60 }), MAKE = { gauge, cart, power, lock: lockbox, panel }; this.kits = {}; this.dev = {};
    for (const p of PREP) if (p.at && !this.kits[p.kit]) { const k = this.kits[p.kit] = K(p.kit, ...p.at, p.yaw); this.dev[p.kit] = MAKE[p.kit](k); } rail(K('rail', 190, -168.4)); [[202.4, -170.5, .2], [171.5, -180.5, 1.3], [210, -174.5, .1], [178.5, -168, .5]].forEach(([x, z, r], i) => crates(K('box' + i, x, z, r), i)); g.nav.clear();
    const sp = (kit, id, p, r, o) => kit.spot('cr_' + id, p, r, Object.assign(o, { reach: 2.3 }));
    for (const p of PREP) { if (p.kit === 'panel') continue; sp(this.kits[p.kit], p.id, { gauge: [0, .88, .12], cart: [.1, .92, .1], power: [0, 1.2, .15], lock: [0, .85, .12] }[p.kit] ?? [0, .9, .1], .4, { name: p.thing, on: () => !me.demo && me.live, get verb() { return me.done(p.id) ? '조사하기' : p.verb; }, act: () => me.touch(p) }); }
    const q = this.kits.panel, S = this.dev.panel.spots; this.post = q.at(0, 0, 1.0); this.meat = new Meat(g, { x: LURES.meat.at[0], y: LURES.meat.at[1], z: LURES.meat.at[2] }); const F = this.kits.freezer = K('freezer', ...FREEZER.at, FREEZER.yaw), B = K('bed', O.x, O.z + 1.5); this.dev.freezer = freezer(F); sp(q, 'panel', S.face, .3, { name: '바깥 제어판', on: () => !me.demo && me.live, get verb() { return me.done('panel') && !me.done('arm') ? '제어판 켜기' : '조사하기'; }, act: () => me.touch(PREP.find(p => p.kit === 'panel' && !me.done(p.id)) ?? null) });
    sp(F, 'meat', [0, .92, .1], .5, { get name() { return me.cold && me.wants ? ITEMS.cr_meat.name : '냉동고'; }, get verb() { return !me.cold ? '열기' : me.wants ? '획득하기' : '닫기'; }, on: () => !me.demo && me.live && !me.over, act: () => me.take() });
    sp(B, 'place', [0, .12, -.5], .55, { name: '압착기의 판 아래', get verb() { return (!g.story || g.has(LURES.meat.item)) && me.i === ARMED ? '고기 놓기' : '조사하기'; }, on: () => !me.demo && me.live && me.i < OPERATED && !me.s.meat, act: () => me.place('meat') });
    sp(q, 'fire', S.red, .15, { name: '특수 작동 단추', get verb() { return me.lid ? '누르기' : '덮개 열기'; }, on: () => !me.demo && me.live && me.done('arm') && me.i < OPERATED, act: () => me.fire(), more: () => me.lid ? [['Q', '덮개 닫기', () => { me.lid = 0; me.snd(q, 'lock', { cut: 0, gain: .5 }); }]] : [] });
    this.arms = new Arms(g, O); this.armK = 0; this.lidK = this.coldK = 0; this.hiss = g.loop('gears', { bus: 'machine', ref: 6, solid: false, tone: 2400 }).at(O.x, O.y + 3.6, O.z);
  }
  snd(k, name, o = {}) { const p = k.at ? k.at(0, .8, .1) : k; return this.g.shot(name, { ...p, bus: 'machine', ref: 4, gain: .7, solid: false, send: .4, ...o }); }
  boom(name, o = {}) { return this.g.shot(name, { x: O.x, y: O.y + (o.up ?? this.H), z: O.z, bus: 'machine', ref: 10, gain: .8, solid: false, send: .6, ...o }); }

  // ── 준비 미션 ── 퍼즐이 정해지면 그 퍼즐에서 finish('단계')를 부른다 (data/press.js)
  done(id) { return !!this.s.prep[id]; }
  next() { return PREP.find(p => !this.done(p.id) && p.after.every(a => this.done(a))) ?? null; }
  get met() { return PREP.every(p => this.done(p.id)); }
  touch(p) {
    const g = this.g; if (this.i >= OPERATED && this.i < DONE) return; if (!p) return g.say(this.over ? '압력이 0을 가리킨다. 압착기는 다시 움직이지 않는다.' : '구역 안에 무게가 실린 것을 확인한 뒤 작동시킨다. 비어 있으면 움직이지 않는다. 허용 압력을 넘기지 말라는 글씨는 긁혀서 거의 보이지 않는다.', 5.5); if (this.done(p.id)) return g.say(p.done, 5); if (!p.after.every(a => this.done(a))) { this.snd(this.kits[p.kit], 'switch', { cut: 0, gain: .5 }); return g.say(p.wait ?? '아직 할 수 없다.', 4.5); }
    if (!p.temp) return g.say(p.wait ?? '아직 할 수 없다.', 4.5); if (this.finish(p.id) && p.done) g.say(p.done, 5.5);
  }
  finish(id) {
    const g = this.g, p = PREP.find(q => q.id === id); if (!p || this.done(id) || this.i >= READY || !p.after.every(a => this.done(a))) return false; if (p.items?.some(k => !g.has(k))) { g.say('필요한 것을 아직 다 모으지 못했다.', 4); return false; } if (this.i === UNKNOWN) this.to(FOUND); if (this.i === FOUND) this.to(PREPARE); this.s.prep[id] = 1; this.keep(); const k = this.kits[p.kit]; g.noise(8);
    ({ gauge: () => this.boom('press_run', { cut: 2, gain: .5, rate: .9 }), panel: () => this.snd(k, 'switch', { cut: 1, gain: .8 }), cart: () => { this.snd(k, 'clang', { cut: 0, gain: .5, rate: 1.3 }); this.boom('lock', { cut: 1, gain: .8, delay: .7 }); }, power: () => { this.snd(k, 'switch', { cut: 2, gain: 1, rate: .6 }); this.boom('press_run', { cut: 0, gain: .7, delay: .5 }); g.flick = max(g.flick ?? 0, .3); }, lock: () => { this.snd(k, 'lock', { cut: 2, gain: .9, rate: .8 }); this.boom('press_run', { cut: 4, gain: .4, delay: .3 }); } }[p.kit] ?? (() => {}))(); if (this.met) this.to(READY); else if (this.demo) this.sync(); return true;
  }

  // ── 유인 ── 고기 냄새는 난 곳만 알려 준다. 뭉치가 맡지 못하면 오지 않는다. 고기가 판 아래에 있는 동안은 몇 번이고 다시 온다
  get wants() { return !!this.g.story && !this.g.has(LURES.meat.item) && !this.s.meat; }
  take() {
    const g = this.g, k = this.kits.freezer; if (!this.cold) { this.cold = 1; this.snd(k, 'lock', { cut: 1, gain: .5, rate: .7 }); this.snd(k, 'squeak', { from: [1, 4], gain: .4, rate: .8 }); g.noise(9); if (!this.s.frost && g.story) { this.s.frost = 1; g.say('냉동고 안에서 하얀 김이 올라온다. 포장지마다 같은 글씨로 "뭉치 몫"이라고 적혀 있다.', 5.5); } return; }
    if (!this.wants) { this.cold = 0; this.snd(k, 'slam', { cut: 0, gain: .35, rate: 1.2 }); return; } g.give('cr_meat', k.at(0, .9, .1)); this.keep();
  }
  // 판 아래에 먹이를 놓는다
  place(id = 'meat') {
    const L = LURES[id], g = this.g; if (!L || this.s.meat) return false; const own = !!g.story; if (own && !g.has(L.item)) { g.say(this.met ? '판 아래에 털과 이빨 자국이 남아 있다. 먹을 것을 놓으면 제 발로 들어올 것 같다.' : '두꺼운 판 아래로 긁힌 자국이 길게 나 있다.', 5); return false; } if (this.i !== ARMED) { g.say('압착기가 아직 준비되지 않았다. 지금 고기를 놓으면 뭉치만 불러들이게 된다.', 4.5); return false; }
    if (own) g.spend(L.item); this.s.meat = 1; this.s.ate = 0; this.keep(); g.shot('bear_eat', { x: L.at[0], y: L.at[1], z: L.at[2], cut: 0, gain: .5, rate: 1.1, bus: 'machine', ref: 4 }); return this.lure(id);
  }
  lure(id = 'meat') { const L = LURES[id], g = this.g; if (!L) return false; if (this.i < ARMED) { g.say('아직 작동 조건이 갖추어지지 않았다.', 3.5); return false; } if (this.i !== ARMED || !this.s.meat) return false; this.lured = { id, ...L }; this.callIn = 1.2; return this.to(LURING); }
  // 바깥에서 새로운 방법으로 부를 때: 사건이 유인 중이면 뭉치가 그쪽이 아니라 압착기로 온다
  begin(m) { this.m = m; }

  // ── 특수 작동 ──
  get inZone() { const b = this.m?.body; return !!b && hypot(b.x - O.x, b.z - O.z) < CRUSH.zone && abs(b.y - O.y) < 1; }
  tell(text, sub, sec = 2.6) { this.note = [text, sub]; this.noteFor = this.g.time + sec; this.drawIn = 0; }
  fire() {
    const g = this.g, q = this.kits.panel; if (this.i >= OPERATED && this.i < DONE || (this.cool ?? 0) > g.time) return false; if (!this.lid) { this.lid = 1; this.snd(q, 'lock', { cut: 1, gain: .7 }); if (this.i >= INSIDE) this.sus += .04; return false; }
    this.poke = 1; this.snd(q, 'switch', { cut: 2, gain: 1, rate: .7 }); const why = !this.met || this.i < ARMED ? '작동 조건이 갖추어지지 않았습니다' : this.i < INSIDE || !this.inZone ? '작동 구역이 비어 있습니다' : this.i < PANEL || !this.munch ? '잠시 뒤에 다시 누르십시오' : ''; if (why) { this.cool = g.time + 1; this.tell('작동 거부', why, 3); this.snd(q, 'ring', { cut: 1, gain: .4, rate: .5, length: .5 }); g.say(why.replace('습니다', '다').replace('십시오', '야 한다') + '.', 3.2); return false; } return this.to(OPERATED);
  }

  began = {
    [FOUND]() { const g = this.g; this.foe?.load?.(); if (g.story) g.after(.4, () => g.say('인형을 눌러 담던 압착기다. 벽의 열쇠함에서 나온 전선이 이쪽으로 이어진다. 압착기가 돌아가야 열쇠함도 열릴 것 같다.', 6.5)); },
    [READY]() { const g = this.g; this.foe?.load?.(); this.boom('press_run', { cut: 0, gain: .9 }); this.snd(this.kits.panel, 'ring', { cut: 0, gain: .4, rate: 1.4, length: 1 }); if (g.story) g.save?.(); },
    [ARMED]() { const g = this.g; this.boom('press_run', { cut: 1, gain: .8 }); g.say('압착기가 준비되었다. 이제 뭉치를 판 아래로 불러들일 먹이가 필요하다. 서쪽 벽에 냉동고가 있다.', 7); },
    [LURING]() { this.comeIn = 5; this.sus = 0; this.calmOthers(); this.rest(); this.g.hint('crush_lure', '고기 냄새가 퍼진다. 뭉치가 맡고 올 것이다. 압착기에서 물러나 바깥 제어판 옆에 몸을 낮추고 기다리자.'); },
    [COMING]() { const m = this.m, g = this.g; g.meet?.skip(); m.staged = true; this.calmOthers(); this.rest(); m.enter('lured'); m.looks = true; m.life = min(m.life, m.limit - 220); this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(3, 5); this.stuckFor = 0; g.sound.hunt(0, 0, false, m.id); m.sing('bear_growl', { cut: 1, gain: .7, rate: .85, ref: 12 }); if (g.story) g.hint('crush_in', '무거운 발소리가 가까워진다. 뛰거나 불을 비추지 말고 기다리자.'); },
    [INSIDE]() { const m = this.m, g = this.g; this.munch = this.u = 0; this.late = 0; m.enter('aboard'); m.halt(); m.staged = true; m.v = 0; this.rest(); this.sus = max(0, this.sus * .5); this.boom('lock', { cut: 2, gain: .7, up: .3 }); this.snd(this.kits.panel, 'ring', { cut: 0, gain: .3, rate: 1.7, length: .5 }); this.tell('구역 안에 있음', '특수 작동 가능', 6); g.hint('crush_on', '뭉치가 고기를 먹기 시작했다. 다 먹기 전에 바깥 제어판에서 덮개를 열고 특수 작동 단추를 누르자.'); },
    [OPERATED]() { const g = this.g, m = this.m; this.s.bout = 0; m.fixed = true; m.gaze = null; this.lured = null; this.tell('특수 작동', '물러서십시오', 9); this.snd(this.kits.panel, 'motor', { from: [0], gain: .8, rate: 1.2, length: 1.6, fadeOut: .5, ref: 6 }); this.boom('press_run', { cut: 0, gain: 1.1, ref: 14, bus: 'alarm' }); this.lamps = [['cr_a', 0, 3.7, 1.9, 0xff8a50], ['cr_b', -2.6, 2.4, .6, 0xffb070], ['cr_c', 2.6, 2.4, .6, 0xffb070]].map(([id, x, y, z, color]) => g.light(id, { x: O.x + x, y: O.y + y, z: O.z + z, color, power: 0, own: 1 })); this.did = new Set(); if (g.story) g.save?.(); },
    [PRESSING]() { this.did = new Set(); this.m.actor?.wreck.set(max(1, this.g.mut.stage('bear'))); },
    [MORPH]() { const g = this.g, m = this.m, s = g.mut.rec('bear'), was = s.stage; if (!this.s.broke) this.crack(); m.aboard = false; m.air = null; m.actor.glue = false; g.mut.leap(m, s, { ride: 'press', scene: 'crush', kind: 'crush', at: { from: max(1, was), volt0: m.actor.wreck.volt ?? 0, brace0: braceAt(PRESS.end) }, dir: [0, 1] }); },
    [MUTATED]() { const m = this.m, g = this.g; this.lights(0); this.loose(m); this.limp(m); m.rage = 1; m.rg = null; g.mut.tune(m); this.s.look = this.s.ai = 1; m.life = 0; m.limit = max(m.limit, 240); this.rest(); if (g.story) g.save?.(); },
    [CHASE]() { const m = this.m, g = this.g; m.sing('rage_bear', { cut: 1, gain: 1.3, ref: 22, solid: false, raw: true, vital: true }); g.quake = max(g.quake ?? 0, .9 * max(0, 1 - m.d / 40)); this.music ??= g.loop('hunt_bear', { bus: 'alarm', solid: false, ref: 9, send: .2, gain: 0, whole: true, vary: 0 }); this.music.set(.62, .6); g.warnRun('곧게 달려들고, 지나치면 앞발로 땅을 짚어 되돌아온다. 상자와 난간을 사이에 두고 증기를 뿜는 동안 벗어나야 한다'); this.calm = 0; m.home = { ...m.body }; },
    [DONE]() { const g = this.g, m = this.m; this.lights(0); this.music?.set(0, 2.5); if (m) { m.rage = 0; this.loose(m); if (m.live && m.mode !== 'grab') { g.mut.tune(m); m.life = 0; m.limit = 40; m.enter('leave'); } } this.m = null; g.events?.rest(50); g.cast?.rest(100); g.scares.rest(40); if (g.story) { g.save?.(); g.after(3, () => { g.shot('lock', { x: 184, y: 3.6, z: -199, cut: 1, gain: 1, ref: 12, solid: false, bus: 'machine' }); g.say('쇠 끌리는 소리가 멀어졌다. 공장 안쪽 벽에서 열쇠함이 풀리는 소리가 났다.', 6); }); } },
  };
  lights(v) { if (!v) { for (const id of ['cr_a', 'cr_b', 'cr_c']) this.g.unlight(id); this.lamps = null; this.armGoal = 0; if (this.shaded) { this.shaded = 0; this.g.shade = 1; } } }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, m = this.m; if (g.act === 'gala') return; this.t += dt; if (this.demo) this.watch(dt); this.gear(dt); if (this.over) return; if (this.again) return this.resumed(); if (g.frozen) return; if (this.i === ARMED && this.s.meat && !this.demo && this.t > 1 && (this.deaf ?? 0) < g.time) this.lure('meat');
    if (this.i >= COMING && (!m || !m.live || g.events?.ending)) return this.lost(); if (this.on && (this.restIn = (this.restIn ?? 0) - dt) < 0) { this.restIn = 20; this.rest(); } this[['none', 'none', 'none', 'ready', 'none', 'calling', 'coming', 'aboard', 'aboard', 'starting', 'pressing', 'changing', 'mutated', 'raging'][this.i]](dt, this.m);
    if (this.i === UNKNOWN && this.live && (g.story || this.demo || g.gallery?.wild) && !this.demo && hypot(g.player.body.x - O.x, g.player.body.z - O.z) < CRUSH.found && inside(g.player.body)) this.to(FOUND);
  }
  none() {}
  ready() { if (this.t > 1.6) this.to(ARMED); }
  // 뭉치가 사라졌다(붙잡힌 뒤, 멀리 떠난 뒤). 변이하기 전이면 다시 부르고, 변이한 뒤에는 한 번 더 온다
  lost() {
    const g = this.g, m = this.m; if (m) { this.loose(m); m.rage = 0; this.limp(m); } this.m = null; this.lights(0); if (this.demo) return this.ended(); if (this.i < MORPH && !this.s.broke) { this.lured = null; return this.back(ARMED, '사라짐'); } if (g.evolve.of(m)) g.evolve.stop(); this.music?.set(0, 1.5); while (this.i < CHASE) this.i++; this.s.look = this.s.ai = 1; this.s.bout = (this.s.bout ?? 0) + 1; if (this.s.bout >= 2 || g.events?.ending) return this.to(DONE); this.back(MUTATED, '다시'); this.m = null; this.again = 1; this.wait = g.time + 12; g.after(11, () => this.again && g.say('공장 어딘가에서 쇠 끌리는 소리가 난다. 아직 나를 찾고 있다.', 5));
  }
  limp(m) { const w = m.actor?.wreck; if (w) w.brace = w.eat = w.tremor = 0; }
  dropped() { if (!this.m || this.i < COMING || this.over) return; const m = this.m; m.staged = m.aboard = false; this.limp(m); }
  // 변이한 뒤의 저장, 또는 한 번 붙잡힌 뒤: 공장 가까이에 오면 보이지 않는 곳에서 걸어 나온다
  resumed() {
    const g = this.g, m = this.foe, p = g.player.body; if (g.frozen || g.time < (this.wait ?? 1.5) || hypot(p.x - O.x, p.z - O.z) > 55) return; if (m.failed) { this.again = 0; this.i = CHASE; return this.to(DONE); } if (!m.ready) return void m.load(); if (m.live) { if (m.hiddenAt(m.body)) m.vanish(); return; } g.mut.force('bear', 4); g.mut.rec('bear').evo = { ride: 'press', scene: 'crush', t: 0, shown: 1 }; if (!this.come(m, 14, 34)) return; g.mut.tune(m); this.m = m; this.again = 0; this.i = MORPH; this.to(MUTATED);
  }
  come(m, r0, r1) { const g = this.g, p = g.player.body; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), r = rnd(r0, r1), q = g.nav.at({ x: O.x + sin(a) * r, y: O.y, z: O.z + cos(a) * r }, 2); if (!q || q.tight || !m.hiddenAt(q) || hypot(q.x - p.x, q.z - p.z) < 13 || !g.nav.now(q, { x: O.x, y: O.y, z: O.z + 3 }, { limit: 8000 }).reached) continue; m.appear({ x: q.x, y: q.y, z: q.z }, 'idle', { life: 0, yaw: rnd(-PI, PI) }); m.limit = max(m.limit ?? 0, 300); m.home = { x: q.x, y: q.y, z: q.z }; this.from = [+q.x.toFixed(1), +q.z.toFixed(1)]; return true; } return false; }

  calling(dt) {
    const g = this.g, m = this.foe, L = this.lured; if (!m || !L || this.demo && this.demo.hold) return; if (g.evolve.on) return; if (!m.ready) { if (m.failed && g.story && this.t > 20) { this.lured = null; while (this.i < CHASE) this.i++; return this.to(DONE); } m.load(); return; }
    if (!m.live) { if ((this.comeIn -= dt) > 0 || g.prowl.all().some(o => o.live && (o.tracking || o.d < 20))) return; this.comeIn = .6; this.calmOthers(); if (g.cast?.active || g.stalker?.live) return; this.come(m, 24, 46); return; }
    if (m.mode === 'perch') { if (this.t > 4) m.vanish(); return; } if ((this.callIn -= dt) > 0) return; this.callIn = 1.5; if (!KNOWS.has(m.mode) || m.air || (this.deaf ?? 0) > g.time) return; m.fresh = null; const [x, y, z] = L.at; m.hear({ r: L.far, at: { x, y, z }, kind: 'meat' }); if (m.fresh?.kind === 'meat') { m.fresh = null; this.m = m; this.to(COMING); }
  }
  // 두뇌가 부른다 (brain.js의 lured, aboard)
  lead(m, dt) { if (m !== this.m) return m.calmDown(); if (this.i === COMING) return this.walkIn(m, dt); if (this.i >= INSIDE && this.i <= PRESSING) this.stand2(m, dt); }
  // 몇 걸음 걷고 멈춰 냄새를 맡는다. 압착기 앞에서 한 번 망설이며 위를 올려다본다
  walkIn(m, dt) {
    const b = m.body, L = hypot(b.x - O.x, b.z - O.z); this.pt += dt; m.act = 'watch'; m.gaze = { x: O.x, y: O.y + .3, z: O.z + .95 }; const was = { x: b.x, z: b.z }, face = () => m.face(atan2(O.x - b.x, O.z - b.z), dt);
    if (this.ph === 'stop') { face(); m.stoop = .4; m.cock = sin(this.pt * 1.7) * .5; if (this.pt > this.stopFor) { this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(3, 6); m.stoop = 0; } return; } if (this.ph === 'look') { face(); m.gaze.y = O.y + 3.6; m.cock = this.pt > 1 ? .7 : 0; if (this.pt > 2.2) { this.ph = 'in'; this.pt = 0; m.sing('bear_growl', { cut: 0, gain: .7, rate: .8, ref: 9 }); } return; }
    m.travel(O, m.k.probe * (L > 16 ? 1.9 : this.ph === 'in' ? .75 : 1), dt); this.stuckFor = hypot(b.x - was.x, b.z - was.z) < .3 * dt ? this.stuckFor + dt : max(0, this.stuckFor - dt); if (L < 4.2 && this.ph === 'walk') { this.ph = 'look'; this.pt = 0; m.halt(); return; } if (L < .45 || L < CRUSH.zone && this.stuckFor > .5) return void this.to(INSIDE); if (this.pt > this.walkFor && L > 7) { this.ph = 'stop'; this.pt = 0; this.stopFor = rnd(.8, 1.6); m.halt(); }
  }
  coming(dt, m) { if (m.tracking) return this.drop('chase'); const g = this.g, p = g.player.body; const saw = !this.demo && !g.hidden && (m.d < 3 || m.d < CRUSH.wary && cos(m.head - atan2(p.x - m.body.x, p.z - m.body.z)) > .35) && this.sight(m); if (saw || this.stuckFor > 10 || this.t > 110) this.drop(saw ? 'seen' : 'stuck'); }
  // 고기를 두고 돌아선다. 고기는 그대로 있으므로 잠시 뒤에 다시 온다
  drop(why) { const m = this.m, g = this.g; this.log.push([+g.time.toFixed(2), 'DROP ' + why]); this.loose(m); if (why !== 'chase') { m.enter('alert', { goal: null, go2: false, for: .8 }); if (why === 'seen') m.spotted(true); } this.deaf = g.time + (why === 'stuck' ? 3 : 8); this.m = null; this.back(LURING, why); if (why === 'seen') g.hint('crush_seen', '들켰다. 따돌리고 나면 뭉치는 고기 냄새를 맡고 다시 온다.'); }
  // 구역 안. 고기 앞에 엎드려 먹는다. 한 입마다 고기가 줄고, 다 먹으면 고개를 든다. 작동해도 판이 등에 닿기 전까지는 먹느라 모른다
  stand2(m, dt) {
    const b = m.body, g = this.g, A = m.actor; m.aboard = true; m.v = m.spin = 0; m.moved = m.faced = true; b.x += (O.x - b.x) * min(1, dt * 2.5); b.z += (O.z - b.z) * min(1, dt * 2.5); if (A) A.glue = true; const w = A?.wreck, T = CRUSH.bite, off = wrap(0 - m.yaw), op = this.i >= OPERATED; m.act = 'watch'; m.gaze = null; m.cock = m.stoop = 0; m.yaw += clamp(off, -dt * 1.8, dt * 1.8); if (this.i === PRESSING) return;
    if (!this.munch) { if (abs(off) > .12 || this.t < .8) return; this.munch = 1; this.u = 0; } if (w) w.eat = min(1, (w.eat ?? 0) + dt * 1.6); if ((w?.eat ?? 1) < .75 || op && !this.u) return this.gnaw(m); const was = this.u; this.u += dt / T; if (!op) this.s.ate = (this.s.ate ?? 0) + dt;
    for (const [at, cut, gain] of [[.04, 0, .9], [.14, 1, .8], [.52, 2 + (this.nth ?? 0) % 2, .7]]) if (was < at && this.u >= at) m.sing('bear_eat', { cut, gain, ref: 9, solid: false }); if (this.u >= 1) { this.u = 0; this.nth = (this.nth ?? 0) + 1; if (this.nth % 3 === 0) m.sing('bear_eat', { cut: 4, gain: .8, ref: 10, solid: false }); } this.gnaw(m);
  }
  // 고기의 남은 양과 입에 물린 흔들림을 몸짓에 맞춘다
  gnaw(m) { const u = this.u, w = m?.actor?.wreck, n = Math.round(CRUSH.eat / CRUSH.bite), k = Math.floor((this.s.ate ?? 0) / CRUSH.bite) + (this.munch ? one(u, .4, .12) : 0); if (w) w.bite = u; this.meat.set(!!this.s.meat && !this.s.broke, min(.97, k / n), this.munch ? one(u, .12, .06) * (1 - one(u, .4, .08)) : 0, m?.actor?.t ?? 0); }
  aboard(dt, m) {
    const g = this.g, p = g.player, v = hypot(p.vx, p.vz), b = p.body, near = hypot(b.x - this.post.x, b.z - this.post.z) < 1.8 && abs(b.y - this.post.y) < 1.6; if (!this.demo) { const see = this.sight(m, 45); this.sus = clamp(this.sus + dt * (this.munch ? .6 : 1) * (see ? (v > 5 ? .22 : v > 2.4 ? .02 : -.04) + (this.lit(m) ? .05 : 0) + (m.d < 4 ? .4 : 0) : v > 5 && m.d < 14 ? .07 : -.06), 0, 1.2); if (this.sus > .55 && !this.warned) { this.warned = 1; m.sing('bear_growl', { cut: 1, gain: 1, ref: 9 }); g.say('뭉치가 씹던 것을 멈추고 귀를 세웠다. 움직임을 멈추자.', 4); } if (this.sus < .2) this.warned = 0; if (this.sus >= 1) return this.leave('seen'); if (!this.late && this.s.ate > CRUSH.eat * .7) { this.late = 1; g.say('고기가 얼마 남지 않았다.', 3); } if (this.s.ate >= CRUSH.eat) return this.leave('ate'); } else this.s.ate = min(this.s.ate ?? 0, CRUSH.eat * .8);
    if (this.i === INSIDE && this.munch && (m.actor?.wreck.eat ?? 1) > .7 && near && this.t > (this.demo ? 2.6 : .5)) this.to(PANEL);
  }
  leave(why) {
    const m = this.m, g = this.g, p = g.player.body; this.log.push([+g.time.toFixed(2), 'LEAVE ' + why]); this.loose(m); this.sated = m; m.eyes.reset(); m.home = { x: 186, y: O.y, z: -158 }; m.life = min(m.life, m.limit - 60); this.sus = 0; this.warned = 0; this.munch = 0; if (why === 'ate') { this.s.meat = 0; this.s.ate = 0; } this.lured = null; this.deaf = g.time + 9; this.m = null; this.back(ARMED, why);
    m.sing('bear_growl', { cut: why === 'ate' ? 1 : 2, gain: 1, ref: 12, solid: false }); m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; g.after(.8, () => { if (m.live && !m.tracking && !g.frozen && this.sight(m)) m.spotted(true); }); g.say(why === 'ate' ? '다 먹었다. 뭉치가 고개를 들고 냄새를 맡는다. 이제 나를 찾는다!' : '알아챘다! 압착기에서 나온다.', 3.5);
  }

  // ── 작동 ── 뭉치가 물고 있던 한 입을 마저 씹는 사이 두 팔이 옷을 붙들고, 판이 내려와 등에 닿는다
  starting(dt, m) { this.armGoal = one(this.t, .35, .8); if (this.t > .4 && !this.did.has('a')) { this.did.add('a'); this.boom('press_run', { cut: 1, gain: .8, up: 1.7 }); m.sing('rabbit_cloth', { gain: 1, rate: .6, ref: 10 }); } if (this.t > 1.5 && (!this.u || this.t > 4.5)) this.to(PRESSING); }
  // 판이 멈출 높이: 지금 이 순간 뭉치의 머리와 등 가운데 가장 높은 곳
  top(m) { const a = m.actor; if (!a) return 1.7; const z = a.R.size ?? 1; return max(a.at('head').y + .4 * z, a.at('chest').y + .42 * z) - O.y; }
  pressing(dt, m) {
    const g = this.g, t = this.t, P = PRESS, w = m.actor?.wreck, once = (k, at, f) => { if (t >= at && !this.did.has(k)) { this.did.add(k); f(); } }, calm = comfort.steady || comfort.soft; this.armGoal = t < P.snap ? 1 : 0; const br = braceAt(t); if (w) { w.brace = br; w.eat = 1 - one(t, P.fall[1] - .05, .6); w.tremor = t > P.notch[0] ? .1 + .28 * bump(t, P.push[0], P.push[1]) + .2 * one(t, P.notch[2], .3) * (1 - one(t, P.snap, .6)) + .3 * one(t, P.rise[0], 1) * (1 - one(t, P.snap, .3)) : 0; }
    P.notch.forEach((at, n) => once('n' + n, at, () => { this.boom('press_run', { cut: 1, gain: 1.1, rate: 1 - n * .08, ref: 13, bus: 'alarm' }); g.quake = max(g.quake ?? 0, .5 * max(0, 1 - m.d / 30)); for (const e of [-1, 1]) g.rides.sparks(O.x + e * 1.6, O.y + this.H + .2, O.z + 1.2, 9); if (n) { g.rides.dust(O.x, O.y + .9, O.z, .5); m.sing('rabbit_cloth', { gain: 1.1, rate: .5 + n * .06, ref: 10 }); } })); once('g', P.notch[0] + .25, () => m.sing('bear_growl', { cut: 1, gain: 1, rate: .85, ref: 14, solid: false })); once('s', P.notch[1] + .3, () => this.boom('press_run', { cut: 2, gain: 1, ref: 13 })); once('p', P.push[0], () => m.sing('bear_growl', { cut: 2, gain: 1.2, rate: .75, ref: 16, solid: false }));
    once('x', P.stall, () => { this.boom('press_run', { cut: 3, gain: 1.1, ref: 16, bus: 'alarm' }); for (const e of [-1, 1]) g.rides.sparks(O.x + e * 1.5, O.y + 3.9, O.z + 1.5, 18); g.quake = max(g.quake ?? 0, .6 * max(0, 1 - m.d / 34)); this.tell('압력 초과', '허용 압력을 넘었습니다', 9); this.snd(this.kits.panel, 'ring', { cut: 1, gain: .4, rate: .6, length: 1.2 }); });
    once('r', P.rise[0], () => { this.boom('press_break', { cut: 1, gain: 1.1, ref: 15, bus: 'alarm' }); m.sing('bear_growl', { cut: 2, gain: 1.3, rate: .7, ref: 18, solid: false }); });
    P.burst.forEach((at, n) => { once('b' + n, at, () => { const x = O.x + (n ? 1.1 : -1.1); g.shot('press_break', { x, y: O.y + 3.2, z: O.z + 1.4, cut: 0, gain: .95, rate: 1 - .08 * n, bus: 'alarm', ref: 13, solid: false, send: .5 }); g.rides.sparks(x, O.y + 3.3, O.z + 1.5, 16); for (let i = 0; i < 3; i++) g.rides.dust(x + rnd(-.3, .3), O.y + 2.6 + i * .5, O.z + 1.4, .7); g.quake = max(g.quake ?? 0, .4 * max(0, 1 - m.d / 30)); g.flick = max(g.flick ?? 0, .25); }); if (t > at) this.press.whip(n, t - at); });
    once('k', P.snap, () => this.crack()); once('h', P.snap + .35, () => m.sing('bear_growl', { cut: 0, gain: 1.2, rate: .8, ref: 18, solid: false })); once('d', P.snap + .8, () => { this.boom('press_break', { cut: 3, gain: 1, up: .2, ref: 13 }); g.rides.dust(O.x + 2.6, O.y + .3, O.z, .8); }); once('e', P.snap + 1.05, () => g.rides.dust(O.x - 1.5, O.y + .3, O.z, .8));
    if (t > P.stall) this.fan = .06; if (t > P.end && (g.evolve.free(m, true) || t > P.end + 5)) { if (w) w.tremor = w.eat = 0; this.to(MORPH); }
  }
  // 유압기가 뭉치를 이기지 못하고 부서진다. 이 뒤로 압착기는 다시 쓸 수 없다
  crack() {
    const g = this.g, m = this.m; this.snapH = this.H; this.s.broke = 1; this.s.meat = 0; this.keep(); this.brk = 0; this.slab = null; this.ruin(0); this.meat.set(false); this.boom('press_break', { cut: 2, gain: 1.25, ref: 18, bus: 'alarm' }); for (let i = 0; i < 4; i++) g.rides.sparks(O.x - 1.4 + i * .95, O.y + 3.6 - (i % 2) * .8, O.z + 1.2, 22); for (const x of [-1, 0, 1]) g.rides.dust(O.x + x, O.y + this.H, O.z + .6, .9); g.quake = max(g.quake ?? 0, 1 * max(0, 1 - (m?.d ?? 9) / 34)); this.tell('유압 상실', '즉시 대피하십시오', 9);
  }
  // 갈라진 판. 가운데 조각은 뭉치의 등에 얹혀 있다가(slab = null) 첫 번째로 몸이 튈 때 뒤로 미끄러져 떨어진다. u = 부서진 뒤의 초(90 이상이면 모두 바닥에 있다)
  ruin(u) {
    const R = { x: O.x + .12, y: O.y + .05, z: O.z - 1.95, rx: -.03, ry: .22, rz: 0 }, a = this.m?.actor, L = this.pose; let B = R;
    if (u < 90 && this.slab === null && a) { const c = a.at('chest'), h = a.at('hips'), k = ease(min(1, u / .4)), z = a.R.size ?? 1; B = this.pose = { x: mix(O.x, c.x, k), y: mix(O.y + this.snapH, c.y + .4 * z, k), z: mix(O.z, c.z - .5 * z, k), rx: k * clamp(atan2(c.z - h.z, c.y - h.y) - .9, -.6, .8), ry: 0, rz: .1 * k }; }
    else if (u < 90 && this.slab < 1 && this.slab !== null && L) { const k = this.slab; B = {}; for (const n of ['x', 'z', 'rx', 'ry', 'rz']) B[n] = mix(L[n], R[n], k); B.rx -= .9 * sin(k * PI); B.y = mix(L.y, R.y, k * k) + .25 * sin(k * PI); }
    this.press.shatter(u, this.snapH ?? 1.9, B);
  }
  // 부서진 조각들이 떨어지는 동안 매 프레임
  debris(dt) { if ((this.brk ?? 99) >= 90) return; this.brk = min(89, this.brk + dt); const was = this.slab; if (was !== null && was < 1) { this.slab = min(1, was + dt / .75); if (this.slab === 1) { this.boom('press_break', { cut: 3, gain: .9, up: .2, ref: 12 }); this.g.rides.dust(O.x, O.y + .3, O.z - 1.9, .9); } } if (this.slab === 1 && this.brk > 4) this.brk = 99; this.ruin(this.brk); }
  changing(dt, m) { if (m.mode === 'evolve' || this.g.evolve.on) return; this.to(MUTATED); }
  // 변이하는 동안의 압착기와 조명 (evolve.js의 STAGE.crush가 매 프레임 부른다)
  storm(E, dt) { const g = this.g, w = E.m.actor.wreck, calm = comfort.steady || comfort.gentle, k = E.step === 'hit' ? .6 : E.step === 'stir' ? .15 : E.step === 'change' ? .25 + .75 * E.kick : 0; this.armGoal = 0; if (this.slab === null && (E.kickNow || E.step === 'dark' || E.step === 'show')) this.slab = 0; if (E.kickNow) { g.rides.dust(E.m.body.x, E.m.body.y + .7, E.m.body.z, .45); if (!calm) g.rides.sparks(O.x + pick([-1.6, 1.6]), O.y + rnd(1.5, 3.4), O.z + 1.2, 8); } if ((this.puff = (this.puff ?? 0) - dt) < 0 && k > .1) { this.puff = rnd(.7, 1.5); this.boom('press_run', { cut: 4, gain: .3 + .3 * k, rate: rnd(.8, 1.1), up: 1 }); } if (E.step === 'dark') this.fan = 0; }
  mutated(dt, m) { if (this.t < .4 || !this.g.cine.out(this)) return; if (!this.demo && m.mode !== 'chase') { if (this.sight(m)) m.spotted(true); else { const q = this.g.player.body; if (m.d < 30) { m.enter('probe', { goal: { x: q.x + rnd(-2, 2), y: q.y, z: q.z + rnd(-2, 2), loud: 1 }, there: 0 }); m.eyes.sus = 2; } } } this.to(CHASE); }
  raging(dt, m) {
    const g = this.g; if (m.tracking) this.calm = 0; else this.calm += dt; if (this.music) { this.music.set(m.tracking ? .62 : .22, 1.2); } if ((this.flickIn = (this.flickIn ?? 1) - dt) < 0) this.flickIn = rnd(1.4, 3); if (this.demo) return; if (m.mode === 'leave' || this.calm > 24 && !m.sees || this.t > CRUSH.tire && !m.sees || this.t > CRUSH.tire * 1.6) this.to(DONE);
  }

  // ── 장치 ── 판, 두 팔, 계기, 조명, 표시 화면
  // 판의 높이. 사건이 압착기를 붙들고 있는 동안 rides.js의 Press가 매 프레임 묻는다
  plateAt(dt) {
    const m = this.m, i = this.i; if (this.s.broke) { this.debris(dt); return this.H; } let to = REST, v = 1.2;
    if (i === OPERATED) { to = REST - .04 * sin(this.t * 30); v = 3; } if (i === PRESSING && m) { const t = this.t, touch = this.top(m) + .1, u = one(t, ...[PRESS.fall[0], PRESS.fall[1] - PRESS.fall[0]]); return this.H = t < PRESS.fall[1] ? max(mix(REST, touch, u), touch) : touch; } return this.H += clamp(to - this.H, -v * dt, v * dt);
  }
  gear(dt) {
    if (this.sated) { const w = this.sated.actor?.wreck; if (w) w.eat = max(0, w.eat - dt * 2.2); if (!w?.eat) this.sated = null; }
    const g = this.g, i = this.i, P = this.press, D = this.dev, d = hypot(g.player.body.x - O.x, g.player.body.z - O.z), mine = i >= READY && (i < DONE || this.demo), soft = comfort.steady || comfort.soft; if (d > 95 && !this.on && !this.demo) { if (P.guide && !mine) P.guide = null; return; } if (mine && !P.guide) { this.H = P.h; P.guide = q => this.plateAt(q); } else if (!mine && P.guide) { P.guide = null; } if (this.s.broke && !P.torn) this.ruin(99); if (!this.munch) { this.u = 0; this.gnaw(null); }
    P.hum = i >= OPERATED && i <= PRESSING && !this.s.broke ? 1 : mine ? .16 : 0; const k = (v, to, r) => v + (to - v) * min(1, dt * r); this.lidK = k(this.lidK, this.lid ? 1 : 0, 9); this.coldK = k(this.coldK, this.cold ? 1 : 0, 5); D.freezer.lid(this.coldK); this.poke = max(0, (this.poke ?? 0) - dt * 4); const Q = D.panel; Q.cover(this.lidK); Q.dial((this.pres ?? 0) + .02 * sin(g.time * 27) * (i === PRESSING ? 1 : 0)); Q.press(this.poke); this.pres = k(this.pres ?? .1, this.s.broke ? 0 : i === PRESSING ? this.t > PRESS.stall ? 1.08 : .85 : this.done('power') ? .62 : this.done('part') ? .3 : .06, 1.6); D.gauge.needle(this.pres + .012 * sin(g.time * 21) * (mine ? 1 : 0)); D.cart.part.visible = !this.done('part'); D.power.arm.rotation.x = k(D.power.arm.rotation.x, this.done('power') ? 0 : 2.4, 10); D.power.lamp(this.done('power') ? 2 : 1); D.lock.bar.rotation.z = k(D.lock.bar.rotation.z, this.done('lock') ? 1.4 : 0, 9); D.lock.lamp(this.done('lock') ? 2 : this.done('power') ? 1 : 0); PREP.slice(0, 6).forEach((p, n) => Q.lamps[n]?.(!this.done('panel') ? 0 : this.done(p.id) ? 2 : 1));
    const want = this.armGoal ?? 0; this.armK = k(this.armK, want, 8); if (this.armK > .005 || this.arms.k > .01) { const a = this.m?.actor; if (a && this.i < MORPH + 1) this.ends = ['armL', 'armR'].map(n => { const q = a.at(n), e = n === 'armL' ? -1 : 1; return { x: q.x + (e * cos(a.R.yaw)) * .14, y: q.y + .12, z: q.z - e * sin(a.R.yaw) * .14 }; }); this.arms.set(this.armK < .01 ? 0 : this.armK, this.ends && (this.ends[0].x > this.ends[1].x ? [this.ends[1], this.ends[0]] : this.ends)); }
    // 조명: 압착기가 힘을 쓸 때마다 공장의 등이 가라앉는다
    const E = g.evolve.scene, pulse = v => { const n = Math.floor(g.time * v), x = sin(n * 12.9898) * 43758.5; return x - Math.floor(x) > .4; }; let to = 1; if (i >= OPERATED && i <= PRESSING) to = soft ? .45 : i === PRESSING && this.t > PRESS.snap ? .4 : pulse(2.4) ? .8 : .22; else if (i === MORPH) to = E?.step === 'dark' ? 0 : soft ? .3 : pulse(1.6) ? .4 : .12; else if (i === CHASE || i === MUTATED) to = soft ? .5 : (this.flickIn ?? 1) < .3 ? .1 : .5; this.glow += clamp(to - this.glow, -dt * 9, dt * 6); if (d < 95) this.dim(this.glow); if (this.lamps) this.lamps.forEach((L, n) => { const p = i <= PRESSING ? (n ? .9 : 1.5) * (soft ? 1 : .5 + .5 * this.glow) * (i === PRESSING && this.t > PRESS.snap ? .75 : 1) : E?.step === 'dark' || E?.step === 'show' ? 0 : .3; L.power = k(L.power, p, 9); L.color = i === PRESSING && this.t > PRESS.stall ? 0xff5030 : n ? 0xffb070 : 0xff8a50; });
    if ((this.drawIn = (this.drawIn ?? 0) - dt) < 0 && d < 40) { this.drawIn = .2; const n = this.note && this.noteFor > g.time ? this.note : null, b = this.foe?.live ? this.foe.body : null, z = b && hypot(b.x - O.x, b.z - O.z) < 3.4 ? [b.x - O.x, b.z - O.z] : null, w = this.next(); Q.draw({ on: this.done('panel') && !this.over, title: n?.[0] ?? (i < READY ? `준비 ${PREP.filter(p => this.done(p.id)).length} / ${PREP.length}` : i <= ARMED ? '작동 가능' : i <= COMING ? '작동 가능' : i <= PANEL ? '구역 안에 있음' : i <= PRESSING && !this.s.broke ? '작동 중' : '유압 상실'), sub: n?.[1] ?? (i < READY ? w?.name ?? '' : i <= ARMED ? '구역이 비어 있음' : i <= COMING ? '무게를 기다리는 중' : i <= PANEL ? '특수 작동 가능' : this.s.broke ? '압력 0' : '물러서십시오'), bad: n?.[0] === '작동 거부' || i > PANEL, dot: z, h: P.torn ? 0 : P.h }); }
  }
  told() { const p = this.next(); return { [UNKNOWN]: '', [FOUND]: '압착기의 상태를 확인한다', [PREPARE]: p ? p.name : '준비가 끝났다', [READY]: '작동 조건이 모두 갖추어졌다', [ARMED]: '압착기가 준비되었다. 이제 고기로 뭉치를 부른다', [LURING]: '판 아래에 고기를 놓았다. 냄새가 퍼진다', [COMING]: '뭉치가 냄새를 맡고 제 발로 걸어온다', [INSIDE]: '뭉치가 고기를 먹는다. 다 먹기 전에 바깥 제어판으로 간다', [PANEL]: '먹는 동안 덮개를 열고 특수 작동 단추를 누른다', [OPERATED]: '두 팔이 옷을 붙든다', [PRESSING]: '판이 등을 누르고, 뭉치가 버틴다. 유압기는 뭉치를 이기지 못한다', [MORPH]: '4차 변이', [MUTATED]: '새로운 모습', [CHASE]: '달려들고, 앞발로 짚어 되돌고, 증기를 뿜는다', [DONE]: '끝났다' }[this.i]; }

  // ══ 맵 둘러보기 ══
  stopAll() { const g = this.g, m = this.demo?.m; if (g.evolve.on) g.evolve.stop(); this.lights(0); this.music?.set(0, .5); if (m) { this.loose(m); m.air = null; m.rage = 0; m.rg = null; if (m.actor) { this.limp(m); m.actor.wreck.split?.(null); m.actor.wreck.volt = 0; } } this.press.guide = null; this.press.shatter(null); this.press.h = 3; this.s.meat = this.s.ate = this.s.broke = 0; this.munch = this.u = 0; this.brk = undefined; this.slab = this.pose = null; this.meat.set(false); this.cold = this.coldK = 0; this.H = 3; this.i = UNKNOWN; this.t = 0; this.m = null; this.lured = null; this.lid = 0; this.sus = 0; this.note = null; this.s.prep = {}; this.s.bout = 0; this.did = new Set(); this.armGoal = this.armK = 0; this.arms.set(0); this.glow = 1; this.dim(1); this.again = 0; this.deaf = this.cool = 0; g.scares.power = 1; }
  ready2() { for (const p of PREP) this.s.prep[p.id] = 1; }
  play(n) {
    if (!this.demo) return; const goal = this.start(n), g = this.g, D = this.demo, m = D.m, P = this.post; D.hold = 0; if (goal === FOUND) { this.stand({ x: 183.5, z: -168 }, atan2(-(O.x - 183.5), -(O.z + 168))); this.to(FOUND); return this.sync(); } this.ready2(); this.stand({ x: P.x - .15, z: P.z + .1 }, 0); g.player.pitch = -.12; this.i = ARMED; if (goal === LURING) { this.stand({ x: O.x, z: O.z + 2.9 }, 0); g.player.pitch = -.35; D.lay = 0; D.far = 1; m.appear({ x: 186, y: g.world.ground(186, -156, 4)?.y ?? O.y, z: -154 }, 'idle', { life: 0, yaw: 2.6 }); m.limit = 1e6; return this.sync(); } this.place();
    m.appear({ x: O.x - 6.5, y: O.y, z: O.z + 2.6 }, 'idle', { life: 0, yaw: 1.8 }); m.limit = 1e6; this.m = m; this.to(COMING); this.ph = 'walk'; this.walkFor = 99; if (goal === COMING) return this.sync(); Object.assign(m.body, O); m.yaw = 0; this.to(INSIDE); if (goal === INSIDE) { this.stand({ x: 184.6, z: -160.6 }, -.5); return this.sync(); } this.lid = 1; this.to(PANEL); this.to(OPERATED); if (goal === OPERATED) return this.sync(); this.armGoal = 1; this.H = 2; this.munch = 1; this.to(PRESSING); const brk = goal === PRESSING; this.t = brk ? PRESS.stall - 1.4 : PRESS.snap - .3; for (const k of ['n0', 'n1', 'g', 's', 'p', ...brk ? [] : ['n2', 'x', 'r', 'b0', 'b1']]) this.did.add(k); if (brk) return this.sync(); if (goal === MORPH) { if (m.actor) m.actor.wreck.set(1, true); return this.sync(); }
    this.limp(m); g.mut.force('bear', 4); g.mut.rec('bear').evo = { ride: 'press', scene: 'crush', t: 0, shown: 1 }; this.snapH = 1.9; this.s.broke = 1; this.s.meat = 0; this.brk = 99; this.slab = 1; this.meat.set(false); this.ruin(99); this.i = MORPH; this.to(MUTATED); Object.assign(m.body, { x: O.x, y: O.y, z: O.z + 3.4 }); this.to(CHASE); m.enter('chase'); m.mem = { ...g.player.body, vx: 0, vz: 0 }; m.sees = true; this.sync();
  }
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('bear', 0); g.mut.tune(m); this.ready2(); this.i = ARMED; this.stand({ x: this.post.x, z: this.post.z + .1 }, 0); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.ui.say('압착기의 판 아래에 고기를 놓아 뭉치를 부른다. 먹는 동안 바깥 제어판에서 덮개를 열고 특수 작동 단추를 누른다.', 7); }
  control(input, dt) {
    if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const D = this.demo, i = this.i, m = D.m, top = { x: O.x, y: O.y + 2, z: O.z }, P = { ...this.post, z: this.post.z + .1 };
    if (i < READY) { const p = this.next(); if (!p) return true; const k = this.kits[p.kit], q = D.goal?.id === p.id ? D.goal : D.goal = { id: p.id, ...k.at(0, 0, 1.15), n: 0 }, a = k.at(0, .85, .1); if (H.walk(q, 5.2)) { H.stop(); H.look(a, 7); q.n += dt; if (q.n > .9) this.finish(p.id); } return true; } D.goal = null;
    if (i === READY) { H.stop(); return true; } if (i === ARMED) { const q = D.b ??= { x: O.x, y: O.y, z: O.z + 2.7 }; if (H.walk(q, 4)) { H.stop(); H.look({ x: O.x, y: O.y + .1, z: O.z + .95 }, 5); D.lay = (D.lay ?? 0) + dt; if (D.lay > 1.2) { D.lay = 0; this.place(); } } return true; }
    if (i <= COMING) { if (H.walk(D.p ??= P, 4)) { H.stop(); H.look(i === COMING && m.live ? { ...H.chest(), y: O.y + 1.4 } : top, 4); } return true; } if (i === INSIDE) { if (H.walk(D.p ??= P, 2.2)) { H.stop(); H.look(H.chest(), 3); } return true; } if (i === PANEL) { H.stop(); H.look(this.t < 1.6 ? this.kits.panel.at(.3, .8, .05) : H.chest(), 4); if (this.t > .7 && !this.lid) this.fire(); if (this.t > 1.9 && !this.demo.hit) { this.demo.hit = 1; this.cool = 0; this.fire(); } return true; } D.hit = 0;
    if (i < CHASE) { H.stop(); if (m.live && i >= COMING) H.look({ ...H.chest(), y: O.y + (i >= OPERATED ? 1.7 : 1.4) }, 3.5); else H.look(top, 3); return true; } if (this.t > .1 && this.t < 9) H.flee(7); else { H.stop(); H.look(H.chest(), 4); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE) { if (m.d < 2.4 && m.live && m.mode === 'chase' && m.rg?.st !== 'vent') m.fury2('vent', 1.4); if (this.t > 17) this.ended(); } }
}
