// 숲의 배경 동물: 참새, 오리, 개구리, 도마뱀붙이, 닭. 게임 규칙과는 무관하고 화면에서만 움직인다.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { height, riverX, WATER } from '../game/terrain'
import { world } from '../game/world'
import { bake, fitMatrix, fuse, modelUrl, top, useRigged, type Rigged } from '../../shared/models'

const NAMES = ['duck', 'frog', 'chicken'] as const
type Name = (typeof NAMES)[number]
for (const n of [...NAMES, 'sparrow', 'gecko']) useGLTF.preload(modelUrl(n), false)

/** 모델마다: 키, 머리가 반대로 잡히면 뒤집기 */
const LOOK: Record<Name, { height: number; flip?: boolean }> = {
  duck: { height: 0.55 },
  frog: { height: 0.32 },
  chicken: { height: 0.5 },
}
const cache = new Map<string, { geo: THREE.BufferGeometry; mats: THREE.Material[] }>()

function useStatic(name: Name) {
  const { scene } = useGLTF(modelUrl(name), false)
  return useMemo(() => {
    let m = cache.get(name)
    if (!m) {
      const parts = bake(scene)
      const fit = fitMatrix(parts, { height: LOOK[name].height, head: top })
      if (LOOK[name].flip) fit.premultiply(new THREE.Matrix4().makeRotationY(Math.PI))
      cache.set(name, (m = fuse(parts, fit)))
    }
    return m
  }, [scene, name])
}

/** 여러 마리를 한 번에 그리고, 마리마다 place 가 위치·방향을 정한다 */
function Flock({ name, count, place }: { name: Name; count: number; place: (i: number, t: number, o: THREE.Object3D) => void }) {
  const m = useStatic(name)
  const ref = useRef<THREE.InstancedMesh>(null!)
  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    for (let i = 0; i < count; i++) {
      o.rotation.set(0, 0, 0)
      o.scale.setScalar(1)
      place(i, clock.elapsedTime, o)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
    }
    ref.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[m.geo, m.mats, count]} frustumCulled={false} castShadow />
}

const rnd = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }

/** 새: 나무 위를 크게 원을 그리며 난다 */
const BIRDS = [[-40, -20], [-10, 20], [20, -40], [55, 10], [-55, 40], [0, -70], [70, -50]]
function birds(i: number, t: number, o: THREE.Object3D) {
  const [cx, cz] = BIRDS[i]
  const r = 14 + rnd(i, 1) * 10, w = (0.16 + rnd(i, 2) * 0.1) * (i % 2 ? 1 : -1)
  const a = t * w + i * 2
  o.position.set(cx + Math.cos(a) * r, 13 + rnd(i, 3) * 6 + Math.sin(t * 0.7 + i) * 1.2, cz + Math.sin(a) * r)
  // 가는 방향을 보고, 도는 쪽으로 몸을 기울인다
  o.rotation.set(Math.sin(t * 0.7 + i) * 0.12, Math.atan2(-Math.sin(a) * w, Math.cos(a) * w), -Math.sign(w) * 0.35, 'YXZ')
}

/** 오리: 강물 위를 오르내린다 */
const DUCKS = [-46, -18, 8, 30, 52]
function ducks(i: number, t: number, o: THREE.Object3D) {
  const z = DUCKS[i] + Math.sin(t * 0.12 + i * 1.7) * 6
  const dz = Math.cos(t * 0.12 + i * 1.7)
  const x = riverX(z) + (rnd(i, 1) - 0.5) * 3
  o.position.set(x, WATER - 0.06 + Math.sin(t * 2 + i) * 0.025, z)
  o.rotation.set(0, Math.atan2((riverX(z + dz) - riverX(z)) , dz) , Math.sin(t * 1.6 + i) * 0.05)
}

/** 땅 위의 작은 동물: 집 근처에서 잠깐 움직이고 한참 쉰다 */
function hopper(homes: number[][], period: number, moveFor: number, range: number, hop: number) {
  const spot = (i: number, n: number): [number, number] => [homes[i][0] + (rnd(i, n) - 0.5) * range, homes[i][1] + (rnd(i, n + 0.5) - 0.5) * range]
  return (i: number, t: number, o: THREE.Object3D) => {
    const u = t / period + rnd(i, 9)
    const n = Math.floor(u), f = Math.min(1, (u - n) / moveFor)
    const [ax, az] = spot(i, n), [bx, bz] = spot(i, n + 1)
    const e = f * f * (3 - 2 * f)
    const x = ax + (bx - ax) * e, z = az + (bz - az) * e
    o.position.set(x, Math.max(height(x, z), WATER) + Math.sin(f * Math.PI) * hop, z)
    o.rotation.y = Math.atan2(bx - ax, bz - az)
  }
}
// 개구리는 강가에 앉아 있다가 곰이 다가오면 물로 뛰어든다 (자리와 움직임은 game/world.ts 가 정한다)
function frogs(i: number, t: number, o: THREE.Object3D) {
  const f = world.frogs[i]
  // 앉아 있을 땐 이따금 목을 부풀리듯 몸을 들썩인다
  const idle = f.t > 0 ? 0 : Math.max(0, Math.sin(t * 2.3 + i * 1.9)) ** 8 * 0.05
  o.position.set(f.x, f.y + idle, f.z)
  o.rotation.set(f.t > 0 ? -Math.cos(Math.PI * f.t) * 0.7 : 0, f.face, 0, 'YXZ')
  o.scale.setScalar(f.hide > 0 ? 0.001 : 1.5)
}
// 닭은 굴 앞 풀밭을 종종거리며 돌아다닌다
const chickens = hopper([[-44, -30], [-40, -34], [-36, -26], [-42, -22]], 3.6, 0.45, 5, 0.03)
const lizards = hopper([[-50, -24], [-30, -8], [-14, 12], [4, -30], [-40, 20]], 4.5, 0.08, 5, 0)

/** 뼈대가 든 동물 한 마리: place 로 자리를 잡고 move 로 뼈를 움직인다 */
function One({ name, size, i, place, move }: { name: string; size: number; i: number; place: (i: number, t: number, o: THREE.Object3D) => void; move: (rig: Rigged, t: number, speed: number) => void }) {
  const rig = useRigged(name, size)
  const ref = useRef<THREE.Group>(null!)
  const last = useRef(new THREE.Vector3())
  useFrame(({ clock }, dt) => {
    const g = ref.current
    last.current.copy(g.position)
    place(i, clock.elapsedTime, g)
    move(rig, clock.elapsedTime + i * 1.7, g.position.distanceTo(last.current) / Math.max(dt, 1e-3))
  })
  return (
    <group ref={ref}>
      <primitive object={rig.holder} />
    </group>
  )
}
/** 참새: 날개를 파닥인다 */
const flap = (rig: Rigged, t: number) => {
  const f = Math.sin(t * 16) * 0.9
  rig.pose('wing.L', 0, 0, f)
  rig.pose('wing.R', 0, 0, -f)
  rig.pose('tail.01', Math.sin(t * 16 + 1) * 0.12)
}
/** 도마뱀붙이: 움직일 때만 다리와 꼬리를 재빨리 흔든다 */
const scurry = (rig: Rigged, t: number, speed: number) => {
  const m = Math.min(1, speed / 1.5), s = Math.sin(t * 22) * 0.6 * m
  rig.pose('leg.F.L', s); rig.pose('leg.B.R', s); rig.pose('leg.F.R', -s); rig.pose('leg.B.L', -s)
  rig.pose('body', 0, Math.sin(t * 22) * 0.12 * m)
  rig.pose('tail.01', 0, Math.sin(t * 22 + 1) * 0.35 * m + Math.sin(t * 1.3) * 0.15)
}

/** 점검용: ?zoo 를 붙이면 시작 지점 옆에 네 모델을 크게 세워 둔다 (머리가 카메라 반대쪽을 보면 정상) */
const ZOO = new URLSearchParams(location.search).has('zoo')
function zoo(k: number) {
  return (_: number, __: number, o: THREE.Object3D) => {
    o.position.set(-61 + k * 2, height(-61 + k * 2, -33) + 0.05, -33)
    o.scale.setScalar(3)
  }
}

export function Ambient() {
  return (
    <>
      {BIRDS.map((_, i) => <One key={i} name="sparrow" size={0.75} i={i} place={birds} move={flap} />)}
      {[0, 1, 2, 3, 4].map((i) => <One key={i} name="gecko" size={0.16} i={i} place={lizards} move={scurry} />)}
      <Flock name="duck" count={DUCKS.length} place={ducks} />
      <Flock name="frog" count={world.frogs.length} place={frogs} />
      <Flock name="chicken" count={4} place={chickens} />
      {ZOO && NAMES.map((n, k) => <Flock key={n} name={n} count={1} place={zoo(k)} />)}
    </>
  )
}
