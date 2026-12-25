// 환상의 회전목마 검증: node tests/carousel.mjs
// 실제 충돌 판정으로 네 방향의 입구, 회전판, 운영실, 정비실, 기둥 아래 기계실을 걸어 보고, 별자리 퍼즐의 답이 게임 속 기록과 맞는지 본다
import { readFileSync } from 'node:fs';
import { buildPark } from '../js/world/build.js';
import { CollisionWorld } from '../js/systems/collision.js';
import { BOOTH, SHED, DECK, GROUND, NEST, NEST_AT, place } from '../js/world/carousel.js';
import { MOUNTS } from '../js/world/steeds.js';
import { CONS } from '../js/world/carouselart.js';
import { DOCS, ITEMS } from '../js/data/story.js';

const park = buildPark(), world = new CollisionWorld(park.terrain); park.structures.forEach(s => s.colliders.forEach(c => world.add(c)));
let fail = 0; const check = (ok, msg) => { if (!ok) fail++; console.log((ok ? 'OK   ' : 'FAIL ') + msg); };
function walk(pts, y) { const b = { x: pts[0][0], y, z: pts[0][1] }; world.move(b, 0, 0); for (const [x, z] of pts.slice(1)) { let last = 1e9; for (let i = 0; i < 4000; i++) { const d = Math.hypot(x - b.x, z - b.z); if (d < .2) break; const s = Math.min(.12, d); world.move(b, (x - b.x) / d * s, (z - b.z) / d * s, .033); if (i % 50 === 49) { if (last - d < .05) return `(${x.toFixed(1)}, ${z.toFixed(1)})로 가다 (${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)})에서 막힘`; last = d; } } } return b; }
const at = (q, x, z) => { const p = place(q, x, 0, z); return [p[0], p[2]]; }, way = (name, pts, y, to) => { const r = walk(pts, y); check(typeof r !== 'string' && Math.abs(r.y - to) < .15, `${name}${typeof r === 'string' ? ': ' + r : ` (도착 높이 ${r.y.toFixed(2)}m)`}`); };
way('남쪽 광장에서 입구를 지나 회전판까지', [[0, 48], [0, 30], [0, 16], [0, 12.4]], 3, DECK); way('서쪽 출구에서 회전판까지', [[-46, 0], [-30, 0], [-16, 0], [-12.4, 0]], 3, DECK); way('동쪽 길에서 회전판까지', [[46, 0], [30, 0], [16, 0], [12.4, 0]], 3, DECK); way('북쪽 산책로에서 회전판까지', [[0, -48], [0, -30], [0, -16], [0, -12.4]], 3, DECK);
way('운영실 안으로', [[20.5, 21], at(BOOTH, 5.4, -.95), at(BOOTH, 3.4, -.95), at(BOOTH, 1.6, -.9), at(BOOTH, .8, .2), at(BOOTH, -1.6, .5)], 3.3, GROUND + .05); way('정비실 안으로', [at(SHED, -1.3, 4.6), at(SHED, -1.3, 1.2), at(SHED, .3, -1)], 3.3, GROUND + .05); way('직원 통로로 울타리 안에', [[Math.sin(2.705) * 32, Math.cos(2.705) * 32], [Math.sin(2.705) * 26.2, Math.cos(2.705) * 26.2]], 3.3, GROUND);
const n = NEST_AT, s = .75; way('기계실 한 바퀴', [[n.in[0], n.in[1] * s], [3, -3.2], [n.up[0] * s, n.up[1] * s], [4, 0], [n.corner[0] * .72, n.corner[1] * .72], [0, 4], [n.organ[0] * .68, n.organ[1] * .68 + .6], [-3.2, -1.2], [0, -3.9]], NEST.y + .05, NEST.y);
check(MOUNTS.length === 18 && MOUNTS.filter(m => m.coach).length === 2 && MOUNTS.filter(m => m.horse || (!m.coach && m.head !== false)).length >= 12, `탈것 ${MOUNTS.length}개, 마차 ${MOUNTS.filter(m => m.coach).length}대`); check(new Set(MOUNTS.map(m => m.kind)).size === 18, '탈것의 종류가 모두 다름');
for (const [i, a] of MOUNTS.entries()) for (const b of MOUNTS.slice(i + 1)) { const d = Math.hypot(Math.sin(a.a) * a.r - Math.sin(b.a) * b.r, Math.cos(a.a) * a.r - Math.cos(b.a) * b.r); if (d < 2.2) check(false, `${a.kind}와 ${b.kind} 사이가 ${d.toFixed(1)}m로 너무 좁다`); }
// 퍼즐: 깨진 바닥 타일마다 방향을 알려 주는 기록이 있어야 하고, 처음부터 풀려 있으면 안 된다
const src = readFileSync(new URL('../js/play/carousel.js', import.meta.url), 'utf8'), start = JSON.parse(src.match(/start: (\[[\d, ]+\])/)[1]), text = d => DOCS[d].text ?? DOCS[d].back;
check(start.filter((v, i) => v !== CONS[i].answer).length >= 3 && start.some((v, i) => v === CONS[i].answer), `처음에 어긋난 별자리 ${start.filter((v, i) => v !== CONS[i].answer).length}개`);
for (const [id, doc, word, ans] of [['lion', 'ca_notice', /사자.*바깥/s, 2], ['queen', 'ca_check', /카시오페이아.*뒤/s, 3], ['scorpion', 'ca_family', /전갈.*앞쪽/s, 1]]) { const c = CONS.find(c => c.id === id); check(c.broken && c.answer === ans && word.test(text(doc)), `${c.name}: 바닥이 깨져 있고 "${DOCS[doc].title}"에 방향이 적혀 있음`); } check(CONS.filter(c => c.broken).length === 3, '깨진 타일은 셋');
for (const id of ['ca_ticket', 'ca_key', 'ca_card', 'ca_log', 'ca_check', 'ca_part', 'ca_family', 'tape_ca', 'ca_notice']) check(ITEMS[id] && new RegExp(`(item|give)\\('${id}'`).test(src), `${ITEMS[id]?.name}: 놓인 곳이 있음`);
console.log(fail ? `실패 ${fail}건` : '모두 통과'); process.exit(fail ? 1 : 0);
