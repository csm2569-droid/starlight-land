// 토끼의 뒷이야기와 여운. 쫓아오지 않아도 불안하게 만드는 일들
//   지켜보기: 멀리 서 있던 토끼가, 눈을 뗄 때마다 다른 곳에 서 있다. 다가가거나 오래 보면 없다
//   여운: 괴물이 사라진 뒤에도 발소리와 숨소리는 조금 더 이어진다
//   후반의 중앙 광장: 처음 토끼를 만난 자리로 돌아간다. 불이 모두 꺼지고, 한동안 아무 일도 일어나지 않는다
//   그다음 분수 앞에 토끼가 서 있다. 움직이지 않지만, 눈을 뗐다가 다시 볼 때마다 조금씩 가까워져 있다
import { HERO } from './opening.js';

const { sin, cos, hypot, max, min, PI } = Math, rnd = (a, b) => a + Math.random() * (b - a);
export const PLAZA = { r: 30, wait: 13, late: 24, close: [.72, .66, .6], stop: 3.6 };   // 광장으로 치는 거리, 아무 일도 없는 시간, 끝까지 가운데만 보고 있어도 나타나는 때(초)

export class Echo {
  constructor(g) { this.g = g; this.eyes = null; this.scene = null; this.met = null; }
  // 보이지 않는 발소리가 p에서 시작해 멀어진다. 바닥에 맞는 소리가 난다
  trail(p, n = 6, away = true) { const g = this.g, e = g.eye, a = Math.atan2(p.x - e.x, p.z - e.z) + rnd(-.5, .5) + (away ? 0 : PI), kind = g.sound.space.ground(g.player.body, g.sound.at)[0]; for (let i = 0; i < n; i++) g.after(.5 + i * .58 + rnd(0, .07), () => g.shot(kind, { bus: 'step', x: p.x + sin(a) * i * 1.1, y: g.player.body.y, z: p.z + cos(a) * i * 1.1, ref: 3, gain: .8, rate: rnd(.72, .82), send: .7 })); }
  // 괴물이 물러난 자리. 셋에 하나쯤
  gone(m) { const g = this.g; if (g.act === 'gala' || g.frozen || Math.random() > .4) return; const b = { x: m.body.x, z: m.body.z }, d = hypot(b.x - g.eye.x, b.z - g.eye.z); g.after(rnd(2, 5), () => { if (g.foe.live) return; const p = d < 24 ? b : g.behind(7, rnd(-.6, .6)); this.trail(p, Math.floor(rnd(4, 9)), Math.random() < .6); if (Math.random() < .5) g.after(rnd(4, 6), () => g.shot('whisper', { ...g.behind(1.8, rnd(-.8, .8)), gain: .32, ref: 1.6, rate: .7, length: 1.8, fadeOut: .5 })); }); }

  // ── 지켜보는 토끼 ──
  watcher() {
    const g = this.g, G = g.greeter; if (this.eyes || this.scene || G.on || g.foe.live || g.hidden || g.debuts && !g.debuts.done('rabbit') || g.sound.space.building(g.eye) || g.eye.y < -4) return false; if (!G.ready) { g.cast.prepare('rabbit'); return false; }
    const q = g.cast.spot({ r: [24, 38], seen: true, room: .8 }); if (!q || !G.stand(q, { act: 'idle' })) return false; G.still = false; this.eyes = { t: 0, n: 0, seen: 0 }; g.cast.rest(35); return true;
  }
  watch(dt) {
    const g = this.g, G = g.greeter, W = this.eyes; if (!G.on || g.foe.live || g.frozen) { G.leave(); this.eyes = null; return; } W.t += dt; const d = G.d, see = G.visible(.7); if (see) { W.seen += dt; W.far = 0; } else W.far = (W.far ?? 0) + dt; const hid = G.hiddenNow();
    const end = steps => { G.leave(); this.eyes = null; g.cast.rest(25); g.events.randomIn = max(g.events.randomIn, 30); if (steps) this.trail(g.behind(4, rnd(-.5, .5)), 5, true); };
    if (W.t > 45) return hid ? end(false) : 0; if (d < 7 && see) { g.flick = .5; g.after(.18, () => { if (this.eyes === W) end(true); }); W.t = 40; return; }
    if (hid && W.seen > .8 && W.far > .5) { W.seen = W.far = 0; if (++W.n > 3 || Math.random() < .2) return end(true); const r = max(8, d * rnd(.5, .7)), q = g.cast.spot({ r: [r * .8, r * 1.15], seen: false, room: .6, front: true }); if (!q) return; G.leave(); G.stand(q, { act: W.n > 1 ? 'watch' : 'idle' }); }
  }

  // ── 후반의 중앙 광장 ──
  get due() { const g = this.g; return g.has('key_star') && g.has('key_castle') && g.debuts?.all !== false && !g.flag('plaza') && !g.flag('below') && g.rail?.open !== false && g.pincer?.open !== false && g.clock?.open !== false; }
  plaza(dt) {
    const g = this.g, G = g.greeter, p = g.player.body, d = hypot(p.x - HERO.x, p.z - HERO.z), S = this.scene; if (!S) {
      if (!this.due || d > 90) return; if (!G.ready) G.load(); if (d > PLAZA.r || g.foe.live || g.hidden || g.peeking || g.scares.busy || this.eyes || !G.ready || !G.free || g.sound.space.building(g.eye)) return; this.scene = { t: 0, step: 0, n: 0, look: 0, off: 0 }; g.stopTape(); g.after(4, () => { if (this.scene) g.plaza?.blackout(1); }); g.events.ghosts.length || (g.events.soon = undefined); return;
    }
    S.t += dt; g.cast.rest(60); g.events.rest(60); g.scares.rest(60); g.sound.director.calmFor = 2; if (d > PLAZA.r + 14 && S.step < 2) { G.leave(); this.scene = null; g.plaza?.blackout(0); return; }
    if (S.step === 0 && S.t > PLAZA.wait) { const hid = g.outOfView(HERO.x, HERO.y + 1.4, HERO.z); if ((hid || S.t > PLAZA.late) && d > 5) { if (!hid) g.flick = .45; S.step = 1; g.after(hid ? 0 : .15, () => { G.stand(HERO, { act: 'watch' }); S.at = S.t; }); } }
    if (S.step === 1 && G.on) { if (S.t > (S.at ?? 0) + 14 && G.seen < .3 && !S.tap) { S.tap = 1; g.shot('tine', { ...HERO, y: 4, cut: 1, gain: .5, ref: 7, solid: false, bus: 'machine' }); } const see = G.visible(.75), e = G.d; if (see) { S.look += dt; S.off = 0; } else S.off += dt;
      if (S.look > .7 && S.off > .35 && G.hiddenNow() && S.n < 3 && e > PLAZA.stop + 1) { // 눈을 뗀 사이에 다가온다
        const c = max(PLAZA.stop, e * PLAZA.close[S.n]), a = Math.atan2(G.p.x - p.x, G.p.z - p.z), q = [0, .3, -.3, .6, -.6, .95, -.95].map(k => ({ x: p.x + sin(a + k) * c, z: p.z + cos(a + k) * c })).find(q => !g.world.resolve({ x: q.x, y: (g.world.ground(q.x, q.z, p.y + 1)?.y ?? p.y) + .05, z: q.z })) ?? HERO, y = g.world.ground(q.x, q.z, p.y + 1)?.y ?? HERO.y; G.leave(); G.stand({ x: q.x, y, z: q.z }, { act: 'watch' }); S.n++; S.look = S.off = 0; S.at = S.t; if (S.n === 2) g.shot('step_stone', { ...G.p, gain: .5, rate: .7, ref: 3 }); }
      if (S.n >= 3 && S.look > 1.6 || e < 3 && S.look > .5 || S.t > (S.at ?? 0) + 40 && S.look > 2) { S.step = 2; S.spot = { ...G.p }; S.t = 0; g.ui.sub('“어서 와. 또 왔네.”', 4); g.shot('voices', { ...HERO, y: 4, gain: .4, rate: .5, length: 2, tone: 1300, ref: 6, solid: false }); } }
    if (S.step === 2 && S.t > 2.6) { S.step = 3; g.veil.to(24, 2.2, { at: S.spot, soft: 5, curve: t => t * t * (3 - 2 * t) }); g.after(1.1, () => G.fresh(1)); } // 그 자리만 그날 저녁으로 돌아온다
    if (S.step === 3 && S.t > 8.4) { S.step = 4; g.veil.to(-40, 1.1, { at: S.spot, soft: 5 }); g.after(.55, () => G.fresh(0)); g.after(.6, () => { g.flick = 1.1; }); }
    if (S.step === 4 && S.t > 9.9) { S.step = 5; G.leave(); g.shot('switch', { ...g.ear(), cut: 1, gain: .4, bus: 'machine' }); g.setFlag('plaza'); g.after(2.2, () => g.shot('whisper', { ...g.behind(1), gain: .7, ref: 1.5, rate: .62, length: 3, fadeOut: .8 })); g.after(3.6, () => this.trail(g.behind(1.6), 7, true)); g.after(8, () => g.say('사진 속과 같은 자리, 같은 자세였다. 처음부터 계속 저기 서 있었던 건지도 모른다.', 6)); g.after(9, () => { this.scene = null; }); g.after(26, () => g.plaza?.blackout(0)); g.gadgets.turn(2); }
  }
  update(dt) { if (this.eyes) this.watch(dt); this.plaza(dt); }
}
