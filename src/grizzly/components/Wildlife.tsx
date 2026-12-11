// 숲의 동물들: 내려받은 모델을 손질해서 쓴다 (출처는 README)
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { player, world, type Actor } from '../game/world'
import { bake, fitMatrix, fuse, modelUrl, top, useActor, useFish, useRigged, type Baked } from '../../shared/models'

for (const n of ['pudu', 'muskrat', 'rabbit', 'wolf', 'fox', 'stag', 'doe']) useGLTF.preload(modelUrl(n), false)

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/*
 * 뼈대 없는 네발짐승 모델에 다리 뼈 네 개를 심는다.
 * 발 높이의 꼭짓점으로 앞다리·뒷다리 위치를 찾고, 엉덩이 높이(hip) 아래에서 그 근처에 있는 꼭짓점만 다리로 본다.
 */
interface Legged { geo: THREE.BufferGeometry; mats: THREE.Material[]; front: number; back: number; hip: number; wide: number }
function plantLegs(scene: THREE.Object3D, height: number, hipAt: number, reach: number, head: (p: Baked[]) => THREE.Vector3 = top): Legged {
  const parts = bake(scene)
  const { geo, mats } = fuse(parts, fitMatrix(parts, { height, head }))
  const pos = geo.attributes.position
  const hip = height * hipAt
  let f = 0, fn = 0, b = 0, bn = 0, mid = 0, n = 0, wide = 0
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < height * 0.08) { mid += pos.getZ(i); n++ }
  mid /= Math.max(1, n)
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > height * 0.08) continue
    const z = pos.getZ(i)
    if (z > mid) { f += z; fn++ } else { b += z; bn++ }
    wide += Math.abs(pos.getX(i))
  }
  const front = f / Math.max(1, fn), back = b / Math.max(1, bn)
  wide /= Math.max(1, n)
  const idx = new Uint16Array(pos.count * 4), wts = new Float32Array(pos.count * 4)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const isFront = Math.abs(z - front) < reach, isBack = Math.abs(z - back) < reach * 1.1
    let bone = 0, w = 0
    if (y < hip + height * 0.03 && (isFront || isBack)) {
      bone = (isFront ? 1 : 3) + (x < 0 ? 0 : 1)
      w = 1 - smooth(hip - height * 0.07, hip + height * 0.03, y)
    }
    idx.set([bone, 0, 0, 0], i * 4)
    wts.set([w, 1 - w, 0, 0], i * 4)
  }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4))
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4))
  return { geo, mats, front, back, hip, wide }
}

const legged = new Map<string, Legged>()

/** 다리 뼈를 심은 네발짐승. 걸을 땐 대각선 다리끼리, 달아날 땐 앞다리·뒷다리가 번갈아 뻗는다 (껑충껑충). */
function Walker({ a, name, height, hipAt, reach, pace = 1 }: { a: Actor; name: string; height: number; hipAt: number; reach: number; pace?: number }) {
  const { scene } = useGLTF(modelUrl(name), false)
  const ref = useRef<THREE.Group>(null!)
  const rig = useMemo(() => {
    let d = legged.get(name)
    if (!d) legged.set(name, (d = plantLegs(scene, height, hipAt, reach)))
    const root = new THREE.Bone()
    const legs = [[-1, d.front], [1, d.front], [-1, d.back], [1, d.back]].map(([sx, z]) => {
      const b = new THREE.Bone()
      b.position.set(sx * d!.wide, d!.hip, z)
      root.add(b)
      return b
    })
    const group = new THREE.Group()
    group.add(root)
    group.updateMatrixWorld(true)
    const mesh = new THREE.SkinnedMesh(d.geo, d.mats)
    mesh.castShadow = true
    mesh.frustumCulled = false
    group.add(mesh)
    mesh.bind(new THREE.Skeleton([root, ...legs]), new THREE.Matrix4())
    return { group, root, legs }
  }, [scene, name, height, hipAt, reach])

  useFrame(() => {
    const g = ref.current
    g.visible = a.on
    if (!a.on) return
    const moving = Math.min(1, a.speed / 2), fast = Math.min(1, a.speed / 7)
    const t = a.phase * pace
    g.position.set(a.x, a.y, a.z)
    g.rotation.y = a.facing
    const s = Math.sin(t), amp = (0.4 + 0.35 * fast) * moving
    rig.legs.forEach((leg, i) => {
      const trot = i === 0 || i === 3 ? s : -s
      const bound = Math.sin(t + (i < 2 ? 0 : 2.4))
      leg.rotation.x = amp * (trot * (1 - fast) + bound * fast)
    })
    rig.root.position.y = fast * moving * height * 0.1 * Math.max(0, Math.sin(t + 0.8))
    rig.root.rotation.x = fast * moving * 0.1 * Math.sin(t)
  })

  return (
    <group ref={ref}>
      <primitive object={rig.group} />
    </group>
  )
}

/** 여우: "Low poly fox" by Pandaaaaaaaa (CC BY 4.0) */
export const Fox = ({ a }: { a: Actor }) => <Walker a={a} name="fox" height={0.85} hipAt={0.38} reach={0.11} pace={1.5} />

/*
 * 푸두(작은 사슴)와 사향쥐: "Quirky Series - FREE Animals Pack" by Omabuarts Studio (CC BY 4.0).
 * 다리·귀·꼬리 뼈가 들어 있어서 그대로 흔든다.
 */
function Cutie({ a, name, height, pace = 1, tint }: { a: Actor; name: string; height: number; pace?: number; tint?: string }) {
  const rig = useRigged(name, height, false, tint)
  const ref = useRef<THREE.Group>(null!)
  const seed = useMemo(() => Math.random() * 10, [])
  useFrame(({ clock }) => {
    const g = ref.current
    g.visible = a.on
    if (!a.on) return
    const moving = Math.min(1, a.speed / 2), fast = Math.min(1, a.speed / 7)
    const t = a.phase * pace, now = clock.elapsedTime + seed
    g.position.set(a.x, a.y + fast * moving * height * 0.12 * Math.max(0, Math.sin(t + 0.8)), a.z)
    g.rotation.set(fast * moving * 0.12 * Math.sin(t), a.facing, 0, 'YXZ')
    // 걸을 땐 대각선 다리끼리, 달아날 땐 앞다리·뒷다리가 번갈아 뻗는다
    const s = Math.sin(t), amp = (0.45 + 0.35 * fast) * moving
    const leg = (bone: string, i: number) => rig.pose(bone, amp * ((i === 0 || i === 3 ? s : -s) * (1 - fast) + Math.sin(t + (i < 2 ? 0 : 2.4)) * fast))
    leg('leg.F.L', 0); leg('leg.F.R', 1); leg('leg.B.L', 2); leg('leg.B.R', 3)
    // 귀를 쫑긋거리고 꼬리를 살랑인다. 서 있을 땐 숨을 쉰다.
    const twitch = Math.max(0, Math.sin(now * 1.1)) ** 10
    rig.pose('ear.L', 0, 0, 0.35 * twitch)
    rig.pose('ear.R', 0, 0, -0.35 * Math.max(0, Math.sin(now * 1.1 + 2)) ** 10)
    rig.pose('tail.01', 0, Math.sin(now * 7) * 0.3 * (0.3 + moving))
    rig.pose('body', Math.sin(now * 2) * 0.02 * (1 - moving))
  })
  return (
    <group ref={ref}>
      <primitive object={rig.holder} />
    </group>
  )
}
export const Rat = ({ a }: { a: Actor }) => <Cutie a={a} name="muskrat" height={0.36} pace={2.2} tint="#8a7466" />

/* ── 토끼: "Rabbit" by Abdisabiruk (CC BY 4.0). 앉은 자세 그대로 굳혀서 깡충깡충 뛰게 한다. ── */
let rabbit: { geo: THREE.BufferGeometry; mats: THREE.Material[] } | null = null

export function Rabbit({ a }: { a: Actor }) {
  const { scene } = useGLTF(modelUrl('rabbit'), false)
  const ref = useRef<THREE.Group>(null!)
  const body = useRef<THREE.Mesh>(null!)
  const r = useMemo(() => {
    if (!rabbit) {
      const parts = bake(scene)
      rabbit = fuse(parts, fitMatrix(parts, { height: 0.8, head: top }))
    }
    return rabbit
  }, [scene])

  useFrame(() => {
    const g = ref.current
    g.visible = a.on
    if (!a.on) return
    const moving = Math.min(1, a.speed / 2)
    const hop = Math.sin(a.phase * 1.5)
    g.position.set(a.x, a.y + Math.abs(hop) * 0.3 * moving, a.z)
    g.rotation.y = a.facing
    // 뛰어오를 땐 몸이 들리고, 내려올 땐 앞으로 숙인다
    body.current.rotation.x = -Math.cos(a.phase * 3) * 0.28 * moving
  })

  return (
    <group ref={ref}>
      <mesh ref={body} geometry={r.geo} material={r.mats} castShadow />
    </group>
  )
}

/*
 * 늑대·수사슴·암사슴: Quaternius (CC0). 걷기·질주·먹기·공격 애니메이션이 들어 있다.
 * 속도에 따라 서 있기 → 걷기 → 질주로 바꾸고, 발이 미끄러지지 않게 빠르기를 속도에 맞춘다.
 */
function Beast({ a, name, height, graze = false, attack }: { a: Actor; name: string; height: number; graze?: boolean; attack?: () => boolean }) {
  const rig = useActor(name, height)
  const ref = useRef<THREE.Group>(null!)
  const seed = useMemo(() => Math.random() * 100, [])
  useFrame(({ clock }, dt) => {
    const g = ref.current
    g.visible = a.on
    if (!a.on) return
    g.position.set(a.x, a.y, a.z)
    g.rotation.y = a.facing
    if (attack?.()) rig.play('Attack', 1.3)
    else if (a.speed > 5) rig.play('Gallop', a.speed / 8)
    else if (a.speed > 0.2) rig.play('Walk', 0.5 + a.speed / 2.2)
    // 서 있을 때: 풀 뜯는 동물은 가끔 고개를 숙여 먹는다
    else rig.play(graze && Math.sin(clock.elapsedTime * 0.23 + seed) > 0.2 ? 'Eating' : 'Idle')
    rig.mixer.update(dt)
  })
  return (
    <group ref={ref}>
      <primitive object={rig.holder} />
    </group>
  )
}

/** 사슴 무리: 수사슴, 암사슴, 그리고 새끼 역할의 푸두 */
const HERD = ['stag', 'doe', 'doe', 'pudu', 'stag']
export function Deer({ a, i }: { a: Actor; i: number }) {
  const kind = HERD[i % HERD.length]
  if (kind === 'pudu') return <Cutie a={a} name="pudu" height={0.8} pace={1.6} />
  return <Beast a={a} name={kind} height={kind === 'stag' ? 2.3 : 1.75} graze />
}

/** 늑대: 곰에게 달려들 만큼 가까우면 문다 */
export function Wolf({ a }: { a: Actor & { mode?: string } }) {
  return <Beast a={a} name="wolf" height={1.15} attack={() => a.mode === 'hunt' && Math.hypot(a.x - player.x, a.z - player.z) < 2.4} />
}

/* ── 연어: 물고기 모델을 분홍빛으로 ── */
export function Salmon({ i }: { i: number }) {
  const ref = useRef<THREE.Mesh>(null!)
  const fish = useFish('#f2877f', 0.15)
  useFrame(() => {
    const s = world.salmon[i]
    ref.current.visible = s.on
    if (!s.on) return
    ref.current.position.set(s.x, s.y, s.z)
    ref.current.scale.setScalar(1.15 * (s.size / 65)) // 큰 연어는 눈에 띄게 크다
    // 뛰어오를 땐 머리가 위로, 떨어질 땐 아래로
    ref.current.rotation.set(-Math.cos(Math.PI * s.t) * 1.1, Math.atan2(s.bx - s.ax, s.bz - s.az), 0)
  })
  return <mesh ref={ref} geometry={fish.geo} material={fish.mats} scale={1.15} castShadow />
}
