import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { cam, camKeys } from '../game/input'
import { DECKS, FAR, FX, PG, land, dawn, dusk, height, night, skyOver } from '../game/level'
import { followMantis } from '../game/follow'
import { camOut, clearCamera, insideBody } from '../game/camera'
import { STEP, mantis, player as p, step, world } from '../game/world'
import { useGame } from '../game/store'
import { attachDrag } from '../../shared/ui'
import { aimSeeThrough } from '../../shared/fx'
import { fx } from './Fx'
import { cling } from './cling'
import { mood } from './Garden'

const focus = new THREE.Vector3(), want = new THREE.Vector3()
const SUN_DAY = new THREE.Color('#fff0c4'), SUN_NIGHT = new THREE.Color('#8fa8ff'), SKY_DAY = new THREE.Color('#eaf7ff'), SKY_NIGHT = new THREE.Color('#5a74c9'), FOG_DAY = new THREE.Color('#dcf0dc'), FOG_NIGHT = new THREE.Color('#141f3d'), FOG_RAIN = new THREE.Color('#aeb9bd'), SUN_DUSK = new THREE.Color('#ff9a52'), FOG_DUSK = new THREE.Color('#f6c9a0'), SUN_DAWN = new THREE.Color('#ffc9b8'), FOG_DAWN = new THREE.Color('#f7dfe2')
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** 점검용: ?zoom=0.5 처럼 주면 카메라가 그만큼 다가간다 */
const ZOOM = Number(new URLSearchParams(location.search).get('zoom')) || 1

/** 보기 화면(생물 둘러보기)에서 카메라가 사마귀 대신 볼 자리. on 이면 그 점을 d 만큼 떨어져서 돈다 */
export const view = { on: false, x: 0, y: 0, z: 0, d: 3 }

/** 게임 루프 + 사마귀를 따라가는 낮은 카메라 + 빛 */
export function Rig() {
  const sun = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!)
  const { scene, gl } = useThree()
  const acc = useRef(0), dist = useRef(9), fix = useRef(new THREE.Vector3())

  useEffect(() => {
    const t = sun.current.target
    scene.add(t)
    return () => void scene.remove(t)
  }, [scene])

  useEffect(() => attachDrag(gl.domElement, (dx, dy) => {
    cam.yaw -= dx * 0.006; cam.moveYaw = cam.yaw
    cam.pitch += dy * 0.004
    cam.lastInput = performance.now() / 1000
  }), [gl])

  useFrame(({ camera, size }, delta) => {
    acc.current += Math.min(delta, 0.1)
    while (acc.current >= STEP) { step(STEP); acc.current -= STEP }

    const now = performance.now() / 1000, status = useGame.getState().status
    const [kx, ky] = camKeys()
    if (kx || ky) { cam.yaw -= kx * 2.2 * delta; if (kx) cam.moveYaw = cam.yaw; cam.pitch += ky * 1.2 * delta; cam.lastInput = now }
    if (status === 'title') cam.yaw += delta * 0.1
    // 사마귀가 보는 쪽이 앞에 오도록 등 뒤로 돌아 선다 (follow.ts. 이야기와 모험이 같다)
    else if (status === 'playing') followMantis(delta, p, now - cam.lastInput)
    cam.pitch = Math.max(0.03, Math.min(1.25, cam.pitch))

    const m = mantis(), k0 = world.kid, k2 = world.kid2
    // 가까운 쪽 아이를 기준으로 카메라와 그림자를 넓힌다
    const k = { on: k0.on || k2.on, near: Math.min(k0.on ? k0.near : 99, k2.on ? k2.near : 99) }
    const far = Math.min(1.6, Math.max(1, 1.15 / (size.width / size.height)))
    // 아이가 가까이 오면 조금 물러나서 거인이 화면에 들어오게 한다
    const giant = k.on && k.near < 22 ? 1 + 0.7 * (1 - k.near / 22) : 1
    const goal = view.on ? view.d : (status === 'title' ? 9 : 4.3 * m.scale * giant) * far * ZOOM
    const px = view.on ? view.x : p.x, py = view.on ? view.y : p.y, pz = view.on ? view.z : p.z
    dist.current += (goal - dist.current) * Math.min(1, delta * 2)
    focus.lerp(view.on ? want.set(px, py, pz) : want.set(p.x + cling.cam.x, p.y + cling.cam.y + 0.55 * m.scale, p.z + cling.cam.z), 1 - Math.exp(-12 * delta))
    const cp = Math.cos(cam.pitch), d = dist.current
    want.set(focus.x + Math.sin(cam.yaw) * cp * d, focus.y + Math.sin(cam.pitch) * d, focus.z + Math.cos(cam.yaw) * cp * d)
    // 사람의 몸속으로 들어가지 않는다: 바짝 선 사람에게서는 돌아 나오고, 뒤에 선 사람 앞에서는 멈춘다. 옮긴 만큼(fix)은 부드럽게 따라가고, 그 사이에 몸속이면 바로 옮긴다
    if (!view.on && status !== 'title') {
      clearCamera(focus.x, focus.y, focus.z, want.x, want.y, want.z)
      const f = fix.current, ease = 1 - Math.exp(-7 * delta)
      f.x += (camOut.x - want.x - f.x) * ease; f.y += (camOut.y - want.y - f.y) * ease; f.z += (camOut.z - want.z - f.z) * ease
      if (insideBody(want.x + f.x, want.y + f.y, want.z + f.z)) f.set(camOut.x - want.x, camOut.y - want.y, camOut.z - want.z)
      want.add(f)
      // 조작 방향도 보이는 방향을 따라간다
      const turn = wrap(camOut.yaw - cam.yaw) * Math.min(1, delta * 4)
      if (Math.abs(turn) > 1e-5) { cam.yaw += turn; cam.moveYaw = cam.yaw }
    }
    want.y = Math.max(want.y, height(want.x, want.z) + 0.3)
    // 놀이터: 삽·벤치·마루 밑에 숨었을 때는 카메라도 그 밑으로 내려와서 판에 가리지 않게 한다
    if (!view.on && p.x > PG.gate) for (const dk of DECKS) if (p.x > dk.x0 && p.x < dk.x1 && p.z > dk.z0 && p.z < dk.z1 && p.y < dk.under) want.y = Math.min(want.y, dk.under - 0.35)
    // 작은 맵의 통나무·의자·큰 버섯 밑에서도 같다
    if (!view.on && p.x < FAR && land.f) {
      const x = p.x - FX, dip = (under: number) => { if (p.y < under - 0.2 && under - p.y < 12) want.y = Math.min(want.y, under - 0.35) }
      for (const q of land.f.plates ?? []) if (x > q.x0 && x < q.x1 && p.z > q.z0 && p.z < q.z1) dip(q.under)
      for (const q of land.f.pads ?? []) if (q.k !== 'lily' && Math.hypot(x - q.x, p.z - q.z) < q.r) dip(q.under)
    }
    camera.position.copy(want)
    camera.lookAt(focus)
    // 거인의 발걸음에 땅이 울린다
    if (fx.shake > 0) { camera.position.y += Math.sin(now * 47) * fx.shake; camera.position.x += Math.sin(now * 39 + 1) * fx.shake * 0.5 }
    // 사마귀를 가리는 풀은 사마귀 둘레만 비쳐 보이게 한다 (풀숲에 숨어도 내 사마귀는 보여야 한다)
    aimSeeThrough(camera, px + (view.on ? 0 : cling.off.x), py + (view.on ? 0 : cling.off.y + 0.4 * m.scale), pz + (view.on ? 0 : cling.off.z), status === 'title' ? 0 : Math.min(0.5, 1.5 / d))

    // 밤의 숲: 달빛처럼 푸르고 어둡다
    const n = night(px), du = dusk(px), da = dawn(px)
    sun.current.intensity = (2.7 - 2.2 * n) * (1 - 0.72 * mood.gloom); sun.current.color.copy(SUN_DAY).lerp(SUN_DUSK, du * 0.8).lerp(SUN_DAWN, da * 0.7).lerp(SUN_NIGHT, n)
    // 놀이터 스테이지의 해 질 녘·아침: 하늘빛도 같이 물든다
    const od = skyOver.dusk * du, oa = skyOver.dawn * da
    hemi.current.intensity = (1.35 - 0.75 * n) * (1 - 0.22 * mood.gloom) * (1 - 0.32 * od - 0.12 * oa); hemi.current.color.copy(SKY_DAY).lerp(SUN_DUSK, od * 0.55).lerp(SUN_DAWN, oa * 0.35).lerp(SKY_NIGHT, n)
    if (scene.fog) scene.fog.color.copy(FOG_DAY).lerp(FOG_RAIN, mood.gloom).lerp(FOG_DUSK, du * 0.8).lerp(FOG_DAWN, da * 0.7).lerp(FOG_NIGHT, n)
    // 그림자: 평소에는 사마귀 둘레만 또렷하게, 아이가 다가오면 거인이 들어가게 넓힌다
    const span = k.on && k.near < 40 ? 34 : 15, sc = sun.current.shadow.camera
    if (sc.right !== span) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.updateProjectionMatrix() }
    sun.current.position.set(px + 18 + 14 * du, py + 34 - 16 * du, pz + 12)
    sun.current.target.position.set(px, py, pz)
  })

  return (
    <>
      <color attach="background" args={['#cfeaf2']} />
      <fog attach="fog" args={['#dcf0dc', 30, 190]} />
      <hemisphereLight ref={hemi} args={['#eaf7ff', '#7fae58', 1.35]} />
      <directionalLight
        ref={sun} intensity={2.7} color="#fff0c4" castShadow
        shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03}
        shadow-camera-left={-15} shadow-camera-right={15} shadow-camera-top={15} shadow-camera-bottom={-15} shadow-camera-near={1} shadow-camera-far={110}
      />
    </>
  )
}
