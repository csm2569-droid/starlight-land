// 몬스터가 있다는 느낌: 나타나기 전의 징조, 가까이 있을 때 흔들리는 불빛과 물건, 가라앉는 주변 소리
//   징조  몬스터가 나타날 때가 가까워지면(cast.js의 heat) 그 몬스터의 발소리나 몸소리, 꺼지는 등, 흔들리는 문이 먼저 온다
//   바깥  실내에 오래 머무르면 문밖에 무언가가 와서 섰다가 돌아간다
//   곁    등이 떨리고, 손전등이 끊기고, 물건이 덜컹거리고, 빗소리가 한 겹 멀어진다
import { comfort } from './comfort.js';

const { hypot, sin, cos, max, min, abs, atan2 } = Math, rnd = (a, b) => a + Math.random() * (b - a), any = a => a[Math.floor(Math.random() * a.length)];
export const PRESENCE = {
  from: .5,          // 나타나기까지 필요한 양의 이만큼이 차면 징조가 시작된다
  sign: [9, 19],     // 징조 사이의 간격(초)
  stay: 26,          // 실내에 이만큼(초) 머물러야 문밖에 온다
  outside: [80, 150], // 문밖에 다시 오기까지(초)
  lamp: 9,           // 몬스터와 이 거리(m) 안의 등이 떨린다
};
const VOICE = { rabbit: ['rabbit_laugh', .5], bear: ['bear_growl', .5, 1], clown: ['clown_tune', .6, 0], sheep: ['sheep_bell', .6], doll: ['doll_choir', .5], star: ['star_turn', .6] };
const CALM = { idle: 0, show: 0, hidden: 0, stand: 0 };

export class Presence {
  constructor(g) { this.g = g; this.signIn = 6; this.outIn = 60; this.stay = 0; this.last = ''; this.lit = new Set(); this.shut = []; this.torch = 1; this.log = []; }
  note(n) { this.last = n; this.log.push([+this.g.time.toFixed(1), n]); if (this.log.length > 200) this.log.shift(); }

  // ── 나타나기 전 ──
  sign(id) {
    const g = this.g, e = g.eye, kinds = ['steps', 'voice', 'lamp', 'door'].filter(k => k !== this.last).sort(() => Math.random() - .5); for (const k of kinds) if (this[k](id, e)) { this.note(k); return true; } return false;
  }
  // 보이지 않는 곳을 몇 걸음 지나가다 멈춘다. 끝에는 이쪽을 향해 한 걸음 더 딛는다
  steps(id, e) { const g = this.g, inside = g.sound.space.building(e), a = e.yaw + rnd(-1.2, 1.2), r = rnd(16, 28) * (inside ? .6 : 1), x = e.x + sin(a) * r, z = e.z + cos(a) * r, w = rnd(0, 6.28), n = Math.floor(rnd(4, 8)), gap = { rabbit: .62, star: .8, bear: .95, clown: .45, sheep: .55, doll: .5 }[id]; let t = 0; for (let i = 0; i < n; i++) { const last = i === n - 1, k = last ? 2.4 : 1; t += gap * k * rnd(.85, 1.2); const at = { x: x + sin(w) * i * .9 - (last ? sin(a) * 2 : 0), y: e.y - 1.5, z: z + cos(w) * i * .9 - (last ? cos(a) * 2 : 0) }; g.after(t, () => { if (!g.foe.live) g.shot('tread_' + id, { bus: 'foe', foe: true, ...at, from: [0, 1, 2, 3, 4], gain: last ? 1 : .8, ref: 6, tone: 2600, send: .9, rate: rnd(.92, 1.04) }); }); } return true; }
  voice(id, e) { const [n, k, cut] = VOICE[id], g = this.g, a = e.yaw + rnd(-1.3, 1.3), r = rnd(18, 30); g.shot(n, { bus: 'eerie', x: e.x + sin(a) * r, y: e.y, z: e.z + cos(a) * r, gain: k * g.sound.director.lift(1.8, 3), ref: 7, tone: 2200, send: 1, rate: rnd(.8, .95), ...(cut !== undefined ? { cut } : {}), length: 2.6, fadeOut: .8 }); return true; }
  // 앞쪽의 등 하나가 떨리다 꺼진다. 잠시 뒤 다시 켜진다
  lamp(id, e) { const L = this.g.air.sources.filter(s => { const d = hypot(s.x - e.x, s.z - e.z); return !s.dread && d > 5 && d < 26 && abs(s.y - e.y) < 9 && cos(atan2(-(s.x - e.x), -(s.z - e.z)) - e.yaw) > .5; }); if (!L.length) return false; const s = any(L); this.shut.push({ s, t: 0, len: rnd(2.6, 5) }); this.g.shot('switch', { x: s.x, y: s.y, z: s.z, cut: 1, gain: .5, ref: 5, rate: .8, bus: 'machine' }); return true; }
  door() { const g = this.g, p = g.player.body, q = g.doors.near(p, 20).filter(q => hypot(q.x - p.x, q.z - p.z) > 4); if (!q.length) return false; const d = any(q); if (!d.locked && !g.doors.opened(d) && Math.random() < .5) return g.doors.swing(d, true, null, { quiet: true }) !== false; d.shake = .3; g.shot('door_bash', { bus: 'foe', foe: true, x: d.x, y: d.y + 1.2, z: d.z, from: [4, 5, 6], gain: .45, ref: 4, send: .8, rate: rnd(.8, .95), solid: false }); return true; }

  // ── 안전하다고 여긴 방의 문밖 ──
  outside() {
    const g = this.g, p = g.player.body, q = g.doors.near(p, 13).filter(q => !g.doors.opened(q) && hypot(q.x - p.x, q.z - p.z) > 2.2).sort((a, b) => hypot(a.x - p.x, a.z - p.z) - hypot(b.x - p.x, b.z - p.z))[0]; if (!q) return false; const who = Object.keys(g.cast.who).filter(id => g.debuts?.free(id) !== false); if (!who.length) return false; const id = any(who), v = g.doors.local(q, p)[1] > 0 ? -1 : 1, at = k => ({ x: q.x + sin(q.rot) * v * k + cos(q.rot) * k * .4, y: q.y + .1, z: q.z + cos(q.rot) * v * k - sin(q.rot) * k * .4 }), live = f => () => { if (!g.foe.live && !g.doors.opened(q)) f(); }, o = { bus: 'foe', foe: true, ref: 4, send: .8 };
    let t = 0; for (let i = 0; i < 5; i++) { t += rnd(.6, .85); const a = at(7 - i * 1.5); g.after(t, live(() => g.shot('tread_' + id, { ...o, ...a, from: [0, 1, 2, 3, 4], gain: .8, tone: 1800 }))); } g.after(t + 2.4, live(() => { g.shot('door_bash', { ...o, x: q.x, y: q.y + 1.1, z: q.z, from: [4, 5, 6], gain: .4, rate: .85, solid: false }); q.shake = .25; })); t += rnd(5, 8); for (let i = 0; i < 5; i++) { t += rnd(.7, 1); const a = at(1 + i * 1.6); g.after(t, live(() => g.shot('tread_' + id, { ...o, ...a, from: [0, 1, 2, 3, 4], gain: .7, tone: 1500 }))); } this.note('outside'); return true;
  }

  // 응시하던 몬스터가 사라지는 순간, 그 둘레의 등이 함께 꺼진다
  dark(m) { for (const s of this.g.air.sources) if (hypot(s.x - m.body.x, s.z - m.body.z) < 14 && abs(s.y - m.body.y) < 9) this.shut.push({ s, t: .6, len: rnd(2.5, 4) }); this.g.shot('switch', { x: m.body.x, y: m.body.y + 2, z: m.body.z, cut: 2, gain: .7, ref: 6, bus: 'machine' }); this.g.after(1.4, () => !this.g.foe.live && this.note('gone')); }

  update(dt) {
    const g = this.g, e = g.eye, t = g.time, L = g.prowl.all(), now = new Set(); let near = 0, torch = 1;
    // ── 가까이 있을 때 ──
    for (const m of L) {
      if (m.mode in CALM || m.fixedScene) continue; const b = m.body, d = m.d, hot = m.tracking || m.mode === 'tail' || m.mode === 'haunt'; near = max(near, (1 - d / 26) * (hot ? 1 : .7)); for (const s of g.air.sources) { const r = hypot(s.x - b.x, s.z - b.z); if (r < PRESENCE.lamp && abs(s.y - b.y) < 9) { s.dread = max(now.has(s) ? s.dread : 0, (1 - r / PRESENCE.lamp) * (hot ? 1 : .6)); now.add(s); } }
      if (d < 10 && hot && m.id !== 'star') { const k = 1 - d / 10; if (sin(t * 19 + d) * sin(t * 6.1) > 1 - k * .62) torch = min(torch, comfort.steady ? .8 : .35); }
      if (d < 16 && m.pace > .6) m.every('shudder', dt, 2.5, 7, () => { const q = g.doors.near(b, 5)[0]; if (q) q.shake = .22; g.shot('rattle', { x: b.x + rnd(-2, 2), y: b.y + 1.4, z: b.z + rnd(-2, 2), from: [0, 1], gain: .12 + .14 * (m.mode === 'chase'), ref: 3, rate: rnd(.8, 1.1), bus: 'machine' }); });
    }
    this.shut = this.shut.filter(q => { q.t += dt; const k = q.t < .6 ? (sin(t * 47) > 0 ? .9 : .2) : q.t < q.len ? 1 : 0; if (k) { q.s.dread = max(now.has(q.s) ? q.s.dread : 0, k); q.s.out = q.t >= .6; now.add(q.s); } return k; }); for (const s of this.g.swarm?.dark ?? []) { s.dread = 1; s.out = true; now.add(s); } for (const s of this.lit) if (!now.has(s)) { s.dread = 0; s.out = false; } this.lit = now;
    this.torch += (torch - this.torch) * min(1, dt * 30); this.near = near; g.sound.director.around = max(0, near); if (!g.story) return;

    // ── 나타나기 전 ──
    const c = g.cast; if (L.length || g.frozen || g.hidden || g.scares.busy || g.tapes.length || g.echo.scene || g.events.ending || !g.flag('gate_shut')) { this.stay = 0; return; }
    const k = Object.keys(c.heat).sort((x, y) => c.heat[y] - c.heat[x])[0]; if (c.heat[k] > PRESENCE.from * c.needs(k) && c.restFor < 24 && (this.signIn -= dt) <= 0) this.signIn = this.sign(k) ? rnd(...PRESENCE.sign) : 5;
    const inside = !!g.sound.space.building(e); this.stay = inside ? this.stay + dt : 0; if ((this.outIn -= dt) <= 0 && this.stay > PRESENCE.stay) { this.outIn = this.outside() ? rnd(...PRESENCE.outside) : 12; if (this.last === 'outside') this.stay = 0; }
  }
}
