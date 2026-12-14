import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { height } from '../game/level'
import { world } from '../game/world'

// 모델: "Low Poly Gecko" by Necrobotany (CC BY 4.0, sketchfab.com/Maosre). 받침대는 떼고, 크레스티드 게코 빛깔과 움직임을 직접 넣었다.
const URL = import.meta.env.BASE_URL + 'models/gecko/gecko.glb'
/** 모델 길이(약 18)를 게임 속 도마뱀 길이로 */
const SIZE = 0.25
const PART: Record<string, string> = { Tounge: '#f08a8a', Inside_Mouth: '#e9a0a0', Eyes: '#2a1c12' }
const CREAM = new THREE.Color('#f3dcae'), ORANGE = new THREE.Color('#e2a556'), TAN = new THREE.Color('#b9773a'), BELLY = new THREE.Color('#f6ead0')

/**
 * 언덕의 도마뱀(크레스티드 게코). 뼈대가 없는 모델이라 꼭짓점을 직접 흔든다:
 * 달릴 때는 몸이 S자로 물결치고, 쉴 때는 꼬리만 느리게 흔들리고, 노릴 때는 머리를 든다.
 */
export function Gecko() {
  const { scene } = useGLTF(URL)
  const grp = useRef<THREE.Group>(null!)
  const { geo, base } = useMemo(() => {
    scene.updateMatrixWorld(true)
    const list: THREE.BufferGeometry[] = [], c = new THREE.Color(), v = new THREE.Vector3()
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh || o.parent?.name.startsWith('Stand')) return
      const g = m.geometry.clone().applyMatrix4(m.matrixWorld), name = (m.material as THREE.Material).name
      g.deleteAttribute('uv')
      const pos = g.getAttribute('position'), col = new Float32Array(pos.count * 3)
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i)
        if (PART[name]) c.set(PART[name])
        else {
          // 등 한가운데는 밝은 크림빛 줄, 옆구리는 주황, 군데군데 짙은 무늬, 배는 희다
          const back = THREE.MathUtils.smoothstep(v.y, 1.2, 3.2), spot = Math.sin(v.z * 1.7) * Math.sin(v.x * 2.3 + v.z * 0.6)
          c.copy(BELLY).lerp(ORANGE, back).lerp(CREAM, back * Math.max(0, 1 - Math.abs(v.x + ridge(v.z)) * 0.9)).lerp(TAN, back * THREE.MathUtils.smoothstep(spot, 0.45, 0.8) * 0.75)
        }
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3))
      list.push(g)
    })
    const geo = mergeGeometries(list)!
    return { geo, base: Float32Array.from(geo.getAttribute('position').array) }
  }, [scene])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime, L = world.liz
    const run = L.mode === 'dash' ? 1 : L.mode === 'rest' && Math.hypot(L.x - 188, L.z - 14) > 0.3 ? 0.4 : 0
    grp.current.position.set(L.x, height(L.x, L.z) + 0.02, L.z)
    grp.current.rotation.set(0, L.facing, 0)
    const pos = geo.getAttribute('position') as THREE.BufferAttribute, a = pos.array as Float32Array
    const lift = L.mode === 'aim' ? 0.22 : 0.04 + Math.sin(t * 0.9) * 0.02, look = L.mode === 'idle' ? Math.sin(t * 0.5) * 0.3 : 0
    const w = run ? 20 : 1.3
    for (let i = 0; i < a.length; i += 3) {
      const x = base[i], y = base[i + 1], z = base[i + 2]
      // 꼬리 쪽(-z)으로 갈수록 크게 흔들린다. 달릴 때는 몸통도 같이 물결친다
      const tailK = Math.max(0, -z + 1) / 7, bodyK = run * 0.35
      let nx = x + Math.sin(t * w + z * 0.45) * (tailK * tailK * (run ? 1.6 : 0.9) + bodyK), ny = y, nz = z
      // 머리와 목(z > 6): 목을 축으로 들고 좌우로 돌린다
      const hk = Math.max(0, z - 6)
      if (hk > 0) { ny += hk * lift; nx += hk * look; nz -= hk * lift * 0.3 }
      a[i] = nx; a[i + 1] = ny; a[i + 2] = nz
    }
    pos.needsUpdate = true
  })

  return (
    <group ref={grp}>
      <mesh geometry={geo} scale={SIZE} position={[0.4, 0, -0.62]} castShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors roughness={0.8} flatShading />
      </mesh>
    </group>
  )
}
/** 몸의 등줄기가 지나는 x (꼬리가 옆으로 말려 있다) */
function ridge(z: number) { return z < 0 ? -z * 0.1 : 0 }
useGLTF.preload(URL)
