// 환경 전투 검사: node tests/rides.mjs. 선로와 자리, 변이 수치, 안내 글을 본다
import { buildPark } from '../js/world/build.js';
import { CollisionWorld } from '../js/systems/collision.js';
import { COASTER, COASTER_TRACK as T, TOWER, CUPS2, along } from '../js/world/thrill.js';
import { SENSES } from '../js/play/senses.js';
import { DOCS } from '../js/data/story.js';
import { readFileSync } from 'node:fs';
let fail = 0; const check = (ok, m) => { if (!ok) fail++; console.log((ok ? 'OK   ' : 'FAIL ') + m); }, { hypot, max, min, abs } = Math;
const park = buildPark(), W = new CollisionWorld(park.terrain); for (const s of park.structures) for (const c of s.colliders) W.add(c);
let steep = 0, hit = []; for (let s = 0; s < T.L; s++) { const p = along(T, s); steep = max(steep, abs(p.pitch)); const own = c => /^(coaster)$/.test(c.id), b = { x: p.x, y: p.y + .3, z: p.z }; if (p.y > 5 && W.resolve({ ...b }, own)) hit.push([s, ...Object.values(b).map(v => +v.toFixed(1))].join(' ')); }
check(steep < 1.1, `롤러코스터 최대 기울기 ${(steep * 57.3).toFixed(0)}도`); check(!hit.length, `선로를 막는 구조물 없음 ${hit.slice(0, 5)}`);
let v = 2.4, i = T.P.reduce((a, p, k) => p[1] > T.P[a][1] ? k : a, 0) * T.step, low = 99, end = 0; for (let n = 0; n < 4e4 && i < T.L - 9; n++) { v += (-9.8 * Math.sin(along(T, i).pitch) - v * .018 - .12) * .005; i += v * .005; low = min(low, v); end = v; } check(low > 1 && end > 11, `꼭대기에서 놓으면 승강장까지 초속 ${end.toFixed(1)}m로 내려온다`);
for (const [n, at] of [['별똥별', COASTER.booth], ['드롭 타워', TOWER.booth], ['찻잔', CUPS2.booth]]) { const y = park.terrain.ground(...at), g = W.ground(at[0], at[1], y + .5); check(g && abs(g.y - y) < .6, `${n} 조작실에 설 수 있음`); }
const src = readFileSync(new URL('../js/play/rides.js', import.meta.url), 'utf8'), ids = [...src.matchAll(/super\(R, '(\w+)'/g)].map(m => m[1]); check(ids.length === 10, `놀이기구 ${ids.length}종`); for (const id of ids) check(DOCS['ride_' + id], `${id}: 점검표`);
for (const [id, S] of Object.entries(SENSES)) { const top = min(7.55, S.run * (1 + 4 * .038)); check(top < 8 && top >= S.run, `${id}: 최종 단계의 추격 속도 ${top.toFixed(2)}m/s, 플레이어의 달리기보다 느림`); }
// 강제 변이: 열 종 모두 정확한 순간의 조건이 있고, 어긋난 타격은 평소의 규칙을 따른다. 장면의 길이와 안내
const evo = readFileSync(new URL('../js/play/evolve.js', import.meta.url), 'utf8'), mut = readFileSync(new URL('../js/play/mutate.js', import.meta.url), 'utf8'), parts = src.split(/^class /m).slice(2);
const lens = [...readFileSync(new URL('../js/monsters/morphosis.js', import.meta.url), 'utf8').split('SCORE.star_fall')[0].matchAll(/\blen: \[([\d., ]+)\]/g)].map(m => m[1].split(',').map(Number)); check(lens.length === 6, '몬스터 6종의 변이 구간'); for (const id of ids) { const c = parts.find(p => p.includes(`super(R, '${id}'`)), set = evo.match(new RegExp(`^  ${id}: (\\{ .*tint.*\\}),`, 'm'))[1], hit = +(set.match(/hit: ([\d.]+)/)?.[1] ?? 0), pace = +(set.match(/pace: ([\d.]+)/)?.[1] ?? 1), len = Math.max(...lens.map(L => (hit || L[0]) + L.slice(1).reduce((a, b) => a + b) * pace)); check(/ edge\(m\)/.test(c) && /exact/.test(c), `${id}: 정확한 순간의 조건`); check(len >= 6 && len <= 12, `${id}: 변이 장면 ${len.toFixed(1)}초`); check(/붉은 글씨/.test(DOCS['ride_' + id].text), `${id}: 순간을 알려 주는 글`); }
check(/exact && was === 1/.test(mut), '강제 변이는 1차 상태에서만 일어남');
console.log(fail ? `실패 ${fail}` : '모두 통과'); process.exit(fail ? 1 : 0);
