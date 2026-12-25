// 첫 등장의 몸짓: 래빗(회전목마)과 스타페이스(관람차). 저마다의 원래 몸짓(rabbit.js, star.js) 위에 관절마다의 자세를 얹고, 무게(w)로 서서히 이어 붙인다
//   모델, 뼈대, 색은 그대로다. actor.js가 pose()의 마지막에 apply를 부른다. 값(p)은 play/orgel.js와 play/aloft.js가 정한다
import * as THREE from 'three';
import { clamp, drift, ease, euler, mix, vec, wrap } from './rig.js';
const { sin, cos, abs, atan2, min, max, exp, tanh, sign, PI } = Math, TAU = PI * 2, S2 = ['L', 'R'], one = (u, a, w) => ease(clamp((u - a) / w));

// 손 흔들기 한 번: 끝에서 오래 머물고 가운데를 미끄러지듯 지난다. 어깨 → 팔뚝 → 손목 → 손가락의 순서로 늦게 따라온다
export const sweep = p => tanh(1.9 * sin(p)) / tanh(1.9);
// side(L -1, R 1)의 팔을 들어 흔든다. k = 든 정도, p = 흔들기의 진행(라디안), yaw = 바라보는 쪽. 손이 얼굴을 가리지 않도록, 보는 쪽에서 보아 늘 머리 옆에 놓는다
export function wave(a, g, s, { k, p, yaw = 0, up = .5, out = .34, reach = .22, wide = .17 }) {
  if (k < .002) return; const q = s === 'L' ? -1 : 1, S = g.b['arm' + s].P, e = ease(k), y = clamp(yaw, -1.7, 1.7), f = q * PI / 2 * (1 - min(1, abs(y) / 1.3)), side = out + sweep(p) * wide, T = vec(S.x + sin(f) * side + sin(y) * reach, S.y + up - .035 * abs(sweep(p)), S.z + cos(f) * side + cos(y) * reach), low = g.tip('hand' + s, ...g.b['hand' + s].at.toArray()), M = low.clone().lerp(T, e);
  M.x += q * .16 * sin(e * PI); M.z += .2 * sin(e * PI); // 곧장 올라가지 않고 몸 앞으로 돌아 올라간다
  const old = g.b['hand' + s].Q.clone(), names = g.b['wrist' + s] ? ['arm' + s, 'fore' + s, 'wrist' + s] : ['arm' + s, 'fore' + s]; g.reach(names, g.b['hand' + s].at, M, vec(q * .75, -.7, -.3)); g.one(g.b['hand' + s]);
  g.b['hand' + s].Q.copy(old); g.face('hand' + s, euler(.1 * sin(p - 1.3) * e, clamp(yaw, -1.5, 1.5) * e, (PI - q * .12 + sweep(p - .75) * .42) * 1), one(k, .18, .72)); g.rot('fing' + s, .1 + .16 * sin(p - 1.5) * e, 0, 0);
}

export class Debut {
  constructor(a, draw, p = {}) { this.a = a; this.draw = draw; this.p = p; this.w = 1; this.to = 1; this.rate = 3; this.ik = null; this.S = a.rig.list.map(() => ({ q: new THREE.Quaternion(), a: new THREE.Vector3(), k: 1 })); a.debut = this; }
  // 몸짓을 서서히 거두고 원래 몸짓에 넘긴다
  end(sec = .6) { this.to = 0; this.rate = 1 / max(.01, sec); }
  apply(a, g) {
    this.w += clamp(this.to - this.w, -a.dt * this.rate, a.dt * this.rate); if (this.w <= .001 && !this.to) { if (a.debut === this) a.debut = null; return; } const w = ease(this.w), L = g.list, S = this.S; L.forEach((b, i) => { S[i].q.copy(b.q); S[i].a.copy(b.add); S[i].k = b.k; });
    const keep = L.map(b => b.ik); this.ik ??= L.map(() => null); L.forEach((b, i) => { b.ik = this.ik[i]; }); this.draw(a, g, this.p, this); this.ik = L.map(b => b.ik); L.forEach((b, i) => { b.ik = keep[i]; });
    if (w < .999) L.forEach((b, i) => { const s = S[i], q = b.q.clone(); b.q.copy(s.q).slerp(q, w); b.add.lerp(s.a, 1 - w); b.k = mix(s.k, b.k, w); }); g.fk();
  }
}

// 고개가 향하는 쪽. 한 바퀴를 도는 동안에도 끊기지 않게 이어서 센다. limit을 넘으면 반대쪽으로 돌아간다
function track(o, a, H, limit, slew) { const raw = a.aim(H, 9).raw, pitch = a.aim(H, 9).pitch; o.yaw ??= 0; let e = wrap(raw - o.yaw); if (abs(o.yaw + e) > limit) e -= sign(e) * TAU; const v = abs(e) > PI ? 5.5 : slew; o.yaw += clamp(e * 2.6, -v, v) * a.dt; o.pitch = (o.pitch ?? 0) + (pitch - (o.pitch ?? 0)) * (1 - exp(-a.dt * 3)); return o; }

// ══ 래빗 ══ p: seat 탑승물의 { x, y, z, yaw } (엉덩이가 놓이는 자리), look 플레이어를 보는 정도(0 정면, 1 플레이어), tilt 고개 기울기, k·wp 손 흔들기, side 손을 흔드는 팔
//   off 내려오기의 진행(0 앉음, 1 두 발로 섬), A 내려오기 시작한 몸의 자리, plant 두 발이 디딜 맵의 자리, pole 붙잡은 기둥, hunch 달려들기 전의 웅크림, run 두 팔을 휘저으며 뛰는 정도
const toWorld = (A, v) => { const c = cos(A.yaw), n = sin(A.yaw); return { x: A.x + v.x * c + v.z * n, y: A.y + v.y, z: A.z + v.z * c - v.x * n }; };
export function rabbit(a, g, p, D) {
  const t = a.t, u = p.off ?? 0, q0 = p.side, out = q0 < 0 ? 'L' : 'R', inn = q0 < 0 ? 'R' : 'L', sit = 1 - one(u, .3, .5), br = sin(t * 1.1) * .5 + .5, H = p.hunch ?? 0, sway = p.sway ?? 0; g.begin();
  // 몸통: 앉아서는 거의 움직이지 않는다. 내려설 때 기둥 쪽으로 기울었다가 무릎이 접히고, 한 박자 늦게 펴진다
  const lean = one(u, .04, .2) * (1 - one(u, .5, .3)), land = one(u, .5, .14) * (1 - one(u, .68, .3)); track(D, a, vec(0, 1.88, .1), 3.4, p.slew ?? 1.5); const yaw = D.yaw * ease(p.look ?? 0), twist = clamp(yaw, -1.3, 1.3);
  g.move('hips', 0, -.24 * land - .3 * H + .006 * br, -.04 * lean - .12 * H); g.rot('hips', .14 * lean + .3 * land + .42 * H - .05 * sit, 0, -q0 * -.1 * lean + sway * .5); g.rot('spine', .05 * sit + .16 * land + .3 * H + .012 * br, twist * .1, -sway * .3); g.rot('chest', .04 * sit + .12 * lean + .16 * land + .28 * H + .014 * br, twist * .2, sway * .4 + q0 * -.05 * (p.k ?? 0)); g.rot('neck', -.1 * land - .4 * H, clamp(yaw, -2, 2) * .18, 0); g.fk();
  // 머리: 몸과 따로 논다. 미소는 그대로인데 고개만 천천히 기운다. 눈동자가 머리보다 먼저 가 있다
  const lag = a.spring('d_tilt', p.tilt ?? 0, 9, 4.6), pitch = (D.pitch ?? 0) * (p.look ?? 0) + .03; g.face('head', euler(pitch + .02 * sin(t * .7), yaw + .015 * sin(t * .53), lag + sway * -.6)); const ex = clamp(wrap(a.aim(g.b.head.P, 9).raw - yaw), -.42, .42) * (p.eyes ?? 0); g.rot('eyeL', .03, ex); g.rot('eyeR', .03, ex * .92);
  const sw = a.spring('d_ear', -lag * .9 - sway * 3 - D.yaw * .02, 17, 2.4), whip = a.spring('d_ear2', -land * .5 + lean * .25 - H * .8, 20, 2.6); g.fk(); for (const [s, m] of [['L', 1], ['R', .7]]) { g.rot('earA' + s, whip * m + .03 * drift(t, m), 0, sw * .3 * m); g.rot('earB' + s, whip * .6, 0, sw * .34); g.rot('earC' + s, whip * .5, 0, sw * .36); g.rot('earD' + s, whip * .5, 0, sw * .3); }
  // 다리: 등자를 디딘 자리 → 안쪽 다리가 말의 등 뒤로 크게 넘어온다 → 두 발을 차례로 바닥에 심는다
  const rest = s => vec((s === 'L' ? -1 : 1) * (p.wide ?? .5), 1.02 - (p.drop ?? .66), .16), feet = {}; for (const s of S2) feet[s] = rest(s);
  if (u > 0 && p.A) { const A = p.A, L = (s) => a.local(toWorld(A, rest(s))), P = s => { const v = a.local(p.plant[s]); v.y += .15; return v; };
    { const k = one(u, .3, .26), v = L(out).lerp(P(out), k); v.y += .16 * sin(k * PI); feet[out] = v; }
    { const way = [rest(inn), vec(-q0 * .5, 1.02, -.5), vec(-q0 * .1, 1.42, -.86), vec(q0 * .5, 1.12, -.7), vec(q0 * .62, .7, -.3)], k = one(u, .08, .4) * 4, i = min(3, Math.floor(k)), v = a.local(toWorld(A, way[i].clone().lerp(way[i + 1], ease(k - i)))), m = one(u, .5, .24); feet[inn] = v.lerp(P(inn), m); feet[inn].y += .06 * sin(m * PI); } }
  for (const s of S2) { const q = s === 'L' ? -1 : 1, open = mix(.12, .75, sit); g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, feet[s], vec(q * (open + H * .5), .12 * sit, 1)); g.face('foot' + s, euler(mix(0, -.12, sit) + (s === inn ? .7 * one(u, .1, .15) * (1 - one(u, .55, .18)) : .3 * one(u, .3, .1) * (1 - one(u, .46, .1))), q * mix(.05, .22, sit), 0)); }
  // 팔: 한 손은 기둥을 잡고, 다른 손은 무릎에 놓여 있다가 올라간다
  const hang = q => vec(q * (.38 + .12 * H), g.b.chest.P.y - .98 - .1 * H + .01 * br, g.b.chest.P.z + .12 + .35 * H), S = s => g.b['arm' + s].P;
  { const hold = 1 - one(u, .52, .22), h = p.pole ? a.local(p.pole) : vec(0, 1.5, .4), T = hang(-q0).lerp(h, hold); g.reach(['arm' + inn, 'fore' + inn, 'wrist' + inn], g.b['hand' + inn].at, T, vec(-q0 * .8, -.35, -.5)); g.face('hand' + inn, euler(.05, 0, 0).slerp(euler(-1.35, q0 * .5, -q0 * 1.1), hold)); g.rot('fing' + inn, .1 + .75 * hold, 0, 0); }
  { const lap = vec(q0 * .34, 1.02 + .1, .42), T = hang(q0).lerp(lap, sit * (1 - lean * .6)); g.reach(['arm' + out, 'fore' + out, 'wrist' + out], g.b['hand' + out].at, T, vec(q0 * .8, -.2, -.6)); g.face('hand' + out, euler(.05, 0, 0).slerp(euler(-1.2, q0 * -.2, 0), sit)); g.rot('fing' + out, .12, 0, 0); g.fk(); wave(a, g, out, { k: p.k ?? 0, p: p.wp ?? 0, yaw: clamp(yaw, q0 < 0 ? -1.7 : -.4, q0 < 0 ? .4 : 1.7), up: .56, out: .4, reach: .16, wide: .16 }); }
}
// 첫 질주: 두 발로 선 채 긴 팔을 몸 뒤로 내던지며 뛰다가, 그대로 고꾸라지듯 네 발의 추격 자세(rabbit.js)로 넘어간다
export function dash(a, g, p) {
  const t = a.t, ph = a.feet.phase * TAU, k = min(1, a.speed / 3); g.begin(); g.move('hips', 0, -.12 - .05 * abs(sin(ph)), .02); g.rot('hips', .34 * k, sin(ph) * .22, sin(ph) * .06); g.rot('spine', .2 * k, -sin(ph - .4) * .2, 0); g.rot('chest', .16 * k, -sin(ph - .7) * .34, sin(ph - .5) * .1); g.rot('neck', -.4 * k, 0, 0); g.fk(); const see = a.aim(g.b.head.P, 1.3), shake = sin(t * 31) * .03; g.face('head', euler(see.pitch + .05, see.yaw, (p.tilt ?? .5) + shake)); const wh = a.spring('d_ear2', -.9 * k + sin(ph * 2) * .2, 26, 3); for (const [s, q] of [['L', -1], ['R', .8]]) { g.rot('earA' + s, wh * abs(q), 0, q * .16); g.rot('earB' + s, wh * .7, 0, 0); g.rot('earC' + s, wh * .5, 0, 0); g.rot('earD' + s, wh * .5, 0, 0); } g.fk();
  for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const f = a.feet.at(i, a.R, .15), up = a.feet.f[i].up; f.y += up * .9; g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * .22, .2, 1)); g.face('foot' + s, euler(up * 2.4, q * .1, 0)); const S = g.b['arm' + s].P, c = sin(ph + (i ? 0 : PI) - .5), T = vec(S.x + q * (.34 + .16 * abs(c)), S.y - .42 + .52 * c, S.z - .3 + .95 * c); g.reach(['arm' + s, 'fore' + s, 'wrist' + s], g.b['hand' + s].at, T, vec(q, .15, -.7)); g.face('hand' + s, euler(-.7 - .7 * c, 0, q * .5 * sin(ph * 2 + i))); g.rot('fing' + s, -.3 + .4 * sin(ph * 2), 0, 0); }
}

// ══ 스타페이스 ══ 앉은 자세와 목은 star.js 그대로 쓰고 필요한 관절만 얹는다
//   p: k·wp 손 흔들기(오른팔), look 고개가 플레이어를 정면으로 보는 정도, turn 머리의 회전각(라디안), front 가슴이 플레이어 쪽으로 도는 정도, lean 창밖으로 기울이는 정도, arm 손을 내미는 길이, rise 일어서며 앞으로 숙이는 정도, chase 어긋난 추격, roll 추격 중 고개가 꺾인 각도
export function star(a, g, p, D) {
  const t = a.t, turn = p.turn ?? 0, on = turn > .001 && turn < TAU - .001 ? 1 : 0; track(D, a, g.b.neckC.P, 3.4, 2.4);
  if (p.lean) { const k = p.lean; g.move('hips', .1 * k, .2 * k, .06 * k); g.rot('hips', 0, 0, -.12 * k); g.rot('spine', 0, 0, -.2 * k); g.rot('chest', 0, .25 * k, -.2 * k); g.rot('neckA', 0, 0, .3 * k); g.rot('neckB', -.1 * k, 0, .1 * k); } // 창틀 너머로 몸을 기울여 내려다본다
  if (p.front) g.rot('chest', .03 * p.front, clamp(D.yaw, -1.5, 1.5) * .42 * ease(p.front), 0); if (p.rise) { g.rot('hips', .42 * p.rise, 0, 0); g.rot('chest', .2 * p.rise, 0, 0); } if (on) { const b = sin(turn / 2); g.rot('chest', -.05 * b, .1 * sin(turn * 2 + .4) * b, .045 * sin(turn * 3)); g.long('neckC', g.b.neckC.k + .22 * b); }
  if (p.chase) { const ph = a.feet.phase * TAU, k = p.chase; g.rot('hips', .1 * k, sin(ph + .9) * .3 * k, sin(ph) * .09 * k); g.rot('spine', .12 * k, -sin(ph - .6) * .34 * k, drift(t * 3.1, 2) * .1 * k); g.rot('chest', .14 * k, sin(ph * .5 + 1) * .3 * k, sin(ph - 1.1) * .16 * k); g.long('neckA', g.b.neckA.k + .3 * k); g.long('neckB', g.b.neckB.k + .22 * k); g.rot('neckA', .1 * k, 0, sin(ph - 1.6) * .22 * k); g.rot('neckC', 0, 0, -sin(ph - 2.1) * .26 * k); }
  g.fk(); // 몸통이 달라졌으니 발은 원래 디딘 자리에 다시 붙인다
  if (p.chase || p.rise || p.front || p.lean) for (const [i, s, q] of [[0, 'L', -1], [1, 'R', 1]]) { const sit = a.sitK ?? 0, up = a.feet.f[i].up, f = a.feet.at(i, a.R, .12).lerp(vec(q * .17, .12, .3), sit); g.reach(['leg' + s, 'shin' + s], g.b['foot' + s].at, f, vec(q * .12, 0, 1)); g.face('foot' + s, euler(-up * 2.6 * ((p.chase ?? 0) + .3), q * .12, 0)); }
  const look = max(p.look ?? 0, on), tw = turn > 0 && turn < TAU ? turn : 0, base = g.b.head.Q.clone(); if (tw) { g.rot('neckA', 0, .35 * sin(tw / 2), 0); g.rot('neckB', 0, .5 * sin(tw / 2), 0); g.rot('neckC', 0, .6 * sin(tw / 2), 0); g.fk(); } // 목은 조금만 끌려가다 놓치고, 머리만 계속 돈다
  if (look || p.chase) { g.b.head.Q.copy(base); const roll = (p.tilt ?? 0) + (on ? .1 * sin(tw * 1.5) : 0) + (p.roll ?? 0); g.face('head', euler(clamp(D.pitch ?? 0, -.5, .7), D.yaw + tw, roll), p.chase ? max(look, p.chase) : look); }
  if (p.k) wave(a, g, 'R', { k: p.k, p: p.wp ?? 0, yaw: clamp(D.yaw, -.5, 1.6), up: p.up ?? .42, out: mix(.5, .34, clamp((p.arm ?? 0) - .16)), reach: p.arm ?? .14, wide: .17 + .1 * clamp((p.arm ?? 0) - .16) }); g.fk();
}
