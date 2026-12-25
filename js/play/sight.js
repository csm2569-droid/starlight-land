// 시야: 두 점 사이가 벽으로 막히지 않았는지. 손이 닿는지와 별님이가 플레이어를 보는지에 쓴다
export function clear(world, a, b, { skip = () => false, end = .97 } = {}) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dz), n = Math.ceil(L / 7) || 1, seen = new Set();
  for (let i = 0; i <= n; i++) for (const c of world.near(a.x + dx * i / n, a.z + dz * i / n)) {
    if (seen.has(c) || !c.enabled || c.type === 'ramp' || skip(c)) continue; seen.add(c);
    let t0 = 0, t1 = end; const ox = a.x - c.x, oz = a.z - c.z;
    if (c.type === 'cyl') {
      const A = dx * dx + dz * dz || 1e-9, B = ox * dx + oz * dz, C = ox * ox + oz * oz - c.r * c.r, q = B * B - A * C; if (q <= 0 || C < 0) continue;
      const s = Math.sqrt(q); t0 = Math.max(t0, (-B - s) / A); t1 = Math.min(t1, (-B + s) / A);
    } else {
      const u = ox * c.cos - oz * c.sin, v = ox * c.sin + oz * c.cos, du = dx * c.cos - dz * c.sin, dv = dx * c.sin + dz * c.cos; let ok = true;
      for (const [o, d, h] of [[u, du, c.hw], [v, dv, c.hd]]) { if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h) ok = false; continue; } const p = (-h - o) / d, q = (h - o) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (!ok) continue;
    }
    if (t0 >= t1) continue; const y = a.y + dy * (t0 + t1) / 2; if (y > c.y0 && y < c.y1) return false;
  }
  return true;
}

// 화면에 보이는 방향인지. view = { x, z, yaw }, 반각(라디안)
export function facing(view, x, z, half = .85) { const a = Math.atan2(-(x - view.x), -(z - view.z)) - view.yaw; return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < half; }
