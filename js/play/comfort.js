// 소리와 놀람 설정: 음악, 효과음, 놀라는 소리의 크기, 최대 음량 제한, 화면 흔들림, 번쩍임과 깜빡임. 저장한 진행과 따로 기억한다
const KEY = 'starlight-comfort', $$ = q => [...document.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const comfort = { loud: 1, music: 1, fx: 1, foe: 1, alarm: 1, haunt: 1, voice: 1, caption: true, top: 1, gentle: false, shake: calm ? 0 : 1, soft: calm, steady: calm };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) for (const k in comfort) if (typeof s[k] === typeof comfort[k]) comfort[k] = s[k]; } catch {}

const SHAKE = [[0, '끔'], [.45, '약하게'], [1, '보통']], SLIDE = [['music', '음악', 0], ['fx', '효과음', 0], ['foe', '몬스터 발소리', 0], ['alarm', '발견되는 소리', 0], ['haunt', '갑작스러운 환경 소리', 0], ['voice', '래빗 목소리', 0], ['loud', '놀라는 소리', 0], ['top', '최대 음량 제한', 20]], CHECK = [['caption', '래빗 자막'], ['gentle', '갑작스러운 소리 부드럽게'], ['steady', '조명 깜빡임 줄이기'], ['soft', '번쩍임과 화면 왜곡 줄이기']];
export function comfortPanel(engine, onChange = () => {}) {
  const boxes = $$('.comfort'), apply = () => { engine.scareTo(comfort.loud * (comfort.gentle ? .6 : 1)); engine.groupTo('music', comfort.music); engine.groupTo('fx', comfort.fx); engine.busTo('foe', comfort.foe); engine.busTo('alarm', comfort.alarm); engine.busTo('voice', comfort.voice); engine.busTo('haunt', comfort.haunt * (comfort.gentle ? .6 : 1)); if (engine.top !== comfort.top) engine.limitTo(comfort.top); onChange(comfort); };
  const show = () => { apply(); for (const b of boxes) { for (const [k] of SLIDE) { b.querySelector('.' + k).value = Math.round(comfort[k] * 100); b.querySelector('.' + k + ' + output').textContent = k === 'top' && comfort.top === 1 ? '없음' : Math.round(comfort[k] * 100) + '%'; } for (const [k] of CHECK) b.querySelector('.' + k).checked = comfort[k]; for (const k of b.querySelectorAll('.shake button')) k.setAttribute('aria-pressed', +k.value === comfort.shake); } };
  const set = o => { Object.assign(comfort, o); try { localStorage.setItem(KEY, JSON.stringify(comfort)); } catch {} show(); };
  for (const b of boxes) {
    b.innerHTML = SLIDE.map(([k, name, min]) => `<label>${name}<input class="${k}" type="range" min="${min}" max="100" step="5"><output></output></label>`).join('') + '<div class="shake" role="group" aria-label="화면 흔들림"><span>화면 흔들림</span></div>' + CHECK.map(([k, name]) => `<label class="check"><input class="${k}" type="checkbox">${name}</label>`).join('');
    for (const [v, name] of SHAKE) { const k = document.createElement('button'); k.type = 'button'; k.value = v; k.textContent = name; k.onclick = () => set({ shake: v }); b.querySelector('.shake').append(k); }
    for (const [k] of SLIDE) b.querySelector('.' + k).oninput = e => set({ [k]: e.target.value / 100 }); for (const [k] of CHECK) b.querySelector('.' + k).onchange = e => set({ [k]: e.target.checked });
  } show();
}
