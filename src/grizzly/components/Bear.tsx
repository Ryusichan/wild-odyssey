import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Actor } from '../game/world'
import { capsule, ellipsoid, smin, surfaceNets } from '../../shared/blob'

/*
 * 곰은 직접 빚는다. 머리·몸·다리·귀·꼬리를 "녹여 붙인" 한 장의 피부라서 이음매가 없다.
 * 큰 머리, 둥근 귀, 눈가의 짙은 무늬, 짧고 통통한 다리 — 최대한 귀엽게.
 * 색은 꼭짓점마다 칠하고, 다리 넷과 머리에 뼈를 심어 움직인다.
 */
export interface BearAnim { scale: number; swipe?: number; roar?: number; eat?: number; cheer?: number; swim?: boolean; blink?: boolean }

const HIP = 0.5 // 다리가 몸에 붙는 높이
const LEGS = [[-0.2, 0.2], [0.2, 0.2], [-0.21, -0.4], [0.21, -0.4]] // 왼앞, 오른앞, 왼뒤, 오른뒤 (x, z)
const NECK = [0, 0.84, 0.14]
const HEAD = [0, 1.0, 0.4]
const EARS = [[-0.3, 1.3, 0.33], [0.3, 1.3, 0.33]]

/** 곰의 생김새: 안쪽이면 음수 */
function shape(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 0.64, -0.1], [0.37, 0.35, 0.54]) // 몸통
  for (const [lx, lz] of LEGS) d = smin(d, capsule(x, y, z, [lx, 0.5, lz], [lx, 0.13, lz + 0.01], lz > 0 ? 0.125 : 0.135), 0.1)
  d = smin(d, ellipsoid(x, y, z, [0, 0.7, -0.62], [0.1, 0.1, 0.1]), 0.05) // 꼬리
  d = smin(d, ellipsoid(x, y, z, HEAD, [0.41, 0.35, 0.36]), 0.07) // 머리
  d = smin(d, ellipsoid(x, y, z, [0, 0.9, 0.72], [0.16, 0.115, 0.13]), 0.06) // 주둥이
  for (const e of EARS) d = smin(d, ellipsoid(x, y, z, e, [0.125, 0.125, 0.06]), 0.035)
  return Math.max(d, -y) // 발바닥은 평평하게
}

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

let skin: THREE.BufferGeometry | null = null
function makeSkin() {
  if (skin) return skin
  const { pos, index } = surfaceNets(shape, [-0.62, -0.07, -0.86], [0.62, 1.56, 0.98], 0.033)
  const n = pos.length / 3
  const col = new Float32Array(n * 3), idx = new Uint16Array(n * 4), wts = new Float32Array(n * 4)
  const fur = new THREE.Color('#b9783f'), dark = new THREE.Color('#8a5a30'), light = new THREE.Color('#dda472'), pink = new THREE.Color('#eaa58c')
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    // 털: 아래로 갈수록 살짝 짙다
    c.copy(fur).multiplyScalar(0.8 + 0.2 * smooth(0.05, 0.8, y))
    const ax = Math.abs(x)
    // 눈가 무늬, 주둥이, 귀 안쪽, 가슴 무늬
    if (z > 0.55 && ellipsoid(ax, y, z, [0.165, 1.04, 0.72], [0.125, 0.085, 0.22]) < 0) c.copy(dark)
    if (ellipsoid(x, y, z, [0, 0.9, 0.74], [0.17, 0.125, 0.14]) < 0) c.copy(light)
    if (z > 0.335 && ellipsoid(ax, y, z, [0.3, 1.295, 0.38], [0.075, 0.075, 0.07]) < 0) c.copy(pink)
    if (ellipsoid(x, y, z, [0, 0.5, 0.36], [0.13, 0.09, 0.12]) < 0) c.copy(light)
    c.toArray(col, i * 3)

    // 어느 뼈를 따를지: 다리(1~4), 머리(5), 나머지는 몸(0)
    let bone = 0, w = 0
    LEGS.forEach(([lx, lz], k) => {
      const lw = (1 - smooth(HIP - 0.14, HIP + 0.08, y)) * (1 - smooth(0.16, 0.3, Math.hypot(x - lx, z - lz)))
      if (lw > w) { w = lw; bone = k + 1 }
    })
    const hw = smooth(-0.04, 0.1, (z - NECK[2]) * 0.75 + (y - NECK[1]) * 0.66)
    if (hw > w) { w = hw; bone = 5 }
    idx.set([bone, 0, 0, 0], i * 4)
    wts.set([w, 1 - w, 0, 0], i * 4)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(wts, 4))
  g.setIndex(index)
  g.computeVertexNormals()
  return (skin = g)
}

const ball = new THREE.SphereGeometry(1, 16, 12)
const black = new THREE.MeshStandardMaterial({ color: '#1b1512', roughness: 0.35 })

function build(shade: number) {
  const bone = (parent: THREE.Object3D | null, p: number[]) => {
    const b = new THREE.Bone()
    b.position.set(p[0], p[1], p[2])
    parent?.add(b)
    return b
  }
  const root = bone(null, [0, 0, 0])
  const legs = LEGS.map(([x, z]) => bone(root, [x, HIP, z]))
  const head = bone(root, NECK)
  const group = new THREE.Group()
  group.add(root)
  group.updateMatrixWorld(true)
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, color: new THREE.Color(shade, shade, shade) })
  const mesh = new THREE.SkinnedMesh(makeSkin(), mat)
  mesh.castShadow = true
  mesh.frustumCulled = false
  group.add(mesh)
  mesh.bind(new THREE.Skeleton([root, ...legs, head]), new THREE.Matrix4())

  // 눈·코·눈썹 점은 머리 뼈에 붙인다 (위치는 목 기준)
  const dot = (mat: THREE.Material, p: number[], s: number[]) => {
    const m = new THREE.Mesh(ball, mat)
    m.position.set(p[0] - NECK[0], p[1] - NECK[1], p[2] - NECK[2])
    m.scale.set(s[0], s[1], s[2])
    head.add(m)
    return m
  }
  const brow = new THREE.MeshStandardMaterial({ color: new THREE.Color('#dda472').multiplyScalar(shade), roughness: 0.9 })
  const eyes = [-1, 1].map((k) => dot(black, [k * 0.165, 1.045, 0.735], [0.038, 0.046, 0.03]))
  dot(black, [0, 0.925, 0.845], [0.055, 0.042, 0.04])
  for (const k of [-1, 1]) dot(brow, [k * 0.13, 1.19, 0.7], [0.034, 0.02, 0.02])
  return { group, root, legs, head, eyes }
}

/** 곰 한 마리: 네 발로 걷고 뛰며, 포효할 때는 뒷발로 일어선다 */
export function Bear({ a, anim, shade = 1 }: { a: Actor; anim: () => BearAnim; shade?: number }) {
  const rig = useMemo(() => build(shade), [shade])
  const root = useRef<THREE.Group>(null!)
  const step = useRef(0)
  const rear = useRef(0)
  const seed = useMemo(() => Math.random() * 10, [])
  const BACK = LEGS[2][1]

  useFrame(({ clock }, dt) => {
    const g = root.current
    const s = anim()
    const now = clock.elapsedTime + seed
    g.visible = a.on && !(s.blink && Math.floor(clock.elapsedTime * 16) % 2 === 0)
    if (!a.on) return
    const moving = Math.min(1, a.speed / 2)
    const roar = s.roar ?? 0, eat = s.eat ?? 0, swipe = s.swipe ?? 0
    const hit = swipe > 0 ? Math.sin((swipe / 0.35) * Math.PI) : 0
    const bow = Math.sin(Math.min(1, eat * 1.5) * Math.PI)
    // 기쁨: 먹는 동안(고개 숙임)은 기다렸다가 폴짝폴짝 뛴다. 길게 기뻐할 땐 앞발도 든다.
    const joy = eat > 0 ? 0 : Math.min(1, (s.cheer ?? 0) * 3)
    const hop = joy * Math.abs(Math.sin(now * 9))
    const up = Math.max(Math.sin(Math.min(1, roar * 1.6) * Math.PI * 0.5), joy * 0.28) // 포효: 몸을 일으킨다

    g.position.set(a.x, a.y, a.z)
    g.rotation.y = a.facing
    g.scale.setScalar(g.scale.x + (s.scale - g.scale.x) * 0.08)
    // 어릴수록 머리가 크다: 자라면 머리 비율이 줄어든다
    const baby = 1 - Math.min(1, Math.max(0, (g.scale.x - 0.6) / 0.8))
    rig.head.scale.setScalar(0.9 + 0.16 * baby)

    // 걸음의 박자: 느릴 땐 천천히, 빠를 땐 빨리
    const pace = s.swim ? 7 : a.speed < 0.3 ? 0 : 5 + Math.min(a.speed, 10) * 0.8
    step.current += pace * dt
    const t = step.current
    // 달릴수록 걷기 → 뛰기로 넘어간다
    const run = s.swim ? 0 : Math.min(1, Math.max(0, (a.speed - 5) / 2.5))
    const walk = (1 - run) * moving
    const still = 1 - moving

    // 몸: 포효하면 뒷다리 엉덩이를 축으로 일어선다. 걸을 땐 엉덩이를 씰룩, 뛸 땐 앞뒤로 출렁인다.
    rear.current += (up - rear.current) * Math.min(1, dt * 14)
    const lift = -1.0 * rear.current + run * 0.12 * Math.sin(t)
    const cy = Math.cos(lift), sy = Math.sin(lift)
    const bounce = walk * 0.03 * Math.abs(Math.sin(t)) + run * 0.13 * Math.max(0, Math.sin(t + 0.6)) - (s.swim ? 0.42 : 0) + (s.swim ? 0 : hop * 0.34) + still * 0.008 * Math.sin(now * 2.2)
    rig.root.rotation.set(lift, Math.sin(t) * 0.07 * walk - 0.3 * hit, Math.sin(t) * 0.06 * walk)
    // 축(0, HIP, BACK)이 제자리에 있도록 위치를 보정한다
    rig.root.position.set(0, HIP - (HIP * cy - BACK * sy) + bounce, BACK - (HIP * sy + BACK * cy))

    // 머리: 걸음에 맞춰 끄덕이고, 서 있을 땐 두리번거리고, 먹을 땐 숙인다
    rig.head.rotation.set(
      0.6 * bow + 0.6 * rear.current + 0.06 * Math.sin(t * 2) * walk - run * 0.1 * Math.sin(t) + still * 0.03 * Math.sin(now * 1.3),
      -Math.sin(t) * 0.09 * walk + still * 0.25 * Math.sin(now * 0.45) * Math.max(0, Math.sin(now * 0.17)),
      Math.sin(t) * 0.05 * walk + still * 0.06 * Math.sin(now * 0.6),
    )
    // 눈 깜빡임
    const shut = now % 3.4 < 0.12 ? 0.1 : 1
    for (const e of rig.eyes) e.scale.y = 0.046 * shut

    // 다리. 걷기: 왼뒤 → 왼앞 → 오른뒤 → 오른앞 순서로 한 발씩. 뛰기: 앞발 둘, 뒷발 둘이 번갈아.
    const wAmp = s.swim ? 0.8 : 0.5 * walk
    const rAmp = 0.85 * run
    const [fl, fr, bl, br] = rig.legs
    bl.rotation.x = Math.sin(t) * wAmp + Math.sin(t + 2.2) * rAmp - lift
    br.rotation.x = -Math.sin(t) * wAmp + Math.sin(t + 2.5) * rAmp - lift
    fl.rotation.x = Math.sin(t - 1.57) * wAmp + Math.sin(t) * rAmp + 0.6 * rear.current
    // 앞발 휘두르기는 오른 앞발
    fr.rotation.x = hit > 0 ? -1.7 * hit : -Math.sin(t - 1.57) * wAmp + Math.sin(t + 0.3) * rAmp + 0.6 * rear.current
  })

  return (
    <group ref={root}>
      <primitive object={rig.group} />
    </group>
  )
}
