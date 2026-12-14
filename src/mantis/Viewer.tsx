import { useEffect, useRef, useState } from 'react'
import type * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Mantis, pose } from './components/Mantis'
import { Kid, kidLook } from './components/Kid'
import { Bird, birdWing } from './components/Bird'
import { CRICKET, FROG, JAR, LAMPS, MOTH_FROM, SHELTERS, WEBS, antAt, gilaAt, height, night } from './game/level'
import { loadWorld, mantis, player, world } from './game/world'
import { cam } from './game/input'
import { missionOf } from './game/story'
import { useGame } from './game/store'
import { Rig, view } from './components/Rig'
import { Garden } from './components/Garden'
import { Toys } from './components/Toys'
import { Fx } from './components/Fx'
import { Night } from './components/Night'

const STAGES: [number, string][] = [[1, '어린 사마귀'], [3, '날개 싹'], [5, '성충']]
const POSES: [string, string][] = [['', '서 있기'], ['walk', '걷기'], ['jump', '점프'], ['camo', '위장'], ['strike', '앞발'], ['hunt', '사냥'], ['groom', '몸단장'], ['cheer', '기쁨'], ['climb', '오르기'], ['hang', '매달리기'], ['fly', '날기']]

const WHO: [string, string][] = [['mantis', '사마귀'], ['kid', '아이'], ['bird', '새'], ['zoo', '생물']]
const KID_POSES: [string, string][] = [['', '서 있기'], ['walk', '걷기'], ['watch', '쪼그려 보기'], ['hand', '손 뻗기'], ['net', '채집망']]
const BIRD_POSES: [string, string][] = [['', '서 있기'], ['fly', '날기'], ['dive', '내리꽂기']]
const KS = Number(new URLSearchParams(location.search).get('ks')) || 0.062

/** 아이: 게임의 아이를 줄여서 세운다. 손·채집망은 2.6초마다 내리친다 */
function KidShow({ p }: { p: string }) {
  const c = useRef(0)
  useFrame((_s, dt) => {
    const k = world.kid, act = p === 'hand' || p === 'net'
    c.current = act ? (c.current + dt) % 2.6 : 0
    const u = c.current, down = u < 1.2 ? 0 : u < 1.45 ? (u - 1.2) / 0.25 : u < 2 ? 1 : 1 - (u - 2) / 0.6
    Object.assign(k, { on: true, x: 0, z: 0, facing: 0, moving: p === 'walk', walk: p === 'walk' ? k.walk + dt * 1.5 : 0, mode: act ? p : p === 'watch' ? 'watch' : 'wander', tool: p === 'net' ? 'net' : 'hand', tx: 0, tz: 8, ty: height(0, 8), down, warn: Math.min(1, u / 1.2) })
  })
  useEffect(() => () => { world.kid.on = false; world.kid.mode = 'wander' }, [])
  return <group scale={KS} position={[0, -height(0, 0) * KS, 0]}><Kid /></group>
}

/** 사마귀 눈높이: 손이 내려오는 자리 옆 풀밭에서 아이를 올려다본다 (게임에서 실제로 보이는 모습) */
function Eye({ low }: { low: boolean }) {
  const camera = useThree((s) => s.camera), controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3; update: () => void } | null
  useEffect(() => {
    if (!controls) return
    if (low) { camera.position.set(1.0, 0.07, 1.75); controls.target.set(0, 0.6, 0.3) } else { camera.position.set(2.9, 1.6, 3.4); controls.target.set(0, 1, 0) }
    controls.update()
  }, [low, camera, controls])
  return null
}

function BirdShow({ p }: { p: string }) {
  const g = useRef<THREE.Group>(null!)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    birdWing.v = p === 'dive' ? 1.1 : Math.sin(t * 9) * 0.6
    g.current.position.y = p ? 1 + (p === 'dive' ? 0 : Math.sin(t * 9 + 1.6) * 0.04) : 0
    g.current.rotation.x = p === 'dive' ? 0.6 : 0
  })
  return <Bird ref={g} fly={!!p} scale={0.3} />
}

/**
 * 생물 둘러보기: 게임 세상을 그대로 띄우고, 고른 생물을 카메라가 따라다닌다 (끌어서 돌려 본다).
 * 각 항목은 [이름, 지금 있는 자리, 보는 거리]. 사마귀는 그리지 않는다.
 */
const g0 = (x: number, z: number, up = 0) => ({ x, y: height(x, z) + up, z })
const ZOO: [string, () => { x: number; y: number; z: number }, number][] = [
  ['진딧물', () => world.aphids[0], 1.3],
  ['파리', () => world.flies[0], 1.3],
  ['나방', () => world.flies[MOTH_FROM], 1.8],
  ['꿀벌', () => world.bees[0], 1.6],
  ['메뚜기', () => { const h = world.hoppers[0]; return { x: h.x, y: h.y + 0.2, z: h.z } }, 2.2],
  ['개미', () => { const a = antAt(0, world.t); return g0(a.x, a.z, 0.1) }, 1.4],
  ['귀뚜라미', () => g0(CRICKET[world.cricket.spot][0], CRICKET[world.cricket.spot][1], 0.2), 2],
  ['게코 도마뱀', () => g0(world.liz.x, world.liz.z, 0.5), 6],
  ['힐러 몬스터', () => { const g = gilaAt(world.t); return { x: g.x, y: g.y + 0.4, z: g.z } }, 6],
  ['개구리', () => g0(FROG.x, FROG.z, 0.9), 6],
  ['거미', () => g0(WEBS[0].x, WEBS[0].z, 2.5), 3.4],
  ['큰 버섯', () => g0(SHELTERS[0].x, SHELTERS[0].z, 2.5), 9],
  ['빛나는 버섯', () => g0(LAMPS[0][0], LAMPS[0][1], 0.8), 4],
  ['나뭇잎 배', () => world.boats[0], 5],
  ['채집통', () => g0(JAR.x, JAR.z, 1.2), 7],
]

function ZooDrive({ sel, bait, zoom }: { sel: number; bait: boolean; zoom: number }) {
  const lamp = useRef<THREE.PointLight>(null!)
  useEffect(() => {
    loadWorld(true, { mission: missionOf('moth') })
    useGame.setState({ status: 'playing' })
    view.on = true
    return () => { view.on = false; useGame.setState({ status: 'title' }) }
  }, [])
  useFrame(() => {
    const [, at, d] = ZOO[sel], c = at()
    Object.assign(view, { x: c.x, y: c.y, z: c.z, d: d * zoom })
    // 사마귀는 보이지 않는 채로: 평소에는 멀리 치워 두고, '곁에 두기'를 켜면 생물 옆에 세워 반응(달아나기, 노리기)을 본다
    const x = bait ? c.x + 2.2 : -52, z = bait ? c.z + 0.8 : 0
    Object.assign(player, { x, z, y: height(x, z), vx: 0, vy: 0, vz: 0, grounded: true, on: -1, mode: 'ground', caughtT: 0, jar: false })
    world.kid.on = false; world.beesOn = true; world.jar.on = true
  }, -1)
  // 밤 숲의 생물(나방, 귀뚜라미, 거미)도 보이도록 카메라에 등을 달아 둔다
  useFrame(({ camera }) => { lamp.current.position.copy(camera.position); lamp.current.intensity = 2.6 * night(view.x) })
  return <pointLight ref={lamp} decay={0} color="#fff2d8" />
}

/** ?card: 첫 화면 카드 그림을 찍는 구도 (사마귀는 왼쪽, 오른쪽은 글자가 올라갈 흐린 풀빛 배경, 버튼 없음) */
const CARD = new URLSearchParams(location.search).has('card')

/** 걷는 모습은 제자리에서 다리만 움직이게 한다 */
function Drive({ p }: { p: string }) {
  const fly = useRef<THREE.Group>(null!), clock = useRef(0), jt = useRef(0)
  useFrame(({ clock: c }, dt) => {
    // 사냥: 파리가 날아와 앉는다 → 가만히 노린다 → 갈고리처럼 벌린 앞발을 번개같이 내밀어 접으며 낚아챈다(0.24초, 멈추지 않는다) → 입에 물고 먹는다 (3.6초마다)
    const hunt = p === 'hunt', sc = mantis().scale
    // 점프: 게임과 같은 힘과 중력으로 제자리에서 되풀이해 뛴다 (1.7초마다)
    jt.current = p === 'jump' ? (jt.current + dt) % 1.7 : 0
    const v0 = mantis().jump, air = jt.current - 0.35, jy = p === 'jump' && air > 0 ? Math.max(0, v0 * air - 9 * air * air) : 0
    clock.current = hunt ? (clock.current + dt) % 3.6 : 0
    const k = clock.current
    if (hunt && k >= 1.5 && k - dt < 1.5) player.strikeT = 0.24
    // 순식간에: 앞발이 다 뻗은 순간(0.12초) 곧바로 낚아채 되돌아온다. 멈추지 않는다
    if (hunt && k >= 1.62 && k - dt < 1.62) player.eatT = 1.5
    player.strikeT = Math.max(0, player.strikeT - dt); player.eatT = hunt ? Math.max(0, player.eatT - dt) : 0
    const come = Math.min(1, k / 0.8), e = come * come * (3 - 2 * come)
    fly.current.visible = hunt && k < 1.62
    fly.current.position.set((1 - e) * 1.6, (0.25 + (1 - e) * 0.9 + Math.sin(e * Math.PI) * 0.3) * sc, 0.62 * sc)
    fly.current.rotation.y = -1.2 + Math.sin(c.elapsedTime * 3) * 0.2
    fly.current.children[1].rotation.z = come < 1 ? Math.sin(c.elapsedTime * 80) * 0.7 : 0.15
    fly.current.children[2].rotation.z = come < 1 ? -Math.sin(c.elapsedTime * 80) * 0.7 : -0.15

    Object.assign(player, { x: 0, y: p === 'fly' ? 0.6 : jy, z: 0, vx: 0, vy: 0, vz: 0, facing: CARD ? 0.55 : 0, speed: p === 'walk' ? 2.6 : 0, grounded: p !== 'fly' && jy <= 0, fly: p === 'fly' ? 2 : 0, wings: p === 'fly', mode: 'ground', camo: false, caughtT: 0, moltT: 0 })
  })
  return (
    <group ref={fly} visible={false}>
      <mesh scale={[0.8, 0.8, 1.3]} castShadow><sphereGeometry args={[0.06, 12, 10]} /><meshStandardMaterial color="#3d4652" roughness={0.5} /></mesh>
      <group position={[0.02, 0.04, 0]}><mesh position={[0.07, 0, -0.02]} scale={[1, 0.08, 0.55]}><sphereGeometry args={[0.08, 10, 6]} /><meshStandardMaterial color="#e8f4ff" transparent opacity={0.6} /></mesh></group>
      <group position={[-0.02, 0.04, 0]}><mesh position={[-0.07, 0, -0.02]} scale={[1, 0.08, 0.55]}><sphereGeometry args={[0.08, 10, 6]} /><meshStandardMaterial color="#e8f4ff" transparent opacity={0.6} /></mesh></group>
      {[1, -1].map((s) => <mesh key={s} position={[0.03 * s, 0.015, 0.065]}><sphereGeometry args={[0.024, 8, 6]} /><meshStandardMaterial color="#b0372c" roughness={0.3} /></mesh>)}
    </group>
  )
}

/** 사마귀 모델 보기 (#mantis-model): 끌어서 돌리고, 휠·두 손가락으로 당겨 본다 */
export function Viewer({ onExit }: { onExit: () => void }) {
  const [lv, setLv] = useState(5), [p, setP] = useState(''), [spin, setSpin] = useState(true), [who, setWho] = useState('mantis'), [low, setLow] = useState(false), [look, setLook] = useState(0)
  useEffect(() => { kidLook.v = look; return () => { kidLook.v = -1 } }, [look])
  const poses = who === 'kid' ? KID_POSES : who === 'bird' ? BIRD_POSES : POSES
  useEffect(() => { world.level = lv }, [lv])
  useEffect(() => { pose.v = who !== 'mantis' || p === 'walk' || p === 'fly' || p === 'hunt' || p === 'jump' || !p ? null : p }, [p, who])
  useEffect(() => () => { pose.v = null; pose.grip = 0 }, [])
  const chip = (on: boolean): React.CSSProperties => ({ border: 0, borderRadius: 999, padding: '9px 16px', font: "400 15px 'Jua', sans-serif", cursor: 'pointer', background: on ? '#57b84a' : '#fff', color: on ? '#fff' : '#3b4a3a', boxShadow: '0 3px 10px rgba(30,70,40,0.18)' })
  const row: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }
  const [zoo, setZoo] = useState(0), [bait, setBait] = useState(false), [zoom, setZoom] = useState(1)
  const tabs = (
    <div style={{ ...row, pointerEvents: 'auto' }}>
      {WHO.map(([k, name]) => <button key={k} style={chip(who === k)} onClick={() => { setWho(k); setP('') }}>{name}</button>)}
    </div>
  )
  if (who === 'zoo') return (
    <>
      <Canvas shadows flat dpr={[1, 1.5]} camera={{ fov: 55, near: 0.08, far: 320, position: [-46, 4, 6] }}>
        <ZooDrive sel={zoo} bait={bait} zoom={zoom} />
        <Rig />
        <Garden />
        <Toys />
        <Fx />
        <Night />
      </Canvas>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 14, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', pointerEvents: 'none' }}>
        {tabs}
        <div style={{ ...row, pointerEvents: 'auto' }}>
          <button style={chip(bait)} onClick={() => setBait(!bait)}>사마귀를 곁에 두기</button>
          <button style={chip(false)} onClick={() => setZoom(Math.max(0.4, zoom * 0.75))}>가까이</button>
          <button style={chip(false)} onClick={() => setZoom(Math.min(4, zoom / 0.75))}>멀리</button>
          <button style={chip(false)} onClick={() => { cam.yaw += Math.PI / 4 }}>돌리기</button>
          <button style={chip(false)} onClick={onExit}>나가기</button>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 16, ...row, padding: '0 12px' }}>
        {ZOO.map(([name], i) => <button key={name} style={chip(zoo === i)} onClick={() => setZoo(i)}>{name}</button>)}
      </div>
    </>
  )
  if (CARD) return (
    <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 60% 70% at 64% 26%, #e6f58c 0%, #9fd455 30%, #58a63e 62%, #2f7a36 100%)' }}>
      <Canvas shadows flat dpr={[1, 2]} camera={{ fov: 30, near: 0.05, far: 60, position: [1.35, 1.0, 3.1] }} onCreated={({ camera }) => camera.lookAt(1.05, 0.72, 0)}>
        <fog attach="fog" args={['#62ad41', 3.2, 7.5]} />
        <hemisphereLight args={['#f6ffe0', '#7fb85a', 1.35]} />
        <directionalLight position={[3, 6, 4]} intensity={2.7} color="#fff3c4" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} />
        <Drive p="" />
        <Mantis />
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[14, 64]} /><meshStandardMaterial color="#6cb845" roughness={0.95} /></mesh>
      </Canvas>
    </div>
  )
  return (
    <>
      <Canvas shadows flat dpr={[1, 2]} camera={{ fov: 35, near: 0.05, far: 60, position: [2.9, 1.6, 3.4] }}>
        <color attach="background" args={['#dff1e2']} />
        <hemisphereLight args={['#f4fbff', '#9cc47a', 1.3]} />
        <directionalLight position={[4, 7, 3]} intensity={2.6} color="#fff2cf" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-camera-top={3} shadow-camera-bottom={-3} shadow-bias={-0.0004} />
        {who === 'mantis' && <><Drive p={p} /><Mantis /></>}
        {who === 'kid' && <><KidShow p={p} /><Eye low={low} /></>}
        {who === 'bird' && <BirdShow p={p} />}
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><circleGeometry args={[2.6, 64]} /><meshStandardMaterial color="#bfe3a8" roughness={0.9} /></mesh>
        <OrbitControls makeDefault target={[0, who === 'kid' ? 1 : who === 'bird' ? 0.8 : 0.6, 0]} autoRotate={spin && !(low && who === 'kid')} autoRotateSpeed={2.4} minDistance={0.8} maxDistance={9} maxPolarAngle={Math.PI * 0.62} enablePan={false} />
      </Canvas>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 14, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center', pointerEvents: 'none' }}>
        <div style={{ ...row, pointerEvents: 'auto' }}>
          {WHO.map(([k, name]) => <button key={k} style={chip(who === k)} onClick={() => { setWho(k); setP('') }}>{name}</button>)}
        </div>
        <div style={{ ...row, pointerEvents: 'auto' }}>
          {who === 'mantis' && STAGES.map(([n, name]) => <button key={n} style={chip(lv === n)} onClick={() => setLv(n)}>{name}</button>)}
          {who === 'kid' && [0, 1, 2].map((n) => <button key={n} style={chip(look === n)} onClick={() => setLook(n)}>아이 {n + 1}</button>)}
          {who === 'kid' && <button style={chip(low)} onClick={() => setLow(!low)}>사마귀 눈높이</button>}
          <button style={chip(spin)} onClick={() => setSpin(!spin)}>{spin ? '돌리는 중' : '멈춤'}</button>
          <button style={chip(false)} onClick={onExit}>나가기</button>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 16, ...row, padding: '0 12px' }}>
        {poses.map(([k, name]) => <button key={k} style={chip(p === k)} onClick={() => setP(k)}>{name}</button>)}
      </div>
    </>
  )
}
