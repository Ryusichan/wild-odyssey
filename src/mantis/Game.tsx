import { useEffect, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import { initInput } from './game/input'
import { useGame } from './game/store'
import { hush } from './game/audio'
import { ADVENTURES } from './game/level'
import { Rig } from './components/Rig'
import { Garden } from './components/Garden'
import { Husks, Mantis, Nymphs } from './components/Mantis'
import { City } from './components/City'
import { Adults, Kid, Marks, Riders, Runners, Spotter } from './components/Kid'
import { Beacon } from './components/Beacon'
import { Badges } from './components/Badges'
import { Playground } from './components/Playground'
import { Night } from './components/Night'
import { Fx } from './components/Fx'
import { Field } from './components/Field'
import { Toys } from './components/Toys'
import { Hud } from './components/Hud'
import { Viewer } from './Viewer'

/** MANTIS ODYSSEY — 작은 사마귀의 모험 (프로토타입: 정원, 꽃밭, 공원) */
export default function MantisGame({ onExit }: { onExit: () => void }) {
  useEffect(() => initInput(), [])
  useEffect(() => () => useGame.setState({ status: 'title' }), [])
  // 느린 기기에서는 그리는 점의 수를 줄인다 (화면이 조금 흐려지는 대신 끊기지 않게)
  const [dpr, setDpr] = useState(() => Math.min(1.5, window.devicePixelRatio || 1))
  // 놀이터 스테이지마다 놀이 기구의 배치가 다르다: 배치가 바뀌면 놀이터를 다시 그린다
  const adv = useGame((g) => g.adv), lay = adv >= 0 ? ADVENTURES[adv].pg?.lay ?? 'A' : 'A'
  // 첫 화면과 모험 지도는 그림이 화면을 다 덮는다: 그동안은 3D 를 그리지 않는다 (전기와 열을 아낀다)
  const covered = useGame((g) => g.status === 'title' || g.status === 'map')
  useEffect(() => { if (covered) hush() }, [covered])
  // #mantis-model: 사마귀 모델만 돌려 보는 화면
  if (location.hash.includes('model')) return <Viewer onExit={onExit} />
  return (
    <>
      <Canvas shadows flat frameloop={covered ? 'demand' : 'always'} dpr={dpr} resize={{ offsetSize: true }} camera={{ fov: 55, near: 0.08, far: 320, position: [-46, 4, 6] }}>
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.7, d - 0.25))} onIncline={() => setDpr((d) => Math.min(1.5, window.devicePixelRatio || 1, d + 0.25))} />
        <Rig />
        <Garden />
        <Husks />
        <City />
        <Nymphs />
        <Kid />
        <Kid who={1} />
        <Runners />
        <Riders />
        <Adults />
        <Marks />
        <Spotter />
        {/* 사람들 다음에: 사람 몸에 붙은 사마귀는 그 프레임의 다리 위에 그린다 */}
        <Mantis />
        <Playground key={lay} />
        <Field />
        <Beacon />
        <Badges />
        <Toys />
        <Fx />
        <Night />
      </Canvas>
      <Hud onExit={onExit} />
    </>
  )
}
