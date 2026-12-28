// 몬스터의 첫 등장과, 장치를 작동시켜 몬스터를 공격하는 장면의 시네마틱.
//   장면이 시작되면 이동·시점·단추를 모두 잠그고, 사건마다 따로 짠 카메라(data/cine.js)로 바꾼다.
//   끝에는 1인칭 눈으로 돌아온 뒤에야 사건이 추격으로 넘어간다: 사건 쪽에서 g.cine.out(this)가 true가 될 때까지 기다린다.
//   사건의 순서와 판정은 바꾸지 않는다. 판정에 쓰는 눈(g.eye)은 장면 동안에도 플레이어의 자리다.
//   맵 둘러보기의 '보기'(demo)는 원래대로 둔다.
import { CINE } from '../data/cine.js';
import { clear } from './sight.js';
import { comfort } from './comfort.js';

const { sin, cos, atan2, hypot, min, max, abs, PI } = Math;
const wrap = a => atan2(sin(a), cos(a)), clamp = (v, a, b) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const lerp = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k) });
const OFFS = [0, .35, -.35, .7, -.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, PI], SCALES = [1, .8, .62, .46];
const soft = c => c.id === 'play' || c.type === 'cyl' && c.r < .2;

export class Cine {
  constructor(g) { this.g = g; this.cur = null; this.done = new Set(); this.bars = null; this.log = []; }
  get locked() { return !!this.cur; }

  // 이 몬스터의 두뇌를 잠시 세울지: 장면 밖의 몬스터, 그리고 추격 직전의 장면 주인공
  holds(m) { const c = this.cur; if (!c || m.mode === 'evolve') return false; return m !== c.a.m || c.ret !== null || c.a.i >= c.d.hold || m.mode === 'chase'; }
  // 사건이 추격으로 넘어가기 직전에 부른다. 카메라가 눈으로 다 돌아온 순간에 true가 되고, 같은 순간 조작이 풀린다
  out(a) { const c = this.cur; if (!c || c.a !== a) return true; c.ret ??= 0; if (c.w > 0 || c.ret < .35) return false; this.release('추격'); return true; }

  scan() {
    const g = this.g, c = this.cur;
    if (c) {
      const i = c.a.i; if (c.ret === null && (i < c.from || i >= c.to || c.a.demo)) { c.ret = 0; c.abort = 1; }
      if (c.ret !== null && c.w <= 0 && (c.abort || c.ret > 4) || c.t > 150) return this.release(c.abort ? '중단' : '시간');
      g.scares.rest(3); g.events?.rest(3); g.cast?.rest(3); return;
    }
    for (const key in CINE) {
      const d = CINE[key], a = g[key]; if (!a) continue; const from = a.S.indexOf(d.from), to = a.S.indexOf(d.to); if (a.i < from) { this.done.delete(a); continue; }
      // 장면은 첫 상태에 들어설 때만 켠다. 저장을 이어 중간 상태로 돌아온 사건은 잠그지 않는다
      if (a.i !== from || a.demo || this.done.has(a) || g.frozen) continue;
      return this.start(key, a, d, from, to);
    }
  }
  start(key, a, d, from, to) {
    const g = this.g; if (g.ui.mode) g.ui.close(); if (g.peeking) g.unpeek(); const p = g.player; p.vx = p.vz = 0;
    this.cur = { key, a, d: { ...d, hold: d.hold ? a.S.indexOf(d.hold) : 99 }, from, to, t: 0, w: 0, ret: null, st: -1, stT: 0, shot: null, pose: null };
    this.log.push([+g.time.toFixed(2), 'IN ' + key]); this.dress(true);
  }
  release(why) { const c = this.cur; if (!c) return; this.cur = null; this.done.add(c.a); this.log.push([+this.g.time.toFixed(2), 'OUT ' + c.key + ' ' + why]); this.dress(false); }
  // 위아래 띠를 두르고 손대는 단추를 감춘다
  dress(on) { const stage = document.getElementById('stage'); if (!stage) return; if (!this.bars) { this.bars = document.createElement('div'); this.bars.id = 'bars'; this.bars.setAttribute('aria-hidden', 'true'); this.bars.append(document.createElement('i'), document.createElement('i')); stage.append(this.bars); } stage.classList.toggle('cine', on); }

  // ── 카메라 ──
  subject(c, s) {
    const g = this.g, a = c.a, m = a.m, fix = s.on?.(a, g);
    if (fix) return { x: fix.x, y: fix.y, z: fix.z, H: 1, yaw: 0 };
    if (m?.live && m.actor) { const b = m.body, H = m.actor.spec.height * (m.actor.R?.size ?? 1); return { x: b.x, y: b.y, z: b.z, H, yaw: m.yaw, m }; }
    return c.last ?? { x: g.eye.x, y: g.eye.y - 1.6, z: g.eye.z - 4, H: 2, yaw: 0 };
  }
  base(s, S, eye) { if (s.rel === 'f') return S.yaw; if (s.rel === 'o') return atan2(S.x - s.c[0], S.z - s.c[1]); return atan2(eye.x - S.x, eye.z - S.z); }
  // 그 자리에서 바라보는 곳까지 벽이 없고, 카메라가 물건 속에 들어가지 않는지
  open(look, q) { const g = this.g; if (!clear(g.world, look, q, { skip: soft })) return false; const o = { x: q.x, y: q.y - .4, z: q.z, r: .18 }; return !g.world.resolve(o, soft); }
  place(s, S, az, k, t, player) {
    const still = comfort.steady, tt = still ? 0 : min(t, 6), u = S.H, d = max(1.15, (s.d + (s.vd ?? 0) * tt) * u * k), a = az + (s.va ?? 0) * tt;
    const look = { x: S.x, y: S.y + (s.ly ?? .7) * u, z: S.z }, q = { x: S.x + sin(a) * d, y: s.low !== undefined ? player.y + s.low + (s.vy ?? 0) * tt : S.y + ((s.y ?? .8) + (s.vy ?? 0) * tt) * u, z: S.z + cos(a) * d };
    const floor = this.g.world.ground(q.x, q.z, q.y + .6)?.y; if (floor !== undefined && q.y < floor + .3) q.y = floor + .3;
    return { pos: q, look };
  }
  pick(s, S, az, player) {
    let best = null; for (const k of SCALES) for (const off of OFFS) { const v = abs(off) + (1 - k) * 2.4; if (best && v >= best.v) continue; const P = this.place(s, S, az + off, k, 0, player); if (this.open(P.look, P.pos)) best = { off, k, v }; }
    return best ?? { off: 0, k: .46, v: 99 };
  }
  frame(c, dt, eye) {
    const g = this.g, a = c.a, p = g.player.body, list = c.d.shots[a.S[a.i]];
    if (c.st !== a.i) { c.st = a.i; c.stT = 0; c.n = -1; } else c.stT += dt;
    if (list) { let n = 0; while (n + 1 < list.length && c.stT >= list[n + 1].at) n++; if (n !== c.n) { c.n = n; const s = list[n], S = this.subject(c, s), base = this.base(s, S, eye), pick = this.pick(s, S, base + (s.az ?? 0), p); c.shot = { s, base, off: pick.off, k: pick.k, arm: 1, t: 0, from: c.pose, blend: s.b ?? 1.2 }; } }
    const h = c.shot; if (!h) return null; const s = h.s, S = this.subject(c, s); c.last = S; h.t += dt;
    if (s.rel === 'f' || s.rel === 'o') h.base += wrap(this.base(s, S, eye) - h.base) * min(1, dt * 2.2);
    const P = this.place(s, S, h.base + (s.az ?? 0) + h.off, h.k, h.t, p);
    // 따라가는 동안 벽에 가리면 그만큼 다가간다
    let arm = 1; for (const k of [1, .82, .66, .5, .36]) { arm = k; if (this.open(P.look, lerp(P.look, P.pos, k))) break; } h.arm += (arm - h.arm) * min(1, dt * (arm < h.arm ? 10 : 2.5));
    let pose = { pos: lerp(P.look, P.pos, h.arm), look: P.look, fov: s.fov ?? 1, roll: comfort.steady ? 0 : s.roll ?? 0 };
    if (h.from && h.t < h.blend) { const k = ease(h.t / h.blend), f = h.from; pose = { pos: lerp(f.pos, pose.pos, k), look: lerp(f.look, pose.look, k), fov: mix(f.fov, pose.fov, k), roll: mix(f.roll, pose.roll, k) }; }
    return c.pose = pose;
  }
  // moveCamera가 눈 자리를 잡은 바로 뒤에 부른다. 변이 장면(evolve)의 카메라가 켜지면 자리를 넘겨준다
  camera(cam, dt = 1 / 60) {
    const c = this.cur, g = this.g; if (!c) { if (this.zoomed) { this.zoomed = false; cam.fov = cam.userData.fov; cam.updateProjectionMatrix(); } return; }
    const p = g.player, evo = g.evolve.on, eye = { x: cam.position.x, y: cam.position.y, z: cam.position.z }; c.t += dt; if (c.ret !== null) c.ret += dt; this.eyeAt = eye;
    const list = c.d.shots[c.a.S[c.a.i]], want = c.ret !== null || evo || !list ? 0 : 1; const pose = c.ret === null && !evo ? this.frame(c, dt, eye) : c.pose;
    c.w = want ? min(1, c.w + dt / .8) : max(0, c.w - dt / (comfort.steady ? .6 : 1));
    // 눈은 장면 내내 주인공 쪽을 향한다. 돌아왔을 때 그대로 마주 본다
    if (!evo && !g.hidden && pose) { const q = pose.look, yaw = atan2(-(q.x - eye.x), -(q.z - eye.z)), pitch = clamp(atan2(q.y - eye.y, hypot(q.x - eye.x, q.z - eye.z)), -1.2, 1.2), k = min(1, dt * 4); p.yaw += wrap(yaw - p.yaw) * k; p.pitch += (pitch - p.pitch) * k; if (!c.pose0) cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); }
    if (!pose) return; const k = ease(c.w); if (k <= 0) { if (!evo) cam.rotation.set(p.pitch, p.yaw, 0, 'YXZ'); return; }
    const q = lerp(eye, pose.pos, k), ry = atan2(-(pose.look.x - q.x), -(pose.look.z - q.z)), rx = atan2(pose.look.y - q.y, hypot(pose.look.x - q.x, pose.look.z - q.z)), bx = cam.rotation.x, by = cam.rotation.y;
    cam.position.set(q.x, q.y, q.z); cam.rotation.set(mix(bx, rx, k), by + wrap(ry - by) * k, pose.roll * k, 'YXZ');
  }
  // 렌즈는 evolve.lens 뒤에 맞춘다
  lens(cam) { const c = this.cur, g = this.g; if (!c?.pose || c.w <= 0 || g.evolve.on) return; cam.fov = mix(cam.userData.fov, cam.userData.fov * c.pose.fov, ease(c.w)); cam.updateProjectionMatrix(); this.zoomed = true; }
}
