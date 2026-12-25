// 정상일 때의 소리: 구역마다 다른 음악, 사람들의 웅성거림, 안내 방송
// 음악은 그 자리가 정상인 만큼만 들린다. 경계가 다가오면 느려지고 음정이 내려앉다가 끊어진다 (world/veil.js)
import { Loop, rnd, clamp, mix, smooth } from './engine.js';

// [소리, x, y, z, 기준 거리, 크기, 속도]
const TUNES = [['gala_plaza', 0, 7, 120, 15, .95, 1], ['gala_plaza', 0, 8, 236, 11, .5, 1], ['gala_ride', 0, 8, 0, 14, 1, 1], ['gala_wheel', -166, 9, 5, 15, .9, 1], ['gala_arcade', 160, 5, 130, 9, .8, 1], ['gala_wheel', 0, 14, -160, 18, .75, .84], ['gala_ride', 178, 10, 20, 15, .75, 1.12]];
export class Gala {
  constructor(engine, veil) {
    this.e = engine; this.v = veil; this.time = 0; this.music = 1; this.people = 1; this.tunes = TUNES.map(([name, x, y, z, ref, gain, speed]) => ({ x, z, gain, speed, f: 0, l: new Loop(engine, name, { bus: 'gala', ref, roll: 1.25, send: .35, solid: false, vary: 0, whole: true }).at(x, y, z) }));
    this.crowd = [0, 1, 2].map(() => new Loop(engine, 'gala_crowd', { bus: 'gala', wide: true, solid: false, roll: 0, ref: 1, send: .3, seg: [8, 15], fade: 3 })); this.stepIn = 4;
  }
  // hush = 연출이 음악을 죽이는 정도(0이면 음악 없음)
  update(dt, at) {
    const e = this.e, V = this.v, p = e.ears; this.time += dt; const t = this.time; for (const q of this.tunes) {
      const d = Math.hypot(q.x - p.x, q.z - p.z), f = p.y < -4 || d > 110 ? 0 : V.fresh(q.x, q.z) * (V.r > 60 ? smooth(4, 120, V.r) : V.r > 0 ? smooth(-2, 14, V.r) : 0); q.f += (f - q.f) * Math.min(1, dt * 1.6); const k = q.f, sick = V.job && !V.job.up ? 1 - smooth(2, 70, V.r) : 0;
      q.l.set(k > .02 ? q.gain * k * this.music : 0, .4); q.l.speed(q.speed * mix(.5, 1, k) * (1 - sick * .2 + sick * .045 * Math.sin(t * 2.1)), .25);
    }
    const near = p.y < -4 ? 0 : V.near ?? 0; this.crowd.forEach((l, i) => { const a = i * 2.09 + Math.sin(t * .05) * .5; l.at(p.x + Math.cos(a) * 22, p.y + 1, p.z + Math.sin(a) * 22); l.set(near * (.34 + .12 * Math.sin(t * .23 + i * 2)) * (1 - (at?.cover ?? 0) * .7) * (this.people ?? 1), 1.5); if (l.v) l.speed(1 - (V.moving && V.r < 160 ? .25 * (1 - V.r / 160) : 0)); });
  }
}
