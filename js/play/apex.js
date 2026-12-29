// 최종 폭주: 4차 변이한 몬스터만의 걸음, 감각, 공격, 점프스케어. 빨라지기만 하지 않는다. 저마다 새 버릇이 생기고, 그 버릇이 곧 빈틈이다
//   래빗   폭발하듯 달리다 뚝 멎기를 되풀이한다. 멎은 동안 귀가 더 밝다 → 멎었을 때는 함께 멈춘다
//   스타   한 걸음씩 미끄러진다. 켜진 손전등을 멀리서 세어 찾아온다 → 불을 끄면 놓친다
//   뭉치   몇 걸음마다 땅을 내리쳐 걸음을 흐트러뜨린다. 달리는 진동을 느낀다 → 걸으면 모르고, 돌진하다 벽을 받으면 오래 멈춘다
//   빙글이 태엽 노래가 나는 동안만 달린다. 노래가 멎으면 멈춰서 듣는다 → 노래가 멎은 동안 움직이지 않는다
//   목화   발소리가 거의 없다. 눈이 먼저 보인다. 오래 숨죽인 숨소리를 듣는다 → 얼굴에 불을 비추면 굳는다
//   여럿이 보고 있어도 끊어지듯 다가온다. 눈을 떼면 어느 쪽인지 안다 → 보고 있으면 느리다. 거리를 두고 돌아선다
import { clear } from './sight.js';
import { clamp, ease, mix } from '../monsters/rig.js';

const { sin, cos, atan2, hypot, abs, min, max, floor, PI } = Math, rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[floor(Math.random() * a.length)];
export const APEX = { burst: 1.16, light: 55, quake: 45, freeze: 2.6 }; // 래빗의 순간 속도(배), 별이 불빛을 보는 거리, 곰이 달리는 진동을 느끼는 거리, 목화가 빛에 굳는 시간
const of = m => m.ap ??= {}, moving = g => hypot(g.player.vx, g.player.vz), busy = m => m.mode === 'chase' || m.mode === 'search' || m.mode === 'probe' || m.mode === 'tail';
const told = (m, id, text) => { const L = m.g.state.done, k = 'apex_' + id; if (L[k] || !m.g.story) return; L[k] = 1; m.g.after(1, () => m.g.say(text, 5)); };

// ── 걸음 ── travel의 빠르기에 곱한다. 0이면 이번 순간은 멈춘다
const PACE = {
  rabbit(m, dt, A) { if (!busy(m) || m.rage) return 1; // 감전된 뒤의 덮치기는 hunters.js의 Rabbit.surge
    if ((A.t = (A.t ?? 1) - dt) <= 0) { A.stop = !A.stop; A.t = A.stop ? rnd(.32, .8) : rnd(.7, 1.6); if (A.stop) { m.v = 0; m.cock = rnd(-1, 1); told(m, 'rabbit', '달리다가 갑자기 멈춘다. 멈춘 동안에는 귀를 세우고 있다.'); } if (m.d < 26) m.sing('rabbit_cloth', { gain: 1, rate: A.stop ? .7 : 1.9, ref: 6 }); } return A.stop ? 0 : APEX.burst; },
  star(m, dt, A) { if (m.rage) { if ((A.r = (A.r ?? 0) - dt) <= 0) { A.fast = !A.fast; A.r = A.fast ? rnd(.35, .95) : rnd(.08, .26); if (!A.fast) m.cock = rnd(-1, 1); } return A.fast ? 1.22 : .32; } A.t = ((A.t ?? 0) + dt) % 1.25; if (A.t < dt && m.d < 24) m.sing('star_turn', { gain: .5, rate: .8, length: .5, ref: 4 }); return A.t < .5 ? .12 : 1.45; },
  bear(m, dt, A) { if (!busy(m)) return 1; if (m.rage) { if (m.mode === 'chase') return 1; if ((A.r = (A.r ?? 1) - dt) <= 0) { A.fast = !A.fast; A.r = A.fast ? rnd(.7, 1.6) : rnd(.35, .9); if (!A.fast) { m.v = 0; m.cock = rnd(-1, 1); m.sing('press_step', { cut: pick([5, 6, 7]), gain: .6, rate: rnd(.8, 1.05), ref: 7, raw: true }, 'chest'); if (Math.random() < .35) pound(m, 11); } } return A.fast ? 1.25 : 0; } // 압착기에서 나온 뒤: 끌고 멎기를 되풀이하고, 가끔 땅을 내리쳐 숨은 사람을 놀라게 한다
    if ((A.t = (A.t ?? 2) - dt) <= 0) { A.t = rnd(1.7, 2.8); A.hit = .34; const g = m.g, k = max(0, 1 - m.d / 26); m.sing('slam', { gain: 1.3, rate: .42, ref: 14, solid: false }); g.quake = max(g.quake ?? 0, 1.2 * k); if (m.d < 30) g.rides?.dust(m.body.x, m.body.y, m.body.z, .7); if (m.d < 6.5) g.slow = max(g.slow ?? 0, .55); told(m, 'bear', '땅이 울린다. 뛰는 발소리를 바닥으로 느끼는 것 같다.'); } if ((A.hit = (A.hit ?? 0) - dt) > 0) return .15; return 1.1; },
  clown(m, dt, A) { if (!busy(m)) return 1; if (m.rage) { if (m.mode === 'chase') return 1; if ((A.r = (A.r ?? 1.5) - dt) <= 0) { A.fast = !A.fast; A.r = A.fast ? rnd(1.4, 2.8) : rnd(.8, 1.6); if (!A.fast) { m.v = 0; m.cock = pick([-1, 1]); m.sing('rage_clown', { cut: 5, gain: .5, rate: rnd(.85, 1.05), ref: 7, raw: true }); told(m, 'clown', '역마다 서는 열차처럼 달리다 멎는다. 멎은 동안에는 소리에 귀를 기울인다.'); } } return A.fast ? 1.2 : 0; } // 유령열차가 지나간 뒤: 역마다 서듯 달리다 멎으며 찾는다
    if ((A.t = (A.t ?? 0) - dt) <= 0) { A.off = !A.off; if (A.off) { A.t = rnd(.6, 1.7); m.v = 0; m.cock = pick([-1, 1]); if (A.tune) m.g.sound.engine.set(A.tune.v, 0, .05); m.sing('clown_crack', { gain: .8, rate: rnd(.7, 1), ref: 5 }); told(m, 'clown', '노래가 나는 동안에만 달린다. 노래가 멎으면 가만히 듣는다.'); } else { A.t = rnd(1.1, 3.6); A.tune = m.sing('clown_tune', { cut: floor(rnd(0, 4)), gain: 1, rate: rnd(.5, 1.25), wow: .09, ref: 7, solid: false, length: A.t }); A.turn = Math.random() < .3 && m.d > 6 ? rnd(.35, .7) : 0; } } if (A.off) return 0; if (A.turn > 0) { A.turn -= dt; m.veer = m.veer || pick([-1.5, 1.5]); m.veerFor = .1; } return 1.18; },
  sheep(m, dt, A) { if (m.rage) return 1; A.cool = (A.cool ?? 0) - dt; const lit = (m.actor?.s.light ?? 0) > .45 && m.seen && m.d < 18; if (lit && A.cool <= 0) { if ((A.held = (A.held ?? 0) + dt) < APEX.freeze) { m.v = 0; m.cock = .8; told(m, 'sheep', '눈에 빛이 닿으면 굳는다. 오래가지는 않는다.'); return 0; } A.held = 0; A.cool = rnd(5, 8); m.sing('sheep_bleat', { cut: 0, gain: .9, rate: .6, ref: 7 }); } else if (!lit) A.held = max(0, (A.held ?? 0) - dt); return m.mode === 'chase' ? 1 : 1.35; },
  doll(m, dt, A) { if (!m.rage) return 1.1; if (m.mode === 'chase') return 1; if ((A.r = (A.r ?? 1) - dt) <= 0) { A.k = pick([0, 0, .6, 1.2, 2.1]); A.r = A.k > 2 ? rnd(.25, .7) : A.k ? rnd(.5, 1.8) : rnd(.3, 2.2); m.cock = rnd(-1, 1); if (!A.k) { m.v = 0; if (m.d < 30) m.sing('claw_step', { cut: pick([5, 6, 7]), gain: .5, rate: rnd(.85, 1.1), ref: 6, raw: true }, 'chest'); } } return A.k; }, // 집게에서 다시 붙은 뒤: 멎는 때도 빠르기도 종잡을 수 없다
};
export const pace = (m, dt) => PACE[m.id](m, dt, of(m));
// 여럿이: 쳐다보는 동안에도 한 번씩 끊어지듯 다가온다. true면 이번 순간은 움직인다
export function creepUp(m, dt) { const A = of(m); if ((A.t = (A.t ?? 1) - dt) <= 0) { A.t = rnd(.9, 2.3); A.go = .24; m.sing('doll_clack', { gain: .6, rate: rnd(.5, .8), ref: 4 }, 'headB'); m.actor?.spec.change?.(m.actor, m.d < 4.5); told(m, 'doll', '이제는 보고 있어도 다가온다. 다만 눈을 떼면 훨씬 빠르다.'); } return (A.go = (A.go ?? 0) - dt) > 0; }
export const drive = (m, dt, d, v) => m.id === 'bear' && m.stunned > m.g.time ? 0 : v;

// ── 감각 ── 새로 알아차리는 방법. 자리가 아니라 '난 곳'만 알게 된다 (brain.js의 notice)
export const ear = m => m.id === 'rabbit' && of(m).stop ? 1.6 : m.id === 'clown' && of(m).off ? 1.9 : 1;
const SENSE = {
  star(m, d, p) { const g = m.g, h = m.body.y + 2; return g.torchOn && !g.hidden && d > 9 && d < APEX.light && clear(g.world, { x: m.body.x, y: h, z: m.body.z }, g.eye, { skip: c => c.id === 'play' }) && (told(m, 'star', '불빛을 센다. 손전등을 켜고 있으면 멀리서도 찾아온다.'), .45); },
  bear: (m, d) => moving(m.g) > 5 && d < APEX.quake && .45,
  sheep(m, d) { if (m.rage) return false; const A = of(m); A.quiet = moving(m.g) < .3 ? (A.quiet ?? 0) + 1.6 : 0; return A.quiet > 6 && d < 13 && .3; },
  doll: (m, d) => !m.seen && m.away > 3 && d < 38 && .32,
};
export function sense(m, dt, d, p) { const f = SENSE[m.id]; if (!f || m.sees || m.tracking || (m.senseIn = (m.senseIn ?? 0) - dt) > 0) return; m.senseIn = 1.6; const k = f(m, d, p); if (k && !m.fresh) m.fresh = { x: p.x, y: p.y, z: p.z, loud: k, d, kind: 'sense' }; }

// ── 발소리 ── 몸이 달라져서 디딜 때 다른 소리가 섞인다
const STEP = { rabbit: ['clown_crack', .28, .5], star: ['star_click', .35, .6], bear: ['clang', .3, .4], clown: ['ratchet', .3, 1.5], sheep: null, doll: ['doll_clack', .25, .7] };
// 두 앞발로 바닥을 내리친다. 가까운 물건이 덜컹거리고 불이 흔들린다
export function pound(m, r = 13) { const g = m.g, b = m.body, k = max(0, 1 - m.d / r); m.lash = 1; m.sing('slam', { gain: 1.1, rate: .42, ref: 14, solid: false }); m.sing('rage_bear', { cut: 6, gain: .6, rate: .8, ref: 12, raw: true }); g.quake = max(g.quake ?? 0, 1.1 * k); g.rides?.dust(b.x + sin(m.yaw) * 1.3, b.y, b.z + cos(m.yaw) * 1.3, .8); if (m.d < 24) g.flick = max(g.flick ?? 0, .3); if (k > .15) g.shot('rattle', { x: g.eye.x + rnd(-3, 3), y: g.eye.y + .4, z: g.eye.z + rnd(-3, 3), gain: .3 * k + .1, ref: 2, bus: 'machine' }); }
export function tread(m) { if (m.rage && m.id === 'sheep') { if (m.d < 50) { m.softly = .55; if (Math.random() < .25) m.sing('neck_crack', { cut: floor(rnd(0, 5)), gain: .35, rate: rnd(.75, .95), ref: 6, raw: true }, 'neck3'); } return; } if (m.rage && m.id === 'doll') { if (m.d < 50) { m.softly = .35; if (!m.actor?.wreck.tal) m.sing('claw_step', { cut: floor(rnd(0, 5)), gain: .7, rate: rnd(.9, 1.1), ref: 8, raw: true }, 'hips'); } return; } if (m.rage && m.id === 'clown') { if (m.d < 50) { m.softly = .4; m.sing('rail_step', { cut: floor(rnd(0, 5)), gain: .85, rate: rnd(.9, 1.08), ref: 9, raw: true }, 'hips'); if (Math.random() < .3) m.sing('rail_step', { cut: pick([5, 6, 7]), gain: .5, rate: rnd(.88, 1.1), ref: 6, raw: true }, 'hips'); } return; } if (m.rage && m.id === 'bear') { if (m.d < 50) { m.softly = .45; m.sing('press_step', { cut: floor(rnd(0, 5)), gain: .85, rate: rnd(.88, 1.06), ref: 9, raw: true }, 'hips'); if (Math.random() < .24) m.sing('press_step', { cut: pick([5, 6, 7]), gain: .5, rate: rnd(.85, 1.1), ref: 6, raw: true }, 'chest'); } return; }  if (m.rage && m.id === 'rabbit') { if (m.d < 45) { m.softly = .4; m.sing('volt_step', { cut: floor(rnd(0, 5)), gain: 1, rate: rnd(.9, 1.12), ref: 8, raw: true }, 'hips'); if (Math.random() < .22) m.sing('volt_step', { cut: pick([5, 6, 7]), gain: .55, rate: rnd(.85, 1.2), ref: 6, raw: true }, 'chest'); } return; } if (m.rage && m.d < 45) { m.softly = .5; m.sing('rage_step', { cut: floor(rnd(0, 5)), gain: 1, rate: rnd(.9, 1.12), ref: 8, raw: true }, 'hips'); if (Math.random() < .16) m.sing('rage_step', { cut: pick([5, 6]), gain: .6, rate: rnd(.9, 1.2), ref: 6, raw: true }, 'hips'); return; } const S = STEP[m.id]; m.softly = m.id === 'sheep' && !m.seen ? .22 : m.id === 'doll' ? .3 : 1; if (S && m.d < 26 && (m.beat4 = !m.beat4)) m.sing(S[0], { gain: S[1], rate: S[2] * rnd(.85, 1.15), ref: 4, length: .5 }, 'hips'); }

// ── 공격 ── brain.js의 special이 고른다
const SKILL = {
  // 옆으로 크게 뛰었다가 곧바로 덮친다
  rabbit: (m, d) => d > 6 && d < 15 && m.tight < .5 && (() => { const L = m.leap(), s = pick([-1, 1]); let v = null; return { run(u, dt, d) { if (!v) { if (u.t < .28) { m.charge = 1; m.v = 0; return true; } if (!u.side) { u.side = 1; const a = m.yaw + s * 1.25; m.air = { vx: sin(a) * 7.5, vz: cos(a) * 7.5, vy: 3.4, soft: 1 }; m.body.y += .05; m.sing('rabbit_cloth', { gain: 1.2, rate: 1.4, ref: 8 }); return true; } if (m.air) { m.fly(dt); return true; } v = { t: 0 }; m.charge = 0; } v.t += dt; return L.run(v, dt, d); } }; })(),
  // 손전등을 죽이고, 어두운 동안 낮게 미끄러져 온다
  star: (m, d) => d > 8 && d < 26 && { run(u, dt) { const g = m.g; if (!u.on) { u.on = 1; g.flick = 1.5; m.sing('star_noise', { cut: 2, gain: 1.2, rate: .6, ref: 10, solid: false }); m.k = { ...m.k, run: m.k.run * 1.12 }; } m.stoop = 1.1; if (u.t > 1.9) { m.stoop = 0; g.mut.tune(m); return false; } return 'go'; } },
  // 세 번 잇달아 내리치며 다가온다. 내리친 사이사이가 달아날 틈이다
  bear: (m, d) => d > 3 && d < 15 && !(m.dash > 0) && !(m.coil > 0) && { run(u, dt, d) { u.n ??= 0; m.act = 'spot'; const w = u.t - u.n * .95; if (w < .6) { m.v = 0; return true; } if (u.hit !== u.n) { u.hit = u.n; const g = m.g, k = max(0, 1 - d / 15); g.quake = max(g.quake ?? 0, 1.5 * k); m.sing('slam', { gain: 1.5, rate: .4 + u.n * .05, ref: 14, solid: false }); g.rides?.dust(m.body.x + sin(m.yaw) * 1.4, m.body.y, m.body.z + cos(m.yaw) * 1.4, 1); if (k > .2) g.slow = max(g.slow ?? 0, .5 + k * .6); m.v = 4.5; } m.go(m.g.player.body.x, m.g.player.body.z, 4.5, dt); if (w > .95) u.n++; return u.n < 3; } },
  // 달려오다 갑자기 다른 쪽으로 빠져나가고, 노래 없이 되돌아온다
  clown: (m, d) => d > 6 && d < 22 && { run(u, dt) { if (!u.on) { u.on = 1; const q = m.mem && m.flank(m.mem, m.body); if (!q) return false; u.q = q; m.halt(); m.sing('clown_laugh', { cut: 1, gain: 1, rate: 1.4, ref: 8, solid: false, length: 1.2 }); } m.act = 'chase'; if (u.t < 2.6 && !m.travel(u.q, m.k.run * 1.15, dt)) return true; const A = of(m); A.off = false; A.t = 2; return false; } },
  // 불이 깜빡이는 사이 눈만 남기고 멈췄다가, 소리 없이 한꺼번에 거리를 좁힌다
  sheep: (m, d) => d > 5 && d < 18 && { run(u, dt) { if (!u.on) { u.on = 1; m.g.flick = max(m.g.flick ?? 0, .9); m.sing('sheep_breath', { cut: 0, gain: 1.1, rate: .7, ref: 6 }); } if (u.t < 1) { m.v = 0; m.peer = 1; return true; } m.peer = 0; m.surge = 1; return u.t < 2.7 ? 'go' : false; } },
  // 부품 소리를 사방에 흩어 놓고, 그 사이로 달려든다
  doll: (m, d) => d > 4 && d < 20 && { run(u, dt) { const g = m.g; if (!u.on) { u.on = 1; for (let i = 0; i < 4; i++) { const a = rnd(0, PI * 2), r = rnd(4, 8); g.shot('doll_clack', { x: g.eye.x + sin(a) * r, y: g.eye.y - .4, z: g.eye.z + cos(a) * r, cut: i, gain: .9, rate: rnd(.6, 1.1), ref: 4, delay: i * .28, solid: false, foe: true, bus: 'foe' }); } } if (u.t < .9) return true; m.rush = max(m.rush ?? 0, 2.2); m.mute = false; return u.t < 2.6 ? 'go' : false; } },
};
export const skill = (m, d) => SKILL[m.id](m, d) || null;

// ── 제 놀이기구 ── 이제는 장치가 아니라 그것을 켠 사람을 먼저 찾아온다. 조작반에 아무도 없으면 그제야 장치로 간다
export function claim(m, ride) {
  const g = m.g; if ((m.claimed ?? 0) > g.time || !ride.post) return false; m.claimed = g.time + 50; const p = ride.post; m.enter('probe', { goal: { x: p.x, y: p.y, z: p.z, loud: 1 }, there: 0 }); m.hunch = ride; m.eyes.sus = 1.6; m.life = min(m.life, m.limit - 60); m.sing('alarm_' + m.id, { cut: 1, gain: .7, rate: .6, ref: 16, solid: false, raw: true }); told(m, 'claim', '장치가 아니라 조작반으로 온다. 켜 놓고 자리를 비워야 한다.'); return true;
}

// ── 점프스케어 ── 원래 장면 위에 변이한 몸짓을 덧씌운다. 길이와 붙잡는 때는 같다
const on = (u, at, w = .08) => ease(clamp((u - at) / w)), n = (t, r, s) => sin(floor(t * r) * 12.99 + s * 78.2);
const MORE = {
  // 고개가 미친 듯이 돌다가 뚝 멎고, 그때 웃음이 더 찢어진다
  rabbit: { beats: [[.42, .5], [.95, .7]], act(a, g, u, S, M) { const q = u > .18 && u < .42 ? (u - .18) * 52 : 0; g.long('neck', 1.5); g.rot('head', 0, 0, q + .5 * on(u, .95) * (S.kill ? 1 : 0)); for (const [e, s] of [['L', -1], ['R', 1]]) { g.long('earB' + e, 1.7); g.rot('earA' + e, 0, 0, s * .6 * on(u, .42)); } M.grin(.13 + .1 * on(u, .42)).warp(3, [0, 2.08, .24], [.4, .16, .3], [.4 * on(u, .42), -.3 * on(u, .42), 0]); } },
  // 금에서 빛이 쏟아지고 가면이 두 겹으로 어긋난다
  star: { beats: [[.18, .3], [.75, .5]], act(a, g, u, S, M) { const w = a.wreck; w.glow = u < 0 ? .4 : 1.4 + 1.6 * abs(n(a.t, 11, 1)) * (1 - on(u, 1.6, .4)); g.rot('neckC', 0, 0, .8 * n(a.t, 5, 2) * on(u, 0)); g.rot('head', 0, .3 * n(a.t, 7, 3) * on(u, .1), 0); M.warp(3, [.1, 2.2, .12], [.1, .5, .4], [.5 * on(u, .75), 0, 0], [.05 * on(u, .75), -.05 * on(u, .75), 0]); }, end(a) { a.wreck.glow = 0; } },
  // 얼굴이 몸을 뚫고 자란다. 두 번 더 들이받는다
  bear: { gap: .34, depth: .3, beats: [[.7, .9], [1.05, .9]], act(a, g, u, S, M) { const r = on(u, .7, .12) - .4 * on(u, 1.4, .5), h = max(0, sin(clamp((u - .7) / .3) * PI)) + max(0, sin(clamp((u - 1.05) / .3) * PI)); g.move('face', 0, 0, .12 * h); g.rot('chest', .3 * h); g.rot('face', 0, 0, .5 * n(a.t, 9, 4) * r); M.warp(3, [-.03, 1.6, 1.05], [.3, .3, .35], [.6 * r, .7 * r, .3 * r]); } },
  // 눈과 입이 제자리를 벗어나 미끄러진다
  clown: { beats: [[.34, .35], [.78, .4], [1.3, .6]], act(a, g, u, S, M) { if ((a.wreck.sprout ?? 0) > .6) return; /* 새 몸은 clown.js의 grip이 다 한다 */ const k = on(u, .1, .2), y = n(a.t, 6, 5); g.long('neck', 3); g.rot('neck', .3 * n(a.t, 8, 6), 0, .5 * n(a.t, 5, 7) * k); M.warp(0, [-.078, 1.78, .14], [.065, .065, .14], [.8 * k, .8 * k, 0], [.03 * y, .09 * k, 0]); M.warp(1, [.078, 1.78, .14], [.065, .065, .14], [.4 * k, 1.1 * k, 0], [-.02 * y, -.07 * k, 0]); M.warp(3, [0, 1.72, .14], [.2, .08, .2], [.4 * k, 0, 0], [.07 * y * k, -.02, 0]); } },
  // 눈이 꺼졌다가 바로 앞에서 켜진다. 목이 화면을 한 바퀴 감는다
  sheep: { beats: [[.4, .3], [.95, .6]], act(a, g, u, S, M) { for (let i = 0; i < 7; i++) g.rot('neck' + i, 0, .25 * sin(u * 5 + i), .3 * sin(u * 7 + i * .9) * on(u, .1, .3)); g.rot('head', 0, 0, 1.9 * on(u, .95, .07)); const E = a.body.skin.u.uShine; if (u > 0) E.value = (u % .5 < .09 ? 0 : 1.3) * S.flash; M.jaw(.08 + .06 * on(u, .95)); } },
  // 세 얼굴이 차례로 앞자리를 차지한다
  doll: { beats: [[.36, .4], [.66, .4], [1, .45]], act(a, g, u, S, M) { const i = u < .36 ? 0 : u < .66 ? 1 : u < 1 ? 2 : 0, z = [.0, .14, .1]; g.move('headA', i ? -.2 : 0, i ? .16 : 0, i ? -.16 : .03); g.move('headB', i === 1 ? -.04 : .06, i === 1 ? -.05 : 0, i === 1 ? z[1] : 0); g.move('headC', 0, i === 2 ? .16 : 0, i === 2 ? z[2] : 0); g.rot('headB', 0, 0, i === 1 ? -1.4 : 0); g.rot('headA', 0, 0, 2.6 * (i ? 1 : 0)); } },
};
const cache = {};
export function frenzy(id, P) { return cache[id] ??= { ...P, gap: MORE[id].gap ?? P.gap, depth: MORE[id].depth ?? P.depth, beats: [...P.beats, ...MORE[id].beats].sort((a, b) => a[0] - b[0]), act(a, g, u, S, M) { P.act(a, g, u, S, M); g.fk(); MORE[id].act(a, g, u, S, M); }, cam(c, u, S) { P.cam(c, u, S); c.roll = (c.roll ?? 0) + .16 * sin(u * 9) * on(u, .2, .4); }, ended: MORE[id].end }; }
