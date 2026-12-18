import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { cling, updateCling } from './cling'
import * as THREE from 'three'
import { capsule, ellipsoid, smin } from '../../shared/blob'
import { PLANTS, height, plantOf } from '../game/level'
import { STORY } from '../game/story'
import { mantis, player as P, world } from '../game/world'
import { blobGeo, leafGeo, tubeGeo } from './shape'

/** 머리를 키운 배율: 만화 주인공처럼 머리와 눈이 크다 */
const HEAD = 1.5
const GREEN = new THREE.Color('#a4de48'), BACK = new THREE.Color('#72c23c'), BELLY = new THREE.Color('#e4f28c'), BUD = new THREE.Color('#d7e77a')

// ── 몸: 배, 가운데가슴, 비스듬히 세운 긴 앞가슴이 이음매 없이 이어진다 ──
function bodyShape(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 0.285, -0.26], [0.145, 0.125, 0.3])
  d = smin(d, ellipsoid(x, y, z, [0, 0.255, -0.56], [0.045, 0.04, 0.11]), 0.07) // 배 끝
  d = smin(d, ellipsoid(x, y, z, [0, 0.29, 0.02], [0.105, 0.095, 0.12]), 0.06) // 가운데가슴
  // 다리가 붙는 엉덩마디: 몸에서 둥글게 불거져 나와 다리와 이어진다
  for (const s of [1, -1]) for (const hz of [0.05, -0.11]) d = smin(d, ellipsoid(x, y, z, [0.1 * s, 0.265, hz], [0.05, 0.046, 0.05]), 0.03)
  d = smin(d, capsule(x, y, z, [0, 0.31, 0.06], [0, 0.63, 0.27], 0.068), 0.06) // 앞가슴
  d = smin(d, ellipsoid(x, y, z, [0, 0.645, 0.285], [0.078, 0.066, 0.066]), 0.035) // 목 마디
  // 등에 돋은 날개 싹
  for (const s of [1, -1]) d = smin(d, ellipsoid(x, y, z, [0.04 * s, 0.345, -0.13], [0.04, 0.02, 0.13]), 0.02)
  return d
}
function headShape(x: number, y: number, z: number) {
  // 위가 넓고 아래가 뾰족한 세모 얼굴
  // 통통하고 둥근 세모 얼굴: 위는 넓고 볼이 도톰하다
  let d = ellipsoid(x, y, z, [0, 0.012, 0], [0.128, 0.086, 0.088])
  d = smin(d, ellipsoid(x, y, z, [0, -0.055, 0.03], [0.072, 0.062, 0.062]), 0.09)
  return d
}

let geos: { body: THREE.BufferGeometry; head: THREE.BufferGeometry; ant: THREE.BufferGeometry; wing: THREE.BufferGeometry } | null = null
function build() {
  if (geos) return geos
  const body = blobGeo(bodyShape, [-0.2, 0.1, -0.72], [0.2, 0.78, 0.44], 0.0125, (x, y, z, c) => {
    // 배는 밝고 등은 짙다. 배마디마다 가는 줄이 있다
    const back = THREE.MathUtils.smoothstep(y - (z > 0.05 ? 0.3 + (z - 0.05) * 1.5 : 0.27), -0.01, 0.05)
    c.copy(BELLY).lerp(GREEN, THREE.MathUtils.smoothstep(back, 0, 0.5)).lerp(BACK, THREE.MathUtils.smoothstep(back, 0.6, 1) * 0.75)
    if (z < -0.02 && Math.sin(z * 62) > 0.86) c.multiplyScalar(0.86)
    if (y > 0.338 && z < 0.0 && z > -0.27 && Math.abs(x) < 0.085) c.lerp(BUD, 0.7)
  })
  const head = blobGeo(headShape, [-0.16, -0.16, -0.11], [0.16, 0.12, 0.12], 0.0095, (_x, y, _z, c) => {
    c.copy(GREEN).lerp(BELLY, THREE.MathUtils.smoothstep(-y, 0.02, 0.12) * 0.8)
  }).scale(HEAD, HEAD, HEAD)
  const ant = tubeGeo([[0, 0, 0], [0.03, 0.14, 0.03], [0.09, 0.27, 0.07], [0.18, 0.33, 0.1], [0.26, 0.3, 0.12], [0.28, 0.23, 0.12], [0.23, 0.2, 0.11], [0.2, 0.24, 0.11]], 0.013, 28)
  // 날개: 뿌리(원점)에서 뒤(-z)로 뻗어 배를 덮는다
  const wing = leafGeo(0.7, 0.25, -0.04, 0.05, 0.5).rotateY(Math.PI)
  return (geos = { body, head, ant, wing })
}

const skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })
const limb = new THREE.MeshStandardMaterial({ color: '#8fd040', roughness: 0.5 })
const pale = new THREE.MeshStandardMaterial({ color: '#d2e64a', roughness: 0.45 })
const tip = new THREE.MeshStandardMaterial({ color: '#f0d544', roughness: 0.45 })
const dark = new THREE.MeshStandardMaterial({ color: '#c47a2c', roughness: 0.6 })
const feeler = new THREE.MeshStandardMaterial({ color: '#a9dc4c', roughness: 0.5 })
const lid = new THREE.MeshStandardMaterial({ color: '#7cc63f', roughness: 0.5 })
const iris = new THREE.MeshStandardMaterial({ color: '#7a4420', roughness: 0.25 })
const mouth = new THREE.MeshBasicMaterial({ color: '#8a2c22' })
const tongue = new THREE.MeshBasicMaterial({ color: '#ff8f9a' })
const eye = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.12 })
const blush = new THREE.MeshBasicMaterial({ color: '#ff9aa8', transparent: true, opacity: 0.5 })
const pupil = new THREE.MeshBasicMaterial({ color: '#1a120c' })
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' })
const wingMat = new THREE.MeshStandardMaterial({ color: '#a8e06a', vertexColors: true, side: THREE.DoubleSide, roughness: 0.4, transparent: true, opacity: 0.9, emissive: '#ffd24a', emissiveIntensity: 0 })
const sparkMat = new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
const sparkGeo = new THREE.OctahedronGeometry(0.032, 0)
/** ?show=glow: 먹고 난 뒤의 빛나는 날개를 늘 보여 준다 (모습 확인용) */
const SHOW_GLOW = typeof location !== 'undefined' && /show=glow/.test(location.search)
const huskMat = new THREE.MeshStandardMaterial({ color: '#efe6c4', roughness: 1, transparent: true, opacity: 0.6 })

/** 두 점을 잇는 매끈한 막대와 그 끝의 마디 */
function Seg({ a, b, r = 0.02, mat = limb, joint = true }: { a: number[]; b: number[]; r?: number; mat?: THREE.Material; joint?: boolean }) {
  const [pos, quat, len] = useMemo(() => {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), d = vb.clone().sub(va)
    return [va.clone().add(vb).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()), d.length()] as const
  }, [a, b])
  return (
    <>
      <mesh position={pos} quaternion={quat} material={mat} castShadow><cylinderGeometry args={[r * 0.8, r, len, 10]} /></mesh>
      {joint && <mesh position={b as [number, number, number]} material={mat}><sphereGeometry args={[r * 1.12, 10, 8]} /></mesh>}
    </>
  )
}

/** 점검용: ?pose=camo|strike|climb|cheer|groom 로 그 자세를 본다 */
export const pose: { v: string | null; grip: number } = { grip: 0, v: typeof location !== 'undefined' ? new URLSearchParams(location.search).get('pose') : null }

/**
 * 직접 빚은 사마귀 (어린 사마귀: 날개는 싹만 있다). 앞(+z)을 본다.
 * 세모난 얼굴과 큰 눈, 길게 세운 앞가슴, 가시 돋은 앞다리를 접어 들고, 가는 다리 네 개로 걷는다.
 */
export function Mantis() {
  const g = useMemo(build, [])
  const root = useRef<THREE.Group>(null!), tilt = useRef<THREE.Group>(null!), body = useRef<THREE.Group>(null!)
  const head = useRef<THREE.Group>(null!)
  const armL = useRef<THREE.Group>(null!), armR = useRef<THREE.Group>(null!), clawL = useRef<THREE.Group>(null!), clawR = useRef<THREE.Group>(null!)
  const legs = [useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!), useRef<THREE.Group>(null!)]
  const antL = useRef<THREE.Group>(null!), antR = useRef<THREE.Group>(null!)
  const eyes = useRef<(THREE.Group | null)[]>([]), morsel = useRef<THREE.Mesh>(null!)
  const wingL = useRef<THREE.Group>(null!), wingR = useRef<THREE.Group>(null!), sparks = useRef<THREE.Group>(null!)
  const st = useRef({ hang: 0, wing: 0, phase: 0, climb: 0, camo: 0, strike: 0, yaw: P.facing, lean: 0, squash: 0, air: false, idle: 0, groom: 0, eat: 0, eatAge: 0, joy: 0, glow: 0 })

  useFrame(({ clock }, dt) => {
    updateCling(dt)
    const s = st.current, t = clock.elapsedTime, m = mantis()
    const climbing = P.mode === 'climb' || pose.v === 'climb'
    const hang = P.mode === 'hang' || pose.v === 'hang'
    const camo = P.camo || pose.v === 'camo'
    // 잡혔을 때는 손이나 채집망 안에서 버둥거린다
    const caught = P.caughtT > 0, k = world.kid
    if (caught) root.current.position.set(k.tx, Math.max(k.ty, height(k.tx, k.tz)) + 0.15, k.tz)
    else root.current.position.set(P.x, P.y, P.z).add(cling.off)
    // 탈피: 온몸을 떨며 허물을 벗는다
    const molt = P.moltT > 0 ? Math.sin(Math.min(1, P.moltT / 2.6) * Math.PI) : 0
    root.current.rotation.z = caught ? Math.sin(t * 31) * 0.25 : Math.sin(t * 43) * 0.07 * molt
    // 몸을 돌린다 (가까운 쪽으로). 돌 때 몸이 살짝 기운다
    const d = Math.atan2(Math.sin(P.facing - s.yaw), Math.cos(P.facing - s.yaw))
    s.yaw += d * Math.min(1, dt * 14)
    root.current.rotation.x = 0; root.current.rotation.y = s.yaw
    // 사람 몸에 붙어 있으면 다리나 몸이 기운 만큼 같이 기운다
    root.current.quaternion.premultiply(cling.q)
    s.lean += (THREE.MathUtils.clamp(-d * 0.6, -0.3, 0.3) - s.lean) * Math.min(1, dt * 8)
    s.climb += ((climbing ? 1 : 0) - s.climb) * Math.min(1, dt * 12)
    s.camo += ((camo ? 1 : 0) - s.camo) * Math.min(1, dt * 8)
    // 착지하면 몸이 눌렸다가 돌아온다
    const air = (!P.grounded && !climbing && !hang) || caught
    // 잎 뒷면에서는 몸을 뒤집어 거꾸로 붙는다
    s.hang += ((hang ? 1 : 0) - s.hang) * Math.min(1, dt * 10)
    tilt.current.rotation.z = Math.PI * s.hang
    if (s.air && !air) s.squash = 1
    s.air = air
    s.squash = Math.max(0, s.squash - dt * 5)
    const sq = Math.sin(s.squash * Math.PI) * 0.22
    const grow = m.scale * (P.moltT > 0 ? 0.92 + 0.08 * (1 - P.moltT / 2.6) : 1) * (1 + Math.sin(t * 9) * 0.03 * molt)
    root.current.scale.set(grow * (1 + sq * 0.5), grow * (1 - sq), grow * (1 + sq * 0.5))
    // 날개: 어릴 때는 없고, 자라면 싹이 커지고, 성충이 되면 다 펴진다. 날 때는 옆으로 펴서 친다
    const ws = m.stage === 2 ? 1 : m.stage === 1 ? 0.42 : 0.001
    s.wing += ((P.fly > 0 ? 1 : 0) - s.wing) * Math.min(1, dt * 12)
    const flap = P.fly === 2 ? Math.sin(t * 46) * 0.6 : P.fly === 1 ? Math.sin(t * 5) * 0.06 + 0.12 : 0
    if (SHOW_GLOW) P.boost = 10
    // 먹고 난 뒤 힘이 찬 동안 날개가 금빛으로 빛난다 (끝나기 3초 전부터 깜빡이며 옅어진다)
    const bk = P.boost > 0 ? Math.min(1, P.boost / 3) * (P.boost < 3 ? 0.55 + 0.45 * Math.sin(t * 14) : 1) : 0
    s.glow += (bk - s.glow) * Math.min(1, dt * 8)
    wingMat.emissiveIntensity = s.glow * (0.75 + 0.25 * Math.sin(t * 6))
    sparks.current.visible = s.glow > 0.05 && ws > 0.5
    if (sparks.current.visible) sparks.current.children.forEach((c, i) => {
      const a = t * (1.6 + i * 0.13) + i * 1.05, r = 0.22 + 0.06 * Math.sin(t * 3 + i)
      c.position.set(Math.cos(a) * r, 0.42 + Math.sin(t * 2.4 + i * 2) * 0.08, Math.sin(a) * r - 0.12)
      c.scale.setScalar(s.glow * (0.6 + 0.4 * Math.abs(Math.sin(t * 7 + i))))
    })
    ;[wingL, wingR].forEach((w, i) => {
      const sd = i ? -1 : 1
      w.current.scale.setScalar(ws)
      // 회전 순서 ZYX: 먼저 옆으로 펴고(y), 그다음 몸의 앞뒤 축(z)으로 위아래로 친다. 날개가 제 길이 축으로 뱅글 돌지 않는다
      w.current.rotation.order = 'ZYX'
      w.current.rotation.set(0.1 - 0.1 * s.wing, sd * (0.05 - 1.3 * s.wing), sd * (0.18 + flap) * s.wing)
    })
    // 줄기에 붙으면 몸을 세운다: 머리가 위, 배가 줄기 쪽
    // 낚아챌 때는 몸 전체가 앞으로 기울며 덮친다
    tilt.current.rotation.x = -Math.PI / 2 * s.climb + 0.42 * s.strike * (1 - s.climb)
    tilt.current.position.set(0, 0.05 * s.climb, 0.02 * s.climb + 0.16 * s.strike * (1 - s.climb))

    s.phase += (caught ? 4 : P.speed) * dt * 7
    const moving = Math.min(1, P.speed / 1.5), idle = 1 - moving
    // 기쁨의 춤: 한쪽 다리로 살짝 뛰며 몸을 그쪽으로 기울였다가, 반대쪽으로 넘어간다 (좌우 한 번에 0.9초)
    s.joy += ((P.cheer > 0 || pose.v === 'cheer' ? 1 : 0) - s.joy) * Math.min(1, dt * 10)
    const sway = Math.sin(t * 7), hop = Math.abs(sway) * s.joy
    legs.forEach((l, i) => {
      const off = (i < 2 ? 0 : Math.PI) + (i % 2 ? Math.PI : 0)
      l.current.rotation.y = Math.sin(s.phase + off) * moving * 0.5 + (air ? (i < 2 ? 0.35 : -0.35) * (i % 2 ? -1 : 1) : 0)
      // 엉덩마디 높이(0.265)에서 발을 들었다 놓는다 (몸통에서 떨어지지 않게 높이를 지킨다)
      // 기울인 쪽 다리로 딛고, 반대쪽 다리는 들어 올린다
      l.current.position.y = 0.265 + Math.max(0, Math.cos(s.phase + off)) * 0.035 * moving + Math.max(0, -sway * (i % 2 ? -1 : 1)) * 0.07 * s.joy
      l.current.rotation.z = (air ? 0.35 : 0) * (i % 2 ? 1 : -1)
    })
    // 사마귀는 걸을 때 몸을 앞뒤로 까딱인다. 위장하면 몸을 낮추고 풀잎처럼 천천히 흔들린다
    const breathe = Math.sin(t * 2.1) * 0.011
    // 눈을 깜박인다
    const blink = t % 3.7 < 0.13 || (t + 1.3) % 9.1 < 0.13 ? 0.12 : 1
    eyes.current.forEach((e) => e && (e.scale.y += (blink - e.scale.y) * Math.min(1, dt * 40)))
    body.current.position.y = Math.sin(s.phase * 2) * 0.012 * moving - 0.06 * s.camo + breathe + hop * 0.11
    body.current.position.x = sway * 0.05 * s.joy
    body.current.position.z = Math.sin(s.phase) * 0.018 * moving
    body.current.rotation.z = Math.sin(t * 1.7) * 0.13 * s.camo + s.lean - sway * 0.24 * s.joy
    body.current.rotation.x = 0.12 * s.camo - 0.25 * (air ? 1 : 0) * (1 - s.climb) + Math.sin(s.phase) * 0.03 * moving

    // 오래 가만히 있으면 앞다리를 입으로 가져가 몸단장을 한다
    s.idle = idle > 0.9 && !camo && !climbing && P.eatT <= 0 ? s.idle + dt : 0
    if (s.idle > 6 && s.groom <= 0) { s.groom = 3.4; s.idle = 0 }
    s.groom = Math.max(0, s.groom - dt)
    const groom = pose.v === 'groom' ? 1 : Math.min(1, s.groom / 0.3, (3.4 - s.groom) / 0.3)
    // 몸단장: 앞발을 한쪽씩 번갈아 입으로 가져가 핥는다 (0.85초마다 바꾼다)
    const turn = THREE.MathUtils.smoothstep(Math.sin(t * 3.7), -0.5, 0.5)
    const gL = groom * turn, gR = groom * (1 - turn), lick = Math.sin(t * 15) * 0.07

    // 머리: 가만히 있으면 두리번거린다
    head.current.rotation.y = Math.sin(t * 0.8) * 0.55 * idle * (1 - s.camo) * (1 - groom) * (1 - s.joy) + 0.3 * (gL - gR)
    head.current.rotation.z = Math.sin(t * 0.53 + 1) * 0.18 * idle * (1 - groom) * (1 - s.joy) - 0.2 * (gL - gR) + sway * 0.12 * s.joy
    head.current.rotation.x = P.eatT > 0 ? 0.35 + Math.sin(t * 22) * 0.18 : 0.3 * groom + lick * groom
    antL.current.rotation.x = Math.sin(t * 3.1) * 0.14 - 0.3 * (air ? 1 : 0); antR.current.rotation.x = Math.sin(t * 2.7 + 2) * 0.14 - 0.3 * (air ? 1 : 0)
    antL.current.rotation.z = Math.sin(t * 2.3) * 0.12; antR.current.rotation.z = -Math.sin(t * 2.3 + 1) * 0.12

    // 잡은 먹이: 입에 물고 오물오물 먹는 동안 점점 작아진다
    // 앞발에 걸린 채 입까지 한 번에 딸려 온다 (0.12초)
    s.eatAge = P.eatT > 0 ? s.eatAge + dt : 0
    const pull = THREE.MathUtils.smoothstep(s.eatAge, 0, 0.12)
    morsel.current.visible = P.eatT > 0
    morsel.current.position.set(0, -0.5 + 0.33 * pull, 0.28 - 0.13 * pull)
    morsel.current.scale.setScalar(Math.min(1, P.eatT / 0.5) * (1 + Math.sin(t * 22) * 0.12 * pull))
    // 앞다리: 평소에는 접어 들고, 낚아챌 때 쭉 뻗는다
    const hit = pose.v === 'strike' ? 1 : P.strikeT > 0 ? Math.sin((1 - P.strikeT / 0.24) * Math.PI) : 0
    s.strike += (hit - s.strike) * Math.min(1, dt * 40)
    const cheer = s.joy
    // 먹는 자세로는 부드럽게 넘어간다 (움켜쥔 앞발을 입으로 끌어당긴다)
    s.eat += ((P.eatT > 0 ? 1 : 0) - s.eat) * Math.min(1, dt * 22)
    const eat = s.eat, chew = P.eatT > 0 ? 1 : 0
    // 낚아챌 때는 넓적다리마디를 앞으로 내밀고 종아리마디를 거의 다 편다 (몸도 앞으로 쏠린다)
    const fold = -0.72 + 0.22 * s.strike - 0.7 * cheer - 0.3 * eat + 0.2 * s.camo
    // 머리가 커서 앞다리를 곧장 들면 얼굴을 지나간다: 들수록 바깥으로 벌린다 (만세는 V 자)
    // 만세: 큰 머리와 눈에 닿지 않게 앞발을 넓은 V 자로 벌려 들고, 춤에 맞춰 살짝 여닫는다
    const splay = 0.1 + (0.88 + Math.sin(t * 14) * 0.1) * cheer - 0.1 * s.strike - 0.3 * eat
    // 팔꿈치(넓적다리마디 끝)는 벌어진 채로 두고, 종아리마디의 끝만 서로를 향해 모인다 (딱 붙지는 않는다)
    const tipIn = 0.22 + 0.36 * Math.max(s.strike, eat) - 0.22 * cheer
    const wave = Math.sin(t * 14) * 0.08 * cheer
    // 낚아채기: 찌르는 것이 아니라, 종아리마디를 갈고리처럼 벌려 내밀었다가 넓적다리마디 쪽으로 접어 먹이를 가시 사이에 끼운다
    const grip = Math.max(pose.grip, eat)
    const bend = 2.45 - 2.3 * s.strike * (1 - grip) - 0.9 * s.strike * grip - 1.85 * cheer + 0.15 * eat
    armL.current.rotation.x = fold + wave - (0.34 + lick) * gL
    armR.current.rotation.x = fold - wave - (0.34 + lick) * gR
    clawL.current.rotation.x = bend + 0.2 * gL + chew * Math.sin(t * 20) * 0.1
    clawR.current.rotation.x = bend + 0.2 * gR + chew * Math.cos(t * 20) * 0.1
    // 회전 순서 ZXY: 먼저 들어 올리고(x), 그다음 몸의 앞뒤 축(z)으로 바깥으로 기울인다
    armL.current.rotation.order = armR.current.rotation.order = 'ZXY'
    armL.current.rotation.z = -splay * (1 - gL) + 0.42 * gL; armR.current.rotation.z = splay * (1 - gR) - 0.42 * gR
    clawL.current.rotation.y = -tipIn; clawR.current.rotation.y = tipIn
  })

  const spikes = (n: number, len: number, mat: THREE.Material) => Array.from({ length: n }, (_, i) => (
    <mesh key={i} position={[0, -0.03, 0.04 + (i / n) * len]} rotation={[Math.PI * 0.9, 0, 0]} material={mat}><coneGeometry args={[0.014, 0.05, 5]} /></mesh>
  ))
  const arm = (ref: React.RefObject<THREE.Group>, claw: React.RefObject<THREE.Group>, side: number) => (
    <>
      <Seg a={[0.06 * side, 0.6, 0.27]} b={[0.17 * side, 0.47, 0.37]} r={0.046} />
      <group ref={ref} position={[0.17 * side, 0.47, 0.37]}>
        {/* 넓적다리마디: 굵고 아래에 가시가 있다 */}
        <mesh position={[0, 0, 0.135]} rotation={[Math.PI / 2, 0, 0]} material={limb} castShadow><capsuleGeometry args={[0.06, 0.17, 6, 12]} /></mesh>
        {spikes(4, 0.2, dark)}
        <group ref={claw} position={[0, 0, 0.27]}>
          <mesh position={[0, 0, 0.11]} rotation={[Math.PI / 2, 0, 0]} material={pale} castShadow><capsuleGeometry args={[0.046, 0.15, 6, 12]} /></mesh>
          {spikes(4, 0.17, dark)}
          {/* 끝은 따로 붙인 세모가 아니라, 마디가 그대로 가늘어지며 살짝 아래로 휘어 끝난다 */}
          <mesh position={[0, -0.012, 0.247]} rotation={[Math.PI / 2 + 0.3, 0, 0]} material={tip} castShadow><coneGeometry args={[0.044, 0.12, 14]} /></mesh>
        </group>
      </group>
    </>
  )
  const leg = (i: number, side: number, z: number, back: number) => (
    <group key={i} ref={legs[i]} position={[0.095 * side, 0.265, z]}>
      {/* 굵고 짧은 다리: 엉덩마디에서 바로 뻗어 나와 무릎에서 꺾이고, 끝은 가늘게 빠진다 */}
      <Seg a={[0, 0, 0]} b={[0.16 * side, 0.09, back * 0.45]} r={0.042} />
      <Seg a={[0.16 * side, 0.09, back * 0.45]} b={[0.25 * side, -0.245, back]} r={0.033} mat={limb} joint={false} />
      <Seg a={[0.25 * side, -0.245, back]} b={[0.3 * side, -0.258, back + 0.02]} r={0.017} mat={dark} joint={false} />
    </group>
  )
  return (
    <group ref={root}>
      <group ref={tilt}>
        <group ref={body}>
          <mesh geometry={g.body} material={skin} castShadow />
          <group ref={head} position={[0, 0.76, 0.34]}>
            <mesh geometry={g.head} material={skin} rotation={[0.22, 0, 0]} castShadow />
            {[1, -1].map((sd) => (
              <group key={sd} ref={(o) => void (eyes.current[sd > 0 ? 0 : 1] = o)} position={[0.165 * sd, 0.05, 0.035]}>
                {/* 크고 반짝이는 눈: 큰 눈동자에 빛 두 점 */}
                <mesh scale={[0.95, 1.14, 0.95]} material={eye} castShadow><sphereGeometry args={[0.108, 24, 18]} /></mesh>
                {/* 갈색 눈동자 안에 검은 동공, 빛 두 점. 위에는 초록 눈꺼풀이 살짝 덮인다 */}
                <mesh position={[0.016 * sd, -0.008, 0.066]} scale={[1, 1.14, 0.62]} material={iris}><sphereGeometry args={[0.074, 22, 16]} /></mesh>
                <mesh position={[0.02 * sd, -0.01, 0.09]} scale={[1, 1.14, 0.5]} material={pupil}><sphereGeometry args={[0.046, 18, 14]} /></mesh>
                <mesh position={[0.042 * sd, 0.03, 0.106]} material={glint}><sphereGeometry args={[0.02, 10, 8]} /></mesh>
                <mesh position={[-0.006 * sd, -0.04, 0.108]} material={glint}><sphereGeometry args={[0.009, 6, 5]} /></mesh>
                <mesh rotation={[-0.5, 0, -0.25 * sd]} scale={[0.97, 1.16, 0.97]} material={lid}><sphereGeometry args={[0.112, 22, 10, 0, Math.PI * 2, 0, 0.82]} /></mesh>
              </group>
            ))}
            <mesh ref={morsel} position={[0, -0.17, 0.15]} visible={false}><sphereGeometry args={[0.055, 12, 10]} /><meshStandardMaterial color="#3d4652" roughness={0.5} /></mesh>
            {/* 웃는 입과 발그레한 볼 */}
            <mesh position={[0, -0.112, 0.132]} rotation={[0.3, 0, 0]} scale={[1.2, 0.8, 0.3]} material={mouth}><sphereGeometry args={[0.034, 14, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} /></mesh>
            <mesh position={[0, -0.13, 0.138]} rotation={[0.3, 0, 0]} scale={[1, 0.55, 0.3]} material={tongue}><sphereGeometry args={[0.019, 10, 8]} /></mesh>
            {[1, -1].map((sd) => <mesh key={sd} position={[0.075 * sd, -0.075, 0.108]} rotation={[0.2, 0.55 * sd, 0]} scale={[1, 0.62, 0.25]} material={blush}><sphereGeometry args={[0.028, 10, 8]} /></mesh>)}
            <group ref={antL} position={[0.045, 0.11, 0.02]}><mesh geometry={g.ant} material={feeler} castShadow /></group>
            <group ref={antR} position={[-0.045, 0.11, 0.02]} scale={[-1, 1, 1]}><mesh geometry={g.ant} material={feeler} castShadow /></group>
          </group>
          <group ref={wingL} position={[0.032, 0.37, -0.01]}><mesh geometry={g.wing} material={wingMat} castShadow /></group>
          <group ref={wingR} position={[-0.032, 0.37, -0.01]}><mesh geometry={g.wing} material={wingMat} castShadow /></group>
          <group ref={sparks} visible={false}>{[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} geometry={sparkGeo} material={sparkMat} />)}</group>
          {arm(armL, clawL, 1)}
          {arm(armR, clawR, -1)}
          {leg(0, 1, 0.05, 0.12)}
          {leg(1, -1, 0.05, 0.12)}
          {leg(2, 1, -0.11, -0.2)}
          {leg(3, -1, -0.11, -0.2)}
        </group>
      </group>
    </group>
  )
}

/** 벗어 놓은 허물: 탈피한 자리에 빈 껍질이 남는다 */
export function Husks() {
  const g = useMemo(build, [])
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    for (let i = 0; i < 5; i++) {
      const o = refs.current[i], h = world.husks[i]
      if (!o) continue
      o.visible = !!h
      if (!h) continue
      // 사마귀가 있던 바로 그 자리, 그 자세: 줄기를 붙잡은 채(몸을 세우고), 잎 뒤에 거꾸로 매달린 채
      o.position.set(h.x, h.y, h.z); o.rotation.set(0, h.facing, 0); o.scale.setScalar(h.scale)
      const tl = o.children[0]
      tl.rotation.set(h.pose === 1 ? -Math.PI / 2 : 0, 0, h.pose === 2 ? Math.PI : 0)
      tl.position.set(0, h.pose === 1 ? 0.05 : 0, h.pose === 1 ? 0.02 : 0)
    }
  })
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <group key={i} ref={(o) => void (refs.current[i] = o)} visible={false}>
          <group>
            <mesh geometry={g.body} material={huskMat} />
            <mesh geometry={g.head} material={huskMat} position={[0, 0.76, 0.34]} rotation={[0.5, 0, 0]} />
            {/* 붙잡고 있던 다리 껍질 네 개 */}
            {[[1, 0.05, 0.12], [-1, 0.05, 0.12], [1, -0.11, -0.2], [-1, -0.11, -0.2]].map(([sd, z, back], j) => (
              <group key={j} position={[0.095 * sd, 0.265, z]}>
                <Seg a={[0, 0, 0]} b={[0.16 * sd, 0.09, back * 0.45]} r={0.034} mat={huskMat} />
                <Seg a={[0.16 * sd, 0.09, back * 0.45]} b={[0.25 * sd, -0.245, back]} r={0.026} mat={huskMat} joint={false} />
              </group>
            ))}
          </group>
        </group>
      ))}
    </>
  )
}

/** 다시 찾아온 봄: 알집에서 나온 작은 사마귀들이 가지 아래 풀밭으로 흩어진다 */
export function Nymphs() {
  const g = useMemo(build, [])
  const refs = useRef<(THREE.Group | null)[]>([])
  const nest = PLANTS[plantOf('nest')]
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, spring = STORY[world.mission]?.id === 'spring'
    const k = !world.egg ? 0 : spring ? THREE.MathUtils.smoothstep(world.springT, 2.5, 5.5) : world.mission >= STORY.length ? 1 : 0
    refs.current.forEach((o, i) => {
      if (!o) return
      o.visible = k > 0
      const a = i * 0.9 + 0.3, r = (0.5 + i * 0.32) * k + Math.sin(t * 0.7 + i) * 0.15 * k
      const x = nest.x + Math.cos(a) * r, z = nest.z + Math.sin(a) * r
      o.position.set(x, height(x, z) + (1 - k) * (nest.h - height(x, z) - 1) + Math.abs(Math.sin(t * 6 + i * 2)) * 0.03, z)
      o.rotation.y = Math.atan2(Math.cos(a), Math.sin(a)) + Math.sin(t * 1.3 + i) * 0.6
      o.scale.setScalar(0.24 + 0.03 * (i % 3))
    })
  })
  return (
    <>
      {Array.from({ length: 8 }, (_, i) => (
        <group key={i} ref={(o) => void (refs.current[i] = o)} visible={false}>
          <mesh geometry={g.body} material={skin} castShadow />
          <mesh geometry={g.head} material={skin} position={[0, 0.76, 0.34]} rotation={[0.22, 0, 0]} />
          {[1, -1].map((sd) => <group key={sd} position={[0.148 * sd, 0.81, 0.38]}><mesh material={eye}><sphereGeometry args={[0.108, 12, 10]} /></mesh><mesh position={[0.014 * sd, -0.006, 0.074]} scale={[1, 1.12, 0.66]} material={pupil}><sphereGeometry args={[0.062, 10, 8]} /></mesh></group>)}
        </group>
      ))}
    </>
  )
}
