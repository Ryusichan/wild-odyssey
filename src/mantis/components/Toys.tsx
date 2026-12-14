import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ANTS, ANT_PATH, BALL, CRICKET, antAt, height } from '../game/level'
import { mantis, player as P, world } from '../game/world'
import { at, dye, merge } from './shape'

const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 })
const AXIS = new THREE.Vector3()

/** 자유 놀이의 물건들: 민들레 홀씨, 이슬 구슬, 개미 행렬, 그리고 언덕의 도마뱀 */
export function Toys() {
  const seed = useRef<THREE.Mesh>(null!), ball = useRef<THREE.Group>(null!), ants = useRef<THREE.InstancedMesh>(null!)
  const liz = useRef<THREE.Group>(null!), tail = useRef<THREE.Group>(null!), head = useRef<THREE.Group>(null!), legs = useRef<(THREE.Mesh | null)[]>([])
  const cricket = useRef<THREE.Mesh>(null!)
  const dummy = useMemo(() => new THREE.Object3D(), [])

  // 홀씨: 가는 자루 끝에 솜털이 우산처럼 퍼져 있다
  const fluff = useMemo(() => {
    const parts = [dye(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 5), '#e9e2cf', at(0, 0.55, 0))]
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, tilt = 0.75 + (i % 3) * 0.22
      parts.push(dye(new THREE.CylinderGeometry(0.006, 0.01, 0.55, 4), '#ffffff', at(Math.sin(a) * Math.sin(tilt) * 0.27, 1.1 + Math.cos(tilt) * 0.27, Math.cos(a) * Math.sin(tilt) * 0.27, tilt, a, 0)))
      parts.push(dye(new THREE.SphereGeometry(0.035, 5, 4), '#ffffff', at(Math.sin(a) * Math.sin(tilt) * 0.54, 1.1 + Math.cos(tilt) * 0.54, Math.cos(a) * Math.sin(tilt) * 0.54)))
    }
    return merge(parts)
  }, [])
  const ant = useMemo(() => merge([
    dye(new THREE.SphereGeometry(0.07, 8, 6), '#3a2418', at(0, 0.08, -0.12, 0, 0, 0, 1, 0.9, 1.4)),
    dye(new THREE.SphereGeometry(0.045, 8, 6), '#4a2e1e', at(0, 0.08, 0)),
    dye(new THREE.SphereGeometry(0.055, 8, 6), '#3a2418', at(0, 0.1, 0.1)),
  ]), [])
  const cricketGeo = useMemo(() => merge([
    dye(new THREE.SphereGeometry(0.2, 12, 8), '#4a3626', at(0, 0.2, 0, 0, 0, 0, 0.8, 0.7, 1.6)),
    dye(new THREE.SphereGeometry(0.13, 10, 8), '#3a2a1e', at(0, 0.26, 0.32)),
    ...[1, -1].map((s) => dye(new THREE.CapsuleGeometry(0.035, 0.4, 3, 6), '#5a4230', at(0.2 * s, 0.3, -0.12, 0.9, 0, 0.25 * s))),
    ...[1, -1].map((s) => dye(new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), '#2c2018', at(0.06 * s, 0.42, 0.5, 1.0, 0, 0.2 * s))),
  ]), [])
  const mound = useMemo(() => merge([
    dye(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#b08a5a', at(0, 0, 0, 0, 0, 0, 0.8, 0.4, 0.8)),
    dye(new THREE.CircleGeometry(0.16, 12), '#3c2a1c', at(0, 0.405, 0, -Math.PI / 2, 0, 0)),
  ]), [])
  // 도마뱀: 몸통, 배, 등무늬
  const body = useMemo(() => merge([
    dye(new THREE.CapsuleGeometry(0.36, 1.5, 6, 14), '#8fa85a', at(0, 0.42, 0, Math.PI / 2, 0, 0, 1.25, 1, 0.8)),
    dye(new THREE.CapsuleGeometry(0.3, 1.4, 4, 12), '#e9e3b8', at(0, 0.32, 0, Math.PI / 2, 0, 0, 1.2, 1, 0.7)),
    ...[-0.6, -0.2, 0.2, 0.6].map((z) => dye(new THREE.SphereGeometry(0.16, 8, 6), '#6f8a44', at(0, 0.7, z, 0, 0, 0, 1.6, 0.3, 1))),
  ]), [])
  const skull = useMemo(() => merge([
    dye(new THREE.SphereGeometry(0.36, 14, 10), '#9ab562', at(0, 0, 0.3, 0, 0, 0, 1.05, 0.72, 1.35)),
    dye(new THREE.SphereGeometry(0.3, 12, 8), '#e9e3b8', at(0, -0.1, 0.3, 0, 0, 0, 1, 0.5, 1.3)),
    ...[1, -1].flatMap((s) => [dye(new THREE.SphereGeometry(0.1, 10, 8), '#f4d24a', at(0.26 * s, 0.14, 0.38)), dye(new THREE.SphereGeometry(0.055, 8, 6), '#1c1a14', at(0.31 * s, 0.15, 0.42))]),
  ]), [])
  const tailGeo = useMemo(() => dye(new THREE.ConeGeometry(0.3, 2.6, 10), '#869f52', at(0, 0, -1.3, -Math.PI / 2, 0, 0, 1.1, 1, 0.75)), [])
  const legGeo = useMemo(() => merge([
    dye(new THREE.CapsuleGeometry(0.09, 0.5, 3, 8), '#829a50', at(0.3, -0.12, 0, 0, 0, 1.1)),
    dye(new THREE.SphereGeometry(0.14, 8, 6), '#829a50', at(0.6, -0.3, 0.05, 0, 0, 0, 1.3, 0.4, 1.5)),
  ]), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime, sc = mantis().scale
    seed.current.visible = P.seedT > 0 && !P.grounded
    seed.current.position.set(P.x, P.y + 0.55 * sc, P.z)
    seed.current.rotation.set(Math.sin(t * 1.7) * 0.12, t * 0.6, Math.cos(t * 1.3) * 0.12)

    const b = world.ball
    ball.current.position.set(b.x, height(b.x, b.z) + BALL.r * 0.94, b.z)
    ball.current.quaternion.setFromAxisAngle(AXIS.set(b.az, 0, -b.ax).normalize(), b.roll)

    for (let i = 0; i < ANTS; i++) {
      const a = antAt(i, world.t)
      dummy.position.set(a.x, height(a.x, a.z) + Math.abs(Math.sin(world.t * 14 + i)) * 0.015, a.z)
      dummy.rotation.set(0, a.facing + Math.sin(world.t * 9 + i) * 0.15, 0)
      dummy.updateMatrix(); ants.current.setMatrixAt(i, dummy.matrix)
    }
    ants.current.instanceMatrix.needsUpdate = true

    // 귀뚜라미: 울 때 몸을 떨고, 들키면 다음 자리로 포물선을 그리며 뛴다
    const c = world.cricket, [cx, cz] = CRICKET[c.spot], [ox, oz] = CRICKET[(c.spot + CRICKET.length - 1) % CRICKET.length], k = 1 - c.hop
    const x = ox + (cx - ox) * k, z = oz + (cz - oz) * k
    cricket.current.position.set(x, height(x, z) + Math.sin(k * Math.PI) * 5, z)
    cricket.current.rotation.set(0, Math.atan2(cx - ox, cz - oz) + (c.hop > 0 ? 0 : 2), Math.sin(t * 60) * 0.08 * c.sing)

    const L = world.liz, run = L.mode === 'dash' ? 1 : L.mode === 'rest' && Math.hypot(L.x - 188, L.z - 14) > 0.3 ? 0.4 : 0
    liz.current.position.set(L.x, height(L.x, L.z) + 0.05, L.z)
    liz.current.rotation.set(0, L.facing + Math.sin(t * 22) * 0.12 * run, 0)
    tail.current.rotation.y = Math.sin(t * (run ? 20 : 1.2)) * (run ? 0.5 : 0.18)
    head.current.rotation.x = L.mode === 'aim' ? -0.45 : -0.1 + Math.sin(t * 0.9) * 0.05
    head.current.rotation.y = L.mode === 'idle' ? Math.sin(t * 0.5) * 0.4 : 0
    legs.current.forEach((o, i) => { if (o) o.rotation.y = (i < 2 ? 0.35 : -0.35) + Math.sin(t * 24 + (i % 3 ? 0 : Math.PI)) * 0.6 * run })
  })

  const first = ANT_PATH[0], last = ANT_PATH[ANT_PATH.length - 1]
  return (
    <>
      <mesh ref={seed} geometry={fluff} material={paint} visible={false} />
      <group ref={ball}>
        <mesh castShadow><sphereGeometry args={[BALL.r, 24, 18]} /><meshStandardMaterial color="#c4ecff" emissive="#58a8d8" emissiveIntensity={0.35} transparent opacity={0.6} roughness={0.04} metalness={0.1} /></mesh>
        <mesh position={[BALL.r * 0.42, BALL.r * 0.45, BALL.r * 0.3]}><sphereGeometry args={[BALL.r * 0.17, 10, 8]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.9} /></mesh>
        <mesh position={[-BALL.r * 0.3, -BALL.r * 0.2, -BALL.r * 0.5]}><sphereGeometry args={[BALL.r * 0.1, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.6} /></mesh>
      </group>
      <instancedMesh ref={ants} args={[ant, paint, ANTS]} frustumCulled={false} />
      {[first, last].map(([x, z], i) => <mesh key={i} geometry={mound} material={paint} position={[x, height(x, z) - 0.03, z]} receiveShadow />)}
      <mesh ref={cricket} geometry={cricketGeo} material={paint} castShadow />
      <group ref={liz} scale={1.25}>
        <mesh geometry={body} material={paint} castShadow />
        <group ref={head} position={[0, 0.5, 1.0]}><mesh geometry={skull} material={paint} castShadow /></group>
        <group ref={tail} position={[0, 0.36, -0.95]}><mesh geometry={tailGeo} material={paint} castShadow /></group>
        {[[1, 0.6], [-1, 0.6], [1, -0.6], [-1, -0.6]].map(([sx, z], i) => (
          <mesh key={i} ref={(o) => void (legs.current[i] = o)} geometry={legGeo} material={paint} position={[0.34 * sx, 0.36, z]} scale={[sx, 1, 1]} castShadow />
        ))}
      </group>
    </>
  )
}
