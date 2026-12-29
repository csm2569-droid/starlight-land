// 뭉치의 배에서 자란 손. 몸의 걸음이나 고개와 상관없이 저 혼자 움직인다
//   큰 손(little, lit1, lit2, dig0~4), 땅을 끄는 가는 팔(twin0~2), 가장자리를 붙잡은 손들(gripL, gripR), 등에서 솟은 손가락(crest)
//   wreck.lunge = 변이 장면에서 손을 앞으로 내뻗는 정도 (morphosis.js)
//   k = 다 자란 정도(0~1, wreck.sprout). 0이면 배의 틈에 매달린 작은 손이고, 그때도 다친 뒤에는 손가락이 저마다 까딱인다. 시각만으로 정해지므로 변이 장면에서도 그대로 쓴다
import { clamp, drift, ease, euler, mix, vec } from './rig.js';
const { sin, cos, PI, max, min, floor, hypot, atan2 } = Math, H = (n, s) => { const v = sin(n * 91.7 + s) * 43758.5; return (v - floor(v)) * 2 - 1; };
const twitch = (t, s, k = 6) => { const n = floor(t); return mix(H(n - 1, s), H(n, s), ease(min(1, (t - n) * k))); };
export function brood(a, g) {
  const W = a.wreck, k = W.sprout ?? 0, t = a.t, hurt = clamp(W.of('body') - .95), w = ease(clamp(k * 1.15 - .1)); if (hurt <= 0 && k <= 0) return;
  // 작은 손: 손목이 돌고 손가락이 하나씩 펴졌다 오므라든다
  const s = hurt * (1 - w); if (s > .01) { g.rot('little', -.35 * s + .25 * s * twitch(t * .9, 3), .5 * s * twitch(t * .7, 5), .3 * s * drift(t * 1.7, 2)); g.rot('lit1', -.4 * s * (.5 + .5 * twitch(t * 1.2, 9)), 0, .3 * s * twitch(t * .8, 11)); g.rot('lit2', .3 * s * twitch(t * 1.6, 13), .5 * s * drift(t * 1.4, 7), 0); }
  const push = a.puppet ? W.lunge ?? 0 : 0, c = max(ease(a.w.chase) * (1 - a.w.grab), min(1, push)), walk = a.w.walk * (1 - c), ph = a.feet.phase * PI * 2, still = (1 - c) * (1 - walk);
  for (let i = 0; i < 5; i++) { // 엄지까지 다섯. 걸을 때는 땅을 두드리고, 쫓을 때는 활짝 폈다가 움켜쥔다
    const tap = max(0, sin(t * (2.1 + .5 * walk) + i * 1.25 + 2 * twitch(t * .5, i))) ** 2, q = .5 + .5 * sin(t * 6.2 + i * .85), z = .16 * twitch(t * 1.7 + i * .37, i * 7), live = .35 * s + w, A = mix(-.42 * tap, mix(-.62, .12, q), c) + z, B = mix(.4 * tap, mix(-.7, .25, q), c) + z;
    g.rot(`dig${i}a`, A * live, (i < 4 ? (i - 1.5) * .13 : .2) * mix(.3, 1 - q, c) * live, 0); g.rot(`dig${i}b`, B * live);
  }
  g.fk(); if (w < .004) return;
  const p = a.s.target && !a.puppet ? a.local(a.s.target) : null, d = p ? hypot(p.x, p.z) : 9, yaw = p ? clamp(atan2(p.x, p.z), -.65, .65) : 0;
  // 멈춰 있을 때는 땅을 더듬고, 걸을 때는 몸이 기우는 반대쪽으로 끌려가고, 쫓을 때는 플레이어 쪽으로 뻗는다. 가까우면 닿기 전에 접는다
  const feel = ease(clamp(twitch(t * .22, 31, 2) * 2 - .3)) * still, T = vec(-.04 + .42 * twitch(t * .55, 17, 1.6) * still * (.35 + .65 * feel) - .36 * sin(ph) * walk, .54 + .05 * sin(t * 1.3) + .5 * feel + .2 * max(0, sin(ph + 1)) * walk, 1.34 + .12 * drift(t * .9, 4) - .2 * cos(ph) * walk);
  if (c > 0) { const near = 1 - ease(clamp((d - 1.9) / .9)), far = clamp(d - 1.75, .8, 1.62) + .16 * sin(t * 3.1) * (1 - near), y = mix(clamp(p ? p.y * .55 : 1, .85, 1.25), .5, near); T.lerp(vec(sin(yaw) * far + .16 * sin(t * 2.3), y + .2 * sin(t * 1.9 + 1), cos(yaw) * far), c); }
  // 붙잡는 장면: 아래에서 솟아 활짝 폈다가, 마지막에는 눈앞에서 움켜쥔다
  const Z = a.w.grab > .3 ? W.snatch : null; if (Z) { const up = ease(clamp(Z.u / .35 + .2)), hit = Z.kill ? ease(clamp((Z.u - 1.1) / .35)) : 0, F = g.b.head.P; T.set(.1, .5, 1.15).lerp(vec(F.x + .46 - .3 * hit + .05 * sin(t * 9), F.y - .66 + .1 * hit + .05 * sin(t * 13), F.z + .62 + .22 * hit), up * Z.k); g.fk(); for (let i = 0; i < 5; i++) { g.rot(`dig${i}a`, mix(-.35, .45, hit) * up + .12 * sin(t * 17 + i * 2)); g.rot(`dig${i}b`, mix(-.45, .5, hit) * up + .12 * sin(t * 15 + i * 3)); } }
  g.long('little', 1 + .16 * c * w); g.long('lit1', 1 + .14 * c * w); g.reach(['little', 'lit1'], g.b.lit2.at, T, vec(.45, .55, -.1), w); g.fk();
  g.face('lit2', Z ? euler(-1.15 + .15 * sin(t * 11), -.1, .2 * sin(t * 7)) : euler(mix(.06 * sin(t * 1.3) - .35 * feel, -.5 + .3 * sin(t * 2.7), c), yaw * c + .3 * twitch(t * .8, 41) * still - .3 * sin(ph) * walk, .22 * twitch(t * .6, 23) + .3 * sin(t * 3.7) * c), w);
  { const up = max(0, sin(ph + 2.2)) * walk, U = vec(.27 + .08 * twitch(t * .7, 51), .16 + .14 * up, 1.06 + .24 * cos(ph + 2.2) * walk); if (c > 0) U.lerp(vec(.42 + .1 * sin(t * 4.1), .62 + .22 * sin(t * 5.3), 1.12 + .12 * sin(t * 4.6)), c); g.fk(); g.reach(['twin0', 'twin1'], g.b.twin2.at, U, vec(.6, .5, .2), w); g.fk(); g.face('twin2', euler(-.7 * c + .3 * sin(t * 7) * c - .4 * up, .3 * twitch(t * 1.1, 57), 0), w); }
  const pull = max(0, twitch(t * .8, 61)) * (1 + .6 * c); g.rot('gripL', 0, -.1 * pull * w, .05 * drift(t * 2.1, 3) * w); g.rot('gripR', 0, .1 * max(0, twitch(t * .7, 67)) * (1 + .6 * c) * w, .05 * drift(t * 1.9, 8) * w); g.rot('crest', (.1 * sin(t * 1.1) + .16 * twitch(t * .6, 71) + .14 * sin(t * 6.1) * c) * w, 0, .08 * drift(t * .8, 6) * w);
  g.fk();
}
