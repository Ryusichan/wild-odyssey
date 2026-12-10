import { useState } from 'react'
import './home.css'

type Pick = 'grizzly' | 'penguin'
const img = (n: string) => `${import.meta.env.BASE_URL}home/${n}.webp`

/** 카드를 누를 때의 "딸깍" 소리 */
function click() {
  try {
    const c = new AudioContext(), t = c.currentTime
    const o = c.createOscillator(), g = c.createGain()
    o.type = 'triangle'
    o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(880, t + 0.09)
    g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16)
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + 0.18)
    setTimeout(() => void c.close(), 400)
  } catch { /* 소리를 못 내는 환경에서는 조용히 넘어간다 */ }
}

/**
 * 첫 화면 (게임 고르기). 사용자가 만든 그림을 그대로 쓴다 (원본은 assets-src/home-*.png).
 * 배경 풍경 위에, 시안에서 오려 낸 로고와 카드 두 장을 올린다. 카드는 버튼처럼 눌린다.
 */
export function Launcher({ go }: { go: (p: Pick) => void }) {
  const [picked, setPicked] = useState<Pick | null>(null)
  const pick = (p: Pick) => {
    if (picked) return
    click()
    setPicked(p)
    // 눌리는 모습을 잠깐 보여 준 뒤 들어간다
    setTimeout(() => go(p), 260)
  }
  const card = (p: Pick, label: string) => (
    <button className={`hcard${picked === p ? ' picked' : picked ? ' other' : ''}`} onClick={() => pick(p)} aria-label={`${label} 플레이`}>
      <img src={img(p)} alt="" draggable={false} />
    </button>
  )
  return (
    <div className="home" style={{ backgroundImage: `url(${img('bg')})` }}>
      <div className="home-in">
        <img className="home-logo" src={img('logo')} alt="WILD ODYSSEY" draggable={false} />
        <p className="home-lead"><i>✦</i>동물이 되어 살아 보는 두 개의 작은 3D 모험<i>✦</i></p>
        <div className="home-cards">
          {card('grizzly', 'GRIZZLY')}
          {card('penguin', 'PENGUIN ODYSSEY')}
        </div>
      </div>
    </div>
  )
}
