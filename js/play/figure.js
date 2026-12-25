// 움직이는 사람 모형: 별님이(인형탈), 아이. 팔다리가 따로 움직이도록 부위마다 나눠 만든다
import * as THREE from 'three';
import { shape } from './shape.js';
import { Actor } from '../monsters/actor.js';

const { PI, sin, cos } = Math, CLOTH = { mat: 'fabric' }, FUR = { mat: 'fur' }, CER = { mat: 'ceramic' };
const DARK = 0x120e0c;
// 별님이 옷 색. 지금은 스물아홉 해 동안 젖고 때가 탄 색, 옛 사진 속에서는 새 옷
const NOW = { SUIT: 0x3a2f19, WORN: 0x261f14, GLOVE: 0x39342b, HEART: 0x35161a }, THEN = { SUIT: 0xa88c3e, WORN: 0x7d6830, GLOVE: 0xa59c86, HEART: 0x6a2a2c };

// 지금의 별님이(스타페이스)를 세워 둔다: 멀리 선 그림자, 무대, CCTV 화면. position과 rotation.y만 바꾸면 걸음은 알아서 맞춘다
export class Standin {
  constructor(st, { black = false, wave = false } = {}) { const g = st.g, a = this.actor = new Actor(st.model, st.actor.spec, g.mats.uniforms, { shells: 0, ground: (x, z, y) => g.world.ground(x, z, y + .6)?.y ?? y }); this.g = g; this.root = a.root; this.position = new THREE.Vector3(); this.rotation = { y: 0 }; a.body.skin.u.uBlack.value = black ? 1 : 0; a.body.mesh.castShadow = !black; a.take = wave ? 1 : 0; a.set('watch'); }
  set visible(v) { this.root.visible = v; } get visible() { return this.root.visible; }
  update(dt) { const r = this.position, e = this.g.eye; if (!this.on) { this.on = true; this.actor.place(r.x, r.y, r.z, this.rotation.y); this.actor.set('watch'); } this.actor.update(dt || .001, { x: r.x, y: r.y, z: r.z, yaw: this.rotation.y }, { target: e, d: Math.hypot(r.x - e.x, r.z - e.z) }); }
  dispose() { this.root.traverse(o => { o.material?.dispose?.(); o.skeleton?.dispose(); }); }
}

export class Figures {
  constructor(mats) { this.mats = mats; this.black = new THREE.MeshBasicMaterial({ color: 0x010102 }); }

  // face = 탈을 벗은 모습(사진용), black = 그림자처럼 검은 모습, wave = 한 손을 든 자세
  mascot({ face = false, black = false, wave = false, old = false } = {}) {
    const { SUIT, WORN, GLOVE, HEART } = old ? THEN : NOW;
    const root = new THREE.Group(), part = (fn, x = 0, y = 0, z = 0) => { const p = new THREE.Group(); p.position.set(x, y, z); p.add(shape(this.mats, fn, { mat: 'fabric' })); root.add(p); return p; };
    const P = {};
    P.body = part(L => { // 헐렁하고 때 묻은 솜옷
      L.loft([[0, -.12, 0], [0, 0, 0], [0, .24, .02], [0, .5, .02], [0, .72, 0], [0, .84, 0]], [.2, .3, .35, .32, .25, .13], SUIT, { ...CLOTH, seg: 14 }); for (let i = 0; i < 4; i++) L.ball(0, .1 + i * .19, .345 - Math.abs(i - 1) * .018, .038, HEART, { mat: 'paint', seg: 8 });
      const S = []; for (let i = 0; i < 10; i++) { const a = PI / 2 + i * PI / 5, r = i % 2 ? .07 : .16; S.push([.13 + cos(a) * r, .55 + sin(a) * r, .335]); } L.poly(S, old ? 0xc9b67a : 0x453a24, CLOTH); if (!old) for (const [x, y, r] of [[-.17, .34, .1], [.17, .2, .08], [-.12, .56, .06]]) L.ball(x, y, .285, r, 0x17110a, { ...CLOTH, sz: .5, seg: 8 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; L.poly([[cos(a) * .17, .84, sin(a) * .17], [cos(a + .7) * .17, .84, sin(a + .7) * .17], [cos(a + .35) * .36, .7, sin(a + .35) * .34]], i % 2 ? HEART : WORN, CLOTH); }
    }, 0, .92, 0);
    P.head = part(L => {
      if (face) { L.ball(0, .2, 0, .13, 0xb08c74, { ...CER, sy: 1.2, seg: 14 }).ball(0, .27, -.02, .145, 0x1c1614, { ...FUR, sy: .9, seg: 12 }).limb([0, 0, 0], [0, .1, 0], .06, .06, 0xb08c74, CER); for (const e of [-1, 1]) L.ball(e * .045, .215, .122, .013, DARK, { mat: 'glass', seg: 6 }); L.loft([[-.045, .135, .118], [0, .122, .126], [.045, .135, .118]], .006, 0x7a4038, { ...CER, seg: 4 }); return; }
      L.ball(0, .34, 0, .37, SUIT, { ...FUR, sz: .8, seg: 20 }); for (let i = 0; i < 5; i++) { const a = PI / 2 + i * PI * .4, p = r => [cos(a) * r, .34 + sin(a) * r, 0]; L.loft([p(.18), p(.36), p(.52), p(.6)], [.26, .18, .09, .03], i === 2 ? WORN : SUIT, { ...FUR, seg: 9 }); }
      for (const e of [-1, 1]) { L.ball(e * .135, .4, .262, .072, DARK, { mat: 'glass', sy: 1.45, sz: .5, seg: 12 }).ball(e * .2, .25, .262, .05, HEART, { ...CLOTH, sz: .3, seg: 8 }); L.loft([[e * .06, .52, .275], [e * .14, .56, .262], [e * .21, .53, .235]], .012, 0x2a2018, { ...CLOTH, seg: 5 }); }
      const mouth = []; for (let i = 0; i <= 12; i++) { const t = i / 12 * 2 - 1; mouth.push([t * .2, .2 + t * t * .085, .3 - t * t * .045]); } L.loft(mouth, mouth.map((_, i) => .006 + sin(i / 12 * PI) * .02), DARK, { ...CLOTH, seg: 6 }); // 늘 웃고 있는 입
      L.loft([[.03, .36, .3], [.05, .2, .315], [.02, .08, .27], [.06, -.02, .2]], [.01, .014, .012, .004], 0x3a2c1c, { ...CLOTH, seg: 4 }); L.limb([.1, .9, 0], [.13, 1.02, 0], .008, .008, 0x5a4a30).ball(.14, 1.06, 0, .05, 0x9a7a30, { mat: 'rust', seg: 9 });
    }, 0, 1.72, .02);
    for (const e of [-1, 1]) {
      const arm = part(L => { L.loft([[0, 0, 0], [e * .1, -.2, .02], [e * .12, -.5, .04], [e * .1, -.8, .08]], [.13, .12, .1, .09], SUIT, { ...CLOTH, seg: 10 }); L.loft([[e * .1, -.76, .08], [e * .1, -.84, .09]], [.115, .115], HEART, { ...CLOTH, seg: 10 }); L.ball(e * .1, -.94, .1, .115, GLOVE, { ...CLOTH, sy: 1.25, seg: 11 }); for (let i = 0; i < 4; i++) L.loft([[e * .1 + (i - 1.5) * .05, -1.0, .11], [e * .1 + (i - 1.5) * .06, -1.14, .14]], [.038, .028], GLOVE, { ...CLOTH, seg: 7 }); }, e * .27, 1.62, 0); P[e < 0 ? 'armL' : 'armR'] = arm; arm.rotation.z = e * .1;
      const leg = part(L => { L.loft([[0, .05, 0], [e * .02, -.3, .02], [e * .02, -.72, 0]], [.19, .15, .12], WORN, { ...CLOTH, seg: 10 }); L.loft([[e * .02, -.84, -.1], [e * .02, -.83, .04], [e * .02, -.83, .2], [e * .02, -.84, .3]], [.08, .13, .14, .07], 0x3a2622, { mat: 'paint', seg: 10 }); }, e * .16, .94, 0); P[e < 0 ? 'legL' : 'legR'] = leg;
    }
    if (face) { const held = shape(this.mats, L => { L.ball(0, 0, 0, .3, SUIT, { ...FUR, sz: .8, seg: 16 }); for (let i = 0; i < 5; i++) { const a = PI / 2 + i * PI * .4; L.loft([[cos(a) * .15, sin(a) * .15, 0], [cos(a) * .3, sin(a) * .3, 0], [cos(a) * .48, sin(a) * .48, 0]], [.2, .14, .03], SUIT, { ...FUR, seg: 8 }); } for (const e of [-1, 1]) L.ball(e * .11, .05, .21, .055, DARK, { mat: 'glass', sy: 1.4, sz: .5, seg: 9 }); L.loft([[-.15, -.07, .21], [0, -.13, .24], [.15, -.07, .21]], .014, DARK, { ...CLOTH, seg: 5 }); }); held.position.set(-.56, 1.16, .2); root.add(held); P.armL.rotation.z = -.5; P.armL.rotation.x = -.5; }
    if (wave) { P.armR.rotation.z = 2.7; }
    if (black) root.traverse(o => { if (o.isMesh) { o.material = this.black; o.castShadow = false; } });
    root.userData.parts = P; return root;
  }
  child(color, k = 1, black = false) {
    const g = shape(this.mats, L => {
      L.lathe(0, 0, 0, [[.26, .42], [.25, .6], [.17, .92], [.07, 1.02]], color, { ...CLOTH, seg: 12 }); L.ball(0, 1.13, 0, .125, 0xa88a74, { ...CER, sy: 1.12, seg: 12 }).ball(0, 1.17, -.03, .145, color, { ...CLOTH, seg: 12 }); for (const e of [-1, 1]) { L.loft([[e * .15, .92, 0], [e * .24, .72, .03], [e * .22, .54, .06]], [.06, .055, .04], color, { ...CLOTH, seg: 7 }); L.limb([e * .08, .44, 0], [e * .08, .06, 0], .05, .042, 0x4a4440, { ...CLOTH, seg: 7 }).ball(e * .08, .04, .04, .06, 0xa09a8c, { mat: 'paint', sz: 1.5, sy: .7, seg: 7 }); }
      L.ball(0, 1.12, .1, .045, 0x4a3a34, { ...CER, sx: 1.6, sz: .4, seg: 8 });
    }); g.scale.setScalar(k); if (black) g.traverse(o => { if (o.isMesh) o.material = this.black; }); const r = new THREE.Group(); r.add(g); return r;
  }
  // 걷는 동작. phase = 걸음 위상, amp = 보폭, reach = 팔을 앞으로 뻗은 정도
  static walk(fig, phase, amp, reach = 0, tilt = 0) {
    const p = fig.userData.parts; if (!p) return; const s = sin(phase); p.legL.rotation.x = s * amp; p.legR.rotation.x = -s * amp; p.armL.rotation.x = -s * amp * .7 * (1 - reach) - reach * 1.35; p.armR.rotation.x = s * amp * .7 * (1 - reach) - reach * 1.2;
    p.body.position.y = .92 + Math.abs(cos(phase)) * .03 * amp; p.head.rotation.z = tilt + s * .05 * amp; p.head.rotation.x = -reach * .08; p.body.rotation.z = s * .05 * amp;
  }
}
