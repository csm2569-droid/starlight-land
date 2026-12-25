// 누가, 언제, 어디서 나타나는지. 무작위가 아니라 플레이어의 행동이 쌓여서(heat) 부른다
//   래빗 = 중앙 거리에 머무를수록, 뭉치 = 유령 열차와 공장에서 시끄러울수록, 빙글이 = 서커스와 오락실에서
//   목화 = 바깥쪽 길에서 손전등을 오래 켤수록, 여럿이 = 인형의 집, 귀신의 집, 지하에서 멈춰 있을수록
// 같은 구역을 다시 찾으면 등장 방식(stage, 거리)이 달라진다. 한 번에 한 마리만 있다
import * as D from '../data/park.js';
import { inBuilding } from '../world/layout.js';
import { clear } from './sight.js';
import { rnd } from './monster.js';
import { roomAt } from '../world/castle.js';
import { Rabbit, Bear, Clown, Sheep, Doll } from './hunters.js';

const { hypot, sin, cos, abs, min, max, PI } = Math;
export const CAST = {
  rest: [55, 105],   // 한 마리가 사라진 뒤 다음이 나타나기까지 최소 시간(초)
  first: 50,         // 정문이 닫힌 뒤 첫 등장까지(초)
  need: { rabbit: 26, bear: 24, clown: 22, sheep: 30, doll: 24 }, // 이만큼 쌓이면 나타난다. 작을수록 자주
};
const KINDS = { rabbit: Rabbit, bear: Bear, clown: Clown, sheep: Sheep, doll: Doll };
export const ZONES = { rabbit: ['gate', 'parade', 'carousel', 'castle'], bear: ['train', 'factory'], clown: ['circus', 'arcade'], doll: ['doll', 'haunted', 'starlight'], sheep: ['wheel', 'haunted', 'castle', 'staff', 'path'] };
// 별빛성 안에서는 방마다 다른 것이 산다
export const COURT = { rabbit: ['throne', 'mascots', 'hall', 'attic', 'deep'], clown: ['theatre', 'backstage', 'banquet'], doll: ['bedroom', 'gallery', 'library', 'archive'] };
// 붙잡혔을 때의 글. [초, 글]
export const FATES = {
  star: { lines: [[2.4, '하나, 둘, 셋, 넷, 다섯…'], [4.6, '…열하나.']], first: '정신을 차려 보니 아까 지나온 곳이다. 별님이는 나를 해치지 않았다. 세어 보았을 뿐이다.', again: '또 여기다. 가진 것은 그대로인데, 손전등이 약해졌다.' },
  rabbit: { veil: 'mask', lines: [[2.4, '젖은 털 냄새. 무언가가 머리에 씌워진다.'], [4.6, '안쪽에서, 나보다 먼저 숨을 쉬고 있다.']], first: '머리가 가볍다. 손에 회색 털이 한 움큼 쥐여 있다.', again: '또 털 냄새가 난다. 아까 지나온 곳이다.' },
  bear: { lines: [[2.4, '솜이 사방에서 밀려든다. 따뜻하다.'], [4.6, '안쪽에 작은 손이 여러 개 있다.']], first: '바닥에 솜이 흩어져 있다. 내 옷에서 나온 것은 아니다.', again: '귀가 먹먹하다. 아까 지나온 곳이다.' },
  clown: { lines: [[2.2, '퐁!'], [4.4, '한 번 더? 한 번 더. 한 번 더!']], first: '귓속에서 노래가 끝나지 않는다. 아까 지나온 곳이다.', again: '태엽 감는 소리에 눈을 떴다.' },
  sheep: { lines: [[2.6, '발이 땅에서 떨어진다.'], [4.7, '위쪽은 아주 높고, 아주 어둡다.']], first: '젖은 풀 위에 누워 있다. 손전등이 멀리 굴러가 있었다.', again: '방울 소리가 멀어진다. 아까 지나온 곳이다.' },
  doll: { lines: [[2.4, '“머리는 됐고.” “팔은 있어.” “다리는?”'], [4.6, '“…안 맞아. 돌려놔.”']], first: '손목에 실밥이 한 줄 남아 있다. 아까 지나온 곳이다.', again: '실밥이 한 줄 늘었다.' },
};

export class Cast {
  constructor(game) { this.g = game; this.who = Object.fromEntries(Object.entries(KINDS).map(([k, C]) => [k, new C(game)])); this.heat = Object.fromEntries(Object.keys(KINDS).map(k => [k, 0])); this.restFor = CAST.first; this.zone = null; this.left = {}; this.tick = 0; const s = game.state; s.cast ??= { visits: {}, met: {} }; this.log = []; this.tries = 0; }
  get s() { return this.g.state.cast; }
  get active() { return Object.values(this.who).find(m => m.live) ?? null; }
  hear(n) { for (const m of Object.values(this.who)) if (m.live) m.hear(n); this.loud = max(this.loud ?? 0, n.r); this.loudFor = 1; }
  needs(k) { return CAST.need[k]; }
  rest(s) { this.restFor = max(this.restFor, s); }
  nudge(id, n) { this.heat[id] += n; }
  // 사라졌을 때
  ended(m) { this.g.echo?.gone(m); if (!(m.id in this.who)) return; this.s.met[m.id] = (this.s.met[m.id] ?? 0) + 1; for (const k in this.heat) this.heat[k] *= k === m.id ? 0 : .4; this.restFor = rnd(...CAST.rest); this.g.events.huntIn = max(this.g.events.huntIn, 30); this.g.events.randomIn = max(this.g.events.randomIn, 16); }
  where(p) { const under = p.y < -4, f = D.FACILITIES.find(f => !!f.under === under && p.x >= f.area[0] && p.x <= f.area[2] && p.z >= f.area[1] && p.z <= f.area[3]); return f?.id ?? 'path'; }
  stage(id) { const z = this.s.visits[this.zone] ?? 1, n = this.s.met[id] ?? 0; return n === 0 ? 1 : min(3, 1 + n + (z > 2 ? 1 : 0)); }

  update(dt) {
    const g = this.g, p = g.player.body, a = this.active; for (const m of Object.values(this.who)) if (m.live) m.update(dt); if (a || g.stalker.live || g.scares.busy || g.frozen || g.events.ending) { this.loud = 0; return; }
    if (!g.flag('gate_shut')) return; const z = this.where(p); if (z !== this.zone) { const now = g.state.time; if (this.zone) this.left[this.zone] = now; if (now - (this.left[z] ?? -99) > 25) { this.s.visits[z] = (this.s.visits[z] ?? 0) + 1; for (const k in ZONES) if (ZONES[k].includes(z) && this.s.visits[z] > 1) this.heat[k] += 6; } this.zone = z; } // 다시 찾은 구역에서는 기다린 시간이 짧다
    const v = hypot(g.player.vx, g.player.vz), out = !g.sound.space.building(p), H = this.heat, N = CAST.need, room = roomAt(p.x, p.y, p.z)?.id, on = (k, r) => { H[k] = max(0, H[k] + ((room ? COURT[k]?.includes(room) : ZONES[k].includes(z)) ? r : -.25) * dt); };
    on('rabbit', out ? (v > 5 ? .6 : 1) : room ? .8 : .2); on('bear', this.loud > 15 ? 2.4 : this.loud ? .55 : .15); on('clown', v < .5 ? 1.4 : .8); on('sheep', !out ? -.3 : g.torchOn ? 1.1 : -.8); on('doll', out && z !== 'starlight' ? .3 : v < .5 ? 1.7 : .8); if ((this.loudFor -= dt) <= 0) this.loud = 0;
    if (g.orgel?.holds || g.orgel?.busy) H.rabbit = 0; for (const id in H) if (g.debuts && !g.debuts.done(id)) H[id] = 0; if (g.meet?.holds) H.bear = 0; if (g.launch?.holds || g.rail?.on) H.clown = 0; if (g.exhibit?.holds || g.exhibit?.busy || g.pincer?.on) H.doll = 0; if (g.teacup?.holds || g.teacup?.busy || g.clock?.on) H.sheep = 0; this.restFor -= dt; const k = Object.keys(H).sort((x, y) => H[y] / N[y] - H[x] / N[x])[0]; if (H[k] > N[k] * .45) this.prepare(k); if (this.restFor > 0 || (this.tick -= dt) > 0 || H[k] < N[k] || g.hidden || g.peeking || g.reading || g.tapes.length || g.events.ghosts.length) return; this.tick = 1.5; if (!this.who[k].ready) { if (this.who[k].failed) H[k] = -1e9; return; }
    if (!this.enter(k)) { this.miss = (this.miss ?? 0) + 1; if (this.miss > 5) { H[k] *= .6; this.miss = 0; } } else this.miss = 0;
  }
  // 휴대폰에서는 두 마리까지만 메모리에 둔다
  prepare(k) { const m = this.who[k]; if (m.loading) return; if (this.g.phone) { const old = Object.values(this.who).filter(q => q.ready && !q.live && !q.staged && q.id !== this.g.scares.next); if (old.length > 1) old[0].unload(); } m.load(); }

  // 처음 만날 때는 멀리 보이는 곳에, 그 뒤로는 보이지 않는 곳에 자리를 잡고 그 둘레에서 지낸다. 플레이어를 찾아내는 것은 저마다의 눈과 귀다
  enter(k) {
    const m = this.who[k], st = this.stage(k); if (this.far(m, k, st)) return true; const show = st === 1 && k !== 'bear' && k !== 'doll', q = (show ? this.spot({ r: k === 'sheep' ? [22, 38] : [26, 42], seen: true, room: .9, open: k === 'sheep' }) : null) ?? this.lair(st > 2 ? [17, 32] : [21, 40]); if (!q) return false;
    m.appear(q, 'idle', { stage: st, yaw: rnd(-PI, PI) }); this.log.push(`${k}:${st}`); return true;
  }
  // 다가오지 않고 멀리 서서 바라보기만 한다. 건물 안이면 복도나 방의 끝, 바깥이면 어둠 속의 윤곽. 두 번에 한 번은 하지 않는다
  far(m, k, st) {
    const g = this.g, in_ = !!g.sound.space.building(g.player.body) || g.player.body.y < -4; if (k === 'bear' || this.s.far || Math.random() > (in_ ? .4 : .3)) { this.s.far = 0; return false; } const q = this.spot({ r: in_ ? [14, 34] : [30, 52], seen: true, room: .6 }); if (!q) return false; this.s.far = 1; m.appear(q, 'haunt', { stage: st }); m.for = rnd(1.6, 3.6); m.shy = in_ ? 5.5 : 17; this.log.push(`${k}:far`); return true;
  }
  // 보이지 않으면서 걸어서 이어진 자리
  lair([r0, r1]) {
    const g = this.g, p = g.player.body, inside = g.sound.space.building(p), k = inside || p.y < -4 ? .6 : 1; for (let i = 0; i < 26; i++) { const a = rnd(0, PI * 2), r = rnd(r0, r1) * k, x = p.x + sin(a) * r, z = p.z + cos(a) * r, y = p.y < -4 || roomAt(p.x, p.y, p.z) ? p.y : g.world.terrain?.surface(x, z) ?? p.y; if (abs(y - p.y) > 5) continue; const q = g.nav.at({ x, y: y + .3, z }, 1); if (!q || q.tight || !g.outOfView(q.x, q.y + 1.4, q.z)) continue; const w = g.nav.now(q, p, { limit: 1500 }); if (w.reached) return { x: q.x, y: q.y, z: q.z }; if (++this.tries % 3 === 0) return null; } return null;
  }
  // 나타날 자리 찾기. seen = 화면 안에서 보이는 곳, 아니면 화면 밖이면서 걸어올 수 있는 곳
  spot({ r, seen, room = .5, open = false, front = false }) {
    const g = this.g, e = g.eye, p = g.player.body, W = g.world, inside = g.sound.space.building(p), under = p.y < -4; if (open && inside) return null;
    for (let i = 0; i < 46; i++) {
      const a = e.yaw + (seen ? rnd(-.55, .55) : (Math.random() < .5 ? 1 : -1) * rnd(front ? 1.05 : 1.2, front ? 1.7 : PI)), k = rnd(...r) * (inside || under ? .55 : 1), x = e.x - sin(a) * k, z = e.z - cos(a) * k; if (inside && !inBuilding(inside, x, z, -.7)) continue; if (!inside && !under && D.BUILDINGS.some(b => inBuilding(b, x, z, 1.2))) continue;
      const top = inside || under ? p.y : W.terrain?.surface(x, z) ?? p.y, y = W.ground(x, z, top + .6)?.y; if (y === undefined || abs(y - p.y) > (seen ? 4.5 : 1.8)) continue; let ok = true; for (const [u, w] of [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]]) { const b = { x: x + u, y: y + .05, z: z + w }; if (W.resolve(b)) { ok = false; break; } } if (!ok) continue;
      const S = { skip: c => c.id === 'play' }; if (!clear(W, { x: p.x, y: p.y + (seen ? 1.6 : 1), z: p.z }, { x, y: y + (seen ? 1.6 : 1), z }, S)) continue; if (!seen && !g.outOfView(x, y + 1.4, z)) continue; return { x, y, z };
    }
    return null;
  }
}
