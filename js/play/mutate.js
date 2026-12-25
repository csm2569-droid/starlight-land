// 변이: 놀이기구에 맞을 때마다 몸이 망가지고, 그만큼 난폭해진다. 체력은 없다
//   단계 0 초기 → 1 1차 손상 → 2 2차 변이 → 3 3차 변이 → 4 최종 폭주. 충격이 쌓이면(NEED) 다음 단계로 넘어가고 되돌아가지 않는다
//   겉모습은 monsters/wreck.js, 맞은 순간의 몸은 brain.js의 hurt, 놀이기구는 rides.js. 기록은 g.state.monsters에 저장한다
import { SENSES } from './senses.js';
import { MOVE, HABIT } from './motion.js';
import { comfort } from './comfort.js';

const { min, max, hypot, floor } = Math, rnd = (a, b) => a + Math.random() * (b - a);
export const NEED = [0, 1, 2.6, 4.8, 7.4];   // 단계마다 쌓여야 하는 충격
export const STAGES = ['초기', '1차 손상', '2차 변이', '3차 변이', '최종 폭주'];
// 저마다의 약점. 그 놀이기구의 충격은 더 크고, 변이한 뒤에도 끝까지 통한다
export const WEAK = { rabbit: 'carousel', star: 'wheel', bear: 'coaster', clown: 'train', sheep: 'cups', doll: 'claw' };
// 단계마다 새로 하는 행동 [1차, 2차, 3차, 최종]. hunters.js와 brain.js가 쓴다
export const SKILLS = { rabbit: ['twitch', 'circle', 'leap', 'frenzy'], star: ['twitch', 'circle', 'stretch', 'frenzy'], bear: ['twitch', 'circle', 'quake', 'frenzy'], clown: ['twitch', 'circle', 'decoy', 'frenzy'], sheep: ['twitch', 'circle', 'call', 'frenzy'], doll: ['twitch', 'circle', 'swap', 'frenzy'] };
// 변이한 목소리: 단계마다 낮아지거나 높아지고, 다른 녹음이 섞인다 [속도 변화, 섞이는 소리, 그 속도]
const VOICE = { rabbit: [-.09, 'groan', 1.9], star: [-.08, 'doll_choir', .55], bear: [-.07, 'whisper', .5], clown: [-.1, 'sheep_bleat', .6], sheep: [-.1, 'laugh', .6], doll: [.09, 'star_noise', .8] };

export class Mutation {
  constructor(g) { this.g = g; this.log = []; g.state.monsters ??= {}; }
  rec(id) { return this.g.state.monsters[id] ??= { stage: 0, force: 0, hits: [], by: {}, soot: 0, skills: [], home: null, met: 0, at: null }; }
  stage(id) { return this.g.state.monsters[id]?.stage ?? 0; }
  has(m, skill) { return this.stage(m.id) > 0 && this.rec(m.id).skills.includes(skill); }

  // 단계에 맞춰 감각과 몸무게를 다시 정한다. 이야기의 난이도(SENSES)를 그대로 두고 곱한다
  // 유령열차에 들이받힌 빙글이는 그 뒤로 어디에서 다시 만나도, 최종장에서도 그 모습과 그 추격을 유지한다 (hunters.js의 Clown.fury)
  // 집게에 해체되었다가 다시 붙은 여럿이도 마찬가지다 (hunters.js의 Doll.fury)
  // 괘종시계의 추에 목이 무너진 목화도 마찬가지다 (hunters.js의 Sheep.fury, monsters/drag.js)
  tune(m) {
    if (m.id === 'clown') { const r = this.stage('clown') > 3 && this.rec('clown').evo?.scene === 'rail' ? 1 : 0; if (r !== (m.rage ?? 0)) m.rg = null; m.rage = r; } if (m.id === 'doll') { const r = this.stage('doll') > 3 && this.rec('doll').evo?.scene === 'pincer' ? 1 : 0; if (r !== (m.rage ?? 0)) m.rg = null; m.rage = r; } if (m.id === 'sheep') { const r = this.stage('sheep') > 3 && this.rec('sheep').evo?.scene === 'clock' ? 1 : 0; if (r !== (m.rage ?? 0)) m.nk = null; m.rage = r; } const n = this.stage(m.id), S = SENSES[m.id], V = MOVE[m.id], H = HABIT[m.id], k = 1 + n * .1; m.k = n ? { ...S, sight: S.sight * k, dark: S.dark * (1 + n * .13), hold: S.hold * (1 + n * .12), ear: S.ear * (1 + n * .14), notice: S.notice * (1 - n * .1), walk: S.walk * (1 + n * .16), probe: S.probe * k, seek: S.seek * (1 + n * .14), run: min(7.55, S.run * (1 + n * .038)), spot: S.spot * (1 - n * .12), lose: S.lose + n * 6, lead: S.lead * (1 + n * .22), search: S.search.map(v => v + n * 9), grudge: S.grudge + n * 22, roam: S.roam * (1 + n * .6), reach: S.reach * (1 + n * .04) } : S;
    m.M = n ? { ...V, acc: V.acc.map(v => v * (1 + n * .08)), turn: V.turn.map(v => v * (1 + n * .06)), lead: V.lead * (1 - n * .15) } : V; m.H = n ? { ...H, stare: H.stare * (1 - n * .15), feint: min(.9, H.feint + n * .08), tail: H.tail && min(.8, H.tail + n * .07), door: H.door.map(v => v * (1 - n * .17)) } : H; if (m.rage) m.k = { ...m.k, lose: m.k.lose + 7, search: m.k.search.map(v => v + 14), grudge: m.k.grudge + 30, seek: m.k.seek * 1.35, probe: m.k.probe * 1.5, spot: .5 }; m.wild = n; this.wear(m, true);
  }
  // 몸에 상처를 입힌다. now = 이미 그런 모습으로 나타난다
  wear(m, now = false) { const a = m.actor; if (!a) return; const s = this.rec(m.id); a.wreck.soot = s.soot; a.wreck.hot = s.stage > 3 ? .5 : 0; a.wreck.volt = s.stage > 3 && (s.evo?.scene === 'waltz' || s.evo?.scene === 'crush' || s.evo?.scene === 'rail' || s.evo?.scene === 'pincer' || s.evo?.scene === 'clock') ? 1 : 0; if (m.id === 'sheep' && !a.puppet) { const v = !!a.wreck.volt; if (v !== !!a.broken) a.spec.broke(a, v); } a.wreck.set(s.stage, now); }

  // 놀이기구에 맞았다. kind = ram 들이받힘, fall 떨어짐, shock 감전, spin 내동댕이쳐짐, crush 눌림. 약하면(force < .3) 상처는 남지 않는다
  hit(m, { ride, kind, force = 1, dir = [0, 1], speed = 6, up = 3, spin = 1, mark = null, exact = false, at }) {
    if (m.id === 'bear' && this.g.meet?.shrug(m) || m.id === 'clown' && this.g.launch?.shrug(m)) return true;
    if (!m.live || m.mode === 'grab' || m.mode === 'evolve' || m.staged || m.safeUntil > this.g.time) return false; const g = this.g, s = this.rec(m.id), was = s.stage, held = m.id === 'bear' && g.crush?.keeps || m.id === 'clown' && g.rail?.keeps || m.id === 'doll' && g.pincer?.keeps || m.id === 'sheep' && g.clock?.keeps, weak = WEAK[m.id] === ride, worn = s.by[ride] ?? 0, k = force * (weak ? 1.35 : 1) * (weak ? 1 : 1 / (1 + worn * .3)); if (exact && was === 1 && !held && g.evolve?.free(m)) return this.leap(m, s, { ride, kind, at, dir }); if (force >= .3) {
      s.force += k; s.by[ride] = worn + 1; s.hits.push({ ride, kind, k: +k.toFixed(2), t: floor(g.state.time) }); if (s.hits.length > 40) s.hits.shift(); if (kind === 'shock') s.soot = min(1, s.soot + .4); while (s.stage < (held ? 3 : 4) && s.force >= NEED[s.stage + 1] && s.stage < was + 1) s.stage++; if (s.stage === was && was < (held ? 3 : 4) && force >= .6 && !worn) { s.stage++; s.force = max(s.force, NEED[s.stage]); } if (s.stage > was) s.skills = SKILLS[m.id].slice(0, s.stage); }
    this.log.push([+g.time.toFixed(1), m.id, ride, kind, +k.toFixed(2), s.stage]); m.safeUntil = g.time + 1.2; m.strike({ ride, kind, force: k, dir, speed, up, spin, grow: s.stage - was, mark }); g.swarm?.struck(m, ride); g.realm?.struck(m, ride); g.dirty(); this.told(m, s, was); return true;
  }
  // 특수 공격: 1차에서 곧바로 최종 단계로. 2차와 3차는 거치지 않는다. 장면이 끊겨도 결과가 남도록 먼저 기록한다. 장면은 evolve.js
  leap(m, s, { ride, kind, at, dir, scene }) {
    const g = this.g; s.stage = 4; s.force = max(s.force, NEED[4]); s.skills = [...SKILLS[m.id]]; s.by[ride] = (s.by[ride] ?? 0) + 1; s.hits.push({ ride, kind, k: 0, t: floor(g.state.time), special: 1 }); if (s.hits.length > 40) s.hits.shift(); if (kind === 'shock') s.soot = min(1, s.soot + .4); s.evo = { ride, ...(scene ? { scene } : {}), t: floor(g.state.time), shown: 0 }; this.log.push([+g.time.toFixed(1), m.id, ride, 'special', 1, 4]); g.evolve.begin(m, { ride: scene ?? ride, kind, at, dir }); g.swarm?.struck(m, ride); g.realm?.struck(m, ride); g.dirty(); g.save?.(); return true;
  }
  told(m, s, was) {
    const g = this.g, d = g.state.done; if (s.stage === was) return; if (!d.mut1) { d.mut1 = 1; g.after(6, () => g.say('쓰러뜨린 게 아니다. 부서진 자리에서 다른 무언가가 나오고 있다.', 5)); } else if (s.stage === 3) g.after(6, () => g.say('이제는 원래 무엇이었는지 알아보기 힘들다.', 4.5)); else if (s.stage === 4) g.after(6, () => g.say('저건 더 이상 인형탈이 아니다.', 4.5));
  }
  // 최종장: 만나지 못했던 것까지 최소한 이 단계로 변해 있다
  raise(id, n) { const s = this.rec(id); if (s.stage >= n) return; s.stage = n; s.force = max(s.force, NEED[n]); s.skills = SKILLS[id].slice(0, n); this.g.dirty(); }
  force(id, n) { const s = this.rec(id); s.stage = n; s.force = NEED[n]; s.skills = SKILLS[id].slice(0, n); if (!n) { s.by = {}; s.soot = 0; } if (n < 4) delete s.evo; }

  // 목소리와 숨: 단계가 오를수록 뒤틀린다. monster.js의 sing이 소리를 내기 전에 묻는다
  voice(m, name, o) { const n = m.wild ?? 0; if (!n || o.vital && !/alarm/.test(name)) return o; const V = VOICE[m.id], q = 1 + V[0] * n + (n > 2 ? rnd(-.12, .12) : 0); return { ...o, rate: max(.4, (o.rate ?? 1) * q), wow: (o.wow ?? 0) + n * .012 }; }
  // 새로 섞이는 소리
  under(m, o = {}) { const V = VOICE[m.id], n = m.wild ?? 0; if (n < 2) return; m.sing(V[1], { gain: .22 + n * .1, rate: V[2] * rnd(.9, 1.1), ref: 5, length: 1.6 + n * .4, fadeOut: .5, raw: true, ...o }); }
  get gentle() { return comfort.gentle; }
}
