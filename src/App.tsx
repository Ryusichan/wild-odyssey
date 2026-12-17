import { Suspense, lazy, useEffect, useState } from 'react'
import { Launcher } from './Launcher'

// 게임은 고를 때 내려받는다 (첫 화면을 가볍게)
const Grizzly = lazy(() => import('./grizzly/Game'))
const Penguin = lazy(() => import('./penguin/Game'))
// 세 번째 게임(프로토타입): 아직 첫 화면에 카드가 없고 주소 #mantis 로 들어간다
const Mantis = lazy(() => import('./mantis/Game'))

type Pick = 'grizzly' | 'penguin' | 'mantis' | null

const fromHash = (): Pick =>
  location.hash.startsWith('#grizzly') ? 'grizzly' : location.hash.startsWith('#penguin') ? 'penguin' : location.hash.startsWith('#mantis') ? 'mantis' : null

/**
 * 휴대폰에서 게임은 언제나 가로 화면이다. 두 겹으로 고정한다.
 * 1) 게임에 들어갈 때 전체 화면 + 방향 잠금을 건다 (안드로이드 크롬 등).
 * 2) 잠금이 안 되는 기기(아이폰, 주소로 바로 들어온 경우)에서 세로로 들고 있으면
 *    화면 전체를 90도 돌려 그린다 (html.turned, styles.css). 손가락 움직임은 shared/ui.tsx 가 같이 돌린다.
 * 그래서 "가로로 돌려 주세요" 안내는 없다.
 */
async function lockLandscape() {
  if (!matchMedia('(pointer: coarse)').matches) return
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await (screen.orientation as unknown as { lock: (o: string) => Promise<void> }).lock('landscape')
  } catch { /* 지원하지 않으면 화면을 돌려 그리는 쪽이 대신한다 */ }
}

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
    document.title = pick === 'grizzly' ? 'GRIZZLY — WILD ODYSSEY' : pick === 'penguin' ? 'PENGUIN ODYSSEY — WILD ODYSSEY' : pick === 'mantis' ? 'MANTIS ODYSSEY — WILD ODYSSEY' : 'WILD ODYSSEY — 그리즐리 · 펭귄 오디세이'
  }, [pick])

  // 게임 중에 세로로 들고 있으면 화면을 돌려 그린다 (?touch 로 PC 에서도 확인할 수 있다)
  useEffect(() => {
    if (!pick) return
    const root = document.documentElement
    const tall = matchMedia('(orientation: portrait)')
    const touch = matchMedia('(pointer: coarse)').matches || location.search.includes('touch')
    const on = () => root.classList.toggle('turned', touch && tall.matches)
    // 방향 잠금은 손가락으로 누를 때만 걸 수 있다. 주소로 바로 들어왔거나, 전체 화면에서 빠져나와 잠금이 풀렸으면 다음에 누를 때 다시 잠근다
    const relock = () => { if (!document.fullscreenElement && screen.orientation && 'lock' in screen.orientation) void lockLandscape() }
    on()
    tall.addEventListener('change', on)
    window.addEventListener('pointerup', relock)
    return () => {
      tall.removeEventListener('change', on)
      window.removeEventListener('pointerup', relock)
      root.classList.remove('turned')
    }
  }, [pick])

  const go = (p: Pick) => {
    if (p) void lockLandscape()
    history.replaceState(null, '', p ? `#${p}` : location.pathname + location.search)
    setPick(p)
  }

  if (pick) {
    const Game = pick === 'grizzly' ? Grizzly : pick === 'mantis' ? Mantis : Penguin
    return (
      <Suspense fallback={<div className="loading" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}home/bg.webp)` }}><img src={`${import.meta.env.BASE_URL}home/logo.webp`} alt="WILD ODYSSEY" draggable={false} /><p><i /><i /><i /></p></div>}>
        <Game onExit={() => go(null)} />
      </Suspense>
    )
  }

  return <Launcher go={go} />
}
