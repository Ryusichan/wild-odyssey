// 숲의 화면을 다듬는 것들: 해 빛무리, 보조 빛, 이슬·눈 반짝임, 강물 윤슬, 달리기 흙먼지, 물 튀김과 물결
// 모두 world 를 읽어서 그리기만 한다 (게임 규칙에는 관여하지 않는다)
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WATER, height, riverX } from '../game/terrain'
import { bear, player, world } from '../game/world'
import { emit, flush, makeGlitter, makePool, paint, pointScale, rnd, softDot, sparkle } from '../../shared/fx'

/** 해가 떠 있는 방향 (Rig 의 그림자 조명도 이 방향에서 비춘다) */
export const SUN_OFFSET: [number, number, number] = [16, 21, 10]
const SUN_DIR = new THREE.Vector3(...SUN_OFFSET).normalize()
const SUN_COLOR = { spring: '#fff2cf', autumn: '#ffcf8a', winter: '#eef4ff' }

// ── 해 빛무리: 해가 있는 쪽 하늘이 넓게 번진다 ──
function SunGlow() {
  const ref = useRef<THREE.Mesh>(null!)
  const tex = useMemo(() => paint((c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.06, 'rgba(255,255,255,0.95)'); g.addColorStop(0.12, 'rgba(255,255,255,0.4)')
    g.addColorStop(0.4, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.fillRect(0, 0, s, s)
  }), [])
  useFrame(({ camera }) => {
    const m = ref.current
    m.position.copy(camera.position).addScaledVector(SUN_DIR, 390)
    m.quaternion.copy(camera.quaternion)
    const mat = m.material as THREE.MeshBasicMaterial
    // 밤에는 같은 자리에 달이 뜬다. 폭우에는 구름에 가려진다
    mat.color.set(world.sky === 'night' ? '#dfe8ff' : SUN_COLOR[world.season])
    // 냄새를 맡는 동안은 세상이 어두워지므로 해도 숨는다
    mat.opacity += ((world.scent ? 0.15 : world.sky === 'storm' ? 0.08 : world.sky === 'night' ? 0.5 : world.season === 'winter' ? 0.6 : 0.9) - mat.opacity) * 0.15
  })
  return (
    <mesh ref={ref} renderOrder={-9} frustumCulled={false}>
      <planeGeometry args={[330, 330]} />
      <meshBasicMaterial map={tex} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
    </mesh>
  )
}

/** 해 반대쪽에서 들어오는 하늘빛: 나무 그늘과 곰의 등이 까맣게 죽지 않는다 */
function FillLight() {
  const ref = useRef<THREE.DirectionalLight>(null!)
  useFrame(() => {
    const want = world.scent ? 0.1 : world.sky !== 'day' ? 0.22 : world.season === 'winter' ? 0.5 : 0.42
    ref.current.intensity += (want - ref.current.intensity) * 0.15
  })
  return <directionalLight ref={ref} position={[-SUN_OFFSET[0], 10, -SUN_OFFSET[2]]} color="#a9cdf5" intensity={0.4} />
}

// ── 풀잎 이슬·눈 반짝임: 지형 재질에 덧붙이는 셰이더 ──
const glitter = makeGlitter(0.6)
export const groundGlitter = glitter.patch
function GlitterAmount() {
  useFrame(() => {
    // 겨울 눈밭은 또렷하게, 봄 풀밭의 이슬은 은은하게
    const want = world.scent ? 0 : world.season === 'winter' ? 1 : world.season === 'spring' ? 0.2 : 0.12
    glitter.amount.value += (want - glitter.amount.value) * 0.1
  })
  return null
}

// ── 윤슬: 강물 위에서 햇빛이 반짝였다 사라진다 ──
function WaterGlints() {
  const pool = useMemo(() => makePool(130, sparkle(), THREE.AdditiveBlending, 38), [])
  const col = useRef(new THREE.Color()).current
  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    col.set(SUN_COLOR[world.season])
    const amount = world.scent ? 0.2 : world.sky === 'storm' ? 0.15 : world.sky === 'night' ? 0.5 : 1
    for (let i = 0; i < pool.n; i++) {
      pool.life[i] -= dt
      if (pool.life[i] <= 0) {
        // 대부분은 강줄기를 따라, 나머지는 곰 둘레의 물 어디서나
        let x: number, z: number
        if (i % 3) { z = player.z + rnd(-55, 55); x = riverX(z) + rnd(-9, 9) }
        else { const a = Math.random() * Math.PI * 2, r = 4 + Math.sqrt(Math.random()) * 50; x = player.x + Math.cos(a) * r; z = player.z + Math.sin(a) * r }
        pool.life[i] = pool.span[i] = rnd(0.5, 1.4)
        pool.pos.set([x, height(x, z) < WATER - 0.25 ? WATER + 0.05 : -999, z], i * 3)
        pool.base[i] = rnd(0.25, 0.6)
        pool.tint.set([col.r, col.g, col.b, 0], i * 4)
      }
      const k = Math.sin((1 - pool.life[i] / pool.span[i]) * Math.PI)
      pool.size[i] = pool.base[i] * (0.4 + 0.6 * k)
      pool.tint[i * 4 + 3] = k * 0.9 * amount
    }
    flush(pool, pointScale(gl, camera))
  })
  return <points geometry={pool.geo} material={pool.mat} frustumCulled={false} />
}

// ── 발밑: 달리면 흙먼지(겨울에는 눈)가 일고, 물에서는 물방울이 튀고 물결이 퍼진다 ──
const DUST = { spring: [0.74, 0.66, 0.5], autumn: [0.78, 0.63, 0.42], winter: [0.9, 0.95, 1] }
const FLECK = {
  spring: [[0.45, 0.72, 0.3], [0.62, 0.82, 0.38], [0.5, 0.42, 0.28]],
  autumn: [[0.88, 0.5, 0.16], [0.82, 0.3, 0.14], [0.7, 0.58, 0.25]],
  winter: [[1, 1, 1], [0.6, 0.86, 1], [1, 1, 1]],
}
const RIPPLES = 16
function Footfalls() {
  const puffs = useMemo(() => makePool(110, softDot(), THREE.NormalBlending, 120), [])
  const flecks = useMemo(() => makePool(260, softDot(), THREE.NormalBlending, 22), [])
  const drops = useMemo(() => makePool(260, softDot(), THREE.NormalBlending, 26), [])
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const ring = useRef(Array.from({ length: RIPPLES }, () => ({ x: 0, z: 0, t: 1, s: 1 }))).current
  const nextRing = useRef(0)
  const carry = useRef(0), wet = useRef(0), ringT = useRef(0)
  const wasGround = useRef(true), wasWet = useRef(false), fallV = useRef(0)
  const seenSplash = useRef(world.fxSplash)

  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const P = player
    const season = world.season
    const size = bear().scale
    const ground = height(P.x, P.z)
    const inWater = ground < WATER - 0.05 && P.y < WATER + 0.4
    const sp = Math.max(P.speed, 0.01), fx = P.vx / sp, fz = P.vz / sp
    const ripple = (x: number, z: number, s: number) => {
      const r = ring[(nextRing.current = (nextRing.current + 1) % RIPPLES)]
      r.x = x; r.z = z; r.t = 0; r.s = s
    }
    const dust = (n: number, spread: number, lift: number) => {
      const d = DUST[season]
      for (let j = 0; j < n; j++)
        emit(puffs, P.x - fx * 0.5 * size + rnd(-spread, spread), P.y + 0.15, P.z - fz * 0.5 * size + rnd(-spread, spread),
          -fx * rnd(0, 1.2) + rnd(-0.5, 0.5), rnd(0.3, 1) * lift, -fz * rnd(0, 1.2) + rnd(-0.5, 0.5), rnd(0.6, 1.2), rnd(0.5, 0.9) * size, d[0], d[1], d[2])
    }
    const fleck = (n: number, kick: number) => {
      for (let j = 0; j < n; j++) {
        const t = FLECK[season][(Math.random() * 3) | 0], a = Math.random() * Math.PI * 2, out = rnd(0.5, 2.4) * kick
        emit(flecks, P.x + rnd(-0.3, 0.3) * size, P.y + 0.1, P.z + rnd(-0.3, 0.3) * size, Math.cos(a) * out - fx * 1.5, rnd(1.5, 4) * kick, Math.sin(a) * out - fz * 1.5, rnd(0.5, 1), rnd(0.07, 0.15), t[0], t[1], t[2])
      }
    }
    const splash = (n: number, kick: number) => {
      for (let j = 0; j < n; j++) {
        const a = Math.random() * Math.PI * 2, out = rnd(0.5, 2.6) * kick
        emit(drops, P.x + Math.cos(a) * 0.4 * size, WATER + 0.05, P.z + Math.sin(a) * 0.4 * size, Math.cos(a) * out + P.vx * 0.3, rnd(2, 5.5) * kick, Math.sin(a) * out + P.vz * 0.3, rnd(0.45, 0.9), rnd(0.08, 0.2), 0.86, 0.95, 1)
      }
    }

    if (inWater) {
      // 물을 헤치고 가는 동안: 물방울이 튀고 물결이 뒤로 남는다
      if (P.speed > 1.2) {
        wet.current += dt * Math.min(40, P.speed * 5)
        const n = Math.floor(wet.current)
        wet.current -= n
        splash(n, 0.55 + Math.min(0.5, P.speed * 0.05))
      }
      ringT.current -= dt * (0.6 + P.speed * 0.5)
      if (ringT.current <= 0) { ringT.current = 0.5; ripple(P.x, P.z, size * (P.speed > 1 ? 1.1 : 0.7)) }
    } else if (P.grounded && P.speed > bear().walk * 1.15) {
      // 달릴 때: 뒷발에서 흙먼지가 피고 풀잎·낙엽·눈 부스러기가 튄다
      carry.current += dt * P.speed * 0.9
      const n = Math.floor(carry.current)
      carry.current -= n
      fleck(n, 0.8)
      if (Math.random() < dt * (3 + P.speed * 0.6)) dust(1, 0.25, 1)
    }
    // 뛰었다가 내려앉으면 한 번 크게: 땅에서는 먼지, 물에서는 물보라
    const down = P.grounded || P.swimming
    if (down && !wasGround.current && fallV.current < -4) {
      const hit = Math.min(1.5, -fallV.current / 9)
      if (inWater) { splash(40 * hit, 1.1 * hit); ripple(P.x, P.z, size * 1.6); ripple(P.x, P.z, size * 0.9) }
      else { fleck(22 * hit, 1.1 * hit); dust(8, 0.5 * size, 0.6) }
    }
    // 물장구: 앞발로 물을 치거나 얕은 물에 뛰어들면 물보라가 크게 인다
    if (world.fxSplash !== seenSplash.current) { seenSplash.current = world.fxSplash; splash(46, 1.25); ripple(P.x, P.z, size * 1.5); ripple(P.x, P.z, size * 0.8) }
    // 걸어서 물에 들어가거나 나올 때
    if (inWater !== wasWet.current && P.speed > 2) { splash(18, 0.8); if (inWater) ripple(P.x, P.z, size * 1.3) }
    wasGround.current = down
    wasWet.current = inWater
    fallV.current = P.vy

    for (let i = 0; i < puffs.n; i++) {
      if (puffs.life[i] <= 0) continue
      const k = i * 3
      puffs.life[i] -= dt
      if (puffs.life[i] <= 0) { puffs.pos[k + 1] = -999; puffs.size[i] = 0; continue }
      const slow = 1 - 2 * dt
      puffs.vel[k] *= slow; puffs.vel[k + 2] *= slow
      puffs.pos[k] += puffs.vel[k] * dt; puffs.pos[k + 1] += puffs.vel[k + 1] * dt; puffs.pos[k + 2] += puffs.vel[k + 2] * dt
      const f = puffs.life[i] / puffs.span[i]
      puffs.size[i] = puffs.base[i] * (1 + (1 - f) * 1.8)
      puffs.tint[i * 4 + 3] = 0.3 * Math.sin(f * Math.PI)
    }
    for (const p of [flecks, drops]) {
      for (let i = 0; i < p.n; i++) {
        if (p.life[i] <= 0) continue
        const k = i * 3
        p.life[i] -= dt
        p.vel[k + 1] -= 11 * dt
        p.pos[k] += p.vel[k] * dt; p.pos[k + 1] += p.vel[k + 1] * dt; p.pos[k + 2] += p.vel[k + 2] * dt
        // 땅이나 물에 닿으면 사라진다
        if (p.life[i] <= 0 || (p.vel[k + 1] < 0 && p.pos[k + 1] < Math.max(WATER, P.y - 0.3))) { p.life[i] = 0; p.pos[k + 1] = -999; p.size[i] = 0; continue }
        p.size[i] = p.base[i]
        p.tint[i * 4 + 3] = Math.min(1, (p.life[i] / p.span[i]) * 3) * 0.95
      }
    }
    const s = pointScale(gl, camera)
    flush(puffs, s); flush(flecks, s); flush(drops, s)

    // 물결 고리: 퍼지면서 옅어진다
    const dim = world.scent ? 0.3 : 1
    ring.forEach((r, i) => {
      if (r.t < 1) r.t = Math.min(1, r.t + dt * 0.75)
      const m = rings.current[i]
      if (!m) return
      m.visible = r.t < 1
      m.position.set(r.x, WATER + 0.03, r.z)
      m.scale.setScalar(r.s * (0.5 + r.t * 3.2))
      ;(m.material as THREE.MeshBasicMaterial).opacity = (1 - r.t) * (1 - r.t) * 0.4 * dim
    })
  })

  return (
    <>
      <points geometry={puffs.geo} material={puffs.mat} frustumCulled={false} />
      <points geometry={flecks.geo} material={flecks.mat} frustumCulled={false} renderOrder={2} />
      <points geometry={drops.geo} material={drops.mat} frustumCulled={false} renderOrder={2} />
      {ring.map((_, i) => (
        <mesh key={i} ref={(el) => void (rings.current[i] = el)} rotation-x={-Math.PI / 2} visible={false} renderOrder={1}>
          <ringGeometry args={[0.93, 1, 40]} />
          <meshBasicMaterial color="#eaf7ff" transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </>
  )
}

export function Polish() {
  return (
    <>
      <SunGlow />
      <FillLight />
      <GlitterAmount />
      <WaterGlints />
      <Footfalls />
    </>
  )
}
