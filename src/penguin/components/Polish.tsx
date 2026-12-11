// 펭귄 맵의 분위기를 살리는 것들: 하늘과 해 빛무리, 보조 빛, 눈 반짝임, 미끄럼 눈가루, 윤슬, 잠수 공기방울
// 모두 world 를 읽어서 그리기만 한다 (게임 규칙에는 관여하지 않는다)
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WATER, height } from '../game/terrain'
import { player, world } from '../game/world'
import { STAGES } from '../game/stages'
import { touch } from '../game/input'
import { bubbleTex, emit, flush, makeGlitter, makePool, pointScale, rnd, softDot, sparkle } from '../../shared/fx'

export { softDot }

/** 해가 떠 있는 방향 (Rig 의 그림자 조명도 이 방향에서 비춘다) */
export const SUN_OFFSET: [number, number, number] = [20, 17, -15]
const SUN_DIR = new THREE.Vector3(...SUN_OFFSET).normalize()

/** 점검용: 주소에 ?slide 를 붙이면 앞으로 계속 미끄러진다 */
const AUTO_SLIDE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('slide')

// ── 하늘: 지평선은 안개 색, 위로 갈수록 깊어지고, 해 둘레가 밝게 번진다 ──
const DAY_TOP = new THREE.Color('#3f84dc'), NIGHT_TOP = new THREE.Color('#040818')
function SkyDome() {
  const ref = useRef<THREE.Mesh>(null!)
  const mat = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { horizon: { value: new THREE.Color() }, top: { value: new THREE.Color() }, sunCol: { value: new THREE.Color() }, sunDir: { value: SUN_DIR }, sun: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 horizon; uniform vec3 top; uniform vec3 sunCol; uniform vec3 sunDir; uniform float sun; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 c = mix(horizon, top, pow(h, 0.65));
        float a = max(dot(d, sunDir), 0.0);
        // 해 둘레의 넓은 빛무리, 좁은 빛무리, 해
        c += sunCol * sun * (0.16 * pow(a, 6.0) + 0.5 * pow(a, 60.0) + 1.6 * smoothstep(0.9982, 0.9992, a));
        gl_FragColor = vec4(c, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  }), [])
  useFrame(({ camera, scene }) => {
    const th = STAGES[world.stage].theme
    const under = camera.position.y < 0
    const u = mat.uniforms
    // 지평선은 안개(배경) 색을 그대로 따른다: 물속에서는 온통 물빛이 된다
    u.horizon.value.copy(scene.background as THREE.Color)
    const storm = th.snow > 2
    const deepen = under ? 0 : storm ? 0.12 : th.night ? 0.8 : 0.6
    u.top.value.copy(u.horizon.value).lerp(th.night ? NIGHT_TOP : DAY_TOP, deepen)
    u.sunCol.value.set(th.sun[0])
    const want = under ? 0 : storm ? 0.25 : th.night ? 0.55 : 1
    u.sun.value += (want - u.sun.value) * 0.15
    ref.current.position.copy(camera.position)
  })
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[400, 32, 16]} />
    </mesh>
  )
}

/** 해 반대쪽에서 들어오는 푸른 빛: 그늘진 면이 까맣게 죽지 않고 얼음빛이 돈다 */
function FillLight() {
  const ref = useRef<THREE.DirectionalLight>(null!)
  useFrame(() => {
    const th = STAGES[world.stage].theme
    ref.current.color.set(th.hemi[0]).lerp(COOL, 0.6)
    ref.current.intensity = 0.25 + th.sun[1] * 0.12
  })
  return <directionalLight ref={ref} position={[-SUN_OFFSET[0], 9, -SUN_OFFSET[2]]} />
}
const COOL = new THREE.Color('#9cc8ff')

// ── 눈밭 반짝임: 지형 재질에 덧붙이는 셰이더 (shared/fx.ts) ──
const glitter = makeGlitter(0.3)
export const snowGlitter = glitter.patch

// ── 미끄럼 눈가루: 배로 미끄러지면 눈 결정이 반짝이며 튀고, 눈 먼지가 인다 ──
// 흰 눈 위에서도 보이도록 흰 결정 사이에 얼음빛·금빛 결정을 섞는다
const SPARK_TINTS = [[1, 1, 1], [0.35, 0.72, 1], [0.5, 0.82, 1], [0.62, 0.88, 1], [1, 0.84, 0.45]]
function SlideSpray() {
  const sparks = useMemo(() => makePool(420, sparkle(), THREE.NormalBlending, 44), [])
  const puffs = useMemo(() => makePool(120, softDot(), THREE.NormalBlending, 130), [])
  const carry = useRef(0)
  const wasGround = useRef(true)
  const wasWet = useRef(false)
  const fallV = useRef(0)
  const pushed = useRef(false)

  useFrame(({ gl, camera }, dtRaw) => {
    // 점검용 화면은 시간이 멈춘 채 찍히므로 그때는 시간을 억지로 흘린다
    const dt = AUTO_SLIDE ? Math.max(1 / 30, Math.min(dtRaw, 0.05)) : Math.min(dtRaw, 0.05)
    const P = player
    if (AUTO_SLIDE) {
      touch.z = -1; touch.slide = true
      // 화면을 찍을 때 바로 미끄러지는 모습이 나오도록 처음에 한 번 밀어 준다
      if (!pushed.current && P.grounded) { pushed.current = true; P.vx = 8; P.vz = 8 }
    }
    const onSnow = (x: number, z: number) => height(x, z) > WATER + 0.2
    const spray = (x: number, y: number, z: number, vx: number, vz: number, speed: number, n: number, kick = 1) => {
      const k = speed > 0.01 ? 1 / speed : 0, fx = vx * k, fz = vz * k
      for (let j = 0; j < n; j++) {
        // 몸 양옆으로 갈라지며 뒤로 튄다
        const side = Math.random() < 0.5 ? -1 : 1, out = rnd(0.6, 3.2) * kick
        const c = SPARK_TINTS[(Math.random() * SPARK_TINTS.length) | 0]
        emit(sparks, x + fz * side * 0.3 + rnd(-0.15, 0.15), y + 0.08, z - fx * side * 0.3 + rnd(-0.15, 0.15),
          fz * side * out + vx * 0.25 + rnd(-0.5, 0.5), rnd(0.8, 2.4) * kick, -fx * side * out + vz * 0.25 + rnd(-0.5, 0.5),
          rnd(0.5, 1.1), rnd(0.12, 0.34), c[0], c[1], c[2])
      }
    }
    const dust = (x: number, y: number, z: number, n: number, spread: number) => {
      for (let j = 0; j < n; j++)
        emit(puffs, x + rnd(-spread, spread), y + 0.12, z + rnd(-spread, spread), rnd(-0.6, 0.6), rnd(0.3, 1.2), rnd(-0.6, 0.6), rnd(0.6, 1.2), rnd(0.6, 1.1), 0.78, 0.88, 1)
    }

    // 주인공: 빠를수록 많이 튄다
    const ground = P.grounded && !P.swimming && onSnow(P.x, P.z)
    if (ground && P.sliding && P.speed > 2) {
      carry.current += dt * Math.min(70, P.speed * 6)
      const n = Math.floor(carry.current)
      carry.current -= n
      spray(P.x, P.y, P.z, P.vx, P.vz, P.speed, n)
      if (Math.random() < dt * (4 + P.speed * 0.8)) dust(P.x, P.y, P.z, 1, 0.3)
    }
    // 뛰었다가 눈 위에 내려앉으면 눈이 한 번 퍽 튄다
    if (ground && !wasGround.current && fallV.current < -3) {
      // 세게 떨어질수록 크게 튄다: 결정은 사방으로 솟고, 눈 먼지는 발밑에서 고리처럼 퍼진다
      const hit = Math.min(1.6, -fallV.current / 7)
      for (let j = 0; j < 32 * hit; j++) {
        const a = Math.random() * Math.PI * 2, out = rnd(1.2, 4.2) * hit
        const c = SPARK_TINTS[(Math.random() * SPARK_TINTS.length) | 0]
        emit(sparks, P.x + Math.cos(a) * 0.35, P.y + 0.1, P.z + Math.sin(a) * 0.35, Math.cos(a) * out + P.vx * 0.3, rnd(1, 2.8) * hit, Math.sin(a) * out + P.vz * 0.3, rnd(0.55, 1.1), rnd(0.14, 0.36), c[0], c[1], c[2])
      }
      for (let j = 0; j < 16; j++) {
        const a = (j / 16) * Math.PI * 2 + rnd(-0.2, 0.2), out = rnd(1.6, 3) * hit
        emit(puffs, P.x + Math.cos(a) * 0.5, P.y + 0.1, P.z + Math.sin(a) * 0.5, Math.cos(a) * out, rnd(0.2, 0.7), Math.sin(a) * out, rnd(0.6, 1), rnd(0.5, 0.9), 0.78, 0.88, 1)
      }
    }
    // 물에 뛰어들거나 물 밖으로 솟구칠 때 물방울이 튄다
    const wet = P.swimming
    if (wet !== wasWet.current && Math.abs(fallV.current) + P.speed > 3) {
      for (let j = 0; j < 30; j++) {
        const a = Math.random() * Math.PI * 2, r = rnd(0.6, 2.6)
        emit(sparks, P.x + Math.cos(a) * 0.3, WATER + 0.05, P.z + Math.sin(a) * 0.3, Math.cos(a) * r, rnd(2.5, 6), Math.sin(a) * r, rnd(0.5, 0.9), rnd(0.08, 0.18), 0.85, 0.97, 1)
      }
    }
    wasGround.current = P.grounded || P.swimming
    wasWet.current = wet
    fallV.current = P.vy
    // 동료들도 미끄러지면 조금씩 튄다
    for (const b of world.buddies) {
      if (b.off || b.state === 'dead' || b.state === 'lost' || b.pose !== 'slide' || b.speed < 3) continue
      if (Math.random() < dt * 14 && onSnow(b.x, b.z)) spray(b.x, b.y, b.z, Math.sin(b.facing) * b.speed, Math.cos(b.facing) * b.speed, b.speed, 1, 0.7)
    }

    const t = world.time
    for (let i = 0; i < sparks.n; i++) {
      if (sparks.life[i] <= 0) continue
      const o = i * 3
      sparks.life[i] -= dt
      if (sparks.life[i] <= 0) { sparks.pos[o + 1] = -999; sparks.size[i] = 0; continue }
      sparks.vel[o + 1] -= 9.5 * dt
      const drag = 1 - 1.6 * dt
      sparks.vel[o] *= drag; sparks.vel[o + 2] *= drag
      sparks.pos[o] += sparks.vel[o] * dt; sparks.pos[o + 1] += sparks.vel[o + 1] * dt; sparks.pos[o + 2] += sparks.vel[o + 2] * dt
      const f = sparks.life[i] / sparks.span[i]
      // 빙글 돌며 떨어지는 결정처럼 깜박인다
      const tw = 0.5 + 0.5 * Math.sin(t * 34 + i * 2.4)
      sparks.size[i] = sparks.base[i] * (0.6 + 0.9 * tw)
      sparks.tint[i * 4 + 3] = Math.min(1, f * 3) * (0.45 + 0.55 * tw)
    }
    for (let i = 0; i < puffs.n; i++) {
      if (puffs.life[i] <= 0) continue
      const o = i * 3
      puffs.life[i] -= dt
      if (puffs.life[i] <= 0) { puffs.pos[o + 1] = -999; puffs.size[i] = 0; continue }
      const slow = 1 - 2.5 * dt
      puffs.vel[o] *= slow; puffs.vel[o + 2] *= slow
      puffs.pos[o] += puffs.vel[o] * dt; puffs.pos[o + 1] += puffs.vel[o + 1] * dt; puffs.pos[o + 2] += puffs.vel[o + 2] * dt
      const f = puffs.life[i] / puffs.span[i]
      puffs.size[i] = puffs.base[i] * (1 + (1 - f) * 1.6)
      puffs.tint[i * 4 + 3] = 0.3 * Math.sin(f * Math.PI)
    }
    const s = pointScale(gl, camera)
    flush(sparks, s); flush(puffs, s)
  })
  return (
    <>
      <points geometry={puffs.geo} material={puffs.mat} frustumCulled={false} />
      <points geometry={sparks.geo} material={sparks.mat} frustumCulled={false} renderOrder={2} />
    </>
  )
}

// ── 윤슬: 수면 여기저기서 햇빛이 반짝였다 사라진다 ──
function WaterGlints() {
  const pool = useMemo(() => makePool(150, sparkle(), THREE.AdditiveBlending, 40), [])
  const ref = useRef<THREE.Points>(null!)
  const col = useRef(new THREE.Color()).current
  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const th = STAGES[world.stage].theme
    ref.current.visible = camera.position.y > 0
    if (!ref.current.visible) return
    col.set(th.sun[0])
    const amount = th.snow > 2 ? 0.3 : th.night ? 0.6 : 1
    for (let i = 0; i < pool.n; i++) {
      pool.life[i] -= dt
      if (pool.life[i] <= 0) {
        // 주인공 둘레의 바다 어딘가에서 다시 반짝인다 (눈·얼음 위는 건너뛴다)
        const a = Math.random() * Math.PI * 2, r = 4 + Math.sqrt(Math.random()) * 55
        const x = player.x + Math.cos(a) * r, z = player.z + Math.sin(a) * r
        pool.life[i] = pool.span[i] = rnd(0.5, 1.5)
        const sea = height(x, z) < WATER - 0.4
        pool.pos.set([x, sea ? WATER + 0.04 : -999, z], i * 3)
        pool.base[i] = rnd(0.25, 0.7)
        pool.tint.set([col.r, col.g, col.b, 0], i * 4)
      }
      const f = 1 - pool.life[i] / pool.span[i]
      const k = Math.sin(f * Math.PI)
      pool.size[i] = pool.base[i] * (0.4 + 0.6 * k)
      pool.tint[i * 4 + 3] = k * 0.9 * amount
    }
    flush(pool, pointScale(gl, camera))
  })
  return <points ref={ref} geometry={pool.geo} material={pool.mat} frustumCulled={false} />
}

// ── 잠수 공기방울: 부리에서 새어 나온 숨이 흔들리며 수면으로 올라간다 ──
function DiveBubbles() {
  const pool = useMemo(() => makePool(200, bubbleTex(), THREE.NormalBlending, 70), [])
  const carry = useRef(0)
  const wasUnder = useRef(false)
  const puff = useRef(0)
  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const P = player
    const under = P.swimming && P.y < WATER - 0.6
    const fx = Math.sin(P.facing), fz = Math.cos(P.facing)
    const one = (x: number, y: number, z: number, spread: number, size: number) =>
      emit(pool, x + rnd(-spread, spread), y + rnd(-spread, spread) * 0.6, z + rnd(-spread, spread), rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3), rnd(2.5, 5), size)
    // 물에 막 들어갔을 때: 몸에 붙어 온 공기가 한꺼번에 터져 나온다
    if (under && !wasUnder.current) for (let j = 0; j < 34; j++) one(P.x, P.y + 0.4, P.z, 0.7, rnd(0.05, 0.24))
    wasUnder.current = under
    if (under) {
      // 숨: 잘게 이어지다가, 가끔 굵은 방울이 뭉쳐 나온다
      carry.current += dt * (3 + P.speed * 0.5)
      while (carry.current >= 1) { carry.current--; one(P.x + fx * 0.55, P.y + 0.55, P.z + fz * 0.55, 0.12, rnd(0.05, 0.13)) }
      puff.current -= dt
      if (puff.current <= 0) {
        puff.current = rnd(1.2, 2.6)
        for (let j = 0; j < 7; j++) one(P.x + fx * 0.55, P.y + 0.55, P.z + fz * 0.55, 0.2, rnd(0.1, 0.3))
      }
    }
    for (const b of world.buddies) {
      if (b.off || b.state === 'dead' || b.pose !== 'swim' || b.y > WATER - 0.6) continue
      if (Math.random() < dt * 2.2) one(b.x + Math.sin(b.facing) * 0.4, b.y + 0.4, b.z + Math.cos(b.facing) * 0.4, 0.1, rnd(0.05, 0.14))
    }
    const t = world.time
    for (let i = 0; i < pool.n; i++) {
      if (pool.life[i] <= 0) continue
      const o = i * 3
      pool.life[i] -= dt
      const big = pool.base[i]
      // 큰 방울일수록 빨리 올라가고, 올라가며 좌우로 흔들린다
      const y = pool.pos[o + 1] + dt * (0.9 + big * 7)
      if (pool.life[i] <= 0 || y > WATER - 0.06) { pool.life[i] = 0; pool.pos[o + 1] = -999; pool.size[i] = 0; continue }
      pool.pos[o] += (pool.vel[o] * 0.4 + Math.sin(t * 5 + i * 1.7) * 0.35) * dt
      pool.pos[o + 1] = y
      pool.pos[o + 2] += (pool.vel[o + 2] * 0.4 + Math.cos(t * 4.3 + i * 2.1) * 0.35) * dt
      const age = pool.span[i] - pool.life[i]
      // 얕아질수록 부풀고, 올라가며 살짝 떨린다
      pool.size[i] = big * Math.min(1, age * 6) * (1 + 0.35 * Math.max(0, 1 + y / 8)) * (1 + Math.sin(t * 11 + i) * 0.07)
      pool.tint.set([1, 1, 1, Math.min(1, pool.life[i] * 2) * 0.95], i * 4)
    }
    flush(pool, pointScale(gl, camera))
  })
  return <points geometry={pool.geo} material={pool.mat} frustumCulled={false} renderOrder={3} />
}

// ── 물속 구르기의 물보라: 두 날개 끝이 그리는 나선 ──
// 몸을 한 바퀴 굴리는 동안(player.flip) 양 날개 끝에서 반짝이는 물방울이 흩어져, 지나온 길에 두 줄 나선이 남는다.
function RollSwirl() {
  const glow = useMemo(() => makePool(320, sparkle(), THREE.AdditiveBlending, 34), [])
  const foam = useMemo(() => makePool(140, bubbleTex(), THREE.NormalBlending, 40), [])
  const prev = useRef(-1)
  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const P = player
    const rolling = P.flip > 0 && P.swimming && P.y < WATER - 0.6
    if (rolling) {
      const fx = Math.sin(P.facing), fz = Math.cos(P.facing)
      const from = prev.current < 0 ? 1 - P.flip : prev.current, to = 1 - P.flip
      // 한 프레임 사이에도 날개는 꽤 돈다: 잘게 나눠 뿌려야 선이 끊기지 않는다
      const STEPS = 5
      for (let k = 0; k < STEPS; k++) {
        const f = from + ((to - from) * (k + Math.random())) / STEPS
        const a = f * Math.PI * 2 * -P.flipDir
        const back = (1 - (k + 0.5) / STEPS) * P.speed * dt // 이 순간 몸이 있던 자리
        for (const side of [-1, 1]) {
          // 날개 끝: 몸통 옆으로 0.75 떨어진 점이 진행 방향 축을 따라 돈다
          const c = Math.cos(a) * side, u = Math.sin(a) * side, R = 0.75
          const ox = fz * c, oz = -fx * c
          const x = P.x + ox * R - fx * back, y = P.y + 0.45 + u * R, z = P.z + oz * R - fz * back
          // 바깥으로 살짝 퍼지며 뒤에 남는다
          const tint = TRAIL_TINTS[(Math.random() * TRAIL_TINTS.length) | 0]
          emit(glow, x + rnd(-0.05, 0.05), y + rnd(-0.05, 0.05), z + rnd(-0.05, 0.05), ox * 1.6 + rnd(-0.3, 0.3), u * 1.6 + rnd(-0.3, 0.3), oz * 1.6 + rnd(-0.3, 0.3), rnd(0.6, 1.2), rnd(0.18, 0.42), tint[0], tint[1], tint[2])
          if (Math.random() < 0.45) emit(foam, x, y, z, ox * 0.9, u * 0.9 + 0.3, oz * 0.9, rnd(0.7, 1.4), rnd(0.04, 0.12))
        }
      }
      prev.current = to
    } else prev.current = -1
    for (const [pool, rise, glowy] of [[glow, 0.15, true], [foam, 0.8, false]] as const) {
      for (let i = 0; i < pool.n; i++) {
        if (pool.life[i] <= 0) continue
        const o = i * 3
        pool.life[i] -= dt
        if (pool.life[i] <= 0 || pool.pos[o + 1] > WATER - 0.05) { pool.life[i] = 0; pool.pos[o + 1] = -999; pool.size[i] = 0; continue }
        // 물의 저항으로 금방 느려지고, 천천히 떠오른다
        const drag = Math.exp(-dt * 2.6)
        pool.vel[o] *= drag; pool.vel[o + 1] *= drag; pool.vel[o + 2] *= drag
        pool.pos[o] += pool.vel[o] * dt; pool.pos[o + 1] += (pool.vel[o + 1] + rise) * dt; pool.pos[o + 2] += pool.vel[o + 2] * dt
        const f = 1 - pool.life[i] / pool.span[i]
        pool.size[i] = pool.base[i] * (glowy ? 0.5 + 0.9 * Math.sin(Math.min(1, f * 3) * Math.PI * 0.5) * (1 - f * 0.5) : Math.min(1, f * 8))
        pool.tint[i * 4 + 3] = glowy ? (1 - f) ** 1.3 * (0.75 + 0.25 * Math.sin(world.time * 18 + i)) : Math.min(1, pool.life[i] * 2.5) * 0.9
      }
      flush(pool, pointScale(gl, camera))
    }
  })
  return (
    <>
      <points geometry={glow.geo} material={glow.mat} frustumCulled={false} renderOrder={3} />
      <points geometry={foam.geo} material={foam.mat} frustumCulled={false} renderOrder={3} />
    </>
  )
}
// 물보라 빛깔: 흰빛, 하늘빛, 옥빛
const TRAIL_TINTS = [[1, 1, 1], [0.75, 0.95, 1], [0.6, 1, 0.92], [0.85, 0.9, 1]]

/** 눈 반짝임의 세기를 스테이지 분위기에 맞춘다 (눈보라·밤에는 약하게) */
/** 미끄럼이 얼마나 빠른가 (0 = 보통, 1 = 최고 속도). 속도 8 부터 느껴지기 시작한다. */
/** 점검용: 주소에 ?rush 를 붙이면 최고 속도로 미끄러질 때의 화면 효과가 켜진다 */
const RUSH = typeof location !== 'undefined' && new URLSearchParams(location.search).has('rush')
export const rushK = () => RUSH ? 1 : (player.pose === 'slide' && !player.swimming ? Math.min(1, Math.max(0, (player.speed - 8) / 8)) : 0)

// ── 속도선: 빠르게 미끄러지면 바람 줄기가 몸 옆을 스쳐 지나간다 ──
function SpeedLines() {
  const N = 90
  const ref = useRef<THREE.InstancedMesh>(null!)
  const st = useMemo(() => ({ pos: new Float32Array(N * 3), dir: new Float32Array(N * 3), len: new Float32Array(N), life: new Float32Array(N), next: 0, carry: 0 }), [])
  const o = useMemo(() => new THREE.Object3D(), [])
  const aim = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dtRaw) => {
    const dt = RUSH ? 1 / 30 : Math.min(dtRaw, 0.05), P = player, k = rushK()
    const m = ref.current
    if (k > 0) {
      const still = P.speed < 0.5, fx = still ? Math.sin(P.facing) : P.vx / P.speed, fz = still ? Math.cos(P.facing) : P.vz / P.speed
      // 내리막의 기울기를 따라 눕는다
      const fy = (height(P.x + fx * 2, P.z + fz * 2) - height(P.x, P.z)) / 2
      st.carry += dt * (20 + k * 110)
      while (st.carry >= 1) {
        st.carry--
        const i = (st.next = (st.next + 1) % N)
        // 가는 길 앞쪽, 몸 둘레의 통 모양 안에 생긴다. 제자리에 떠 있으므로 달리면 뒤로 스쳐 간다.
        const ahead = rnd(3, 22), a = rnd(-0.4, Math.PI + 0.4), r = rnd(1.3, 5)
        const sx = Math.cos(a) * r, sy = Math.sin(a) * r
        st.pos.set([P.x + fx * ahead + fz * sx, P.y + 0.5 + fy * ahead + Math.max(0, sy), P.z + fz * ahead - fx * sx], i * 3)
        st.dir.set([fx, fy, fz], i * 3)
        st.len[i] = rnd(1.2, 2.2) + k * rnd(1.5, 4)
        st.life[i] = 1
      }
    }
    for (let i = 0; i < N; i++) {
      if (st.life[i] > 0) st.life[i] -= dt * 1.5
      const l = st.life[i]
      if (l <= 0) { o.scale.setScalar(0); o.position.set(0, -999, 0) }
      else {
        o.position.fromArray(st.pos, i * 3)
        o.lookAt(aim.set(o.position.x + st.dir[i * 3], o.position.y + st.dir[i * 3 + 1], o.position.z + st.dir[i * 3 + 2]))
        // 가늘게 나타났다가 가늘어지며 사라진다
        const w = Math.sin(l * Math.PI)
        o.scale.set(w, w, st.len[i])
      }
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} frustumCulled={false}>
      <boxGeometry args={[0.06, 0.06, 1]} />
      <meshBasicMaterial color="#ffffff" transparent opacity={0.75} depthWrite={false} fog={false} />
    </instancedMesh>
  )
}

function GlitterAmount() {
  useFrame(() => {
    const th = STAGES[world.stage].theme
    glitter.amount.value = th.snow > 2 ? 0.25 : th.night ? 0.7 : 1
  })
  return null
}

// ── 물고기를 낚아챈 순간 ──
// 펭귄이 잡으면: 금빛 별이 사방으로 터지고, 빛 고리가 퍼지고, 공기방울이 솟는다.
// 먹이 경쟁자 물범이 채 가면: 그 자리에 공기방울만 조금 인다 (누가 잡았는지 갈린다).
const CATCH_TINTS = [[1, 0.86, 0.4], [1, 0.7, 0.3], [1, 1, 0.85], [0.6, 0.95, 1]]
function FishCatch() {
  const glow = useMemo(() => makePool(160, sparkle(), THREE.AdditiveBlending, 60), [])
  const foam = useMemo(() => makePool(90, bubbleTex(), THREE.NormalBlending, 50), [])
  const rings = useRef<(THREE.Mesh | null)[]>([])
  const ringT = useRef([1, 1, 1]).current
  const next = useRef(0)
  const was = useRef(world.fishes.map((x) => x.on)).current
  const count = useRef(world.fish)
  useFrame(({ gl, camera }, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05)
    const mine = world.fish > count.current
    count.current = world.fish
    world.fishes.forEach((fi, i) => {
      const gone = was[i] && !fi.on
      was[i] = fi.on
      if (!gone) return
      const { x, y, z } = fi
      if (mine) {
        for (let j = 0; j < 30; j++) {
          // 고르게 퍼지는 공 모양으로 터진다
          const u = rnd(-1, 1), a = rnd(0, Math.PI * 2), h = Math.sqrt(1 - u * u), v = rnd(2.5, 6.5)
          const c = CATCH_TINTS[j % CATCH_TINTS.length]
          emit(glow, x, y, z, Math.cos(a) * h * v, u * v, Math.sin(a) * h * v, rnd(0.45, 0.9), rnd(0.25, 0.6), c[0], c[1], c[2])
        }
        for (let j = 0; j < 14; j++) emit(foam, x + rnd(-0.4, 0.4), y + rnd(-0.3, 0.3), z + rnd(-0.4, 0.4), rnd(-0.8, 0.8), rnd(0.8, 2.4), rnd(-0.8, 0.8), rnd(0.8, 1.6), rnd(0.07, 0.2))
        const k = (next.current = (next.current + 1) % ringT.length)
        ringT[k] = 0
        rings.current[k]?.position.set(x, y, z)
      } else {
        for (let j = 0; j < 9; j++) emit(foam, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.2), z + rnd(-0.3, 0.3), rnd(-0.5, 0.5), rnd(0.6, 1.6), rnd(-0.5, 0.5), rnd(0.7, 1.3), rnd(0.06, 0.15))
      }
    })
    for (let i = 0; i < glow.n; i++) {
      if (glow.life[i] <= 0) continue
      const o = i * 3
      glow.life[i] -= dt
      if (glow.life[i] <= 0) { glow.pos[o + 1] = -999; glow.size[i] = 0; continue }
      // 물의 저항: 튀어나갔다가 금세 멎어 반짝이며 사그라든다
      const drag = Math.max(0, 1 - dt * 3.5)
      glow.vel[o] *= drag; glow.vel[o + 1] *= drag; glow.vel[o + 2] *= drag
      glow.pos[o] += glow.vel[o] * dt; glow.pos[o + 1] += glow.vel[o + 1] * dt; glow.pos[o + 2] += glow.vel[o + 2] * dt
      const k = glow.life[i] / glow.span[i]
      glow.size[i] = glow.base[i] * (0.4 + k * 0.6) * (0.75 + 0.25 * Math.sin(world.time * 30 + i * 2.3))
      glow.tint[i * 4 + 3] = Math.min(1, k * 2.2)
    }
    for (let i = 0; i < foam.n; i++) {
      if (foam.life[i] <= 0) continue
      const o = i * 3
      foam.life[i] -= dt
      const y = foam.pos[o + 1] + foam.vel[o + 1] * dt
      if (foam.life[i] <= 0 || y > WATER - 0.06) { foam.life[i] = 0; foam.pos[o + 1] = -999; foam.size[i] = 0; continue }
      foam.vel[o] *= Math.max(0, 1 - dt * 2); foam.vel[o + 2] *= Math.max(0, 1 - dt * 2)
      foam.pos[o] += foam.vel[o] * dt; foam.pos[o + 1] = y; foam.pos[o + 2] += foam.vel[o + 2] * dt
      foam.size[i] = foam.base[i]
      foam.tint.set([1, 1, 1, Math.min(1, foam.life[i] * 2.5) * 0.95], i * 4)
    }
    const scale = pointScale(gl, camera)
    flush(glow, scale)
    flush(foam, scale)
    rings.current.forEach((m, k) => {
      if (!m) return
      m.visible = ringT[k] < 1
      if (!m.visible) return
      ringT[k] += dt / 0.5
      const t = Math.min(1, ringT[k]), e = 1 - (1 - t) * (1 - t)
      m.quaternion.copy(camera.quaternion)
      m.scale.setScalar(0.3 + e * 1.7)
      ;(m.material as THREE.MeshBasicMaterial).opacity = (1 - t) * 0.85
    })
  })
  return (
    <>
      <points geometry={glow.geo} material={glow.mat} frustumCulled={false} renderOrder={4} />
      <points geometry={foam.geo} material={foam.mat} frustumCulled={false} renderOrder={3} />
      {ringT.map((_, k) => (
        <mesh key={k} ref={(m) => { rings.current[k] = m }} visible={false} renderOrder={4}>
          <ringGeometry args={[0.93, 1, 48]} />
          <meshBasicMaterial color="#ffd866" transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </>
  )
}

export function Polish() {
  return (
    <>
      <SkyDome />
      <FillLight />
      <GlitterAmount />
      <SlideSpray />
      <SpeedLines />
      <WaterGlints />
      <DiveBubbles />
      <RollSwirl />
      <FishCatch />
    </>
  )
}
