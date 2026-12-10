import { Suspense, lazy, useEffect, useState } from 'react'

// 게임은 고를 때 내려받는다 (첫 화면을 가볍게)
const Grizzly = lazy(() => import('./grizzly/Game'))
const Penguin = lazy(() => import('./penguin/Game'))

type Pick = 'grizzly' | 'penguin' | null

const fromHash = (): Pick =>
  location.hash.startsWith('#grizzly') ? 'grizzly' : location.hash.startsWith('#penguin') ? 'penguin' : null

/** WILD ODYSSEY — 두 게임을 고르는 첫 화면 */
export default function App() {
  const [pick, setPick] = useState<Pick>(fromHash)

  useEffect(() => {
    const on = () => setPick(fromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const go = (p: Pick) => {
    history.replaceState(null, '', p ? `#${p}` : location.pathname + location.search)
    setPick(p)
  }

  if (pick) {
    const Game = pick === 'grizzly' ? Grizzly : Penguin
    return (
      <Suspense fallback={<div className="loading">불러오는 중…</div>}>
        <Game onExit={() => go(null)} />
        {/* 휴대폰을 세로로 들면 게임을 가리고 가로로 돌리라고 안내한다 (styles.css 의 .rotate) */}
        <div className="rotate">
          <i>📱</i>
          <b>화면을 가로로 돌려 주세요</b>
          <span>이 게임은 가로 화면에서만 할 수 있어요</span>
        </div>
      </Suspense>
    )
  }

  return (
    <div className="launcher">
      <div className="launcher-in">
        <h1>WILD ODYSSEY</h1>
        <p className="lead">동물이 되어 살아 보는 두 개의 작은 3D 모험</p>
        <div className="games">
          <button className="game grizzly" onClick={() => go('grizzly')}>
            <div className="emoji">🐻</div>
            <small>01 · 성장 어드벤처</small>
            <h2>GRIZZLY</h2>
            <p>작은 새끼 곰으로 태어나 엄마에게 숲을 배우고, 첫 겨울잠을 지나 몸이 자란다. 같은 숲이 전혀 다르게 느껴진다.</p>
            <div className="go">플레이 →</div>
          </button>
          <button className="game penguin" onClick={() => go('penguin')}>
            <div className="emoji">🐧</div>
            <small>02 · 무리 생존 어드벤처</small>
            <h2>PENGUIN ODYSSEY</h2>
            <p>혼자 남은 어린 황제펭귄. 울음소리로 흩어진 동료를 모으고, 표범물범이 도는 바다를 건너 안전한 곳으로 이끈다.</p>
            <div className="go">플레이 →</div>
          </button>
        </div>
        <p className="foot">PC: 키보드 + 마우스 · 태블릿/휴대폰: 터치 조이스틱</p>
      </div>
    </div>
  )
}
