import * as THREE from 'three'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CITY, CITY_POSTS, height } from '../game/level'
import { SHOE, TIRE, WHEELBASE, footAt, player as P, world } from '../game/world'

// 도시의 길모퉁이. 사마귀 눈높이에서는 신발이 집채만 하고, 바퀴는 굴러오는 벽이다.
const SIDE = 1.0, ROAD = 0.4, CX = (CITY.x0 + CITY.x1) / 2, LEN = CITY.x1 - CITY.x0 + 30
const SHOES = ['#e8503a', '#3a6fd8', '#f4f1ea'], PANTS = ['#3b4a6b', '#7a6a55', '#2f2f38'], CARS = ['#e7b93c', '#d9534f', '#4a90d9', '#f1f1f1']
const mat = (color: string, roughness = 0.85, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const M = {
  brick: mat('#c47b5e'), stone: mat('#b9b3a8'), door: mat('#5b3a26'), glass: mat('#9cc3d6', 0.2, 0.3), pale: mat('#d8c7a6'), far: mat('#9fb3c8'), hedge: mat('#4f8a3a'),
  pole: mat('#4d5b5e', 0.5, 0.4), bulb: new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd66b', emissiveIntensity: 0.6 }), bark: mat('#7a5a3c'), leaf: mat('#5a9a3e'), soil: mat('#5a4334'),
  red: mat('#d8362f', 0.5), can: mat('#e04a3f', 0.3, 0.6), tin: mat('#cfd3d6', 0.3, 0.8), cone: mat('#f37a1f', 0.6), white: mat('#f3f1ea'), dark: mat('#22252b', 0.9), tire: mat('#1c1d20', 0.95), hub: mat('#b9bec4', 0.4, 0.7),
  shade: new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.3, depthWrite: false }),
}

function Street() {
  const post = (k: string) => CITY_POSTS.find((c) => c.kind === k)!
  const lamp = post('lamp'), tree = post('tree'), hyd = post('hydrant'), can = post('can'), cone = post('cone')
  return (
    <>
      {/* 담: 벽돌 벽과 돌 밑단, 문과 창 */}
      <mesh position={[CX, 45, -34.5]} material={M.brick} receiveShadow><boxGeometry args={[LEN, 90, 6]} /></mesh>
      <mesh position={[CX, 2, -31.2]} material={M.stone} receiveShadow><boxGeometry args={[LEN, 4, 1.2]} /></mesh>
      <mesh position={[424, 45, -31.3]} material={M.door}><boxGeometry args={[30, 90, 0.8]} /></mesh>
      <mesh position={[398, 62, -31.3]} material={M.glass}><boxGeometry args={[24, 34, 0.6]} /></mesh>
      <mesh position={[398, 44, -30.6]} material={M.stone}><boxGeometry args={[27, 1.6, 2.4]} /></mesh>
      {/* 길 건너: 낮은 화단 턱, 산울타리, 먼 건물. 동쪽 끝의 벽 */}
      <mesh position={[CX, 1.6, 31.2]} material={M.stone} receiveShadow><boxGeometry args={[LEN, 3.2, 1.4]} /></mesh>
      <mesh position={[CX, 7, 37]} material={M.hedge} castShadow><boxGeometry args={[LEN, 14, 9]} /></mesh>
      <mesh position={[CX, 60, 62]} material={M.far}><boxGeometry args={[LEN + 30, 120, 10]} /></mesh>
      <mesh position={[CITY.x1 + 5, 45, 0]} material={M.pale} receiveShadow><boxGeometry args={[6, 90, 110]} /></mesh>
      {/* 건널목 줄무늬와 빗물받이 */}
      {[4.4, 9.2, 14, 18.8].map((z) => <mesh key={z} position={[411, ROAD + 0.04, z]} rotation={[-Math.PI / 2, 0, 0]} material={M.white} receiveShadow><planeGeometry args={[15, 2.6]} /></mesh>)}
      <mesh position={[440, ROAD + 0.05, 3.6]} material={M.dark}><boxGeometry args={[7, 0.1, 2.4]} /></mesh>
      {/* 가로등 */}
      <group position={[lamp.x, SIDE, lamp.z]}>
        <mesh position={[0, 1.5, 0]} material={M.pole} castShadow><cylinderGeometry args={[1.3, 1.7, 3, 16]} /></mesh>
        <mesh position={[0, lamp.h / 2, 0]} material={M.pole} castShadow><cylinderGeometry args={[lamp.r * 0.96, lamp.r * 0.96, lamp.h, 14]} /></mesh>
        <mesh position={[0, lamp.h - 0.5, 7]} material={M.pole}><boxGeometry args={[1, 1, 15]} /></mesh>
        <mesh position={[0, lamp.h - 1.6, 13]} material={M.bulb}><boxGeometry args={[3, 1.2, 5]} /></mesh>
      </group>
      {/* 가로수: 굵은 줄기와 높은 잎 뭉치, 밑동의 흙 */}
      <group position={[tree.x, SIDE, tree.z]}>
        <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.soil} receiveShadow><circleGeometry args={[4.6, 24]} /></mesh>
        <mesh position={[0, tree.h / 2, 0]} material={M.bark} castShadow><cylinderGeometry args={[tree.r * 0.9, tree.r * 1.2, tree.h, 12]} /></mesh>
        {[[0, 42, 0, 15], [9, 38, 5, 11], [-8, 39, -4, 12], [2, 50, -6, 10]].map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]} material={M.leaf} castShadow><icosahedronGeometry args={[r, 1]} /></mesh>)}
      </group>
      {/* 소화전 */}
      <group position={[hyd.x, SIDE, hyd.z]}>
        <mesh position={[0, hyd.h / 2 - 0.4, 0]} material={M.red} castShadow><cylinderGeometry args={[hyd.r * 0.96, hyd.r * 0.96, hyd.h - 0.8, 16]} /></mesh>
        <mesh position={[0, hyd.h - 0.8, 0]} scale={[1, 0.6, 1]} material={M.red} castShadow><sphereGeometry args={[hyd.r, 16, 10]} /></mesh>
        <mesh position={[0, 0.4, 0]} material={M.red}><cylinderGeometry args={[2, 2, 0.8, 16]} /></mesh>
        <mesh position={[0, hyd.h * 0.6, 1.5]} rotation={[Math.PI / 2, 0, 0]} material={M.tin}><cylinderGeometry args={[0.7, 0.7, 1, 12]} /></mesh>
      </group>
      {/* 버려진 캔 */}
      <group position={[can.x, height(can.x, can.z), can.z]}>
        <mesh position={[0, can.h / 2, 0]} material={M.can} castShadow><cylinderGeometry args={[can.r * 0.97, can.r * 0.97, can.h, 20]} /></mesh>
        <mesh position={[0, can.h + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} material={M.tin}><circleGeometry args={[can.r * 0.9, 20]} /></mesh>
      </group>
      {/* 고깔 */}
      <group position={[cone.x, SIDE, cone.z]}>
        <mesh position={[0, 0.25, 0]} material={M.cone} castShadow><boxGeometry args={[5.6, 0.5, 5.6]} /></mesh>
        <mesh position={[0, cone.h / 2, 0]} material={M.cone} castShadow><cylinderGeometry args={[cone.r, cone.r0!, cone.h, 18]} /></mesh>
        <mesh position={[0, cone.h * 0.55, 0]} material={M.white}><cylinderGeometry args={[1.18, 1.52, 1.6, 18]} /></mesh>
      </group>
    </>
  )
}

/** 보도를 걷는 사람들: 사마귀에게는 신발과 기둥 같은 다리만 보인다. 디딜 자리에 그림자가 먼저 진다 */
function Feet() {
  const feet = useRef<(THREE.Group | null)[]>([]), shades = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const near = P.x > CITY.x0 - 90
    world.peds.forEach((p, i) => {
      for (let f = 0; f < 2; f++) {
        const g = feet.current[i * 2 + f], s = shades.current[i * 2 + f]
        if (!g || !s) continue
        const on = near && p.wait <= 0
        g.visible = on; s.visible = false
        if (!on) continue
        const ft = footAt(p, f)
        g.position.set(ft.x, SIDE + ft.y, ft.z)
        g.rotation.set(0, p.dir > 0 ? 0 : Math.PI, -Math.sin(ft.k * Math.PI) * 0.3)
        if (ft.k > 0) {
          s.visible = true
          s.position.set(ft.next, SIDE + 0.06, ft.z)
          const k = 1.5 - 0.5 * ft.k
          s.scale.set((SHOE.len / 2 + 0.6) * k, (SHOE.wid / 2 + 0.6) * k, 1)
          ;(s.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.45 * ft.k
        }
      }
    })
  })
  return (
    <>
      {world.peds.flatMap((p, i) => [0, 1].map((f) => (
        <group key={`${i}${f}`}>
          <group ref={(o) => void (feet.current[i * 2 + f] = o)} visible={false}>
            <mesh position={[0, 0.55, 0]} material={M.white} castShadow><boxGeometry args={[SHOE.len, 1.1, SHOE.wid]} /></mesh>
            <mesh position={[-1.2, 2.2, 0]} castShadow><boxGeometry args={[SHOE.len * 0.76, 2.4, SHOE.wid * 0.92]} /><meshStandardMaterial color={SHOES[p.look % 3]} roughness={0.8} /></mesh>
            <mesh position={[SHOE.len * 0.3, 1.7, 0]} scale={[1.5, 0.75, 1]} castShadow><sphereGeometry args={[SHOE.wid * 0.46, 14, 10]} /><meshStandardMaterial color={SHOES[p.look % 3]} roughness={0.8} /></mesh>
            <mesh position={[-SHOE.len * 0.24, 38, 0]} castShadow><cylinderGeometry args={[2.6, 2, 70, 12]} /><meshStandardMaterial color={PANTS[p.look % 3]} roughness={0.9} /></mesh>
          </group>
          <mesh ref={(o) => void (shades.current[i * 2 + f] = o)} rotation={[-Math.PI / 2, 0, 0]} visible={false}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#000000" transparent opacity={0.3} depthWrite={false} /></mesh>
        </group>
      )))}
    </>
  )
}

/** 차도의 자동차: 가까운 쪽 바퀴 두 개가 굴러오고, 그 위로 어두운 차 바닥과 차체가 지나간다 */
function Cars() {
  const cars = useRef<(THREE.Group | null)[]>([]), wheels = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    world.cars.forEach((c, i) => {
      const g = cars.current[i]
      if (!g) return
      g.visible = c.on && P.x > CITY.x0 - 120
      if (!g.visible) return
      g.position.x = c.x
      ;(g.children[1] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>).material.color.set(CARS[c.look % 4])
      for (let w = 0; w < 2; w++) { const m = wheels.current[i * 2 + w]; if (m) m.rotation.z = -c.x / TIRE.r }
    })
  })
  const L = WHEELBASE + 56
  return (
    <>
      {world.cars.map((_, i) => (
        <group key={i} ref={(o) => void (cars.current[i] = o)} position={[0, ROAD, 0]} visible={false}>
          <mesh position={[-WHEELBASE / 2, 11.5, CITY.tire + 27]} material={M.dark}><boxGeometry args={[L, 3, 62]} /></mesh>
          <mesh position={[-WHEELBASE / 2, 31, CITY.tire + 27]} castShadow><boxGeometry args={[L + 4, 36, 60]} /><meshStandardMaterial color={CARS[i]} roughness={0.4} metalness={0.3} /></mesh>
          <mesh position={[-WHEELBASE / 2, 0.05, CITY.tire + 24]} rotation={[-Math.PI / 2, 0, 0]} material={M.shade}><planeGeometry args={[L, 56]} /></mesh>
          {[0, 1].map((w) => (
            <group key={w} position={[-w * WHEELBASE, TIRE.r, CITY.tire]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh ref={(o) => void (wheels.current[i * 2 + w] = o)} material={M.tire} castShadow><cylinderGeometry args={[TIRE.r, TIRE.r, TIRE.w, 28]} /></mesh>
              <mesh position={[0, -TIRE.w / 2 - 0.05, 0]} material={M.hub}><cylinderGeometry args={[TIRE.r * 0.55, TIRE.r * 0.55, 0.3, 20]} /></mesh>
            </group>
          ))}
        </group>
      ))}
    </>
  )
}

export function City() {
  return (
    <>
      <Street />
      <Feet />
      <Cars />
    </>
  )
}
