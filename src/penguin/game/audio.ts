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

// 눈 소리는 음이 아니라 "쉬이" 하는 바람 같은 잡음이다
let hiss: AudioBuffer | null = null
function noiseBuf(c: AudioContext) {
  if (hiss) return hiss
  hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return hiss
}

/** 짧은 잡음 한 번: from → to 로 음색(걸러내는 높이)이 움직인다 */
function puff(from: number, to: number, dur: number, vol = 0.1, delay = 0) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + delay
  const src = c.createBufferSource()
  src.buffer = noiseBuf(c)
  const f = c.createBiquadFilter()
  f.type = 'bandpass'; f.Q.value = 0.8
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(to, t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.001, t)
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t, Math.random())
  src.stop(t + dur + 0.02)
}

// 미끄럼 타는 동안 계속 나는 소리: 한 번 만들어 두고 빠르기에 따라 크기와 높이만 바꾼다
let glide: { g: GainNode; f: BiquadFilterNode } | null = null
/** 매 프레임 부른다. v = 0(멈춤) ~ 1(가장 빠름). 0이면 조용해진다 */
export function slideSound(v: number) {
  if (!ctx || ctx.state !== 'running') return // 아직 화면을 누르기 전이면 소리를 만들지 않는다
  if (!glide) {
    if (v <= 0) return
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf(ctx); src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = 'bandpass'; f.Q.value = 0.6
    const g = ctx.createGain()
    g.gain.value = 0
    src.connect(f).connect(g).connect(ctx.destination)
    src.start()
    glide = { g, f }
  }
  const t = ctx.currentTime
  glide.g.gain.setTargetAtTime(v <= 0 ? 0 : 0.03 + 0.11 * v, t, v <= 0 ? 0.08 : 0.05)
  glide.f.frequency.setTargetAtTime(700 + 2600 * v, t, 0.08)
}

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
