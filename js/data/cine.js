// 시네마틱의 컷. 사건마다 다르게 짰다.
//   from: 조작이 잠기는 상태, to: 이 상태에 닿으면 끝, hold: 이 상태부터는 주인공도 세워 둔다
//   컷: at 그 상태에서 몇 초 뒤, rel 방향 기준('p' 플레이어 쪽, 'f' 몬스터 정면, 'o' c에서 바깥쪽), az 벌어진 각,
//       d 거리, y 카메라 높이, ly 바라보는 높이 (d·y·ly는 몬스터 키의 배수. on을 쓰면 미터),
//       low 플레이어 발에서 몇 미터(올려다볼 때), va·vd·vy 흐르는 속도, fov 화각 배수, roll 기울기, b 이어지는 시간(0 = 끊어 바꿈)
const P = (az, d, y, ly, o) => ({ at: 0, rel: 'p', az, d, y, ly, ...o });
const F = (az, d, y, ly, o) => ({ at: 0, rel: 'f', az, d, y, ly, ...o });
const O = (c, az, d, y, ly, o) => ({ at: 0, rel: 'o', c, az, d, y, ly, ...o });
const MERRY = [0, 0];
// 별똥별 떨어지기: 탑 밑과 좌석 높이
const tower = a => a.at(0), seat = a => a.at(a.tower.h);
const cannon = a => a.m?.live ? null : { x: 189, y: 4.12, z: 24 };

export const CINE = {
  // 래빗: 눈이 마주치고, 판을 따라 돌고, 음악이 늘어지고, 바닥에서 올려다본다
  orgel: { from: 'EYE_CONTACT', to: 'SLIPPING_AWAY', shots: {
    EYE_CONTACT: [F(.3, 1.6, .85, .8, { fov: .8, vd: -.12 })],
    WAVING: [F(.6, 1.6, .75, .7, { va: -.05, b: 0 }), F(-.55, 1.5, .95, .85, { at: 4.5, fov: .85, b: 0 })],
    MUSIC_SLOWING: [O(MERRY, .2, 1.6, .35, .7, { vy: .05, b: 0 }), O(MERRY, -.35, 1.7, .75, .75, { at: 5, vd: -.06, b: 0 })],
    LIGHTS_OUT: [O(MERRY, 0, 1.3, .8, .82, { fov: .75, b: 0 })],
    CLIMBING_DOWN: [O(MERRY, .9, 2.2, .14, .36, { vy: .1 })],
    TILTED_STARE: [F(0, 1.9, .75, .85, { vd: -.25, roll: .07 })],
    FIRST_RUN: [F(.18, 2.3, .35, .7, { b: .8 })],
  } },
  // 스타페이스: 아래에서 긴 망원으로 올려다보고, 머리에 바짝 붙고, 옆에서 걸어 나오는 것을 잡는다
  aloft: { from: 'DESCENDING', to: 'FIRST_PURSUIT', shots: {
    DESCENDING: [F(.55, 4, .2, .7, { fov: .8, vd: -.1 }), F(.25, 2.3, .7, .75, { at: 5, fov: .85 })],
    AT_THE_BOTTOM: [P(-.25, 2.4, .6, .6, { vd: -.14 })],
    HEAD_TURN: [P(0, 1.3, .9, .88, { fov: .7 }), P(.85, 1.9, .75, .84, { at: 3, va: -.12, fov: .8 })],
    STEP_OUT: [P(1.25, 3, .22, .55), F(.6, 2.6, .5, .6, { at: 2.2 })],
    PLATFORM_STARE: [F(0, 1.8, .85, .9, { vd: -.2, fov: .85 })],
  } },
  // 뭉치: 탑 전체, 좌석의 안전바, 올라가는 좌석을 바닥에서, 내려앉는 실루엣
  meet: { from: 'STRANGE_SOUND', to: 'FIRST_CHASE', shots: {
    STRANGE_SOUND: [P(0, 13, 0, 4, { on: tower, low: 1, va: .025 }), P(.8, 6, 0, 1.1, { at: 2.8, on: tower, low: .8, fov: .85 })],
    SEAT_MOVED: [P(-.65, 5.6, 0, 1, { on: tower, low: 2.3, va: .1 })],
    LIGHTS_BROKEN: [P(.3, 9, 0, 1, { on: seat, low: .6, vd: .2, fov: 1.05 }), P(-.1, 4.6, 0, .8, { at: 5, on: seat, low: .4, fov: 1.15, b: 1.6 })],
    SILHOUETTE: [P(.25, 4.6, 0, .5, { low: 1.1, fov: .72 })],
    NOTICED: [F(.25, 2.1, .7, .75, { vd: -.1 })],
  } },
  // 여럿이: 어둠 속을 위에서, 옆으로 훑고, 얼굴, 관절, 낮게 물러나며
  exhibit: { from: 'LIGHTS_OUT', to: 'FIRST_CHASE', shots: {
    LIGHTS_OUT: [P(0, 3, 1.55, .4, { vd: -.1, fov: 1.05 })],
    ALL_STARE: [P(1.1, 2.5, .55, .6, { va: -.3 })],
    SILENCE: [F(0, 1.05, .85, .85, { fov: .75, b: 0 })],
    WAKING: [F(-.7, 1.8, .6, .7, { va: .2 })],
    STEPPED_DOWN: [F(.22, 2.3, .18, .6, { fov: .95 })],
  } },
  // 목화: 잔 위에서 내려다보고, 솟는 목을 밑에서, 옆모습, 다가오는 얼굴
  teacup: { from: 'RIDE_STOPPED', to: 'FIRST_CHASE', shots: {
    RIDE_STOPPED: [P(0, 1.8, 1.9, .4, { fov: .95 })],
    LIGHTS_FLICKER: [F(.5, 2, .22, .95, { vy: .12 })],
    STEP_DOWN: [P(1.4, 2.8, .7, .65)],
    NOTICED: [F(-.12, 2.2, .8, .85, { vd: -.12, roll: -.08 })],
  } },
  // 빙글이: 무대를 내려다보고, 광대를 돌며, 포구와 비행과 착지
  launch: { from: 'SHOW_STARTED', to: 'FIRST_CHASE', shots: {
    SHOW_STARTED: [P(0, 11, 0, 1.7, { on: cannon, low: 3, vd: -.45 }), P(.6, 6, 0, 1.4, { at: 3, on: cannon, low: 1 })],
    REVEALED: [F(.3, 2.4, .45, .65, { vd: -.14 })],
    BOARDING: [P(.9, 3.2, .6, .6, { va: -.05 })],
    LOADED: [P(-.55, 3.2, 1.5, .4, { vd: -.2 })],
    FIRED: [P(.25, 4.2, 0, .5, { low: 1.3, fov: .9, b: .5 })],
    IN_FLIGHT: [P(.25, 4.2, 0, .5, { low: 1.3, fov: .9 })],
    LANDED: [F(.25, 1.8, .25, .7, { vd: -.08 })],
  } },

  // ── 장치로 공격하는 장면 ── 변이하는 동안은 evolve.js의 카메라가 이어받는다
  waltz: { from: 'PANEL_OPERATED', to: 'RABBIT_CHASE', hold: 'RABBIT_STAGE_4', shots: {
    PANEL_OPERATED: [O(MERRY, .7, 2, 1.15, .6, { va: -.12 })],
    SPECIAL_EVENT: [O(MERRY, 0, 2, .6, .7, { fov: .85, vd: -.1 }), O(MERRY, -.8, 2.5, .22, .75, { at: 2.4 })],
  } },
  plunge: { from: 'FERRIS_WHEEL_SPECIAL_TRIGGERED', to: 'STARFACE_ENRAGED_CHASE', hold: 'STARFACE_MUTATION_STAGE_4', shots: {
    FERRIS_WHEEL_SPECIAL_TRIGGERED: [P(.3, 4.2, .8, .6, { fov: .75 })],
    STARFACE_FALLING: [P(.55, 6, 0, .5, { low: 1.2, b: .7 })],
  } },
  crush: { from: 'PANEL_OPERATED', to: 'CHASE', hold: 'STAGE_4', shots: {
    PANEL_OPERATED: [P(1.3, 3.4, .85, .5)],
    SPECIAL_EVENT: [P(.45, 2.5, 1.4, .5, { vd: -.07 }), P(-.95, 2.1, .28, .55, { at: 4 }), P(0, 3.4, .65, .6, { at: 7.4 })],
  } },
  rail: { from: 'PANEL_OPERATED', to: 'CHASE', hold: 'STAGE_4', shots: {
    PANEL_OPERATED: [P(0, 2.8, .9, .5, { vd: .12 })],
    TRAIN_COMING: [P(1.45, 3, .22, .5)],
    TRAIN_IMPACT: [P(.8, 4.6, .8, .4, { b: .35 })],
    COLLAPSED: [P(-.5, 2.3, .95, .2, { vd: -.1 })],
  } },
  pincer: { from: 'CLAW_OPERATED', to: 'CHASE', hold: 'STAGE_4', shots: {
    CLAW_OPERATED: [P(.6, 2.6, .18, 1.15, { fov: 1.05 })],
    GRABBED: [P(-.7, 3, .75, .75, { va: .18 })],
    DISMANTLED: [P(.1, 2.3, .22, .2)],
  } },
  clock: { from: 'CLOCK_OPERATED', to: 'CHASE', hold: 'STAGE_4', shots: {
    CLOCK_OPERATED: [P(1.45, 3.6, .7, .8)],
    STRUCK: [P(.5, 2, .7, .7, { b: .25, roll: .1 })],
    COLLAPSED: [P(-.3, 1.8, 1.6, .15, { vd: .1 })],
  } },
};
