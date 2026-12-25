// 래빗(orgel.js)과 스타페이스(aloft.js)의 첫 등장이 함께 쓰는 뼈대: 시작 조건, 겹침 방지, 저장과 이어 하기, 짧은 추격, 구조물 뒤로 물러나기
//   한 캐릭터에 한 번뿐이다. 추격까지 갔으면 붙잡히거나 놓쳐도 완료로 남고, 그 전에 멀리 떠나면 처음부터 다시 기다린다
import { Affair, clampTo as clamp, rnd, wrap } from './affair.js';
import { HUNT } from '../data/debut.js';
import { clear } from './sight.js';
import { comfort } from './comfort.js';

const { sin, cos, atan2, hypot, abs, min, max, PI } = Math;
// 서로 겹치면 안 되는 사건들
const AFFAIRS = ['orgel', 'aloft', 'plunge', 'waltz', 'meet', 'crush', 'launch', 'rail', 'exhibit', 'pincer', 'teacup', 'clock'];

export class First extends Affair {
  constructor(g, o) { super(g, o); this.home = o.at; this.did = new Set(); this.P = {}; this.D = null; }
  get busy() { return this.i > 0 && this.i < this.last; } get on() { return this.busy; }
  get late() { const g = this.g; return !!g.story && (g.flag('powered') || g.flag('below') || g.flag('plaza')); }
  // 첫 등장이 끝나기 전까지 이 몬스터는 다른 곳에 나오지 않는다 (cast.js, stalker.js, realm.js, carouselhaunt.js). 인형의 집까지 가 버렸으면 더 붙들지 않는다
  get holds() { const g = this.g; return !!g.story && !this.over && !this.late && !g.has('key_factory'); }
  // 분장실에서 직원 열쇠를 얻은 뒤부터
  get live() { const g = this.g; if (!g.story) return !!this.demo || !!this.solo && !AFFAIRS.some(k => g[k]?.demo) && this.foe === this.solo; return !this.late && g.act === 'ruin' && (g.has('key_staff') || !!g.state.got?.includes('key_staff')); }
  // 지금 시작해도 되는지: 다른 사건이 진행되고 있거나 막 끝났으면 기다린다
  get may() { const g = this.g; if (this.demo) return true; return this.live && !g.events?.ending && !g.mount && !g.opening && !this.crowded && !AFFAIRS.some(k => g[k] !== this && g[k]?.busy) && g.time > (g.metAt ?? -1e9) + HUNT.gap; }
  resume() { const g = this.g; if (!g.story) return; if (this.fresh && (this.late || g.has('cutter') || g.state.got?.includes('cutter'))) { this.i = this.last; this.keep(); return; } this.i = this.s.i >= this.last - 2 ? this.last : 0; if (this.s.i !== this.i) { this.s.i = this.i; } }
  once(k, at, fn) { if (this.t >= at && !this.did.has(k)) { this.did.add(k); fn(); } }
  // 화면에 들어와 있는지
  eyed(r = 60) { const g = this.g, h = this.headAt(); return this.demo ? true : !g.hidden && this.m.d < r && (g.seen(h.x, h.y, h.z, .9) || g.seen(h.x, h.y - .7, h.z, .9)); }
  // 배역을 부른다. 불러오는 중이거나 다른 곳에 나와 있으면 null
  cast() { const g = this.g, m = this.foe; if (!m || g.evolve.on) return null; if (!m.ready) { if (m.failed && g.story) this.finish(); else m.load?.(); return null; } if (m.live) { if (m.hiddenAt(m.body) && !m.tracking) m.vanish(); return null; } return m; }
  take(m) { m.limit = 1e6; m.staged = m.aboard = true; m.enter('aboard'); m.looks = false; m.stoop = m.cock = 0; this.m = m; m.actor.glue = true; }
  free() { const m = this.m; if (!m) return; this.loose(m); m.cock = 0; if (m.actor) { m.actor.debut?.end(.4); m.actor.sitK = 0; } this.D = null; }
  // 맵 둘러보기의 '직접 해 보기': 단추를 누른 그 캐릭터로, 다가가면 처음부터 한 번 일어난다
  alone(m) { const g = this.g; g.mut.tune(m); this.solo = m; g.gallery.m = m; g.gallery.wild = true; g.gallery.wait = -1e9; g.metAt = undefined; }
  // 건너뛴 상태의 연출은 부르지 않고, 거쳐 간 것으로만 적는다
  finish() { if (this.over) return; const got = this.s.got; for (let n = max(1, this.i); n < this.last; n++) if (!got.includes(n)) got.push(n); this.set(this.last); }
  skip() { if (this.over || this.demo || !this.g.story || this.busy) return; this.finish(); }
  shadeTo(k, dt) { const g = this.g; if (k < 1 && !this.demo || k < 1 && this.demo) { this.shaded = 1; g.shade = (g.shade ?? 1) + (k - (g.shade ?? 1)) * min(1, dt * 5); } else if (this.shaded) { g.shade = min(1, (g.shade ?? 1) + dt * 1.5); if (g.shade >= 1) this.shaded = 0; } }

  // 눈을 가늘게 뜨고 들여다보듯 화면이 천천히 다가간다. 움직이거나 화면을 돌리면 바로 풀리고, 화면 흔들림 줄이기에서는 쓰지 않는다
  peer(k, dt) { const g = this.g, c = g.camera, b = c.userData.fov, P = g.player; if (comfort.steady || g.evolve.on || g.scares.scene || hypot(P.vx ?? 0, P.vz ?? 0) > .6 || !this.demo && (this.mineTill ?? 0) > g.time) k = 0; const z = this.zoomed ?? 0; if (!k && !z) return; const n = z + (k - z) * min(1, dt * (k ? 1.3 : 3.5)); this.zoomed = n < .004 && !k ? 0 : n; c.fov = b * (1 - this.zoomed); c.updateProjectionMatrix(); }

  // ── 짧은 추격 ── 두뇌(brain.js)는 원래 것을 그대로 쓴다. 보거나 들은 것이 없으면 마지막으로 본 자리로만 간다
  release() { const m = this.m, g = this.g, p = g.player.body, see = this.demo || this.sight(m, 60, 2); this.loose(m); m.cock = 0; m.life = 0; m.limit = 1e6; this.calm = 0; this.ran = 0; if (see) { m.enter('chase'); m.mem = { x: p.x, y: p.y, z: p.z, vx: g.player.vx ?? 0, vz: g.player.vz ?? 0 }; m.sees = true; m.eyes.aware = 1.1; m.lastSaw = m.life; } else { m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.eyes.sus = 1.6; } }
  hunting(dt, d) { const m = this.m; this.ran += dt; if (m.mode === 'grab') return; this.calm = m.tracking ? 0 : this.calm + dt; if (this.calm > 5) return this.finish(); const far = this.demo ? HUNT.far + 10 : HUNT.far; if (this.ran > 4 && m.d > far || this.ran > (this.demo ? 11 : HUNT.most) && m.d > 3) this.to(this.last - 1); }
  shared(SLIP, DONE) {
    return {
      [SLIP]() { const m = this.m; if (!m) return; this.free(); m.enter('lured'); m.staged = true; m.looks = true; this.away = this.cover(m); this.wentAt = 0; },
      [DONE]() { const g = this.g, m = this.m; this.clean(); if (m) { this.free(); if (m.live && m.mode !== 'grab') { m.life = 0; m.limit = 55; if (m.mode === 'lured' || m.mode === 'aboard') m.enter('leave'); } } this.m = null; g.metAt = g.time; this.solo = null; g.events?.rest(40); g.cast?.rest(60); g.scares.rest(30); if (g.story) g.save?.(); },
    };
  }
  // 숨을 구조물: 플레이어의 눈에서 가려지고, 플레이어 쪽을 지나지 않는 곳
  cover(m) { const g = this.g, b = m.body, e = g.eye, p = g.player.body; let best = null, bs = 1e9; for (let i = 0; i < 22; i++) { const a = i / 22 * PI * 2 + rnd(0, .2), r = 7 + (i * 5 % 13), q = g.nav.at({ x: b.x + sin(a) * r, y: b.y, z: b.z + cos(a) * r }, 2); if (!q) continue; const hid = !clear(g.world, e, { x: q.x, y: q.y + 1.5, z: q.z }, { skip: c => c.id === 'play' }), away = hypot(q.x - p.x, q.z - p.z); if (away < min(m.d, 14) * .8) continue; const s = r + (hid ? 0 : 40) - away * .3; if (s < bs) { bs = s; best = { x: q.x, y: q.y, z: q.z }; } } return best; }
  slip(dt) { const m = this.m; if (this.t > .6 && !m.seen && (m.hiddenAt?.(m.body) ?? true)) { m.vanish(); this.m = null; return this.to(this.last); } if (this.t > HUNT.fade) this.to(this.last); }
  // 두뇌가 부른다 (brain.js의 aboard와 lured)
  lead(m, dt) { if (m !== this.m) return m.calmDown(); if (this.i === this.last - 1) { m.act = this.t < .7 ? 'watch' : 'walk'; if (this.t < .7) { m.cock = .8; m.v *= 1 - min(1, dt * 5); return; } m.cock = 0; m.looks = this.t < 2; if (!this.away || m.travel(this.away, m.k.probe * 1.7, dt)) { this.away = this.cover(m) ?? this.away; } return; } if (this.i !== this.last - 2) m.v = m.spin = 0; m.moved = m.faced = true; m.gaze = null; }

  // ── 매 프레임 ──
  update(dt) {
    const g = this.g; this.t += dt; if (this.demo) this.watch(dt); if (g.act === 'gala' || this.demo?.idle) return; const p = g.player.body, d = hypot(p.x - this.home.x, p.z - this.home.z); if (this.over && !this.demo) { if (this.shaded || this.zoomed || (this.glow ?? 1) < 1) this.tick(dt, d); return; } if (g.frozen) return this.tick(dt, d); if (this.late && !this.i) return this.finish(); if (!this.i && !this.live) return;
    if (this.i && (!this.m || !this.m.live) && !this.over) { this.free(); this.m = null; if (this.demo) return this.ended(); if (this.i >= this.last - 2) return this.finish(); this.clean(); return this.back(0, '사라짐'); } if (g.events?.ending && this.i) return this.finish(); if (this.i && this.i < this.last - 2 && d > (this.reach ?? 100) && !this.demo) { const m = this.m; this.free(); m.vanish(); this.m = null; this.clean(); return this.back(0, '떠남'); }
    if (!this.i && !this.demo && d < (this.reach ?? 100) + 60 && !this.foe?.ready && this.live) this.foe?.load?.(); this.tick(dt, d); this.step(dt, d);
  }
  // 붙잡혔다. 다시 보여 주지 않는다
  dropped() { if (!this.m || this.demo) { if (this.demo && this.m) this.free(); return; } if (this.i >= this.last - 2) { const m = this.m; this.free(); this.m = null; this.finish(); m.limit = 40; } else { const m = this.m; this.free(); this.m = null; this.clean(); this.back(0, '붙잡힘'); if (m.mode !== 'grab') m.vanish(); } }

  // ══ 맵 둘러보기 ══
  stopAll() { const m = this.demo?.m ?? this.m; this.m = m; if (m?.actor) { this.loose(m); m.actor.debut = null; m.actor.sitK = 0; m.actor.wv = 0; } this.clean(); this.m = null; this.D = null; this.i = 0; this.t = 0; this.did.clear(); this.ran = this.calm = 0; this.g.shade = 1; this.shaded = 0; if (this.zoomed) { const c = this.g.camera; this.zoomed = 0; c.fov = c.userData.fov; c.updateProjectionMatrix(); } }
  control(input, dt) { if (!this.demo) return false; const H = this.hands(input, dt); if (!H) return true; const i = this.i, m = this.demo.m; if (i < this.last - 2 || !m.live || i === this.last - 2 && !m.tracking) { H.stop(); H.look(this.m ? this.headAt() : { x: this.home.x, y: this.home.y + 3, z: this.home.z }, i < 2 ? 2 : 3); return true; } if (i === this.last - 2) H.flee(6.6); else { H.stop(); H.look(H.chest(), 2.5); } return true; }
  watch(dt) { const m = this.demo.m; m.life = min(m.life, 5); if (m.live) m.update(dt); if (this.over && this.t > 1.6 && !this.demo.idle) this.ended(); this.line && !this.demo?.idle && (this.line.textContent = this.told()); }
}
