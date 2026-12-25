// 몬스터의 몸무게. 속도와 방향은 한순간에 바뀌지 않고, 저마다 다른 빠르기로 붙고 줄고 돈다 (monster.js의 go와 face가 쓴다)
//   acc = [평소, 추격] 빨라지는 정도(m/s²)   stop = 느려지는 정도   turn = [평소, 추격] 가장 빨리 도는 속도(라디안/초)   twist = 도는 속도가 붙는 정도(라디안/초²)
//   lead = 제자리에서 돌 때 고개가 먼저 돌아가고 몸이 따라 돌기까지(초)
export const MOVE = {
  rabbit: { acc: [3.5, 13], stop: 13, turn: [2.8, 7], twist: [14, 46], lead: .28 },
  star:   { acc: [2.6, 7],  stop: 10, turn: [1.9, 5], twist: [8, 30],  lead: .85 },
  bear:   { acc: [1.6, 3.4], stop: 5, turn: [1.15, 1.9], twist: [2.6, 6], lead: .5 },
  clown:  { acc: [9, 11],   stop: 16, turn: [4.6, 6.5], twist: [40, 44], lead: .12 },
  sheep:  { acc: [1.7, 12], stop: 7,  turn: [1.4, 3.6], twist: [4, 18], lead: .05 },
  doll:   { acc: [7, 16],   stop: 60, turn: [5, 9], twist: [40, 70], lead: .4 },
};
// 저마다 겁주는 방식. 숫자는 그렇게 굴 확률 (한 번 쓴 방식은 바로 되풀이하지 않는다)
//   stare = 발견하고도 한동안 꼼짝 않고 바라봄   tail = 멀리서 거리를 두고 따라옴   feint = 포기한 척 물러났다가 다른 길로 돌아옴   late = 플레이어가 지나간 자리를 뒤늦게 찾아옴
//   gap = 따라올 때 두는 거리(m)   nerve = 따라오다 들켰을 때 버티는 시간(초)   door = 닫힌 문 앞에서 멈춰 서 있는 시간(초) [평소, 추격]
export const HABIT = {
  rabbit: { stare: .65, tail: .3, feint: .3, late: .35, gap: [15, 22], nerve: [3, 7], door: [1.6, 1.1] },
  star:   { stare: .45, tail: 0,  feint: .5, late: 0,   gap: [16, 24], nerve: [4, 9], door: [2.2, 1.4] },
  bear:   { stare: .7,  tail: 0,  feint: .1, late: .25, gap: [14, 18], nerve: [4, 8], door: [1.2, .15] },
  clown:  { stare: .3,  tail: .35, feint: .6, late: .3, gap: [12, 18], nerve: [2, 5], door: [1.8, 1.7] },
  sheep:  { stare: .5,  tail: .5, feint: .3, late: .5,  gap: [13, 20], nerve: [5, 10], door: [3, 2.2] },
  doll:   { stare: .3,  tail: 0,  feint: .4, late: .35, gap: [10, 14], nerve: [4, 8], door: [.9, .6] },
};
