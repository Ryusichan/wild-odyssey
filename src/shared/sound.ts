// 두 게임이 함께 쓰는 소리 도구. 소리 파일 없이 WebAudio 로 만든다.
// - tone: 음이 있는 짧은 소리 (삑, 뿅, 팡파르)
// - puff: 걸러낸 잡음 한 번 (눈, 물, 바람, 발소리처럼 음이 없는 소리)
// - noiseLoop / buzzLoop: 계속 나는 소리 (미끄럼, 물속, 바람, 강물, 벌떼). 크기만 바꿔 가며 쓴다.
let ctx: AudioContext | null = null
let muted = false
/** 소리 끄기/켜기. 게임을 나갈 때는 켜 둔다 (다른 게임에는 끄는 단추가 없다) */
export function setMuted(on: boolean) { muted = on; if (ctx) void (on ? ctx.suspend() : ctx.resume()) }

/** 소리를 낼 준비. 화면을 처음 누를 때 불러야 브라우저가 소리를 허락한다 */
export function ac() {
  if (muted || typeof window === 'undefined' || !('AudioContext' in window)) return null
  if (!ctx) {
    ctx = new AudioContext()
    // 탭을 가리면 조용히, 돌아오면 다시
    document.addEventListener('visibilitychange', () => { if (ctx) void (document.hidden || muted ? ctx.suspend() : ctx.resume()) })
  }
  if (ctx.state === 'suspended' && !document.hidden) void ctx.resume()
  return ctx
}

/** 이미 켜져 있을 때만 돌려준다 (매 프레임 부르는 소리가 멋대로 소리 장치를 깨우지 않도록) */
const live = () => (ctx && ctx.state === 'running' ? ctx : null)

export function tone(from: number, to: number, dur: number, type: OscillatorType = 'square', vol = 0.08, delay = 0) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + delay
  const osc = c.createOscillator()
  const gain = c.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, t)
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + dur)
  gain.gain.setValueAtTime(vol, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur)
  osc.connect(gain).connect(c.destination)
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

let hiss: AudioBuffer | null = null
function noiseBuf(c: AudioContext) {
  if (hiss) return hiss
  hiss = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = hiss.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return hiss
}

/** 잡음 한 번: 걸러내는 높이가 from → to 로 움직인다. kind 로 음색을 고른다 (lowpass 는 둔탁, highpass 는 가늘게) */
export function puff(from: number, to: number, dur: number, vol = 0.1, delay = 0, kind: BiquadFilterType = 'bandpass', q = 0.8) {
  const c = ac()
  if (!c) return
  const t = c.currentTime + delay
  const src = c.createBufferSource()
  src.buffer = noiseBuf(c)
  const f = c.createBiquadFilter()
  f.type = kind; f.Q.value = q
  f.frequency.setValueAtTime(from, t)
  f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur)
  const g = c.createGain()
  g.gain.setValueAtTime(0.001, t)
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.03, dur / 3))
  g.gain.exponentialRampToValueAtTime(0.001, t + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(t, Math.random())
  src.stop(t + dur + 0.02)
}

/** 계속 나는 잡음. 돌려받은 함수를 매 프레임 부른다: (크기 0~, 걸러내는 높이). 0 이면 조용해진다 */
export function noiseLoop(kind: BiquadFilterType, q = 0.6) {
  let n: { g: GainNode; f: BiquadFilterNode } | null = null
  return (vol: number, freq = 1000) => {
    const c = live()
    if (!c) return
    if (!n) {
      if (vol <= 0) return
      const src = c.createBufferSource()
      src.buffer = noiseBuf(c); src.loop = true
      const f = c.createBiquadFilter()
      f.type = kind; f.Q.value = q
      const g = c.createGain()
      g.gain.value = 0
      src.connect(f).connect(g).connect(c.destination)
      src.start(0, Math.random())
      n = { g, f }
    }
    n.g.gain.setTargetAtTime(Math.max(0, vol), c.currentTime, vol <= 0 ? 0.08 : 0.12)
    n.f.frequency.setTargetAtTime(freq, c.currentTime, 0.1)
  }
}

/**
 * 녹음한 소리 파일을 한 번 낸다 (효과음). 돌려받은 함수를 부르면 난다: (크기).
 * 파일은 처음 부를 때 내려받고, 다 받으면 바로 낸다. 너무 잇달아 부르면(0.12초 안) 한 번만 난다.
 */
export function clip(url: string) {
  let buf: AudioBuffer | null = null, asked = false, last = -1
  const play = (c: AudioContext, vol: number, delay: number) => {
    // 늦춰서 내는 소리(메아리)는 잇달아 나도 된다
    if (!buf || (delay <= 0 && c.currentTime - last < 0.12)) return
    if (delay <= 0) last = c.currentTime
    const src = c.createBufferSource(), g = c.createGain()
    src.buffer = buf; g.gain.value = vol
    src.connect(g).connect(c.destination)
    src.start(c.currentTime + delay)
  }
  /** (크기, 몇 초 뒤에 낼지) */
  return (vol = 0.5, delay = 0) => {
    const c = ac()
    if (!c) return
    if (buf) return play(c, vol, delay)
    if (asked) return
    asked = true
    fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((d) => { buf = d; play(c, vol, delay) }).catch(() => { asked = false })
  }
}

/**
 * 녹음한 소리 파일을 계속 돌린다 (바람 같은 배경 소리). 돌려받은 함수를 매 프레임 부른다: (크기 0~).
 * 파일은 처음 소리가 필요할 때 한 번만 내려받는다. 받지 못하면 조용히 넘어간다. rise = 소리가 커지는 데 걸리는 시간(초).
 */
export function clipLoop(url: string, rise = 1.2) {
  let g: GainNode | null = null, asked = false
  return (vol: number) => {
    const c = live()
    if (!c) return
    if (!g) {
      if (vol <= 0 || asked) return
      asked = true
      fetch(url).then((r) => r.arrayBuffer()).then((b) => c.decodeAudioData(b)).then((buf) => {
        const src = c.createBufferSource()
        src.buffer = buf; src.loop = true
        // mp3 는 앞뒤에 아주 짧은 빈 소리가 붙는다: 그만큼 건너뛰어 이음매에서 끊기지 않게 한다
        src.loopStart = 0.03; src.loopEnd = buf.duration - 0.03
        g = c.createGain()
        g.gain.value = 0
        src.connect(g).connect(c.destination)
        src.start(0, Math.random() * buf.duration)
      }).catch(() => {})
      return
    }
    g.gain.setTargetAtTime(Math.max(0, vol), c.currentTime, vol <= 0 ? Math.min(0.3, rise) : rise)
  }
}

/** 계속 나는 붕붕 소리 (벌떼): 살짝 어긋난 두 음이 떨린다 */
export function buzzLoop(freq = 210) {
  let g: GainNode | null = null
  return (vol: number) => {
    const c = live()
    if (!c) return
    if (!g) {
      if (vol <= 0) return
      g = c.createGain()
      g.gain.value = 0
      const lp = c.createBiquadFilter()
      lp.type = 'lowpass'; lp.frequency.value = 1400
      for (const d of [0, 9]) {
        const o = c.createOscillator()
        o.type = 'sawtooth'; o.frequency.value = freq + d
        o.connect(lp); o.start()
      }
      // 떨림
      const lfo = c.createOscillator(), depth = c.createGain(), trem = c.createGain()
      lfo.frequency.value = 23; depth.gain.value = 0.35; trem.gain.value = 0.65
      lfo.connect(depth).connect(trem.gain); lfo.start()
      lp.connect(trem).connect(g).connect(c.destination)
    }
    g.gain.setTargetAtTime(Math.max(0, vol), c.currentTime, 0.12)
  }
}

/** 첨벙: size 0(찰박) ~ 1(풍덩). 둔탁한 물 덩어리 + 쏴 하는 물보라 + 뒤따르는 물방울 */
export function splash(size = 0.6) {
  const s = Math.max(0, Math.min(1, size))
  puff(900 + 500 * s, 220, 0.22 + 0.3 * s, 0.07 + 0.13 * s, 0, 'lowpass', 0.5)
  puff(2600, 1200, 0.18 + 0.25 * s, 0.03 + 0.06 * s, 0.02, 'highpass', 0.5)
  if (s > 0.3) tone(190, 55, 0.16 + 0.12 * s, 'sine', 0.05 + 0.1 * s)
  for (let i = 0; i < 2 + Math.round(s * 3); i++) {
    const f = 900 + Math.random() * 1500
    tone(f, f * 1.7, 0.05, 'sine', 0.025 + 0.02 * s, 0.14 + i * 0.07 + Math.random() * 0.04)
  }
}

/** 물방울 하나: 뽀글 */
export const blub = (vol = 0.04, delay = 0) => { const f = 420 + Math.random() * 500; tone(f, f * 2.1, 0.07, 'sine', vol, delay) }

/** 화면 버튼을 누르는 소리: 톡 */
export function uiClick() {
  tone(520, 880, 0.08, 'triangle', 0.09)
  tone(1040, 1320, 0.06, 'sine', 0.04, 0.03)
}
