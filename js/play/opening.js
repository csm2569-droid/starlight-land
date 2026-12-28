// 처음의 Starlight Land. 불이 켜지고 음악이 흐르는 평범한 공원에서 시작해, 회전목마를 타는 동안 그 자리에서 폐허가 된다
// 이 동안에는 괴물도, 이유 없는 사건도 없다. 대신 자세히 보면 이상한 것들이 조금씩 섞여 있다
// state.act = 'gala'(정상) 또는 'ruin'(폐허). state.gala = 이 장면의 진행
import { Kit } from './objects.js';

const { sin, cos, hypot, max, min, PI } = Math, ease = t => t * t * (3 - 2 * t), clamp = v => max(0, min(1, v)), rnd = (a, b) => a + Math.random() * (b - a);
export const RIDE = { sec: 54, speed: .62, rot: [8, 40] };   // 탑승 시간, 도는 속도, 썩기 시작하는 때와 걸리는 시간(초)
const HERO = { x: 0, y: 2.12, z: 131 };                        // 토끼가 처음 서 있는 자리. 후반 장면도 같은 곳이다
// [방송, 이상한 정도]. 이상한 정도 = 종소리(0 평범, 1 거꾸로, 2 느리게)
const LINES = [
  ['손님 여러분, Starlight Land에 오신 것을 환영합니다. 오늘 하루도 즐겁게 보내세요.', 0],
  ['중앙 광장에서 래빗과 기념사진을 찍어 보세요. 사진은 댁으로 보내 드립니다.', 0],
  ['노란 비옷을 입은 여덟 살 어린이를 찾습니다. 보호자께서는 매표소로 와 주시기 바랍니다.', 0],
  ['오늘은 맑겠습니다. 아홉 시 십칠 분부터는 말씀드리지 않습니다.', 1],
  ['회전목마가 곧 출발합니다. 이미 타신 분은 내리지 마세요.', 0],
  ['방금 손을 흔든 것은 저희 직원이 아닙니다. 즐거운 시간 보내세요.', 1],
  ['하나, 둘, 셋, 넷. 안내 방송을 마칩니다.', 0],
  ['뒤에 계신 분도 함께 입장하세요. 뒤에 계신 분도, 함께.', 2],
];

export class Opening {
  constructor(g) {
    this.g = g; this.s = g.state.gala ??= {}; this.callIn = 12; this.walkIn = 38; g.greeter.load(); g.veil.set(true); g.view.spin = .035;
    this.was = g.doors.list.map(q => [q, q.t, q.goal]); for (const q of g.doors.list) { q.t = q.goal = 0; q.collider.enabled = true; g.doors.pose(q); }
    const k = this.hero = new Kit(g, { id: 'op_hero', at: [HERO.x, HERO.z], yaw: 0 }), s = this.s, me = this; this.wall = k.block(.7, 2, .7); this.wall.enabled = false;
    k.spot('op_hero', [0, 1.5, .2], .8, { gala: 1, reach: 3.4, name: '래빗', on: () => g.greeter.on && !me.riding, get verb() { return s.met ? '사진 찍기' : '인사하기'; }, act: () => s.met ? me.snap() : me.greet() });
    const c = new Kit(g, { id: 'op_ride', at: [0, 15.1], yaw: 0 }); c.spot('op_ride', [0, 1.4, -.6], 1.2, { gala: 1, reach: 3.4, name: '회전목마', verb: '타기', act: () => s.photo || g.greeter.m.failed ? me.ride() : g.say('발판 앞에 팻말이 있다. “광장의 래빗과 사진을 찍은 손님부터 타세요.”', 4) });
    const b = this.stall = new Kit(g, { id: 'op_balloon', at: [-13, 134], yaw: .5 }); b.spot('op_balloon', [0, 1.7, 0], .7, { gala: 1, reach: 3, name: '풍선', on: () => !s.balloon, verb: '하나 받기', act: () => { s.balloon = 1; g.dirty(); this.free.visible = false; b.sound('squeak', { from: [6], gain: .25, rate: 1.8 }); g.say('빨간 풍선을 하나 받아 손목에 묶었다. 나누어 주는 사람은 보이지 않는다.', 4.5); } });
    b.mk(L => { L.limb([0, 0, 0], [0, 1.5, 0], .03, .03, 0xf4e6c8, { mat: 'paint' }).box(0, 0, 0, .5, .06, .5, 0xc8485a, { mat: 'paint' }).box(0, 1.1, .05, .6, .4, .03, 0xfff1d2, { mat: 'paint' }); const C = [0xf2b84b, 0x6fb7d8, 0x8fc77a, 0xf29ab4]; C.forEach((col, i) => { const x = cos(i * 1.6) * .34, z = sin(i * 1.6) * .3, y = 2.25 + (i % 2) * .34; L.limb([0, 1.5, 0], [x, y - .24, z], .004, .004, 0xffffff, { mat: 'paint' }).ball(x, y, z, .2, col, { mat: 'ceramic', sy: 1.2, seg: 14 }); }); }).userData.gala = 1;
    this.free = b.mk(L => L.limb([0, 1.5, 0], [.02, 2.6, .1], .004, .004, 0xffffff, { mat: 'paint' }).ball(.02, 2.86, .1, .22, 0xd8303c, { mat: 'ceramic', sy: 1.2, seg: 16 })); this.free.visible = !s.balloon;
  }
  get goal() { const s = this.s, g = this.g, z = g.player.body.z; return g.greeter.m.failed ? { text: '회전목마를 타 보자', at: [0, 14] } : s.photo ? { text: '회전목마를 타 보자', at: [0, 14] } : s.met ? { text: '래빗과 기념사진을 찍자', at: [0, 131] } : s.in ? { text: '중앙 광장에서 기다리는 래빗에게 인사하자', at: [0, 131] } : { text: '정문으로 들어가자', at: [0, 260] }; }
  begin() { const g = this.g; if (!this.s.read) { this.s.read = 1; g.after(1.4, () => g.read('invite')); } }

  greet() {
    const g = this.g, s = this.s; s.met = 1; g.greeter.act('watch'); g.shot('tine', { ...HERO, y: 4, cut: 1, gain: .5, ref: 5, solid: false, bus: 'machine' }); g.voice.say('fair', 'hello', { must: true }); g.after(3.8, () => { if (!this.riding) g.say('또 왔다니. 나는 여기 처음 와 보는데.', 4); }); g.setFlag('greeted');
  }
  snap() {
    const g = this.g, s = this.s; if (s.photo) return g.read('selfie'); g.shot('camera', { ...g.ear(), gain: .7, bus: 'machine' }); s.photo = 1; if (!g.state.docs.includes('selfie')) g.state.docs.push('selfie'); g.ui.flash?.(); g.setFlag('selfie'); g.after(.7, () => { g.ui.open('selfie'); }); g.after(1.1, () => g.voice.say('fair', 'photo', { must: true })); g.after(4.2, () => g.say('잘 나왔다. 래빗은 아직도 같은 자세로 서 있다.', 4));
  }

  // ── 회전목마. 도는 동안 바깥이 먼저, 마지막에 목마가 썩는다 ──
  ride(seat) {
    const g = this.g, C = g.carousel, m = seat ?? C.mount('white'), p = g.player, me = this; if (this.riding || C.riding) return; C.hold = true; C.job = null; this.riding = { t: 0, a: 0, v: 0, stage: 0 }; const R = this.riding, G = g.greeter; if (this.s.balloon) this.s.lost = 1; for (const c of C.solid) c.enabled = false; g.ui.blink(.35); p.yaw = C.M.at(m).yaw + PI; p.pitch = 0; p.vx = p.vz = 0; this.wall.enabled = false; G.leave(); g.shot('squeak', { x: 0, y: 5, z: 9, from: [6], gain: .4, ref: 4, solid: false, bus: 'machine' });
    // 토끼가 서 있는 자리: 한 바퀴 돌 때마다 [거리, 정상인지, 동작]. 화면 밖에 있을 때만 바뀐다
    const at = r => ({ x: sin(2.3) * r, z: cos(2.3) * r, y: g.world.ground(sin(2.3) * r, cos(2.3) * r, 4.4)?.y ?? 3.1 }), S = [[3, 22, 1, 'watch'], [15, 19.5, 1, 'idle'], [25, 17.6, 0, 'watch'], [34, 15.6, 0, 'idle'], [42, 0]];
    g.mount = {
      control: i => { p.yaw -= i.look.x; p.pitch = max(-1.2, min(1.2, p.pitch - i.look.y)); },
      camera: cam => C.seat(cam, m),
      update: dt => {
        R.t += dt; const t = R.t, v = R.v = ease(clamp(t / 4)) * (t < 40 ? 1 : 1 - ease(clamp((t - 40) / (RIDE.sec - 41)))), da = v * RIDE.speed * dt; R.a += da; C.w = v * RIDE.speed; C.turn(da);
        if (t > 33) for (const o of C.M.mounts) if (o.neck && o !== m && (o.def.no + (t > 40) * 1) % 3 === 0) { const a = C.haunt.aim(o); o.to = { look: a.look, turn: t > 44 ? a.turn : 0, rate: .7 }; } // 앞뒤의 말들이 하나씩 이쪽을 본다
        if (t > RIDE.rot[0] && !R.rot) { R.rot = 1; g.veil.to(-40, RIDE.rot[1], { at: { x: 0, z: 0 }, soft: 14, curve: k => 1 - (1 - k) ** 2.2 }); }
        const N = S[R.stage]; if (N && t > N[0] && (!G.on || G.hiddenNow() || t > N[0] + 6)) { R.stage++; G.leave(); if (N[1]) G.stand(at(N[1]), { fresh: N[2], act: N[3] }); else g.shot('whisper', { ...at(15), y: 5, gain: .35, ref: 4, length: 2, solid: false }); }
        if (t > 20 && !R.l1) { R.l1 = 1; this.call('손님 여러분, Starlight Land에 오신 것을… 환영… 했습니다.', 2); } if (t > 30 && !R.l2) { R.l2 = 1; g.say('조명이 하나씩 꺼지고 있다. 광장 쪽부터.', 4); }
        if (t > 37 && (R.creak = (R.creak ?? 0) - dt) < 0) { R.creak = rnd(.7, 1.5); g.shot(Math.random() < .6 ? 'ratchet' : 'squeak', { x: rnd(-6, 6), y: 6, z: rnd(-6, 6), gain: .4 * (v + .2), rate: .5 + v * .4, ref: 5, solid: false, bus: 'machine' }); }
        if (t > 45 && !R.l3) { R.l3 = 1; g.shot('voices', { x: 0, y: 5, z: 0, gain: .22, rate: .55, length: 3.5, tone: 1300, ref: 5, solid: false }); g.ui.sub('…열하나.', 3); }
        if (t > RIDE.sec) this.fall();
      },
    };
  }
  // 이제부터는 폐허다. 위치와 진행은 그대로 이어진다
  fall() {
    const g = this.g, s = g.state, p = g.player; g.mount = null; g.veil.set(false); g.greeter.leave(); g.view.spin = 0; g.carousel.hold = false; g.carousel.w = 0; g.shot('clang', { x: 0, y: 5, z: 0, cut: 1, gain: .7, ref: 9, bus: 'machine', solid: false }); const gr = g.world.ground(0, 15.3, 4.2); p.teleport({ x: 0, y: (gr?.y ?? 3.1) + .02, z: 15.4, yaw: PI }); p.pitch = 0;
    s.act = 'ruin'; s.items.invite = 0; s.items.letter = s.items.ticket = 1; s.got = [...new Set([...s.got.filter(i => i !== 'invite'), 'letter', 'ticket'])]; s.docs = s.docs.filter(d => d !== 'invite'); s.clues.ticket = 1; s.done.intro = 1; s.safe = []; for (const [q, t, goal] of this.was) { q.t = t; q.goal = goal; q.collider.enabled = t < .5; g.doors.pose(q); }
    g.opening = null; g.cullIn = 0; g.stopTape(); g.jobs = []; g.events.rest(40); g.zones.dress(); g.ui.refresh(true); g.dirty(); g.ui.sub('');
    g.after(2.4, () => g.say('회전목마가 멈췄다. 비가 온다. 언제부터 이랬지.', 4.5)); g.after(8, () => { g.say('초대장이 있던 주머니에 다른 종이가 들어 있다.', 3.5); }); g.after(11.5, () => { g.read('letter'); g.after(1.5, () => g.say('반으로 찢긴 입장권도 함께 나왔다. 일단 정문으로 돌아가자.', 5)); });
  }

  // ── 안내 방송과 발소리 ──
  call(text, kind = 0) { const g = this.g, e = g.eye, o = { x: e.x + 9, y: e.y + 6, z: e.z - 11, ref: 9, solid: false, send: 1 }; g.shot('chime', { ...o, cut: kind, gain: .55, bus: 'gala' }); const len = 2.2 + text.length * .09; g.after(2.3, () => { g.ui.sub('안내 방송: ' + text, len); g.shot('voices', { ...o, bus: 'gala', gain: .3, rate: [.98, .8, .62][kind], length: len - .6, tone: 2300, fadeIn: .1, fadeOut: .3, offset: Math.random() * 3 }); }); }
  update(dt) {
    const g = this.g, s = this.s, p = g.player.body, G = g.greeter; if (g.mount) return g.mount.update(dt);
    if (p.z < 256 && !s.in) { s.in = 1; g.dirty(); g.ui.refresh(); g.after(3, () => g.say('사람들 소리는 들리는데, 가까이에는 아무도 없다.', 4)); }
    const near = hypot(p.x - HERO.x, p.z - HERO.z); if (!G.on && G.ready && near > (this.stood ? 6 : 1.6)) { G.stand(HERO, { yaw: 0, fresh: 1 }); this.wall.enabled = this.stood = true; } if (G.on) G.yaw += Math.atan2(sin(G.toward(HERO) - G.yaw), cos(G.toward(HERO) - G.yaw)) * min(1, dt * (near < 30 ? 1.6 : 0));
    if ((this.callIn -= dt) <= 0) { const i = s.call ?? 0; this.callIn = rnd(24, 34); if (i < LINES.length) { s.call = i + 1; this.call(...LINES[i]); } }
    if ((this.walkIn -= dt) <= 0) { this.walkIn = rnd(45, 70); const kind = g.sound.space.ground(p, g.sound.at)[0], a = rnd(0, 6.28); for (let i = 0; i < 9; i++) g.after(i * .5, () => { const u = (i - 4) * .9; g.shot(kind, { bus: 'step', x: g.eye.x + cos(a) * u + sin(a) * 2.6, y: p.y, z: g.eye.z - sin(a) * u + cos(a) * 2.6, ref: 2.6, gain: .6, rate: 1.15 }); }); if (!s.walk) { s.walk = 1; g.after(5.2, () => g.say('누가 바로 옆을 지나간 것 같은데.', 3.5)); } }
  }
}
export { HERO };
