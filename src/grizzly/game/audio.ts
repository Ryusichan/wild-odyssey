// 그리즐리 게임의 소리. 도구는 src/shared/sound.ts
import { ac, blub, buzzLoop, clip, clipLoop, noiseLoop, puff, splash, tone } from '../../shared/sound'

// 계속 나는 소리 (components/Sounds.tsx 가 매 프레임 크기를 정한다)
const river = noiseLoop('lowpass', 0.4)
const gale = noiseLoop('bandpass', 0.4)
const bees = buzzLoop(205)
const rain = noiseLoop('highpass', 0.5)
// 녹음한 숲의 새소리 (봇을 node 로 돌릴 때는 import.meta.env 가 없다)
const birds = clipLoop(`${import.meta.env?.BASE_URL ?? '/'}sounds/forest-birds.mp3`)
/** 새소리: 배경으로 은은하게 (0~1) */
export const birdSound = (v: number) => birds(v * 0.1)
// 녹음한 잔잔한 바람에 나뭇잎이 흔들리는 소리
const leaves = clipLoop(`${import.meta.env?.BASE_URL ?? '/'}sounds/leaves-rustle.mp3`)
/** 나뭇잎 소리: 가끔 불어왔다 잦아든다 (0~1) */
export const leafSound = (v: number) => leaves(v * 0.1)
// 녹음한 새 한 마리의 지저귐 (깔려 있는 숲소리 위에 가끔 또렷하게)
const song = clipLoop(`${import.meta.env?.BASE_URL ?? '/'}sounds/bird-song.mp3`)
/** 새 지저귐: 가끔 가까이서 들린다 (0~1) */
export const songSound = (v: number) => song(v * 0.11)
// 녹음한 밤 숲의 소리 (풀벌레)
const night = clipLoop(`${import.meta.env?.BASE_URL ?? '/'}sounds/forest-night.mp3`)
/** 밤 숲: 밤 동안 깔린다 (0~1) */
export const nightSound = (v: number) => night(v * 0.1)
const SND = `${import.meta.env?.BASE_URL ?? '/'}sounds/`
// 파일의 크기는 맞춰 두었다: 효과음은 가장 큰 곳이 -2dB, 배경은 평균 -20 LUFS 안팎 (새소리만 -23)
const bearRoar = clip(`${SND}bear-roar.mp3`), cubRoar = clip(`${SND}cub-roar.mp3`), swish = clip(`${SND}swipe.mp3`), badge = clip(`${SND}mission-done.mp3`)
/** 빗소리 (0~1) */
export const rainSound = (v: number) => rain(v * 0.06, 2600)
/** 강물: 가까울수록 크다 (0~1) */
export const riverSound = (near: number, t = 0) => river(near <= 0 ? 0 : near * (0.085 + 0.015 * Math.sin(t * 1.7)), 900 + 300 * Math.sin(t * 0.6))
/** 바람: 겨울에 크고, 숲에서는 나뭇잎 스치는 정도 */
export const windSound = (v: number, t = 0) => gale(v <= 0 ? 0 : v * (0.7 + 0.3 * Math.sin(t * 0.6)), 380 + 220 * Math.sin(t * 0.27))
/** 벌떼: 가까울수록 크다 (0~1) */
export const beeSound = (near: number) => bees(near * 0.09)
/** 모든 계속 소리를 끈다 */
export function hush() { river(0); gale(0); bees(0); rain(0); birds(0); leaves(0); night(0); song(0) }

export const sfx = {
  /** 소리를 켜고, 효과음 파일을 미리 받아 둔다 (크기 0 으로 한 번 불러 두면 첫 포효가 늦지 않는다) */
  unlock: () => { ac(); bearRoar(0); cubRoar(0); swish(0); badge(0) },
  jump: () => { tone(200, 360, 0.13, 'triangle', 0.1); puff(500, 1200, 0.1, 0.04) },
  /** 착지: 쿵 (자란 곰일수록 무겁다) */
  land: (hard = 0.5, grown = false) => { tone(grown ? 110 : 170, 50, 0.14, 'sine', 0.08 + 0.1 * hard); puff(600, 200, 0.14, 0.05 + 0.06 * hard, 0, 'lowpass') },
  /** 발소리: 풀·흙 밟는 소리. 눈 위에서는 뽀득 */
  step: (run = 0, grown = false, snow = false) =>
    snow ? puff(1500 + Math.random() * 600, 700, 0.08, 0.035 + 0.03 * run)
      : puff((grown ? 380 : 560) + Math.random() * 200, 160, 0.08, 0.04 + 0.045 * run, 0, 'lowpass', 0.6),
  /** 녹음한 휘두르는 소리 */
  swipe: () => swish(0.6),
  /** 녹음한 곰 포효. 어린 곰은 같은 소리를 높고 짧게 다듬은 것 */
  roar: (grown: boolean) => (grown ? bearRoar(0.45) : cubRoar(0.4)),
  /** 엄마 곰이 부르거나 대답하는 낮고 부드러운 울음 (vol 0~1: 멀수록 작게) */
  mom: (vol = 1, delay = 0) => { tone(230, 170, 0.34, 'triangle', 0.1 * vol, delay); tone(205, 150, 0.3, 'triangle', 0.08 * vol, delay + 0.38) },
  growl: () => { tone(110, 50, 1.1, 'sawtooth', 0.18); puff(260, 110, 1.0, 0.07, 0, 'lowpass') },
  /** 늑대가 달려든다: 짧은 으르렁 */
  snarl: () => { tone(190, 120, 0.35, 'sawtooth', 0.09); puff(700, 300, 0.3, 0.05) },
  /** 늑대가 물러난다: 깨갱 */
  yelp: () => { tone(900, 600, 0.12, 'triangle', 0.08); tone(760, 480, 0.16, 'triangle', 0.07, 0.14) },
  eat: () => {
    for (let i = 0; i < 3; i++) { tone(300 + i * 20, 220 + i * 10, 0.07, 'square', 0.05, i * 0.12); puff(1200, 500, 0.05, 0.05, i * 0.12) }
  },
  catch: () => tone(600, 1100, 0.14, 'triangle', 0.1),
  thud: () => { tone(160, 70, 0.14, 'square', 0.09); puff(500, 180, 0.1, 0.07, 0, 'lowpass') },
  /** 벌집이 떨어졌다: 우지끈 툭 */
  drop: () => { puff(2400, 600, 0.18, 0.1); tone(120, 50, 0.2, 'sine', 0.14, 0.16); puff(400, 150, 0.18, 0.08, 0.16, 'lowpass') },
  /** 첨벙: size 0(찰박) ~ 1(풍덩) */
  splash: (size = 0.7) => splash(size),
  /** 얕은 물을 걷거나 헤엄치는 소리 */
  wade: (size = 0.1) => splash(size),
  /** 물 밖으로: 몸을 턴다 */
  shake: () => { for (let i = 0; i < 4; i++) puff(1600, 3400, 0.07, 0.05, i * 0.07, 'highpass'); blub(0.03, 0.3) },
  /** 냄새 맡기: 킁킁 */
  sniff: () => { puff(900, 2400, 0.09, 0.07); puff(900, 2400, 0.09, 0.07, 0.14) },
  /** 낙엽 더미: 바스락 */
  rustle: () => { for (let i = 0; i < 5; i++) puff(2200 + Math.random() * 1800, 900, 0.07, 0.06, i * 0.05, 'highpass') },
  /** 민들레 홀씨: 후 */
  poof: () => puff(1800, 3600, 0.22, 0.035, 0, 'highpass'),
  /** 개구리: 개굴 */
  croak: () => { tone(260, 380, 0.07, 'square', 0.04); tone(300, 420, 0.08, 'square', 0.04, 0.1) },
  sting: () => tone(1400, 900, 0.08, 'square', 0.05),
  hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.09),
  found: () => {
    tone(523, 523, 0.1, 'triangle', 0.09)
    tone(784, 784, 0.2, 'triangle', 0.09, 0.1)
  },
  /** 미션 완료: 녹음한 소리 */
  done: () => badge(0.8),
}
