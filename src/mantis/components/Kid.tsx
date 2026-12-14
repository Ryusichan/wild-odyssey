import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { height } from '../game/level'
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

/**
 * 공원의 아이: 사마귀 눈에는 건물만 한 거인이다. 무섭지 않게 둥글고 밝은 색으로 그린다.
 * 손이나 채집망이 내려올 자리에는 먼저 그림자가 생긴다 (world.kid.warn).
 */
export function Kid() {
  const root = useRef<THREE.Group>(null!)
  const hand = useRef<THREE.Group>(null!), net = useRef<THREE.Group>(null!), arm = useRef<THREE.Mesh>(null!), pole = useRef<THREE.Mesh>(null!), fist = useRef<THREE.Mesh>(null!)
  const shade = useRef<THREE.Mesh>(null!), ring = useRef<THREE.Mesh>(null!)
  const st = useRef({ lean: 0, squat: 0, look: -1, gait: 0, hy: 0, hp: 0 })
  const got = useRef<(THREE.Group | null)[]>([]), rigs = useRef<(KidRig | null)[]>([])
  const shoulder = useMemo(() => new THREE.Vector3(), [])
  const netMap = useMemo(mesh, [])

  useFrame(({ clock }, dt) => {
    const k = world.kid, s = st.current, t = clock.elapsedTime
    root.current.visible = k.on
    const look = kidLook.v >= 0 ? kidLook.v : (STORY[world.mission]?.chapter ?? 0) % LOOKS.length
    if (look !== s.look) {
      skin.color.set(LOOKS[s.look = look].skin)
      got.current.forEach((g, i) => { if (g) g.visible = i === look })
    }
    hand.current.visible = net.current.visible = arm.current.visible = pole.current.visible = fist.current.visible = shade.current.visible = ring.current.visible = false
    if (!k.on) return
    const gy = height(k.x, k.z)
    const acting = k.mode === 'hand' || k.mode === 'net' || (k.mode === 'recover' && k.down > 0)
    s.lean += ((acting ? (k.tool === 'hand' ? 0.95 : 0.45) : k.mode === 'watch' ? 0.7 : k.mode === 'notice' || k.mode === 'search' ? 0.3 : 0) - s.lean) * Math.min(1, dt * 4)
    s.squat += (((acting && k.tool === 'hand') || k.mode === 'watch' ? 4.5 : 0) - s.squat) * Math.min(1, dt * 4)
    const sw = k.moving ? Math.sin(k.walk * Math.PI) : 0
    root.current.position.set(k.x, gy + Math.abs(sw) * 0.2, k.z)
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
      r.root.rotation.y = sn * 0.1 * g
      // 걷기: 앞으로 나가는 다리는 무릎을 접어 들고, 팔은 다리와 엇갈려 흔든다
      const legs: [THREE.Object3D, THREE.Object3D, THREE.Object3D, number][] = [[r.legL, r.kneeL, r.footL, 1], [r.legR, r.kneeR, r.footR, -1]]
      for (const [leg, knee, foot, sd] of legs) {
        const hipX = -A - sd * sn * 0.55 * g, kneeX = A + a + (0.1 + 0.85 * Math.max(0, sd * cs)) * g
        leg.rotation.set(hipX, sd * 0.42 * q, 0)
        knee.rotation.x = kneeX
        // 발: 쪼그리면 바닥에 붙이고, 걸을 때는 반쯤만 따라 눕힌다
        foot.rotation.x = -(hipX + kneeX) * Math.max(q, 0.5)
      }
      r.spine.rotation.set(s.lean + 0.07 * g, -sn * 0.2 * g, Math.sin(t * 1.3) * 0.015)
      // 팔: 어깨에서 늘어뜨리고(몸을 숙여도 땅 쪽으로), 쪼그리면 앞으로 내밀어 아래팔을 무릎 위에 얹는다.
      // 팔꿈치는 팔이 뻗은 방향에 직각인 축으로만 접힌다 (앞으로)
      const hang = 0.68 - 0.12 * q, fwd = s.lean + 0.25 * q
      r.armL.rotation.set(sn * 0.45 * g - fwd, 0, -hang)
      r.armR.rotation.set(-sn * 0.45 * g - fwd, 0, hang)
      r.elbowL.quaternion.setFromAxisAngle(HINGE_L, 0.18 + (0.15 + 0.4 * Math.max(0, -sn)) * g + 1.0 * q)
      r.elbowR.quaternion.setFromAxisAngle(HINGE_R, 0.18 + (0.15 + 0.4 * Math.max(0, sn)) * g + 1.0 * q)
      r.armR.scale.setScalar(acting ? 0.01 : 1)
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
    // 어깨의 자리 (몸을 숙인 만큼 앞으로 나온다)
    shoulder.set(k.x + Math.sin(k.facing) * (1 + 5 * s.lean) + Math.cos(k.facing) * 2.4, gy + 15.5 - s.squat - 4 * s.lean, k.z + Math.cos(k.facing) * (1 + 5 * s.lean) - Math.sin(k.facing) * 2.4)
    const lift = (1 - k.down) * (isNet ? 9 : 6.5)
    shade.current.visible = true
    shade.current.position.set(k.tx, height(k.tx, k.tz) + 0.06, k.tz)
    shade.current.scale.setScalar(isNet ? 2.9 : 1.25)
    ;(shade.current.material as THREE.MeshBasicMaterial).opacity = 0.16 + 0.42 * k.warn
    ring.current.visible = k.warn > 0.55
    ring.current.position.copy(shade.current.position).setY(shade.current.position.y + 0.02)
    ring.current.scale.setScalar((isNet ? 2.9 : 1.25) * (1 + Math.sin(t * 16) * 0.04))
    if (isNet) {
      net.current.visible = pole.current.visible = fist.current.visible = true
      net.current.position.set(k.tx, ty + 0.3 + lift, k.tz)
      net.current.rotation.set(0.25 * (1 - k.down), k.facing, 0)
      span(pole.current, shoulder, a.set(k.tx - Math.sin(k.facing) * 2.9, ty + 0.5 + lift, k.tz - Math.cos(k.facing) * 2.9))
      fist.current.position.copy(shoulder)
    } else {
      hand.current.visible = arm.current.visible = true
      hand.current.position.set(k.tx, ty + 0.5 + lift, k.tz)
      hand.current.rotation.set(0, k.facing, 0)
      span(arm.current, shoulder, a.set(k.tx - Math.sin(k.facing) * 1.2, ty + 1.3 + lift, k.tz - Math.cos(k.facing) * 1.2))
    }
  })

  const finger = (x: number, y: number, z: number, tilt: number, yaw: number, k: number) => (
    <group key={x} position={[x, y, z]} rotation={[tilt, yaw, 0]} scale={k}>
      <mesh position={[0, 0, 0.42]} rotation={[Math.PI / 2, 0, 0]} material={skin} castShadow><capsuleGeometry args={[0.3, 0.55, 5, 10]} /></mesh>
      <group position={[0, 0, 0.86]} rotation={[0.75, 0, 0]}>
        <mesh position={[0, 0, 0.3]} rotation={[Math.PI / 2, 0, 0]} material={skin} castShadow><capsuleGeometry args={[0.28, 0.36, 5, 10]} /></mesh>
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
      <mesh ref={arm} material={skin} castShadow><cylinderGeometry args={[0.6, 0.72, 1, 12]} /></mesh>
      <mesh ref={fist} material={skin}><sphereGeometry args={[0.9, 12, 9]} /></mesh>
      <group ref={hand}>
        <mesh position={[0, 0.65, -0.4]} scale={[1.25, 0.5, 1.15]} material={skin} castShadow><sphereGeometry args={[1, 18, 12]} /></mesh>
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
