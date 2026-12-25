// 첫 등장이 끝난 몬스터만 돌아다닌다. 누가 나와도 되는지는 모두 여기에 묻는다
//   첫 등장 사건(FIRST)이 완료(over)로 저장되어야 그 몬스터의 순찰, 추격, 놀래키기, 멀리 선 모습, 징조 소리가 켜진다. 완료 여부는 사건마다 저장되므로 이어서 해도 그대로다
//   monster.js의 appear()가 마지막 문이다: 첫 등장 사건이 직접 부른 것({ debut: true })이 아니면 열리지 않는다
export const FIRST = { rabbit: 'orgel', star: 'aloft', bear: 'meet', clown: 'launch', sheep: 'teacup', doll: 'exhibit' };

export class Debuts {
  constructor(g) { this.g = g; this.blocked = []; }
  of(id) { return this.g[FIRST[id]]; }
  // 첫 등장을 마쳤는지. 맵 둘러보기에서는 언제나 참
  done(id) { const a = this.of(id); return !this.g.story || !FIRST[id] || !a || !!a.over; }
  // 지금 일반 공간에 나와도 되는지: 마쳤고, 그 사건이 진행 중도 아니어야 한다
  free(id) { return this.done(id) && !(this.g.story && this.of(id)?.busy); }
  get left() { return Object.keys(FIRST).filter(id => !this.done(id)); }
  get all() { return !this.left.length; }
  // 문을 통과하지 못한 호출은 기록해 둔다 (검사용)
  stop(id, mode) { if (this.done(id)) return false; this.blocked.push([+(this.g.time ?? 0).toFixed(1), id, mode]); if (this.blocked.length > 50) this.blocked.shift(); return true; }
}
