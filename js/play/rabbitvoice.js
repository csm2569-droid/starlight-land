// 래빗의 목소리: 지금 정말로 하고 있는 행동(brain.js의 상태), 거리, 시야를 보고 말을 고른다. 대사는 data/rabbitlines.js, 소리는 tools/voice.py
//   한 번에 한 마디만 한다. 행동이 바뀌면 하던 말을 끊고 새 행동에 맞는 말을 한다. 붙잡거나 사라지거나 화면이 멈추면 바로 그친다
//   들은 말은 다 돌 때까지 되풀이하지 않는다 (state.voice에 저장). 말은 연출일 뿐이라 소음도, 추적의 실마리도 되지 않는다
import { LINES, text, file } from '../data/rabbitlines.js';
import { comfort } from './comfort.js';

const { min, max, sin, cos, atan2, hypot, sqrt } = Math, rnd = (a, b) => a + Math.random() * (b - a), clamp = v => max(0, min(1, v));
// 상태 묶음. 묶음이 바뀌는 순간이 말을 끊고 새로 거는 때다
const GROUP = { idle: 'calm', patrol: 'calm', back: 'calm', alert: 'heed', probe: 'heed', search: 'seek', tail: 'stalk', spot: 'still', chase: 'hunt', lured: 'show', aboard: 'show', evolve: 'change' };
// 상황마다의 소리: [크기, 이 거리까지는 원래 크기(m)]
const HOW = { roam: [.95, 6], scan: [.95, 6], trace: [1, 6], near: [.85, 3.4], hide: [.9, 3.2], spot: [1.2, 11], chase: [1.1, 9], close: [1.2, 8], lost: [1.05, 7.5] };
// 다음 말까지의 틈(초). 빗소리만 남는 시간이 있어야 다음 말이 무섭다
export const GAP = { roam: [13, 25], scan: [7, 13], trace: [6, 10], near: [9, 16], hide: [6, 9], spot: [3.2, 5], chase: [4.5, 8], close: [3.2, 5.5], lost: [6, 10] };
const REACH = 58, CLOSE = 6.5, NEAR = 9;
const PACK = { fair: Object.keys(LINES.fair).map(k => file('fair', k)), warp: Object.keys(LINES.warp).map(k => file('warp', k)), wreck: Object.keys(LINES.wreck).map(k => file('wreck', k)) };

export class RabbitVoice {
  constructor(g) { this.g = g; this.own = { bag: {} }; this.cur = null; this.wait = this.mem.wait ?? 6; this.next = null; this.group = null; this.did = new Set(); this.log = []; this.packs = ''; this.lastWhen = null; }
  get e() { return this.g.sound.engine; }
  // 이야기에서는 저장에 남고, 맵 둘러보기에서는 이 화면에서만 기억한다
  get mem() { return this.g.story ? this.g.state.voice ??= { bag: {} } : this.own; }
  get speaking() { return !!this.cur; }

  // ── 누가, 어떤 목소리로 ──
  who() {
    const g = this.g, G = g.greeter; if (g.story) { if (G?.on) return { m: G.m, host: G }; const m = g.cast.who.rabbit; return m.live ? { m } : null; }
    for (const a of [g.orgel, g.waltz]) if (a?.demo && a.m?.live) return { m: a.m }; const m = g.gallery?.m; return m?.id === 'rabbit' && m.live ? { m, shown: !g.gallery.wild } : null;
  }
  state(m) { const g = this.g, E = g.evolve?.scene; return max(m?.wild || 0, g.mut?.stage('rabbit') ?? 0) > 3 || m?.rage || E && E.m === m && (E.step === 'show' || E.step === 'gaze') ? 'wreck' : 'warp'; }
  // 지금 쓸 목소리만 풀어 둔다. 감전 사건이 가까워지면 그다음 목소리도 미리 준비한다
  stock() { const g = this.g, w = g.waltz, L = g.act === 'gala' && g.story ? ['fair', 'warp'] : [this.state(g.story ? g.cast.who.rabbit : g.gallery?.m)]; if (L[0] === 'warp' && (w?.on || g.evolve?.on)) L.push('wreck'); if (!g.story && this.extra) L.push(this.extra); const k = L.join(); if (k !== this.packs) { this.packs = k; this.e.want(L.flatMap(s => PACK[s])); } }

  // ── 말하기 ──
  // 남은 말 가운데 하나. 다 쓰면 다시 섞되, 방금 한 말이 바로 이어지지는 않는다
  draw(state, when) { const M = this.mem, k = state + '_' + when, n = LINES[state][when].length; let L = M.bag[k]; if (!Array.isArray(L) || !L.length || L.some(i => i >= n)) { const last = (M.last ??= {})[k]; L = M.bag[k] = Array.from({ length: n }, (_, i) => i); if (n > 1 && last !== undefined && last < n) L.splice(last, 1); } const i = L.splice(Math.floor(Math.random() * L.length), 1)[0]; (M.last ??= {})[k] = i; return i; }
  // must = 이야기에 꼭 필요한 말. 소리를 쓸 수 없으면 자막만이라도 같은 길이로 보인다
  say(state, when, { cut, must = false, who = this.who() } = {}) {
    const e = this.e, name = file(state, when), cuts = e.index[name]?.cuts, L = LINES[state]?.[when]; if (!L || !who || this.cur && !must) return false; const deaf = !e.ready, ok = e.buffers.has(name); if (!ok && !deaf && !must) { this.packs = ''; return false; }
    if (this.cur) this.hush(.08); const i = cut ?? this.draw(state, when), c = cuts?.[i] ?? [0, 1 + text(L[i]).length * .11, 0], [gain, ref] = HOW[when] ?? [1, 6], q = this.head(who.m), s = ok ? e.shot(name, { bus: 'voice', cut: i, ...q, gain: 0, ref, roll: 1.05, send: .7, foe: true, vital: true, solid: true }) : null;
    this.cur = { who, m: who.m, state, when, i, s, gain, text: text(L[i]), len: c[1], lead: c[2] ?? 0, at: s ? s.end - s.length : null, t: 0, shown: false, env: s ? this.shape(name, c) : null }; if (s) { s.v.gain = this.loud(); s.v.level.gain.value = s.v.gain; }
    this.lastWhen = when; const G = GAP[when] ?? [8, 14]; this.wait = rnd(...G) * (state === 'wreck' ? .85 : 1); this.log.push([+(this.g.time ?? 0).toFixed(1), state, when, i, who.m.mode, +(who.m.d ?? 0).toFixed(1)]); if (this.log.length > 80) this.log.shift(); return true;
  }
  // 말소리의 크기를 1/30초마다. 입이 이 곡선대로 움직인다
  shape(name, [at, len]) { const b = this.e.buffers.get(name), d = b.getChannelData(0), k = b.sampleRate / 30, o = []; let top = .001; for (let i = 0; i < len * 30; i++) { let s = 0, n = 0; for (let j = Math.floor(at * b.sampleRate + i * k), z = min(d.length, j + k); j < z; j += 6) { s += d[j] * d[j]; n++; } const v = sqrt(s / max(1, n)); o.push(v); top = max(top, v); } return o.map(v => v / top); }
  head(m) { const q = m.actor?.at('head') ?? { x: m.body.x, y: m.body.y + 2, z: m.body.z }; return { x: q.x, y: q.y, z: q.z }; }
  // 이쪽을 보고 말하면 또렷하고, 등을 돌리면 작고 먹먹하다. 플레이어를 보고 있으면 조금 더 크다
  loud() { const c = this.cur, m = c.m, h = c.who.host, p = h?.p ?? m.body, e = this.g.eye, a = atan2(e.x - p.x, e.z - p.z), f = .5 + .5 * cos(a - (h ? h.yaw : m.head ?? m.yaw)); if (c.s) c.s.v.tone = 3800 + 11700 * f; return c.gain * (.72 + .28 * f) * (m.sees && !h ? 1.12 : 1); }
  hush(s = .12) { const c = this.cur; if (!c) return; this.cur = null; if (c.s && !c.s.v.dead) { this.e.set(c.s.v, 0, s); try { c.s.src.stop(this.e.t + s + .05); } catch {} } this.jaw(c, 0); if (c.shown) this.g.ui.voice(''); }
  // 입: 말소리만큼 벌어진다. 변이로 벌어져 있던 입은 거기서부터 움직인다. 귀여운 탈은 입 대신 고개가 콩콩거린다
  jaw(c, v) { const a = c.m.actor; if (!a) return; if (a.cute?.visible) { a.cute.scale.set(1 - v * .012, 1 + v * .035, 1); return; } const M = a.body.skin.morph, u = M.u.uJaw.value, b = M.base; if (M.busy) return; if (!b?.mouth) { if (v > 0) { a.spec.scene?.mouth && M.mouth(a.spec.scene.mouth); u.w = 1; } else if (!b) { u.w = 0; u.x = 0; return; } } u.x = (b?.jaw ?? 0) + v * (c.state === 'wreck' ? .075 : .05); }

  // 하고 있는 말: 몸을 따라다니고, 소리가 실제로 시작한 순간 자막이 뜨고, 끝나면 사라진다
  carry(dt) {
    const c = this.cur, g = this.g, T = c.s ? this.e.t - c.at : c.t += dt; if (c.s) { this.e.place(c.s.v, ...Object.values(this.head(c.m))); c.s.v.gain = this.loud(); }
    if (!c.shown && T >= c.lead) { c.shown = true; if (comfort.caption && this.heard(c)) g.ui.voice(c.text); } const v = c.env?.[Math.floor(T * 30)] ?? 0; c.j = (c.j ?? 0) + (v - (c.j ?? 0)) * min(1, dt * 24); this.jaw(c, clamp(c.j));
    if (T > max(c.len, c.lead + .7 + c.text.length * .055) + .15) { this.cur = null; this.jaw(c, 0); g.ui.voice(''); }
  }
  // 들리지 않을 만큼 멀면 자막도 없다
  heard(c) { return c.who.host || (c.m.d ?? 0) < REACH + 8; }

  // ── 매 프레임 ──
  tick(dt) {
    const g = this.g; if (!g.ui) return; if ((this.stockIn = (this.stockIn ?? 0) - dt) <= 0) { this.stockIn = .5; this.stock(); } if (g.paused || g.over || g.gallery?.studio?.on) return this.hush(.15);
    const w = this.who(); if (this.cur && (!w || w.m !== this.cur.m || !!w.host !== !!this.cur.who.host || g.frozen || w.m.mode === 'grab')) this.hush(g.frozen ? .05 : .25); if (this.cur) this.carry(dt); if (!this.cur) this.wait -= dt; this.mem.wait = +max(0, this.wait).toFixed(1); if (!w) { this.group = null; this.next = null; return; } if (g.frozen) return;
    if (w.host) return this.host(w.host); if (w.shown) return this.show(w.m); this.live(w.m);
  }
  // 다른 소리(방송, 녹음, 무전)가 말하는 동안에는 기다린다. 쫓을 때는 기다리지 않는다
  get busy() { const g = this.g, t = g.ui.subFor > 0 && document.getElementById('sub').textContent; return !!t || !!g.tapes?.length || !!g.scares?.busy; }
  once(k, fn) { if (this.did.has(k)) return; if (fn() !== false) this.did.add(k); }

  // 돌아다니는 래빗
  live(m) {
    const g = this.g, d = m.d, st = this.state(m), G = GROUP[m.mode] ?? 'mute', was = this.group; if (G !== was) this.turn(m, was, G);
    if (G === 'show') return this.scene(m); if (G === 'change') { const E = g.evolve.scene; if (E?.m === m && E.step === 'show' && E.t > .9) this.once('born' + (E.begun ??= this.g.time), () => this.say('wreck', 'born', { must: true })); return; }
    if (G === 'mute' || G === 'still' || g.cine?.cur && g.cine.holds(m) || g.evolve?.on) return; if (d > REACH) return; const hot = G === 'hunt'; if (!hot && this.busy) return;
    if (hot && d < CLOSE && m.sees && !this.next && this.lastWhen !== 'close' && !this.cur && this.wait > .4 && !this.dash) { this.dash = 1; this.wait = .4; } if (d > CLOSE + 2.5) this.dash = 0;
    if (this.cur || this.wait > 0) return; const when = this.next ?? this.pick(m, G, d); if (this.say(st, when)) this.next = null; else this.wait = .4;
  }
  pick(m, G, d) {
    if (G === 'hunt') return d < CLOSE && m.sees ? 'close' : 'chase'; if (G === 'stalk') return 'near'; if (G === 'seek') return d < NEAR && Math.random() < .7 ? 'near' : this.lastWhen === 'scan' && Math.random() < .35 ? 'lost' : 'scan';
    if (G === 'heed') return d < NEAR && Math.random() < .5 ? 'near' : m.mode === 'probe' ? 'scan' : 'trace'; return d < NEAR ? 'near' : m.mode === 'idle' && Math.random() < .5 ? 'scan' : 'roam';
  }
  // 행동이 바뀌는 순간
  turn(m, was, G) {
    this.group = G; if (G === 'show') for (const k of ['wave', 'stare', 'song', 'horse']) this.did.delete(k); if (was === null) { this.next = null; this.wait = max(this.wait, rnd(2, 5)); if (G !== 'hunt') return; }
    if (G === 'hunt') { this.hush(.05); this.next = this.g.time - (this.lostAt ?? -9) < 3 ? 'chase' : 'spot'; this.wait = .85; this.dash = 0; return; }            // 발견음의 충격이 지나간 바로 뒤
    if (G === 'still' || G === 'mute' || G === 'show' || G === 'change') { this.hush(.15); this.next = null; if (G === 'mute') this.wait = max(this.wait, 5); return; }
    if (was === 'hunt') { this.lostAt = this.g.time; this.hush(.18); this.next = 'lost'; this.wait = rnd(.9, 1.7); return; }
    if (G === 'heed') { const heard = !!m.goal; if (was === 'seek') { this.wait = max(this.wait, 3); return; } this.hush(.1); this.next = heard ? 'trace' : 'scan'; this.wait = heard ? rnd(.45, .9) : rnd(1.2, 2.4); return; } // 하던 말을 뚝 멈추고, 그쪽을 본 다음 입을 연다
    if (G === 'seek') { this.next = 'scan'; this.wait = min(max(this.wait, 1.5), 4); return; } if (G === 'stalk') { this.hush(.2); this.wait = rnd(4, 8); return; } this.wait = max(this.wait, rnd(6, 12));
  }
  // 숨을 곳을 두드린 뒤 (hunters.js의 rummage)
  knock(m) { if (this.who()?.m !== m || m.d > 26 || m.tracking) return; this.hush(.1); this.next = 'hide'; this.wait = .95; }
  // 첫 등장과 회전목마 사건
  scene(m) {
    const o = this.g.orgel, w = this.g.waltz; if (o?.m === m) { if (o.i === 3 && o.t > 2) this.once('wave', () => this.say('warp', 'debut', { cut: 0, must: true })); if (o.i === 7 && o.t > .5) this.once('stare', () => this.say('warp', 'debut', { cut: 1, must: true })); return; }
    if (w?.m !== m || this.state(m) === 'wreck' || w.i > 8) return; if (m.mode === 'lured') this.once('song', () => this.say('warp', 'waltz', { cut: 0, must: true })); else this.once('horse', () => !(w.t < 2) && !this.cur && this.say('warp', 'waltz', { cut: 1, must: true }));
  }

  // 정상일 때의 공원에서 손님을 맞는 래빗, 그리고 도는 회전목마에서 바라보는 래빗
  host(G) {
    const g = this.g, o = g.opening, s = o?.s, d = G.d; if (!o || g.act !== 'gala') return; const R = o.riding, fresh = G.k > .5;
    if (R) { if (fresh && R.t > 5.2 && R.t < 14) this.once('ride0', () => this.say('fair', 'ride', { cut: 0, must: true })); if (fresh && R.t > 15.8 && R.t < 24) this.once('ride1', () => G.visible() && this.say('fair', 'ride', { cut: 1, must: true })); if (!fresh && R.t > 36.5) this.once('turn', () => this.say('warp', 'turn', { must: true })); return; }
    if (!fresh || this.cur || this.busy || this.wait > 0) return; const when = s.photo ? d < 26 && 'after' : s.met ? d < 8 && 'beside' : d < 30 && d > 2.5 && G.visible() && 'wait'; if (when && this.say('fair', when)) this.wait = { wait: rnd(8, 13), beside: rnd(10, 17), after: rnd(13, 20) }[when];
  }

  // 맵 둘러보기에서 눌러 본 동작에 맞는 말
  show(m) {
    const g = this.g, a = g.gallery.act, st = this.state(m); if (g.evolve?.on) return this.live(m); if (this.act !== a) { this.act = a; this.group = null; if (this.asked) return; this.hush(.1); this.wait = { spot: .85, chase: .3, watch: 1.2 }[a] ?? 2; } if (this.cur) return; this.asked = false; if (this.wait > 0) return;
    const when = { idle: 'roam', walk: 'roam', watch: Math.random() < .5 ? 'scan' : 'near', spot: 'spot', chase: Math.random() < .5 ? 'chase' : 'close' }[a]; if (!when) return; if (!this.say(st, when)) { this.wait = .5; return; } if (a === 'spot') this.wait = 1e9; else this.wait = rnd(3, 6);
  }
  // '말하기'를 누를 때마다 다음 상황의 말. fair는 공원이 변하기 전의 목소리
  ask(fair = false) {
    const w = this.who(); if (!w) return null; const st = fair ? 'fair' : this.state(w.m), K = Object.keys(LINES[st]), n = (this.turnOf ??= {})[st] = ((this.turnOf[st] ?? -1) + 1) % K.length; this.extra = fair ? 'fair' : null; this.packs = ''; this.stock(); this.hush(.05); this.asked = true;
    const go = (k = 0) => { if (this.e.ready && !this.e.buffers.has(file(st, K[n])) && k < 40) return setTimeout(() => go(k + 1), 100); if (this.turnOf[st] === n && this.who()?.m === w.m) { this.say(st, K[n], { must: true }); this.wait = 6; } }; go(); return K[n];
  }
  // 관찰 화면에서 목소리만 들어 보기. 말하는 동안 show(글)로 자막을 넘긴다
  sample(st, show) {
    this.unsample(); const K = Object.keys(LINES[st]), n = (this.turnOf ??= {})[st] = ((this.turnOf[st] ?? -1) + 1) % K.length, f = file(st, K[n]), e = this.e, my = this.test = { show }; this.extra = st; this.packs = ''; this.stock();
    const go = k => { if (this.test !== my) return; if (e.ready && !e.buffers.has(f)) return k < 50 ? void setTimeout(() => go(k + 1), 100) : undefined; const i = this.draw(st, K[n]), c = e.index[f]?.cuts[i], q = this.g.eye; my.s = e.shot(f, { bus: 'voice', cut: i, x: q.x - sin(q.yaw) * 2.4, y: q.y, z: q.z - cos(q.yaw) * 2.4, ref: 5, gain: .9, send: .4, solid: false, vital: true }); show(text(LINES[st][K[n]][i])); setTimeout(() => this.test === my && this.unsample(), (c?.[1] ?? 2) * 1000 + 300); }; go(0);
  }
  unsample() { const t = this.test; if (!t) return; this.test = null; if (t.s && !t.s.v.dead) this.e.set(t.s.v, 0, .05); t.show(''); }
}
