import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ADVENTURES, FOREST, LAMPS, height, night } from '../game/level'
import { useGame } from '../game/store'
import { rng } from './shape'

/** 가운데가 밝고 가장자리로 스러지는 둥근 빛 */
export function glowTex(core = 0.12) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64
  const g = cv.getContext('2d')!, gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(core, 'rgba(255,255,255,0.85)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(cv)
}
/** 달빛 줄기: 위가 밝고 아래와 양옆으로 스러진다 */
function beamTex() {
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 128
  const g = cv.getContext('2d')!, img = g.createImageData(32, 128)
  for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) {
    const side = Math.sin((x / 31) * Math.PI) ** 2, down = Math.min(1, y / 20) * (1 - y / 127) ** 0.7, i = (y * 32 + x) * 4
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255; img.data[i + 3] = 255 * side * down
  }
  g.putImageData(img, 0, 0)
  return new THREE.CanvasTexture(cv)
}
const FLIES = 110, STARS = 260
const LAMP_COL = ['#9dffb0', '#7fe9ff']

/**
 * 밤의 숲의 빛: 달과 별, 나무 사이로 떨어지는 달빛 줄기, 빛나는 버섯의 빛무리와 땅에 번진 빛,
 * 숲 가득 깜박이며 떠다니는 반딧불이. 모두 덧칠(additive)로 그려 가볍다.
 */
export function Night() {
  const glow = useMemo(() => glowTex(), []), disc = useMemo(() => glowTex(0.3), []), beam = useMemo(beamTex, [])
  const sky = useRef<THREE.Group>(null!), starMat = useRef<THREE.PointsMaterial>(null!), moon = useRef<THREE.SpriteMaterial>(null!), halo = useRef<THREE.SpriteMaterial>(null!)
  const halos = useRef<(THREE.Sprite | null)[]>([]), pools = useRef<(THREE.Mesh | null)[]>([]), beams = useRef<(THREE.Group | null)[]>([])
  const light = useRef<THREE.PointLight>(null!)
  // 작은 맵의 밤은 Field.tsx 가 따로 밝힌다. 하늘의 달과 별만 같이 쓴다
  const away = useGame((s) => s.adv >= 0 && !!ADVENTURES[s.adv].field)

  const stars = useMemo(() => {
    const r = rng(7), p = new Float32Array(STARS * 3), c = new Float32Array(STARS * 3)
    for (let i = 0; i < STARS; i++) {
      const a = r() * 6.283, e = 0.12 + r() * 1.35, R = 230
      p.set([Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R], i * 3)
      const b = 0.45 + r() * 0.55, warm = r()
      c.set([b * (0.8 + 0.2 * warm), b * 0.9, b * (1 - 0.15 * warm)], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return g
  }, [])

  // 반딧불이: 저마다 제 자리 둘레를 느리게 맴돌며 깜박인다
  const flies = useMemo(() => {
    const r = rng(23), home: number[][] = []
    for (let i = 0; i < FLIES; i++) { const x = FOREST.x0 + 2 + r() * (FOREST.x1 - FOREST.x0 - 4), z = -26 + r() * 52; home.push([x, height(x, z) + 0.5 + r() * r() * 7, z, r() * 6.28, 0.5 + r() * 1.2, r() * 6.28, 0.35 + r() * 0.5]) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(FLIES * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(FLIES * 3), 3))
    return { g, home }
  }, [])
  const rays = useMemo(() => { const r = rng(51); return Array.from({ length: 7 }, (_, i) => { const x = FOREST.x0 + 6 + i * 7.6 + r() * 3, z = -16 + r() * 32; return { x, z, y: height(x, z), w: 3 + r() * 3, ph: r() * 6 } }) }, [])

  useFrame(({ camera, clock }) => {
    const t = clock.elapsedTime, n = night(camera.position.x)
    // 하늘은 카메라를 따라다닌다 (늘 같은 거리에 있다)
    sky.current.position.copy(camera.position)
    sky.current.visible = n > 0.02
    starMat.current.opacity = n * (0.85 + Math.sin(t * 1.7) * 0.1)
    moon.current.opacity = n; halo.current.opacity = n * 0.5
    const pos = flies.g.getAttribute('position') as THREE.BufferAttribute, col = flies.g.getAttribute('color') as THREE.BufferAttribute
    flies.home.forEach(([x, y, z, ph, sp, bp, bs], i) => {
      pos.setXYZ(i, x + Math.sin(t * 0.31 * sp + ph) * 2.2 + Math.sin(t * 0.9 * sp + ph * 2) * 0.5, y + Math.sin(t * 0.47 * sp + ph * 1.7) * 0.9, z + Math.cos(t * 0.27 * sp + ph) * 2.2)
      // 깜박임: 천천히 밝아졌다 스러지고 한동안 꺼져 있다
      const b = Math.max(0, Math.sin(t * bs * 2 + bp)) ** 3
      col.setXYZ(i, 0.75 * b, 1.0 * b, 0.35 * b)
    })
    pos.needsUpdate = col.needsUpdate = true
    LAMPS.forEach((_l, i) => {
      const k = 0.85 + Math.sin(t * 1.3 + i * 1.9) * 0.15, s = (1.2 + (i % 3) * 0.35) * 4.2 * k
      halos.current[i]?.scale.set(s, s, 1)
      const p = pools.current[i]; if (p) (p.material as THREE.MeshBasicMaterial).opacity = 0.34 * k
    })
    rays.forEach((r, i) => { const g = beams.current[i]; if (g) for (const m of g.children) ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.1 + Math.sin(t * 0.4 + r.ph) * 0.04 })
    // 진짜 빛은 하나만: 카메라가 보는 곳에서 가장 가까운 버섯으로 옮겨 다닌다
    let best = 0, bd = Infinity
    LAMPS.forEach(([x, z], i) => { const d = (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2; if (d < bd) { bd = d; best = i } })
    const [lx, lz] = LAMPS[best]
    light.current.position.set(lx, height(lx, lz) + 1.4, lz)
    light.current.color.set(LAMP_COL[best % 2]); light.current.intensity = n * 14
  })

  return (
    <>
      <group ref={sky}>
        <points geometry={stars} frustumCulled={false} renderOrder={-2}>
          <pointsMaterial ref={starMat} size={6} sizeAttenuation={false} vertexColors transparent opacity={0} fog={false} depthWrite={false} map={glow} blending={THREE.AdditiveBlending} />
        </points>
        <sprite position={[60, 78, -170]} scale={[130, 130, 1]} renderOrder={-2}><spriteMaterial ref={halo} map={glow} color="#8fb0ff" transparent opacity={0} fog={false} depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>
        <sprite position={[60, 78, -170]} scale={[30, 30, 1]} renderOrder={-1}><spriteMaterial ref={moon} map={disc} color="#f4f7ff" transparent opacity={0} fog={false} depthWrite={false} /></sprite>
      </group>
      <group visible={!away}>
      <points geometry={flies.g} frustumCulled={false}>
        <pointsMaterial size={0.55} sizeAttenuation vertexColors transparent map={glow} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
      </points>
      {LAMPS.map(([x, z], i) => {
        const k = 1.2 + (i % 3) * 0.35, y = height(x, z)
        return (
          <group key={i}>
            <sprite ref={(s) => void (halos.current[i] = s)} position={[x, y + 0.95 * k, z]}><spriteMaterial map={glow} color={LAMP_COL[i % 2]} transparent opacity={0.55} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></sprite>
            <mesh ref={(m) => void (pools.current[i] = m)} position={[x, y + 0.06, z]} rotation={[-Math.PI / 2, 0, 0]} scale={k * 5.5}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={glow} color={LAMP_COL[i % 2]} transparent opacity={0.34} depthWrite={false} blending={THREE.AdditiveBlending} fog={false} /></mesh>
          </group>
        )
      })}
      {rays.map((r, i) => (
        <group key={i} ref={(g) => void (beams.current[i] = g)} position={[r.x, r.y + 11, r.z]} rotation={[0.12, 0, -0.3]}>
          {[0, Math.PI / 2].map((a) => <mesh key={a} rotation={[0, a, 0]}><planeGeometry args={[r.w, 26]} /><meshBasicMaterial map={beam} color="#a9c4ff" transparent opacity={0.1} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} fog={false} /></mesh>)}
        </group>
      ))}
      <pointLight ref={light} distance={11} decay={1.6} intensity={0} />
      </group>
    </>
  )
}
