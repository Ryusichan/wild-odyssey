import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { FX } from '../game/level'
import { WHEEL, walkSign, type Field } from '../game/fields'
import { fw, traffic } from '../game/fieldsim'
import { world } from '../game/world'
import { seeThrough } from '../../shared/fx'
import { ball } from './Garden'
import { KidModel, type KidColors, type KidRig } from './KidModel'
import { sit } from './Kid'
import { at, dye, merge } from './shape'
import { carGeo, riderGeo, spokeGeo, wheelGeo } from './fieldgeo'
import { tube } from './shapes'
import { owlGeo, owlWingGeo, zTex } from './critters'

// 작은 맵의 큰 것들: 카페 손님, 자전거와 차, 신호등, 잠든 부엉이
const body = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 })
seeThrough(body)
type G = THREE.Group | null

/** 카페 의자에 앉은 사람들: 발이 들리면 그 자리에 그림자가 지고, 곧 쿵 내려온다 */
const GUESTS: KidColors[] = [
  { skin: '#f1c9a5', shirt: '#7fa7c9', shorts: '#4a5a6b', shoe: '#e8503a', hair: '#3a2a20', bun: false, plain: true },
  { skin: '#d9a57c', shirt: '#f0b878', shorts: '#5c4d6b', shoe: '#3a6fd8', hair: '#2e2420', bun: true, plain: true },
  { skin: '#f6c9a4', shirt: '#9bbf8a', shorts: '#3b4a6b', shoe: '#f4f1ea', hair: '#8a5a36', bun: true, plain: true },
]
/** 정강이를 의자 쪽으로 당긴 각 */
const BACK = 0.32
export function Guests({ f }: { f: Field }) {
  const rigs = useRef<(KidRig | null)[]>([]), seats = useRef<G[]>([]), shade = useRef<(THREE.Mesh | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    f.sitters!.forEach(([, , d], i) => {
      const r = rigs.current[i]
      if (!r) return
      // 신발 바닥이 마루에 닿는 크기로 앉힌다 (엉덩이는 자리 위 1.5, 정강이는 곧게 아래로)
      const seat = seats.current[i]
      if (seat) { seat.scale.setScalar(9.2 / (r.thigh * Math.cos(1.5) + r.shin * Math.cos(BACK) + r.ankle - 1.5)); }
      sit(r, 0, 0, 0, 0.1)
      // 두 손은 무릎 위에 얹는다
      r.armL.rotation.set(-0.5, 0, -0.62); r.armR.rotation.set(-0.5, 0, 0.62)
      // 든 만큼 무릎을 들어 올린다. d > 0 이면 왼다리(+x)가 -z 쪽(첫 번째 발)이다
      const legs: [THREE.Object3D, THREE.Object3D, number][] = [[r.legL, r.kneeL, d > 0 ? 0 : 1], [r.legR, r.kneeR, d > 0 ? 1 : 0]]
      for (const [leg, knee, n] of legs) { const up = (fw.taps[i * 2 + n]?.up ?? 0) / 2; leg.rotation.x = -1.5 - 0.17 * up; knee.rotation.x = 1.45 + BACK + 0.17 * up }
      r.footL.rotation.x = r.footR.rotation.x = 0.05 - BACK
      r.head.rotation.set(0.12 + 0.05 * Math.sin(t * 0.7 + i), 0.5 * Math.sin(t * 0.3 + i * 2), 0); r.head.scale.setScalar(0.74)
      r.apply()
    })
    f.taps!.forEach((_, i) => {
      const s = shade.current[i], q = fw.taps[i]
      if (!s || !q) return
      s.visible = !q.down; (s.material as THREE.MeshBasicMaterial).opacity = 0.15 + 0.45 * q.k; s.scale.set(2.7 - 0.3 * q.k, 5.2 - 0.4 * q.k, 1)
    })
  })
  return (
    <>
      {f.sitters!.map(([x, z, d], i) => <group key={i} ref={(m) => void (seats.current[i] = m)} position={[FX + x - d * 2.8, 10.2, z]} rotation={[0, (d * Math.PI) / 2, 0]}><KidModel colors={GUESTS[i]} ref={(r) => void (rigs.current[i] = r)} /></group>)}
      {f.taps!.map((p, i) => <mesh key={i} ref={(m) => void (shade.current[i] = m)} position={[FX + p.x, 1.05, p.z]} rotation={[-Math.PI / 2, 0, p.face]} visible={false}><circleGeometry args={[1, 28]} /><meshBasicMaterial color="#1c2430" transparent opacity={0.3} depthWrite={false} /></mesh>)}
    </>
  )
}

/** 자전거와 작은 차: 차선마다 몇 대를 돌려 쓴다 */
const SHOW = new URLSearchParams(location.search).get('show') === 'ride'
const CARS = ['#ffd35c', '#7fd6c0', '#ff9a8a', '#9cbcf2'], SHIRT = ['#f0786a', '#58b368', '#ffa94d', '#b197fc'], FRAME = ['#5ab0e8', '#ffb3c7', '#7fd6b4', '#ffd257'], POOL = 3
export function Traffic({ f }: { f: Field }) {
  const g = useRef<G[]>([]), wheels = useRef<G[]>([]), legs = useRef<G[]>([]), skins = useRef<(THREE.Mesh | null)[]>([])
  const lanes = f.lanes!, car = lanes[0].k === 'car', width = lanes[0].w
  const bodies = useMemo(() => (car ? CARS.map(carGeo) : SHIRT.map((c, i) => riderGeo(c, FRAME[i]))), [car])
  const wheel = useMemo(() => (car ? wheelGeo(WHEEL.car.r, width, '#f4f1ea') : spokeGeo(WHEEL.bike.r)), [car, width])
  const leg = useMemo(() => merge([dye(tube([[0, 0, 0], [0, -14, 8]], 3, 12, 2.4), '#3b4a6b'), dye(tube([[0, -14, 8], [0, -28, 1]], 2.2, 10, 1.6), '#f1c9a5'), dye(ball(1, 14), '#ffffff', at(0, -29.5, 3.2, 0, 0, 0, 2, 1.7, 4.2))]), [])
  useEffect(() => () => { bodies.forEach((b) => b.dispose()); wheel.dispose(); leg.dispose() }, [bodies, wheel, leg])
  useFrame(() => lanes.forEach((l, j) => {
    // ?show=ride 는 차와 자전거를 건널목 곁에 세워 둔다 (모습 점검용)
    const list = SHOW ? (car ? traffic(l, 15.5) : [{ z: (j % 2 ? -1 : 1) * 14, id: j }]) : traffic(l, world.t), cx = (l.tracks[0] + l.tracks[l.tracks.length - 1]) / 2, gy = f.ground(cx, 0), K = WHEEL[l.k]
    for (let i = 0; i < POOL; i++) {
      const n = j * POOL + i, m = g.current[n], c = list[i]
      if (!m) continue
      m.visible = !!c
      if (!c) continue
      m.position.set(FX + cx, gy, c.z); m.rotation.y = l.dir > 0 ? 0 : Math.PI
      const s = skins.current[n]
      if (s) s.geometry = bodies[Math.abs(c.id + j) % bodies.length]
      const spin = (c.z * l.dir) / K.r
      for (let k = 0; k < 4; k++) { const w = wheels.current[n * 4 + k]; if (w) w.rotation.x = spin }
      for (let k = 0; k < 2; k++) { const q = legs.current[n * 2 + k], a = spin * 0.8 + k * Math.PI; if (q) { q.position.set(k ? 3 : -3, 41 + Math.sin(a) * 1.2, -28 + Math.cos(a) * 1.6); q.rotation.x = -0.34 + Math.sin(a) * 0.34 } }
    }
  }))
  return <>{lanes.flatMap((l, j) => Array.from({ length: POOL }, (_, i) => {
    const n = j * POOL + i, K = WHEEL[l.k], half = (l.tracks[l.tracks.length - 1] - l.tracks[0]) / 2
    const spots: [number, number][] = car ? [[-half, 0], [half, 0], [-half, -K.base], [half, -K.base]] : [[0, 0], [0, -K.base]]
    return (
      <group key={n} ref={(m) => void (g.current[n] = m)} visible={false}>
        <mesh ref={(m) => void (skins.current[n] = m)} geometry={bodies[0]} material={body} castShadow />
        {spots.map(([x, z], k) => <group key={k} ref={(m) => void (wheels.current[n * 4 + k] = m)} position={[x, K.r, z]}><mesh geometry={wheel} material={body} castShadow /></group>)}
        {!car && [0, 1].map((k) => <group key={k} ref={(m) => void (legs.current[n * 2 + k] = m)}><mesh geometry={leg} material={body} castShadow /></group>)}
        <mesh position={[0, 0.07, -K.base / 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={car ? [26, 92] : [4, 62]} /><meshBasicMaterial color="#000000" transparent opacity={0.28} depthWrite={false} /></mesh>
      </group>
    )
  }))}</>
}

/** 신호등: 기둥의 등과, 보도 끝 바닥에 켜지는 빛 띠 (낮은 눈높이에서도 보인다) */
const RED = new THREE.Color('#ff4a3a'), GREEN = new THREE.Color('#3fe07a'), OFF = new THREE.Color('#2c3236')
export function Signal({ f }: { f: Field }) {
  const [red, green, strip] = useMemo(() => [0, 1, 2].map(() => new THREE.MeshBasicMaterial()), [])
  useFrame(() => {
    const go = walkSign(world.t), blink = go && world.t % 22 > 18 && Math.floor(world.t * 3) % 2 === 0
    red.color.copy(go ? OFF : RED); green.color.copy(go && !blink ? GREEN : OFF); strip.color.copy(go ? (blink ? OFF : GREEN) : RED)
  })
  return (
    <>
      {f.signal!.map((s, i) => (
        <group key={i} position={[FX + s.x, f.ground(s.x, s.z), s.z]}>
          {[-1, 1].map((q) => (
            <group key={q} position={[q * 1.7, 17, 0]} rotation={[0, (q * Math.PI) / 2, 0]}>
              <mesh castShadow><capsuleGeometry args={[2, 4, 8, 18]} /><meshStandardMaterial color="#39434a" roughness={0.5} /></mesh>
              <mesh position={[0, 2, 1.5]} material={red}><sphereGeometry args={[1.35, 20, 14]} /></mesh>
              <mesh position={[0, -1.6, 1.5]} material={green}><sphereGeometry args={[1.35, 20, 14]} /></mesh>
            </group>
          ))}
        </group>
      ))}
      {[17.2, 47.8, 54.2, 84.8].map((x) => <mesh key={x} position={[FX + x, f.ground(x, 0) + 0.06, 0]} material={strip}><boxGeometry args={[0.5, 0.12, 20]} /></mesh>)}
    </>
  )
}

/** 가지에서 잠든 부엉이: 눈을 감고 숨을 쉬며 Z 가 떠오른다. 시끄러우면 뒤척이다 눈을 번쩍 뜨고 날개를 퍼덕인다. 나무에는 배지가 있는 구멍이 있다 */
const owlMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: '#3a2c22', emissiveIntensity: 0.6 })
export function Sleeper({ f }: { f: Field }) {
  const s = f.sleeper!, g = useRef<THREE.Group>(null!), open = useRef<THREE.Group>(null!), shut = useRef<THREE.Group>(null!), wings = useRef<G[]>([]), zs = useRef<(THREE.Sprite | null)[]>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, w = fw.owl, stir = Math.min(1, w.noise), awake = w.flap > 0 || stir > 0.75
    g.current.scale.set(1 + Math.sin(t * 1.4) * 0.015, 1 + Math.sin(t * 1.4) * 0.025, 1 + Math.sin(t * 1.4) * 0.015)
    g.current.rotation.z = Math.sin(t * 17) * 0.05 * stir + (awake ? 0 : Math.sin(t * 0.7) * 0.04)
    g.current.rotation.x = awake ? 0 : 0.08
    open.current.visible = awake; shut.current.visible = !awake
    const flap = w.flap > 0 ? 1.1 + Math.sin(t * 26) * 0.9 : 0.05 + 0.3 * stir * Math.abs(Math.sin(t * 9))
    wings.current.forEach((q, i) => { if (q) q.rotation.z = (i ? -1 : 1) * flap })
    zs.current.forEach((q, i) => {
      if (!q) return
      const u = (t * 0.32 + i / 3) % 1
      q.visible = !awake && stir < 0.3
      q.position.set(1.4 + u * 1.2 + Math.sin(u * 6 + i) * 0.25, 6.6 + u * 2.4, 0.6); q.scale.setScalar(0.5 + u * 0.7); q.material.opacity = Math.sin(u * Math.PI)
    })
  })
  const tr = f.rocks![0], hz = 1.2, hx = Math.sqrt(Math.max(0, tr.r * tr.r - hz * hz))
  return (
    <>
      <group position={[FX + s.x, s.y, s.z]} rotation={[0, -Math.PI / 2, 0]}>
        <group ref={g}>
          <mesh geometry={owlGeo()} material={owlMat} castShadow receiveShadow />
          {[1, -1].map((k, i) => <group key={k} ref={(m) => void (wings.current[i] = m)} position={[1.8 * k, 3.4, -0.1]} scale={[k, 1, 1]}><mesh geometry={owlWingGeo()} material={owlMat} castShadow /></group>)}
          {/* 부리와 발 */}
          <mesh position={[0, 4.05, 1.85]} rotation={[1.9, 0, 0]}><coneGeometry args={[0.24, 0.6, 14]} /><meshStandardMaterial color="#f2a43c" roughness={0.4} /></mesh>
          {[1, -1].map((k) => [-0.22, 0, 0.22].map((a) => <mesh key={`${k}${a}`} position={[0.65 * k + a, 0.05, 1.05]} scale={[1, 0.7, 1.4]}><sphereGeometry args={[0.14, 10, 8]} /><meshStandardMaterial color="#f2a43c" roughness={0.5} /></mesh>))}
          {/* 감은 눈: 웃는 듯한 곡선 */}
          <group ref={shut}>{[1, -1].map((k) => <mesh key={k} position={[0.66 * k, 4.5, 1.6]} rotation={[0, 0.3 * k, Math.PI]}><torusGeometry args={[0.3, 0.07, 8, 20, Math.PI]} /><meshBasicMaterial color="#3a2a20" /></mesh>)}</group>
          {/* 뜬 눈: 크고 동그랗다 */}
          <group ref={open} visible={false}>
            {[1, -1].map((k) => (
              <group key={k} position={[0.66 * k, 4.55, 1.5]} rotation={[0, 0.3 * k, 0]}>
                <mesh scale={[1, 1, 0.45]}><sphereGeometry args={[0.6, 22, 16]} /><meshStandardMaterial color="#ffd54a" roughness={0.2} /></mesh>
                <mesh position={[0, 0, 0.18]} scale={[1, 1, 0.4]}><sphereGeometry args={[0.38, 18, 12]} /><meshBasicMaterial color="#1d1a18" /></mesh>
                <mesh position={[0.12 * k, 0.15, 0.34]}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
              </group>
            ))}
          </group>
        </group>
        {[0, 1, 2].map((i) => <sprite key={i} ref={(q) => void (zs.current[i] = q)}><spriteMaterial map={zTex()} transparent depthWrite={false} /></sprite>)}
      </group>
      <group position={[FX + tr.x + hx - 0.02, 19.3, tr.z + hz]} rotation={[0, Math.PI / 2 - Math.asin(hz / tr.r), 0]}>
        <mesh scale={[0.95, 1.25, 0.22]}><sphereGeometry args={[1, 24, 16]} /><meshBasicMaterial color="#17100b" /></mesh>
        <mesh scale={[1, 1.3, 1]}><torusGeometry args={[1, 0.2, 10, 32]} /><meshStandardMaterial color="#7d5c40" roughness={1} /></mesh>
      </group>
    </>
  )
}
