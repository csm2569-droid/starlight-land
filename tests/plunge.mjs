// 관람차 추락 사건(play/plunge.js) 검사: node tests/plunge.mjs
//   상태의 순서와 건너뛰기 금지, 둘러보기의 단계, 승강장과 조작반까지 걸어갈 수 있는지, 추락 변이의 구간과 끊김을 본다. 화면 없이 돈다
import { readFileSync } from 'fs';
import { register } from 'module';
register('data:text/javascript,' + encodeURIComponent(`export async function resolve(s, c, n) { return s === 'three' ? { url: new URL('../vendor/three.module.min.js', '${import.meta.url}').href, shortCircuit: true } : n(s, c); }`));
globalThis.matchMedia ??= () => ({ matches: false }); globalThis.document ??= { getElementById: () => null, createElement: () => ({}) }; globalThis.localStorage ??= { getItem: () => null, setItem() {} };
const { Plunge, STATES, STEPS, PLUNGE } = await import('../js/play/plunge.js'), { plan, partsAt, lightAt, shotAt, PHASES } = await import('../js/monsters/morphosis.js'); let bad = 0; const ok = (v, t) => { if (!v) bad++; console.log(v ? 'OK  ' : 'FAIL', t); };
const WANT = ['STARFACE_NORMAL', 'DECOY_INSTALLED', 'STARFACE_LURED', 'STARFACE_BOARDING', 'STARFACE_ATTACKING_DECOY', 'PLAYER_AT_CONTROL_PANEL', 'FERRIS_WHEEL_SPECIAL_TRIGGERED', 'STARFACE_FALLING', 'STARFACE_TRANSFORMING', 'STARFACE_MUTATION_STAGE_4', 'STARFACE_ENRAGED_CHASE'];
ok(JSON.stringify(STATES) === JSON.stringify(WANT), '상태 11개의 이름과 순서');
// 모든 상태에서 모든 상태로 옮겨 본다. 바로 다음 하나만 허락되어야 한다
const warn = console.warn; console.warn = () => {}; let wrong = 0; for (let a = 0; a < STATES.length; a++) for (let b = 0; b < STATES.length; b++) { const P = Object.create(Plunge.prototype); Object.assign(P, { g: { time: 0 }, i: a, t: 1, log: [], sync() {} }); Object.defineProperty(P, 'began', { value: null }); if (P.to(b) !== (b === a + 1) || P.i !== (b === a + 1 ? b : a)) wrong++; } console.warn = warn;
ok(!wrong, `상태 이동 ${STATES.length ** 2}가지: 바로 앞 단계에서만 넘어간다`);
const RUN = STEPS.filter(s => s[0] !== 'miss'); ok(RUN.length === 8 && RUN.every((s, i) => !i || s[2] > RUN[i - 1][2]) && RUN.at(-1)[2] === STATES.length - 1 && STEPS.at(-1)[0] === 'miss', '맵 둘러보기의 단계가 순서대로 있고 추격으로 끝난다. 놓쳤을 때도 볼 수 있다');
ok(PLUNGE.low < PLUNGE.high && PLUNGE.slow < 1 && PLUNGE.wary < PLUNGE.lure && PLUNGE.lure < PLUNGE.far && PLUNGE.eat > 20, '조절 값');
const { ITEMS, OBJECTS } = await import('../js/data/story.js'), { PARTS, DECOY_ITEM } = await import('../js/play/decoy.js'); ok(PARTS.length === 3 && PARTS.every(id => ITEMS[id]?.where && DECOY_ITEM[id] && OBJECTS.filter(o => o.item === id).length === 1), '인형 재료 셋이 공원에 하나씩 있다');
const P = plan('star_fall'); ok(PHASES.every(p => P.len[p] > .5) && P.end > 12 && P.end < 20, `추락 변이 ${P.end.toFixed(1)}초`); let jump = 0, was = null; for (let t = 0; t <= P.end; t += 1 / 60) { const q = partsAt(P, t), c = shotAt(P, t); if (was) for (const k in q) if (!(Math.abs(q[k] - was[k]) < .3)) jump++; was = q; if (!Object.values(lightAt(P, t)).every(Number.isFinite) || !Number.isFinite(c.az + c.dist + c.y + c.fov)) jump++; } ok(!jump, '몸의 변화와 카메라가 끊기지 않는다');
ok(P.cues.every(([t]) => t >= 0 && t <= P.end) && P.cues.length > 8, `추락 변이의 소리 ${P.cues.length}곳`);
const files = JSON.parse(readFileSync(new URL('../sounds/index.json', import.meta.url), 'utf8')), all = JSON.stringify(files); for (const n of ['fall_star', 'rage_star', 'rage_step', 'hunt_star']) ok(all.includes(n), '소리 ' + n);
console.log(bad ? `실패 ${bad}` : '모두 통과'); process.exit(bad ? 1 : 0);
