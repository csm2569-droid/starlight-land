// 소리 엔진: 음원 불러오기, 3D 위치 음향(HRTF), 벽 차단, 잔향, 음량 그룹, 소리 눌림(덕킹)
// 신호 흐름: 음원 → 먹먹함(저역 필터) → 위치(패너) → 그룹 → world(천둥 때 눌림) → 리미터 → 출력
//                              └→ 잔향(실외 / 실내 두 벌)
// 몬스터의 발소리(foe), 발견음(alarm), 환경 점프스케어(haunt), 래빗의 말(voice)은 리미터 대신 앞길(front)로 나간다. 빗소리와 함께 눌리지 않아 훨씬 크게 들린다
export const rnd = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// 그룹별 기본 음량. 전체 균형은 여기서 조절하세요
export const BUSES = { rain: .82, wind: .9, thunder: 1.25, machine: 1, eerie: 1.25, step: .72, foe: 3.4, alarm: 2.6, haunt: 2.4, voice: 2.2, tune: .9, gala: .8, dread: .6, hunt: .8, scare: 3.4 };
// 설정에서 함께 조절되는 묶음: 음악과 효과음 (play/comfort.js)
export const GROUPS = { music: ['tune', 'gala', 'hunt'], fx: ['machine', 'eerie', 'step', 'dread'] }; // foe(몬스터의 발소리와 몸짓)와 alarm(발견음), haunt(환경 점프스케어), voice(래빗의 말)는 저마다의 음량이 있다
// 잔향 종류: 길이(초), 고음이 사라지는 빠르기, 첫 반사까지의 시간, 벽 반사 수, 특정 음이 울리는 정도
const ROOMS = {
  outdoor: { t: 3.4, damp: 3.2, pre: .07, taps: 9, spread: .55, tone: 0, wet: .5 },
  alley:   { t: 1.5, damp: 1.6, pre: .012, taps: 14, spread: .16, tone: .2, wet: .95 },
  room:    { t: 1.1, damp: 2.2, pre: .008, taps: 12, spread: .05, tone: .5, wet: .6 },
  wood:    { t: .75, damp: 4.2, pre: .007, taps: 10, spread: .045, tone: .7, wet: .55 },
  tile:    { t: 1.7, damp: 1.2, pre: .01, taps: 16, spread: .07, tone: .35, wet: .7 },
  metal:   { t: 2.4, damp: 1, pre: .018, taps: 18, spread: .11, tone: 1, wet: .75 },
  hall:    { t: 3.1, damp: 2, pre: .03, taps: 12, spread: .14, tone: .6, wet: .85 },
  tent:    { t: 1.3, damp: 4.5, pre: .03, taps: 8, spread: .12, tone: 0, wet: .5 },
  tunnel:  { t: 3.6, damp: 1.1, pre: .012, taps: 26, spread: .3, tone: .8, wet: 1.05 },
  under:   { t: 5.2, damp: 1.8, pre: .04, taps: 14, spread: .24, tone: 1, wet: 1.05 },
};

export class Engine {
  constructor({ phone = false } = {}) { this.phone = phone; this.rate = phone ? 32000 : 48000; this.irs = new Map(); this.ctx = null; this.index = {}; this.bytes = new Map(); this.buffers = new Map(); this.voices = new Set(); this.loops = new Set(); this.volume = 1; this.muted = false; this.ears = { x: 0, y: 0, z: 0, yaw: 0 }; this.space = null; this.lookIn = 0; this.enclosed = 0; this.failed = []; }

  // 1단계: 파일 내려받기 (소리를 켜기 전에 미리 해 둘 수 있다)
  async fetch(base, first = []) {
    this.index = await (await fetch(new URL('index.json', base))).json(); this.base = base; if (this.wish) this.want(this.wish); const names = [...new Set([...first, ...Object.keys(this.index)])].filter(n => n in this.index && !this.index[n].lazy);
    const next = async () => { for (let n; (n = names.shift());) { try { const r = await fetch(new URL(n + '.mp3', base)); if (!r.ok) throw new Error(r.status); this.bytes.set(n, await r.arrayBuffer()); if (this.ctx) await this.decode(n); } catch (e) { this.failed.push(n); console.warn('소리를 읽지 못했습니다', n, e); } } };
    for (const k of Object.keys(ROOMS)) setTimeout(() => this.impulse(k), 0); // 울림은 시작하기 전에 미리 만들어 둔다
    await Promise.all([next(), next(), next()]);
  }
  // 그때그때 필요한 것만 풀어 두는 소리(index.json의 lazy). 목록에 없는 것은 메모리에서 내린다
  want(list) {
    this.wish = list; if (!this.base) return; const keep = new Set(list); for (const n in this.index) if (this.index[n].lazy && !keep.has(n)) { this.buffers.delete(n); this.bytes.delete(n); }
    const todo = list.filter(n => this.index[n] && !this.buffers.has(n) && !this.bytes.has(n) && !(this.coming ??= new Set()).has(n)); for (const n of todo) this.coming.add(n);
    const next = async () => { for (let n; (n = todo.shift());) { try { const r = await fetch(new URL(n + '.mp3', this.base)); if (!r.ok) throw new Error(r.status); const b = await r.arrayBuffer(); if (this.wish.includes(n)) { this.bytes.set(n, b); if (this.ctx) await this.decode(n); } } catch (e) { console.warn('소리를 읽지 못했습니다', n, e); } this.coming.delete(n); } }; next(); next();
  }
  async decode(n) { const raw = this.bytes.get(n); if (!raw) return; this.bytes.delete(n); this.buffers.set(n, await this.ctx.decodeAudioData(raw)); }

  // 2단계: 화면을 누른 뒤에 호출해야 브라우저가 소리를 허용한다
  start() {
    if (this.ctx) return this.resume(); const A = window.AudioContext ?? window.webkitAudioContext; if (!A) return;
    try { this.ctx = new A({ latencyHint: this.phone ? 'balanced' : 'interactive', ...(this.phone ? { sampleRate: 32000 } : {}) }); } catch { this.ctx = new A(); } // 휴대폰은 메모리를 아끼려고 32kHz로 푼다
    const c = this.ctx, g = v => { const n = c.createGain(); n.gain.value = v; return n; }, low = f => { const n = c.createBiquadFilter(); n.type = 'lowpass'; n.frequency.value = f; n.Q.value = .5; return n; };
    this.out = g(0); this.limiter = c.createDynamicsCompressor(); Object.entries({ threshold: -9, knee: 8, ratio: 12, attack: .004, release: .28 }).forEach(([k, v]) => this.limiter[k].value = v);
    this.lid = c.createWaveShaper(); this.lid.connect(c.destination); this.limitTo(this.top ?? 1);
    this.calmOut = g(1); this.calmFront = g(1); this.limiter.connect(this.out).connect(this.calmOut).connect(this.lid); this.world = g(1); this.haze = low(15500); this.world.connect(this.haze).connect(this.limiter); this.frontOut = g(0); this.frontOut.connect(this.calmFront).connect(this.lid); this.near = this.front(.55, 1.05); this.steps = g(1); this.steps.connect(this.front(.26, .74)); this.bus = {}; this.busTone = {};
    for (const [k, v] of Object.entries(BUSES)) { this.bus[k] = g(v); this.busTone[k] = low(15500); this.bus[k].connect(this.busTone[k]).connect(k === 'rain' || k === 'thunder' ? this.limiter : k === 'foe' ? this.steps : k === 'alarm' || k === 'voice' || k === 'haunt' ? this.near : k === 'scare' ? this.blast() : this.world); }
    for (const k in GROUPS) this.groupTo(k, this.group?.[k] ?? 1); for (const k in this.own ?? {}) this.busTo(k, this.own[k]); this.scareTo(this.scare ?? 1); this.send = g(1); this.verbs = new Map(); this.outdoor = this.verb('outdoor'); this.send.connect(this.outdoor.input); this.live = null; this.kinds = Object.keys(ROOMS); this.kinds.forEach((k, i) => setTimeout(() => this.verb(k), 400 + i * 250));
    this.volumeTo(this.volume, 2.5); this.resume();
    (async () => { for (const n of [...this.bytes.keys()]) await this.decode(n).catch(e => { this.failed.push(n); console.warn(n, e); }); })();
  }
  resume() { if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.()?.catch?.(() => {}); }
  suspend() { this.ctx?.suspend?.()?.catch?.(() => {}); }
  get t() { return this.ctx?.currentTime ?? 0; }
  get ready() { return !!this.ctx && this.ctx.state === 'running'; }
  to(param, v, s = .3) { param.setTargetAtTime(v, this.t, Math.max(.005, s / 3)); }
  volumeTo(v, s = .3) { this.volume = v; if (this.ctx) for (const n of [this.out, this.frontOut]) this.to(n.gain, this.muted ? 0 : v * v, s); if (this.scareOut) this.scareTo(this.scare ?? 1); }
  // 음악이나 효과음 묶음의 음량. 천둥, 비, 바람, 놀라는 소리는 따로 정한다
  groupTo(k, v) { (this.group ??= {})[k] = v; if (this.bus) for (const b of GROUPS[k]) this.to(this.bus[b].gain, BUSES[b] * v * v, .1); }
  // 한 갈래만의 음량: foe, alarm, haunt, voice
  busTo(k, v) { (this.own ??= {})[k] = v; if (this.bus) this.to(this.bus[k].gain, BUSES[k] * v * v, .1); }
  // 최대 음량 제한: 무슨 소리가 겹쳐도 파형이 top을 넘지 않는다. 놀라는 소리도 이 문을 지난다. 1이면 기기가 낼 수 있는 끝까지
  limitTo(top) { this.top = top; if (!this.lid) return; const n = 4097, k = .72, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = (i / (n - 1) * 2 - 1), a = Math.abs(x) / top; c[i] = Math.sign(x) * top * (top === 1 || a < k ? Math.min(1, a) : k + (1 - k) * Math.tanh((a - k) / (1 - k))); } this.lid.curve = c; }
  // 놀라는 소리만의 음량 (접근성 설정). 천둥처럼 world를 거치지 않아 주변이 눌려 있어도 그대로 들린다
  scareTo(v) { this.scare = v; if (this.ctx) this.to(this.scareOut.gain, this.muted ? 0 : v * v * Math.min(1, this.volume / .9) ** 2, .1); }
  // 놀라는 소리의 길: 귀가 예민한 2kHz대를 올리고, 넘치는 만큼 부드럽게 눌러 기기가 낼 수 있는 가장 큰 소리까지 채운다
  blast() { const c = this.ctx, e = c.createBiquadFilter(), h = c.createBiquadFilter(), w = c.createWaveShaper(); Object.assign(e, { type: 'peaking' }); e.frequency.value = 2300; e.Q.value = .7; e.gain.value = 5; h.type = 'highpass'; h.frequency.value = 38; w.curve = Float32Array.from({ length: 4097 }, (_, i) => .97 * Math.tanh((i / 2048 - 1) * 4) / Math.tanh(4)); w.oversample = '2x'; const pre = c.createGain(); pre.gain.value = .25; this.scareOut = c.createGain(); this.scareOut.gain.value = 0; h.connect(e).connect(pre).connect(w).connect(this.scareOut).connect(this.lid); return h; }
  // 방향 없이 두 귀에 바로 들리는 스테레오 소리. at = 울리기 시작한 시각(ctx 시간)
  flat(name, { cut = 0, gain = 1, rate = 1, bus = 'scare', delay = 0 } = {}) { const b = this.buffers.get(name), c = this.index[name]?.cuts?.[cut]; if (!this.ready || !b || !c) return null; const src = this.ctx.createBufferSource(), g = this.ctx.createGain(), at = this.t + .01 + delay; src.buffer = b; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g).connect(this.bus[bus]); src.start(at, c[0], c[1]); src.onended = () => g.disconnect(); return { src, g, at }; }
  // 앞길. knee = 여기서부터 눌리기 시작한다, top = 끝. 발소리는 끝을 낮게 두어 아무리 쿵쿵거려도 발견음을 덮지 않는다
  // 작은 소리는 그대로 두고, 큰 소리만 끝에서 둥글게 눌러 찢어지지 않게 한다. 전체 음량과 최대 음량 제한은 그대로 지난다
  front(knee, top) { const c = this.ctx, pre = c.createGain(), w = c.createWaveShaper(); pre.gain.value = .25; w.curve = Float32Array.from({ length: 4097 }, (_, i) => { const x = (i / 2048 - 1) * 4, a = Math.abs(x); return Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); }); w.oversample = '2x'; pre.connect(w).connect(this.frontOut); return pre; }
  mute(m) { this.muted = m; this.volumeTo(this.volume, .4); }

  makeVerb(kind) { const c = this.ctx, v = { kind, input: c.createGain(), node: c.createConvolver(), wet: c.createGain() }; v.input.gain.value = kind === 'outdoor' ? 1 : 0; v.wet.gain.value = ROOMS[kind].wet; v.node.buffer = this.impulse(kind); v.input.connect(v.node).connect(v.wet).connect(this.world); return v; }
  // 공간의 울림(임펄스 응답). 벽에서 돌아오는 첫 반사 몇 개 + 갈수록 어두워지는 잔향
  impulse(kind) {
    const sr = this.ctx?.sampleRate ?? this.rate, id = kind + sr, old = this.irs.get(id); if (old) return old;
    const { t, damp, pre, taps, spread, tone } = ROOMS[kind], n = Math.floor(sr * t), b = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: sr }), modes = Array.from({ length: 5 }, () => [rnd(90, 420), rnd(0, 6)]);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let y = 0, y2 = 0, k = 1, dk = Math.exp(-6.9 / t / sr), h = .75, dh = Math.exp(-damp / sr); const osc = modes.map(([f, ph]) => { const w = 6.283 * f / sr, q = ph + ch * .7; return [Math.sin(q), Math.sin(q - w), 2 * Math.cos(w)]; }); const p0 = Math.floor((pre + spread * .5) * sr);
      for (let i = p0; i < n; i++) { const s = (i - p0) / sr, a = h > .035 ? h : .035; k *= dk; h *= dh; y += ((Math.random() * 2 - 1) - y) * a; y2 += (y - y2) * a; let m = 0; if (tone) for (const o of osc) { const v = o[2] * o[0] - o[1]; o[1] = o[0]; o[0] = v; m += v; } d[i] = (y2 / Math.sqrt(a) + m * tone * .035) * k * Math.min(1, s * 30); }
      for (let i = 0; i < taps; i++) { const at = Math.floor((pre + spread * (kind === 'tunnel' ? i / taps : Math.random())) * sr), g = (1.7 / (1 + i * .35)) * (Math.random() < .5 ? -1 : 1); for (let j = 0; j < 24 && at + j < n; j++) d[at + j] += g * Math.exp(-j / 5) * (ch ? rnd(.4, 1) : 1); }
    }
    this.irs.set(id, b); return b;
  }
  // 울림 장치는 공간마다 하나씩 미리 만들어 둔다. 들어갈 때 만들면 화면이 멈춘다. 쓰지 않는 것은 소리를 끊어 두어 계산하지 않는다
  verb(kind) { if (!this.ctx) return null; let v = this.verbs.get(kind); if (!v) this.verbs.set(kind, v = this.makeVerb(kind)); return v; }
  // 지금 있는 공간의 울림으로 부드럽게 바꾼다. enclosed 0 = 완전한 바깥, 1 = 완전한 실내
  room(kind, enclosed) {
    if (!this.ctx) return; if (kind !== 'outdoor' && this.live?.kind !== kind) { const old = this.live, v = this.live = this.verb(kind); if (!v.on) { v.on = 1; this.send.connect(v.input); } if (old) { this.to(old.input.gain, 0, 1); setTimeout(() => { if (this.live !== old && old.on) { old.on = 0; this.send.disconnect(old.input); } }, 4000); } }
    this.enclosed = enclosed; if (this.live) this.to(this.live.input.gain, enclosed, 1); this.to(this.outdoor.input.gain, 1 - enclosed * .85, 1);
  }

  // 천둥처럼 큰 소리 앞뒤로 나머지 소리를 눌렀다가 서서히 되돌린다
  duck(level, tone, hold, back) {
    if (!this.ctx) return; const t = this.t, g = this.world.gain, n = this.steps.gain, f = this.haze.frequency; for (const p of [g, n, f]) { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); } }
    for (const p of [g, n]) { p.setTargetAtTime(level, t, .05); p.setTargetAtTime(1, t + hold, back / 3); } f.setTargetAtTime(tone, t, .06); f.setTargetAtTime(15500, t + hold, back / 2.4);
  }

  // 완전한 정적: 비와 잔향까지 모두 끊는다. 놀라는 소리(scare)의 길만 남는다. sec초 뒤 앞길은 바로, 주변은 back초에 걸쳐 돌아온다
  still(sec, back = 3) {
    if (!this.ctx) return; const t = this.t; for (const [n, s] of [[this.calmOut, back], [this.calmFront, .15]]) { const p = n.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + .07); p.setValueAtTime(0, t + sec); p.linearRampToValueAtTime(1, t + sec + s); }
  }

  // 위치가 있는 소리 통로 하나. 만든 뒤 out에 음원을 연결한다
  // ref = 이 거리까지는 원래 크기, roll = 멀어질 때 줄어드는 빠르기, wide = 방향만 있는 넓은 소리(빗소리 등)
  spot({ bus = 'eerie', x = 0, y = 0, z = 0, gain = 1, ref = 4, roll = 1, send = .35, wide = false, solid = true, tone = 15500, foe = false }) {
    const c = this.ctx, v = { x, y, z, gain, send, solid, tone, foe, block: 0, input: c.createBiquadFilter(), level: c.createGain(), pan: c.createPanner(), wet: c.createGain(), ref, roll, dead: false };
    v.input.type = 'lowpass'; v.input.Q.value = .4; v.input.frequency.value = tone; v.level.gain.value = gain; v.wet.gain.value = 0;
    Object.assign(v.pan, { panningModel: wide ? 'equalpower' : 'HRTF', distanceModel: 'inverse', refDistance: ref, rolloffFactor: roll, maxDistance: 10000 });
    v.input.connect(v.level).connect(v.pan).connect(this.bus[bus]); v.level.connect(v.wet).connect(this.send); this.place(v, x, y, z, true); this.hear(v, true); this.voices.add(v); return v;
  }
  place(v, x, y, z, now = false) { v.x = x; v.y = y; v.z = z; const p = v.pan; if (p.positionX) { if (now) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else { this.to(p.positionX, x, .12); this.to(p.positionY, y, .12); this.to(p.positionZ, z, .12); } } else p.setPosition(x, y, z); }
  set(v, gain, s = .5) { v.gain = gain; this.to(v.level.gain, gain * (1 - v.block * .62), s); }
  free(v) { if (v.dead) return; v.dead = true; this.voices.delete(v); for (const n of [v.input, v.level, v.pan, v.wet]) n.disconnect(); }
  // 거리(공기가 고음을 먹음)와 벽 차단을 소리에 반영
  hear(v, now = false) {
    const e = this.ears, d = Math.hypot(v.x - e.x, v.y - e.y, v.z - e.z); v.dist = d; v.block = v.solid && this.space ? this.space.block(e, v, true) : 0;
    const air = 15000 * Math.exp(-d / 85) + 500, wall = air * Math.pow(420 / Math.max(420, air), v.block), back = v.foe && d > .5 ? clamp((Math.sin(e.yaw) * (v.x - e.x) + Math.cos(e.yaw) * (v.z - e.z)) / d) : 0, f = Math.min(v.tone, wall) * (1 - back * .5), g = v.gain * (1 - v.block * .62), w = v.send * v.ref / (v.ref + Math.max(0, d - v.ref) * v.roll * .55);
    if (now) { v.input.frequency.value = f; v.level.gain.value = g; v.wet.gain.value = w; } else { this.to(v.input.frequency, f, .45); this.to(v.level.gain, g, .45); this.to(v.wet.gain, w, .45); }
  }

  // 한 번 나는 소리. cut을 주지 않으면 직전과 다른 조각을 고른다. 끝난 뒤 통로는 스스로 정리된다
  shot(name, o = {}) {
    const b = this.buffers.get(name), cuts = this.index[name]?.cuts; if (!this.ready || !b || !cuts) return null; if (!o.vital && this.voices.size > (this.phone ? 34 : 60) + (o.foe ? 10 : 0)) return null; // 자리가 모자라면 배경의 소리부터 거른다
    let i = o.cut; if (i === undefined) { const pool = o.from ?? cuts.map((_, k) => k); do i = pool[Math.floor(Math.random() * pool.length)]; while (pool.length > 1 && i === this.last?.[name]); (this.last ??= {})[name] = i; }
    const [at, len] = cuts[i % cuts.length], c = this.ctx, rate = o.rate ?? 1, own = !o.on, v = o.on ?? this.spot(o), src = c.createBufferSource(), env = c.createGain(), t0 = this.t + Math.max(.01, o.delay ?? 0), off = clamp(o.offset ?? 0, 0, len * .9), full = Math.min(o.length ?? 99, (len - off) / rate), fi = o.fadeIn ?? .004, fo = Math.min(o.fadeOut ?? .06, full * .5), lv = own ? 1 : o.level ?? 1;
    src.buffer = b; src.playbackRate.value = rate; if (o.wow) for (let k = 0; k <= full; k += .12) src.playbackRate.linearRampToValueAtTime(rate * (1 + o.wow * Math.sin(k * 5.1 + t0) * .6 + o.wow * Math.sin(k * 1.3)), t0 + k + .001);
    env.gain.setValueAtTime(0, t0); env.gain.linearRampToValueAtTime(lv, t0 + fi); env.gain.setValueAtTime(lv, Math.max(t0 + fi, t0 + full - fo)); env.gain.linearRampToValueAtTime(0, t0 + full);
    src.connect(env).connect(v.input); src.start(t0, at + off, full * rate + .3); src.stop(t0 + full + .02);
    src.onended = () => { env.disconnect(); if (own) setTimeout(() => this.free(v), 200); }; return { v, src, end: t0 + full, length: full };
  }

  // 매 프레임: 귀의 위치와 방향, 0.15초마다: 거리와 벽 차단
  update(dt, ears) {
    Object.assign(this.ears, ears); if (!this.ctx) return; const L = this.ctx.listener, { x, y, z, yaw, pitch = 0 } = ears, cp = Math.cos(pitch), f = [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], u = [Math.sin(yaw) * Math.sin(pitch), cp, Math.cos(yaw) * Math.sin(pitch)];
    if (L.positionX) { L.positionX.value = x; L.positionY.value = y; L.positionZ.value = z; L.forwardX.value = f[0]; L.forwardY.value = f[1]; L.forwardZ.value = f[2]; L.upX.value = u[0]; L.upY.value = u[1]; L.upZ.value = u[2]; } else { L.setPosition(x, y, z); L.setOrientation(...f, ...u); }
    for (const l of this.loops) l.update(); if ((this.lookIn -= dt) <= 0) { this.lookIn = .15; for (const v of this.voices) this.hear(v); }
  }
}

// 이어지는 소리. 같은 구간이 되풀이되지 않도록 녹음의 아무 곳에서나 시작하는 조각을 겹쳐 가며 잇는다.
// 음량이 0이면 잠들어 처리 부담이 없다
export class Loop {
  constructor(engine, name, o = {}) { Object.assign(this, { e: engine, name, seg: [7, 15], fade: 2.4, rate: 1, vary: .04, gain: 0 }, o); this.next = 0; this.playing = new Set(); this.spotOptions = { ...o, gain: 0 }; engine.loops.add(this); }
  at(x, y, z) { Object.assign(this.spotOptions, { x, y, z }); if (this.v) this.e.place(this.v, x, y, z); return this; }
  set(gain, s = .8) { this.gain = gain; if (this.v) this.e.set(this.v, gain, s); }
  speed(rate, s = .5) { this.rate = rate; if (this.e.ctx) for (const p of this.playing) this.e.to(p.src.playbackRate, rate * p.k, s); }
  update() {
    const e = this.e, b = e.buffers.get(this.name); if (!e.ready || !b) return; const t = e.t;
    if (this.gain > .002) { if (!this.v) { this.v = e.spot(this.spotOptions); e.set(this.v, this.gain, .8); this.next = 0; } }
    else { if (this.v && !this.playing.size) { e.free(this.v); this.v = null; } return; }
    const B = this.beat; if (t < this.next - (B ? .6 : 3)) return; const late = this.next && t > this.next, t0 = B && !this.next ? Math.ceil((t + .02) / B) * B : Math.max(t + .02, this.next || 0), len0 = B || this.whole ? 0 : rnd(...this.seg), x = B ? B * 2 : this.whole ? .03 : late ? .3 : Math.min(this.fade, len0 * .35), len = B ? Math.round(rnd(...this.seg) / B / 8) * 8 * B + x : this.whole ? 900 : len0, src = e.ctx.createBufferSource(), env = e.ctx.createGain(), k = 1 + rnd(-this.vary, this.vary), p = { src, k };
    src.buffer = b; src.loop = true; src.playbackRate.value = this.rate * k; const up = Float32Array.from({ length: 24 }, (_, i) => Math.sin(i / 23 * Math.PI / 2)), dn = up.slice().reverse();
    env.gain.setValueCurveAtTime(up, t0, x); env.gain.setValueCurveAtTime(dn, t0 + len - x, x); src.connect(env).connect(this.v.input); src.start(t0, B ? Math.floor(Math.random() * b.duration / B / 8) * 8 * B : this.whole ? 0 : Math.random() * b.duration); src.stop(t0 + len + .05); this.playing.add(p); src.onended = () => { env.disconnect(); this.playing.delete(p); }; this.next = t0 + len - x;
  }
}
