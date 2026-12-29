// 래빗의 목소리 검사: 대사와 소리 파일이 맞는지, 상태마다 다른 말인지, 되풀이하지 않는지, 행동에 맞는 말을 고르는지
import assert from 'node:assert'; import { readFileSync, existsSync } from 'node:fs';
globalThis.matchMedia = () => ({ matches: false }); globalThis.localStorage = { getItem: () => null, setItem() {} }; globalThis.document = { getElementById: () => ({ textContent: '' }), querySelectorAll: () => [] };
const { LINES, text, file } = await import('../js/data/rabbitlines.js'), { RabbitVoice, GAP } = await import('../js/play/rabbitvoice.js'), { comfort } = await import('../js/play/comfort.js'), read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), index = JSON.parse(read('sounds/index.json'));

// 1. 대사마다 소리 조각이 하나씩 있다
let n = 0; const seen = new Map(); for (const [st, W] of Object.entries(LINES)) for (const [when, L] of Object.entries(W)) { const f = file(st, when), c = index[f]?.cuts; assert(c, f); assert.equal(c.length, L.length, f); assert(index[f].lazy && existsSync(new URL(`../sounds/${f}.mp3`, import.meta.url)), f); c.forEach(([, len, lead], i) => { n++; assert(len > .4 && len < 8 && lead < 1.3, f + i); const t = text(L[i]).replace(/[^가-힣]/g, ''); const k = st === 'wreck' ? t : st + t; assert(!seen.has(k) && !(st === 'wreck' && (seen.has('fair' + t) || seen.has('warp' + t))), `같은 말: ${t} (${f})`); seen.set(k, f); }); }
for (const k of ['roam', 'scan', 'trace', 'near', 'hide', 'spot', 'chase', 'close', 'lost']) for (const st of ['warp', 'wreck']) assert(LINES[st][k].length >= 3 && GAP[k], st + k);

// 2. 되풀이하지 않고, 저장했다가 이어서 해도 그 순서가 남는다
const make = (state = {}, m = {}) => { const e = { t: 0, ready: true, index, buffers: new Map(Object.keys(index).map(k => [k, { sampleRate: 30, getChannelData: () => new Float32Array(9000) }])), want() {}, place() {}, set() {}, played: [], shot(k, o) { e.played.push([k, o.cut]); const len = index[k].cuts[o.cut][1]; return { v: { level: { gain: {} } }, src: { stop() {} }, end: e.t + len, length: len }; } }, caps = []; const r = { id: 'rabbit', live: true, mode: 'patrol', wild: 0, d: 20, body: { x: 0, y: 0, z: 20 }, yaw: 0, sees: false, ...m };
  const g = { story: true, act: 'ruin', state, time: 0, sound: { engine: e }, cast: { who: { rabbit: r } }, eye: { x: 0, y: 1, z: 0 }, tapes: [], scares: {}, mut: { stage: () => r.wild }, ui: { subFor: 0, voice: t => caps.push([+e.t.toFixed(2), t]) } }; const v = new RabbitVoice(g), run = s => { for (let i = 0; i < s * 30; i++) { e.t += 1 / 30; g.time += 1 / 30; v.tick(1 / 30); } }; return { g, e, r, v, run, caps }; };
{ const A = make(), a = []; for (let i = 0; i < 5; i++) a.push(A.v.draw('warp', 'roam')); const B = make(JSON.parse(JSON.stringify(A.g.state))); for (let i = 0; i < 3; i++) a.push(B.v.draw('warp', 'roam')); assert.equal(new Set(a).size, 8); const all = []; for (let i = 0; i < 200; i++) all.push(B.v.draw('wreck', 'near')); assert(all.every((x, i) => !i || x !== all[i - 1])); }

// 3. 지금 하는 행동에 맞는 말
const last = q => q.v.log.at(-1)?.slice(1, 3).join('_');
{ const q = make(); q.run(30); assert(['warp_roam', 'warp_scan'].includes(last(q)), last(q)); q.r.mode = 'alert'; q.r.goal = {}; q.run(1.5); assert.equal(last(q), 'warp_trace'); q.r.mode = 'chase'; q.r.sees = true; q.run(.5); const k = q.v.log.length; q.run(.6); assert.equal(q.v.log.length, k + 1); assert.equal(last(q), 'warp_spot'); q.r.d = 4; q.run(6); assert.equal(q.v.log.some(l => l[2] === 'close'), true); q.r.mode = 'search'; q.r.sees = false; q.run(3); assert.equal(last(q), 'warp_lost'); q.v.knock(q.r); q.run(1.3); assert.equal(last(q), 'warp_hide'); q.r.mode = 'grab'; q.run(.1); assert.equal(q.v.cur, null); }
{ const q = make({}, { wild: 4, mode: 'chase', sees: true }); q.run(60); assert(q.v.log.length > 6 && q.v.log.every(l => l[1] === 'wreck')); }
// 멀거나, 다른 방송이 나오거나, 바라보기만 할 때는 조용하다
for (const m of [{ d: 90 }, { mode: 'haunt' }, { mode: 'spot' }]) { const q = make({}, m); q.run(40); assert.equal(q.v.log.length, 0); }

// 4. 자막은 소리가 시작한 순간에 뜨고, 말이 끝난 뒤 사라지며, 겹치지 않는다
{ const q = make({}, { mode: 'chase', sees: true, d: 5 }); q.run(90); let open = false; for (const [, t] of q.caps) { if (t) { assert(!open); open = true; } else open = false; } const L = q.v.log.map(l => index[file(l[1], l[2])].cuts[l[3]][1]), on = q.caps.filter(c => c[1]); assert.equal(on.length, L.length); q.caps.forEach((c, i) => { if (c[1] && q.caps[i + 1]) assert(q.caps[i + 1][0] - c[0] >= .8); }); }
{ comfort.caption = false; const q = make({}, { mode: 'chase', sees: true, d: 5 }); q.run(20); assert(q.v.log.length && !q.caps.some(c => c[1])); comfort.caption = true; }

// 5. 맵 둘러보기는 저장을 건드리지 않는다. 설정과 화면
{ const q = make(); delete q.g.state.voice; q.g.story = false; q.g.gallery = { m: q.r }; q.v.draw('warp', 'roam'); assert.equal(q.g.state.voice, undefined); }
assert(/'voice', '래빗 목소리'/.test(read('js/play/comfort.js')) && /'caption', '래빗 자막'/.test(read('js/play/comfort.js')) && /busTo\('voice'/.test(read('js/play/comfort.js')) && /voice: [\d.]+/.test(read('js/audio/engine.js')) && /<b>래빗:<\/b>/.test(read('index.html')) && !/g\.noise|\.hear\(/.test(read('js/play/rabbitvoice.js')));
console.log(`래빗의 목소리 정상: 대사 ${n}줄`);
