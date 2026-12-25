// 부품 목록 → 메시. 부품을 하나로 합치면서 실제 크기에 맞는 텍스처 좌표와 재질 번호를 함께 기록합니다.
import * as THREE from 'three';
import { LAYER, TILE } from './materials.js';

const { PI, sin, cos, hypot, abs, max, min, round } = Math, TAU = PI * 2, GRAIN = new Set([LAYER.wood, LAYER.bark]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, side = d => unit(cross(d, abs(d[1]) > .95 ? [0, 0, 1] : [0, 1, 0])), fract = v => v - Math.floor(v);

let ROUND = 1; // 둥근 부품을 나누는 정도. 휴대폰에서는 줄여서 가볍게 그린다
export const setRoundness = k => { ROUND = k; };
const cut = n => n > 8 ? max(8, round(n * ROUND)) : n;

export class Builder {
  constructor() { this.n = this.m = 0; this.P = new Float32Array(3072); this.N = new Int8Array(4096); this.T = new Float32Array(3072); this.C = new Uint8Array(4096); this.I = new Uint32Array(4096); this.r = this.g = this.b = 255; this.l = 0; this.size = 4; this.ph = 0; }
  grow(k) { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; }
  v(x, y, z, nx, ny, nz, u, v, shade = 1, edge = 1) {
    const n = this.n++, i = n * 3, j = n * 4; if (i + 3 > this.P.length) { this.grow('P'); this.grow('T'); } if (j + 4 > this.C.length) { this.grow('C'); this.grow('N'); }
    this.P[i] = x; this.P[i + 1] = y; this.P[i + 2] = z; this.N[j] = nx * 127; this.N[j + 1] = ny * 127; this.N[j + 2] = nz * 127; this.T[i] = u; this.T[i + 1] = v; this.T[i + 2] = edge;
    this.C[j] = this.r * shade; this.C[j + 1] = this.g * shade; this.C[j + 2] = this.b * shade; this.C[j + 3] = this.l + this.ph * 32; return n;
  }
  t(a, b, c) { if (this.m + 3 > this.I.length) this.grow('I'); this.I[this.m++] = a; this.I[this.m++] = b; this.I[this.m++] = c; }

  // 임의 방향 상자. X, Y, Z는 축, a, b, c는 절반 크기
  block(o, X, Y, Z, a, b, c, foot) {
    const s = this.size, grain = GRAIN.has(this.l), k = grain ? fract((o[0] * 1.7 + o[1] * 3.1 + o[2] * 2.3) * 7.13) : 0, lim = 2 / 255;
    for (const [N, U, V, n, u, v] of [[X, Z, Y, a, c, b], [Y, X, Z, b, a, c], [Z, X, Y, c, a, b]]) for (const d of [1, -1]) {
      if (u < lim || v < lim) continue; const flip = dot(cross(U, V), N) * d < 0, q = [];
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const x = o[0] + N[0] * n * d + U[0] * u * i + V[0] * v * j, y = o[1] + N[1] * n * d + U[1] * u * i + V[1] * v * j, z = o[2] + N[2] * n * d + U[2] * u * i + V[2] * v * j, p = (x * U[0] + y * U[1] + z * U[2]) / s, w = (x * V[0] + y * V[1] + z * V[2]) / s;
        q.push(grain && v > u ? this.v(x, y, z, N[0] * d, N[1] * d, N[2] * d, w + k, p + k, foot && V[1] > .9 && j < 0 ? foot : 1) : this.v(x, y, z, N[0] * d, N[1] * d, N[2] * d, p + k, -w + k, foot && V[1] > .9 && j < 0 ? foot : 1));
      }
      flip ? (this.t(q[0], q[2], q[1]), this.t(q[0], q[3], q[2])) : (this.t(q[0], q[1], q[2]), this.t(q[0], q[2], q[3]));
    }
  }
  // 격자 곡면. at(i, j) = i번째 줄 j번째 점. wrap이면 옆으로 이어진다. 같은 점을 두 번 넣으면 모서리가 각지게 꺾인다
  surface(rows, cols, at, { wrap = false, hard = false, foot = 0, around = 0 } = {}) {
    const P = []; for (let i = 0; i < rows; i++) { const r = []; for (let j = 0; j < cols; j++) r.push(at(i, j)); P.push(r); }
    const near = (a, b) => hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-3, s = this.size, W = wrap ? cols + 1 : cols, grain = GRAIN.has(this.l), G = (i, j) => P[i][wrap ? (j + cols) % cols : max(0, min(cols - 1, j))];
    const mid = P[rows >> 1]; let len = 0; for (let j = 1; j < W; j++) len += hypot(...sub(G(rows >> 1, j), mid[j - 1])); const rep = wrap && len > s * .6 ? max(1, round(len / s)) : len / s, V = []; let v = (P[0][0][0] * .37 + P[0][0][2] * .53) % 1;
    for (let i = 0; i < rows; i++) { if (i) v += hypot(...sub(P[i][0], P[i - 1][0])) / s; V.push(foot ? P[i][0][1] / s : v); }
    const put = (i, j, n) => { const p = G(i, j), u = j / (W - 1) * rep + around; return grain ? this.v(...p, ...n, V[i], u, foot && !i ? foot : 1) : this.v(...p, ...n, u, -V[i], foot && !i ? foot : 1); };
    if (hard) { for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < W; j++) { const a = G(i, j), b = G(i, j + 1), c = G(i + 1, j + 1), d = G(i + 1, j), n = unit(cross(sub(near(a, b) ? c : b, near(a, b) ? d : a), sub(near(c, d) ? c : d, a))), q = [put(i, j, n), put(i, j + 1, n), put(i + 1, j + 1, n), put(i + 1, j, n)]; this.t(q[0], q[1], q[2]); this.t(q[0], q[2], q[3]); } return; }
    const base = this.n;
    for (let i = 0; i < rows; i++) for (let j = 0; j < W; j++) {
      const p = G(i, j); let up = i + 1 < rows && !near(P[i + 1][j % cols], p) ? P[i + 1][j % cols] : p, dn = i && !near(P[i - 1][j % cols], p) ? P[i - 1][j % cols] : p; if (i && near(P[i - 1][j % cols], p)) dn = p; else if (i + 1 < rows && near(P[i + 1][j % cols], p)) up = p;
      let U = sub(G(i, j + 1), G(i, j - 1)); if (hypot(...U) < 1e-4) { const k = i ? i - 1 : 1; U = sub(G(k, j + 1), G(k, j - 1)); } put(i, j, unit(cross(U, sub(up, dn))));
    }
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < W; j++) { const a = base + i * W + j; if (near(G(i, j), G(i + 1, j)) && near(G(i, j + 1), G(i + 1, j + 1))) continue; this.t(a, a + 1, a + W + 1); this.t(a, a + W + 1, a + W); }
  }
  tube(a, b, r0, r1, seg, { caps = true, hard = false, foot = 0, rot = 0 } = {}) {
    const Y = unit(sub(b, a)), X = abs(Y[1]) > .999 ? [cos(rot), 0, -sin(rot)] : side(Y), Z = cross(Y, X), at = (c, r, j) => { const t = j / seg * TAU, u = cos(t) * r, w = sin(t) * r; return [c[0] + X[0] * u + Z[0] * w, c[1] + X[1] * u + Z[1] * w, c[2] + X[2] * u + Z[2] * w]; };
    this.surface(2, seg, (i, j) => i ? at(b, r1, j) : at(a, r0, j), { wrap: true, hard, foot });
    if (caps) for (const [c, r, d] of [[a, r0, -1], [b, r1, 1]]) if (r > .02) this.fan(Array.from({ length: seg }, (_, j) => at(c, r, d > 0 ? j : seg - 1 - j)));
  }
  fan(p) { // 평평한 볼록 다각형
    let n = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } n = unit(n);
    const U = abs(n[1]) > .95 ? [1, 0, 0] : unit([n[2], 0, -n[0]]), V = abs(n[1]) > .95 ? [0, 0, -1] : cross(n, U), s = this.size, k = p.map(q => this.v(...q, ...n, dot(q, U) / s, -dot(q, V) / s)); for (let i = 2; i < k.length; i++) this.t(k[0], k[i - 1], k[i]);
  }

  add(p) { this.ph = (p.ph ?? 0) + (p.neat ? 4 : 0);
    const c = p.color; this.r = c >> 16; this.g = c >> 8 & 255; this.b = c & 255; this.l = LAYER[p.mat] ?? 0; this.size = TILE[this.l] * (p.scale ?? 1); const foot = p.h > 2 ? .72 : 0, seg = p.seg ? cut(p.seg) : 0;
    switch (p.shape) {
      case 'box': { const k = cos(p.rot), n = sin(p.rot); return this.block([p.x, p.y + p.h / 2, p.z], [k, 0, -n], [0, 1, 0], [n, 0, k], p.w / 2, p.h / 2, p.d / 2, foot); }
      case 'beam': { const Y = unit(sub(p.b, p.a)), X = side(Y); return this.block([(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2], X, Y, cross(X, Y), (p.w ?? p.t) / 2, hypot(...sub(p.b, p.a)) / 2, p.t / 2); }
      case 'cyl': return this.tube([p.x, p.y, p.z], [p.x, p.y + p.h, p.z], p.r, p.r1, seg, { hard: seg <= 8 && p.seg <= 8 && p.r > .6, foot, caps: !p.open, rot: p.rot ?? 0 });
      case 'limb': return this.tube(p.a, p.b, p.r0, p.r1, seg, { caps: seg > 6 });
      case 'ball': { const R = max(5, round(seg * .7)); return this.surface(R + 1, seg, (i, j) => { const t = i / R * PI, a = j / seg * TAU; return [p.x + sin(t) * cos(a) * p.r * p.sx, p.y - cos(t) * p.r * p.sy, p.z - sin(t) * sin(a) * p.r * p.sz]; }, { wrap: true }); }
      case 'rock': { // 무작위 평면으로 깎아 낸 바위
        let s = abs(p.x * 91 + p.z * 57 | 0) % 9973 + 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; rnd(); const cut = Array.from({ length: 13 }, () => { const y = rnd() * 1.7 - .7, a = rnd() * TAU, k = Math.sqrt(max(0, 1 - y * y)); return [unit([cos(a) * k, y, sin(a) * k]), .62 + rnd() * .3]; }), q = rnd() * 9, R = seg * .7 | 0;
        return this.surface(R + 1, seg, (i, j) => { const t = i / R * PI, a = j / seg * TAU, d = [sin(t) * cos(a), -cos(t), -sin(t) * sin(a)]; let m = 1.04; for (const [n, h] of cut) { const e = dot(n, d); if (e > .05) m = min(m, h / e); } m += .05 * sin(d[0] * 7 + q) * sin(d[1] * 9 + q) * sin(d[2] * 8); return [p.x + d[0] * m * p.sx, p.y + d[1] * m * p.sy, p.z + d[2] * m * p.sz]; }, { wrap: true });
      }
      case 'torus': { const n = p.seg ?? 72, k = p.ring ?? 8; return this.surface(n + 1, k, (i, j) => { const a = i / n * TAU, b = -j / k * TAU, r = p.r + cos(b) * p.t, h = sin(b) * p.t, u = cos(a) * r, w = sin(a) * r; return p.axis === 'x' ? [p.x + h, p.y + w, p.z + u] : p.axis === 'y' ? [p.x + w, p.y + h, p.z + u] : [p.x + u, p.y + w, p.z + h]; }, { wrap: true }); }
      case 'lathe': { const n = p.prof.length, r = p.rot ?? 0; return this.surface(n, seg, (i, j) => { const a = j / seg * TAU + r; return [p.x + cos(a) * p.prof[i][0], p.y + p.prof[i][1], p.z - sin(a) * p.prof[i][0]]; }, { wrap: true, hard: p.seg <= 8 && !p.smooth, foot }); }
      case 'loft': { // 점들을 따라 굵기가 변하는 매끈한 관
        const n = p.pts.length, F = []; let X = null; for (let i = 0; i < n; i++) { const Y = unit(sub(p.pts[min(n - 1, i + 1)], p.pts[max(0, i - 1)])); X = X ? unit(sub(X, Y.map(v => v * dot(X, Y)))) : side(Y); F.push([X, cross(Y, X)]); }
        const at = (i, j) => { const a = j / seg * TAU, u = cos(a) * p.r[i], w = sin(a) * p.r[i] * p.flat, [A, B] = F[i], o = p.pts[i]; return [o[0] + A[0] * u + B[0] * w, o[1] + A[1] * u + B[1] * w, o[2] + A[2] * u + B[2] * w]; };
        this.surface(n, seg, at, { wrap: true }); for (const i of [0, n - 1]) if (p.r[i] > .05) this.fan(Array.from({ length: seg }, (_, j) => at(i, i ? j : seg - 1 - j))); return;
      }
      case 'grid': return this.surface(p.pts.length / p.cols, p.cols, (i, j) => p.pts[i * p.cols + j]);
      case 'poly': return this.fan(p.pts);
      case 'mesh': {
        const n = p.pos.length / 3, N = new Float32Array(p.pos.length), Q = p.pos; for (let i = 0; i < p.idx.length; i += 3) { const [a, b, c] = [p.idx[i] * 3, p.idx[i + 1] * 3, p.idx[i + 2] * 3], k = cross([Q[b] - Q[a], Q[b + 1] - Q[a + 1], Q[b + 2] - Q[a + 2]], [Q[c] - Q[a], Q[c + 1] - Q[a + 1], Q[c + 2] - Q[a + 2]]); for (const v of [a, b, c]) { N[v] += k[0]; N[v + 1] += k[1]; N[v + 2] += k[2]; } }
        const o = this.n; for (let i = 0; i < n; i++) { const j = i * 3; this.v(Q[j], Q[j + 1], Q[j + 2], ...unit([N[j], N[j + 1], N[j + 2]]), Q[j] / this.size, Q[j + 2] / this.size, 1, p.edge?.[i] ?? 1); } for (let i = 0; i < p.idx.length; i += 3) this.t(o + p.idx[i], o + p.idx[i + 1], o + p.idx[i + 2]); return;
      }
      case 'gable': { // 지붕면은 mat, 박공 벽은 mat2/color2
        const [L, W] = p.ridge === 'x' ? [p.w / 2, p.d / 2] : [p.d / 2, p.w / 2], r = (p.rot ?? 0) + (p.ridge === 'z' ? PI / 2 : 0), k = cos(r), n = sin(r), q = (x, y, z) => [p.x + x * k + z * n, p.y + y, p.z - x * n + z * k];
        this.fan([q(-L, 0, W), q(L, 0, W), q(L, p.h, 0), q(-L, p.h, 0)]); this.fan([q(L, 0, -W), q(-L, 0, -W), q(-L, p.h, 0), q(L, p.h, 0)]);
        const e = p.color2 ?? c; this.r = e >> 16; this.g = e >> 8 & 255; this.b = e & 255; this.l = LAYER[p.mat2 ?? p.mat]; this.size = TILE[this.l]; const i = p.inset ?? 0, h = p.h * (1 - i / W); this.fan([q(L - i, 0, W), q(L - i, 0, -W), q(L - i, p.h, 0)]); this.fan([q(i - L, 0, -W), q(i - L, 0, W), q(i - L, p.h, 0)]); this.fan([q(-L, 0, -W), q(L, 0, -W), q(L, 0, W), q(-L, 0, W)]); return;
      }
      case 'ramp': { // 계단 모양 (충돌은 경사면)
        const n = round((p.y1 - p.y0) / .2), w = p.x1 - p.x0, d = p.z1 - p.z0, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
        for (let i = 0; i < n; i++) { const h = (i + 1) / n * (p.y1 - p.y0), t = (i + .5) / n, lo = 0, o = p.dir === 'n' ? [(p.x0 + p.x1) / 2, 0, p.z1 - t * d] : [p.x0 + t * w, 0, (p.z0 + p.z1) / 2], [a, b] = p.dir === 'n' ? [w / 2, d / n / 2 + .02] : [w / n / 2 + .02, d / 2]; o[1] = p.y0 + (h - .05 + lo) / 2; this.block(o, X, Y, Z, a, (h - .05 - lo) / 2, b); o[1] = p.y0 + h - .025; this.block(o, X, Y, Z, a, .025, b + (p.dir === 'n' ? .04 : 0)); }
      }
    }
  }
  geometry(glow) {
    const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(this.P.slice(0, n * 3), 3)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(this.I.subarray(0, this.m)) : this.I.slice(0, this.m), 1));
    if (glow) { const c = new Float32Array(n * 3), k = new THREE.Color(); for (let i = 0; i < n; i++) { k.setRGB(this.C[i * 4] / 255, this.C[i * 4 + 1] / 255, this.C[i * 4 + 2] / 255, THREE.SRGBColorSpace); c.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('ph', new THREE.BufferAttribute(Float32Array.from({ length: n }, (_, i) => this.C[i * 4 + 3] >> 5), 1)); return g; }
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.slice(0, n * 4), 4, true)); g.setAttribute('tuv', new THREE.BufferAttribute(this.T.slice(0, n * 3), 3)); g.setAttribute('tint', new THREE.BufferAttribute(this.C.slice(0, n * 4), 4)); return g;
  }
}
export const merge = (parts, glow) => { const b = new Builder(); for (const p of parts) b.add(p); return b.geometry(glow); };
