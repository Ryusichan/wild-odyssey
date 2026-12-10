import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { TreeDef } from '../game/level'
import { world, type Solid, type Spring } from '../game/world'

const THEMES = {
  grass: { top: '#7ed957', top2: '#6ccb47', lip: '#5cbf3c', side: '#f5b942', under: '#e39a2b' },
  sun: { top: '#ffe066', top2: '#ffd23f', lip: '#ffc21a', side: '#ff9f5a', under: '#e97f3c' },
  candy: { top: '#ffb3d6', top2: '#ff93c4', lip: '#ff7ab6', side: '#fff3dc', under: '#f6cfa3' },
  sky: { top: '#a5ecff', top2: '#86ddf7', lip: '#62cdee', side: '#ffffff', under: '#d5ecf8' },
  mover: { top: '#ffffff', top2: '#ff6b6b', lip: '#ff6b6b', side: '#ff6b6b', under: '#ff6b6b' },
}

function checker(a: string, b: string, rx: number, ry: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 2
  const g = c.getContext('2d')!
  g.fillStyle = a
  g.fillRect(0, 0, 2, 2)
  g.fillStyle = b
  g.fillRect(0, 0, 1, 1)
  g.fillRect(1, 1, 1, 1)
  const t = new THREE.CanvasTexture(c)
  t.magFilter = THREE.NearestFilter
  t.minFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(rx, ry)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

function Platform({ s }: { s: Solid }) {
  const ref = useRef<THREE.Group>(null!)
  useFrame(() => {
    if (s.move) ref.current.position.set(s.x, s.y, s.z)
  })
  const w = s.hx * 2, h = s.hy * 2, d = s.hz * 2
  const theme = THEMES[s.move ? 'mover' : s.def?.theme ?? 'grass']
  const tex = useMemo(() => checker(theme.top, theme.top2, w / 2, d / 2), [theme, w, d])
  return (
    <group ref={ref} position={[s.x, s.y, s.z]}>
      {/* 절벽 몸통 */}
      <mesh position={[0, -0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[w - 0.25, h - 0.3, d - 0.25]} />
        <meshStandardMaterial color={theme.side} roughness={0.9} />
      </mesh>
      {/* 윗면 (살짝 튀어나온 잔디 턱) */}
      <mesh position={[0, s.hy - 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, 0.3, d]} />
        <meshStandardMaterial color={theme.lip} roughness={0.9} />
      </mesh>
      <mesh position={[0, s.hy + 0.004, 0]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial map={tex} roughness={0.95} />
      </mesh>
      {/* 떠 있는 섬 아래쪽의 계단식 덩어리 (충돌 없음) */}
      {!s.move && (
        <>
          <mesh position={[0.1, -s.hy - 0.5, -0.1]}>
            <boxGeometry args={[w * 0.72, 1.1, d * 0.72]} />
            <meshStandardMaterial color={theme.under} roughness={1} />
          </mesh>
          <mesh position={[-0.15, -s.hy - 1.4, 0.1]}>
            <boxGeometry args={[w * 0.42, 0.9, d * 0.42]} />
            <meshStandardMaterial color={theme.under} roughness={1} />
          </mesh>
        </>
      )}
    </group>
  )
}

function Tree({ t }: { t: TreeDef }) {
  return (
    <group position={[t.x, t.y, t.z]} scale={t.s}>
      <mesh position={[0, 0.7, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.22, 1.4, 8]} />
        <meshStandardMaterial color="#a86b3c" roughness={1} />
      </mesh>
      <mesh position={[0, 1.8, 0]} castShadow>
        <sphereGeometry args={[0.85, 16, 12]} />
        <meshStandardMaterial color={t.color} roughness={0.9} />
      </mesh>
      <mesh position={[0.45, 1.45, 0.2]} castShadow>
        <sphereGeometry args={[0.5, 12, 10]} />
        <meshStandardMaterial color={t.color} roughness={0.9} />
      </mesh>
      <mesh position={[-0.4, 2.3, -0.1]} castShadow>
        <sphereGeometry args={[0.45, 12, 10]} />
        <meshStandardMaterial color={t.color} roughness={0.9} />
      </mesh>
    </group>
  )
}

function SpringPad({ sp }: { sp: Spring }) {
  const top = useRef<THREE.Group>(null!)
  useFrame(() => {
    top.current.position.y = 0.3 + Math.sin(sp.t * Math.PI) * 0.35
  })
  const d = sp.def
  return (
    <group position={[d.x, d.top, d.z]}>
      <mesh position={[0, 0.1, 0]}>
        <cylinderGeometry args={[0.6, 0.7, 0.2, 20]} />
        <meshStandardMaterial color="#4a63d8" />
      </mesh>
      <group ref={top}>
        <mesh>
          <cylinderGeometry args={[0.65, 0.65, 0.16, 20]} />
          <meshStandardMaterial color="#ff5d73" />
        </mesh>
        <mesh position={[0, 0.09, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.03, 20]} />
          <meshStandardMaterial color="#fff3a6" />
        </mesh>
      </group>
    </group>
  )
}

// 결정적 난수 (배치가 매번 같도록)
function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

function Clouds() {
  const ref = useRef<THREE.Group>(null!)
  // 진행 경로를 가리지 않도록: 양옆 먼 곳에는 높게, 경로 근처에는 발판보다 아래에만 둔다
  const clouds = useMemo(() => {
    const r = rng(7)
    return Array.from({ length: 30 }, (_, i) => {
      const low = i % 3 === 0
      const side = r() < 0.5 ? -1 : 1
      return {
        x: low ? (r() - 0.5) * 90 : 6 + side * (34 + r() * 40),
        y: low ? -13 + r() * 6 : r() * 30,
        z: -r() * 150,
        s: 1.5 + r() * 2.5,
        ph: r() * 6,
      }
    })
  }, [])
  useFrame(({ clock }) => {
    ref.current.children.forEach((c, i) => {
      c.position.x = clouds[i].x + Math.sin(clock.elapsedTime * 0.15 + clouds[i].ph) * 3
    })
  })
  return (
    <group ref={ref}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {[[0, 0, 0, 1], [0.9, -0.1, 0.1, 0.75], [-0.9, -0.15, -0.1, 0.7], [0.3, 0.45, 0, 0.7]].map(([x, y, z, r], j) => (
            <mesh key={j} position={[x, y, z]}>
              <sphereGeometry args={[r, 12, 10]} />
              <meshStandardMaterial color="#ffffff" roughness={1} />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

/** 바다 + 바다 위 흰 바위들 */
function Sea() {
  const rocks = useMemo(() => {
    const r = rng(21)
    return Array.from({ length: 40 }, () => ({
      x: (r() - 0.5) * 110,
      z: 20 - r() * 150,
      s: 0.8 + r() * 1.8,
      rot: r() * Math.PI,
    }))
  }, [])
  return (
    <group position={[0, -16, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[800, 800]} />
        <meshStandardMaterial color="#2f8ff0" roughness={0.6} />
      </mesh>
      {rocks.map((k, i) => (
        <mesh key={i} position={[k.x, k.s * 0.3, k.z]} rotation-y={k.rot} scale={k.s}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshStandardMaterial color="#ffffff" roughness={1} flatShading />
        </mesh>
      ))}
    </group>
  )
}

/** 스테이지마다 달라지는 지형 */
export function Level() {
  return (
    <>
      {world.platforms.map((s, i) => <Platform key={i} s={s} />)}
      {world.def.trees.map((t, i) => <Tree key={i} t={t} />)}
      {world.springs.map((s, i) => <SpringPad key={i} sp={s} />)}
    </>
  )
}

/** 모든 스테이지가 함께 쓰는 배경 */
export function Backdrop() {
  return (
    <>
      <Clouds />
      <Sea />
    </>
  )
}
