// 펭귄 게임의 소리. 도구는 src/shared/sound.ts
import { ac, blub, clip, clipLoop, noiseLoop, puff, splash, tone } from '../../shared/sound'

// 계속 나는 소리 (components/Sounds.tsx 가 매 프레임 크기를 정한다)
const glide = noiseLoop('bandpass', 0.6)
const deep = noiseLoop('lowpass', 0.9)
const gale = noiseLoop('bandpass', 0.4)
const surf = noiseLoop('lowpass', 0.5)
// 봇(node)으로 돌릴 때는 import.meta.env 가 없다
const BASE: string = import.meta.env?.BASE_URL ?? '/'
const quake = noiseLoop('lowpass', 1.2)
/** 녹음한 물속 소리: 잠수해 있는 동안 깔린다 */
const sea = clipLoop(`${BASE}sounds/underwater.mp3`, 0.2)
const breeze = clipLoop(`${BASE}sounds/winter-wind.mp3`)
/** 녹음한 겨울 바람: 배경으로 아주 작게, 가끔 불어왔다 잦아든다 (v = 0 ~ 1) */
export const breezeSound = (v: number) => breeze(v <= 0 ? 0 : 0.05 * v)
/** 눈사태: 가까울수록 크게 우르릉거린다 (0 ~ 1) */
export const rumbleSound = (v: number) => quake(v <= 0 ? 0 : 0.08 + 0.3 * v, 90 + 120 * v)

/** 배경 음악의 음계 (분위기마다 다르다). 한 음씩 골라 울린다 */
const SCALES = {
  calm: [392, 440, 523, 587, 659, 784, 880],
  night: [440, 523, 587, 659, 784, 880, 1047],
  cold: [294, 330, 392, 440, 494],
  deep: [262, 294, 349, 392, 440, 523],
  dusk: [349, 415, 466, 523, 622, 698],
}
export type Mood = keyof typeof SCALES | 'danger'
let walk = 2
/** 한 음을 울리고, 다음 음까지의 시간(초)을 돌려준다 */
export function musicNote(mood: Mood, n: number) {
  if (mood === 'danger') {
    // 사냥꾼이 쫓아온다: 낮고 짧게 두근거린다
    tone(n % 2 ? 98 : 110, n % 2 ? 98 : 104, 0.2, 'triangle', 0.06)
    return 0.3
  }
  const sc = SCALES[mood]
  walk = Math.max(0, Math.min(sc.length - 1, walk + Math.round((Math.random() - 0.5) * 3.2)))
  const f = sc[walk], long = mood === 'night' || mood === 'cold' || mood === 'deep'
  tone(f, f, long ? 1.6 : 0.9, 'sine', 0.035)
  // 가끔 한 옥타브 위나 5도 위가 따라 울린다
  if (n % 4 === 0) tone(f * 1.5, f * 1.5, long ? 1.8 : 1.1, 'sine', 0.018, 0.12)
  if (mood === 'night' && n % 3 === 0) tone(f * 2, f * 2, 1.2, 'sine', 0.014, 0.3)
  if (n % 8 === 0) tone(sc[0] / 2, sc[0] / 2, 2.6, 'triangle', 0.022)
  return (long ? 1.5 : 0.85) + Math.random() * (long ? 1.4 : 0.7)
}
/** 미끄럼: v = 0(멈춤) ~ 1(가장 빠름). 빠를수록 크고 높다 */
export const slideSound = (v: number) => glide(v <= 0 ? 0 : 0.03 + 0.11 * v, 700 + 2600 * v)
/** 물속: 웅웅거리는 먹먹한 소리. v = 0 ~ 1 (빠르게 헤엄칠수록 물 가르는 소리가 더해진다) */
export const underSound = (on: boolean, v = 0) => { deep(on ? 0.04 + 0.07 * v : 0, 260 + 500 * v); sea(on ? 0.22 + 0.06 * v : 0) }
/** 바람: 눈보라가 셀수록 크다. t 로 세기가 출렁인다 */
export const windSound = (v: number, t = 0) => gale(v <= 0 ? 0 : v * (0.75 + 0.25 * Math.sin(t * 0.7)), 420 + 260 * Math.sin(t * 0.31))
/** 바닷가 물결: 물 가까이에서 쏴아 밀려왔다 빠진다 */
export const surfSound = (v: number, t = 0) => surf(v <= 0 ? 0 : v * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9)) ** 2), 500 + 500 * Math.max(0, Math.sin(t * 0.9)))
/** 모든 계속 소리를 끈다 (게임에서 나가거나 멈췄을 때) */
export function hush() { glide(0); deep(0); gale(0); surf(0); quake(0); breeze(0); sea(0) }

const coin = clip(`${BASE}sounds/coin.mp3`), levelUp = clip(`${BASE}sounds/level-up.mp3`), hop = clip(`${BASE}sounds/jump.mp3`), cry = clip(`${BASE}sounds/penguin-call.mp3`), plunge = clip(`${BASE}sounds/dive.mp3`), emerge = clip(`${BASE}sounds/water-out.mp3`), fizz = clip(`${BASE}sounds/bubbles.mp3`), snarl = clip(`${BASE}sounds/seal-growl.mp3`), flock = clip(`${BASE}sounds/colony.mp3`)

const shine = [1, 2, 3].map((n) => clip(`${BASE}sounds/star-${n}.mp3`))

export const sfx = {
  /** 동료를 처음 만났을 때 (녹음한 소리) */
  coin: () => coin(0.35),
  /** 도착했을 때 (녹음한 소리) */
  arrive: () => levelUp(0.5),
  unlock: () => void ac(),
  /** 폴짝 (녹음한 소리) */
  jump: () => hop(0.4),
  /** 눈 위에 착지: 폭 */
  land: (hard = 0.5) => {
    puff(900, 300, 0.16, 0.06 + 0.1 * hard)
    tone(150, 70, 0.1, 'sine', 0.05 + 0.07 * hard)
  },
  /** 뒤뚱뒤뚱 걷는 발소리: 눈 밟는 뽀득 */
  step: (run = 0) => puff(1500 + Math.random() * 700, 700, 0.07, 0.03 + 0.025 * run),
  /** 배를 깔고 미끄러져 나가는 순간: 쉬익 */
  slideGo: () => puff(600, 3200, 0.32, 0.16),
  /** 펭귄의 울음: 떨리는 두 음 */
  /** 울음: 크게 한 번 울고, 멀리 퍼지며 두 번 작게 되울린다 */
  call: () => { cry(0.65); cry(0.16, 0.42); cry(0.06, 0.84) },
  /** 무리가 따라 우는 소리: i 번째 동료가 wait 초 뒤에 작게 운다 */
  chorus: (i: number, wait: number) => cry(0.2 - i * 0.025, wait),
  /** 멀리서 돌아오는 대답 */
  answer: (i = 0) => {
    tone(820, 940, 0.12, 'triangle', 0.05, 0.45 + i * 0.13)
    tone(900, 760, 0.16, 'triangle', 0.05, 0.57 + i * 0.13)
  },
  /** 첨벙: size 0(찰박) ~ 1(풍덩) */
  splash: (size = 0.7) => splash(size),
  /** 물 밖으로 올라옴: 물 털기 */
  climb: () => emerge(0.4),
  /** 수면에서 헤엄: 찰박 */
  paddle: () => splash(0.08),
  /** 물속에서 가끔 보글보글 올라오는 공기방울 (녹음한 소리, 2초) */
  bubbles: () => fizz(0.2),
  /** 물속으로 잠김: 꼬르륵 */
  dive: () => { plunge(0.45); for (let i = 0; i < 3; i++) blub(0.04, 0.25 + i * 0.08) }
  ,
  /** 물 위로 얼굴을 내밂: 파아 */
  surface: () => emerge(0.22),
  /** 물속 빠르게: 슉 */
  dash: () => puff(300, 1400, 0.3, 0.12, 0, 'lowpass', 0.7),
  /** 물속에서 몸을 한 바퀴 굴림: 휘릭 */
  roll: () => { puff(400, 1100, 0.22, 0.07, 0, 'lowpass', 0.7); puff(1100, 400, 0.2, 0.05, 0.2, 'lowpass', 0.7); blub(0.03, 0.12); blub(0.03, 0.26) },
  /** 물속에서 올라오는 공기방울 */
  bubble: () => blub(0.03),
  /** 숨이 모자라다: 뚜, 뚜 */
  lowAir: () => { tone(880, 880, 0.09, 'triangle', 0.08); tone(880, 880, 0.09, 'triangle', 0.08, 0.16) },
  /** 숨이 다했다: 켁 */
  gasp: () => { tone(300, 180, 0.25, 'sawtooth', 0.08); for (let i = 0; i < 5; i++) blub(0.05, i * 0.05) },
  /** 물고기를 잡았다 */
  eat: () => { tone(600, 1100, 0.12, 'triangle', 0.09); blub(0.03, 0.1) },
  /** 물범이 물고기를 채 갔다 */
  steal: () => { tone(500, 260, 0.2, 'triangle', 0.07); puff(500, 1500, 0.2, 0.06, 0, 'lowpass') },
  /** 동료가 뒤처졌다: 걱정스러운 두 음 */
  stray: () => { tone(660, 620, 0.14, 'triangle', 0.07); tone(520, 440, 0.22, 'triangle', 0.07, 0.15) },
  /** 동료가 물에 들어가고 나오는 작은 소리 (가까울수록 크다) */
  buddySplash: (near = 1) => splash(0.12 + 0.18 * near),
  danger: () => tone(110, 55, 0.9, 'sawtooth', 0.15),
  /** 펭귄 무리가 가까워졌을 때: 수많은 펭귄의 울음이 잠깐 들려온다 (녹음한 소리, 4초). near = 0(멀리서) ~ 1(코앞) */
  colony: (near = 0.5) => flock(0.18 + 0.3 * near),
  /** 표범물범이 쫓기 시작하거나 돌진할 때: 그르릉 (녹음한 소리) */
  growl: () => snarl(0.55),
  /** 동굴의 물방울: 맑게 떨어지고 작게 한 번 더 울린다 */
  drip: () => { const f = 1500 + Math.random() * 900; tone(f, f * 0.55, 0.07, 'sine', 0.03); tone(f, f * 0.55, 0.07, 'sine', 0.012, 0.28); tone(f, f * 0.55, 0.07, 'sine', 0.005, 0.56) },
  /** 동료의 재잘거림: 무리가 클수록 자주 들린다 */
  chirp: (near = 1) => { const f = 620 + Math.random() * 420; tone(f, f + 90 + Math.random() * 120, 0.09, 'triangle', 0.012 + 0.02 * near) },
  hurt: () => { tone(220, 70, 0.3, 'sawtooth', 0.09); splash(0.5) },
  sad: () => {
    tone(392, 370, 0.4, 'triangle', 0.08)
    tone(294, 262, 0.7, 'triangle', 0.08, 0.4)
  },
  found: () => {
    tone(523, 523, 0.1, 'triangle', 0.09)
    tone(784, 784, 0.2, 'triangle', 0.09, 0.1)
  },
  /** 결과 화면의 별: 칭, 칭, 칭 — 갈수록 높아지고 세 번째는 화음으로 울린다 */
  star: (i: number) => {
    // 별이 하나씩 찰 때마다 반짝 (녹음한 소리, 별마다 다른 소리)
    if (shine[i]) return shine[i](0.5)
    const f = 1568
    tone(f, f, 0.45, 'triangle', 0.12)
    tone(f * 2, f * 2, 0.3, 'sine', 0.06)
    if (i === 2) [2093, 2637, 3136].forEach((g, k) => tone(g, g, 0.5, 'sine', 0.05, 0.12 + k * 0.09))
  },
  /** 골인: 신나는 팡파르 */
  cheer: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.12)),
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.11)),
}
