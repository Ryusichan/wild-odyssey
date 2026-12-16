import * as THREE from 'three'
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CASTLE, FINDS, PG, PG_BENCH, PG_BUCKET, PG_G, PG_POSTS, RAMPS, SEESAW, SHOVEL, SLIDE, SWING } from '../game/level'
import { KICK_R, SHOE, footAt, player as P, world } from '../game/world'

// 거인들의 놀이터 (모험 전용 맵). 사마귀에게 모래성은 진짜 성이고, 미끄럼틀은 산이다.
const G = PG_G
const mat = (color: string, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const M = {
  sand: mat('#ecd596', 0.95), sand2: mat('#dcc27d', 0.95), red: mat('#ef5b4c', 0.5), blue: mat('#3f8fe0', 0.5), yellow: mat('#ffc93c', 0.5), green: mat('#58b368', 0.6),
  steel: mat('#9aa6b2', 0.35, 0.6), wood: mat('#cfa672', 0.75), wood2: mat('#b98a55', 0.75), bark: mat('#7a5a3c', 0.9), leaf: mat('#4f9a3c', 0.9), leaf2: mat('#3f8232', 0.9),
  rope: mat('#e9e2cf', 0.9), white: mat('#f6f2e8', 0.7), pole: mat('#4d5b5e', 0.5, 0.4), bulb: new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd66b', emissiveIntensity: 0.5 }),
  ball: mat('#ff8a3c', 0.55), stripe: mat('#ffffff', 0.55), star: new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.9 }),
}
const SHOES = ['#e8503a', '#3a6fd8', '#f4f1ea', '#58b368'], PANTS = ['#3b4a6b', '#7a6a55', '#2f2f38', '#4a5a3a']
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
  const sd = PG.sand, sx = (sd.x0 + sd.x1) / 2, sw = sd.x1 - sd.x0, sdz = sd.z1 - sd.z0
  const chute = Math.hypot(SLIDE.x2 - SLIDE.x1, SLIDE.top - SLIDE.low), tilt = Math.atan2(SLIDE.top - SLIDE.low, SLIDE.x2 - SLIDE.x1)
  const bx = (PG_BENCH.x0 + PG_BENCH.x1) / 2, tree = PG_POSTS[0], lamp = PG_POSTS[1]
  return (
    <>
      {/* 도시 쪽 담 */}
      <mesh position={[PG.x0 - 8, G + 9, 0]} material={M.white} castShadow receiveShadow><boxGeometry args={[1, 18, 104]} /></mesh>
      <mesh position={[PG.x0 - 8, G + 18.4, 0]} material={M.wood}><boxGeometry args={[1.8, 0.9, 104]} /></mesh>
      {/* 모래밭 둘레의 통나무 */}
      {[[sx, sd.z0, sw + 1.6, 0.9], [sx, sd.z1, sw + 1.6, 0.9], [sd.x0, 0, 0.9, sdz], [sd.x1, 0, 0.9, sdz]].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, G + 0.2, z]} material={i < 2 ? M.wood : M.wood2} receiveShadow><boxGeometry args={[w, 0.7, d]} /></mesh>
      ))}
      {/* 모래성: 가운데 성채와 네 탑, 깃발 */}
      <group position={[CASTLE.x, G, CASTLE.z]}>
        <mesh position={[0, CASTLE.h / 2, 0]} material={M.sand} castShadow receiveShadow><cylinderGeometry args={[CASTLE.r, CASTLE.r + 0.5, CASTLE.h, 24]} /></mesh>
        {CASTLE.towers.map(([dx, dz], i) => (
          <group key={i} position={[dx, 0, dz]}>
            <mesh position={[0, CASTLE.th / 2, 0]} material={M.sand2} castShadow receiveShadow><cylinderGeometry args={[CASTLE.tr, CASTLE.tr + 0.25, CASTLE.th, 16]} /></mesh>
            <mesh position={[0, CASTLE.th - 0.35, 0]} material={M.sand}><torusGeometry args={[CASTLE.tr, 0.22, 6, 16]} /></mesh>
          </group>
        ))}
        <mesh position={[0, CASTLE.h + 1.6, 0]} material={M.wood2}><cylinderGeometry args={[0.07, 0.07, 3.2, 6]} /></mesh>
        <mesh position={[0.75, CASTLE.h + 2.7, 0]} material={M.red}><boxGeometry args={[1.5, 0.9, 0.05]} /></mesh>
        <mesh position={[CASTLE.r + 0.3, 0.9, 0]} material={M.wood2}><boxGeometry args={[0.5, 1.8, 1.6]} /></mesh>
      </group>
      {/* 양동이와 삽 */}
      <group position={[PG_BUCKET.x, G, PG_BUCKET.z]}>
        <mesh position={[0, 2.7, 0]} material={M.blue} castShadow receiveShadow><cylinderGeometry args={[PG_BUCKET.r, 2.2, 5.4, 28]} /></mesh>
        <mesh position={[0, 5.4, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.yellow}><torusGeometry args={[PG_BUCKET.r, 0.22, 8, 28]} /></mesh>
      </group>
      <group position={[(SHOVEL.x0 + SHOVEL.x1) / 2, G, (SHOVEL.z0 + SHOVEL.z1) / 2]}>
        <mesh position={[0, 2.3, 0]} material={M.red} castShadow><boxGeometry args={[SHOVEL.x1 - SHOVEL.x0, 0.4, SHOVEL.z1 - SHOVEL.z0]} /></mesh>
        <mesh position={[8, 2.6, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]} material={M.yellow} castShadow><cylinderGeometry args={[0.45, 0.45, 9, 10]} /></mesh>
        {[-3.4, 3.4].map((x) => <mesh key={x} position={[x, 1, x > 0 ? 1.2 : -1.2]} scale={[1, 1.05, 1]} material={M.sand2} receiveShadow><sphereGeometry args={[1.05, 12, 8]} /></mesh>)}
      </group>
      {/* 미끄럼틀: 사다리, 마루, 미끄럼대 */}
      {[-2.4, 2.4].map((z) => <mesh key={z} position={[SLIDE.x0 - 0.5, G + (SLIDE.top - G) / 2, z]} material={M.blue} castShadow><cylinderGeometry args={[0.4, 0.4, SLIDE.top - G, 10]} /></mesh>)}
      {[3, 6, 9, 12, 15, 18].map((y) => <mesh key={y} position={[SLIDE.x0 - 0.5, G + y, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.yellow}><cylinderGeometry args={[0.22, 0.22, 4.8, 8]} /></mesh>)}
      {[-2.88, 2.88].map((z) => <mesh key={z} position={[SLIDE.x1 - 0.4, G + (SLIDE.top - G) / 2 - 0.4, z]} material={M.blue} castShadow><cylinderGeometry args={[0.4, 0.4, SLIDE.top - G - 0.8, 10]} /></mesh>)}
      <mesh position={[(SLIDE.x0 + SLIDE.x1) / 2, SLIDE.top - 0.4, 0]} material={M.wood} castShadow receiveShadow><boxGeometry args={[SLIDE.x1 - SLIDE.x0, 0.8, 6]} /></mesh>
      {[-3, 3].map((z) => <mesh key={z} position={[(SLIDE.x0 + SLIDE.x1) / 2, SLIDE.top + 2.6, z]} material={M.yellow}><boxGeometry args={[SLIDE.x1 - SLIDE.x0, 0.35, 0.35]} /></mesh>)}
      <group position={[(SLIDE.x1 + SLIDE.x2) / 2, (SLIDE.top + SLIDE.low) / 2, 0]} rotation={[0, 0, -tilt]}>
        <mesh position={[0, -0.2, 0]} material={M.red} castShadow receiveShadow><boxGeometry args={[chute, 0.4, SLIDE.z * 2]} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[0, 0.5, s * (SLIDE.z + 0.15)]} material={M.yellow} castShadow><boxGeometry args={[chute, 1.4, 0.3]} /></mesh>)}
      </group>
      <mesh position={[SLIDE.x2 - 1.2, G + (SLIDE.low - G) / 2 - 0.2, 0]} material={M.blue}><boxGeometry args={[0.5, SLIDE.low - G, SLIDE.z * 2]} /></mesh>
      {/* 그네 틀 */}
      {[-SWING.z, SWING.z].map((z) => (
        <group key={z}>
          <mesh position={[SWING.x, G + (SWING.top - G) / 2 + 0.3, z]} material={M.green} castShadow><cylinderGeometry args={[0.6, 0.7, SWING.top - G + 0.6, 12]} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[SWING.x + s * 5, G + (SWING.top - G) / 2, z + Math.sign(z) * 0.8]} rotation={[0, 0, s * Math.atan2(10, SWING.top - G)]} material={M.green} castShadow><cylinderGeometry args={[0.4, 0.4, Math.hypot(10, SWING.top - G), 8]} /></mesh>)}
        </group>
      ))}
      <mesh position={[SWING.x, SWING.top, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.green} castShadow><cylinderGeometry args={[0.6, 0.6, SWING.z * 2 + 2, 12]} /></mesh>
      {/* 시소 */}
      <group position={[(SEESAW.x0 + SEESAW.x1) / 2, (SEESAW.y0 + SEESAW.y1) / 2, (SEESAW.z0 + SEESAW.z1) / 2]}>
        <mesh position={[0, -2.2, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.blue} castShadow><cylinderGeometry args={[1.6, 1.6, 4.4, 14, 1, false, 0, Math.PI]} /></mesh>
      </group>
      {/* 벤치 */}
      <mesh position={[bx, G + 8.9, 0]} material={M.wood} castShadow receiveShadow><boxGeometry args={[PG_BENCH.x1 - PG_BENCH.x0 + 2.4, 0.8, 8]} /></mesh>
      {[12.5, 15.2, 17.9].map((y, i) => <mesh key={y} position={[bx, G + y, PG_BENCH.z0 - 0.8 - i * 0.25]} material={i % 2 ? M.wood2 : M.wood} castShadow><boxGeometry args={[PG_BENCH.x1 - PG_BENCH.x0 + 2.4, 2.2, 0.8]} /></mesh>)}
      {[0, 1].map((s) => [-1, 1].map((sz) => <mesh key={`${s}${sz}`} position={[s ? PG_BENCH.x1 + 0.6 : PG_BENCH.x0 - 0.6, G + 4.5, sz * 3.6]} material={M.pole} castShadow><cylinderGeometry args={[0.5, 0.6, 9, 10]} /></mesh>))}
      {[0, 1].map((s) => <mesh key={s} position={[s ? PG_BENCH.x1 + 0.6 : PG_BENCH.x0 - 0.6, G + 13.5, PG_BENCH.z0 - 0.4]} material={M.pole} castShadow><cylinderGeometry args={[0.45, 0.45, 10, 10]} /></mesh>)}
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
  const feet = useRef<(THREE.Group | null)[]>([]), shades = useRef<(THREE.Mesh | null)[]>([])
  const axis = useRef(new THREE.Vector3()), board = useRef<THREE.Group>(null!), marks = useRef<(THREE.Group | null)[]>([]), flies = useRef<(THREE.Group | null)[]>([]), bug = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, play = world.adv.on === 0
    // 시소: 판이 기운 만큼 (world 가 RAMPS[1] 을 움직인다)
    board.current.rotation.z = Math.atan2(RAMPS[1].y1 - RAMPS[1].y0, SEESAW.x1 - SEESAW.x0)
    // 숨은 곳: 아직 못 찾은 자리에 작은 별이 반짝인다
    FINDS.forEach((f, i) => { const g = marks.current[i]; if (!g) return; g.visible = play && !world.finds.includes(f.id); if (!g.visible) return; g.position.y = G + f.at[1] + Math.sin(t * 2 + i) * 0.35; g.rotation.y = t * 1.6 + i; g.scale.setScalar(0.85 + 0.2 * Math.sin(t * 5 + i * 2)) })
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
        const g = feet.current[i * 2 + f], s = shades.current[i * 2 + f]
        if (!g || !s) continue
        const on = near && p.wait <= 0 && world.adv.on >= 0
        g.visible = on; s.visible = false
        if (!on) continue
        // 도시의 발과 같은 걸음이지만 z 쪽으로 걷는다 (footAt 의 x 가 여기서는 z 다)
        const ft = footAt(p, f)
        g.position.set(ft.z, G + ft.y, ft.x)
        g.rotation.set(0, p.dir > 0 ? -Math.PI / 2 : Math.PI / 2, -Math.sin(ft.k * Math.PI) * 0.3)
        if (ft.k > 0) {
          s.visible = true
          s.position.set(ft.z, G + 0.06, ft.next)
          const k = 1.5 - 0.5 * ft.k
          s.scale.set((SHOE.wid / 2 + 0.6) * k, (SHOE.len / 2 + 0.6) * k, 1)
          ;(s.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.45 * ft.k
        }
      }
    })
  })
  return (
    <>
      <group ref={board} position={[(SEESAW.x0 + SEESAW.x1) / 2, (SEESAW.y0 + SEESAW.y1) / 2 - 0.25, (SEESAW.z0 + SEESAW.z1) / 2]}>
        <mesh material={M.yellow} castShadow receiveShadow><boxGeometry args={[SEESAW.x1 - SEESAW.x0 + 2.4, 0.5, SEESAW.z1 - SEESAW.z0]} /></mesh>
        {[-1, 1].map((sd) => <mesh key={sd} position={[sd * ((SEESAW.x1 - SEESAW.x0) / 2 - 2.6), 1.1, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.red}><torusGeometry args={[0.8, 0.14, 6, 14, Math.PI]} /></mesh>)}
      </group>
      {FINDS.map((f, i) => (
        <group key={f.id} ref={(o) => void (marks.current[i] = o)} position={[f.at[0], G + f.at[1], f.at[2]]} visible={false}>
          <mesh material={M.star}><octahedronGeometry args={[0.5, 0]} /></mesh>
          <mesh material={M.star} scale={[0.35, 1.7, 0.35]}><octahedronGeometry args={[0.5, 0]} /></mesh>
        </group>
      ))}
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
          <group ref={(o) => void (seats.current[i] = o)}><mesh material={M.red} castShadow receiveShadow><boxGeometry args={[4, 0.4, 3.2]} /></mesh></group>
          {[0, 1].map((s) => <mesh key={s} ref={(o) => void (ropes.current[i * 2 + s] = o)} material={M.rope}><cylinderGeometry args={[0.09, 0.09, 1, 6]} /></mesh>)}
        </group>
      ))}
      <group ref={ball}>
        <mesh material={M.ball} castShadow><sphereGeometry args={[KICK_R, 24, 16]} /></mesh>
        <mesh material={M.stripe} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[KICK_R * 0.99, 0.16, 6, 28]} /></mesh>
      </group>
      {world.walkers.flatMap((p, i) => [0, 1].map((f) => (
        <group key={`${i}${f}`}>
          <group ref={(o) => void (feet.current[i * 2 + f] = o)} visible={false}>
            <mesh position={[0, 0.55, 0]} material={M.white} castShadow><boxGeometry args={[SHOE.len, 1.1, SHOE.wid]} /></mesh>
            <mesh position={[-1.2, 2.2, 0]} castShadow><boxGeometry args={[SHOE.len * 0.76, 2.4, SHOE.wid * 0.92]} /><meshStandardMaterial color={SHOES[p.look % 4]} roughness={0.8} /></mesh>
            <mesh position={[SHOE.len * 0.3, 1.7, 0]} scale={[1.5, 0.75, 1]} castShadow><sphereGeometry args={[SHOE.wid * 0.46, 14, 10]} /><meshStandardMaterial color={SHOES[p.look % 4]} roughness={0.8} /></mesh>
            <mesh position={[-SHOE.len * 0.24, 38, 0]} castShadow><cylinderGeometry args={[2.6, 2, 70, 12]} /><meshStandardMaterial color={PANTS[p.look % 4]} roughness={0.9} /></mesh>
          </group>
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
  return <group ref={root} visible={false}><Structures /><Moving /></group>
}
