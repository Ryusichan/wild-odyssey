import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BADGES } from '../game/level'
import { world } from '../game/world'

/** 부드러운 금빛 (가운데가 밝고 가장자리로 사라진다) */
function glowMap() {
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(255,236,150,1)'); r.addColorStop(0.35, 'rgba(255,205,80,0.5)'); r.addColorStop(1, 'rgba(255,190,50,0)')
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}
const DOTS: [number, number][] = [[0.42, 0.32], [-0.42, 0.32], [0.5, -0.28], [-0.5, -0.28]]

/** 무당벌레 배지 하나: 금테를 두른 동그란 배지 위에 통통한 무당벌레. 살아 있는 벌레가 아니라 모으는 물건으로 보이게 한다 */
function Bug({ m }: { m: Record<string, THREE.Material> }) {
  return (
    <>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={m.gold}><cylinderGeometry args={[1, 1, 0.22, 28]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s} rotation={[0, s > 0 ? 0 : Math.PI, 0]}>
          <mesh position={[0, 0, 0.12]} material={m.cream}><circleGeometry args={[0.84, 28]} /></mesh>
          <mesh position={[0, 0.42, 0.14]} scale={[0.34, 0.28, 0.24]} material={m.ink}><sphereGeometry args={[1, 14, 10]} /></mesh>
          <mesh position={[0, -0.08, 0.1]} scale={[0.6, 0.56, 0.34]} material={m.red}><sphereGeometry args={[1, 20, 12]} /></mesh>
          <mesh position={[0, -0.08, 0.28]} scale={[0.035, 0.54, 0.18]} material={m.ink}><sphereGeometry args={[1, 8, 10]} /></mesh>
          {DOTS.map(([x, y], i) => <mesh key={i} position={[x * 0.62, y * 0.7 - 0.08, 0.36]} scale={[0.11, 0.11, 0.07]} material={m.ink}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
          {[-1, 1].map((e) => <mesh key={e} position={[e * 0.14, 0.5, 0.33]} scale={0.07} material={m.white}><sphereGeometry args={[1, 8, 6]} /></mesh>)}
        </group>
      ))}
    </>
  )
}

/** 지금 하는 모험의 배지 셋: 은은한 금빛 속에서 천천히 돈다. 이미 찾은 자리에는 나오지 않는다 */
export function Badges() {
  const g = useRef<(THREE.Group | null)[]>([]), body = useRef<(THREE.Group | null)[]>([]), glow = useRef<(THREE.Sprite | null)[]>([]), spark = useRef<(THREE.Group | null)[]>([])
  const m = useMemo(() => ({
    gold: new THREE.MeshStandardMaterial({ color: '#ffc233', roughness: 0.35, metalness: 0.25, emissive: '#b87400', emissiveIntensity: 0.45 }),
    cream: new THREE.MeshStandardMaterial({ color: '#fff3cf', roughness: 0.7, emissive: '#8a7440', emissiveIntensity: 0.35 }),
    red: new THREE.MeshStandardMaterial({ color: '#f0382c', roughness: 0.3, emissive: '#a01008', emissiveIntensity: 0.45 }),
    ink: new THREE.MeshStandardMaterial({ color: '#2b2320', roughness: 0.5 }),
    white: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    spark: new THREE.MeshBasicMaterial({ color: '#fff0a6', fog: false }),
  }), [])
  const map = useMemo(glowMap, [])
  useFrame(({ clock }) => {
    const on = world.adv.on, list = on >= 0 && !world.adv.fin ? BADGES[on] : undefined, t = clock.elapsedTime
    for (let i = 0; i < 3; i++) {
      const o = g.current[i]
      if (!o) continue
      o.visible = !!list && !((world.bugs[on] ?? 0) & (1 << i))
      if (!o.visible) continue
      const [x, y, z] = list![i].at(world.t)
      o.position.set(x, y + 0.12 * Math.sin(t * 2 + i * 2), z)
      body.current[i]!.rotation.y = t * 1.1 + i
      glow.current[i]!.material.opacity = 0.5 + 0.18 * Math.sin(t * 3 + i)
      spark.current[i]!.children.forEach((s, k) => { const a = t * 1.3 + k * 2.1, w = Math.max(0, Math.sin(t * 4 + k * 2.3)); s.position.set(Math.cos(a) * 1.15, Math.sin(a * 1.7) * 0.8, Math.sin(a) * 1.15); s.scale.set(0.05 + 0.05 * w, 0.1 + 0.16 * w, 0.05 + 0.05 * w) })
    }
  })
  return (
    <>
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(o) => void (g.current[i] = o)} visible={false}>
          <sprite ref={(o) => void (glow.current[i] = o)} scale={3.6}><spriteMaterial map={map} transparent opacity={0.6} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></sprite>
          <group ref={(o) => void (body.current[i] = o)} scale={0.72}><Bug m={m} /></group>
          <group ref={(o) => void (spark.current[i] = o)}>{[0, 1, 2, 3].map((k) => <mesh key={k} material={m.spark}><octahedronGeometry args={[1, 0]} /></mesh>)}</group>
        </group>
      ))}
    </>
  )
}
