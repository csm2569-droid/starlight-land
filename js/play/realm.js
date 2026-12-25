// 영역: 몬스터마다 지키는 놀이기구가 있다. 그 둘레에서는 존재 암시 → 관찰 → 위협 → 추격 → 영역 방어로 단계가 오른다
//   암시와 관찰은 여기, 위협과 추격은 brain.js, 방어는 brain.js의 defend. 놀이기구를 돌리면(rides.js의 noise) 담당 몬스터가 장치를 부수러 온다
// 붙박이가 아니다: 자리를 비우면 원래의 등장 방식(cast.js, stalker.js)대로 공원을 돌아다닌다. 변이할수록 멀리까지 나간다
import { rnd, pick } from './monster.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math, TAU = PI * 2;
export const REALM = { near: 40, omen: 9, watch: 26, gap: [70, 130], come: [5, 11], back: 45 }; // 거리(m), 암시와 관찰까지 머문 시간(초), 관찰 사이의 간격, 장치 소리를 듣고 오는 데 걸리는 시간, 맞고 물러난 뒤 다시 오기까지
export const HOME = { rabbit: ['carousel'], star: ['wheel'], bear: ['coaster', 'tower', 'press'], clown: ['train', 'cannon'], sheep: ['cups', 'pendulum'], doll: ['claw'] };
const OMEN = { rabbit: ['rabbit_breath', { gain: .5, rate: .8 }], star: ['star_voice', { gain: .5, length: 3 }], bear: ['bear_hum', { gain: .6, length: 4 }], clown: ['clown_tune', { gain: .5, rate: .8, length: 4 }], sheep: ['sheep_bell', { gain: .6 }], doll: ['doll_clack', { gain: .7 }] };
const WHISPER = { rabbit: '멈춘 말들 사이에서 누군가 숨을 쉰다.', star: '아주 높은 곳에서 숫자를 세는 소리가 들린다.', bear: '철골이 천천히 휘는 소리가 난다. 바람은 불지 않는다.', clown: '승강장 장식 사이에서 태엽 소리가 난다.', sheep: '찻잔 쪽에서 방울 소리가 난다. 누군가 작게 부르는 것 같다.', doll: '진열된 인형의 수가 아까와 다르다.' };

export class Realm {
  constructor(game) { this.g = game; const s = game.state.realm ??= {}; this.s = s; this.at = null; this.stay = 0; this.nextIn = 12; this.calls = []; this.rest = {}; this.log = []; }
  who(id) { const g = this.g; return id === 'star' ? g.stalker : g.cast?.who[id] ?? (g.gallery?.m?.id === id ? g.gallery.m : null); }
  rec(id) { return this.s[id] ??= { omen: 0, seen: 0, hits: 0 }; }
  get quiet() { const g = this.g; return g.story && g.act === 'ruin' && !g.opening && !g.foe?.live && !g.scares.busy && !g.frozen && !g.mount && !g.hidden && !g.tapes.length && !g.events.ending && !g.swarm?.active && g.player.body.y > -4; }

  // 저마다의 첫 등장이 끝나기 전, 그리고 보스 사건이 진행되는 동안에는 나오지 않는다
  held(id) { const g = this.g; return !g.debuts?.done(id) && !!g.debuts || (id === 'rabbit' ? !!(g.orgel?.holds || g.orgel?.busy) : id === 'star' ? !!(g.aloft?.holds || g.aloft?.busy) : id === 'bear' ? !!g.meet?.holds : id === 'clown' ? !!(g.launch?.holds || g.launch?.on || g.rail?.on) : id === 'sheep' ? !!(g.teacup?.holds || g.teacup?.busy || g.clock?.on) : id === 'doll' && !!(g.exhibit?.holds || g.exhibit?.busy || g.pincer?.on)); }
  // ── 놀이기구 소리 ──
  heard(ride) {
    const g = this.g; for (const m of g.prowl.all()) { const L = hypot(m.body.x - ride.at.x, m.body.z - ride.at.z), mine = ride.owner === m.id; if (m.mode === 'perch') { if (mine && !m.seatOf?.stay && L < 60) { m.enter('alert', { goal: { ...ride.at }, go2: true, for: 1 }); m.guard(ride); } continue; } if (mine ? L < 75 : m.wild > 1 && L < 34) m.guard(ride); }
    if (!g.story || !ride.owner || this.held(ride.owner) || this.calls.some(c => c.id === ride.owner) || g.swarm?.active) return; const m = this.who(ride.owner); if (!m || m.live) return; m.load?.(); if ((this.rest[ride.owner] ?? 0) > g.time) return; this.calls.push({ id: ride.owner, ride, at: g.time + rnd(...REALM.come) - (m.wild ?? 0) * .8, t: 0 });
  }
  departed(ride) { const m = this.who('clown'); if (m?.live && m.mode === 'perch') { m.enter('alert', { goal: { ...ride.at }, go2: true, for: .1 }); m.guard(ride); m.sing('clown_laugh', { gain: 1, rate: 1.1, ref: 9, solid: false }); } }
  struck(m, ride) { const s = this.rec(m.id); s.hits++; s.last = ride; this.g.dirty(); }
  // 맞고 물러났다. 한동안 오지 않는다. 변이할수록 빨리 돌아온다
  beaten(m) { const n = m.wild ?? 0; this.rest[m.id] = this.g.time + REALM.back - n * 8; const c = this.g.cast; if (c) c.rest(max(12, 40 - n * 7)); }

  // 놀이기구 가까이, 플레이어에게 보이지 않으면서 걸어서 올 수 있는 자리
  place(ride, from = 18, to = 40) { const g = this.g, c = ride.at, q0 = ride.bait({ body: { x: c.x + 1, y: c.y, z: c.z + 1 } }), p = g.player.body; let best = null; for (let i = 0; i < 46; i++) { const a = rnd(0, TAU), r = rnd(from, to), x = c.x + sin(a) * r, z = c.z + cos(a) * r, y = g.world.terrain.ground(x, z) ?? c.y, q = g.nav.at({ x, y: y + .1, z }, 2); if (!q || q.tight || hypot(q.x - p.x, q.z - p.z) < 14 || !g.outOfView(q.x, q.y + 1.6, q.z)) continue; const w = g.nav.now(q, q0, { limit: 5000 }); if (w.reached || hypot(w.path.at(-1).x - q0.x, w.path.at(-1).z - q0.z) < 2.4) return { x: q.x, y: q.y, z: q.z }; best ??= q; if (i > 30) break; } return null; }
  bring(id, ride) { const m = this.who(id), g = this.g; if (!m?.ready || m.live) return false; const q = this.place(ride); if (!q) return false; m.appear(q, 'patrol', { stage: 2, point: { ...q } }); m.point = { ...q }; Object.assign(m.home, q); m.role = 'guard'; this.log.push([+g.time.toFixed(1), id, 'called', ride.id]); return m; }

  update(dt) {
    const g = this.g; if (!g.story || g.act === 'gala') return; const p = g.player.body; for (const c of [...this.calls]) { if (c.at > g.time) continue; c.t += dt; if (c.t > 25) { this.calls.splice(this.calls.indexOf(c), 1); continue; } if (!this.quiet || (c.try = (c.try ?? 0) - dt) > 0) continue; c.try = 1.2; const m = this.bring(c.id, c.ride); if (m) { this.calls.splice(this.calls.indexOf(c), 1); m.guard(c.ride); m.sing(...[OMEN[c.id][0], { ...OMEN[c.id][1], ref: 9, solid: false }]); } }
    if (!this.back) this.again(dt);
    let ride = null, bd = REALM.near; for (const r of g.rides.list) { const d = hypot(r.at.x - p.x, r.at.z - p.z) + abs(r.at.y - p.y) * 2; if (d < bd) { bd = d; ride = r; } } if (ride !== this.at) { this.at = ride; this.stay = 0; this.told = 0; } if (!ride || !g.flag('gate_shut') || this.held(ride.owner)) return; const id = ride.owner, s = this.rec(id), m = this.who(id); if (this.quiet) this.stay += dt; this.nextIn -= dt; if (this.stay > 3) m?.load?.();
    if (!this.told && this.stay > REALM.omen && this.quiet && (this.rest[id] ?? 0) < g.time) { this.told = 1; s.omen++; const a = rnd(0, TAU), q = { x: ride.at.x + sin(a) * 4, y: ride.at.y + 2, z: ride.at.z + cos(a) * 4 }, [n, o] = OMEN[id]; g.shot(n, { ...q, ref: 7, solid: false, foe: true, bus: 'foe', send: .7, ...o }); if (s.omen === 1) g.after(1.2, () => g.say(WHISPER[id], 4.5)); }
    if (this.stay > REALM.watch && this.nextIn < 0 && this.quiet && m?.ready && !ride.danger && (this.rest[id] ?? 0) < g.time) { this.nextIn = 6; if (this[id]?.(m, ride)) { this.nextIn = rnd(...REALM.gap); s.seen++; this.log.push([+g.time.toFixed(1), id, 'perch', ride.id]); g.dirty(); } }
  }
  // 저장: 나와 있는 몬스터의 자리와 하던 일. 이어서 하면 그 자리 가까이에서 다시 움직이고 있다
  record() { const g = this.g; if (!g.story || !g.cast) return; for (const id of Object.keys(HOME)) { const m = this.who(id), n = g.state.cast.met?.[id] ?? 0; if (!this.back && g.state.monsters[id]?.at || !m || !m.live && !n && !g.state.monsters[id]) continue; const r = g.mut.rec(id); r.met = max(r.met ?? 0, n + (m.live ? 1 : 0)); r.at = m.live && !m.staged && m.mode !== 'grab' ? { x: +m.body.x.toFixed(1), y: +m.body.y.toFixed(1), z: +m.body.z.toFixed(1), mode: m.mode } : null; } }
  again(dt) { if ((this.backT = (this.backT ?? 0) + dt) < 4) return; const g = this.g, [id, r] = Object.entries(g.state.monsters).find(([id, r]) => r.at && !this.held(id)) ?? []; if (!id || g.swarm.active || this.backT > 60) { this.back = 1; return; } const m = this.who(id); m.load(); if (!this.quiet || !m.ready) return; this.back = 1; const p = g.player.body, q = g.nav.at(r.at, 4); if (!q || hypot(q.x - p.x, q.z - p.z) < 18 || !this.hides(q.x, q.y, q.z)) return; m.appear({ x: q.x, y: q.y, z: q.z }, 'patrol', { stage: 2, point: { x: q.x, y: q.y, z: q.z } }); m.point = { x: q.x, y: q.y, z: q.z }; this.log.push([+g.time.toFixed(1), id, 'again']); }
  sit(m, seat, q) { m.appear(q, 'idle', { stage: 2, life: 1e6 }); m.settleOn(seat); return true; }
  hides(x, y, z) { return this.g.outOfView(x, y + 1.5, z); }

  // ── 저마다의 등장. 모두 그 자리에서 놀이기구로 맞힐 수 있다 ──
  // 래빗: 말들 사이에 말처럼 서 있다. 회전판에 빛이 흐르면 드러난다
  rabbit(m, ride) {
    const g = this.g, M = g.view.merry, L = M.mounts.filter(h => { const q = M.at(h); return !h.free && q.r > 6 && this.hides(q.x, q.y, q.z); }); if (!L.length || g.story && g.waltz?.open === false || g.carousel.riding || hypot(g.player.body.x, g.player.body.z) < 14) return false; const h = pick(L), off = .3, at = () => { const q = M.at(h), a = q.a + off; return { x: sin(a) * q.r, y: 4.32 + abs(M.bob(h)) * .3, z: cos(a) * q.r, yaw: a + PI / 2, blind: true, act: 'idle' }; }; const far = r => r > 0;
    return this.sit(m, { at, stay: 1, shown: () => this.g.say('빛 속에 말이 아닌 것이 하나 서 있었다.', 4), tick: (m, dt, d) => { m.every('breath', dt, 5, 9, () => m.sing('rabbit_breath', { gain: .35, rate: .75, ref: 3 }), 2); if (d < 3.2 && !g.hidden) { m.enter('alert', { goal: { ...g.player.body }, go2: true, for: .4 }); m.spotted(true); } else if (m.t > 95 && !m.seen) m.vanish(); } }, at());
  }
  // 스타페이스: 높은 칸에서 내려다본다. 눈을 떼면 다른 칸에 있다
  star(m, ride) {
    const g = this.g, V = g.view; if (ride.dead) return false; const high = [...Array(20).keys()].filter(i => V.carAt(i).y > 26 && V.carAt(i).y < 80); let i = pick(high); const c = V.carAt(i); if (!m.able || !m.ready) return false; m.appear({ x: c.x, y: c.y - 3, z: c.z }, 'idle', { stage: 2, life: 1e6 }); if (!ride.board(m, i)) { m.vanish(); return false; } const seat = m.seatOf, base = seat.tick; let looked = 0; seat.stay = 1;
    seat.tick = (m, dt, d) => { base(m, dt, d); if (ride.i < 0 || ride.w) return; const q = V.carAt(ride.i), see = !g.outOfView(q.x, q.y - 1.5, q.z); if (see) { looked += dt; this.unseen = 0; } else if (looked > 1.5 && (this.unseen = (this.unseen ?? 0) + dt) > 1.2) { looked = 0; const n = (ride.i + pick([-3, -2, 2, 3]) + 20) % 20, y = V.carAt(n).y; if (y > 20) { ride.i = n; m.sing('star_turn', { gain: .8, ref: 16, solid: false }); } } if (m.t > 110 && !see) m.vanish(); }; g.hint('starhigh', '관람차의 높은 칸에 하얀 얼굴이 보인다. 이쪽을 내려다보고 있다.'); return true;
  }
  // 뭉치: 철골 사이를 돌며 기계 소리에 귀를 기울인다
  bear(m, ride) { const q = this.place(ride, 12, 26); if (!q) return false; m.appear(q, 'idle', { stage: 2, life: 200 }); m.home = { x: ride.at.x, y: ride.at.y, z: ride.at.z }; m.k = { ...m.k, roam: 16 }; m.sing('slam', { gain: .8, rate: .5, ref: 12, solid: false }); m.sing('groan', { gain: .6, rate: .6, ref: 12, delay: .3 }); return true; }
  // 빙글이: 승강장의 해골 장식 옆에서 장식인 척한다. 열차가 떠나면 선로로 뛰어나온다
  clown(m, ride) {
    const g = this.g, L = ride.id === 'train' ? [[-174.4, 3.41, -141, -PI / 2], [-174.6, 3.41, -116.4, -PI / 2], [-187.2, 3, -126, PI / 2]] : [[176, 4.12, 29.6, PI], [168, 4.12, 14, .6]], S = L.map(([x, y, z, yaw]) => { const n = g.nav.at({ x, y, z }, 3); return n && { x: n.x, y: n.y, z: n.z, yaw, blind: true, act: 'idle' }; }).filter(q => q && this.hides(q.x, q.y, q.z) && hypot(q.x - g.player.body.x, q.z - g.player.body.z) > 8); if (!S.length) return false; const q = pick(S);
    return this.sit(m, { at: () => q, tick: (m, dt, d) => { m.every('wind', dt, 7, 13, () => m.sing('clown_wind', { gain: .3, rate: .7, ref: 3, length: 1.2 }), 3); if (d < 3) m.spotted(true); else if (m.t > 100 && !m.seen) m.vanish(); } }, q);
  }
  // 목화: 찻잔 뒤에 숨어 멀리서 작은 소리로 부른다
  sheep(m, ride) {
    const g = this.g, p = g.player.body; if (ride.id !== 'cups') { const q = this.place(ride, 9, 20); if (!q) return false; m.appear(q, 'idle', { stage: 2 }); return true; } const at = () => { const a = atan2(ride.at.x - p.x, ride.at.z - p.z) + .25, r = 2.6; return { x: ride.at.x + sin(a) * r, y: ride.at.y + .06, z: ride.at.z + cos(a) * r }; }, q0 = at(); if (!this.hides(q0.x, q0.y, q0.z) || hypot(p.x - ride.at.x, p.z - ride.at.z) < 11) return false; let q = q0;
    return this.sit(m, { at: () => { const w = at(); q.x += (w.x - q.x) * .02; q.z += (w.z - q.z) * .02; return q; }, tick: (m, dt, d) => { m.peer = .8; m.every('lure', dt, 6, 11, () => { m.sing('sheep_bell', { gain: .5, ref: 7 }); g.shot('voices', { x: q.x, y: q.y + 1, z: q.z, gain: .16, rate: 1.45, length: 1.8, ref: 6, tone: 2600, solid: false, foe: true, bus: 'foe' }); }, 1); if (d < 6.5) { m.peer = 0; m.spotted(true); } else if (m.t > 90 && !m.seen) m.vanish(); }, leave: () => { m.peer = 0; } }, q);
  }
  // 여럿이: 진열된 마스코트 사이에 섞여 있다. 눈을 뗄 때마다 더 가까운 자리에 있다
  doll(m, ride) {
    const g = this.g, p = g.player.body, c = ride.at, S = []; for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), r = rnd(1, 11), n = g.nav.at({ x: c.x + sin(a) * r, y: c.y, z: c.z + cos(a) * r }, 1); if (n && !n.tight) S.push({ x: n.x, y: n.y, z: n.z }); } S.push({ ...ride.bait() }); const D = q => hypot(q.x - p.x, q.z - p.z), first = S.filter(q => D(q) > 9 && this.hides(q.x, q.y, q.z)); if (!first.length) return false; let q = pick(first), looked = 0, moves = 0;
    return this.sit(m, { at: () => ({ ...q, act: 'watch' }), tick: (m, dt, d) => { if (!this.hides(q.x, q.y, q.z)) looked += dt; else if (looked > .8 || (m.idleT = (m.idleT ?? 0) + dt) > 9) { m.idleT = 0; const next = S.filter(w => D(w) < D(q) - 1 && D(w) > 3.4 && this.hides(w.x, w.y, w.z)).sort((a, b) => D(b) - D(a))[0]; looked = 0; if (next && moves < 5) { q = next; moves++; m.sing('doll_clack', { gain: .7, rate: rnd(.8, 1.2), ref: 5 }, 'headA'); m.actor?.spec.change?.(m.actor, false); } else if (moves > 2) return m.spotted(true); } if (d < 2.8) m.spotted(true); else if (m.t > 100 && this.hides(q.x, q.y, q.z)) m.vanish(); } }, q);
  }
}
