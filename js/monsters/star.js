// 스타페이스(별님이): 오래 꼼짝하지 않다가, 몸은 그대로 두고 머리만 돌린다. 어깨와 목이 서로 다른 박자로 움직인다
import { euler, vec, clamp, mix, rnd, drift, ease, wrap } from './rig.js';
const { sin, cos, PI, abs, max, min, round, exp, floor } = Math, STEP = PI * 2 / 5;
// 0에서 1까지 다섯 번에 나누어 걸리듯 간다. 마디마다 조금 지나쳤다가 되돌아온다
const notched = u => { u = clamp(u); if (u >= 1) return 1; const n = floor(u * 5), f = u * 5 - n, k = ease(clamp(f / .55)); return (n + k + .22 * sin(PI * clamp((f - .4) / .6)) * (n < 4 ? 1 : 0)) / 5; };
export default {
  name: 'star', title: '스타페이스', height: 2.4, cloth: 'fabric', tile: 3.2, grain: .7, fur: 0,
  // 추락해서 망가진 몸 (변이). 모양은 monsters/star_w, 원본은 tools/monsters/star_w.h
  worn: { id: 'star_w', mouth: { y: 2.185, k: .5, w: .3, z: .06, fall: .3 }, eyes: [[-.175, 2.408, .3225, .137], [0, -9, 0, 0]], shine: .14, dark: true, glow: 0xffd48a },
  feet: [{ x: -.13, z: 0, off: 0 }, { x: .13, z: .03, off: .5 }],
  gait: a => a.w.chase > .5 ? { len: 2.7, swing: .56, lift: .2, snap: 1.2, jit: .07 } : { len: 1.25, swing: .38, lift: .07, snap: 1.9 },
  body: { lean: .022, bank: .02, wobble: 4, stiff: 26, twist: .3, stoop: [.3, .55], tilt: 0, live: 1.5, stance: .8 },
  blend: { chase: 1.6, leave: .5, grab: 4, watch: .7 },
  init(a) { a.whirl = 0; a.spin = null; a.dial = 0; a.dialTo = 0; a.neck = 0; a.lag = 0; a.back = 0; },
  enter(a, m) { if (m === 'leave') a.back = 1; if (m === 'chase') a.dialTo += STEP * 2; },
  // 발견: 가면이 눈금을 잃고 돌다가 뚝 멎는다. 목이 한 마디 더 나온다
  spot(a, g, s, u) { const k = clamp(1 - u / 1.05), spin = (1 - k * k * k) * PI * 6; g.long('neckA', 1 + s * .85); g.long('neckB', 1 + s * .7); g.rot('head', 0, 0, (a.wreck.r > 2.6 ? spin * 1.34 - sin(PI * (1 - k)) * 3.2 : spin) + sin(a.t * 60) * .05 * s * k); if (a.wreck.r > 2.6) { const v = clamp(u / 1.3); g.rot('head', sin(a.t * 37) * .28 * s * k, 0, 0); g.rot('head', 0, PI * 4 * notched(v), 0); g.rot('neckB', .25 * sin(a.t * 29) * s * k, 0, .3 * sin(a.t * 23) * s * k); for (const e of ['L', 'R']) g.rot('hand' + e, .6 * sin(a.t * 31 + (e === 'L' ? 1 : 3)) * s * k, 0, 0); } g.rot('chest', .16 * s, 0, .1 * s); for (const e of ['L', 'R']) g.rot('fing' + e, -.7 * s); },
  // 점프스케어 (play/scare.js가 부른다). u = 충격 순간부터의 시간(초, 앞은 음수), S.kill = 붙잡혔을 때, M = 얼굴 변형(model.js의 Morph)
  // 뒤통수가 먼저 와 있다. 목이 세 번 꺾이고, 네 번째에 가면이 정면으로 돌아와 멎는다. 눈구멍이 벌어져 화면을 삼킨다
  scene: {
    bone: 'head', at: [0, .04, .02], depth: .16, gap: .4, lead: { kill: .5, pass: .72 }, len: 2.3, out: .85, exits: ['back'], from: ['front'], turn: [0, .24, .47], beats: [[.3, .2], [1.35, .5]], early: .55,
    path: (u, S) => ({ d: u < 0 ? .75 : S.kill ? .02 + (S.far ?? 0) * (1 - .55 * ease(clamp((u - 1.2) / .9))) - .2 * ease(clamp((u - 1.2) / .9)) : S.far ?? 0, up: S.kill ? .02 - .05 * ease(clamp((u - 1.2) / .8)) : 0, side: S.kill ? .05 * ease(clamp((u - 1.25) / .8)) : 0 }),
    act(a, g, u, S, M) {
      const t = a.t, L = S.lead, n = S.t < .24 * L / .72 ? 0 : S.t < .47 * L / .72 ? 1 : S.t < L * .97 ? 2 : 3, k = clamp(u / .05 + 1), y = u < 0 ? PI + [0, .5, 1.05, 1.5][n] + (PI - 1.5) * ease(k) * clamp(k * 9) : PI * 2; let r = 0; if (u > .3) for (let i = 0; i < 12; i++) r += ease(clamp((u - .3 - .09 * i - .006 * i * i) / .04)) * (i % 5 === 3 ? -1 : 1) * STEP * .5;
      g.long('neckA', 2.1); g.long('neckB', 1.9); g.long('neckC', 1.5); g.rot('neckA', .3 + sin(t * 43) * .05, 0, .35); g.rot('neckB', .1, 0, -.75); g.rot('neckC', -.2, 0, .45); g.fk(); g.face('head', euler(sin(t * 61) * .03 * k, y, (S.kill ? r : r * .6) + (n % 2 ? .3 : -.24) * (1 - clamp(u * 9 + 1)) + sin(t * 77) * .02 * k)); for (const e of ['L', 'R']) g.rot('fing' + e, -.8, 0, sin(t * 33) * .3);
      S.far = .42 * clamp((a.wreck.bare?.[0] ?? 0) * 1.5); if (S.far) M.jaw(k * (.05 + .03 * sin(t * 37)) + (S.kill ? .13 * ease(clamp((u - 1.1) / .3)) : .06 * ease(clamp((u - .3) / .2)))); // 부서진 입이 더 벌어진다
      const w = clamp(u * 7) * (.2 + .06 * sin(t * 41)) + (S.kill ? .7 * ease(clamp((u - 1.05) / .9)) : .35 * ease(clamp((u - .3) / .2))); M.warp(0, [-.15, 2.26, .1], [.12, .19, .4], [w, w * .8, 0]); M.warp(1, [.16, 2.275, .1], [.13, .22, .4], [w * .8, w * 1.1, 0]); M.warp(2, [0, 2.02, .12], [.3, .2, .4], [.1, .2 * k, 0], [0, -.05 * w, 0]);
    },
    cam(c, u, S) { c.roll = S.kill ? -.2 * ease(clamp((u - .3) / 1.5)) : 0; },
  },
  pose(a, g, w) {
    const t = a.t, c = ease(w.chase) * (1 - w.leave), gr = ease(w.grab), l = w.leave, ph = a.feet.phase * PI * 2, walk = w.walk, near = clamp(1 - (a.s.d - 3) / 13); // 가까울수록 몸의 비율이 어긋난다
    const still = 1 - walk, sit = a.sitK ?? 0; if (sit) { g.move('hips', 0, -.47 * sit, -.24 * sit); g.rot('spine', .16 * sit); g.rot('chest', .1 * sit); } g.long('neckA', 1 + near * .55 + c * .5 + gr * .5); g.long('neckB', 1 + near * .5 + c * .4 + gr * .4); g.long('neckC', 1 + near * .3); g.long('foreL', 1 + near * .16 + c * .22); g.long('foreR', 1 + near * .3 + c * .28); g.long('armR', 1 + near * .1);
    // 엉덩이가 먼저 가고 가슴은 한참 뒤에 툭 따라온다
    a.lag += (sin(ph) - a.lag) * (1 - exp(-a.dt * 5)); const jolt = a.jerk('sh', walk > .4 ? [.3, .9] : [5, 13], () => rnd(-1, 1), 20); g.move('hips', sin(ph) * .035 * walk, -.05 * c - .02 + cos(ph * 2) * .025 * walk, 0); g.rot('hips', -.06 * c, sin(ph) * .28 * walk, 0); g.rot('spine', -.16 * c + gr * .35, -a.lag * .3 * walk, .02 + jolt * .04); g.rot('chest', -.2 * c + gr * .3 + .012 * sin(t * .9), -a.lag * .35 * walk + jolt * .05, .05 + jolt * .09); g.rot('chest', 0, -clamp(a.neck, -2.5, 2.5) * .16 * (1 - c), drift(t * .5, 9) * .03 * still); 
    // 목: 몸과 상관없이 플레이어를 향한다. 반 바퀴를 넘어서도 멈추지 않는다
    // 망가진 뒤에는 이따금 머리가 톱니에 걸리듯 끊기며 정확히 한 바퀴를 돌아온다. 시야(headYaw)는 이 회전을 치지 않으므로 보는 능력은 그대로다
    if (a.wreck.r > 2.6 && !a.puppet && !a.scene && !gr && !l) { if (a.spin) { const q = a.spin, was = floor(q.u * 5); q.u += a.dt / q.len; if (floor(q.u * 5) !== was) a.on('click', {}); a.whirl = q.u >= 1 ? 0 : q.dir * PI * 2 * notched(q.u); if (q.u >= 1) a.spin = null; } else if ((a.spinIn = (a.spinIn ?? 2) - a.dt) <= 0) { a.spinIn = c > .5 ? rnd(2.2, 5.5) : rnd(4, 10); a.spin = { u: 0, len: c > .5 ? rnd(.75, 1.25) : rnd(1.5, 2.6), dir: Math.random() < .5 ? 1 : -1 }; } } else { a.spin = null; a.whirl = 0; }
    g.fk(); const see = a.aim(g.b.neckC.P, 9); let goal = a.s.target ? see.raw : a.neck; let e = wrap(goal - a.neck); if (abs(a.neck + e) > 4.3) e -= Math.sign(e) * PI * 2; const notch = sin(t * 3.1) + sin(t * 1.7) > -.35 ? 1.35 : .06, slew = a.dt * mix(mix(.5, 2.6, clamp(abs(e) - .9)) * notch, 3.4, max(c, gr)); a.neck += clamp(e, -slew, slew); a.turning = abs(e) > .04 ? 1 : 0; // 마디마다 걸리듯 돈다. 많이 돌아야 할 때는 몸보다 훨씬 먼저 돌아간다
    const n = a.neck; g.rot('neckA', .12 * c + near * .18, n * .3, -.08 + jolt * .1); g.rot('neckB', -.06, n * .35, .14); g.rot('neckC', near * .2, n * .2, -.05); g.fk();
    // 가면은 시계처럼 한 뿔씩 딸깍 돌아간다. 별 모양은 그대로인데 눈의 자리만 바뀐다
    if ((a.click = (a.click ?? 3) - a.dt) <= 0) { a.click = c > .5 ? rnd(.16, .55) : w.watch > .5 ? rnd(2.5, 8) : rnd(9, 24); if (c > .3 || w.watch > .5) { a.dialTo += STEP * (Math.random() < .75 ? 1 : -1); a.on('click', {}); } } if (!c && !w.watch && !gr) a.dialTo = round(a.dialTo / (PI * 2)) * PI * 2; if (gr) a.dialTo = round(a.dialTo / (PI * 2)) * PI * 2; a.dial += clamp(a.dialTo - a.dial, -a.dt * 11, a.dt * 11);
    const slow = a.spring('tilt', a.jerk('hd', [4, 11], () => rnd(-.24, .24), 5), 14, 6); g.face('head', euler(clamp(see.pitch, -.5, .7) * (a.s.target ? 1 : 0) + gr * .12, a.neck + a.whirl, 0).multiply(euler(0, 0, a.dial + slow)));
    // 관람차에서 인형을 물어뜯는다 (play/plunge.js). mk = 자세, u = 한 번 휘두르는 동안의 진행(0~1): 치켜들고, 내리찍고, 끌어당긴다
    const mk = ease(a.maul ?? 0), u = a.blow ?? 0, sd = a.blowSide ?? 0, up = ease(clamp(u / .3)) * (1 - ease(clamp((u - .36) / .12))), hit = ease(clamp((u - .36) / .12)), pull = ease(clamp((u - .5) / .35)), off = 1 - ease(clamp((u - .86) / .14)); if (mk) { const ram = (a.bite ?? 0) * hit * (1 - pull); g.rot('spine', mk * (.3 - .2 * up + .22 * hit * off)); g.rot('chest', mk * (.28 - .25 * up + .25 * hit * off), mk * sd * (.35 * up - .4 * hit * off), 0); g.long('neckA', 1 + mk * (.25 + .5 * ram)); g.rot('neckA', mk * (.25 + .4 * ram)); g.rot('head', 0, 0, mk * (sin(t * 23) * .14 * hit * off + sd * .3 * up)); g.fk(); }
    const bent = ease(clamp(a.wreck.of('leg') - 2.6)), snapped = ease(clamp(a.wreck.of('arm') - 2.6)); // 오른 무릎은 거꾸로, 왼 무릎은 바깥으로 꺾인다
    for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = a.feet.at(i, a.R, .12).lerp(vec(q * .17, .12, .3), sit), up = a.feet.f[i].up; g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * (.12 + .9 * bent * (i ? 0 : 1)), 0, 1 - 1.9 * bent * i)); g.face('foot' + s, euler(-up * 2.6 * (c + .3), q * .12, 0)); }
    for (const [s, q] of [['L', -1], ['R', 1]]) {
      const S = g.b['arm' + s].P, lagz = -a.speed * .05, rest = vec(S.x + q * .08, S.y - (q < 0 ? 1.07 : 1.1) - near * .1, .02 + lagz * 2 + (q < 0 ? a.lag * .12 : -a.lag * .07) * walk), out = vec(q * mix(.3, .2, near) - (q < 0 ? .13 * snapped : 0) + drift(t * 2.2, q) * .06, S.y + .06 + drift(t * 2.7, q + 2) * .1, S.z + .95); const T = rest.lerp(out, ease(clamp(c * 1.2 - (q < 0 ? .1 : 0))) * (1 - a.tight * .25)).lerp(vec(q * .2, 1.62, .78), gr); if (sit) T.lerp(vec(q * .19, S.y - .62, S.z + .36), sit * (1 - gr)); if (q > 0 && a.take) T.lerp(vec(.16, 1.42, .72), ease(a.take)); // 손을 내민다
      if (mk) { const on = sd === 0 || sd === q ? 1 : 0, w = off * on; T.lerp(vec(q * .22, 1.12 + .03 * sin(t * 5 + q), .62), mk).lerp(vec(q * .42, 1.95, .34), mk * up * w).lerp(vec(-q * .04 + (sd ? 0 : q * .12), .98, .86), mk * hit * w * (1 - pull)).lerp(vec(q * .42, .86, .5), mk * pull * w); }
      g.reach(['arm' + s, 'fore' + s], g.b['hand' + s].at, T, q < 0 && snapped ? vec(-.7 - .2 * snapped * c, mix(-.35, 1.1, snapped) * c, mix(-.8, -.2, snapped * c)) : vec(q * .7, -.35 * c, -.8)); g.face('hand' + s, euler(.03, 0, q * .04).slerp(euler(-1.5, 0, q * .2), max(c, gr, mk * .8)), .9); const tap = q < 0 ? max(0, sin(t * 7)) * (sin(t * .37) > .86 ? 1 : 0) * still : 0; g.rot('fing' + s, .1 + tap * .5 - gr * .4 + c * .25 * sin(t * 6 + q), 0, 0); }
  },
};
