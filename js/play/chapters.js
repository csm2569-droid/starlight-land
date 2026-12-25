// '맵 둘러보기'의 챕터 고르기. 이야기를 원하는 지점부터 실제 게임 그대로 해 본다
//   챕터마다 앞에서 끝냈어야 할 일(gain)을 차례로 더해 그 시점의 진행 상태를 만든다. 진행 순서는 data/story.js의 GOALS와 같다
//   시험 플레이(game.trial)는 저장하지 않는다. 원래 하던 이야기의 저장은 읽지도 쓰지도 않는다
//   무적 모드(game.god)는 맵 둘러보기와 시험 플레이에서만 켤 수 있다. 원래 이야기에서는 언제나 꺼져 있다
import { CLUES, TRUTHS } from '../data/story.js';
import { STATES as ORGEL } from './orgel.js';
import { STATES as ALOFT } from './aloft.js';
import { STATES as MEET } from './meet.js';
import { STATES as EXHIBIT } from './exhibit.js';
import { STATES as LAUNCH } from './launch.js';
import { STATES as TEACUP } from './teacup.js';
import { STATES as WALTZ } from './waltz.js';
import { STATES as CRUSH } from './crush.js';
import { STATES as RAIL } from './rail.js';
import { STATES as PINCER } from './pincer.js';
import { STATES as CLOCK } from './clock.js';
import { PARTS } from './decoy.js';
import { NEED, SKILLS } from './mutate.js';

const S = { orgel: ORGEL, aloft: ALOFT, meet: MEET, exhibit: EXHIBIT, launch: LAUNCH, teacup: TEACUP, waltz: WALTZ, crush: CRUSH, rail: RAIL, pincer: PINCER, clock: CLOCK };
// 보스 사건을 끝내면 남는 것: [몬스터, 놀이기구, 그 사건에만 남는 기록]
const BOSS = { waltz: ['rabbit', 'carousel', { belt: 1, brk: [1, 1, 1], met: 1 }], crush: ['bear', 'press', { broke: 1, look: 1 }], rail: ['clown', 'train', { look: 1 }], pincer: ['doll', 'claw', { broke: 1, look: 1 }], clock: ['sheep', 'pendulum', { look: 1 }] };

// gain = 바로 앞 챕터까지 하고 나서 이 챕터가 시작되기 전에 더해지는 일. at = 시작하는 자리
//   goal = 이야기의 할 일 목록에 없는 사건일 때 보여 줄 할 일
//   items 지금 가진 물건, used 얻었다가 이미 쓴 물건, clues 단서, over 끝난 사건, flags, open 열린 구역 문, took 물건을 이미 꺼낸 물체
export const CHAPTERS = [
  { part: '시작', name: '불 켜진 공원', at: { x: 0, z: 296 }, gala: 1 },
  { name: '폐허가 된 공원', at: { x: 0, z: 252, yaw: 0 }, gain: { items: ['letter', 'ticket'], clues: ['ticket'] } },
  { name: '분장실의 사물함', at: { x: -58, z: 126, yaw: 1 }, gain: { items: ['torch'], clues: ['handover'], took: ['torch'], flags: ['gate_shut'] } },
  { part: '첫 등장', name: '스타페이스, 관람차', at: { x: -124, z: 2, yaw: Math.PI / 2 }, gain: { items: ['key_staff'], took: ['ws_l2'] } },
  { name: '래빗, 회전목마', at: { x: 0, z: 42, yaw: 0 }, gain: { over: ['aloft'] } },
  { name: '직원 관리실', at: { x: 153, z: 208, yaw: -Math.PI / 2 }, gain: { over: ['orgel'] } },
  { name: '뭉치, 별똥별 떨어지기', at: { x: 207, z: 112, yaw: 0 }, gain: { items: ['key_train', 'cutter'], took: ['so_keys', 'ga_cutter'], open: ['staff'], flags: ['staff'] } },
  { name: '여럿이, 인형의 집', at: { x: 80, z: -63, yaw: -Math.PI / 2 }, gain: { over: ['meet'], open: ['north'] } },
  { name: '빙글이, 서커스장', at: { x: 126, z: 12, yaw: -Math.PI / 2 }, gain: { items: ['key_factory'], over: ['exhibit'], took: ['dh_box'], flags: ['dolls'] } },
  { name: '목화, 찻잔', at: { x: -72, z: 36, yaw: Math.PI / 2 }, gain: { over: ['launch'] } },
  { part: '놀이기구 보스', name: '퓨즈 세 개', at: { x: -90, z: -130, yaw: Math.PI / 2 }, gain: { items: ['driver'], over: ['teacup'], took: ['ah_driver'], open: ['train', 'factory'] } },
  { name: '래빗, 회전목마 감전', at: { x: 0, z: 42, yaw: 0 }, gain: { fuse: 3, took: ['hh_panel', 'sh_panel', 'tf_panel'] } },
  { name: '뭉치, 인형 압착기', at: { x: 100, z: -175, yaw: -Math.PI / 2 }, gain: { fuse: 0, items: ['key_star'], over: ['waltz'], flags: ['powered'], took: ['ca_core'] } },
  { name: '빙글이, 유령열차', at: { x: -90, z: -130, yaw: Math.PI / 2 }, gain: { items: ['key_castle'], over: ['crush'], took: ['tf_key'] } },
  { name: '여럿이, 대형 집게', at: { x: 80, z: -63, yaw: -Math.PI / 2 }, gain: { over: ['rail'] } },
  { name: '목화, 괘종시계', at: { x: -91, z: 94, yaw: 1.2 }, gain: { over: ['pincer'] } },
  { name: '스타페이스, 관람차 추락', at: { x: -124, z: 2, yaw: Math.PI / 2 }, goal: { text: '인형을 관람차의 맨 아래 칸에 앉혀 스타페이스를 부르자', at: [-166, 5], done: g => g.mut.stage('star') > 3 }, gain: { over: ['clock'], items: PARTS } },
  { part: '마지막', name: '중앙 광장의 토끼', at: { x: 0, z: 149, yaw: 0 } },
  { name: '별빛성', at: { x: 0, z: -80, yaw: 0 }, gain: { flags: ['plaza'], open: ['castle', 'castle_side'] } },
  { name: '별빛관과 최종장', at: { x: 0, y: -8, z: -60, yaw: 0 }, gain: { flags: ['below'], open: ['starlight'], truths: 1 } },
];
export const label = n => `${n + 1}. ${CHAPTERS[n].name}`;

// n번째 챕터가 시작될 때의 진행 상태. null이면 새 게임
export function stateOf(n) {
  if (CHAPTERS[n].gala) return null;
  const s = { act: 'ruin', items: { phone: 1 }, got: ['phone'], docs: ['selfie'], clues: {}, truths: {}, flags: { greeted: 1, selfie: 1 }, obj: {}, done: { intro: 1 }, locks: {}, monsters: {}, battery: 1, torch: true, time: n * 120, safe: [] };
  const got = (id, k = 1) => { s.items[id] = k; if (!s.got.includes(id)) s.got.push(id); };
  for (const { gain: G = {} } of CHAPTERS.slice(0, n + 1)) {
    for (const id of G.items ?? []) got(id); if (G.fuse !== undefined) got('fuse', G.fuse); for (const id of G.clues ?? []) s.clues[id] = 1; for (const id of G.flags ?? []) s.flags[id] = 1; for (const id of G.open ?? []) s.locks[id] = false;
    for (const id of G.took ?? []) s.obj[id] = { open: 1, took: 1 };
    for (const key of G.over ?? []) { const i = S[key].length - 1; s[key] = { i, got: [i], ...(BOSS[key]?.[2] ?? {}) }; if (BOSS[key]) { const [id, ride] = BOSS[key]; s.monsters[id] = { stage: 4, force: NEED[4], hits: [], by: { [ride]: 1 }, soot: .4, skills: [...SKILLS[id]], home: null, met: 1, at: null, evo: { ride, scene: key, t: 0, shown: 1 } }; } }
    if (G.truths) { for (const id of Object.keys(CLUES)) s.clues[id] = 1; for (const t of TRUTHS) s.truths[t.id] = 1; }
  }
  const at = CHAPTERS[n].at; s.pos = { yaw: 0, ...at }; s.safe = [{ yaw: 0, ...at }]; return s;
}

// ── 다음에 열 챕터와 무적 모드는 이 탭에서만 기억한다 ──
const NEXT = 'starlight-chapter', GOD = 'starlight-god', tab = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch {} } };
export const god = { get on() { return tab.get(GOD) !== '0'; }, set on(v) { tab.set(GOD, v ? '1' : '0'); } };
// 새로 고침 뒤에 열 것: 챕터 번호, 'free'(자유롭게 둘러보기), 없으면 null
export const next = { set(v) { tab.set(NEXT, String(v)); }, take() { const v = tab.get(NEXT); tab.set(NEXT, null); return v === null ? null : v === 'free' ? 'free' : CHAPTERS[+v] ? +v : null; } };

// 지금 할 일 근처의 설 수 있는 자리
export function near(g) {
  const at = g.goal?.at; if (!at) return null; const [x, z] = at, t = g.world.terrain, y0 = t.surface(x, z);
  for (const r of [3, 4.5, 2, 6, 8, 11]) for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r; for (const y of [y0, y0 + 1.2, y0 + 2.4]) { const c = g.nav.at({ x: X, y, z: Z }, 1); if (c && !c.tight) return { x: c.x, y: c.y + .05, z: c.z, yaw: Math.atan2(c.x - x, c.z - z) }; } }
  return null;
}

// ── 화면 ── on = { pick(번호 또는 'free'), toggle(열림) }
export class ChapterPanel {
  constructor(on) {
    const $ = id => document.getElementById(id); this.on = on; this.el = $('chapters'); this.game = null; this.godB = $('godMode'); this.goB = $('goGoal'); this.freeB = $('goFree'); const list = $('chapterList');
    CHAPTERS.forEach((c, n) => { if (c.part) { const h = document.createElement('h3'); h.textContent = c.part; list.append(h); } const b = document.createElement('button'); b.textContent = label(n); b.dataset.n = n; b.onclick = () => on.pick(n); list.append(b); }); this.list = list;
    this.godB.onclick = () => { god.on = !god.on; this.sync(); }; this.freeB.onclick = () => this.game && !this.game.story ? this.show(false) : on.pick('free'); $('chaptersClose').onclick = () => this.show(false);
    this.goB.onclick = () => { const g = this.game, q = g && !g.frozen && !g.mount && !g.hidden && !g.peeking && near(g); this.show(false); if (!q) return g?.ui.say('지금 할 일은 정해진 장소가 없습니다.', 4); g.player.teleport(q); };
  }
  get open() { return !this.el.hidden; }
  show(v) { if (v === this.open) return; this.el.hidden = !v; this.on.toggle?.(v); if (v) { this.sync(); (this.list.querySelector('[aria-current=true]') ?? this.freeB).focus({ preventScroll: true }); this.list.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' }); } }
  sync() {
    const g = this.game, on = god.on; this.godB.setAttribute('aria-pressed', on); this.godB.textContent = on ? '무적 모드 켜짐' : '무적 모드 꺼짐'; if (g) { g.god = on && (!g.story || g.trial !== null); document.getElementById('chapterBtn').setAttribute('aria-pressed', g.god); }
    this.goB.hidden = !g?.story; this.freeB.textContent = g && !g.story ? '계속 둘러보기' : '자유롭게 둘러보기'; for (const b of this.list.querySelectorAll('button')) b.setAttribute('aria-current', !!g && g.trial === +b.dataset.n);
  }
}
