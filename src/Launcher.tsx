import { useState } from 'react'
import './home.css'

type Pick = 'grizzly' | 'penguin' | 'mantis'
const img = (n: string) => `${import.meta.env.BASE_URL}home/${n}.webp`

/** 카드에 들어가는 글. 그림에는 글자가 없으므로 여기만 고치면 된다 */
const CARDS: { id: Pick; tag: string; title: string[]; text: string }[] = [
  { id: 'grizzly', tag: '🌿 01 · 성장 어드벤처', title: ['GRIZZLY'], text: '작은 새끼 곰으로 태어나 엄마에게 숲을 배우고, 첫 겨울잠을 지나 몸이 자란다. 같은 숲이 전혀 다르게 느껴진다.' },
  { id: 'penguin', tag: '❄ 02 · 무리 생존 어드벤처', title: ['PENGUIN', 'ODYSSEY'], text: '혼자 남은 어린 펭귄. 울음소리로 흩어진 동료를 찾고, 무리를 이끌어 다섯 개의 얼음 바다를 건넌다.' },
  { id: 'mantis', tag: '🌱 03 · 작은 세상 어드벤처', title: ['MANTIS', 'ODYSSEY'], text: '풀잎 위에서 태어난 작은 사마귀. 숨고, 사냥하고, 허물을 벗으며 자라 거인들의 정원을 지나 날개를 편다.' },
]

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
 * 배경 풍경 위에, 시안에서 오려 낸 로고와 카드 세 장을 올린다 (사마귀 카드는 게임 모델을 찍은 것: `?card#mantis-model`). 카드 그림은 글자를 지운 것이고, 글과 버튼은 코드로 그린다.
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
  const card = (c: (typeof CARDS)[number]) => (
    <button key={c.id} className={`hcard ${c.id}${picked === c.id ? ' picked' : picked ? ' other' : ''}`} onClick={() => pick(c.id)}>
      <img src={img(c.id)} alt="" draggable={false} />
      <span className="htxt">
        <small>{c.tag}</small>
        <b>{c.title.map((t) => <span key={t}>{t}</span>)}</b>
        <em>{c.text}</em>
        <i>플레이 →</i>
      </span>
    </button>
  )
  return (
    <div className="home" style={{ backgroundImage: `url(${img('bg')})` }}>
      <div className="home-in">
        <img className="home-logo" src={img('logo')} alt="WILD ODYSSEY" draggable={false} />
        <p className="home-lead"><i>✦</i>동물이 되어 살아 보는 세 개의 작은 3D 모험<i>✦</i></p>
        <div className="home-cards">
          {CARDS.map(card)}
        </div>
      </div>
    </div>
  )
}
