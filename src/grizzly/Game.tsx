import { Suspense, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { initInput } from './game/input'
import { useGame } from './game/store'
import { Rig } from './components/Rig'
import { Scenery } from './components/Scenery'
import { Animals } from './components/Animals'
import { Hud } from './components/Hud'
import { Sounds } from './components/Sounds'

/** GRIZZLY — 어린 곰의 일생 */
export default function GrizzlyGame({ onExit }: { onExit: () => void }) {
  useEffect(() => initInput(), [])
  useEffect(() => () => useGame.setState({ status: 'title' }), [])
  return (
    <>
      <Canvas shadows flat dpr={[1, 1.5]} resize={{ offsetSize: true }} camera={{ fov: 55, near: 0.2, far: 500, position: [-90, 14, -42] }}>
        <Rig />
        <Sounds />
        <Scenery />
        {/* 곰 모델(glb)을 내려받는 동안에도 숲은 먼저 보인다 */}
        <Suspense fallback={null}>
          <Animals />
        </Suspense>
      </Canvas>
      <Hud onExit={onExit} />
    </>
  )
}
