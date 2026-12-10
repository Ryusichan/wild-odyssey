// 펭귄 맵의 분위기를 살리는 것들: 하늘과 해 빛무리, 보조 빛, 눈 반짝임, 미끄럼 눈가루, 윤슬, 잠수 공기방울
// 모두 world 를 읽어서 그리기만 한다 (게임 규칙에는 관여하지 않는다)
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { WATER, height } from '../game/terrain'
import { player, world } from '../game/world'
import { STAGES } from '../game/stages'
import { touch } from '../game/input'

/** 해가 떠 있는 방향 (Rig 의 그림자 조명도 이 방향에서 비춘다) */
export const SUN_OFFSET: [number, number, number] = [20, 17, -15]
const SUN_DIR = new THREE.Vector3(...SUN_OFFSET).normalize()

/** 점검용: 주소에 ?slide 를 붙이면 앞으로 계속 미끄러진다 */
const AUTO_SLIDE = typeof location !== 'undefined' && new URLSearchParams(location.search).has('slide')

// ── 입자에 쓰는 그림 (캔버스로 그린다, 파일 없음) ──
function paint(draw: (c: CanvasRenderingContext2D, s: number) => void) {
  const s = 64
  const cv = document.createElement('canvas')
  cv.width = cv.height = s
  draw(cv.getContext('2d')!, s)
  return new THREE.CanvasTexture(cv)
}
let dot: THREE.Texture | null = null, star: THREE.Texture | null = null, bubble: THREE.Texture | null = null
/** 가장자리가 부드러운 동그라미 */
export const softDot = () => (dot ??= paint((c, s) => {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.fillRect(0, 0, s, s)
}))
/** 네 갈래로 빛이 뻗는 반짝임 */
const sparkle = () => (star ??= paint((c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, 0, h, h, h * 0.5)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.fillRect(0, 0, s, s)
  for (const [w, t] of [[h, 2.2], [2.2, h]]) {
    const r = c.createRadialGradient(h, h, 0, h, h, h)
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = r
    c.beginPath(); c.ellipse(h, h, w, t, 0, 0, Math.PI * 2); c.fill()
  }
}))
/** 공기방울: 속은 비치고 테두리와 반짝이는 점만 보인다 */
const bubbleTex = () => (bubble ??= paint((c, s) => {
  const h = s / 2
  const g = c.createRadialGradient(h, h, h * 0.45, h, h, h * 0.94)
  g.addColorStop(0, 'rgba(210,245,255,0.10)'); g.addColorStop(0.8, 'rgba(225,250,255,0.55)'); g.addColorStop(0.93, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  c.fillStyle = g; c.beginPath(); c.arc(h, h, h, 0, Math.PI * 2); c.fill()
  c.fillStyle = 'rgba(255,255,255,0.95)'
  c.beginPath(); c.ellipse(h * 0.66, h * 0.62, h * 0.2, h * 0.12, -0.7, 0, Math.PI * 2); c.fill()
}))

// ── 입자 묶음: 크기와 색을 입자마다 따로 줄 수 있는 점 ──
interface Pool {
  n: number; next: number
  pos: Float32Array; vel: Float32Array; size: Float32Array; tint: Float32Array
  life: Float32Array; span: Float32Array; base: Float32Array
  geo: THREE.BufferGeometry; mat: THREE.ShaderMaterial
}
function makePool(n: number, map: THREE.Texture, blending: THREE.Blending, maxPx: number): Pool {
  const pos = new Float32Array(n * 3).fill(-999), size = new Float32Array(n), tint = new Float32Array(n * 4)
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1))
  geo.setAttribute('tint', new THREE.BufferAttribute(tint, 4))
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, scale: { value: 600 }, maxPx: { value: maxPx } },
    vertexShader: `
      attribute float size; attribute vec4 tint; varying vec4 vTint; uniform float scale; uniform float maxPx;
      void main() {
        vTint = tint;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float d = max(0.1, -mv.z);
        // 카메라 코앞의 입자는 화면을 가리지 않게 크기를 묶고 흐리게 한다
        gl_PointSize = min(size * scale / d, maxPx);
        vTint.a *= smoothstep(1.2, 4.0, d);
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec4 vTint;
      void main() {
        vec4 c = texture2D(map, gl_PointCoord) * vTint;
        if (c.a < 0.01) discard;
        gl_FragColor = c;
      }`,
    transparent: true, depthWrite: false, blending,
  })
  return { n, next: 0, pos, vel: new Float32Array(n * 3), size, tint, life: new Float32Array(n), span: new Float32Array(n), base: new Float32Array(n), geo, mat }
}
/** 입자 하나를 내보낸다 (가장 오래된 자리를 다시 쓴다) */
function emit(p: Pool, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r = 1, g = 1, b = 1) {
  const i = (p.next = (p.next + 1) % p.n)
  p.pos.set([x, y, z], i * 3)
  p.vel.set([vx, vy, vz], i * 3)
  p.life[i] = p.span[i] = life
  p.base[i] = size
  p.tint.set([r, g, b, 0], i * 4)
}
function flush(p: Pool, scale: number) {
  p.geo.attributes.position.needsUpdate = true
  p.geo.attributes.size.needsUpdate = true
  p.geo.attributes.tint.needsUpdate = true
  p.mat.uniforms.scale.value = scale
}
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
/** 화면 높이(픽셀)와 시야각으로, 크기 1 인 입자가 거리 1 에서 몇 픽셀인지 */
const pointScale = (gl: THREE.WebGLRenderer, cam: THREE.Camera) =>
  (gl.domElement.height * 0.5) / Math.tan(THREE.MathUtils.degToRad((cam as THREE.PerspectiveCamera).fov / 2))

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

// ── 눈밭 반짝임: 지형 재질에 덧붙이는 셰이더 ──
const glitter = { uGlit: { value: 1 } }
/** 눈 결정이 햇빛을 튕겨 내듯, 보는 각도가 바뀌면 자잘한 점들이 번갈아 반짝인다 */
export function snowGlitter(shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string }) {
  shader.uniforms.uGlit = glitter.uGlit
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;')
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uGlit;
      float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (vWp.y > 0.3) {
        float gd = length(cameraPosition - vWp);
        float gf = 1.0 - smoothstep(12.0, 42.0, gd);
        if (gf > 0.0) {
          vec2 gp = vWp.xz * 22.0;
          vec2 id = floor(gp);
          float h = gHash(id);
          vec3 vd = normalize(cameraPosition - vWp);
          float tw = sin(h * 6283.0 + dot(vd, vec3(gHash(id + 7.3), gHash(id + 3.1), gHash(id + 11.7))) * 70.0);
          float s = step(0.9, h) * smoothstep(0.72, 1.0, tw) * smoothstep(0.5, 0.15, length(fract(gp) - 0.5));
          totalEmissiveRadiance += vec3(1.0, 0.97, 0.9) * s * 1.4 * gf * uGlit;
        }
      }`)
}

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
          fz * side * out + vx * 0.25 + rnd(-0.5, 0.5), rnd(1.4, 4.6) * kick, -fx * side * out + vz * 0.25 + rnd(-0.5, 0.5),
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
      for (let j = 0; j < 46 * hit; j++) {
        const a = Math.random() * Math.PI * 2, out = rnd(1.2, 4.2) * hit
        const c = SPARK_TINTS[(Math.random() * SPARK_TINTS.length) | 0]
        emit(sparks, P.x + Math.cos(a) * 0.35, P.y + 0.1, P.z + Math.sin(a) * 0.35, Math.cos(a) * out + P.vx * 0.3, rnd(2, 5.5) * hit, Math.sin(a) * out + P.vz * 0.3, rnd(0.55, 1.1), rnd(0.14, 0.36), c[0], c[1], c[2])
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

/** 눈 반짝임의 세기를 스테이지 분위기에 맞춘다 (눈보라·밤에는 약하게) */
function GlitterAmount() {
  useFrame(() => {
    const th = STAGES[world.stage].theme
    glitter.uGlit.value = th.snow > 2 ? 0.25 : th.night ? 0.7 : 1
  })
  return null
}

export function Polish() {
  return (
    <>
      <SkyDome />
      <FillLight />
      <GlitterAmount />
      <SlideSpray />
      <WaterGlints />
      <DiveBubbles />
    </>
  )
}
