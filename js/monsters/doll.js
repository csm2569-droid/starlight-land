// 인형(여럿이): 보고 있으면 멈춰 있고, 보지 않는 사이에 자세와 자리가 바뀐다. 어둠 속에서는 부품마다 제각각 움직인다
import { euler, vec, clamp, mix, rnd, drift, ease } from './rig.js';
const { sin, cos, PI, abs, max, min, floor } = Math, any = a => a[Math.floor(Math.random() * a.length)];
// 굳은 자세들: [엉덩이 높이, 허리 앞뒤, 허리 좌우, 머리 기울기, 도자기 손, 헝겊 손]
const POSES = [
  { y: 0, x: .05, z: .02, tilt: -.2, P: [-.42, .78, .1], X: [.7, 1.0, .1] }, { y: -.05, x: .28, z: -.18, tilt: .55, P: [-.3, 1.95, .35], X: [.5, .55, .5] }, { y: -.3, x: .6, z: .12, tilt: -.8, P: [-.25, .3, .75], X: [.55, .15, .7] }, { y: -.02, x: -.2, z: .25, tilt: 1.1, P: [-.75, 1.45, .3], X: [.95, 1.9, .2] }, { y: -.1, x: .35, z: 0, tilt: 0, P: [-.18, 1.55, .72], X: [.35, 1.5, .85] }, { y: -.42, x: .3, z: .3, tilt: .8, P: [-.55, .12, .4], X: [.8, 1.2, .5] },
];
export default {
  name: 'doll', title: '여럿이', height: 1.85, cloth: 'fabric', tile: 3.4, grain: .55,
  feet: [{ x: -.12, z: 0, off: 0 }, { x: .17, z: -.02, off: .42 }],
  gait: a => (a.w.chase > .5 ? { len: 2.5, swing: .56, lift: .16, off: [0, .4], snap: 1.15, jit: .08 } : { len: 1.0, swing: .4, lift: .1, off: [0, .36], snap: 1.7, jit: .08 }),
  // 집게에서 변한 뒤: 끊기는 정도가 제멋대로 바뀐다. 한동안 매끄럽다가 갑자기 툭툭 끊어진다
  frames: a => a.wreck.volt > .5 && a.mode !== 'grab' ? [0, 9, 0, 16, 6, 0, 22][floor(abs(sin(floor(a.t * 1.4) * 12.9898) * 43758.5) % 7)] : 0,
  blend: { chase: 6, leave: .6, grab: 6, watch: 6 },
  body: { lean: .02, bank: .02, wobble: 6, stiff: 70, twist: .1, stoop: [.1, .2], tilt: .7, stance: 0, live: .5, head: 'headA', fingers: [] },
  init(a) { a.p = POSES[0]; a.cur = null; },
  // 자세를 바꾼다. close면 손을 뻗은 자세
  change(a, close) { let n; do n = any(POSES); while (n === a.p); a.p = close ? POSES[4] : n; a.cur = null; },
  // 발견: 세 머리가 하나씩 이쪽으로 꺾인다
  spot(a, g, s, u) { const k = (d, w = .09) => ease(clamp((u - d) / w)) * s; g.rot('headA', 0, 0, .9 * k(.05)); g.rot('headB', -.4 * k(.22), 0, -1.2 * k(.22)); g.rot('headC', .7 * k(.38), 0, .8 * k(.38)); g.rot('armP', -.8 * k(.1), 0, -.5 * k(.1)); g.rot('armX', -.9 * k(.3), 0, .5 * k(.3)); g.rot('armB', -1.2 * k(.45)); },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 몸이 흩어진다. 세 머리와 팔, 부품이 저마다 다른 쪽에서 화면 안으로 들어와 제각기 다른 박자로 떤다
  scene: {
    bone: 'chest', at: [0, .36, .1], depth: .14, gap: .37, lead: { kill: .1, pass: .2 }, len: 2.25, out: .85, exits: ['past', 'back'], from: ['front', 'side', 'above', 'below'], mouth: { y: 1.612, k: 0, w: .06, z: .08, fall: .13 }, beats: [[.22, .4], [.5, .4], [.8, .35], [1.25, .5]],
    path: (u, S) => ({ d: S.kill ? -.08 * clamp(u) : 0 }),
    act(a, g, u, S, M) {
      const f = floor(a.t * 15), r = (n, q = 1) => ((sin(f * 12.9898 + n * 78.233) * 43758.5453 % 1)) * q, k = ease(clamp((u + .12) / .12)), step = (at, w = .07) => ease(clamp((u - at) / w)), T = g.b.chest.P.clone(), O = g.tip('chest', ...vec(0, .36, .1).add(g.b.chest.at).toArray()), at = (x, y, z) => vec(O.x + x, O.y - .09 + y, O.z + z);
      g.put('headA', at(-.17 * step(.22) + .31 * step(.8) - .12 * step(1.25) + r(1, .014), .04 * step(.22) - .02 * step(.8) + r(2, .014), .06 * (1 - step(1.25))), k); g.put('headB', at(.5 - .33 * step(.22) - .33 * step(.8) - .3 * step(1.25) + r(3, .016), .3 - .26 * step(.22) + .02 * step(.8) + r(4, .016), .04 - .28 * step(1.25)), k); g.put('headC', at(-.05 * step(.8) + r(5, .016), -.6 + .42 * step(.5) - .12 * step(1.25) + r(6, .016), .02 - .3 * step(1.25)), k); g.fk();
      g.face('headA', euler(.05 + r(7, .12), -.2 + .6 * step(.8) - .4 * step(1.25) + r(8, .15), .5 * k - 2.2 * step(.5) + 1.5 * step(1.25)), k); g.face('headB', euler(r(9, .15), .3 * (1 - step(.22)), -.9 + 2.4 * step(.22) - 1.7 * step(.8) + r(10, .2)), k); g.face('headC', euler(r(11, .2), a.t * 9 % 6.28 * (u < .5 ? 1 : 0), 1 - 1.8 * step(.8)), k);
      for (const [n, x, y, z, q] of [['armP', -.62, .12, -.42, 1], ['armX', .62, -.25, -.45, -1], ['armB', .55, .38, -.5, 1], ['armK', -.55, -.38, -.4, -1]]) { g.put(n, at(x * (1 - .25 * step(.5)) + r(x * 9, .03), y + r(y * 7, .03), z), k); g.rot(n, q * sin(a.t * 7) * .5 + r(x * 50 + 3, .3), r(q + 13, .6), q * 2.2 * step(.22) - q * .3 * step(.8)); }
      M.jaw(k * (.03 + abs(r(15, .06)) + .06 * step(1.25))); M.warp(0, [-.078, 1.715, .124], [.06, .06, .1], [.7 * k, .9 * k, 0], [0, .01, .01]); M.warp(1, [.05, 1.72, .12], [.05, .05, .1], [-.5 * k, .4 * k, 0]);
    },
    cam(c, u, S) { if (S.kill) c.roll = -.5 * ease(clamp((u - .8) / 1.2)); },
  },
  pose(a, g, w) {
    const t = a.t, l = w.leave, gr = ease(w.grab), ph = a.feet.phase * PI * 2, wk = w.walk, C = (a.cur ??= structuredClone(a.p)); for (const k of ['y', 'x', 'z', 'tilt']) C[k] += (a.p[k] - C[k]) * (1 - Math.exp(-a.dt * 14)); const tr = a.s.seen ? .25 : 1, R = (n, off, sharp) => { const x = a.feet.phase * n + off, f = floor(x); return (f + ease(clamp((x - f) * sharp))) / n * PI * 2; }, p1 = R(7, 0, 2.2), p2 = R(5, .35, 3.4), p3 = R(9, .6, 1.6), p4 = R(4, .15, 4.2),  fall = (d, s = 2.6) => { const u = max(0, a.since - d); return l > 0 ? min(1, u * u * s) : 0; };
    const f0 = fall(1.5, 1.8); g.move('hips', sin(ph) * .05 * wk, C.y - .03 + (sin(ph) > 0 ? -.07 : 0) * wk - f0 * .82, 0); g.rot('hips', f0 * .4, sin(ph) * .2 * wk, sin(ph) * .16 * wk); g.rot('spine', C.x * .5 + f0 * .7, 0, C.z * .5 + sin(p1 + 1) * .1 * wk); g.rot('chest', C.x * .5 + f0 * .5, sin(p2) * .15 * wk, C.z * .5 + drift(t * 3, 1) * .006 * tr); g.rot('cage', -C.x * .3 + sin(p4) * .1 * wk - f0 * .9, 0, sin(p4 + 2) * .12 * wk); g.fk();
    // 세 머리가 서로 다른 때에 돌아본다
    const see = a.aim(g.b.headA.P, 1.4), fa = fall(.15), fb = fall(.7), fp = fall(.45); g.face('headA', euler(clamp(see.pitch, -.5, .6) + gr * .15, a.spring('ha', see.yaw, a.s.seen && a.mode !== 'chase' ? .9 : 40, a.s.seen && a.mode !== 'chase' ? 2.2 : 11), C.tilt * (gr ? .5 : 1) + drift(t * 5, 2) * .01 * tr)); if (fa) { g.move('headA', 0, 0, 0); drop(a, g, 'headA', fa, .12, -.35, 2.6); }
    const s2 = a.aim(g.b.headB.P, 1.1), y2 = a.jerk('hb', [1.2, 4.5], () => rnd(-.5, .5), a.s.seen ? 2 : 20); g.rot('headB', drift(t * 2, 6) * .03 * tr, s2.yaw * .7 + y2 * .4 * tr, y2 * .5 * tr); if (fb) drop(a, g, 'headB', fb, .13, .5, -3.1); g.rot('headC', 0, a.t * (wk ? 1.3 : .12 * tr), sin(t * 1.7) * .16);
    const Lg = [[0, ['legL', 'shinL'], 'footL', -1, .1], [1, ['legR', 'shinR'], 'footR', 1, .13]]; for (const [i, n, f, q, h] of Lg) { const T = a.feet.at(i, a.R, h), hang = a.wreck.volt; if (hang > .01) T.lerp(vec(q * .1 + .05 * sin(t * 2.3 + i * 2), .22 + .06 * sin(t * 3.1 + i * 3) + .1 * i, -.18 - .4 * w.chase + .06 * sin(t * 1.9 + i)), ease(clamp(hang * 1.5 - .5))); /* 들린 몸에 매달려 끌린다 */ g.reach(n, g.b[f].at, T, vec(q * (.1 + f0 * 1.2), .1, i ? .35 : 1)); g.face(f, euler(i ? .35 * wk : -a.feet.f[i].up * 2, q * .15, 0)); }
    const P = vec(...C.P).lerp(vec(-.33, 1.42, .74), gr), X = vec(...C.X).lerp(vec(.3, 1.7, .7), gr); P.y += a.jerk('hp', [2.5, 7], () => rnd(-.14, .2), 7) * (1 - wk) * (1 - gr); P.z += sin(p2) * .24 * wk; X.z += sin(p4 + 2) * .38 * wk; X.y += cos(p1 + 2) * .2 * wk; g.reach(['armP', 'foreP'], g.b.handP.at, P, vec(-1, -.1, -.5)); g.rot('handP', -.2 - gr * 1.1 - C.x, 0, drift(t * 4, 3) * .03 * tr); if (fp) drop(a, g, 'armP', fp, .06, -.6, 1.5); g.reach(['armX', 'foreX'], g.b.handX.at, X, vec(.7, 1, -.6)); g.rot('handX', -.3 - gr, 0, drift(t * 2.2, 8) * .15 * tr);
    g.rot('armB', -.3 * C.x + sin(p3) * .45 * wk, 0, sin(t * 1.1) * .05 * tr); g.rot('armK', sin(t * 9) * (sin(t * .8) > .7 ? .3 : .02) * tr - .3 * wk, 0, 0); g.rot('foreK', drift(t * 6, 5) * .25 * tr, 0, 0);
    if (l && !a.d1 && a.since > .55) { a.d1 = 1; a.on('drop', { n: 'headA' }); } if (l && !a.d2 && a.since > 1.2) { a.d2 = 1; a.on('drop', { n: 'headB' }); } if (l && !a.d3 && a.since > 2) { a.d3 = 1; a.on('drop', { n: 'all' }); } if (!l) a.d1 = a.d2 = a.d3 = 0;
  },
};
// 부품이 떨어져 바닥에 구른다
function drop(a, g, n, u, r, x, roll) { const b = g.b[n], p = g.b[b.parent], w = b.P.clone(), to = vec(b.P.x + x, r, b.P.z + .35 + abs(x) * .3); w.x += (to.x - w.x) * u; w.z += (to.z - w.z) * u; w.y = max(r, w.y + (to.y - w.y) * u); const inv = p.Q.clone().invert(); b.add.copy(w.sub(p.P).applyQuaternion(inv)).sub(b.o.clone().multiplyScalar(p.k)); b.q.premultiply(euler(u * roll, 0, u * roll * .6)); }
