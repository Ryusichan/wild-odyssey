// 숲의 분위기를 만드는 것들: 하늘, 먼 산, 숲 바닥의 풀·덤불·바위·통나무·버섯, 빛줄기, 떠다니는 꽃가루와 낙엽
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LOGS, ROCKS, STUMPS, TREES, spots, type Spot } from '../game/level'
import { height } from '../game/terrain'
import { player } from '../game/world'
import { useGame, type Season } from '../game/store'
import { hazeOf } from './Scenery'

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

/** 머리 위는 파랗고 지평선은 안개 색인 하늘. 카메라를 따라다닌다. */
export function SkyDome() {
  const season = useGame((s) => s.season)
  const sky = useGame((s) => s.sky)
  const ref = useRef<THREE.Mesh>(null!)
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(420, 24, 16)
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3))
    return g
  }, [])
  useLayoutEffect(() => {
    const top = new THREE.Color(sky === 'night' ? '#050a22' : sky === 'storm' ? '#5d6973' : { spring: '#4f9fe0', autumn: '#7fa9d8', winter: '#9fb4c8' }[season])
    const haze = new THREE.Color(hazeOf(season, sky)), c = new THREE.Color()
    const pos = geo.attributes.position, col = geo.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      // 지평선 근처는 안개 색, 위로 갈수록 하늘색
      const t = Math.min(1, Math.max(0, pos.getY(i) / 420 - 0.02) * 2.4)
      c.copy(haze).lerp(top, t ** 0.7)
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
  }, [geo, season, sky])
  useFrame(({ camera }) => void ref.current.position.copy(camera.position))
  return (
    <mesh ref={ref} geometry={geo} renderOrder={-10} frustumCulled={false}>
      <meshBasicMaterial vertexColors side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  )
}

/** 계곡을 겹겹이 둘러싼 먼 산. 안개에 반쯤 잠겨 깊이감을 만든다. */
export function FarMountains() {
  const season = useGame((s) => s.season)
  const sky = useGame((s) => s.sky)
  const list = useMemo(() => {
    const rnd = rng(31)
    return Array.from({ length: 46 }, (_, i) => {
      const ring = i % 2
      const a = (i / 46) * Math.PI * 2 + rnd() * 0.1
      const r = ring ? 255 + rnd() * 30 : 190 + rnd() * 25
      const h = (ring ? 95 : 60) + rnd() * 55
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, h, w: 45 + rnd() * 40, ring, rot: rnd() * 6 }
    })
  }, [])
  const near = sky === 'night' ? '#0e1830' : sky === 'storm' ? '#4c5a5e' : { spring: '#3f6f55', autumn: '#7c6a4a', winter: '#b9c6d2' }[season]
  const far = sky === 'night' ? '#18254a' : sky === 'storm' ? '#6f7d86' : { spring: '#7fa5a8', autumn: '#b9a58c', winter: '#cdd6e0' }[season]
  return (
    <>
      {list.map((m, i) => (
        <mesh key={i} position={[m.x, m.h / 2 - 6, m.z]} rotation={[0, m.rot, 0]} scale={[m.w, m.h, m.w]}>
          <coneGeometry args={[1, 1, 6]} />
          <meshBasicMaterial color={m.ring ? far : near} fog={!m.ring} />
        </mesh>
      ))}
    </>
  )
}

/** 같은 도형을 여러 자리에 한 번에 그린다 */
function Scatter({ list, place, color, children, shadow }: {
  list: Spot[]
  place: (o: THREE.Object3D, p: Spot) => void
  color: (p: Spot) => string
  children: React.ReactNode
  shadow?: boolean
}) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const paint = list.length ? color(list[0]) + color(list[list.length - 1]) : ''
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    list.forEach((p, i) => {
      o.rotation.set(0, 0, 0); o.scale.setScalar(1)
      place(o, p)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.set(color(p)))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, paint])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, list.length]} castShadow={shadow} receiveShadow frustumCulled={false}>
      {children}
    </instancedMesh>
  )
}

const GRASS: Record<Season, [string, string]> = { spring: ['#4a933a', '#68b048'], autumn: ['#b89a3e', '#d0a94a'], winter: ['#e6edf1', '#d5e0e6'] }
const FERN: Record<Season, [string, string]> = { spring: ['#2c6e36', '#3f8a40'], autumn: ['#8a6a2c', '#a5562a'], winter: ['#d9e3e8', '#c9d6dc'] }
const mix = (a: string, b: string, t: number) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()

/** 숲 바닥: 풀포기, 고사리 덤불, 이끼 낀 바위, 쓰러진 통나무, 버섯 */
export function Undergrowth() {
  const season = useGame((s) => s.season)
  const grass = useMemo(() => spots(11, 2600), [])
  const ferns = useMemo(() => spots(23, 420, { trail: 2.4 }), [])
  // 바위·통나무·그루터기는 실제로 부딪히고 올라설 수 있어서, 자리는 game/level.ts 가 정한다
  const rocks = ROCKS, logs = LOGS
  const shrooms = useMemo(() => spots(71, 90, { nearTree: true }), [])
  return (
    <>
      <Scatter list={grass} color={(p) => mix(GRASS[season][0], GRASS[season][1], p.k)}
        place={(o, p) => { const h = 0.45 + p.s * 0.55; o.position.set(p.x, p.y + 0.22 * h, p.z); o.rotation.set((p.k - 0.5) * 0.5, p.r, (p.s - 0.5) * 0.5); o.scale.set(0.9 + p.k * 0.5, h, 0.9 + p.k * 0.5) }}>
        <coneGeometry args={[0.3, 0.6, 4]} />
        <meshStandardMaterial roughness={1} flatShading />
      </Scatter>
      <Scatter list={ferns} shadow color={(p) => mix(FERN[season][0], FERN[season][1], p.k)}
        place={(o, p) => { const s = 0.6 + p.s * 0.8; o.position.set(p.x, p.y + 0.3 * s, p.z); o.rotation.y = p.r; o.scale.set(s * 1.2, s * 0.7, s * 1.2) }}>
        <icosahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={1} flatShading />
      </Scatter>
      <Scatter list={rocks} shadow color={(p) => (season === 'winter' ? mix('#c9d3da', '#e6edf1', p.k) : mix('#77756f', '#6d7a5c', p.k))}
        place={(o, p) => { const s = 0.35 + p.s * 1.1; o.position.set(p.x, p.y + s * 0.25, p.z); o.rotation.set(p.r, p.r * 2, p.k); o.scale.set(s, s * 0.7, s * 1.2) }}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial roughness={1} flatShading />
      </Scatter>
      <Scatter list={logs} shadow color={(p) => mix('#5a4028', '#6f5334', p.k)}
        place={(o, p) => { o.position.set(p.x, p.y + 0.3, p.z); o.rotation.set(Math.PI / 2, 0, p.r); o.scale.set(1, 1.6 + p.s * 2.2, 1) }}>
        <cylinderGeometry args={[0.34, 0.4, 1, 7]} />
        <meshStandardMaterial roughness={1} flatShading />
      </Scatter>
      <Scatter list={STUMPS} shadow color={(p) => mix('#6a4a2c', '#7c5a36', p.k)}
        place={(o, p) => { const h = 0.45 + p.k * 0.4, r = 0.45 + p.s * 0.35; o.position.set(p.x, p.y + h / 2 - 0.05, p.z); o.rotation.y = p.r; o.scale.set(r, h + 0.1, r) }}>
        <cylinderGeometry args={[0.9, 1.12, 1, 9]} />
        <meshStandardMaterial roughness={1} flatShading />
      </Scatter>
      <Scatter list={STUMPS} color={() => (season === 'winter' ? '#eef3f6' : '#d9b98a')}
        place={(o, p) => { const h = 0.45 + p.k * 0.4, r = 0.45 + p.s * 0.35; o.position.set(p.x, p.y + h + 0.005, p.z); o.scale.set(r, 1, r) }}>
        <cylinderGeometry args={[0.8, 0.8, 0.02, 9]} />
        <meshStandardMaterial roughness={1} />
      </Scatter>
      {season !== 'winter' && (
        <>
          <Scatter list={shrooms} color={() => '#efe6d2'}
            place={(o, p) => { o.position.set(p.x, p.y + 0.12, p.z) }}>
            <cylinderGeometry args={[0.05, 0.07, 0.26, 6]} />
            <meshStandardMaterial roughness={0.9} />
          </Scatter>
          <Scatter list={shrooms} color={(p) => (p.k < 0.6 ? '#d9442f' : '#d99a3a')}
            place={(o, p) => { o.position.set(p.x, p.y + 0.27, p.z); o.scale.set(1, 0.6, 1) }}>
            <sphereGeometry args={[0.17, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial roughness={0.7} />
          </Scatter>
        </>
      )}
    </>
  )
}

/** 나무 사이로 비스듬히 떨어지는 빛줄기 */
export function Shafts() {
  const season = useGame((s) => (s.sky === 'day' ? s.season : 'winter')) // 밤과 폭우에는 빛줄기가 없다
  const list = useMemo(() => {
    const rnd = rng(91)
    return Array.from({ length: 60 }, () => {
      const t = TREES[Math.floor(rnd() * TREES.length)]
      const x = t.x + 3 + rnd() * 3, z = t.z + 2 + rnd() * 3
      return { x, z, y: height(x, z), w: 0.8 + rnd() * 1.4 }
    })
  }, [])
  const group = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    group.current.children.forEach((m, i) => {
      // 가까이 있는 것만, 천천히 일렁이게
      const p = list[i]
      const d = Math.hypot(p.x - player.x, p.z - player.z)
      m.visible = d < 70
      ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (0.07 + Math.sin(clock.elapsedTime * 0.5 + i) * 0.03) * Math.min(1, d / 6)
    })
  })
  if (season === 'winter') return <group ref={group} />
  return (
    <group ref={group}>
      {list.map((p, i) => (
        // 해가 있는 쪽(+x, +z)으로 기울인다
        <mesh key={i} position={[p.x + 4, p.y + 9, p.z + 2.6]} rotation={[0.26, 0, -0.42]} scale={[p.w, 1, p.w]}>
          <cylinderGeometry args={[0.5, 1.5, 20, 8, 1, true]} />
          <meshBasicMaterial color={season === 'autumn' ? '#ffd9a0' : '#fff3c4'} transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </group>
  )
}

/** 곰 주위를 떠다니는 것: 봄에는 꽃가루와 날벌레, 가을에는 떨어지는 낙엽 */
export function Motes() {
  const season = useGame((s) => s.season)
  const N = 240, BOX = 44
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) a.set([(Math.random() - 0.5) * BOX, Math.random() * 12, (Math.random() - 0.5) * BOX], i * 3)
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useFrame(({ clock }, dt) => {
    if (season === 'winter') return
    const a = geo.attributes.position as THREE.BufferAttribute
    const fall = season === 'autumn' ? 1.1 : -0.12
    const t = clock.elapsedTime
    for (let i = 0; i < N; i++) {
      let y = a.getY(i) - fall * dt * (0.6 + (i % 5) * 0.2)
      if (y < 0) y += 12
      if (y > 12) y -= 12
      a.setXYZ(i, a.getX(i) + Math.sin(t * 0.6 + i) * dt * 0.5, y, a.getZ(i) + Math.cos(t * 0.5 + i * 1.7) * dt * 0.5)
    }
    a.needsUpdate = true
    // 곰을 따라가되, 낱알은 제자리에 떠 있는 것처럼 보이게 격자 단위로만 옮긴다
    ref.current.position.set(Math.round(player.x / 4) * 4, player.y - 1, Math.round(player.z / 4) * 4)
  })
  return (
    <points ref={ref} geometry={geo} visible={season !== 'winter'} frustumCulled={false}>
      <pointsMaterial color={season === 'autumn' ? '#e8862e' : '#fff6b8'} size={season === 'autumn' ? 0.22 : 0.1} transparent opacity={0.85} depthWrite={false} />
    </points>
  )
}
