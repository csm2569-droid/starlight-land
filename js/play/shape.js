// 움직이는 물체용 모형 만들기. 맵과 같은 부품(Structure, Local)과 재질을 쓰고 원점 기준으로 만든다
import * as THREE from 'three';
import { Structure, Local } from '../world/parts.js';
import { merge } from '../world/mesh.js';

export function shape(mats, fn, { mat = 'paint', shadow = true } = {}) {
  const s = new Structure('play', null, mat), root = new THREE.Group(); fn(new Local(s, 0, 0, 0, 0), s);
  for (const [parts, glow] of [[s.parts.filter(p => !p.glow), false], [s.parts.filter(p => p.glow), true]]) { if (!parts.length) continue; const m = new THREE.Mesh(merge(parts, glow), glow ? mats.glow : mats.solid); m.castShadow = m.receiveShadow = shadow && !glow; root.add(m); }
  return root;
}
// 그림이 그려진 얇은 판 (전단, 포스터, 화면)
export function plate(canvas, w, h, { lit = 0, clear = false } = {}) {
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, color: lit ? 0xffffff : 0x85827c, roughness: .85, transparent: clear, depthWrite: !clear, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...(lit ? { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: lit } : {}) })); m.receiveShadow = true; m.userData.tex = t; return m;
}
