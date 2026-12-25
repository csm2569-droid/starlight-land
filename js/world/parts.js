// 부품 목록. 화면에 그릴 모양과 충돌체를 한 번에 정의합니다. (three.js에 의존하지 않음)
// 색으로 정해 둔 기본 재질. 부품에 mat을 직접 주면 그쪽이 우선한다 (재질 이름은 materials.js의 TABLE)
const MAT = { 0x4a3a2d: 'wood', 0x4d3b2c: 'wood', 0x43342a: 'wood', 0x3f3227: 'wood', 0x57432f: 'wood', 0x5b4838: 'wood', 0x4a3c33: 'wood', 0x24222a: 'paint', 0x5e3a2c: 'rust', 0x35373e: 'paint', 0x3a3d46: 'paint', 0xa39c8c: 'ceramic' };

export class Structure {
  constructor(id, facility = null, mat = 'plaster') { this.id = id; this.facility = facility; this.mat = mat; this.fine = false; this.parts = []; this.colliders = []; this.signs = []; this.emitters = []; }

  // 부품 하나를 재질과 함께 등록한다
  part(p, { mat, scale, glow = false } = {}) { p.mat = mat ?? MAT[p.color] ?? this.mat; p.glow = glow; if (scale) p.scale = scale; if (this.fine) p.fine = true; if (this.ph) p.ph = this.ph; if (this.neat && !glow) p.neat = 1; this.parts.push(p); return this; }
  // 한쪽 상태에서만 보이는 부품과 조명. when = 'ruin'(폐허) 또는 'bloom'(정상). 충돌은 두 상태가 같아야 하므로 바뀌지 않는다
  only(when, fn) { const was = this.ph; this.ph = when === 'ruin' ? 1 : 2; fn(this); this.ph = was; return this; }
  // 콜백 안에서 만든 부품은 가까이 갔을 때만 그리는 세부 장식이 된다
  detail(fn) { const was = this.fine; this.fine = true; fn(this); this.fine = was; return this; }

  // 바닥 높이 y에서 시작하는 상자. (x,z)는 중심
  box(x, y, z, w, h, d, color, o = {}) {
    const { rot = 0, solid = true, visible = true } = o; if (visible) this.part({ shape: 'box', x, y, z, w, h, d, rot, color }, o);
    if (solid) this.colliders.push({ type: 'box', id: this.id, x, z, hw: w / 2, hd: d / 2, rot, y0: y, y1: y + h });
    return this;
  }
  // 원기둥/원뿔대. r1 = 위쪽 반지름
  cyl(x, y, z, r, h, color, o = {}) {
    const { r1 = r, seg = 20, solid = true, open = false, rot = 0 } = o; this.part({ shape: 'cyl', x, y, z, r, r1, h, seg, rot, color, open }, o);
    if (solid) this.colliders.push({ type: 'cyl', id: this.id, x, z, r: Math.max(r, r1), y0: y, y1: y + h });
    return this;
  }
  beam(a, b, t, color, o = {}) { return this.part({ shape: 'beam', a, b, t, w: o.w, color }, o); }
  // 두 점을 잇는 가늘어지는 원기둥 (가지, 전선, 다리). 충돌 없음
  limb(a, b, r0, r1, color, o = {}) { return this.part({ shape: 'limb', a, b, r0, r1, seg: o.seg ?? 6, color }, o); }
  ball(x, y, z, r, color, o = {}) { const { sx = 1, sy = 1, sz = 1, seg = 12 } = o; return this.part({ shape: 'ball', x, y, z, r, sx, sy, sz, seg, color }, o); }
  // 깎인 바위. sx, sy, sz는 반지름
  rock(x, y, z, sx, sy, sz, color, o = {}) { return this.part({ shape: 'rock', x, y, z, sx, sy, sz, seg: o.seg ?? 14, color }, { mat: 'rock', ...o }); }
  // 단면 [반지름, 높이] 목록을 돌려 만든 회전체 (기둥, 분수, 난간 동자)
  lathe(x, y, z, prof, color, o = {}) { return this.part({ shape: 'lathe', x, y, z, prof, seg: o.seg ?? 14, rot: o.rot ?? 0, smooth: o.smooth, color }, o); }
  // 점을 따라 굵기 r[]이 변하는 매끈한 관 (동물, 나무, 휜 파이프)
  loft(pts, r, color, o = {}) { return this.part({ shape: 'loft', pts, r: Array.isArray(r) ? r : pts.map(() => r), seg: o.seg ?? 8, flat: o.flat ?? 1, color }, o); }
  // 줄마다 cols개씩 늘어놓은 점으로 만든 곡면 (천막, 차양)
  grid(pts, cols, color, o = {}) { return this.part({ shape: 'grid', pts, cols, color }, o); }
  poly(pts, color, o = {}) { return this.part({ shape: 'poly', pts, color }, o); }
  // 광원. flicker 0 = 고정, 1 = 심하게 깜빡임. size = 빛무리 크기, power = 주변을 비추는 세기(0이면 빛무리만)
  emit(x, y, z, color, { flicker = 0, size = 2.2, power = 1 } = {}) { this.emitters.push({ x, y, z, color, flicker, size, power, phase: (x * 12.9 + z * 7.7) % 100, ph: this.ph ?? 0 }); return this; }
  torus(x, y, z, r, t, color, o = {}) { return this.part({ shape: 'torus', x, y, z, r, t, axis: o.axis ?? 'x', seg: o.seg, ring: o.ring, color }, o); }
  // 삼각 지붕. ridge = 용마루가 뻗는 축. mat2, color2 = 박공 벽
  gable(x, y, z, w, h, d, color, ridge = 'x', o = {}) { return this.part({ shape: 'gable', x, y, z, w, h, d, color, ridge, mat2: o.mat2, color2: o.color2, inset: o.inset }, o); }
  ramp(r, color, o = {}) { this.part({ shape: 'ramp', ...r, color }, o); this.colliders.push({ type: 'ramp', id: r.id, ...r }); return this; }
  sign(o) { this.signs.push(o); return this; }

  // 구조물 전체를 위아래로 옮긴다
  lift(dy) {
    if (!dy) return this;
    for (const p of this.parts) { if (p.a && Array.isArray(p.a)) { p.a = [p.a[0], p.a[1] + dy, p.a[2]]; p.b = [p.b[0], p.b[1] + dy, p.b[2]]; } else if (p.pts) p.pts = p.pts.map(([x, y, z]) => [x, y + dy, z]); else { if (p.y !== undefined) p.y += dy; if (p.y0 !== undefined) { p.y0 += dy; p.y1 += dy; } } }
    for (const c of this.colliders) { c.y0 += dy; c.y1 += dy; }
    for (const o of [...this.signs, ...this.emitters]) o.y += dy;
    return this;
  }
  // (cx, cz)를 중심으로 회전한다
  rotate(cx, cz, yaw) {
    const c = Math.cos(yaw), n = Math.sin(yaw), turn = (x, z) => [cx + (x - cx) * c + (z - cz) * n, cz - (x - cx) * n + (z - cz) * c];
    for (const p of this.parts) { if (p.a) { for (const k of ['a', 'b']) { const [x, z] = turn(p[k][0], p[k][2]); p[k] = [x, p[k][1], z]; } } else if (p.pts) p.pts = p.pts.map(([x, y, z]) => { const [u, v] = turn(x, z); return [u, y, v]; }); else { [p.x, p.z] = turn(p.x, p.z); p.rot = (p.rot ?? 0) + yaw; } }
    for (const o of [...this.colliders, ...this.emitters]) { [o.x, o.z] = turn(o.x, o.z); if (o.rot !== undefined) o.rot += yaw; }
    for (const o of this.signs) { [o.x, o.z] = turn(o.x, o.z); o.yaw = (o.yaw ?? { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 }[o.side]) + yaw; }
    return this;
  }
  move(dx, dz) {
    if (!dx && !dz) return this; const m = ([x, y, z]) => [x + dx, y, z + dz];
    for (const p of this.parts) { if (p.a) { p.a = m(p.a); p.b = m(p.b); } else if (p.pts) p.pts = p.pts.map(m); else { p.x += dx; p.z += dz; } }
    for (const o of [...this.colliders, ...this.signs, ...this.emitters]) { o.x += dx; o.z += dz; }
    return this;
  }
  append(s) { for (const k of ['parts', 'colliders', 'signs', 'emitters']) this[k].push(...s[k]); return this; }
}

// 사각형에서 구멍들을 빼고 남은 사각형 목록
export function subtractRects(rect, holes) {
  let out = [rect];
  for (const h of holes) {
    const next = [];
    for (const r of out) {
      const x0 = Math.max(r.x0, h.x0), x1 = Math.min(r.x1, h.x1), z0 = Math.max(r.z0, h.z0), z1 = Math.min(r.z1, h.z1);
      if (x0 >= x1 || z0 >= z1) { next.push(r); continue; }
      if (r.z0 < z0) next.push({ ...r, z1: z0 });
      if (z1 < r.z1) next.push({ ...r, z0: z1 });
      if (r.x0 < x0) next.push({ ...r, x1: x0, z0, z1 });
      if (x1 < r.x1) next.push({ ...r, x0: x1, z0, z1 });
    }
    out = next;
  }
  return out;
}

// 1차원 구간 [a,b]에서 개구부를 뺀 구간들
export function spans(a, b, openings) {
  const out = []; let p = a;
  for (const o of [...openings].sort((m, n) => m.at - n.at)) {
    if (o.at - o.w / 2 > p) out.push([p, o.at - o.w / 2]);
    p = Math.max(p, o.at + o.w / 2);
  }
  if (p < b) out.push([p, b]);
  return out;
}

export function slab(s, r, y0, y1, color, opt) {
  s.box((r.x0 + r.x1) / 2, y0, (r.z0 + r.z1) / 2, r.x1 - r.x0, y1 - y0, r.z1 - r.z0, color, opt);
}

// 위치와 방향이 정해진 소품용 좌표계. 로컬 +z가 소품의 앞쪽, yaw 0 = 남쪽을 향함
export class Local {
  constructor(s, x, y, z, yaw = 0) { Object.assign(this, { s, x, y, z, yaw, c: Math.cos(yaw), n: Math.sin(yaw) }); }
  at(x, y, z) { return [this.x + x * this.c + z * this.n, this.y + y, this.z - x * this.n + z * this.c]; }
  box(x, y, z, w, h, d, color, o = {}) { const p = this.at(x, y, z); this.s.box(...p, w, h, d, color, { solid: false, ...o, rot: this.yaw + (o.rot ?? 0) }); return this; }
  cyl(x, y, z, r, h, color, o = {}) { this.s.cyl(...this.at(x, y, z), r, h, color, { solid: false, seg: 10, ...o }); return this; }
  limb(a, b, r0, r1, color, o) { this.s.limb(this.at(...a), this.at(...b), r0, r1, color, o); return this; }
  ball(x, y, z, r, color, o) { this.s.ball(...this.at(x, y, z), r, color, o); return this; }
  lathe(x, y, z, prof, color, o = {}) { this.s.lathe(...this.at(x, y, z), prof, color, { ...o, rot: this.yaw + (o.rot ?? 0) }); return this; }
  torus(x, y, z, r, t, color, o) { this.s.torus(...this.at(x, y, z), r, t, color, o); return this; } // 축은 돌지 않으므로 yaw가 0이거나 axis가 y일 때만
  rock(x, y, z, sx, sy, sz, color, o) { this.s.rock(...this.at(x, y, z), sx, sy, sz, color, o); return this; }
  loft(pts, r, color, o) { this.s.loft(pts.map(p => this.at(...p)), r, color, o); return this; }
  grid(pts, cols, color, o) { this.s.grid(pts.map(p => this.at(...p)), cols, color, o); return this; }
  beam(a, b, t, color, o) { this.s.beam(this.at(...a), this.at(...b), t, color, o); return this; }
  detail(fn) { this.s.detail(() => fn(this)); return this; }
  only(when, fn) { this.s.only(when, () => fn(this)); return this; }
  poly(pts, color, o) { this.s.poly(pts.map(p => this.at(...p)), color, o); return this; }
  emit(x, y, z, color, o) { this.s.emit(...this.at(x, y, z), color, o); return this; }
  block(x, y, z, w, h, d) { this.s.box(...this.at(x, y, z), w, h, d, 0, { rot: this.yaw, visible: false }); return this; } // 보이지 않는 충돌체
}
