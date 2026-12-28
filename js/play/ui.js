// 탐색 화면: 조사 안내, 알림, 자막, 가방, 문서 확대 보기, 엔딩
import { castlePlan, albumPage } from '../world/castleart.js';
import { roomAt } from '../world/castle.js';
import * as THREE from 'three';
import { ITEMS, DOCS, TRUTHS, CLUES } from '../data/story.js';
import { guide } from '../world/gateart.js';
import { ART, mapArt, photo } from './art.js';
import { modelOf } from './objects.js';
import { shape } from './shape.js';
import { comfort } from './comfort.js';

const $ = id => document.getElementById(id), el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const KINDS = { tool: '도구', key: '열쇠', part: '부품', paper: '문서', photo: '사진', tape: '녹음', thing: '유품' };
const ENDINGS = {
  true: { title: '열둘', text: '별님이는 입장권의 찢어진 자리를 오래 맞추어 보았다.\n그리고 처음으로, 열하나 다음 숫자를 말했다.\n\n탈이 바닥에 떨어졌다. 안에는 아무도 없었다. 천장의 별이 하나씩 꺼지는 동안 아이들 발소리가 공장 쪽 통로로 멀어졌다. 뛰지 않고, 둘씩 손을 잡은 걸음으로.\n\n밖에는 스물아홉 해 만에 비가 그쳐 있었다.\n나는 세어 온 기록을 모두 경찰서에 가져갔다. 한소희, 김도윤, 이서준, 박하늘, 정민재, 최유나, 오지훈, 강별, 윤슬기, 임태오, 송다은. 그리고 윤재호.\n\n열두 명 전원 귀가 확인.' },
  plain: { title: '열하나', text: '별이 꺼졌다. 어둠 속에서 큰 손이 내 등을 가만히 밀었다. 공장 쪽 통로, 아주 오래전에도 한 번 지나간 길이었다.\n\n쇠문이 등 뒤에서 닫혔다. 두드려 보았지만 대답 대신 숫자를 세는 소리만 들렸다.\n하나, 둘, 셋… 열하나.\n\nStarlight Land는 예정대로 철거된다고 한다.\n그는 아직도 세고 있을 것이다. 누구를 기다리는지 아무도 말해 주지 않았으니까.' },
};

export class PlayUI {
  constructor(game) {
    this.g = game; this.mode = null; this.last = ''; this.icons = new Map(); this.queue = []; const g = game; $('hud').classList.toggle('story', g.story); $('mapPanel').classList.toggle('story', g.story && g.trial === null); $('bag').hidden = !g.story; $('light').hidden = g.story; $('charge').hidden = true; for (const id of ['say', 'sub', 'goal', 'warn']) $(id).textContent = ''; this.voice(''); $('toasts').replaceChildren(); $('veil').className = ''; if (!g.story) return;
    $('bag').onclick = () => this.bag(); $('bagClose').onclick = $('readClose').onclick = () => this.close(); for (const b of document.querySelectorAll('#bagTabs [data-tab]')) b.onclick = () => this.bag(b.dataset.tab); $('zoomIn').onclick = () => this.zoom(1.35); $('zoomOut').onclick = () => this.zoom(1 / 1.35); $('flip').onclick = () => this.flip();
    const v = $('sheet'), P = new Map(); v.onwheel = e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * .0016)); };
    v.onpointerdown = e => { P.set(e.pointerId, g.stage.point(e)); try { v.setPointerCapture(e.pointerId); } catch {} }; v.onpointerup = v.onpointercancel = e => P.delete(e.pointerId);
    v.onpointermove = e => { const a = P.get(e.pointerId); if (!a) return; const b = g.stage.point(e), o = [...P.entries()].find(([k]) => k !== e.pointerId)?.[1]; if (o) { const d0 = Math.hypot(a[0] - o[0], a[1] - o[1]), d1 = Math.hypot(b[0] - o[0], b[1] - o[1]); if (d0 > 8) this.zoom(d1 / d0); } else { this.px += b[0] - a[0]; this.py += b[1] - a[1]; this.place(); } P.set(e.pointerId, b); };
  }
  get blocking() { return !!this.mode; }
  begin() { this.refresh(true); }

  // ── 조사 안내 ──
  prompt(t) {
    const k = t ? t.kind + (t.key?.id ?? '') + t.name + t.acts.map(a => a[0] + a[1]).join() : ''; if (k === this.last) return; this.last = k; const box = $('act'); box.hidden = !t; $('dot').classList.toggle('on', !!t && t.kind !== 'gate'); if (!t) return; $('actName').textContent = t.name; $('actName').hidden = !t.name;
    $('acts').replaceChildren(...t.acts.map(([key, text], i) => { const b = el('button', i ? 'alt' : 'main'); b.append(el('kbd', '', key), el('span', '', text)); b.dataset.key = key; b.onclick = () => this.g.press(key); return b; }));
  }
  say(text, s) { const e = $('say'); e.textContent = text; e.classList.remove('show'); void e.offsetWidth; e.classList.add('show'); this.sayFor = s ?? Math.max(2.6, 1.4 + text.length * .09); }
  sub(text, s) { $('sub').textContent = text; this.subFor = s ?? 99; }
  // 래빗의 말. 언제 보이고 사라질지는 소리를 재는 rabbitvoice.js가 정한다
  voice(text) { $('voiceText').textContent = text; $('voice').hidden = !text; }
  warn(text) { if (!text) return; const e = $('warn'); e.textContent = text; this.warnFor = 4; }
  toast(icon, head, text, cls = '', s = 5) { const e = el('div', 'toast ' + cls); if (icon) e.append(icon); const d = el('div'); d.append(el('b', '', head)); if (text) d.append(el('span', '', text)); e.append(d); $('toasts').prepend(e); while ($('toasts').children.length > 3) $('toasts').lastChild.remove(); this.queue.push({ e, s }); }
  got(id) { const it = ITEMS[id], c = this.icon(id), n = this.g.count(id); this.toast(c, it.name + (it.many && n > 1 ? ` (${n}개)` : ''), it.use, 'got ' + it.kind); }
  truth(t) { this.toast(null, '사건 기록이 이어졌다', t.ask, 'truth', 7); this.badge(true); }
  badge(v) { $('bag').classList.toggle('new', v); }
  veil(cls) { $('veil').className = cls; }
  flash() { if (comfort.soft) return; const e = el('div'); e.style.cssText = 'position:absolute;inset:0;background:#fff;pointer-events:none'; $('stage').append(e); e.animate([{ opacity: .85 }, { opacity: 0 }], 420).onfinish = () => e.remove(); }
  blink(s) { const e = $('blink'); e.hidden = false; clearTimeout(this.blinkT); this.blinkT = setTimeout(() => { e.hidden = true; }, s * 1000); }
  black(s, hold) { const e = $('black'); e.classList.add('on'); this.blackFor = hold ? s : s; }
  fate(text) { $('fate').textContent = text; }
  charge(v) { const n = Math.ceil(v * 4); if (n === this.cells) return; this.cells = n; const e = $('charge'); e.style.setProperty('--n', n); e.classList.toggle('low', n <= 1); e.setAttribute('aria-label', `배터리 ${n}/4`); }
  update(dt) {
    for (const [k, id] of [['sayFor', 'say'], ['subFor', 'sub'], ['warnFor', 'warn']]) if (this[k] > 0 && (this[k] -= dt) <= 0) { if (id === 'say') $('say').classList.remove('show'); else $(id).textContent = ''; }
    if (this.goalFor > 0 && (this.goalFor -= dt) <= 0) $('goal').classList.remove('show'); if (this.blackFor > 0 && (this.blackFor -= dt) <= 0) $('black').classList.remove('on'); if (!this.mode) for (const q of [...this.queue]) if ((q.s -= dt) <= 0) { this.queue.splice(this.queue.indexOf(q), 1); q.e.remove(); }
  }
  refresh(first) {
    const g = this.g; if (!g.story) return; const goal = g.goal?.text ?? ''; if (goal !== this.goalText || first) { this.goalText = goal; $('goal').textContent = goal; $('mapGoal').textContent = goal; if (goal && !g.over) { $('goal').classList.add('show'); this.goalFor = 9; } } const has = g.has('torch'); $('torch').hidden = !has; $('charge').hidden = !has; $('torch').setAttribute('aria-pressed', g.torchOn); g.map.cache = null; if (this.mode === 'bag') this.bag(this.tab);
  }

  // ── 가방 ──
  show(mode) { this.mode = mode; this.g.pause?.(!!mode); $('bagPanel').hidden = mode !== 'bag'; $('reader').hidden = mode !== 'read'; $('endPanel').hidden = mode !== 'end'; $('hud').hidden = !!mode; }
  close() { if (this.mode === 'end') return; if (this.mode === 'read' && this.back) { this.back = false; $('readClose').blur(); return this.bag(this.tab); } this.g.shot('paper', { ...this.g.ear(), gain: .25, bus: 'machine' }); this.show(null); }
  toggleBag() { this.mode === 'bag' ? this.close() : this.mode || this.g.frozen || this.bag(); }
  bag(tab = this.tab ?? 'items') {
    const g = this.g, s = g.state; if (this.mode !== 'bag') this.show('bag'); this.tab = tab; this.badge(false); for (const b of document.querySelectorAll('#bagTabs button')) b.setAttribute('aria-pressed', b.dataset.tab === tab); const L = $('bagList'), info = $('bagInfo'); L.className = tab; info.hidden = tab === 'case'; info.replaceChildren();
    if (tab === 'items') { const ids = s.got.filter(id => g.count(id) > 0); if (!ids.includes(this.sel)) this.sel = ids[ids.length - 1]; L.replaceChildren(...ids.map(id => { const b = el('button', 'slot'); b.append(this.icon(id), el('span', '', ITEMS[id].name)); if (ITEMS[id].many) b.append(el('i', '', '×' + g.count(id))); b.setAttribute('aria-pressed', id === this.sel); b.onclick = () => { this.sel = id; this.bag('items'); }; return b; })); const it = ITEMS[this.sel]; if (it) { info.append(this.icon(this.sel, 'big'), el('small', '', KINDS[it.kind]), el('h3', '', it.name), el('p', '', it.desc), el('p', 'use', it.use)); if (it.doc) { const b = el('button', '', it.kind === 'tape' ? '다시 듣기' : it.kind === 'photo' ? '크게 보기' : '자세히 보기'); b.onclick = () => this.replay(it.doc); info.append(b); } for (const [text, fn, off] of g.gadgets?.actions(this.sel) ?? []) { const b = el('button', '', text); b.disabled = !!off; b.onclick = fn; info.append(b); } } }
    if (tab === 'docs') { const ids = s.docs.filter(d => DOCS[d]); L.replaceChildren(...(ids.length ? ids.map(d => { const b = el('button', 'row', DOCS[d].title); b.append(el('small', '', { tape: '녹음', photo: '사진', flyer: '전단', map: '지도', screen: '화면' }[DOCS[d].look] ?? '문서')); b.onclick = () => this.replay(d); return b; }) : [el('p', '', '아직 읽은 것이 없다.')])); info.append(el('h3', '', '모은 문서'), el('p', '', `${ids.length}건. 누르면 크게 볼 수 있다. 녹음은 걸으면서 들을 수 있다.`)); }
    if (tab === 'case' && g.act === 'gala') L.replaceChildren(el('p', '', '아직 적어 둘 만한 일은 없다. 평범하고 예쁜 저녁이다.')); else if (tab === 'case') L.replaceChildren(el('p', 'lead', `밝혀낸 사실 ${g.truths} / ${TRUTHS.length}, 찾은 단서 ${Object.keys(s.clues).filter(c => CLUES[c]).length} / ${Object.keys(CLUES).length}`), ...TRUTHS.map(t => { const d = el('div', 'case' + (s.truths[t.id] ? ' done' : '')); d.append(el('h3', '', t.ask)); const c = el('div', 'clues'); for (const n of t.need) c.append(el('span', s.clues[n] ? 'on' : '', s.clues[n] ? CLUES[n] : '?')); d.append(c, el('p', '', s.truths[t.id] ? t.answer : `아직 이어지지 않는다. (${t.hint})`)); return d; }));
  }
  replay(doc) { if (DOCS[doc].look === 'tape') { this.show(null); return this.g.tape(doc); } this.open(doc, { back: true }); }
  // 아이템 모형을 작은 그림으로 찍는다
  icon(id, cls = '') {
    let c = this.icons.get(id); const g = this.g, N = 160; if (!c) {
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .01, 10), fn = modelOf(id), m = shape(g.mats, (L, S) => fn(L, S)), box = new THREE.Box3().setFromObject(m), ctr = box.getCenter(new THREE.Vector3()), R = box.getSize(new THREE.Vector3()).length() / 2; s.add(m, new THREE.HemisphereLight(0xfff0dc, 0x50483c, 2.6)); const sun = new THREE.DirectionalLight(0xffe8c8, 3); sun.position.set(1, 2, 1.4); s.add(sun); s.environment = g.scene.environment; cam.position.set(ctr.x + R * 1.3, ctr.y + R * 3.4, ctr.z + R * 2.8); cam.lookAt(ctr);
      const rt = new THREE.WebGLRenderTarget(N, N, { colorSpace: THREE.LinearSRGBColorSpace }), r = g.renderer, px = new Uint8Array(N * N * 4), old = r.getClearAlpha(); r.setClearAlpha(0); r.setRenderTarget(rt); r.clear(); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, N, N, px); r.setRenderTarget(null); r.setClearAlpha(old); rt.dispose(); c = document.createElement('canvas'); c.width = c.height = N; const q = c.getContext('2d'), im = q.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = ((N - 1 - y) * N + x) * 4, o = (y * N + x) * 4; for (let k = 0; k < 3; k++) im.data[o + k] = Math.pow(px[i + k] / 255, .5) * 255; im.data[o + 3] = px[i + 3]; } q.putImageData(im, 0, 0); this.icons.set(id, c);
    }
    const d = document.createElement('canvas'); d.width = d.height = N; d.className = 'icon ' + cls; d.getContext('2d').drawImage(c, 0, 0); return d;
  }

  // ── 문서와 사진 크게 보기 ──
  open(id, { back = false } = {}) {
    const d = DOCS[id], g = this.g; if (!d || d.look === 'tape') return; if (d.rabbit && !g.greeter.ready && !g.greeter.m.failed) { g.greeter.load().then(() => this.mode === 'end' || this.open(id, { back })); return; } g.shot('paper', { ...g.ear(), gain: .4, bus: 'machine' }); this.back = back; let v; this.doc = id; this.turned = false; $('flip').hidden = !d.back; let side = '';
    if (d.look === 'photo') { v = photo(g, id); side = ''; } else if (d.look === 'map') { v = mapArt(d.side, g.has('map_w') && g.has('map_e')); side = g.has('map_w') && g.has('map_e') ? '두 조각이 맞는다. 배치도에 표시가 모두 옮겨졌다.' : '반쪽뿐이다. 나머지 반이 어딘가 있다.'; } else if (d.look === 'guide') { v = document.createElement('canvas'); v.width = 1024; v.height = 700; guide(v.getContext('2d'), 1024, 700, g.act !== 'gala'); side = d.text; } else if (d.look === 'castle' || d.look === 'album') { v = document.createElement('canvas'); v.width = 1100; v.height = d.look === 'album' ? 800 : 740; const q = v.getContext('2d'), old = g.act !== 'gala'; if (d.look === 'album') albumPage(q, 1100, 800); else castlePlan(q, 1100, 740, { old, here: roomAt(g.player.body.x, g.player.body.y + .5, g.player.body.z), extra: old ? '4  계단이 아닌 곳으로' : false }); side = d.text; } else if (d.look === 'flyer') { v = ART[id](); side = d.text; } else { v = el('div', 'paper ' + d.look); if (d.look !== 'ticket' && d.look !== 'badge') v.append(el('h3', '', d.title)); v.append(el('p', '', g.act === 'gala' && d.gala || d.text)); }
    if (v.tagName === 'CANVAS') { const c = document.createElement('canvas'); c.width = v.width; c.height = v.height; c.getContext('2d').drawImage(v, 0, 0); c.className = 'picture ' + d.look; v = c; } this.page = v; $('sheet').replaceChildren(v); $('readTitle').textContent = d.title; $('readText').textContent = d.look === 'photo' ? '' : side; $('readText').hidden = !$('readText').textContent; this.show('read'); this.fit();
  }
  flip() { const d = DOCS[this.doc]; if (!d.back) return; this.turned = !this.turned; const v = this.turned ? el('div', 'paper backside') : null; if (v) { v.append(el('p', '', d.back)); $('sheet').replaceChildren(v); this.shown = v; } else $('sheet').replaceChildren(this.page); this.fit(); this.g.shot('paper', { ...this.g.ear(), gain: .3, bus: 'machine' }); }
  fit() { const v = $('sheet').firstElementChild, b = $('sheet'), w = v.offsetWidth, h = v.offsetHeight; this.scale = Math.min(b.clientWidth * .94 / w, b.clientHeight * .94 / h); if (v.classList.contains('paper')) this.scale = Math.min(b.clientWidth * .96 / w, Math.max(this.scale, .9 * this.g.stage.unit)); this.base = this.scale; this.px = 0; this.py = Math.max(0, (h * this.scale - b.clientHeight * .96) / 2); this.place(); }
  zoom(k) { const s = Math.max(this.base * .8, Math.min(this.base * 6, this.scale * k)), q = s / this.scale; this.scale = s; this.px *= q; this.py *= q; this.place(); }
  place() { const v = $('sheet').firstElementChild, b = $('sheet'); if (!v) return; const mx = Math.max(0, (v.offsetWidth * this.scale - b.clientWidth) / 2 + 30), my = Math.max(0, (v.offsetHeight * this.scale - b.clientHeight) / 2 + 30); this.px = Math.max(-mx, Math.min(mx, this.px)); this.py = Math.max(-my, Math.min(my, this.py)); v.style.transform = `translate(-50%,-50%) translate(${this.px}px,${this.py}px) scale(${this.scale})`; }

  // ── 엔딩 ──
  ending(whole) {
    const g = this.g, s = g.state, e = ENDINGS[whole ? 'true' : 'plain'], m = Math.round(s.time / 60); $('fate').textContent = ''; this.show('end'); $('endTitle').textContent = e.title; $('endText').textContent = e.text; $('endStats').textContent = `걸린 시간 ${m}분, 밝혀낸 사실 ${g.truths}/${TRUTHS.length}, 찾은 단서 ${Object.keys(s.clues).filter(c => CLUES[c]).length}/${Object.keys(CLUES).length}, 붙잡힌 횟수 ${s.caught}`;
    const retry = $('endRetry'); retry.hidden = whole; retry.onclick = () => { this.show(null); $('black').classList.remove('on'); this.blackFor = 0; g.resume(); }; $('endNew').onclick = () => g.restart(); if (whole) g.finish();
  }
}
