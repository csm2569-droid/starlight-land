// 몬스터의 눈과 귀. 플레이어의 실제 위치는 여기서 보이거나 들릴 때만 두뇌(brain.js)에 전해진다
import { clear } from './sight.js';

const { hypot, atan2, sin, cos, abs, min, max, PI } = Math, wrap = a => atan2(sin(a), cos(a)), mix = (a, b, t) => a + (b - a) * t;
// 감지 능력과 빠르기. 거리는 m, 속도는 m/s (플레이어: 살금살금 1.55, 걷기 3.6, 달리기 8)
//   sight/dark = 환한 곳, 어두운 곳에 있는 플레이어를 처음 알아볼 수 있는 거리   fov = 시야의 절반 각도(라디안)   notice = 똑똑히 보일 때 발견까지 걸리는 시간(초)
//   hold = 한 번 발견한 뒤 놓치지 않는 거리. 벽에 가리지만 않으면 이만큼 멀어져도 계속 본다 (어두우면 HOLD.dark배)
//   ear = 귀가 밝은 정도(소리가 닿는 거리에 곱함)   fine = 작은 소리가 더 멀리서도 들리는 거리(더함)
//   walk/probe/seek/run = 순찰, 조사, 수색, 추격 속도   spot = 발견 동작 길이(초)   roam = 활동 반경
//   lose = 시야에서 사라진 뒤 달리며 뒤쫓는 시간(초)   lead = 마지막으로 본 방향으로 더 짚어 가 보는 거리   search = 한 번 수색하는 시간(초)   grudge = 마지막으로 확인한 뒤 이만큼(초) 지나야 포기한다
export const SENSES = {
  rabbit: { sight: 46, dark: 17, hold: 75,  fov: .95, notice: 1.0, ear: 1.9,  fine: 0, walk: 1.25, probe: 3.1, seek: 2.6, run: 6.4, spot: 1.0,  lose: 16, lead: 14, search: [22, 32], grudge: 48, roam: 16, reach: 1.3 },
  star:   { sight: 95, dark: 48, hold: 140, fov: 1.2, notice: .8,  ear: .65,  fine: 0, walk: 2.4,  probe: 2.5, seek: 2.1, run: 5.5, spot: 1.35, lose: 24, lead: 20, search: [28, 42], grudge: 80, roam: 22, reach: 1.05 },
  bear:   { sight: 66, dark: 28, hold: 95,  fov: 1.05, notice: .95, ear: 1.45, fine: 0, walk: 1.05, probe: 2.0, seek: 1.7, run: 4.35, spot: 1.7, lose: 28, lead: 12, search: [30, 44], grudge: 75, roam: 9,  reach: 1.7 },
  clown:  { sight: 58, dark: 23, hold: 85,  fov: .95, notice: 1.0, ear: 1.2,  fine: 0, walk: 1.5,  probe: 3.4, seek: 2.9, run: 6.0, spot: 1.25, lose: 15, lead: 18, search: [20, 30], grudge: 50, roam: 14, reach: 1.35 },
  sheep:  { sight: 34, dark: 13, hold: 60,  fov: .55, notice: 1.0, ear: 1.35, fine: 7, walk: .9,   probe: 1.9, seek: 1.25, run: 5.0, spot: 1.4, lose: 18, lead: 8,  search: [28, 40], grudge: 62, roam: 18, reach: 2.1 },
  doll:   { sight: 62, dark: 26, hold: 90,  fov: 1.25, notice: 1.0, ear: .95, fine: 0, walk: 1.2,  probe: 2.7, seek: 2.3, run: 5.8, spot: .75, lose: 20, lead: 12, search: [22, 34], grudge: 55, roam: 12, reach: 1.15 },
};
export const HOLD = { dark: .6, fov: 1.75, still: .8 }; // 쫓는 중: 어두운 곳에서 줄어드는 비율, 시야각이 넓어지는 정도, 가만히 있는 플레이어를 볼 때의 비율
// 발소리가 들리는 거리(m)와 바닥에 따른 배수. index.js의 step이 쓴다
export const NOISE = { quiet: 2.2, walk: 7, run: 24, door: 13, slam: 26, toss: 24 };
export const FLOOR = { step_grass: .55, step_dirt: .75, step_floor: .95, step_tile: 1.1, step_stone: 1, step_wood: 1.3, step_metal: 1.6, step_puddle: 1.75 };
const RAIN = .88, THUNDER = .3; // 바깥의 빗소리와 천둥이 다른 소리를 가리는 정도
const through = { skip: c => c.id === 'play' || c.type === 'cyl' && c.r < .12 };

// 플레이어가 서 있는 곳의 밝기 0~1. 손전등, 가로등과 전등, 번개
export function lightOn(g) {
  const p = g.player.body, t = g.time; if (g.litAt !== undefined && t - g.litAt < .2 && t >= g.litAt) return g.litness; let v = p.y < -4 ? .03 : g.sound.space.building(p) ? .05 : .12;
  for (const s of g.air.sources) { if (abs(s.x - p.x) > 16 || abs(s.z - p.z) > 16 || abs(s.y - p.y) > 11) continue; const d = hypot(s.x - p.x, (s.y - p.y - 1) * .7, s.z - p.z), R = 5 + 8 * Math.sqrt(s.power), k = max(0, 1 - d / R); if (k <= 0) continue; const a = min(1, s.power) * k * k * 1.5; if (a > .06 && !clear(g.world, { x: s.x, y: s.y, z: s.z }, { x: p.x, y: p.y + 1.3, z: p.z }, { skip: c => through.skip(c) || c.type === 'cyl' && c.r < .5, end: .98 })) continue; v += a; }
  if (g.torchOn && !g.hidden) v = max(v, .72 * (g.torchDim ?? 1)); v = max(v, (g.sound.flash ?? 0) * 1.2); g.litAt = t; return g.litness = min(1, v);
}

export class Senses {
  constructor(m) { this.m = m; this.reset(); }
  get s() { return this.m.k; } // 변이하면 달라진다 (mutate.js)
  reset() { this.aware = 0; this.vis = 0; this.why = ''; this.sus = 0; this.last = null; this.heard = null; this.in = 0; this.lamp = 0; }

  // 지금 이 순간 얼마나 보이는지 0~1. 가림, 시야각, 거리, 밝기, 움직임이 모두 곱해진다
  // 보이지 않으면 why에 까닭을 남긴다: 'hidden' 숨음, 'away' 시야각 밖, 'far' 너무 멀거나 어두움, 'blocked' 벽에 가림
  // hot = 이미 쫓는 중. 거리만으로는 놓치지 않고, 정말로 가려졌을 때 놓친다
  look(half = 1, far = 1, hot = false) {
    const m = this.m, g = m.g, b = m.body, p = g.player.body, s = this.s; this.cover = 0; this.lamp = 0; this.why = 'hidden'; if (g.hidden) return 0; const dx = p.x - b.x, dz = p.z - b.z, d = hypot(dx, dz), fov = min(PI, s.fov * half), off = abs(wrap(atan2(dx, dz) - m.head)); this.why = 'away'; if (abs(p.y - b.y) > 14) return 0;
    if (off > fov && d > (hot ? 3 : 1.5)) return 0; const v = hypot(g.player.vx, g.player.vz), L = lightOn(g), e = g.eye, torch = g.torchOn, facing = torch && cos(atan2(-(b.x - e.x), -(b.z - e.z)) - e.yaw) > .93, run = v > 5, near = mix(s.dark, s.sight, min(1, L * 1.15));
    const R = hot ? s.hold * mix(HOLD.dark, 1, min(1, L * 1.6 + (torch ? .4 : 0))) * (v < .4 ? HOLD.still : 1) : max(near, torch ? s.sight * .55 : 0) * far * (facing ? 1.2 : 1) * (run ? 1.3 : v > 2.3 ? 1 : .85); // 달리는 윤곽과 손전등 불빛은 어둠 속에서도 멀리 보인다
    this.why = 'far'; if (d > R) return 0; const from = m.eyeAt?.() ?? { x: b.x, y: b.y + (m.actor?.spec.height ?? 1.9) * .85, z: b.z }; // 목화는 목을 뻗은 자리에서 본다 (hunters.js)
    let n = 0; for (const h of [1.6, 1.05, .45]) if (clear(g.world, from, { x: p.x, y: p.y + h, z: p.z }, through)) n++; this.cover = n / 3; this.why = 'blocked'; if (!n) return 0; this.why = ''; if (facing) this.lamp = 1;
    if (hot) return max(.2, (n / 3) * (1 - (d / R) ** 2)); const move = run ? 1.5 : v > 2.3 ? 1 : v > .4 ? .72 : .5, edge = off < fov * .5 ? 1 : .5; return min(1, (n / 3) * edge * move * (1 - (d / R) ** 1.6) * (d < 5 ? 1.8 : 1));
  }
  // 0.1초마다 본다. aware가 1이 되면 발견. keen = 지금 얼마나 곤두서 있는지
  see(dt, keen = 1, half = 1, far = 1, hot = false) {
    if ((this.in -= dt) > 0) return; const step = .1 - this.in; this.in = .1; const v = this.vis = this.look(half, far, hot); this.sees = v > .03; const m = this.m, p = m.g.player.body;
    if (this.sees) { if (Math.random() < .35 + v) this.aware = min(1.3, this.aware + min(.2, step) * v / this.s.notice * keen); this.glimpse = { x: p.x, y: p.y, z: p.z, t: m.life }; } else this.aware = max(0, this.aware - min(.3, step) * .14);
  }
  // 소리가 닿으면 { x, y, z, loud, ... }. 멀고 막힌 소리일수록 난 곳을 부정확하게 짐작한다
  hear({ r, at, kind = 'thing' }, ear = 1) {
    const m = this.m, g = m.g, b = m.body, d = hypot(at.x - b.x, at.z - b.z, (at.y - b.y) * 1.6); if (d > 90) return null; const s = this.s; let R = (r + (r < 11 ? s.fine : 0)) * s.ear * ear; if (d > R) return null;
    const w = g.sound.weather, inside = g.sound.space.building(at); if (w && w.time - (w.boomAt ?? -99) < 3.2) R *= THUNDER; else if (at.y > -4 && !inside) R *= RAIN; if (d > R) return null; const wall = g.sound.space.block({ x: b.x, y: b.y + 1.6, z: b.z }, { x: at.x, y: at.y + .9, z: at.z }); R *= 1 - wall * .72; if (d > R) return null;
    const loud = 1 - d / R, err = (1 - loud) * d * .2 * (1 + wall), a = Math.random() * PI * 2, e = Math.sqrt(Math.random()) * err; return this.heard = { x: at.x + cos(a) * e, y: at.y, z: at.z + sin(a) * e, loud, d, r, kind, wall, t: m.life };
  }
}
