// 스타페이스(별님이): 눈이 아주 밝아 어둠 속에서도 본다. 귀는 어둡다. 플레이어가 지나간 발자국을 되밟아 따라온다
//   순찰하는 동안 오래 꼼짝하지 않다가 예측할 수 없는 순간에 움직인다. 놓치면 숫자를 세며 숨을 곳을 뒤지고, 이쪽을 본 채 뒷걸음으로 돌아간다
// 능력은 senses.js의 SENSES.star, 여덟 상태는 brain.js에 있다
import { Figures } from './figure.js';
import { rnd } from './monster.js';
import { Hunter } from './brain.js';
import { stretch } from './hunters.js';

const { hypot, atan2, sin, abs, min, max, PI } = Math;
export const STALKER = {
  still: [3, 13], burst: [1.6, 4.5],  // 따라오는 동안 꼼짝하지 않는 시간과 움직이는 시간(초)
  cold: 9,                            // 발자국을 읽지만, 이만큼(초) 지난 것까지만 따라온다
  dash: 6.9,                          // 멀리 떨어졌을 때의 추격 속도
};
const COUNT = ['하나…', '둘…', '셋…', '넷…', '다섯…', '여섯…', '일곱…', '여덟…', '아홉…', '열…', '열하나…'];

export class Stalker extends Hunter {
  constructor(game) { super(game, 'star', { face: ['head', 0, .02, .12], hold: .95 }); this.hidesToCheck = 4; this.load(); }
  // 모델을 받지 못했을 때만 쓰는 간단한 모형
  fallback(dt) { if (!this.failed) return; const f = this.old ??= this.fig.add(this.g.figure.mascot({})).children[0], b = this.body; f.position.set(b.x, b.y, b.z); f.rotation.y = this.yaw; this.ph = (this.ph ?? 0) + dt * this.pace * 1.75; Figures.walk(f, this.ph, this.pace > .2 ? .5 : 0, this.mode === 'grab' ? 1 : 0, .2); }
  get able() { return this.ready || this.failed; }
  start(o) { this.count = 0; this.hold = rnd(1, 4); this.move = 0; this.eyed = 0; this.nerve = rnd(2.5, 8); this.take = 0; if (this.mode === 'follow') this.mode = 'patrol'; }

  // 지나온 길 위, 보이지 않는 곳에서 나타난다. 자리가 없으면 false
  hunt({ near = 26, far = 46, mode = 'patrol', patience = 100, aware } = {}) {
    if (this.g.aloft?.holds || this.g.aloft?.busy || this.g.debuts && !this.g.debuts.done('star') || !this.able || this.g.foe.live || this.g.hidden || this.g.frozen) return false; const g = this.g, T = g.trail, p = g.player.body; for (let i = T.length - 1; i > 0; i--) { const q = T[i], d = hypot(q.x - p.x, q.z - p.z); if (d > far + 20) return false; if (d < near || d > far || !this.hiddenAt(q)) continue; this.appear(q, mode, { at: i, life: patience, aware }); return true; } return false;
  }
  skill(d) { return d > 4 && d < 20 ? stretch(this) : null; }
  stand() { if (this.actor) this.actor.take = this.take; }
  idle(dt) { this.patrol(dt); }
  // 발자국을 되밟는다. 쳐다보는 동안에는 머리만 돌린다. 얼마나 오래 버틸지는 매번 다르다
  patrol(dt) {
    const g = this.g, d = this.d; this.act = 'watch'; this.eyed = this.seen && d < 36 ? this.eyed + dt : max(0, this.eyed - dt * .5);
    if (this.eyed > .15 && this.eyed < this.nerve && d > 6) { this.hold = max(this.hold, .4); return; } if (this.eyed >= this.nerve) { this.eyed = 0; this.nerve = rnd(2, 9); this.hold = 0; this.move = rnd(.5, 1.6); if (d > 17 && Math.random() < .4) return this.blinkOut(); }
    if (this.hold > 0) { this.hold -= dt; return; } if (this.move <= 0) this.move = rnd(...STALKER.burst); this.move -= dt; if (this.move <= 0) this.hold = rnd(...STALKER.still) * (d > 26 ? .3 : 1);
    const T = g.trail, n = T[this.at = min(this.at, max(0, T.length - 1))]; if (!n || g.time - (n.t ?? 0) < STALKER.cold) { const q = this.point ??= this.around(this.home, 2, 8); if (!q || this.travel(q, this.k.walk * .7, dt)) this.point = null; return; } if (this.travel(n, this.k.walk * (d > 28 ? 1.5 : 1), dt)) { this.at = min(this.at + 1, T.length - 1); Object.assign(this.home, { x: n.x, y: n.y, z: n.z }); }
  }
  rest() { this.at = this.closest(); this.enter('patrol', { point: null }); }
  perk() { this.sing('star_turn', { gain: .7, ref: 4, rate: 1.1, length: 1.6 }); }
  menace() { if (this.rage) return this.sing('rage_star', { from: [2, 3], gain: 1.1, rate: rnd(.9, 1.1), ref: 9, solid: false, raw: true }); this.sing('star_noise', { gain: .8, rate: rnd(1, 1.3), ref: 4 }); this.sing('star_click', { gain: .9, rate: rnd(.9, 1.2), ref: 4 }); }
  lunge() { this.sing('groan', { from: [0, 1], gain: .8, rate: 1.7, ref: 8, solid: false, send: .9 }); }
  drive(dt, d) { if (this.rage) return 7.2; return d > 15 ? STALKER.dash : this.k.run; }
  shift(m) { if (m === 'search') { this.count = 0; this.countIn = 1.5; } }
  // 숨을 곳 앞에 서서 숫자를 세고 돌아간다. 숨는 걸 보지 못했으면 바로 앞까지 와도 찾지 못한다
  search(dt, d) { if ((this.countIn -= dt) <= 0 && this.count < 11) { this.countIn = rnd(1.3, 1.9); const w = COUNT[this.count++]; this.sing('star_voice', { gain: .6 * this.near(), rate: rnd(.9, 1.1), length: 1, ref: 4, fadeIn: .1, fadeOut: .4, offset: Math.random() * 3 }); if (d < 18) this.g.ui.sub(w, 1.4); } super.search(dt, d); }
  retire() { if (!this.seen && this.d > 12) return this.vanish(); this.fold(); }
  fold() { this.enter('leave', { done: false, at: max(0, this.closest() - 1) }); }
  // 온 길을 되돌아가다 보이지 않게 되면 사라진다. 얼굴은 끝까지 이쪽을 본다
  leaving(dt, d) { this.act = 'leave'; this.gaze = null; this.at = max(0, this.at - (this.done ? 1 : 0)); const q = this.g.trail[this.at]; this.done = !q || this.go(q.x, q.z, 2.2, dt, true) || this.stuck > 1.5; if (this.done) this.stuck = 0; if ((this.t > 5 && d > 12 && this.hiddenAt(this.body)) || d > 60 || this.t > 45) this.vanish(); }

  // 발소리는 prowl.js. 가면 안의 소리는 플레이어가 가만히 있을 때 더 또렷하다
  noise(n) { if (n === 'click' && this.d < 24) this.sing('star_click', { gain: this.mode === 'chase' ? .55 : .7, rate: rnd(.85, 1.1), ref: 3.4 }); }
  murmur(dt, d) {
    if (this.rage) { if (d < 40) this.every('pant', dt, 2.2, 4.6, () => this.sing('rage_star', { cut: 4, gain: .8, rate: rnd(.88, 1.08), ref: 6, raw: true }), 1.2); return; }
    const g = this.g, calm = this.still = hypot(g.player.vx, g.player.vz) < .4 ? min(1, (this.still ?? 0) + dt / 2.5) : 0; if (d > 34) return; this.every('voice', dt, 5, 14, () => this.sing('star_voice', { gain: (.35 + calm * .5) * this.near() * g.sound.director.lift(1.6, 5), rate: rnd(.85, 1.05), ref: 3.2, fadeIn: .4 }), 2.5); this.every('static', dt, 4, 13, () => this.sing('star_noise', { gain: .18 + calm * .3, rate: rnd(.8, 1.1), ref: 2.4, tone: 5200 }));
    if (this.actor?.turning && this.pace < .3) this.every('neck', dt, 2.6, 5, () => this.sing('star_turn', { gain: .6, ref: 2.8, rate: rnd(.85, 1.1), length: rnd(.8, 2.4), fadeOut: .25 }), .1);
  }
}
