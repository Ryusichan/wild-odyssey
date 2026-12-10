import { Suspense, lazy, useEffect, useState } from 'react'
import { Launcher } from './Launcher'

// 게임은 고를 때 내려받는다 (첫 화면을 가볍게)
const Grizzly = lazy(() => import('./grizzly/Game'))
const Penguin = lazy(() => import('./penguin/Game'))

type Pick = 'grizzly' | 'penguin' | null

const fromHash = (): Pick =>
  location.hash.startsWith('#grizzly') ? 'grizzly' : location.hash.startsWith('#penguin') ? 'penguin' : null

/**
 * 휴대폰에서 게임에 들어갈 때 화면을 가로로 고정한다 (전체 화면 + 방향 잠금).
 * 고정되면 세로로 들어도 가로로 보이므로 "가로로 돌려 주세요" 안내가 뜰 일이 없다.
 * 고정을 지원하지 않는 기기(아이폰 사파리 등)에서만 안내가 남는다.
 */
async function lockLandscape() {
  if (!matchMedia('(pointer: coarse)').matches) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock('landscape')
    document.documentElement.classList.add('landscape-locked')
  } catch { /* 지원하지 않으면 안내 화면이 대신한다 */ }
}
if (typeof document !== 'undefined') document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.documentElement.classList.remove('landscape-locked') })

/** WILD ODYSSEY — 두 게임을 고르는 첫 화면 */
export default function App() {
  const [pick, setPick] = useState<Pick>(fromHash)

  useEffect(() => {
    const on = () => setPick(fromHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  // 탭 제목이 지금 하는 게임을 따라간다 (아이콘은 어디서나 펭귄 얼굴)
  useEffect(() => {
    document.title = pick === 'grizzly' ? 'GRIZZLY — WILD ODYSSEY' : pick === 'penguin' ? 'PENGUIN ODYSSEY — WILD ODYSSEY' : 'WILD ODYSSEY — 그리즐리 · 펭귄 오디세이'
  }, [pick])

  const go = (p: Pick) => {
    if (p) void lockLandscape()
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
