// 스테이지 장치의 모습: 움직이는 유빙·얇은 얼음, 얼음 지붕, 쉼터 바위, 물살 줄기, 눈사태.
// 판정은 모두 game/ 쪽에 있고, 여기서는 그 값을 읽어 그리기만 한다.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DYN, THIN_HOLD, flow, ground, map, runZ } from '../game/terrain'
import { player, world } from '../game/world'
import { STAGES } from '../game/stages'

/** 움직이는 유빙(눈 덮인 흰 얼음)과 얇은 얼음(비치는 푸른 얼음: 금이 가면 떨리다가 꺼진다) */
function DynFloes() {
  const refs = useRef<(THREE.Group | null)[]>([])
  const list = DYN
  const cool = useMemo(() => new THREE.Color('#bfe6f7'), []), crack = useMemo(() => new THREE.Color('#5fb4ea'), [])
  useFrame(() => {
    list.forEach((d, i) => {
      const g = refs.current[i]
      if (!g) return
      const shake = d.kind === 'thin' && d.down <= 0 ? Math.min(1, d.stress / THIN_HOLD) : 0
      g.position.set(d.x + Math.sin(world.time * 40 + i) * shake * 0.09, -0.4 - (1 - d.up) * 2.6 + Math.sin(world.time * 1.1 + i * 2) * 0.04, d.z + Math.cos(world.time * 37 + i) * shake * 0.09)
      g.visible = d.up > 0.02
      if (d.kind === 'thin') {
        const m = (g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial
        m.color.copy(cool).lerp(crack, shake)
        m.opacity = 0.55 + 0.3 * d.up - shake * 0.15
      }
    })
  })
  return (
    <>
      {list.map((d, i) => (
        <group key={i} ref={(g) => { refs.current[i] = g }}>
          <mesh receiveShadow castShadow={d.kind === 'move'}>
            <cylinderGeometry args={[d.r - 1.3, d.r - 2.3, 2.2, 22]} />
            {d.kind === 'move'
              ? <meshStandardMaterial color="#e4eff8" roughness={0.85} flatShading />
              : <meshStandardMaterial color="#bfe6f7" roughness={0.25} transparent opacity={0.8} />}
          </mesh>
          {d.kind === 'move' && (
            <mesh position={[0, -0.5, 0]}>
              <cylinderGeometry args={[d.r - 1.1, d.r - 2.4, 1.4, 22, 1, true]} />
              <meshStandardMaterial color="#aee0f5" roughness={0.4} transparent opacity={0.85} />
            </mesh>
          )}
        </group>
      ))}
    </>
  )
}

/** 얼음 지붕: 물 위를 덮은 푸른 얼음 판. 밑이 훤히 비쳐서 잠수하면 지나갈 수 있어 보인다 */
function Shelves() {
  const list = map().shelves ?? []
  return (
    <>
      {list.map(([x1, z1, x2, z2, top, w], i) => {
        const len = Math.hypot(x2 - x1, z2 - z1)
        return (
          <group key={i} position={[(x1 + x2) / 2, 0, (z1 + z2) / 2]} rotation={[0, Math.atan2(x2 - x1, z2 - z1), 0]}>
            <mesh position={[0, top / 2 - 0.65, 0]}>
              <boxGeometry args={[w * 2, top + 1.3, len]} />
              <meshStandardMaterial color="#9fe0ff" emissive="#3fa8e8" emissiveIntensity={0.55} roughness={0.15} transparent opacity={0.6} depthWrite={false} />
            </mesh>
            {/* 판정이 끝에서 둥글기 때문에 그림도 둥글게 마감한다 */}
            {[-1, 1].map((e) => (
              <mesh key={e} position={[0, top / 2 - 0.65, (e * len) / 2]}>
                <cylinderGeometry args={[w, w, top + 1.3, 20]} />
                <meshStandardMaterial color="#9fe0ff" emissive="#3fa8e8" emissiveIntensity={0.55} roughness={0.15} transparent opacity={0.6} depthWrite={false} />
              </mesh>
            ))}
            {/* 물속에서 보이는 밝은 입구 */}
            <mesh position={[0, -3.4, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[w * 2.6, len * 0.8]} />
              <meshBasicMaterial color="#aef0ff" transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
            </mesh>
          </group>
        )
      })}
    </>
  )
}

/** 쉼터: 바람을 막아 주는 큰 바위와, 그 아래 바람 없는 자리를 알리는 따뜻한 고리 */
function Shelters() {
  const list = STAGES[world.stage].shelters ?? []
  const ring = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    ring.current.forEach((m, i) => { if (m) (m.material as THREE.MeshBasicMaterial).opacity = 0.32 + Math.sin(clock.elapsedTime * 2 + i) * 0.1 })
  })
  return (
    <>
      {list.map(([x, z, r], i) => {
        const y = ground(x, z)
        return (
          <group key={i} position={[x, y, z]}>
            {[[-0.55, 0, 1.0], [0.5, 0.2, 0.8], [0, -0.5, 0.62]].map(([ox, oz, s], k) => (
              <mesh key={k} position={[ox * r * 0.6 - r * 0.35, s * r * 0.28, oz * r * 0.6 - r * 0.4]} scale={[r * 0.42 * s, r * 0.5 * s, r * 0.36 * s]} rotation={[0.2 * k, i + k * 1.3, 0.15 * k]} castShadow>
                <icosahedronGeometry args={[1, 0]} />
                <meshStandardMaterial color={k === 1 ? '#8a94a8' : '#767f94'} roughness={0.95} flatShading />
              </mesh>
            ))}
            <mesh ref={(m) => { ring.current[i] = m }} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}>
              <ringGeometry args={[r * 0.9, r, 40]} />
              <meshBasicMaterial color="#ffd98a" transparent opacity={0.35} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        )
      })}
    </>
  )
}

/** 물살 줄기: 물살이 흐르는 쪽으로 흰 줄이 흘러간다 (파도는 수면에, 물살은 물속에도) */
function FlowStreaks() {
  const N = 220
  const flows = map().flows
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6).fill(-999), 3))
    return g
  }, [])
  const st = useRef(Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, life: 0 }))).current
  useFrame((_, dtRaw) => {
    if (!flows) return
    const dt = Math.min(dtRaw, 0.05)
    const a = geo.attributes.position as THREE.BufferAttribute
    st.forEach((p, i) => {
      p.life -= dt
      if (p.life <= 0) {
        // 주인공 둘레에서 다시 생긴다
        p.x = player.x + (Math.random() - 0.5) * 110; p.z = player.z + (Math.random() - 0.5) * 110
        p.y = i % 3 === 0 ? -1 - Math.random() * 3 : -0.04
        p.life = 1.2 + Math.random() * 1.6
      }
      const [vx, vz] = flow(p.x, p.y, p.z, world.time)
      const sp = Math.hypot(vx, vz)
      if (sp < 0.6 || ground(p.x, p.z) > -1) { a.setXYZ(i * 2, 0, -999, 0); a.setXYZ(i * 2 + 1, 0, -999, 0); p.life = Math.min(p.life, 0.2); return }
      p.x += vx * dt * 1.3; p.z += vz * dt * 1.3
      const len = 0.25 + sp * 0.28
      a.setXYZ(i * 2, p.x, p.y, p.z)
      a.setXYZ(i * 2 + 1, p.x - (vx / sp) * len, p.y, p.z - (vz / sp) * len)
    })
    a.needsUpdate = true
  })
  if (!flows) return null
  return (
    <lineSegments geometry={geo} frustumCulled={false} renderOrder={2}>
      <lineBasicMaterial color="#ffffff" transparent opacity={0.55} depthWrite={false} fog={false} />
    </lineSegments>
  )
}

/** 눈사태: 길을 가득 메우고 굴러 내려오는 눈덩이의 벽 */
function Avalanche() {
  const N = 70
  const ref = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])
  const run = map().run
  useFrame(() => {
    const m = ref.current
    const a = world.aval
    m.visible = !!run && a.on
    if (!m.visible || !run) return
    for (let i = 0; i < N; i++) {
      // 앞머리에서 뒤로 세 겹, 길 너비만큼 퍼져서 굴러 온다
      const row = i % 5, k = (i * 0.618) % 1
      const x = a.x - row * 3.2 + Math.sin(world.time * 5 + i) * 0.8
      const z = runZ(run, x) + (k - 0.5) * (run.half * 2 + 16)
      const roll = world.time * (4 + (i % 3)) + i
      o.position.set(x, ground(x, z) + 1.2 + Math.abs(Math.sin(roll)) * (2.6 - row * 0.3), z)
      o.rotation.set(roll, i, roll * 0.7)
      o.scale.setScalar(2.2 + (i % 4) * 0.6 + Math.sin(roll * 0.5) * 0.4)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} visible={false} frustumCulled={false} castShadow>
      <icosahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#f4f9ff" roughness={0.9} flatShading />
    </instancedMesh>
  )
}

/** 바위 장애물과 점프대 */
function Rocks() {
  const m = map(), run = m.run
  return (
    <>
      {(m.rocks ?? []).map(([x, z, r], i) => (
        <group key={i} position={[x, ground(x, z), z]}>
          <mesh position={[0, r * 0.55, 0]} scale={[r * 0.95, r * 1.15, r * 0.95]} rotation={[0.2 * (i % 3), i * 1.7, 0.1 * (i % 2)]} castShadow>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color={i % 2 ? '#8a94a8' : '#767f94'} roughness={0.95} flatShading />
          </mesh>
          <mesh position={[0, r * 1.45, 0]} scale={[r * 0.62, r * 0.3, r * 0.62]}>
            <icosahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#f4f9ff" roughness={0.9} flatShading />
          </mesh>
        </group>
      ))}
      {(m.ramps ?? []).map(([x, z, r], i) => {
        // 길이 내려가는 쪽으로 들린 얼음 판
        const yaw = run ? Math.atan2(1, runZ(run, x + 1) - runZ(run, x)) : Math.PI / 2
        const slope = Math.atan2(ground(x - Math.sin(yaw) * 2, z - Math.cos(yaw) * 2) - ground(x + Math.sin(yaw) * 2, z + Math.cos(yaw) * 2), 4)
        return (
          <group key={i} position={[x, ground(x, z) + 0.25, z]} rotation={[0, yaw, 0]}>
            <group rotation={[slope - 0.38, 0, 0]}>
              <mesh castShadow>
                <boxGeometry args={[r * 1.7, 0.5, r * 1.9]} />
                <meshStandardMaterial color="#7fd4ff" emissive="#2f9fe8" emissiveIntensity={0.5} roughness={0.2} />
              </mesh>
              {[-0.5, 0, 0.5].map((k) => (
                <mesh key={k} position={[0, 0.27, k * r * 0.9]} rotation={[-Math.PI / 2, 0, Math.PI]}>
                  <coneGeometry args={[r * 0.45, r * 0.4, 3]} />
                  <meshBasicMaterial color="#ffffff" />
                </mesh>
              ))}
            </group>
          </group>
        )
      })}
    </>
  )
}

/** 추억의 풍경: 숨은 자리에서 천천히 도는 별. 찾고 나면 흐려진다 */
function ViewSpot() {
  const v = STAGES[world.stage].view
  const ref = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    if (!v) return
    const g = ref.current, t = clock.elapsedTime
    g.position.set(v.x, ground(v.x, v.z) + 1.6 + Math.sin(t * 2) * 0.2, v.z)
    g.rotation.y = t * 1.4
    g.scale.setScalar(world.viewGot ? 0.45 : 1)
    ;((g.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = world.viewGot ? 0.25 : 0.95
  })
  if (!v) return null
  return (
    <group ref={ref}>
      <mesh>
        <octahedronGeometry args={[0.5, 0]} />
        <meshStandardMaterial color="#ffe58a" emissive="#ffc23f" emissiveIntensity={1.1} transparent opacity={0.95} flatShading />
      </mesh>
    </group>
  )
}

export function Hazards() {
  return (
    <>
      <ViewSpot />
      <Rocks />
      <DynFloes />
      <Shelves />
      <Shelters />
      <FlowStreaks />
      <Avalanche />
    </>
  )
}
