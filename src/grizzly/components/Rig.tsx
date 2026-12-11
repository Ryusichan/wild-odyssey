import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { cam, camKeys } from '../game/input'
import { DEN, height } from '../game/terrain'
import { AGES, STEP, player as p, step } from '../game/world'
import { useGame } from '../game/store'
import { attachDrag } from '../../shared/ui'
import { SKY } from './Scenery'
import { SUN_OFFSET } from './Polish'
import { aimSeeThrough } from '../../shared/fx'

const focus = new THREE.Vector3()
const want = new THREE.Vector3()
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** 게임 루프 + 곰을 따라 도는 카메라 + 계절·냄새에 따라 바뀌는 빛 */
/** 점검용: ?zoom=0.4 처럼 주면 카메라가 그만큼 다가간다 */
const ZOOM = Number(new URLSearchParams(location.search).get('zoom')) || 1

export function Rig() {
  const sun = useRef<THREE.DirectionalLight>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const { scene, gl } = useThree()
  const acc = useRef(0)
  const dist = useRef(38)
  const season = useGame((s) => s.season)

  useEffect(() => {
    const t = sun.current.target
    scene.add(t)
    return () => void scene.remove(t)
  }, [scene])

  // 화면을 끌어 카메라를 돌린다
  useEffect(
    () =>
      attachDrag(gl.domElement, (dx, dy) => {
        cam.yaw -= dx * 0.006
        cam.moveYaw = cam.yaw // 손으로 돌리면 이동 방향도 바로 따라온다
        cam.pitch += dy * 0.004
        cam.lastInput = performance.now() / 1000
      }),
    [gl],
  )

  useFrame(({ camera, size }, delta) => {
    // 물리는 고정 간격으로 (프레임이 길어져도 조작감이 같다)
    acc.current += Math.min(delta, 0.1)
    while (acc.current >= STEP) { step(STEP); acc.current -= STEP }

    const now = performance.now() / 1000
    const playing = useGame.getState().status === 'playing'
    const [kx, ky] = camKeys()
    if (kx || ky) {
      cam.yaw -= kx * 2.2 * delta
      if (kx) cam.moveYaw = cam.yaw
      cam.pitch += ky * 1.2 * delta
      cam.lastInput = now
    }
    if (!playing) cam.yaw += delta * 0.08
    // 카메라는 시선(가는 방향)을 따라 돈다. 손으로 돌린 직후 1초는 기다린다.
    else if (p.speed > 3 && now - cam.lastInput > 1) {
      // 어느 쪽으로 가든 등 뒤로 돈다. 카메라 쪽으로 걸어오면(뒤로 가기) 크게 돌아서 다시 뒤에 선다.
      const d = wrap(Math.atan2(-p.vx, -p.vz) - cam.yaw)
      cam.yaw += Math.sign(d) * Math.min(Math.abs(d), (0.6 + Math.abs(d) * 1.3) * delta)
    }
    cam.pitch = Math.max(0.08, Math.min(1.25, cam.pitch))
    const title = useGame.getState().status === 'title'

    const a = AGES[p.age]
    // 세로 화면에서는 좌우가 좁으니 조금 더 물러난다
    const far = Math.min(1.6, Math.max(1, 1.15 / (size.width / size.height)))
    // 굴 안에서는 바위에 파묻히지 않게 바짝 붙고, 타이틀에서는 멀리서 굴을 바라본다
    const inDen = Math.hypot(p.x - DEN.x, p.z - DEN.z) < 4.5
    const goal = title ? 38 : inDen ? 3.4 : a.cam * far * ZOOM
    dist.current += (goal - dist.current) * Math.min(1, delta * 2)
    focus.lerp(want.set(p.x, p.y + 1.3 * a.scale, p.z), 1 - Math.exp(-12 * delta))
    // 타이틀에서는 나무 위로 올라가 숲을 내려다본다
    const pitch = title ? 0.62 : cam.pitch
    const cp = Math.cos(pitch), d = dist.current
    want.set(focus.x + Math.sin(cam.yaw) * cp * d, focus.y + Math.sin(pitch) * d, focus.z + Math.cos(cam.yaw) * cp * d)
    want.y = Math.max(want.y, height(want.x, want.z) + 0.8, 0.6)
    camera.position.copy(want)
    camera.lookAt(focus)
    // 곰을 가리는 나무·바위는 곰 둘레만 비쳐 보이게 한다 (타이틀에서는 끈다)
    aimSeeThrough(camera, p.x, p.y + 1.1 * a.scale, p.z, title ? 0 : Math.min(0.5, (3.4 * a.scale) / d))

    // 냄새를 맡는 동안은 세상이 어두워지고 냄새만 선명해진다
    const scent = useGame.getState().scent ? 0.35 : 1
    sun.current.intensity += (2.6 * scent - sun.current.intensity) * 0.15
    hemi.current.intensity += (1.5 * scent - hemi.current.intensity) * 0.15
    // 해는 조금 비스듬히: 나무 그림자가 길게 눕고 땅의 굴곡이 드러난다
    sun.current.position.set(p.x + SUN_OFFSET[0] * 1.25, p.y + SUN_OFFSET[1] * 1.25, p.z + SUN_OFFSET[2] * 1.25)
    sun.current.target.position.set(p.x, p.y, p.z)
  })

  return (
    <>
      <color attach="background" args={[SKY[season]]} />
      <fog attach="fog" args={[SKY[season], season === 'winter' ? 10 : 16, season === 'winter' ? 110 : 150]} />
      <hemisphereLight ref={hemi} args={['#e8f4ff', '#5d7f4a', 1.5]} />
      <directionalLight
        ref={sun}
        intensity={2.3}
        color={season === 'autumn' ? '#ffd9a0' : '#fff0cc'}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
    </>
  )
}
