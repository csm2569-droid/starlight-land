// 광대(빙글이): 태엽이 도는 동안 춤추고, 멎으면 굳는다. 쫓을 때는 등을 돌리고 허리를 뒤로 꺾어 네 발로 기어 온다
import { euler, vec, clamp, mix, rnd, drift, ease } from './rig.js';
const { sin, cos, PI, abs, max, min, floor } = Math;
const FLIP = [0, .17, .26, .52, .6, .93, 1.02, 1.12, 1.5]; // 표정이 바뀌는 순간(초)
// 입꼬리, 벌어짐, 왼눈, 오른눈, 이마 늘어남
const FACES = [[.07, .06, .5, .5, .2], [-.07, .01, -.4, .9, .7], [.09, .09, .9, -.4, 0], [-.05, .13, .8, .8, 1], [.1, 0, -.5, -.5, -.3], [-.09, .05, 1.1, .2, .5], [.08, .12, .2, 1.1, .2], [0, .16, -.3, -.3, 1.2], [.09, .1, .8, .8, .5]];
// ── 사건의 몸짓 (play/launch.js, rail.js) ── a.stunt = { 이름: 0~1 }. 서 있는 자세 위에 겹친다
//   duck 대포 속에서 몸을 모음, wave 두 손을 흔듦, fly 바람을 가르며 날아감(tuck 공중제비로 웅크림), land 내려앉은 충격, stick 풀에 붙은 발을 떼려고 버둥거림, panic 다가오는 열차에서 벗어나려는 몸부림, guard 들이받히기 직전 두 팔로 얼굴을 가림(tx, tz = 열차 쪽)
//   hurl 들이받혀 날아감(lag = 몸통보다 늦게 따라오는 쪽, play/wreckage.js), heap 무너져 내려앉음, fold = 앞으로 접힌 허리 [아래, 위, 어깨], drop 엉덩이가 내려앉은 정도, limp 늘어진 팔과 머리, dead 바닥을 향한 얼굴
// 엉덩이와 허리는 발과 손을 맞추기 전에
function lead(a, g, S, t) {
  const { fly = 0, tuck = 0, land = 0, stick = 0, climb = 0 } = S; if (fly) { g.rot('spineA', -.22 * fly * (1 - tuck) + .6 * tuck, 0, .05 * sin(t * 7) * fly); g.rot('spineB', -.18 * fly * (1 - tuck) + .5 * tuck, .08 * sin(t * 5) * fly, 0); g.rot('chest', -.12 * fly * (1 - tuck) + .4 * tuck, 0, .05 * sin(t * 9) * fly); } if (climb) { g.rot('spineA', .2 * climb, 0, .12 * sin(t * 7) * climb); g.rot('chest', .15 * climb, .15 * sin(t * 7) * climb, 0); }
  if (land) { g.move('hips', 0, -.46 * land, .04 * land); g.rot('hips', .3 * land, 0, 0); g.rot('spineA', .35 * land); g.rot('spineB', .3 * land); g.rot('chest', .2 * land); }
  if (stick) { const c = sin(t * 2.6), d = sin(t * 1.7 + 1), y = max(0, sin(t * 1.3)) ** 3; g.move('hips', .09 * c * stick, (-.07 - .05 * abs(c)) * stick, .05 * d * stick); g.rot('hips', .1 * stick * d, .16 * d * stick, -.12 * c * stick); g.rot('spineA', .22 * y * stick, .3 * d * stick, .12 * c * stick); g.rot('spineB', .2 * y * stick, .25 * d * stick, .1 * c * stick); g.rot('chest', -.12 * y * stick, .22 * sin(t * 2.1 + 2) * stick, 0); }
  const { panic = 0, guard = 0, tx = 0, tz = 1, hurl = 0, lag, drop = 0, fold } = S, away = (n, k) => g.rot(n, -tz * k, 0, tx * k); // 열차 반대쪽으로 기운다
  if (panic) { const j = sin(t * 9.3) * sin(t * 2.1), y = max(0, sin(t * 4.4)) ** 2, w = panic; g.move('hips', (-tx * (.1 + .1 * y) + .05 * j) * w, (-.1 - .1 * y) * w, (-tz * (.1 + .1 * y)) * w); g.rot('hips', 0, .22 * j * w, 0); away('hips', .16 * w * (.5 + y)); away('spineA', .24 * w * (.4 + y)); away('spineB', .16 * w * y); g.rot('chest', .16 * y * w, (clamp(Math.atan2(tx, tz), -1.1, 1.1) * .45 * (1 - y) + .2 * j) * w, .1 * j * w); }
  if (guard) { g.move('hips', -tx * .1 * guard, -.2 * guard, -tz * .1 * guard); away('spineA', .3 * guard); away('chest', .22 * guard); g.rot('chest', .1 * guard, clamp(Math.atan2(tx, tz), -1.1, 1.1) * .5 * guard, .03 * sin(t * 37) * guard); }
  if (hurl && lag) { for (const [n, k] of [['hips', .2], ['spineA', .75], ['spineB', .8], ['chest', .6]]) g.rot(n, (lag.z * k + .22) * hurl, .12 * sin(t * 6 + k * 9) * hurl, -lag.x * k * hurl); }
  if (drop) g.move('hips', .05 * drop, -.64 * drop, -.12 * drop); if (fold) { const [a, b, c] = fold; g.rot('hips', .34 * a, .1 * a, -.16 * a); g.rot('spineA', .86 * a, .22 * a, .2 * a); g.rot('spineB', .82 * b, -.3 * b, -.26 * b); g.rot('chest', .62 * c, .34 * c, .3 * c); }
}
// 팔, 다리, 머리는 자세가 다 정해진 뒤에
function stunt(a, g, S, t) {
  const { duck = 0, wave = 0, fly = 0, tuck = 0, land = 0, stick = 0, climb = 0 } = S, sides = [['L', -1], ['R', 1]]; g.fk();
  for (const [s, q] of sides) {
    const A = ['arm' + s, 'fore' + s], H = g.b['hand' + s].at, L = ['leg' + s, 'shin' + s], F = g.b['foot' + s].at;
    if (duck) { g.reach(A, H, vec(q * .16, .98, .16), vec(q, -.6, 0), duck); g.reach(L, F, vec(q * .1, .1, 0), vec(q * .2, 0, 1), duck); }
    if (wave) { const z = sin(t * 8 + q); g.reach(A, H, vec(q * (.42 + .1 * z), 1.98, .12), vec(q, 0, -.3), wave * (q > 0 ? 1 : .85)); g.rot('hand' + s, 0, 0, .5 * z * wave); }
    if (climb) g.reach(A, H, vec(q * .3, 1.1 + .1 * sin(t * 7 + q), .5), vec(q, -.5, 0), climb);
    if (fly) { const f = sin(t * 27 + q * 2) * .5 + sin(t * 17 + q) * .5; g.reach(L, F, vec(q * mix(.12 + .03 * sin(t * 11 + q), .15, tuck), mix(.1, .72, tuck), mix(-.2 + .1 * sin(t * 13 + q * 1.6), .34, tuck)), vec(q * .3, 0, 1), fly); g.reach(A, H, vec(q * mix(.62 + .05 * f, .22, tuck), mix(1.34 + .12 * f, .86, tuck), mix(-.22 + .08 * f, .42, tuck)), vec(q, -.2, -.5), fly); g.rot('hand' + s, .4 * f * fly, 0, .5 * f * fly); g.rot('fing' + s, (.3 + .5 * f) * fly); g.rot('foot' + s, .7 * fly * (1 - tuck) + .2 * f * fly); } // 소매와 손끝, 신발이 바람에 떨린다
    if (land) { g.reach(A, H, vec(q * .62, .5 + .1 * (q > 0 ? 1 : 0), .3), vec(q, .4, -.5), land); }
    if (stick) { const c = t * 1.15 + (q > 0 ? PI : 0), up = max(0, sin(c)) ** 2, r = .5 + .5 * sin(t * .7 + q * 2); g.reach(L, F, vec(q * .15, .09 + .1 * up, .02 - .05 * up), vec(q * .5, 0, 1), stick); g.rot('foot' + s, .5 * up * stick, 0, 0); g.reach(A, H, up > .25 && r < .6 ? vec(q * .16, .62 + .1 * up, .24) : vec(q * (.52 + .12 * sin(t * 3.7 + q)), 1.25 + .28 * sin(t * 2.9 + q * 2), .2 + .2 * sin(t * 3.1)), vec(q, -.3, -.4), stick * .85); g.rot('fing' + s, -.5 * abs(sin(t * 5 + q)) * stick); }
  }
  if (fly) { g.rot('neck', -.2 * fly * (1 - tuck) + .4 * tuck); g.rot('head', (-.5 * (1 - tuck) + .5 * tuck) * fly, 0, .08 * sin(t * 19) * fly); g.rot('hat', -.35 * fly + .2 * sin(t * 31) * fly, 0, .25 * sin(t * 23) * fly); } if (land) g.rot('head', .45 * land); if (duck) g.rot('head', .1 * duck, 0, .1 * sin(t * 6) * duck);
}
// 던져지고, 무너지고, 다시 일어서는 동안의 팔다리
function broken(a, g, S, t) {
  const { panic = 0, guard = 0, tx = 0, tz = 1, hurl = 0, lag, heap = 0, limp = 0, dead = 0 } = S; for (const [s, q] of [['L', -1], ['R', 1]]) {
    const A = ['arm' + s, 'fore' + s], H = g.b['hand' + s].at, L = ['leg' + s, 'shin' + s], F = g.b['foot' + s].at;
    if (panic) { const y = max(0, sin(t * 4.4 + (q > 0 ? 0 : .5))) ** 2, pull = sin(t * .9) > -.15, sh = g.b['chest'].P, c = t * 2.2 + (q > 0 ? PI : 0), up = max(0, sin(c)) ** 2; g.reach(L, F, vec(q * .15 - tx * .06 * up, .09 + .13 * up, .02 - tz * .06 * up), vec(q * .6, 0, 1), panic); g.rot('foot' + s, .7 * up * panic); g.reach(A, H, pull ? vec(q * .1 + .1 * sin(t * 13), .5 + .16 * y, .2) : vec(sh.x - tx * .5 + q * .28, 1.2 + .3 * sin(t * 5.7 + q * 2), sh.z - tz * .55 + .1 * sin(t * 7.1 + q)), vec(q, -.3, -.3), panic * .92); g.rot('fing' + s, (-.7 + .5 * sin(t * 15 + q)) * panic); } // 두 손으로 신발을 뜯어내려다, 열차 반대쪽 허공을 긁는다
    if (guard) { const h = g.b.head.P; g.reach(A, H, vec(h.x + tx * .26 + q * .14, h.y + .02 + .05 * q, h.z + tz * .26 + .04), vec(q, -.8, 0), guard); g.rot('hand' + s, -.6 * guard, 0, q * .3 * guard); g.rot('fing' + s, .35 * guard); }
    if (hurl && lag) { const w = .5 + .5 * sin(t * 11 + q * 2), sh = g.b['arm' + s].P, hp = g.b['leg' + s].P; g.reach(A, H, vec(sh.x + q * (.28 + .1 * w) + lag.x * .9, sh.y - .3 + .3 * w + lag.y * .8, sh.z + .1 + lag.z * .95), vec(q, .2, -.4), hurl); g.reach(L, F, vec(hp.x + q * (.12 + .08 * w) + lag.x * .8, hp.y - .56 + .12 * w + lag.y * .7, hp.z + .22 - .2 * w * q + lag.z * .8), vec(q * .5, .1, 1), hurl); g.rot('hand' + s, (.8 * w - .3) * hurl, 0, q * .5 * hurl); g.rot('foot' + s, .8 * hurl); }
    if (heap) { g.reach(L, F, q < 0 ? vec(-.52, .1, .34) : vec(.44, .1, -.5), q < 0 ? vec(-1, .7, .5) : vec(1.2, .25, .5), heap); g.rot('foot' + s, .3 * heap, 0, q * 1.1 * heap); }
    if (limp) { const sh = g.b['arm' + s].P, r = q < 0 ? .5 : .34, y = max(.1, sh.y - .62); g.reach(A, H, vec(sh.x + q * r * (y > .12 ? .3 : 1), y, sh.z + (q < 0 ? .16 : .34) * (y > .12 ? .4 : 1)), vec(q, .5, -.3), limp); g.rot('hand' + s, .5 * limp, 0, q * (q < 0 ? 1.2 : .4) * limp); g.rot('fing' + s, (q < 0 ? .5 : -.5) * limp); }
  }
  if (panic) { const w = sin(t * 3.1) > .2 ? 1 : -.3; g.rot('neck', 0, 0, .14 * sin(t * 8) * panic); g.rot('head', .12 * sin(t * 6.3) * panic, .3 * w * panic * sin(t * 2.3), .12 * sin(t * 9) * panic); g.rot('hat', .1 * sin(t * 11) * panic, 0, .14 * sin(t * 9) * panic); } if (guard) { g.rot('head', .3 * guard, -.25 * guard, .18 * guard + .04 * sin(t * 41) * guard); }
  if (hurl && lag) { g.rot('neck', (.7 * lag.z + .1) * hurl, 0, -.7 * lag.x * hurl); g.rot('head', (1.0 * lag.z + .2 * sin(t * 9)) * hurl, .3 * sin(t * 7) * hurl, (-.9 * lag.x + .3 * sin(t * 12)) * hurl); g.rot('hat', (.8 * lag.z + .2 * sin(t * 23)) * hurl, 0, -.8 * lag.x * hurl); } if (limp) { g.rot('neck', .35 * limp, .2 * limp, .3 * limp); g.rot('head', .3 * limp, .5 * limp, .75 * limp); g.rot('hat', .5 * limp, 0, -.5 * limp); } if (dead) { g.fk(); g.face('head', euler(1.25, .5, .7), dead); }
}
export default {
  name: 'clown', title: '빙글이', height: 1.8, cloth: 'fabric', tile: 3.4, grain: .6,
  feet: [{ x: -.15, z: 0, off: 0 }, { x: .15, z: 0, off: .5 }, { x: -.36, z: .58, off: .5, hand: 1 }, { x: .36, z: .58, off: 0, hand: 1 }, { x: .24, z: -.66, off: .22 }, { x: -.24, z: -.66, off: .72 }],
  gait: (a, me) => me?.iron ? (a.w.chase > .5 ? { len: 2.9, swing: .46, lift: .36, snap: 1.3 } : { len: 1.25, swing: .44, lift: .2, snap: 2 }) : a.w.chase > .5 ? { len: 2.35, swing: .58, lift: .22, snap: 1.1, jit: .09 } : { len: .9, swing: .5, lift: .13, snap: 1.6 },
  blend: { chase: 1.15, leave: .45, grab: 5, watch: 3 },
  frames: a => a.mode === 'leave' ? 9 : 0,
  body: { lean: .045, bank: .05, wobble: 2.4, stiff: 60, twist: .22, stoop: [.26, .5], tilt: 1.05, neck: 'neck', lag: .08 },
  // 보폭이 걸음마다 다르다
  uneven: a => a.w.chase > .5 || a.iron ? 1 : .72 + .62 * abs(sin(floor(a.feet.phase * 2) * 12.9898 + 4.1) * 43758.5453 % 1),
  init(a) { a.key = 0; a.dance = 0; a.stunt = null; },
  enter(a, m) { if (m === 'chase') a.on('crack', {}); },
  // 발견: 몸은 앞을 본 채 머리만 한 바퀴 돌아 웃는다. 어깨가 들썩인다
  spot(a, g, s, u) { const k = ease(clamp((u - .15) / .55)), h = max(0, sin(a.t * 24)) * clamp((u - .7) * 4) * s; g.rot('spineB', -.3 * s * k, 0, h * .06); g.rot('chest', -.25 * s * k + h * .12, 0, 0); g.rot('head', 0, PI * 2 * k, .55 * s * k + h * .1); for (const [e, q] of [['L', -1], ['R', 1]]) { g.rot('arm' + e, 0, 0, q * 1.25 * s * k); g.rot('hand' + e, 0, 0, sin(a.t * 30 + q) * .4 * s); } },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 웃음이 끊길 때마다 얼굴이 다른 표정으로 갈아 끼워진다. FLIP은 tools/sounds.py의 FLIP과 같은 순간이다
  scene: {
    bone: 'head', at: [0, .1, .04], depth: .27, gap: .2, lead: { kill: .1, pass: .15 }, len: 2.3, out: .82, exits: ['past', 'back'], from: ['front', 'side', 'below'], mouth: { y: 1.735, k: 2.6, w: .172, z: .07, fall: .24 }, beats: [[.17, .35], [.26, .2], [.52, .4], [.6, .2], [.93, .4], [1.12, .3], [1.5, .75]],
    path: (u, S) => { const i = FLIP.findLastIndex(f => u >= f); return { side: i < 0 ? 0 : [0, .07, -.05, .1, -.08, .02, -.1, .06, 0][i] * (S.kill ? 1 : .6), up: i < 0 ? 0 : [0, .02, -.05, .06, 0, -.07, .04, -.02, .03][i], d: S.kill ? -.04 * ease(clamp((u - 1.5) / .8)) : 0 }; },
    act(a, g, u, S, M) {
      const t = a.t, i = max(0, FLIP.findLastIndex(f => u >= f)), k = clamp(u / .05 + 1), E = FACES[i], h = abs(sin(t * 26)) * .05 * k, roll = [0, -.5, .35, -.9, .7, PI, -.3, 1.4, 0][i]; g.face('head', euler(-.05 + h, [0, .25, -.3, .15, -.2, 0, .35, -.2, 0][i] * k, (roll + sin(t * 67) * .03) * k)); g.rot('hat', .4 * h * 8, 0, sin(t * 37) * .4);
      for (const [e, q] of [['L', -1], ['R', 1]]) { g.reach(['arm' + e, 'fore' + e], g.b['hand' + e].at, vec(q * (.46 + .05 * sin(t * 21 + q)), 1.5 + (i % 2) * q * .08, .22), vec(q, -.4, -.2), k); g.face('hand' + e, euler(-1.3, q * -.6, q * .5), k); g.rot('fing' + e, -.7 + sin(t * 31 + q) * .4, 0, 0); }
      const [grin, jaw, el, er, tall] = E, un = i === 8 ? ease(clamp((u - 1.5) / .16)) : 0; M.jaw(k * jaw * .6 + un * (.05 + .01 * sin(t * 30))).grin(k * grin); M.warp(0, [-.078, 1.78, .14], [.06, .06, .14], [el * k, el * k, 0]); M.warp(1, [.078, 1.78, .14], [.06, .06, .14], [er * k, er * k, 0]); M.warp(2, [0, 1.86, .1], [.24, .12, .3], [0, tall * k, 0], [0, .05 * tall * k, 0]); M.warp(3, [0, 1.72, .14], [.22, .08, .2], [(grin > 0 ? .35 : -.3) * k, 0, 0]);
    },
    cam(c, u, S) { c.roll = S.kill ? PI * ease(clamp((u - 1.1) / 1.2)) : 0; },
  },
  pose(a, g, w) {
    const t = a.t, I = a.iron ? 1 : 0, C = I ? 0 : w.chase, run = I * w.chase, turn = ease(clamp(C * 2.4)), c = ease(clamp((C - .3) / .7)), l = ease(w.leave), gr = ease(w.grab), D = (a.dn = (a.dn ?? 0) + ((a.dance ? 1 : 0) - (a.dn ?? 0)) * min(1, a.dt * 8)) * (1 - C), beat = t * 5.1 + .95 * sin(t * .83) + .5 * sin(t * 2.17), b = floor(beat), hop = abs(sin(beat * PI / 2)), side = b % 2 ? 1 : -1, ph = a.feet.phase * PI * 2, wk = w.walk * (1 - C);
    a.key += a.dt * (a.dance ? 3.2 : C ? 9 * C : I ? 2 + 7 * run : l ? .3 : 0); if (a.stunt) lead(a, g, a.stunt, t); g.b.key.q.copy(euler(0, 0, a.key));
    if (c < .02) { // 서 있는 모습
      const fall = ease(clamp((a.since - 1.6) / .5)) * l, tot = fall * 1.5; g.move('hips', side * .05 * D, hop * .06 * D - .03 * D + -.72 * fall, fall * .35); g.rot('hips', tot, turn * PI, side * .1 * D + sin(ph) * .06 * wk); g.rot('spineA', -.02, 0, -side * .16 * D + sin(ph * 1.5 + 1) * .1 * wk); g.rot('spineB', l * .3 * (1 - fall), 0, -side * .1 * D); g.rot('chest', l * .4 * (1 - fall), 0, side * .12 * D + drift(t * .3) * .015); if (I) { g.move('hips', .05 * sin(ph) * run, (-.1 - .07 * abs(sin(ph))) * run - .05, 0); g.rot('hips', .2 * run, 0, .05 * sin(ph) * run); g.rot('spineA', .24 * run, -.16 * sin(ph) * run, 0); g.rot('chest', .16 * run, .2 * sin(ph) * run, 0); g.rot('neck', -.5 * run, 0, 0); } g.fk();
      const see = a.aim(g.b.head.P, 1.35), snap = a.spring('hy', D > .5 ? 0 : see.yaw * w.watch, 160, 13); g.rot('neck', 0, 0, side * .1 * D); if (turn < .5 && !fall) g.face('head', euler(clamp(see.pitch, -.4, .5) * w.watch + l * .5, snap, side * .3 * D + a.jerk('tilt', [5, 12], () => rnd(-.35, .35), 25) * (1 - D) * (1 - l))); 
      for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = a.feet.at(i, a.R, .09), kick = max(0, side * q) * D * hop; f.y += kick * .32; f.z += kick * .34; f.x += kick * q * .1; if (turn > 0) { const y = turn * PI, x = f.x, z = f.z; f.x = x * cos(y) + z * sin(y); f.z = -x * sin(y) + z * cos(y); } if (fall) { f.copy(g.tip('hips', q * .12, .09, -.02)); } g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * .3, 0, 1).applyQuaternion(g.b.hips.Q)); if (!fall) g.face('foot' + s, euler(-kick * .9, turn * PI + q * .2 * D, 0)); }
      for (const [s, q] of [['L', -1], ['R', 1]]) { const sw = D * (side * q > 0 ? 1 : 0); g.rot('arm' + s, l * -.2 - gr * 1.5, 0, q * (.12 + sw * 1.5 + .04 * drift(t * .5, q)) + q * l * -.25); g.rot('fore' + s, -.2 - sw * .5 - gr * .2, 0, q * sw * .5); g.rot('hand' + s, -sw * .5, 0, 0); g.rot('fing' + s, .05 + .12 * max(0, sin(t * 9 + q)) * D, 0, 0); }
      if (I && w.walk * (1 - gr) > .01) for (const [s, q] of [['L', -1], ['R', 1]]) { const z = ph + (q > 0 ? PI / 2 : 0), r = .2 + .2 * run; g.reach(['arm' + s, 'fore' + s], g.b['hand' + s].at, vec(q * .52, 1.0 + r * sin(z) - .1 * run, .1 + r * 1.1 * cos(z)), vec(q * .7, -.1, -1), w.walk * (1 - gr) * (.4 + .6 * run)); g.face('hand' + s, euler(-.4, 0, 0), .5); } // 두 팔은 기관차의 연결봉처럼 걸음에 맞물려 돈다. 양쪽은 4분의 1바퀴 어긋난다
      if (a.stunt) { stunt(a, g, a.stunt, t); g.fk(); broken(a, g, a.stunt, t); }
    } else { // 뒤로 꺾은 다리 모양 몸. 등이 땅을 보고 얼굴이 앞을 향한다
      const bob = sin(ph * 2) * .035 * w.walk, n = a.tight; g.move('hips', 0, mix(0, -.3 + n * .2, c) + bob, -.34 * c); g.b.hips.q.multiply(euler(0, PI)).multiply(euler(-1.05 * c, 0, sin(ph) * .14 * w.walk)); g.rot('spineA', -.42 * c); g.rot('spineB', -.46 * c, sin(ph) * .12, 0); g.rot('chest', -.46 * c, 0, sin(ph + 1) * .1); g.rot('neck', -.5 * c); g.fk();
      // 거꾸로 매달린 얼굴이 천천히 돌아 바로 선다
      const see = a.aim(g.b.head.P, 1.1), up = ease(clamp((a.since - 1.1) / 1.1)), j = a.jerk('roll', [.2, .8], () => rnd(-.4, .4), 26), F = euler(clamp(see.pitch, -.7, .6), see.yaw, PI * (1 - up) + j + gr * .4); g.face('head', F, c); 
      for (const [i, s, q] of [[4, 'L', 1], [5, 'R', -1]]) { const f = a.feet.at(i, a.R, .09), st = vec(q * .13, .09, 0); f.lerpVectors(st, f, c); if (n) f.x = mix(f.x, q * .42, n * .6); g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * .5, 1.1, -.5 + (1 - c) * -1)); g.face('foot' + s, euler(a.feet.f[i].up * 2, PI + q * .3, 0)); }
      for (const [i, s, q] of [[3, 'L', 1], [2, 'R', -1]]) { const f = a.feet.at(i, a.R, .16); if (gr) f.lerp(vec(q * .2, 1.4, .75), gr); g.reach(['arm' + s, 'fore' + s], g.b['hand' + s].at, f, vec(q * 1.1, .8, .1), clamp((c - .35) / .6)); g.face('hand' + s, euler(-1.35, q * .5, 0), c); g.rot('fing' + s, -.1 - a.feet.f[i].up * 2, 0, 0); }
    }
    g.rot('hat', .02 * drift(t * 2), 0, a.spring('hat', -a.springs.hy?.v * .03 || 0, 40, 4));
  },
};
