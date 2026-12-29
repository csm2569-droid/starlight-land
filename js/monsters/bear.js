// 곰(뭉치): 앉은 진열 인형이 일어나면 산만 한 몸이 네 발로 땅을 울린다. 작은 얼굴은 몸이 아무리 흔들려도 가만히 있다
import { brood } from './brood.js';
import { euler, vec, clamp, mix, rnd, drift, ease } from './rig.js';
const { sin, cos, PI, abs, max, min } = Math;
export default {
  name: 'bear', title: '뭉치', height: 1.7, thick: .62, cloth: 'fur', tile: 3.6, grain: .6,
  // 변이한 몸 (tools/monsters/bear_w.h). seed = 변이가 시작되는 자리: 배의 손
  worn: { id: 'bear_w', mouth: { y: 1.34, k: .55, w: .32, z: .8, fall: .3 }, eyes: [[.19, 1.83, .985, .16], [-.12, 2.0, .955, .06]], shine: .16, dark: true, glow: 0xffb45a, seed: [.05, .72, .82, 1.2] },
  feet: [{ x: -.76, z: .62, off: 0, hand: 1 }, { x: .76, z: .62, off: .5, hand: 1 }, { x: -.52, z: -.42, off: .28 }, { x: .52, z: -.42, off: .78 }],
  gait: a => a.w.chase > .5 ? { len: 3.1, swing: .52, lift: .36, off: [0, .06, .5, .56], jit: .06, snap: 1.1 } : { len: 1.9, swing: .24, lift: .17, off: [0, .5, .25, .75] },
  body: { lean: .05, bank: .05, wobble: 2.6, stiff: 15, twist: .14, stoop: [.1, .3], tilt: 0, stance: .45, jab: 1.3, head: 'face', live: .8, fingers: [] },
  blend: { chase: 2, leave: .34, grab: 3.5, watch: .8 },
  init(a) { a.sit = 1; },
  // 발견: 앞발을 든 채 상체를 일으키고, 작은 얼굴이 앞으로 밀려 나온다
  spot(a, g, s, u) { const up = ease(clamp(u / .7)), sh = sin(a.t * 31) * .04 * clamp((u - .6) * 3) * s; g.rot('spine', -.55 * s * up, 0, sh); g.rot('chest', -.42 * s * up, sh * 2, 0); g.rot('head', .5 * s * up, 0, sh * 3); g.move('face', 0, 0, .2 * s * up); g.rot('face', 0, 0, s * sin(a.t * 19) * .35); },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 몸이 먼저 시야를 막는다. 그 사이로 작은 얼굴이 길게 밀려 나오고, 배의 솔기가 벌어진다
  scene: {
    bone: 'face', at: [0, 0, 0], depth: .1, gap: .2, lead: { kill: .15, pass: .3 }, len: 2.4, out: 1.15, exits: ['back'], from: ['front'], room: 2.2, beats: [[.34, .8], [1.4, .45]],
    // 처음에는 얼굴이 머리 위에 있고 배가 앞을 막는다. 두 번째 쿵에 얼굴이 내려온다
    path: (u, S) => { const q = ease(clamp((u - .3) / .09)), z = S.kill ? ease(clamp((u - 1.25) / .5)) : 0, far = S.far ?? 0; return { d: mix(.72, 0, q) * (1 - .9 * far) + .16 * z + far, up: mix(.52 * (1 - .8 * far), 0, q) + .34 * z * (1 - far) }; },
    act(a, g, u, S, M) {
      const o = a.wreck.sprout ?? 0, t = a.t, up = ease(clamp((u + .28) / .24)) * (1 - .55 * o), k = clamp(u / .08 + 1), ext = ease(clamp((u - .34) / .18)), low = sin(t * 27) * .025 * k; g.rot('spine', -.5 * up, 0, low); g.rot('chest', -.36 * up + .3 * ext, low * 2, 0); g.fk(); g.rot('head', .5 * up, 0, low * 2); g.move('face', 0, -.02 * ext, .15 * ext + .01 * sin(t * 40)); g.fk(); g.face('face', euler(.05 + sin(t * 17) * .14 * k, sin(t * 5.3) * .3 * ext, (S.kill ? ease(clamp((u - .8) / .12)) * 1.9 : 0) + sin(t * 23) * .16 * k));
      for (const [e, q] of [['L', -1], ['R', 1]]) { g.reach(['arm' + e, 'fore' + e], g.b['hand' + e].at, vec(q * mix(.95, mix(.5, 1.25, o), ext), mix(1.65, .75, o) + low * 3, mix(1.75, .95, o)), vec(q, .3, -.3), up); g.face('hand' + e, euler(-1.4, q * -.5, q * .3), up); } S.far = .95 * o; if (o > .5) { const h = g.b.head.at; S.bone = 'head'; S.at = [.04 - h.x, 1.66 - h.y, 1.0 - h.z]; } a.wreck.snatch = o ? { k, u, kill: S.kill } : null; g.rot('little', (2.5 * k + sin(t * 21) * .18) * (1 - o), 0, sin(t * 16) * .35 * (1 - o)); // 변이한 뒤에는 배에서 자란 손이 얼굴을 덮쳐 온다 (brood.js)
      const m = .25 * k + ext * (.5 + .2 * sin(t * 33)); M.warp(0, [-.03, 1.55, 1.1], [.1, .07, .2], [.3 * m, .9 * m, 0], [0, -.02 * m, .02]); M.warp(1, [-.03, 1.64, 1.08], [.14, .06, .2], [.25 * ext, .4 * ext, 0]); M.warp(2, [0, 1.02, .7], [.2, .5, .7], [(S.kill ? 1.2 * ease(clamp((u - 1.05) / .6)) : 1.2 * ext), .1, .1]); if (o) brood(a, g);
    },
    cam(c, u, S) { if (S.kill) { c.down = .15 * ease(clamp((u - 1.2) / .7)); c.roll = .12 * sin(u * 7) * clamp(u); } },
  },
  pose(a, g, w) {
    const t = a.t, c = ease(w.chase), gr = ease(w.grab), ph = a.feet.phase * PI * 2, up = max(w.watch, w.chase, w.walk, w.grab); a.sit += clamp((w.leave > .02 ? 1 : 1 - up) - a.sit, -a.dt * .75, a.dt * .4); const S = ease(a.sit) * (1 - .8 * (a.wreck.sprout ?? 0)), br = sin(t * .8) * (1 + .3 * sin(t * .31)), pound = sin(ph + .4) * (1 + .6 * a.s.charge), walk = w.walk * (1 - c);
    // 앉은 자세: 엉덩이를 붙이고 상체를 세운다
    g.move('hips', sin(ph) * .12 * walk, -.56 * S + pound * .13 * c - .05 * c, .1 * S); g.rot('hips', -.62 * S + pound * .17 * c, sin(ph) * .09 * walk, sin(ph) * .13 * walk); g.rot('spine', -.12 * S - pound * .14 * c + br * .012, 0, a.spring('belly', -sin(ph) * .13 * walk - a.turn * .1, 13, 2.2) + drift(t * .4) * .02); g.rot('chest', -.1 * S - pound * .1 * c + br * .02 - gr * .5, drift(t * .33, 1) * .05 * (1 - S), 0); g.long('spine', 1 + br * .025); g.fk();
    // 큰 머리는 느리게 숙이고, 작은 얼굴은 따로 플레이어를 찾아 돌아간다
    const see = a.aim(g.b.head.P, .5), leave = w.leave; g.rot('head', .12 + S * .55 + leave * .5 - gr * .25 + pound * -.12 * c + a.spring('nod', see.pitch * .4, 10, 6), a.spring('yaw', see.yaw * (1 - S * .6), 8, 6), drift(t * .37, 5) * .05); g.fk(); const f2 = a.aim(g.b.face.P, .75), j = a.jerk('face', c > .5 ? [.3, 1.2] : [3, 9], () => rnd(-1, 1), 22); g.face('face', euler(clamp(f2.pitch, -.4, .5) * (1 - leave), f2.yaw * (1 - leave), j * mix(.35, 1.3, c) + a.spring('fr', 0, 20, 5)));
    g.move('face', 0, 0, .012 * sin(t * 1.7)); { const k = 1 - (a.wreck.sprout ?? 0); g.rot('little', (drift(t * 1.3, 9) * .35 - .2 * up) * k, 0, drift(t * 1.7, 4) * .5 * k); if (sin(t * .9) > .8) g.rot('little', sin(t * 13) * .3 * k, 0, 0); }
    for (const [i, s, q] of [[2, 'L', -1], [3, 'R', 1]]) { const f = a.feet.at(i, a.R, .19), sit = vec(q * .6, .3, .42); f.lerp(sit, S); g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * .7, .4, .7).multiplyScalar(a.puppet ? 3.4 : 1)); g.face('foot' + s, euler(-1.15 * S, q * mix(.1, .4, S), 0)); }
    for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = a.feet.at(i, a.R, .27), rest = vec(q * .8, .52, .6), T = f.lerp(rest, S).lerp(vec(q * .42, 1.55, 1.15), gr); if (a.tight > .05) T.x *= mix(1, .72, a.tight); g.reach(['arm' + s, 'fore' + s], g.b['hand' + s].at, T, vec(q * mix(1, .4, a.tight), 0, -.5)); g.face('hand' + s, euler(-a.feet.f[i].up * 1.3 + S * .5 - gr * 1.2, q * -.1, 0)); }
  },
};
