// 새 장소와 그 둘레의 물건: 폭포 뒤 동굴, 고요한 호수, 호숫가의 새 굴과 잠자리, 얼음 동굴, 마른 풀 더미, 진흙 웅덩이, 먹이가 묻힌 자리
// 모두 world 를 읽어서 그리기만 한다
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { MUD, ZONES } from '../game/level'
import { GROTTO, LAKE, WATER, height } from '../game/terrain'
import { bear, player, world } from '../game/world'
import { useGame } from '../game/store'
import { seeThrough } from '../../shared/fx'

const o = new THREE.Object3D()
const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

/** 폭포 뒤 동굴: 본 폭포 옆으로 이어지는 물 장막이 입구를 가리고, 안에는 빛나는 버섯과 수정이 있다 */
function Grotto() {
  const sheet = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const x0 = GROTTO.x - 7.5, x1 = GROTTO.x + 3
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x0, 0.2, -101, x1, 0.2, -101, x1, 24, -121, x0, 24, -121]), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])
    return g
  }, [])
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 32; c.height = 64
    const g = c.getContext('2d')!
    for (let i = 0; i < 30; i++) {
      g.fillStyle = i % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(170,220,255,0.7)'
      g.fillRect((i * 11) % 32, (i * 23) % 64, 2, 12 + (i % 5) * 5)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 2)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  const glow = useRef<THREE.PointLight>(null!)
  useFrame(({ clock }, dt) => {
    tex.offset.y += dt * 1.1
    glow.current.intensity = 5 + Math.sin(clock.elapsedTime * 1.7) * 1.2
  })
  const gy = height(GROTTO.x, GROTTO.z)
  // 벽을 따라 놓은 빛나는 버섯과 수정
  const bits = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const a = Math.PI * (0.05 + (i / 15) * 0.9) + Math.PI, r = 3.3 + rnd(i, 1) * 0.9
    return { x: Math.cos(a) * r, z: Math.sin(a) * r * 0.8 - 0.5, s: 0.5 + rnd(i, 2) * 0.7, gem: i % 3 === 0, tilt: (rnd(i, 3) - 0.5) * 0.5 }
  }), [])
  return (
    <>
      {/* 물 장막: 반쯤 비쳐서 그 뒤의 곰이 보인다 */}
      <mesh geometry={sheet} renderOrder={2}>
        <meshBasicMaterial map={tex} transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
      <group position={[GROTTO.x, gy, GROTTO.z]}>
        <pointLight ref={glow} position={[0, 1.6, -0.5]} color="#7fe9ff" intensity={5} distance={11} decay={1.4} />
        {bits.map((b, i) => (b.gem ? (
          <mesh key={i} position={[b.x, 0.4 * b.s, b.z]} rotation={[b.tilt, i, b.tilt]} scale={[0.28 * b.s, 0.9 * b.s, 0.28 * b.s]}>
            <octahedronGeometry args={[1, 0]} />
            <meshStandardMaterial color="#9ff2ff" emissive="#4fd8ff" emissiveIntensity={1.3} roughness={0.25} flatShading />
          </mesh>
        ) : (
          <group key={i} position={[b.x, 0, b.z]} scale={b.s}>
            <mesh position={[0, 0.16, 0]}>
              <cylinderGeometry args={[0.05, 0.07, 0.32, 6]} />
              <meshStandardMaterial color="#e9f7f0" emissive="#9fe8d0" emissiveIntensity={0.5} />
            </mesh>
            <mesh position={[0, 0.34, 0]} scale={[1, 0.65, 1]}>
              <sphereGeometry args={[0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshStandardMaterial color="#7dffd2" emissive="#38e6a8" emissiveIntensity={1.4} roughness={0.5} />
            </mesh>
          </group>
        )))}
      </group>
    </>
  )
}

/** 바위 아치로 된 굴. ice 면 얼음빛이고 고드름이 달린다 */
function Arch({ x, z, face, ice = false }: { x: number; z: number; face: number; ice?: boolean }) {
  const season = useGame((s) => s.season)
  const rocks: [number, number, number, number][] = [[-1.2, 1.1, -3.6, 2.4], [-1.2, 1.1, 3.6, 2.4], [-5.2, 1.4, 0, 2.9], [-1.9, 4.6, -1.5, 2.4], [-1.9, 4.6, 1.5, 2.4], [-4.1, 4, 0, 2.5]]
  const color = ice ? '#bfe6f7' : season === 'winter' ? '#b9c0c6' : '#8a8780'
  return (
    <group position={[x, height(x, z), z]} rotation-y={face}>
      {rocks.map(([rx, ry, rz, s], i) => (
        <mesh key={i} position={[rx, ry, rz]} scale={s} rotation={[i * 1.1, i * 1.7, i * 0.6]} castShadow receiveShadow>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial ref={seeThrough} color={color} roughness={ice ? 0.25 : 1} metalness={ice ? 0.1 : 0} emissive={ice ? '#5fb9e6' : '#000000'} emissiveIntensity={ice ? 0.25 : 0} flatShading />
        </mesh>
      ))}
      {ice && Array.from({ length: 7 }, (_, i) => (
        <mesh key={`i${i}`} position={[-0.3 - rnd(i, 4) * 1.4, 3.1 - rnd(i, 5) * 0.4, -2.2 + i * 0.75]} rotation-x={Math.PI} scale={[0.16, 0.7 + rnd(i, 6) * 0.8, 0.16]}>
          <coneGeometry args={[1, 1, 6]} />
          <meshStandardMaterial color="#e6f7ff" emissive="#8fd6f5" emissiveIntensity={0.4} roughness={0.15} transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** 새 굴 안의 잠자리: 마른 풀을 깔 때마다 둥지가 도톰해진다 */
function Nest() {
  const ref = useRef<THREE.Group>(null!)
  const k = useRef(0)
  const n = ZONES.newden
  useFrame((_, dt) => {
    k.current += (world.nest / 4 - k.current) * Math.min(1, dt * 4)
    ref.current.visible = k.current > 0.02
    ref.current.scale.set(0.55 + 0.45 * k.current, 0.25 + 0.75 * k.current, 0.55 + 0.45 * k.current)
  })
  return (
    <group ref={ref} position={[n.x, height(n.x, n.z), n.z]} visible={false}>
      <mesh position={[0, 0.16, 0]} scale={[1.9, 0.32, 1.9]} receiveShadow>
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#d9c17a" roughness={1} flatShading />
      </mesh>
      <mesh position={[0, 0.3, 0]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[1.5, 0.28, 6, 14]} />
        <meshStandardMaterial color="#c4a85c" roughness={1} flatShading />
      </mesh>
    </group>
  )
}

/** 마른 풀 더미(잠자리 재료)와, 곰이 입에 문 한 뭉치 */
function Bedding() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const carried = useRef<THREE.Mesh>(null!)
  const k = useRef(new Float32Array(world.bedding.length).fill(1))
  useFrame((_, dt) => {
    world.bedding.forEach((b, i) => {
      const v = (k.current[i] += ((b.taken > 0 ? 0 : 1) - k.current[i]) * Math.min(1, dt * 6))
      o.position.set(b.x, b.y + 0.22 * v, b.z); o.rotation.set(0, i * 2.1, 0); o.scale.set(0.75 * v + 0.001, 0.5 * v + 0.001, 0.75 * v + 0.001)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
    const m = carried.current, s = bear().scale
    m.visible = player.carry
    if (player.carry) m.position.set(player.x + Math.sin(player.facing) * 0.95 * s, player.y + 0.85 * s, player.z + Math.cos(player.facing) * 0.95 * s)
  })
  return (
    <>
      <instancedMesh ref={ref} args={[undefined, undefined, world.bedding.length]} castShadow frustumCulled={false}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color="#e2cb7c" roughness={1} flatShading />
      </instancedMesh>
      <mesh ref={carried} scale={[0.32, 0.2, 0.32]} visible={false}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#e2cb7c" roughness={1} flatShading />
      </mesh>
    </>
  )
}

/** 진흙 웅덩이: 둥글고 번들거리는 갈색 자리 (겨울에는 얼어서 놀 수 없다) */
function Mud() {
  const season = useGame((s) => s.season)
  return (
    <>
      {MUD.map((m, i) => (
        <group key={i} position={[m.x, m.y + 0.04, m.z]}>
          <mesh rotation-x={-Math.PI / 2} scale={[1, 0.8, 1]} receiveShadow>
            <circleGeometry args={[2.1, 18]} />
            <meshStandardMaterial color={season === 'winter' ? '#c9d6de' : '#5b4127'} roughness={season === 'winter' ? 0.2 : 0.35} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0.2, 0.01, -0.1]} scale={[1, 0.7, 1]}>
            <circleGeometry args={[1.2, 14]} />
            <meshStandardMaterial color={season === 'winter' ? '#dbe7ee' : '#6e5133'} roughness={0.2} polygonOffset polygonOffsetFactor={-3} />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** 먹이가 묻힌 자리: 갓 뒤집힌 흙과 작은 새싹. 파내면 한동안 사라진다 */
function Digs() {
  const dirt = useRef<THREE.InstancedMesh>(null!)
  const leaf = useRef<THREE.InstancedMesh>(null!)
  useFrame(() => {
    world.digs.forEach((g, i) => {
      const s = g.t > 0 ? 0.001 : 1
      o.position.set(g.x, g.y + 0.03, g.z); o.rotation.set(0, i, 0); o.scale.set(0.55 * s, 0.16 * s, 0.55 * s)
      o.updateMatrix(); dirt.current.setMatrixAt(i, o.matrix)
      for (let k = 0; k < 2; k++) {
        o.position.set(g.x + (k ? 0.07 : -0.07), g.y + 0.24, g.z); o.rotation.set(0, i, k ? -0.6 : 0.6); o.scale.set(0.07 * s, 0.16 * s, 0.03 * s)
        o.updateMatrix(); leaf.current.setMatrixAt(i * 2 + k, o.matrix)
      }
    })
    dirt.current.instanceMatrix.needsUpdate = true; leaf.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={dirt} args={[undefined, undefined, world.digs.length]} frustumCulled={false} receiveShadow>
        <sphereGeometry args={[1, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#5e452b" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={leaf} args={[undefined, undefined, world.digs.length * 2]} frustumCulled={false}>
        <sphereGeometry args={[1, 8, 6]} />
        <meshStandardMaterial color="#8fd45f" roughness={0.8} />
      </instancedMesh>
    </>
  )
}

/** 호수: 물 위의 연잎과 물가의 갈대 (겨울에는 없다) */
function LakeLife() {
  const season = useGame((s) => s.season)
  const pads = useMemo(() => Array.from({ length: 14 }, (_, i) => {
    const a = rnd(i, 7) * Math.PI * 2, r = 2 + rnd(i, 8) * (LAKE.r - 6)
    return { x: LAKE.x + Math.cos(a) * r, z: LAKE.z + Math.sin(a) * r, s: 0.45 + rnd(i, 9) * 0.5, flower: i % 4 === 0 }
  }).filter((p) => height(p.x, p.z) < WATER - 0.3), [])
  const reeds = useMemo(() => Array.from({ length: 40 }, (_, i) => {
    const a = (i / 40) * Math.PI * 2 + rnd(i, 10) * 0.2, r = LAKE.r - 1.5 + rnd(i, 11) * 3
    const x = LAKE.x + Math.cos(a) * r, z = LAKE.z + Math.sin(a) * r
    return { x, z, y: Math.max(height(x, z), WATER - 0.2), h: 0.9 + rnd(i, 12) * 0.9, ok: height(x, z) < 1.2 && height(x, z) > -0.7 }
  }).filter((p) => p.ok), [])
  if (season === 'winter') return null
  return (
    <>
      {pads.map((p, i) => (
        <group key={i} position={[p.x, WATER + 0.04, p.z]}>
          <mesh rotation-x={-Math.PI / 2} rotation-z={i}>
            <circleGeometry args={[p.s, 12, 0.5, Math.PI * 2 - 0.5]} />
            <meshStandardMaterial color="#4fa35a" roughness={0.6} side={THREE.DoubleSide} />
          </mesh>
          {p.flower && (
            <mesh position={[0, 0.1, 0]} scale={[0.16, 0.12, 0.16]}>
              <icosahedronGeometry args={[1, 0]} />
              <meshStandardMaterial color="#ffd3e6" emissive="#ff9cc4" emissiveIntensity={0.3} flatShading />
            </mesh>
          )}
        </group>
      ))}
      {reeds.map((p, i) => (
        <mesh key={i} position={[p.x, p.y + p.h / 2, p.z]} rotation-z={(rnd(i, 13) - 0.5) * 0.25}>
          <cylinderGeometry args={[0.02, 0.045, p.h, 5]} />
          <meshStandardMaterial color={season === 'autumn' ? '#c9a24e' : '#6fae52'} roughness={1} />
        </mesh>
      ))}
    </>
  )
}

export function Places() {
  const nd = ZONES.newden, ic = ZONES.icecave
  return (
    <>
      <Grotto />
      <LakeLife />
      {/* 새 굴은 호수를 바라보고, 얼음 동굴은 산 아래쪽을 바라본다 */}
      <Arch x={nd.x} z={nd.z} face={Math.atan2(-(LAKE.z - nd.z), LAKE.x - nd.x)} />
      <Arch x={ic.x} z={ic.z} face={Math.atan2(-30, 26)} ice />
      <Nest />
      <Bedding />
      <Mud />
      <Digs />
    </>
  )
}
