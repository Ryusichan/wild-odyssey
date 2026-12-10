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
  jump: () => tone(330, 660, 0.16, 'square', 0.05),
  doubleJump: () => tone(520, 1040, 0.16, 'square', 0.05),
  pick: () => tone(440, 880, 0.09, 'triangle', 0.09),
  place: () => tone(260, 180, 0.1, 'square', 0.07),
  right: () => {
    tone(988, 988, 0.07, 'triangle', 0.09)
    tone(1319, 1319, 0.16, 'triangle', 0.09, 0.07)
  },
  toss: () => tone(500, 200, 0.12, 'triangle', 0.06),
  stomp: () => tone(300, 90, 0.18, 'sawtooth', 0.08),
  spring: () => tone(200, 1200, 0.3, 'triangle', 0.1),
  hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.09),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.1, i * 0.12)),
}
