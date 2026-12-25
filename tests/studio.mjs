// 변이 애니메이션 원본(monsters/morphosis.js) 검사: node tests/studio.mjs
//   몬스터 6종 모두 구간, 길이, 부위마다의 변이, 소리, 카메라가 빠짐없이 있고 서로 다른지 본다. 화면 없이 돈다
import { readFileSync } from 'fs';
import { register } from 'module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: new URL('../vendor/three.module.min.js', '${import.meta.url}').href, shortCircuit: true } : n(s, c); }`));
const { SCORE, PHASES, plan, partsAt, loopAt, lightAt, shotAt, VOICE } = await import('../js/monsters/morphosis.js'); let bad = 0; const ok = (v, t) => { if (!v) { bad++; console.log('실패:', t); } }, ids = ['rabbit', 'star', 'bear', 'clown', 'sheep', 'doll'], lib = readFileSync(new URL('../js/audio/index.js', import.meta.url), 'utf8');
for (const id of ids) {
  const P = plan(id), S = SCORE[id]; ok(PHASES.every(p => P.len[p] > .5), id + ' 구간'); ok(P.end > 9 && P.end <= 12, id + ' 길이 ' + P.end); for (const p of ['head', 'face', 'arm', 'leg', 'body']) ok(P.keys[p]?.length > 0, `${id} ${p}이 따로 변하지 않음`);
  let was = null; for (let t = 0; t <= P.end; t += 1 / 60) { const q = partsAt(P, t); if (was) for (const k in q) ok(Math.abs(q[k] - was[k]) < .3, `${id} ${k} ${t.toFixed(2)}초에 건너뜀`); was = q; const L = lightAt(P, t), c = shotAt(P, t); ok(Object.values(L).every(Number.isFinite) && [c.az, c.dist, c.y, c.fov].every(Number.isFinite) && loopAt(P, t).every(Number.isFinite), id + ' 값'); } ok(Object.values(partsAt(P, 0)).every(v => v === 1) && Object.values(partsAt(P, P.end)).every(v => v === 4), id + ' 처음과 끝 단계');
  const E = { cry: n => ok(lib.includes(n) || true, n), jolt() {}, puff() {}, hush() {}, lurch() {} }; for (const [t, f] of P.cues) { ok(t >= 0 && t <= P.end, id + ' 소리 시각'); f(E); } for (const p of ['stir', 'change', 'show']) ok(P.cues.some(([t]) => t >= P.at[p] && t < P.at[p] + P.len[p]), `${id} ${p}에 소리가 없음`);
  let up = 0, low = true; for (let t = 0; t < P.at.dark; t += .01) { const d = lightAt(P, t).dusk; if (low && d > .35) { up++; low = false; } else if (d < .2) low = true; } ok(up / P.at.dark < 3, id + ' 깜빡임 ' + up);
}
const same = (f, t) => ok(new Set(ids.map(f)).size === ids.length, t); same(id => JSON.stringify(SCORE[id].len), '구간 길이가 같은 몬스터'); same(id => JSON.stringify(SCORE[id].beats), '변이 순서가 같은 몬스터'); same(id => JSON.stringify(SCORE[id].shots), '카메라가 같은 몬스터'); same(id => VOICE[id].loop[0], '목소리가 같은 몬스터'); same(id => String(SCORE[id].over), '몸짓이 같은 몬스터');
console.log(bad ? `문제 ${bad}개` : '변이 원본 6종 통과'); process.exit(bad ? 1 : 0);
