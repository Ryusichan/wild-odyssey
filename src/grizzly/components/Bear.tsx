import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Actor } from '../game/world'
import { capsule, ellipsoid, smin, surfaceNets } from '../../shared/blob'

/*
 * 곰은 직접 빚는다. 머리·몸·다리·귀·꼬리를 "녹여 붙인" 한 장의 피부라서 이음매가 없다.
 * 큰 머리, 둥근 귀, 반짝이는 까만 눈, 짧고 통통한 다리 — 최대한 귀엽게.
 * 색은 꼭짓점마다 칠하고, 다리 넷과 머리에 뼈를 심어 움직인다.
 */
export interface BearAnim { scale: number; swipe?: number; roar?: number; eat?: number; cheer?: number; swim?: boolean; blink?: boolean; /** 구르는 각도 (구르지 않으면 없음) */ roll?: number | null; /** 등 긁는 남은 시간 */ scratch?: number; /** 누워 자는 중 (눈썰매를 탈 때도 이 자세) */ nap?: boolean; /** 몸에 묻은 진흙 0~1 */ mud?: number; /** 진흙 목욕: 등을 땅에 대고 비비는 중 */ wallow?: boolean; /** 어지러움 0~1 (비틀거린다) */ dizzy?: number; /** 철퍼덕 엎어져 있다 */ flop?: boolean; /** 점검용: 자세로 곧바로 넘어간다 */ snap?: boolean }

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
  const fur = new THREE.Color('#b9783f'), light = new THREE.Color('#dda472'), pink = new THREE.Color('#eaa58c')
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
    // 털: 아래로 갈수록 살짝 짙다
    c.copy(fur).multiplyScalar(0.8 + 0.2 * smooth(0.05, 0.8, y))
    const ax = Math.abs(x)
    // 주둥이, 귀 안쪽, 가슴 무늬 (눈가에는 무늬를 넣지 않는다: 짙게 칠하면 판다처럼 보인다)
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
// 눈은 빛이 맺히지 않는 검정: 흰 점이 생기면 무서워 보인다
const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1512' })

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
  const eyes = [-1, 1].map((k) => dot(eyeMat, [k * 0.165, 1.045, 0.735], [0.042, 0.05, 0.032]))
  dot(black, [0, 0.925, 0.845], [0.055, 0.042, 0.04])
  for (const k of [-1, 1]) dot(brow, [k * 0.13, 1.19, 0.7], [0.034, 0.02, 0.02])
  return { group, root, legs, head, eyes, mat }
}

// 어지러울 때 머리 위를 도는 별
const starGeo = new THREE.OctahedronGeometry(1, 0)
const starMat = new THREE.MeshBasicMaterial({ color: '#ffd84a' })
const tmp = new THREE.Vector3()

/** 곰 한 마리: 네 발로 걷고 뛰며, 포효하거나 기쁠 때는 뒷발로 일어선다 */
export function Bear({ a, anim, shade = 1 }: { a: Actor; anim: () => BearAnim; shade?: number }) {
  const rig = useMemo(() => build(shade), [shade])
  const root = useRef<THREE.Group>(null!)
  const step = useRef(0)
  const rear = useRef(0)
  const rearV = useRef(0)
  const napK = useRef(0), rollK = useRef(0), wallowK = useRef(0), dizzyK = useRef(0), flopK = useRef(0)
  const stars = useRef<THREE.Group>(null!)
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
    // 등 긁기: 나무에 등을 대고 일어서서 위아래로 비빈다
    const scr = Math.min(1, (s.scratch ?? 0) * 3)
    const up = Math.max(Math.sin(Math.min(1, roar * 1.6) * Math.PI * 0.5), joy * 0.8, scr * 0.85) // 포효: 몸을 일으킨다

    g.position.set(a.x, a.y, a.z)
    g.rotation.y = a.facing
    // 진흙을 뒤집어쓰면 털이 짙은 흙빛이 된다
    const mud = s.mud ?? 0
    rig.mat.color.setRGB(shade * (1 - 0.42 * mud), shade * (1 - 0.52 * mud), shade * (1 - 0.6 * mud))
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

    // 몸: 뒷다리 엉덩이를 축으로 일어선다. 용수철처럼 움직여서 벌떡 일어날 때 살짝 넘쳤다가 자리를 잡고,
    // 내려올 때는 앞발이 땅을 짚으며 몸이 한 번 눌린다 (rear 가 0 아래로 잠깐 내려간다).
    const dtc = Math.min(dt, 0.033)
    const want = Math.max(up, hit * 0.2)
    rearV.current += ((want - rear.current) * 130 - rearV.current * 13) * dtc
    rear.current = Math.max(-0.14, Math.min(1.12, rear.current + rearV.current * dtc))
    if (s.snap) { rear.current = want; rearV.current = 0; g.scale.setScalar(s.scale) }
    const R = Math.max(0, rear.current), dip = Math.min(0, rear.current)
    // 일어서기 직전에 한 번 웅크린다 (막 솟구치는 순간에만)
    const crouch = Math.max(0, Math.min(1, rearV.current / 5)) * (1 - R)
    // 서 있는 동안: 좌우로 몸을 흔들며 뒷발을 번갈아 딛는다
    const sway = Math.sin(now * 3.1), stand = Math.min(1, R * 1.4)
    const lift = -1.1 * R - dip * 0.9 + run * 0.12 * Math.sin(t)
    const cy = Math.cos(lift), sy = Math.sin(lift)
    const bounce = walk * 0.03 * Math.abs(Math.sin(t)) + run * 0.13 * Math.max(0, Math.sin(t + 0.6)) - (s.swim ? 0.42 : 0) + (s.swim ? 0 : hop * 0.34) + still * 0.008 * Math.sin(now * 2.2)
      - crouch * 0.07 + dip * 0.3
    rig.root.rotation.set(lift, Math.sin(t) * 0.07 * walk - 0.38 * hit + stand * 0.07 * Math.sin(now * 1.55), Math.sin(t) * 0.06 * walk + stand * 0.06 * sway)
    // 축(0, HIP, BACK)이 제자리에 있도록 위치를 보정한다. 앞발을 휘두를 땐 몸이 앞으로 쏠린다.
    rig.root.position.set(0, HIP - (HIP * cy - BACK * sy) + bounce, BACK - (HIP * sy + BACK * cy) + hit * 0.1)
    // 숨: 가만히 있을 땐 가슴이 천천히 부풀고, 포효할 땐 크게 부푼다
    const puff = 1 + still * 0.012 * Math.sin(now * 2.2) + 0.05 * R * Math.min(1, roar * 3)
    rig.root.scale.set(puff, 1, puff)

    // 머리: 걸음에 맞춰 끄덕이고, 서 있을 땐 두리번거리고, 먹을 땐 숙인다
    // 포효: 고개를 젖혔다가 내지르며 부르르 떤다
    const bellow = R * Math.min(1, roar * 4), shake = bellow * Math.sin(now * 41)
    rig.head.rotation.set(
      0.6 * bow + 0.78 * R - 0.32 * bellow + 0.05 * shake - 0.18 * joy * R + 0.06 * Math.sin(t * 2) * walk - run * 0.1 * Math.sin(t) + still * 0.03 * Math.sin(now * 1.3),
      -Math.sin(t) * 0.09 * walk - 0.22 * hit + stand * 0.16 * Math.sin(now * 1.55 + 0.6) + still * (1 - stand) * 0.25 * Math.sin(now * 0.45) * Math.max(0, Math.sin(now * 0.17)),
      Math.sin(t) * 0.05 * walk + 0.045 * shake - stand * 0.05 * sway + still * 0.06 * Math.sin(now * 0.6),
    )
    // 눈 깜빡임
    const shut = now % 3.4 < 0.12 ? 0.1 : 1
    for (const e of rig.eyes) e.scale.y = 0.05 * shut
    if (scr > 0) {
      rig.root.position.y += scr * 0.07 * Math.sin(now * 13)
      rig.root.rotation.z += scr * 0.1 * Math.sin(now * 6.5)
      rig.head.rotation.x -= scr * 0.35 // 시원해서 고개를 젖힌다
      for (const e of rig.eyes) e.scale.y = 0.05 * (1 - 0.85 * scr)
    }

    // 다리. 걷기: 왼뒤 → 왼앞 → 오른뒤 → 오른앞 순서로 한 발씩. 뛰기: 앞발 둘, 뒷발 둘이 번갈아.
    const wAmp = s.swim ? 0.8 : 0.5 * walk
    const rAmp = 0.85 * run
    const [fl, fr, bl, br] = rig.legs
    // 일어섰을 땐 뒷발을 번갈아 살짝 들며 무게를 옮기고, 다리를 조금 벌려 버틴다
    const stomp = stand * 0.16
    bl.rotation.x = Math.sin(t) * wAmp + Math.sin(t + 2.2) * rAmp - lift + stomp * Math.max(0, sway)
    br.rotation.x = -Math.sin(t) * wAmp + Math.sin(t + 2.5) * rAmp - lift + stomp * Math.max(0, -sway)
    bl.rotation.z = -0.1 * stand; br.rotation.z = 0.1 * stand
    // 앞발: 일어서면 가슴 앞으로 들어 올려 양옆으로 벌린다. 포효할 땐 번갈아 허공을 할퀴고, 기쁠 땐 번쩍 들어 흔든다.
    const claw = bellow * 0.32, wave = joy * R
    const armX = -0.3 * R - 0.35 * bellow - 0.85 * wave + 0.45 * crouch
    const armZ = 0.42 * stand + 0.25 * bellow
    fl.rotation.x = Math.sin(t - 1.57) * wAmp + Math.sin(t) * rAmp + armX + claw * Math.sin(now * 7.5) + wave * 0.3 * Math.sin(now * 9)
    fl.rotation.z = -armZ
    // 앞발 휘두르기는 오른 앞발: 바깥에서 높이 들어 안쪽으로 내리긋는다
    const sweep = swipe > 0 ? 1 - swipe / 0.35 : 0
    fr.rotation.x = hit > 0 ? -1.9 * hit + armX * (1 - hit) : -Math.sin(t - 1.57) * wAmp + Math.sin(t + 0.3) * rAmp + armX + claw * Math.sin(now * 7.5 + 2.4) - wave * 0.3 * Math.sin(now * 9)
    fr.rotation.z = hit > 0 ? armZ * (1 - hit) + 0.75 * hit * (1 - 2 * sweep) : armZ

    // 어지러움: 몸이 빙글빙글 기울고 고개가 돌고, 발이 꼬인다
    const dz = (dizzyK.current += ((s.dizzy ?? 0) - dizzyK.current) * Math.min(1, dtc * (s.snap ? 99 : 8)))
    if (dz > 0.01) {
      const w = now * 4.2
      rig.root.rotation.x += 0.13 * dz * Math.cos(w)
      rig.root.rotation.z += 0.26 * dz * Math.sin(w)
      rig.root.position.x += 0.13 * dz * Math.sin(w)
      rig.root.position.z += 0.06 * dz * Math.cos(w)
      rig.head.rotation.set(0.12 * dz + 0.22 * dz * Math.cos(w + 0.9), 0.4 * dz * Math.sin(w * 0.5), 0.5 * dz * Math.sin(w + 0.9))
      fl.rotation.x += 0.35 * dz * Math.sin(w * 2); fr.rotation.x -= 0.35 * dz * Math.sin(w * 2)
      bl.rotation.x -= 0.3 * dz * Math.sin(w * 2 + 1); br.rotation.x += 0.3 * dz * Math.sin(w * 2 + 1)
      fl.rotation.z -= 0.2 * dz; fr.rotation.z += 0.2 * dz
      for (const e of rig.eyes) e.scale.y = 0.05 * (1 - 0.6 * dz)
    }

    // 낮잠: 배를 깔고 엎드려 네 다리를 뻗고, 눈을 감고 천천히 숨 쉰다
    // 철퍼덕: 같은 자세로 훨씬 빨리 엎어지고, 네 다리가 옆으로 쩍 벌어지며 몸이 한 번 납작해진다
    const fk = (flopK.current += ((s.flop ? 1 : 0) - flopK.current) * Math.min(1, dtc * (s.snap ? 99 : 16)))
    const nk = (napK.current += ((s.nap || s.flop ? 1 : 0) - napK.current) * Math.min(1, dtc * (s.snap ? 99 : s.flop ? 16 : 4)))
    if (nk > 0.01) {
      const breathe = 1 + 0.035 * Math.sin(now * 1.4)
      rig.root.position.y -= 0.36 * nk
      rig.root.scale.set(puff + 0.05 * nk, 1 + (breathe - 1) * nk, puff)
      rig.root.rotation.z += 0.05 * nk
      rig.head.rotation.x = rig.head.rotation.x * (1 - nk) + 0.52 * nk
      rig.head.rotation.y *= 1 - nk
      rig.head.rotation.z = rig.head.rotation.z * (1 - nk) + 0.3 * nk
      fl.rotation.x = fl.rotation.x * (1 - nk) - 1.35 * nk; fr.rotation.x = fr.rotation.x * (1 - nk) - 1.35 * nk
      bl.rotation.x = bl.rotation.x * (1 - nk) + 1.35 * nk; br.rotation.x = br.rotation.x * (1 - nk) + 1.35 * nk
      fl.rotation.z = -0.35 * nk; fr.rotation.z = 0.35 * nk; bl.rotation.z = -0.3 * nk; br.rotation.z = 0.3 * nk
      for (const e of rig.eyes) e.scale.y = 0.05 * (1 - 0.9 * nk)
      if (fk > 0.01) {
        // 막 엎어진 순간에 납작해졌다가 돌아온다 (fk 가 1 에 닿기 전까지)
        const splat = Math.sin(Math.min(1, fk) * Math.PI) * 0.22
        rig.root.position.y -= 0.05 * fk + splat * 0.3
        rig.root.scale.set(puff + (0.05 + splat) * fk, 1 - splat, puff + splat * 0.6)
        rig.head.rotation.set(0.62 * fk, 0, 0.42 * fk)
        fl.rotation.z = -0.35 - 0.7 * fk; fr.rotation.z = 0.35 + 0.7 * fk
        bl.rotation.z = -0.3 - 0.6 * fk; br.rotation.z = 0.3 + 0.6 * fk
      }
    }
    // 머리 위를 도는 별: 어지러운 동안과 엎어져 있는 동안
    const sk = Math.max(dz, fk)
    stars.current.visible = sk > 0.05
    if (sk > 0.05) {
      // 머리 뼈 위치를 따라간다 (엎어지면 같이 내려간다)
      const hp = rig.head.getWorldPosition(tmp)
      g.worldToLocal(hp)
      stars.current.position.set(hp.x, hp.y + 0.62, hp.z + 0.25)
      stars.current.rotation.y = now * 5
      stars.current.scale.setScalar(sk)
      stars.current.children.forEach((c, i) => { c.position.y = 0.05 * Math.sin(now * 7 + i * 2.1); c.rotation.y = -now * 5 })
    }
    // 진흙 목욕: 옆으로 굴러 등을 땅에 대고, 몸을 좌우로 비틀며 등을 문지른다. 네 발은 하늘에서 버둥거린다
    const wk = (wallowK.current += ((s.wallow ? 1 : 0) - wallowK.current) * Math.min(1, dtc * (s.snap ? 99 : 7)))
    if (wk > 0.01) {
      const rub = Math.sin(now * 7.5), th = Math.PI * wk + 0.42 * rub * wk
      const cz = Math.cos(th), sz = Math.sin(th)
      // 몸 가운데(0, 0.62)를 축으로 뒤집고, 등이 땅에 닿는 높이에 둔다
      rig.root.rotation.set(-0.2 * wk + 0.08 * wk * Math.sin(now * 3.1), 0.16 * wk * Math.sin(now * 3.7), th)
      rig.root.position.set(0.62 * sz + 0.1 * rub * wk, 0.62 * (1 - wk) + 0.48 * wk - 0.62 * cz + 0.03 * wk * Math.abs(rub), rig.root.position.z * (1 - wk) + 0.07 * wk * Math.sin(now * 3.7))
      rig.root.scale.set(puff, 1, puff)
      rig.head.rotation.set(0.5 * wk, 0, 0.3 * rub * wk)
      const kick = (p: number) => 0.45 * wk * Math.sin(now * 9 + p)
      fl.rotation.set(-0.5 * wk + kick(0), 0, -0.4 * wk); fr.rotation.set(-0.5 * wk + kick(2), 0, 0.4 * wk)
      bl.rotation.set(0.55 * wk + kick(3.4), 0, -0.4 * wk); br.rotation.set(0.55 * wk + kick(5), 0, 0.4 * wk)
      for (const e of rig.eyes) e.scale.y = 0.05 * (1 - 0.8 * wk) // 좋아서 눈을 감는다
    }
    // 구르기: 몸을 둥글게 말고 앞으로 데굴데굴 돈다
    const rolling = s.roll != null
    const rk = (rollK.current += ((rolling ? 1 : 0) - rollK.current) * Math.min(1, dtc * (s.snap ? 99 : 12)))
    if (rk > 0.01) {
      const ang = (s.roll ?? 0) * rk, ca = Math.cos(ang), sa = Math.sin(ang)
      // 몸 가운데(0, 0.6, -0.05)를 축으로 돈다
      rig.root.rotation.set(ang, 0, 0)
      rig.root.position.set(0, (0.5 - (0.6 * ca + 0.05 * sa)) * rk + rig.root.position.y * (1 - rk), (-0.05 - (0.6 * sa - 0.05 * ca)) * rk + rig.root.position.z * (1 - rk))
      rig.head.rotation.set(0.75 * rk, 0, 0)
      fl.rotation.set(0.95 * rk, 0, 0); fr.rotation.set(0.95 * rk, 0, 0)
      bl.rotation.set(-0.95 * rk, 0, 0); br.rotation.set(-0.95 * rk, 0, 0)
    }
  })

  return (
    <group ref={root}>
      <primitive object={rig.group} />
      <group ref={stars} visible={false}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} geometry={starGeo} material={starMat} position={[Math.cos(i * 2.094) * 0.42, 0, Math.sin(i * 2.094) * 0.42]} scale={0.11} />
        ))}
      </group>
    </group>
  )
}
