// 입력: PC(키보드+마우스)와 휴대폰(왼쪽 이동, 오른쪽 시점). e.code를 써서 한글 입력 상태에서도 동작
export class Input {
  constructor(canvas, stick, runButton, stage) {
    this.stage = stage;
    this.keys = new Set(); this.move = { x: 0, y: 0 }; this.look = { x: 0, y: 0 }; this.runTouch = false; this.enabled = false; this.actions = {};
    this.canvas = canvas; this.stick = stick; this.knob = stick.firstElementChild; this.touches = new Map();
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const a = this.actions[e.code]; if (a && !e.repeat) { a(); e.preventDefault(); }
      if (!this.enabled) return;
      this.keys.add(e.code); if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());

    canvas.addEventListener('pointerdown', e => {
      if (!this.enabled) return;
      if (e.pointerType === 'mouse') { this.lockPointer(); this.drag = true; }
      const [x, y] = stage.point(e), left = e.pointerType !== 'mouse' && x < stage.w * .45 && ![...this.touches.values()].some(t => t.left);
      this.touches.set(e.pointerId, { left, x, y, sx: x, sy: y });
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      if (left) { stick.style.left = x + 'px'; stick.style.top = y + 'px'; stick.classList.add('on'); }
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.enabled) return;
      if (document.pointerLockElement === canvas) { this.look.x += e.movementX * .0022; this.look.y += e.movementY * .0022; return; }
      const t = this.touches.get(e.pointerId); if (!t) return; const [x, y] = stage.point(e);
      if (t.left) {
        const R = 52 * stage.unit, dx = x - t.sx, dy = y - t.sy, d = Math.hypot(dx, dy) || 1, k = Math.min(1, R / d);
        this.move.x = dx * k / R; this.move.y = dy * k / R; this.knob.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      } else { const s = e.pointerType === 'mouse' ? .004 : .0055; this.look.x += (x - t.x) * s; this.look.y += (y - t.y) * s; }
      t.x = x; t.y = y;
    });
    const up = e => { const t = this.touches.get(e.pointerId); if (t?.left) this.releaseStick(); this.touches.delete(e.pointerId); };
    for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, up);
    canvas.addEventListener('contextmenu', e => e.preventDefault());
    runButton.addEventListener('click', () => { this.runTouch = !this.runTouch; runButton.setAttribute('aria-pressed', this.runTouch); });
  }
  lockPointer() { if (document.pointerLockElement) return; try { this.canvas.requestPointerLock?.()?.catch?.(() => {}); } catch {} }  // 거부되면 드래그로 시점 이동
  releaseStick() { this.move.x = this.move.y = 0; this.knob.style.transform = ''; this.stick.classList.remove('on'); this.stick.style.left = this.stick.style.top = ''; }
  reset() { this.keys.clear(); this.touches.clear(); this.releaseStick(); }
  setEnabled(v) { this.enabled = v; if (!v) { this.reset(); if (document.pointerLockElement) document.exitPointerLock(); } }
  read() {
    const k = (...c) => c.some(x => this.keys.has(x)) ? 1 : 0;
    let x = this.move.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'), z = this.move.y + k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp');
    const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
    const look = { ...this.look }; this.look.x = this.look.y = 0;
    return { x, z, look, run: this.runTouch || !!k('ShiftLeft', 'ShiftRight'), quiet: !!k('KeyC') };
  }
}
