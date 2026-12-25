// 건물 겉모습: 창틀, 문짝, 처마, 기둥, 차양, 성벽 톱니. 모두 충돌이 없는 장식 부품이라 동선은 바뀌지 않습니다.
import { Local } from './parts.js';
const { PI, sin, cos, max, min, round, floor, abs, hypot } = Math;
const GLASS = 0x2c3a48, IRON = 0x3a3d46, WOOD = 0x4a3a2d, OLD = 0x57432f;

// 건물 id와 시설로 양식을 고른다. wall, roof, floor = 재질, trim = 테두리 색, win = 창 종류
export function styleOf(b) {
  const f = b.facility, id = b.id;
  if (f === 'castle') return { wall: 'ashlar', roof: 'shingle', floor: 'paver', trim: 0x8a90ac, trimMat: 'concrete', win: 'arch', gap: 7, quoin: true, battlement: b.roof === 'flat' };
  if (id === 'haunted_house') return { wall: 'siding', roof: 'shingle', floor: 'deck', trim: 0x3a3440, trimMat: 'siding', win: 'sash', gap: 5.4, shutters: 0x2e2a3a, boards: .5, chimney: true };
  if (f === 'doll') return { wall: 'siding', roof: 'shingle', floor: 'deck', trim: 0xc9b8a8, trimMat: 'siding', win: 'sash', gap: 5, shutters: 0x8a4a6c, boards: .15, chimney: true };
  if (id.startsWith('side_tent')) return { wall: 'fabric', roof: 'fabric', floor: 'dirt', trim: 0x9a8c74, trimMat: 'fabric', tent: true };
  if (id === 'hut_greenhouse') return { wall: 'glass', roof: 'glass', floor: 'dirt', trim: 0x55635a, trimMat: 'paint', win: 'none', green: true };
  if (f === 'factory') return { wall: 'brick', roof: 'corrugated', floor: 'concrete', trim: 0x6a625a, trimMat: 'concrete', win: 'grid', gap: 6, piers: true, boards: .1, pipes: true };
  if (f === 'train') return { wall: id === 'train_tunnel' ? 'ashlar' : 'siding', roof: 'shingle', floor: id === 'train_station' ? 'deck' : 'concrete', trim: 0x4a4038, trimMat: 'wood', win: 'sash', gap: 5.5, boards: .5, chimney: id === 'train_station', battlement: id === 'train_tunnel', windows: id === 'train_tunnel' ? 0 : 1 };
  if (id === 'arcade_hall') return { wall: 'plaster', roof: 'concrete', floor: 'paver', trim: 0x5a4a6a, trimMat: 'paint', win: 'grid', gap: 7, boards: .3, vents: true, piers: true, windows: 1 };
  if (f === 'staff' || f === 'parking' || id.startsWith('backstage') || id === 'hut_pump') return { wall: id.startsWith('backstage') || id === 'staff_garage' ? 'corrugated' : id === 'hut_pump' ? 'brick' : 'plaster', roof: b.roof === 'gable' ? 'corrugated' : 'concrete', floor: 'concrete', trim: 0x5c605c, trimMat: 'concrete', win: 'grid', gap: 5, boards: .2, vents: true, windows: b.h > 3.3 ? 1 : 0 };
  if (id.startsWith('ticket')) return { wall: 'plaster', roof: 'paint', floor: 'deck', trim: 0xc4b89c, trimMat: 'concrete', win: 'none', gap: 4, quoin: true };
  if (id.startsWith('gate_office')) return { wall: 'plaster', roof: 'paint', floor: 'deck', trim: 0xc4b89c, trimMat: 'concrete', win: 'arch', gap: 3.6, quoin: true };
  if (f === 'gate') return { wall: /1|parade/.test(id) ? 'brick' : 'plaster', roof: 'shingle', floor: 'deck', trim: 0x8a7c6c, trimMat: 'concrete', win: 'sash', gap: 4, boards: .3, quoin: true, chimney: b.roof === 'gable', shop: true, awning: b.color };
  return { wall: ['brick', 'siding', 'plaster'][(id.length + b.color) % 3], roof: b.roof === 'flat' ? 'concrete' : 'shingle', floor: 'deck', trim: 0x9a8e80, trimMat: 'siding', win: 'sash', gap: 4.2, boards: .3, chimney: b.roof === 'gable' && id.length % 2 === 0, shop: !id.startsWith('hut'), awning: b.color, windows: b.windows ?? 1 };
}

// 창문 하나. F의 z=0이 벽 바깥면
export function windowUnit(F, x, y, w, h, S, k) {
  const T = S.trim, m = { mat: S.trimMat }, t = S.win === 'arch' ? .28 : .13, boarded = (k * .377 % 1) < (S.boards ?? 0);
  if (S.win === 'arch') { // 뾰족 아치 창
    const n = 6, r = w / 2, top = y + h - r, arc = (R, z) => Array.from({ length: n + 1 }, (_, i) => { const a = PI - i / n * PI; return [x + cos(a) * R, top + sin(a) * R * 1.25, z]; });
    F.poly([[x + r, y, .04], ...arc(r, .04).reverse(), [x - r, y, .04]], GLASS, { mat: 'glass' }); F.only('bloom', () => F.poly([[x + r, y, .05], ...arc(r, .05).reverse(), [x - r, y, .05]], k % 4 ? 0xffc678 : 0xb9a4ff, { glow: true }));
    for (const e of [-1, 1]) F.box(x + e * (r + t / 2), y, .1, t, h - r, .34, T, m); const A = arc(r + t / 2, .1); for (let i = 0; i < n; i++) F.beam(A[i], A[i + 1], .34, T, { ...m, w: t });
    F.box(x, y - .3, .16, w + 1, .3, .5, T, m); F.detail(() => { F.box(x, y, .09, .1, h, .1, IRON, { mat: 'paint' }); for (let v = .6; v < h - .3; v += .7) F.box(x, y + v, .09, w, .06, .07, IRON, { mat: 'paint' }); F.box(x, y + h + .2, .16, .5, .5, .5, T, m).box(x - w / 2 - .1, y - .6, .1, .3, .3, .3, T, m).box(x + w / 2 + .1, y - .6, .1, .3, .3, .3, T, m); }); return;
  }
  F.box(x, y, .03, w, h, .05, GLASS, { mat: 'glass' }); if (k % 5) F.only('bloom', () => F.poly([[x - w / 2, y, .058], [x + w / 2, y, .058], [x + w / 2, y + h, .058], [x - w / 2, y + h, .058]], [0xffc97c, 0xffb867, 0xffdca0][k % 3], { glow: true })); // 정상: 불이 켜진 창
  for (const e of [-1, 1]) F.box(x + e * (w + t) / 2, y - t, .07, t, h + t * 2, .17, T, m); F.box(x, y + h, .07, w, t, .17, T, m).box(x, y - t, .07, w, t, .17, T, m);
  F.detail(() => {
    const c = S.win === 'grid' ? IRON : T, nx = S.win === 'grid' ? max(2, round(w / .55)) : 2, ny = S.win === 'grid' ? max(2, round(h / .5)) : 2;
    for (let i = 1; i < nx; i++) F.box(x - w / 2 + w * i / nx, y, .07, .05, h, .06, c, m); for (let j = 1; j < ny; j++) F.box(x, y + h * j / ny - .03, .075, w, j * 2 === ny ? .08 : .05, .07, c, m);
    F.box(x, y - t - .1, .16, w + t * 2 + .24, .1, .4, T, m); if (S.win !== 'grid') F.box(x, y + h + t, .11, w + t * 2 + .2, .13, .28, T, m).box(x, y + h + t + .13, .15, w + t * 2 + .34, .06, .38, T, m);
    if (S.shutters) for (const e of [-1, 1]) { if (k % 7 === 3 && e > 0) continue; const tilt = k % 5 === 1 ? e * .07 : 0, cx = x + e * (w / 2 + t + w * .26); F.box(cx, y - .05, .09, w * .48, h + .1, .07, S.shutters, { mat: 'siding', rot: tilt }); for (const j of [.12, .82]) F.box(cx, y + h * j, .14, w * .44, .1, .04, S.shutters, { mat: 'wood', rot: tilt }); }
    if (boarded) F.only('ruin', () => { for (let i = 0; i < 3 + k % 2; i++) { const v = h * (.12 + i * .25), s = ((k * 3 + i * 5) % 7 - 3) * .05; F.beam([x - w / 2 - .18, y + v - s, .2 + i * .012], [x + w / 2 + .18, y + v + s, .2 + i * .012], .035, i % 2 ? OLD : WOOD, { w: .2 }); } });
  });
}

// 상점 진열창과 줄무늬 차양
function shopfront(F, x, y, w, S, k) {
  const h = 1.75, T = S.trim, m = { mat: S.trimMat }; F.only('bloom', () => { F.box(x, y + .55, .055, w, h, .05, [0xffd596, 0xffb0a8, 0xffe4b8][k % 3], { glow: true }); for (let i = 0; i < 5; i++) F.ball(x - w * .38 + i * w * .19, y + .72, .12, .13, [0xff6f91, 0x6aa0ff, 0xffc94d][(i + k) % 3], { mat: 'fabric', seg: 7 }); F.emit(x, y + 1.6, 1, 0xffcf90, { size: 3.4, power: k % 2 ? .8 : 0 }); }); F.box(x, y + .55, .05, w, h, .05, GLASS, { mat: 'glass' }).box(x, y, .1, w + .3, .55, .22, T, m).box(x, y + .55 + h, .1, w + .3, .16, .24, T, m); for (const e of [-1, 0, 1]) F.box(x + e * (w / 2 + .06), y + .55, .1, .1, h, .16, T, m);
  F.detail(() => { F.box(x - w / 4, y + .12, .23, w * .4, .32, .05, T, m).box(x + w / 4, y + .12, .23, w * .4, .32, .05, T, m).box(x, y + .55, .16, w + .4, .07, .36, T, m); if (k % 3 === 1) F.only('ruin', () => { F.beam([x - w / 2, y + .9, .2], [x + w / 2, y + 1.9, .2], .04, OLD, { w: .22 }); F.beam([x - w / 2, y + 1.7, .22], [x + w / 2, y + 1.2, .22], .04, WOOD, { w: .2 }); }); });
  awning(F, x, y + 2.75, w + .5, S.awning, k);
}
export function awning(F, x, y, w, color, k = 0, out = 1.35) {
  const n = max(4, round(w / .5)), torn = k % 4 === 2; for (let i = 0; i < n; i++) { if (torn && i === n - 2) continue; const a = x - w / 2 + w * i / n, b = a + w / n, c = i % 2 ? 0xa89c84 : color, sag = torn && i > n - 4 ? .3 : 0, P = (u, t) => [u, y - t * .62 - sin(t * PI) * .06 - sag * t, .08 + t * out]; F.grid([P(b, 0), P(a, 0), P(b, .5), P(a, .5), P(b, 1), P(a, 1)], 2, c, { mat: 'fabric' }); const e = P(a, 1), f = P(b, 1); F.poly([e, [e[0], e[1] - .16, e[2]], [(a + b) / 2, e[1] - .26, e[2]], [f[0], f[1] - .16, f[2]], f], c, { mat: 'fabric' }); }
  F.detail(() => { for (const e of [-1, 1]) F.limb([x + e * w / 2, y - .72, .05], [x + e * w / 2, y - .6, out], .02, .02, IRON); F.limb([x - w / 2, y - .6, out], [x + w / 2, y - .6, out], .022, .022, IRON); });
}

function door(F, x, y, w, h, S, k) {
  const T = S.trim, m = { mat: S.trimMat }, t = S.win === 'arch' ? .5 : .22; for (const e of [-1, 1]) F.box(x + e * (w / 2 + t / 2), y, .02, t, h + t, .7 + (S.win === 'arch' ? .2 : 0), T, m); F.box(x, y + h, .02, w + t * 2, t, .74, T, m).box(x, y, .15, w + .5, .13, .7, S.win === 'grid' ? 0x5c5a58 : 0x6a6460, { mat: 'concrete' });
  if (S.win === 'arch') { for (const e of [-1, 1]) F.lathe(x + e * (w / 2 + .75), y, .5, [[.42, 0], [.42, .3], [.3, .4], [.27, h * .92], [.4, h], [.46, h + .3], [0, h + .3]], T, { mat: 'concrete', seg: 12 }); F.box(x, y + h + .3, .4, w + 2.6, .5, 1, T, m); }
  F.detail(() => {
    if (w < 4.6 && S.win !== 'arch') { // 바깥으로 활짝 열린 문짝
      const n = w > 2 ? 2 : 1, L = w / n - .04; for (const e of n > 1 ? [-1, 1] : [k % 2 ? 1 : -1]) { const c = x + e * (w / 2 + L / 2 + .12), q = k % 3 === 2 && e > 0 ? .12 : 0; F.box(c, y + .06, .2 + q / 2, L, h - .1, .07, S.leaf ?? 0x5a4636, { mat: 'wood', rot: -e * q }); for (const [v, u] of [[.12, .34], [.52, .4]]) for (const g of [-1, 1]) F.box(c + g * L * .23, y + h * v, .25 + q / 2, L * .36, h * u, .04, 0x4a3a2d, { rot: -e * q }); F.ball(c + e * (L / 2 - .12), y + h * .46, .3 + q, .05, 0xa08a50, { mat: 'paint', seg: 8 }); }
      F.box(x, y + h + t + .02, .3, w + .9, .1, .8, T, m); for (const e of [-1, 1]) F.beam([x + e * (w / 2 + .25), y + h - .25, .12], [x + e * (w / 2 + .25), y + h + t, .6], .09, T, m);
    } else if (S.win !== 'arch') { // 말려 올라간 셔터
      F.limb([x - w / 2 - .3, y + h + .5, .28], [x + w / 2 + .3, y + h + .5, .28], .32, .32, 0x6a6660, { mat: 'corrugated', seg: 14 }); for (const e of [-1, 1]) { F.box(x + e * (w / 2 + .1), y, .3, .14, h + .4, .12, 0x4a4844, { mat: 'rust' }); F.cyl(x + e * (w / 2 + .75), y, .75, .12, .9, 0xa08a30, { mat: 'paint' }); } for (let i = 0; i < 4; i++) F.box(x, y + h - .12 - i * .13, .3, w, .11, .05, 0x7a7670, { mat: 'paint' });
    }
    F.box(x + w / 2 + .7, y + h - .1, .16, .14, .3, .2, 0x2c2a2a, { mat: 'paint' }).box(x + w / 2 + .7, y + h - .35, .32, .2, .28, .2, 0x8a7a58, { mat: 'glass' }).only('bloom', () => F.box(x + w / 2 + .7, y + h - .37, .32, .23, .32, .23, 0xffd592, { glow: true })); // 폐허에서는 꺼진 벽등
  });
}

// 벽 한 면. W = 길이, doors = [{x, w, h}], sign = {x0, x1, y0}
export function facade(F, W, b, S, doors, sign, k0) {
  const H = b.h, T = S.trim, m = { mat: S.trimMat }, floors = b.floors ?? 1, fh = H / floors, gaps = [...doors].sort((a, c) => a.x - c.x), hit = (x, r, y0, y1) => doors.some(d => abs(x - d.x) < d.w / 2 + r + (d.w < 4.6 ? d.w / (d.w > 2 ? 2 : 1) + .3 : .9) && y0 < d.h + 1) || (sign && x + r > sign.x0 && x - r < sign.x1 && y1 > sign.y0);
  let p = -W / 2; for (const d of [...gaps, { x: W / 2 + 1, w: 2 }]) { const q = d.x - d.w / 2 - .25; if (q > p) F.box((p + q) / 2, -.35, .06, q - p, S.win === 'arch' ? 1.5 : .85, .16, S.win === 'arch' ? T : 0x5c5854, { mat: S.win === 'arch' || S.wall === 'brick' ? 'ashlar' : 'concrete' }); p = d.x + d.w / 2 + .25; } // 걸레받이 돌
  for (const e of [-1, 1]) { const x = e * (W / 2 - .22); F.box(x, 0, .07, .52, H, .2, T, m); if (S.quoin) F.detail(() => { for (let y = .55, i = 0; y < H - .8; y += .62, i++) F.box(e * (W / 2 - (i % 2 ? .5 : .32)), y, .12, i % 2 ? 1.05 : .68, .52, .2, T, { mat: 'concrete' }); }); }
  if (S.piers) for (let i = 1, n = round(W / 6); i < n; i++) { const x = -W / 2 + W * i / n; if (!hit(x, .1, 0, H)) F.box(x, 0, .12, .6, H - .3, .3, b.color, { mat: S.wall }).box(x, H - .3, .16, .8, .3, .44, T, m); }
  for (let f = 1; f < floors; f++) if (!sign || sign.y0 > f * fh + .3) F.box(0, f * fh - .1, .08, W, .24, .22, T, m);
  F.box(0, H - .42, .08, W, .42, .2, T, m).box(0, H - .14, .16, W + .3, .16, .4, T, m); // 처마 밑 돌림띠
  if (S.win !== 'grid') F.detail(() => { for (let i = 0, n = round(W / (S.win === 'arch' ? 1.5 : .8)); i < n; i++) F.box(-W / 2 + (i + .5) * W / n, H - .36, .2, .16, .22, .18, T, m); });
  const rows = b.windows ?? S.windows ?? 0; if (S.win === 'booth') { if (sign) for (const x of [-4, 0, 4]) { F.box(x, .95, .04, 2, 1.3, .05, GLASS, { mat: 'glass' }).box(x, .82, .25, 2.4, .1, .6, 0x5b4838); F.only('bloom', () => F.box(x, .95, .046, 2, 1.3, .05, 0xffd9a0, { glow: true }).emit(x, 1.7, .7, 0xffcf90, { size: 2.6, power: x ? 0 : 1 })); for (const e of [-1, 1]) F.box(x + e * 1.06, .95, .07, .12, 1.4, .16, T, m); F.detail(() => { for (let i = -4; i <= 4; i++) F.limb([x + i * .22, .95, .12], [x + i * .22, 2.25, .12], .014, .014, IRON); F.box(x, .3, .1, 1.9, .4, .06, T, m); }); } }
  if (S.win !== 'booth' && S.win !== 'none') for (let f = 0; f < rows; f++) {
    const n = max(1, floor((W - 1.4) / S.gap)), rh = H / rows; for (let i = 0; i < n; i++) {
      const x = (i + .5 - n / 2) * (W - 1.4) / n, k = i * 7 + f * 3 + k0, shop = S.shop && !f && doors.length && doors[0].main, w = S.win === 'arch' ? 1.5 : S.win === 'grid' ? min(3.2, S.gap * .55) : 1.25, h = S.win === 'arch' ? min(rh * .52, 4.6) : S.win === 'grid' ? rh * .42 : min(2.1, rh * .46), y = f * fh * (floors / rows) + (S.win === 'grid' ? rh * .36 : max(1, rh * .28)), wide = min(3, S.gap * .8);
      if (shop) { if (!hit(x, wide / 2, 0, 3)) shopfront(F, x, 0, wide, S, k); continue; } if (hit(x, w / 2 + (S.shutters ? .6 : .25), y, y + h + .3)) continue; windowUnit(F, x, y, w, h, S, k);
    }
  }
  doors.forEach((d, i) => door(F, d.x, 0, d.w, d.h, S, i + k0));
  F.detail(() => { const x = W / 2 - .75; F.limb([x, .3, .22], [x, H - .2, .22], .06, .06, 0x55524e, { mat: 'rust', seg: 8 }).limb([x, .35, .22], [x, .1, .55], .065, .07, 0x55524e, { mat: 'rust', seg: 8 }); for (let y = 1; y < H; y += 2.2) F.box(x, y, .18, .2, .07, .22, 0x4a4844, { mat: 'rust' }); });
}

// 지붕. 높이 y부터
export function roof(s, b, y, S, alongX) {
  const o = { mat: S.roof, solid: false }, T = S.trim, m = { mat: S.trimMat, solid: false }, { x, z, w, d } = b;
  if (b.roof === 'gable') {
    const R = b.roofH; s.gable(x, y, z, w + 2, R, d + 2, b.roofColor, alongX ? 'x' : 'z', { mat: S.roof, mat2: S.wall, color2: b.color, inset: 1 });
    const L = (alongX ? w : d) / 2 + 1, W = (alongX ? d : w) / 2 + 1, F = new Local(s, x, y, z, alongX ? 0 : PI / 2); // F: 용마루가 로컬 x축
    F.box(0, R - .1, 0, L * 2 + .1, .22, .34, b.roofColor, { mat: S.roof }); for (const e of [-1, 1]) { F.box(0, -.2, e * W, L * 2, .24, .14, T, m).limb([-L, -.02, e * (W + .12)], [L, -.02, e * (W + .12)], .11, .11, 0x55524e, { mat: 'rust', seg: 8 });
      for (const g of [-1, 1]) { F.beam([e * L, -.12, g * W], [e * L, R - .06, 0], .16, T, { ...m, w: .32 }); } F.lathe(e * L, R + .05, 0, [[.1, 0], [.14, .15], [.05, .3], [.12, .5], [.03, .75], [0, 1.1]], T, { mat: S.trimMat, seg: 8, smooth: true });
      const r = min(.8, R * .16), c = [e * (L - .92), R * .42, 0]; for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * PI, q = (i + 1) / 10 * 2 * PI; F.beam([c[0], c[1] + sin(a) * r, cos(a) * r], [c[0], c[1] + sin(q) * r, cos(q) * r], .16, T, m); } F.poly(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 2 * PI * e; return [c[0], c[1] + cos(a) * r, sin(a) * r]; }), GLASS, { mat: 'glass' }); // 박공의 둥근 창
    }
    F.detail(() => { for (const e of [-1, 1]) for (let i = 0, n = round(L * 2 / 1.1); i <= n; i++) F.box(-L + .1 + i * (L * 2 - .2) / n, -.32, e * (W - .45), .12, .2, .95, 0x4a3a2d); });
    if (S.chimney) { const u = L * .5, v = W * .45, base = R * (1 - .45) - .6; F.box(u, base, v, 1.3, R * .75, 1.1, 0x6a4a3e, { mat: 'brick' }).box(u, base + R * .75, v, 1.6, .25, 1.4, 0x6a645e, { mat: 'concrete' }); for (const e of [-.3, .3]) F.cyl(u + e, base + R * .75 + .25, v, .2, .6, 0x7a4a38, { mat: 'brick', r1: .16 }); }
    return;
  }
  s.box(x, y, z, w + 1, .3, d + 1, T, { mat: S.trimMat }); s.box(x, y + .3, z, w + .6, .3, d + .6, b.roofColor, { mat: S.roof }); const top = y + .6;
  if (b.roof === 'saw') for (let i = 0; i < 5; i++) { // 톱니 지붕: 한쪽은 골함석, 한쪽은 채광창
    const c = w / 5, u = x - w / 2 + (i + .5) * c, h = b.roofH, l = u - c / 2, q = u - c * .22, r = u + c / 2, z0 = z - d / 2, z1 = z + d / 2; s.poly([[q, top + h, z1], [r, top, z1], [r, top, z0], [q, top + h, z0]], b.roofColor, o).poly([[l, top, z0], [l, top, z1], [q, top + h, z1], [q, top + h, z0]], GLASS, { mat: 'glass' });
    for (const [k, e] of [[z1, 1], [z0, -1]]) s.poly(e > 0 ? [[l, top, k], [r, top, k], [q, top + h, k]] : [[r, top, k], [l, top, k], [q, top + h, k]], b.color, { mat: S.wall }); s.beam([q, top + h, z0 - .3], [q, top + h, z1 + .3], .4, 0x4a4e54, { mat: 'paint' }); const n = round(d / 2.6); for (let j = 0; j <= n; j++) { const k = z0 + d * j / n; s.beam([l, top, k], [q, top + h, k], .12, IRON); } for (const t of [.34, .67]) s.beam([l + (q - l) * t, top + h * t, z0], [l + (q - l) * t, top + h * t, z1], .1, IRON);
  } else if (S.battlement) { // 성벽 톱니와 받침돌
    for (const [L, D, yaw] of [[w, d, 0], [w, d, PI], [d, w, PI / 2], [d, w, -PI / 2]]) { const F = new Local(s, x, y, z, yaw), n = round(L / 2.2); F.box(0, .3, D / 2 + .3, L + 1.6, 1, .8, b.color, { mat: S.wall }); for (let i = 0; i < n; i++) { const u = -L / 2 + (i + .5) * L / n; F.box(u, 1.3, D / 2 + .3, L / n * .58, 1.15, .8, b.color, { mat: S.wall }).box(u, 2.45, D / 2 + .3, L / n * .58 + .16, .16, .96, T, m); } F.detail(() => { for (let i = 0; i <= n; i++) F.box(-L / 2 + i * L / n, -.7, D / 2 + .3, .5, 1, .8, T, m); }); }
  } else { // 난간벽과 옥상 설비
    for (const [L, D, yaw] of [[w, d, 0], [w, d, PI], [d, w, PI / 2], [d, w, -PI / 2]]) { const F = new Local(s, x, top, z, yaw); F.box(0, 0, D / 2 + .1, L + .7, .7, .3, b.color, { mat: S.wall }).box(0, .7, D / 2 + .1, L + .9, .12, .48, T, m); }
    const k = b.id.length, U = new Local(s, x, top, z, 0); U.box(w * .2, 0, -d * .15, 1.8, 1.1, 1.3, 0x6a6e70, { mat: 'paint' }).cyl(w * .2, 1.1, -d * .15, .5, .15, IRON, { seg: 14 }); for (const e of [-.12, .16]) U.cyl(-w * .25, 0, d * e, .22, 1.3, 0x6a6660, { mat: 'rust' }).cyl(-w * .25, 1.3, d * e, .34, .18, 0x5a5650, { mat: 'rust', r1: .12 });
    if (w > 13 && k % 2) { for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) U.limb([a * .9 - w * .1, 0, c * .9], [a * .8 - w * .1, 2, c * .8], .08, .08, IRON); U.cyl(-w * .1, 2, 0, 1.25, 1.9, OLD, { mat: 'wood', seg: 18 }).cyl(-w * .1, 3.9, 0, 1.4, .8, 0x4a4844, { mat: 'rust', r1: .1, seg: 18 }); for (const v of [2.3, 3.3]) U.cyl(-w * .1, v, 0, 1.28, .07, IRON, { seg: 18 }); }
    if (S.vents) for (let i = 0; i < floor(w / 14); i++) U.box(-w / 2 + 7 + i * 14, 0, d * .28, 4.5, .8, .9, 0x74787a, { mat: 'corrugated' });
  }
}

// 실내의 들보, 기둥, 굽도리. 벽에 붙어 있어 걷는 데 지장이 없다
export function inside(s, b, y, S) {
  if (S.tent) return; const w = b.w - 1, d = b.d - 1, h = b.h, long = w >= d, L = long ? w : d, D = long ? d : w, F = new Local(s, b.x, y, b.z, long ? 0 : PI / 2), arch = S.win === 'arch', steel = S.win === 'grid', c = steel ? 0x4c5056 : arch ? S.trim : 0x4a3a2d, m = { mat: steel ? 'paint' : arch ? 'ashlar' : 'wood' }, n = max(2, round(L / (arch ? 9 : 5)));
  F.detail(() => {
    for (let i = 1; i < n; i++) { const u = -L / 2 + L * i / n; F.box(u, h - .5, 0, .28, .42, D, c, m); if (steel) { F.box(u, h - .9, 0, .1, .06, D, c, m); for (let j = 0, k = round(D / 1.6); j < k; j++) F.beam([u, h - (j % 2 ? .88 : .5), -D / 2 + D * j / k], [u, h - (j % 2 ? .5 : .88), -D / 2 + D * (j + 1) / k], .06, c, m); } else for (const e of [-1, 1]) F.beam([u, h - 1.7, e * (D / 2 - .1)], [u, h - .45, e * (D / 2 - 1.2)], .2, c, m); }
  });
}
