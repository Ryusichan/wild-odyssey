import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ADVENTURES, height } from '../game/level'
import { player as P, world } from '../game/world'
import { STORY } from '../game/story'
import { KidModel, type KidColors, type KidRig } from './KidModel'

const a = new THREE.Vector3(), b = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0)

const skin = new THREE.MeshStandardMaterial({ color: '#f7cfab', roughness: 0.7 })
const palm = new THREE.MeshStandardMaterial({ color: '#f9b8a2', roughness: 0.7 })
const nail = new THREE.MeshStandardMaterial({ color: '#ffe3d8', roughness: 0.3 })

/**
 * 아이는 세 명이고 장(chapter)마다 다른 아이가 나온다. 보기 화면에서는 kidLook.v 로 고른다.
 * 뼈대가 든 모델 하나(KidModel)에 옷·피부·머리 색만 바꿔 입힌다. skin 은 뻗는 팔과 손의 색이기도 하다.
 */
const LOOKS: KidColors[] = [
  { skin: '#efb284', shirt: '#ffffff', shorts: '#3f6fb5', shoe: '#ff6f61', hair: '#2e2420', bun: false },
  { skin: '#d6976a', shirt: '#8fd3f4', shorts: '#c9a063', shoe: '#3a9a5c', hair: '#3a2a20', bun: false },
  { skin: '#f6c9a4', shirt: '#ff8fb0', shorts: '#7a5ad0', shoe: '#45c4b8', hair: '#2e2420', bun: true },
]
/** 팔꿈치가 접히는 축: 비스듬히 벌린 팔(왼쪽 +x)에 직각, 양수면 앞으로 굽는다 */
const HINGE_L = new THREE.Vector3(-1, -1, 0).normalize(), HINGE_R = new THREE.Vector3(-1, 1, 0).normalize()
export const kidLook = { v: -1 }

/** 두 점 사이에 막대를 놓는다 (팔, 채집망 자루) */
function span(m: THREE.Mesh, from: THREE.Vector3, to: THREE.Vector3) {
  m.position.copy(from).add(to).multiplyScalar(0.5)
  const d = b.copy(to).sub(from), len = d.length()
  m.quaternion.setFromUnitVectors(UP, d.normalize())
  m.scale.set(1, len, 1)
}

/** 채집망의 그물 무늬 */
function mesh() {
  const s = 64, cv = document.createElement('canvas')
  cv.width = cv.height = s
  const c = cv.getContext('2d')!
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 5
  c.beginPath(); c.moveTo(0, 0); c.lineTo(s, s); c.moveTo(s, 0); c.lineTo(0, s); c.stroke()
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(18, 5)
  return t
}

/** 놀이터 모험에서 뛰어다니는 세 아이 (world.runners). 잡으러 오지는 않지만 발에 채일 수 있다 */
const RUN_LOOKS: KidColors[] = [
  { skin: '#f6c9a4', shirt: '#ffd43b', shorts: '#2f9e8f', shoe: '#ffffff', hair: '#5a3a22', bun: false },
  { skin: '#e0a37c', shirt: '#b197fc', shorts: '#ff8a5b', shoe: '#ffe066', hair: '#2e2420', bun: true },
  { skin: '#efb284', shirt: '#ff6b6b', shorts: '#495057', shoe: '#74c0fc', hair: '#3a2a20', bun: false },
]
export function Runners() {
  const roots = useRef<(THREE.Group | null)[]>([]), rigs = useRef<(KidRig | null)[]>([])
  useFrame(() => {
    const on = world.adv.on >= 0 && ADVENTURES[world.adv.on].id === 'play'
    world.runners.forEach((k, i) => {
      const g = roots.current[i], r = rigs.current[i]
      if (!g) return
      g.visible = on
      if (!on) return
      const ph = k.walk * Math.PI, sn = Math.sin(ph), cs = Math.cos(ph)
      g.position.set(k.x, height(k.x, k.z) + Math.abs(cs) * 0.7, k.z)
      g.rotation.y = k.facing
      if (!r) return
      // 달리기: 걸을 때보다 다리를 크게 차고, 몸을 앞으로 숙이고, 팔을 굽혀 흔든다
      r.root.position.set(-cs * 0.2, r.ankle + r.shin + r.thigh - 0.5, -0.9)
      r.root.rotation.set(0, sn * 0.14, -cs * 0.05)
      const legs: [THREE.Object3D, THREE.Object3D, THREE.Object3D, number][] = [[r.legL, r.kneeL, r.footL, 1], [r.legR, r.kneeR, r.footR, -1]]
      for (const [leg, knee, foot, sd] of legs) {
        const hipX = -0.15 - sd * sn * 0.85, kneeX = 0.25 + 1.25 * Math.max(0, sd * cs)
        leg.rotation.set(hipX, 0, 0); knee.rotation.x = kneeX; foot.rotation.x = -(hipX + kneeX) * 0.5
      }
      r.spine.rotation.set(0.26, -sn * 0.25, cs * 0.06)
      r.armL.rotation.set(sn * 0.9 - 0.2, 0, -0.62); r.armR.rotation.set(-sn * 0.9 - 0.2, 0, 0.62)
      r.elbowL.quaternion.setFromAxisAngle(HINGE_L, 1.1); r.elbowR.quaternion.setFromAxisAngle(HINGE_R, 1.1)
      r.head.rotation.set(-0.2, sn * 0.1, 0)
      r.apply()
    })
  })
  return <>{RUN_LOOKS.map((L, i) => <group key={i} ref={(g) => void (roots.current[i] = g)} visible={false}><KidModel colors={L} ref={(r) => void (rigs.current[i] = r)} /></group>)}</>
}

/** 놀이터 모험: 사마귀를 보면 손을 번쩍 들고 친구들을 부르는 아이 (world.spot). 직접 잡지는 않는다 */
const SPOT_LOOK: KidColors = { skin: '#f6c9a4', shirt: '#7bd389', shorts: '#f4f1ea', shoe: '#ff8fb0', hair: '#7a4a2a', bun: true }
export function Spotter() {
  const root = useRef<THREE.Group>(null!), rig = useRef<KidRig | null>(null), up = useRef(0)
  useFrame((_, dt) => {
    const k = world.spot, r = rig.current
    root.current.visible = k.on
    if (!k.on) return
    const ph = k.walk * Math.PI, g = k.moving ? 1 : 0, sn = Math.sin(ph) * g, cs = Math.cos(ph) * g
    root.current.position.set(k.x, height(k.x, k.z) + Math.abs(sn) * 0.2, k.z)
    root.current.rotation.y = k.facing
    if (!r) return
    up.current += ((k.mode === 'call' ? 1 : 0) - up.current) * Math.min(1, dt * 7)
    const u = up.current
    r.root.position.set(-cs * 0.28, r.ankle + r.shin + r.thigh + u * Math.abs(Math.sin(k.t * 9)) * 0.9, 0)
    r.root.rotation.set(0, sn * 0.1, -cs * 0.05)
    const legs: [THREE.Object3D, THREE.Object3D, THREE.Object3D, number][] = [[r.legL, r.kneeL, r.footL, 1], [r.legR, r.kneeR, r.footR, -1]]
    for (const [leg, knee, foot, sd] of legs) {
      const hipX = -sd * sn * 0.55, kneeX = (0.1 + 0.85 * Math.max(0, sd * cs)) * g
      leg.rotation.set(hipX, 0, 0); knee.rotation.x = kneeX; foot.rotation.x = -(hipX + kneeX) * 0.5
    }
    r.spine.rotation.set(0.07 * g + 0.15 * u, -sn * 0.2, cs * 0.06)
    // 부를 때: 한 팔은 사마귀를 가리키고, 한 팔은 번쩍 들어 흔든다
    r.armL.rotation.set(sn * 0.45 - 1.5 * u, 0, -0.68 + 0.3 * u)
    r.armR.rotation.set(-sn * 0.45 - (2.7 + Math.sin(k.t * 12) * 0.25) * u, 0, 0.68 - 0.4 * u)
    r.elbowL.quaternion.setFromAxisAngle(HINGE_L, 0.18 + 0.3 * g * Math.max(0, -sn)); r.elbowR.quaternion.setFromAxisAngle(HINGE_R, 0.18 + 0.3 * g * Math.max(0, sn))
    r.head.rotation.set(0.25 * u, sn * 0.2, 0)
    r.apply()
  })
  return <group ref={root} visible={false}><KidModel colors={SPOT_LOOK} ref={rig} /></group>
}

/**
 * 공원의 아이: 사마귀 눈에는 건물만 한 거인이다. 무섭지 않게 둥글고 밝은 색으로 그린다.
 * 손이나 채집망이 내려올 자리에는 먼저 그림자가 생긴다 (world.kid.warn).
 */
export function Kid({ who = 0 }: { who?: number }) {
  const skinM = useMemo(() => skin.clone(), [])
  const root = useRef<THREE.Group>(null!)
  const hand = useRef<THREE.Group>(null!), net = useRef<THREE.Group>(null!), pole = useRef<THREE.Mesh>(null!)
  const shade = useRef<THREE.Mesh>(null!), ring = useRef<THREE.Mesh>(null!)
  const st = useRef({ lean: 0, squat: 0, look: -1, gait: 0, hy: 0, hp: 0, step: 0, sidle: 0, dip: 0, push: 0 })
  const got = useRef<(THREE.Group | null)[]>([]), rigs = useRef<(KidRig | null)[]>([])
  const wrist = useMemo(() => new THREE.Vector3(), []), grip = useMemo(() => new THREE.Vector3(), []), butt = useMemo(() => new THREE.Vector3(), [])
  const netMap = useMemo(mesh, [])

  useFrame(({ clock }, dt) => {
    const k = who ? world.kid2 : world.kid, s = st.current, t = clock.elapsedTime
    root.current.visible = k.on
    // 놀이터 모험: 손으로 잡는 아이와 채집망을 든 아이는 서로 다른 아이다
    const look = who ? 2 : kidLook.v >= 0 ? kidLook.v : k.role ? 0 : (STORY[world.mission]?.chapter ?? 0) % LOOKS.length
    if (look !== s.look) {
      skinM.color.set(LOOKS[s.look = look].skin)
      got.current.forEach((g, i) => { if (g) g.visible = i === look })
    }
    hand.current.visible = net.current.visible = pole.current.visible = shade.current.visible = ring.current.visible = false
    if (!k.on) return
    const gy = height(k.x, k.z)
    const acting = k.mode === 'hand' || k.mode === 'net' || k.mode === 'hold' || (k.mode === 'recover' && k.down > 0)
    s.lean += ((acting ? (k.tool === 'hand' ? 0.95 : 0.1 + 0.5 * k.down) : k.mode === 'watch' ? 0.7 : k.mode === 'notice' || k.mode === 'search' ? 0.3 : 0) - s.lean) * Math.min(1, dt * 4)
    // 움켜쥐고 들어 올릴 때는 손이 올라가는 만큼 일어선다
    const up = k.mode === 'hold' ? THREE.MathUtils.clamp((k.ty - world.grip.y0) / 6.5, 0, 1) : 0
    s.squat += (((acting && k.tool === 'hand') || k.mode === 'watch' ? 4.5 * (1 - up) : acting ? 1.9 * k.down : 0) - s.squat) * Math.min(1, dt * (acting && k.tool === 'net' ? 9 : 4))
    const sw = k.moving ? Math.sin(k.walk * Math.PI) : 0
    // 손으로 잡을 때: 쪼그린 아이의 팔이 닿는 곳은 발 바로 앞이다. 보이는 자리만 그만큼 다가서거나 물러서고,
    // 팔이 무릎 사이에 숨지 않게 옆으로 비켜서 뻗는 팔 쪽 무릎 바깥으로 손이 내려오게 한다
    const grab = acting && k.tool === 'hand', rr = rigs.current[s.look]
    if (!grab) { s.dip += -s.dip * Math.min(1, dt * 5); s.push += -s.push * Math.min(1, dt * 5) }
    s.step += ((grab ? THREE.MathUtils.clamp(Math.hypot(k.tx - k.x, k.tz - k.z) - 4.4, -5, 6) : 0) - s.step) * Math.min(1, dt * 5)
    s.sidle += ((grab && rr ? -rr.side * 2.3 : 0) - s.sidle) * Math.min(1, dt * 5)
    root.current.position.set(k.x + Math.sin(k.facing) * (s.step + s.push) + Math.cos(k.facing) * s.sidle, gy + Math.abs(sw) * 0.2, k.z + Math.cos(k.facing) * (s.step + s.push) - Math.sin(k.facing) * s.sidle)
    root.current.rotation.y = k.facing
    // 내려받은 아이: 무릎·팔꿈치·목까지 움직인다
    const r = rigs.current[s.look]
    if (r) {
      s.gait += ((k.moving ? 1 : 0) - s.gait) * Math.min(1, dt * 6)
      const g = s.gait, ph = k.walk * Math.PI, sn = Math.sin(ph), cs = Math.cos(ph)
      // 쪼그려 앉기 (q 0→1). 발바닥은 땅에 붙인 채 정강이가 앞으로 기울고(발목 굽힘 a),
      // 허벅지는 수평을 지나 엉덩이가 무릎보다 낮아지며(A) 발뒤꿈치 뒤로 내려앉는다. 무릎은 바깥으로 벌어지고,
      // 윗몸은 앞으로 숙여 무게가 발 위에 온다. 팔은 어깨에서 늘어뜨려 무릎 위에 얹는다.
      const q = THREE.MathUtils.smootherstep(s.squat / 4.5, 0, 1)
      const a = 0.62 * q, A = 1.95 * q
      r.root.position.set(0, r.ankle + r.shin * Math.cos(a) + r.thigh * Math.cos(A) + Math.sin(t * 1.6) * 0.06 * (1 - q), r.shin * Math.sin(a) - r.thigh * Math.sin(A) - s.lean * 1.6 * (1 - q))
      // 걸을 때 골반: 내딛는 다리 쪽으로 돌고, 든 다리 쪽이 살짝 내려가며, 몸무게는 디딘 다리 위로 옮겨 간다
      r.root.rotation.set(0, sn * 0.1 * g, -cs * 0.05 * g)
      r.root.position.x = -cs * 0.28 * g
      // 걷기: 앞으로 나가는 다리는 무릎을 접어 들고, 팔은 다리와 엇갈려 흔든다
      const legs: [THREE.Object3D, THREE.Object3D, THREE.Object3D, number][] = [[r.legL, r.kneeL, r.footL, 1], [r.legR, r.kneeR, r.footR, -1]]
      for (const [leg, knee, foot, sd] of legs) {
        const hipX = -A - sd * sn * 0.55 * g, kneeX = A + a + (0.1 + 0.85 * Math.max(0, sd * cs)) * g
        // 다리는 서로 나란히: 골반 너비에서 살짝만 벌리고 곧게 앞으로 접는다
        leg.rotation.set(hipX, 0, sd * 0.07 * q)
        knee.rotation.x = kneeX
        // 발: 쪼그리면 바닥에 붙이고, 걸을 때는 반쯤만 따라 눕힌다
        foot.rotation.x = -(hipX + kneeX) * Math.max(q, 0.5)
      }
      r.spine.rotation.set(s.lean + s.dip + 0.07 * g, -sn * 0.2 * g, cs * 0.06 * g + Math.sin(t * 1.3) * 0.015 * (1 - g))
      // 팔: 어깨에서 늘어뜨리고(몸을 숙여도 땅 쪽으로), 쪼그리면 앞으로 내밀어 아래팔을 무릎 위에 얹는다.
      // 팔꿈치는 팔이 뻗은 방향에 직각인 축으로만 접힌다 (앞으로)
      const hang = 0.68 - 0.12 * q, fwd = s.lean + 0.25 * q
      r.armL.rotation.set(sn * 0.45 * g - fwd, 0, -hang)
      r.armR.rotation.set(-sn * 0.45 * g - fwd, 0, hang)
      r.elbowL.quaternion.setFromAxisAngle(HINGE_L, 0.18 + (0.15 + 0.4 * Math.max(0, -sn)) * g + 1.0 * q)
      r.elbowR.quaternion.setFromAxisAngle(HINGE_R, 0.18 + (0.15 + 0.4 * Math.max(0, sn)) * g + 1.0 * q)
      // 머리: 몸을 숙여도 앞을 보고, 사마귀 쪽으로 돌아본다
      const dx = P.x - k.x, dz = P.z - k.z, far = Math.hypot(dx, dz)
      let yaw = far > 1 ? Math.atan2(dx, dz) - k.facing : 0
      yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw))
      const see = k.mode !== 'wander' && Math.abs(yaw) < 1.4 ? 1 : 0
      s.hy += (THREE.MathUtils.clamp(yaw, -0.9, 0.9) * see - s.hy) * Math.min(1, dt * 5)
      s.hp += ((see ? 0.3 : 0) - s.lean * 0.55 - s.hp) * Math.min(1, dt * 5)
      r.head.rotation.set(s.hp + cs * 0.03 * g, s.hy + sn * 0.2 * g, Math.sin(t * 0.9) * 0.03)
      r.apply()
    }

    if (!acting) return
    const isNet = k.tool === 'net'
    const ty = Math.max(k.ty, height(k.tx, k.tz))
    const lift = (1 - k.down) * (isNet ? 9 : 6.5)
    shade.current.visible = true
    shade.current.position.set(k.tx, height(k.tx, k.tz) + 0.06, k.tz)
    shade.current.scale.setScalar(isNet ? 2.9 : 1.25)
    ;(shade.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.42 * k.warn
    ring.current.visible = k.warn > 0.55
    ring.current.position.copy(shade.current.position).setY(shade.current.position.y + 0.02)
    ring.current.scale.setScalar((isNet ? 2.9 : 1.25) * (1 + Math.sin(t * 16) * 0.04))
    // 진짜 오른팔이 목표까지 뻗는다: 손으로 잡을 때는 손목이 큰 손의 뒤에 닿고, 채집망은 자루를 쥔다
    const par = root.current.parent!
    if (isNet) {
      net.current.visible = pole.current.visible = true
      net.current.position.set(k.tx, ty + 0.3 + lift, k.tz)
      net.current.rotation.set(0.25 * (1 - k.down), k.facing, 0)
      a.set(k.tx - Math.sin(k.facing) * 2.9, ty + 0.5 + lift, k.tz - Math.cos(k.facing) * 2.9)
      if (r) {
        // 두 손으로 자루를 쥔다: 뒷손은 배 앞, 앞손은 자루를 따라 조금 더 나간 자리
        par.worldToLocal(r.chest(wrist))
        wrist.x += Math.sin(k.facing) * 2.8; wrist.z += Math.cos(k.facing) * 2.8; wrist.y -= 3.4
        const u = b.copy(a).sub(wrist).normalize()
        grip.copy(wrist).addScaledVector(u, 2.3)
        par.localToWorld(grip); r.reach(1, grip, false); r.grip(1, 1)
        butt.copy(wrist).addScaledVector(u, -1.1)
        par.localToWorld(wrist); r.reach(0, wrist, false); r.grip(0, 1)
      } else butt.set(k.x, gy + 12, k.z)
      span(pole.current, butt, a)
    } else {
      hand.current.visible = true
      hand.current.position.set(k.tx, ty + 0.5 + lift, k.tz)
      // 움켜쥔 손: 손끝을 오므려 숙이고, 사마귀가 꿈틀댈수록 흔들린다
      const hold = k.mode === 'hold', wig = hold ? world.grip.push : 0
      hand.current.rotation.set(hold ? 0.45 + Math.sin(t * 41) * 0.1 * wig : 0, k.facing, Math.sin(t * 33) * 0.14 * wig)
      wrist.set(k.tx - Math.sin(k.facing) * 1.3, ty + 1.2 + lift, k.tz - Math.cos(k.facing) * 1.3)
      if (r) {
        // 큰 손은 실제 손목 끝에 붙인다 (닿지 않으면 손이 목표에 못 미칠 뿐, 팔에서 떨어지지 않는다)
        // 손이 목표(땅)에 못 미치면 그만큼 윗몸을 더 숙이고(dip) 앞으로 다가선다(push): 몇 프레임에 걸쳐 맞춰 간다
        a.copy(wrist)
        par.localToWorld(wrist); r.reach(0, wrist, true); par.worldToLocal(wrist)
        const short = wrist.y - a.y, far = (a.x - wrist.x) * Math.sin(k.facing) + (a.z - wrist.z) * Math.cos(k.facing)
        s.dip = THREE.MathUtils.clamp(s.dip + short * dt * 0.9, 0, 0.4)
        s.push = THREE.MathUtils.clamp(s.push + far * dt * 5, -3, 3)
        hand.current.position.set(wrist.x + Math.sin(k.facing) * 1.3, wrist.y - 0.7, wrist.z + Math.cos(k.facing) * 1.3)
      }
    }
  })

  const finger = (x: number, y: number, z: number, tilt: number, yaw: number, k: number) => (
    <group key={x} position={[x, y, z]} rotation={[tilt, yaw, 0]} scale={k}>
      <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]} material={skinM} castShadow><capsuleGeometry args={[0.3, 0.55, 5, 10]} /></mesh>
      <group position={[0, 0, 0.86]} rotation={[0.75, 0, 0]}>
        <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={skinM} castShadow><capsuleGeometry args={[0.28, 0.36, 5, 10]} /></mesh>
        <mesh position={[0, 0.22, 0.42]} scale={[0.2, 0.07, 0.24]} material={nail}><sphereGeometry args={[1, 10, 8]} /></mesh>
        <mesh position={[0, -0.2, 0.4]} scale={[0.21, 0.1, 0.26]} material={palm}><sphereGeometry args={[1, 10, 8]} /></mesh>
      </group>
    </group>
  )
  return (
    <>
      <group ref={root}>
        {LOOKS.map((L, i) => (
          <group key={i} ref={(g) => void (got.current[i] = g)} visible={false}><KidModel colors={L} ref={(r) => void (rigs.current[i] = r)} /></group>
        ))}
      </group>
      {/* 뻗은 팔과 손 */}
      <group ref={hand}>
        <mesh position={[0, 0.65, -0.4]} scale={[1.25, 0.5, 1.15]} material={skinM} castShadow><sphereGeometry args={[1, 18, 12]} /></mesh>
        {/* 사마귀는 이 손을 밑에서 올려다본다: 분홍 손바닥, 마디가 굽은 통통한 손가락, 손톱 */}
        <mesh position={[0, 0.42, -0.4]} scale={[1.02, 0.3, 0.92]} material={palm}><sphereGeometry args={[1, 16, 10]} /></mesh>
        {[-0.87, -0.29, 0.29, 0.87].map((x, i) => finger(x, 0.62, 0.5 + (i === 1 || i === 2 ? 0.14 : 0), 0.3, 0, i === 3 ? 0.85 : 1))}
        {finger(1.2, 0.55, -0.55, 0.2, 1.0, 0.95)}
      </group>
      {/* 채집망 */}
      <mesh ref={pole} castShadow><cylinderGeometry args={[0.17, 0.17, 1, 10]} /><meshStandardMaterial color="#c79a62" roughness={0.6} /></mesh>
      <group ref={net}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[2.9, 0.15, 8, 36]} /><meshStandardMaterial color="#58b368" roughness={0.5} /></mesh>
        <mesh position={[0, 2.1, 0]}><coneGeometry args={[2.9, 4.2, 28, 1, true]} /><meshBasicMaterial map={netMap} transparent opacity={0.85} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      </group>
      {/* 내려올 자리의 그림자와 테두리 */}
      <mesh ref={shade} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[1, 36]} /><meshBasicMaterial color="#1c2430" transparent opacity={0.3} depthWrite={false} /></mesh>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.9, 1, 40]} /><meshBasicMaterial color="#ff5a4a" transparent opacity={0.9} depthWrite={false} /></mesh>
    </>
  )
}
