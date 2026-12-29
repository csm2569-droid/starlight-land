// 정상적인 생명체가 아닌 것 같은 래빗: 오르골 소리에 멈춰 서는 반응(Lull)과, 감전된 뒤 멋대로 꺾이는 관절(Shiver)
//   Lull은 평소의 '경계'(brain.js의 alert)를 그대로 쓴다. 소리가 난 곳을 바라보기만 하고 다가가지 않으며, 그동안 플레이어를 보거나 발소리를 들으면 하던 대로 반응한다
//   Shiver의 관절 소리는 시간표가 아니라 화면에 보이는 머리와 가슴의 실제 각도에서 난다. 몸이 꺾인 바로 그 프레임에 난다
import { LURES } from '../data/rail.js';
const { atan2, hypot, min, max, sin, sign, acos, abs } = Math, rnd = (a, b) => a + Math.random() * (b - a), CALM = new Set(['idle', 'patrol', 'back']);
export const LULL = { near: 42, for: [6.5, 10], rest: [75, 140] };        // 오르골이 들리는 거리(m), 멈춰 있는 시간, 다음 반응까지(초)
export const SHIVER = { far: 42, tic: [2.2, 11], lurk: [38, 100] };       // 관절 소리가 나는 거리, 고개를 꺾는 틈, 귓가의 속삭임까지의 틈(초)

const rabbitOf = g => { const m = g.story ? g.cast?.who.rabbit : g.gallery?.wild ? g.gallery.m : null; return m?.id === 'rabbit' && m.live ? m : null; };

export class Lull {
  constructor(g) { this.g = g; this.cur = null; this.restFor = 6; this.lookIn = 0; this.log = []; }
  // 지금 울리고 있는 오르골 가운데 가장 가까운 것 (js/audio/places.js의 오르골, 유령열차 선로의 태엽 오르골)
  source(m) {
    const g = this.g, L = [], B = g.sound.places?.box; if (B?.on) L.push(B.o); if ((g.rail?.tune?.gain ?? 0) > .1) { const [x, y, z] = LURES.box.at; L.push({ x, y, z }); }
    const b = m.body; return L.map(q => ({ x: q.x, y: q.y, z: q.z, d: hypot(q.x - b.x, q.z - b.z) })).filter(q => q.d < LULL.near && abs(q.y - b.y) < 9).sort((p, q) => p.d - q.d)[0] ?? null;
  }
  end() { const L = this.cur; if (!L) return; this.cur = null; this.restFor = rnd(...LULL.rest); if (L.m.live && L.m.mode === 'alert') { L.m.cock = 0; L.m.stoop = 0; } }
  update(dt) {
    const g = this.g, L = this.cur; this.restFor -= dt; if (L) return this.hold(L, dt); if (this.restFor > 0 || (this.lookIn -= dt) > 0) return; this.lookIn = .25;
    const m = rabbitOf(g); if (!m || !CALM.has(m.mode) || m.staged || m.fake || m.air || g.frozen || g.evolve?.on || g.cine?.locked || m.d > 60) return; const q = this.source(m); if (!q) return;
    const goal = { x: q.x, y: q.y, z: q.z, loud: 0 }; this.cur = { m, q, goal, t: 0, for: rnd(...LULL.for), side: Math.random() < .5 ? 1 : -1, gone: 0 }; m.halt?.(); m.enter('alert', { goal, go2: false, for: this.cur.for }); m.sing('rabbit_cloth', { gain: .7, rate: 1.4, ref: 5 }); this.log.push([+g.time.toFixed(1), +q.d.toFixed(0)]); if (this.log.length > 30) this.log.shift();
  }
  // 뚝 멈춰 소리 쪽으로 고개를 돌리고, 가락에 맞춰 아주 느리게 기울인다. 음악이 끊기면 고개가 반대로 꺾인다
  hold(L, dt) {
    const m = L.m, b = m.body; L.t += dt; if (!m.live || m.mode !== 'alert' || m.goal !== L.goal || this.g.frozen) return this.end(); if (!L.gone && L.t > 1 && !this.source(m)) { L.gone = L.t; L.side = -L.side; m.for = min(m.for, m.t + 2.4); }
    const a = atan2(L.q.x - b.x, L.q.z - b.z), k = min(1, max(0, L.t - .5) / 2.2), u = L.gone ? min(1, (L.t - L.gone) / .12) : 0; m.swingIn = .5; m.swing = 0; m.glance = { a, t: .5 }; if (m.t >= 1.6) m.face(a, dt * .6); m.cock = L.side * (L.gone ? -1 + 2 * u : k * (.75 + .2 * sin(L.t * 1.6))); m.stoop = L.gone ? 0 : .3 * k;
  }
}

export class Shiver {
  constructor(g) { this.g = g; this.was = null; this.cool = 0; this.ticIn = 3; this.lurk = rnd(20, 50); this.last = -1; this.log = []; }
  // 꺾인 크기에 맞는 소리. 바로 앞의 것은 다시 쓰지 않는다
  crack(m, amp) { const [a, n] = amp > .95 ? [12, 4] : amp > .5 ? [6, 6] : [0, 6]; let i; do i = a + Math.floor(Math.random() * n); while (i === this.last); this.last = i; m.sing('rabbit_joint', { cut: i, gain: min(1.25, .55 + amp * .6), rate: rnd(.84, 1.2), ref: 5, roll: 1.15, send: .9, raw: true }); this.cool = (Math.random() < .35 ? rnd(4, 10) : Math.random() < .4 ? rnd(.25, .6) : rnd(1.2, 3.4)) * (m.tracking ? 1.5 : 1); this.log.push([+this.g.time.toFixed(2), i, +amp.toFixed(2)]); if (this.log.length > 60) this.log.shift(); }
  update(dt) {
    const g = this.g, m = rabbitOf(g), v = g.voice; this.cool -= dt; if (!m || !m.actor || g.frozen || g.evolve?.on || g.cine?.cur || m.mode === 'grab' || m.d > SHIVER.far || v?.state(m) !== 'wreck') { this.was = null; return; }
    // 가슴에 대한 머리의 방향이 한 번에 얼마나 돌아갔는지
    const B = m.actor.rig.b, q = B.chest.Q.clone().invert().multiply(B.head.Q), w = this.was; this.was = q; if (w) { const amp = 2 * acos(min(1, abs(q.dot(w)))); if (amp > (m.tracking ? .42 : .26) && this.cool <= 0) this.crack(m, amp); }
    const loose = !m.tracking && m.mode !== 'haunt' && !m.staged; if (!loose) return;
    if (m.d < 34 && (this.ticIn -= dt) <= 0) { this.ticIn = SHIVER.tic[0] + (SHIVER.tic[1] - SHIVER.tic[0]) * Math.random() ** 2; m.cock = -(sign(m.cock) || 1) * rnd(.7, 1); m.swing = -m.swing || rnd(-.8, .8); m.swingIn = rnd(.4, 1.6); m.actor.wreck.surge = 1; this.crack(m, rnd(.3, 1.2)); }
    // 보이지 않을 때 귓가에서 아주 작게
    if (!m.sees && (this.lurk -= dt) <= 0) { if (v.cur || v.busy || g.hidden && Math.random() < .5 || g.scares?.busy) { this.lurk = 2; return; } this.lurk = rnd(...SHIVER.lurk); v.say('wreck', Math.random() < .62 ? 'hiss' : 'giggle', { ear: Math.random() < .5 ? 1 : -1 }); }
  }
}
