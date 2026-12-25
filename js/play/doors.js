// 건물 문: 직접 열고 닫기, 안에서 잠그기, 문틈으로 보기. park.js의 건물 문 자리에 자동으로 달린다
import * as THREE from 'three';
import * as D from '../data/park.js';
import { DOOR_RULES } from '../data/story.js';
import { inBuilding } from '../world/layout.js';
import { shape } from './shape.js';
import { clear } from './sight.js';
import { NOISE } from './senses.js';
import { CY } from '../world/castle.js';

const { PI, sin, cos, abs, max, min, hypot } = Math, WIDEST = 4.05, REACH = 2.7;
const STEEL = /staff|factory|parking|pump|backstage|train_shed|guard|garage|arcade_hall/;
const OPEN = 1.5;    // 완전히 열린 각도(라디안)
const AJAR = .1;     // 문틈으로 볼 때 열리는 정도 (0~1)

function leaf(mats, w, h, style, side) { // 경첩이 원점, side 방향으로 뻗는 문짝
  if (style === 'royal') return shape(mats, (L, s) => { s.neat = true; const x = side * w / 2, G = { mat: 'paint' }, W = { mat: 'wood' }; L.box(x, .02, 0, w - .02, h - .04, .08, 0x7a5844, W); for (const e of [-1, 1]) { const z = e * .045; for (const [v, k] of [[h * .1, h * .3], [h * .48, h * .42]]) { L.box(x, v, z, w * .72, k, .02, 0x8e6a50, W); for (const q of [-1, 1]) L.box(x + q * w * .36, v, z + e * .008, .03, k, .02, 0xb88f3c, G).box(x, v + (q > 0 ? k : 0) - .015, z + e * .008, w * .72, .03, .02, 0xb88f3c, G); } L.ball(x, h * .7, z + e * .012, .09, 0xb88f3c, { ...G, sz: .3, seg: 10 }); const k = side * (w - .12); L.box(k, .95, z * 1.3, .07, .28, .02, 0xb88f3c, G).limb([k, 1.08, z], [k, 1.08, z + e * .06], .014, .014, 0xb88f3c, G).ball(k, 1.08, z + e * .08, .038, 0xc89c44, { ...G, seg: 10 }); } });
  return shape(mats, L => {
    const x = side * w / 2, steel = style === 'steel', c = steel ? 0x59625f : 0x5a4232, f = steel ? 0x474f4d : 0x46331f, m = { mat: steel ? 'paint' : 'wood' };
    L.box(x, .03, 0, w - .03, h - .06, .06, c, m);
    for (const e of [-1, 1]) {
      const z = e * .035; for (const q of [-1, 1]) L.box(x + q * (w / 2 - .09), .03, z, .15, h - .06, .025, f, m); for (const v of steel ? [.03, h - .2] : [.03, h * .42, h - .2]) L.box(x, v, z, w - .04, .16, .025, f, m);
      if (steel) { L.box(x, h * .62, z, w * .42, .42, .02, 0x20262a, { mat: 'glass' }); L.box(x, .2, z, w * .7, .32, .015, 0x6a625a, { mat: 'rust' }); }
      const k = side * (w - .16); L.box(k, 1, z * 1.4, .07, .2, .02, 0x8a7a50, { mat: 'paint' }); L.limb([k, 1.1, z], [k, 1.1, z + e * .06], .014, .014, 0x9a8a5a, { mat: 'paint' }); L.ball(k, 1.1, z + e * .075, .034, 0x9a8a5a, { mat: 'paint', seg: 9 });
    }
  });
}

export class Doors {
  constructor(game) {
    this.g = game; this.list = []; const g = game, mats = game.mats;
    for (const b of D.BUILDINGS) for (const d of [...b.doors, ...b.inner ?? []]) {
      if (d.gate || d.w > WIDEST) continue; if (d.id) { this.inner(b, d); continue; }
      const along = d.side === 'n' || d.side === 's', k = d.side === 's' || d.side === 'e' ? 1 : -1, x = along ? b.x + d.at : b.x + k * (b.w / 2 - .25), z = along ? b.z + k * (b.d / 2 - .25) : b.z + d.at;
      const id = `${b.id}:${d.side}${b.doors.filter(q => q.side === d.side).indexOf(d) || ''}`, rot = along ? 0 : PI / 2, y = b.y + .14, h = d.h - .16, two = d.w > 2.05, w = two ? d.w / 2 : d.w;
      const root = new THREE.Group(); root.name = 'door_' + id; root.position.set(x, y, z); root.rotation.y = rot; const leaves = [];
      for (const s of two ? [-1, 1] : [-1]) { const p = new THREE.Group(); p.position.x = s * d.w / 2; p.add(leaf(mats, w, h, STEEL.test(b.id) ? 'steel' : 'wood', -s)); root.add(p); leaves.push([p, s]); }
      const seed = abs(sin(x * 12.9 + z * 78.2) * 43758.5) % 1, rule = g.story ? DOOR_RULES[id] : null, start = rule ? 0 : seed < .16 ? 1 : seed < .4 ? AJAR : 0;
      const q = { id, b, x, y, z, rot, w: d.w, h, root, leaves, t: start, goal: start, dir: seed > .5 ? 1 : -1, locked: !!rule?.locked, rule, steel: STEEL.test(b.id), out: k, along };
      if (rule?.chain) { q.chain = shape(mats, L => { for (const [i, v] of [[0, .95], [1, 1.12], [2, 1.3]]) L.loft([[-.55, v, .1], [-.2, v - .07 + i * .02, .14], [.2, v + .05, .14], [.55, v - .02, .1]], .024, 0x6a625c, { mat: 'rust', seg: 6 }); L.box(-.07, .98, .13, .14, .16, .06, 0x7a6a3a, { mat: 'paint' }); }); q.chain.scale.z = k; root.add(q.chain); }
      q.collider = g.world.add({ type: 'box', id: 'door', x, z, hw: d.w / 2, hd: .06, rot, y0: y - .1, y1: y + h + .1, enabled: start < .5 }); q.collider.door = q; this.pose(q); g.scene.add(root); g.cull(root, x, y + 1, z, 70); this.list.push(q);
    }
  }
  // 건물 안의 문 (park.js의 inner). 층마다 높이가 다르다
  inner(b, d) {
    const g = this.g, along = d.along === 'x', x = d.x, z = d.z, y = CY + d.y, h = d.h - .05, id = `${b.id}:${d.id}`, rot = along ? 0 : PI / 2, two = d.w > 2.05, w = two ? d.w / 2 : d.w, root = new THREE.Group(), leaves = []; root.name = 'door_' + id; root.position.set(x, y, z); root.rotation.y = rot;
    for (const s of two ? [-1, 1] : [-1]) { const p = new THREE.Group(); p.position.x = s * d.w / 2; p.add(leaf(g.mats, w, h, d.steel ? 'steel' : 'royal', -s)); root.add(p); leaves.push([p, s]); }
    const seed = abs(sin(x * 12.9 + z * 78.2 + y * 3.1) * 43758.5) % 1, rule = g.story ? DOOR_RULES[id] : null, start = rule?.locked ? 0 : !g.story || seed < .2 ? 1 : seed < .5 ? AJAR : 0;
    const q = { id, b, x, y, z, rot, w: d.w, h, root, leaves, t: start, goal: start, dir: seed > .5 ? 1 : -1, locked: !!rule?.locked, rule, steel: !!d.steel, out: 1, along, room: d.id };
    q.collider = g.world.add({ type: 'box', id: 'door', x, z, hw: d.w / 2, hd: .06, rot, y0: y - .1, y1: y + h + .1, enabled: start < .5 }); q.collider.door = q; this.pose(q); g.scene.add(root); g.cull(root, x, y + 1, z, 34, () => abs(g.eye.y - y - 1.6) < (d.id === 'throne' || g.eye.z > -183 ? 9 : 4.5)); this.list.push(q);
  }
  // 잠긴 문을 풀 수 있는 쪽에 서 있는지
  within(q, p) { const r = q.rule; if (!q.room || !r?.locked) return this.inside(q, p); return { n: p.z < q.z, s: p.z > q.z, w: p.x < q.x, e: p.x > q.x }[r.from] ?? false; }
  pose(q) { for (const [p, s] of q.leaves) p.rotation.y = s * q.dir * q.t * OPEN * (q.along ? 1 : 1); if (q.chain) q.chain.visible = q.locked && !!q.rule?.chain; }
  local(q, p) { const dx = p.x - q.x, dz = p.z - q.z, c = cos(q.rot), n = sin(q.rot); return [dx * c - dz * n, dx * n + dz * c]; }
  inside(q, p) { return inBuilding(q.b, p.x, p.z, -.1); }
  opened(q) { return q.goal > .5; }

  // 시선이 문에 닿는지. 닿으면 거리, 아니면 null
  aim(q, eye, dir) {
    if (abs(eye.y - q.y - 1.6) > 1.6) return null; const [u, v] = this.local(q, eye); if (hypot(max(0, abs(u) - q.w / 2), v) > REACH) return null;
    const c = cos(q.rot), n = sin(q.rot), du = dir.x * c - dir.z * n, dv = dir.x * n + dir.z * c;
    if (q.t < .5) { if (abs(dv) < 1e-3) return null; const t = -v / dv; if (t < 0 || t > REACH + .4) return null; const a = u + du * t, h = eye.y + dir.y * t - q.y; return abs(a) < q.w / 2 + .1 && h > -.2 && h < q.h + .2 ? t : null; }
    for (const [, s] of q.leaves) { // 열린 문은 젖혀진 문짝을 바라볼 때
      const w = q.w / q.leaves.length, a = s * q.dir * q.t * OPEN, hx = s * q.w / 2, mx = hx - s * cos(a) * w * .5, mz = s * sin(a) * w * .5, t = (mx - u) * du + (mz - v) * dv; if (t < 0 || t > REACH + .3) continue;
      if (hypot(u + du * t - mx, v + dv * t - mz) < w * .5 + .12 && eye.y + dir.y * t - q.y < q.h + .2) return t; }
    return null;
  }
  busy(q, ...who) { return who.some(p => { if (!p || abs(p.y - q.y) > 2) return false; const [u, v] = this.local(q, p); return abs(u) < q.w / 2 + .3 && abs(v) < .45; }); }

  swing(q, open, from = null, { quiet = false, slam = false } = {}) {
    if (open === this.opened(q)) return false; if (!open && this.busy(q, this.g.player.body, this.g.foe?.live ? this.g.foe.body : null)) return false;
    if (open) { if (from && q.t < .05) { const [, v] = this.local(q, from); q.dir = v > 0 ? -1 : 1; } q.collider.enabled = false; }
    q.goal = open ? 1 : 0; q.speed = slam ? 6 : quiet ? .45 : open ? 1.35 : 1.7; q.slam = slam; const at = { x: q.x, y: q.y + 1.1, z: q.z, solid: false, ref: 3, send: .7, bus: 'machine' };
    if (open) this.g.shot('door_open', { ...at, from: q.steel ? [2, 3] : [0, 1, 2, 3], gain: quiet ? .28 : .5, rate: (quiet ? .72 : 1) * (.9 + Math.random() * .16) });
    else if (!slam) this.g.shot('squeak', { ...at, from: [0, 1, 2, 3], gain: .2, rate: .9 }); this.g.dirty(); return true;
  }
  lock(q, v) { q.locked = v; this.pose(q); this.g.shot('lock', { x: q.x, y: q.y + 1, z: q.z, cut: v ? 1 : 2, gain: .6, ref: 2.5, solid: false, bus: 'machine' }); this.g.dirty(); }
  rattle(q, gain = .5) { this.g.shot('lock', { x: q.x, y: q.y + 1, z: q.z, cut: 2, gain, ref: 2.5, solid: false, bus: 'machine' }); this.g.shot('door_shut', { x: q.x, y: q.y + 1, z: q.z, cut: 3, gain: gain * .5, rate: 1.1, delay: .12, ref: 2.5, solid: false, bus: 'machine' }); q.shake = .35; }

  use(q) { // E
    const g = this.g, p = g.player.body, r = q.rule;
    if (q.locked) {
      if (r?.needs && !r.chain && g.has(r.needs)) { this.lock(q, false); g.noise(10, q, 'door'); g.after(.5, () => this.swing(q, true, p)); return r.done && g.say(r.done, 4); }
      if (r?.needs && g.has(r.needs)) { g.shot('rattle', { x: q.x, y: q.y + 1, z: q.z, from: [2, 3], gain: .8, ref: 3, solid: false, bus: 'machine' }); this.lock(q, false); g.noise(20, q, 'door'); return g.say('쇠사슬이 바닥으로 쏟아졌다.'); }
      if (!r?.needs && this.within(q, p)) return this.lock(q, false);
      this.rattle(q); g.noise(9, q, 'door'); return g.say(r?.text ? r.text + '.' : '잠겨 있다.');
    }
    if (!this.swing(q, !this.opened(q), p) && this.opened(q)) return g.say('문이 닫히지 않는다.'); if (this.opened(q)) g.scares.door(q); else { q.rushed = g.prowl.chased; q.shutAt = g.time; } g.noise(NOISE.door * (q.steel ? 1.35 : 1), q, 'door');
  }
  choices(q) { // 화면에 띄울 동작 [키, 글, 함수]
    const p = this.g.player.body, out = []; if (q.locked) { const n = q.rule?.needs; out.push(['E', n && !q.rule.chain ? (this.g.has(n) ? q.rule.verb ?? '열쇠로 열기' : '열기') : n ? (this.g.has(n) ? '사슬 끊기' : '사슬 살펴보기') : this.within(q, p) ? '잠금 풀기' : '열기', () => this.use(q)]); }
    else { out.push(['E', this.opened(q) ? '닫기' : '열기', () => this.use(q)]); if (!this.opened(q)) out.push(['Q', '문틈으로 보기', () => this.g.peek(q)]); if (!this.opened(q) && this.inside(q, p)) out.push(['R', '잠그기', () => { q.goal = 0; this.lock(q, true); }]); }
    if (q.locked && !q.rule?.chain) out.push(['Q', '문틈으로 보기', () => this.g.peek(q)]); return out;
  }

  update(dt) {
    for (const q of this.list) {
      if (q.shake > 0) { q.shake -= dt; for (const [p] of q.leaves) p.rotation.y = q.shake > 0 ? sin(q.shake * 70) * .018 : 0; if (q.shake <= 0) this.pose(q); }
      if (q.t === q.goal) continue; const d = q.goal - q.t, v = dt * (q.speed ?? 1.4) * (q.goal ? max(.3, 1 - q.t * .75) : 1); q.t = abs(d) <= v ? q.goal : q.t + Math.sign(d) * v;
      if (q.goal < .5 && !q.collider.enabled && q.t < .55) { if (this.busy(q, this.g.player.body, this.g.foe?.live ? this.g.foe.body : null)) { q.goal = 1; continue; } q.collider.enabled = true; }
      if (q.t === 0 && q.boom) { q.boom = 0; q.slam = false; this.g.haunt.knock(q); } else if (q.t === 0) { this.g.shot(q.slam ? 'slam' : 'door_shut', { x: q.x, y: q.y + 1.1, z: q.z, solid: false, ref: q.slam ? 5 : 3, gain: q.slam ? .8 : .55, rate: q.steel ? .85 : 1, send: .8, bus: 'machine' }); q.slam = false; if (q.rushed) { q.rushed = false; this.g.shot('door_shut', { x: q.x, y: q.y + 1.1, z: q.z, solid: false, ref: 4, gain: .95, rate: .82, send: .9, bus: 'machine', delay: .015 }); this.g.shot('lock', { x: q.x, y: q.y + 1, z: q.z, cut: 0, gain: .5, ref: 3, solid: false, bus: 'machine', delay: .12 }); } } this.pose(q); // 쫓기며 닫을 때는 거칠게 닫힌다
    }
  }
  near(p, r) { return this.list.filter(q => hypot(q.x - p.x, q.z - p.z) < r && abs(q.y - p.y) < 3); }
  save() { return Object.fromEntries(this.list.map(q => [q.id, [q.goal > .5 ? 1 : 0, q.locked ? 1 : 0, q.dir]])); }
  load(s = {}) { for (const q of this.list) { const v = s[q.id]; if (!v) continue; q.t = q.goal = v[0]; q.locked = !!v[1]; q.dir = v[2] ?? q.dir; q.collider.enabled = !v[0]; this.pose(q); } }
}
export { clear, AJAR };
