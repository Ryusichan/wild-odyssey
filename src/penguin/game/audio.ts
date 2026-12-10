// 에셋 없이 WebAudio 로 만드는 짧은 효과음
let ctx: AudioContext | null = null

function ac() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null
  if (!ctx) ctx = new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function tone(from: number, to: number, dur: number, type: OscillatorType = 'square', vol = 0.08, delay = 0) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + delay
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(to, t + dur)
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

export const sfx = {
  unlock: () => void ac(),
  jump: () => tone(260, 420, 0.1, 'triangle', 0.06),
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
  splash: () => tone(500, 90, 0.3, 'sine', 0.1),
  eat: () => tone(600, 1100, 0.12, 'triangle', 0.09),
  slide: () => tone(180, 120, 0.25, 'sine', 0.05),
  danger: () => tone(110, 55, 0.9, 'sawtooth', 0.15),
  hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.09),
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
