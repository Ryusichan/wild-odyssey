import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { world } from '../game/world'

const MAX = 12
const dummy = new THREE.Object3D()

/** 영역 표시: 곰이 앞발로 긁은 나무 줄기에 남는 밝은 발톱 자국 세 줄 */
export function Marks() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const geo = useMemo(() => new THREE.BoxGeometry(0.05, 0.62, 0.03), [])
  const shown = useRef(-1)
  useFrame(() => {
    const list = world.marks
    // 자국이 늘거나 줄었을 때만 다시 놓는다
    const sig = list.length ? list.length * 1000 + Math.round(list[list.length - 1].x * 7 + list[0].z) : 0
    if (sig === shown.current) return
    shown.current = sig
    const m = ref.current
    let n = 0
    for (const k of list.slice(0, MAX)) {
      for (let j = -1; j <= 1; j++) {
        dummy.position.set(k.x + Math.cos(k.ry) * j * 0.11, k.y + j * 0.05, k.z - Math.sin(k.ry) * j * 0.11)
        dummy.rotation.set(0, k.ry, 0.22)
        dummy.updateMatrix()
        m.setMatrixAt(n++, dummy.matrix)
      }
    }
    m.count = n
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, MAX * 3]} frustumCulled={false}>
      <meshStandardMaterial color="#f0dcae" roughness={1} />
    </instancedMesh>
  )
}
