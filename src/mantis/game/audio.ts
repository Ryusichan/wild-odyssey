// 사마귀 게임의 소리. 도구는 src/shared/sound.ts (미션 완료와 배경 소리는 그리즐리의 녹음 파일을 같이 쓰고, 나머지는 만들어 낸다)
import { ac, clip, clipLoop, noiseLoop, puff, tone } from '../../shared/sound'

const BASE = `${import.meta.env?.BASE_URL ?? '/'}sounds/`
const birds = clipLoop(BASE + 'forest-birds.mp3'), crickets = clipLoop(BASE + 'forest-night.mp3'), leaves = clipLoop(BASE + 'leaves-rustle.mp3')
const stream = noiseLoop('bandpass', 0.5), rainfall = noiseLoop('highpass', 0.4)
/** 놀이터: 한낮의 새소리 (그리즐리의 녹음을 같이 쓴다)와 멀리서 웅성대는 소리 */
const park = clipLoop(BASE + 'bird-song.mp3'), murmur = noiseLoop('bandpass', 0.9)
/** 배경 소리: 낮의 새소리와 풀잎 소리, 밤의 숲, 개울(가까울수록), 비. 모두 0~1 */
export function ambience(day: number, night: number, river: number, rain: number, play = 0) {
  park(play * 0.06); murmur(play * 0.012, 520)
  birds(day * 0.07 * (1 - 0.6 * play)); leaves(day * 0.05); crickets(night * 0.1); stream(river * 0.05, 900); rainfall(rain * 0.045, 2600)
}
export const hush = () => ambience(0, 0, 0, 0)

const badge = clip(`${import.meta.env?.BASE_URL ?? '/'}sounds/mission-done.mp3`)

const lastAt: Record<string, number> = {}
/** 같은 소리가 sec 초 안에 다시 나지 않게 한다 */
function gap(key: string, sec: number) { const t = typeof performance === 'undefined' ? 0 : performance.now(); if (t - (lastAt[key] ?? -1e9) < sec * 1000) return false; lastAt[key] = t; return true }

export const sfx = {
  unlock: () => { ac(); badge(0) },
  /** 귀뚜라미: 가까울수록 크게 들린다 */
  chirp: (near: number) => { for (let i = 0; i < 3; i++) tone(4200, 4400, 0.045, 'sine', 0.012 + 0.07 * near, i * 0.07) },
  step: () => puff(2600 + Math.random() * 900, 1400, 0.03, 0.012, 0, 'highpass'),
  jump: () => { tone(520, 900, 0.09, 'triangle', 0.06); puff(900, 2200, 0.08, 0.03) },
  land: () => puff(900, 300, 0.07, 0.05, 0, 'lowpass'),
  /** 앞다리로 낚아챈다 */
  strike: () => { puff(1200, 4200, 0.07, 0.07); tone(900, 300, 0.06, 'square', 0.025) },
  eat: () => { for (let i = 0; i < 3; i++) puff(1800, 900, 0.05, 0.05, i * 0.13) },
  catch: () => tone(700, 1300, 0.12, 'triangle', 0.09),
  sip: () => { tone(900, 1500, 0.1, 'sine', 0.07); tone(1100, 1800, 0.1, 'sine', 0.06, 0.14) },
  /** 파리가 날아오른다 */
  buzz: () => tone(240, 320, 0.25, 'sawtooth', 0.025),
  /** 줄기를 붙잡는다 */
  grab: () => puff(1500, 700, 0.05, 0.04),
  /** 거인의 발소리: 가까울수록 크다 (0~1) */
  stomp: (near: number) => { tone(70, 38, 0.22, 'sine', 0.05 + 0.2 * near); puff(260, 90, 0.2, 0.03 + 0.09 * near, 0, 'lowpass') },
  /** 들켰다 */
  spot: () => { tone(660, 660, 0.09, 'square', 0.05); tone(880, 880, 0.14, 'square', 0.05, 0.11) },
  /** 손·채집망이 내려온다 */
  whoosh: () => puff(300, 1800, 0.3, 0.09),
  slam: () => { tone(120, 50, 0.2, 'sine', 0.2); puff(500, 150, 0.2, 0.1, 0, 'lowpass') },
  dodge: () => { tone(600, 900, 0.08, 'triangle', 0.07); tone(900, 1300, 0.1, 'triangle', 0.07, 0.09) },
  caught: () => tone(420, 160, 0.4, 'triangle', 0.1),
  safe: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.07, i * 0.1)),
  molt: () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.08, i * 0.12)),
  done: () => badge(0.8),
  // ── 놀이터 ── 가까울수록 크게(near 0~1), 같은 소리가 겹치지 않게 사이를 둔다
  /** 아이들의 웃음소리 */
  giggle: (near: number) => { if (near > 0.02 && gap('giggle', 1.2)) { const f = 900 + Math.random() * 500; for (let i = 0; i < 4; i++) tone(f * (1 + 0.12 * (i % 2)), f * (1.1 + 0.12 * (i % 2)), 0.07, 'triangle', 0.035 * near, i * 0.09) } },
  /** "저기!" 하고 부르는 소리 */
  call: (near: number) => { if (gap('call', 1)) { tone(760, 980, 0.16, 'triangle', 0.05 + 0.07 * near); tone(980, 820, 0.26, 'triangle', 0.05 + 0.07 * near, 0.18) } },
  /** 미끄럼을 타며 지르는 소리 */
  whee: (near: number) => { if (near > 0.02 && gap('whee', 2)) { tone(700, 1500, 0.55, 'sine', 0.06 * near); puff(900, 2600, 0.6, 0.03 * near) } },
  /** 그네와 시소가 삐걱 */
  creak: (near: number) => { if (near > 0.02 && gap('creak', 0.5)) { tone(540, 640, 0.14, 'sawtooth', 0.02 * near); tone(660, 560, 0.12, 'sawtooth', 0.016 * near, 0.13) } },
  /** 자전거의 따르릉 */
  bell: (near: number) => { if (gap('bell', 0.8)) for (let i = 0; i < 4; i++) tone(2100, 2050, 0.09, 'sine', 0.05 * near, i * 0.08) },
  /** 공 차는 소리 */
  kick: (near: number) => { if (near > 0.02 && gap('kick', 0.3)) { tone(190, 70, 0.12, 'sine', 0.22 * near); puff(1400, 500, 0.06, 0.08 * near) } },
  /** 채집망을 휘두른다 */
  net: () => { if (gap('net', 0.4)) puff(500, 2600, 0.22, 0.1) },
  /** 날갯짓 */
  flap: () => { if (gap('flap', 0.1)) puff(520 + Math.random() * 160, 1300, 0.05, 0.022) },
  /** 모래를 밟는 소리 */
  sand: () => puff(900 + Math.random() * 300, 380, 0.05, 0.022, 0, 'lowpass'),
  /** 참새가 운다 */
  tweet: () => { if (gap('tweet', 1.5)) for (let i = 0; i < 3; i++) tone(3300, 4300 - i * 250, 0.06, 'sine', 0.045, i * 0.1) },
  /** 배지가 가까이 있다: 작은 종소리 */
  near: () => { if (gap('near', 2)) [1760, 2349].forEach((f, i) => tone(f, f, 0.35, 'sine', 0.03, i * 0.13)) },
  /** 무당벌레 배지를 얻었다 */
  find: () => [784, 1047, 1319, 1568].forEach((f, i) => tone(f, f, 0.2, 'sine', 0.07, i * 0.09)),
}
