import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { initInput } from './game/input'
import { useGame } from './game/store'
import { Rig } from './components/Rig'
import { Scenery } from './components/Scenery'
import { Creatures } from './components/Creatures'
import { Hud } from './components/Hud'
import { Sounds } from './components/Sounds'

/** PENGUIN ODYSSEY — 흩어진 무리를 모아 바다를 건너는 어린 펭귄 */
export default function PenguinGame({ onExit }: { onExit: () => void }) {
  useEffect(() => initInput(), [])
  useEffect(() => () => useGame.setState({ status: 'title' }), [])
  // 스테이지마다 맵이 다르다: 스테이지가 바뀌면 지형과 생물을 새로 만든다
  const stage = useGame((s) => s.stage)
  return (
    <>
      <Canvas shadows flat dpr={[1, 1.5]} resize={{ offsetSize: true }} camera={{ fov: 55, near: 0.2, far: 500, position: [-80, 26, -95] }}>
        <Rig />
        <Sounds />
        <Scenery key={stage} />
        {/* 펭귄 모델(glb)을 내려받는 동안에도 배경은 먼저 보인다 */}
        <Suspense fallback={null}>
          <Creatures key={stage} />
        </Suspense>
      </Canvas>
      {/* 빠르게 미끄러질 때 화면 가장자리에 번지는 속도선 (세기는 Rig 가 --rush 로 넣는다) */}
      <div className="rush-fx" />
      <Hud onExit={onExit} />
    </>
  )
}
