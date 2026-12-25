// 잠금 구역 관리. 같은 lock 그룹의 문은 함께 열리고 닫힙니다.
import { LOCKS } from '../data/park.js';

export class LockSystem {
  constructor(gates, world) {
    this.state = Object.fromEntries(Object.entries(LOCKS).map(([k, v]) => [k, v.locked]));
    this.listeners = [];
    this.gates = gates;
    for (const g of gates) g.collider = world.add({ type: 'box', id: g.id, x: g.x, z: g.z, rot: 0, y0: g.y, y1: g.y + g.h,
      hw: g.axis === 'x' ? g.w / 2 : .15, hd: g.axis === 'x' ? .15 : g.w / 2, enabled: this.state[g.lock] });
  }
  isLocked(id) { return this.state[id]; }
  isSealed(id) { return !!LOCKS[id].sealed; }
  onChange(fn) { this.listeners.push(fn); }
  set(id, locked) {
    if (LOCKS[id].sealed || this.state[id] === locked) return false;
    this.state[id] = locked;
    for (const g of this.gates) if (g.lock === id) g.collider.enabled = locked;
    this.listeners.forEach(f => f(id, locked));
    return true;
  }
  unlock(id) { return this.set(id, false); }
  lock(id) { return this.set(id, true); }
  setAll(locked) { Object.keys(LOCKS).forEach(id => this.set(id, locked)); }
  reset() { for (const [id, l] of Object.entries(LOCKS)) this.set(id, l.locked); }   // 처음 상태로
  nearest(p, range = 4) {
    let best = null, bd = range;
    for (const g of this.gates) {
      if (Math.abs(p.y - g.y) > 2.5) continue;
      const hw = g.axis === 'x' ? g.w / 2 : 0, hd = g.axis === 'x' ? 0 : g.w / 2;
      const d = Math.hypot(Math.max(0, Math.abs(p.x - g.x) - hw), Math.max(0, Math.abs(p.z - g.z) - hd));
      if (d < bd) { bd = d; best = g; }
    }
    return best;
  }
}
