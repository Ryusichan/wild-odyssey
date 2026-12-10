// 물속에 있다는 느낌을 만드는 것들: 물방울, 떠다니는 부유물, 바닥의 해초와 바위, 수면에서 내려오는 빛줄기
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { height, northShore, southShore } from '../game/terrain'
import { player, world } from '../game/world'
import { softDot } from './Polish'

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/** 헤엄치는 펭귄 뒤로 피어오르는 물방울. 빠를수록 많이 나온다. */
export function Bubbles() {
  const N = 220
  const ref = useRef<THREE.Points>(null!)
  const life = useRef(new Float32Array(N)).current
  const next = useRef(0)
  const carry = useRef(0)
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3).fill(-999)
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useFrame((_, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute
    const emit = (x: number, y: number, z: number) => {
      const i = (next.current = (next.current + 1) % N)
      a.setXYZ(i, x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.4, z + (Math.random() - 0.5) * 0.5)
      life[i] = 1.2 + Math.random() * 1.2
    }
    // 주인공: 속도에 비례해서, 동료: 가끔
    if (player.pose === 'swim' && player.y < 0) {
      carry.current += dt * (4 + player.speed * 3.5)
      const bx = player.x - Math.sin(player.facing) * 0.6, bz = player.z - Math.cos(player.facing) * 0.6
      while (carry.current >= 1) { carry.current--; emit(bx, player.y + 0.4, bz) }
    }
    for (const b of world.buddies) {
      if (b.pose === 'swim' && b.state !== 'dead' && b.speed > 3 && Math.random() < dt * 5) emit(b.x, b.y + 0.3, b.z)
    }
    for (let i = 0; i < N; i++) {
      if (life[i] <= 0) continue
      life[i] -= dt
      const y = a.getY(i) + dt * (1.3 + (i % 4) * 0.35)
      // 수면에 닿으면 터진다
      if (life[i] <= 0 || y > -0.05) { life[i] = 0; a.setY(i, -999); continue }
      a.setXYZ(i, a.getX(i) + Math.sin(life[i] * 9 + i) * dt * 0.4, y, a.getZ(i) + Math.cos(life[i] * 8 + i) * dt * 0.4)
    }
    a.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial color="#e8fbff" size={0.2} map={softDot()} transparent opacity={0.75} depthWrite={false} />
    </points>
  )
}

/** 물속에 떠 있는 작은 부유물. 제자리에 있으므로 헤엄치면 스쳐 지나가 속도감이 난다. */
export function Plankton() {
  const N = 520, BOX = 48, CELL = 8
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3)
    const c = new Float32Array(N * 3), tint = ['#9ff6ff', '#ffffff', '#ffb3e6', '#b9a6ff', '#9dffd6'].map((h) => new THREE.Color(h))
    for (let i = 0; i < N; i++) {
      a.set([(Math.random() - 0.5) * BOX, -0.4 - Math.random() * 10, (Math.random() - 0.5) * BOX], i * 3)
      tint[i % tint.length].toArray(c, i * 3)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3)).setAttribute('color', new THREE.BufferAttribute(c, 3))
  }, [])
  useFrame(({ camera }) => {
    const p = ref.current
    p.visible = camera.position.y < 0.3
    // 격자 단위로만 따라가서, 낱알은 물속에 고정된 것처럼 보인다
    p.position.set(Math.round(camera.position.x / CELL) * CELL, 0, Math.round(camera.position.z / CELL) * CELL)
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial vertexColors size={0.16} map={softDot()} transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** 바다 밑바닥: 물결에 흔들리는 해초와 바위 */
export function SeaFloor() {
  const { kelp, rocks } = useMemo(() => {
    const rnd = rng(404)
    const kelp: { x: number; y: number; z: number; h: number; r: number }[] = []
    const rocks: { x: number; y: number; z: number; s: number; r: number }[] = []
    for (let i = 0; i < 2600 && kelp.length + rocks.length < 520; i++) {
      const x = (rnd() - 0.5) * 230
      const z = southShore(x) + rnd() * (northShore(x) - southShore(x))
      const y = height(x, z), h = 1.5 + rnd() * 4, r = rnd() * 6
      if (y > -3.5) continue
      if (rnd() < 0.72) kelp.push({ x, y, z, h: Math.min(h, -y - 1.2), r })
      else rocks.push({ x, y, z, s: 0.5 + rnd() * 1.6, r })
    }
    return { kelp, rocks }
  }, [])
  const kelpRef = useRef<THREE.InstancedMesh>(null!)
  const rockRef = useRef<THREE.InstancedMesh>(null!)
  const o = useRef(new THREE.Object3D()).current
  useLayoutEffect(() => {
    const c = new THREE.Color()
    rocks.forEach((p, i) => {
      o.position.set(p.x, p.y + p.s * 0.2, p.z)
      o.rotation.set(p.r, p.r * 2, 0)
      o.scale.set(p.s, p.s * 0.6, p.s * 1.2)
      o.updateMatrix()
      rockRef.current.setMatrixAt(i, o.matrix)
    })
    kelp.forEach((_, i) => kelpRef.current.setColorAt(i, c.set(i % 3 ? '#2f8f6a' : '#3fae70')))
    rockRef.current.instanceMatrix.needsUpdate = true
    if (kelpRef.current.instanceColor) kelpRef.current.instanceColor.needsUpdate = true
  }, [kelp, rocks, o])
  useFrame(({ clock, camera }) => {
    // 물 위에서는 거의 보이지 않으니 흔들림 계산을 건너뛴다
    if (camera.position.y > 6 && clock.elapsedTime > 1) return
    const t = clock.elapsedTime
    kelp.forEach((p, i) => {
      o.position.set(p.x, p.y + p.h / 2, p.z)
      o.rotation.set(Math.sin(t * 0.9 + p.r) * 0.16, p.r, Math.cos(t * 0.7 + p.r * 2) * 0.16)
      o.scale.set(1, p.h, 1)
      o.updateMatrix()
      kelpRef.current.setMatrixAt(i, o.matrix)
    })
    kelpRef.current.instanceMatrix.needsUpdate = true
  })
  return (
    <>
      <instancedMesh ref={kelpRef} args={[undefined, undefined, kelp.length]} frustumCulled={false}>
        <coneGeometry args={[0.22, 1, 5]} />
        <meshStandardMaterial roughness={0.8} flatShading emissive="#1f8f6a" emissiveIntensity={0.35} />
      </instancedMesh>
      <instancedMesh ref={rockRef} args={[undefined, undefined, rocks.length]} frustumCulled={false}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#3f6a86" roughness={1} flatShading />
      </instancedMesh>
    </>
  )
}

/** 수면에서 비스듬히 내려오는 빛줄기 (물속에서만 보인다) */
export function SeaShafts() {
  const N = 22, CELL = 12
  const group = useRef<THREE.Group>(null!)
  const offs = useMemo(() => {
    const rnd = rng(8)
    return Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 50, z: (rnd() - 0.5) * 50, w: 0.6 + rnd() * 1.3, p: rnd() * 6 }))
  }, [])
  useFrame(({ camera, clock }) => {
    const g = group.current
    g.visible = camera.position.y < 0.3
    if (!g.visible) return
    g.position.set(Math.round(camera.position.x / CELL) * CELL, 0, Math.round(camera.position.z / CELL) * CELL)
    g.children.forEach((m, i) => {
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.11 + Math.sin(clock.elapsedTime * 0.8 + offs[i].p) * 0.06
    })
  })
  return (
    <group ref={group} visible={false}>
      {offs.map((s, i) => (
        <mesh key={i} position={[s.x, -6, s.z]} rotation={[0.2, 0, -0.3]} scale={[s.w, 1, s.w]}>
          <cylinderGeometry args={[0.4, 1.6, 13, 8, 1, true]} />
          <meshBasicMaterial color="#bff2ff" transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} />
        </mesh>
      ))}
    </group>
  )
}
