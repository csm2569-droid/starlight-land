// 종이와 화면 그림: 전단, 포스터, 달력, 쪽지, 벽의 흔적, 찢어진 지도, 옛 사진
import * as THREE from 'three';
import { DOCS } from '../data/story.js';

const HAND = '"Nanum Pen Script","Do Hyeon",cursive', TITLE = '"Do Hyeon",sans-serif', BODY = '"IBM Plex Sans KR",sans-serif', TAU = Math.PI * 2;
const lcg = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const sheet = (w, h, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (fill) { g.fillStyle = fill; g.fillRect(0, 0, w, h); } return [c, g]; };
const wrap = (g, text, x, y, w, lh, max = 99) => { let n = 0; for (const para of text.split('\n')) { let line = ''; for (const ch of para) { if (g.measureText(line + ch).width > w && line) { g.fillText(line, x, y); y += lh; if (++n >= max) return y; line = ch.trim(); } else line += ch; } g.fillText(line, x, y); y += lh; if (++n >= max) return y; } return y; };
// 세월: 얼룩, 물 자국, 해진 가장자리
function age(g, w, h, seed, k = 1) {
  const r = lcg(seed); g.save(); g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 14 * k; i++) { const x = r() * w, y = r() * h, R = (.05 + r() * .3) * w, q = g.createRadialGradient(x, y, R * .2, x, y, R), a = .1 + r() * .22; q.addColorStop(0, `rgba(120,92,56,${a})`); q.addColorStop(.85, `rgba(104,78,48,${a * 1.2})`); q.addColorStop(1, 'rgba(120,92,56,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }
  for (let i = 0; i < 26 * k; i++) { g.fillStyle = `rgba(70,56,40,${.05 + r() * .12})`; g.fillRect(r() * w, 0, 1 + r() * 5, h * (.2 + r() * .8)); }
  g.restore();
}
function child(g, x, y, k, color, seed) { // 물에 번져 얼굴을 알아볼 수 없는 아이
  const r = lcg(seed); g.fillStyle = color; g.beginPath(); g.moveTo(x - 46 * k, y + 78 * k); g.quadraticCurveTo(x - 40 * k, y + 20 * k, x, y + 16 * k); g.quadraticCurveTo(x + 40 * k, y + 20 * k, x + 46 * k, y + 78 * k); g.fill();
  g.fillStyle = '#b59c84'; g.beginPath(); g.ellipse(x, y - 10 * k, 24 * k, 29 * k, 0, 0, TAU); g.fill(); g.fillStyle = '#2a2320'; g.beginPath(); g.ellipse(x, y - 24 * k, 27 * k, 20 * k, 0, Math.PI, TAU); g.fill();
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(60,48,44,${.12 + r() * .2})`; g.fillRect(x - 26 * k + r() * 48 * k, y - 26 * k + r() * 20 * k, (2 + r() * 5) * k, (20 + r() * 50) * k); }
  g.fillStyle = '#d8b64a'; star(g, x + 22 * k, y + 44 * k, 7 * k);
}
function star(g, x, y, r, n = 5) { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI - Math.PI / 2, q = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill(); }
function mask(g, x, y, R) { // 별님이 얼굴
  g.fillStyle = '#c9a63c'; star(g, x, y, R * 1.35); g.beginPath(); g.arc(x, y, R * .82, 0, TAU); g.fill(); g.fillStyle = '#17120f'; for (const e of [-1, 1]) { g.beginPath(); g.ellipse(x + e * R * .3, y - R * .12, R * .13, R * .19, 0, 0, TAU); g.fill(); }
  g.lineWidth = R * .1; g.strokeStyle = '#17120f'; g.beginPath(); g.arc(x, y + R * .02, R * .48, .25, Math.PI - .25); g.stroke();
}

const flyer = (id, name, line, color, seed) => { const [c, g] = sheet(320, 440, '#b7ac94'); g.fillStyle = '#7a1f22'; g.font = `44px ${TITLE}`; g.textAlign = 'center'; g.fillText('사람을 찾습니다', 160, 54); g.fillStyle = '#877c68'; g.fillRect(70, 74, 180, 190); g.save(); g.beginPath(); g.rect(70, 74, 180, 190); g.clip(); child(g, 160, 170, 1.25, color, seed); g.restore(); g.fillStyle = '#221c18'; g.font = `40px ${TITLE}`; g.fillText(name, 160, 306); g.font = `600 17px ${BODY}`; wrap(g, line, 160, 338, 270, 24); age(g, 320, 440, seed); return c; };

// 정상일 때의 포스터에 그려진 귀여운 래빗. pose가 커질수록 자세가 조금씩 달라진다 (0 손 흔들기, 1 손을 내림, 2 이쪽을 가리킴, 3 가까이 다가옴)
function bunny(g, x, y, R, pose = 0) {
  const E = (px, py, rx, ry, f, rot = 0) => { g.fillStyle = f; g.beginPath(); g.ellipse(x + px * R, y + py * R, rx * R, ry * R, rot, 0, TAU); g.fill(); }, C = '#fbf0dd', P = '#f2a0b0', I = '#3a2626';
  E(0, 1.75, .72, .95, C); E(0, 1.85, .45, .65, '#fffaf0'); for (const e of [-1, 1]) { E(e * .36, -1.35, .24, .72, C, e * .12); E(e * .37, -1.32, .11, .52, P, e * .12); E(e * .38, 2.7, .3, .22, C); }
  if (pose === 0) { E(1.02, .95, .2, .56, C, .75); E(1.36, .5, .23, .23, C); E(-.8, 1.55, .19, .55, C, .35); } else if (pose === 1) { E(.8, 1.55, .19, .6, C, -.3); E(-.8, 1.55, .19, .6, C, .3); } else { E(.42, 1.35, .24, .3, C); E(.42, 1.32, .13, .16, '#f3dcc4'); E(-.8, 1.55, .19, .6, C, .3); }
  g.save(); if (pose > 1) { g.translate(x, y); g.rotate(pose === 2 ? .16 : .42); g.translate(-x, -y); } E(0, 0, 1, .9, C); for (const e of [-1, 1]) { E(e * .37, -.08, pose > 1 ? .15 : .13, pose > 1 ? .21 : .18, I); if (pose < 2) E(e * .37 + .04, -.15, .045, .05, '#fff'); E(e * .64, .2, .15, .1, P); } E(0, .14, .1, .07, P);
  g.strokeStyle = I; g.lineWidth = R * .05; g.lineCap = 'round'; g.beginPath(); const w = pose > 2 ? .5 : .24; g.arc(x, y + R * (pose > 2 ? .05 : .16), R * w, .25, Math.PI - .25); g.stroke(); g.restore(); E(-.16, .98, .17, .12, '#d8455c'); E(.16, .98, .17, .12, '#d8455c');
}
const POSTERS = [['다시 만나요', 'Starlight Land 시범 운영', '#f7c6c0', '#a02c46'], ['래빗과 사진을', '중앙 광장, 언제나', '#bfe0ea', '#28468f'], ['오늘도 한 바퀴', '회전목마 무료', '#fbe3a6', '#8a4a1c']];
export function promo(kind, pose = 0, old = false) {
  const [a, b, bg, ink] = POSTERS[kind % 3], [c, g] = sheet(360, 520, bg); g.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0, r = lcg(kind * 7 + 3); i < 26; i++) star(g, r() * 360, r() * 400, 2 + r() * 5); g.save(); g.beginPath(); g.rect(0, 0, 360, 418); g.clip(); bunny(g, 180, pose > 2 ? 240 : 214, pose > 2 ? 118 : 78, pose); g.restore();
  g.fillStyle = ink; g.fillRect(0, 418, 360, 102); g.textAlign = 'center'; g.fillStyle = '#fff6dc'; g.font = `44px ${TITLE}`; g.fillText(a, 180, 466); g.font = `22px ${TITLE}`; g.fillText(b, 180, 500);
  if (old) { g.fillStyle = 'rgba(46,40,30,.55)'; g.fillRect(0, 0, 360, 520); const r = lcg(kind * 13 + 5); g.strokeStyle = 'rgba(16,10,8,.85)'; for (let i = 0; i < 34; i++) { g.lineWidth = 1 + r() * 3; g.beginPath(); const x = 90 + r() * 180, y = 180 + r() * 60; g.moveTo(x, y); g.lineTo(x + (r() - .5) * 120, y + (r() - .5) * 60); g.stroke(); } g.fillStyle = '#0d0b0a'; for (let i = 0; i < 3; i++) { g.beginPath(); const x = r() * 360; g.moveTo(x, 520); g.lineTo(x + 40, 300 + r() * 160); g.lineTo(x + 90, 520); g.fill(); } age(g, 360, 520, kind + 40, 1.1); }
  return c;
}
// 매표소 창구의 날짜 판
export function dateBoard(lines, old) { const [c, g] = sheet(420, 230, old ? '#2b2620' : '#fff3d8'); g.strokeStyle = old ? '#5c4a34' : '#c8485a'; g.lineWidth = 10; g.strokeRect(8, 8, 404, 214); g.textAlign = 'center'; g.fillStyle = old ? '#b9a88a' : '#8a2a40'; g.font = `40px ${TITLE}`; g.fillText(lines[0], 210, 72); g.font = `32px ${TITLE}`; g.fillText(lines[1], 210, 130); g.fillText(lines[2], 210, 182); if (old) age(g, 420, 230, 33, .8); return c; }

export const ART = {
  r_list: () => { const [c, g] = sheet(400, 552); g.fillStyle = '#b8ae92'; g.fillRect(0, 0, 400, 552); g.fillStyle = '#26303f'; g.font = `24px ${HAND}`; wrap(g, DOCS.r_list.text, 24, 44, 352, 27, 19); age(g, 400, 552, 51); return c; },
  flyer1: () => flyer('flyer1', '한소희', '당시 8세, 노란 비옷\n보신 분은 꼭 연락 주세요', '#a8923c', 41),
  flyer2: () => flyer('flyer2', '김도윤', '당시 7세, 파란 모자\n사례하겠습니다', '#47607c', 77),
  flyer3: () => { const [c, g] = sheet(560, 460); const r = lcg(9), names = ['한소희', '김도윤', '이서준', '박하늘', '정민재', '최유나', '오지훈', '강별', '윤슬기', '임태오', '송다은'], col = ['#a8923c', '#47607c', '#7a4a3c', '#5c7050', '#6a5a80', '#8a5a5a'];
    names.forEach((n, i) => { const f = flyer('', n, '찾습니다', col[i % 6], 101 + i * 13); g.save(); g.translate(70 + (i % 4) * 138 + r() * 16, 84 + Math.floor(i / 4) * 136 + r() * 14); g.rotate((r() - .5) * .3); g.drawImage(f, -66, -88, 132, 180); g.restore(); }); return c; },
  board: () => { const [c, g] = sheet(618, 348, '#2c4038'); g.strokeStyle = '#c2a860'; g.lineWidth = 6; g.strokeRect(14, 14, 590, 320); mask(g, 92, 104, 42); g.fillStyle = '#d8ceb0'; g.textAlign = 'center'; g.font = `34px ${TITLE}`; g.fillText('꿈과 별의 나라 Starlight Land', 356, 78); g.font = `23px ${TITLE}`; g.fillText('어서 오세요!', 350, 116); g.textAlign = 'left'; g.font = `26px ${TITLE}`; g.fillText('★ 길을 잃으면 그 자리에 서서', 60, 196); g.fillText('    별님이를 기다리세요.', 60, 230); g.fillStyle = '#c8604a'; for (let i = 0; i < 4; i++) g.fillText('★ 별님이가 꼭 찾으러 갑니다.', 60 + i * 1.3, 288 + (i % 2) * 1.6); age(g, 618, 348, 53, 1.2); return c; },
  poster: () => { const [c, g] = sheet(360, 520, '#26284a'); g.fillStyle = '#c8b98a'; for (let i = 0, r = lcg(5); i < 60; i++) star(g, r() * 360, r() * 330, 1 + r() * 3); mask(g, 180, 190, 82); g.fillStyle = '#d8c488'; g.textAlign = 'center'; g.font = `38px ${TITLE}`; g.fillText('야간 퍼레이드', 180, 378); g.font = `24px ${TITLE}`; g.fillText('개장 10주년', 180, 62); g.fillText('지하 별빛관 첫 공개', 180, 416); g.font = `20px ${TITLE}`; g.fillText('1997. 10. 25 토요일 저녁 8시', 180, 456); g.fillText('선착순 어린이 12명', 180, 486); age(g, 360, 520, 31, 1.4); return c; },
  calendar: () => { const [c, g] = sheet(320, 400, '#c0b69e'); g.fillStyle = '#6a2020'; g.fillRect(0, 0, 320, 70); g.fillStyle = '#d8ceb4'; g.font = `42px ${TITLE}`; g.textAlign = 'center'; g.fillText('1997  10월', 160, 50); g.font = `22px ${BODY}`; for (let d = 1; d <= 31; d++) { const k = d + 2, x = 34 + k % 7 * 42, y = 112 + Math.floor(k / 7) * 54; g.fillStyle = k % 7 ? '#2a2420' : '#8a2a2a'; g.fillText(d, x, y); } g.strokeStyle = '#a01c1c'; g.lineWidth = 4; g.beginPath(); g.ellipse(34 + 27 % 7 * 42, 105 + 3 * 54, 21, 19, .2, 0, TAU); g.stroke(); age(g, 320, 400, 12); return c; },
  note: () => { const [c, g] = sheet(260, 330, '#b8ae92'); g.fillStyle = '#26303f'; g.font = `24px ${HAND}`; wrap(g, DOCS.factory_note.text, 18, 40, 224, 25, 11); age(g, 260, 330, 21); return c; },
  tally: () => { const [c, g] = sheet(1024, 512), r = lcg(17); g.strokeStyle = 'rgba(196,184,164,.75)'; g.lineCap = 'round'; const groups = (x0, y0, n, s, w) => { for (let i = 0; i < n; i++) { const q = Math.floor(i / 5), k = i % 5, x = x0 + q * s * 6 + k * s, y = y0 + r() * 6; g.lineWidth = w * (.6 + r() * .6); g.beginPath(); if (k === 4) { g.moveTo(x - s * 4.6, y + s * 2); g.lineTo(x - s * .2, y + s * .4); } else { g.moveTo(x, y); g.lineTo(x + (r() - .5) * 6, y + s * 2.4); } g.stroke(); } };
    for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) groups(20 + i * 252 + r() * 12, 14 + j * 44, 11, 13, 3); groups(330, 390, 11, 26, 6); return c; },
  stain: () => { const [c, g] = sheet(1024, 512), r = lcg(23); for (let i = 0; i < 9; i++) { const x = 60 + i * 112 + r() * 20, y = 120 + r() * 26; g.fillStyle = `rgba(16,12,12,${.5 + r() * .3})`; g.beginPath(); g.ellipse(x, y, 30, 34, 0, 0, TAU); g.fill(); for (let k = 0; k < 4; k++) { g.beginPath(); g.ellipse(x - 27 + k * 18, y - 40 - (k % 3) * 5, 9, 22, (k - 1.5) * .16, 0, TAU); g.fill(); } g.beginPath(); g.ellipse(x + 38, y - 4, 9, 20, .9, 0, TAU); g.fill(); g.fillRect(x - 8 + r() * 10, y + 20, 3 + r() * 4, 60 + r() * 190); }
    g.save(); g.translate(512, 420); g.rotate(-.05); g.fillStyle = '#a88a28'; g.fillRect(-500, -22, 610, 44); g.fillStyle = '#1a1612'; g.font = `30px ${TITLE}`; g.fillText('출입 금지   안전 점검 중   출입 금지', -480, 11); g.restore(); return c; },
  dead: () => { const [c, g] = sheet(64, 48, '#0c1013'); g.fillStyle = 'rgba(120,140,150,.08)'; g.fillRect(6, 4, 20, 10); return c; },
  screen: () => { const [c, g] = sheet(320, 240, '#04120c'); g.fillStyle = '#6fd8a0'; g.font = '15px monospace'; wrap(g, DOCS.computer.text, 12, 24, 300, 17, 13); return c; },
  arcade: () => { const [c, g] = sheet(256, 220, '#0c0818'); g.textAlign = 'center'; g.fillStyle = '#e8c14a'; g.font = 'bold 24px monospace'; g.fillText('HIGH SCORE', 128, 42); g.fillStyle = '#6fd0e8'; g.font = '18px monospace'; g.fillText('1 SOHEE  971025', 128, 84); g.fillText('2 DOYUN  970830', 128, 112); g.fillStyle = '#e85a6a'; g.fillText('CREDIT 12', 128, 176); return c; },
  clock: () => { const [c, g] = sheet(256, 256); g.fillStyle = '#b8ae98'; g.beginPath(); g.arc(128, 128, 122, 0, TAU); g.fill(); g.fillStyle = '#1c1814'; g.font = `30px ${TITLE}`; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU - Math.PI / 2; g.fillText(i, 128 + Math.cos(a) * 98, 128 + Math.sin(a) * 98 + 2); } g.strokeStyle = '#6a6256'; g.strokeRect(146, 114, 44, 28); g.font = `18px ${TITLE}`; g.fillText('토 25', 168, 129); age(g, 256, 256, 3, .6); return c; },
};

// 찢어진 지도: 아이가 색연필로 그린 안내 지도의 반쪽
export function mapArt(side, both) {
  const W = both ? 1000 : 560, [c, g] = sheet(W, 700), r = lcg(8), X = x => (x + 280) / 560 * 940 + 30 - (side === 'e' && !both ? 440 : 0), Z = z => (z + 260) / 590 * 640 + 30;
  g.beginPath(); if (both) g.rect(8, 8, W - 16, 684); else { const s = side === 'w'; g.moveTo(s ? 8 : 552, 8); g.lineTo(s ? 8 : 552, 692); for (let i = 24; i >= 0; i--) g.lineTo((s ? 500 : 60) + (r() - .5) * 46, 692 - (24 - i) * 28.5); } g.closePath(); g.save(); g.clip(); g.fillStyle = '#bfb28e'; g.fillRect(0, 0, W, 700);
  g.lineCap = g.lineJoin = 'round'; const line = (col, w, pts) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (const [x, z] of pts) g.lineTo(X(x) + (r() - .5) * 6, Z(z) + (r() - .5) * 6); g.stroke(); };
  line('#7c7058', 16, [[0, 250], [0, 120], [0, 0], [0, -90], [0, -180]]); line('#7c7058', 11, [[0, 0], [-90, 6], [-168, 5]]); line('#7c7058', 11, [[0, 0], [90, 0], [178, 20]]); line('#7c7058', 10, [[-60, 100], [-100, 90], [-175, 142]]); line('#7c7058', 10, [[60, 100], [90, 84], [160, 130]]); line('#7c7058', 10, [[-30, -30], [-86, -130], [-150, -130]]); line('#7c7058', 10, [[30, -30], [130, -70]]); line('#7c7058', 10, [[40, -90], [100, -175], [185, -175]]); line('#7c7058', 9, [[50, 230], [215, 210]]);
  const spot = (x, z, t, col = '#34406a') => { g.fillStyle = col; g.beginPath(); g.arc(X(x), Z(z), 11, 0, TAU); g.fill(); g.font = `30px ${HAND}`; g.textAlign = 'center'; g.fillStyle = '#2a2430'; g.fillText(t, X(x), Z(z) - 18); };
  spot(-22, 210, '표 사는 곳'); spot(-168, 5, '큰 바퀴'); spot(-72, 115, '별님이 방', '#a8842a'); spot(-175, 142, '무서운 집'); spot(-175, -150, '기차'); spot(178, 20, '서커스'); spot(160, 130, '오락실'); spot(134, -70, '인형 집'); spot(185, -172, '장난감 공장'); spot(215, 210, '아저씨들 방'); spot(0, -185, '성!!', '#a8842a'); spot(76, 192, '아픈 데'); spot(0, 0, '말 타는 데');
  g.setLineDash([16, 12]); line('#b0302a', 7, [[185, -172], [132, -126], [60, -126], [0, -126], [0, -185]]); g.setLineDash([]); g.fillStyle = '#b0302a'; g.font = `32px ${HAND}`; g.fillText('여기로 나와!', X(108), Z(-96)); g.fillStyle = '#b0302a'; for (const [x, z] of [[-12, -126], [12, -132], [-4, -116], [20, -120]]) star(g, X(x), Z(z), 11); g.restore(); age(g, W, 700, 19, .7); return c;
}

// 옛 사진: 실제 게임 장면을 따로 꾸며 찍은 뒤 빛바랜 색으로 바꾼다
const shots = new Map();
export function photo(game, id) {
  const key = id === 'selfie' ? id + (game.gadgets?.selfie ?? 0) : id; if (shots.has(key)) return shots.get(key); const { renderer, scene, THREE: T = THREE } = game, W = 720, H = 480, set = PHOTOS[id](game), cam = new THREE.PerspectiveCamera(set.fov ?? 46, W / H, .1, 1200);
  cam.position.set(...set.eye); cam.lookAt(...set.look); const rt = new THREE.WebGLRenderTarget(W, H, { colorSpace: THREE.SRGBColorSpace }), group = new THREE.Group(); set.add.forEach(o => group.add(o)); scene.add(group);
  const lamp = new THREE.PointLight(0xfff0d8, set.flash ?? 60, 60, 1.2); lamp.position.set(...set.eye); lamp.position.y += .6; group.add(lamp); const undo = game.daylight(set.mood), R = set.rabbit && game.greeter?.pictured(set.rabbit); renderer.setRenderTarget(rt); renderer.render(scene, cam); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); renderer.setRenderTarget(null); undo(); R?.(); scene.remove(group); rt.dispose();
  const [c, g] = sheet(W, H), im = g.createImageData(W, H), r = lcg(id.length * 31), srgb = v => Math.pow(v / 255, set.gamma ?? .62) * 255, night = set.mono;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = ((H - 1 - y) * W + x) * 4, o = (y * W + x) * 4, l = .3 * srgb(px[i]) + .59 * srgb(px[i + 1]) + .11 * srgb(px[i + 2]), n = (r() - .5) * (night ? 46 : set.now ? 7 : 20), k = night ? .06 : set.now ? .92 : .42, sc = night && y % 3 === 0 ? .8 : 1, v = (1 - Math.hypot(x / W - .5, y / H - .5) * .75), f = a => (l * (1 - k) + srgb(a) * k + n) * v * sc; im.data[o] = f(px[i]) * (night ? .86 : set.now ? 1 : 1.06) + 12; im.data[o + 1] = f(px[i + 1]) * (night || set.now ? 1 : .95) + 10; im.data[o + 2] = f(px[i + 2]) * (night ? .92 : set.now ? 1 : .72) + 8; im.data[o + 3] = 255; }
  g.putImageData(im, 0, 0); if (set.text) { g.fillStyle = '#d8e8d8'; g.font = '20px monospace'; g.fillText(set.text, 18, 32); } else if (!set.now) age(g, W, H, id.length * 7, .5); if (!set.rabbit || R) shots.set(key, c); return c;
}
const PHOTOS = {
  // 회전목마의 사진 두 장: 1996년의 가족, 그리고 오늘
  ca_family: g => { const add = [[-1.7, 1.72, 0x47607c], [-.5, 1.6, 0x8a5a5a], [.5, 1.12, 0xa8923c]].map(([x, h, c]) => { const f = g.figure.child(c, h); f.position.set(x, 3.13, 20.4); return f; }); return { eye: [.8, 4.7, 26.6], look: [-.6, 5.1, 10], add, fov: 52, flash: 30, mood: 'gala', gamma: .55 }; },
  ca_snap: () => ({ eye: [-19.5, 5, 11.5], look: [0, 5.9, 0], add: [], fov: 58, flash: 6, mood: 'gala', now: true, gamma: .5 }),
  // 정문의 옛 사진 두 장. 시계는 둘 다 10시 40분이다
  photo_gate: g => { g.grand?.pictured(); const col = [0x6a5a80, 0x47607c, 0x8a5a5a, 0x5c7050, 0xa8923c], add = [-3.6, -1.8, .4, 2.2, 3.9].map((x, i) => { const c = g.figure.child(col[i], 1.36 + (i % 2) * .1); c.position.set(x, .1, 268 + (i % 2) * .6); return c; }); return { eye: [1.6, 3, 292], look: [0, 9.6, 258], add, fov: 56, flash: 40, mood: 'gala', gamma: .55 }; },
  r_gate: g => { g.grand?.pictured(); return { eye: [-2.6, 2.4, 273.4], look: [.2, 4.1, 262], add: [], rabbit: { p: { x: 0, y: .1, z: 266.4 }, yaw: -.2, fresh: 0 }, fov: 54, flash: 26, mood: 'gala', gamma: .55 }; },
  // 오늘 찍은 사진. 처음에는 귀여운 탈, 폐허가 된 뒤에 다시 보면 같은 자리에 다른 얼굴, 더 뒤에는 바로 앞
  selfie: g => { const n = g.gadgets?.selfie ?? 0; return { eye: [.2, 3.75, n === 2 ? 134.1 : 135.6], look: [0, n === 2 ? 4 : 3.45, 131], add: [], rabbit: { p: { x: 0, y: 2.12, z: 131 }, yaw: 0, fresh: n ? 0 : 1 }, fov: n === 2 ? 44 : 50, flash: 14, mood: 'gala', now: true, gamma: .5 }; },
  r_open: g => { const col = [0x6a5a80, 0x47607c, 0x8a5a5a, 0x5c7050], add = [-3.4, -2.1, 2, 3.3].map((x, i) => { const c = g.figure.child(col[i], 1.38 + (i % 2) * .08); c.position.set(x, 2.12, 131.4 + (i % 2) * .5); c.rotation.y = -x * .05; return c; }); return { eye: [.6, 4, 139.5], look: [0, 3.9, 131], add, rabbit: { p: { x: 0, y: 2.12, z: 131 }, yaw: 0, fresh: 0 }, fov: 46, flash: 30, mood: 'gala', gamma: .55 }; },
  r_tape: g => ({ eye: [5.4, 6.2, 139], look: [0, 3.2, 131], add: [], rabbit: { p: { x: 0, y: 2.12, z: 131 }, yaw: Math.atan2(5.4, 8), fresh: 0 }, fov: 38, flash: 22, mood: 'bright', mono: true, gamma: .6, text: 'CAM 03  1997-10-25 21:40' }),
  r_today: g => { const c = g.figure.child(0x3a4048, 1.42); c.position.set(.6, .1, 268); c.rotation.y = Math.PI; return { eye: [-1.6, 3.5, 263.4], look: [.6, 1.5, 269.4], add: [c], rabbit: { p: { x: .9, y: .1, z: 270.4 }, yaw: Math.PI, fresh: 0, gaze: { x: -1.6, y: 3.5, z: 263.4 } }, fov: 48, flash: 16, mood: 'bright', mono: true, gamma: .6, text: 'CAM 01  2026-10-25 18:03' }; },
  // 캐릭터 상점에 남은 사진: 문을 열던 날, 같은 토끼가 상점 앞에 서 있다
  photo_mascot: g => { const col = [0x6a5a80, 0x8a5a5a, 0x47607c], add = [-2.2, 1.5, 2.5].map((x, i) => { const c = g.figure.child(col[i], i ? 1 : 1.42); c.position.set(30 + x, 2.12, 101.6 + i * .2); return c; }); return { eye: [30.8, 3.6, 109.6], look: [30, 4.6, 98], add, rabbit: { p: { x: 29.7, y: 2.12, z: 101.4 }, yaw: .1, fresh: 0 }, fov: 56, flash: 28, mood: 'gala', gamma: .55 }; },
  photo_troupe: g => { const m = g.figure.mascot({ face: true, old: true }); m.position.set(-72, 2.12, 124.6); m.rotation.y = .12; return { eye: [-70.6, 3.6, 129.4], look: [-72, 3.35, 124], add: [m], fov: 40, flash: 26, mood: 'bright' }; },
  photo_tour: g => { const m = g.figure.mascot({ old: true }), add = [m]; m.position.set(3.4, 6.12, -98); m.rotation.y = .06; const col = [0xa8923c, 0x47607c, 0x7a4a3c, 0x5c7050, 0x6a5a80, 0x8a5a5a]; for (let i = 0; i < 12; i++) { const k = i === 11, c = g.figure.child(col[i % 6], k ? .84 : .94 + (i * 7 % 5) * .05); c.position.set(k ? 4.35 : -4.6 + (i % 6) * 1.25 + (i > 5 ? .5 : 0), 6.12, k ? -97.6 : i > 5 ? -98.7 : -97.2); c.rotation.y = (i * 13 % 7 - 3) * .06; add.push(c); } return { eye: [-.4, 7.9, -87.6], look: [0, 7.6, -98], add, fov: 48, flash: 70, mood: 'bright', gamma: .7 }; },
  photo_exit: g => { const m = g.figure.mascot({ wave: true, old: true }), c = g.figure.child(0xa8923c, .84); m.position.set(68, -8, -126.2); m.rotation.y = Math.PI / 2; c.position.set(81, -8, -125.4); c.rotation.y = Math.PI / 2 - .2; return { eye: [86.5, -3.6, -124.4], look: [74, -6.9, -126], add: [m, c], fov: 58, flash: 34, mood: 'under', mono: true, gamma: .55, text: 'CAM 07  1997-10-25 21:31' }; },
};
