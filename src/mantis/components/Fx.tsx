import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BUTTERFLY_HOMES, FAR, FLOWERS, FX, land, PLANTS, RIVERS, height, night, plantOf, swayAt } from '../game/level'
import { STORY } from '../game/story'
import { useGame } from '../game/store'
import { ambience, hush } from '../game/audio'
import { mantis, player as P, world } from '../game/world'
import { emit, flush, makePool, pointScale, rnd, softDot, sparkle, type Pool } from '../../shared/fx'
import { at, dye, merge, petalGeo } from './shape'

/** 화면 흔들림 (아이의 발걸음). Rig 가 읽어서 카메라를 흔든다 */
export const fx = { shake: 0 }

/** 입자를 움직인다: 중력, 공기 저항, 나타났다 사라지는 밝기, 퍼지며 커지는 크기 */
function tick(p: Pool, dt: number, gravity: number, drag: number, alpha: number, grow: number) {
  const k = Math.exp(-drag * dt)
  for (let i = 0; i < p.n; i++) {
    if (p.life[i] <= 0) continue
    const j = i * 3
    if ((p.life[i] -= dt) <= 0) { p.pos[j + 1] = -999; p.size[i] = 0; continue }
    p.vel[j + 1] -= gravity * dt
    p.vel[j] *= k; p.vel[j + 1] *= k; p.vel[j + 2] *= k
    p.pos[j] += p.vel[j] * dt; p.pos[j + 1] += p.vel[j + 1] * dt; p.pos[j + 2] += p.vel[j + 2] * dt
    const age = 1 - p.life[i] / p.span[i]
    p.tint[i * 4 + 3] = Math.sin(Math.min(1, age * 1.15) * Math.PI) * alpha
    p.size[i] = p.base[i] * (1 + age * grow)
  }
}

const WINGS = [['#ffb347', '#fff1c9'], ['#8ec9ff', '#ffffff'], ['#ff9ac1', '#fff0f6'], ['#fff07a', '#ffffff']]
/** 나비 날개 한 쪽 (+x 로 펼쳐진다): 큰 윗날개와 작은 아랫날개 */
function wingGeo(c: string[]) {
  return merge([
    dye(petalGeo(0.42, 0.2, 0.02), c[0], at(0.02, 0, 0.05, 0, 1.2, 0)),
    dye(petalGeo(0.3, 0.17, 0.02), c[1], at(0.02, 0, -0.03, 0, 2.15, 0)),
  ])
}
const wingMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6 })
const bodyMat = new THREE.MeshStandardMaterial({ color: '#4a3b34', roughness: 0.7 })
/** 나비가 맴도는 꽃 */
const HOMES = BUTTERFLY_HOMES
const GUIDE_WING = ['#b58cff', '#fff3a8']

/**
 * 눈을 즐겁게 하는 것들: 햇빛 속의 꽃가루, 착지 먼지, 사냥 반짝임, 아이 발밑의 흙먼지, 이슬의 빛, 꽃밭의 나비.
 * 놀이 규칙에는 영향이 없다 (world 를 읽기만 한다).
 */
export function Fx() {
  const motes = useMemo(() => makePool(140, softDot(), THREE.AdditiveBlending, 26), [])
  const dust = useMemo(() => makePool(120, softDot(), THREE.NormalBlending, 260), [])
  const rain = useMemo(() => makePool(160, softDot(), THREE.NormalBlending, 14), [])
  const stars = useMemo(() => makePool(90, sparkle(), THREE.AdditiveBlending, 70), [])
  const wings = useMemo(() => WINGS.map(wingGeo), [])
  const flyers = useRef<(THREE.Group | null)[]>([])
  const guide = useRef<THREE.Group>(null!), guideWing = useMemo(() => wingGeo(GUIDE_WING), [])
  const st = useRef({ grounded: true, vy: 0, eat: 0, cheer: 0, step: 0, wet: [] as number[], mote: 0, hint: 0, run: 0, dew: 0, molt: 0, pollen: 0, gx: 0, gz: 0, px: HOMES.map(() => 0), pz: HOMES.map(() => 0) })

  useEffect(() => hush, [])
  useFrame(({ gl, camera, clock }, delta) => {
    // 배경 소리
    if (useGame.getState().status !== 'playing') hush()
    else {
      const nv = night(P.x), near = Math.min(...RIVERS.map((r) => Math.max(0, r.x0 - P.x, P.x - r.x1)), ...(P.x < FAR ? (land.f?.water ?? []).map((w) => Math.max(0, w.box[0] + FX - P.x, P.x - w.box[1] - FX)) : []))
      ambience(1 - nv, nv, Math.max(0, 1 - near / 16), world.rain.on ? (world.rain.heavy ? 1 : 0.6) : 0, Math.max(0, Math.min(1, (P.x - 452) / 14)))
    }
    const dt = Math.min(delta, 0.05), s = st.current, t = clock.elapsedTime, m = mantis(), k = world.kid
    const gy = height(P.x, P.z)

    // 먹이 찾기 임무: 잡아야 할 먹이 위에 반짝이가 피어오른다 (풀에 가려도 어디 있는지 보인다)
    const goal = STORY[world.mission]?.goal
    if (goal?.type === 'EAT' && (s.hint += dt) > 0.35) {
      s.hint = 0
      const list: { x: number; y: number; z: number; on: boolean }[] = goal.bug === 'aphid' ? world.aphids : goal.bug === 'hopper' ? world.hoppers : world.flies.filter((f) => f.kind === goal.bug)
      for (const b of list) if (b.on && Math.abs(b.x - P.x) < 30 && Math.abs(b.z - P.z) < 30) emit(stars, b.x + rnd(-0.12, 0.12), b.y + 0.3, b.z + rnd(-0.12, 0.12), 0, rnd(0.5, 0.9), 0, rnd(0.7, 1.1), rnd(0.12, 0.2), 1, 0.95, 0.5)
    }
    // 햇빛 속에 떠다니는 꽃가루: 사마귀 둘레에 늘 조금씩
    if ((s.mote += dt) > 0.07) {
      s.mote = 0
      const a = rnd(0, 6.28), r = rnd(1.5, 9)
      emit(motes, P.x + Math.cos(a) * r, P.y + rnd(0.2, 4.5), P.z + Math.sin(a) * r, rnd(-0.15, 0.25), rnd(-0.05, 0.12), rnd(-0.15, 0.15), rnd(4, 7), rnd(0.05, 0.11), 1, 0.95, 0.7)
    }
    // 착지: 땅이면 흙먼지, 꽃이나 잎이면 꽃가루가 튄다
    if (P.grounded && !s.grounded && s.vy < -3.5) {
      const ground = P.on < 0
      for (let i = 0; i < (ground ? 9 : 7); i++) {
        const a = rnd(0, 6.28), v = rnd(0.5, 1.4)
        if (ground) emit(dust, P.x + Math.cos(a) * 0.2, P.y + 0.08, P.z + Math.sin(a) * 0.2, Math.cos(a) * v, rnd(0.3, 0.8), Math.sin(a) * v, rnd(0.5, 0.9), rnd(0.25, 0.45) * m.scale, 0.78, 0.72, 0.55)
        else emit(stars, P.x + Math.cos(a) * 0.2, P.y + 0.1, P.z + Math.sin(a) * 0.2, Math.cos(a) * v, rnd(0.8, 1.8), Math.sin(a) * v, rnd(0.5, 0.9), rnd(0.12, 0.2), 1, 0.92, 0.5)
      }
    }
    // 달릴 때 발밑의 작은 먼지
    if (P.grounded && P.on < 0 && P.speed > 3.6 && (s.run += dt) > 0.11) {
      s.run = 0
      emit(dust, P.x + rnd(-0.1, 0.1), gy + 0.06, P.z + rnd(-0.1, 0.1), -P.vx * 0.12, rnd(0.2, 0.5), -P.vz * 0.12, rnd(0.35, 0.6), rnd(0.16, 0.26), 0.8, 0.76, 0.6)
    }
    // 사냥에 성공하거나 기뻐할 때의 반짝임
    const front = (d: number) => [P.x + Math.sin(P.facing) * d, P.y + 0.45 * m.scale, P.z + Math.cos(P.facing) * d] as const
    if (P.eatT > s.eat + 0.3) for (let i = 0; i < 10; i++) {
      const [x, y, z] = front(0.6)
      emit(stars, x, y, z, rnd(-1.2, 1.2), rnd(0.4, 2), rnd(-1.2, 1.2), rnd(0.4, 0.8), rnd(0.14, 0.26), 1, 0.95, 0.55)
    }
    if (P.cheer > s.cheer + 0.3) for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.28
      emit(stars, P.x, P.y + 0.6 * m.scale, P.z, Math.cos(a) * 1.8, rnd(1.2, 2.6), Math.sin(a) * 1.8, rnd(0.7, 1.1), rnd(0.16, 0.3), i % 2 ? 1 : 0.7, 1, i % 2 ? 0.6 : 0.8)
    }
    // 아이의 발걸음: 흙먼지가 일고 땅이 울린다
    const stepNo = Math.floor(k.walk)
    if (k.on && k.moving && stepNo !== s.step) {
      const side = stepNo % 2 ? 1.3 : -1.3, fxp = k.x + Math.cos(k.facing) * side, fzp = k.z - Math.sin(k.facing) * side, fy = height(fxp, fzp)
      for (let i = 0; i < 10; i++) {
        const a = rnd(0, 6.28), v = rnd(1.5, 4)
        emit(dust, fxp + Math.cos(a) * 1.4, fy + 0.2, fzp + Math.sin(a) * 2, Math.cos(a) * v, rnd(0.5, 1.6), Math.sin(a) * v, rnd(0.8, 1.4), rnd(1.4, 2.6), 0.8, 0.77, 0.62)
      }
      fx.shake = Math.max(fx.shake, 0.09 * Math.max(0, 1 - k.near / 24))
    }
    s.step = stepNo
    if (world.quake > 0) { fx.shake = Math.max(fx.shake, world.quake); world.quake = 0 }
    fx.shake = Math.max(0, fx.shake - dt * 0.35)
    // 이슬방울의 빛
    if (world.dew.on && (s.dew += dt) > 0.45) {
      s.dew = 0
      const pl = PLANTS[plantOf('dew')], [ox, oz] = swayAt(pl, world.t)
      emit(stars, pl.x + ox + 0.35 + rnd(-0.25, 0.25), pl.h + rnd(0.15, 0.5), pl.z + oz + rnd(-0.25, 0.25), 0, rnd(0.05, 0.25), 0, rnd(0.6, 1), rnd(0.12, 0.22), 0.8, 0.95, 1)
    }
    // 비: 가는 빗줄기가 둘레에 내리고, 큰 빗방울이 땅에 닿으면 물이 튄다
    if (world.rain.on) for (let i = 0; i < (world.rain.heavy ? 5 : 2); i++) {
      const a = rnd(0, 6.28), r = rnd(1, 12)
      emit(rain, P.x + Math.cos(a) * r, P.y + rnd(4, 9), P.z + Math.sin(a) * r, 0.6, -15, 0, 0.55, 0.07, 0.8, 0.9, 1)
    }
    world.rain.drops.forEach((d, i) => {
      if (!d.on && s.wet[i]) for (let j = 0; j < 9; j++) {
        const a = rnd(0, 6.28), v = rnd(1, 3)
        emit(dust, d.x, height(d.x, d.z) + 0.15, d.z, Math.cos(a) * v, rnd(1.5, 3.5), Math.sin(a) * v, rnd(0.35, 0.6), rnd(0.2, 0.4), 0.82, 0.93, 1)
      }
      s.wet[i] = d.on ? 1 : 0
    })
    // 밤의 숲: 반딧불이가 깜박이며 떠다닌다
    const dark = night(P.x)
    if (dark > 0.2 && Math.random() < dt * 14 * dark) {
      const a = rnd(0, 6.28), r = rnd(2, 14)
      emit(stars, P.x + Math.cos(a) * r, height(P.x, P.z) + rnd(0.5, 5), P.z + Math.sin(a) * r, rnd(-0.4, 0.4), rnd(-0.1, 0.3), rnd(-0.4, 0.4), rnd(1.5, 3), rnd(0.16, 0.3), 0.8, 1, 0.45)
    }
    // 탈피: 빛이 몸을 감싸며 올라간다
    if (P.moltT > 0 && (s.molt += dt) > 0.05) {
      s.molt = 0
      const a = rnd(0, 6.28)
      emit(stars, P.x + Math.cos(a) * 0.5 * m.scale, P.y + rnd(0, 0.5), P.z + Math.sin(a) * 0.5 * m.scale, 0, rnd(0.8, 1.6), 0, rnd(0.5, 0.9), rnd(0.14, 0.26), 0.85, 1, 0.7)
    }
    // 꿀벌의 정원: 아직 꽃가루를 묻히지 않은 꽃이 반짝인다
    if (STORY[world.mission]?.id === 'bees' && (s.pollen += dt) > 0.12) {
      s.pollen = 0
      const f = FLOWERS[Math.floor(Math.random() * FLOWERS.length)]
      if (!world.pollen.includes(f)) { const pl = PLANTS[f], [ox, oz] = swayAt(pl, world.t); emit(stars, pl.x + ox + rnd(-0.4, 0.4), pl.h + 0.15, pl.z + oz + rnd(-0.4, 0.4), 0, rnd(0.5, 1.1), 0, rnd(0.6, 1), rnd(0.14, 0.24), 1, 0.85, 0.3) }
    }
    // 길잡이 나비: 크고 보랏빛이며 반짝이 가루를 흘린다
    const gd = world.guide
    guide.current.visible = gd.on
    if (gd.on) {
      const gx = gd.x + Math.sin(t * 2.3) * 0.25, gz = gd.z + Math.cos(t * 1.9) * 0.25
      guide.current.position.set(gx, gd.y + Math.sin(t * 3.1) * 0.25, gz)
      if (Math.hypot(gx - s.gx, gz - s.gz) > 0.004) guide.current.rotation.y = Math.atan2(gx - s.gx, gz - s.gz)
      s.gx = gx; s.gz = gz
      const fl = Math.sin(t * 12) * 0.95 + 0.25
      guide.current.children[0].rotation.z = fl; guide.current.children[1].rotation.z = -fl
      // 숲의 길잡이는 반딧불이다: 날개는 작고 빛이 크다
      const bug = gd.path === 1
      guide.current.scale.setScalar(bug ? 0.7 : 1.9)
      if (Math.random() < dt * (bug ? 30 : 9)) emit(stars, gx, gd.y, gz, rnd(-0.2, 0.2), rnd(-0.5, -0.1), rnd(-0.2, 0.2), rnd(0.6, 1), bug ? rnd(0.3, 0.6) : rnd(0.1, 0.18), bug ? 0.9 : 0.85, bug ? 1 : 0.7, bug ? 0.4 : 1)
    }
    s.grounded = P.grounded || P.mode === 'climb'; s.vy = P.vy; s.eat = P.eatT; s.cheer = P.cheer

    tick(motes, dt, -0.01, 0.2, 0.55, 0)
    tick(dust, dt, -0.15, 2.2, 0.42, 1.6)
    tick(stars, dt, 1.2, 1.5, 1, -0.3)
    tick(rain, dt, 0, 0, 0.5, 0)
    const sc = pointScale(gl, camera)
    flush(motes, sc); flush(dust, sc); flush(stars, sc); flush(rain, sc)

    // 나비: 제 꽃 둘레를 팔랑팔랑 맴돈다
    HOMES.forEach((_h, i) => {
      const g = flyers.current[i]
      if (!g) return
      const { x, y, z, on } = world.butterflies[i]
      g.visible = on
      g.position.set(x, y, z)
      g.rotation.y = Math.atan2(x - s.px[i], z - s.pz[i])
      s.px[i] = x; s.pz[i] = z
      const flap = Math.sin(t * 13 + i * 1.7) * 0.95 + 0.25
      g.children[0].rotation.z = flap; g.children[1].rotation.z = -flap
    })
  })

  const points = (p: Pool) => <points geometry={p.geo} material={p.mat} frustumCulled={false} renderOrder={5} />
  return (
    <>
      {points(dust)}
      {points(motes)}
      {points(stars)}
      {points(rain)}
      <group ref={guide} scale={1.9} visible={false}>
        <mesh geometry={guideWing} material={wingMat} castShadow />
        <mesh geometry={guideWing} material={wingMat} scale={[-1, 1, 1]} castShadow />
        <mesh rotation={[Math.PI / 2, 0, 0]} material={bodyMat}><capsuleGeometry args={[0.022, 0.2, 3, 6]} /></mesh>
      </group>
      {HOMES.map((_, i) => (
        <group key={i} ref={(g) => void (flyers.current[i] = g)}>
          <mesh geometry={wings[i]} material={wingMat} castShadow />
          <mesh geometry={wings[i]} material={wingMat} scale={[-1, 1, 1]} castShadow />
          <mesh rotation={[Math.PI / 2, 0, 0]} material={bodyMat}><capsuleGeometry args={[0.022, 0.2, 3, 6]} /></mesh>
        </group>
      ))}
    </>
  )
}
