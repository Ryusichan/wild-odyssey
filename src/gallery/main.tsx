// 캐릭터 모음: 지금까지 넣은 동물 모델을 한 화면에 나란히 세워 본다.
// 개발용 페이지다 (npm run dev → /gallery.html). 배포 빌드에는 들어가지 않는다.
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { createRoot } from 'react-dom/client'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Html, OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { bake, modelUrl } from '../shared/models'
import { Bear } from '../grizzly/components/Bear'
import type { Actor } from '../grizzly/game/world'

type Home = 'forest' | 'sea' | 'etc'
interface Entry { name: string; label: string; home: Home }

/** 보여 줄 순서와 이름. 여기 없는 glb 가 public/models 에 생기면 맨 뒤에 파일 이름으로 붙는다. */
const KNOWN: Entry[] = [
  { name: 'bear', label: '곰 (주인공)', home: 'forest' },
  { name: 'wolf', label: '늑대', home: 'forest' },
  { name: 'stag', label: '수사슴', home: 'forest' },
  { name: 'doe', label: '암사슴', home: 'forest' },
  { name: 'pudu', label: '푸두', home: 'forest' },
  { name: 'fox', label: '여우', home: 'forest' },
  { name: 'rabbit', label: '토끼', home: 'forest' },
  { name: 'muskrat', label: '사향쥐', home: 'forest' },
  { name: 'sparrow', label: '참새', home: 'forest' },
  { name: 'gecko', label: '도마뱀붙이', home: 'forest' },
  { name: 'duck', label: '오리', home: 'forest' },
  { name: 'chicken', label: '닭', home: 'forest' },
  { name: 'frog', label: '개구리', home: 'forest' },
  { name: 'penguin', label: '펭귄 (주인공)', home: 'sea' },
  { name: 'seal', label: '표범물범', home: 'sea' },
  { name: 'rival', label: '물범 (먹이 경쟁자)', home: 'sea' },
  { name: 'orca', label: '범고래', home: 'sea' },
  { name: 'shark', label: '상어', home: 'sea' },
  { name: 'manta', label: '쥐가오리', home: 'sea' },
  { name: 'inkfish', label: '오징어', home: 'sea' },
  { name: 'fish', label: '물고기 · 연어', home: 'sea' },
  { name: 'crab', label: '게', home: 'sea' },
]

// 파일 목록만 읽는다 (불러오지는 않는다)
const FILES = Object.keys(import.meta.glob('/public/models/*.glb')).map((p) => p.split('/').pop()!.replace(/\.glb$/, ''))
const ENTRIES: Entry[] = [
  ...KNOWN.filter((e) => e.name === 'bear' || FILES.includes(e.name)),
  ...FILES.filter((f) => !KNOWN.some((e) => e.name === f)).map((f): Entry => ({ name: f, label: f, home: 'etc' })),
]

/** 한 칸의 크기. 모델은 가장 긴 변이 SIZE 가 되게 맞추므로, 돌아도 옆 칸과 겹치지 않는다. */
const SIZE = 1.5
const CW = 2.5, CH = 2.7

function Tag({ e, note }: { e: Entry; note: string }) {
  return (
    <Html center position={[0, -0.42, 0]} zIndexRange={[1, 0]}>
      <div className={`tag ${e.home}`}>
        {e.label}
        <small>{note}</small>
      </div>
    </Html>
  )
}

const prepared = new Map<string, { holder: THREE.Group; tris: number; mixer: THREE.AnimationMixer | null; clip?: THREE.AnimationClip }>()

function Model({ e, spin }: { e: Entry; spin: MutableRefObject<boolean> }) {
  const { scene, animations } = useGLTF(modelUrl(e.name), false)
  const turn = useRef<THREE.Group>(null!)
  const { holder, tris, mixer, clip } = useMemo(() => {
    let p = prepared.get(e.name)
    if (!p) {
      // 펭귄 원본에 붙어 있는 받침 얼음은 뗀다 (게임에서도 뗀다)
      const drop: THREE.Object3D[] = []
      scene.traverse((o) => { if (e.name === 'penguin' && o.name.startsWith('Cylinder')) drop.push(o) })
      drop.forEach((o) => o.removeFromParent())
      // 동작이 든 모델은 첫 장면의 자세로 크기를 잰다 (기본 자세와 자리가 다른 모델이 있다)
      const clip = animations.find((a) => /swim|walk|idle/i.test(a.name)) ?? animations[0]
      const mixer = clip ? new THREE.AnimationMixer(scene) : null
      if (mixer && clip) { mixer.clipAction(clip).play(); mixer.setTime(0) }
      scene.updateMatrixWorld(true)
      scene.traverse((o) => (o as THREE.SkinnedMesh).skeleton?.update())
      const box = new THREE.Box3()
      let tris = 0
      for (const part of bake(scene)) {
        part.geo.computeBoundingBox()
        box.union(part.geo.boundingBox!)
        tris += (part.geo.index ? part.geo.index.count : part.geo.attributes.position.count) / 3
      }
      const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
      const k = SIZE / Math.max(size.x, size.y, size.z)
      const holder = new THREE.Group()
      holder.matrixAutoUpdate = false
      holder.matrix.makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z))
      scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.frustumCulled = false })
      holder.add(scene)
      prepared.set(e.name, (p = { holder, tris: Math.round(tris), mixer, clip }))
    }
    return p
  }, [scene, animations, e.name])

  useFrame((_, dt) => {
    mixer?.update(dt)
    if (spin.current) turn.current.rotation.y += dt * 0.5
  })

  const note = `${tris.toLocaleString()} 삼각형` + (animations.length ? ` · 동작 ${animations.length}개${clip ? ` (${clip.name.split('|').pop()})` : ''}` : '')
  return (
    <>
      <group ref={turn}>
        <primitive object={holder} />
      </group>
      <Tag e={e} note={note} />
    </>
  )
}

/** 곰은 glb 가 아니라 코드로 빚은 모델이다 (Bear.tsx). 게임과 같은 부품을 그대로 세운다. */
function BearCell({ e, at, spin }: { e: Entry; at: [number, number]; spin: MutableRefObject<boolean> }) {
  const a = useRef<Actor>({ x: 0, y: 0, z: 0, facing: 0.6, phase: 0, speed: 0, on: true }).current
  a.x = at[0]; a.y = at[1]
  useFrame((_, dt) => { if (spin.current) a.facing += dt * 0.5 })
  return (
    <>
      <Bear a={a} anim={() => ({ scale: BEAR_SCALE })} />
      <group position={[at[0], at[1], 0]}>
        <Tag e={e} note="코드로 빚은 모델" />
      </group>
    </>
  )
}
const BEAR_SCALE = 0.5

/** 격자 전체가 화면에 들어오도록 카메라를 물린다 */
function Frame({ w, h }: { w: number; h: number }) {
  const { camera, size } = useThree()
  const ctl = useRef<{ target: THREE.Vector3; update: () => void }>(null)
  useLayoutEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    const t = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))
    const d = Math.max((h + 1.2) / 2 / t, w / 2 / t / (size.width / size.height)) * 1.05
    cam.position.set(0, 0.5, d)
    cam.near = 0.1
    cam.far = d * 6
    cam.updateProjectionMatrix()
    ctl.current?.target.set(0, 0.1, 0)
    ctl.current?.update()
  }, [camera, size, w, h])
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return <OrbitControls ref={ctl as any} makeDefault />
}

/** 화면 비율에 가장 잘 맞는 칸 수 */
function columns(n: number, aspect: number) {
  let best = 1, bestD = Infinity
  for (let c = 1; c <= n; c++) {
    const d = Math.max(Math.ceil(n / c) * CH, (c * CW) / aspect)
    if (d < bestD) { bestD = d; best = c }
  }
  return best
}

function Gallery() {
  const [aspect, setAspect] = useState(innerWidth / innerHeight)
  const [on, setOn] = useState(true)
  const spin = useRef(true)
  spin.current = on
  useEffect(() => {
    const f = () => setAspect(innerWidth / innerHeight)
    addEventListener('resize', f)
    return () => removeEventListener('resize', f)
  }, [])
  const cols = columns(ENTRIES.length, aspect)
  const rows = Math.ceil(ENTRIES.length / cols)
  const cell = (i: number): [number, number] => [((i % cols) - (cols - 1) / 2) * CW, ((rows - 1) / 2 - Math.floor(i / cols)) * CH - SIZE / 2]

  return (
    <>
      <div className="bar">
        <h1>WILD ODYSSEY 캐릭터 모음</h1>
        <span>{ENTRIES.length}종 · 끌어서 돌리기, 휠로 확대</span>
        <button onClick={() => setOn(!on)}>{on ? '회전 멈춤' : '회전'}</button>
      </div>
      <Canvas camera={{ fov: 35 }} dpr={[1, 2]}>
        <hemisphereLight args={['#ffffff', '#b9a98f', 1.5]} />
        <directionalLight position={[4, 8, 10]} intensity={2} />
        <Frame w={cols * CW} h={rows * CH} />
        {ENTRIES.map((e, i) => {
          const [x, y] = cell(i)
          return (
            <group key={e.name}>
              {/* 받침: 칸의 자리를 보여 준다 */}
              <mesh position={[x, y - 0.03, 0]}>
                <cylinderGeometry args={[SIZE * 0.62, SIZE * 0.62, 0.05, 40]} />
                <meshStandardMaterial color={e.home === 'forest' ? '#cfe3c0' : e.home === 'sea' ? '#c3e0f2' : '#dddddd'} />
              </mesh>
              {e.name === 'bear' ? (
                <BearCell e={e} at={[x, y]} spin={spin} />
              ) : (
                <group position={[x, y, 0]}>
                  <Suspense fallback={null}>
                    <Model e={e} spin={spin} />
                  </Suspense>
                </group>
              )}
            </group>
          )
        })}
      </Canvas>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<Gallery />)
