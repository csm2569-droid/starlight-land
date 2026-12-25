// 토끼 래빗을 이야기 장면에 세우는 도구. 정상일 때는 크고 둥근 인형탈을 쓴 귀여운 모습이고,
// 폐허가 되면 탈이 있던 바로 그 자리에 원래 얼굴이 있다. 몸은 처음부터 끝까지 같은 하나다
import { shape } from './shape.js';

const { sin, cos, PI, atan2 } = Math;
const CREAM = 0xf6ead8, PINK = 0xf2a6b4, INK = 0x2a1c1c, SOFT = { mat: 'fabric' };

// 둥근 토끼 탈: 머리뼈에 붙는다
function cuteHead(mats) {
  return shape(mats, L => {
    L.ball(0, 0, 0, .36, CREAM, { ...SOFT, sy: .92, sz: .9, seg: 28 }).ball(0, -.12, .19, .2, 0xfff6ea, { ...SOFT, sy: .66, sz: .72, seg: 20 });
    for (const e of [-1, 1]) {
      L.ball(e * .135, .05, .29, .062, INK, { mat: 'ceramic', sy: 1.35, sz: .5, seg: 16 }).ball(e * .135 + .018, .085, .322, .018, 0xffffff, { mat: 'ceramic', sz: .5, seg: 8 }).ball(e * .235, -.07, .245, .055, PINK, { ...SOFT, sy: .7, sz: .35, seg: 12 });
      L.loft([[e * .13, .28, -.02], [e * .17, .5, -.03], [e * .2, .72, -.02], [e * .2, .86, .01]], [.075, .1, .085, .03], CREAM, { ...SOFT, seg: 14 }).loft([[e * .135, .33, .05], [e * .172, .5, .055], [e * .198, .7, .05], [e * .2, .8, .035]], [.03, .055, .045, .012], PINK, { ...SOFT, seg: 10 });
      const m = []; for (let i = 0; i <= 8; i++) { const t = i / 8; m.push([e * (.005 + t * .085), -.115 - sin(t * PI) * .035 + t * .012, .335 - t * t * .02]); } L.loft(m, .0085, INK, { ...SOFT, seg: 6 });
    }
    L.ball(0, -.07, .33, .034, PINK, { mat: 'ceramic', sx: 1.3, sy: .8, seg: 12 });
    L.ball(-.09, -.38, .2, .085, 0xd8455c, { ...SOFT, sx: 1.25, sy: .85, sz: .5, seg: 12 }).ball(.09, -.38, .2, .085, 0xd8455c, { ...SOFT, sx: 1.25, sy: .85, sz: .5, seg: 12 }).ball(0, -.38, .23, .04, 0xb83048, { ...SOFT, seg: 10 }); // 나비넥타이
  });
}

export class Greeter {
  constructor(g) { this.g = g; this.on = false; this.t = 0; this.k = 0; }
  get m() { return this.g.cast.who.rabbit; }
  get free() { return !this.m.live && (!this.m.staged || this.on); }
  load() { return this.m.load(); }
  get ready() { return this.m.ready; }
  // p에 세운다. fresh = 1이면 귀여운 탈을 쓴 모습
  stand(p, { yaw = null, fresh = 0, act = 'watch', look = true } = {}) { const m = this.m; if (!m.ready || !this.free) return false; this.on = true; m.staged = true; this.p = { ...p }; this.yaw = yaw ?? this.toward(p); this.look = look; m.fig.visible = true; m.body.x = p.x; m.body.y = p.y; m.body.z = p.z; m.actor.place(p.x, p.y, p.z, this.yaw); m.actor.set(act); this.fresh(fresh); this.seen = 0; this.t = 0; this.pose(.05); return true; }
  toward(p) { const e = this.g.eye; return atan2(e.x - p.x, e.z - p.z); }
  act(n) { this.m.actor?.set(n); }
  fresh(k) {
    this.k = k; const a = this.m.actor; if (!a) return; const u = a.body.skin.u; u.uFresh.value = k; if (k > .5 && !a.cute) { const i = a.body.list.findIndex(b => b.name === 'head'), b = a.body.list[i].at, h = a.cute = cuteHead(this.g.mats); h.position.set(-b[0], 2.03 - b[1], .05 - b[2]); a.body.bones[i].add(h); }
    if (a.cute) a.cute.visible = k > .5;
  }
  pose(dt) { const m = this.m, a = m.actor, p = this.p, e = this.g.eye; a.update(dt || .001, { x: p.x, y: p.y, z: p.z, yaw: this.yaw }, { target: this.look ? this.gaze ?? e : null, tight: 0, d: this.d, rain: p.y < -4 ? 0 : this.dry ?? 1 - this.k, seen: true, light: 0 }); }
  get d() { const e = this.g.eye; return Math.hypot(this.p.x - e.x, this.p.z - e.z); }
  // 지금 화면에 보이는지
  visible(half = .8) { const p = this.p; return this.g.seen(p.x, p.y + 1.6, p.z, half); }
  hiddenNow() { const p = this.p; return this.g.outOfView(p.x, p.y + 1.5, p.z); }
  update(dt) { if (!this.on) return; if (!this.m.ready || this.m.live) { this.on = false; return; } this.t += dt; if (this.visible(.5)) this.seen += dt; if (!this.still) this.pose(dt); }
  leave() { if (!this.on) return; const m = this.m; this.on = false; this.still = false; this.gaze = null; this.dry = undefined; this.fresh(0); m.staged = false; m.fig.visible = m.live; if (!m.live) m.body.y = -99; }
  // 사진 속에 잠깐 세운다. 돌려주는 함수를 부르면 원래 있던 자리로 돌아간다. 모델이 없으면 null
  pictured({ p, yaw, fresh = 0, gaze = null, act = 'watch' }) {
    const m = this.m, a = m.actor; if (!a) return null; const was = { v: m.fig.visible, k: this.k, mode: a.mode }; m.fig.visible = true; this.fresh(fresh); a.place(p.x, p.y, p.z, yaw); a.set(act); a.wv = 1; const at = { x: p.x + Math.sin(yaw) * 5, y: p.y + 1.6, z: p.z + cos(yaw) * 5 }; for (let i = 0; i < 24; i++) a.update(.05, { x: p.x, y: p.y, z: p.z, yaw }, { target: gaze ?? at, d: 5, rain: 0, seen: true });
    return () => { this.fresh(was.k); m.fig.visible = was.v; if (was.mode) a.set(was.mode); if (this.on) { a.place(this.p.x, this.p.y, this.p.z, this.yaw); this.pose(.05); } else a.place(m.body.x, m.body.y, m.body.z, m.yaw); };
  }
}
