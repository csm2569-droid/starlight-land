// 환상의 회전목마에 매달린 탈것 열여덟: 저마다 다른 말 열두 마리, 마차 두 대, 어린이용 동물 네 마리
// 앞(+z)을 보고 원점에 선 모양으로 만든다. 놓는 자리와 움직임은 world/carousel.js와 play/carousel.js가 맡는다
// 정상과 폐허는 같은 부품이다. 폐허에만 있는 것(깨진 자리, 커진 눈동자, 드러난 이)은 only('ruin')으로 표시한다
import { Local, Structure } from './parts.js';
import { star3, moon3 } from './gate.js';

const { PI, sin, cos, max, min, hypot, abs } = Math, TAU = PI * 2;
const CER = { mat: 'ceramic' }, PAINT = { mat: 'paint' }, CLOTH = { mat: 'fabric' }, RUST = { mat: 'rust' }, HAIR = { mat: 'ceramic' }, GOLD = 0xc39a44, INK = 0x17110f;
const arc = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i));

// 다리 자세. [앞왼, 앞오, 뒤왼, 뒤오] = [허벅지 각도, 무릎에서 꺾이는 각도]. 앞으로 내밀면 +
const POSE = {
  leap: { legs: [[1.05, -1.7], [.62, -1.35], [-.78, .42], [-.5, .3]], pitch: -.06 },
  trot: { legs: [[.75, -1.25], [-.12, -.1], [-.55, .2], [.22, .1]], pitch: 0 },
  gallop: { legs: [[1.3, -.62], [.95, -.4], [-1.0, .5], [-.72, .62]], pitch: .02 },
  stand: { legs: [[.03, 0], [.42, -.95], [-.1, .16], [.1, .12]], pitch: 0 },
  rear: { legs: [[1.25, -1.75], [.92, -1.5], [-.1, .34], [.16, .2]], pitch: -.4 },
  bow: { legs: [[.95, -.35], [.16, -.12], [-.32, .3], [-.12, .18]], pitch: .09 },
};
/* 말 한 마리의 설정
   k 크기, coat 털색, mane 갈기색, pose 자세, neck 목을 숙인 정도, turn 고개를 돌린 정도, style 갈기 모양, tail 꼬리 모양
   saddle 안장 종류, cloth 안장 덮개색, trim 가장자리색, bridle 고삐색, extra 덧붙는 장식 */
export const HORSES = {
  white: { k: 1.16, coat: 0xefe9dc, mane: 0xe6d6b4, pose: 'leap', neck: 0, style: 'flow', tail: 'flow', saddle: 'classic', cloth: 0xd0788c, trim: GOLD, bridle: 0xb85068, extra: ['rosette'] },
  star: { k: 1.12, coat: 0xa9bcd8, mane: 0x4a5a9c, pose: 'trot', neck: .1, style: 'wave', tail: 'braid', saddle: 'star', cloth: 0x34467e, trim: 0xe0c060, bridle: 0x3a4c8c, extra: ['crescent', 'stars'] },
  royal: { k: 1.26, coat: 0xf3e6c6, mane: 0xc39a44, pose: 'stand', neck: -.1, style: 'braids', tail: 'braid', saddle: 'royal', cloth: 0x8a2438, trim: GOLD, bridle: GOLD, extra: ['crown', 'armor', 'jewels'] },
  pegasus: { k: 1.18, coat: 0xf6f3ee, mane: 0xbfd4ea, pose: 'gallop', neck: .05, style: 'flow', tail: 'plume', saddle: 'cloud', cloth: 0x8fb4d6, trim: 0xe8e2d2, bridle: 0x7fa6cc, extra: ['wings'] },
  mane: { k: 1.2, coat: 0x6a4230, mane: 0xe4c890, pose: 'trot', neck: .3, style: 'long', tail: 'long', saddle: 'classic', cloth: 0x4a6c4c, trim: 0xd8b866, bridle: 0x35502f, extra: ['feather'] },
  knight: { k: 1.24, coat: 0x9ea2a6, mane: 0x4b4c54, pose: 'bow', neck: .42, style: 'cropped', tail: 'knot', saddle: 'royal', cloth: 0x3f5f8c, trim: 0xc8ccd0, bridle: 0x5c6470, extra: ['mask', 'dapple', 'armor'] },
  rose: { k: 1.1, coat: 0xecc0c4, mane: 0xf6e8dc, pose: 'leap', neck: -.05, style: 'curl', tail: 'curl', saddle: 'petal', cloth: 0xc85a78, trim: 0xf2dcc4, bridle: 0x9c3c58, extra: ['roses'] },
  sea: { k: 1.14, coat: 0x86b9bc, mane: 0xe8f0ea, pose: 'gallop', neck: .15, style: 'wave', tail: 'wave', saddle: 'shell', cloth: 0x2f7078, trim: 0xf0d8b8, bridle: 0x2c6a70, extra: ['pearls'] },
  rearing: { k: 1.02, coat: 0xd8a860, mane: 0xf4ead2, pose: 'rear', neck: -.2, style: 'flow', tail: 'plume', saddle: 'classic', cloth: 0x7a4a8c, trim: GOLD, bridle: 0x5c346c, extra: ['bells'] },
  chestnut: { k: 1.0, coat: 0x94482c, mane: 0x3a1c14, pose: 'trot', neck: .2, style: 'braids', tail: 'knot', saddle: 'star', cloth: 0xe2c88c, trim: 0x9c3040, bridle: 0x2a1a16, extra: ['blaze', 'socks'] },
  night: { k: 1.06, coat: 0x2b2d3a, mane: 0x8c94c4, pose: 'gallop', neck: .1, style: 'wave', tail: 'long', saddle: 'cloud', cloth: 0x56407c, trim: 0xc8ccec, bridle: 0x6c70a0, extra: ['stars', 'horn'] },
  pony: { k: .84, coat: 0xf2e2d0, mane: 0xd89aa8, pose: 'stand', neck: .1, style: 'curl', tail: 'curl', saddle: 'petal', cloth: 0x7aa2c2, trim: 0xf2dcc4, bridle: 0x5a86ac, extra: ['feather', 'socks', 'short'] },
};

// 몸 전체를 기울이고 키우는 좌표 변환. L의 도형 함수를 감싼다
class Frame {
  constructor(L, k, pitch = 0, py = 1.2, pz = 0) { Object.assign(this, { L, k, c: cos(pitch), n: sin(pitch), py, pz, hc: 1, hn: 0 }); }
  p([x, y, z]) { const v = y - this.py, w = z - this.pz; return [x * this.k, (this.py + v * this.c - w * this.n) * this.k, (this.pz + v * this.n + w * this.c) * this.k]; }
  loft(pts, r, col, o = {}) { this.L.loft(pts.map(q => this.p(q)), (Array.isArray(r) ? r : pts.map(() => r)).map(v => v * this.k), col, o); return this; }
  limb(a, b, r0, r1, col, o) { this.L.limb(this.p(a), this.p(b), r0 * this.k, r1 * this.k, col, o); return this; }
  ball(x, y, z, r, col, o) { this.L.ball(...this.p([x, y, z]), r * this.k, col, o); return this; }
  poly(pts, col, o) { this.L.poly(pts.map(q => this.p(q)), col, o); return this; }
  grid(pts, n, col, o) { this.L.grid(pts.map(q => this.p(q)), n, col, o); return this; }
  star(x, y, z, r, col, side = 1, o = PAINT) { const c = this.p([x, y, z]), R = r * this.k; for (let i = 0; i < 10; i++) { const P = j => { const a = PI / 2 + j / 10 * TAU, q = j % 2 ? R * .45 : R; return [c[0], c[1] + sin(a) * q, c[2] + cos(a) * q]; }, a = P(i), b = P(i + 1), t = [c[0] + side * R * .34, c[1], c[2]]; this.L.poly(side > 0 ? [b, a, t] : [a, b, t], col, o); } return this; }   // 옆구리에 붙는 별
  only(w, fn) { this.L.only(w, () => fn(this)); return this; }
}
const gem = (F, x, y, z, r, col) => F.ball(x, y, z, r, col, { mat: 'glass', seg: 7, sx: .7 }), WITH = (o, n) => o.extra?.includes(n);

/* 말의 몸. 목 아래까지. 돌려주는 값은 목이 붙는 자리(머리 구조물의 축) */
export function horseBody(L, o) {
  const P = POSE[o.pose], F = new Frame(L, o.k, P.pitch), short = WITH(o, 'short') ? .8 : 1, coat = o.coat, c12 = { ...CER, seg: 14 };
  F.loft([[0, 1.24, -.98], [0, 1.3, -.88], [0, 1.31, -.64], [0, 1.25, -.3], [0, 1.2, .02], [0, 1.23, .3], [0, 1.32, .54], [0, 1.42, .68]], [.06, .25, .345, .315, .3, .335, .29, .14], coat, { ...c12, seg: 16, flat: .92 });
  for (const e of [-1, 1]) { F.ball(e * .16, 1.24, -.62, .27, coat, { ...c12, sy: 1.15, sx: .85 }).ball(e * .16, 1.22, .42, .225, coat, { ...c12, sy: 1.25, sx: .8 }).ball(e * .09, 1.18, .6, .15, coat, { ...c12, sy: 1.1 }); }   // 엉덩이, 어깨, 가슴 근육
  F.loft([[0, 1.02, .5], [0, .93, .2], [0, .92, -.2], [0, 1.0, -.55]], [.12, .2, .2, .13], coat, { ...c12, seg: 10 });
  P.legs.forEach(([a, b], i) => { // 다리: 허벅지, 무릎, 정강이, 발목, 발굽
    const front = i < 2, e = i % 2 ? 1 : -1, x = e * (front ? .17 : .18), y = front ? 1.12 : 1.16, z = front ? .44 : -.66, U = (front ? .43 : .46) * short, V = (front ? .42 : .45) * short, d = q => [sin(q), -cos(q)], [ux, uy] = d(a), [vx, vy] = d(a + b), k = [y + uy * U, z + ux * U], f = [k[0] + vy * V, k[1] + vx * V], hb = a + b + (front ? -.35 : .3), [hx, hy] = d(hb), h = [f[0] + hy * .12, f[1] + hx * .12], ho = [h[0] + hy * .12, h[1] + hx * .12], sock = WITH(o, 'socks') ? 0xf0e6d4 : coat;
    const crack = (o.k * 100 | 0) % 4 === i, body = () => { F.loft([[x, y + .12, z], [x, (y + k[0]) / 2 + .04, (z + k[1]) / 2], [x, k[0], k[1]], [x, (k[0] + f[0]) / 2, (k[1] + f[1]) / 2], [x, f[0], f[1]], [x, h[0], h[1]]], [.17, .13, .075, .052, .052, .062], coat, { ...CER, seg: 10 }); F.ball(x, k[0], k[1], .075, coat, { ...CER, seg: 9 }); if (sock !== coat) F.loft([[x, (k[0] + f[0]) / 2, (k[1] + f[1]) / 2], [x, f[0], f[1]], [x, h[0], h[1]]], [.056, .057, .066], sock, { ...CER, seg: 9 }); if (WITH(o, 'mask') || o.style === 'long') F.loft([[x, f[0] + .05, f[1]], [x, f[0] - .04, f[1] - hx * .02], [x, h[0] - .03, h[1] - .02]], [.05, .1, .07], o.mane, { ...HAIR, seg: 8 }); F.limb([x, h[0], h[1]], [x, ho[0], ho[1]], .064, .085, o.trim === GOLD || o.style === 'braids' ? GOLD : 0x3a2c26, { ...PAINT, seg: 10 }); };
    if (crack) { F.only('bloom', body); F.only('ruin', () => { F.loft([[x, y + .12, z], [x, (y + k[0]) / 2 + .04, (z + k[1]) / 2], [x, k[0], k[1]]], [.17, .13, .07], coat, { ...CER, seg: 10 }).limb([x, k[0], k[1]], [x, k[0] + vy * .22, k[1] + vx * .22], .02, .018, 0x4a3a30, RUST); }); } else body();   // 폐허에서는 한 다리가 무릎 아래에서 부러져 철심만 남았다
  });
  if (WITH(o, 'dapple')) for (let i = 0; i < 26; i++) { const a = i * 2.4, u = -.8 + (i * 7 % 26) / 26 * 1.35, e = i % 2 ? 1 : -1, t = .35 + (i * 5 % 9) / 9 * 1.1; F.ball(e * sin(t) * .325, 1.26 + cos(t) * .31, u, .035 + (i % 3) * .013, 0xc6cacc, { ...CER, seg: 7, sx: .4 }); }
  tail(F, o); saddle(F, o); strap(F, o);
  if (WITH(o, 'wings')) for (const e of [-1, 1]) wing(F, e, o);
  if (WITH(o, 'stars')) for (const e of [-1, 1]) for (const [y, z, r] of [[1.42, -.72, .075], [1.2, -.82, .05], [1.12, -.6, .06], [1.3, .56, .05]]) F.star(e * (.3 + (z > 0 ? -.06 : .03)), y, z, r, 0xe8cc70, e);
  F.only('ruin', () => { // 벗겨지고 갈라진 칠
    for (let i = 0; i < 9; i++) { const e = i % 2 ? 1 : -1, z = -.8 + (i * 5 % 9) * .16, t = .5 + (i * 7 % 5) * .24, x0 = e * sin(t) * .325, y0 = 1.25 + cos(t) * .325; F.loft([[x0, y0, z], [x0 + e * .006, y0 - .07, z + .05], [x0 + e * .004, y0 - .13, z + .01], [x0 - e * .004, y0 - .2, z + .06]], [.004, .011, .008, .003], INK, { mat: 'concrete', seg: 4 }); if (i % 3 === 0) F.ball(x0 * .97, y0 - .04, z + .12, .07, 0x6a5a4a, { mat: 'wood', seg: 7, sx: .28, sy: .7 }); }
  });
  return F.p([0, 1.36, .5]);
}

function tail(F, o) {
  const c = { ...HAIR, seg: 8 }, m = o.mane, A = [0, 1.36, -.94], N = { flow: 5, plume: 6, wave: 5, long: 6, curl: 5 }[o.tail];
  if (o.tail === 'braid') { F.loft([A, [0, 1.38, -1.1], [0, 1.2, -1.24], [0, .92, -1.26], [0, .66, -1.2]], [.05, .085, .08, .065, .03], m, c); for (let i = 0; i < 7; i++) { const t = i / 6; F.ball((i % 2 ? .02 : -.02), 1.3 - t * .6, -1.2 - sin(t * PI) * .07, .085 - t * .03, m, { ...HAIR, seg: 8, sy: .7 }); } F.ball(0, .72, -1.22, .06, o.trim, { ...PAINT, seg: 8 }); return; }
  if (o.tail === 'knot') { F.loft([A, [0, 1.42, -1.08], [0, 1.3, -1.2], [0, 1.1, -1.18]], [.05, .1, .09, .05], m, c).ball(0, 1.36, -1.13, .1, o.bridle, { ...CLOTH, seg: 9, sy: .7 }); for (const e of [-1, 1]) F.loft([[0, 1.34, -1.16], [e * .1, 1.3, -1.24], [e * .13, 1.12, -1.26]], [.02, .035, .012], o.bridle, { ...CLOTH, seg: 5 }); return; }
  for (let i = 0; i < N; i++) { const e = i - (N - 1) / 2, L = { flow: .85, plume: .7, wave: .95, long: 1.18, curl: .62 }[o.tail], up = o.tail === 'plume' ? .22 : o.pose === 'gallop' ? .1 : .02, back = o.pose === 'gallop' || o.tail === 'plume' ? .45 : .22, w = o.tail === 'curl' ? 5 : 3.4; F.loft(arc(8, t => [e * (.03 + t * .05) + sin(t * w + i) * .05 * t, 1.36 + up * sin(t * PI * .7) - L * t ** 1.5 * .9, -.94 - back * sin(t * 1.5) - (o.tail === 'curl' ? sin(t * 7) * .06 : sin(t * 4 + i * .7) * .05) * t]), arc(8, t => .035 + sin(min(1, t * 1.25) * PI) * .055 * (1 - t * .4) + .004), m, c); }
}
// 안장: 덮개, 앉는 자리, 가장자리 장식이 종류마다 다르다
function saddle(F, o) {
  const T = o.trim, y0 = 1.23, R = .34, Z = [-.52, .22], at = (a, z, r = R) => [sin(a) * r, y0 + cos(a) * r * .97, z], hem = (z0, z1, A, col, r, n = 9, wave = 0) => { const g = []; for (const z of [z1, (z0 + z1) / 2, z0]) for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * 2 * A, k = abs(a) > A * .8 ? 1 : 1 + 0 * wave; g.push(at(a * k, z, r + (abs(a) > 1.4 ? .015 : 0))); } F.grid(g, n, col, CLOTH); };
  hem(Z[0] - .05, Z[1] + .05, 1.62, T, R + .008, 11); hem(Z[0], Z[1], 1.5, o.cloth, R + .02, 11);
  if (o.saddle === 'star') for (const e of [-1, 1]) { F.star(e * .372, 1.2, -.16, .15, T, e).star(e * .36, 1.36, .1, .06, T, e).star(e * .36, 1.36, -.42, .06, T, e); }
  if (o.saddle === 'royal') for (const e of [-1, 1]) { for (let i = 0; i < 6; i++) { const z = Z[0] + .05 + i * .128; F.ball(e * .38, 1.17, z, .028, T, { ...PAINT, seg: 7 }).loft([[e * .385, 1.15, z], [e * .39, 1.06, z], [e * .385, 1.02, z]], [.012, .03, .004], T, { ...CLOTH, seg: 6 }); } for (const [z, col] of [[-.34, 0x3a6aa8], [-.15, 0xb03048], [.04, 0x3a6aa8]]) { F.ball(e * .368, 1.34, z, .045, T, { ...PAINT, seg: 9, sx: .5 }); gem(F, e * .385, 1.34, z, .03, col); } }
  if (o.saddle === 'petal') for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const z = Z[0] + .08 + i * .15; F.ball(e * .375, 1.12 - (i % 2) * .03, z, .085, i % 2 ? T : o.cloth, { ...CER, seg: 9, sx: .3, sy: 1.15 }); }
  if (o.saddle === 'shell') for (const e of [-1, 1]) for (let i = 0; i < 7; i++) { const a = -1.1 + i * .366; F.loft([[e * .375, 1.38, -.15], [e * .395, 1.38 - cos(a) * .16, -.15 + sin(a) * .16], [e * .38, 1.38 - cos(a) * .27, -.15 + sin(a) * .27]], [.012, .036, .02], i % 2 ? T : 0xe8b8a0, { ...CER, seg: 6 }); }
  if (o.saddle === 'cloud') for (const e of [-1, 1]) for (const [y, z, r] of [[1.12, -.4, .08], [1.09, -.27, .1], [1.12, -.12, .095], [1.1, .02, .085], [1.14, .13, .06]]) F.ball(e * .37, y, z, r, T, { ...CER, seg: 9, sx: .35 });
  if (o.saddle === 'classic') for (const e of [-1, 1]) F.loft(arc(12, t => [e * (.375 + .004), 1.14 - abs(sin(t * PI * 4)) * .05, Z[0] + t * (Z[1] - Z[0])]), .016, T, { ...PAINT, seg: 5 });
  const s = { classic: 0x7a3a28, star: 0x2c3a6c, royal: 0xa83048, petal: 0xe4a0ac, shell: 0xe8c8a8, cloud: 0xf0ece2 }[o.saddle], S = o.saddle === 'star' ? T : o.saddle === 'cloud' ? o.cloth : s; F.loft([[0, 1.62, -.5], [0, 1.6, -.36], [0, 1.565, -.18], [0, 1.58, 0], [0, 1.66, .13]], [.1, .2, .19, .15, .05], S, { ...CLOTH, seg: 12, flat: .42 });   // 앉는 자리
  F.loft(arc(8, t => { const a = (t - .5) * 2.3; return [sin(a) * .25, 1.52 + cos(a) * .17, -.49 - cos(a) * .05]; }), arc(8, t => .024 + sin(t * PI) * .03), o.saddle === 'royal' ? T : s, { ...CER, seg: 8 }); F.loft([[0, 1.58, .12], [0, 1.7, .17], [0, 1.77, .16]], [.05, .032, .045], T, { ...PAINT, seg: 8 });
  for (const e of [-1, 1]) { const down = () => F.limb([e * .37, 1.36, -.05], [e * .4, .98, .02], .014, .014, 0x4a2c22, { ...CLOTH, seg: 5 }).loft(arc(8, t => [e * .4 + 0, .93 - cos(t * TAU) * .055, .02 + sin(t * TAU) * .05]), .011, T, { ...PAINT, seg: 5 }); if (e > 0) down(); else { F.only('bloom', down); F.only('ruin', () => F.limb([e * .37, 1.36, -.05], [e * .385, 1.16, -.02], .014, .01, 0x3a241c, { ...CLOTH, seg: 5 })); } }   // 등자. 폐허에서는 한쪽이 끊어졌다
  F.only('ruin', () => { F.loft([[.12, 1.655, -.34], [.02, 1.64, -.24], [-.08, 1.63, -.27]], [.012, .024, .006], 0xd8ccb0, { ...CLOTH, seg: 5 }).loft([[-.1, 1.64, -.08], [0, 1.625, -.13], [.1, 1.625, -.06]], [.006, .02, .008], INK, { ...CLOTH, seg: 5 }); });
}
// 가슴띠와 엉덩이띠, 거기에 달린 장식
function strap(F, o) {
  const T = o.trim; F.loft(arc(12, t => { const a = -1.95 + t * 3.9; return [sin(a) * .315, 1.29 - cos(a) * .24 + .02, .46 + cos(a) * .2]; }), .024, o.bridle, { ...CLOTH, seg: 6 }).loft(arc(10, t => { const a = -1.9 + t * 3.8; return [sin(a) * .33, 1.3 - cos(a) * .05, -.62 - cos(a) * .36]; }), .02, o.bridle, { ...CLOTH, seg: 6 });
  const row = fn => { for (let i = 0; i < 7; i++) { const a = -1.35 + i * .45; fn(sin(a) * .33, 1.29 - cos(a) * .24 + .02, .47 + cos(a) * .22, i, a); } };
  if (WITH(o, 'armor')) { F.loft([[0, 1.5, .62], [0, 1.3, .77], [0, 1.08, .72]], [.12, .22, .06], T, { ...PAINT, seg: 12, flat: .35 }); gem(F, 0, 1.3, .86, .05, o.extra.includes('crown') ? 0xb03048 : 0x3a6aa8); for (const e of [-1, 1]) F.loft([[e * .3, 1.42, .4], [e * .34, 1.2, .42], [e * .28, 1.02, .46]], [.06, .13, .03], T, { ...PAINT, seg: 9, flat: .4 }); }
  else if (WITH(o, 'roses')) row((x, y, z, i) => { F.ball(x, y, z, .062, i % 2 ? 0xf6e0d8 : 0xc84868, { ...CER, seg: 8 }).ball(x, y + .01, z + .03, .034, i % 2 ? 0xe8b8b8 : 0x9c2c48, { ...CER, seg: 6 }); if (i < 6) F.ball(x * .9 + .02, y - .05, z, .03, 0x4a7a44, { ...CER, seg: 5, sy: .5 }); });
  else if (WITH(o, 'bells')) row((x, y, z) => F.ball(x, y - .05, z, .042, GOLD, { ...PAINT, seg: 8 }).limb([x, y, z], [x, y - .03, z], .012, .012, GOLD, { ...PAINT, seg: 5 }));
  else if (WITH(o, 'pearls')) row((x, y, z, i) => F.ball(x, y - (i === 3 ? .02 : 0), z, i === 3 ? .07 : .04, i === 3 ? 0xe8b8a0 : 0xf6f0e6, { ...CER, seg: 8 }));
  else if (WITH(o, 'crescent')) { const q = F.p([0, 1.1, .74]); moon3(F.L, q[0], q[1], q[2], .1 * F.k, 0xe8cc70); row((x, y, z, i) => i !== 3 && F.ball(x, y, z, .022, 0xe8cc70, { ...PAINT, seg: 6 })); }
  else row((x, y, z, i) => { F.loft([[x, y, z], [x * 1.02, y - .08, z + .01], [x, y - .13, z]], [.01, .026, .003], i % 2 ? T : o.cloth, { ...CLOTH, seg: 5 }); });
  if (WITH(o, 'rosette')) for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; F.ball(e * .3, 1.33 + cos(a) * .055, .52 + sin(a) * .055, .03, i % 2 ? 0xf4e4c8 : o.cloth, { ...CLOTH, seg: 6, sx: .5 }); }
}
// 날개: 어깨에서 뒤로 펼쳐진 세 겹의 깃
function wing(F, e, o) {
  const root = [e * .3, 1.42, .28]; F.loft([[e * .24, 1.4, .34], [e * .46, 1.72, .22], [e * .62, 2.06, -.06], [e * .66, 2.2, -.36]], [.08, .09, .06, .02], 0xf6f3ee, { ...CER, seg: 9 });
  const quill = (t, len, w, col, off, ph) => { const b = [e * (.26 + t * .4), 1.42 + t * .74 - off, .28 - t * .46], a = -.35 + t * .95; const go = () => F.loft([b, [b[0] + e * len * .16, b[1] + sin(a) * len * .4, b[2] - cos(a) * len * .5], [b[0] + e * len * .22, b[1] + sin(a) * len * .72 - .02, b[2] - cos(a) * len]], [w * .6, w, .006], col, { ...CER, seg: 7, flat: .22 }); ph ? F.only(ph, go) : go(); };
  for (let i = 0; i < 9; i++) quill(i / 8, .78 + i * .045, .085, i % 2 ? 0xdfe9f4 : 0xf2f4f6, .02, e < 0 && (i === 3 || i === 4 || i === 7) ? 'bloom' : null); for (let i = 0; i < 7; i++) quill(i / 7, .5, .07, 0xbcd2ea, -.02); for (let i = 0; i < 6; i++) quill(i / 6.4, .28, .055, 0xf6f3ee, -.05);
  F.star(e * .43, 1.5, .2, .06, GOLD, e);
}

/* 목과 머리. 축은 horseBody가 돌려준 자리. 좌표는 몸과 같은 틀(원점 = 발밑)을 쓴다 */
export function horseHead(L, o) {
  const P = POSE[o.pose], F = new Frame(L, o.k, P.pitch), B = [1.36, .5], q = o.neck, C = cos(q), N = sin(q), T = o.turn ?? 0, c = { ...CER, seg: 14 };
  const n = (x, y, z) => { const v = y - B[0], w = z - B[1]; return [x, B[0] + v * C - w * N, B[1] + v * N + w * C]; };   // 목을 숙인다
  const H = [2.12, .98], hq = -q * .55 - P.pitch * .7, hc = cos(hq), hn = sin(hq), h = (x, y, z) => { const v = y - H[0], w = z - H[1]; return n(x, H[0] + v * hc - w * hn, H[1] + v * hn + w * hc); };   // 머리는 목과 반대로 조금 든다
  F.loft([n(0, 1.26, .42), n(0, 1.42, .54), n(0, 1.66, .7), n(0, 1.92, .84), n(0, 2.1, .93), n(0, 2.22, .97)], [.24, .275, .215, .168, .142, .09], o.coat, { ...c, flat: .82 });
  F.loft([h(0, 2.24, .92), h(0, 2.21, 1.02), h(0, 2.1, 1.17), h(0, 1.97, 1.33), h(0, 1.86, 1.46), h(0, 1.8, 1.53), h(0, 1.77, 1.55)], [.09, .152, .148, .112, .1, .078, .02], o.coat, { ...c, flat: .92 });
  for (const e of [-1, 1]) F.ball(...h(e * .055, 2.04, 1.1), .118, o.coat, { ...c, sy: 1.15, sx: .75 }).ball(...h(e * .045, 1.855, 1.5), .05, o.coat, { ...c, seg: 8 }); F.loft([h(0, 1.9, 1.36), h(0, 1.8, 1.44), h(0, 1.775, 1.49)], [.07, .062, .03], o.coat, { ...c, seg: 8 });
  if (WITH(o, 'blaze')) F.loft([h(0, 2.2, 1.12), h(0, 2.08, 1.26), h(0, 1.95, 1.42)], [.03, .045, .03], 0xf4ead8, { ...c, seg: 8, flat: .5 });
  for (const e of [-1, 1]) { // 귀, 눈, 코, 입
    const ear = () => F.loft([h(e * .075, 2.28, .97), h(e * .1, 2.38, .97), h(e * .095, 2.5, 1.0)], [.045, .046, .005], o.coat, { ...CER, seg: 8 }).loft([h(e * .085, 2.31, 1.005), h(e * .1, 2.39, 1.01), h(e * .096, 2.46, 1.018)], [.02, .024, .004], 0xd89a94, { ...CER, seg: 6 }); if (e > 0 || o.k > 1.15) ear(); else F.only('bloom', ear);
    F.ball(...h(e * .125, 2.135, 1.135), .047, 0xf6f2ea, { ...CER, seg: 12, sx: .6 }); F.only('bloom', () => { F.ball(...h(e * .148, 2.133, 1.14), .032, o.coat === 0x2b2d3a ? 0x6c80c8 : 0x5a3a22, { ...CER, seg: 10, sx: .42 }).ball(...h(e * .158, 2.133, 1.143), .02, INK, { mat: 'glass', seg: 8, sx: .4 }).ball(...h(e * .163, 2.145, 1.152), .008, 0xffffff, { ...CER, seg: 5 }).loft([h(e * .13, 2.178, 1.09), h(e * .15, 2.186, 1.135), h(e * .135, 2.168, 1.185)], [.006, .013, .004], INK, { ...CER, seg: 5 }); for (let i = 0; i < 3; i++) F.limb(h(e * .148, 2.182, 1.11 + i * .03), h(e * .185, 2.215, 1.1 + i * .045), .006, .002, INK, { ...CER, seg: 4 }); });
    F.only('ruin', () => { F.ball(...h(e * .142, 2.133, 1.138), .043, INK, { mat: 'glass', seg: 11, sx: .5 }).ball(...h(e * .163, 2.14, 1.146), .006, 0xe8dcc0, { ...CER, seg: 5 }); for (const [a, b] of [[-.05, -.16], [-.02, -.11]]) F.loft([h(e * .138, 2.1, 1.13 + a * .4), h(e * .125, 2.05, 1.14 + a), h(e * .1, 2.02 + b * .5, 1.16 + a)], [.007, .009, .002], INK, { mat: 'concrete', seg: 4 }); });   // 눈동자가 눈을 다 채웠다
    F.ball(...h(e * .062, 1.865, 1.525), .02, 0x5a3a34, { ...CER, seg: 7 }).loft([h(e * .075, 1.83, 1.43), h(e * .068, 1.8, 1.49), h(e * .03, 1.797, 1.545)], .007, 0x5a2a2c, { ...CER, seg: 4 });
  }
  F.only('bloom', () => F.loft([h(0, 1.815, 1.51), h(0, 1.8, 1.53)], [.03, .02], 0xb86a68, { ...CER, seg: 6 })); F.only('ruin', () => { F.ball(...h(0, 1.8, 1.5), .052, 0x160a0a, { ...CLOTH, seg: 9, sx: 1.15, sy: .8 }); for (let i = 0; i < 7; i++) for (const s of [0, 1]) F.limb(h((i - 3) * .0155, 1.822 - s * .055, 1.546 - abs(i - 3) * .006), h((i - 3) * .0155, 1.806 - s * .022, 1.55 - abs(i - 3) * .006), .0085, .0075, 0xd8ccac, { ...CER, seg: 5 }); });   // 말의 이가 아니다
  mane(F, o, n, h); bridle(F, o, h, n);
}
function mane(F, o, n, h) {
  const m = o.mane, c = { ...HAIR, seg: 7 }, crest = t => [2.26 - t * .82, .9 - t * .52 - sin(t * PI) * .02];   // 목덜미를 따라
  const S = { flow: [11, .46, 3], wave: [10, .5, 5], long: [13, .78, 2.4], curl: [10, .3, 8], braids: [9, .4, 0], cropped: [13, .13, 0] }[o.style], [cnt, len, w] = S;
  for (let i = 0; i < cnt; i++) for (const e of o.style === 'cropped' ? [0] : o.style === 'long' || o.style === 'flow' ? [1, -1] : [1]) {
    const t = i / (cnt - 1), [y, z] = crest(t), L = len * (.75 + sin(t * PI) * .35) * (e < 0 ? .7 : 1), blow = o.pose === 'gallop' ? .24 : o.pose === 'leap' ? .12 : .03, wob = (i * 7 % 5) / 5;
    if (o.style === 'cropped') { F.loft([n(0, y - .06, z), n(0, y + .05, z - .05), n(0, y + .13, z - .09)], [.035, .045, .006], m, { ...c, seg: 6 }); continue; }
    if (o.style === 'braids') { F.loft([n(0, y, z), n(.12, y - .03, z), n(.2, y - .16, z + .02), n(.21, y - L, z + .03)], [.045, .055, .05, .028], m, c); for (let k = 0; k < 3; k++) F.ball(...n(.19 + k * .008, y - .12 - k * .1, z + .02), .05 - k * .006, m, { ...HAIR, seg: 7 }); F.ball(...n(.21, y - L, z + .03), .03, o.trim, { ...PAINT, seg: 7 }); continue; }
    F.loft(arc(7, u => n(e * (.02 + sin(min(1, u * 1.6) * PI / 2) * (.17 + (1 - t) * .02) + sin(u * w + i) * .02 * u), y + .03 * sin(u * PI) - L * u ** 1.35, z - blow * u ** 1.2 - .02 + sin(u * w + wob * 4) * (o.style === 'curl' ? .055 : .035) * u)), arc(7, u => .03 + sin(min(1, u * 1.15 + .12) * PI) * .034 + .002), m, c);
  }
  for (const e of [-1, 0, 1]) F.loft([h(e * .02, 2.3, .95), h(e * .05, 2.31, 1.06), h(e * .06, 2.2, 1.17), h(e * .045 + .01, 2.1, 1.22)], [.035, .042, .03, .004], m, { ...c, seg: 6 });   // 앞머리
}
function bridle(F, o, h, n) {
  const col = o.bridle, T = o.trim, loop = (y, z, r, k = .95) => F.loft(arc(12, t => { const a = t * TAU; return h(cos(a) * r, y + sin(a) * r * k, z - sin(a) * r * .55); }), .0145, col, { ...CLOTH, seg: 5 });
  const band = (pts, r = .0145) => { F.loft(pts, r, col, { ...CLOTH, seg: 5 }); }; loop(1.965, 1.34, .122, 1.0); for (const e of [-1, 1]) { band([h(e * .1, 2.27, .96), h(e * .158, 2.12, 1.05), h(e * .13, 1.99, 1.29)]); F.ball(...h(e * .128, 1.955, 1.33), .026, T, { ...PAINT, seg: 8 }).ball(...h(e * .15, 2.2, 1.02), .034, T, { ...PAINT, seg: 9, sx: .5 }); if (WITH(o, 'jewels')) gem(F, ...h(e * .168, 2.2, 1.02), .022, 0xb03048); }
  band([h(-.12, 2.24, 1.03), h(0, 2.25, 1.13), h(.12, 2.24, 1.03)], .017);
  const rein = e => F.loft([h(e * .13, 1.955, 1.33), n(e * .24, 1.78, 1.02), n(e * .28, 1.6, .62), n(e * .2, 1.72, .24)], .013, col, { ...CLOTH, seg: 5 }); rein(1); F.only('bloom', () => rein(-1)); F.only('ruin', () => F.loft([h(-.13, 1.955, 1.33), h(-.15, 1.78, 1.32), h(-.14, 1.58, 1.3)], [.013, .013, .008], col, { ...CLOTH, seg: 5 }));   // 고삐. 폐허에서는 한쪽이 끊겨 늘어진다
  if (WITH(o, 'crown')) { const R = .085; F.loft(arc(12, t => h(cos(t * TAU) * R, 2.33, .985 + sin(t * TAU) * R)), .015, GOLD, { ...PAINT, seg: 6 }); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, x = cos(a) * R, z = sin(a) * R; F.limb(h(x, 2.33, .985 + z), h(x * 1.25, 2.46, .985 + z * 1.25), .022, .006, GOLD, { ...PAINT, seg: 5 }).ball(...h(x * 1.27, 2.475, .985 + z * 1.27), .016, i % 2 ? 0xb03048 : 0xf2e6c8, { ...CER, seg: 6 }); } }
  if (WITH(o, 'crescent')) { const a = F.p(h(0, 2.27, 1.15)); moon3(F.L, a[0], a[1], a[2], .075 * F.k, 0xe8cc70); }
  if (WITH(o, 'feather')) for (let i = 0; i < 5; i++) { const e = (i - 2) * .05; F.loft([h(0, 2.3, 1.02), h(e, 2.48, 1.02 - i % 2 * .02), h(e * 2.1, 2.6, .94), h(e * 2.6, 2.58, .86)], [.012, .034, .03, .004], i % 2 ? T : 0xf6ece0, { ...HAIR, seg: 6, flat: .5 }); }
  if (WITH(o, 'roses')) for (const [x, y, z] of [[-.08, 2.3, 1.03], [0, 2.32, 1.06], [.08, 2.3, 1.03]]) F.ball(...h(x, y, z), .045, x ? 0xf6e0d8 : 0xc84868, { ...CER, seg: 8 }).ball(...h(x, y + .015, z + .025), .024, x ? 0xe0a8ac : 0x9c2c48, { ...CER, seg: 6 });
  if (WITH(o, 'pearls')) for (let i = -2; i <= 2; i++) F.ball(...h(i * .045, 2.265 - abs(i) * .006, 1.115 - abs(i) * .02), .022, 0xf6f0e6, { ...CER, seg: 7 });
  if (WITH(o, 'horn')) { F.limb(h(0, 2.24, 1.1), h(0, 2.62, 1.32), .032, .004, 0xe8ddb8, { ...CER, seg: 10 }); for (let i = 0; i < 5; i++) F.ball(...h(0, 2.28 + i * .06, 1.123 + i * .035), .031 - i * .005, 0xc8b070, { ...PAINT, seg: 8, sy: .35 }); }
  if (WITH(o, 'mask')) { F.loft([h(0, 2.24, 1.1), h(0, 2.1, 1.245), h(0, 1.96, 1.39)], [.07, .085, .05], T, { ...PAINT, seg: 9, flat: .45 }); gem(F, ...h(0, 2.16, 1.275), .035, 0x3a6aa8); }
}

// ── 마차. 좌우로 마주 앉는 자리가 있다 ──
export function moonCoach(L) { // 초승달 마차: 달 모양 옆판과 별 바퀴
  const IV = 0xe9e0cc, SK = 0x7c9ac4; L.box(0, .16, 0, 1.5, .12, 2.3, SK, PAINT).box(0, .28, 0, 1.56, .05, 2.36, GOLD, PAINT);
  for (const e of [-1, 1]) { const x = e * .82, p = [], w = []; for (let i = 0; i <= 18; i++) { const t = i / 18, a = PI * 1.03 + t * PI * .94; p.push([x, 1.92 + sin(a) * 1.66, cos(a) * 1.5]); w.push(max(.03, sin(t * PI) ** .7 * .27)); } L.loft(p, w, IV, { ...CER, seg: 10, flat: .34 }); L.loft(p.map(([a, b, c], i) => [a + e * .02, b + w[i] * .92, c]), .03, GOLD, { ...PAINT, seg: 6 }); for (const s of [-1, 1]) { const q = L.at(x, 1.8, s * 1.5); star3(new Local(L.s, q[0], q[1], q[2], L.yaw + PI / 2), 0, 0, 0, .15, .06, GOLD); }
    for (const z of [-.78, .78]) { L.limb([e * .9, .42, z], [e * .98, .42, z], .36, .36, 0x5a6ca0, { ...PAINT, seg: 24 }).limb([e * .9, .42, z], [e * 1.0, .42, z], .07, .07, GOLD, { ...PAINT, seg: 10 }); const q = L.at(e * .985, .42, z), S = new Local(L.s, q[0], q[1], q[2], L.yaw + PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; S.beam([0, 0, 0], [cos(a) * .32, sin(a) * .32, 0], .05, GOLD, PAINT); } }
    for (const [y, z, r] of [[.98, -.2, .09], [1.06, .34, .06], [.92, .1, .05]]) { const q = L.at(x + e * .1, y, z); star3(new Local(L.s, ...q, L.yaw + PI / 2), 0, 0, 0, r, .03, 0xe8cc70); } }
  seats(L, 0x4a5f94, 0xd8c890); const q = L.at(0, 0, 0); L.loft([[0, .3, -1.2], [0, 1.3, -1.32], [0, 2.05, -1.02], [0, 2.32, -.5]], [.05, .06, .05, .03], GOLD, { ...PAINT, seg: 8 }).ball(0, 2.18, -.42, .05, GOLD, { ...PAINT, seg: 8 }); bell(L, 0, 2.12, -.44);
}
export function roseCoach(L) { // 궁전 마차: 둥근 지붕과 장미
  const PK = 0xe6b0b8, IV = 0xf0e6d2; L.loft([[0, .2, -1.15], [0, .34, -.7], [0, .36, 0], [0, .34, .7], [0, .2, 1.15]], [.2, .62, .74, .62, .2], PK, { ...CER, seg: 18, flat: .5 }).box(0, .58, 0, 1.42, .05, 1.9, GOLD, PAINT);
  for (const e of [-1, 1]) { L.grid([1.18, .95, .6].flatMap((y, r) => arc(8, t => { const a = (t - .5) * 2.5; return [e * (.62 + cos(a) * .16 - r * .02), y + (r ? 0 : sin(t * PI) * -.16), sin(a) * .98]; })), 9, PK, CER); L.loft(arc(10, t => { const a = (t - .5) * 2.5; return [e * (.64 + cos(a) * .16), 1.19 - sin(t * PI) * .16, sin(a) * .98]; }), .035, GOLD, { ...PAINT, seg: 6 }); for (const z of [-.82, .82]) { L.limb([e * .82, .44, z], [e * .92, .44, z], .38, .38, GOLD, { ...PAINT, seg: 22 }).limb([e * .83, .44, z], [e * .935, .44, z], .3, .3, 0xb86a80, { ...PAINT, seg: 22 }); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; L.limb([e * .94, .44, z], [e * .94, .44 + sin(a) * .34, z + cos(a) * .34], .02, .02, GOLD, { ...PAINT, seg: 5 }); } }
    for (const z of [-.86, .86]) L.lathe(e * .66, 1.1, z, [[.05, 0], [.03, .08], [.035, .9], [.06, 1]], GOLD, { ...PAINT, seg: 8 }); for (let i = 0; i < 5; i++) { const z = -.6 + i * .3; L.ball(e * .81, .88, z, .07, i % 2 ? 0xf6e0d8 : 0xc84868, { ...CER, seg: 8 }).ball(e * .85, .885, z, .035, i % 2 ? 0xe0a8ac : 0x9c2c48, { ...CER, seg: 6 }); } }
  const n = 12; for (let i = 0; i < n; i++) { const a = i / n * TAU, b = (i + 1) / n * TAU, g = []; for (const [r, y] of [[.96, 2.08], [.86, 2.34], [.5, 2.62], [.06, 2.72]]) for (const q of [b, a]) g.push([sin(q) * r * .86, y, cos(q) * r * 1.12]); L.grid(g, 2, i % 2 ? PK : IV, CLOTH); const m = (a + b) / 2, S = [sin(m), cos(m)]; L.ball(S[0] * .83, 2.05, S[1] * 1.08, .06, GOLD, { ...PAINT, seg: 7 }); }
  L.lathe(0, 2.7, 0, [[.1, 0], [.12, .05], [.05, .14], [.09, .22], [.02, .34]], GOLD, { ...PAINT, seg: 10 }); seats(L, 0xb04a64, 0xf0d8c0); bell(L, 0, 2.34, 0);
}
function seats(L, cloth, trim) { for (const e of [-1, 1]) { L.box(0, .33, e * .62, 1.2, .34, .44, cloth, CLOTH).loft([[-.55, .72, e * .6], [0, .74, e * .6], [.55, .72, e * .6]], [.1, .13, .1], cloth, { ...CLOTH, seg: 10, flat: 1.5 }).loft([[-.52, 1.05, e * .9], [0, 1.12, e * .92], [.52, 1.05, e * .9]], [.2, .26, .2], cloth, { ...CLOTH, seg: 10, flat: .5 }); for (let i = -2; i <= 2; i++) L.ball(i * .2, 1.08, e * .77, .02, trim, { ...PAINT, seg: 6 }); } L.only('ruin', () => { L.loft([[-.3, .85, .55], [0, .83, .62], [.22, .85, .6]], [.01, .04, .01], INK, { ...CLOTH, seg: 5 }).ball(.32, .84, -.58, .1, 0xc8bca0, { ...CLOTH, seg: 7, sy: .5 }); }); }
export const BELL = {};   // 마차마다 매달린 작은 종
function bell(L, x, y, z) { L.lathe(x, y - .16, z, [[.085, 0], [.075, .02], [.055, .08], [.04, .12], [0, .14]], 0xd8b45c, { ...PAINT, seg: 14 }).ball(x, y - .17, z, .02, 0x4a3a2a, { ...PAINT, seg: 6 }); }

// ── 어린이용 동물: 낮고 둥글다 ──
const eye = (L, x, y, z, r = .035) => { L.only('bloom', () => L.ball(x, y, z, r, INK, { mat: 'glass', seg: 9 }).ball(x * 1.06, y + r * .4, z + r * .6, r * .3, 0xffffff, { ...CER, seg: 5 })); L.only('ruin', () => L.ball(x, y, z, r * 1.6, INK, { mat: 'glass', seg: 10 })); };
const pad = (L, y, z, col, trim, w = .3) => { L.ball(0, y, z, w, trim, { ...CLOTH, sy: .3, sz: 1.05, seg: 14 }).ball(0, y + .05, z, w * .88, col, { ...CLOTH, sy: .32, sz: 1, seg: 14 }).ball(0, y + .1, z - w * .85, w * .62, col, { ...CLOTH, sy: .6, sz: .3, seg: 10 }); };
export const BEASTS = {
  bunny: { grip: [0, 1.05, .34], body(L) { const c = 0xf2e8dc; L.loft([[0, .52, -.56], [0, .62, -.44], [0, .66, -.12], [0, .6, .2], [0, .66, .42]], [.08, .33, .37, .31, .2], c, { ...CER, seg: 16 }).ball(0, .7, -.66, .14, 0xffffff, { ...CER, seg: 10 }); for (const e of [-1, 1]) { L.ball(e * .25, .5, -.32, .25, c, { ...CER, seg: 12, sx: .65, sy: 1.1 }).loft([[e * .28, .34, -.42], [e * .29, .22, -.2], [e * .28, .2, .06]], [.1, .1, .07], c, { ...CER, seg: 10 }).loft([[e * .16, .56, .32], [e * .17, .38, .46], [e * .17, .3, .62]], [.12, .085, .075], c, { ...CER, seg: 10 }); } pad(L, .98, -.14, 0xe08a9c, 0xf6e6c8); }, head(L) { const c = 0xf2e8dc; L.loft([[0, .7, .36], [0, .98, .5], [0, 1.1, .6]], [.19, .2, .2], c, { ...CER, seg: 14 }).ball(0, 1.18, .64, .25, c, { ...CER, seg: 16, sy: .95 }).ball(0, 1.1, .82, .13, 0xffffff, { ...CER, seg: 12, sy: .75 }).ball(0, 1.15, .93, .03, 0xe08a9c, { ...CER, seg: 7 }); for (const e of [-1, 1]) { eye(L, e * .15, 1.24, .82); L.loft([[e * .09, 1.36, .6], [e * .13, 1.62, .54], [e * .15, 1.86, .5]], [.06, .085, .02], c, { ...CER, seg: 10 }).loft([[e * .095, 1.42, .65], [e * .13, 1.62, .61], [e * .147, 1.78, .55]], [.025, .045, .01], 0xeaa8b0, { ...CER, seg: 7 }); } L.loft(arc(10, t => [cos(t * TAU) * .21, .93, .5 + sin(t * TAU) * .2]), .03, 0x7aa2c2, { ...CLOTH, seg: 6 }).ball(0, .9, .72, .05, GOLD, { ...PAINT, seg: 8 }); } },
  fawn: { grip: [0, 1.0, .4], body(L) { const c = 0xc08a56; L.loft([[0, .8, -.58], [0, .86, -.46], [0, .84, -.1], [0, .84, .22], [0, .92, .42]], [.06, .22, .24, .23, .14], c, { ...CER, seg: 14 }).loft([[0, .7, -.4], [0, .66, 0], [0, .72, .34]], [.1, .16, .1], 0xf0e2c8, { ...CER, seg: 9 }).ball(0, .95, -.6, .08, 0xf6ecd8, { ...CER, seg: 8, sy: 1.3 }); for (const [x, z, a, b] of [[-.13, .32, .7, -1.3], [.13, .32, .1, -.1], [-.13, -.42, -.4, .4], [.13, -.42, .1, .1]]) { const k = [.76 - cos(a) * .32, z + sin(a) * .32], f = [k[0] - cos(a + b) * .32, k[1] + sin(a + b) * .32]; L.loft([[x, .82, z], [x, ...k], [x, ...f]], [.1, .05, .038], c, { ...CER, seg: 8 }).limb([x, ...f], [x, f[0] - .05, f[1]], .04, .048, 0x4a2c20, { ...CER, seg: 8 }); } for (let i = 0; i < 14; i++) { const e = i % 2 ? 1 : -1, t = .5 + (i * 5 % 4) * .2; L.ball(e * sin(t) * .235, .85 + cos(t) * .225, -.46 + (i * 3 % 7) * .11, .026, 0xf8eedc, { ...CER, seg: 6, sx: .5 }); } pad(L, 1.08, -.08, 0x6a9a78, 0xf0dca8, .25); }, head(L) { const c = 0xc08a56; L.loft([[0, .86, .36], [0, 1.12, .52], [0, 1.36, .6]], [.15, .115, .1], c, { ...CER, seg: 12 }).loft([[0, 1.46, .54], [0, 1.44, .68], [0, 1.34, .84], [0, 1.28, .94]], [.1, .15, .09, .045], c, { ...CER, seg: 12 }).ball(0, 1.3, .95, .03, INK, { ...CER, seg: 7 }); for (const e of [-1, 1]) { eye(L, e * .115, 1.45, .74, .032); L.loft([[e * .1, 1.53, .58], [e * .24, 1.6, .54], [e * .33, 1.56, .52]], [.03, .06, .008], c, { ...CER, seg: 8, flat: .5 }).loft([[e * .05, 1.56, .6], [e * .07, 1.74, .58], [e * .15, 1.88, .6]], [.022, .018, .01], 0xe8d8b8, { ...CER, seg: 6 }).loft([[e * .065, 1.7, .585], [e * .03, 1.8, .66]], [.015, .006], 0xe8d8b8, { ...CER, seg: 5 }); } for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; L.ball(cos(a) * .13, 1.1 + sin(a) * .02, .52 + sin(a) * .13, .04, i % 2 ? 0xf6d8dc : 0xd86a80, { ...CER, seg: 7 }); } } },
  swan: { grip: [0, 1.05, .34], body(L) { const c = 0xf8f6f0; L.loft([[0, .66, -.78], [0, .56, -.6], [0, .54, -.1], [0, .56, .3], [0, .66, .54]], [.03, .28, .42, .36, .16], c, { ...CER, seg: 16, flat: .8 }); for (const e of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const z = .24 - i * .12 - r * .05; L.loft([[e * (.3 + r * .03), .74 + r * .1 - i * .01, z], [e * (.42 + r * .02), .82 + r * .11, z - .2], [e * (.36 + r * .01), .96 + r * .11, z - .42]], [.05, .07, .01], r % 2 ? 0xdfe8f0 : c, { ...CER, seg: 7, flat: .35 }); } for (let i = -2; i <= 2; i++) L.loft([[i * .06, .64, -.62], [i * .1, .74, -.84], [i * .11, .92, -.96]], [.05, .06, .008], c, { ...CER, seg: 7, flat: .4 }); L.lathe(0, .06, -.05, [[.3, 0], [.34, .05], [.3, .1], [.22, .14]], 0x7aa2c2, { ...CER, seg: 18 }); pad(L, .94, -.1, 0x5a86ac, 0xf0dca8, .26); }, head(L) { const c = 0xf8f6f0; L.loft([[0, .66, .36], [0, .9, .6], [0, 1.2, .62], [0, 1.46, .5], [0, 1.66, .5], [0, 1.76, .62], [0, 1.72, .74]], [.2, .13, .1, .085, .085, .09, .06], c, { ...CER, seg: 12 }).ball(0, 1.74, .66, .115, c, { ...CER, seg: 12 }).loft([[0, 1.73, .74], [0, 1.69, .86], [0, 1.66, .95]], [.055, .045, .012], 0xe0903c, { ...CER, seg: 9, flat: .7 }).ball(0, 1.77, .755, .03, INK, { ...CER, seg: 7 }); for (const e of [-1, 1]) eye(L, e * .085, 1.77, .72, .022); L.loft(arc(8, t => { const a = t * TAU; return [cos(a) * .07, 1.85, .62 + sin(a) * .07]; }), .012, GOLD, { ...PAINT, seg: 5 }); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; L.limb([cos(a) * .07, 1.85, .62 + sin(a) * .07], [cos(a) * .09, 1.94, .62 + sin(a) * .09], .014, .004, GOLD, { ...PAINT, seg: 5 }); } } },
  elephant: { grip: [0, 1.15, .36], body(L) { const c = 0xa8b0c4; L.loft([[0, .82, -.62], [0, .86, -.5], [0, .84, -.1], [0, .84, .24], [0, .88, .44]], [.14, .37, .43, .4, .24], c, { ...CER, seg: 18 }).loft([[0, .98, -.7], [.03, .78, -.78], [.05, .56, -.74]], [.03, .022, .03], c, { ...CER, seg: 6 }); for (const [x, z, f] of [[-.24, .3, .12], [.24, .3, 0], [-.24, -.4, 0], [.24, -.4, -.1]]) { L.loft([[x, .74, z], [x, .4, z + f * .5], [x, .12, z + f]], [.18, .145, .15], c, { ...CER, seg: 11 }); for (const q of [-.07, 0, .07]) L.ball(x + q, .15, z + f + .13, .035, 0xf2ead8, { ...CER, seg: 6, sz: .5 }); } L.grid([-.42, 0, .34].flatMap(z => arc(8, t => { const a = (t - .5) * 3; return [sin(a) * .455, .86 + cos(a) * .45, z - .05]; })).reverse(), 9, 0xc85a78, CLOTH); for (const e of [-1, 1]) for (let i = 0; i < 5; i++) L.ball(e * .455, .88, -.42 + i * .18, .03, GOLD, { ...PAINT, seg: 6 }); pad(L, 1.3, -.08, 0x7a5a9c, 0xf0dca8, .28); }, head(L) { const c = 0xa8b0c4; L.ball(0, 1.12, .62, .33, c, { ...CER, seg: 18, sy: 1.02 }).loft([[0, 1.02, .84], [0, .84, 1.02], [0, .66, 1.12], [0, .62, 1.28], [0, .74, 1.38]], [.14, .105, .08, .065, .055], c, { ...CER, seg: 12 }); for (const e of [-1, 1]) { eye(L, e * .2, 1.2, .87, .034); L.grid([0, 1, 2].flatMap(r => arc(6, t => { const a = -.9 + t * 2.4, R = [.06, .26, .36][r]; return [e * (.28 + cos(a) * R), 1.18 + sin(a) * R * 1.05, .52 - r * .05 + sin(t * PI) * .03]; })), 7, c, CER).grid([0, 1].flatMap(r => arc(6, t => { const a = -.7 + t * 2, R = [.08, .27][r]; return [e * (.29 + cos(a) * R), 1.18 + sin(a) * R, .535 - r * .03]; })), 7, 0xe0a8b4, CER).loft([[e * .13, .96, .84], [e * .16, .88, .98], [e * .15, .9, 1.08]], [.035, .03, .006], 0xf6f0e0, { ...CER, seg: 7 }); } star3(L, 0, 1.36, .9, .09, .03, GOLD); L.loft([[-.16, 1.4, .76], [0, 1.45, .82], [.16, 1.4, .76]], [.02, .035, .02], 0xc85a78, { ...CLOTH, seg: 6 }); } },
};

/* 자리표. ring = 바깥(0)과 안쪽(1), kind = 탈것, no = 번호판. 1번이 정면(남쪽)이고 도는 방향으로 센다 */
export const RINGS = [{ r: 11.2, n: 10, off: 0 }, { r: 7.7, n: 8, off: .5 }];
const OUT = ['white', 'star', 'royal', 'moonCoach', 'pegasus', 'mane', 'knight', 'rose', 'roseCoach', 'sea'], IN = ['bunny', 'rearing', 'fawn', 'chestnut', 'swan', 'night', 'elephant', 'pony'];
const NAME = { white: '백마', star: '별달말', royal: '왕실의 황금말', pegasus: '날개 달린 말', mane: '긴 갈기 말', knight: '기사의 말', rose: '장미말', sea: '바다말', rearing: '뛰어오르는 말', chestnut: '밤색 말', night: '밤하늘 말', pony: '조랑말', moonCoach: '초승달 마차', roseCoach: '장미 마차', bunny: '아기 토끼', fawn: '아기 사슴', swan: '백조', elephant: '아기 코끼리' };
export const MOUNTS = [...OUT.map((kind, i) => [kind, 0, i]), ...IN.map((kind, i) => [kind, 1, i])].map(([kind, ring, i], no) => { const R = RINGS[ring], a = (i + R.off) / R.n * TAU; return { id: 'ca_m' + no, no: no + 1, kind, name: NAME[kind], ring, r: R.r, a, yaw: a + PI / 2, lift: HORSES[kind] ? .06 + (no * 5 % 3) * .07 : .04, amp: /Coach/.test(kind) ? 0 : HORSES[kind] ? .24 : .13, phase: (no * 2.4) % TAU, horse: !!HORSES[kind], coach: /Coach/.test(kind) }; });
// 탈것 하나를 만든다. [몸 구조물, 머리 구조물(없으면 null)]과 목이 돌아가는 축, 앉는 높이를 돌려준다
export function buildMount(m, y0) {
  const x = sin(m.a) * m.r, z = cos(m.a) * m.r, make = () => { const s = new Structure(m.id, 'carousel', 'ceramic'); s.neat = true; return s; }, b = make(), L = new Local(b, x, y0 + m.lift, z, m.yaw); let h = null, pivot = null, seat = 1.5;
  if (m.coach) (m.kind === 'moonCoach' ? moonCoach : roseCoach)(L); else { h = make(); h.id += 'h'; const N = new Local(h, x, y0 + m.lift, z, m.yaw), o = HORSES[m.kind]; if (o) { const p = horseBody(L, o); horseHead(N, o); pivot = L.at(...p); seat = 1.62 * o.k; } else { BEASTS[m.kind].body(L); BEASTS[m.kind].head(N); pivot = L.at(...BEASTS[m.kind].grip); seat = 1.12; } }
  if (m.coach) seat = .86; return { body: b, head: h, pivot, seat, x, z, base: y0 + m.lift };
}
