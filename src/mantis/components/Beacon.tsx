import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ADVENTURES, height } from '../game/level'
import { world } from '../game/world'

/** 모험의 목표를 알리는 빛기둥: 멀리서도 보여서 길을 잃지 않는다. 가까이 가면 옅어진다 */
export function Beacon() {
  const ref = useRef<THREE.Group>(null!), col = useRef<THREE.Mesh>(null!), ring = useRef<THREE.Mesh>(null!)
  useFrame(({ camera, clock }) => {
    const A = world.adv
    ref.current.visible = A.on >= 0 && !A.fin
    if (!ref.current.visible) return
    const [x, z, up] = ADVENTURES[A.on].beacon, t = clock.elapsedTime
    ref.current.position.set(x, height(x, z) + up, z)
    const d = Math.hypot(camera.position.x - x, camera.position.z - z)
    ;(col.current.material as THREE.MeshBasicMaterial).opacity = (0.1 + 0.16 * Math.min(1, d / 30)) * (0.85 + 0.15 * Math.sin(t * 2.4))
    ring.current.scale.setScalar(1 + 0.12 * Math.sin(t * 3))
  })
  return (
    <group ref={ref} visible={false}>
      <mesh ref={col} position={[0, 35, 0]}><cylinderGeometry args={[1.5, 1.1, 70, 20, 1, true]} /><meshBasicMaterial color="#fff2a0" transparent opacity={0.2} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} /></mesh>
      <mesh ref={ring} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[1.9, 2.3, 40]} /><meshBasicMaterial color="#ffd43b" transparent opacity={0.75} depthWrite={false} /></mesh>
    </group>
  )
}
