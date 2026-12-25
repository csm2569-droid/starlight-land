// Starlight Land 배치 데이터. 맵을 바꿀 때는 대부분 이 파일만 고치면 됩니다.
// 단위: 미터. x+ = 동쪽, z+ = 남쪽(정문), y+ = 위. yaw 0 = 북쪽을 바라봄.
// 3D 모델, 충돌 판정, 지도 화면이 모두 이 데이터에서 만들어집니다.

// 높이가 있는 항목은 [x, z, y] 또는 y 값을 갖고, 지형은 이 높이에 맞춰 자동으로 다듬어집니다 (world/terrain.js).

export const BOUNDS = { x0: -280, x1: 280, z0: -260, z1: 330 };
export const PARKING = { x0: -140, x1: 140, z0: 260, z1: 330 };       // 정문 밖 주차장. z 260 남쪽은 이 범위만 존재
export const UNDER = { floor: -8, ceil: -2 };                         // 지하 별빛관 높이
export const TERRACE = { x0: -62, x1: 62, z0: -234, z1: -128, top: 14 }; // 별빛성 언덕 (공원에서 가장 높은 곳)
export const START = { x: 0, z: 296, yaw: 0 };

// 지하로 내려가는 구멍. x0..z1 = 지표에 뚫린 부분, shaft = 땅속 경사로 전체
export const HOLES = [
  { id: 'castle_shaft',  x0: -4,  x1: 4,   z0: -196, z1: -184, top: 14, shaft: { x0: -4, x1: 4, z0: -196, z1: -152 } },
  { id: 'factory_shaft', x0: 123, x1: 141, z0: -129, z1: -123, top: 2,  shaft: { x0: 123, x1: 141, z0: -129, z1: -123 } },
];

// 잠금 그룹. 나중에 열쇠나 이벤트에서 locks.unlock('train')처럼 호출합니다.
export const LOCKS = {
  castle:    { name: '별빛성', locked: true },
  castle_side: { name: '별빛성 옆문', locked: true },                 // 정상일 때는 정면만 열린다. 별빛성 열쇠로 함께 풀린다
  train:     { name: '유령 열차 구역', locked: true },
  factory:   { name: '장난감 공장 구역', locked: true },
  staff:     { name: '직원 전용 구역', locked: true },
  starlight: { name: '지하 별빛관', locked: true },
  arcade:    { name: '오락실 정면 셔터', locked: true },
  north:     { name: '북쪽 산책로 바리케이드', locked: true },
  main:      { name: '정문', locked: false },
  outside:   { name: '공원 바깥 출입구', locked: true, sealed: true }, // 바깥 맵이 없어 항상 닫힘
};

// 시설 목록. area = 구역 판정 범위(x0, z0, x1, z1), warp = 지도에서 이동할 위치
export const FACILITIES = [
  { id: 'gate',     name: '정문 및 매표소',   x: 0,    z: 232,  area: [-60, 204, 60, 262],     warp: { x: 0, z: 252, yaw: 0 } },
  { id: 'parking',  name: '주차장',           x: 0,    z: 298,  area: [-140, 262, 140, 330],   warp: { x: 0, z: 296, yaw: 0 } },
  { id: 'parade',   name: '중앙 광장',    x: 0,    z: 120,  area: [-62, 86, 62, 154],      warp: { x: 0, z: 149, yaw: 0 } },
  { id: 'carousel', name: '회전목마 광장',    x: 0,    z: 0,    area: [-50, -50, 50, 50],      warp: { x: 0, z: 42, yaw: 0 } },
  { id: 'wheel',    name: '대관람차',         x: -168, z: 5,    area: [-250, -45, -124, 56],   warp: { x: -124, z: 2, yaw: Math.PI / 2 } },
  { id: 'circus',   name: '서커스장',         x: 178,  z: 20,   area: [128, -40, 256, 76],     warp: { x: 126, z: 12, yaw: -Math.PI / 2 } },
  { id: 'haunted',  name: '귀신의 집',        x: -175, z: 142,  area: [-214, 88, -89, 188],    warp: { x: -91, z: 94, yaw: 1.2 } },
  { id: 'arcade',   name: '폐쇄 오락실',      x: 160,  z: 130,  area: [66, 82, 212, 170],      warp: { x: 107, z: 130, yaw: -Math.PI / 2 } },
  { id: 'doll',     name: '인형의 집',        x: 130,  z: -70,  area: [84, -100, 166, -40],    warp: { x: 80, z: -63, yaw: -Math.PI / 2 } },
  { id: 'train',    name: '유령 열차',        x: -175, z: -150, area: [-258, -238, -95, -82],  warp: { x: -90, z: -130, yaw: Math.PI / 2 } },
  { id: 'factory',  name: '장난감 공장',      x: 185,  z: -172, area: [108, -240, 264, -102],  warp: { x: 100, z: -175, yaw: -Math.PI / 2 } },
  { id: 'staff',    name: '직원 관리실',      x: 215,  z: 210,  area: [160, 172, 262, 244],    warp: { x: 153, z: 208, yaw: -Math.PI / 2 } },
  { id: 'castle',   name: '별빛성',           x: 0,    z: -185, area: [-84, -238, 80, -78],    warp: { x: 0, z: -80, yaw: 0 } },
  { id: 'starlight', name: '지하 별빛관',     x: 0,    z: -100, under: true, area: [-105, -200, 142, -50], warp: { x: 0, y: -8, z: -60, yaw: 0 } },
];

// ── 지형 ─────────────────────────────────────────────
// 자연 지형의 언덕 [x, z, 반지름, 높이(음수는 웅덩이)]. 도로와 광장 옆에서는 자동으로 완만해집니다
export const NATURAL = 2.6;
export const MOUNDS = [
  [100, -20, 22, 6], [-62, -58, 18, 5], [-128, -92, 16, 4], [-238, 96, 34, 6], [-236, 165, 22, 5], [-246, -62, 22, 6], [236, 104, 32, 7], [228, -66, 32, 8], [-178, 216, 34, 7],
  [-74, 218, 26, 6], [84, 192, 24, 6], [-60, 60, 18, 5], [58, 58, 18, 4], [112, 14, 14, 4], [-110, 14, 14, 3], [150, -28, 14, 4], [-228, 40, 18, 4], [110, 232, 22, 5], [-104, 160, 14, 4], [190, 84, 22, 5],
];
export const PONDS = [{ id: 'pond', x: -142, z: 77, rx: 38, rz: 11, bed: -.4, water: 1.4 }];

// 인공 암벽. 단단한 바위 줄. pts를 따라 놓입니다
export const ROCKS = [
  { id: 'rocks_castle_w', r: 2.6, h: 11, pts: [[-65, -126], [-65, -191]] }, { id: 'rocks_castle_nw', r: 2.6, h: 9, pts: [[-65, -213], [-64, -236], [-20, -237], [40, -237], [64, -235]] },
  { id: 'rocks_castle_front_w', r: 2.8, h: 9, pts: [[-62, -125], [-16, -125]] }, { id: 'rocks_castle_front_e', r: 2.4, h: 8, pts: [[16, -125], [44, -125]] },
  { id: 'rocks_haunted', r: 2.8, h: 6, pts: [[-212, 101], [-172, 102]] }, { id: 'rocks_wheel', r: 2.6, h: 5, pts: [[-226, -46], [-206, -52], [-186, -50]] },
  { id: 'rocks_tunnel_n', r: 2.8, h: 8, pts: [[-128, -65.8], [-94, -66.8]] }, { id: 'rocks_tunnel_s', r: 2.8, h: 8, pts: [[-128, -53.8], [-94, -55]] },
  { id: 'rocks_doll', r: 2.2, h: 5, pts: [[172, -96], [172, -70]] },
];

// 광장과 부지: 평평하게 다진 바닥. r이 있으면 원형. kind 'lot'은 아스팔트, 'plot'은 놀이기구 예정 부지
export const PLAZAS = [
  { id: 'parking_lot',    x: 0,    z: 296,  w: 270, d: 64, y: 0, kind: 'lot' },
  { id: 'ticket_plaza',   x: 0,    z: 235,  w: 104, d: 48, y: 0 },
  { id: 'entry_plaza',    x: 0,    z: 184,  w: 90,  d: 26, y: 2 },
  { id: 'parade_plaza',   x: 0,    z: 120,  w: 120, d: 64, y: 2 },
  { id: 'carousel_plaza', x: 0,    z: 0,    r: 48, y: 3 },
  { id: 'castle_court',   x: 0,    z: -91,  w: 76,  d: 26, y: 6 },
  { id: 'wheel_plaza',    x: -168, z: 5,    r: 42, y: 6 },
  { id: 'circus_plaza',   x: 178,  z: 20,   r: 46, y: 4 },
  { id: 'haunted_plaza',  x: -138, z: 141,  w: 26,  d: 24, y: 1.5 },
  { id: 'arcade_plaza',   x: 118.5, z: 130, w: 27,  d: 44, y: 2 },
  { id: 'doll_garden',    x: 100,  z: -70,  w: 28,  d: 54, y: 5 },
  { id: 'train_plaza',    x: -113, z: -130, w: 34,  d: 46, y: 3 },
  { id: 'factory_yard',   x: 127,  z: -175, w: 34,  d: 50, y: 2 },
  { id: 'staff_yard',     x: 182,  z: 208,  w: 34,  d: 44, y: 0 },
  { id: 'storage_yard',   x: 236,  z: 234,  w: 44,  d: 16, y: 0, kind: 'lot' },
  { id: 'backstage_yard', x: 240,  z: 20,   w: 26,  d: 44, y: 4, kind: 'lot' },
  // 갈림길과 쉼터
  { id: 'fork_east',      x: 88,   z: 84,   r: 12, y: 2.4 },
  { id: 'fork_west',      x: -88,  z: 84,   r: 12, y: 2.4 },
  { id: 'rest_west',      x: -60,  z: -104, r: 8,  y: 5 },
  { id: 'rest_north_w',   x: -88,  z: -249, r: 8,  y: 3 },
  { id: 'rest_loop_w',    x: -250, z: 160,  r: 8,  y: 4 },
  { id: 'rest_loop_e',    x: 262,  z: -60,  r: 8,  y: 5 },
  { id: 'rest_se',        x: 118,  z: 180,  r: 9,  y: 2 },
  // 놀이기구 예정 부지
  { id: 'ride_plot_nw',   x: -92,  z: -30,  r: 12, y: 4, kind: 'plot' },
  { id: 'ride_plot_w',    x: -98,  z: 36,   r: 11, y: 4, kind: 'plot' },
  { id: 'ride_plot_e',    x: 94,   z: 42,   r: 11, y: 3.6, kind: 'plot' },
  { id: 'ride_plot_se',   x: 212,  z: 84,   r: 12, y: 4, kind: 'plot' },
  { id: 'ride_plot_n',    x: 212,  z: -72,  r: 13, y: 5, kind: 'plot' },
];

// ── 도로 ─────────────────────────────────────────────
// avenue(대로) > road(주요 도로) > path(보행로). service는 화물과 관리용. pts = [x, z, y], curve = 부드럽게 휘어짐
// rail = 난간을 세울 쪽 (1 = 진행 방향 오른쪽, -1 = 왼쪽), lane = 양옆 높은 돌담
export const ROADS = [
  { id: 'avenue_ticket',  kind: 'avenue', w: 18, pts: [[0, 214, 0], [0, 206, 0], [0, 194, 2]] },
  { id: 'avenue_parade',  kind: 'avenue', w: 18, pts: [[0, 90, 2], [0, 46, 3]] },
  { id: 'avenue_castle',  kind: 'avenue', w: 16, pts: [[0, -46, 3], [0, -80, 6]] },
  { id: 'gate_drive',     kind: 'avenue', w: 16, pts: [[0, 270, 0], [0, 254, 0]] },
  { id: 'road_wheel',     kind: 'road', w: 10, curve: true, pts: [[-46, 0, 3], [-72, 4, 3.8], [-100, 6, 5], [-128, 2, 6]] },
  { id: 'road_circus',    kind: 'road', w: 10, curve: true, pts: [[46, 0, 3], [74, -2, 3.2], [104, 0, 3.7], [134, 10, 4]] },
  { id: 'road_haunted',   kind: 'road', w: 9,  curve: true, pts: [[-32, 32, 3], [-58, 50, 2.8], [-88, 84, 2.4]] },
  { id: 'road_arcade',    kind: 'road', w: 9,  curve: true, pts: [[32, 32, 3], [58, 50, 2.8], [88, 84, 2.4], [108, 114, 2]] },
  { id: 'road_parade_circus', kind: 'road', w: 12, curve: true, pts: [[63, 101, 2], [88, 84, 2.4], [116, 58, 3.2], [144, 44, 4]] },
  { id: 'road_parade_west',   kind: 'road', w: 8,  pts: [[-63, 101, 2], [-88, 84, 2.4]] },
  { id: 'road_train',     kind: 'road', w: 10, curve: true, pts: [[-32, -32, 3], [-56, -58, 3.4], [-78, -88, 3.6], [-86, -130, 3], [-100, -130, 3]] },
  { id: 'road_doll',      kind: 'road', w: 8,  curve: true, pts: [[32, -32, 3], [56, -46, 4], [72, -60, 4.7], [90, -66, 5]] },
  // 별빛성으로 오르는 굽은 길
  { id: 'castle_ring',    kind: 'path', w: 5, curve: true, rail: 1, pts: [[32, -101, 6], [50, -115, 7.5], [69, -132, 9.5], [73, -160, 12], [72, -184, 14], [60, -192, 14]] },
  // 귀신의 집: 좁고 꺾인 진입로와 뒤편 관리 통로
  { id: 'haunted_lane',   kind: 'path', w: 3.6, lane: true, pts: [[-92, 92, 2.4], [-105, 100, 2.2], [-105, 112, 2], [-95, 120, 1.8], [-97, 131, 1.6], [-112, 134, 1.5], [-114, 141, 1.5], [-128, 142, 1.5]] },
  { id: 'haunted_back',   kind: 'path', w: 3, pts: [[-146, 110, 2.2], [-198, 114, 2], [-206, 122, 2], [-206, 164, 1.6], [-198, 176, 1.4], [-146, 178, 1.2], [-137, 172, 1.2], [-137, 150, 1.5]] },
  { id: 'link_haunted_gate',  kind: 'path', w: 4.5, curve: true, pts: [[-137, 172, 1.2], [-134, 194, 1], [-112, 208, .6], [-76, 226, .2], [-48, 228, 0]] },
  { id: 'link_pond_haunted',  kind: 'path', w: 4.5, pts: [[-142, 98, 3], [-146, 112, 2.2], [-140, 134, 1.5]] },
  { id: 'link_wheel_pond',    kind: 'path', w: 4.5, pts: [[-152, 42, 6], [-142, 56, 5.2]] },
  { id: 'link_fork_pond',     kind: 'path', w: 4, curve: true, pts: [[-98, 88, 2.4], [-118, 100, 2.8], [-142, 100, 3]] },
  // 시설끼리 잇는 연결 통로
  { id: 'link_circus_arcade', kind: 'path', w: 4.5, curve: true, pts: [[156, 58, 4], [146, 78, 3], [140, 96, 2.2], [126, 111, 2]] },
  { id: 'link_doll_circus',   kind: 'path', w: 4.5, curve: true, pts: [[158, -60, 5], [174, -54, 5], [184, -42, 4.4], [182, -24, 4]] },
  { id: 'doll_walk',          kind: 'path', w: 3, curve: true, pts: [[112, -47, 5], [136, -45.5, 5], [157, -50, 5], [160, -70, 5], [157, -92, 5], [136, -94.5, 5], [112, -93, 5]] },
  { id: 'link_wheel_train',   kind: 'path', w: 4.5, pts: [[-150, -30, 6], [-150, -40, 6]] },
  { id: 'link_bridge_train',  kind: 'path', w: 4.5, curve: true, pts: [[-150, -80, 3.6], [-150, -96, 3], [-124, -112, 3]] },
  { id: 'link_castle_train',  kind: 'path', w: 4.5, curve: true, pts: [[-36, -94, 6], [-60, -104, 5], [-83, -106, 3.4]] },
  { id: 'castle_back_west',   kind: 'path', w: 4.5, curve: true, pts: [[-86, -130, 3], [-91, -160, 3], [-89, -205, 3.6], [-88, -249, 3]] },
  { id: 'castle_side',        kind: 'path', w: 5, pts: [[-89, -205, 3.6], [-85, -205, 3.6]] },
  { id: 'shop_alley_e',       kind: 'path', w: 4, pts: [[58, 124, 2], [86, 124, 2], [108, 127, 2]] },
  { id: 'shop_alley_e2',      kind: 'path', w: 3, pts: [[88, 150, 2], [88, 92, 2.4]] },
  { id: 'shop_alley_w',       kind: 'path', w: 3.5, pts: [[-58, 128, 2], [-85, 128, 2], [-85, 92, 2.4]] },
  { id: 'back_lane_w',        kind: 'path', w: 4, curve: true, pts: [[-43, 184, 2], [-68, 178, 2], [-92, 196, 1.4], [-112, 208, .6]] },
  { id: 'back_lane_e',        kind: 'path', w: 4, curve: true, pts: [[43, 184, 2], [70, 172, 2], [94, 172, 2], [118, 180, 2]] },
  { id: 'back_lane_e2',       kind: 'path', w: 4, pts: [[118, 180, 2], [118, 150, 2]] },
  // 대로 밑 지하보도
  { id: 'underpass',          kind: 'path', w: 5, pts: [[-58, 142, 2], [-50, 160, .8], [-20, 162, -2.5], [20, 162, -2.5], [50, 160, .8], [58, 142, 2]] },
  { id: 'underpass_w',        kind: 'path', w: 3.5, pts: [[-52, 159, .9], [-68, 178, 2]] },
  { id: 'underpass_e',        kind: 'path', w: 3.5, pts: [[52, 159, .9], [70, 172, 2]] },
  // 외곽 순환 산책로 (관리 통로 겸용). 지형을 따라 오르내리며 휜다
  { id: 'loop_south_west', kind: 'path', w: 5, curve: true, pts: [[-50, 240, 0], [-84, 247, .8], [-124, 246, 1.6], [-190, 240, 3], [-230, 248, 2.6], [-262, 246, 2]] },
  { id: 'loop_west',       kind: 'path', w: 5, curve: true, rail: 0, pts: [[-262, 246, 2], [-262, 205, 3], [-250, 160, 4], [-264, 118, 5], [-250, 62, 6.4], [-262, 10, 8], [-264, -30, 8], [-262, -66, 6], [-269, -92, 4], [-269, -170, 3], [-268, -250, 2]] },
  { id: 'loop_north',      kind: 'path', w: 5, curve: true, pts: [[-268, -250, 2], [-180, -248, 3], [-88, -249, 3], [0, -250, 4], [92, -250, 3], [180, -251, 2], [269, -250, 2]] },
  { id: 'loop_east',       kind: 'path', w: 5, curve: true, pts: [[269, -250, 2], [271, -170, 2.4], [270, -100, 3], [262, -60, 5], [270, -10, 5], [262, 60, 5], [270, 100, 4], [256, 140, 3], [270, 178, 1], [270, 250, 0]] },
  { id: 'loop_south_east', kind: 'path', w: 5, curve: true, pts: [[270, 250, 0], [200, 251, 0], [122, 250, 0], [50, 240, 0]] },
  { id: 'loop_to_wheel',   kind: 'path', w: 4.5, curve: true, pts: [[-262, 10, 8], [-238, 18, 7], [-208, 10, 6]] },
  { id: 'loop_to_circus',  kind: 'path', w: 4.5, curve: true, pts: [[262, 60, 5], [240, 62, 4.6], [216, 44, 4]] },
  { id: 'loop_to_plot_n',  kind: 'path', w: 4, curve: true, pts: [[262, -60, 5], [254, -60, 5], [238, -70, 5], [212, -72, 5]] },
  { id: 'plot_n_circus',   kind: 'path', w: 4, curve: true, pts: [[212, -72, 5], [206, -44, 4.6], [200, -20, 4]] },
  { id: 'loop_to_plot_se', kind: 'path', w: 4, pts: [[268, 98, 4], [240, 92, 4], [212, 84, 4], [198, 60, 4]] },
  // 막다른 길
  { id: 'dead_end_west',   kind: 'path', w: 4, deadEnd: true, pts: [[-262, 205, 3], [-220, 205, 3]] },
  { id: 'dead_end_circus', kind: 'path', w: 4.5, deadEnd: true, pts: [[184, -42, 4.4], [190, -60, 4], [190, -100, 2.6], [190, -122, 2]] },
  { id: 'arcade_alley',    kind: 'path', w: 4.5, deadEnd: true, pts: [[118, 150, 2], [118, 161, 2], [200, 161, 2], [200, 108, 2]] },
  { id: 'alley_to_staff',  kind: 'path', w: 4, pts: [[200, 161, 2], [200, 172, 1.2], [200, 192, 0], [190, 206, 0]] },
  { id: 'link_staff_gate', kind: 'service', w: 7, curve: true, pts: [[50, 230, 0], [92, 216, 0], [130, 208, 0], [170, 208, 0]] },
  { id: 'staff_entrance_road', kind: 'service', w: 6, pts: [[122, 268, 0], [122, 210, 0]] },
  // 공장으로 가는 화물 도로
  { id: 'road_factory',    kind: 'service', w: 7, curve: true, pts: [[36, -90, 6], [70, -93, 5.4], [90, -112, 4.4], [97, -142, 3], [97, -175, 2], [114, -175, 2]] },
  { id: 'castle_back_east', kind: 'service', w: 5, curve: true, pts: [[97, -175, 2], [93, -212, 2.6], [92, -250, 3]] },
  { id: 'factory_cargo',   kind: 'service', w: 9, pts: [[128, -152, 2], [128, -140, 2], [152, -140, 2], [196, -140, 2], [200, -112, 2], [250, -108, 2], [276, -112, 2.8]] },
  { id: 'factory_down_road', kind: 'service', w: 5, pts: [[150, -140, 2], [150, -126, 2], [142, -126, 2]] },
  { id: 'factory_loading', kind: 'service', w: 6, pts: [[185, -140, 2], [185, -149, 2]] },
  { id: 'factory_store_road', kind: 'service', w: 5, pts: [[198, -126, 2], [209, -126, 2]] },
  { id: 'factory_north',   kind: 'service', w: 6, pts: [[127, -198, 2], [127, -233, 2], [246, -233, 2]] },
  { id: 'backstage_road',  kind: 'service', w: 5, pts: [[250, 20, 4], [268, 20, 5]] },
  { id: 'storage_road',    kind: 'service', w: 5, pts: [[190, 228, 0], [214, 233, 0]] },
];

// 다리와 육교. along = 건너는 방향의 축, y = 바닥 윗면
export const BRIDGES = [
  { id: 'avenue_bridge',  x0: -9.5, x1: 9.5, z0: 151, z1: 173, y: 2.12, along: 'z', abut: [157.4, 166.6] },          // 지하보도 위의 대로
  { id: 'pond_bridge',    x0: -144.5, x1: -139.5, z0: 58, z1: 90, y: 5.25, along: 'z' },
  { id: 'track_overpass', x0: -152.5, x1: -147.5, z0: -66, z1: -52, y: 9.6, along: 'z' },     // 선로를 건너는 육교
  { id: 'lookout_bridge', x0: -252, x1: -246, z0: -32, z1: -28, y: 12, along: 'x' },
];

// 원형 전망대: 난간이 있는 높은 단. gaps = 출입구 방향(라디안, 0 = 동쪽, PI/2 = 남쪽)
export const LOOKOUTS = [{ id: 'wheel_lookout', x: -236, z: -30, r: 11, y: 12, gaps: [0, Math.PI] }];

// 경사로/계단. dir = 올라가는 방향. y0 = 낮은 쪽, y1 = 높은 쪽. 충돌은 매끈한 경사면으로 처리
export const RAMPS = [
  { id: 'castle_stairs',  x0: -11, x1: 11, z0: -128, z1: -104, dir: 'n', y0: 6.1, y1: 14, sides: true, tone: 0xc4bcaa, bare: true },
  { id: 'castle_side_stairs', x0: -84, x1: -62, z0: -209, z1: -201, dir: 'e', y0: 3.6, y1: 14, sides: true, tone: 0xaaa394 },
  { id: 'castle_down',    x0: -4, x1: 4, z0: -196, z1: -152, dir: 'n', y0: -8, y1: 14, under: true },
  { id: 'factory_down',   x0: 123, x1: 141, z0: -129, z1: -123, dir: 'e', y0: -8, y1: 2, under: true },
  { id: 'pond_ramp',      x0: -144.5, x1: -139.5, z0: 90, z1: 97, dir: 'n', y0: 3, y1: 5.25, sides: true },
  { id: 'overpass_s',     x0: -152.5, x1: -147.5, z0: -52, z1: -41, dir: 'n', y0: 6, y1: 9.6, sides: true },
  { id: 'overpass_n',     x0: -152.5, x1: -147.5, z0: -79, z1: -66, dir: 's', y0: 3.6, y1: 9.6, sides: true },
  { id: 'lookout_stairs', x0: -225, x1: -210, z0: -33, z1: -27, dir: 'w', y0: 6, y1: 12, sides: true },
  { id: 'lookout_west',   x0: -261, x1: -252, z0: -32, z1: -28, dir: 'e', y0: 8, y1: 12, sides: true },
];

// 단차: 겹겹이 높아지는 원형/사각 단 [반지름 또는 폭, 깊이]
export const STEPS = [
  { id: 'carousel_steps', x: 0, z: 0, y: 3.1, rise: .3, rings: [25, 22, 19] },
  { id: 'garden_steps',   x: 100, z: -70, y: 5.1, rise: .3, rings: [7, 5.5, 4] },
  { id: 'fork_steps_e',   x: 88, z: 84, y: 2.5, rise: .25, rings: [3.4, 2.4] },
  { id: 'fork_steps_w',   x: -88, z: 84, y: 2.5, rise: .25, rings: [3.4, 2.4] },
];

// ── 담장 ─────────────────────────────────────────────
// wall = 외곽 담장(7m), stone = 돌담, iron = 철창. at = 개구부 중심(담장이 뻗는 축 좌표), gate = 문 id
export const FENCES = [
  { id: 'wall_north', style: 'wall', a: [-280, -260], b: [280, -260] },
  { id: 'wall_south', style: 'wall', a: [-280, 260], b: [280, 260], openings: [{ at: 0, w: 16, gate: 'main_gate', lock: 'main', h: 5 }, { at: 122, w: 7, gate: 'staff_entrance', lock: 'staff', h: 4 }] },
  { id: 'wall_west',  style: 'wall', a: [-280, -260], b: [-280, 260] },
  { id: 'wall_east',  style: 'wall', a: [280, -260], b: [280, 260], openings: [{ at: 210, w: 8, gate: 'service_gate', lock: 'outside', h: 4 }, { at: -112, w: 10, gate: 'cargo_gate', lock: 'outside', h: 5 }] },
  { id: 'parking_w',  style: 'wall', a: [-140, 260], b: [-140, 330] },
  { id: 'parking_e',  style: 'wall', a: [140, 260], b: [140, 330] },
  { id: 'parking_s',  style: 'wall', a: [-140, 330], b: [140, 330], openings: [{ at: 0, w: 14, gate: 'road_gate', lock: 'outside', h: 4 }] },

  { id: 'train_n', style: 'iron', a: [-258, -238], b: [-95, -238] },
  { id: 'train_w', style: 'iron', a: [-258, -238], b: [-258, -82] },
  { id: 'train_s', style: 'iron', a: [-258, -82], b: [-95, -82], openings: [{ at: -194, w: 5, gate: 'track_portal', lock: 'train' }, { at: -150, w: 6, gate: 'train_side', lock: 'train' }] },
  { id: 'train_e', style: 'iron', a: [-95, -238], b: [-95, -82], openings: [{ at: -130, w: 10, gate: 'train_main', lock: 'train' }] },

  { id: 'factory_n', style: 'stone', a: [108, -240], b: [264, -240] },
  { id: 'factory_e', style: 'stone', a: [264, -240], b: [264, -102], openings: [{ at: -110.4, w: 9.5, gate: 'factory_cargo_gate', lock: 'factory' }] },
  { id: 'factory_s', style: 'stone', a: [108, -102], b: [264, -102], openings: [{ at: 190, w: 5, gate: 'factory_back', lock: 'factory' }] },
  { id: 'factory_w', style: 'stone', a: [108, -240], b: [108, -102], openings: [{ at: -175, w: 9, gate: 'factory_main', lock: 'factory' }] },

  { id: 'staff_n', style: 'stone', a: [160, 172], b: [262, 172], openings: [{ at: 200, w: 5, gate: 'staff_back', lock: 'staff' }] },
  { id: 'staff_e', style: 'stone', a: [262, 172], b: [262, 244] },
  { id: 'staff_s', style: 'stone', a: [160, 244], b: [262, 244] },
  { id: 'staff_w', style: 'stone', a: [160, 172], b: [160, 244], openings: [{ at: 208, w: 8, gate: 'staff_main', lock: 'staff' }] },

  // 귀신의 집을 숲과 함께 둘러싼 높은 담
  { id: 'haunted_n', style: 'stone', a: [-214, 105], b: [-89, 105], openings: [{ at: -145, w: 6 }, { at: -105, w: 5 }] },
  { id: 'haunted_w', style: 'stone', a: [-214, 105], b: [-214, 188] },
  { id: 'haunted_s', style: 'stone', a: [-214, 188], b: [-89, 188], openings: [{ at: -135, w: 6 }] },
  { id: 'haunted_e', style: 'stone', a: [-89, 105], b: [-89, 188] },

  // 인형의 집 정원 울타리 (정문 서쪽, 후문 동쪽)
  { id: 'doll_n', style: 'iron', a: [84, -100], b: [166, -100] },
  { id: 'doll_s', style: 'iron', a: [84, -40], b: [166, -40] },
  { id: 'doll_w', style: 'iron', a: [84, -100], b: [84, -40], openings: [{ at: -65, w: 9 }] },
  { id: 'doll_e', style: 'iron', a: [166, -100], b: [166, -40], openings: [{ at: -57, w: 7 }] },

  // 서커스 뒤편 직원 공간
  { id: 'backstage_n', style: 'stone', a: [226, -4], b: [254, -4] },
  { id: 'backstage_s', style: 'stone', a: [226, 44], b: [254, 44] },
  { id: 'backstage_w', style: 'stone', a: [226, -4], b: [226, 44], openings: [{ at: 20, w: 6, gate: 'backstage_in', lock: 'staff' }] },
  { id: 'backstage_e', style: 'stone', a: [254, -4], b: [254, 44], openings: [{ at: 20, w: 6, gate: 'backstage_out', lock: 'staff' }] },

  { id: 'divide_west', style: 'iron', a: [-280, 78], b: [-186, 78], openings: [{ at: -254, w: 14 }] },
  { id: 'divide_east', style: 'iron', a: [128, 78], b: [280, 78], openings: [{ at: 146, w: 9 }, { at: 208, w: 14 }, { at: 266, w: 14 }] },
  { id: 'north_block', style: 'iron', a: [0, -260], b: [0, -236], openings: [{ at: -250, w: 8, gate: 'north_barricade', lock: 'north' }] },

  { id: 'nook_n', style: 'stone', a: [-240, 192], b: [-212, 192] },
  { id: 'nook_s', style: 'stone', a: [-240, 218], b: [-212, 218] },
  { id: 'nook_e', style: 'stone', a: [-212, 192], b: [-212, 218] },
  { id: 'nook_w', style: 'stone', a: [-240, 192], b: [-240, 218], openings: [{ at: 205, w: 6 }] },
  { id: 'circus_alley_w', style: 'stone', a: [184, -102], b: [184, -62] },
  { id: 'circus_alley_e', style: 'stone', a: [196, -102], b: [196, -62] },
  { id: 'arcade_alley_e', style: 'stone', a: [212, 104], b: [212, 172] },
  { id: 'arcade_alley_n', style: 'stone', a: [188, 104], b: [212, 104] },
  { id: 'arcade_alley_s', style: 'stone', a: [124, 166], b: [212, 166], openings: [{ at: 200, w: 6 }] },

  { id: 'ticket_line_w', style: 'iron', a: [-52, 210], b: [-29, 210] },
  { id: 'ticket_line_e', style: 'iron', a: [29, 210], b: [52, 210] },
  // 매표 대기줄 난간
  ...[-1, 1].flatMap(s => [0, 1, 2, 3].map(i => ({ id: `queue_${s < 0 ? 'w' : 'e'}${i}`, style: 'rail', a: [Math.min(s * 14, s * 36) + (i % 2 ? 4 : 0), 220 + i * 4], b: [Math.max(s * 14, s * 36) - (i % 2 ? 0 : 4), 220 + i * 4] }))),
  // 대관람차 대기줄
  ...[0, 1, 2, 3].map(i => ({ id: `wheel_queue${i}`, style: 'rail', a: [-152 + i * 4, i % 2 ? 10 : 8], b: [-152 + i * 4, i % 2 ? 28 : 26] })),
];

// ── 건물 ─────────────────────────────────────────────
// 전부 속이 빈 껍데기. floors = 내부 제작 때 나눌 층수(예정). doors.side: n/s/e/w, at = 벽 중앙에서의 거리
// yaw = 건물 회전(라디안), round = 다각형 건물의 면 수, zone = 이 잠금이 걸린 구역 안에 있음
const ring = [
  ['shop_souvenir', '기념품점', 0x7a5670, 1, 'gable', 5.5], ['shop_snack', '매점', 0x8a6a48, 0], ['shop_rest', '휴게소', 0x5f6d62, 1, 'flat', 6], ['shop_photo', '사진관', 0x596880, 0],
  ['shop_candy', '사탕 가게', 0x84525a, 1, 'gable', 5.5], ['shop_balloon', '풍선 가게', 0x6d5a84, 0], ['shop_info', '안내소', 0x596e78, 1, 'flat', 5], ['shop_tea', '찻집', 0x6f6a50, 0],
].map(([id, text, color, rect, roof, h], i) => {
  const a = Math.PI / 8 + i * Math.PI / 4, x = Math.cos(a) * 62, z = Math.sin(a) * 62, yaw = Math.atan2(-x, -z), b = { id, facility: 'carousel', x, z, y: 3, yaw, floors: 1, color, roofColor: 0x3b3444 };
  return rect ? { ...b, w: 20, d: 10, h, roof, roofH: 3.5, windows: 1, doors: [{ side: 's', at: 0, w: 3, h: 2.8 }, { side: 'n', at: 6, w: 1.6, h: 2.4 }], sign: { side: 's', text, w: 8, h: 1.8 } }
    : { ...b, round: 8, r: 6.5, w: 13, d: 13, h: 5, roofH: 4.5, doors: [], sign: { side: 's', text, w: 4.6, h: 1.2 } };
});
const street = [ // 정문 안쪽 상점가와 퍼레이드 대로변
  ['main_w1', -27, 190.5, 16, 9, 8, 'gable'], ['main_w2', -27, 178, 16, 10, 10, 'flat'], ['main_e1', 27, 190.5, 16, 9, 8, 'gable'], ['main_e2', 27, 178, 16, 10, 10, 'flat'],
  ['parade_w', -22, 76, 14, 12, 8, 'gable'], ['parade_e', 22, 76, 14, 12, 8, 'gable'],
].map(([id, x, z, w, d, h, roof], i) => ({ id, facility: 'gate', x, z, y: i < 4 ? 2 : 2.4, w, d, h, floors: 2, color: [0x7d5648, 0x586a74, 0x6d5a7c, 0x7a6a4a, 0x6a4a52, 0x4f6670][i], roof, roofH: 4, roofColor: 0x3a343c, windows: 2,
  doors: [{ side: x < 0 ? 'e' : 'w', at: 0, w: 3, h: 2.8 }, { side: x < 0 ? 'w' : 'e', at: 2, w: 1.8, h: 2.4 }], sign: { side: x < 0 ? 'e' : 'w', text: ['별빛 상회', '중앙 식당', '모자 가게', '별빛 극장', '퍼레이드 의상실', '악기점'][i], w: 7, h: 1.6 } }));

export const BUILDINGS = [
  // 중앙 광장의 상점과 시계탑. site가 있는 건물은 world/plaza.js가 겉과 속을 모두 짓는다. gala = 정상일 때도 문이 열린다
  // wins = 진열창 { side, at, w, y0, y1 }, gap = 문짝을 따로 다는 입구
  { id: 'plaza_gift', site: 'plaza', gala: true, facility: 'parade', x: 51, z: 114.5, y: 2, w: 16, d: 13, h: 5.4, floors: 1, color: 0xa9cbbf, roofColor: 0x4a6c98, windows: 1, doors: [{ side: 'w', at: 0, w: 2.4, h: 2.7 }, { side: 'e', at: 3, w: 1.4, h: 2.4 }], wins: [{ side: 'w', at: -3.9, w: 3.6, y0: .6, y1: 3 }, { side: 'w', at: 3.9, w: 3.6, y0: .6, y1: 3 }, { side: 'n', at: -4, w: 3, y0: .8, y1: 2.8 }] },
  { id: 'plaza_cafe', site: 'plaza', gala: true, facility: 'parade', x: 52, z: 133, y: 2, w: 14, d: 12, h: 5, floors: 1, color: 0xe6b8c0, roofColor: 0x8a80b4, windows: 1, doors: [{ side: 'w', at: -3.6, w: 2, h: 2.6 }, { side: 'n', at: 4.4, w: 1.4, h: 2.4 }], wins: [{ side: 'w', at: .1, w: 3.4, y0: .5, y1: 3.2 }, { side: 'w', at: 3.9, w: 3, y0: .5, y1: 3.2 }, { side: 'n', at: -3.6, w: 4.4, y0: .5, y1: 3.2 }] },
  { id: 'plaza_toys', site: 'plaza', gala: true, facility: 'parade', x: 30, z: 94, y: 2, w: 14, d: 10, h: 5.2, floors: 1, color: 0xf0d080, roofColor: 0xb8606a, windows: 1, doors: [{ side: 's', at: 0, w: 2.4, h: 2.7 }], wins: [{ side: 's', at: -4.3, w: 3, y0: .7, y1: 3 }, { side: 's', at: 4.3, w: 3, y0: .7, y1: 3 }, { side: 'w', at: 2, w: 2.6, y0: .8, y1: 2.8 }] },
  { id: 'plaza_mart', site: 'plaza', gala: true, facility: 'parade', x: 35, z: 147, y: 2, w: 12, d: 8, h: 3.7, floors: 1, color: 0xdfe6e2, roofColor: 0x3f8a7a, windows: 1, doors: [{ side: 'n', at: -3.6, w: 2, h: 2.5 }], wins: [{ side: 'n', at: .1, w: 4, y0: .35, y1: 2.6 }, { side: 'n', at: 4.05, w: 3, y0: .35, y1: 2.6 }] },
  { id: 'plaza_office', site: 'plaza', gala: true, facility: 'parade', x: -36, z: 147, y: 2, w: 9, d: 7, h: 3.6, floors: 1, color: 0xc8c0d8, roofColor: 0x4a6c98, windows: 1, doors: [{ side: 'n', at: 2, w: 1.4, h: 2.4 }], wins: [{ side: 'n', at: -1.8, w: 2.6, y0: 1, y1: 2.4 }] },
  { id: 'plaza_tower', site: 'plaza', facility: 'parade', x: -30, z: 94, y: 2, w: 6.4, d: 6.4, h: 4.8, floors: 1, color: 0xd2c5aa, roofColor: 0x4a6c98, doors: [], gap: { side: 's', at: 0, w: 1.4, h: 2.4 } },
  { id: 'gate_office_w', facility: 'gate', x: -26, z: 252, y: 0, w: 20, d: 12, h: 8, floors: 2, color: 0xcdbfa6, roof: 'flat', roofColor: 0x6f8fae, windows: 2, doors: [{ side: 'n', at: 0, w: 2.4, h: 2.6 }] },
  { id: 'gate_office_e', facility: 'gate', x: 26, z: 252, y: 0, w: 20, d: 12, h: 8, floors: 2, color: 0xcdbfa6, roof: 'flat', roofColor: 0x6f8fae, windows: 2, doors: [{ side: 'n', at: 0, w: 2.4, h: 2.6 }] },
  { id: 'ticket_west', facility: 'gate', x: -22, z: 210, y: 0, w: 14, d: 8, h: 4, floors: 1, color: 0xd2c3a6, roof: 'flat', roofColor: 0x6f8fae, doors: [{ side: 'w', at: 2, w: 1.6, h: 2.4 }], sign: { side: 's', text: '매표소', w: 4.6, h: 1, lit: .12 } },
  { id: 'ticket_east', facility: 'gate', x: 22, z: 210, y: 0, w: 14, d: 8, h: 4, floors: 1, color: 0xd2c3a6, roof: 'flat', roofColor: 0x6f8fae, doors: [{ side: 'e', at: 2, w: 1.6, h: 2.4 }], sign: { side: 's', text: '매표소', w: 4.6, h: 1, lit: .12 } },
  { id: 'parking_booth', facility: 'parking', x: 14, z: 322, y: 0, w: 6, d: 5, h: 3.2, floors: 1, color: 0x6a6f74, roof: 'flat', roofColor: 0x44484c, doors: [{ side: 'n', at: 0, w: 1.6, h: 2.3 }] },
  { id: 'parking_restroom', facility: 'parking', x: -112, z: 272, y: 0, w: 18, d: 9, h: 4, floors: 1, color: 0x6a7070, roof: 'flat', roofColor: 0x44484c, doors: [{ side: 's', at: -4, w: 1.8, h: 2.4 }, { side: 's', at: 4, w: 1.8, h: 2.4 }] },
  ...street, ...ring,
  { id: 'wheel_booth', facility: 'wheel', x: -135, z: -22, y: 6, w: 9, d: 6, h: 3.6, floors: 1, color: 0x7a4048, roof: 'gable', roofH: 2.4, roofColor: 0x3c2830, doors: [{ side: 's', at: 0, w: 2, h: 2.4 }], sign: { side: 's', text: '관람차 매표', w: 6, h: .9 } },
  { id: 'wheel_cafe', facility: 'wheel', x: -190, z: 52, y: 6, yaw: 2.7, round: 10, r: 9, w: 18, d: 18, h: 6, roofH: 4, floors: 1, color: 0x5d6478, roofColor: 0x363a4c, doors: [], sign: { side: 's', text: '전망 찻집', w: 5, h: 1.2 } },
  { id: 'haunted_house', facility: 'haunted', x: -175, z: 142, y: 1.5, w: 44, d: 40, h: 12, floors: 2, color: 0x5b5a72, roof: 'gable', roofH: 9, roofColor: 0x33324a, windows: 2,
    doors: [{ side: 'e', at: 0, w: 4, h: 4 }, { side: 'w', at: 12, w: 2, h: 2.6 }], sign: { side: 'e', text: '귀신의 집', w: 18 } },
  { id: 'arcade_hall', facility: 'arcade', x: 160, z: 130, y: 2, w: 56, d: 36, h: 9, floors: 1, color: 0x3f6a70, roof: 'flat', roofColor: 0x2b474d,
    doors: [{ side: 'w', at: 0, w: 8, h: 4, gate: 'arcade_shutter', lock: 'arcade' }, { side: 'e', at: 0, w: 2.4, h: 2.6 }], sign: { side: 'w', text: '별빛 오락실', w: 24, h: 5, lit: .8 } },
  { id: 'arcade_annex', facility: 'arcade', x: 164, z: 95, y: 2, yaw: -Math.PI / 2, round: 8, r: 10, w: 20, d: 20, h: 7, roofH: 3, floors: 1, color: 0x48606e, roofColor: 0x2c3c48, doors: [], sign: { side: 's', text: '별관', w: 4, h: 1.3 } },
  { id: 'arcade_gift', facility: 'arcade', x: 75, z: 113, y: 2, w: 18, d: 13, h: 7, floors: 2, color: 0x76566a, roof: 'gable', roofH: 4, roofColor: 0x40303c, windows: 2, doors: [{ side: 's', at: 0, w: 3, h: 2.8 }, { side: 'e', at: 0, w: 1.8, h: 2.4 }], sign: { side: 's', text: '오락실 기념품점', w: 10, h: 1.6 } },
  { id: 'arcade_toy', facility: 'arcade', x: 75, z: 137, y: 2, w: 18, d: 18, h: 6, floors: 1, color: 0x5a6a52, roof: 'flat', roofColor: 0x38402f, windows: 1, doors: [{ side: 'n', at: 0, w: 3, h: 2.8 }, { side: 'e', at: 3, w: 1.8, h: 2.4 }], sign: { side: 'n', text: '장난감 상점', w: 9, h: 1.6 } },
  { id: 'arcade_cafe', facility: 'arcade', x: 97, z: 142, y: 2, w: 12, d: 18, h: 8, floors: 2, color: 0x7c6248, roof: 'gable', roofH: 4, roofColor: 0x42342a, windows: 2, doors: [{ side: 'w', at: 0, w: 2.4, h: 2.6 }, { side: 'n', at: 0, w: 2, h: 2.6 }], sign: { side: 'n', text: '식당', w: 5, h: 1.4 } },
  { id: 'west_studio', facility: 'parade', x: -72, z: 115, y: 2, w: 16, d: 14, h: 7, floors: 2, color: 0x5f5876, roof: 'gable', roofH: 4, roofColor: 0x342f46, windows: 2, doors: [{ side: 's', at: 0, w: 3, h: 2.8 }], sign: { side: 's', text: '분장실', w: 7, h: 1.5 } },
  { id: 'west_storehouse', facility: 'parade', x: -73, z: 142, y: 2, w: 14, d: 18, h: 6, floors: 1, color: 0x6a5c4c, roof: 'flat', roofColor: 0x3e362c, doors: [{ side: 'n', at: 0, w: 5, h: 3.6 }], sign: { side: 'n', text: '퍼레이드 창고', w: 8, h: 1.4 } },
  // 산책로와 골목 사이의 작은 부속 건물
  { id: 'hut_lockers', facility: null, x: -84, z: 212, y: .8, w: 16, d: 9, h: 4.5, floors: 1, color: 0x646a5c, roof: 'gable', roofH: 3, roofColor: 0x35382f, windows: 1, doors: [{ side: 's', at: 0, w: 2.4, h: 2.5 }], sign: { side: 's', text: '물품 보관소', w: 6, h: 1 } },
  { id: 'hut_firstaid', facility: null, x: 76, z: 192, y: 1.6, w: 14, d: 10, h: 4.5, floors: 1, color: 0x7a7c78, roof: 'flat', roofColor: 0x44484a, windows: 1, doors: [{ side: 'n', at: 0, w: 2.4, h: 2.5 }], sign: { side: 'n', text: '의무실', w: 5, h: 1 } },
  { id: 'hut_southwest', facility: null, x: -196, z: 226, y: 3, w: 18, d: 10, h: 5, floors: 1, color: 0x6c5a48, roof: 'gable', roofH: 3.5, roofColor: 0x3a3028, windows: 1, doors: [{ side: 's', at: 0, w: 2.6, h: 2.5 }] },
  { id: 'hut_greenhouse', facility: null, x: -238, z: 122, y: 5, yaw: -1.6, round: 12, r: 8, w: 16, d: 16, h: 5, roofH: 5, floors: 1, color: 0x4d6058, roofColor: 0x33443d, doors: [] },
  { id: 'hut_pump', facility: null, x: -236, z: 26, y: 7, w: 9, d: 7, h: 4, floors: 1, color: 0x5d6064, roof: 'flat', roofColor: 0x3a3d40, doors: [{ side: 'n', at: 0, w: 1.8, h: 2.4 }] },
  { id: 'hut_east', facility: null, x: 238, z: 132, y: 3.4, w: 12, d: 16, h: 5, floors: 1, color: 0x66586a, roof: 'gable', roofH: 3.5, roofColor: 0x342c38, windows: 1, doors: [{ side: 'e', at: 0, w: 2.6, h: 2.5 }] },
  { id: 'hut_north_e', facility: null, x: 240, z: -40, y: 5, w: 16, d: 10, h: 5, floors: 1, color: 0x5a6a70, roof: 'gable', roofH: 3.5, roofColor: 0x2e383c, windows: 1, doors: [{ side: 'n', at: 0, w: 2.6, h: 2.5 }] },
  { id: 'doll_house', facility: 'doll', x: 134, z: -70, y: 5, w: 40, d: 34, h: 15, floors: 3, color: 0xb0688a, roof: 'gable', roofH: 10, roofColor: 0x6d3856, windows: 3,
    doors: [{ side: 'w', at: 0, w: 4, h: 4 }, { side: 'e', at: 10, w: 2, h: 2.6 }], sign: { side: 'w', text: '인형의 집', w: 16, lit: .3 } },
  { id: 'side_tent_s', facility: 'circus', x: 176, z: 76, y: 4, yaw: Math.PI, round: 12, r: 7, w: 14, d: 14, h: 4.5, roofH: 5, floors: 1, color: 0x8a3a40, roofColor: 0x9a8c74, doors: [] },
  { id: 'side_tent_n', facility: 'circus', x: 150, z: -28, y: 4, yaw: .6, round: 12, r: 7, w: 14, d: 14, h: 4.5, roofH: 5, floors: 1, color: 0x8a3a40, roofColor: 0x9a8c74, doors: [] },
  { id: 'backstage_a', facility: 'circus', zone: 'staff', x: 239, z: 4, y: 4, w: 20, d: 8, h: 4, floors: 1, color: 0x5e6264, roof: 'flat', roofColor: 0x3c4042, doors: [{ side: 's', at: 0, w: 3, h: 2.6 }] },
  { id: 'backstage_b', facility: 'circus', zone: 'staff', x: 239, z: 36, y: 4, w: 20, d: 8, h: 4, floors: 1, color: 0x5e6264, roof: 'flat', roofColor: 0x3c4042, doors: [{ side: 'n', at: 0, w: 5, h: 3.2 }] },
  { id: 'train_station', facility: 'train', zone: 'train', x: -150, z: -130, y: 3, w: 40, d: 30, h: 9, floors: 1, color: 0x6b5a4a, roof: 'gable', roofH: 7, roofColor: 0x3d342d,
    doors: [{ side: 'e', at: 0, w: 5, h: 4 }, { side: 'w', at: 0, w: 10, h: 4 }], sign: { side: 'e', text: '유령 열차', w: 18 } },
  { id: 'train_tunnel', facility: 'train', zone: 'train', x: -215, z: -205, y: 3, w: 56, d: 40, h: 12, floors: 1, color: 0x4d4a50, roof: 'flat', roofColor: 0x38363c,
    doors: [{ side: 's', at: 15, w: 9, h: 6 }, { side: 's', at: -17, w: 5, h: 4 }, { side: 'e', at: -6, w: 8, h: 6 }] },
  { id: 'train_shed', facility: 'train', zone: 'train', x: -118, z: -178, y: 3, w: 26, d: 14, h: 6, floors: 1, color: 0x5c5148, roof: 'gable', roofH: 4, roofColor: 0x352d27, doors: [{ side: 's', at: 0, w: 6, h: 4 }] },
  { id: 'toy_factory', facility: 'factory', zone: 'factory', x: 185, z: -175, y: 2, w: 80, d: 50, h: 16, floors: 2, color: 0x8a5442, roof: 'saw', roofH: 6, roofColor: 0x4b4f57, windows: 2,
    doors: [{ side: 'w', at: 0, w: 7, h: 5 }, { side: 's', at: 0, w: 9, h: 6 }, { side: 'e', at: -14, w: 4, h: 3.4 }], sign: { side: 'w', text: '장난감 공장', w: 26, h: 5 } },
  { id: 'factory_annex', facility: 'factory', zone: 'factory', x: 246, z: -189, y: 2, w: 28, d: 60, h: 11, floors: 2, color: 0x74503f, roof: 'saw', roofH: 4, roofColor: 0x454950, windows: 1, doors: [{ side: 'w', at: 0, w: 4, h: 3.4 }, { side: 's', at: 0, w: 8, h: 5 }] },
  { id: 'factory_store', facility: 'factory', zone: 'factory', x: 227, z: -126, y: 2, w: 36, d: 20, h: 8, floors: 1, color: 0x6f5a4e, roof: 'flat', roofColor: 0x4b4f57, doors: [{ side: 'w', at: 0, w: 6, h: 5 }] },
  { id: 'factory_pack', facility: 'factory', zone: 'factory', x: 172, z: -219, y: 2, w: 54, d: 16, h: 9, floors: 1, color: 0x7d5a48, roof: 'gable', roofH: 4, roofColor: 0x454950, windows: 1, doors: [{ side: 'w', at: 0, w: 5, h: 4 }, { side: 'n', at: 10, w: 5, h: 4 }] },
  { id: 'factory_guard', facility: 'factory', zone: 'factory', x: 114, z: -164, y: 2, w: 6, d: 6, h: 3.4, floors: 1, color: 0x6a6f6c, roof: 'flat', roofColor: 0x44484a, doors: [{ side: 'e', at: 0, w: 1.6, h: 2.3 }] },
  { id: 'staff_office', facility: 'staff', zone: 'staff', x: 215, z: 210, y: 0, w: 32, d: 22, h: 7, floors: 2, color: 0x7d8580, roof: 'flat', roofColor: 0x565d5a, windows: 1,
    doors: [{ side: 'w', at: -4, w: 2.4, h: 2.6 }, { side: 'n', at: 8, w: 2, h: 2.6 }], sign: { side: 'w', text: '직원 전용', w: 9 } },
  { id: 'staff_garage', facility: 'staff', zone: 'staff', x: 238, z: 185, y: 0, w: 30, d: 14, h: 6, floors: 1, color: 0x66706c, roof: 'flat', roofColor: 0x4c5451, doors: [{ side: 's', at: 0, w: 14, h: 4.5 }] },
  { id: 'staff_guard', facility: 'staff', zone: 'staff', x: 166, z: 219, y: 0, w: 6, d: 6, h: 3.4, floors: 1, color: 0x6a726e, roof: 'flat', roofColor: 0x444c49, doors: [{ side: 'n', at: 0, w: 1.6, h: 2.3 }] },
  { id: 'castle_hall', facility: 'castle', zone: 'castle', site: 'castle', x: 0, z: -185, y: 14, w: 56, d: 44, h: 24, floors: 3, color: 0x7b83a8, roof: 'flat', roofColor: 0x4a5078, windows: 2,
    holes: ['castle_shaft'], doors: [{ side: 's', at: 0, w: 8, h: 7 }, { side: 'w', at: -12, w: 2.4, h: 2.8 }], sign: { side: 's', text: '별빛성', w: 16 },
    // 성 안의 문 (world/castle.js의 벽 구멍과 같은 자리). y는 1층 바닥에서의 높이, along = 문이 가로지르는 축, needs = 여는 조건 (data/story.js의 DOOR_RULES)
    inner: [
      { id: 'banquet', x: -14, z: -176, along: 'z', w: 3.6, h: 4.2, y: 0 }, { id: 'office', x: 14, z: -168, along: 'z', w: 2, h: 2.8, y: 0 }, { id: 'gallery', x: 14, z: -180.4, along: 'z', w: 2.4, h: 3, y: 0 }, { id: 'office_gallery', x: 22, z: -177, along: 'x', w: 2, h: 2.8, y: 0 },
      { id: 'rear_w', x: -9.2, z: -183, along: 'x', w: 2.2, h: 3, y: 0 }, { id: 'rear_e', x: 9.2, z: -183, along: 'x', w: 2.2, h: 3, y: 0 }, { id: 'core_w1', x: -14, z: -201.4, along: 'z', w: 1.8, h: 2.7, y: 0 }, { id: 'core_e1', x: 14, z: -201.4, along: 'z', w: 1.8, h: 2.7, y: 0 }, { id: 'banquet_core', x: -17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 0 }, { id: 'gallery_core', x: 17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 0 },
      { id: 'throne', x: 0, z: -183, along: 'x', w: 3.8, h: 4.2, y: 7 }, { id: 'bedroom', x: -14, z: -168, along: 'z', w: 1.9, h: 2.7, y: 7 }, { id: 'library', x: -14, z: -180.6, along: 'z', w: 1.9, h: 2.7, y: 7 }, { id: 'mascots', x: 14, z: -180.6, along: 'z', w: 1.9, h: 2.7, y: 7 }, { id: 'clock', x: 14, z: -168, along: 'z', w: 1.9, h: 2.7, y: 7 }, { id: 'library_core', x: -17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 7 }, { id: 'mascots_core', x: 17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 7 },
      { id: 'theatre', x: -17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 14 }, { id: 'observatory', x: 17.8, z: -199, along: 'x', w: 1.8, h: 2.7, y: 14 }, { id: 'lounge', x: 17, z: -181, along: 'x', w: 1.8, h: 2.7, y: 14 }, { id: 'stage_w', x: -26.2, z: -168, along: 'x', w: 1.5, h: 2.5, y: 14 }, { id: 'stage_e', x: -15.8, z: -168, along: 'x', w: 1.5, h: 2.5, y: 14 }, { id: 'terrace_w', x: -18.1, z: -206.7, along: 'x', w: 1.9, h: 2.6, y: 14 }, { id: 'terrace_e', x: 18.1, z: -206.7, along: 'x', w: 1.9, h: 2.6, y: 14 },
      { id: 'control', x: 17.8, z: -196, along: 'x', w: 1.8, h: 2.6, y: -7, steel: 1 }, { id: 'archive', x: 20, z: -200, along: 'z', w: 2, h: 2.6, y: -7, steel: 1 }, { id: 'descent', x: 30, z: -207.2, along: 'x', w: 2.2, h: 2.7, y: -7, steel: 1 }, { id: 'escape', x: -61.7, z: -198.2, along: 'z', w: 2.36, h: 2.7, y: -12.6, steel: 1 },
    ] },
  { id: 'castle_wing_w', facility: 'castle', zone: 'castle', x: -47, z: -166, y: 14, w: 16, d: 30, h: 9, floors: 2, color: 0xc9bfa9, roof: 'gable', roofH: 6, roofColor: 0x7f9cc0, windows: 2, doors: [{ side: 's', at: 0, w: 3, h: 3.2 }] },
  { id: 'castle_wing_e', facility: 'castle', zone: 'castle', x: 47, z: -160, y: 14, w: 16, d: 30, h: 9, floors: 2, color: 0xc9bfa9, roof: 'gable', roofH: 6, roofColor: 0x7f9cc0, windows: 2, doors: [{ side: 's', at: 0, w: 3, h: 3.2 }] },
];

// 지붕만 있는 쉼터 정자 [x, z, y, 반지름]
export const PAVILIONS = [[-250, 160, 4, 5], [262, -60, 5, 5], [-88, -249, 3, 4.5], [118, 180, 2, 5], [-60, -104, 5, 4.5]];

// 물품 보관 컨테이너와 야적 부지 [x, z, y, 가로, 세로, 높이]
export const CONTAINERS = [
  [220, 238, 0, 6, 2.6, 2.6], [228, 238, 0, 6, 2.6, 2.6], [228, 238, 2.6, 6, 2.6, 2.6], [237, 237, 0, 2.6, 6, 2.6], [242, 237, 0, 2.6, 6, 2.6], [250, 236, 0, 6, 2.6, 2.6], [250, 231, 0, 6, 2.6, 2.6],
  [160, -110, 2, 12, 2.6, 2.6], [160, -114, 2, 12, 2.6, 2.6], [174, -112, 2, 6, 2.6, 2.6], [252, -152, 2, 6, 2.6, 2.6], [120, -216, 2, 6, 2.6, 2.6], [116, -222, 2, 6, 2.6, 2.6],
];

// 지하 방. 벽은 -8m~-2m. 새 방은 여기에 한 줄 추가하면 됩니다.
export const ROOMS = [
  { id: 'starlight_main', x0: -60, x1: 60, z0: -145, z1: -55, pillars: 20,
    openings: [{ side: 'n', at: 0, w: 8 }, { side: 'e', at: -126, w: 6 }, { side: 'w', at: -123, w: 5 }, { side: 'w', at: -77, w: 5 }] },
  { id: 'starlight_west_a', x0: -102, x1: -60.5, z0: -145, z1: -101, openings: [{ side: 'e', at: -123, w: 5 }] },
  { id: 'starlight_west_b', x0: -102, x1: -60.5, z0: -99, z1: -55, openings: [{ side: 'e', at: -77, w: 5 }] },
  { id: 'castle_corridor', x0: -4, x1: 4, z0: -196, z1: -145.5, openings: [{ side: 's', at: 0, w: 8 }] },
  { id: 'factory_tunnel', x0: 60.5, x1: 141, z0: -129, z1: -123, openings: [{ side: 'w', at: -126, w: 6 }] },
];

// 담장이나 건물에 속하지 않는 문. axis = 문이 가로지르는 축
export const FREE_GATES = [
  { id: 'castle_main', lock: 'castle', x: 0, y: 14, z: -128.3, w: 22, h: 3.2, axis: 'x' },
  { id: 'castle_west', lock: 'castle_side', x: -61.7, y: 14, z: -205, w: 8, h: 3, axis: 'z' },
  { id: 'castle_east', lock: 'castle_side', x: 61.7, y: 14, z: -192, w: 6, h: 3, axis: 'z' },
  { id: 'starlight_castle', lock: 'starlight', x: 0, y: 14, z: -196.2, w: 8, h: 2.6, axis: 'x' },
  { id: 'starlight_factory', lock: 'starlight', x: 141.2, y: 2, z: -126, w: 6, h: 2.6, axis: 'z' },
];

// 유령 열차 선로. 승강장에서 터널 건물을 지나 별빛성을 한 바퀴 돌아오는 닫힌 곡선 [x, y, z]
export const TRACK = [
  [-182, 3.4, -112], [-182, 3.4, -132], [-182, 3.4, -152], [-190, 3.4, -170], [-200, 3.4, -186], [-203, 3.4, -198], [-197, 3.4, -209], [-184, 3.8, -212], [-164, 6.5, -215], [-134, 10, -226],
  [-95, 12.5, -238], [-40, 13.5, -243], [20, 13.5, -243], [64, 13.2, -240], [83, 13, -222], [86, 13, -180], [85, 12.5, -140], [79, 12, -106], [60, 11.6, -80], [30, 11.4, -67], [-5, 11.2, -65],
  [-45, 10.5, -65], [-80, 8.4, -63], [-108, 5.8, -60], [-134, 4.5, -59], [-165, 4.4, -60], [-186, 4.2, -66], [-194, 3.9, -80], [-190, 3.5, -98],
];
export const PLATFORM = { x0: -180, x1: -171, z0: -148, z1: -114, y: 3, h: .42 };
