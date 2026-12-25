// 이야기 데이터 검사: node tests/story.mjs. 물체가 가리키는 아이템, 문서, 단서가 모두 있는지 확인한다
import { ITEMS, DOCS, TRUTHS, CLUES, OBJECTS, DOOR_RULES } from '../js/data/story.js';
import { BUILDINGS } from '../js/data/park.js';
import { readFileSync } from 'node:fs';
let fail = 0; const need = (ok, m) => { if (!ok) { fail++; console.log('FAIL ' + m); } }, ids = new Set(), found = new Set(['letter', 'ticket']);
for (const o of OBJECTS) { need(!ids.has(o.id), `id 겹침: ${o.id}`); ids.add(o.id); for (const d of [o, ...(o.drawers ?? [])]) { if (d.item) { need(ITEMS[d.item], `${o.id}: 아이템 ${d.item} 없음`); found.add(ITEMS[d.item]?.clue ?? d.item); } for (const k of [d.doc, d.call]) if (k) { need(DOCS[k], `${o.id}: 문서 ${k} 없음`); found.add(k); } } if (o.on) need(OBJECTS.some(q => q.id === o.on), `${o.id}: 받침 ${o.on} 없음`); }
// 별빛성의 아이템과 문서는 play/castle.js가 직접 놓는다. 놓는 줄이 코드에 있는지 본다
const castle = readFileSync(new URL('../js/play/castle.js', import.meta.url), 'utf8'), placed = new Set([...castle.matchAll(/this\.item\(.*?\), '(\w+)', \[|this\.item\(b, '(\w+)'|give\('(\w+)'/g)].map(m => m[1] ?? m[2] ?? m[3])); need([...castle.matchAll(/'emblem', \[/g)].length === 5, '별빛 문장 조각은 다섯 개여야 한다');
for (const m of castle.matchAll(/(?:read|tape|paper|open)\('(castle_\w+)'/g)) need(DOCS[m[1]], `별빛성: 문서 ${m[1]} 없음`);
// 회전목마의 물건은 play/carousel.js가 놓는다
placed.add((await import('../js/data/rail.js')).GLUE.item); placed.add((await import('../js/data/sheep.js')).GEAR.item); const merry = ['carousel', 'waltz', 'crush', 'rail', 'launch', 'exhibit', 'pincer', 'teacup', 'clock'].map(f => readFileSync(new URL(`../js/play/${f}.js`, import.meta.url), 'utf8')).join('\n'); for (const m of merry.matchAll(/\.item\('(\w+)'|give\('(\w+)'/g)) placed.add(m[1] ?? m[2]); for (const m of merry.matchAll(/\.paper\('(\w+)'/g)) { need(DOCS[m[1]], `회전목마: 문서 ${m[1]} 없음`); found.add(m[1]); } for (const id of placed) if (ITEMS[id]?.clue) found.add(ITEMS[id].clue);
const inner = BUILDINGS.find(b => b.id === 'castle_hall').inner.map(d => 'castle_hall:' + d.id); for (const [id, r] of Object.entries(DOOR_RULES)) { if (id.startsWith('castle_hall:')) need(inner.includes(id), `문 규칙 ${id}: 그런 문이 없음`); need(!r.needs || ITEMS[r.needs], `문 규칙 ${id}: 열쇠 ${r.needs} 없음`); }
for (const [id, i] of Object.entries(ITEMS)) { need(!i.doc || DOCS[i.doc], `${id}: 문서 없음`); need(!i.clue || CLUES[i.clue], `${id}: 단서 없음`); need(['letter', 'ticket', 'can', 'invite', 'phone'].includes(id) || placed.has(id) || OBJECTS.some(o => o.item === id || o.drawers?.some(d => d.item === id)), `${id}: 얻을 곳이 없음`); }
for (const t of TRUTHS) for (const n of t.need) need(CLUES[n] && found.has(n), `${t.id}: 단서 ${n}을 찾을 수 없음`); for (const c of Object.keys(CLUES)) need(found.has(c), `단서 ${c}를 찾을 수 없음`);
console.log(fail ? `실패 ${fail}건` : `모두 통과: 물체 ${OBJECTS.length}, 아이템 ${Object.keys(ITEMS).length}, 단서 ${Object.keys(CLUES).length}`); process.exit(fail ? 1 : 0);
