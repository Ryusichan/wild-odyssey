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
  jump: () => tone(200, 330, 0.12, 'triangle', 0.06),
  swipe: () => tone(500, 140, 0.12, 'sawtooth', 0.05),
  /** 어린 곰은 낑낑, 다 자란 곰은 낮게 으르렁 */
  roar: (grown: boolean) => {
    if (grown) {
      tone(140, 60, 0.9, 'sawtooth', 0.16)
      tone(95, 45, 0.9, 'square', 0.08)
    } else {
      tone(520, 380, 0.22, 'triangle', 0.09)
      tone(560, 420, 0.2, 'triangle', 0.07, 0.24)
    }
  },
  growl: () => tone(110, 50, 1.1, 'sawtooth', 0.18),
  eat: () => {
    tone(300, 220, 0.07, 'square', 0.06)
    tone(320, 230, 0.07, 'square', 0.06, 0.12)
    tone(340, 240, 0.07, 'square', 0.06, 0.24)
  },
  catch: () => tone(600, 1100, 0.14, 'triangle', 0.1),
  thud: () => tone(160, 70, 0.14, 'square', 0.09),
  splash: () => tone(500, 90, 0.3, 'sine', 0.1),
  sting: () => tone(1400, 900, 0.08, 'square', 0.05),
  hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.09),
  found: () => {
    tone(523, 523, 0.1, 'triangle', 0.09)
    tone(784, 784, 0.2, 'triangle', 0.09, 0.1)
  },
  done: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 'triangle', 0.1, i * 0.11)),
}
