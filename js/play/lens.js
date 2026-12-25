// 화면 왜곡: 다 그린 화면을 한 번 복사해 볼록하게 밀고, 색을 어긋나게 하고, 물결처럼 일그러뜨린다. 점프스케어 동안에만 켜진다
import * as THREE from 'three';

export class Lens {
  constructor(renderer) {
    this.r = renderer; this.size = new THREE.Vector2(); this.tex = null; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.u = Object.fromEntries(['punch', 'split', 'wave', 'smear', 'dark', 'grain', 'time', 'aspect'].map(k => [k, { value: 0 }])); this.u.pic = { value: null };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform sampler2D pic; uniform float punch, split, wave, smear, dark, grain, time, aspect; varying vec2 u;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){ vec2 c = u - .5, q = vec2(c.x * aspect, c.y); float r = length(q), a = atan(q.y, q.x);
c *= 1. - punch * (.55 - r * r * .9); c += wave * vec2(sin(q.y * 17. + time * 21. + sin(a * 3.) * 2.), cos(q.x * 13. - time * 17.)) * .03 * smoothstep(.05, .6, r);
vec3 o = vec3(0.); float n = h(u * 91. + time); for (int i = 0; i < 6; i++) { float k = 1. - smear * .16 * (float(i) + n) / 6.; o += vec3(texture2D(pic, .5 + c * k * (1. + split * .035)).r, texture2D(pic, .5 + c * k).g, texture2D(pic, .5 + c * k * (1. - split * .035)).b); } o /= 6.;
o += (h(floor(u * vec2(420. * aspect, 420.)) + fract(time) * 7.) - .5) * grain * (.25 + dot(o, vec3(.33))); o *= 1. - dark * smoothstep(.22, .95, r); gl_FragColor = vec4(o, 1.); }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; this.scene.add(q); renderer.compile(this.scene, this.cam); // 첫 충격 순간에 멈칫하지 않도록 미리 준비한다
  }
  // f = { punch, split, wave, smear, dark, grain }
  draw(f, time) {
    const r = this.r; r.getDrawingBufferSize(this.size); const { x: w, y: h } = this.size; if (!this.tex || this.tex.image.width !== w || this.tex.image.height !== h) { this.tex?.dispose(); this.tex = new THREE.FramebufferTexture(w, h); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter; this.u.pic.value = this.tex; }
    for (const k of ['punch', 'split', 'wave', 'smear', 'dark', 'grain']) this.u[k].value = f[k] ?? 0; this.u.time.value = time % 60; this.u.aspect.value = w / h; r.copyFramebufferToTexture(this.tex); const c = r.autoClear; r.autoClear = false; r.render(this.scene, this.cam); r.autoClear = c;
  }
}
