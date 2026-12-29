// 변이한 빙글이의 몸짓: 망가진 서커스의 광대. 광대가 하던 장난스러운 몸짓이 모두 조금씩 잘못되어 있다
//   prance = 추격(무릎을 치켜들고 껑충거리며 긴 팔을 휘두른다. 몇 걸음마다 두 팔을 번쩍 들고 젖혀 웃는다), reel = 걸음, jig = 노래에 맞춘 춤(줄에 매달린 인형처럼 박자마다 툭툭 꺾인다)
//   frozen = 노래가 멎은 순간 춤추던 자세 그대로 굳는다. 1초쯤 뒤에 고개만 천천히 돌아와 웃는다, spot = 발견, live = 두 눈, 코, 입꼬리, 턱, 머리털, 손가락이 몸과 따로 움직인다
//   모두 a.t와 걸음으로만 정해지므로 변이 장면에서도 그대로 쓴다. 좌표는 몬스터 기준
import { clamp, drift, ease, euler, mix, vec } from './rig.js';
const { sin, cos, PI, abs, max, min, floor } = Math, H = (n, s) => { const v = sin(n * 91.7 + s) * 43758.5; return (v - floor(v)) * 2 - 1; }, SIDES = [['L', -1], ['R', 1]];
const twitch = (t, s, k = 6) => { const n = floor(t); return mix(H(n - 1, s), H(n, s), ease(min(1, (t - n) * k))); };
// 새 몸으로 움직일 만큼 자랐는가
export const grown = a => (a.wreck?.sprout ?? 0) > .6;
// 춤의 시계. 노래가 멎으면 시계도 멎어 그 자세로 굳는다. a.frz = 굳어 있을 남은 시간
export function clock(a) {
  if (!grown(a) || a.puppet) { a.frz = 0; return a.jt = a.t; } a.jt ??= a.t; const loose = a.mode === 'chase' || a.mode === 'spot' || a.mode === 'grab' || a.mode === 'leave' || a.speed > .5 && !a.dance || a.wreck.limp > .05 || a.stunt;
  if (a.dance) { a.jt += a.dt; a.frz = 2.9; } else if (loose) a.frz = 0; else a.frz = max(0, (a.frz ?? 0) - a.dt); return a.jt;
}
export const frozen = a => !a.dance && a.frz > 0 ? 2.9 - a.frz : -1; // 굳은 뒤 흐른 시간. 굳어 있지 않으면 -1
// 엉덩이와 허리. 발을 맞추기 전에
export function sway(a, g, { run, wk, ph, D, beat, l }) {
  const t = a.t, stand = (1 - run) * (1 - D) * (1 - l) * (1 - wk);
  if (stand > .01) { const s = drift(t * .35, 2) * stand; g.move('hips', .05 * s, -.05 * stand, 0); g.rot('hips', .03 * stand, 0, .07 * s); g.rot('spineA', .1 * stand, .1 * s, -.1 * s); g.rot('spineB', .1 * stand, 0, .08 * twitch(t * .3, 5, 2) * stand); g.rot('chest', .12 * stand, -.12 * s, .1 * s); }
  if (wk > .01) { const c = sin(ph), h = twitch(a.feet.phase * 2, 9, 3); g.move('hips', .09 * c * wk, (-.07 - .05 * abs(c) - .05 * max(0, h)) * wk, 0); g.rot('hips', .06 * wk, .22 * cos(ph) * wk, (.15 * c + .06 * h) * wk); g.rot('spineA', .1 * wk, -.2 * cos(ph - .5) * wk, -.2 * sin(ph - .35) * wk); g.rot('spineB', .08 * wk, 0, (-.12 * sin(ph - .7) + .12 * h) * wk); g.rot('chest', .1 * wk, -.2 * cos(ph - .9) * wk, .2 * sin(ph - 1) * wk); }
  if (run > .01) { const c = sin(ph), F = flourish(a) * run, h = twitch(a.feet.phase, 3, 3); g.move('hips', .13 * c * run, (-.13 + .17 * abs(cos(ph))) * run, 0); g.rot('hips', (.16 + .08 * cos(ph * 2) - .2 * F) * run, .34 * cos(ph) * run, (.17 * c + .08 * h) * run); g.rot('spineA', (.2 - .3 * F) * run, -.3 * cos(ph - .5) * run, -.24 * sin(ph - .4) * run); g.rot('spineB', (.12 - .38 * F) * run, 0, (.2 * h - .12 * c) * run); g.rot('chest', (.16 - .3 * F + .1 * cos(ph * 2 - 1)) * run, -.36 * cos(ph - .9) * run, .2 * sin(ph - 1.1) * run); g.rot('neck', (-.2 + .1 * F) * run, 0, .25 * sin(ph - 1.6) * run); }
  if (D > .01) { const b = floor(beat), u = ease(min(1, (beat - b) * 2.6)), S = n => n % 2 ? 1 : -1, s = mix(S(b - 1), S(b), u), k = twitch(beat / 2, 21, 5), back = ease(clamp(twitch(beat / 4, 33, 4) * 2 - .5)); g.move('hips', .1 * s * D, -.1 * D * (1 - abs(sin(beat * PI)) * .6), 0); g.rot('hips', 0, .3 * k * D, .2 * s * D); g.rot('spineA', -.25 * back * D, .35 * k * D, -.42 * s * D); g.rot('spineB', (-.3 * back + .12) * D, 0, .3 * s * D); g.rot('chest', (-.3 * back + .14) * D, -.6 * k * D, -.32 * s * D); }
}
// 추격하다가 몇 걸음마다 두 팔을 번쩍 들고 몸을 젖힌다 (0~1)
export const flourish = a => { const x = a.t / 3.7 + .3 * sin(a.t * .23), n = floor(x), u = (x - n - .5 - .3 * H(n, 7) * .5) * 3.7; return ease(clamp(u / .28)) * (1 - ease(clamp((u - .75) / .4))); };
// 팔. 몸통이 다 정해진 뒤에
export function arms(a, g, { run, wk, ph, D, beat, gr, l }) {
  const t = a.t, F = flourish(a), free = 1 - gr; g.fk();
  for (const [s, q] of SIDES) {
    const A = ['arm' + s, 'fore' + s], tip = g.b['hand' + s].at, S = g.b['arm' + s].P, z = ph + (q > 0 ? PI + .5 : 0), lag = q < 0 ? 0 : 1.3;
    if (wk > .01) { g.rot('arm' + s, -.75 * sin(z) * wk * free, 0, q * (.1 + .12 * cos(z * 2)) * wk); g.rot('fore' + s, (-.45 - .4 * sin(z - .9)) * wk * free, 0, 0); g.rot('hand' + s, .55 * sin(z - 1.7) * wk, 0, 0); }
    if (run * free > .01) { // 한 팔은 앞을 더듬듯 뻗고, 다른 팔은 머리 위에서 크게 돈다. 걸음의 박자와 조금씩 어긋난다
      const w = z * .5 + lag, T = q < 0 ? vec(S.x - .3 - .45 * cos(w * 1.3), S.y + .35 + .75 * sin(w * 1.3), S.z + .35 + .45 * sin(w * .8)) : vec(S.x + .12 + .35 * sin(w * 1.7), S.y - .25 + .4 * sin(w * 1.1 + 1), S.z + .95 + .25 * sin(w * 2.1)); T.lerp(vec(S.x + q * (.5 + .14 * sin(t * 19 + q)), S.y + .98, S.z - .05 + .12 * sin(t * 17)), F);
      g.fk(); g.reach(A, tip, T, vec(q * .9, .15, -.6), run * free); g.fk(); g.rot('hand' + s, (.55 * sin(w * 2.6) - .3) * run * (1 - F) + .5 * sin(t * 21 + q) * F * run, 0, q * (.4 * sin(w * 2 + 1)) * run); }
    if (D * free > .01) { // 팔꿈치만 줄에 매달린 듯 들리고 아래팔은 힘없이 흔들린다. 네 박자마다 한 팔이 높이 솟는다
      const b = floor(beat), u = ease(min(1, (beat - b) * 2.6)), up = n => ((n >> 1) + (q > 0 ? 1 : 0)) % 2 ? 1 : 0, h = mix(up(b - 1), up(b), u), y = sin(beat * PI + q * 1.2); g.fk(); g.reach(A, tip, vec(S.x + q * mix(.62 + .16 * y, .34 + .1 * y, h), S.y + mix(-.62 - .08 * abs(y), .98, h), S.z + mix(.3 + .2 * y, .12, h)), vec(q * .6, mix(1.6, -.2, h), -.3), D * free); g.fk(); g.rot('hand' + s, mix(.5, -.6, h) * D, 0, q * (.7 * y) * D); }
    if (l < .5 && run < .5 && D < .5 && wk < .5) { const k = (1 - l) * (1 - run) * (1 - D) * (1 - wk) * free; g.rot('arm' + s, (.05 + .06 * drift(t * .5, q)) * k, 0, q * (.02 + .05 * drift(t * .4, q + 3)) * k); g.rot('fore' + s, (-.18 + .1 * twitch(t * .5, q + 11, 3)) * k, 0, 0); g.rot('hand' + s, (.12 + .2 * twitch(t * .7, q + 15, 5)) * k, 0, 0); }
  }
}
// 발견: 걸음이 뚝 멎고, 얼굴이 먼저 플레이어를 향한 뒤 고개가 옆으로 끝까지 꺾인다. 웃는 얼굴은 그대로이고 긴 손가락이 하나씩 접히며 인사한다
export function spot(a, g, s, u) {
  const t = a.t, look = ease(clamp(u / .12)), tilt = ease(clamp((u - .22) / .5)), back = .12 * sin(max(0, u - .72) * 22) * Math.exp(-max(0, u - .72) * 7), hi = ease(clamp((u - .3) / .35)), see = a.aim(g.b.head.P, 1.5); g.rot('hips', 0, 0, -.07 * tilt * s); g.rot('spineB', .1 * s * look, 0, .16 * tilt * s); g.rot('chest', .1 * s * look, 0, .18 * tilt * s); g.rot('neck', 0, 0, .3 * tilt * s); g.fk();
  g.face('head', euler(clamp(see.pitch, -.4, .5) - .08, see.yaw, (1.42 * tilt + back) * 1), s * look); const S = g.b.armR.P; g.reach(['armR', 'foreR'], g.b.handR.at, vec(S.x + .42, S.y + .42 + .03 * sin(t * 5), S.z + .5), vec(1, -.5, -.3), s * hi); g.fk(); g.face('handR', euler(PI - .25, 0, .25 * sin(t * 6.5) * hi), s * hi); for (let i = 0; i < 5; i++) { const w = max(0, sin(t * 9 - i * .8)); g.rot(`fgR${i}a`, -.8 * w * s * hi); g.rot(`fgR${i}b`, -.9 * w * s * hi); }
}
// 몸과 따로 움직이는 것들. 다 정해진 뒤에 (wreck.js의 post, 붙잡는 장면)
export function live(a, g, o = {}) {
  const W = a.wreck, sp = W.sprout ?? 0; if (sp <= .02) return; const t = a.t, k = ease(clamp(sp * 1.5 - .15)), c = a.w.chase, still = frozen(a), fz = still >= 0 ? 1 : 0, stare = o.stare ?? max(fz * ease(clamp((still - .5) / .25)), a.w.spot, a.puppet ? W.gaze ?? 0 : 0), M = a.body.skin.morph, open = max(0, M.u.uJaw.value.x - (M.base?.jaw ?? 0)), calm = 1 - fz;
  // 웃는 입은 가면처럼 그대로인데 눈은 저마다 다른 데를 본다. 노려볼 때는 두 눈이 한꺼번에 플레이어에게 온다
  g.rot('eyeL', (.16 * twitch(t * 1.9, 3, 9) + .03 * twitch(t * 7, 4)) * k * (1 - stare), (.34 * twitch(t * 1.4, 6, 9) + .04 * twitch(t * 9, 5)) * k * (1 - stare) - .08 * stare * k); g.rot('eyeR', (.4 * twitch(t * .9, 13, 3) * (1 - stare) - .4 * stare) * k, (.55 * twitch(t * 1.15, 17, 3) * (1 - stare) - .68 * stare) * k);
  const laugh = max(o.laugh ?? 0, c * (.4 + .6 * flourish(a))) * (.5 + .5 * sin(t * 23)), jaw = open * 2.4 + .16 * laugh + .1 * max(0, twitch(t * .8, 23) - .2) * calm - .05 * fz + (o.jaw ?? 0); g.rot('jaw', jaw * k, .05 * twitch(t * 1.3, 29) * k * calm, .07 * twitch(t * .9, 31, 3) * k * calm);
  for (const [s, q] of SIDES) { const p = max(0, twitch(t * .6, 37 + q, 3)) * calm + .9 * stare; g.move('lip' + s, q * .016 * p * k, .022 * p * k, -.006 * p * k); g.rot('lip' + s, 0, 0, q * (.1 * p + .1 * jaw) * k); g.rot('tuf' + s, (clamp((a.fwd ?? 0) * -.03, -.25, .1) + .05 * drift(t * 1.6, q)) * k, 0, (.07 * drift(t * 1.2, q + 4) - .05 * clamp(a.turn ?? 0, -3, 3) + (q > 0 ? .12 * sin(t * 3.3) : .05 * sin(t * 5.1)) * c) * k); }
  g.rot('nose', .06 * sin(t * 2.3) * k * calm, .1 * twitch(t * 1.1, 41) * k * calm, .12 * twitch(t * .7, 43, 3) * k * calm); g.rot('drum', (a.key ?? 0) * .6 * k);
  // 손가락: 가만히 있을 때는 건반을 치듯 차례로, 쫓을 때는 활짝 폈다 오므린다. 굳으면 멎는다
  for (const [s, q] of SIDES) for (let i = 0; i < 5; i++) { const n = `fg${s}${i}`, th = i ? 0 : .5, tap = max(0, sin(t * (1.7 + .25 * q) + i * 1.05 + 2 * twitch(t * .3, q * 5))) ** 2, odd = twitch(t * .8 + i * .31, i * 7 + q * 3, 7), run = .5 + .5 * sin(t * 6.7 + i * .9 + q); const x = mix((-.38 * tap - .22 * max(0, odd)) * calm, mix(.3, -.45, run), c) * (1 - th), y = mix((-.45 * tap + .25 * odd) * calm, mix(.12, -.8, run), c) * (1 - th), z = q * (i - 2) * .07 * (c * (1 - run) + .4 * fz); const w = k * (1 - .85 * a.w.spot * (q > 0 ? 1 : 0)) * (1 - (o.hands ?? 0)); g.rot(n + 'a', x * w, 0, z * w); g.rot(n + 'b', y * w); }
  g.fk();
}
