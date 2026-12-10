import { useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { initInput } from './game/input'
import { Rig } from './components/Rig'
import { Backdrop, Level } from './components/Level'
import { STAGES } from './game/level'
import { useGame } from './game/store'
import { Entities } from './components/Entities'
import { Player } from './components/Player'
import { Hud } from './components/Hud'

export default function App() {
  useEffect(() => initInput(), [])
  const stage = useGame((s) => s.stage)
  const SKY = STAGES[stage].sky
  return (
    <>
      <Canvas shadows flat dpr={[1, 1.75]} camera={{ fov: 50, near: 0.1, far: 400, position: [0, 7.5, 14] }}>
        <color attach="background" args={[SKY]} />
        <fog attach="fog" args={[SKY, 70, 190]} />
        <Rig />
        <Backdrop />
        {/* 스테이지가 바뀌면 지형과 오브젝트를 통째로 새로 만든다 */}
        <group key={stage}>
          <Level />
          <Entities />
        </group>
        <Player />
      </Canvas>
      <Hud />
    </>
  )
}
