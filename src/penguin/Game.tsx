import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { initInput } from './game/input'
import { useGame } from './game/store'
import { Rig } from './components/Rig'
import { Scenery } from './components/Scenery'
import { Creatures } from './components/Creatures'
import { Hud } from './components/Hud'

/** PENGUIN ODYSSEY — 흩어진 무리를 모아 바다를 건너는 어린 펭귄 */
export default function PenguinGame({ onExit }: { onExit: () => void }) {
  useEffect(() => initInput(), [])
  useEffect(() => () => useGame.setState({ status: 'title' }), [])
  return (
    <>
      <Canvas shadows flat dpr={[1, 1.5]} camera={{ fov: 55, near: 0.2, far: 500, position: [-80, 26, -95] }}>
        <Rig />
        <Scenery />
        {/* 펭귄 모델(glb)을 내려받는 동안에도 배경은 먼저 보인다 */}
        <Suspense fallback={null}>
          <Creatures />
        </Suspense>
      </Canvas>
      <Hud onExit={onExit} />
    </>
  )
}
