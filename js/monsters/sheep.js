// 양(목화): 고개를 땅에 늘어뜨리고 있다가 빛을 느끼면 목을 세 길 높이로 든다. 추격할 때는 목이 먼저 오고 몸이 나중에 온다
// a.crane = 목을 따로 부리는 손잡이. 찻잔(play/teacup.js), 첫 추격(play/hunters.js의 Sheep), 괘종시계(play/clock.js)가 정한다
//   { w 세기 0~1, v 머리가 갈 곳(몬스터 기준) 또는 p 머리가 갈 곳(맵 기준), long 목이 늘어나는 최대 배수, fast 머리의 빠르기, aim 플레이어를 보는 정도, yaw, pitch, roll 고개, hoof [높이, 앞] 앞발을 걸칠 곳, sit 앉은 다리, kink 마디마다 꺾이는 정도 }
import { euler, vec, clamp, mix, rnd, drift, ease } from './rig.js';
import { Drag, lay8 } from './drag.js';
const { sin, cos, PI, abs, max, min } = Math, N = 7;
export const NECK = Array.from({ length: N }, (_, i) => 'neck' + i);
export default {
  name: 'sheep', title: '목화', height: 2.6, cloth: 'fabric', tile: 4.5, grain: .6, shineColor: 0xffc65a,
  shine: [[-.098, .8462, 1.3075, .062], [.098, .8462, 1.3075, .062]],
  feet: [{ x: -.24, z: .42, off: 0, hand: 1 }, { x: .24, z: .42, off: .5, hand: 1 }, { x: -.23, z: -.46, off: .3 }, { x: .23, z: -.46, off: .8 }],
  gait: a => a.w.chase > .5 ? { len: 3.3, swing: .54, lift: .44, off: [0, .5, .56, .06], jit: .1, snap: 1.1 } : { len: 1.6, swing: .2, lift: .24, snap: 1.4 },
  body: { lean: .03, bank: .04, wobble: 3.4, stiff: 24, twist: .16, stoop: [.12, .2], tilt: 1.2, stance: .7, fingers: [] },
  blend: { chase: 1.1, leave: .4, grab: 4, watch: .55 },
  init(a) { a.head = null; a.crane = null; a.drag = a.broken ? new Drag(a) : null; },
  // 발견: 목이 마디마디 튕기며 솟고, 머리가 옆으로 꺾인다
  spot(a, g, s, u) { for (let i = 0; i < N; i++) { const k = ease(clamp((u - i * .07) / .14)); g.long('neck' + i, 1 + .32 * s * k); g.rot('neck' + i, 0, 0, s * k * (i % 2 ? -.3 : .3) * clamp(1.4 - u)); } g.rot('head', 0, 0, s * ease(clamp((u - .55) / .12)) * 1.7 + sin(a.t * 41) * .05 * s); g.rot('bell', sin(a.t * 26) * .6 * s, 0, 0); },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 불이 모두 죽고, 높은 곳에 눈 두 개만 켜진다. 눈이 소리 없이 내려오고, 불이 돌아오면 이미 코앞에서 입을 벌리고 있다
  scene: {
    bone: 'head', at: [0, -.04, .16], depth: .27, gap: .15, lead: { kill: .8, pass: 1.35 }, dark: 1, room: 2.2, len: 2.3, out: .9, exits: ['above', 'back'], from: ['front', 'above'], mouth: { y: .69, k: 1.6, w: .13, z: 1.3, fall: .2 }, beats: [[.7, .3], [1.3, .55]],
    // 어둠 속에서는 눈의 높이와 거리를 직접 정한다
    path: (u, S) => { const q = clamp(S.t / (S.lead * .9)); return u < 0 ? { eyes: true, d: mix(2.7, 1.15, q * q), up: mix(1.15, .16, ease(q)), side: mix(.5, 0, ease(q)) } : { up: S.kill ? .03 : 0, d: S.kill ? -.08 * ease(clamp((u - 1.2) / .8)) : 0 }; },
    act(a, g, u, S, M) {
      const t = a.t, k = clamp(u / .06 + 1), open = clamp(u / .05 + 1); g.reach(Array.from({ length: N }, (_, i) => 'neck' + i), g.b.head.at, vec(sin(t * 2) * .05, 1.55, 1.75), vec(.3, .8, -.6), k); for (let i = 0; i < N; i++) { g.rot('neck' + i, 0, 0, sin(t * 19 + i * 1.7) * .16 * k * (S.kill ? 1 : .7)); } g.fk(); g.face('head', euler(-.2 * k + sin(t * 43) * .05 * k, sin(t * 3) * .1, mix(.5, 0, k) + (u > .55 ? ease(clamp((u - .55) / .07)) * -1.3 : 0) + sin(t * 57) * .05 * k)); g.rot('bell', sin(t * 40) * .8 * k, 0, 0); for (const [e, q] of [['L', -1], ['R', 1]]) { g.reach(['arm' + e, 'fore' + e], g.b['hand' + e].at, vec(q * .42, 1.75, .95 + .05 * sin(t * 23)), vec(q, .2, -.6), k); g.face('hand' + e, euler(-1.3, q * -.4, 0), k); }
      const m = open * (.05 + .01 * sin(t * 56)) + (S.kill ? .05 * ease(clamp((u - 1.1) / .5)) : .03 * clamp(u * 3)); M.jaw(m).grin(-.02 * k); M.warp(0, [-.098, .846, 1.3075], [.08, .08, .12], [.45 * k, .5 * k, .2]); M.warp(1, [.098, .846, 1.3075], [.08, .08, .12], [.45 * k, .5 * k, .2]); M.warp(2, [0, .72, 1.45], [.2, .16, .2], [.25 * k, .1, 0]);
      const E = a.body.skin.u.uShine; E.value = S.t < .22 ? 0 : u < 0 ? 1.6 * (S.t % .62 > .56 ? 0 : 1) : .5 * S.flash; // 한 번씩 감았다 뜬다
    },
    cam(c, u, S) { if (S.kill) { c.lift = .9 * max(0, u - .6) ** 2; c.roll = sin(u * 2.4) * .16; } },
  },
  // 목이 무너졌는지. 저장된 4차 변이에서도 그대로 (play/mutate.js의 wear)
  broke(a, v) { a.broken = v; if (v && !a.drag) a.drag = new Drag(a); if (!v) a.drag = null; },
  // 무너진 목 (drag.js): 더는 스스로 받치지 못한다. 바닥에 늘어진 채 끌린다
  fallen(a, g) { lay8(a, g); g.rot('bell', a.spring('bell', -(a.springs.nx?.v ?? 0) * .1 + sin(a.t * 3) * .2, 50, 2.5)); },
  neck(a, g, { t, c, al, l, gr, wk, br }) {
    // 목 끝의 목표: 땅 냄새 맡기 → 높이 들기 → 길게 뻗기 → 어둠 위로 사라지기
    const see = a.aim(vec(0, 2, .5), 1.5), y = see.yaw, sn = sin(t * .45), graze = vec(sn * .5, .42 + .1 * sin(t * 1.9), 1.35 + .1 * sin(t * .8)), high = vec(sin(y) * .75 + drift(t * .6) * .12, 2.85 + drift(t * .5, 3) * .1, .42 + cos(y) * .75), D = clamp(a.s.d - .9, 1.25, 2.35), low = a.s.target ? a.s.target.y - a.R.y + .05 : 1.5, out = vec(sin(y) * D + sin(t * 3.1) * .22, clamp(low, .8, 2.1) + sin(t * 2.3) * .16, .35 + cos(y) * D), gone = vec(sin(t * .7) * .2, 3.6, -.15), G = graze.lerp(high, al).lerp(out, c).lerp(gone, l); if (gr) G.lerp(vec(0, 1.62, .55), gr); if (a.tight > .05) G.x *= 1 - a.tight * .7, G.y = mix(G.y, min(G.y, 1.7), a.tight);
    if (a.s.peer && !gr) G.lerp(vec(sin(y) * 1.5 + drift(t * .9) * .15, clamp(1.35 + drift(t * .5, 3) * .35, .8, 2), .3 + cos(y) * 2.25), a.s.peer * .85 * (1 - c) * (1 - l) * clamp(1 - a.w.walk * .35)); // 몸은 어둠에 남겨 두고 머리만 먼저 내민다
    const K = a.crane, kw = K ? ease(clamp(K.w ?? 1)) * (1 - gr) : 0; if (kw) { const q = K.p ? a.local(K.p) : K.v; G.lerp(vec(q.x, q.y, q.z), kw); }
    a.head ??= G.clone(); { const Y = -a.dyaw * .85, C = cos(Y), Z = sin(Y), hx = a.head.x, hz = a.head.z; a.head.x = hx * C + hz * Z; a.head.z = hz * C - hx * Z - clamp(a.fwd, -8, 8) * a.dt * .55 * (1 - gr); } // 몸이 먼저 가고 머리는 있던 자리에서 늦게 따라온다
    const k = min(1, a.dt * mix(mix(1.7, 5, max(c, gr)), K?.fast ?? 4, kw)); a.hv = a.hv ?? vec(); a.head.lerp(G, k); const wob = vec(sin(t * 1.7) * .05, 0, 0).add(a.head), names = NECK, base = 1 + c * .14 + l * .12, far = kw ? clamp(wob.distanceTo(g.b.neck0.P) / (a.neckL ??= names.reduce((q, n, i) => q + g.b[n].at.distanceTo(i + 1 < N ? g.b['neck' + (i + 1)].at : g.b.head.at), 0)) * 1.04, .72, K.long ?? 1.5) : base; for (const n of names) g.long(n, mix(base, far, kw)); // 목은 필요한 만큼만 늘어난다
    g.reach(names, g.b.head.at, wob, vec(sin(t * .37) * .25, mix(.95, .3, al) + c * .35, mix(.45, mix(-.35, .1, c), al))); for (let i = 1; i < N; i++) g.rot('neck' + i, 0, sin(t * .9 + i) * .05 * (1 - kw), K?.kink ? K.kink * (i % 2 ? 1 : -1) * kw : 0);
    g.fk(); const h = a.aim(g.b.head.P, 1.9), tilt = a.jerk('tilt', c > .5 ? [.4, 1.4] : [3, 9], () => rnd(-.75, .75), 9); const ka = mix(al, K?.aim ?? 1, kw); g.face('head', euler(mix(mix(.55 * (1 - kw), clamp(h.pitch, -.9, 1.1) + .15 * (1 - kw), ka), -.2, l) + (K?.pitch ?? 0) * kw, h.yaw * ka + sn * .3 * (1 - al) * (1 - kw) + (K?.yaw ?? 0) * kw, tilt * mix(.4, 1, al) * (1 - kw * .8) + gr * .5 + (K?.roll ?? 0) * kw)); g.rot('bell', a.spring('bell', -a.springs.nx?.v * .1 || sin(t * 2.3) * .15 * (.3 + wk + c), 50, 2.5), 0, sin(t * 3) * .12 * (wk + c + .2));
  },
  pose(a, g, w) {
    const t = a.t, c = ease(w.chase) * (1 - w.leave), al = ease(max(w.watch, w.chase) * (1 - w.leave)), l = ease(w.leave), gr = ease(w.grab), ph = a.feet.phase * PI * 2, wk = w.walk, br = sin(t * .75);
    g.move('hips', sin(ph) * .035 * wk, -.03 + cos(ph * 2) * .03 * wk - .12 * c - l * .1, 0); g.rot('hips', .06 * c + cos(ph * 2) * .03, sin(ph) * .06 * wk, sin(ph + .5) * .05 * wk); g.rot('chest', -.05 + br * .012 + .08 * c, -sin(ph) * .08 * wk, 0); g.long('hips', 1 + br * .01); if (a.kneel) { const n = a.kneel; g.move('hips', 0, -.62 * n, 0); g.rot('hips', .16 * n, 0, 0); g.rot('chest', .3 * n, 0, 0); } g.rot('tail', sin(t * 2.1) * .1, 0, sin(t * 1.3) * .22 * (1 - l)); g.fk();
    const K = a.crane; if (a.drag && !a.scene) this.fallen(a, g); else this.neck(a, g, { t, c, al, l, gr, wk, br });
    for (const [i, s, q] of [[2, 'L', -1], [3, 'R', 1]]) { const f = a.feet.at(i, a.R, .06); if (K?.sit) f.lerp(vec(q * .25, .34, -.05), K.sit); g.reach(['leg' + s, 'shin' + s, 'foot' + s], vec(q * .23, .06, -.45), f, vec(q * .15, .1, .25)); }
    for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = a.feet.at(i, a.R, .2), u = a.feet.f[i].up; if (K?.hoof) f.lerp(vec(q * .3, K.hoof[0], K.hoof[1]), clamp(K.hw ?? 1)); if (gr) f.lerp(vec(q * .25, 1.35, .8), gr); g.reach(['arm' + s, 'fore' + s], g.b['hand' + s].at, f, vec(q * mix(.5, .9, c), .2, -.75)); g.face('hand' + s, euler(u * 1.6 - gr * 1.1, q * .12, 0)); }
    const S = a.body.skin.u.uShine, blink = sin(t * .43) > .985 || sin(t * 1.9 + 2) > .996 ? 0 : 1; S.value += (max(a.s.light ?? 0, a.s.peer && a.s.d > 3.5 ? .3 * a.s.peer * (1 - c) : 0, a.wreck.r > 3.6 ? .5 : 0) * blink * (l > .7 ? 0 : 1) - S.value) * min(1, a.dt * 12);
  },
};
