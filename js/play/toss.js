// 빈 깡통: 주워서 던지면 떨어진 자리에서 큰 소리가 난다. 몬스터는 그 자리를 확인하러 간다
import * as THREE from 'three';
import { CANS } from '../data/story.js';
import { shape } from './shape.js';
import { modelOf } from './objects.js';
import { clear } from './sight.js';
import { NOISE, FLOOR } from './senses.js';

const { hypot, sin, cos, abs, min, PI } = Math, $ = id => document.getElementById(id);
export const TOSS = { most: 5, speed: 11.5, lift: 2.8 }; // 들고 다닐 수 있는 수, 던지는 빠르기(m/s)

export class Tosser {
  constructor(game) {
    this.g = game; this.air = []; this.n = 0; const b = $('toss'); b.onclick = () => this.toss(); this.last = null; if (!game.story) return; const got = game.state.cans ??= {};
    CANS.forEach(([x, z, under], i) => { if (got[i]) return; const y = under ? -8 : game.world.terrain.surface(x, z) + .3, q = game.nav.at({ x, y, z }, 3); if (q) this.lay({ x: q.x, y: q.y, z: q.z }, () => { got[i] = 1; }); }); game.nav.clear();
  }
  make() { const m = shape(this.g.mats, (L, s) => modelOf('can')(L, s)); this.g.scene.add(m); return m; }
  // 바닥에 놓인 깡통. 다시 주울 수 있다
  lay(p, taken, m = this.make()) {
    const g = this.g; m.position.set(p.x, p.y + .035, p.z); m.rotation.set(0, (p.x * 7 + p.z * 3) % 6, 0); const gone = { v: false }, glint = m.children.find(c => c.isSprite) ?? m.add(g.glint()).children.at(-1); glint.position.y = .06; g.cull(m, p.x, p.y, p.z, 30, () => !gone.v); if (!g.story) return;
    const at = { x: p.x, y: p.y + .06, z: p.z }; g.spots.push({ id: 'can' + this.n++, r: .3, reach: 2.4, pos: at, local: [0, 0, 0], kit: { o: {}, at: () => at }, name: '빈 깡통', verb: '줍기', on: () => !gone.v, act: () => { if (g.count('can') >= TOSS.most) return g.say('더는 들 수 없다.'); gone.v = true; m.visible = false; taken?.(); g.give('can'); } });
  }
  toss() {
    const g = this.g; if (g.pincer?.held) return g.pincer.throw(); if (g.hidden || g.peeking || g.frozen || g.paused || (g.story && !g.count('can')) || this.air.length > 2) return; if (g.story) g.spend('can'); const e = g.eye, d = g.lookDir, m = this.make(); m.position.set(e.x + d.x * .4, e.y - .15, e.z + d.z * .4);
    this.air.push({ m, v: new THREE.Vector3(d.x * TOSS.speed, d.y * TOSS.speed + TOSS.lift, d.z * TOSS.speed), hits: 0, t: 0 }); g.shot('rabbit_cloth', { ...g.ear(), cut: 1, gain: .12, rate: 2.2, bus: 'step', length: .3 });
  }
  update(dt) {
    const g = this.g, hold = g.pincer?.held, n = hold ? 'head' : g.story ? g.count('can') : 1; if (n !== this.last) { this.last = n; $('toss').hidden = !n; $('tossN').textContent = g.story && !hold ? n : ''; }
    for (const a of [...this.air]) {
      a.t += dt; a.v.y -= 13 * dt; const p = a.m.position, q = { x: p.x + a.v.x * dt, y: p.y + a.v.y * dt, z: p.z + a.v.z * dt }; a.m.rotation.x += dt * 13; a.m.rotation.z += dt * 9;
      if (!clear(g.world, p, q, { end: 1, skip: c => c.type === 'cyl' && c.r < .12 })) { const s = hypot(a.v.x, a.v.z); a.v.x *= -.28; a.v.z *= -.28; if (s > 3 && a.t > .03) this.clatter(p, .8); q.x = p.x; q.z = p.z; }
      const f = g.world.ground(q.x, q.z, p.y + .1), y = f?.y ?? -40; if (q.y <= y + .04) { q.y = y + .04; if (!a.hits++) this.clatter(q, 1); if (abs(a.v.y) > 2.2) { a.v.y *= -.32; a.v.x *= .45; a.v.z *= .45; } else { this.air.splice(this.air.indexOf(a), 1); this.lay({ x: q.x, y, z: q.z }, null, a.m); continue; } }
      p.set(q.x, q.y, q.z); if (a.t > 8) { this.air.splice(this.air.indexOf(a), 1); g.scene.remove(a.m); }
    }
  }
  clatter(p, k) { const g = this.g, at = { x: p.x, y: p.y, z: p.z }, [kind] = g.sound.space.ground({ ...at, surface: 'terrain' }, { b: g.sound.space.building(at), kind: at.y < -4 ? 'under' : 'outdoor' }); g.shot('can', { ...at, y: at.y + .2, bus: 'machine', gain: kind === 'step_grass' ? .5 : .9, ref: 6, send: .8 }); g.noise(NOISE.toss * k * Math.max(.6, Math.min(1.25, FLOOR[kind] ?? 1)), at, 'can'); }
}
