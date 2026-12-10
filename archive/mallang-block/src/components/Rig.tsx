import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { player as p, step } from '../game/world'

const look = new THREE.Vector3(0, 1, 0)
const want = new THREE.Vector3()

/** 게임 루프 + 따라가는 카메라 + 플레이어를 따라다니는 그림자 조명 */
export function Rig() {
  const light = useRef<THREE.DirectionalLight>(null!)
  const scene = useThree((s) => s.scene)
  const camY = useRef(0)

  useEffect(() => {
    const t = light.current.target
    scene.add(t)
    return () => void scene.remove(t)
  }, [scene])

  useFrame(({ camera, size }, delta) => {
    // 탭 전환 등으로 프레임이 길어져도 바닥을 뚫지 않도록 잘게 나눠 진행
    const dt = Math.min(delta, 0.05)
    step(dt / 2)
    step(dt / 2)

    // 점프할 때마다 화면이 출렁이지 않도록 높이는 천천히 따라간다
    camY.current += (p.y - camY.current) * Math.min(1, dt * (p.grounded ? 5 : 2))
    const k = 1 - Math.exp(-6 * dt)
    // 세로로 든 휴대폰에서는 좌우가 좁으니 카메라를 뒤로 뺀다
    const far = Math.min(1.7, Math.max(1, 1.15 / (size.width / size.height)))
    want.set(p.x, camY.current + 7.5 * far, p.z + 11.5 * far)
    camera.position.lerp(want, k)
    want.set(p.x, camY.current + 1, p.z - 1)
    look.lerp(want, k)
    camera.lookAt(look)

    light.current.position.set(p.x + 9, camY.current + 22, p.z + 7)
    light.current.target.position.set(p.x, camY.current, p.z)
  })

  return (
    <>
      <hemisphereLight args={['#ffffff', '#9ad0ff', 1.9]} />
      <directionalLight
        ref={light}
        intensity={2.4}
        color="#fff6e0"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={70}
      />
    </>
  )
}
