// 가로형 무대. 화면 전체 UI와 3D 화면이 들어가는 틀의 크기와 방향을 정합니다.
// - 터치 기기를 세로로 들고 있으면 무대를 90도 돌려 항상 가로로 플레이한다 (자동 회전이 꺼져 있어도 됨)
// - PC 창이 세로로 길면 16:9로, 지나치게 넓으면 21:9 남짓으로 맞추고 남는 곳은 비운다
export const WIDE = 16 / 9, NARROWEST = 4 / 3, WIDEST = 2.4;

export class Stage {
  constructor(el) { this.el = el; this.touch = matchMedia('(pointer:coarse)'); this.listeners = []; addEventListener('resize', () => this.fit()); this.touch.addEventListener?.('change', () => this.fit()); this.fit(); }
  onChange(fn) { this.listeners.push(fn); fn(this); }
  fit() {
    const W = innerWidth, H = innerHeight, turned = this.touch.matches && H > W; let w = turned ? H : W, h = turned ? W : H;
    if (w / h < NARROWEST) h = Math.round(w / WIDE); else if (w / h > WIDEST && h > 500) w = Math.round(h * WIDEST);
    Object.assign(this, { turned, w, h, left: turned ? Math.round((W + h) / 2) : Math.round((W - w) / 2), top: turned ? Math.round((H - w) / 2) : Math.round((H - h) / 2) });
    this.unit = Math.max(.78, Math.min(1.4, Math.min(h / 390, w / 700))); // UI 크기 배율. 가로 844x390 휴대폰이 1
    const s = this.el.style; s.width = w + 'px'; s.height = h + 'px'; s.transform = `translate(${this.left}px,${this.top}px)` + (turned ? ' rotate(90deg)' : ''); s.setProperty('--u', this.unit.toFixed(3)); this.el.classList.toggle('turned', turned);
    this.listeners.forEach(f => f(this));
  }
  // 기기 화면 좌표 → 무대 좌표
  point(e) { return this.turned ? [e.clientY - this.top, this.left - e.clientX] : [e.clientX - this.left, e.clientY - this.top]; }

  get canFull() { return !!(document.fullscreenEnabled && document.documentElement.requestFullscreen); }
  get full() { return !!document.fullscreenElement; }
  // 전체 화면으로 바꾸고 가로 방향을 고정한다. 허용되지 않는 환경에서는 조용히 넘어간다
  async enterFull() { try { if (!this.full) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch {} }
  toggleFull() { this.full ? document.exitFullscreen?.()?.catch?.(() => {}) : this.enterFull(); }
}
