// 놀이터의 모습: 낙엽 더미(가을), 민들레 홀씨(봄), 눈 위의 발자국(겨울), 들쥐 굴
// 모두 world 를 읽어서 그리기만 한다 (규칙은 game/world.ts 의 updatePlay)
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RATS } from '../game/level'
import { gradient, height } from '../game/terrain'
import { PRINT_MAX, world } from '../game/world'
import { useGame } from '../game/store'
import { emit, flush, makePool, pointScale, rnd, softDot } from '../../shared/fx'

const o = new THREE.Object3D()
const UP = new THREE.Vector3(0, 1, 0)
const n = new THREE.Vector3()
const q = new THREE.Quaternion()
const LEAF = [[0.95, 0.55, 0.14], [0.9, 0.36, 0.14], [0.98, 0.74, 0.2], [0.8, 0.3, 0.12]]

/** 낙엽 더미: 가을에만 쌓여 있고, 흩어지면 납작해졌다가 천천히 다시 쌓인다 */
function LeafPiles() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const k = useRef(new Float32Array(world.piles.length))
  useLayoutEffect(() => {
    const c = new THREE.Color()
    world.piles.forEach((_, i) => { const t = LEAF[i % LEAF.length]; ref.current.setColorAt(i, c.setRGB(t[0], t[1], t[2])) })
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [])
  useFrame((_, dt) => {
    const m = ref.current, autumn = world.season === 'autumn'
    m.visible = autumn || k.current.some((v) => v > 0.02)
    if (!m.visible) return
    world.piles.forEach((p, i) => {
      const want = !autumn ? 0 : p.flat > 0 ? 0.22 + 0.78 * Math.max(0, 1 - p.flat / 8) : 1
      const v = (k.current[i] += (want - k.current[i]) * Math.min(1, dt * 7))
      o.position.set(p.x, p.y + 0.16 * p.s * v, p.z)
      o.rotation.set(0, i * 1.7, 0)
      o.scale.set(p.s * (1.05 + 0.25 * (1 - v)), 0.5 * p.s * v + 0.001, p.s * (1.05 + 0.25 * (1 - v)))
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, world.piles.length]} castShadow receiveShadow frustumCulled={false}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial roughness={1} flatShading />
    </instancedMesh>
  )
}

/** 민들레: 가는 줄기 위의 하얀 솜 공. 곰이 스치면 솜이 사라지고 홀씨가 날아오른다 */
function Dandelions() {
  const season = useGame((s) => s.season)
  const stems = useRef<THREE.InstancedMesh>(null!)
  const heads = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    world.puffs.forEach((p, i) => {
      o.position.set(p.x, p.y + 0.24 * p.s, p.z); o.rotation.set(0, 0, 0); o.scale.set(1, p.s, 1)
      o.updateMatrix()
      stems.current.setMatrixAt(i, o.matrix)
    })
    stems.current.instanceMatrix.needsUpdate = true
  }, [])
  useFrame(({ clock }) => {
    if (season !== 'spring') return
    const t = clock.elapsedTime
    world.puffs.forEach((p, i) => {
      const s = p.gone > 0 ? 0.001 : p.s * (1 + 0.05 * Math.sin(t * 2 + i))
      o.position.set(p.x + Math.sin(t * 1.3 + i) * 0.02, p.y + 0.5 * p.s, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(s)
      o.updateMatrix()
      heads.current.setMatrixAt(i, o.matrix)
    })
    heads.current.instanceMatrix.needsUpdate = true
  })
  return (
    <group visible={season === 'spring'}>
      <instancedMesh ref={stems} args={[undefined, undefined, world.puffs.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.014, 0.02, 0.5, 5]} />
        <meshStandardMaterial color="#7fae4e" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={heads} args={[undefined, undefined, world.puffs.length]} frustumCulled={false}>
        <icosahedronGeometry args={[0.13, 1]} />
        <meshStandardMaterial color="#ffffff" emissive="#dfe6d4" emissiveIntensity={0.45} roughness={1} transparent opacity={0.92} />
      </instancedMesh>
    </group>
  )
}

/** 눈 위의 발자국: 땅의 기울기에 맞춰 눕힌 타원. 오래된 것부터 새 발자국으로 덮어쓴다 */
function Prints() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const geo = useMemo(() => new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2), [])
  const shown = useRef(-1)
  useFrame(() => {
    const m = ref.current, list = world.prints
    m.visible = list.length > 0
    const sig = world.printN * 1000 + list.length
    if (sig === shown.current) return
    shown.current = sig
    list.forEach((p, i) => {
      const [gx, gz] = gradient(p.x, p.z)
      q.setFromUnitVectors(UP, n.set(-gx, 1, -gz).normalize())
      o.position.set(p.x, p.y + 0.03, p.z)
      o.quaternion.setFromAxisAngle(UP, p.ry).premultiply(q)
      o.scale.set(p.s, 1, p.s * 1.25)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.count = list.length
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[geo, undefined, PRINT_MAX]} frustumCulled={false} renderOrder={1}>
      <meshBasicMaterial color="#7d93ae" transparent opacity={0.85} depthWrite={false} polygonOffset polygonOffsetFactor={-2} />
    </instancedMesh>
  )
}

/** 들쥐 굴: 작은 흙 둔덕과 어두운 구멍. 들쥐가 쫓기면 여기로 숨는다 */
function Burrows() {
  const season = useGame((s) => s.season)
  return (
    <>
      {RATS.map(([x, z], i) => (
        <group key={i} position={[x, height(x, z), z]} rotation-y={i * 1.9}>
          <mesh scale={[0.62, 0.3, 0.62]} receiveShadow>
            <sphereGeometry args={[1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color={season === 'winter' ? '#e3eaef' : '#7a5c3a'} roughness={1} flatShading />
          </mesh>
          <mesh position={[0, 0.1, 0.5]} scale={[0.2, 0.17, 0.12]}>
            <sphereGeometry args={[1, 10, 8]} />
            <meshBasicMaterial color="#1f150d" />
          </mesh>
        </group>
      ))}
    </>
  )
}

/** 흩날리는 낙엽과 날아오르는 홀씨 */
function Bursts() {
  const leaves = useMemo(() => makePool(180, softDot(), THREE.NormalBlending, 26), [])
  const seeds = useMemo(() => makePool(140, softDot(), THREE.NormalBlending, 14), [])
  const seen = useRef({ leaves: world.fx.leaves, seeds: world.fx.seeds })
  useFrame(({ gl, camera, clock }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05), f = world.fx, t = clock.elapsedTime
    if (f.leaves !== seen.current.leaves) {
      seen.current.leaves = f.leaves
      for (let j = 0; j < 46; j++) {
        const a = Math.random() * Math.PI * 2, out = rnd(0.6, 3.4), c = LEAF[(Math.random() * LEAF.length) | 0]
        emit(leaves, f.lx + Math.cos(a) * 0.4, f.ly + rnd(0.1, 0.5), f.lz + Math.sin(a) * 0.4, Math.cos(a) * out, rnd(2.5, 6.5), Math.sin(a) * out, rnd(1.2, 2.4), rnd(0.14, 0.26), c[0], c[1], c[2])
      }
    }
    if (f.seeds !== seen.current.seeds) {
      seen.current.seeds = f.seeds
      for (let j = 0; j < 20; j++) emit(seeds, f.sx + rnd(-0.1, 0.1), f.sy + rnd(-0.05, 0.1), f.sz + rnd(-0.1, 0.1), rnd(-0.5, 1.2), rnd(0.5, 1.6), rnd(-0.7, 0.7), rnd(2.2, 4), rnd(0.05, 0.09))
    }
    // 낙엽: 솟았다가 팔랑거리며 천천히 내려앉는다
    for (let i = 0; i < leaves.n; i++) {
      if (leaves.life[i] <= 0) continue
      const k = i * 3
      leaves.life[i] -= dt
      leaves.vel[k + 1] = Math.max(-1.6, leaves.vel[k + 1] - 9 * dt)
      const slow = 1 - 1.6 * dt
      leaves.vel[k] *= slow; leaves.vel[k + 2] *= slow
      leaves.pos[k] += (leaves.vel[k] + Math.sin(t * 5 + i) * 0.7) * dt; leaves.pos[k + 1] += leaves.vel[k + 1] * dt; leaves.pos[k + 2] += (leaves.vel[k + 2] + Math.cos(t * 4 + i * 2) * 0.7) * dt
      if (leaves.life[i] <= 0 || (leaves.vel[k + 1] < 0 && leaves.pos[k + 1] < height(leaves.pos[k], leaves.pos[k + 2]) + 0.05)) { leaves.life[i] = 0; leaves.pos[k + 1] = -999; leaves.size[i] = 0; continue }
      leaves.size[i] = leaves.base[i]
      leaves.tint[i * 4 + 3] = Math.min(1, (leaves.life[i] / leaves.span[i]) * 4)
    }
    // 홀씨: 바람을 타고 느리게 떠오른다
    for (let i = 0; i < seeds.n; i++) {
      if (seeds.life[i] <= 0) continue
      const k = i * 3
      seeds.life[i] -= dt
      if (seeds.life[i] <= 0) { seeds.pos[k + 1] = -999; seeds.size[i] = 0; continue }
      seeds.vel[k + 1] += (0.5 - seeds.vel[k + 1]) * dt
      seeds.pos[k] += (seeds.vel[k] + 0.7 + Math.sin(t * 1.7 + i) * 0.4) * dt; seeds.pos[k + 1] += seeds.vel[k + 1] * dt; seeds.pos[k + 2] += (seeds.vel[k + 2] + Math.cos(t * 1.3 + i) * 0.4) * dt
      seeds.size[i] = seeds.base[i]
      seeds.tint[i * 4 + 3] = Math.sin(Math.min(1, seeds.life[i] / seeds.span[i]) * Math.PI) * 0.95
    }
    const s = pointScale(gl, camera)
    flush(leaves, s); flush(seeds, s)
  })
  return (
    <>
      <points geometry={leaves.geo} material={leaves.mat} frustumCulled={false} renderOrder={2} />
      <points geometry={seeds.geo} material={seeds.mat} frustumCulled={false} renderOrder={2} />
    </>
  )
}

export function Play() {
  return (
    <>
      <LeafPiles />
      <Dandelions />
      <Prints />
      <Burrows />
      <Bursts />
    </>
  )
}
