import { Play } from './Play'
import { Marks } from './Marks'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { DEN, WATER, gradient, height, riverX } from '../game/terrain'
import { FLOWERS, TREES, ZONES, trailDist } from '../game/level'
import { FarMountains, Motes, Shafts, SkyDome, Undergrowth } from './Woods'
import { player, world } from '../game/world'
import { useGame, type Season, type Sky } from '../game/store'
import { Weather } from './Weather'
import { Places } from './Places'
import { Polish, groundGlitter } from './Polish'
import { seeThrough, softDot } from '../../shared/fx'

/** 지평선의 안개 색 (하늘 돔의 아래쪽, 안개, 먼 산이 이 색으로 녹아든다) */
export const SKY: Record<Season, string> = { spring: '#cfe8d6', autumn: '#f2dcb4', winter: '#dde5ee' }
/** 밤과 폭우에는 계절 색 대신 이 색을 쓴다 */
export const hazeOf = (season: Season, sky: Sky) => (sky === 'night' ? '#16224a' : sky === 'storm' ? '#8a97a1' : SKY[season])

const C = (hex: string) => new THREE.Color(hex)
const GROUND: Record<Season, [THREE.Color, THREE.Color]> = {
  spring: [C('#5aa644'), C('#3d8436')],
  autumn: [C('#b0963f'), C('#8f7334')],
  winter: [C('#f6f9fc'), C('#e3ebf3')],
}
const DIRT = C('#6a5638'), TRAIL = C('#a58d5e'), SAND = C('#cdbb8a'), BED = C('#6f8468'), ROCK = C('#8d8a84'), SNOW = C('#f6f9fc')

/** 지형 메시. 계절이 바뀌면 색만 다시 칠한다. */
function Terrain() {
  const season = useGame((s) => s.season)
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(290, 290, 160, 160)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)))
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3))
    g.computeVertexNormals()
    return g
  }, [])
  useLayoutEffect(() => {
    const pos = geo.attributes.position, col = geo.attributes.color as THREE.BufferAttribute
    const c = new THREE.Color()
    const [g0, g1] = GROUND[season]
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      const [gx, gz] = gradient(x, z)
      const steep = Math.hypot(gx, gz)
      const n = 0.5 + 0.5 * Math.sin(x * 0.9 + z * 1.3) * Math.cos(x * 0.37 - z * 0.53)
      if (y < -0.3) c.copy(BED)
      else if (y < 0.55) c.copy(season === 'winter' ? SNOW : SAND)
      else {
        c.copy(g0).lerp(g1, n)
        // 숲 바닥: 군데군데 흙과 낙엽이 드러나고, 오솔길은 밝은 흙색이다
        const n2 = 0.5 + 0.5 * Math.sin(x * 0.21 + 1.7) * Math.cos(z * 0.17 - 0.6) + 0.25 * Math.sin(x * 0.63 - z * 0.71)
        if (season !== 'winter') {
          if (n2 > 0.6) c.lerp(DIRT, Math.min(0.55, (n2 - 0.6) * 1.6))
          const td = trailDist(x, z)
          if (td < 2.6) c.lerp(TRAIL, (1 - td / 2.6) * 0.85)
        }
      }
      if (steep > 1.0 && y > 0.6) c.lerp(ROCK, Math.min(1, (steep - 1.0) * 2.5))
      if (y > 34) c.lerp(SNOW, Math.min(1, (y - 34) / 6))
      col.setXYZ(i, c.r, c.g, c.b)
    }
    col.needsUpdate = true
  }, [geo, season])
  return (
    <mesh geometry={geo} receiveShadow>
      {/* 풀잎의 이슬과 눈 결정이 보는 각도에 따라 반짝인다 */}
      <meshStandardMaterial vertexColors flatShading roughness={1} onBeforeCompile={groundGlitter} />
    </mesh>
  )
}

function Water() {
  const season = useGame((s) => s.season)
  // 폭포: 북쪽 절벽을 타고 내려오는 물줄기
  const fall = useMemo(() => {
    const x = riverX(-103), w = 6
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([x - w, 0, -100, x + w, 0, -100, x + w, 24, -121, x - w, 24, -121]), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])
    return g
  }, [])
  const tex = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 32; c.height = 64
    const g = c.getContext('2d')!
    g.fillStyle = '#bfe6ff'
    g.fillRect(0, 0, 32, 64)
    for (let i = 0; i < 26; i++) {
      g.fillStyle = i % 2 ? '#ffffff' : '#8fcdf5'
      g.fillRect((i * 13) % 32, (i * 29) % 64, 2, 14 + (i % 5) * 4)
    }
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(3, 2)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
  useFrame((_, dt) => void (tex.offset.y += dt * 0.9))
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} position={[0, WATER, 0]}>
        <planeGeometry args={[290, 290]} />
        <meshStandardMaterial color={season === 'winter' ? '#8fbfe0' : '#3f95d6'} transparent opacity={0.8} roughness={0.25} />
      </mesh>
      <mesh geometry={fall} position={[0, 0.3, 0]}>
        <meshBasicMaterial map={tex} transparent opacity={0.9} side={THREE.DoubleSide} />
      </mesh>
    </>
  )
}

const PINE: Record<Season, [string, string]> = { spring: ['#1f5c3a', '#2f7f4a'], autumn: ['#2f7448', '#3d8a52'], winter: ['#dfe9ee', '#c9dbe0'] }
const LEAF: Record<Season, [string, string]> = { spring: ['#6dbb4d', '#8fd45f'], autumn: ['#e08a2e', '#d9542b'], winter: ['#e8eef2', '#d8e2e8'] }

/** 숲: 나무 900그루를 인스턴스 3묶음으로 그린다. 줄기가 길어 곰은 나무 아래를 걷는다. */
function Forest() {
  const season = useGame((s) => s.season)
  const trunk = useRef<THREE.InstancedMesh>(null!)
  const pine = useRef<THREE.InstancedMesh>(null!)
  const leaf = useRef<THREE.InstancedMesh>(null!)
  const pines = useMemo(() => TREES.filter((t) => t.pine), [])
  const leaves = useMemo(() => TREES.filter((t) => !t.pine), [])

  useLayoutEffect(() => {
    const m = new THREE.Object3D()
    const put = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, s: number, sy = s) => {
      m.position.set(x, y, z)
      m.scale.set(s, sy, s)
      m.updateMatrix()
      mesh.setMatrixAt(i, m.matrix)
    }
    TREES.forEach((t, i) => put(trunk.current, i, t.x, height(t.x, t.z) + 2.6 * t.s, t.z, t.s))
    pines.forEach((t, i) => {
      const y = height(t.x, t.z)
      put(pine.current, i * 3, t.x, y + 5.2 * t.s, t.z, t.s * 1.35, t.s * 1.2)
      put(pine.current, i * 3 + 1, t.x, y + 7.6 * t.s, t.z, t.s * 1.05, t.s * 1.1)
      put(pine.current, i * 3 + 2, t.x, y + 9.7 * t.s, t.z, t.s * 0.7)
    })
    leaves.forEach((t, i) => {
      const y = height(t.x, t.z)
      put(leaf.current, i * 2, t.x, y + 6.4 * t.s, t.z, t.s * 1.5, t.s * 1.25)
      put(leaf.current, i * 2 + 1, t.x + 1.3 * t.s, y + 5.2 * t.s, t.z + 0.8 * t.s, t.s * 0.95)
    })
    for (const mesh of [trunk.current, pine.current, leaf.current]) mesh.instanceMatrix.needsUpdate = true
  }, [pines, leaves])

  useLayoutEffect(() => {
    const c = new THREE.Color()
    const paint = (mesh: THREE.InstancedMesh, list: typeof TREES, pal: [string, string], per: number) => {
      list.forEach((t, i) => {
        c.set(pal[0]).lerp(new THREE.Color(pal[1]), t.tint)
        for (let k = 0; k < per; k++) mesh.setColorAt(i * per + k, c)
      })
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    }
    paint(pine.current, pines, PINE[season], 3)
    paint(leaf.current, leaves, LEAF[season], 2)
  }, [season, pines, leaves])

  return (
    <>
      <instancedMesh ref={trunk} args={[undefined, undefined, TREES.length]} castShadow>
        <cylinderGeometry args={[0.2, 0.38, 5.4, 7]} />
        <meshStandardMaterial ref={seeThrough} color="#5b3f29" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={pine} args={[undefined, undefined, pines.length * 3]} castShadow>
        <coneGeometry args={[1.6, 3.2, 8]} />
        <meshStandardMaterial ref={seeThrough} roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={leaf} args={[undefined, undefined, leaves.length * 2]} castShadow>
        <icosahedronGeometry args={[1.9, 1]} />
        <meshStandardMaterial ref={seeThrough} roughness={1} flatShading />
      </instancedMesh>
    </>
  )
}

function Flowers() {
  const season = useGame((s) => s.season)
  const ref = useRef<THREE.InstancedMesh>(null!)
  useLayoutEffect(() => {
    const m = new THREE.Object3D(), c = new THREE.Color()
    const pal = ['#ff8fab', '#ffd43b', '#ffffff', '#b197fc']
    FLOWERS.forEach(([x, z, k], i) => {
      m.position.set(x, height(x, z) + 0.22, z)
      m.updateMatrix()
      ref.current.setMatrixAt(i, m.matrix)
      ref.current.setColorAt(i, c.set(pal[k]))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [])
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, FLOWERS.length]} visible={season === 'spring'}>
      <sphereGeometry args={[0.16, 6, 5]} />
      <meshStandardMaterial roughness={0.8} />
    </instancedMesh>
  )
}

const BUSH: Record<Season, string> = { spring: '#3f9a4b', autumn: '#a8742e', winter: '#dfe8ec' }

function Bush({ i }: { i: number }) {
  const season = useGame((s) => s.season)
  const berries = useRef<THREE.Group>(null!)
  const b = world.bushes[i]
  useFrame(() => void (berries.current.visible = b.fruit))
  return (
    <group position={[b.x, b.y, b.z]}>
      {[[0, 0.55, 0, 0.8], [0.6, 0.4, 0.2, 0.55], [-0.55, 0.42, -0.15, 0.6]].map(([x, y, z, r], k) => (
        <mesh key={k} position={[x, y, z]} castShadow>
          <icosahedronGeometry args={[r, 1]} />
          <meshStandardMaterial color={BUSH[season]} roughness={1} flatShading />
        </mesh>
      ))}
      <group ref={berries}>
        {[[0.3, 1.0, 0.5], [-0.4, 0.8, 0.45], [0.75, 0.6, 0.45], [0, 0.6, 0.78], [-0.75, 0.55, 0.25], [0.2, 1.25, 0.1]].map(([x, y, z], k) => (
          <mesh key={k} position={[x, y, z]}>
            <sphereGeometry args={[0.13, 8, 6]} />
            <meshStandardMaterial color="#e03131" roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function HiveTree({ i }: { i: number }) {
  const hive = useRef<THREE.Mesh>(null!)
  const crown = useRef<THREE.Mesh>(null!)
  const h = world.hives[i]
  useFrame(({ clock }) => {
    const m = hive.current
    m.visible = h.state !== 'eaten'
    if (h.state === 'up') m.position.set(1.0 + Math.sin(clock.elapsedTime * 30) * 0.12 * h.shake, 2.7, 0.2)
    else m.position.set(1.3, 0.3, 0.9)
    crown.current.rotation.z = Math.sin(clock.elapsedTime * 30) * 0.03 * h.shake
  })
  return (
    <group position={[h.x, h.y, h.z]}>
      <mesh position={[0, 2, 0]} castShadow>
        <cylinderGeometry args={[0.32, 0.45, 4, 8]} />
        <meshStandardMaterial ref={seeThrough} color="#7a5533" roughness={1} />
      </mesh>
      <mesh position={[0.6, 3.1, 0.1]} rotation-z={-1.2}>
        <cylinderGeometry args={[0.1, 0.14, 1.4, 6]} />
        <meshStandardMaterial ref={seeThrough} color="#7a5533" roughness={1} />
      </mesh>
      <mesh ref={crown} position={[0, 5, 0]} castShadow>
        <icosahedronGeometry args={[2.4, 1]} />
        <meshStandardMaterial ref={seeThrough} color="#5fae4a" roughness={1} flatShading />
      </mesh>
      <mesh ref={hive} scale={[0.4, 0.5, 0.4]} castShadow>
        <sphereGeometry args={[1, 10, 8]} />
        <meshStandardMaterial color="#f2b632" roughness={0.7} />
      </mesh>
    </group>
  )
}

/** 동굴(바위 아치)과 숨을 수 있는 덤불 */
function Landmarks() {
  const dy = height(DEN.x, DEN.z)
  const t = ZONES.thicket, ty = height(t.x, t.z)
  const rocks: [number, number, number, number][] = [
    [-1.5, 1.4, -5, 3.2], [-1.5, 1.4, 5, 3.2], [-7.4, 1.8, 0, 3.8], [-2.4, 6.2, -2, 3.2], [-2.4, 6.2, 2, 3.2], [-5.6, 5.4, 0, 3.2],
  ]
  return (
    <>
      <group position={[DEN.x, dy, DEN.z]}>
        {rocks.map(([x, y, z, s], i) => (
          <mesh key={i} position={[x, y, z]} scale={s} rotation={[i, i * 1.3, i * 0.7]} castShadow receiveShadow>
            <dodecahedronGeometry args={[1, 0]} />
            <meshStandardMaterial ref={seeThrough} color="#8d8a84" roughness={1} flatShading />
          </mesh>
        ))}
      </group>
      <group position={[t.x, ty, t.z]}>
        {Array.from({ length: 9 }, (_, i) => {
          const a = (i / 9) * Math.PI * 2
          return (
            <mesh key={i} position={[Math.cos(a) * 2.6, 0.9, Math.sin(a) * 2.6]} scale={1.5 + (i % 3) * 0.3} castShadow>
              <icosahedronGeometry args={[1, 1]} />
              <meshStandardMaterial ref={seeThrough} color="#2f6b3a" roughness={1} flatShading />
            </mesh>
          )
        })}
      </group>
    </>
  )
}

/** 냄새 맡기: 색 기둥과, 곰에게서 그쪽으로 흘러가는 점들 */
function Scents() {
  const pillars = useRef<THREE.Group>(null!)
  const dots = useRef<THREE.Group>(null!)
  const N = 10, PER = 6
  useFrame(({ clock }) => {
    const list = world.scent ? world.scents : []
    pillars.current.children.forEach((obj, i) => {
      const s = list[i]
      obj.visible = !!s
      if (!s) return
      const m = obj as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      m.position.set(s.x, height(s.x, s.z) + 9, s.z)
      m.material.color.set(s.color)
    })
    dots.current.children.forEach((obj, k) => {
      const s = list[Math.floor(k / PER)]
      obj.visible = !!s
      if (!s) return
      const dx = s.x - player.x, dz = s.z - player.z, d = Math.hypot(dx, dz) || 1
      const along = 1.5 + (k % PER) * 1.7 + ((clock.elapsedTime * 3) % 1.7)
      obj.visible = along < d
      const x = player.x + (dx / d) * along, z = player.z + (dz / d) * along
      const m = obj as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>
      m.position.set(x, Math.max(height(x, z), WATER) + 0.8, z)
      m.material.color.set(s.color)
    })
  })
  return (
    <>
      <group ref={pillars}>
        {Array.from({ length: N }, (_, i) => (
          <mesh key={i} visible={false}>
            <cylinderGeometry args={[0.7, 0.7, 18, 10, 1, true]} />
            <meshBasicMaterial transparent opacity={0.45} depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        ))}
      </group>
      <group ref={dots}>
        {Array.from({ length: N * PER }, (_, i) => (
          <mesh key={i} visible={false}>
            <sphereGeometry args={[0.16, 8, 6]} />
            <meshBasicMaterial transparent opacity={0.9} fog={false} />
          </mesh>
        ))}
      </group>
    </>
  )
}

function Snow() {
  const season = useGame((s) => s.season)
  const ref = useRef<THREE.Points>(null!)
  const N = 700
  const geo = useMemo(() => {
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N * 3; i++) a[i] = Math.random()
    return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(a, 3))
  }, [])
  useEffect(() => () => geo.dispose(), [geo])
  useFrame(({ clock }) => {
    if (season !== 'winter') return
    // 곰 주위 상자 안에서 계속 내린다. 눈보라에는 빠르게, 바람에 쓸려 비스듬히 내린다
    const storm = world.sky === 'storm', t = clock.elapsedTime
    ref.current.position.set(player.x - 25 + (storm ? (t * 9) % 12.5 : 0), player.y - 4 - ((t * (storm ? 11 : 3)) % 24), player.z - 25)
  })
  return (
    <points ref={ref} geometry={geo} scale={[50, 48, 50]} visible={season === 'winter'} frustumCulled={false}>
      <pointsMaterial color="#ffffff" size={0.26} map={softDot()} transparent depthWrite={false} />
    </points>
  )
}

export function Scenery() {
  return (
    <>
      <SkyDome />
      <Polish />
      <FarMountains />
      <Terrain />
      <Water />
      <Forest />
      <Undergrowth />
      <Shafts />
      <Motes />
      <Flowers />
      {world.bushes.map((_, i) => <Bush key={i} i={i} />)}
      {world.hives.map((_, i) => <HiveTree key={i} i={i} />)}
      <Landmarks />
      <Marks />
      <Play />
      <Weather />
      <Places />
      <Scents />
      <Snow />
    </>
  )
}
