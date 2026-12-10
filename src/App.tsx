import { Suspense, lazy, useEffect, useState } from 'react'
import { Launcher } from './Launcher'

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

  // 탭 아이콘과 제목이 지금 하는 게임을 따라간다: 첫 화면은 곰+펭귄, 게임 안에서는 그 주인공
  useEffect(() => {
    const base = import.meta.env.BASE_URL
    document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]').forEach((l) => (l.href = `${base}icons/${pick ?? 'home'}-${pick ? 64 : l.sizes.contains('32x32') ? 32 : 64}.png`))
    document.title = pick === 'grizzly' ? 'GRIZZLY — WILD ODYSSEY' : pick === 'penguin' ? 'PENGUIN ODYSSEY — WILD ODYSSEY' : 'WILD ODYSSEY — 그리즐리 · 펭귄 오디세이'
  }, [pick])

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

  return <Launcher go={go} />
}
