// 끊김 막기: 처음 보는 물건은 셰이더 만들기, 그림과 모양을 그래픽 메모리에 올리기가 한꺼번에 일어나 화면이 멈춘다.
// ready()는 시작하기 전에 셰이더 전부와 둘레의 물건을 준비하고, update()는 다가가는 쪽의 물건을 프레임마다 조금씩 미리 올린다
import * as THREE from 'three';
const AHEAD = 30, NEAR = 75, SEEN = 170, EVERY = .5, BUDGET = 700e3; // 보이기 몇 m 전에 올릴지, 거리가 정해지지 않은 물건의 거리(숨어 있을 때, 켜져 있을 때), 다시 찾는 간격(초), 한 프레임에 올리는 양(바이트)
const rest = () => new Promise(r => { const t = setTimeout(r, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r, 0); }); }), wait = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), new Promise(r => setTimeout(r, ms))]);
const size = t => { const i = t.image; return i ? (i.width ?? 0) * (i.height ?? 0) * (i.depth ?? 1) * 4 : 0; }, weight = g => { let n = g.index?.array.byteLength ?? 0; for (const k in g.attributes) n += g.attributes[k].array?.byteLength ?? 0; return n; };
const pictures = m => { const out = []; for (const k in m) if (m[k]?.isTexture) out.push(m[k]); const b = m.userData?.twin?.mapB?.value; if (b?.isTexture) out.push(b); return out.filter(t => t.image && !t.isRenderTargetTexture && !t.isVideoTexture); };

export class Warm {
  constructor(renderer, scene, camera, view) {
    Object.assign(this, { r: renderer, scene, camera, view }); this.geo = new WeakSet(); this.tex = new WeakMap(); this.queue = []; this.in = 0;
    // 모양은 아무것도 보이지 않는 작은 장면에서 한 번 그려야 올라간다
    this.stage = new THREE.Scene(); this.stage.matrixWorldAutoUpdate = false; this.dummy = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false })); this.dummy.frustumCulled = false; this.stage.add(this.dummy); this.eye = new THREE.Camera(); this.box = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.v = new THREE.Vector3();
  }
  fresh(t) { return this.tex.get(t) !== t.version; }
  // 아직 올리지 않았고 곧 보일 물건을 가까운 순서로 줄 세운다
  look() {
    const c = this.camera.position, range = this.range ??= new Map(this.view.items.map(([m, , r]) => [m, r])), k = this.view.reach * (1 + this.view.veil.sky * .35), Q = [], wide = this.view.veil.on;
    const visit = (o, shown) => { shown &&= o.visible; one(o, shown); for (const c of o.children) visit(c, shown); }, one = (o, shown) => { if (!o.geometry || !o.material || !wide && o.userData.bloom) return; const g = o.geometry, mats = Array.isArray(o.material) ? o.material : [o.material], T = []; for (const m of mats) for (const t of this.maps(m)) if (this.fresh(t)) T.push(t); const G = !this.geo.has(g); if (!G && !T.length) return;
      if (!g.boundingSphere) { if (!g.attributes.position) return; g.computeBoundingSphere(); } const s = g.boundingSphere, d = this.v.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(c) - s.radius, far = range.has(o) ? range.get(o) * k + AHEAD : shown ? SEEN : NEAR; if (d < far) Q.push([d - (range.get(o) ?? 0) * k * .5, G ? g : null, T]); }; visit(this.scene, true);
    Q.sort((a, b) => a[0] - b[0]); this.queue = Q;
  }
  maps(m) { const c = m.userData.twin ? null : this.list?.get(m); if (c && c[0] === m.version) return c[1]; const L = pictures(m); (this.list ??= new WeakMap()).set(m, [m.version, L]); return L; }
  // 줄의 앞에서부터 budget만큼 올린다. 그림 한 장은 나눌 수 없어 한 번에 한 장까지는 넘칠 수 있다
  spend(budget) {
    const r = this.r; let left = budget; while (left > 0 && this.queue.length) { const q = this.queue[0], t = q[2].pop(); if (t) { if (this.fresh(t)) { r.initTexture(t); this.tex.set(t, t.version); left -= size(t); } continue; } this.queue.shift(); const g = q[1]; if (g && !this.geo.has(g)) { this.geo.add(g); left -= weight(g); this.upload(g); } }
  }
  upload(g) {
    const r = this.r, was = r.getRenderTarget(), auto = r.shadowMap.autoUpdate; this.dummy.geometry = g; const { start, count } = g.drawRange; g.setDrawRange(0, 3); r.shadowMap.autoUpdate = false; r.setRenderTarget(this.box); try { r.render(this.stage, this.eye); } finally { r.setRenderTarget(was); r.shadowMap.autoUpdate = auto; g.setDrawRange(start, count); }
  }
  update(dt) { if ((this.in -= dt) <= 0) { this.in = EVERY; this.look(); } else if (this.queue.length && (this.odd ^= 1)) this.spend(BUDGET); }

  // 시작하기 전의 준비. say(0~1)로 얼마나 되었는지 알린다
  async ready({ foe, sound, draw, say = () => {} }) {
    say(0); await rest(); await wait(this.r.compileAsync(this.scene, this.camera), 15000); say(.35); await wait(foe?.load?.(), 9000); say(.5);
    for (const k of sound?.kinds ?? []) { sound.verb(k); await rest(); } say(.6);
    this.camera.updateMatrixWorld(); this.scene.updateMatrixWorld(); this.look(); const all = this.queue.length || 1; for (let n = 0; this.queue.length && n < 400; n++) { this.spend(6e6); say(.6 + .35 * (1 - this.queue.length / all)); await rest(); }
    // 몬스터의 몸, 털, 그림자를 실제로 한 번 그려 본다. 화면은 가려져 있다
    if (foe?.ready && !foe.live) { const f = foe.fig, c = this.camera, d = c.getWorldDirection(this.v), on = f.visible; foe.actor.place(c.position.x + d.x * 3, c.position.y - 1.4, c.position.z + d.z * 3, 0); f.visible = true; draw(); f.visible = on; } draw(); await rest(); say(1);
  }
}
