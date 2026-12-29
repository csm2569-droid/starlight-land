// 래빗: 멀리서는 인형탈 배우처럼 뒤뚱거린다. 쫓을 때는 몸을 접고 팔꿈치 두 개짜리 팔을 앞다리로 쓴다
import { euler, vec, clamp, mix, rnd, drift, ease } from './rig.js';
const { sin, cos, PI, abs, max, min } = Math;
export default {
  name: 'rabbit', title: '래빗', height: 2.3, neck: 1.72, clean: 0xf0d9cf, cloth: 'fur', tile: 5.5, grain: .55,
  // 변이한 뒤의 몸 (tools/monsters/rabbit_w.h). 입 선, 튀어나온 눈의 자리와 어둠 속에서의 희미한 빛
  worn: { id: 'rabbit_w', mouth: { y: 1.8, k: 1.1, w: .32, z: .1, fall: .36 }, eyes: [[-.17, 2.185, .325, .13], [0, -9, 0, 0]], shine: .12, glow: 0xffd9a0 },
  feet: [{ x: -.2, z: .02, off: 0 }, { x: .2, z: .02, off: .5 }, { x: -.4, z: 1.0, off: .42, hand: 1 }, { x: .4, z: 1.0, off: .58, hand: 1 }],
  gait: a => a.w.chase > .5 ? { len: 3.3, swing: .6, lift: .34, off: [0, .09, .46, .6], jit: .08, snap: 1.05, dz: [-.62, -.62, -.05, -.05] } : { len: 1.05, swing: .4, lift: .09, off: [0, .5, 0, .5], snap: 1.8 },
  blend: { chase: 2.6, leave: .42, grab: 5, watch: 1.2 },
  body: { lean: .03, bank: .03, wobble: 3.6, stiff: 34, twist: .2, stoop: [.42, .75], tilt: 1.35, neck: 'neck', lag: .14 },
  // 발견: 귀가 곧추서고, 머리가 거꾸로 돌아간 채 떨린다
  spot(a, g, s, u) { const q = ease(clamp((u - .12) / .16)), j = sin(a.t * 47) * .05 * s; g.rot('chest', -.38 * s, 0, j); g.rot('neck', -.2 * s, 0, 0); g.rot('head', 0, 0, s * (q * 2.75 + j * 2)); for (const e of ['L', 'R']) { g.rot('earA' + e, -.35 * s, 0, j * 3); g.rot('earB' + e, -.25 * s); } },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 웃는 얼굴이 화면을 채운 채 표정만 그대로 거꾸로 돌아간다. 턱이 빠지고, 벌어진 입속으로 들어간다
  scene: {
    bone: 'head', at: [0, .13, .05], depth: .34, gap: .4, lead: { kill: .1, pass: .15 }, len: 2.15, out: .8, exits: ['past', 'back'], from: ['front', 'side', 'below', 'above'], mouth: { y: 1.905, k: 1.35, w: .3, z: .12, fall: .46 }, beats: [[.62, .35], [1.12, .6]],
    path: (u, S) => S.kill ? { d: (S.far ?? 0) - (u > 1.15 ? (.16 + (S.far ?? 0) * .7) * ease(clamp((u - 1.15) / .8)) : 0), up: u > 1.1 ? .1 * ease(clamp((u - 1.1) / .5)) : 0 } : { d: S.far ?? 0, up: -.03 },
    act(a, g, u, S, M) {
      const t = a.t, k = clamp(u / .07 + 1), flip = S.kill ? ease(clamp((u - .52) / .1)) * .9 + ease(clamp((u - .8) / .08)) * .9 + ease(clamp((u - 1.05) / .09)) * (PI - 1.8) : ease(clamp((u - .34) / .09)) * 1.1, sh = sin(t * 71) * .035 * k, jaw = S.kill ? ease(clamp((u - 1.1) / .22)) * .17 + .04 * k : .04 * k + ease(clamp((u - .3) / .12)) * .1;
      g.face('head', euler(.1 - .3 * clamp(-u * 5) + sin(t * 53) * .03, sin(t * 7) * .06, (S.kill ? 0 : .22) + flip * (S.kill ? 1 : -1) + sh)); g.rot('eyeL', .14 * sin(t * 13) * k, -.22 * k + sin(t * 31) * .06); g.rot('eyeR', -.14 * k * sin(t * 9 + 2), .24 * k); for (const [e, q] of [['L', -1], ['R', 1]]) { g.rot('earA' + e, .5 * k + sin(t * 47 + q) * .12, 0, q * -.35 * k); g.rot('earB' + e, .75 * k, 0, sin(t * 39 + q) * .2); g.rot('earC' + e, .6 * k, 0, q * .3); }
      // 망가진 얼굴은 눈과 입이 서로 멀고 튀어나와 있어, 한눈에 들어오도록 조금 물러서고 두 손은 얼굴을 가리지 않게 벌린다
      const o = S.far = .36 * clamp((a.wreck.bare?.[0] ?? 0) * 1.5); if (o) { g.rot('armL', 0, 0, 1.3 * o); g.rot('armR', 0, 0, -2.8 * o); }
      const grow = k * (.35 + .12 * sin(t * 37)); M.warp(0, [-.145, 2.175, .245], [.24, .24, .3], [grow, grow, grow], [0, 0, 0]); M.warp(1, [.15, 2.155, .235], [.24, .24, .3], [.12 * k, .12 * k, .12 * k], [0, 0, 0]); M.warp(2, [0, 1.9, .3], [.36, .16, .3], [.26 * k, .1, .1], [0, 0, .06 * k]); M.jaw(jaw).grin((.11 + .02 * sin(t * 29)) * k);
    },
    cam(c, u, S) { c.roll = S.kill ? .28 * ease(clamp(u / 1.1)) : 0; },
  },
  pose(a, g, w) {
    const t = a.t, c = ease(w.chase) * (1 - w.leave), l = ease(w.leave), gr = ease(w.grab), k = a.tight, F = i => a.feet.at(i, a.R), ph = a.feet.phase * PI * 2, walk = w.walk * (1 - c), br = sin(t * 1.35 + sin(t * .4)) * .5 + .5;
    // 걸을 때는 좌우로 뒤뚱, 쫓을 때는 등을 활처럼 굽혔다 편다
    const roll = sin(ph) * .13 * walk + drift(t * .6, 2) * .035 * (1 - c), gal = sin(ph + .6), drop = mix(0, .13, c) + l * .74 + gr * .12;
    g.move('hips', roll * .5, -drop - .02 + abs(cos(ph)) * .045 * walk - max(0, sin(ph)) * .055 * walk + gal * .09 * c, -.42 * c + l * -.12); g.rot('hips', .5 * c + gal * .16 * c - l * .25, 0, roll); g.rot('spine', .5 * c - gal * .2 * c + l * .75 + br * .02 + gr * .15, drift(t * .5) * .05, -roll * .6); g.rot('chest', .42 * c - gal * .16 * c + l * .7 + br * .025 + gr * .25, sin(ph) * .1 * walk, -roll * .5); g.rot('neck', -.5 * c + l * .4 + gr * .3); g.fk();
    // 머리: 천천히 따라 보다가 갑자기 기울인다
    const H = g.b.head.P, see = a.aim(H, mix(.95, 1.3, c)), tilt = a.jerk('tilt', c > .5 ? [.25, 1.1] : [2.8, 8], () => (Math.random() < .5 ? 1 : -1) * (Math.random() < .3 ? rnd(.5, .95) : rnd(.05, .3))), turn = a.spring('turn', see.yaw * (a.s.target ? 1 : 0) + drift(t * .35, 4) * .18 * (1 - w.watch), 22, 7), nod = a.spring('nod', see.pitch, 26, 8);
    g.face('head', euler(mix(nod + .06, 1.15, l) + gr * .1, turn * (1 - l), tilt * (1 - l * .5) + l * .45 + roll * -.8 + gr * .35)); 
    // 눈동자만 아주 조금 늦게 움직인다
    const ex = a.spring('ex', clamp(see.raw - turn, -.5, .5) + drift(t * .9, 7) * .03, 60, 12), ey = clamp(see.pitch - nod, -.3, .3) + .05; if (!l) { g.rot('eyeL', ey, ex * .9); g.rot('eyeR', ey * .7 + .04, ex * 1.1 - .06); } else { g.rot('eyeL', 1.1 * l, 0); g.rot('eyeR', .9 * l, .5 * l); }
    // 귀: 머리보다 늦게 휘청인다
    const whip = a.spring('whip', -a.speed * .07 - c * .5 - k * .5 + gal * .3 * c, 30, 3.2), sw = a.spring('sw', -tilt * .8 - turn * .5 - roll * 2, 24, 2.6); g.fk(); for (const [s, q, m] of [['L', -1, 1], ['R', 1, .7]]) { g.rot('earA' + s, whip * m + l * .5 + .03 * drift(t, q), 0, sw * .28 * m + k * q * .3 - l * q * .7); g.rot('earB' + s, whip * .55 * m + l * .4, 0, sw * .3 + l * -q * .4); g.rot('earC' + s, whip * .5 + .05 * drift(t * 1.4, q + 3), 0, sw * .35); g.rot('earD' + s, whip * .5 + sin(t * 2.3 + q) * .05, 0, sw * .3); }
    // 다리
    for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = F(i), h = f.clone(), back = q < 0 ? ease(clamp(a.wreck.of('leg') - 2.6)) : 0; h.y += .15; h.x += q * l * .18; h.z += l * .5; g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, h, vec(q * (.12 + l * .9 + c * .75), .1 + c * .5, mix(1, .45, c) * (1 - 2 * back)), 1); g.face('foot' + s, euler(-clamp(a.feet.f[i].up * 2.2, 0, .8) * (c > .5 ? -1 : 1) - l * .9, q * (.05 + l * .5), 0)); }
    // 팔: 늘어뜨림 → 손 흔들기 → 앞다리 → 벽 짚기
    const wave = clamp(w.watch * (sin(t * .23) > -.35 ? 1 : 0) - c); a.wv = (a.wv ?? 0) + (wave - (a.wv ?? 0)) * min(1, a.dt * 1.4);
    for (const [i, s, q] of [[2, 'L', -1], [3, 'R', 1]]) {
      const side = q > 0 ? 1 : 0, S = g.b['arm' + s].P, drag = a.spring('dz' + s, clamp(-a.fwd * .13 - a.a.f * .035, -.5, .5), side ? 15 : 9, side ? 2.3 : 1.7), rest = vec(q * .37 - roll * .9 + a.spring('dx' + s, clamp(-a.turn * .16, -.4, .4), 13, 2), S.y - 1.2 + br * .01 + abs(drag) * .12 - (side ? .05 : 0), S.z + .08 + sin(ph + side * PI - .7) * (side ? .1 : .2) * walk + drag), hand = F(i); hand.y += .1; const wall = vec(q * .52, 1.0 + sin(ph + side * PI) * .35, .55 + cos(ph + side * PI) * .4); hand.lerp(wall, k * c * .85); const up = vec(.62 + sin(t * 5.2) * .1 * sin(t * .8), 2.12, .3), T = rest.lerp(hand, c); if (side) T.lerp(up, ease(a.wv) * (1 - gr) * (1 - l)); T.lerp(vec(q * .55, .1, .45), l); T.lerp(vec(q * .22, 1.72, .72), gr);
      g.reach(['arm' + s, 'fore' + s, 'wrist' + s], g.b['hand' + s].at, T, vec(q * mix(.45, 1, c), mix(0, .9, c), mix(-.6, -.35, c)), 1); const flat = euler(-1.45, q * -.25, 0), fall = euler(.05 + drift(t * .8, q) * .12, 0, q * .06), hi = euler(0, 0, PI + sin(t * 5.2) * .35 * sin(t * .8)), hold = euler(-1.7, 0, q * .5); const Z = fall.slerp(flat, max(c, l)); if (side) Z.slerp(hi, ease(a.wv) * (1 - l) * (1 - gr)); Z.slerp(hold, gr); g.face('hand' + s, Z); g.rot('fing' + s, mix(.12 + .1 * drift(t * 1.1, q * 3), -.35, gr) + c * .2, 0, 0);
    }
  },
};
