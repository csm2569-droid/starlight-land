// 최종장: 영사기를 켜려는 순간 공원 전체가 깨어난다. 모든 몬스터가 서로 다른 방향에서 모여든다
//   0 부름(지상으로) → 1 소등: 불이 차례로 꺼지고 놀이기구가 하나씩 저절로 울린다 → 2 기척: 멀리 서 있다. 다른 쪽을 보면 없다 → 3 집결: 저마다의 지능과 변이를 지닌 채 온다
//   놀이기구로 NEED번 맞히면 물러나고, 영사기로 돌아가 결말을 볼 수 있다. 저장 = state.swarm
// 역할(ROLE): direct 곧장, flank 돌아서, ambush 놀이기구 곁. 몇 초마다 다시 정한다. 플레이어의 위치를 몰래 알려 주지는 않는다: 누군가 직접 본 자리만 서로 나눈다
import { rnd, pick } from './monster.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math, TAU = PI * 2, ALL = ['rabbit', 'star', 'bear', 'clown', 'sheep', 'doll'];
export const SWARM = { need: 3, stage: 2, direct: 2, roles: 6, wave: [4, 8], back: [22, 34], ring: [26, 48] }; // 필요한 타격 수, 최소 변이 단계, 한꺼번에 곧장 오는 수, 역할을 바꾸는 간격, 등장 간격, 맞은 뒤 돌아오는 시간, 나타나는 거리
const DARK = [['광장', 0, 6, 120], ['회전목마', 0, 6, 0], ['관람차', -168, 20, 5], ['별똥별', 94, 8, 42], ['찻잔', -98, 6, 36]];
const TUNE = [['gala_ride', 0, 6, 0], ['gala_wheel', -168, 12, 5], ['gears', 94, 6, 42], ['gala_plaza', 0, 8, 120], ['motor', -98, 5, 36]];

export class Swarm {
  constructor(game) { this.g = game; this.log = []; this.t = 0; this.out = {}; this.roleIn = 0; this.kinds = []; this.dark = []; }
  get s() { return this.g.state.swarm ??= { step: 0, hits: 0, on: 0, done: 0 }; }
  get active() { return !!this.g.state.swarm?.on && !this.g.state.swarm.done; }
  get all() { const g = this.g; return ALL.map(id => g.realm.who(id)).filter(Boolean); }
  get goal() { const s = this.s; if (!this.active) return this.s.done && !this.g.flag('ended') && this.g.player.body.y > -3 ? { text: '별빛관으로 돌아가 영사기를 켜자', at: [0, -190] } : null; return s.step === 0 ? { text: '지상으로 올라가 놀이기구 소리가 나는 쪽을 확인하자', at: [0, 24] } : { text: `놀이기구로 몰아내자 (${min(s.hits, SWARM.need)}/${SWARM.need})`, at: null }; }
  // 영사기를 처음 켜려 할 때. true면 결말은 아직이다
  begin() {
    const g = this.g, s = this.s; if (s.done) return false; if (!s.on) { s.on = 1; s.step = 0; g.shot('rumble', { ...g.ear(), gain: 1, bus: 'dread', length: 5, fadeOut: 2, solid: false }); g.shot('gala_ride', { ...g.ear(), y: g.eye.y + 9, gain: .35, rate: .5, length: 6, tone: 900, solid: false, bus: 'machine', fadeOut: 2 }); g.after(1.5, () => g.say('영사기가 헛돈다. 천장 위에서, 멈춰 있던 놀이기구들이 한꺼번에 움직이는 소리가 난다.', 6)); g.after(8, () => g.say('전기를 모두 끌어가고 있다. 올라가서 몰아내야 한다.', 5)); for (const m of this.all) g.mut.raise(m.id, SWARM.stage); g.dirty(); g.ui.refresh(); } else g.say('전기가 모자란다. 위에서 끌어가고 있다.', 4); this.load(); return true;
  }
  async load() { if (this.loading) return; this.loading = 1; for (const m of this.all) { await m.load?.(); await new Promise(r => setTimeout(r, 60)); } this.ready = 1; }
  // 이야기 없이 시험할 때와 이어서 할 때
  resume() { const s = this.s; if (s.step > 0) { s.step = 1; this.t = 0; this.stepT = 0; this.n = 0; } this.load(); }
  update(dt) {
    const g = this.g; if (!this.active) return; if (!this.begun) { this.begun = 1; this.resume(); } const s = this.s, p = g.player.body; g.cast?.rest(30); g.events?.rest?.(30); g.scares.rest?.(20); if (g.frozen) return; this.t += dt; this.stepT = (this.stepT ?? 0) + dt;
    if (s.step === 0) { if (p.y > -3 && p.z > -62 && abs(p.x) < 80) this.next(1); return; } if (p.y < -4) return; this[['', 'blackout', 'signs', 'war'][s.step]](dt); this.far(); this.dimming(dt);
  }
  next(n) { this.s.step = n; this.stepT = 0; this.n = 0; this.log.push([+this.t.toFixed(1), 'step', n]); this.g.dirty(); this.g.ui.refresh(); }
  // 1. 불이 차례로 꺼지고, 꺼진 자리에서 음악이 시작된다
  blackout(dt) {
    const g = this.g; this.n ??= 0; if (this.stepT > 1 + this.n * 1.5 && this.n < DARK.length) { const [, x, y, z] = DARK[this.n], T = TUNE[(this.n + 2) % TUNE.length]; g.shot('switch', { x, y, z, cut: 2, gain: 1.4, rate: .5, ref: 60, solid: false, bus: 'machine' }); g.shot('clang', { x, y, z, cut: 1, gain: .9, rate: .45, ref: 60, solid: false, bus: 'machine', delay: .15 }); for (const e of g.air.sources) if (hypot(e.x - x, e.z - z) < 62 && !/^rd_/.test(e.id ?? '') && !this.dark.includes(e) && e.y > -3 && ![...g.lamps.values()].includes(e)) this.dark.push(e); if (this.n === 2) g.view.flash = .1; this.dim = (this.n + 1) / DARK.length; g.flick = .35; g.after(1.6, () => { const l = g.loop(T[0], { bus: 'machine', solid: false, ref: 34, tone: 2200, send: .8 }).at(T[1], T[2], T[3]); l.rate = rnd(.42, .62); l.set(.5, 2); (this.tunes ??= []).push(l); }); this.n++; if (this.n === 1) g.say('광장의 불이 꺼졌다.', 2.5); if (this.n === DARK.length) g.after(2, () => g.say('불이 모두 꺼졌는데 음악은 계속된다.', 4)); }
    if (this.stepT > 11 && (this.ready || this.stepT > 45)) this.next(2);
  }
  dimming(dt) { const g = this.g; if (this.dim) g.gloom = min(this.dim, (g.gloom ?? 0) + dt * .25); }
  // 2. 멀리 하나가 서 있다. 바라보다 눈을 떼면 다른 쪽에 다른 것이 있다
  signs(dt) {
    const g = this.g, m = this.sign; if (m?.live) { if (this.stepT > 34) m.vanish(); return; } if ((this.gapIn = (this.gapIn ?? 1) - dt) > 0) return; if (this.n >= 4 || this.stepT > 30) { this.sign = null; this.next(3); g.say('사방에서 발소리가 다가온다.', 4); g.shot('thunder', { ...g.ear(), gain: .7, solid: false }); this.waveIn = 1.5; return; } this.gapIn = rnd(1.6, 2.6);
    const L = this.all.filter(m => m.ready && !this.kinds.includes(m.id)), k = pick(L.length ? L : this.all.filter(m => m.ready)); if (!k) { this.next(3); return; } const base = g.eye.yaw + PI + (this.n % 2 ? 1 : -1) * rnd(.5, 1.2), q = this.ground(base, 24, 40); if (!q) return; k.appear(q, 'haunt', { stage: 2 }); k.for = rnd(1.2, 2.2); k.shy = 12; this.kinds.push(k.id); this.sign = k; this.n++; k.sing('tread_' + k.id, { from: [0, 1, 2], gain: 1.4, ref: 14, solid: false });
  }
  ground(a, r0, r1, unseen = false) { const g = this.g, p = g.player.body; for (let i = 0; i < 24; i++) { const b = a + rnd(-.6, .6) * (1 + i * .12), r = rnd(r0, r1), x = p.x + sin(b) * r, z = p.z + cos(b) * r, y = g.world.terrain.ground(x, z); if (y == null) continue; const q = g.nav.at({ x, y: y + .1, z }, 2); if (!q || q.tight || unseen && !g.outOfView(q.x, q.y + 1.5, q.z)) continue; if (unseen && !g.nav.now(q, p, { limit: 7000 }).reached) continue; return { x: q.x, y: q.y, z: q.z }; } return null; }
  // 3. 집결
  war(dt) {
    const g = this.g, s = this.s, L = this.all, live = L.filter(m => m.live); if ((this.waveIn = (this.waveIn ?? 1) - dt) <= 0) { this.waveIn = rnd(...SWARM.wave); const wait = L.filter(m => m.ready && !m.live && (this.out[m.id] ?? 0) < this.t && !g.hidden); if (wait.length && !g.scares.busy) { const m = pick(wait), used = live.map(o => atan2(o.body.x - g.player.body.x, o.body.z - g.player.body.z)); let a = rnd(0, TAU), best = -1; for (let i = 0; i < 10; i++) { const b = rnd(0, TAU), gap = min(9, ...used.map(u => abs(atan2(sin(u - b), cos(u - b))))); if (gap > best) { best = gap; a = b; } } const q = this.ground(a, ...SWARM.ring, true); if (q) { g.mut.raise(m.id, SWARM.stage); m.appear(q, 'patrol', { stage: 3, life: 1e6, point: { ...g.player.body } }); m.point = this.last ? { ...this.last } : { x: g.player.body.x + rnd(-9, 9), y: g.player.body.y, z: g.player.body.z + rnd(-9, 9) }; m.role = null; this.roleIn = 0; this.log.push([+this.t.toFixed(1), 'in', m.id]); } } }
    for (const m of live) if (m.sees) this.last = { x: g.player.body.x, y: g.player.body.y, z: g.player.body.z, t: this.t }; if ((this.roleIn -= dt) <= 0) { this.roleIn = SWARM.roles; this.roles(live); } if (s.hits >= SWARM.need && !live.some(m => m.mode === 'hurt' || m.mode === 'evolve')) this.won();
  }
  roles(live) {
    const g = this.g, p = g.player.body, L = live.filter(m => !['hurt', 'held', 'leave', 'perch', 'grab', 'defend', 'evolve'].includes(m.mode)).sort((a, b) => a.d - b.d); let n = live.filter(m => m.tracking).length; const near = g.rides.list.map(r => [hypot(r.at.x - p.x, r.at.z - p.z), r]).sort((a, b) => a[0] - b[0]).filter(q => q[0] < 45).map(q => q[1]);
    for (const m of L) { if (m.tracking) { m.role = 'direct'; continue; } const T = this.last && this.t - this.last.t < 14 ? this.last : null; m.role = n < SWARM.direct && T ? 'direct' : near.length && Math.random() < .35 ? 'ambush' : 'flank'; if (m.role === 'direct') { n++; m.enter('probe', { goal: { ...T, loud: 1 }, there: 0 }); m.eyes.sus = 1.6; } else if (m.role === 'flank' && m.mode !== 'search') { const c = T ?? { x: p.x + rnd(-14, 14), y: p.y, z: p.z + rnd(-14, 14) }; m.enter('probe', { goal: { ...c }, there: 0, sly: true }); m.via = m.flank(c, m.body); } else if (m.role === 'ambush') { const r = pick(near), a = rnd(0, TAU), q = g.nav.at({ x: r.at.x + sin(a) * (r.rim + 2), y: r.at.y, z: r.at.z + cos(a) * (r.rim + 2) }, 3); if (r.danger) m.guard(r); else if (q) m.enter('probe', { goal: { x: q.x, y: q.y, z: q.z }, there: 0 }); } this.log.push([+this.t.toFixed(1), m.role, m.id]); }
  }
  struck(m) { if (!this.active || this.s.step < 3) return; this.s.hits++; this.out[m.id] = this.t + rnd(...SWARM.back) - (m.wild ?? 0) * 3; this.g.dirty(); this.g.ui.refresh(); const n = SWARM.need - this.s.hits; if (n > 0) this.g.after(2.5, () => this.g.say(pick(['공원의 불 하나가 다시 켜졌다.', '음악 하나가 끊어졌다.', '하나가 물러난다.']) + ` ${n}번 남았다.`, 3.5)); this.dim = max(.2, (this.dim ?? 1) - .18); this.g.gloom = this.dim; this.dark.splice(0, Math.ceil(this.dark.length / 3)); this.tunes?.shift()?.set(0, 1.5); }
  // 붙잡혔다가 깨어났다. 모두 다시 흩어졌다가 온다
  fell() { if (!this.active) return; for (const m of this.all) if (m.live && m.mode !== 'grab') m.vanish(); this.waveIn = 9; this.last = null; if (this.s.step === 2) this.next(3); }
  won() { const g = this.g, s = this.s; s.done = 1; s.on = 0; for (const m of this.all) if (m.live) { m.enter('leave', { fleeTo: null, done: false }); m.fleeing = 1; } for (const l of this.tunes ?? []) l.set(0, 3); this.tunes = []; g.gloom = 0; this.dim = 0; this.dark = []; g.view.flash = null; g.after(1.5, () => g.say('놀이기구가 하나씩 멈춘다. 공원에 다시 빗소리만 남았다.', 5)); g.after(7, () => g.say('이제 영사기에 전기가 돌 것이다. 별빛관으로 돌아가자.', 5)); this.log.push([+this.t.toFixed(1), 'won']); this.lod(99); g.dirty(); g.ui.refresh(); g.save?.(); }
  // 여럿을 한꺼번에 그릴 때: 가까운 둘만 털과 그림자를 그린다
  far() { if ((this.lodIn = (this.lodIn ?? 0) - 1) > 0) return; this.lodIn = 20; this.lod(this.g.phone ? 1 : 3); }
  lod(n) { this.all.filter(m => m.live && m.actor).sort((a, b) => a.d - b.d).forEach((m, i) => { m.actor.thin = i >= n; m.actor.body.mesh.castShadow = i < n + 1; }); }
}
