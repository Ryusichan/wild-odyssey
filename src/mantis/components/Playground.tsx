import * as THREE from 'three'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { PG, PG_BENCH, PG_G, PG_POSTS, RAMPS, SEESAW, SWING } from '../game/level'
import { KICK_R, SHOE, footAt, player as P, world } from '../game/world'
import { buildEquipment, buildMovers } from './equipment'
import { PlayLife } from './PlayLife'

// 거인들의 놀이터 (모험 전용 맵). 사마귀에게 모래성은 진짜 성이고, 미끄럼틀은 산이다.
const G = PG_G
const mat = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const M = {
  sand: mat('#ecd596', 0.95), sand2: mat('#dcc27d', 0.95), shade: mat('#a98a4c', 0.95), dirt: mat('#a5a05c', 1), conc: mat('#a9aaa2', 0.95), red: mat('#ef5b4c', 0.38), blue: mat('#3f8fe0', 0.38), yellow: mat('#ffc93c', 0.4), green: mat('#58b368', 0.42),
  steel: mat('#9aa6b2', 0.35, 0.6), wood: mat('#cfa672', 0.75), wood2: mat('#b98a55', 0.75), bark: mat('#7a5a3c', 0.9), leaf: mat('#4f9a3c', 0.9), leaf2: mat('#3f8232', 0.9),
  rope: mat('#e9e2cf', 0.9), white: mat('#f6f2e8', 0.7), pole: mat('#4d5b5e', 0.5, 0.4), bulb: new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd66b', emissiveIntensity: 0.5 }),
  ball: mat('#ff8a3c', 0.55), stripe: mat('#ffffff', 0.55),
}
const UP = new THREE.Vector3(0, 1, 0), va = new THREE.Vector3(), vb = new THREE.Vector3()
/** 두 점 사이에 막대를 놓는다 */
function span(m: THREE.Object3D, ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
  va.set(ax, ay, az); vb.set(bx, by, bz)
  m.position.copy(va).add(vb).multiplyScalar(0.5)
  vb.sub(va); const len = vb.length()
  m.quaternion.setFromUnitVectors(UP, vb.normalize()); m.scale.set(1, len, 1)
}

/** 움직이지 않는 것들: 모래밭과 모래성, 미끄럼틀, 그네 틀, 시소, 벤치, 나무, 가로등 */
function Structures() {
  const tree = PG_POSTS[0], lamp = PG_POSTS[1]
  const kit = useMemo(buildEquipment, [])
  useEffect(() => () => kit.forEach((k) => k.geo.dispose()), [kit])
  return (
    <>
      {/* 도시 쪽 담 */}
      <mesh position={[PG.x0 - 8, G + 9, 0]} material={M.white} castShadow receiveShadow><boxGeometry args={[1, 18, 104]} /></mesh>
      <mesh position={[PG.x0 - 8, G + 18.4, 0]} material={M.wood}><boxGeometry args={[1.8, 0.9, 104]} /></mesh>
      {/* 모래밭과 모래성, 양동이와 삽, 미끄럼틀, 그네 틀, 시소 받침, 벤치 (equipment.ts) */}
      {kit.map(({ tone, geo }) => <mesh key={tone} geometry={geo} material={M[tone]} castShadow={tone !== 'dirt' && tone !== 'conc'} receiveShadow />)}
      {/* 나무와 가로등 */}
      <mesh position={[tree.x, G + tree.h / 2, tree.z]} material={M.bark} castShadow receiveShadow><cylinderGeometry args={[tree.r, tree.r * 1.25, tree.h, 14]} /></mesh>
      {[[0, 11, 0, 10], [7, 8, 3, 7], [-6, 9, -4, 7.5], [2, 16, -5, 6]].map(([dx, dy, dz, r], i) => <mesh key={i} position={[tree.x + dx, G + tree.h + dy, tree.z + dz]} material={i % 2 ? M.leaf2 : M.leaf} castShadow><icosahedronGeometry args={[r, 1]} /></mesh>)}
      <mesh position={[lamp.x, G + lamp.h / 2, lamp.z]} material={M.pole} castShadow><cylinderGeometry args={[lamp.r * 0.7, lamp.r, lamp.h, 10]} /></mesh>
      <mesh position={[lamp.x, G + lamp.h + 2.2, lamp.z]} material={M.bulb}><sphereGeometry args={[2.6, 16, 12]} /></mesh>
      {/* 건너편 숲: 굵은 나무들 (닿을 수 없는 바깥) */}
      {[-26, -13, 0, 13, 26].map((z, i) => (
        <group key={z} position={[PG.x1 + 6 + (i % 2) * 4, G, z]}>
          <mesh position={[0, 20, 0]} material={M.bark} castShadow><cylinderGeometry args={[2.6, 3.4, 40, 12]} /></mesh>
          <mesh position={[0, 46, 0]} material={i % 2 ? M.leaf : M.leaf2} castShadow><icosahedronGeometry args={[14, 1]} /></mesh>
        </group>
      ))}
    </>
  )
}

/** 움직이는 것들: 그네, 공, 산책로를 걷는 발 */
function Moving() {
  const seats = useRef<(THREE.Group | null)[]>([]), ropes = useRef<(THREE.Mesh | null)[]>([]), ball = useRef<THREE.Group>(null!)
  const shades = useRef<(THREE.Mesh | null)[]>([])
  const kit = useMemo(buildMovers, [])
  useEffect(() => () => Object.values(kit).forEach((g) => g.dispose()), [kit])
  const axis = useRef(new THREE.Vector3()), board = useRef<THREE.Group>(null!), flies = useRef<(THREE.Group | null)[]>([]), bug = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // 시소: 판이 기운 만큼 (world 가 RAMPS[1] 을 움직인다)
    board.current.rotation.z = Math.atan2(RAMPS[1].y1 - RAMPS[1].y0, SEESAW.x1 - SEESAW.x0)
    // 꽃밭의 나비
    flies.current.forEach((g, i) => { if (!g) return; const a = t * (0.7 + i * 0.13) + i * 2.1; g.position.set(501 + Math.cos(a) * (4 + i), G + 8.5 + Math.sin(t * 1.7 + i) * 1.6 + i * 0.6, 0 + Math.sin(a * 1.3) * (4.5 + i)); g.rotation.y = -a; const w = Math.sin(t * 16 + i * 3) * 1.0; (g.children[0] as THREE.Mesh).rotation.z = w; (g.children[1] as THREE.Mesh).rotation.z = -w })
    // 벤치 밑의 무당벌레: 느릿느릿 기어 다닌다
    bug.current.position.set((PG_BENCH.x0 + PG_BENCH.x1) / 2 + Math.cos(t * 0.3) * 2.2, G + 0.28, Math.sin(t * 0.3) * 1.6); bug.current.rotation.y = -t * 0.3
    world.seats.forEach((st, i) => {
      const g = seats.current[i]
      if (!g) return
      const th = Math.asin(Math.max(-1, Math.min(1, (st.x - SWING.x) / SWING.len)))
      g.position.set(st.x, st.y - 0.2, st.z); g.rotation.z = th
      for (let s = 0; s < 2; s++) { const r = ropes.current[i * 2 + s], z = st.z + (s ? 1.3 : -1.3); if (r) span(r, SWING.x, SWING.top, z, st.x, st.y, z) }
    })
    const B = world.kick
    ball.current.position.set(B.x, G + KICK_R, B.z)
    ball.current.quaternion.setFromAxisAngle(axis.current.set(B.az, 0, -B.ax), B.roll)
    const near = P.x > PG.path.x0 - 110
    world.walkers.forEach((p, i) => {
      for (let f = 0; f < 2; f++) {
        const s = shades.current[i * 2 + f]
        if (!s) continue
        s.visible = false
        if (!(near && p.wait <= 0 && world.adv.on >= 0)) continue
        // 도시의 발과 같은 걸음이지만 z 쪽으로 걷는다 (footAt 의 x 가 여기서는 z 다)
        const ft = footAt(p, f)
        if (ft.k > 0) {
          s.visible = true
          s.position.set(ft.z, G + 0.06, ft.next)
          const k = 1.5 - 0.5 * ft.k
          s.scale.set((SHOE.wid * p.s / 2 + 0.5) * k, (SHOE.len * p.s / 2 + 0.5) * k, 1)
          ;(s.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.45 * ft.k
        }
      }
    })
  })
  return (
    <>
      <group ref={board} position={[(SEESAW.x0 + SEESAW.x1) / 2, (SEESAW.y0 + SEESAW.y1) / 2 - 0.25, (SEESAW.z0 + SEESAW.z1) / 2]}>
        <mesh geometry={kit.board} material={M.yellow} castShadow receiveShadow />
        <mesh geometry={kit.pad} material={M.red} receiveShadow /><mesh geometry={kit.bar} material={M.red} castShadow />
      </group>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(o) => void (flies.current[i] = o)}>
          <mesh position={[0, 0, 0]}><planeGeometry args={[1.1, 0.8]} /><meshBasicMaterial color={['#ffd43b', '#ffffff', '#ffa8c5'][i]} side={THREE.DoubleSide} /></mesh>
          <mesh position={[0, 0, 0]}><planeGeometry args={[1.1, 0.8]} /><meshBasicMaterial color={['#ffd43b', '#ffffff', '#ffa8c5'][i]} side={THREE.DoubleSide} /></mesh>
        </group>
      ))}
      <group ref={bug}>
        <mesh scale={[0.42, 0.3, 0.5]} material={M.red}><sphereGeometry args={[1, 12, 8]} /></mesh>
        <mesh position={[0, 0.02, 0.42]} scale={0.2} material={M.pole}><sphereGeometry args={[1, 8, 6]} /></mesh>
      </group>
      {world.seats.map((_, i) => (
        <group key={i}>
          <group ref={(o) => void (seats.current[i] = o)}><mesh geometry={kit.seat} material={M.red} castShadow receiveShadow /><mesh geometry={kit.clip} material={M.steel} /></group>
          {[0, 1].map((s) => <mesh key={s} ref={(o) => void (ropes.current[i * 2 + s] = o)} material={M.rope}><cylinderGeometry args={[0.11, 0.11, 1, 8]} /></mesh>)}
        </group>
      ))}
      <group ref={ball}>
        <mesh material={M.ball} castShadow><sphereGeometry args={[KICK_R, 24, 16]} /></mesh>
        <mesh material={M.stripe} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[KICK_R * 0.99, 0.16, 6, 28]} /></mesh>
      </group>
      {world.walkers.flatMap((_, i) => [0, 1].map((f) => (
        <group key={`${i}${f}`}>
          <mesh ref={(o) => void (shades.current[i * 2 + f] = o)} rotation={[-Math.PI / 2, 0, 0]} visible={false}><circleGeometry args={[1, 24]} /><meshBasicMaterial color="#000000" transparent opacity={0.3} depthWrite={false} /></mesh>
        </group>
      )))}
    </>
  )
}

export function Playground() {
  const root = useRef<THREE.Group>(null!)
  // 멀리 있을 때(다른 지역)는 그리지 않는다
  useFrame(() => { root.current.visible = P.x > PG.gate - 4 })
  return <group ref={root} visible={false}><Structures /><Moving /><PlayLife /></group>
}
