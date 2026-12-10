// 펭귄 게임의 소리. 도구는 src/shared/sound.ts
import { ac, blub, noiseLoop, puff, splash, tone } from '../../shared/sound'

// 계속 나는 소리 (components/Sounds.tsx 가 매 프레임 크기를 정한다)
const glide = noiseLoop('bandpass', 0.6)
const deep = noiseLoop('lowpass', 0.9)
const gale = noiseLoop('bandpass', 0.4)
const surf = noiseLoop('lowpass', 0.5)
/** 미끄럼: v = 0(멈춤) ~ 1(가장 빠름). 빠를수록 크고 높다 */
export const slideSound = (v: number) => glide(v <= 0 ? 0 : 0.03 + 0.11 * v, 700 + 2600 * v)
/** 물속: 웅웅거리는 먹먹한 소리. v = 0 ~ 1 (빠르게 헤엄칠수록 물 가르는 소리가 더해진다) */
export const underSound = (on: boolean, v = 0) => deep(on ? 0.1 + 0.1 * v : 0, 260 + 500 * v)
/** 바람: 눈보라가 셀수록 크다. t 로 세기가 출렁인다 */
export const windSound = (v: number, t = 0) => gale(v <= 0 ? 0 : v * (0.75 + 0.25 * Math.sin(t * 0.7)), 420 + 260 * Math.sin(t * 0.31))
/** 바닷가 물결: 물 가까이에서 쏴아 밀려왔다 빠진다 */
export const surfSound = (v: number, t = 0) => surf(v <= 0 ? 0 : v * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9)) ** 2), 500 + 500 * Math.max(0, Math.sin(t * 0.9)))
/** 모든 계속 소리를 끈다 (게임에서 나가거나 멈췄을 때) */
export function hush() { glide(0); deep(0); gale(0); surf(0) }

export const sfx = {
  unlock: () => void ac(),
  /** 폴짝: 통 튀어 오르는 소리 */
  jump: () => {
    tone(330, 760, 0.16, 'triangle', 0.13)
    tone(660, 1320, 0.1, 'sine', 0.05, 0.02)
  },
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
  call: () => {
    tone(620, 760, 0.18, 'sawtooth', 0.07)
    tone(700, 560, 0.3, 'sawtooth', 0.07, 0.18)
  },
  /** 멀리서 돌아오는 대답 */
  answer: (i = 0) => {
    tone(820, 940, 0.12, 'triangle', 0.05, 0.45 + i * 0.13)
    tone(900, 760, 0.16, 'triangle', 0.05, 0.57 + i * 0.13)
  },
  /** 첨벙: size 0(찰박) ~ 1(풍덩) */
  splash: (size = 0.7) => splash(size),
  /** 물 밖으로 올라옴: 물 털기 */
  climb: () => { puff(1800, 3200, 0.14, 0.05, 0, 'highpass'); blub(0.03, 0.08); blub(0.03, 0.16) },
  /** 수면에서 헤엄: 찰박 */
  paddle: () => splash(0.08),
  /** 물속으로 잠김: 꼬르륵 */
  dive: () => { puff(700, 180, 0.3, 0.1, 0, 'lowpass'); for (let i = 0; i < 4; i++) blub(0.05, 0.05 + i * 0.07) }
  ,
  /** 물 위로 얼굴을 내밂: 파아 */
  surface: () => { splash(0.25); puff(900, 2600, 0.18, 0.05, 0.05) },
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
    const f = [1047, 1319, 1568][i] ?? 1568
    tone(f, f, 0.45, 'triangle', 0.12)
    tone(f * 2, f * 2, 0.3, 'sine', 0.06)
    if (i === 2) [2093, 2637, 3136].forEach((g, k) => tone(g, g, 0.5, 'sine', 0.05, 0.12 + k * 0.09))
  },
  /** 골인: 신나는 팡파르 */
  cheer: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.12)),
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.11)),
}
