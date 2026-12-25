// 충돌 판정: 세워진 원기둥(플레이어) 대 회전 상자, 원기둥, 경사로
export const BODY = { radius: .35, height: 1.75, step: .45 };
const CELL = 16, STEEP = 1.15;

export class CollisionWorld {
  constructor(terrain = null) { this.cells = new Map(); this.terrain = terrain; }

  add(c) {
    c.enabled ??= true;
    if (c.type === 'ramp') { c.x = (c.x0 + c.x1) / 2; c.z = (c.z0 + c.z1) / 2; c.hw = (c.x1 - c.x0) / 2; c.hd = (c.z1 - c.z0) / 2; }
    c.cos = Math.cos(c.rot ?? 0); c.sin = Math.sin(c.rot ?? 0);
    const ex = c.type === 'cyl' ? c.r : Math.abs(c.cos) * c.hw + Math.abs(c.sin) * c.hd, ez = c.type === 'cyl' ? c.r : Math.abs(c.sin) * c.hw + Math.abs(c.cos) * c.hd;
    const m = BODY.radius + .05;
    for (let i = Math.floor((c.x - ex - m) / CELL); i <= Math.floor((c.x + ex + m) / CELL); i++)
      for (let j = Math.floor((c.z - ez - m) / CELL); j <= Math.floor((c.z + ez + m) / CELL); j++) {
        const k = i * 1000 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(c);
      }
    return c;
  }
  near(x, z) { return this.cells.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? []; }

  // 발밑에서 디딜 수 있는 가장 높은 면. 없으면 null
  ground(x, z, feet) {
    let best = null; const t = this.terrain?.ground(x, z);
    if (t != null && t <= feet + BODY.step) best = { y: t, id: 'terrain' };
    for (const c of this.near(x, z)) {
      if (!c.enabled) continue;
      const dx = x - c.x, dz = z - c.z; let y;
      if (c.type === 'cyl') { if (dx * dx + dz * dz > c.r * c.r) continue; y = c.y1; }
      else {
        const u = dx * c.cos - dz * c.sin, v = dx * c.sin + dz * c.cos;
        if (Math.abs(u) > c.hw || Math.abs(v) > c.hd) continue;
        if (c.type === 'ramp') { const t = c.dir === 'n' ? (c.z1 - z) / (c.z1 - c.z0) : c.dir === 's' ? (z - c.z0) / (c.z1 - c.z0) : c.dir === 'e' ? (x - c.x0) / (c.x1 - c.x0) : (c.x1 - x) / (c.x1 - c.x0); y = c.y0 + (c.y1 - c.y0) * t; }
        else y = c.y1;
      }
      if (y <= feet + BODY.step && (!best || y > best.y)) best = { y, id: c.id };
    }
    return best;
  }

  // 벽에서 밀어내기. body = {x, y, z}
  resolve(body, skip = null) { // body.r = 다른 굵기, skip = 무시할 충돌체
    const R = body.r ?? BODY.radius; let hit = false;
    for (let pass = 0; pass < 4; pass++) {
      let moved = false;
      for (const c of this.near(body.x, body.z)) {
        if (!c.enabled || c.type === 'ramp' || skip?.(c) || body.y + BODY.step >= c.y1 || body.y + BODY.height <= c.y0) continue;
        const dx = body.x - c.x, dz = body.z - c.z;
        if (c.type === 'cyl') {
          const d = Math.hypot(dx, dz), need = c.r + R; if (d >= need) continue;
          const k = d > 1e-6 ? need / d : 0; body.x = k ? c.x + dx * k : c.x + need; body.z = k ? c.z + dz * k : c.z;
        } else {
          let u = dx * c.cos - dz * c.sin, v = dx * c.sin + dz * c.cos;
          const qu = Math.max(-c.hw, Math.min(c.hw, u)), qv = Math.max(-c.hd, Math.min(c.hd, v)), du = u - qu, dv = v - qv, d = Math.hypot(du, dv);
          if (d >= R) continue;
          if (d > 1e-6) { u = qu + du / d * R; v = qv + dv / d * R; }
          else if (c.hw - Math.abs(u) < c.hd - Math.abs(v)) u = Math.sign(u || 1) * (c.hw + R); else v = Math.sign(v || 1) * (c.hd + R);
          body.x = c.x + u * c.cos + v * c.sin; body.z = c.z - u * c.sin + v * c.cos;
        }
        moved = hit = true;
      }
      if (!moved) break;
    }
    return hit;
  }

  // 수평 이동 + 계단/경사 오르내리기 + 낙하. 빠르게 움직여도 벽을 뚫지 않도록 잘게 나눈다
  move(body, dx, dz, dt = 0) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .15));
    for (let i = 0; i < n; i++) {
      const px = body.x, pz = body.z, from = body.surface;
      body.x += dx / n; body.z += dz / n; this.resolve(body);
      let g = this.ground(body.x, body.z, body.y);
      if (from === 'terrain' && g?.id === 'terrain') { // 너무 가파른 비탈은 오르지 못한다
        const d = Math.hypot(body.x - px, body.z - pz), rise = g.y - body.y;
        if (d > 1e-5 && rise > d * STEEP) { body.x = px; body.z = pz; g = this.ground(px, pz, body.y); }
      }
      body.surface = g?.id ?? null;
      if (g && body.y - g.y <= BODY.step) { body.y = g.y; body.vy = 0; body.grounded = true; }
      else {
        body.grounded = false; body.vy = (body.vy ?? 0) - 18 * dt / n;
        body.y += body.vy * dt / n; if (g && body.y < g.y) { body.y = g.y; body.vy = 0; }
      }
    }
  }
}
