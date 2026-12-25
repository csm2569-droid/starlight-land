// '맵 둘러보기'의 마스코트 보기. 관찰 화면(studio.js)이 먼저 열리고, '동작 더 보기'를 누르면 몬스터를 눈앞에 세워 두고 하나씩 시키는 이 화면이 열린다. 이야기에는 쓰이지 않는다
import { Rabbit, Bear, Clown, Sheep, Doll } from './hunters.js';
import { Stalker } from './stalker.js';
import { STATES } from './brain.js';
import { Studio } from './studio.js';
import { HOME } from './realm.js';

const { sin, cos, PI, atan2, hypot, abs } = Math, rnd = (a, b) => a + Math.random() * (b - a), $ = id => document.getElementById(id);
const WHO = [['rabbit', '래빗', Rabbit], ['star', '스타페이스', Stalker], ['bear', '곰 뭉치', Bear], ['clown', '광대 빙글이', Clown], ['sheep', '양 목화', Sheep], ['doll', '인형 여럿이', Doll]];
const STAGE = [['m0', '원래 모습'], ['m1', '1차 손상'], ['m2', '2차 변이'], ['m3', '3차 변이'], ['m4', '최종 폭주']];
const ACTS = [['idle', '가만히'], ['watch', '알아봄'], ['walk', '걷기'], ['chase', '추격'], ['grab', '붙잡기'], ['jump', '놀래키기'], ['spot', '발견'], ['leave', '퇴장'], ['sound', '소리 듣기'], ['evolve', '변이 장면'], ['free', '풀어놓기'], ['studio', '관찰 화면으로']];

export class Gallery {
  constructor(game) {
    this.g = game; this.open = false; this.cache = {}; const b = $('zoo'), p = $('zooPanel'); b.hidden = false; b.onclick = () => this.toggle(); const row = (cls, list, fn) => { const r = document.createElement('div'); r.className = cls; for (const [id, name] of list) { const k = document.createElement('button'); k.textContent = name; k.dataset.id = id; k.onclick = () => fn(id); r.append(k); } return r; };
    p.replaceChildren(this.whoRow = row('who', WHO, id => this.pick(id)), this.label = Object.assign(document.createElement('p'), { id: 'zooState' }), this.actRow = row('does', ACTS, id => this.do(id)), this.stageRow = row('does', STAGE, id => this.mutate(+id[1]))); this.studio = new Studio(game, this);
  }
  // 토끼 버튼: 관찰 화면을 연다. 이미 무언가 열려 있으면 닫는다
  toggle(v = !this.open && !this.studio.on && !this.studio.world) { const S = this.studio; if (!v) { if (S.on || S.world) S.open(false); return this.old(false); } if (this.g.frozen || this.evo || this.g.player.body.y < -90) return; this.old(false); S.open(true); S.pick(S.id ?? this.m?.id ?? 'rabbit'); }
  // 관찰 화면이 켜지고 꺼질 때: 움직임과 화면 고정을 넘겨받고 돌려준다
  held() { const S = this.studio; this.g.input.setEnabled(!S.on); if (S.on) document.exitPointerLock?.(); $('zoo').setAttribute('aria-pressed', S.on || S.world || this.open); }
  // 몬스터를 불러온다. 휴대폰은 다른 몬스터를 내려놓는다
  async fetch(id) { const g = this.g, m = this.cache[id] ??= new (WHO.find(w => w[0] === id)[2])(g); await m.load(); if (g.phone && m.ready) for (const [k, q] of Object.entries(this.cache)) if (k !== id && k !== this.studio.want && q !== this.studio.m) q.unload(); return m.ready ? m : null; }
  // 맵 안에서: 자리를 옮기거나, 놀이기구가 있는 곳으로 가거나, 놀이기구의 실제 장면을 본다
  mapDo(id) {
    const S = this.studio, g = this.g, m = S.m; if (!m || g.evolve.on || g.frozen) return; if (id === 'put') { S.settle(true); S.seek(0, true); S.play = true; return S.sync(); } if (id === 'plunge' || id === 'waltz' || id === 'meet' || id === 'crush' || id === 'launch' || id === 'rail' || id === 'exhibit' || id === 'pincer' || id === 'teacup' || id === 'orgel' || id === 'aloft' || id === 'clock') { S.open(false); return g[id].show(m); } if (id === 'acts') { const w = m.id; S.open(false); this.old(true, w); return; }
    const L = HOME[m.id], r = g.rides.by[L[id === 'ride' ? this.nth = ((this.nth ?? -1) + 1) % L.length : (this.nth ?? 0) % L.length]]; if (!r) return; this.visit(r, m); if (id === 'ride') { S.base = { x: m.body.x, y: m.body.y, z: m.body.z, yaw: m.yaw }; S.seek(0); S.play = true; S.sync(); return g.ui.say(`${r.name}. 이 몬스터가 맡은 놀이기구다.`, 4); }
    S.open(false); this.scene(m, r);
  }
  // 놀이기구의 실제 장면: 놀이기구가 정말로 움직이고, 게임에서 정확한 순간에 맞혔을 때와 똑같은 변이가 이어진다. 끝나면 관찰로 돌아온다
  scene(m, r) {
    const g = this.g, id = m.id, b = m.body; this.m = m; this.wild = false; g.mut.force(id, 1); g.mut.tune(m); m.appear({ ...b }, 'show', { yaw: m.yaw }); m.live = true; let at = {}, kind = { train: 'ram', coaster: 'ram', wheel: 'shock', carousel: 'shock', tower: 'fall', cups: 'spin', claw: 'fall' }[r.id] ?? 'crush';
    if (r.id === 'wheel') { let i = 0, best = -1e9; for (let k = 0; k < 20; k++) { const q = g.view.carAt(k), v = -abs(q.y - 40) - (q.z > 5 ? 0 : 20); if (v > best) { best = v; i = k; } } at = { i }; } if (r.id === 'tower') { r.s.on = true; at = { a: atan2(b.x - r.at.x, b.z - r.at.z) }; r.h = 22; r.v = 0; r.job = 'fall'; } if (r.id === 'cups') { r.v = 2; } if (r.id === 'press') { r.h = 1.5; } if (r.id === 'pendulum') { r.a = 1; r.w = 0; } g.mut.force(id, 4); this.evo = true; this.showing = id; this.open = true; g.evolve.begin(m, { ride: r.id, at, kind, dir: [sin(m.yaw + 2.6), cos(m.yaw + 2.6)] });
  }
  // 조작반 앞에 서서 놀이기구와 몬스터를 함께 본다
  visit(r, m) { const g = this.g, k = r.post, b = r.bait({ body: { x: r.at.x + 1, y: r.at.y, z: r.at.z + 1 } }); g.player.teleport({ x: k.x, y: k.y + .1, z: k.z, yaw: atan2(k.x - b.x, k.z - b.z) }); const y = g.world.ground(b.x, b.z, b.y + 1)?.y ?? b.y; m.appear({ x: b.x, y: y + .02, z: b.z }, 'show', { yaw: atan2(k.x - b.x, k.z - b.z) }); this.home = { ...m.body }; }
  old(v = !this.open, id) { if (!v && this.evo) { $('zooPanel').hidden = true; return; } this.open = v; $('zooPanel').hidden = !v; $('zoo').setAttribute('aria-pressed', v); if (v && id && this.m?.id !== id) return this.pick(id); if (v && !this.m) this.pick(id ?? 'rabbit'); if (!v && this.m && !this.wild) { this.m.vanish(); this.m = null; } }
  hear(n) { if (this.wild && this.m?.live) this.m.hear(n); }
  // 풀어놓기: 이야기와 똑같은 눈과 귀로 움직인다. 화면을 닫아도 계속 돌아다닌다
  free() { const g = this.g, m = this.m, p = g.player.body; let q; for (let i = 0; i < 60 && !q; i++) { const a = Math.random() * PI * 2, r = 17 + Math.random() * 15, c = g.nav.at({ x: p.x + sin(a) * r, y: p.y, z: p.z + cos(a) * r }, 2); if (c && !c.tight && g.nav.now(c, p, { limit: 2500 }).reached) q = { x: c.x, y: c.y, z: c.z }; } if (!q) return g.ui.say('여기에는 풀어놓을 자리가 없습니다.'); m.appear(q, 'idle', { stage: 3, life: 1e6, yaw: Math.random() * 6 }); this.wild = true; this.wait = 0; g.ui.say('근처 어딘가에 풀어놓았습니다. 소리를 내면 찾아옵니다.', 5); }
  caught(f) { const g = this.g; g.frozen = true; f.grabs(); g.scares.play(f, { kill: true, dir: atan2(-f.dir[0], -f.dir[1]) }); g.after(f.actor.spec.scene.lead.kill + f.actor.spec.scene.len + .25, () => g.ui.black(1.1, true)); g.after(f.actor.spec.scene.lead.kill + f.actor.spec.scene.len + .8, () => { g.scares.end(); g.frozen = false; g.ui.veil(''); if (this.wild && this.m === f) this.free(); else if (this.m === f) this.stand(); }); }
  async pick(id) {
    const g = this.g, name = WHO.find(w => w[0] === id)[1], C = WHO.find(w => w[0] === id)[2]; if (this.m) { this.m.vanish(); this.m = null; } this.wild = false; this.label.textContent = ''; this.mark(this.whoRow, id); this.want = id; const m = this.cache[id] ??= new C(g); if (!m.ready) g.ui.say(`${name} 불러오는 중`, 3); await m.load(); if (this.want !== id || !this.open) return; if (!m.ready) return g.ui.say('불러오지 못했습니다.');
    if (g.phone) for (const [k, q] of Object.entries(this.cache)) if (k !== id && k !== 'star') q.unload(); this.m = m; this.wild = false; this.stand(); this.do('watch'); this.mark(this.stageRow, 'm' + g.mut.stage(id));
  }
  // 변이 단계 보기. 풀어놓은 몬스터도 그 단계의 성질로 바뀐다
  mutate(n) { const m = this.m, g = this.g; if (!m?.ready || g.scares.scene) return; g.mut.force(m.id, n); g.mut.tune(m); m.actor.wreck.soot = n ? .3 : 0; if (n) g.mut.under(m, { gain: .7 }); this.mark(this.stageRow, 'm' + n); }
  mark(row, id) { for (const b of row.children) b.setAttribute('aria-pressed', b.dataset.id === id); }
  stand(m = this.m) { const g = this.g, e = g.eye; let q; for (const r of [5.5, 4.5, 6.5, 3.5, 3]) { const x = e.x - sin(e.yaw) * r, z = e.z - cos(e.yaw) * r, y = g.world.ground(x, z, g.player.body.y + 1)?.y; if (y === undefined) continue; q = { x, y: y + .05, z }; const b = { ...q }; if (!g.world.resolve(b)) break; } q ??= { ...g.player.body }; m.appear(q, 'show', {}); this.home = q; this.angle = m.yaw; }
  do(id) {
    const m = this.m, g = this.g; if (!m || g.scares.scene) return; this.mark(this.actRow, id); const was = this.wild; this.wild = false; this.label.textContent = ''; g.sound.hunt(0); m.roar?.set(0, .5); if (g.evolve?.on) return; if (id === 'studio') { const w = m.id; this.old(false); this.studio.id = w; return this.toggle(true); } if (id === 'free') return this.free(); if (was) this.stand(); if (id === 'sound') { m.clock = {}; this.listen = 14; return; } this.act = id; this.t = 0; if (m.act === 'leave' || m.mode === 'grab' || !m.live) this.stand(); m.mode = { chase: 'chase', leave: 'leave', spot: 'spot' }[id] ?? 'show'; m.t = 0; if (m.actor) m.actor.dance = m.id === 'clown' && id === 'watch'; if (id === 'spot') g.prowl.alarm(m, true); if (id === 'chase') g.prowl.start(m); m.gaze = null; if (id === 'chase') { m.mute = false; m.roar?.set(.9, .4); }
    if (id === 'walk' || id === 'chase') m.actor?.spec.change?.(m.actor, false); if (id === 'grab') this.seize(); if (id === 'jump') this.jump(); if (id === 'evolve') this.evolve();
  }
  // 정확한 순간에 맞았을 때의 변이 장면을 1차 손상부터 이어서 본다
  evolve() { const g = this.g, m = this.m; if (g.evolve.on) return; this.mutate(1); m.actor.wreck.r = m.actor.wreck.goal; g.mut.force(m.id, 4); this.evo = true; this.old(false); this.open = true; g.evolve.begin(m, { ride: 'gallery' }); }
  jump() { const g = this.g, m = this.m, P = m.actor.spec.scene; m.vanish(); g.after(rnd(1, 2.6), () => { if (this.m !== m || m.live) return; const R = g.scares.room(5, P.room ?? 1.4); if (!R) { g.ui.say('조금 더 넓은 곳에서 다시 눌러 주세요.'); return this.stand(); } const f = P.from.filter(w => w !== 'front' || R.d > 2); g.scares.play(m, { from: f[Math.floor(Math.random() * f.length)] ?? 'front', dir: R.dir, dist: Math.min(R.d, 4.5), done: () => g.after(4, () => { if (this.m === m && !m.live && !this.wild) { this.stand(); this.do('watch'); } }) }); }); }
  seize() { const g = this.g, m = this.m; g.frozen = true; m.grabs(); g.scares.play(m, { kill: true, dir: atan2(-m.dir[0], -m.dir[1]) }); g.after(m.actor.spec.scene.lead.kill + m.actor.spec.scene.len + .25, () => g.ui.black(1.1, true)); g.after(m.actor.spec.scene.lead.kill + m.actor.spec.scene.len + .8, () => { g.scares.end(); g.frozen = false; g.ui.veil(''); if (this.m === m) { this.stand(); this.do('watch'); } }); }
  update(dt) {
    if (this.g.plunge.demo || this.g.waltz.demo || this.g.meet.demo || this.g.crush.demo || this.g.launch.demo || this.g.rail.demo || this.g.exhibit.demo || this.g.pincer?.demo || this.g.teacup?.demo || this.g.orgel?.demo || this.g.aloft?.demo || this.g.clock?.demo) return;
    if (this.studio.world) return this.studio.mapFrame(dt); const m = this.m, g = this.g; if (this.wild && m) { if (!m.live) { if (!this.g.waltz.on && !this.g.meet.on && !this.g.crush.on && !this.g.launch.on && !this.g.rail.on && !this.g.exhibit.on && !this.g.pincer?.on && !this.g.teacup?.on && !this.g.orgel?.on && !this.g.aloft?.on && !this.g.clock?.on && (this.wait += dt) > 4) this.free(); return; } m.update(dt); if (m.live && m.d > 75 && !m.tracking && m.mode !== 'evolve' && !this.g.plunge.on && !this.g.waltz.on && !this.g.meet.on && !this.g.crush.on && !this.g.launch.on && !this.g.rail.on && !this.g.exhibit.on && !this.g.pincer?.on && !this.g.teacup?.on && !this.g.orgel?.on && !this.g.aloft?.on && !this.g.clock?.on) return this.free(); if (m.live) this.label.textContent = `${STATES[m.mode] ?? ''}  거리 ${Math.round(m.d)}m  시야 ${Math.round(Math.min(1, m.eyes.aware) * 100)}%  소리 ${Math.round(Math.min(1, m.eyes.sus) * 100)}%`; return; } if (!m?.live) return; if (m.mode === 'evolve') return m.update(dt); if (this.evo && this.showing) { const w = this.showing; this.evo = false; this.showing = null; this.open = false; this.studio.id = w; g.after(.1, () => { this.studio.reopen(w); }); return; } if (this.evo) { this.evo = false; this.home = { ...m.body }; this.do('watch'); this.mark(this.stageRow, 'm4'); } this.t += dt; m.t += dt; const p = g.player.body, b = m.body; if (m.mode === 'grab') return; m.sense(dt); m.pace = 0;
    const w = this.act; m.act = w === 'idle' ? 'idle' : w; if (w === 'watch' && m.id === 'clown') m.act = 'idle'; if (w === 'walk' || w === 'chase') { const r = w === 'chase' ? 3.6 : 2.4, v = w === 'chase' ? 4.6 : 1.3; this.angle += dt * v / r; const x = this.home.x + sin(this.angle) * r, z = this.home.z + cos(this.angle) * r; m.go(x + sin(this.angle + .5) * .8, z + cos(this.angle + .5) * .8, v * 1.05, dt); if (m.id === 'doll') m.seen = false; } else if (w !== 'leave' && m.id !== 'star') m.face(atan2(p.x - b.x, p.z - b.z), dt * .5);
    m.pose(dt); if ((this.listen = (this.listen ?? 0) - dt) > 0) { m.still = 1; m.murmur?.(dt * 3, 4); } else if (m.id === 'bear') m.murmur?.(dt, m.d); m.follow(); if (hypot(p.x - b.x, p.z - b.z) > 40) this.stand();
  }
}
