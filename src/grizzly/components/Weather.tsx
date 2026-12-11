// 하늘과 날씨: 밤의 별·오로라·반딧불이, 폭우의 빗줄기, 바람에 실려 오는 냄새 줄기
// world.sky 와 미션을 읽어서 그리기만 한다
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WATER, height } from '../game/terrain'
import { STORY } from '../game/story'
import { WIND, player, world } from '../game/world'
import { useGame } from '../game/store'
import { softDot, sparkle } from '../../shared/fx'

/** 별: 머리 위 반구에 흩뿌린 점. 카메라를 따라다닌다 */
function Stars() {
  const ref = useRef<THREE.Points>(null!)
  const geo = useMemo(() => {
    const N = 520, a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(Math.random() * 0.96 + 0.03)
      a.set([Math.sin(v) * Math.cos(u) * 400, Math.cos(v) * 400, Math.sin(v) * Math.sin(u) * 400], i * 3)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useFrame(({ camera, clock }) => {
    ref.current.position.copy(camera.position)
    ;(ref.current.material as THREE.PointsMaterial).opacity = 0.8 + 0.15 * Math.sin(clock.elapsedTime * 1.7)
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={-8}>
      <pointsMaterial color="#f4f7ff" size={3.2} sizeAttenuation={false} map={sparkle()} transparent depthWrite={false} fog={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** 오로라: 밤하늘에 일렁이는 빛의 띠 세 겹 */
function Aurora() {
  const group = useRef<THREE.Group>(null!)
  const bands = useMemo(() => [0, 1, 2].map((b) => {
    const g = new THREE.PlaneGeometry(520, 90, 60, 2)
    const col = new Float32Array(g.attributes.position.count * 3)
    const top = new THREE.Color(['#3df2a0', '#58e0ff', '#a78bfa'][b])
    for (let i = 0; i < g.attributes.position.count; i++) {
      // 가운데 줄이 밝고 위아래로 사라진다 (더하기 섞기라서 검정 = 투명)
      const k = Math.abs(g.attributes.position.getY(i)) < 1 ? 0.8 : 0
      col.set([top.r * k, top.g * k, top.b * k], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return { g, base: Float32Array.from(g.attributes.position.array) }
  }), [])
  useFrame(({ camera, clock }) => {
    group.current.position.copy(camera.position)
    const t = clock.elapsedTime
    bands.forEach(({ g, base }, b) => {
      const pos = g.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3]
        pos.setZ(i, Math.sin(x * 0.018 + t * 0.35 + b * 2) * 26 + Math.sin(x * 0.05 - t * 0.5 + b) * 8)
        pos.setY(i, base[i * 3 + 1] + Math.sin(x * 0.03 + t * 0.6 + b * 1.3) * 7)
      }
      pos.needsUpdate = true
    })
  })
  return (
    <group ref={group}>
      {bands.map(({ g }, b) => (
        // 세 겹을 하늘의 서로 다른 쪽에 건다: 어느 쪽을 보아도 한 줄기는 보인다
        <group key={b} rotation-y={b * 2.2}>
          <mesh geometry={g} position={[0, 64 + b * 12, -300]} rotation-x={0.25} frustumCulled={false} renderOrder={-7}>
            <meshBasicMaterial vertexColors transparent opacity={0.6 - b * 0.08} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** 반딧불이: 곰 둘레의 숲 바닥 가까이에서 깜빡이며 떠다닌다 */
function Fireflies() {
  const N = 46, BOX = 36
  const ref = useRef<THREE.Points>(null!)
  const seed = useMemo(() => Array.from({ length: N }, () => [Math.random() * BOX, Math.random() * BOX, Math.random() * 6.28, 0.4 + Math.random() * 2]), [])
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    return g
  }, [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, pos = geo.attributes.position as THREE.BufferAttribute, col = geo.attributes.color as THREE.BufferAttribute
    for (let i = 0; i < N; i++) {
      const [bx, bz, ph, h] = seed[i]
      // 곰이 움직여도 제자리에 떠 있는 것처럼: 상자 단위로 되감는다
      const wrap = (v: number, c: number) => c + ((((v - c) % BOX) + BOX * 1.5) % BOX) - BOX / 2
      const x = wrap(bx + Math.sin(t * 0.4 + ph) * 1.5, player.x), z = wrap(bz + Math.cos(t * 0.33 + ph * 2) * 1.5, player.z)
      pos.setXYZ(i, x, Math.max(height(x, z), WATER) + h + Math.sin(t * 0.9 + ph) * 0.4, z)
      const k = Math.max(0, Math.sin(t * 1.6 + ph * 3)) ** 2
      col.setXYZ(i, 0.85 * k, 1 * k, 0.35 * k)
    }
    pos.needsUpdate = true; col.needsUpdate = true
  })
  return (
    <points ref={ref} geometry={geo} frustumCulled={false} renderOrder={3}>
      <pointsMaterial vertexColors size={0.42} map={softDot()} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  )
}

/** 비: 곰 둘레의 상자 안에서 비스듬히 쏟아지는 짧은 줄기 */
function Rain() {
  const ref = useRef<THREE.LineSegments>(null!)
  const geo = useMemo(() => {
    const N = 900, a = new Float32Array(N * 6)
    for (let i = 0; i < N; i++) {
      const x = Math.random(), y = Math.random(), z = Math.random()
      a.set([x, y, z, x + 0.006, y + 0.026, z - 0.0015], i * 6)
    }
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useFrame(({ clock }) => {
    ref.current.position.set(player.x - 25, player.y - 6 - ((clock.elapsedTime * 34) % 24), player.z - 25)
  })
  return (
    <lineSegments ref={ref} geometry={geo} scale={[50, 48, 50]} frustumCulled={false} renderOrder={3}>
      <lineBasicMaterial color="#d6e6f2" transparent opacity={0.5} depthWrite={false} />
    </lineSegments>
  )
}

/** 바람에 실려 오는 꿀 냄새: 벌집에서 바람 방향으로 흘러가는 점들. 냄새를 맡는 동안에만 보이고, 벌집에 가까울수록 진하다 */
function Plume() {
  const group = useRef<THREE.Group>(null!)
  const N = 44
  useFrame(({ clock }) => {
    const on = world.scent && STORY[world.mission]?.id === 'wind'
    group.current.visible = on
    if (!on) return
    const h = world.hives[1], t = clock.elapsedTime
    group.current.children.forEach((obj, k) => {
      const along = ((k * 1.8 + t * 3.2) % (N * 1.8)) + 1
      const side = Math.sin(along * 0.3 + t * 0.7 + k) * (0.4 + along * 0.05)
      const x = h.x + WIND[0] * along - WIND[1] * side, z = h.z + WIND[1] * along + WIND[0] * side
      const m = obj as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      m.position.set(x, Math.max(height(x, z), WATER) + 1 + Math.sin(along * 0.5 + t) * 0.3, z)
      m.material.opacity = Math.max(0.12, 0.95 - along / 85)
      m.scale.setScalar(0.7 + along * 0.012)
    })
  })
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: N }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.2, 8, 6]} />
          <meshBasicMaterial color="#ffb347" transparent opacity={0.9} fog={false} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export function Weather() {
  const sky = useGame((s) => s.sky)
  const season = useGame((s) => s.season)
  return (
    <>
      {sky === 'night' && <><Stars /><Aurora /><Fireflies /></>}
      {/* 겨울의 폭풍은 비가 아니라 눈보라다 (눈은 Scenery 의 Snow 가 그린다) */}
      {sky === 'storm' && season !== 'winter' && <Rain />}
      <Plume />
    </>
  )
}
