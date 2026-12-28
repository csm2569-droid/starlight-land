// 보스 사건의 공통 뼈대: 순서대로만 넘어가는 상태, 저장, 맵 둘러보기의 단계 단추와 자동 조작. 뭉치의 두 사건(meet.js, crush.js)이 쓴다
//   앞으로는 바로 다음 상태로만 넘어가고(to), 되돌아가기는 BACK에 적어 둔 길만 된다(back). began[상태]는 그 상태에 처음 들어선 순간, during[상태]는 머무는 동안 매 프레임 불린다
//   저장은 g.state[key]: i 상태, got 거쳐 간 상태(상태마다의 완료 여부), bout 추격에서 붙잡힌 횟수
import { comfort } from './comfort.js';
import { clear } from './sight.js';

const { sin, cos, atan2, hypot, abs, min, max, round } = Math, $ = id => document.getElementById(id);
export const wrap = a => atan2(sin(a), cos(a)), clampTo = (v, a, b) => max(a, min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.floor(Math.random() * a.length)];
export const IDLE = new Set(['idle', 'patrol', 'back', 'leave', 'perch', 'stand', 'haunt', 'hidden']);

export class Affair {
  constructor(g, o) {
    this.g = g; Object.assign(this, { key: o.key, who: o.who, S: o.states, B: o.back, steps: o.steps, label: o.label }); this.fresh = !!g.story && !g.state[o.key]; const s = this.s = g.story ? g.state[o.key] ??= {} : {}; s.i ??= 0; s.got ??= []; this.i = 0; this.t = 0; this.m = null; this.demo = null; this.again = 0; this.log = [];
  }
  get state() { return this.S[this.i]; }
  get last() { return this.S.length - 1; }
  get over() { return this.i === this.last; }
  // 그 상태를 거쳤는지. 저장된 뒤에도 남는다
  had(name) { const n = this.S.indexOf(name); return this.i >= n || this.s.got.includes(n); }
  // 게임에서는 배역(cast.js)의 몬스터를, 맵 둘러보기에서는 관찰하던 몬스터를 쓴다. 새로 만들지 않는다
  get foe() { const g = this.g; return this.demo?.m ?? (g.story ? g.cast.who[this.who] : g.gallery?.wild && g.gallery.m?.id === this.who ? g.gallery.m : null); }

  // ── 상태 ──
  to(n) { if (n !== this.i + 1) { console.warn(this.label + ': 순서가 맞지 않는 상태', this.S[this.i], this.S[n]); return false; } return this.set(n); }
  back(n, why) { if (!this.B[this.i]?.includes(n)) { console.warn(this.label + ': 되돌아갈 수 없는 상태', this.S[this.i], this.S[n]); return false; } this.why = why; return this.set(n); }
  set(n) { const was = this.i; this.i = n; this.t = 0; this.log.push([+this.g.time.toFixed(2), this.S[n]]); if (this.log.length > 80) this.log.shift(); this.keep(); if (n > was) this.began?.[n]?.call(this); this.sync(); return true; }
  keep() { const s = this.s; s.i = this.i; if (this.i && !s.got.includes(this.i)) s.got.push(this.i); if (this.g.story) { this.g.dirty(); this.g.ui?.refresh?.(); } }

  // ── 자주 쓰는 일 ──
  rest() { const g = this.g; g.scares.rest(120); g.events?.rest(90); g.cast?.rest(120); if (g.stalker && !g.stalker.live) g.events.huntIn = max(g.events.huntIn ?? 0, 140); }
  loose(m) { m.staged = m.aboard = false; m.fixed = false; m.stoop = 0; const a = m.actor; if (a) { a.glue = false; if (!a.puppet) a.wreck.tremor = a.wreck.spark = 0; } }
  calmOthers() { const g = this.g; for (const o of g.prowl.all()) if (o !== this.m && !o.tracking && o.hiddenAt?.(o.body)) o.vanish(); }
  // 다른 몬스터가 쫓고 있거나 바로 곁에 있으면 시작하지 않는다
  get crowded() { const g = this.g; return g.evolve.on || g.frozen || g.scares.busy || g.prowl.all().some(o => o.live && o !== this.foe && (o.tracking || o.d < 25)); }
  sight(m, r = 70, y = 1.5) { const g = this.g, b = m.body, p = g.player.body; return !g.hidden && m.d < r && clear(g.world, { x: b.x, y: b.y + y, z: b.z }, { x: p.x, y: p.y + 1.45, z: p.z }, { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .22 }); }
  // 손전등을 정면으로 비추고 있는지
  lit(m, r = 26) { const g = this.g, e = g.eye, l = g.lookDir, b = m.body; return g.torchOn && l && m.d < r && ((b.x - e.x) * l.x + (b.y + 1.2 - e.y) * l.y + (b.z - e.z) * l.z) / max(1, hypot(b.x - e.x, b.y + 1.2 - e.y, b.z - e.z)) > .93; }

  // 시선을 돕는다: 플레이어가 화면을 움직이지 않을 때만, 천천히. 손을 대면 바로 멈춘다. v = 라디안/초
  nudge(q, v) { const g = this.g, P = g.player; if (this.demo || comfort.steady || g.hidden || g.ui?.mode || g.cine?.locked) return; if (this.py !== undefined && abs(wrap(P.yaw - this.py)) + abs(P.pitch - this.px) > .002) this.mineTill = g.time + 1.4; if ((this.mineTill ?? 0) < g.time) { const e = g.eye, h = 1 / 60, da = wrap(atan2(-(q.x - e.x), -(q.z - e.z)) - P.yaw), dp = atan2(q.y - e.y, hypot(q.x - e.x, q.z - e.z)) - P.pitch; if (abs(da) < 2.4) { P.yaw += clampTo(da * 1.6 * h, -v * h, v * h); P.pitch = clampTo(P.pitch + clampTo(dp * 1.6 * h, -v * h, v * h), -1.1, 1.1); } } this.py = P.yaw; this.px = P.pitch; }

  // ══ 맵 둘러보기 ══ 같은 상태 기계를 그대로 쓰고 플레이어의 손만 대신한다. 저장하지 않는다
  bar() {
    const box = this.box = $(this.key); if (!box || this.g.story) return; const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.dataset.id = id; b.onclick = () => { fn(); b.blur(); }; return b; }; this.chips = this.steps.map(([id, name], n) => mk(id, `${n + 1} ${name}`, () => this.play(n))); this.loopB = mk('loop', '반복', () => { this.demo.loop = !this.demo.loop; this.sync(); }); this.line = document.createElement('p'); const row = document.createElement('div'); row.append(...this.chips, this.loopB, mk('mine', '직접 해 보기', () => this.mine()), mk('close', '닫기', () => this.close())); box.replaceChildren(this.line, row);
  }
  sync() { if (!this.demo || !this.box) return; const D = this.demo, n = max(0, this.steps.findLastIndex(s => this.i >= s[2])); this.chips.forEach((b, i) => b.setAttribute('aria-pressed', i === n)); this.loopB.setAttribute('aria-pressed', !!D.loop); this.line.textContent = this.told(); }
  async show() { const g = this.g, G = g.gallery; if (this.demo) return; const m = await G.fetch(this.who); if (!m) return; this.demo = { m, loop: false, stage: g.mut.stage(this.who), pos: { ...g.player.body, yaw: g.player.yaw } }; G.m = m; G.wild = true; G.open = true; this.box.hidden = false; g.stage.el.classList.add('plunging'); $('zoo').setAttribute('aria-pressed', true); this.play(0); }
  close(home = true) { const D = this.demo, g = this.g; if (!D) return; this.stopAll(); this.demo = null; D.m.vanish(); g.gallery.wild = false; g.gallery.m = null; g.gallery.open = false; g.mut.force(this.who, D.stage); this.box.hidden = true; g.stage.el.classList.remove('plunging'); $('zoo').setAttribute('aria-pressed', false); if (home) g.player.teleport(D.pos); }
  start(n) { const g = this.g, D = this.demo; this.stopAll(); Object.assign(D, { at: n, t: 0, path: null, lost: 0, run: 0, idle: false, k: 0, there: 0 }); D.m.vanish(); g.mut.force(this.who, this.stage0 ?? 0); g.mut.rec(this.who).soot = 0; g.nav.jobs.length = 0; g.player.pitch = 0; return this.steps[n][2]; }
  stand(q, yaw) { this.g.player.teleport({ x: q.x, y: (q.y ?? this.g.world.ground(q.x, q.z, 6)?.y ?? 4) + .1, z: q.z, yaw }); }
  ended() { const D = this.demo; if (!D) return; if (D.loop) return this.play(D.at); const g = this.g; g.ui.black(.5); this.stopAll(); D.m.vanish(); D.idle = true; this.sync(); this.line.textContent = '끝났다. 단계를 누르면 그 자리부터 다시 볼 수 있다'; }
  // 플레이어 대신 보고 걷는다. look = 바라보기, walk = 걸어가기(도착하면 true), flee = 달아나기
  hands(input, dt) {
    const i = input.read(), g = this.g, D = this.demo, p = g.player, m = D.m, c = clampTo; D.t += dt; D.yaw = (D.yaw ?? 0) * (1 - min(1, dt * .25)) - i.look.x; D.pitch = c((D.pitch ?? 0) * (1 - min(1, dt * .25)) - i.look.y, -.8, .8); if (D.idle) { p.yaw -= i.look.x; p.pitch = c(p.pitch - i.look.y, -1.2, 1.2); p.vx = p.vz = 0; return null; } const P = g.plunge, H = {
      stop: () => { p.vx = p.vz = 0; D.path = null; }, chest: () => ({ x: m.body.x, y: m.body.y + 1.2, z: m.body.z }), look: (q, k = 3) => { const e = g.eye, a = atan2(-(q.x - e.x), -(q.z - e.z)) + D.yaw, t = c(atan2(q.y - e.y, hypot(q.x - e.x, q.z - e.z)) + D.pitch, -1.2, 1.2); p.yaw += wrap(a - p.yaw) * min(1, dt * k); p.pitch += (t - p.pitch) * min(1, dt * k); },
      walk: (q, v) => { if (!D.path || D.to !== q) { D.to = q; D.path = g.nav.now(p.body, q).path?.map(c => ({ x: c.x, y: c.y, z: c.z })) ?? [q]; D.leg = 1; D.path.push(q); } P.stroll.call(this.ctx, D, dt, v); return hypot(p.body.x - q.x, p.body.z - q.z) < .7; }, flee: v => { D.lost = 1; if (!D.run) { D.run = 1; D.path = null; } if (!D.path || D.leg >= D.path.length) { D.path = P.flee.call(this.ctx, m); D.leg = 1; } P.stroll.call(this.ctx, D, dt, v); } }; return H;
  }
  get ctx() { const t = this; return this.cx ??= { get g() { return t.g; }, get t() { return t.t; }, i: -1 }; }
}
