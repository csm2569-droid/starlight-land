// 휴대폰과 무전기. 가방에서 켜고 끈다. 무전기는 실제로 괴물과의 거리를 알려 주는 대신, 그 소리를 괴물도 듣는다
const { max, min } = Math, rnd = (a, b) => a + Math.random() * (b - a);
// 무전기에서 흘러나오는 옛 교신. [필요한 진행, 줄들]
const TALK = [
  [g => true, ['여기 정문. 토끼 탈 누가 쓰고 나갔습니까.', '보관실, 토끼 탈은 없습니다. 원래 없어요.', '그럼 지금 광장에 있는 건 뭡니까.']],
  [g => g.has('key_staff') || g.has('key_train'), ['관리동. 카메라에 토끼가 또 잡혔는데.', '전기 나갔습니다. 카메라 다 꺼졌어요.', '…알아. 그래서 묻는 거야.']],
  [g => g.flag('powered'), ['재호야, 들리면 대답해라. 아이들은.', '…열하나.', '재호야, 네 뒤에 누구냐.']],
];

export class Gadgets {
  constructor(g) { this.g = g; this.s = g.state.gadgets ??= { selfie: 0, talk: 0 }; this.pulse = 0; this.talkIn = 25; this.hiss = g.loop('radio', { bus: 'machine', x: 0, y: 0, z: 0, solid: false, wide: true, roll: 0, ref: 1, send: 0 }); }
  get selfie() { return this.g.act === 'gala' ? 0 : max(1, this.s.selfie); }
  // 사진이 달라진다 (1 = 다른 얼굴, 2 = 바로 앞)
  turn(n) { const g = this.g; if (n <= this.s.selfie || !g.state.docs.includes('selfie')) return; this.s.selfie = n; g.dirty(); g.after(16, () => { g.shot('tine', { ...g.ear(), cut: 0, gain: .25, rate: 1.8, bus: 'machine' }); g.say('휴대폰이 한 번 울렸다. 사진첩에 표시가 떠 있다.', 4); }); }
  // 가방에서 쓸 수 있는 일
  actions(id) {
    const g = this.g; if (id === 'phone') return [['찍은 사진 보기', () => g.state.docs.includes('selfie') ? g.ui.open('selfie', { back: true }) : (g.ui.close(), g.say('아직 찍은 사진이 없다.')), !g.state.docs.includes('selfie')], ['시계 보기', () => { g.ui.close(); g.say(g.act === 'gala' ? '오후 6시 12분. 신호 없음.' : '오후 9시 17분. 아까도 9시 17분이었다.', 3.5); }]];
    if (id === 'walkie') return [[this.s.on ? '무전기 끄기' : '무전기 켜기', () => { this.s.on = this.s.on ? 0 : 1; g.shot('switch', { ...g.ear(), cut: 1, gain: .4, rate: 1.2, bus: 'machine' }); g.dirty(); g.ui.close(); g.say(this.s.on ? '치직. 가까이에 무언가 있으면 잡음이 커질 것 같다. 저쪽에도 들리겠지만.' : '무전기를 껐다. 조용하다.', 4); }]]; return [];
  }
  update(dt) {
    const g = this.g, s = this.s; if (!s.on || !g.has('walkie') || g.act === 'gala') { this.hiss.set(0, .2); return; } const f = g.foe, G = g.greeter, d = f.live ? f.d : G.on ? G.d + 6 : 99, k = max(0, 1 - d / 38); this.level = k; this.hiss.set(.02 + k * k * .5 * (.7 + .3 * Math.sin(g.time * 17) * Math.sin(g.time * 5.3)), .12); this.hiss.speed(.9 + k * .35, .2);
    if (k > .25 && (this.pulse -= dt) <= 0) { this.pulse = max(.35, 2.4 - k * 2.2); g.shot('radio', { ...g.ear(), gain: .15 + k * .35, length: .16, rate: 1.2, fadeIn: .01, fadeOut: .05, bus: 'machine' }); g.noise(2.5 + k * 5); }
    if (k > .1 || g.tapes.length || g.hidden || g.scares.busy) { this.talkIn = max(this.talkIn, 12); return; } if ((this.talkIn -= dt) <= 0) { this.talkIn = rnd(70, 130); const t = TALK[s.talk]; if (t && t[0](g)) { s.talk++; g.dirty(); t[1].forEach((line, i) => g.after(i * 4.2, () => { if (!s.on) return; g.ui.sub('무전기: ' + line, 3.8); g.shot('voices', { ...g.ear(), bus: 'machine', gain: .14, rate: [.62, .72, .56][i], length: 3, tone: 1500, offset: i * 1.7 }); g.shot('radio', { ...g.ear(), bus: 'machine', gain: .05, length: 3.6, tone: 3000 }); })); } }
  }
}
