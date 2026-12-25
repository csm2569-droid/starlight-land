// 1인칭 플레이어. 속도와 눈높이는 여기서 조절
import { START } from '../data/park.js';
export const PLAYER = { eye: 1.62, walk: 3.6, run: 8, quiet: 1.55, accel: 12 };

export class Player {
  constructor(world, start) { this.world = world; this.body = { x: 0, y: 0, z: 0 }; this.vx = this.vz = 0; this.eyeY = 0; this.teleport(start); }
  teleport({ x, y, z, yaw = 0 }) { const t = this.world.terrain; if (y === undefined || (y > -1 && (t.ground(x, z) ?? y) > y + 1) || (y > -6 && !this.world.ground(x, z, y))) y = t.surface(x, z) + .3; Object.assign(this.body, { x, y, z, vy: 0 }); this.vx = this.vz = 0; this.yaw = yaw; this.pitch = 0; this.world.move(this.body, 0, 0); this.eyeY = this.body.y; }
  update(dt, input) {
    const i = input.read(); this.yaw -= i.look.x; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - i.look.y));
    const speed = i.run ? PLAYER.run : i.quiet ? PLAYER.quiet : PLAYER.walk, s = Math.sin(this.yaw), c = Math.cos(this.yaw), k = Math.min(1, PLAYER.accel * dt);
    this.vx += ((i.x * c + i.z * s) * speed - this.vx) * k; this.vz += ((-i.x * s + i.z * c) * speed - this.vz) * k;
    this.world.move(this.body, this.vx * dt, this.vz * dt, dt);
    if (this.body.y < -40) this.teleport(START);
    this.eyeY += (this.body.y - this.eyeY) * Math.min(1, 14 * dt);
  }
  applyTo(camera) { camera.position.set(this.body.x, this.eyeY + PLAYER.eye, this.body.z); camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }
}
