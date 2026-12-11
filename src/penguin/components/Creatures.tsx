import { useMemo, useRef } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useAnimated, useFish, useRigged } from '../../shared/models'
import { SeaAnimals } from './SeaLife'
import { height } from '../game/terrain'
import { useGame } from '../game/store'
import { STAGES } from '../game/stages'
import { player, world, type Actor, type Buddy, type Rival, type Seal } from '../game/world'

/** 펭귄 모델: "Penguin" by hirairmak (CC BY 4.0), 폴리곤을 줄이고 받침 얼음을 떼어 사용 */
const MODEL = `${import.meta.env.BASE_URL}models/penguin.glb`
const HEIGHT = 1.15
useGLTF.preload(MODEL, false)

const tinted = new Map<THREE.Material, THREE.Material>()

/**
 * 원본 모델이 쓰고 있는 귀마개와 목도리를 벗긴다.
 * 따로 떨어진 덩어리(서로 이어지지 않은 면들) 가운데 빨간 것을 찾아 지우고,
 * 그 자리에 함께 붙어 있던 흰 조각(귀마개 안쪽, 목도리 줄무늬)도 같이 지운다.
 */
const stripped = new WeakSet<THREE.BufferGeometry>()
/** 벗기기 전의 면 목록 (목도리·귀마개를 한 펭귄을 그릴 때 되살린다) */
const original = new WeakMap<THREE.BufferGeometry, THREE.BufferAttribute>()
function undress(mesh: THREE.Mesh) {
  const geo = mesh.geometry
  if (stripped.has(geo)) return
  stripped.add(geo)
  if (geo.index) original.set(geo, geo.index.clone())
  const map = (mesh.material as THREE.MeshStandardMaterial).map
  const img = map?.image as CanvasImageSource & { width: number; height: number } | undefined
  const pos = geo.attributes.position, uv = geo.attributes.uv, index = geo.index
  if (!img || !uv || !index) return
  const cv = document.createElement('canvas')
  cv.width = img.width; cv.height = img.height
  const ctx = cv.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data

  // 같은 자리에 있는 꼭짓점은 하나로 보고, 면으로 이어진 것끼리 묶는다
  const ids = new Map<string, number>()
  const vid = new Int32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`
    if (!ids.has(k)) ids.set(k, ids.size)
    vid[i] = ids.get(k)!
  }
  const parent = Int32Array.from({ length: ids.size }, (_, i) => i)
  const find = (a: number): number => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a }
  for (let t = 0; t < index.count; t += 3) {
    const a = find(vid[index.getX(t)]), b = find(vid[index.getX(t + 1)]), c = find(vid[index.getX(t + 2)])
    parent[b] = a; parent[find(c)] = a
  }
  interface Comp { n: number; red: number; white: number; box: THREE.Box3; sum: THREE.Vector3 }
  const comps = new Map<number, Comp>()
  const v = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const root = find(vid[i])
    let c = comps.get(root)
    if (!c) comps.set(root, (c = { n: 0, red: 0, white: 0, box: new THREE.Box3(), sum: new THREE.Vector3() }))
    const x = Math.min(cv.width - 1, Math.max(0, Math.floor((((uv.getX(i) % 1) + 1) % 1) * cv.width)))
    const y = Math.min(cv.height - 1, Math.max(0, Math.floor((((uv.getY(i) % 1) + 1) % 1) * cv.height)))
    const o = (y * cv.width + x) * 4, r = px[o], g = px[o + 1], b = px[o + 2]
    c.n++
    if (r > 140 && g < 95 && b < 95) c.red++
    if (r > 185 && g > 185 && b > 185) c.white++
    v.fromBufferAttribute(pos, i)
    c.box.expandByPoint(v); c.sum.add(v)
  }
  const gone = new Set<number>()
  for (const [id, c] of comps) if (c.red / c.n > 0.45) gone.add(id)
  const zones = [...gone].map((id) => comps.get(id)!.box.clone().expandByScalar(0.03))
  for (const [id, c] of comps) {
    if (gone.has(id) || c.white / c.n < 0.6) continue
    const center = c.sum.clone().divideScalar(c.n)
    if (zones.some((z) => z.containsPoint(center) && c.box.getSize(v).length() < z.getSize(new THREE.Vector3()).length())) gone.add(id)
  }
  if (!gone.size) return
  const keep: number[] = []
  const box = new THREE.Box3()
  for (let t = 0; t < index.count; t += 3) {
    if (gone.has(find(vid[index.getX(t)]))) continue
    for (let k = 0; k < 3; k++) {
      keep.push(index.getX(t + k))
      box.expandByPoint(v.fromBufferAttribute(pos, index.getX(t + k)))
    }
  }
  geo.setIndex(keep)
  // 남은 면만으로 크기를 다시 잰다 (키를 맞출 때 쓰인다)
  geo.boundingBox = box
}

/** 모델을 한 마리분 복제해서, 발이 원점에 오고 키가 HEIGHT 가 되도록 맞춘다 */
function usePenguin(hero: boolean, dressed = false) {
  const { scene } = useGLTF(MODEL, false)
  return useMemo(() => {
    const m = scene.clone(true)
    const drop: THREE.Object3D[] = []
    m.traverse((o) => {
      if (o.name.startsWith('Cylinder')) drop.push(o) // 받침 얼음
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = true
      undress(mesh)
      if (dressed && original.has(mesh.geometry)) {
        // 목도리와 귀마개를 그대로 둔 모습
        const g = mesh.geometry.clone()
        g.setIndex(original.get(mesh.geometry)!.clone())
        g.computeBoundingBox()
        mesh.geometry = g
      }
      if (!hero && !dressed) {
        // 동료는 살짝 바랜 색으로 (주인공이 눈에 띄게)
        const src = mesh.material as THREE.MeshStandardMaterial
        if (!tinted.has(src)) {
          const c = src.clone()
          c.color.set('#b4c0d4')
          tinted.set(src, c)
        }
        mesh.material = tinted.get(src)!
      }
    })
    drop.forEach((o) => o.removeFromParent())
    const box = new THREE.Box3().setFromObject(m)
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
    const k = HEIGHT / size.y
    m.scale.multiplyScalar(k)
    m.position.set(-c.x * k, -box.min.y * k, -c.z * k)
    const g = new THREE.Group()
    g.add(m)
    return g
  }, [scene, hero, dressed])
}

/** 펭귄 한 마리. 자세(걷기/배 미끄럼/헤엄)는 몸 전체를 앞으로 눕혀서 표현한다. */
function Penguin({ a, hero = false }: { a: Actor & Partial<Buddy>; hero?: boolean }) {
  // 특별한 친구는 목도리를 하고 있다. 주인공은 꾸미기에서 고른 대로
  const look = useGame((s) => s.look)
  const model = usePenguin(hero, hero ? look.includes(0) : !!a.special)
  const crown = hero && look.includes(1)
  const root = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Group>(null!)
  const mark = useRef<THREE.Mesh>(null!)
  const beam = useRef<THREE.Mesh>(null!)
  const pitch = useRef(0)
  const wingL = useRef<THREE.Group>(null!), wingR = useRef<THREE.Group>(null!)
  const waves = useRef<THREE.Group>(null!)
  const scale = hero ? 1 : (a.scale ?? 0.85)
  const MID = HEIGHT / 2

  useFrame((_, dt) => {
    const g = root.current
    g.visible = a.state !== 'dead'
    if (!g.visible) return
    // 기쁨의 표현: 동료를 만나면 깡충, 골인하면 모두가 계속 뛴다 (결과 화면에서도 멈추지 않는다)
    const now = performance.now() / 1000
    const n = a.i ?? -1
    const cheer = hero ? player.cheer : (a.cheer ?? 0)
    const party = world.party > 0 && (hero || a.state === 'follow') && a.pose === 'walk'
    const hop = party ? Math.abs(Math.sin(now * 6.5 + n * 0.9)) * 0.75 : cheer > 0 ? Math.abs(Math.sin(cheer * 9)) * 0.5 * Math.min(1, cheer * 2) : 0
    g.position.set(a.x, a.y + hop, a.z)
    g.rotation.order = 'YXZ'
    // 뛰면서 좌우로 몸을 튼다. 물고기를 잡으면 헤엄치던 방향으로 한 바퀴 돈다
    g.rotation.y = a.facing + (party ? Math.sin(now * 3.2 + n) * 0.7 : cheer > 0 ? Math.sin(cheer * 9) * 0.5 : 0)
    const flip = hero ? player.flip : 0
    // 물속에서는 방향을 틀 때 크게 기울고, 빠를수록 몸을 천천히 좌우로 굴린다
    const glide = a.pose === 'swim' && a.y < -0.3 ? Math.min(1, a.speed / 9) : 0
    g.rotation.z = (a.pose === 'swim' ? -a.bank * (1 + 0.6 * glide) + Math.sin(a.phase * 0.35) * 0.3 * glide : 0) + (1 - flip) * (flip > 0 ? Math.PI * 2 * (hero ? -player.flipDir : 1) : 0)
    // 헤엄칠 때는 나아가는 방향(위아래 포함)으로 몸을 눕힌다
    // 울 때: 고개를 하늘로 젖히고 두 날개를 활짝 벌린다 (0.15초에 젖히고, 우는 동안 버티다가, 끝에 내려온다)
    const cp = hero ? 1 - player.callT : 1
    const cry = cp < 1 ? Math.min(1, cp / 0.15) * Math.min(1, (1 - cp) / 0.25) : 0
    const want = a.pose === 'walk' ? -0.8 * cry : a.pose === 'slide' ? 1.4 : Math.PI / 2 - a.tilt
    pitch.current += (want - pitch.current) * Math.min(1, dt * (a.pose === 'swim' ? 5 : 9))
    const k = Math.max(0, Math.min(1, pitch.current / 1.4))
    const b = body.current
    const moving = a.speed > 0.3
    // 걸을 때는 좌우로 뒤뚱거리고, 헤엄칠 때는 몸을 좌우로 흔들며 물을 찬다
    // 몸이 식으면 오들오들 떤다
    const shiver = STAGES[world.stage].cold && world.warm < 45 && a.pose === 'walk' ? Math.sin(now * 41 + n * 3) * 0.05 : 0
    // 우는 동안 온몸이 잘게 떨린다
    const wail = cry > 0 ? Math.sin(now * 46) * 0.035 * cry : 0
    const wob = shiver + wail + (a.pose === 'walk' ? (hop > 0 ? Math.sin(now * 13 + n) * 0.22 : moving ? Math.sin(a.phase) * 0.2 : 0) : a.pose === 'swim' ? Math.sin(a.phase) * 0.12 : 0)
    // 헤엄칠 때는 몸 전체가 위아래로 물결친다 (돌고래처럼 차고 나간다)
    b.rotation.set(pitch.current + Math.sin(a.phase) * 0.1 * glide, 0, wob * (1 - 0.5 * glide))
    // 누우면 배가 바닥에 닿도록 중심을 낮춘다
    b.position.y = a.pose === 'swim' ? 0.3 + Math.cos(a.phase) * 0.07 * glide : MID - 0.2 * k + (a.pose === 'walk' && moving ? Math.abs(Math.sin(a.phase)) * 0.06 : 0)
    const sq = hero ? 1 - player.squash * 0.2 : 1
    // 헤엄칠 때는 몸이 살짝 길어져 물살을 가르는 느낌을 준다
    const stretch = a.pose === 'swim' ? 1 + Math.min(0.12, a.speed * 0.008) : 1
    // 울 때는 목을 길게 뽑는다
    const neck = 1 + 0.1 * cry * (a.pose === 'walk' ? 1 : 0)
    b.scale.set(1 / Math.sqrt(stretch), sq * stretch * neck, 1 / Math.sqrt(stretch))
    if (hero) {
      const up = a.pose === 'swim' ? 0 : cry
      wingL.current.visible = wingR.current.visible = up > 0.02
      // 옆구리에 붙어 있다가 어깨 위로 번쩍 들고, 든 채로 파닥인다
      const lift = 0.2 + up * 2.0 + Math.sin(now * 30) * 0.16 * up
      wingL.current.rotation.z = -lift; wingR.current.rotation.z = lift
      wingL.current.scale.setScalar(Math.max(0.01, up)); wingR.current.scale.setScalar(Math.max(0.01, up))
      // 부리에서 하늘로 퍼져 나가는 소리 물결 셋
      waves.current.visible = cp < 1
      waves.current.children.forEach((m, i) => {
        const t = cp * 1.5 - i * 0.22
        m.visible = t > 0 && t < 1
        m.position.set(0, 0.25 + t * 1.5, 0.12 + t * 0.35)
        m.scale.setScalar(0.25 + t * 1.3)
        ;((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.9
      })
    }
    // 이탈한 동료는 노란 표시, 울음에 대답한 동료는 빛기둥
    if (mark.current) {
      mark.current.visible = a.state === 'stray'
      mark.current.position.y = 1.9 + Math.sin(world.time * 5) * 0.12
    }
    if (beam.current) {
      beam.current.visible = (a.ping ?? 0) > 0
      ;(beam.current.material as THREE.MeshBasicMaterial).opacity = Math.min(0.55, (a.ping ?? 0) * 0.3)
    }
  })

  return (
    <group ref={root} scale={scale}>
      <group ref={body} position={[0, MID, 0]}>
        <primitive object={model} position={[0, -MID, 0]} />
        {hero && (
          <>
            {/* 울 때만 펼쳐지는 두 날개 */}
            {[[wingL, -1], [wingR, 1]].map(([ref, side]) => (
              <group key={side as number} ref={ref as React.RefObject<THREE.Group>} position={[(side as number) * 0.3, 0.1, 0]} visible={false}>
                <mesh position={[0, -0.26, 0]} scale={[0.055, 0.3, 0.13]}>
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshStandardMaterial color="#14161c" roughness={0.7} />
                </mesh>
              </group>
            ))}
            <group ref={waves} position={[0, MID * 0.75, 0.1]} visible={false}>
              {[0, 1, 2].map((k) => (
                <mesh key={k} rotation={[-Math.PI / 2 + 0.35, 0, 0]}>
                  <torusGeometry args={[0.3, 0.028, 6, 28, Math.PI * 1.1]} />
                  <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
                </mesh>
              ))}
            </group>
          </>
        )}
        {crown && (
          <group position={[0, MID + 0.02, 0.02]}>
            <mesh>
              <cylinderGeometry args={[0.17, 0.14, 0.09, 10, 1, true]} />
              <meshStandardMaterial color="#ffd23f" emissive="#ffb000" emissiveIntensity={0.5} metalness={0.4} roughness={0.3} side={THREE.DoubleSide} />
            </mesh>
            {[0, 1, 2, 3, 4].map((k) => (
              <mesh key={k} position={[Math.sin((k / 5) * Math.PI * 2) * 0.165, 0.08, Math.cos((k / 5) * Math.PI * 2) * 0.165]}>
                <coneGeometry args={[0.04, 0.1, 5]} />
                <meshStandardMaterial color="#ffd23f" emissive="#ffb000" emissiveIntensity={0.5} metalness={0.4} roughness={0.3} />
              </mesh>
            ))}
          </group>
        )}
      </group>
      {!hero && (
        <>
          <mesh ref={mark} position={[0, 1.9, 0]} rotation={[Math.PI, 0, 0]} visible={false}>
            <coneGeometry args={[0.16, 0.36, 4]} />
            <meshBasicMaterial color="#ffd43b" />
          </mesh>
          <mesh ref={beam} position={[0, 20, 0]} visible={false}>
            <cylinderGeometry args={[0.5, 0.9, 40, 10, 1, true]} />
            <meshBasicMaterial color="#8ff0ff" transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide} fog={false} />
          </mesh>
        </>
      )}
    </group>
  )
}

/**
 * 두 물범이 한눈에 갈리게 몸 색을 따로 입힌다 (재질은 마리마다 복제).
 * 사냥꾼(표범물범)은 어두운 먹빛에 붉은 기운, 먹이 경쟁자는 밝은 모래빛.
 */
function paintSeal(holder: THREE.Object3D, color: string, emissive: string) {
  const mats: THREE.MeshStandardMaterial[] = []
  holder.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const mat = (m.material as THREE.MeshStandardMaterial).clone()
    mat.color.set(color)
    if (mat.emissive) mat.emissive.set(emissive)
    m.material = mat
    mats.push(mat)
  })
  return mats
}

/** 사냥꾼 머리 위에 뜨는 둥근 느낌표 표지 */
let badge: THREE.Texture | undefined
function dangerBadge() {
  if (badge) return badge
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#ff4d5e'
  g.beginPath(); g.arc(64, 64, 50, 0, Math.PI * 2); g.fill()
  g.fillStyle = '#ffffff'
  g.beginPath(); g.roundRect(55, 26, 18, 48, 9); g.fill()
  g.beginPath(); g.arc(64, 92, 10, 0, Math.PI * 2); g.fill()
  badge = new THREE.CanvasTexture(c)
  badge.colorSpace = THREE.SRGBColorSpace
  return badge
}

/** 표범물범: "Seal - Animated Low Poly" by WildPoly3D (CC BY-NC 4.0). 수면 바로 아래를 헤엄쳐 다닌다. */
function SealModel({ s }: { s: Seal }) {
  const root = useRef<THREE.Group>(null!)
  const rig = useAnimated('seal', 5.6, 'swim')
  const mats = useMemo(() => paintSeal(rig.holder, '#59606e', '#3a0a10'), [rig])
  const mark = useRef<THREE.Sprite>(null!)
  const heat = useRef(0)
  useFrame((_, dt) => {
    // 쫓기 시작하면 몸이 붉게 달아오르고 느낌표가 뜬다
    const hunting = s.mode === 'chase'
    heat.current += ((hunting ? 1 : 0) - heat.current) * Math.min(1, dt * 6)
    const h = heat.current
    for (const m of mats) m.emissiveIntensity = 0.35 + h * (1.6 + Math.sin(world.time * 9) * 0.5)
    mark.current.visible = h > 0.05
    mark.current.scale.setScalar(h * (1.5 + Math.sin(world.time * 9) * 0.12))
    const g = root.current
    g.position.set(s.x, s.y, s.z)
    g.rotation.y = s.facing + Math.sin(s.phase * 2) * 0.1
    // 쫓을 때는 헤엄이 빨라진다
    rig.mixer.update(dt * (s.mode === 'chase' ? 2.2 : s.mode === 'rest' ? 0.5 : 1))
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
      <sprite ref={mark} position={[0, 2.5, 0]} visible={false} renderOrder={5}>
        <spriteMaterial map={dangerBadge()} transparent depthTest={false} fog={false} />
      </sprite>
    </group>
  )
}

/** 먹이 경쟁자 물범: "Swimming Seal" by Google Data Arts Team (CC BY). 펭귄은 해치지 않고 물고기를 가로챈다. */
function RivalSeal({ r }: { r: Rival }) {
  const root = useRef<THREE.Group>(null!)
  const rig = useAnimated('rival', 1.3, 'swim')
  useMemo(() => paintSeal(rig.holder, '#ffd9a0', '#5a3a12'), [rig])
  useFrame((_, dt) => {
    const g = root.current
    g.position.set(r.x, r.y, r.z)
    g.rotation.set(0, r.facing, Math.sin(r.phase * 0.5) * 0.1, 'YXZ')
    rig.mixer.update(dt * (0.5 + r.speed * 0.25))
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
    </group>
  )
}

/** 사냥하는 범고래: 등지느러미를 물 위로 내놓고 돈다. 쫓기 시작하면 느낌표가 뜬다 */
function OrcaHunter({ s }: { s: Seal }) {
  const root = useRef<THREE.Group>(null!)
  const mark = useRef<THREE.Sprite>(null!)
  const rig = useAnimated('orca', 9, 'swim')
  const heat = useRef(0)
  useFrame((_, dt) => {
    const g = root.current
    g.visible = s.x < 300
    if (!g.visible) return
    heat.current += ((s.mode === 'chase' ? 1 : 0) - heat.current) * Math.min(1, dt * 6)
    g.position.set(s.x, -1.5 + Math.sin(world.time * 0.9) * 0.25, s.z)
    g.rotation.y = s.facing
    mark.current.visible = heat.current > 0.05
    mark.current.scale.setScalar(heat.current * (2.2 + Math.sin(world.time * 9) * 0.15))
    rig.mixer.update(dt * (s.mode === 'chase' ? 1.9 : s.mode === 'rest' ? 0.5 : 1))
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
      <sprite ref={mark} position={[0, 4.6, 0]} visible={false} renderOrder={5}>
        <spriteMaterial map={dangerBadge()} transparent depthTest={false} fog={false} />
      </sprite>
    </group>
  )
}

/** 범고래: "Orca - Animated Low Poly" by WildPoly3D (CC BY-NC 4.0). 유빙이 없는 먼바다를 도는 배경 생물 (게임에는 관여하지 않는다). */
const ORCAS: [number, number, number, number, number][] = [
  // 중심 x, 중심 z, 반지름 x, 반지름 z, 출발 각도
  [-88, 24, 12, 26, 0], [-88, 24, 12, 26, 0.5], [90, 26, 11, 24, 3],
]
function Orca({ path }: { path: (typeof ORCAS)[number] }) {
  const root = useRef<THREE.Group>(null!)
  const rig = useAnimated('orca', 8, 'swim')
  useFrame((_, dt) => {
    const [cx, cz, rx, rz, a0] = path
    const a = a0 + world.time * 0.09
    const g = root.current
    // 천천히 돌면서 가끔 등지느러미가 수면 위로 올라온다
    const rise = Math.sin(world.time * 0.5 + a0 * 3)
    g.position.set(cx + Math.cos(a) * rx, -1.9 + rise * 0.8, cz + Math.sin(a) * rz)
    g.rotation.set(-Math.cos(world.time * 0.5 + a0 * 3) * 0.12, Math.atan2(-Math.sin(a) * rx, Math.cos(a) * rz), 0)
    g.visible = height(g.position.x, g.position.z) < -6 // 이 맵에서 바다가 아닌 자리면 숨긴다
    rig.mixer.update(dt)
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
    </group>
  )
}

/** 오징어: "Quirky Series" by Omabuarts Studio (CC BY 4.0). 깊은 곳을 천천히 떠다니는 배경 생물. */
const SQUIDS: [number, number, number][] = [[-30, 8, -6], [28, 30, -6.5], [-5, 52, -6], [62, 20, -6.5], [-60, 44, -6]]
function Squid({ home, i }: { home: [number, number, number]; i: number }) {
  const root = useRef<THREE.Group>(null!)
  const rig = useRigged('inkfish', 1.1, true)
  useFrame(() => {
    const t = world.time + i * 3.1
    const w = 0.12 * (i % 2 ? 1 : -1), a = t * w
    const g = root.current
    // 몸을 오므렸다 펴면서 쑥쑥 나아간다
    const pulse = Math.sin(t * 2.4)
    g.position.set(home[0] + Math.cos(a) * 5, home[2] + Math.sin(t * 0.4) * 0.8, home[1] + Math.sin(a) * 5)
    g.visible = height(g.position.x, g.position.z) < -7.5
    g.rotation.set(-0.25 + pulse * 0.08, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), 0, 'YXZ')
    g.scale.set(1 - pulse * 0.06, 1 - pulse * 0.06, 1 + pulse * 0.1)
    for (const side of ['L', 'R']) for (let n = 1; n <= 8; n++) rig.pose(`tentacle.${side}.0${n}`, Math.sin(t * 2.4 - n * 0.5) * 0.25, Math.sin(t * 1.7 + n) * 0.12 * (side === 'L' ? 1 : -1))
  })
  return (
    <group ref={root}>
      <primitive object={rig.holder} />
    </group>
  )
}

/** 물고기 떼 (종류마다 한 번에 그린다): 보통(주황), 빠른 물고기(하늘빛, 날씬하다), 황금 물고기(크고 빛난다) */
function Fishes({ kind, color, glow, size }: { kind: number; color: string; glow: number; size: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const o = useRef(new THREE.Object3D()).current
  const fish = useFish(color, glow)
  const wag = useRef(new Float32Array(world.fishes.length)).current
  useFrame((_, dt) => {
    world.fishes.forEach((f, i) => {
      o.position.set(f.x, f.y, f.z)
      // 꼬리를 치듯 좌우로 흔들며 헤엄친다
      // 놀라면 꼬리를 훨씬 빠르고 크게 친다
      wag[i] += dt * (9 + f.scare * 16)
      o.rotation.set(0, f.facing + Math.sin(wag[i] + i) * (0.3 + f.scare * 0.25), Math.sin(wag[i] * 0.5 + i) * 0.12)
      const s = f.on && f.kind === kind ? size : 0.0001
      o.scale.set(s * (1 - f.scare * 0.12) * (kind === 1 ? 0.75 : 1), s, s * (1 + f.scare * 0.2) * (kind === 1 ? 1.25 : 1))
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    })
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[fish.geo, fish.mats, world.fishes.length]} frustumCulled={false} />
}

/** 울음소리가 퍼져 나가는 고리 */
function CallRing() {
  const ref = useRef<THREE.Mesh>(null!)
  useFrame(() => {
    const r = world.ring
    const m = ref.current
    m.visible = r.t < 1
    if (!m.visible) return
    m.position.set(r.x, Math.max(r.y, 0) + 0.4, r.z)
    m.scale.setScalar(1 + r.t * 30)
    ;(m.material as THREE.MeshBasicMaterial).opacity = (1 - r.t) * 0.7
  })
  return (
    <mesh ref={ref} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
      <ringGeometry args={[0.9, 1, 48]} />
      <meshBasicMaterial color="#ffffff" transparent depthWrite={false} side={THREE.DoubleSide} />
    </mesh>
  )
}

export function Creatures() {
  return (
    <>
      <Penguin a={player} hero />
      {world.buddies.map((b) => <Penguin key={b.i} a={b} />)}
      {world.seals.map((s, i) => (s.kind === 'orca' ? <OrcaHunter key={i} s={s} /> : <SealModel key={i} s={s} />))}
      {world.rivals.map((r, i) => <RivalSeal key={i} r={r} />)}
      {ORCAS.map((p, i) => <Orca key={i} path={p} />)}
      {SQUIDS.map((h, i) => <Squid key={i} home={h} i={i} />)}
      <SeaAnimals />
      <Fishes kind={0} color="#ffb347" glow={0.45} size={0.95} />
      <Fishes kind={1} color="#58d6ff" glow={0.6} size={0.9} />
      <Fishes kind={2} color="#ffe04a" glow={1.3} size={1.45} />
      <CallRing />
    </>
  )
}
