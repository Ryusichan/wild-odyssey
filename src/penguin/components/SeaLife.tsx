// 바닷속을 환상적으로 만드는 것들: 빛나는 해파리와 산호, 헤엄칠 때 남는 빛의 꼬리, 쥐가오리·상어·게.
// 모두 배경이며 게임 규칙에는 관여하지 않는다.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { height, northShore, southShore } from '../game/terrain'
import { player, world } from '../game/world'
import { useAnimated, useStaticModel } from '../../shared/models'
import { darkK, VIVID } from './Underwater'

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const GLOW = ['#7ff3ff', '#ff9bd8', '#b79bff', '#8dffc9', '#ffd27a']

/** 해파리: 은은하게 빛나며 오므렸다 폈다 하면서 떠다닌다 */
export function Jellies() {
  const list = useMemo(() => {
    const rnd = rng(77)
    const out: { x: number; y: number; z: number; s: number; p: number; c: number }[] = []
    for (let i = 0; i < 400 && out.length < 70; i++) {
      const x = (rnd() - 0.5) * 220
      const z = southShore(x) + 8 + rnd() * (northShore(x) - southShore(x) - 16)
      const floor = height(x, z)
      if (floor > -5) continue
      out.push({ x, y: -1.8 - rnd() * Math.min(5, -floor - 3), z, s: 0.35 + rnd() * 0.55, p: rnd() * 6.28, c: Math.floor(rnd() * 4) })
    }
    return out
  }, [])
  const dome = useRef<THREE.InstancedMesh>(null!)
  const arms = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])
  useLayoutEffect(() => {
    const c = new THREE.Color()
    list.forEach((j, i) => { c.set(GLOW[j.c]); dome.current.setColorAt(i, c); arms.current.setColorAt(i, c) })
    dome.current.instanceColor!.needsUpdate = true
    arms.current.instanceColor!.needsUpdate = true
  }, [list])
  const painted = useRef(0)
  useFrame(({ camera }) => {
    if (camera.position.y > 3) return
    const t = world.time
    // 어두운 바다에서는 더 짙은 색으로, 더 환하고 크게 빛난다
    const k = darkK(), big = 1 + k * 0.35
    if (painted.current !== k) {
      painted.current = k
      const c = new THREE.Color()
      list.forEach((j, i) => { c.set(k > 0 ? VIVID[(i * 3) % VIVID.length] : GLOW[j.c]); dome.current.setColorAt(i, c); arms.current.setColorAt(i, c) })
      dome.current.instanceColor!.needsUpdate = true
      arms.current.instanceColor!.needsUpdate = true
      ;(dome.current.material as THREE.MeshBasicMaterial).opacity = 0.6 + k * 0.35
      ;(arms.current.material as THREE.MeshBasicMaterial).opacity = 0.22 + k * 0.3
    }
    list.forEach((j0, i) => {
      const j = { ...j0, s: j0.s * big }
      const pulse = Math.sin(t * 1.6 + j.p)
      const y = j.y + Math.sin(t * 0.3 + j.p) * 0.9 + Math.max(0, pulse) * 0.12
      o.position.set(j.x + Math.sin(t * 0.13 + j.p) * 1.5, y, j.z + Math.cos(t * 0.11 + j.p) * 1.5)
      o.rotation.set(Math.sin(t * 0.4 + j.p) * 0.15, j.p, Math.cos(t * 0.35 + j.p) * 0.15)
      o.scale.set(j.s * (1 - pulse * 0.16), j.s * (0.8 + pulse * 0.16), j.s * (1 - pulse * 0.16))
      o.updateMatrix()
      dome.current.setMatrixAt(i, o.matrix)
      o.scale.set(j.s * (0.8 - pulse * 0.2), j.s * (1.5 + pulse * 0.25), j.s * (0.8 - pulse * 0.2))
      o.updateMatrix()
      arms.current.setMatrixAt(i, o.matrix)
    })
    dome.current.instanceMatrix.needsUpdate = true
    arms.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={dome} args={[undefined, undefined, list.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshBasicMaterial transparent opacity={0.6} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </instancedMesh>
      <instancedMesh ref={arms} args={[undefined, undefined, list.length]} frustumCulled={false}>
        <coneGeometry args={[0.55, 1.2, 7, 1, true]} onUpdate={(g) => g.rotateX(Math.PI).translate(0, -0.6, 0)} />
        <meshBasicMaterial transparent opacity={0.22} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </instancedMesh>
    </>
  )
}

/** 바닥에서 빛나는 산호 덤불 */
export function Corals() {
  const list = useMemo(() => {
    const rnd = rng(1234)
    const out: { x: number; y: number; z: number; s: number; r: number; c: number }[] = []
    for (let i = 0; i < 1600 && out.length < 260; i++) {
      // 몇 군데에 모여서 자란다
      const gx = (Math.floor(rnd() * 12) - 6) * 18 + (rnd() - 0.5) * 12
      const z = southShore(gx) + rnd() * (northShore(gx) - southShore(gx))
      const y = height(gx, z)
      if (y > -4) continue
      out.push({ x: gx, y, z, s: 0.3 + rnd() * 0.9, r: rnd() * 6.28, c: Math.floor(rnd() * GLOW.length) })
    }
    return out
  }, [])
  const ref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    list.forEach((p, i) => {
      o.position.set(p.x, p.y + p.s * 0.5, p.z)
      o.rotation.set(Math.sin(p.r) * 0.3, p.r, Math.cos(p.r) * 0.3)
      o.scale.set(p.s * 0.55, p.s * 1.3, p.s * 0.55)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.set(GLOW[p.c]).multiplyScalar(0.75))
    })
    ref.current.instanceMatrix.needsUpdate = true
    ref.current.instanceColor!.needsUpdate = true
  }, [list])
  const painted = useRef(0)
  useFrame(() => {
    const k = darkK()
    if (painted.current === k) return
    painted.current = k
    const c = new THREE.Color()
    list.forEach((p, i) => ref.current.setColorAt(i, k > 0 ? c.set(VIVID[(i * 5 + p.c) % VIVID.length]) : c.set(GLOW[p.c]).multiplyScalar(0.75)))
    ref.current.instanceColor!.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, list.length]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial />
    </instancedMesh>
  )
}

/** 빛의 꼬리: 빠르게 헤엄치면 펭귄들이 지나간 자리에 반짝이는 빛이 남는다 */
export function Wake() {
  const N = 700
  const life = useRef(new Float32Array(N)).current
  const next = useRef(0)
  const carry = useRef(0)
  const seen = useRef(world.burst.n)
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).fill(-999), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    return g
  }, [])
  const tint = useMemo(() => GLOW.map((c) => new THREE.Color(c)), [])
  useFrame((_, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute, c = geo.attributes.color as THREE.BufferAttribute
    const emit = (x: number, y: number, z: number, spread: number) => {
      const i = (next.current = (next.current + 1) % N)
      a.setXYZ(i, x + (Math.random() - 0.5) * spread, y + (Math.random() - 0.5) * spread, z + (Math.random() - 0.5) * spread)
      life[i] = 1
    }
    // 동료를 만나거나 물고기를 잡으면 그 자리에서 반짝이가 터진다
    if (seen.current !== world.burst.n) {
      seen.current = world.burst.n
      for (let k = 0; k < 46; k++) emit(world.burst.x, world.burst.y, world.burst.z, 2.4)
    }
    // 골인하면 무리 위로 계속 터진다
    if (world.party > 0 && Math.random() < dt * 40) emit(player.x, player.y + 1.5, player.z, 7)
    if (player.pose === 'swim' && player.y < -0.4 && player.speed > 5) {
      carry.current += dt * player.speed * 4
      const bx = player.x - Math.sin(player.facing) * 0.7, bz = player.z - Math.cos(player.facing) * 0.7
      while (carry.current >= 1) { carry.current--; emit(bx, player.y + 0.4, bz, 0.7) }
    }
    for (const b of world.buddies) {
      if (b.pose === 'swim' && b.state !== 'dead' && b.y < -0.4 && b.speed > 5 && Math.random() < dt * 14) emit(b.x, b.y + 0.3, b.z, 0.5)
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue
      life[i] -= dt * 0.55
      if (life[i] <= 0) { a.setY(i, -999); continue }
      // 서서히 가라앉으며 사그라든다 (더하기 섞기라 어두워지면 사라져 보인다)
      a.setY(i, a.getY(i) - dt * 0.15)
      const k = life[i] * life[i] * (0.7 + 0.3 * Math.sin(life[i] * 40 + i))
      const t = tint[i % 3]
      c.setXYZ(i, t.r * k, t.g * k, t.b * k)
    }
    a.needsUpdate = true
    c.needsUpdate = true
  })
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial vertexColors size={0.2} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
    </points>
  )
}

/** 쥐가오리: "Manta ray" by Quaternius (CC0). 날갯짓하며 천천히 바다를 가로지른다. */
const MANTAS: [number, number, number, number][] = [[0, 24, 34, 0], [-20, 30, 22, 2.6], [30, 34, 26, 4.4]]
/** 점검용: 주소에 ?zoo 를 붙이면 바다 생물을 (0,·,40) 앞에 +x 를 보게 세워 둔다 */
const ZOO = typeof location !== 'undefined' && new URLSearchParams(location.search).has('zoo')

function Manta({ path }: { path: (typeof MANTAS)[number] }) {
  const root = useRef<THREE.Group>(null!)
  const rig = useAnimated('manta', 5.5, 'Swim')
  useFrame((_, dt) => {
    const [cx, cz, r, a0] = path
    const a = a0 + world.time * 0.07
    const g = root.current
    g.position.set(cx + Math.cos(a) * r * 1.5, -3.6 + Math.sin(world.time * 0.25 + a0) * 1.2, cz + Math.sin(a) * r * 0.8)
    g.rotation.set(-Math.cos(world.time * 0.25 + a0) * 0.1, Math.atan2(-Math.sin(a) * 1.5, Math.cos(a) * 0.8), 0.18, 'YXZ')
    if (ZOO) { g.position.set(-5 + a0, -3, 40); g.rotation.set(0, Math.PI / 2, 0) }
    g.visible = height(g.position.x, g.position.z) < -5
    rig.mixer.update(dt * 0.8)
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
    </group>
  )
}

/** 상어("Shark" by Poly by Google, CC BY)와 게("Crab" by jeremy, CC BY) */
const SHARKS: [number, number, number][] = [[-72, 44, 0], [78, 48, 3]]
function Sharks() {
  const m = useStaticModel('shark', { length: 4.5, middle: true, flip: true })
  const ref = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(() => {
    SHARKS.forEach(([cx, cz, a0], i) => {
      const a = a0 + world.time * 0.1
      o.position.set(cx + Math.cos(a) * 16, -6 + Math.sin(world.time * 0.2 + a0) * 0.8, cz + Math.sin(a) * 12)
      // 꼬리를 치듯 몸을 좌우로 흔든다
      o.rotation.set(0, Math.atan2(-Math.sin(a) * 16, Math.cos(a) * 12) + Math.sin(world.time * 2.2 + i) * 0.12, 0)
      if (ZOO) { o.position.set(-5, -3.6, 34 + i * 30); o.rotation.set(0, Math.PI / 2, 0) }
      o.scale.setScalar(height(o.position.x, o.position.z) < -7 ? 1 : 0)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[m.geo, m.mats, SHARKS.length]} frustumCulled={false} />
}

function Crabs() {
  const m = useStaticModel('crab', { height: 0.3 })
  const homes = useMemo(() => {
    const rnd = rng(91)
    const out: [number, number, number][] = []
    for (let i = 0; i < 200 && out.length < 14; i++) {
      const x = (rnd() - 0.5) * 120
      const z = southShore(x) + 6 + rnd() * 40
      if (height(x, z) < -4) out.push([x, z, rnd() * 6.28])
    }
    return out
  }, [])
  const ref = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ camera }) => {
    if (camera.position.y > 3) return
    homes.forEach(([hx, hz, p], i) => {
      // 옆걸음으로 왔다 갔다 한다
      const s = Math.sin(world.time * 0.5 + p) * 2.5
      const x = hx + Math.cos(p) * s, z = hz + Math.sin(p) * s
      o.position.set(x, height(x, z) + Math.abs(Math.sin(world.time * 9 + i)) * 0.03, z)
      o.rotation.set(0, -p, 0)
      if (ZOO && i < 3) { o.position.set(-2 + i * 1.2, -4.6, 33); o.rotation.set(0, i * 1.5, 0) }
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[m.geo, m.mats, homes.length]} frustumCulled={false} />
}

/** 모델을 쓰는 바다 생물들 (Suspense 안에 둔다) */
export function SeaAnimals() {
  return (
    <>
      {MANTAS.map((p, i) => <Manta key={i} path={p} />)}
      <Sharks />
      <Crabs />
    </>
  )
}
