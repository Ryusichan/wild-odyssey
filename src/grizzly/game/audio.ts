// 그리즐리 게임의 소리. 도구는 src/shared/sound.ts
import { ac, blub, buzzLoop, noiseLoop, puff, splash, tone } from '../../shared/sound'

// 계속 나는 소리 (components/Sounds.tsx 가 매 프레임 크기를 정한다)
const river = noiseLoop('lowpass', 0.4)
const gale = noiseLoop('bandpass', 0.4)
const bees = buzzLoop(205)
/** 강물: 가까울수록 크다 (0~1) */
export const riverSound = (near: number, t = 0) => river(near <= 0 ? 0 : near * (0.085 + 0.015 * Math.sin(t * 1.7)), 900 + 300 * Math.sin(t * 0.6))
/** 바람: 겨울에 크고, 숲에서는 나뭇잎 스치는 정도 */
export const windSound = (v: number, t = 0) => gale(v <= 0 ? 0 : v * (0.7 + 0.3 * Math.sin(t * 0.6)), 380 + 220 * Math.sin(t * 0.27))
/** 벌떼: 가까울수록 크다 (0~1) */
export const beeSound = (near: number) => bees(near * 0.09)
/** 모든 계속 소리를 끈다 */
export function hush() { river(0); gale(0); bees(0) }

export const sfx = {
  unlock: () => void ac(),
  jump: () => { tone(200, 360, 0.13, 'triangle', 0.1); puff(500, 1200, 0.1, 0.04) },
  /** 착지: 쿵 (자란 곰일수록 무겁다) */
  land: (hard = 0.5, grown = false) => { tone(grown ? 110 : 170, 50, 0.14, 'sine', 0.08 + 0.1 * hard); puff(600, 200, 0.14, 0.05 + 0.06 * hard, 0, 'lowpass') },
  /** 발소리: 풀·흙 밟는 소리. 눈 위에서는 뽀득 */
  step: (run = 0, grown = false, snow = false) =>
    snow ? puff(1500 + Math.random() * 600, 700, 0.08, 0.035 + 0.03 * run)
      : puff((grown ? 380 : 560) + Math.random() * 200, 160, 0.08, 0.04 + 0.045 * run, 0, 'lowpass', 0.6),
  swipe: () => { puff(500, 2600, 0.14, 0.09); tone(500, 140, 0.12, 'sawtooth', 0.04) },
  /** 어린 곰은 낑낑, 다 자란 곰은 낮게 으르렁 */
  roar: (grown: boolean) => {
    if (grown) {
      tone(140, 60, 0.9, 'sawtooth', 0.16)
      tone(95, 45, 0.9, 'square', 0.08)
      puff(300, 120, 0.9, 0.08, 0, 'lowpass')
    } else {
      tone(520, 380, 0.22, 'triangle', 0.09)
      tone(560, 420, 0.2, 'triangle', 0.07, 0.24)
    }
  },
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
  sting: () => tone(1400, 900, 0.08, 'square', 0.05),
  hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.09),
  found: () => {
    tone(523, 523, 0.1, 'triangle', 0.09)
    tone(784, 784, 0.2, 'triangle', 0.09, 0.1)
  },
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.11)),
}
