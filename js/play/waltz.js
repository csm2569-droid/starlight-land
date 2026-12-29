// 래빗과 회전목마 사건: 고장 난 음악 장치를 살리고, 래빗이 반응하는 음악으로 불러들여 회전목마에 태운 뒤, 바깥 제어판에서 전기를 흘려보낸다. 래빗은 4차까지 변이해 플레이어를 쫓는다
//   준비(벨트, 차단기) → CD 획득 → 삽입 → 음악 재생 → 감지 → 접근 → 탑승 → 제어판 접근 → 작동 → 전기 → 변이 → 4차 → 추격 → 완료. 모두 플레이어가 움직이는 동안 실제 자리에서 일어난다
//   앞으로는 바로 다음 상태로만 넘어간다(to). 음악이 끊기거나 래빗이 떠나면 정해 둔 상태로만 되돌아간다(back)
//   래빗은 플레이어의 자리를 모른다. 제 귀(senses.js)로 음악이 난 곳만 듣고 길을 찾아 걸어온다. 어디에서도 자리를 옮겨 놓지 않는다
// 물건의 모양은 waltzkit.js, 번개는 arcs.js, 회전판은 carousel.js, 변이 몸짓은 monsters/morphosis.js의 rabbit_shock, 변이 장면은 evolve.js, 감전된 겉모습은 monsters/wreck.js의 volt, 추격의 발놀림은 hunters.js의 Rabbit
// 저장은 g.state.waltz: i 상태, belt 벨트, brk 차단기, left 남은 곡, got 거쳐 간 상태. 맵 둘러보기에서는 같은 상태 기계를 플레이어 대신 auto()가 조작한다
import { clear } from './sight.js';
import { comfort } from './comfort.js';
import { Arcs } from './arcs.js';
import { BREAKS, cabinet, contact, panel, player } from './waltzkit.js';
import { GROUND, PHOTO, SHOW, place } from '../world/carousel.js';
import { clamp, ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, sign, sqrt, round, floor, PI } = Math, TAU = PI * 2, rnd = (a, b) => a + Math.random() * (b - a), wrap = a => atan2(sin(a), cos(a)), pick = a => a[floor(Math.random() * a.length)], $ = id => document.getElementById(id), one = (u, at, w) => ease(clamp((u - at) / w));
export const STATES = ['READY', 'CD_OBTAINED', 'CD_INSERTED', 'MUSIC_PLAYING', 'RABBIT_HEARD_MUSIC', 'RABBIT_APPROACHING', 'RABBIT_BOARDED', 'PLAYER_AT_PANEL', 'PANEL_OPERATED', 'SPECIAL_EVENT', 'RABBIT_TRANSFORMING', 'RABBIT_STAGE_4', 'RABBIT_CHASE', 'EVENT_COMPLETE'];
const [READY, OWNED, LOADED, PLAYING, HEARD, COMING, ABOARD, PANEL, OPERATED, SHOCK, MORPH, MUTATED, CHASE, DONE] = STATES.map((_, i) => i);
// 되돌아갈 수 있는 길. 이 밖의 이동은 모두 막는다
const BACK = { [LOADED]: [OWNED, READY], [PLAYING]: [LOADED], [HEARD]: [PLAYING, LOADED], [COMING]: [PLAYING, LOADED], [ABOARD]: [PLAYING, LOADED], [PANEL]: [PLAYING, LOADED], [OPERATED]: [LOADED], [SHOCK]: [LOADED], [CHASE]: [MUTATED] };
export const WALTZ = {
  beat: 1.11, song: 170,   // 한 마디(초), CD 한 장이 나오는 시간(초)
  loud: 120,               // 음악이 들리는 거리(m). 비와 벽에 따라 줄어든다
  top: .27,                // 음악에 맞춰 도는 빠르기(초당 라디안)
  wary: 9,                 // 오르기 전에 이 안에서 플레이어를 보면 음악을 잊고 쫓는다(m)
  volt: .8, step: .17, leak: .028, // 방전할 수 있는 전압, 손잡이 한 번에 오르는 양, 초당 새는 양
  arc: [-.8, .12],         // 접점 구간: 래빗이 접점 팔에서 이 각도 안에 있을 때(라디안)
  charge: 80,              // 몸에 남은 전기가 버티는 시간(초). 다 닳으면 폭주가 끝난다
};
const AT = { player: [5.8, 16], panel: [-15.2, -10.6] }, PA = atan2(...AT.panel), DECK = 4.3, RING = 15.05, SEAT = 12.62, GAP = PI / 6, OVER = new Set(['idle', 'patrol', 'back', 'leave', 'perch', 'stand', 'haunt', 'hidden']), KNOWS = new Set(['alert', 'probe', 'search', 'idle', 'patrol', 'back', 'defend']);
// 맵 둘러보기의 단계
export const STEPS = [['prep', '작동 준비', READY], ['play', 'CD 재생', LOADED], ['lure', '유인', PLAYING], ['board', '탑승', COMING], ['panel', '제어판', ABOARD], ['shock', '전기', OPERATED], ['morph', '변이', MORPH], ['chase', '추격', CHASE]];

export class Waltz {
  constructor(g) {
    this.g = g; const s = this.s = g.story ? g.state.waltz ??= {} : {}; s.i ??= READY; s.brk ??= [0, 0, 0]; s.left ??= WALTZ.song; s.got ??= []; this.i = READY; this.t = 0; this.m = null; this.demo = null; this.job = null; this.volt = 0; this.sus = 0; this.song = 0; this.tray = 0; this.log = []; this.note = ''; this.noteFor = -1; this.drawIn = 0; this.fit = [0, 0, 0]; this.fails = 0;
    this.arcs = new Arcs(g.scene, g.phone); this.dim = g.air.dimmer(e => hypot(e.x, e.z) < 15 && e.y > 3); this.glow = 1; this.build(); this.resume();
  }
  get S() { return STATES; } get state() { return STATES[this.i]; } get C() { return this.g.carousel; } get live() { return !this.g.story || this.g.flag('powered'); } get old() { return this.g.act === 'gala'; }
  // 진행 중이라 다른 사건이 끼어들면 안 되는 동안
  get busy() { return this.i >= HEARD && this.i < DONE; } get on() { return this.i >= PLAYING && this.i < DONE; }
  get live2() { return this.s.brk.every(v => v); } get ready() { return !!this.s.belt && this.live2; }
  // 기둥의 문이 열리는지. 이 사건이 없던 때의 저장은 이미 지나간 것으로 본다
  get open() { const g = this.g; return this.i === DONE || !!(g.has('key_star') || g.state.got?.includes('key_star') || g.flag('plaza') || g.flag('below')); }
  get rabbit() { const g = this.g; return this.demo?.m ?? (g.story ? g.cast.who.rabbit : g.gallery?.wild && g.gallery.m?.id === 'rabbit' ? g.gallery.m : null); }

  // ── 상태 ──
  to(n) { if (n !== this.i + 1) { console.warn('래빗 사건: 순서가 맞지 않는 상태', STATES[this.i], STATES[n]); return false; } return this.set(n); }
  back(n, why) { if (!BACK[this.i]?.includes(n)) { console.warn('래빗 사건: 되돌아갈 수 없는 상태', STATES[this.i], STATES[n]); return false; } this.why = why; return this.set(n); }
  set(n) { const was = this.i; this.i = n; this.t = 0; this.log.push([+this.g.time.toFixed(2), STATES[n]]); if (this.log.length > 80) this.log.shift(); this.keep(); if (n > was) this.began?.[n]?.call(this); this.sync(); return true; }
  keep() { const s = this.s; s.i = this.i; if (this.i && !s.got.includes(this.i)) s.got.push(this.i); if (this.g.story) { this.g.dirty(); this.g.ui?.refresh?.(); } }
  // 저장을 불러온 뒤: 음악이 나오던 중이었으면 다시 나오고, 래빗은 걸어서 다시 온다. 이미 올라탄 뒤였으면 회전목마에 탄 채로, 변이한 뒤였으면 변이한 몸으로 이어진다
  resume() { const i = this.s.i; if (!this.g.story || !i) return; if (i === DONE || i <= LOADED) { this.i = i; return; } this.again = i >= MORPH || i >= OPERATED && this.g.mut.rec('rabbit').evo?.scene === 'waltz' ? MUTATED : i >= ABOARD ? ABOARD : PLAYING; this.i = this.again === MUTATED ? MUTATED : LOADED; }
  resumed(dt) {
    const g = this.g, m = this.rabbit, n = this.again; if (g.frozen || g.time < (this.wait ?? 1.5) || n === MUTATED && !this.demo && hypot(g.player.body.x, g.player.body.z) > 70) return; if (n !== PLAYING) { if (m.failed) { this.again = 0; if (n === MUTATED) { this.i = CHASE; this.to(DONE); } else this.i = LOADED; return; } if (!m.ready) { m.load(); return; } if (m.live) m.vanish(); } this.again = 0; const left = this.s.left;
    if (n === MUTATED) { this.i = MORPH; this.m = m; if (!this.come(m, 24, 44)) { this.m = null; this.i = MUTATED; this.again = n; return; } g.mut.force('rabbit', 4); g.mut.rec('rabbit').evo = { ride: 'carousel', scene: 'waltz', t: 0, shown: 1 }; g.mut.tune(m); this.s.bout = this.s.bout ?? 0; return this.to(MUTATED); }
    this.to(PLAYING); this.s.left = max(60, left); if (n === ABOARD) { this.m = m; const a = PA + 2.2; m.appear({ x: sin(a) * SEAT, y: DECK, z: cos(a) * SEAT }, 'idle', { life: 0 }); this.i = COMING; this.seat = a - this.C.M.rot; m.enter('aboard'); this.hop = null; this.to(ABOARD); }
  }

  // ── 물건 ──
  build() {
    const g = this.g, C = this.C, me = this, y = (x, z) => g.world.ground(x, z, 5)?.y ?? 4, K = (id, x, z, yaw, o) => C.kit(id, x, y(x, z), z, yaw, { range: 60, ...o });
    const k = this.pk = K('wz_player', ...AT.player, atan2(...AT.player)); this.dev = player(k); this.postP = k.at(0, 0, 1.05);
    const sp = (kit, id, p, r, o) => kit.spot(id, p, r, Object.assign(o, { reach: 2.1 }));
    sp(k, 'wz_player', [0, .82, .22], .42, { name: '음악 재생 장치', on: () => !me.demo, get verb() { return me.verb; }, act: () => me.use(), more: () => me.more() });
    k.paper('ca_waltz', 'doc', [.34, .945, -.12], k.root, { name: '래빗 등장 순서표', on: () => !me.demo });
    const q = this.qk = K('wz_panel', ...AT.panel, atan2(...AT.panel)); this.pan = panel(q); this.postQ = q.at(0, 0, 1.0); this.at = BREAKS.map(([, o]) => this.s.brk[o] ? 1 : 0);
    BREAKS.forEach(([name], i) => sp(q, 'wz_br' + i, this.pan.spots.br[i], .13, { name: `${name} 차단기`, on: () => !me.demo && !me.busyPanel, get verb() { return me.at[i] ? '내리기' : '올리기'; }, act: () => me.flip(i) }));
    sp(q, 'wz_volt', this.pan.spots.volt, .19, { get name() { return `전압 ${round(me.volt * 100)}%`; }, verb: '전압 올리기', on: () => !me.demo, act: () => me.raise(), more: () => me.live2 ? [['Q', '방전', () => me.fire()]] : [] });
    sp(q, 'wz_red', this.pan.spots.red, .17, { name: '방전 단추', verb: '누르기', on: () => !me.demo, act: () => me.fire(), more: () => [] });
    // 접점 팔과 전선. 전선은 땅을 따라 제어판에서 회전판 가장자리까지 간다
    const n = [sin(PA), cos(PA)], c = this.ck = K('wz_contact', n[0] * 14.35, n[1] * 14.35, PA), base = c.root.position.y, L = []; for (let r = 14.45; r <= 18.25; r += .38) L.push([.12 * sin(r * 2.1), y(n[0] * r, n[1] * r) - base + .035, r - 14.35]); this.arm = contact(c, L); this.armA = 0; this.tip = () => c.at(0, .7, -.5);
    // 공연장 무대의 벨트, 사진 구역의 보관함
    if (g.story) { const b = place(SHOW, 1.15, .45, 1.0), kb = C.kit('wz_belt', b[0], g.world.ground(b[0], b[2], GROUND + 1.2)?.y ?? 3.54, b[2], SHOW.yaw + .4, { range: 40, ruin: 1 }); kb.item('ca_belt', 'took', [0, .005, 0], kb.root, { on: () => !me.s.belt }); this.beltAt = b; }
    const p = place(PHOTO, 2.35, 0, 1.25), kc = this.kc = K('wz_case', p[0], p[2], PHOTO.yaw - .25); this.box = cabinet(kc); this.lid = this.s.lid ? 1 : 0; this.caseAt = kc.at(0, 0, 1.1); if (g.story) kc.item('ca_cd', 'took', [0, .69, -.05], kc.root, { on: () => me.lid > .6 }); const cd = g.spots.at(-1); if (g.story) { const act = cd.act; cd.act = () => { act(); if (me.i === READY) me.to(OWNED); }; }
    sp(kc, 'wz_case', [0, .86, .24], .4, { name: 'CD 보관함', on: () => !me.lid && !me.demo && !!g.story, get verb() { return me.ready ? '열기' : '조사하기'; }, act: () => { if (!me.live) { kc.sound('lock', { cut: 2, gain: .4 }); return g.say('전자식 잠금이다. 전기가 들어오지 않는다.', 3.5); } if (!me.ready) { kc.sound('lock', { cut: 2, gain: .4 }); return g.say(`등 두 개가 모두 초록이어야 열린다. ${!me.s.belt && !me.live2 ? '재생 장치와 뒤편 제어판이 둘 다 멈춰 있다.' : me.s.belt ? '뒤편 제어판의 차단기가 내려가 있다.' : '재생 장치에 벨트가 없다.'}`, 5); } me.s.lid = 1; g.dirty(); kc.sound('lock', { cut: 1, gain: .7 }); kc.sound('squeak', { from: [0], gain: .3, rate: 1.2, delay: .25 }); } });
    this.solids = [k, q, kc].flatMap(v => v.colliders);
    this.waltz = g.loop('waltz', { bus: 'alarm', ref: 9, roll: 1.05, send: .6, solid: false, vary: 0, whole: true }).at(0, 7.6, 0); this.bad = g.loop('waltz_bad', { bus: 'alarm', ref: 9, roll: 1.05, send: .7, solid: false, vary: 0, whole: true }).at(0, 7.6, 0); this.buzz = g.loop('motor', { bus: 'machine', ref: 4, solid: false, tone: 3200 }).at(...Object.values(q.at(0, .8, 0)));
    this.bar = $('waltz'); if (this.bar && !g.story) { const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.id = id; b.onclick = () => { fn(); b.blur(); }; return b; }; this.chips = STEPS.map(([id, name], n) => mk(id, `${n + 1} ${name}`, () => this.play(n))); this.loopB = mk('loop', '반복', () => { this.demo.loop = !this.demo.loop; this.sync(); }); this.line = document.createElement('p'); const row = document.createElement('div'); row.append(...this.chips, this.loopB, mk('mine', '직접 해 보기', () => this.mine()), mk('close', '닫기', () => this.close())); this.bar.replaceChildren(this.line, row); }
  }
  snd(k, name, o = {}) { const p = k.at(0, .8, .1); return this.g.shot(name, { ...p, bus: 'machine', ref: 4, gain: .7, solid: false, send: .4, ...o }); }

  // ── 1 준비, 2~3 재생 장치 ──
  get verb() { const g = this.g; if (!this.live) return '조사하기'; if (!this.s.belt) return g.story && !g.has('ca_belt') ? '조사하기' : '벨트 끼우기'; if (this.i === READY) return g.story ? '조사하기' : 'CD 넣기'; return this.i === OWNED ? 'CD 넣기' : this.i === LOADED ? '음악 재생' : this.i <= PANEL ? '음악 끄기' : '조사하기'; }
  more() { return this.i === LOADED && this.live && !this.again ? [['Q', 'CD 꺼내기', () => this.eject()]] : []; }
  use() {
    const g = this.g, k = this.pk; if (this.again) return; if (!this.s.met && this.live) { this.s.met = 1; g.dirty(); g.ui.refresh?.(); }
    if (!this.live) { this.snd(k, 'switch', { cut: 0, gain: .4 }); return g.say('음악 재생 장치다. 전기가 들어오지 않아 화면이 꺼져 있다.', 4); }
    if (!this.s.belt) { if (g.story && !g.has('ca_belt')) { this.snd(k, 'motor', { gain: .4, rate: 1.7, length: .8, fadeOut: .3 }); return g.say('모터는 도는데 음반이 돌지 않는다. 구동 벨트가 없다. 음향 장비가 있는 공연장 쪽에 남은 것이 있을지도 모른다.', 6); } if (g.story) g.spend('ca_belt'); this.s.belt = 1; g.dirty(); this.snd(k, 'lock', { cut: 1, gain: .6 }); this.snd(k, 'disc', { cut: 3, gain: .8, delay: .4 }); return g.say(this.live2 ? '벨트를 걸었다. 도르래가 매끄럽게 돈다.' : '벨트를 걸었다. 도르래가 돈다. 화면에 "뒤편 제어판 차단기 내려감"이라고 뜬다.', 5); }
    if (this.i === READY && g.story) { this.snd(k, 'disc', { cut: 0, gain: .7 }); this.peep = 1.2; g.after(1.3, () => this.snd(k, 'disc', { cut: 2, gain: .6 })); return g.say(this.ready ? 'CD가 없으면 아무 소리도 나지 않는다. 사진 구역의 보관함을 열 수 있을 것이다.' : 'CD가 없다. 보관함은 뒤편 제어판까지 살아 있어야 열린다.', 5); }
    if (this.i <= OWNED) return this.insert(); if (this.i === LOADED) return this.start(); if (this.i <= PANEL) return this.stop('껐다'); g.say('단추가 말을 듣지 않는다. 음반이 멋대로 돌고 있다.', 3.5);
  }
  insert() {
    const g = this.g, k = this.pk; if (this.i === READY) { if (g.story) return false; this.to(OWNED); } if (this.i !== OWNED) return false; if (!this.ready) { this.snd(k, 'switch', { cut: 0, gain: .7, rate: .7 }); g.say('화면에 "제어판 확인"이라고 뜨고 트레이가 열리지 않는다. 뒤편 제어판의 차단기가 내려가 있다.', 5); return false; }
    if (g.story) { if (!g.has('ca_cd')) return false; g.spend('ca_cd'); } this.dev.press(0); this.snd(k, 'disc', { cut: 0, gain: .9 }); this.snd(k, 'disc', { cut: 1, gain: .9, delay: 1.0 }); this.snd(k, 'disc', { cut: 2, gain: .9, delay: 1.6 }); this.feed = 0; this.s.left = WALTZ.song; this.to(LOADED); g.after(2.9, () => this.i === LOADED && g.say('CD가 들어갔다. 이제 재생할 수 있다. 멀리까지 들릴 것이다.', 4.5)); return true;
  }
  eject() { if (this.i !== LOADED || this.feed !== undefined) return false; const g = this.g; this.snd(this.pk, 'disc', { cut: 0, gain: .8 }); this.snd(this.pk, 'disc', { cut: 2, gain: .7, delay: 1.3 }); this.peep = 1.2; if (g.story) { g.give('ca_cd'); this.back(OWNED); } else this.back(READY); return true; }
  // 음악을 튼다. CD가 들어 있고 두 장치가 모두 살아 있어야 한다
  start() { const g = this.g; if (this.i !== LOADED) { g.say('CD가 없다.', 3); return false; } if (this.feed !== undefined) return false; if (!this.ready) { this.snd(this.pk, 'switch', { cut: 0, gain: .7, rate: .7 }); g.say('뒤편 제어판의 차단기가 내려가 있다. 회전목마가 돌지 않는다.', 4); return false; } if (this.C.s.gear || this.C.testing || this.C.riding) { g.say('조작실에서 회전목마를 돌리고 있다. 멈춘 뒤에 틀어야 한다.', 3.5); return false; } this.dev.press(0); this.snd(this.pk, 'disc', { cut: 3, gain: .9 }); return this.to(PLAYING); }
  stop(why) { if (this.i < PLAYING || this.i > PANEL) return false; const m = this.m; this.dev.press(1); this.snd(this.pk, 'disc', { cut: 4, gain: .9 }); if (m && this.i >= HEARD) this.leave('music'); this.quiet(1.4); this.s.left = why === '끝' ? WALTZ.song : max(40, this.s.left); this.back(LOADED, why); this.release(); if (why === '끝') this.g.say('곡이 끝났다. 회전목마가 천천히 멈춘다. 다시 틀 수 있다.', 4.5); return true; }
  // 음악이 멎는다. sec초에 걸쳐 느려지며 사라진다
  quiet(sec = 1) { for (const L of [this.waltz, this.bad]) { L.set(0, sec); L.speed(.5, sec); } this.beatAt = undefined; }
  release() { const C = this.C; if (C.job && C.job === this.job) { C.job = null; C.want = 0; C.rate = .09; C.haunt.rest(60); } this.job = null; for (const id of ['wz_a', 'wz_b', 'wz_c', 'wz_d']) this.g.unlight(id); this.lamps = this.lamp = null; }

  // ── 특수 제어판의 준비 ── 순서표대로(조명, 회전, 접점) 올려야 붙어 있는다
  flip(i) {
    const g = this.g, q = this.qk, o = BREAKS[i][1], s = this.s; if (!this.live) { this.snd(q, 'switch', { cut: 0, gain: .5 }); return g.say('차단기가 헐겁게 움직이기만 한다. 전기가 들어오지 않는다.', 3.5); } if (this.on) return g.say('회전목마가 도는 동안에는 차단기가 움직이지 않는다.', 3); if (this.trip) return;
    if (this.at[i]) { this.at[i] = 0; s.brk[o] = 0; g.dirty(); this.snd(q, 'switch', { cut: 2, gain: .7, rate: .8 }); return; } const n = s.brk.filter(v => v).length; this.at[i] = 1; this.snd(q, 'switch', { cut: 2, gain: .9, rate: 1 + n * .1 }); g.noise(9);
    if (o !== n || s.brk.some((v, k) => k < o && !v)) { this.trip = 1; g.after(.35, () => { this.trip = 0; this.at = [0, 0, 0]; s.brk = [0, 0, 0]; g.dirty(); g.ui.refresh?.(); this.snd(q, 'zap', { from: [0, 1, 2, 3], gain: .9 }); this.snd(q, 'clang', { cut: 2, gain: .6 }); const p = q.at(0, .95, .1); g.rides.sparks(p.x, p.y, p.z, 16); g.noise(24); this.tell('순서 오류 · 모두 차단', 3, 1); g.say(g.state.docs?.includes('ca_waltz') ? '차단기가 전부 떨어졌다. 순서표에 적힌 차례가 있었다.' : '차단기가 전부 떨어졌다. 올리는 순서가 있는 것 같다. 재생 장치 옆에 놓인 순서표에 적혀 있을지도 모른다.', 5); }); return; }
    s.brk[o] = 1; g.dirty(); g.ui.refresh?.(); this.snd(q, 'motor', { from: [0], gain: .4, rate: .7 + n * .2, length: 1.2, fadeOut: .4 }); if (this.live2) { this.snd(q, 'ring', { cut: 0, gain: .4, rate: 1.5, length: 1 }); g.say(s.belt ? '제어판이 살아났다. 사진 구역 쪽에서 잠금이 풀리는 소리가 났다.' : '제어판이 살아났다. 남은 것은 앞쪽 재생 장치다.', 5); }
  }

  // ── 6 제어판 ── 손잡이로 실제 전압을 올리고, 래빗이 접점 구간을 지날 때 방전한다
  get busyPanel() { return this.i >= PLAYING && this.i < DONE; }
  get angle() { const b = this.m?.body; return b ? wrap(atan2(b.x, b.z) - PA) : 9; } get inArc() { const a = this.angle; return this.i >= ABOARD && this.i <= PANEL && a > WALTZ.arc[0] && a < WALTZ.arc[1]; }
  tell(text, sec = 2.6, bad = 0) { this.note = text; this.noteFor = this.g.time + sec; this.bad2 = bad; this.drawIn = 0; }
  raise() {
    const g = this.g, q = this.qk; if (!this.live2) { this.snd(q, 'switch', { cut: 0, gain: .5 }); return g.say(this.live ? '바늘이 움직이지 않는다. 차단기 셋이 모두 올라가 있어야 한다.' : '제어판이 죽어 있다. 전기가 들어오지 않는다.', 4); } if (this.i >= OPERATED && this.i < DONE) return; this.volt += WALTZ.step; this.crankTo = (this.crankTo ?? 0) + PI * .7; this.snd(q, 'ratchet', { from: [0, 1, 2], gain: .6, rate: .8 + this.volt * .6 }); g.noise(10);
    if (this.volt > 1) { this.volt = .25; this.snd(q, 'zap', { from: [0, 1, 2, 3], gain: 1 }); this.snd(q, 'clang', { cut: 0, gain: .7 }); const p = q.at(.13, 1, .1); g.rides.sparks(p.x, p.y, p.z, 22); this.tell('과전압 차단', 2.6, 1); g.say('전압이 넘쳐 끊어졌다. 바늘이 초록 구간에 있을 때 멈춰야 한다.', 4); this.sus += .12; }
  }
  fire() {
    const g = this.g, q = this.qk; if (this.i >= OPERATED && this.i < DONE || this.cool > g.time) return false; this.pan.red.position.y = -.025; g.after(.2, () => { this.pan.red.position.y = 0; }); this.snd(q, 'switch', { cut: 2, gain: 1, rate: .7 }); const why = !this.live2 ? '전원이 없습니다' : this.i < PLAYING ? '회전목마가 멈춰 있습니다' : this.i < PANEL ? '회전판에 실린 무게가 없습니다' : this.volt < WALTZ.volt ? '전압이 모자랍니다' : !this.inArc ? '접점 구간이 비어 있습니다' : '';
    if (why) { this.cool = g.time + 1.2; this.tell('방전 실패 · ' + why, 3, 1); this.snd(q, 'zap', { from: [0, 1, 2, 3], gain: .6, rate: 1.2 }); if (this.live2 && this.volt > .3) { const p = this.tip(); g.rides.sparks(p.x, p.y, p.z, 18); this.arcs.bolt(p, { x: p.x + rnd(-.4, .4), y: p.y + .8, z: p.z + rnd(-.4, .4) }, { life: .2 }); this.volt *= .5; if (this.i === PANEL) { this.sus += .2; this.m.cock = pick([-1, 1]); } } g.noise(20); g.say(`방전 실패. ${why}.`, 3.2); return false; }
    return this.to(OPERATED);
  }

  began = {
    [PLAYING]() {
      const g = this.g, C = this.C; this.sus = 0; this.callIn = 1.2; this.comeIn = 5; this.song = 0; this.beatAt = g.time + .9; this.waltz.speed(.55, 0); this.waltz.set(.95, .5); this.bad.set(0, .1); C.haunt.clear(); C.haunt.rest(90); this.job = C.drive({ sec: 1e9, top: WALTZ.top, up: 5, music: 0 }); this.hold2 = 1; this.lamps = [0, 1, 2].map(i => { const a = i * TAU / 3 + .35; return g.light('wz_' + 'abc'[i], { x: sin(a) * 9, y: 8.1, z: cos(a) * 9, color: [0xffd9a0, 0xffb08a, 0xffe6c0][i], power: 0, own: 1 }); });
      if (g.story && !this.told1) { this.told1 = 1; g.after(2.5, () => this.i >= PLAYING && this.i < ABOARD && g.say('낡은 왈츠가 흘러나온다. 회전목마가 박자에 맞춰 돌기 시작한다. 눈에 띄지 않는 곳에서 기다리자.', 6)); }
    },
    [HEARD]() { const m = this.m, g = this.g; m.staged = true; m.halt?.(); this.calmOthers(); this.rest(); this.ph = 'hear'; this.pt = 0; m.sing('rabbit_cloth', { gain: 1, rate: 1.5, ref: 9 }); this.saw = 0; },
    [COMING]() { const m = this.m, g = this.g; m.enter('lured'); m.looks = true; this.lamp = g.light('wz_d', { x: m.body.x, y: m.body.y + 4, z: m.body.z, color: 0xffcf96, power: 0, own: 1 }); m.life = min(m.life, m.limit - 220); g.sound.hunt(0, 0, false, m.id); this.ph = 'far'; this.pt = 0; this.view = this.vantage(m); this.gone = 0; this.stuckFor = 0; if (g.story) g.hint('waltz_in', '음악 사이로 발소리가 섞인다. 래빗이 오고 있다. 뛰거나 불을 비추지 말고 기다리자.'); },
    [ABOARD]() { const m = this.m, g = this.g; this.sus = max(0, this.sus * .5); this.rest(); g.hint('waltz_on', '래빗이 올라탔다. 뛰면 이쪽을 알아챈다. 걸어서 뒤편 제어판으로 가자.'); this.next = rnd(3, 5); if (!g.voice?.speaking) m.sing('rabbit_laugh', { gain: .5, rate: .8, ref: 9, send: .9, delay: .8 }); },
    [PANEL]() { this.snd(this.qk, 'switch', { cut: 1, gain: .7 }); if (this.g.story) this.g.say('전압을 80 넘게 올리고, 래빗이 접점 구간을 지날 때 방전한다.', 5.5); },
    [OPERATED]() {
      const g = this.g, C = this.C, q = this.qk, t = this.tip(); this.tell('방전 개시', 9); this.hit = 0; g.voice?.hush(.15); this.s.bout = 0; this.snd(q, 'motor', { from: [0], gain: 1, rate: 1.4, length: 2.2, fadeOut: .5, ref: 8 }); g.shot('zap', { ...t, cut: 6, gain: .9, ref: 14, solid: false, bus: 'alarm' }); g.shot('clang', { ...t, cut: 1, gain: .9, rate: .7, ref: 14, solid: false, bus: 'machine' }); this.m.fixed = true;
      // 래빗을 제어판 쪽 기둥 사이에 세운다. 한 번 울컥 빨라졌다가 접점 팔이 붙으면서 급히 멈춘다
      const a = atan2(this.m.body.x, this.m.body.z); let c = Math.ceil((a + .3) / GAP - .3) * GAP; while (c - a < .3) c += GAP; this.goal = this.C.M.rot + max(.3, c - .1 - a); if (this.job) this.job.steer = () => { const rem = this.goal - C.M.rot; return rem < .004 ? 0 : min(.6, sqrt(1.1 * rem)); };
    },
    [SHOCK]() { const m = this.m, g = this.g, b = m.body; this.hit = 1; m.act = 'spot'; this.next = 0; const p = { x: b.x, y: b.y + 1.3, z: b.z }; g.shot('zap', { ...p, cut: 4, gain: 1.25, ref: 16, solid: false, bus: 'alarm', vital: true }); g.voice?.cry('shock'); g.quake = max(g.quake ?? 0, 1.5 * max(.3, 1 - m.d / 40)); g.scares.hit(.7); g.rides.sparks(p.x, p.y, p.z, 60); g.rides.sparks(p.x, p.y + .9, p.z, 30); this.bad.speed(.9, 0); this.bad.set(.5, .5); this.waltz.set(.25, .8); this.waltz.speed(.78, 1.2); },
    [MORPH]() { this.transform(); },
    [MUTATED]() { const m = this.m, g = this.g; this.loose(m); m.rage = 1; m.rg = null; g.mut.tune(m); m.life = 0; m.limit = max(m.limit, 240); this.power = 1; this.last = { ...g.player.body }; this.quiet(.9); this.g.shot('disc', { ...this.pk.at(0, .8, 0), cut: 4, gain: .8, ref: 9, solid: false, bus: 'machine' }); this.hold2 = 0; if (this.C.job === this.job) this.release(); this.twist(0); this.rest(); },
    [CHASE]() { const m = this.m, g = this.g, b = m.body; m.sing('rage_rabbit', { cut: 1, gain: 1.35, ref: 22, solid: false, raw: true, vital: true }); g.shot('zap', { x: b.x, y: b.y + 1, z: b.z, cut: 4, gain: .7, ref: 16, solid: false, bus: 'alarm', vital: true }); g.quake = max(g.quake ?? 0, .7 * max(0, 1 - m.d / 40)); this.music ??= g.loop('hunt_rabbit', { bus: 'alarm', solid: false, ref: 9, send: .2, gain: 0, whole: true, vary: 0 }); this.music.set(.7, .5); g.warnRun('곧게 덮쳐 온다. 옆으로 피하고 기둥을 사이에 두어야 한다'); this.calm = 0; },
    [DONE]() { const g = this.g, m = this.m; this.music?.set(0, 2.5); if (m) { m.rage = 0; this.loose(m); if (m.live && m.mode !== 'grab') { g.mut.tune(m); m.life = max(m.life, m.limit - 12); } } this.m = null; g.events?.rest(50); g.cast?.rest(90); g.scares.rest(40); if (g.story) { g.save?.(); g.after(3, () => g.say('전기 튀는 소리가 멀어졌다. 회전목마의 가운데 기둥에서 딸깍 소리가 났다.', 6)); g.after(3, () => g.shot('lock', { x: 0, y: 5.3, z: 3, cut: 1, gain: .8, ref: 9, solid: false, bus: 'machine' })); } },
  };
  rest() { const g = this.g; g.scares.rest(120); g.events?.rest(90); g.cast?.rest(120); if (g.stalker && !g.stalker.live) g.events.huntIn = max(g.events.huntIn ?? 0, 140); }
  loose(m) { m.staged = m.aboard = false; m.fixed = false; const a = m.actor; if (a) { a.glue = false; const w = a.wreck; if (!a.puppet) { w.tremor = w.spark = 0; } } }
  calmOthers() { const g = this.g; for (const o of g.prowl.all()) if (o !== this.m && !o.tracking && o.hiddenAt?.(o.body)) o.vanish(); }
  sight(m) { const g = this.g, b = m.body, p = g.player.body; return !g.hidden && m.d < 70 && clear(g.world, { x: b.x, y: b.y + 1.9, z: b.z }, { x: p.x, y: p.y + 1.45, z: p.z }, { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .2 }); }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g, C = this.C, m = this.m; if (this.old) { for (const c of this.solids) c.enabled = false; return; } if (this.solids[0].enabled === false) for (const c of this.solids) c.enabled = true; this.t += dt; this.devices(dt); this.arcs.update(dt, g.eye); if (this.again) return this.resumed(dt); if (this.demo) this.watch(dt); if (m?.live && m.rage) this.residue(dt, m);
    if (this.volt > 0 && this.i < OPERATED) this.volt = max(0, this.volt - WALTZ.leak * dt); if (this.on || this.i === LOADED) this.pulse(dt); if (this.i >= PLAYING && this.i <= PANEL) { if (C.job !== this.job) return this.stop('멈춤'); C.haunt.rest(20); if (!g.frozen) this.s.left -= dt; if (this.s.left <= 0) return this.stop('끝'); if (this.i >= HEARD && (this.restIn = (this.restIn ?? 0) - dt) < 0) { this.restIn = 20; this.rest(); } }
    if (this.i >= HEARD && this.i < DONE && (!m || !m.live) && !g.frozen) return this.lostHim(); if (g.events?.ending && this.i >= HEARD && this.i < DONE) return this.lostHim(); this[['none', 'none', 'none', 'calling', 'hearing', 'coming', 'aboard', 'panel', 'braking', 'shocking', 'changing', 'mutated', 'raging', 'none'][this.i]](dt, m);
  }
  none() {}
  // 래빗이 사라졌다(붙잡힌 뒤, 멀리 떠난 뒤). 변이하기 전이면 음악으로 다시 부르고, 변이한 뒤에는 한 번 더 온다
  lostHim() { const g = this.g, m = this.m; if (m) { this.loose(m); m.rage = 0; } if (this.i >= MORPH) { if (g.evolve.of(m)) g.evolve.stop(); this.quiet(1); this.release(); this.twist(0); this.music?.set(0, 1.5); this.hold2 = 0; while (this.i < CHASE) this.i++; this.s.bout = (this.s.bout ?? 0) + 1; if (this.demo) return this.done(); if (this.s.bout >= 2 || g.events?.ending) return this.to(DONE); this.back(MUTATED, '다시'); this.m = null; this.again = MUTATED; this.wait = g.time + 14; g.after(13, () => this.again === MUTATED && g.say('래빗은 아직 회전목마 근처를 뒤지고 있다. 곧게 달려들 때 옆으로 비켜야 한다.', 5.5)); return; } this.m = null; if (this.i >= OPERATED) { this.quiet(1); this.release(); return this.back(LOADED, '사라짐'); } this.back(PLAYING, '사라짐'); this.comeIn = 14; }

  // 박자. 음악이 시작된 때부터 센다. 마디의 첫 박이 가장 세다
  get beat() { const t = this.g.time - (this.beatAt ?? 0); if (this.beatAt === undefined || t < 0) return 0; const u = t % WALTZ.beat / WALTZ.beat, k = Math.exp(-u * 4.2) + .35 * (Math.exp(-((u * 3 + 2) % 3) * 3) * (u > .33 ? 1 : 0) + Math.exp(-((u * 3 + 1) % 3) * 3) * (u > .66 ? 1 : 0)); return min(1, k); }
  // 조명과 회전이 음악을 따른다
  pulse(dt) {
    const g = this.g, i = this.i, soft = comfort.steady || comfort.soft, bad = i >= OPERATED && i < MUTATED, k = i >= PLAYING && i <= PANEL ? this.beat : 0; this.song += dt; if (i >= PLAYING && i <= PANEL && this.song > .7 && this.hold2 === 1) { this.hold2 = 2; this.waltz.speed(1, 1.6); }
    if (this.job && i <= PANEL) this.job.top = WALTZ.top * (1 + .22 * (k - .35)); let want = 1; if (bad) { const t = this.storm2 ?? 0, n = J2(t * 2.7), dark = g.evolve.scene?.id === 'waltz' && ['dark'].includes(g.evolve.scene.step); want = dark ? .03 : soft ? .45 : n > .45 ? .95 : .12; this.storm2 = t + dt; } else if (i >= PLAYING && i <= PANEL) want = soft ? .85 : .55 + .6 * k; else if (i >= MUTATED && i < DONE) want = .3;
    this.glow += clamp(want - this.glow, -dt * (bad ? 12 : 3.2), dt * (bad ? 12 : 9)); this.dim(this.glow); if (this.lamps) this.lamps.forEach((L, n) => { L.color = bad ? 0x9cc8ff : [0xffd9a0, 0xffb08a, 0xffe6c0][n]; const to = i <= PANEL && i >= PLAYING ? soft ? 1 : .55 + 1.1 * k * (floor((g.time - (this.beatAt ?? 0)) / WALTZ.beat) % 3 === n ? 1.25 : .55) : bad ? want * 1.3 : 0; L.power += (to - L.power) * min(1, dt * 14); if (!n && i >= OPERATED && this.m) { const b = this.m.body, a = atan2(b.x, b.z) + .16; Object.assign(L, { x: sin(a) * 14.9, y: b.y + 2.3, z: cos(a) * 14.9 }); L.power = i <= SHOCK ? 1.1 + 1.1 * want : 0; } });
  }

  // 3 음악이 나온다. 래빗만 이 곡에 반응한다. 근처에 없으면 보이지 않는 먼 곳에서 걸어온다
  calling(dt) {
    const g = this.g, m = this.rabbit; if (!m || this.demo && this.demo.at < 2) return; if (g.evolve.on || g.frozen || g.flag?.('ended')) return; if (!m.ready) { if (m.failed) { if (g.story && this.t > 25) { this.s.left = 0; this.log.push([g.time, 'NO MODEL']); this.quiet(1); this.release(); this.i = CHASE; this.to(DONE); } return; } if (!m.live) m.load(); return; }
    if (!m.live) { if ((this.comeIn -= dt) > 0 || g.prowl.all().some(o => o.live && (o.tracking || o.d < 25))) return; this.comeIn = .6; this.calmOthers(); if (g.cast?.active || g.stalker?.live) return; this.come(m, 40, 60); return; }
    if (m.mode === 'perch') { if (this.t > 4) { g.flick = .4; m.vanish(); } return; } if ((this.callIn -= dt) > 0) return; this.callIn = 1.6; if (!KNOWS.has(m.mode) || m.air || (this.deaf ?? 0) > g.time) return;
    m.fresh = null; m.hear({ r: WALTZ.loud, at: { x: 0, y: DECK + 1, z: 0 }, kind: 'music' }); if (m.fresh?.kind === 'music') { this.m = m; this.heard = m.fresh; this.to(HEARD); }
  }
  come(m, r0, r1) { const g = this.g, p = g.player.body; for (let i = 0; i < 9; i++) { const a = rnd(0, TAU), r = rnd(r0, r1), q = g.nav.at({ x: sin(a) * r, y: 3.5, z: cos(a) * r }, 2); if (!q || q.tight || !m.hiddenAt(q) || hypot(q.x - p.x, q.z - p.z) < 18 || g.sound.space.building(q) || !g.nav.now(q, { x: sin(a) * 16, y: 4, z: cos(a) * 16 }, { limit: 7000 }).reached) continue; m.appear({ x: q.x, y: q.y, z: q.z }, 'idle', { life: 0, yaw: rnd(-PI, PI) }); m.limit = max(m.limit ?? 0, 300); m.home = { x: q.x, y: q.y, z: q.z }; this.from = [+q.x.toFixed(1), +q.z.toFixed(1)]; return true; } return false; }

  // 4 감지: 멈춰 서서 귀를 세우고 소리가 난 쪽으로 몸을 돌린다. 두뇌의 평소 듣기(alert)가 그대로 맡는다
  hearing(dt, m) { if (m.tracking) return this.cancel('chase'); if (this.t < 2.6) { if (m.mode === 'alert' || m.mode === 'probe') { m.cock = sin(this.t * 2.2) * .8; if (m.mode === 'probe' && this.t < 2) m.enter('alert', { goal: { ...this.heard }, go2: false, for: 3 }); } return; } this.to(COMING); }
  // 멀리서 한 번 모습을 드러낼 자리: 플레이어에게 보이면서 회전목마에서 24~30m
  vantage(m) { const g = this.g, a0 = atan2(m.body.x, m.body.z), r0 = hypot(m.body.x, m.body.z); if (r0 < 27) return null; let best = null, bs = 1e9; for (const o of [0, .2, -.2, .4, -.4, .65, -.65, .9, -.9]) for (const r of [27, 24, 30]) { const q = g.nav.at({ x: sin(a0 + o) * r, y: 3.5, z: cos(a0 + o) * r }, 1); if (!q || q.tight) continue; const see = clear(g.world, g.eye, { x: q.x, y: q.y + 1.6, z: q.z }, { skip: c => c.id === 'play' || c.r < .2 }), s = abs(o) * 2 + (see ? 0 : 6) + max(0, 14 - hypot(q.x - g.eye.x, q.z - g.eye.z)); if (s < bs) { bs = s; best = { x: q.x, y: q.y, z: q.z }; } } return best; }
  // 두뇌가 부른다 (brain.js의 lured, aboard)
  lead(m, dt) { if (m !== this.m) return m.calmDown(); if (this.i === COMING) return this.hop ? this.leap(m, dt) : this.walkIn(m, dt); if (this.i >= ABOARD && this.i <= SHOCK) this.ride(m, dt); }
  // 5 접근: 멀리 서서 회전목마를 바라보다가, 몇 걸음 걷고 멈춰 듣기를 되풀이하며 다가온다
  walkIn(m, dt) {
    const b = m.body, L = hypot(b.x, b.z); if (this.lamp) { Object.assign(this.lamp, { x: b.x * .93, y: b.y + 3.6, z: b.z * .93 }); this.lamp.power += ((L > 17 ? this.ph === 'look' ? 1.5 : .75 : 0) - this.lamp.power) * min(1, dt * 1.6); } const face = () => m.face(atan2(-b.x, -b.z), dt); this.pt += dt; m.act = 'watch'; m.gaze = { x: 0, y: 6, z: 0 }; const was = { x: b.x, z: b.z }, move = (q, v) => { const r = m.travel(q, v, dt); this.stuckFor = hypot(b.x - was.x, b.z - was.z) < .3 * dt ? this.stuckFor + dt : max(0, this.stuckFor - dt); return r; };
    if (this.ph === 'far') { if (!this.view) { this.ph = 'walk'; this.pt = 0; return; } if (move(this.view, m.k.probe * 1.3) || this.pt > 25) { this.ph = 'look'; this.pt = 0; m.halt(); } return; }
    if (this.ph === 'look') { face(); const q = this.pt; m.cock = q < .7 ? 0 : q < 1.7 ? .95 : -.8; m.stoop = q > 2.2 ? .35 : 0; if (q > .8 && !this.saw) { this.saw = 1; if (!this.g.voice?.speaking) m.sing('rabbit_laugh', { gain: .55, rate: .82, ref: 12, send: 1 }); } if (q > 3) { this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(1.2, 1.8); } return; }
    if (this.ph === 'stop') { face(); m.stoop = .25; if (this.pt > this.stopFor) { this.ph = 'walk'; this.pt = 0; this.walkFor = rnd(1.1, 2); m.stoop = 0; } return; }
    const a = atan2(b.x, b.z), q = { x: sin(a) * RING, y: 4, z: cos(a) * RING }; if (move(q, m.k.probe * (L > 21 ? 1.35 : 1))) { this.hop = { st: 'run', a, r: L, t: 0, v: m.v }; m.enter('aboard'); m.looks = true; return; } if (this.pt > (this.walkFor ??= 2) && L > 17.5) { this.ph = 'stop'; this.pt = 0; this.stopFor = rnd(.6, 1.3); m.halt(); m.cock = pick([-.9, .9]); if (!this.g.voice?.speaking) m.sing('rabbit_breath', { gain: .8, rate: .85, ref: 6 }); }
  }
  coming(dt, m) {
    if (m.tracking) return this.cancel('chase'); if (this.hop) return; const g = this.g, p = g.player.body; const saw = !this.demo && !g.hidden && (m.d < 3 || m.d < WALTZ.wary && cos(m.head - atan2(p.x - m.body.x, p.z - m.body.z)) > .35) && this.sight(m); if (saw || this.stuckFor > 10 || this.t > 90) this.cancel(saw ? 'seen' : 'stuck');
  }
  // 음악을 잊는다. 음악은 계속 나오므로 놓치고 나면 다시 듣고 온다
  cancel(why) { const m = this.m, g = this.g; this.log.push([+g.time.toFixed(2), 'CANCEL ' + why]); g.unlight('wz_d'); this.lamp = null; this.loose(m); this.hop = null; if (why !== 'chase') { m.enter('alert', { goal: null, go2: false, for: .6 }); if (why === 'seen') m.spotted(true); } this.deaf = g.time + (why === 'stuck' ? 3 : 8); this.back(PLAYING, why); this.m = null; if (why === 'seen') g.hint('waltz_seen', '들켰다. 음악이 나오는 동안 따돌리면 다시 회전목마로 갈 것이다.'); }

  // 6 탑승: 판과 나란히 달리다가, 기둥 사이로 뛰어올라 바깥 통로에 선다
  leap(m, dt) {
    if (this.lamp) { this.g.unlight('wz_d'); this.lamp = null; } const H = this.hop, b = m.body, g = this.g, w = this.C.w; H.t += dt; m.act = 'watch'; m.gaze = null; m.moved = m.faced = true; const go = max(abs(w), .085);
    if (H.st === 'run') { H.w = (H.w ?? min(go, H.v / RING)) + clamp(go - (H.w ?? 0), -dt * .2, dt * .2); H.a += H.w * dt; H.r += clamp(RING - H.r, -dt * 1.2, dt * 1.2); const y = g.world.ground(sin(H.a) * H.r, cos(H.a) * H.r, b.y + .6)?.y ?? 4; Object.assign(b, { x: sin(H.a) * H.r, y, z: cos(H.a) * H.r }); const want = H.a + PI / 2 + .25; m.yaw += wrap(want - m.yaw) * min(1, dt * 7); const T = .62, land = H.a + H.w * T * .5, gap = round(land / GAP) * GAP; if (H.t > 1.1 && abs(land - gap) < .03 + H.w * dt) { Object.assign(H, { st: 'jump', t: 0, T, a0: H.a, y0: y }); m.aboard = true; m.sing('rabbit_cloth', { gain: 1.2, rate: 1.35, ref: 8 }); } return; }
    const k = clamp(H.t / H.T); H.a += mix(H.w, w, k) * dt; const r = mix(RING, SEAT, ease(k)); Object.assign(b, { x: sin(H.a) * r, y: mix(H.y0, DECK, k) + .62 * sin(k * PI), z: cos(H.a) * r }); m.yaw += wrap(H.a + PI * .75 - m.yaw) * min(1, dt * 6); m.stoop = .5 * sin(k * PI);
    if (k >= 1) { b.y = DECK; b.grounded = true; this.seat = H.a - this.C.M.rot; this.hop = null; const p = { x: b.x, y: DECK, z: b.z }; g.shot('squeak', { ...p, from: [0, 1], gain: .8, rate: .55, ref: 11, solid: false, bus: 'machine' }); g.shot('groan', { ...p, gain: .5, rate: .7, length: 1.6, fadeOut: .6, ref: 11, solid: false, bus: 'machine' }); g.shot('drop', { ...p, gain: .7, rate: .6, ref: 10, solid: false, bus: 'machine' }); this.C.w *= .72; this.sag = 1; this.to(ABOARD); }
  }
  // 판과 함께 돈다. 몸은 천천히 플레이어 쪽으로 돌고 고개는 떼지 않는다
  ride(m, dt) {
    const b = m.body, a = this.seat + this.C.M.rot, p = this.g.player.body, A = m.actor; Object.assign(b, { x: sin(a) * SEAT, y: DECK, z: cos(a) * SEAT, vy: 0, grounded: true }); m.aboard = true; m.v = m.spin = 0; m.moved = m.faced = true; m.yaw += this.C.w * dt; if (A) A.glue = true; if (this.i >= OPERATED) return; const want = atan2(p.x - b.x, p.z - b.z), out = a + clamp(wrap(want - a), -1.2, 1.2); m.yaw += clamp(wrap(out - m.yaw), -dt * .9, dt * .9); m.act = 'watch'; m.gaze = this.seen2 || this.demo ? null : { x: b.x + sin(a + sin(this.t * .5)) * 6, y: b.y + 1.5, z: b.z + cos(a + sin(this.t * .5)) * 6 }; m.stoop = .18 + .15 * sin(this.t * .7); if ((this.next -= dt) < 0) { this.next = rnd(2, 6); m.cock = Math.random() < .3 ? 0 : rnd(-1, 1); if (Math.random() < .5) m.sing(this.g.voice?.speaking ? 'rabbit_cloth' : pick(['rabbit_breath', 'rabbit_cloth']), { gain: .6, rate: rnd(.75, .95), ref: 5 }); }
  }
  // 올라탄 동안에도 보고 듣는다. 뛰거나, 불을 비추거나, 가까이 오면 알아챈다
  aboard(dt, m) {
    const g = this.g, p = g.player, v = hypot(p.vx, p.vz), see = this.seen2 = this.sight(m) && m.d < 45; if (!this.demo) { const lit = g.torchOn && g.lookDir && m.d < 26 && ((m.body.x - g.eye.x) * g.lookDir.x + (m.body.y + 1.4 - g.eye.y) * g.lookDir.y + (m.body.z - g.eye.z) * g.lookDir.z) / max(1, hypot(m.body.x - g.eye.x, m.body.y + 1.4 - g.eye.y, m.body.z - g.eye.z)) > .93; this.sus = clamp(this.sus + dt * (see ? (v > 5 ? .24 : v > 2.4 ? .03 : -.03) + (lit ? .05 : 0) + (m.d < 3.6 ? .4 : 0) : v > 5 && m.d < 14 ? .08 : -.06), 0, 1.2); if (this.sus > .55 && !this.warned) { this.warned = 1; m.sing('rabbit_breath', { cut: 1, gain: 1, ref: 8 }); g.say('래빗이 이쪽을 노려본다. 멈춰 서면 관심을 거둘지도 모른다.', 4); } if (this.sus < .2) this.warned = 0; if (this.sus >= 1) return this.leave('seen'); }
    if (this.i !== ABOARD) return; const q = this.postQ, b = p.body; if (hypot(b.x - q.x, b.z - q.z) < 1.7 && abs(b.y - q.y) < 1.6 && !(this.demo && this.t < 2.5)) this.to(PANEL);
  }
  panel(dt, m) { this.aboard(dt, m); }
  // 회전목마에서 뛰어내린다. seen = 플레이어를 알아봤다, music = 음악이 끊겼다
  leave(why) {
    const m = this.m, g = this.g, b = m.body, a = atan2(b.x, b.z), p = g.player.body; this.log.push([+g.time.toFixed(2), 'LEAVE ' + why]); this.loose(m); const boarded = this.i >= ABOARD || this.hop?.st === 'jump'; this.hop = null; if (boarded) { m.air = { vx: sin(a) * 4.4, vz: cos(a) * 4.4, vy: 3, soft: 1, pass: c => c.id === 'play' || c.type === 'cyl' && c.r < .3 && hypot(c.x, c.z) < 14.6 }; b.grounded = false; b.y += .05; m.sing('rabbit_cloth', { gain: 1.2, rate: 1.5, ref: 9 }); g.shot('squeak', { x: b.x, y: DECK, z: b.z, from: [1], gain: .6, rate: .7, ref: 9, solid: false, bus: 'machine' }); }
    m.eyes.reset(); m.home = { x: sin(a) * 24, y: 3.2, z: cos(a) * 24 }; m.life = min(m.life, m.limit - 60); if (why === 'seen') { m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; g.after(.95, () => { if (m.live && !m.tracking && !g.frozen && this.sight(m)) m.spotted(true); }); this.sus = 0; this.deaf = g.time + 9; this.back(PLAYING, why); this.m = null; g.say('알아챘다! 뛰어내린다.', 3); } else { m.enter('alert', { goal: { x: 0, y: DECK, z: 0, loud: .5 }, go2: false, for: 3 }); this.m = null; }
  }

  // ── 7 전기 ── 판이 접점 앞에서 급히 멈추고, 전류가 지붕을 타고 내려와 래빗을 붙든다
  braking(dt, m) {
    const g = this.g, t = this.t; this.volt = max(.5, this.volt - dt * .1); if (t < .5) this.C.rate = 1.2; this.ride(m, dt); m.act = 'watch'; m.gaze = null; m.cock = t > .4 ? 1 : 0; m.stoop = .5 * one(t, .2, .5); if (this.job) this.job.rate = 1.6; m.every('arc', dt, .25, .5, () => { const p = this.tip(), a = atan2(m.body.x, m.body.z) + rnd(-.5, .5); this.arcs.bolt(p, { x: sin(a) * 13.2, y: rnd(4.4, 7.6), z: cos(a) * 13.2 }, { life: .18, w: .03 }); g.rides.sparks(p.x, p.y, p.z, 7); g.shot('zap', { ...p, from: [0, 1, 2, 3], gain: .6, ref: 12, solid: false, bus: 'alarm' }); }, 0);
    this.waltz.speed(1 - .16 * one(t, .2, 1) + .07 * sin(t * 9), .1); m.every('groan', dt, .8, 1.2, () => g.shot('squeak', { x: m.body.x, y: 5, z: m.body.z, from: [0, 1, 3], gain: .9, rate: rnd(.45, .6), ref: 16, solid: false, bus: 'machine' }), .5); if (abs(this.C.w) < .004 && t > 1 || t > 5) this.to(SHOCK);
  }
  // 팔다리의 한 점
  bone(m, n) { const A = m.actor; return A ? A.at(n) : { x: m.body.x, y: m.body.y + 1.2, z: m.body.z }; }
  // 지붕과 기둥에서 몸으로 떨어지는 줄기
  strike(m, power = 1) { const g = this.g, a = atan2(m.body.x, m.body.z), o = rnd(-.45, .45), n = pick(['head', 'chest', 'handL', 'handR', 'earBL', 'earBR', 'hips']), from = Math.random() < .3 ? this.tip() : { x: sin(a + o) * 13.6, y: rnd(6.6, 8), z: cos(a + o) * 13.6 }; this.arcs.bolt(from, () => this.bone(m, n), { life: rnd(.16, .3), w: .045 * power, power }); const p = this.bone(m, n); g.rides.sparks(p.x, p.y, p.z, 4); }
  shocking(dt, m) {
    this.ride(m, dt); const g = this.g, w = m.actor?.wreck, t = this.t, calm = comfort.steady || comfort.gentle; m.act = 'spot'; m.gaze = null; m.stoop = 0; const y = this.howl(dt, m); if (w) { w.tremor = (.5 + .45 * y) * one(t, 0, .12); w.spark = calm ? .35 : .8; w.volt = max(w.volt ?? 0, .12 * one(t, 0, 1)); } if ((this.next -= dt) < 0) { this.next = calm ? .3 : .1; this.strike(m); } m.every('zap', dt, .35, .6, () => g.shot('zap', { ...m.facePoint(), from: [0, 1, 2, 3], gain: .75 - .35 * y, ref: 12, solid: false, bus: 'alarm' }), .3);
    if (t > 1.5 && (g.evolve.free(m, true) || t > 6)) this.to(MORPH);
  }
  // 비명의 세기(0~1)만큼 화면과 몸이 떨린다. 소리가 끊기는 순간에는 떨림도 끊긴다. 전기 소리는 그동안 물러난다
  howl(dt, m) { const g = this.g, y = g.voice?.howl ?? 0; if (y > .05) { const k = comfort.gentle ? .5 : 1, n = max(.25, 1 - m.d / 40); g.quake = max(g.quake ?? 0, .75 * y * n * k); if ((this.howlIn = (this.howlIn ?? 0) - dt) < 0) { this.howlIn = rnd(.3, .6); g.scares.hit(.22 * y * n * k); m.cock = -(sign(m.cock) || 1); } } return y; }
  // 4차 변이. 기록은 먼저 남고, 같은 자리에서 같은 몸이 이어서 변한다
  transform() { const g = this.g, m = this.m, s = g.mut.rec('rabbit'), was = s.stage, b = m.body, a = atan2(b.x, b.z); m.aboard = false; m.actor.glue = false; m.air = null; this.stormT = 0; g.mut.leap(m, s, { ride: 'carousel', scene: 'waltz', kind: 'shock', at: { from: max(1, was), volt0: m.actor.wreck.volt ?? 0 }, dir: [sin(a), cos(a)] }); }
  changing(dt, m) { if (m.mode === 'evolve' || this.g.evolve.on) return; this.to(MUTATED); }
  // 변이하는 동안의 전기. 몸이 바뀌는 순간마다 세게 떨어진다 (evolve.js의 STAGE.waltz가 매 프레임 부른다)
  storm(E, dt) {
    const g = this.g, m = E.m, w = m.actor.wreck, calm = comfort.steady || comfort.gentle, k = E.step === 'hit' ? 1 : E.step === 'stir' ? .18 : E.step === 'change' ? .3 + .7 * E.kick : 0; w.spark = k * (calm ? .4 : .75); const y = this.howl(dt, m); w.tremor = E.step === 'hit' || E.step === 'change' ? .5 * y : 0; if ((this.next = (this.next ?? 0) - dt) < 0 && k > .1) { this.next = (calm ? .4 : .11) / k; this.strike(m, .6 + .6 * k); if (Math.random() < .35) g.shot('zap', { ...m.facePoint(), from: [0, 1, 2, 3], gain: (.35 + .45 * k) * (1 - .5 * y), rate: rnd(.85, 1.15), ref: 11, solid: false, bus: 'alarm' }); }
    if (E.step === 'show' && !calm && (this.next -= dt * .5) < 0) { this.next = rnd(.35, .8); this.between(m); } this.stormT += dt; this.twist(E.step === 'dark' ? 1 - E.u : E.step === 'show' || E.step === 'gaze' ? .35 : min(1, E.age / 3)); const n = E.step === 'change' ? E.u : E.step === 'hit' || E.step === 'stir' ? 0 : 1; if (E.step === 'dark') { this.bad.set(0, .06); this.waltz.set(0, .06); } else if (E.step === 'show' || E.step === 'gaze') { this.bad.set(.28, 1.2); this.bad.speed(.52, .4); } else if (E.step === 'change' && E.t > 4.3) { this.bad.set(0, .04); this.waltz.set(0, .04); } else { this.waltz.set(.25 * (1 - n), .4); this.waltz.speed(.78 - .3 * n + .05 * sin(this.stormT * 5), .1); this.bad.set(E.step === 'hit' ? .45 : .7, .4); this.bad.speed(.92 - .32 * n + .06 * sin(this.stormT * 3.1), .1); }
  }
  // 둘레의 말들이 뒤틀린다
  twist(T) { const M = this.g.view.merry, b = this.m?.body; if (!M || !T && !this.bent) return; this.bent = T > 0; M.mounts.forEach((h, i) => { const q = M.at(h), near = b ? clamp(1.7 - hypot(q.x - b.x, q.z - b.z) / 8) : 0; h.twist = T * near * .5 * sin((this.stormT ?? 0) * (1.1 + i % 4 * .3) + i * 2.1); }); M.pose(); }
  // 몸에 남은 전기: 마디 사이로 줄기가 튀고, 움직이면 지나간 자리에 잔상이 남는다
  between(m, power = .8) { const L = pick([['earBL', 'head'], ['earBR', 'head'], ['handL', 'chest'], ['handR', 'hips'], ['head', 'chest'], ['shinL', 'hips'], ['shinR', 'handR']]); this.arcs.bolt(() => this.bone(m, L[0]), () => this.bone(m, L[1]), { life: rnd(.12, .24), w: .03, amp: .2, power }); }
  residue(dt, m) {
    const calm = comfort.steady || comfort.gentle, near = m.d < 45; if (!near || !m.actor) return; const p = this.power ?? 1; if ((this.zapIn = (this.zapIn ?? 0) - dt) < 0) { this.zapIn = rnd(.15, .5) * (calm ? 2.4 : 1) / (.4 + p); this.between(m, .5 + .5 * p); if (Math.random() < .3) m.sing('zap', { from: [0, 1, 2, 3], gain: .45, rate: rnd(.9, 1.25), ref: 5, raw: true }); }
    if (m.v > 4 && (this.trailIn = (this.trailIn ?? 0) - dt) < 0) { this.trailIn = calm ? .22 : .09; for (const L of [['earBL', 'head', 'chest', 'hips', 'shinL', 'footL'], ['handL', 'foreL', 'chest', 'foreR', 'handR']]) this.arcs.trail(L.map(n => this.bone(m, n)), { life: .55, w: .028, power: .5 * p }); }
  }

  // ── 8 추격 ──
  mutated(dt, m) { const g = this.g; if (this.t > .35 && !g.cine.out(this)) return; if (this.demo && this.t > .5 || this.t > .35 && (this.sight(m) || m.tracking)) { if (!m.tracking || m.mode === 'chase') { const p = g.player.body; m.mem = { x: p.x, y: p.y, z: p.z, vx: g.player.vx, vz: g.player.vz }; m.lastSaw = m.life; m.eyes.aware = 1.1; m.hunts++; m.enter('spot', { for: .8 }); m.fixate = 0; } return this.to(CHASE); } if (this.t < .1) { const q = this.last; m.enter('probe', { goal: { x: q.x, y: q.y, z: q.z, loud: 1 }, there: 0 }); m.eyes.sus = 2; } if (this.t > 100 || OVER.has(m.mode) && this.t > 30) { this.to(CHASE); this.to(DONE); } }
  raging(dt, m) {
    const g = this.g, e = g.ear(), hot = m.tracking, seek = !OVER.has(m.mode); this.power = max(0, (this.power ?? 1) - dt / WALTZ.charge); this.music?.at(e.x, e.y, e.z); this.music?.set(hot ? .62 : seek ? .2 : 0, hot ? .5 : 2.5); if (hot) this.music?.speed(1 + .07 * clamp(1 - m.d / 18), .3); m.skillIn = 9; if (hot && m.d < 11 && !comfort.steady && (this.flickIn = (this.flickIn ?? 1) - dt) < 0) { this.flickIn = rnd(1.4, 3.2); g.flick = max(g.flick ?? 0, .18); }
    if (this.power <= 0 && m.rage) { m.rage = 0; g.mut.tune(m); m.sing('rage_rabbit', { cut: 5, gain: .9, rate: .7, ref: 9, raw: true }); if (m.mode === 'chase') m.enter('leave'); } this.calm = seek ? 0 : this.calm + dt; if (this.calm > 3 && !this.demo) this.to(DONE);
  }
  // 붙잡혔거나 장면이 끊겼다. 자리는 lostHim이 정리한다
  dropped() { const m = this.m; if (!m || this.i < HEARD) return; this.hop = null; if (this.i >= MORPH) return; if (m.mode === 'aboard') { this.loose(m); m.vanish(); } }

  // ── 장치의 움직임과 화면 ──
  devices(dt) {
    const g = this.g, i = this.i, D = this.dev, s = this.s, e = g.eye, near = min(hypot(e.x - AT.player[0], e.z - AT.player[1]), hypot(e.x - AT.panel[0], e.z - AT.panel[1])); let open = 0; if (this.peep > 0) { this.peep -= dt; open = 1; } if (this.feed !== undefined) { this.feed += dt; open = this.feed < 1.55 ? 1 : 0; if (this.feed > 2.6) this.feed = undefined; } this.tray += clamp(open - this.tray, -dt * 1.5, dt * 1.3); const has = i >= LOADED && i < DONE && !(this.feed < 1.0) || i === DONE && !!s.got.includes(LOADED); const w = i >= PLAYING && i <= SHOCK ? 7 * dt : i === MORPH ? 7 * dt * sin(this.t * 3) : 0; D.set(this.tray, has && i >= LOADED, !!s.belt, w);
    this.fit = this.at; this.pan.set(this.at, dt); if (this.crankTo > 0) { const d = min(this.crankTo, dt * 9); this.crankTo -= d; this.pan.crank.rotation.y -= d; } this.armA += clamp((i >= OPERATED && i < MUTATED ? 1 : 0) - this.armA, -dt * 1.5, dt * 5); this.arm.rotation.y = 1.15 * (1 - this.armA); this.buzz.set(this.live2 && near < 14 ? .1 + .4 * this.volt : 0, .3); this.buzz.speed(.6 + this.volt * .9, .3); const lid = s.lid ? 1 : 0; this.lid += clamp(lid - this.lid, -dt * 1.3, dt * 1.3); this.box.door.rotation.y = -1.9 * ease(this.lid); if (this.sag > 0) this.sag -= dt;
    if ((this.drawIn -= dt) > 0) return; this.drawIn = .15; const L = this.live, on = L && this.live2; this.box.lamps[0](L ? s.belt ? 0x50e070 : 0xe04030 : 0x1c1410); this.box.lamps[1](L ? this.live2 ? 0x50e070 : 0xe04030 : 0x1c1410); BREAKS.forEach(([, o], n) => this.pan.lamps[n](L ? s.brk[o] ? 0x50e070 : 0xe04030 : 0x1c1410)); this.pan.ready(on && this.volt >= WALTZ.volt && this.inArc ? 0x60c8ff : 0x141c22); if (near > 14) return;
    if (!L) D.draw('전원 없음', '배전함 확인', '#6a4038'); else if (!s.belt) D.draw('구동 벨트 없음', '음반이 돌지 않습니다', '#ff8a60'); else if (!this.live2) D.draw('제어판 확인', '뒤편 차단기가 내려가 있습니다', '#ffc870'); else if (i < LOADED) D.draw('CD 없음', '「토끼의 왈츠」를 넣으십시오', '#ffc870'); else if (i === LOADED) D.draw('재생 준비', '토끼의 왈츠', '#7dffa0'); else if (i <= PANEL) D.draw('♪ 재생 중', `토끼의 왈츠  ${floor(s.left / 60)}:${String(floor(s.left % 60)).padStart(2, '0')}`, '#7dffa0', clamp(s.left / WALTZ.song)); else if (i < MUTATED) D.draw('오류', '토끼의 토끼의 토끼의', '#ff6a50'); else D.draw('정지', '음반이 긁혔습니다', '#8a8674'); this.screen();
  }
  screen() {
    const g = this.g, x = this.pan.pen, i = this.i, T = (s, X, Y, c = '#d9c9a0', z = 28, al = 'left') => { x.font = `${z}px "Do Hyeon", sans-serif`; x.fillStyle = c; x.textAlign = al; x.fillText(s, X, Y); }, G = '#7dffa0', Rd = '#ff6a50', Y0 = '#ffc870', D = '#6d6a5e'; x.fillStyle = '#0d1211'; x.fillRect(0, 0, 640, 300); x.strokeStyle = '#3a4038'; x.lineWidth = 4; x.strokeRect(5, 5, 630, 290); const up = () => { this.pan.face.userData.tex.needsUpdate = true; };
    if (!this.live || !this.live2) { T(this.live ? '차단기 내려감' : '전원 없음', 320, 135, Rd, 54, 'center'); T(this.live ? '순서대로 셋을 올릴 것' : '배전함 확인', 320, 190, D, 30, 'center'); if (g.time < this.noteFor) T(this.note, 320, 245, Y0, 30, 'center'); return up(); }
    // 위에서 내려다본 회전판. 제어판은 아래쪽, 접점 구간은 그 앞이다
    const cx = 122, cy = 118, R = 84, dir = a => [cx - sin(a) * R, cy + cos(a) * R]; x.lineWidth = 3; x.strokeStyle = '#4a5048'; x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.stroke(); x.lineWidth = 15; x.strokeStyle = this.inArc ? G : 'rgba(255,200,112,.5)'; x.beginPath(); for (let n = 0; n <= 14; n++) { const p = dir(mix(WALTZ.arc[0], WALTZ.arc[1], n / 14)); n ? x.lineTo(...p) : x.moveTo(...p); } x.stroke(); T('접점', ...dir(-.34).map((v, n) => n ? v + 38 : v), this.inArc ? G : Y0, 21, 'center'); if (this.m && i >= ABOARD) { const [X, Y] = dir(this.angle); x.fillStyle = Rd; x.beginPath(); x.arc(X, Y, 11, 0, TAU); x.fill(); } T(this.m && i >= ABOARD ? '래빗' : '비어 있음', cx, cy + 9, this.m && i >= ABOARD ? '#ffd0a0' : D, 27, 'center');
    T('전압', 262, 54, D, 26); T(round(this.volt * 100) + '%', 612, 54, this.volt >= WALTZ.volt ? G : Y0, 34, 'right'); x.fillStyle = '#23281f'; x.fillRect(262, 68, 350, 20); x.fillStyle = 'rgba(125,255,160,.28)'; x.fillRect(262 + 350 * WALTZ.volt, 68, 350 * (1 - WALTZ.volt), 20); x.fillStyle = this.volt >= WALTZ.volt ? G : Y0; x.fillRect(262, 68, 350 * clamp(this.volt), 20); T('회전판', 262, 130, D, 26); T(abs(this.C.w) > .01 ? '회전 중' : '정지', 612, 130, abs(this.C.w) > .01 ? G : D, 28, 'right'); T('래빗의 경계', 262, 172, D, 26); x.fillStyle = '#23281f'; x.fillRect(430, 154, 182, 18); x.fillStyle = this.sus > .55 ? Rd : Y0; x.fillRect(430, 154, 182 * clamp(this.sus), 18);
    const live = g.time < this.noteFor, ok = i === PANEL && this.volt >= WALTZ.volt && this.inArc; x.fillStyle = live ? this.bad2 ? '#5a1a14' : '#15512c' : ok ? '#1d6a38' : '#1d211c'; x.fillRect(16, 232, 608, 54); T(live ? this.note : ok ? '지금 방전' : i < PLAYING || i > SHOCK ? '회전목마 대기' : i < ABOARD ? '무게를 기다리는 중' : this.volt < WALTZ.volt ? '전압을 80 넘게 올릴 것' : '접점 구간을 기다릴 것', 320, 269, live || ok ? '#fff2d0' : '#a8a48c', live && this.note.length > 19 ? 25 : 31, 'center'); up();
  }

  // ══ 맵 둘러보기 ══ 위의 상태 기계를 그대로 쓰고, 플레이어의 손만 대신한다. 저장하지 않는다
  sync() { if (!this.demo || !this.bar) return; const D = this.demo, n = max(0, STEPS.findLastIndex(s => this.i >= s[2])); this.chips.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); this.loopB.setAttribute('aria-pressed', !!D.loop); this.line.textContent = { [READY]: '벨트를 걸고 차단기를 조명, 회전, 접점 순서로 올린다', [OWNED]: 'CD를 넣는다', [LOADED]: 'CD를 넣고 음악을 튼다', [PLAYING]: '음악이 박자에 맞춰 회전목마를 돌린다', [HEARD]: '멀리 있던 래빗이 음악을 듣는다', [COMING]: '멈춰 듣기를 되풀이하며 걸어온다', [ABOARD]: '회전목마에 올라 플레이어를 지켜본다', [PANEL]: '바깥 제어판에서 전압을 올리고 때를 기다린다', [OPERATED]: '판이 급히 멈추고 전류가 흐른다', [SHOCK]: '전기에 붙들려 움직이지 못한다', [MORPH]: '관절과 장식이 뒤틀리며 4차까지 변한다', [MUTATED]: '플레이어를 찾는다', [CHASE]: '곧게 덮치고 뚝 멈추기를 되풀이하며 쫓는다', [DONE]: '끝났다' }[this.i]; }
  async show(m) { const g = this.g, G = g.gallery; if (this.demo) return; m = await G.fetch('rabbit'); if (!m) return; this.demo = { m, loop: false, stage: g.mut.stage('rabbit'), pos: { ...g.player.body, yaw: g.player.yaw } }; G.m = m; G.wild = true; G.open = true; this.bar.hidden = false; g.stage.el.classList.add('plunging'); $('zoo').setAttribute('aria-pressed', true); this.play(0); }
  close(back = true) { const D = this.demo, g = this.g; if (!D) return; this.stopAll(); this.demo = null; D.m.vanish(); g.gallery.wild = false; g.gallery.m = null; g.gallery.open = false; g.mut.force('rabbit', D.stage); this.bar.hidden = true; g.stage.el.classList.remove('plunging'); $('zoo').setAttribute('aria-pressed', false); if (back) g.player.teleport(D.pos); }
  // 직접 해 보기: 재생 장치 앞에 서고, 래빗은 음악을 틀면 찾아온다
  mine() { const g = this.g, m = this.demo.m; this.close(false); g.mut.force('rabbit', 1); g.mut.tune(m); this.s.belt = 1; this.setAt([1, 1, 1]); const p = this.postP; g.player.teleport({ x: p.x, y: p.y + .1, z: p.z, yaw: AT_YAW }); g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.ui.say('재생 장치에 CD를 넣고 음악을 튼다. 래빗이 오르면 반대편 제어판으로 간다.', 7); }
  setAt(v) { this.s.brk = [...v]; this.at = BREAKS.map(([, o]) => v[o]); }
  stopAll() { const g = this.g, m = this.demo?.m, C = this.C; if (g.evolve.on) g.evolve.stop(); if (m) { this.loose(m); m.air = null; m.rage = 0; m.actor.wreck.split?.(null); m.actor.wreck.volt = 0; } this.quiet(.2); this.release(); C.halt(false, true); C.w = C.want = 0; C.blocks(); this.stormT = 0; this.m = m; this.twist(0); this.m = null; this.music?.set(0, .2); this.arcs.clear(); this.dim(1); this.glow = 1; this.i = READY; this.t = 0; this.hop = null; this.again = 0; this.volt = this.sus = 0; this.feed = undefined; this.peep = 0; this.tray = 0; this.noteFor = 0; this.trip = 0; this.cool = 0; this.deaf = 0; this.s.left = WALTZ.song; this.s.belt = 0; this.setAt([0, 0, 0]); this.armA = 0; g.scares.power = 1; }
  // n번째 단계부터 재생한다. 앞 단계의 결과를 순서대로 갖춘 다음 이어서 돌린다
  play(n) {
    const g = this.g, D = this.demo; if (!D) return; const m = D.m, p = g.player, goal = STEPS[n][2]; this.stopAll(); Object.assign(D, { at: n, t: 0, path: null, lost: 0, run: 0, wait: 0, idle: false, k: 0 }); m.vanish(); g.mut.force('rabbit', 1); g.mut.rec('rabbit').soot = 0; g.nav.jobs.length = 0; p.pitch = 0; const P = this.postP, Q = this.postQ, stand = (q, yaw) => p.teleport({ x: q.x, y: q.y + .1, z: q.z, yaw });
    if (goal === READY) { stand(P, AT_YAW); return this.sync(); } this.s.belt = 1; this.setAt([1, 1, 1]); stand(P, AT_YAW); if (goal === LOADED) { this.to(OWNED); return this.sync(); }
    this.i = LOADED; this.to(PLAYING); this.hold2 = 2; this.waltz.speed(1, .1); const put = (q, o = {}) => { m.appear(q, 'idle', { life: 0, stage: 2, ...o }); g.mut.wear(m, true); m.limit = 1e6; }, a0 = PA + 1.35 + PI; if (goal === PLAYING) { const q = g.nav.at({ x: sin(.9) * 34, y: 3.2, z: cos(.9) * 34 }, 3) ?? { x: 26, y: 3.2, z: 21 }; stand({ x: 9.3, y: P.y - .5, z: 19.4 }, 0); put(q, { yaw: 1 }); this.callIn = 1; return this.sync(); }
    this.m = m; this.C.w = WALTZ.top; if (goal === COMING) { const a = .62; put({ x: sin(a) * 21, y: 3.3, z: cos(a) * 21 }, { yaw: a + PI }); stand({ x: 20.4, y: P.y - .5, z: 6.6 }, .8); m.staged = true; this.i = HEARD; this.to(COMING); this.ph = 'walk'; this.pt = 0; return this.sync(); }
    const a = goal === ABOARD ? PA - 2.6 : PA - .45; put({ x: sin(a) * SEAT, y: DECK, z: cos(a) * SEAT }, { yaw: a }); m.staged = true; m.enter('aboard'); this.seat = a - this.C.M.rot; this.i = COMING; this.to(ABOARD); if (goal === ABOARD) { stand({ x: sin(PA - .45) * 20.2, y: Q.y, z: cos(PA - .45) * 20.2 }, PA); return this.sync(); }
    stand(Q, PA); this.i = ABOARD; this.to(PANEL); this.volt = .9; if (goal === OPERATED) { D.shoot = 1; this.to(OPERATED); return this.sync(); } this.C.w = 0; this.C.M.rot = 0; const c = round((PA + .15) / GAP) * GAP - .1; this.seat = c; this.ride(m, 0); m.yaw = c; m.actor.place(m.body.x, m.body.y, m.body.z, c); this.i = OPERATED; this.job.steer = () => 0; if (goal === MORPH) { this.to(SHOCK); this.t = .6; return this.sync(); }
    this.i = MORPH; g.mut.force('rabbit', 4); g.mut.rec('rabbit').evo = { ride: 'carousel', scene: 'waltz', t: 0, shown: 1 }; this.loose(m); g.mut.wear(m, true); m.air = { vx: sin(c) * 4, vz: cos(c) * 4, vy: 2.6, soft: 1, pass: q => q.id === 'play' || q.r < .3 }; m.enter('probe', { goal: { ...p.body, loud: 1 }, there: 0 }); this.to(MUTATED); this.sync();
  }
  // 손을 대신한다: 벨트를 걸고, 차단기를 올리고, 트는 동안 지켜보고, 걸어가고, 손잡이를 돌리고, 방전한다
  control(input, dt) {
    if (!this.demo) return false; const i = input.read(), g = this.g, D = this.demo, p = g.player, m = D.m; D.t += dt; D.yaw = (D.yaw ?? 0) * (1 - min(1, dt * .25)) - i.look.x; D.pitch = clamp((D.pitch ?? 0) * (1 - min(1, dt * .25)) - i.look.y, -.8, .8); if (D.idle) { p.yaw -= i.look.x; p.pitch = clamp(p.pitch - i.look.y, -1.2, 1.2); p.vx = p.vz = 0; return true; }
    const look = (q, k = 3) => { const e = g.eye, a = atan2(-(q.x - e.x), -(q.z - e.z)) + D.yaw, t = clamp(atan2(q.y - e.y, hypot(q.x - e.x, q.z - e.z)) + D.pitch, -1.2, 1.2); p.yaw += wrap(a - p.yaw) * min(1, dt * k); p.pitch += (t - p.pitch) * min(1, dt * k); }, chest = () => ({ x: m.body.x, y: m.body.y + 1.4, z: m.body.z }), stop = () => { p.vx = p.vz = 0; }, P = g.plunge, walk = (q, v) => { if (!D.path) { D.path = g.nav.now(p.body, q).path?.map(c => ({ x: c.x, y: c.y, z: c.z })) ?? [q]; D.leg = 1; D.path.push(q); } P.stroll.call(this, D, dt, v); const L = hypot(p.body.x - q.x, p.body.z - q.z); if (D.leg >= D.path.length && L > 1.2) D.path = null; return L < .6; };
    if (this.i === READY) { if (!this.s.belt) { stop(); look(this.pk.at(0, .5, .2)); if (D.t > 1.6) this.use(); return true; } if (!this.live2) { if (!D.there) { if (D.t < 3) { stop(); return true; } D.there = walk(this.postQ, 4.6); return true; } stop(); D.path = null; const n = this.s.brk.filter(v => v).length, j = BREAKS.findIndex(b => b[1] === n), q = this.pan.spots.br[j]; look(this.qk.at(q[0], q[1], q[2]), 5); if ((D.k += dt) > 1.1) { D.k = 0; this.flip(j); } return true; } D.there = 0; stop(); look(this.qk.at(0, 1, -.2)); if ((D.k += dt) > 2.2) { g.ui.blink?.(.4); this.play(1); } return true; }
    if (this.i === OWNED) { stop(); look(this.pk.at(0, .7, .2), 5); if (D.t > .8) this.insert(); return true; } if (this.i === LOADED) { stop(); look(this.pk.at(0, .75, .2)); if (this.t > 3.4) this.start(); return true; }
    if (this.i === PLAYING && D.at < 2) { stop(); look({ x: 0, y: 6.4, z: 0 }, 1.6); if (this.t > 9) this.done(D.loop ? 0 : 1); return true; } if (this.i <= COMING) { stop(); look(m.live ? chest() : { x: 0, y: 6, z: 0 }, 3); return true; }
    if (this.i === ABOARD) { if (this.t < 2) { stop(); look(chest()); D.path = null; return true; } if (!D.path) { const b = p.body, a0 = atan2(b.x, b.z), da = wrap(PA - a0), n = max(1, round(abs(da) / .16)); D.path = Array.from({ length: n + 1 }, (_, i) => { const a = a0 + da * i / n; return { x: sin(a) * 20.3, y: b.y, z: cos(a) * 20.3 }; }); D.path.push(this.postQ); D.leg = 1; } if (walk(this.postQ, 3.2)) { stop(); look(chest()); } return true; } D.path = this.i < CHASE ? null : D.path; if (this.i === PANEL) { stop(); look(this.volt < WALTZ.volt + .1 && this.t < 6 ? this.qk.at(.1, 1, 0) : chest(), 3); if ((D.k += dt) > .75 && this.volt < WALTZ.volt + .06) { D.k = 0; this.raise(); } if (this.volt >= WALTZ.volt && this.inArc && this.angle > WALTZ.arc[0] + .2) this.fire(); return true; }
    stop(); if (this.i < MORPH) { look(chest(), 5); return true; } if (this.i === MORPH || this.i === MUTATED) { if (!g.evolve.on) look(chest(), 5); return true; } if (this.i === CHASE) { D.lost = 1; if (this.t > .4) { if (!D.run) { D.run = 1; D.path = null; } if (!D.path || D.leg >= D.path.length) { D.path = P.flee(m); D.leg = 1; } P.stroll.call(this, D, dt, 6); } else look(chest(), 6); } return true;
  }
  watch(dt) { const D = this.demo, m = D.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.i === CHASE) { if (m.d < 2.1 && m.live && m.mode === 'chase' && m.rg?.st !== 'pant') m.charge2('pant', 1.3); if (this.t > 16) this.done(); } }
  done(next) { const D = this.demo; if (!D) return; if (D.loop) return this.play(D.at); if (next === 1) return this.play(2); const g = this.g; g.ui.black(.5); this.stopAll(); D.m.vanish(); D.idle = true; this.sync(); this.line.textContent = '끝났다. 단계를 누르면 그 자리부터 다시 볼 수 있다'; }
}
const AT_YAW = atan2(...AT.player), J2 = x => { const n = floor(x), v = sin(n * 12.9898 + 4.1) * 43758.5; return v - floor(v); }; // 불빛이 켜졌는지. 1초에 세 번을 넘지 않는다
