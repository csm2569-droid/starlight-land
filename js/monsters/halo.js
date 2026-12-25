// 등 뒤의 안개에 번진 빛. 불이 꺼진 뒤 몬스터가 윤곽으로만 먼저 드러나게 한다 (게임의 변이 장면과 관찰 화면이 함께 쓴다)
import * as THREE from 'three';
let map = null; const V = new THREE.Vector3();
const glow = () => { if (map) return map; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [s, a] of [[0, 1], [.25, .72], [.5, .33], [.75, .09], [1, 0]]) g.addColorStop(s, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return map = new THREE.CanvasTexture(c); };
export class Halo {
  constructor(scene) { this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glow(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); this.m.visible = false; this.m.renderOrder = 2; scene.add(this.m); }
  // 카메라에서 보아 몬스터의 뒤쪽. k = 밝기, h = 몸의 높이
  set(cam, at, h, k, color, wide = 1) { const m = this.m; m.visible = k > .004; if (!m.visible) return; V.set(at.x - cam.position.x, 0, at.z - cam.position.z).normalize(); m.position.set(at.x + V.x * .9, at.y + h * .62, at.z + V.z * .9); m.quaternion.copy(cam.quaternion); m.scale.set(h * 2.7 * wide, h * 2.1 * wide ** .6, 1); m.material.color.set(color).multiplyScalar(k * .5); }
  dispose() { this.m.removeFromParent(); this.m.geometry.dispose(); this.m.material.dispose(); }
}
