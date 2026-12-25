// 배치도 화면. 3D 맵과 같은 데이터를 그대로 그립니다.
import * as D from '../data/park.js';
import { trackPoints } from '../world/landmarks.js';
import { roadPath, world } from '../world/layout.js';

export class ParkMap {
  constructor(canvas, locks, onWarp) {
    this.go = onWarp; this.canvas = canvas; this.locks = locks; this.under = false; this.player = null;
    canvas.addEventListener('click', e => {
      if (this.game && this.game.trial === null) return; // 이야기에서는 지도로 이동할 수 없다. 챕터 시험에서는 할 수 있다
      const x = (e.offsetX - this.ox) / this.k, z = (e.offsetY - this.oy) / this.k; // offset 좌표는 무대가 돌아가 있어도 맞다
      const list = D.FACILITIES.filter(f => !!f.under === this.under);
      let best = null, bd = 45; for (const f of list) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; best = f; } }
      if (best) onWarp(best);
    });
  }
  // 높낮이를 밝기로 나타낸 바탕 그림
  relief() {
    if (this.shade) return this.shade; const t = this.terrain, c = document.createElement('canvas'), W = c.width = 560 / 2, HH = c.height = 590 / 2, g = c.getContext('2d'), im = g.createImageData(W, HH);
    for (let j = 0; j < HH; j++) for (let i = 0; i < W; i++) { const x = -279 + i * 2, z = -259 + j * 2, h = t.surface(x, z), l = (h - t.surface(x - 3, z - 3)) * 13, v = 34 + h * 6.5 + Math.max(-26, Math.min(26, l)), k = (j * W + i) * 4, out = z > 260 && Math.abs(x) > 140; im.data.set([v * .84, v * .98, v * .98, out ? 0 : 255], k); }
    g.putImageData(im, 0, 0); return this.shade = c;
  }
  draw() {
    const cv = this.canvas, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    const dpr = Math.min(2, devicePixelRatio || 1); cv.width = w * dpr; cv.height = h * dpr;
    const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const k = this.k = Math.min(w / 572, h / 602); this.ox = w / 2; this.oy = h / 2 - 35 * k; this.paint(g, k, this.ox, this.oy, this.under);
    const u = this.under, X = x => this.ox + x * k, Z = z => this.oy + z * k;
    const fs = h < 420 ? 13 : h < 620 ? 15 : 17; g.font = `${fs}px "Do Hyeon", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4; g.strokeStyle = '#11131e'; g.fillStyle = '#fff3dc';
    for (const f of D.FACILITIES) { if (!!f.under !== u) continue; const m = g.measureText(f.name).width / 2 + 4, x = Math.max(m, Math.min(w - m, X(f.x))), y = Z(f.z); g.strokeText(f.name, x, y); g.fillText(f.name, x, y); }
    if (!u) { g.font = `${fs - 3}px "Do Hyeon", sans-serif`; g.fillStyle = '#ffc27a'; for (const [n, x, z] of [['별똥별 롤러코스터', 97, 10], ['별똥별 떨어지기', 212, 84], ['찻잔', -98, 36]]) { g.strokeText(n, X(x), Z(z)); g.fillText(n, X(x), Z(z)); } }
    this.marks(g, X, Z, 8, u); const p = this.player; if (p && (p.body.y < -4) === u) { g.save(); g.translate(X(p.body.x), Z(p.body.z)); g.rotate(-p.yaw); g.fillStyle = '#ffd447'; g.strokeStyle = '#11131e'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -11); g.lineTo(7, 8); g.lineTo(0, 4); g.lineTo(-7, 8); g.closePath(); g.stroke(); g.fill(); g.restore(); }
  }
  // 이야기: 찢어진 지도를 얻은 쪽에만 살펴볼 곳이 표시된다. 지금 갈 곳은 늘 보인다
  marks(g, X, Z, size, u) {
    const G = this.game; if (!G) return; const star = (x, z, r, c) => { g.fillStyle = c; g.strokeStyle = '#11131e'; g.lineWidth = Math.max(1, r * .22); g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(X(x) + Math.cos(a) * q, Z(z) + Math.sin(a) * q); } g.closePath(); g.stroke(); g.fill(); };
    for (const o of G.leads(u)) star(o.x, o.z, size * .75, '#d8c9a0'); const at = G.goal?.at; if (at && !u) star(at[0], at[1], size * 1.25, '#ffd447');
  }
  // 글자와 플레이어를 뺀 지도 그림
  paint(g, k, ox, oy, u) {
    const X = x => ox + x * k, Z = z => oy + z * k, rect = (x0, z0, x1, z1) => [X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k];
    g.lineCap = g.lineJoin = 'round';
    g.globalAlpha = u ? .22 : 1; g.drawImage(this.relief(), ...rect(-280, -260, 280, 330));
    const T = D.TERRACE; g.fillStyle = '#5a6290'; g.fillRect(...rect(T.x0, T.z0, T.x1, T.z1));
    const col = { path: '#a39682', service: '#7c7f86', road: '#aaa8b8', avenue: '#c2c0d0' };
    for (const p of D.PONDS) { g.fillStyle = '#23405a'; g.beginPath(); g.ellipse(X(p.x), Z(p.z), p.rx * k, p.rz * k, 0, 0, 7); g.fill(); }
    for (const r of D.ROADS) { g.strokeStyle = col[r.kind]; g.lineWidth = Math.max(1.5, r.w * k); g.beginPath(); roadPath(r).forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.stroke(); }
    for (const p of D.PLAZAS) { g.fillStyle = { lot: '#6b6d74', plot: '#8d7f62' }[p.kind] ?? '#aaa8b8'; if (p.r) { g.beginPath(); g.arc(X(p.x), Z(p.z), p.r * k, 0, 7); g.fill(); } else g.fillRect(...rect(p.x - p.w / 2, p.z - p.d / 2, p.x + p.w / 2, p.z + p.d / 2)); }
    for (const f of D.FENCES) { g.strokeStyle = f.style === 'wall' ? '#d9c9b0' : '#9a93a8'; g.lineWidth = f.style === 'wall' ? 2.5 : 1; g.beginPath(); g.moveTo(X(f.a[0]), Z(f.a[1])); g.lineTo(X(f.b[0]), Z(f.b[1])); g.stroke(); }
    for (const b of D.BUILDINGS) { g.fillStyle = '#' + b.color.toString(16).padStart(6, '0'); g.strokeStyle = '#11131e'; g.lineWidth = 1; g.beginPath(); const n = b.round ?? 4; for (let i = 0; i < n; i++) { const [x, z] = b.round ? world(b, Math.sin((i + .5) / n * 6.2832) * b.r, Math.cos((i + .5) / n * 6.2832) * b.r) : world(b, (i === 0 || i === 3 ? -.5 : .5) * b.w, (i < 2 ? -.5 : .5) * b.d); g[i ? 'lineTo' : 'moveTo'](X(x), Z(z)); } g.closePath(); g.fill(); g.stroke(); }
    g.strokeStyle = '#e8dcc0'; for (const q of D.BRIDGES) { g.fillStyle = '#c9bfa8'; g.lineWidth = 1; g.fillRect(...rect(q.x0, q.z0, q.x1, q.z1)); g.strokeRect(...rect(q.x0, q.z0, q.x1, q.z1)); }
    g.strokeStyle = '#3a2c22'; g.lineWidth = Math.max(1.2, 2 * k); g.setLineDash([4, 2]); g.beginPath(); (this.track ??= trackPoints(6)).forEach(([x, , z], i) => g[i ? 'lineTo' : 'moveTo'](X(x), Z(z))); g.closePath(); g.stroke(); g.setLineDash([]);
    const disc = (x, z, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(X(x), Z(z), r * k, 0, 7); g.fill(); };
    disc(0, 0, 15, '#6a5b8f'); for (const l of D.LOOKOUTS) disc(l.x, l.z, l.r, '#7f86b0'); for (const v of D.PAVILIONS) disc(v[0], v[1], v[3], '#4a4a66'); disc(178, 20, 34, '#9a3038'); g.fillStyle = '#c8323c'; g.fillRect(...rect(-172, -31, -164, 41));
    g.globalAlpha = 1;
    if (u) { g.fillStyle = '#4e63a8'; g.strokeStyle = '#c6d2ff'; g.lineWidth = 1; for (const r of D.ROOMS) { const q = rect(r.x0, r.z0, r.x1, r.z1); g.fillRect(...q); g.strokeRect(...q); } }
    for (const q of this.gates) { if ((q.lock === 'starlight') !== u) continue; const on = this.locks.isLocked(q.lock); g.fillStyle = on ? '#ff5a52' : '#6fe0a0'; g.strokeStyle = '#11131e'; g.lineWidth = 1.5; g.beginPath(); on ? g.rect(X(q.x) - 4, Z(q.z) - 4, 8, 8) : g.arc(X(q.x), Z(q.z), 4.5, 0, 7); g.fill(); g.stroke(); }
  }
  // 오른쪽 위 미니맵: 미리 그려 둔 지도에서 내 주변만 잘라 보여 준다 (북쪽이 위)
  mini(cv) {
    const p = this.player, u = p.body.y < -4, K = 1.6, W = 620, w = cv.clientWidth, dpr = Math.min(2, devicePixelRatio || 1), size = Math.round(w * dpr); if (!w) return;
    let base = (this.cache ??= {})[u]; if (!base) { base = this.cache[u] = document.createElement('canvas'); base.width = base.height = W * K; const g = base.getContext('2d'); g.fillStyle = '#10141f'; g.fillRect(0, 0, W * K, W * K); this.paint(g, K, W / 2 * K, (W / 2 - 35) * K, u); this.marks(g, x => (W / 2 + x) * K, z => (W / 2 - 35 + z) * K, 9, u); }
    if (cv.width !== size) cv.width = cv.height = size; const g = cv.getContext('2d'), R = 62, s = size / (R * 2); g.fillStyle = '#10141f'; g.fillRect(0, 0, size, size);
    g.save(); g.scale(s / K, s / K); g.drawImage(base, (R - p.body.x - W / 2) * K, (R - p.body.z - W / 2 + 35) * K); g.restore();
    g.translate(size / 2, size / 2); g.rotate(-p.yaw); const a = size / 15; g.fillStyle = 'rgba(255,212,71,.2)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, size * .3, -Math.PI / 2 - .5, -Math.PI / 2 + .5); g.fill(); g.fillStyle = '#ffd447'; g.strokeStyle = '#11131e'; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(0, -a); g.lineTo(a * .66, a * .75); g.lineTo(0, a * .36); g.lineTo(-a * .66, a * .75); g.closePath(); g.stroke(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0);
  }
}
