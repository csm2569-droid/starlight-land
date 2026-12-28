import { inPlazaSite } from './world/plaza.js';
import { inCarouselSite } from './world/carousel.js';
import { roomAt, inCastleSite } from './world/castle.js';
import * as THREE from 'three';
import { Warm } from './world/warm.js';
import * as D from './data/park.js';
import { buildPark } from './world/build.js';
import { ParkRenderer } from './world/render.js';
import { setRoundness } from './world/mesh.js';
import { loadTextures } from './world/materials.js';
import { Veil } from './world/veil.js';
import { Atmosphere, makeSky, duskSky, environment } from './world/atmosphere.js';
import { CollisionWorld } from './systems/collision.js';
import { LockSystem } from './systems/locks.js';
import { Input } from './systems/input.js';
import { Player } from './systems/player.js';
import { SoundScape } from './audio/index.js';
import { ParkMap } from './ui/map.js';
import { Stage } from './ui/stage.js';
import { Actor } from './monsters/actor.js';
import { Game, saved as record } from './play/index.js';
import { CHAPTERS, ChapterPanel, next, stateOf, label } from './play/chapters.js';
import { Lens } from './play/lens.js';
import { comfortPanel } from './play/comfort.js';

const $ = id => document.getElementById(id);
// 하늘과 안개 색, 안개 농도, 주변광, 달빛, 표면에 비치는 하늘(env). 더 어둡게 하려면 night의 hemi와 moon을 낮추세요
const MOODS = {
  night:  { low: 0x0b1118, high: 0x020306, fog: .0098, hemi: .44, moon: .42, env: .3, night: true },
  gala:   { low: 0xb8808c, high: 0x1c2450, fog: .0024, hemi: 1.05, moon: 1.15, env: .5 }, // 정상일 때의 저녁. 폐허의 밤 위에 veil.light만큼 섞인다
  bright: { low: 0x8a96a8, high: 0x4a5a74, fog: .0008, hemi: 1.5, moon: 3.4, env: .9 },
  cam:    { low: 0x10161c, high: 0x10161c, fog: .006, hemi: .9, moon: .7, env: .4 }, // CCTV 화면
  under:  { low: 0x030409, high: 0x030409, fog: .030,  hemi: .36, moon: 0, env: .25 },
};

const stage = new Stage($('stage'));
// 가로 화면 카메라: 좌우 시야각을 기준으로 삼아 화면 비율이 달라도 좌우로 보이는 범위가 비슷하다
const VIEW = { wide: 96, min: 52, max: 68 };
const lens = aspect => Math.max(VIEW.min, Math.min(VIEW.max, 2 * Math.atan(Math.tan(VIEW.wide * Math.PI / 360) / aspect) * 180 / Math.PI));

// 간판과 안내판에 쓰는 글자. 글꼴이 글자 묶음별로 나뉘어 있어 미리 모두 받아야 간판 글씨가 섞이지 않는다
const SIGNS = 'Starlight LandCONEXYV0123456789환돕찰칵갈봉곧넷가각간감갑갔강같개갤거걸검겁것게겠겨격견경계고골곰곳공과관광구국굳굴권귀규그극근글금급기긴길김까깜깥깨께꼭꽂꽃꾸꿈끈끊끔끗끝끼나낙난날낡남났낯내냉넣녁년념녕노놀놓누눌느는늘니님다닥단닫달당대덕던덜덮데도돈돌동돛되두둘둥뒤뒷드득든들등디따때떨똥뜨뜻라락란람랍래랜랬러런럼럿레려력렸령례로록료류르른를름리릭린림립마막만많말망맞매맨머먼멈면명몇모목못무문물뭉미민밀및바박밖반받발밤방배백버번범벽별보복볼봐부북분불붙비빈빗빙빛빠빡빨뽑뿐사산상색샌생서석선설섰성세센셔소손솜송쇄쇠수순숨숫스슬습승시식신실십싹씨씩씻아악안앉않았앙앞야양어언얼없엇었에여역연열엽영옆오온올옷와완왔왕외요용우운울움워원월위유윤으은을음의이인일읽잃임입있자작잔잘잠잡장재저적전절점접정젖제져졌조존종좌주준줄중즈증지직진질집짚짜짝째쪽찍찔찢차착찬찻창찾책처천철첫청체쳐초최추축춘출춰췄측층치칙친칠침카칸캐커컥컴케켜코콘쿠퀴크큰키타탁탑탕태터테토톱통트틀파판팝팡팬퍼페편폐포폰표품풍퓨프픈플피하학한함합핫해했행향험혀현혔형호혼홀홈홉화확회획후훈휴흔희흰히힌';

// 광장이 새로 지어지기 전의 저장: 그때 서 있던 자리에 지금은 분수나 벽이 있을 수 있어 분수 앞에서 잇는다
// 예전 저장이 지금의 성 벽이나 탑 속에 서 있으면 입구 광장에서 이어 간다
function mendCastle(s) { if (!s?.pos || s.castle || s.state?.castle) return; const bad = p => p.y > 4 && inCastleSite(p.x, p.z); if (bad(s.pos)) s.pos = { x: 0, y: 6.4, z: -90, yaw: 0 }; if (s.safe) s.safe = s.safe.filter(p => !bad(p)); }
// 회전목마 둘레가 새로 지어지기 전의 저장은 남쪽 입구 앞에서 잇는다
function mendCarousel(s) { if (!s?.pos || s.carousel || s.state?.carousel) return; const bad = p => p.y > -1 && inCarouselSite(p.x, p.z); if (bad(s.pos)) s.pos = { x: 1.5, y: 3.2, z: 39, yaw: 0 }; if (s.safe) s.safe = s.safe.filter(p => !bad(p)); }
function mend(s) { mendCarousel(s); mendCastle(s); if (!s?.pos || s.plaza || s.state?.plaza) return; const bad = p => p.y > -4 && inPlazaSite(p.x, p.z); if (bad(s.pos)) s.pos = { x: 0, y: 2.2, z: 134, yaw: 0 }; if (s.safe) s.safe = s.safe.filter(p => !bad(p)); }

// 기기가 좋은 화질을 거절하면 가벼운 설정으로 한 번 더 시도한다
function makeRenderer(canvas) { try { return new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return new THREE.WebGLRenderer({ canvas, antialias: false, precision: 'mediump' }); } }

async function boot(saved = {}) {
  self.booting = true; self.bootFailed = false; $('title').className = ''; $('fail').hidden = true; $('start').textContent = '맵 불러오는 중';
  try { await Promise.race([Promise.resolve(self.fontsReady).then(() => document.fonts.load('40px "Do Hyeon"', SIGNS)), new Promise(r => setTimeout(r, 4000))]); } catch {}

  const phone = matchMedia('(pointer:coarse)').matches, say = t => $('start').textContent = t;
  if (phone) setRoundness(.62);
  const textures = await loadTextures(phone ? 256 : 512, t => say(`재질 불러오는 중 ${Math.round(t * 100)}%`)); say('맵 짓는 중'); await new Promise(r => setTimeout(r, 30));

  const canvas = $('view'), renderer = makeRenderer(canvas);
  canvas.addEventListener('webglcontextlost', () => { try { game?.save(); } catch {} document.exitPointerLock?.(); $('hud').hidden = true; $('title').hidden = false; $('fresh').hidden = $('free').hidden = true; bootFail('화면이 멈췄습니다', '기기의 메모리가 부족해 3D 화면이 꺼졌습니다. 다른 앱과 탭을 닫고 다시 시도해 주세요. 진행은 저장되어 있습니다.'); });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(72, 1, .12, 900), sky = makeSky(), dusk = duskSky(), veil = new Veil();
  const hemi = new THREE.HemisphereLight(0xb4c4d8, 0x6a6668, 1), moon = new THREE.DirectionalLight(0xcfd8ff, 1);
  moon.position.set(-.5, 1, .75); scene.fog = new THREE.FogExp2(0, .003); scene.add(sky, dusk, hemi, moon); scene.environment = environment(renderer);

  mend(saved); mend(saved.state);
  const park = buildPark(), world = new CollisionWorld(park.terrain);
  for (const s of park.structures) for (const c of s.colliders) world.add(c);
  const locks = new LockSystem(park.gates, world);
  for (const [id, v] of Object.entries(saved.locks ?? {})) if (id in D.LOCKS) locks.set(id, v);
  const view = new ParkRenderer(park, locks, textures, veil); scene.add(view.root);
  const air = new Atmosphere(scene, camera, park, phone ? 512 : 1024, veil);
  const player = new Player(world, saved.pos ?? D.START), input = new Input(canvas, $('stick'), $('run'), stage);

  const still = matchMedia('(prefers-reduced-motion:reduce)').matches, sound = new SoundScape(park, world, locks, veil, { phone, still }); sound.load(); comfortPanel(sound.engine, c => { view.steady = air.steady = c.steady; }); const glass = new Lens(renderer);

  let torch = saved.torch ?? true, bright = !!saved.bright, mood = '', playing = false, game = null, panel = false, mapOpen = false, place = '', getting = false, t0 = 0, miniIn = 0;
  let lit = false; const setMood = n => { if (n === mood) return; mood = n; lit = true; const m = MOODS[n]; sky.userData.paint(m.low, m.high, m.night); scene.fog.color.set(m.low); scene.fog.density = m.fog; hemi.intensity = m.hemi; moon.intensity = m.moon; scene.environmentIntensity = m.env; };

  const map = new ParkMap($('map'), locks, f => { player.teleport(f.warp); showMap(false); });
  locks.onChange(() => { map.cache = null; });
  map.gates = park.gates; map.terrain = park.terrain; map.player = player;
  const layer = u => { map.under = u; $('ground').setAttribute('aria-pressed', !u); $('under').setAttribute('aria-pressed', u); map.draw();
    $('spots').replaceChildren(...D.FACILITIES.filter(f => !!f.under === u).map(f => { const b = document.createElement('button'); b.textContent = f.name; b.setAttribute('aria-current', f.name === place); b.onclick = () => map.go(f); return b; })); };
  const lockLabel = () => { const any = Object.keys(D.LOCKS).some(l => !locks.isSealed(l) && locks.isLocked(l)); $('all').textContent = any ? '잠금 구역 모두 열기' : '잠금 구역 모두 잠그기'; $('all').dataset.lock = any ? '' : '1'; };
  function showMap(v) { if (!playing || panel || v && game.trial !== null && game.mount || game?.frozen || v && game?.cine.locked || game?.gallery?.studio.on) return; if (v) game?.stopTape(); mapOpen = v; $('mapPanel').hidden = !v; $('hud').hidden = v; input.setEnabled(!v); $('goalBox').hidden = !game?.story; if (v) { lockLabel(); layer(player.body.y < -4); $('close').focus(); } else canvas.focus(); }
  const press = key => { if (playing && !mapOpen && !panel && !game.gallery?.studio.on) game.press(key); };
  const toggleBright = () => { if (game?.story) return; bright = !bright; $('light').setAttribute('aria-pressed', bright); };
  const toggleTorch = () => { if (game?.cine.locked) return; if (game?.story) { game.toggleTorch(); return; } torch = !torch; $('torch').setAttribute('aria-pressed', torch); };
  // CCTV나 옛 사진을 찍는 동안만 밝기를 바꾸고 멀리 있는 것까지 그린다. 돌려주는 함수를 부르면 원래대로 돌아온다
  const daylight = (name, near = null) => {
    const was = mood, T = air.torch.intensity, off = view.items.filter(([m, { center: c }]) => !m.visible && (!near || Math.hypot(c.x - near.x, c.z - near.z) < 70)).map(a => a[0]), hid = [air.rain, air.halo, air.pool, dusk, air.haloB, air.poolB, game.foe?.fig].filter(o => o?.visible), lamps = air.lights.map(l => l.intensity), back = game.culls.filter(c => !c.root.visible && !c.root.userData.off && (!c.when || c.when()) && (!near || Math.hypot(c.x - near.x, c.z - near.z) < 40)).map(c => c.root);
    const far = veil.u.value.z, ghost = name === 'gala'; veil.u.value.z = ghost ? 900 : -40; if (ghost) { dusk.visible = true; dusk.material.opacity = 1; dusk.position.set(0, 0, 0); } setMood(name); sky.position.set(0, 0, 0); air.torch.intensity = 0; for (const m of [...off, ...back]) m.visible = true; for (const o of hid) o.visible = false; if (!near) for (const l of air.lights) l.intensity = 0; const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    return () => { veil.u.value.z = far; if (ghost) dusk.visible = false; setMood(was); sky.position.copy(camera.position); air.torch.intensity = T; for (const m of [...off, ...back]) m.visible = false; for (const o of hid) o.visible = true; air.lights.forEach((l, i) => { l.intensity = lamps[i]; }); renderer.shadowMap.autoUpdate = auto; };
  };
  const pause = v => { panel = v; input.setEnabled(!v && playing); if (!v) { canvas.focus(); if (matchMedia('(pointer:fine)').matches && navigator.userActivation?.isActive) input.lockPointer(); } };
  // 처음부터 다시: 저장을 지우고 화면을 새로 연다
  const restart = () => { game.over = true; if (game.trial !== null) { next.set(game.trial); return location.reload(); } record.clear(); try { sessionStorage.setItem('starlight-new', '1'); } catch {} location.reload(); };
  veil.set(!saved.story && !record.read()); view.spin = veil.on ? .035 : 0;
  // 둘러보기에서 정상과 폐허를 바꾼다. 내가 선 자리에서부터 번진다
  const turn = () => { if (!playing || game.story || veil.job || player.body.y < -4) return; const on = veil.on; veil.to(on ? -40 : 900, still ? 1.5 : 9, { at: player.body, soft: 12, curve: on ? t => 1 - (1 - t) ** 2.2 : t => t ** 2.2 }); view.spin = on ? 0 : .035; $('turn').setAttribute('aria-pressed', !on); };
  const start = (story, state, trial) => { if (playing) return; ready(story, state, trial); play(); };
  const ready = (story, state, trial = null) => { if (story) { locks.reset(); for (const [id, v] of Object.entries(state?.locks ?? {})) if (id in D.LOCKS) locks.set(id, v); mend(state); player.teleport(state?.pos ?? D.START); bright = false; }
    game = new Game({ scene, camera, renderer, world, view, air, player, input, sound, locks, stage, map, park, phone, daylight, pause, restart, veil }, { story, state, trial, aim: CHAPTERS[trial]?.goal }); chapters.game = game; chapters.sync(); map.game = story ? game : null; game.warm = warm; window.starlight.game = game;
  };
  const play = () => {
    const story = game.story; $('turn').hidden = story; $('chapterBtn').hidden = story && game.trial === null; playing = true; $('title').hidden = true; $('hud').hidden = false; input.setEnabled(true); canvas.focus(); sound.start(); game.begin();
  };

  const enter = (story, fresh) => { if (phone && !stage.full) stage.enterFull(); if (matchMedia('(pointer:fine)').matches) input.lockPointer(); for (const b of ['start', 'fresh', 'free']) $(b).disabled = true; $(story ? 'start' : 'free').textContent = '준비하는 중'; sound.engine.start(); setTimeout(() => { if (fresh) record.clear(); prepare(story, fresh ? null : record.read(), $(story ? 'start' : 'free')).catch(fell); }, 40); };
  // 시작하기 전에 둘레의 물건과 셰이더를 준비한다. 준비하는 동안 3D 화면은 가려 둔다
  const prepare = async (story, state, btn, trial) => { ready(story, state, trial); getting = true; canvas.style.opacity = 0; if (story) player.applyTo(camera); try { await warm.ready({ foe: game.stalker, sound: sound.engine, draw: () => renderer.render(scene, camera), say: k => { if (btn) btn.textContent = `준비하는 중 ${Math.round(k * 100)}%`; } }); } catch (e) { console.warn('미리 준비하지 못했습니다', e); } getting = false; canvas.style.opacity = ''; t0 = performance.now(); play(); };
  $('start').onclick = () => enter(true); $('fresh').onclick = () => { if ($('fresh').dataset.sure) return enter(true, true); $('fresh').dataset.sure = 1; $('fresh').textContent = '저장된 진행을 지우고 새로 시작'; }; $('free').onclick = () => chapters.show(true);
  // 챕터 고르기 (play/chapters.js). 놀던 중에 다른 챕터를 고르면 화면을 새로 열고, 첫 화면의 단추로 바로 시작한다
  const chapters = new ChapterPanel({ toggle: v => { if (playing) { v && document.exitPointerLock?.(); pause(v); } }, pick: n => { if (playing) { game.save(); game.over = true; next.set(n); return location.reload(); } chapters.show(false); if (game) return; tryOut(n); } });
  const tryOut = n => { if (n === 'free') return enter(false); if (phone && !stage.full) stage.enterFull(); if (matchMedia('(pointer:fine)').matches) input.lockPointer(); for (const b of ['start', 'fresh', 'free']) $(b).disabled = true; $('start').textContent = '준비하는 중'; sound.engine.start(); setTimeout(() => prepare(true, stateOf(n), $('start'), n).catch(fell), 40); };
  $('chapterBtn').onclick = () => playing && !panel && !mapOpen && !game.frozen && !game.cine.locked && !game.gallery?.studio.on && !game.gallery?.evo && chapters.show(true);
  $('mapBtn').onclick = () => showMap(true); $('close').onclick = () => showMap(false); $('light').onclick = toggleBright; $('torch').onclick = toggleTorch; $('full').onclick = () => stage.toggleFull(); $('full').hidden = !stage.canFull; $('turn').onclick = turn;
  $('ground').onclick = () => layer(false); $('under').onclick = () => layer(true);
  $('all').onclick = () => { $('all').dataset.lock ? locks.reset() : locks.setAll(false); lockLabel(); map.draw(); };
  input.actions = { KeyM: () => showMap(!mapOpen), KeyE: () => chapters.open ? 0 : panel ? game.ui.close() : press('E'), KeyQ: () => press('Q'), KeyG: () => playing && !mapOpen && !panel && game.tosser.toss(), KeyR: () => press('R'), KeyI: () => playing && !mapOpen && game.story && game.ui.toggleBag(), Tab: () => playing && !mapOpen && game.story && game.ui.toggleBag(), KeyF: () => playing && !mapOpen && toggleTorch(), KeyB: () => playing && toggleBright(), KeyV: () => playing && !mapOpen && turn(), Escape: () => chapters.open ? chapters.show(false) : !$('calm').hidden ? calm(false) : panel ? game.ui.close() : mapOpen && showMap(false) };
  // 시네마틱 동안에는 멈춤 창 닫기와 소리 끄기 말고는 받지 않는다
  for (const [k, fn] of Object.entries(input.actions)) if (k !== 'Escape') input.actions[k] = () => game?.cine.locked || fn();
  $('light').setAttribute('aria-pressed', bright); $('torch').setAttribute('aria-pressed', torch);

  const soundUI = () => { const off = sound.muted || !sound.volume; $('sound').setAttribute('aria-pressed', off); $('sound').setAttribute('aria-label', off ? '소리 켜기' : '소리 끄기'); $('volume').value = off ? 0 : Math.round(sound.volume * 100); };
  const toggleSound = () => { if (sound.muted || !sound.volume) sound.setVolume(sound.volume || .9); else sound.mute(true); soundUI(); };
  $('sound').onclick = toggleSound; $('volume').oninput = e => { sound.setVolume(e.target.value / 100); soundUI(); }; input.actions.KeyN = () => playing && toggleSound(); soundUI();
  const credits = v => { $('credits').hidden = !v; if (v) { if (!$('creditText').textContent) fetch('sounds/CREDITS.txt').then(r => r.text()).then(t => { $('creditText').textContent = t.replace(/^#+ /gm, ''); }).catch(() => { $('creditText').textContent = '출처 파일을 열지 못했습니다.'; }); $('creditClose').focus(); } };
  for (const b of document.querySelectorAll('.credit:not(#calmBtn,#toSite)')) b.onclick = () => credits(true); $('creditClose').onclick = () => credits(false); const calm = v => { $('calm').hidden = !v; (v ? $('calmClose') : $('calmBtn')).focus({ preventScroll: true }); }; $('calmBtn').onclick = () => calm(true); $('calmClose').onclick = () => calm(false);

  let quality = phone ? 1.4 : 1.75, slow = 0, frames = 0;
  const resize = () => { renderer.setPixelRatio(Math.min(devicePixelRatio || 1, quality)); renderer.setSize(stage.w, stage.h, false); camera.aspect = stage.w / stage.h; camera.fov = camera.userData.fov = lens(camera.aspect); camera.updateProjectionMatrix(); if (mapOpen) map.draw(); };
  stage.onChange(resize); const warm = new Warm(renderer, scene, camera, view);

  function hud() {
    const p = player.body, under = p.y < -4;
    const f = D.FACILITIES.find(f => !!f.under === under && p.x >= f.area[0] && p.x <= f.area[2] && p.z >= f.area[1] && p.z <= f.area[3]), room = under ? null : roomAt(p.x, p.y + .5, p.z), name = room ? room.name || '???' : f?.name ?? D.FACILITIES.find(f => !f.under && p.y > -4 && Math.hypot(p.x - f.warp.x, p.z - f.warp.z) < 9)?.name ?? '산책로';
    if (name !== place) { place = name; $('place').textContent = name; $('place').classList.remove('new'); void $('place').offsetWidth; $('place').classList.add('new'); }
  }
  // 번개: 소리(weather)가 정한 세기만큼 하늘, 안개, 땅이 잠깐 밝아진다
  const FLASH = new THREE.Color(0x8c9cb8), WARM = new THREE.Color(0xffc4a8), WARM2 = new THREE.Color(0xc4b0e0), MIST = new THREE.Color(MOODS.gala.low); let dim = false;
  // dusk = 점프스케어가 주변을 어둡게 누르는 정도 (1이면 그대로)
  const lightning = (k, dusk = 1) => { dusk *= 1 - .5 * (game?.gloom ?? 0); const V = MOODS[mood].night ? veil.light : 0; if (!k && !lit && dusk > .999 && !dim && !V) return; lit = k > .001 || V > 0; dim = dusk <= .999; const m = MOODS[mood], G = MOODS.gala, S = m.night ? veil.sky : 0, L = (a, b, t) => a + (b - a) * t, a = lit && m.night ? k : 0; hemi.intensity = (L(m.hemi, G.hemi, V) + a * 2.6) * dusk; moon.intensity = (L(m.moon, G.moon, V) + a * 4.2) * dusk; moon.color.setHex(0xcfd8ff).lerp(WARM, V); hemi.color.setHex(0xb4c4d8).lerp(WARM2, V); scene.environmentIntensity = L(m.env, G.env, V) * dusk; scene.fog.density = L(m.fog, G.fog, S); scene.fog.color.set(m.low).lerp(MIST, S).lerp(FLASH, a * .42).multiplyScalar(dusk); sky.material.color.setScalar((1 + a * 14) * dusk); };
  const skyMix = d => { const S = MOODS[mood].night ? veil.sky : 0; dusk.visible = S > .002; dusk.material.opacity = S; dusk.material.color.setScalar(d); dusk.position.copy(camera.position); };
  function frame(dt, now) {
    const held = mapOpen || panel, lamp = game?.story ? game.torchOn : torch; if (game) game.lampOn = lamp; const lab = game?.gallery?.studio; if (lab?.on) { sound.update(dt, player.body, { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: player.yaw, pitch: 0 }, { hold: true, speed: 0 }); lab.frame(dt); return; } // 관찰 화면은 맵 대신 무대만 그린다
    if (playing && !held && !game.control(dt, input)) player.update(dt, input);
    if (playing) { player.applyTo(camera); game.moveCamera(camera, dt); if (!mapOpen) game.update(dt, camera); hud(); if ((miniIn -= dt) <= 0 && !held) { miniIn = .1; map.mini($('mini')); } }
    else { const a = Math.sin(still ? 0 : now * .00006) * .5; camera.position.set(Math.sin(a) * 26, 6.4, 70 + Math.cos(a) * 4); camera.lookAt(-34, 13, 0); }
    veil.update(dt, camera.position); view.update(dt, camera.position, bright); air.update(dt, { torch: lamp && playing, bright, still, power: game?.torchDim ?? 1 }); sky.position.copy(camera.position);
    setMood(playing && player.body.y < -4 && !bright ? 'under' : bright ? 'bright' : 'night');
    if (playing) sound.update(dt, player.body, { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: player.yaw, pitch: player.pitch }, { hold: held, speed: Math.hypot(player.vx, player.vz) });
    lightning(playing ? sound.flash : 0, (game?.scares.dusk ?? 1) * (game?.shade ?? 1)); skyMix(game?.scares.dusk ?? 1); if (held) return; renderer.render(scene, camera); if (playing) warm.update(dt); const warp = game?.scares.lens; if (warp) glass.draw(warp, now / 1000);
  }
  // 프레임이 느리면 해상도, 그리는 거리, 그림자를 단계적으로 낮춘다
  const steps = [() => { quality = 1.35; }, () => { view.reach = .75; quality = 1.15; }, () => { air.torch.shadow.intensity = 0; air.torch.shadow.autoUpdate = false; Actor.fur = false; }, () => { view.reach = .55; quality = .95; }, () => { quality = .75; }];
  const adapt = ms => { if (ms > 400) return; slow += ms; if (++frames < 80) return; if (slow / frames > 25 && steps.length) { steps.shift()(); resize(); } slow = frames = 0; };
  const tick = now => { if (getting) return; if (playing && !mapOpen && !panel && !game.gallery?.studio.on) !game.scares.scene && adapt(now - t0); const dt = Math.min(.05, (now - t0) / 1000); t0 = now; try { frame(dt, now); } catch (e) { if (!oops.has(e.message)) { oops.add(e.message); console.error(e); } } }; const oops = new Set();   // 한 번의 오류로 화면이 영영 멈추지 않게 한다
  renderer.setAnimationLoop(tick);

  const old = record.read(); $('start').disabled = false; $('start').textContent = old ? '이어하기' : '이야기 시작'; $('fresh').hidden = !old; $('free').hidden = false;
  window.claude?.hot?.snapshot?.(() => ({ playing: playing && !game?.over, story: !!game?.story, trial: game?.trial ?? null, state: game?.story ? structuredClone(game.snapshot()) : null, bright, torch, locks: { ...locks.state }, pos: { x: player.body.x, y: player.body.y, z: player.body.z, yaw: player.yaw } }));
  // 콘솔이나 이후 시스템에서 쓸 수 있는 진입점
  window.starlight = { THREE, scene, camera, renderer, park, world, locks, player, input, view, air, veil, sound, frame, stage, data: D, start, prepare, warm, chapters };
  let again = false; try { again = !!sessionStorage.getItem('starlight-new'); sessionStorage.removeItem('starlight-new'); } catch {}
  const chosen = next.take(); if (chosen !== null && !saved.playing) { $('start').textContent = chosen === 'free' ? '맵 둘러보기 시작' : `${label(chosen)} 시작`; $('start').onclick = () => tryOut(chosen); $('fresh').hidden = true; $('free').textContent = '다른 챕터 고르기'; }
  if (saved.playing && !again) prepare(!!saved.story, saved.state, $('start'), saved.trial ?? null); addEventListener('pagehide', () => game?.save()); document.addEventListener('visibilitychange', () => document.hidden && playing && game.save());
}

// 사이트에서 입장할 때까지 기다린다. 하던 게임이 있으면(새 버전으로 바뀐 경우) 바로 이어 간다
const go = async s => { if (s?.playing) self.enterSite?.(); await self.entered; return open(s); };
const fell = e => { console.error(e); const gl = /webgl|context/i.test(e?.message ?? ''); bootFail(gl ? '3D 화면을 열 수 없습니다' : '게임을 여는 중 문제가 생겼습니다', gl ? '이 브라우저에서 3D(WebGL)가 꺼져 있거나 지원되지 않습니다. 크롬이나 사파리 최신 버전에서 열어 주세요. PC라면 브라우저 설정의 하드웨어 가속을 켜 주세요.' : '다른 앱과 탭을 닫고 다시 시도해 주세요.'); };
const open = s => boot(s ?? {}).catch(fell);
window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(window.claude?.hot?.data);
