import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { cam, camKeys } from '../game/input'
import { CAVE, height, map } from '../game/terrain'
import { STEP, player as p, step, world } from '../game/world'
import { STAGES } from '../game/stages'
import { useGame } from '../game/store'
import { attachDrag } from '../../shared/ui'
import { DEEP, SKY } from './Scenery'
import { SUN_OFFSET, rushK } from './Polish'

const focus = new THREE.Vector3()
const want = new THREE.Vector3()
const sky = new THREE.Color(SKY), deep = new THREE.Color(DEEP), night = new THREE.Color('#0d2c66')
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** 주소에 ?zoom=0.3 을 붙이면 카메라가 그만큼 바짝 붙는다 (확인용) */
const ZOOM = typeof location !== 'undefined' ? Number(new URLSearchParams(location.search).get('zoom')) || 1 : 1

/** 게임 루프 + 펭귄을 따라 도는 카메라 + 물 위/물속에 따라 바뀌는 빛 */
export function Rig() {
  const sun = useRef<THREE.DirectionalLight>(null!)
  const hemi = useRef<THREE.HemisphereLight>(null!)
  const { scene, gl } = useThree()
  const acc = useRef(0)
  const dist = useRef(16)

  useEffect(() => {
    scene.background = new THREE.Color(SKY)
    scene.fog = new THREE.Fog(SKY, 50, 210)
    const t = sun.current.target
    scene.add(t)
    return () => {
      scene.remove(t)
      scene.fog = null
      document.documentElement.style.removeProperty('--rush')
    }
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
    const status = useGame.getState().status
    const [kx, ky] = camKeys()
    if (kx || ky) {
      cam.yaw -= kx * 2.2 * delta
      if (kx) cam.moveYaw = cam.yaw
      cam.pitch += ky * 1.2 * delta
      cam.lastInput = now
    }
    if (status === 'paused') { /* 메뉴를 연 동안에는 화면도 멈춘다 */ }
    else if (status !== 'playing' || world.party > 0) cam.yaw += delta * (world.party > 0 ? 0.35 : 0.08)
    // 카메라는 시선(가는 방향)을 따라 돈다. 손으로 돌린 직후 1초는 기다린다.
    else if (p.speed > 2.5 && now - cam.lastInput > 1) {
      // 어느 쪽으로 가든 등 뒤로 돈다. 카메라 쪽으로 걸어오면(뒤로 가기) 크게 돌아서 다시 뒤에 선다.
      const d = wrap(Math.atan2(-p.vx, -p.vz) - cam.yaw)
      cam.yaw += Math.sign(d) * Math.min(Math.abs(d), (0.6 + Math.abs(d) * 1.3) * delta)
    }
    const diving = p.swimming && p.y < -0.9
    // 물속에서는 아래에서 올려다볼 수도 있다
    cam.pitch = Math.max(diving ? -0.5 : 0.06, Math.min(1.25, cam.pitch))

    // 세로 화면에서는 좌우가 좁으니 조금 더 물러난다
    const far = Math.min(1.6, Math.max(1, 1.15 / (size.width / size.height)))
    // 얼음 동굴 안에서는 벽에 파묻히지 않게 바짝 붙는다
    const inCave = !!map().cave && Math.hypot(p.x - CAVE.x, p.z - (CAVE.z - 5)) < 8
    // 빠르게 미끄러질수록 카메라가 바짝 붙고 낮아져서 땅이 빠르게 스쳐 보인다
    const rush = rushK()
    // 마지막 스테이지에 골인하면 카메라가 천천히 물러나 큰 무리 전체가 보인다
    const finale = world.party > 0 && world.stage === STAGES.length - 1
    const goal = finale ? 46 : status === 'title' ? 13 : inCave ? 4.2 : (p.sliding ? 9.5 - rush * 3 : diving ? 6.5 : 7.5) * far * ZOOM
    dist.current += (goal - dist.current) * Math.min(1, delta * (finale ? 0.35 : 2))
    if (finale) cam.pitch += (0.62 - cam.pitch) * Math.min(1, delta * 0.6)
    focus.lerp(want.set(p.x, p.y + 0.9, p.z), 1 - Math.exp(-12 * delta))
    const cp = Math.cos(cam.pitch)
    let d = dist.current
    want.set(focus.x + Math.sin(cam.yaw) * cp * d, focus.y + Math.sin(cam.pitch) * d, focus.z + Math.cos(cam.yaw) * cp * d)
    // 잠수 중에 카메라 자리가 얼음덩이나 뭍 밑이면(물이 없다) 물이 있는 데까지 바짝 당긴다
    for (let k = 0; diving && k < 4 && height(want.x, want.z) + 0.7 > -0.45; k++) {
      d *= 0.6
      want.set(focus.x + Math.sin(cam.yaw) * cp * d, focus.y + Math.sin(cam.pitch) * d, focus.z + Math.cos(cam.yaw) * cp * d)
    }
    // 땅(바다 바닥) 아래로 들어가지 않는다. 물 위에 있을 때는 카메라도 수면 위에 둔다.
    want.y = Math.max(want.y, height(want.x, want.z) + 0.7)
    if (!diving) want.y = Math.max(want.y, 0.5)
    // 잠수하면 카메라도 반드시 물속으로 따라 들어간다 (위에서 내려다보는 각도여도 수면 아래에 머문다).
    // 수면에 걸치면 화면이 반씩 갈라져 보이므로 조금 더 아래에 둔다
    else want.y = Math.max(Math.min(want.y, -0.45), Math.min(height(want.x, want.z) + 0.7, -0.45))
    // 물에 들어가고 나올 때 화면이 튀지 않게 부드럽게 따라간다
    camera.position.lerp(want, 1 - Math.exp(-9 * delta))
    camera.lookAt(focus)
    document.documentElement.style.setProperty('--rush', rush.toFixed(2))
    // 눈사태가 바짝 쫓아오면 땅이 울린다
    if (world.aval.on) {
      const near = Math.max(0, 1 - (p.x - world.aval.x) / 45) * 0.14
      camera.position.x += Math.sin(now * 61) * near
      camera.position.y += Math.sin(now * 47 + 2) * near
    }
    // 최고 속도에 가까우면 화면이 잘게 떨린다
    if (rush > 0.3) {
      const sh = (rush - 0.3) * 0.05
      camera.position.x += Math.sin(now * 53) * sh
      camera.position.y += Math.sin(now * 67 + 1) * sh
    }
    // 빠르게 헤엄치거나 미끄러질 때는 시야가 넓어져 속도감이 난다
    const pc = camera as THREE.PerspectiveCamera
    const fov = 55 + Math.min(16, Math.max(0, p.speed - 6) * 1.7) + rush * 10
    if (Math.abs(pc.fov - fov) > 0.05) { pc.fov += (fov - pc.fov) * Math.min(1, delta * 3); pc.updateProjectionMatrix() }

    // 물속에서는 온 세상이 파랗고 멀리가 보이지 않는다
    // 스테이지마다 하늘·안개·빛이 다르다
    const th = STAGES[world.stage].theme
    sky.set(th.sky)
    hemi.current.color.set(th.hemi[0]); hemi.current.groundColor.set(th.hemi[1]); hemi.current.intensity = th.hemi[2]
    sun.current.color.set(th.sun[0]); sun.current.intensity = th.sun[1]
    const under = camera.position.y < 0
    const fog = scene.fog as THREE.Fog
    const bg = scene.background as THREE.Color
    bg.lerp(under ? (th.night ? night : deep) : sky, 0.2)
    fog.color.copy(bg)
    // 눈보라가 몰아치면 바로 앞만 보인다
    const gust = world.gust
    fog.near += ((under ? 1 : th.fog[0] * (1 - gust * 0.7)) - fog.near) * 0.2
    fog.far += ((under ? STAGES[world.stage].murk ?? 74 : th.fog[1] * (1 - gust * 0.6)) - fog.far) * 0.2

    // 해는 비스듬히 떠 있다: 그림자가 길게 눕고 눈 언덕의 굴곡이 드러난다
    sun.current.position.set(p.x + SUN_OFFSET[0] * 1.3, Math.max(p.y, 0) + SUN_OFFSET[1] * 1.3, p.z + SUN_OFFSET[2] * 1.3)
    sun.current.target.position.set(p.x, p.y, p.z)
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#ffffff', '#b9d8ee', 1.9]} />
      <directionalLight
        ref={sun}
        intensity={2.2}
        color="#fff8ec"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0005}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={28}
        shadow-camera-bottom={-28}
        shadow-camera-near={1}
        shadow-camera-far={90}
      />
    </>
  )
}
