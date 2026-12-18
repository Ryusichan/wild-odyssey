import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { height } from '../game/level'
import { player as P } from '../game/world'
import { SnailFace, butterflyBodyGeo, snailGeo, wingGeo } from './critters'

// 놀이터의 작은 이웃들 (꾸밈): 잔디밭을 아주 느리게 기어 다니는 달팽이와, 꽃 위를 팔랑이는 나비.
// 사마귀가 다가가면 달팽이는 눈을 쏙 집어넣는다.

/** 달팽이가 맴도는 자리 [x, z, 반지름] (각 스테이지의 출발점 앞 잔디) */
const SNAILS: [number, number, number][] = [[482, 4.5, 1.2], [483, 23, 1], [591, 21, 1.1], [629, -4, 1.2], [560, 4, 1]]
/** 나비가 도는 자리 [x, z, 반지름, 높이] */
const FLIES: [number, number, number, number][] = [[488, -4, 5, 4], [500, 17, 4, 5], [552, 10, 6, 4.5], [598, -8, 5, 4], [632, 8, 5, 5]]
const WINGS: [string, string][] = [['#ffb3c7', '#ff7fa0'], ['#ffe08a', '#ffb347'], ['#a9d8ff', '#6fb2f0'], ['#c9b6ff', '#9a82f0'], ['#ffc9a0', '#ff9a66']]
/** ?show=butterfly: 첫 나비를 출발점 앞에 붙잡아 둔다 (모습 확인용) */
const SHOW = typeof location !== 'undefined' && /show=butterfly/.test(location.search)
const BODY = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
const WING = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })

function Snails() {
  const geo = useMemo(() => snailGeo(), [])
  const g = useRef<(THREE.Group | null)[]>([]), eyes = useRef<(THREE.Group | null)[]>([])
  const hide = useRef(SNAILS.map(() => 0))
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    SNAILS.forEach(([x, z, r], i) => {
      const s = g.current[i], e = eyes.current[i]
      if (!s || !e) return
      const a = t * 0.05 * (i % 2 ? 1 : -1) + i * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r
      s.position.set(px, height(px, pz), pz)
      const dir = i % 2 ? 1 : -1
      s.rotation.y = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir)
      s.scale.set(0.72, 0.72, 0.72 * (1 + Math.sin(t * 1.3 + i) * 0.05))
      // 사마귀가 가까이 오면 눈을 집어넣는다
      const near = Math.hypot(P.x - px, P.z - pz) < 2.8 ? 1 : 0
      hide.current[i] += (near - hide.current[i]) * Math.min(1, dt * (near ? 6 : 1.2))
      const k = hide.current[i]
      e.position.set(0, -0.6 * k, -0.15 * k)
      e.scale.setScalar(1 - 0.55 * k)
    })
  })
  return (
    <>
      {SNAILS.map((_, i) => (
        <group key={i} ref={(m) => void (g.current[i] = m)}>
          <mesh geometry={geo} material={BODY} castShadow receiveShadow />
          <group ref={(m) => void (eyes.current[i] = m)}><SnailFace /></group>
        </group>
      ))}
    </>
  )
}

function Butterflies() {
  const wings = useMemo(() => WINGS.map(([c, s]) => wingGeo(c, s)), [])
  const body = useMemo(() => butterflyBodyGeo(), [])
  const g = useRef<(THREE.Group | null)[]>([]), L = useRef<(THREE.Mesh | null)[]>([]), R = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    FLIES.forEach(([x, z, r, h], i) => {
      const b = g.current[i], l = L.current[i], rr = R.current[i]
      if (!b || !l || !rr) return
      const w = 0.22 + i * 0.03, a = t * w + i * 1.7
      const px = x + Math.cos(a) * r + Math.sin(a * 2.3) * 0.8, pz = z + Math.sin(a * 1.3) * r
      b.position.set(px, height(px, pz) + h + Math.sin(t * 2.1 + i) * 0.6, pz)
      if (SHOW && i === 0) b.position.set(480, height(480, 1.5) + 1.4, 1.5)
      // 가는 쪽을 본다
      const dx = -Math.sin(a) * r + Math.cos(a * 2.3) * 1.84, dz = Math.cos(a * 1.3) * r * 1.3
      b.rotation.y = Math.atan2(dx, dz)
      const f = 0.25 + Math.abs(Math.sin(t * 9 + i * 1.3)) * 1.05
      rr.rotation.z = f; l.rotation.z = -f
    })
  })
  return (
    <>
      {FLIES.map((_, i) => (
        <group key={i} ref={(m) => void (g.current[i] = m)} scale={0.8}>
          <mesh geometry={body} material={BODY} />
          <mesh ref={(m) => void (R.current[i] = m)} geometry={wings[i]} material={WING} />
          <mesh ref={(m) => void (L.current[i] = m)} geometry={wings[i]} material={WING} scale={[-1, 1, 1]} />
        </group>
      ))}
    </>
  )
}

export function PlayLife() {
  return <><Snails /><Butterflies /></>
}
