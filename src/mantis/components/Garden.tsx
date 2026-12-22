import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { Bird, birdWing } from './Bird'
import { FrogFace, cuteFrogGeo } from './critters'
import { ADVENTURES, FAR, FIRST_FIELD, FIRST_PREY, FX, PG, land, waterAt, FENCE_POSTS, BENCH, BLADES, BOUNDS, CITY, WILD_X1, CLEARING, COVER, FENCE_X, FOREST, FROG, HILL, JAR, LAMPS, PARADISE, PARK_X1, PEBBLES, PLANTS, PUDDLES, COURSES, MAX_RINGS, RIVERS, SAND, SHELTERS, THICKET, WEBS, dawn, dusk, height, inRiver, night, plantOf, swayAt, trailDist, type Plant } from '../game/level'
import { STORY } from '../game/story'
import { useGame } from '../game/store'
import { BIRD_AIM, player as P, world } from '../game/world'
import { makeGlitter, seeThrough } from '../../shared/fx'
import { at, bladeGeo, dye, leafGeo, merge, padGeo, petalGeo, rng, insectLegs, rod } from './shape'

const W = BOUNDS.x1 - BOUNDS.x0 + 40, D = BOUNDS.z1 - BOUNDS.z0 + 40, CX = (BOUNDS.x0 + BOUNDS.x1) / 2
const inSand = (x: number, z: number, pad = 0.6) => x > SAND.x0 - pad && x < SAND.x1 + pad && z > SAND.z0 - pad && z < SAND.z1 + pad
const inCover = (x: number, z: number) => COVER.some((k) => Math.hypot(x - k.x, z - k.z) < k.r) || Math.hypot(x - THICKET.x, z - THICKET.z) < THICKET.r
/** 해가 있는 쪽 (Rig 의 빛과 같다) */
export const SUN = new THREE.Vector3(18, 34, 12).normalize()

const DAY = new THREE.Color('#ffffff'), NIGHT = new THREE.Color('#1d2b55'), GREY = new THREE.Color('#9aa7b3'), DUSK = new THREE.Color('#ffb27a'), DAWN = new THREE.Color('#ffd3dc')
/** 날씨의 기운: gloom = 비 때문에 흐린 정도 (0~1). Rig 가 빛을 맞춘다 */
export const mood = { gloom: 0 }
// ── 하늘: 위는 파랗고 땅 쪽은 뿌옇다. 해 쪽이 환하다 ──
function Sky() {
  const ref = useRef<THREE.Mesh>(null!)
  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(280, 32, 20)
    const pos = g.attributes.position, col = new Float32Array(pos.count * 3)
    const top = new THREE.Color('#4f9fe8'), mid = new THREE.Color('#9fd3f7'), haze = new THREE.Color('#e3f4dc'), glow = new THREE.Color('#fff6d8'), c = new THREE.Color(), v = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize()
      const h = Math.max(0, v.y)
      c.copy(haze).lerp(mid, THREE.MathUtils.smoothstep(h, 0.02, 0.3)).lerp(top, THREE.MathUtils.smoothstep(h, 0.25, 0.9))
      c.lerp(glow, Math.pow(Math.max(0, v.dot(SUN)), 6) * 0.85)
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return g
  }, [])
  useFrame(({ camera }, dt) => {
    ref.current.position.copy(camera.position)
    mood.gloom += ((world.rain.on ? (world.rain.heavy ? 1 : 0.7) : land.f?.rain && P.x < FAR ? 0.45 : 0) - mood.gloom) * Math.min(1, dt * 0.8)
    ;(ref.current.material as THREE.MeshBasicMaterial).color.copy(DAY).lerp(GREY, mood.gloom).lerp(DUSK, dusk(P.x) * 0.75).lerp(DAWN, dawn(P.x) * 0.6).lerp(NIGHT, night(P.x))
  })
  return <mesh ref={ref} geometry={geo} renderOrder={-10} frustumCulled={false}><meshBasicMaterial vertexColors side={THREE.BackSide} fog={false} depthWrite={false} /></mesh>
}

/** 흙과 잔디의 잔무늬 (꼭짓점 색에 곱해진다) */
function grain() {
  const s = 256, cv = document.createElement('canvas')
  cv.width = cv.height = s
  const c = cv.getContext('2d')!, r = rng(5)
  c.fillStyle = '#e4e4e4'; c.fillRect(0, 0, s, s)
  for (let i = 0; i < 2600; i++) {
    const k = r()
    c.strokeStyle = k < 0.5 ? `rgba(255,255,255,${0.25 + r() * 0.4})` : `rgba(120,130,110,${0.15 + r() * 0.3})`
    c.lineWidth = 1 + r() * 1.5
    const x = r() * s, y = r() * s, a = r() * 6.28, l = 3 + r() * 7
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke()
  }
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(W / 2.4, D / 2.4)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** 땅: 잔디, 풀숲 밑의 짙은 흙, 모래 놀이터. 아침 이슬이 반짝인다 */
function Ground() {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(W, D, Math.round(W / 0.66), 120).rotateX(-Math.PI / 2).translate(CX, 0, 0)
    const pos = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(pos.count * 3), c = new THREE.Color(), dark = new THREE.Color('#3f7a2c'), sand = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i)
      pos.setY(i, height(x, z))
      const n = 0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.7) * Math.cos(z * 1.1 - x * 0.4)
      const big = 0.5 + 0.5 * Math.sin(x * 0.21 - z * 0.33 + 2) * Math.cos(z * 0.17 + x * 0.09)
      c.setHSL(0.245 + 0.05 * big + 0.02 * n, 0.58, 0.4 + 0.07 * n + 0.06 * big)
      // 풀숲 밑은 그늘져 짙다 (가장자리는 부드럽게 번진다)
      let shade = 0
      for (const k of [...COVER, THICKET]) shade = Math.max(shade, 1 - THREE.MathUtils.smoothstep(Math.hypot(x - k.x, z - k.z), k.r * 0.6, k.r * 1.25))
      c.lerp(dark, shade * 0.75)
      if (x > PARK_X1 - 4) {
        const j = THREE.MathUtils.smoothstep(x, PARK_X1 - 4, PARK_X1 + 6) * (1 - THREE.MathUtils.smoothstep(x, 126, 136))
        c.lerp(dark, 0.45 * j)
        c.lerp(sand.setHSL(0.09, 0.42, 0.5 + 0.06 * n), j * (1 - THREE.MathUtils.smoothstep(Math.min(trailDist(x, z), Math.max(0, Math.hypot(x - CLEARING.x, z - CLEARING.z) - CLEARING.r + 2.5)), 1.0, 2.6)) * 0.85)
        for (const w of PUDDLES) c.lerp(sand.setHSL(0.08, 0.35, 0.3), 1 - THREE.MathUtils.smoothstep(Math.hypot(x - w.x, z - w.z), w.r, w.r + 1.4))
      }
      if (x > 128) {
        // 언덕은 볕에 바랜 풀빛, 개울 바닥은 모래와 자갈, 밤의 숲은 짙푸르고, 낙원은 싱그럽다
        c.lerp(sand.setHSL(0.19, 0.55, 0.5 + 0.06 * n), 0.5 * THREE.MathUtils.smoothstep(x, HILL.x0, HILL.x0 + 12) * (1 - THREE.MathUtils.smoothstep(x, HILL.x1 - 6, HILL.x1 + 6)))
        for (const r of RIVERS) c.lerp(sand.setHSL(0.1, 0.4, 0.55 + 0.08 * n), THREE.MathUtils.smoothstep(x, r.x0 - 2.5, r.x0 + 0.5) * (1 - THREE.MathUtils.smoothstep(x, r.x1 - 0.5, r.x1 + 2.5)))
        c.lerp(sand.setHSL(0.42, 0.45, 0.2), 0.7 * night(x))
        c.lerp(sand.setHSL(0.3, 0.7, 0.5 + 0.06 * n), 0.35 * THREE.MathUtils.smoothstep(x, PARADISE.x0 + 4, PARADISE.x0 + 16))
      }
      if (inSand(x, z, 0)) c.copy(sand.setHSL(0.105, 0.6, 0.72 + 0.05 * n))
      if (x > WILD_X1 + 2) {
        // 도시: 화단의 흙, 줄눈이 있는 보도 블록, 턱돌, 아스팔트
        const k = THREE.MathUtils.smoothstep(x, WILD_X1 + 2, CITY.x0) * (1 - THREE.MathUtils.smoothstep(x, 448, 456)), mod = (v: number, m: number) => ((v % m) + m) % m
        const bed = z < CITY.walk.z0 || z > CITY.road.z1, road = z > CITY.road.z0 && z < CITY.road.z1, curb = Math.abs(z - CITY.road.z0) < 0.9 || Math.abs(z - CITY.road.z1) < 0.9
        if (bed) c.lerp(sand.setHSL(0.07, 0.38, 0.27 + 0.05 * n), 0.6 * k)
        else if (curb) c.lerp(sand.setHSL(0.1, 0.04, 0.78), k)
        else if (road) c.lerp(sand.setHSL(0.6, 0.05, 0.21 + 0.05 * n), k)
        else c.lerp(sand.setHSL(0.09, 0.07, mod(x, 8) < 0.7 || mod(z + 22, 8) < 0.7 ? 0.5 : 0.7 + 0.05 * n), k)
      }
      if (x > 452) {
        // 놀이터: 모래밭과 산책로
        const sd = PG.sand, inS = 1 - THREE.MathUtils.smoothstep(Math.max(sd.x0 - x, x - sd.x1, sd.z0 - z, z - sd.z1), -0.4, 0.5)
        c.lerp(sand.setHSL(0.105, 0.6, 0.72 + 0.05 * n), inS)
        const inP = 1 - THREE.MathUtils.smoothstep(Math.max(PG.path.x0 - x, x - PG.path.x1), -0.3, 0.5), tile = ((x % 7) + 7) % 7 < 0.6 || (((z + 30) % 7) + 7) % 7 < 0.6
        c.lerp(sand.setHSL(0.08, 0.12, tile ? 0.55 : 0.74 + 0.04 * n), inP)
        c.lerp(dark, 0.5 * THREE.MathUtils.smoothstep(x, PG.wood - 2, PG.wood + 5))
      }
      col.set([c.r, c.g, c.b], i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.computeVertexNormals()
    return g
  }, [])
  const mat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain(), roughness: 0.95 })
    const glit = makeGlitter(-10)
    glit.amount.value = 0.25
    m.onBeforeCompile = glit.patch
    return m
  }, [])
  return <mesh geometry={geo} material={mat} receiveShadow />
}

// ── 풀: 휘어진 잎을 한꺼번에 그리고, 셰이더에서 바람에 흔든다 ──
const wind = { value: 0 }
export function windy(m: THREE.MeshStandardMaterial, see: boolean) {
  if (see) seeThrough(m)
  const base = m.onBeforeCompile
  m.customProgramCacheKey = () => (see ? 'see-wind' : 'wind')
  m.onBeforeCompile = (sh, r) => {
    if (see) base.call(m, sh, r)
    sh.uniforms.uWind = wind
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 ip = instanceMatrix[3].xz;
          float bw = sin(uWind * 1.6 + ip.x * 0.31 + ip.y * 0.23) * 0.6 + sin(uWind * 2.9 + ip.x * 1.7 - ip.y * 1.3) * 0.3;
          float bh = position.y * position.y;
          transformed.z += bw * bh * 0.2;
          transformed.x += bw * bh * 0.09;
        #endif`)
    // 카메라 코앞의 풀잎은 점점이 비워서 화면을 가리지 않게 한다
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float nd = length(vViewPosition);
        if (nd < 2.6) {
          vec2 np = floor(gl_FragCoord.xy);
          if (smoothstep(0.9, 2.6, nd) < fract(52.9829189 * fract(dot(np, vec2(0.06711056, 0.00583715)))) + 0.02) discard;
        }`)
  }
  return m
}

/** 키 큰 풀과 풀숲 (사마귀를 가리면 비쳐 보인다) */
function Blades() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const geo = useMemo(() => bladeGeo(0.4, 0.1), [])
  const mat = useMemo(() => windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 }), true), [])
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color()
    BLADES.forEach((b, i) => {
      o.position.set(b.x, height(b.x, b.z) - 0.05, b.z)
      o.rotation.set(0, b.lean * 6.28, (((b.lean * 7) % 1) - 0.5) * 0.3)
      const w = 0.9 + b.h * 0.45
      o.scale.set(w, b.h * 1.15, w)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c.setHSL(0.25 + 0.06 * b.lean, 0.62, 0.5 - 0.15 * b.dark))
    })
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [])
  useFrame(({ clock }) => void (wind.value = clock.elapsedTime))
  return <instancedMesh ref={ref} args={[geo, mat, BLADES.length]} frustumCulled={false} castShadow receiveShadow />
}

/** 작은 맵의 그 자리에 풀이 얼마나 나는가: 길·모래·흙바닥·물·벼랑에는 나지 않는다 (0~1) */
function fieldGrass(x: number, z: number) {
  const f = land.f!
  if (x < -14 || x > f.len + 14 || waterAt(x + FX, z)) return 0
  let k = 1
  for (const [p, w] of f.paint?.(x, z) ?? []) if (p !== 'moss') k = Math.min(k, 1 - w * (f.kind === 'city' && p === 'soil' ? 0.45 : 1))
  if (k < 0.25) return 0
  const s = Math.hypot(f.ground(x + 0.4, z) - f.ground(x - 0.4, z), f.ground(x, z + 0.4) - f.ground(x, z - 0.4)) / 0.8
  return s > 1.6 ? 0 : k
}
/** 잔디: 낮은 풀포기를 사마귀 둘레에만 빽빽하게 깐다. 자리는 격자에서 정해지므로 다시 깔아도 같은 곳에 난다 */
function Lawn() {
  const ref = useRef<THREE.InstancedMesh>(null!)
  const NX = 160, NZ = 112, S = 0.64, N = NX * NZ
  const geo = useMemo(() => merge([0, 2.6].map((a, i) => dye(bladeGeo(0.3 + i * 0.2, 0.05, 3), '#ffffff', at(Math.sin(a) * 0.06, 0, Math.cos(a) * 0.06, 0, a, 0, 1, 0.75 + i * 0.25, 1)))), [])
  const mat = useMemo(() => windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 }), false), [])
  const st = useRef({ cx: 1e9, id: '', o: new THREE.Object3D(), c: new THREE.Color() })
  useFrame(() => {
    const s = st.current
    if (Math.abs(P.x - s.cx) < 10 && s.id === land.id) return
    s.cx = P.x; s.id = land.id
    const fld = P.x < FAR ? land.f : null, kind = fld?.kind
    const g0 = Math.floor(P.x / S) - NX / 2, { o, c } = s
    const hash = (a: number, b: number) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
      const gx = g0 + i, gz = j - NZ / 2, h1 = hash(gx, gz), h2 = hash(gx + 0.5, gz - 0.3), h3 = hash(gz, gx)
      const x = (gx + h1) * S, z = (gz + h2) * S
      const fk = fld ? fieldGrass(x - FX, z) : 1
      const bare = fld ? fk < 0.25 : inSand(x, z) || inRiver(x) || Math.hypot(x + 52, z) < 0.8 || x < BOUNDS.x0 - 8 || x > BOUNDS.x1 + 8 || (x > WILD_X1 + 9 && x < 453 && z > CITY.walk.z0 - 0.4 && z < CITY.road.z1 + 0.4) || (x > PG.sand.x0 && x < PG.sand.x1 && z > PG.sand.z0 && z < PG.sand.z1) || (x > PG.path.x0 && x < PG.path.x1)
      const h = bare ? 0 : (0.2 + h3 * 0.38 + (inCover(x, z) ? 0.5 : 0)) * fk, w = bare ? 0 : 0.8 + h1 * 0.5
      o.position.set(x, height(x, z) - 0.03, z)
      o.rotation.set(0, h2 * 6.28, 0)
      o.scale.set(w, h, w)
      o.updateMatrix()
      ref.current.setMatrixAt(i * NZ + j, o.matrix)
      // 밤의 숲은 푸르스름하고, 언덕은 볕에 바래 노르스름하다
      const n = night(x), hill = kind === 'sun' || (x > HILL.x0 && x < HILL.x1) ? 1 : 0, wetK = kind === 'storm' ? 1 : 0
      ref.current.setColorAt(i * NZ + j, c.setHSL(0.24 + 0.07 * h3 - 0.04 * hill + 0.1 * n, 0.6 - 0.2 * n - 0.06 * wetK, 0.42 + 0.14 * h1 - 0.1 * n - 0.07 * wetK))
    }
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  })
  return <instancedMesh ref={ref} args={[geo, mat, N]} frustumCulled={false} receiveShadow />
}

// ── 식물 ──
const STEM = '#5aa53c', LEAF = '#6cc046', LEAF2 = '#86d058'
export const plantMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.62 })
export const cyl = (r0: number, r1: number, h: number, n = 8) => new THREE.CylinderGeometry(r0, r1, h, n)
export const ball = (r: number, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7)))
const TAU = Math.PI * 2

function plantGeo(pl: Plant, H: number) {
  const out: THREE.BufferGeometry[] = [], r = rng(Math.round(pl.x * 31 + pl.z * 17 + 999))
  const stem = (color: string, n = 8, top = 0.75) => out.push(dye(cyl(pl.sr * top, pl.sr * 1.05, H, n), color, at(0, H / 2, 0)))
  const leaf = (y: number, a: number, len: number, wid: number, tilt = -0.45, color = LEAF) => out.push(dye(leafGeo(len, wid, -0.28), color, at(0, y, 0, tilt, a, 0)))
  if (pl.kind === 'flower') {
    const c = new THREE.Color(pl.color ?? '#ff8fab'), inner = c.clone().lerp(new THREE.Color('#ffffff'), 0.35), tr = pl.tr
    stem(STEM)
    out.push(dye(cyl(tr * 0.42, pl.sr, 0.34, 10), '#4f9a36', at(0, H - 0.3, 0)))
    for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU; out.push(dye(petalGeo(tr * 0.98, tr * 0.33, 0.08), c, at(Math.sin(a) * tr * 0.2, H - 0.1, Math.cos(a) * tr * 0.2, 0.04, a, 0))) }
    for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * TAU; out.push(dye(petalGeo(tr * 0.66, tr * 0.27, 0.16), inner, at(Math.sin(a) * tr * 0.16, H - 0.06, Math.cos(a) * tr * 0.16, -0.12, a, 0))) }
    const sun = tr >= 2
    out.push(dye(ball(tr * (sun ? 0.5 : 0.34), 16), sun ? '#7a4a22' : '#f7b733', at(0, H - 0.05, 0, 0, 0, 0, 1, sun ? 0.3 : 0.42, 1)))
    for (let i = 0; i < (sun ? 26 : 9); i++) { const a = i * 2.4, d = tr * (sun ? 0.085 : 0.07) * Math.sqrt(i); out.push(dye(ball(tr * 0.05, 6), sun ? '#5b3516' : '#e08a1e', at(Math.sin(a) * d, H + 0.075 - d * 0.12, Math.cos(a) * d))) }
    const lk = sun ? 2.4 : 1
    leaf(H * 0.28, r() * TAU, 1.7 * lk, 0.42 * lk); leaf(H * 0.5, r() * TAU, 1.5 * lk, 0.38 * lk, -0.5, LEAF2); leaf(H * 0.7, r() * TAU, 1.1 * lk, 0.3 * lk)
    if (sun) { leaf(H * 0.4, r() * TAU, 3.4, 0.9, -0.4, LEAF2); leaf(H * 0.6, r() * TAU, 3, 0.8) }
  } else if (pl.kind === 'grass') {
    stem('#62b040', 7, 0.7)
    out.push(dye(padGeo(pl.tr), '#93d65e', at(0, H - 0.01, 0, 0, r() * TAU, 0)))
    for (let i = 0; i < 4; i++) leaf(H * (0.08 + 0.17 * i), r() * TAU, H * (0.62 - 0.08 * i), 0.2, -0.95, i % 2 ? LEAF2 : LEAF)
  } else if (pl.kind === 'leaf') {
    stem(STEM, 7, 0.9)
    out.push(dye(padGeo(pl.tr), '#77c549', at(0, H - 0.01, 0, 0, r() * TAU, 0)))
    out.push(dye(padGeo(pl.tr * 0.55), LEAF2, at(0.5, H * 0.45, 0.3, 0.3, r() * TAU, 0)))
  } else if (pl.kind === 'dandelion') {
    stem('#8cc860', 7, 0.8)
    for (let i = 0; i < 6; i++) leaf(0.05, (i / 6) * TAU + r(), 1.5 + r() * 0.5, 0.3, -0.18, i % 2 ? LEAF : '#5fae3e')
    // 솜털 씨앗: 가운데에서 사방으로 뻗은 가는 자루 끝에 흰 솜이 달렸다
    const cy = H - 0.68
    out.push(dye(ball(0.15, 8), '#cbbf92', at(0, cy, 0)))
    const seed = cyl(0.007, 0.007, 0.46, 3), tuft = new THREE.IcosahedronGeometry(0.075, 0), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < 64; i++) {
      const y = 1 - (i / 63) * 2, rad = Math.sqrt(1 - y * y), a = i * 2.39996
      d.set(Math.cos(a) * rad, y, Math.sin(a) * rad); q.setFromUnitVectors(up, d)
      out.push(dye(seed, '#f4f1e6', m.compose(d.clone().multiplyScalar(0.38).setY(d.y * 0.38 + cy), q, one)))
      out.push(dye(tuft, '#ffffff', m.compose(d.clone().multiplyScalar(0.63).setY(d.y * 0.63 + cy), q, one)))
    }
  } else if (pl.kind === 'twig') {
    out.push(dye(cyl(pl.sr * 0.95, pl.sr * 1.25, H, 10), '#8a6238', at(0, H / 2, 0)))
    out.push(dye(cyl(pl.tr, pl.tr * 0.82, 0.1, 14), '#9a7046', at(0, H - 0.05, 0)))
    out.push(dye(cyl(pl.tr * 0.8, pl.tr * 0.8, 0.02, 14), '#d2a877', at(0, H + 0.005, 0)))
    out.push(dye(cyl(pl.tr * 0.4, pl.tr * 0.4, 0.02, 12), '#b98a58', at(0, H + 0.012, 0)))
    for (const [y, a] of [[H * 0.3, 1], [H * 0.62, 3.6]]) out.push(dye(ball(pl.sr * 0.75, 8), '#7a5530', at(Math.sin(a) * pl.sr, y, Math.cos(a) * pl.sr, 0, 0, 0, 1, 0.7, 1)))
    out.push(dye(cyl(0.05, 0.085, 1.5, 6), '#8a6238', at(-0.5, H * 0.55, 0.2, 0, 0, 0.9)))
    out.push(dye(leafGeo(0.9, 0.3), LEAF, at(-1.05, H * 0.55 + 0.45, 0.2, -0.3, -1.4, 0)))
    out.push(dye(leafGeo(0.7, 0.24), LEAF2, at(-0.7, H * 0.55 + 0.2, 0.22, -0.5, 0.6, 0)))
    // 알집: 주름진 거품 덩어리 (둥지 가지에는 알을 낳은 뒤에 따로 그린다)
    if (pl.id !== 'nest') for (let i = 0; i < 6; i++) out.push(dye(ball(0.26 - Math.abs(i - 2.5) * 0.035, 10), i % 2 ? '#dcc592' : '#cfb47e', at(0.3, H - 1.05 + i * 0.12, 0, 0, 0, 0, 1, 0.42, 1)))
  } else if (pl.kind === 'stone') {
    out.push(dye(ball(1, 14), '#a9aca8', at(0, H - 0.42, 0, 0, r() * TAU, 0, pl.tr * 1.05, 0.42, pl.tr * 0.98)))
    out.push(dye(cyl(pl.tr * 0.8, pl.tr * 0.95, H, 12), '#7f8686', at(0, H / 2 - 0.3, 0)))
    out.push(dye(padGeo(0.3), '#6fae4a', at(pl.tr * 0.5, H + 0.01, 0.2, 0, r() * TAU, 0)))
  } else if (pl.kind === 'tree') {
    out.push(dye(cyl(pl.sr * 0.92, pl.sr * 1.25, H, 18), '#6b4c33', at(0, H / 2, 0)))
    out.push(dye(cyl(pl.tr, pl.sr * 0.92, 0.5, 18), '#7a5839', at(0, H - 0.25, 0)))
    out.push(dye(cyl(pl.tr * 0.9, pl.tr * 0.9, 0.04, 18), '#c9a474', at(0, H + 0.01, 0)))
    for (let i = 0; i < 6; i++) out.push(dye(cyl(pl.sr * 0.3, pl.sr * 0.9, 3, 7), '#5d412c', at(Math.sin(i * 1.05) * pl.sr * 1.1, 1, Math.cos(i * 1.05) * pl.sr * 1.1, 0.5, i * 1.05, 0)))
    // 가지와 잎 뭉치 (꼭대기 아래에 달려 있어 꼭대기는 훤하다)
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + 0.4, y = H * (0.45 + 0.09 * i)
      out.push(dye(cyl(0.3, 0.55, 6, 7), '#6b4c33', at(Math.sin(a) * 5, y + 1, Math.cos(a) * 5, 1.25, a, 0)))
      for (let k = 0; k < 3; k++) out.push(dye(ball(2.2 + r(), 10), k % 2 ? '#3f8a3c' : '#4c9c46', at(Math.sin(a + k * 0.3) * (7 + k), y + 2 + k * 0.6, Math.cos(a + k * 0.3) * (7 + k), 0, 0, 0, 1, 0.75, 1)))
    }
  }
  return merge(out)
}

function potGeo(pl: Plant, H: number) {
  const R = pl.sr, pts = [[R * 0.7, 0], [R * 0.985, H - 0.75], [R + 0.24, H - 0.75], [R + 0.28, H - 0.4], [R + 0.24, H], [R - 0.12, H], [R - 0.12, H - 0.12]].map(([x, y]) => new THREE.Vector2(x, y))
  const body = dye(new THREE.LatheGeometry(pts, 28), '#cf6c42')
  const out = [dye(cyl(R - 0.12, R - 0.12, 0.04, 24), '#5b4030', at(0, H - 0.1, 0)), dye(cyl(0.1, 0.15, 3.3, 7), STEM, at(0, H + 1.55, 0))]
  ;[0.5, 2.6, 4.4, 1.6].forEach((a, i) => out.push(dye(leafGeo(1.9 - i * 0.25, 0.6 - i * 0.07, -0.3), i % 2 ? LEAF2 : LEAF, at(0, H + 0.8 + i * 0.72, 0, -0.4, a, 0))))
  for (let i = 0; i < 7; i++) out.push(dye(ball(0.22, 6), '#6d4d39', at(Math.sin(i * 2.4) * (0.6 + i * 0.25), H - 0.08, Math.cos(i * 2.4) * (0.6 + i * 0.25), 0, 0, 0, 1, 0.5, 1)))
  return { body, plant: merge(out) }
}

const potMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })
seeThrough(potMat)
const fluff = new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, roughness: 1, depthWrite: false })

export function PlantBody({ pl, mat = plantMat }: { pl: Plant; mat?: THREE.Material }) {
  const H = pl.h - height(pl.x, pl.z)
  const pot = useMemo(() => (pl.kind === 'pot' ? potGeo(pl, H) : null), [pl, H])
  const geo = useMemo(() => (pl.kind === 'pot' ? null : plantGeo(pl, H)), [pl, H])
  if (pot) return (
    <>
      <mesh geometry={pot.body} material={potMat} castShadow receiveShadow />
      <mesh geometry={pot.plant} material={mat} castShadow receiveShadow />
    </>
  )
  return (
    <>
      <mesh geometry={geo!} material={mat} castShadow receiveShadow />
      {pl.kind === 'dandelion' && <mesh position={[0, H - 0.68, 0]} material={fluff}><sphereGeometry args={[0.7, 16, 12]} /></mesh>}
    </>
  )
}

/** 식물들. 바람에 흔들리는 것은 물리(level.ts swayAt)와 똑같은 값으로 기울인다 */
function Plants() {
  const refs = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    if (land.f) return
    PLANTS.forEach((pl, i) => {
      const g = refs.current[i]
      if (!g || !pl.sway) return
      const [ox, oz] = swayAt(pl, world.t), H = pl.h - height(pl.x, pl.z)
      g.rotation.z = -ox / H; g.rotation.x = oz / H
    })
  })
  return (
    <>
      {PLANTS.slice(0, FIRST_FIELD).map((pl, i) => pl.kind !== 'post' && (
        <group key={i} ref={(g) => void (refs.current[i] = g)} position={[pl.x, height(pl.x, pl.z), pl.z]}><PlantBody pl={pl} /></group>
      ))}
    </>
  )
}

/** 바닥의 작은 것들: 토끼풀, 들꽃, 버섯, 떨어진 잎. 종류마다 한 번에 그린다 */
export function Scatter({ geo, n, seed, place, shadow = false }: { geo: THREE.BufferGeometry; n: number; seed: number; shadow?: boolean; place: (r: () => number, o: THREE.Object3D, c: THREE.Color) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null!)
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(seed)
    for (let i = 0; i < n; i++) {
      c.set('#ffffff'); o.rotation.set(0, 0, 0); o.scale.setScalar(1)
      place(r, o, c)
      o.updateMatrix()
      ref.current.setMatrixAt(i, o.matrix)
      ref.current.setColorAt(i, c)
    }
    ref.current.instanceMatrix.needsUpdate = true
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true
  }, [n, seed, place])
  return <instancedMesh ref={ref} args={[geo, plantMat, n]} frustumCulled={false} castShadow={shadow} receiveShadow />
}
const spot = (r: () => number, o: THREE.Object3D, lift = 0) => {
  let x = 0, z = 0
  do { x = BOUNDS.x0 - 4 + r() * (WILD_X1 - BOUNDS.x0 + 8); z = BOUNDS.z0 - 4 + r() * (BOUNDS.z1 - BOUNDS.z0 + 8) } while (inSand(x, z, 1) || inRiver(x) || PLANTS.some((p) => Math.hypot(x - p.x, z - p.z) < p.sr + 0.5))
  o.position.set(x, height(x, z) + lift, z)
  o.rotation.y = r() * TAU
}
const TINTS = ['#ffffff', '#fff1a8', '#ffd0e0', '#d9c8ff']
const FALLEN = ['#e9a13b', '#d9682e', '#f2c94c', '#b8632a']
const placeClover = (r: () => number, o: THREE.Object3D, c: THREE.Color) => { spot(r, o); o.scale.setScalar(0.7 + r() * 0.8); c.setHSL(0.3 + r() * 0.05, 0.55, 0.4 + r() * 0.12) }
const placeDaisy = (r: () => number, o: THREE.Object3D, c: THREE.Color) => { spot(r, o); o.scale.setScalar(0.7 + r() * 0.7); c.set(TINTS[Math.floor(r() * TINTS.length)]) }
const placeShroom = (r: () => number, o: THREE.Object3D) => { spot(r, o); o.scale.setScalar(0.6 + r() * 1.1) }
const placeFallen = (r: () => number, o: THREE.Object3D, c: THREE.Color) => { spot(r, o, 0.05); o.rotation.x = (r() - 0.5) * 0.3; o.scale.setScalar(0.7 + r() * 0.8); c.set(FALLEN[Math.floor(r() * FALLEN.length)]) }

/** 바닥의 작은 것들의 모양 */
export function meadowGeo() {
  const clover = merge([dye(cyl(0.012, 0.016, 0.3, 4), '#ffffff', at(0, 0.15, 0)), ...[0, 1, 2].map((i) => dye(padGeo(0.15, 4, 2), '#ffffff', at(Math.sin(i * 2.094) * 0.13, 0.3, Math.cos(i * 2.094) * 0.13, 0.12, i * 2.094, 0)))])
  const daisy = merge([
    dye(cyl(0.012, 0.016, 0.5, 4), '#6cb845', at(0, 0.25, 0)),
    ...Array.from({ length: 9 }, (_, i) => dye(petalGeo(0.2, 0.065, 0.12, 3, 2), '#ffffff', at(0, 0.5, 0, 0, (i / 9) * TAU, 0))),
    dye(ball(0.06, 8), '#f5b62e', at(0, 0.515, 0, 0, 0, 0, 1, 0.6, 1)),
  ])
  const shroom = merge([
    dye(cyl(0.07, 0.1, 0.42, 8), '#fff5e6', at(0, 0.21, 0)),
    dye(new THREE.SphereGeometry(0.3, 14, 8, 0, TAU, 0, Math.PI / 2), '#e8503f', at(0, 0.38, 0, 0, 0, 0, 1, 0.75, 1)),
    dye(cyl(0.29, 0.29, 0.02, 14), '#ffe9d2', at(0, 0.385, 0)),
    ...[[0.12, 0.5], [-0.14, 2.1], [0.05, 3.8], [-0.02, 5.2]].map(([d, a], i) => dye(ball(0.045, 6), '#ffffff', at(Math.sin(a) * (0.13 + d * 0.3), 0.555 - i * 0.012, Math.cos(a) * (0.13 + d * 0.3), 0, 0, 0, 1, 0.5, 1))),
  ])
  const fallen = dye(leafGeo(0.8, 0.3, 0.1, 0.2), '#ffffff')
  return { clover, daisy, shroom, fallen }
}
function Meadow() {
  const g = useMemo(meadowGeo, [])
  return (
    <>
      <Scatter geo={g.clover} n={2200} seed={41} place={placeClover} />
      <Scatter geo={g.daisy} n={800} seed={43} place={placeDaisy} />
      <Scatter shadow geo={g.shroom} n={45} seed={47} place={placeShroom} />
      <Scatter geo={g.fallen} n={170} seed={53} place={placeFallen} />
    </>
  )
}

/** 가야 할 곳을 알려 주는 화살표: 끝이 아래를 가리키는 원뿔이 위아래로 오르내리며 천천히 돈다 */
function Beacon() {
  const ref = useRef<THREE.Group>(null!)
  const mission = useGame((s) => s.mission)
  useFrame(({ clock }) => {
    const g = STORY[mission]?.goal, t = clock.elapsedTime
    const pl = g?.type === 'TOP' ? PLANTS[plantOf(g.plant)] : g?.type === 'EVENT' && g.event === 'dew' ? PLANTS[plantOf('dew')] : null
    // 길잡이(나비, 반딧불이)를 따라가는 임무: 화살표가 길잡이 위에 떠서 어디 있는지 알려 준다
    const gd = g?.type === 'EVENT' && g.event === 'guide' && world.guide.on ? world.guide : null
    ref.current.visible = !!pl || !!gd || g?.type === 'THICKET' || g?.type === 'AT' || g?.type === 'FLYTO'
    // 멀리 있을수록 크게, 가리키는 곳 위에 뜬다 (원뿔 끝이 그룹의 원점이다)
    const k = g?.type === 'THICKET' || g?.type === 'FLYTO' ? 2.6 : g?.type === 'AT' ? 1.8 : 1, bob = (0.55 + Math.sin(t * 3.2) * 0.4) * k
    if (pl) { const [ox, oz] = swayAt(pl, world.t); ref.current.position.set(pl.x + ox, pl.h + 1.5 + bob, pl.z + oz) }
    else if (gd) ref.current.position.set(gd.x, gd.y + 0.9 + bob, gd.z)
    else if (g?.type === 'THICKET') ref.current.position.set(THICKET.x, height(THICKET.x, THICKET.z) + 4.5 + bob, THICKET.z)
    else if (g?.type === 'AT') ref.current.position.set(g.x, height(g.x, g.z) + 2.2 + bob, g.z)
    else if (g?.type === 'FLYTO') ref.current.position.set(g.x, height(g.x, g.z) + 9 + bob, g.z)
    ref.current.scale.setScalar(k)
    ref.current.rotation.y = t * 1.4
  })
  return (
    <group ref={ref}>
      <mesh position={[0, 0.55, 0]} rotation={[Math.PI, 0, 0]} castShadow><coneGeometry args={[0.5, 1.1, 20]} /><meshStandardMaterial color="#ffb52e" emissive="#ff8a00" emissiveIntensity={0.55} roughness={0.35} /></mesh>
      <mesh position={[0, 1.5, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.85, 14]} /><meshStandardMaterial color="#ffd257" emissive="#ff9d1a" emissiveIntensity={0.45} roughness={0.35} /></mesh>
      <mesh position={[0, 1.93, 0]}><sphereGeometry args={[0.2, 14, 10]} /><meshStandardMaterial color="#ffd257" emissive="#ff9d1a" emissiveIntensity={0.45} roughness={0.35} /></mesh>
    </group>
  )
}

const WOOD = '#cfa672', WOOD2 = '#c0935f', PAINT = '#f1e7d2'
/** 공: 여섯 쪽으로 나뉜 줄무늬 */
function ballGeo() {
  const g = new THREE.SphereGeometry(3.6, 32, 22), pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i)), cap = Math.abs(pos.getY(i)) > 3.25
    c.set(cap ? '#ffd43b' : Math.floor(((a + Math.PI) / TAU) * 6 + 0.001) % 2 ? '#ffffff' : '#3d9be9')
    col.set([c.r, c.g, c.b], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}

/** 사람의 물건: 사마귀에게는 건물만큼 크다 */
function Props() {
  const posts = FENCE_POSTS
  const beach = useMemo(ballGeo, [])
  const pebble = useMemo(() => new THREE.IcosahedronGeometry(1, 2), [])
  const bx = (BENCH.x0 + BENCH.x1) / 2, bw = BENCH.x1 - BENCH.x0, bd = BENCH.z1 - BENCH.z0
  const sy = height(16, 16)
  return (
    <>
      {/* 정원과 공원 사이의 나무 울타리 (가운데가 열려 있다) */}
      {posts.map((z) => (
        <group key={z} position={[FENCE_X, 0, z]}>
          <RoundedBox args={[0.7, 16, 3.6]} radius={0.3} smoothness={3} position={[0, 8, 0]} castShadow receiveShadow><meshStandardMaterial color={PAINT} roughness={0.8} /></RoundedBox>
          <mesh position={[0, 16, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[1.8, 1.8, 0.7, 20, 1, false, 0, Math.PI]} /><meshStandardMaterial color={PAINT} roughness={0.8} /></mesh>
        </group>
      ))}
      {[-1, 1].map((s) => [5, 12].map((y) => (
        <RoundedBox key={`${s}${y}`} args={[0.5, 1.4, 45]} radius={0.2} smoothness={2} position={[FENCE_X - 0.5, y, s * 27]} castShadow><meshStandardMaterial color="#e2d5ba" roughness={0.8} /></RoundedBox>
      )))}
      {/* 벤치: 널빤지 사이로 빛이 샌다 */}
      {[-1.5, -0.5, 0.5, 1.5].map((k, i) => (
        <RoundedBox key={k} args={[bw + 4, 0.8, bd / 4 - 0.1]} radius={0.3} smoothness={3} position={[bx, 9.4, k * (bd / 4 + 0.2)]} castShadow receiveShadow><meshStandardMaterial color={i % 2 ? WOOD : WOOD2} roughness={0.7} /></RoundedBox>
      ))}
      {[12.2, 15, 17.8].map((y, i) => (
        <RoundedBox key={y} args={[bw + 4, 2.2, 0.8]} radius={0.3} smoothness={3} position={[bx, y, BENCH.z0 - 1 - i * 0.25]} castShadow><meshStandardMaterial color={i % 2 ? WOOD2 : WOOD} roughness={0.7} /></RoundedBox>
      ))}
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[bx + sx * (bw / 2 + 1), 4.5, sz * (bd / 2 - 0.2)]} castShadow><cylinderGeometry args={[0.5, 0.6, 9.2, 12]} /><meshStandardMaterial color="#5d6470" roughness={0.4} metalness={0.5} /></mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[bx + sx * (bw / 2 + 1), 13.5, BENCH.z0 - 0.4]} rotation={[-0.08, 0, 0]} castShadow><cylinderGeometry args={[0.45, 0.45, 10, 10]} /><meshStandardMaterial color="#5d6470" roughness={0.4} metalness={0.5} /></mesh>
      ))}
      {/* 모래 놀이터: 나무 테두리, 양동이, 삽, 모래성 */}
      {[[SAND.x0, 16, 0.9, 17.4], [SAND.x1, 16, 0.9, 17.4], [16, SAND.z0, 17.4, 0.9], [16, SAND.z1, 17.4, 0.9]].map(([x, z, w, d], i) => (
        <RoundedBox key={i} args={[w, 1.1, d]} radius={0.35} smoothness={3} position={[x, sy + 0.25, z]} castShadow receiveShadow><meshStandardMaterial color="#bf8f5a" roughness={0.75} /></RoundedBox>
      ))}
      <group position={[20, sy, 20]}>
        <mesh position={[0, 2.7, 0]} castShadow><cylinderGeometry args={[2.9, 2.2, 5.4, 28, 1, true]} /><meshStandardMaterial color="#ee5a52" roughness={0.35} side={THREE.DoubleSide} /></mesh>
        <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[2.2, 2.2, 0.2, 28]} /><meshStandardMaterial color="#d9463f" roughness={0.4} /></mesh>
        <mesh position={[0, 5.4, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow><torusGeometry args={[2.9, 0.16, 8, 32]} /><meshStandardMaterial color="#ff7a70" roughness={0.35} /></mesh>
        <mesh position={[0, 4.9, 0]} rotation={[0.9, 0, 0]} castShadow><torusGeometry args={[3, 0.1, 6, 28, Math.PI]} /><meshStandardMaterial color="#ffffff" roughness={0.4} /></mesh>
        <mesh position={[0, 5.3, 0]}><cylinderGeometry args={[2.85, 2.85, 0.1, 24]} /><meshStandardMaterial color="#e9c98c" roughness={1} /></mesh>
      </group>
      <group position={[11, sy + 0.5, 12]} rotation={[0, 0.6, 1.38]}>
        <mesh castShadow><capsuleGeometry args={[0.3, 4.4, 4, 10]} /><meshStandardMaterial color="#3d8bd9" roughness={0.4} /></mesh>
        <mesh position={[0, -3.2, 0]} scale={[0.35, 1.3, 1]} castShadow><sphereGeometry args={[1.1, 14, 10]} /><meshStandardMaterial color="#4c9ae6" roughness={0.4} /></mesh>
      </group>
      <group position={[21.6, sy, 10.6]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow><cylinderGeometry args={[1.25, 1.5, 1, 18]} /><meshStandardMaterial color="#e6c483" roughness={1} /></mesh>
        <mesh position={[0, 1.45, 0]} castShadow><cylinderGeometry args={[0.8, 0.95, 0.9, 16]} /><meshStandardMaterial color="#ecd092" roughness={1} /></mesh>
        <mesh position={[0, 2.3, 0]} castShadow><coneGeometry args={[0.6, 0.9, 14]} /><meshStandardMaterial color="#f0d79d" roughness={1} /></mesh>
      </group>
      {[[12, 20.5, 2.6], [17.5, 11.5, 1.8], [10.5, 15.5, 1.4]].map(([x, z, s], i) => (
        <mesh key={i} position={[x, height(x, z) - 0.05, z]} scale={[s, s * 0.2, s * 0.8]} receiveShadow><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#edd195" roughness={1} /></mesh>
      ))}
      {/* 굴러와 있는 공 */}
      <mesh geometry={beach} position={[30, height(30, -24) + 3.55, -24]} rotation={[0.4, 0.3, 0.5]} castShadow><meshStandardMaterial vertexColors roughness={0.3} /></mesh>
      {PEBBLES.map((p, i) => (
        <mesh key={i} geometry={pebble} position={[p.x, height(p.x, p.z) + p.s * 0.2, p.z]} rotation={[0, p.r, 0]} scale={[p.s, p.s * 0.55, p.s * 0.8]} castShadow receiveShadow>
          <meshStandardMaterial color={['#a9aaa6', '#bcb6a8', '#8f9396'][i % 3]} roughness={0.9} />
        </mesh>
      ))}
    </>
  )
}

/** 먼 풍경: 둘러선 산울타리, 그 너머의 큰 나무와 집. 안개 속에 흐리게 보여 세상이 얼마나 큰지 알려 준다 */
function Backdrop() {
  const bush = useRef<THREE.InstancedMesh>(null!), crown = useRef<THREE.InstancedMesh>(null!)
  const trees = useMemo(() => [[-48, -74, 1], [-6, -80, 1.25], [42, -72, 0.95], [86, -66, 1.1], [-30, 78, 1.15], [22, 74, 1], [70, 80, 1.2], [124, -76, 1.1], [116, 78, 1], [170, -72, 1.2], [205, 76, 1], [240, -74, 1.1], [262, 70, 1.3], [286, -68, 1.3], [300, 74, 1.2], [318, -72, 1.1], [345, 76, 1], [366, -70, 1.2], [408, 16, 1.1], [408, -30, 1.2], [272, -78, 1.2], [278, 80, 1.1]], [])
  const N = 420
  useEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color(), r = rng(71)
    for (let i = 0; i < N; i++) {
      const side = i % 4, t = r()
      const x = side < 2 ? BOUNDS.x0 - 16 + t * (W - 8) : side === 2 ? BOUNDS.x0 - 17 - r() * 3 : BOUNDS.x1 + 17 + r() * 3
      const z = side === 0 ? BOUNDS.z0 - 17 - r() * 3 : side === 1 ? BOUNDS.z1 + 17 + r() * 3 : BOUNDS.z0 - 16 + t * (D - 8)
      const s = 7 + r() * 5
      o.position.set(x, 6 + r() * 26, z); o.scale.set(s, s * 0.85, s); o.rotation.y = r() * 6
      o.updateMatrix(); bush.current.setMatrixAt(i, o.matrix)
      bush.current.setColorAt(i, c.setHSL(0.3 + r() * 0.05, 0.45, 0.27 + r() * 0.1))
    }
    bush.current.instanceMatrix.needsUpdate = true; bush.current.instanceColor!.needsUpdate = true
    let n = 0
    for (const [x, z, k] of trees) for (let j = 0; j < 5; j++) {
      const s = (24 + r() * 14) * k
      o.position.set(x + (r() - 0.5) * 44 * k, 84 * k + r() * 36 * k, z + (r() - 0.5) * 44 * k); o.scale.set(s, s * 0.8, s); o.rotation.y = r() * 6
      o.updateMatrix(); crown.current.setMatrixAt(n, o.matrix)
      crown.current.setColorAt(n++, c.setHSL(0.29 + r() * 0.06, 0.42, 0.3 + r() * 0.12))
    }
    crown.current.instanceMatrix.needsUpdate = true; crown.current.instanceColor!.needsUpdate = true
  }, [trees])
  return (
    <>
      {[[CX, BOUNDS.z0 - 19, W, 8], [CX, BOUNDS.z1 + 19, W, 8], [BOUNDS.x0 - 19, 0, 8, D], [BOUNDS.x1 + 19, 0, 8, D]].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 13, z]}><boxGeometry args={[w, 28, d]} /><meshStandardMaterial color="#3a7436" roughness={1} /></mesh>
      ))}
      <instancedMesh ref={bush} args={[undefined, undefined, N]} frustumCulled={false}><icosahedronGeometry args={[1, 1]} /><meshStandardMaterial roughness={1} /></instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, trees.length * 5]} frustumCulled={false}><icosahedronGeometry args={[1, 2]} /><meshStandardMaterial roughness={1} /></instancedMesh>
      {trees.map(([x, z, k], i) => (
        <mesh key={i} position={[x, 45 * k, z]}><cylinderGeometry args={[5 * k, 8 * k, 90 * k, 12]} /><meshStandardMaterial color="#7a5a3c" roughness={1} /></mesh>
      ))}
      {/* 집: 서쪽 울타리 너머 */}
      <group position={[-118, 0, -6]}>
        <mesh position={[0, 60, 0]}><boxGeometry args={[50, 120, 110]} /><meshStandardMaterial color="#fbf1dc" roughness={1} /></mesh>
        <mesh position={[4, 132, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 1, 1]}><coneGeometry args={[88, 46, 4]} /><meshStandardMaterial color="#d9694f" roughness={1} /></mesh>
        {[-26, 26].map((z) => <mesh key={z} position={[25.4, 66, z]}><boxGeometry args={[0.8, 34, 26]} /><meshStandardMaterial color="#9fd0ee" roughness={0.3} /></mesh>)}
      </group>
    </>
  )
}

export const beeGeo = () => merge([
  dye(ball(0.11, 12), '#ffcf3a', at(0, 0, 0, 0, 0, 0, 0.85, 0.85, 1.25)),
  ...[-0.05, 0.04].map((z) => dye(new THREE.TorusGeometry(0.088, 0.02, 6, 16), '#3a2c22', at(0, 0, z, 0, 0, 0, 1, 1, 1))),
  dye(ball(0.07, 10), '#3a2c22', at(0, 0.005, 0.15)),
  ...[1, -1].flatMap((s) => [dye(ball(0.026, 8), '#17130f', at(0.04 * s, 0.025, 0.195)), dye(ball(0.008, 5), '#ffffff', at(0.05 * s, 0.035, 0.212))]),
  ...[1, -1].flatMap((s) => [rod([0.02 * s, 0.05, 0.2], [0.045 * s, 0.12, 0.27], 0.005, '#3a2c22'), rod([0.045 * s, 0.12, 0.27], [0.06 * s, 0.1, 0.33], 0.004, '#3a2c22')]),
  dye(new THREE.ConeGeometry(0.02, 0.07, 5), '#3a2c22', at(0, 0, -0.16, -Math.PI / 2, 0, 0)),
  ...insectLegs({ zs: [-0.03, 0.04, 0.11], x: 0.055, y: -0.05, reach: 0.09, knee: -0.01, ground: -0.15, r: 0.009, color: '#2a201a' }),
])
const PREY_KINDS = ['sun', 'storm', 'stream', 'city', 'night'] as const
const eyes = (x: number, y: number, z: number, r: number) => [1, -1].flatMap((s) => [dye(ball(r, 8), '#17130f', at(x * s, y, z)), dye(ball(r * 0.35, 5), '#ffffff', at(x * s + r * 0.35 * s, y + r * 0.4, z + r * 0.7))])
const legs6 = (zs: number[], x: number, color: string) => [1, -1].flatMap((s) => zs.map((z) => dye(cyl(0.007, 0.007, 0.09, 3), color, at(x * s, -0.04, z, 0, 0, 0.7 * s))))
/** 작은 맵 지역마다 다른 먹이 (진딧물과 같은 크기, 앞이 +z) */
function preyGeos(): Record<(typeof PREY_KINDS)[number], THREE.BufferGeometry> {
  return {
    // 해바라기: 꽃가루를 묻힌 동글동글 풍뎅이
    sun: merge([
      dye(ball(0.1, 12), '#5fbf6a', at(0, 0.01, -0.01, 0, 0, 0, 0.95, 0.7, 1.1)),
      ...[[0.04, 0.06, -0.04], [-0.05, 0.055, 0.02], [0.03, 0.06, 0.05], [-0.02, 0.065, -0.07], [0.06, 0.04, -0.08]].map(([x, y, z]) => dye(ball(0.014, 5), '#ffe066', at(x, y, z))),
      dye(ball(0.05, 10), '#4a9a5e', at(0, 0, 0.1)),
      ...eyes(0.026, 0.015, 0.135, 0.014),
      ...[1, -1].map((s) => rod([0.015 * s, 0.03, 0.14], [0.045 * s, 0.08, 0.19], 0.004, '#2f6b48')),
      ...legs6([-0.05, 0.0, 0.05], 0.08, '#2f6b48'),
    ]),
    // 빗방울 폭풍: 통통한 연두 애벌레
    storm: merge([
      ...[-0.12, -0.06, 0, 0.06].map((z, i) => dye(ball(0.052 - i * 0.002, 10), i % 2 ? '#a6d86a' : '#93cc58', at(0, 0.0, z))),
      ...[-0.12, -0.06, 0, 0.06].map((z) => dye(ball(0.012, 5), '#f4f2b8', at(0.04, 0.025, z))),
      ...[-0.12, -0.06, 0, 0.06].map((z) => dye(ball(0.012, 5), '#f4f2b8', at(-0.04, 0.025, z))),
      dye(ball(0.06, 12), '#b6e07a', at(0, 0.02, 0.12)),
      ...eyes(0.03, 0.04, 0.165, 0.015),
      ...[1, -1].map((s) => dye(ball(0.012, 6), '#ffb3b3', at(0.045 * s, 0.01, 0.16))),
      ...[1, -1].map((s) => rod([0.02 * s, 0.07, 0.13], [0.03 * s, 0.11, 0.15], 0.004, '#7fae3c')),
    ]),
    // 개울: 날개를 세운 하루살이 (긴 꼬리 셋)
    stream: merge([
      dye(ball(0.04, 10), '#e8d7a8', at(0, 0, 0, 0, 0, 0, 0.8, 0.8, 2.6)),
      dye(ball(0.04, 10), '#d9c28a', at(0, 0.01, 0.1)),
      ...eyes(0.026, 0.02, 0.13, 0.013),
      ...[1, -1].map((s) => dye(ball(0.1, 10), '#e6f4ff', at(0.03 * s, 0.11, 0.02, 0, 0, 0.25 * s, 0.12, 1, 0.6))),
      ...[-0.03, 0, 0.03].map((x) => rod([0, 0.01, -0.09], [x, 0.06, -0.26], 0.003, '#cbb88a')),
      ...legs6([-0.02, 0.03, 0.08], 0.05, '#b9a274'),
    ]),
    // 도시: 바지런한 작은 개미
    city: merge([
      dye(ball(0.06, 10), '#4a2f26', at(0, 0.02, -0.08, 0, 0, 0, 1, 0.9, 1.25)),
      dye(ball(0.034, 8), '#5a3a2e', at(0, 0.01, 0.01)),
      dye(ball(0.055, 10), '#5a3a2e', at(0, 0.03, 0.09)),
      ...eyes(0.028, 0.045, 0.125, 0.017),
      ...[1, -1].map((s) => dye(ball(0.011, 6), '#ff9a9a', at(0.035 * s, 0.015, 0.125))),
      ...[1, -1].flatMap((s) => [rod([0.015 * s, 0.07, 0.11], [0.04 * s, 0.13, 0.12], 0.004, '#3a241c'), rod([0.04 * s, 0.13, 0.12], [0.06 * s, 0.12, 0.18], 0.004, '#3a241c')]),
      ...legs6([-0.02, 0.01, 0.04], 0.06, '#3a241c'),
    ]),
    // 밤: 날개를 펼친 보송보송 아기 나방 (은은하게 빛난다)
    night: merge([
      dye(ball(0.05, 10), '#f3ead2', at(0, 0.01, -0.01, 0, 0, 0, 0.9, 0.85, 1.6)),
      dye(ball(0.045, 10), '#fbf4de', at(0, 0.02, 0.08)),
      ...eyes(0.025, 0.03, 0.115, 0.014),
      ...[1, -1].flatMap((s) => [dye(ball(0.1, 18), '#e9dcb6', at(0.09 * s, 0.03, 0.01, 0, 0.4 * s, 0, 1, 0.12, 0.7)), dye(ball(0.025, 10), '#c9a7e8', at(0.11 * s, 0.045, 0.0, 0, 0, 0, 1, 0.3, 1))]),
      ...[1, -1].map((s) => rod([0.015 * s, 0.05, 0.1], [0.05 * s, 0.11, 0.16], 0.003, '#d8c79c')),
    ]),
  }
}
/** 진딧물, 파리, 이슬 */
function Bugs() {
  const aph = useRef<THREE.InstancedMesh>(null!), glint = useRef<THREE.InstancedMesh>(null!)
  const flies = useRef<(THREE.Group | null)[]>([])
  const dew = useRef<THREE.Group>(null!)
  const hops = useRef<(THREE.Group | null)[]>([]), bees = useRef<(THREE.Group | null)[]>([])
  const o = useMemo(() => new THREE.Object3D(), [])
  const aphid = useMemo(() => merge([
    dye(ball(0.1, 10), '#f4e97a', at(0, 0, 0, 0, 0, 0, 0.8, 0.75, 1.15)),
    dye(ball(0.05, 8), '#e6d45c', at(0, 0, 0.11)),
    ...[1, -1].map((s) => dye(ball(0.016, 5), '#27311a', at(0.028 * s, 0.022, 0.148))),
    ...[1, -1].map((s) => dye(cyl(0.004, 0.004, 0.1, 3), '#9cc257', at(0.03 * s, 0.05, 0.17, 0.9, 0, 0))),
    ...[1, -1].flatMap((s) => [-0.05, 0.02, 0.08].map((z) => dye(cyl(0.006, 0.006, 0.09, 3), '#9cc257', at(0.085 * s, -0.045, z, 0, 0, 0.6 * s)))),
  ]), [])
  const hopper = useMemo(() => merge([
    dye(ball(0.1, 10), '#9ccf4f', at(0, 0.13, -0.02, 0, 0, 0, 0.7, 0.7, 2.1)),
    dye(ball(0.075, 10), '#b3dd62', at(0, 0.17, 0.2, 0, 0, 0, 0.9, 1, 0.9)),
    ...[1, -1].map((s) => dye(ball(0.028, 6), '#2a3318', at(0.055 * s, 0.2, 0.24))),
    ...[1, -1].map((s) => dye(cyl(0.004, 0.004, 0.24, 3), '#7fae3c', at(0.03 * s, 0.3, 0.3, 0.7, 0, 0))),
    // 뒷다리: 굵은 넓적다리가 위로 꺾여 있다
    ...[1, -1].map((s) => dye(ball(0.05, 8), '#86bd42', at(0.1 * s, 0.2, -0.12, -0.9, 0, 0, 0.6, 0.6, 3))),
    ...[1, -1].map((s) => dye(cyl(0.012, 0.012, 0.34, 4), '#6f9f35', at(0.11 * s, 0.14, -0.22, 0.75, 0, 0))),
    ...[1, -1].flatMap((s) => [0.1, 0.0].map((z) => dye(cyl(0.008, 0.008, 0.16, 3), '#6f9f35', at(0.09 * s, 0.07, z, 0, 0, 0.7 * s)))),
  ]), [])
  const bee = useMemo(beeGeo, [])
  const kinds = useMemo(preyGeos, [])
  const fpRef = useRef<Record<string, THREE.InstancedMesh | null>>({})
  // 파리와 나방의 다리, 나방의 깃털 더듬이
  const flyLegs = useMemo(() => merge(insectLegs({ zs: [-0.02, 0.04, 0.09], x: 0.045, y: -0.03, reach: 0.085, knee: 0.02, ground: -0.1, r: 0.006, color: '#1d2228' })), [])
  const mothWing = useMemo(() => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(0.2, 0.08, 0.26, -0.06); sh.quadraticCurveTo(0.2, -0.2, 0.06, -0.2); sh.quadraticCurveTo(0, -0.12, 0, 0); return new THREE.ShapeGeometry(sh, 6) }, [])
  const mothBits = useMemo(() => merge([
    ...insectLegs({ zs: [-0.02, 0.04, 0.09], x: 0.045, y: -0.03, reach: 0.085, knee: 0.02, ground: -0.1, r: 0.006, color: '#8a7758' }),
    // 깃털 같은 더듬이: 굵은 자루에 잔가지
    ...[1, -1].flatMap((s) => [rod([0.02 * s, 0.03, 0.15], [0.07 * s, 0.1, 0.24], 0.006, '#a8936c'), ...[0.3, 0.55, 0.8].map((k) => rod([(0.02 + 0.05 * k) * s, 0.03 + 0.07 * k, 0.15 + 0.09 * k], [(0.05 + 0.05 * k) * s, 0.03 + 0.07 * k, 0.13 + 0.09 * k], 0.004, '#c9b58c'))]),
  ]), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    world.hoppers.forEach((h, i) => {
      const g = hops.current[i]
      if (!g) return
      g.visible = h.on
      g.position.set(h.x, h.y, h.z)
      g.rotation.set(h.mode === 'hop' ? -0.5 + h.t * 0.9 : 0, h.mode === 'hop' ? h.facing : i * 1.7 + Math.sin(t * 0.3 + i) * 0.4, 0)
    })
    world.bees.forEach((b, i) => {
      const g = bees.current[i]
      if (!g) return
      g.visible = world.beesOn
      g.position.set(b.x, b.y + (b.mode === 'fly' ? Math.sin(t * 25) * 0.03 : 0), b.z)
      if (b.mode === 'fly') g.rotation.y = Math.atan2(PLANTS[b.route[b.r]].x - b.x, PLANTS[b.route[b.r]].z - b.z)
      else g.rotation.y += 0.01
      const flap = b.mode === 'fly' ? Math.sin(t * 80) * 0.8 : Math.sin(t * 30) * 0.15
      g.children[1].rotation.z = flap; g.children[2].rotation.z = -flap
    })
    const fk = P.x < FAR ? land.f?.kind : undefined, fm = fk ? fpRef.current[fk] : null
    for (const k of PREY_KINDS) { const m = fpRef.current[k]; if (m) m.visible = k === fk }
    world.aphids.forEach((a, i) => {
      // 작은 맵의 먹이는 넓은 맵에서 찾기 쉽게 조금 크고, 위에서 반짝인다
      const fp = i >= FIRST_PREY, k = i - FIRST_PREY
      if (fp && k % 3 === 0) {
        o.position.set(a.x, a.y + 1.1 + Math.sin(t * 2 + k) * 0.15, a.z); o.rotation.set(0, t * 1.5 + k, 0)
        o.scale.setScalar(a.on && a.y > -50 ? 0.7 + 0.5 * Math.abs(Math.sin(t * 2.6 + k)) : 0); o.updateMatrix(); glint.current.setMatrixAt(k / 3, o.matrix)
        o.rotation.set(0, 0, 0)
      }
      o.position.set(a.x + Math.sin(t * 0.6 + i) * 0.08, a.y + 0.13, a.z + Math.cos(t * 0.5 + i * 2) * 0.08)
      o.scale.setScalar(a.on ? (fp ? 2.1 : 1.5) : 0)
      o.rotation.y = i + Math.sin(t * 0.4 + i) * 0.6
      if (fp && fm) {
        // 지역마다 다른 먹이: 개미는 바지런히 돌고, 애벌레는 꿈틀, 하루살이와 나방은 살랑
        const s = a.on ? 2.1 : 0
        if (fk === 'city') { const r = 0.35, w = t * 1.4 + k * 2.1; o.position.set(a.x + Math.cos(w) * r, a.y + 0.13, a.z + Math.sin(w) * r); o.rotation.y = -w }
        if (fk === 'storm') o.scale.set(s, s * (1 + Math.sin(t * 4 + k) * 0.05), s * (1 + Math.sin(t * 4 + k) * 0.12))
        if (fk === 'stream' || fk === 'night') o.position.y = a.y + 0.13 + Math.abs(Math.sin(t * 1.6 + k)) * 0.06
        o.updateMatrix(); fm.setMatrixAt(k, o.matrix)
        o.scale.setScalar(0); o.updateMatrix()
      } else o.updateMatrix()
      aph.current.setMatrixAt(i, o.matrix)
    })
    if (fm) fm.instanceMatrix.needsUpdate = true
    aph.current.instanceMatrix.needsUpdate = true
    glint.current.instanceMatrix.needsUpdate = true
    world.flies.forEach((f, i) => {
      const g = flies.current[i]
      if (!g) return
      g.visible = f.on
      g.scale.setScalar(f.kind === 'moth' ? 1.8 : 1)
      g.position.set(f.x, f.y + 0.1 + (f.mode === 'fly' ? Math.sin(t * 30) * 0.03 : 0), f.z)
      g.rotation.y = f.mode === 'fly' ? Math.atan2(f.spots[f.spot].x - f.x, f.spots[f.spot].z - f.z) : i * 2
      const flap = f.mode === 'fly' ? Math.sin(t * 70) * 0.9 : 0.12
      g.children[1].rotation.z = flap; g.children[2].rotation.z = -flap
    })
    const pl = PLANTS[plantOf('dew')], [ox, oz] = swayAt(pl, world.t)
    dew.current.visible = world.dew.on
    dew.current.position.set(pl.x + ox + 0.35, pl.h + 0.19, pl.z + oz)
    dew.current.scale.set(1 + Math.sin(t * 2.2) * 0.03, 0.82 - Math.sin(t * 2.2) * 0.03, 1 + Math.sin(t * 2.2) * 0.03)
  })
  return (
    <>
      <instancedMesh ref={glint} args={[undefined, undefined, Math.ceil((world.aphids.length - FIRST_PREY) / 3)]} frustumCulled={false}>
        <octahedronGeometry args={[0.2, 0]} />
        <meshBasicMaterial color="#fff2a0" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
      <instancedMesh ref={aph} args={[aphid, undefined, world.aphids.length]} frustumCulled={false} castShadow>
        <meshStandardMaterial vertexColors roughness={0.45} />
      </instancedMesh>
      {PREY_KINDS.map((k) => (
        <instancedMesh key={k} ref={(m) => void (fpRef.current[k] = m)} args={[kinds[k], undefined, world.aphids.length - FIRST_PREY]} frustumCulled={false} castShadow visible={false}>
          <meshStandardMaterial vertexColors roughness={k === 'sun' ? 0.3 : 0.55} metalness={k === 'sun' ? 0.25 : 0} emissive={k === 'night' ? '#ffe2a8' : '#000000'} emissiveIntensity={k === 'night' ? 0.35 : 0} />
        </instancedMesh>
      ))}
      {world.flies.map((f, i) => f.kind === 'moth' ? (
        // 나방: 보송한 크림빛 몸, 지붕처럼 덮는 넓은 날개(둘째·셋째 자식이 날개다), 깃털 더듬이
        <group key={i} ref={(g) => void (flies.current[i] = g)}>
          <mesh scale={[0.07, 0.066, 0.13]} castShadow><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial color="#e6d8b8" roughness={1} /></mesh>
          {[1, -1].map((s) => (
            <group key={s} position={[0.02 * s, 0.05, 0.07]}>
              <mesh geometry={mothWing} rotation={[-Math.PI / 2, 0, 0]} scale={[s, 1, 1]} castShadow><meshStandardMaterial color="#d8c49a" roughness={1} side={THREE.DoubleSide} /></mesh>
              <mesh position={[0.15 * s, 0.004, 0.08]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.035, 10]} /><meshBasicMaterial color="#7a5f3c" side={THREE.DoubleSide} /></mesh>
            </group>
          ))}
          <mesh position={[0, 0.01, 0.13]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#cdbb95" roughness={1} /></mesh>
          {[1, -1].map((s) => <mesh key={s} position={[0.03 * s, 0.02, 0.155]}><sphereGeometry args={[0.02, 8, 6]} /><meshStandardMaterial color="#1c1814" roughness={0.2} /></mesh>)}
          <mesh geometry={mothBits}><meshStandardMaterial vertexColors roughness={0.9} /></mesh>
        </group>
      ) : (
        <group key={i} ref={(g) => void (flies.current[i] = g)}>
          <mesh scale={[0.075, 0.068, 0.12]} castShadow><sphereGeometry args={[1, 12, 9]} /><meshStandardMaterial color="#39424e" roughness={0.3} metalness={0.3} /></mesh>
          <group position={[0.04, 0.05, -0.01]}><mesh position={[0.07, 0, -0.03]} rotation={[-Math.PI / 2, 0, 0.5]} scale={[1, 0.5, 1]}><circleGeometry args={[0.1, 12]} /><meshBasicMaterial color="#e6f6ff" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
          <group position={[-0.04, 0.05, -0.01]}><mesh position={[-0.07, 0, -0.03]} rotation={[-Math.PI / 2, 0, -0.5]} scale={[1, 0.5, 1]}><circleGeometry args={[0.1, 12]} /><meshBasicMaterial color="#e6f6ff" transparent opacity={0.6} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
          <mesh position={[0, 0.005, 0.12]}><sphereGeometry args={[0.05, 10, 8]} /><meshStandardMaterial color="#2c333c" roughness={0.3} /></mesh>
          {[1, -1].map((s) => <mesh key={s} position={[0.032 * s, 0.018, 0.14]}><sphereGeometry args={[0.027, 8, 6]} /><meshStandardMaterial color="#c2413a" roughness={0.2} /></mesh>)}
          <mesh geometry={flyLegs}><meshStandardMaterial vertexColors roughness={0.6} /></mesh>
        </group>
      ))}
      {world.hoppers.map((_, i) => (
        <group key={i} ref={(g) => void (hops.current[i] = g)} scale={1.5}><mesh geometry={hopper} castShadow><meshStandardMaterial vertexColors roughness={0.5} /></mesh></group>
      ))}
      {world.bees.map((_, i) => (
        <group key={i} ref={(g) => void (bees.current[i] = g)} scale={1.6}>
          <mesh geometry={bee} castShadow><meshStandardMaterial vertexColors roughness={0.6} /></mesh>
          <group position={[0.04, 0.08, 0]}><mesh position={[0.08, 0, -0.03]} rotation={[-Math.PI / 2, 0, 0.5]} scale={[1, 0.5, 1]}><circleGeometry args={[0.11, 12]} /><meshBasicMaterial color="#eef9ff" transparent opacity={0.65} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
          <group position={[-0.04, 0.08, 0]}><mesh position={[-0.08, 0, -0.03]} rotation={[-Math.PI / 2, 0, -0.5]} scale={[1, 0.5, 1]}><circleGeometry args={[0.11, 12]} /><meshBasicMaterial color="#eef9ff" transparent opacity={0.65} side={THREE.DoubleSide} depthWrite={false} /></mesh></group>
        </group>
      ))}
      <group ref={dew}>
        <mesh><sphereGeometry args={[0.23, 20, 14]} /><meshStandardMaterial color="#d9f3ff" roughness={0.02} metalness={0.15} transparent opacity={0.8} emissive="#8fd4ff" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0.08, 0.1, 0.13]}><sphereGeometry args={[0.045, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
      </group>
    </>
  )
}

/** 채집통: 유리벽 안에 갇힌다. 뚜껑을 들이받으면 조금씩 들리다가 열린다 */
function Jar() {
  const root = useRef<THREE.Group>(null!), lid = useRef<THREE.Group>(null!)
  const gy = height(JAR.x, JAR.z)
  useFrame(({ clock }) => {
    const j = world.jar
    root.current.visible = j.on
    if (!j.on) return
    root.current.position.set(JAR.x, height(JAR.x, JAR.z), JAR.z)
    if (j.open) { lid.current.position.set(JAR.r + 1.2, 0.12, 0.6); lid.current.rotation.set(0, 0, 0.06) }
    else { lid.current.position.set(0, JAR.h + j.push * 0.5 + Math.sin(clock.elapsedTime * 30) * 0.02 * j.push, 0); lid.current.rotation.set(0, 0, j.push * 0.22) }
  })
  return (
    <group ref={root} position={[JAR.x, gy, JAR.z]} visible={false}>
      <mesh position={[0, JAR.h / 2, 0]} renderOrder={4}><cylinderGeometry args={[JAR.r, JAR.r, JAR.h, 36, 1, true]} /><meshStandardMaterial color="#dff4ff" transparent opacity={0.24} roughness={0.05} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      <mesh position={[0, 0.03, 0]}><cylinderGeometry args={[JAR.r, JAR.r, 0.06, 36]} /><meshStandardMaterial color="#cfeaf7" transparent opacity={0.5} roughness={0.1} /></mesh>
      {[0.02, JAR.h].map((y) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[JAR.r, 0.05, 6, 40]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.7} roughness={0.1} /></mesh>)}
      <group ref={lid}>
        <mesh position={[0, 0.14, 0]} castShadow><cylinderGeometry args={[JAR.r + 0.12, JAR.r + 0.12, 0.28, 36]} /><meshStandardMaterial color="#59c36a" roughness={0.5} /></mesh>
        {[[0.6, 0.3], [-0.5, 0.5], [0.1, -0.7], [-0.7, -0.4], [0.8, -0.5]].map(([x, z], i) => <mesh key={i} position={[x, 0.285, z]}><cylinderGeometry args={[0.1, 0.1, 0.01, 10]} /><meshBasicMaterial color="#2f6b3b" /></mesh>)}
      </group>
    </group>
  )
}

// ── 풀잎 정글: 큰 버섯, 웅덩이, 개구리, 빗방울 ──
const shroomGeo = () => merge([
    dye(cyl(0.3, 0.42, 2.9, 14), '#fff3e2', at(0, 1.45, 0)),
    dye(new THREE.SphereGeometry(1, 28, 14, 0, TAU, 0, Math.PI / 2), '#e4493a', at(0, 2.75, 0, 0, 0, 0, 1, 0.62, 1)),
    dye(cyl(0.97, 0.97, 0.06, 28), '#ffe6cf', at(0, 2.76, 0)),
    dye(cyl(0.5, 0.34, 0.25, 14), '#fff3e2', at(0, 2.3, 0)),
    ...[[0.5, 0.4], [0.62, 2.0], [0.3, 3.3], [0.7, 4.4], [0.15, 5.4], [0.75, 0.9 + 2.2]].map(([d, a]) => dye(ball(0.13, 8), '#ffffff', at(Math.sin(a) * d, 2.75 + Math.sqrt(1 - d * d) * 0.62, Math.cos(a) * d, 0, 0, 0, 1, 0.4, 1))),
])
const TONGUE_UP = new THREE.Vector3(0, 1, 0)
function Jungle() {
  const frog = useRef<THREE.Group>(null!), jaw = useRef<THREE.Group>(null!), tongue = useRef<THREE.Mesh>(null!), tip = useRef<THREE.Mesh>(null!)
  const big = useMemo(shroomGeo, [])
  const body = cuteFrogGeo()
  const pad = useMemo(() => dye(padGeo(1), '#57a640'), [])
  const fy = height(FROG.x, FROG.z) + 0.1
  useFrame(({ clock }) => {
    const f = world.frog, t = clock.elapsedTime
    frog.current.rotation.y = f.facing
    const open = f.mode === 'aim' ? Math.min(1, f.t * 3) : f.mode === 'shoot' ? 1 : f.tongue
    jaw.current.rotation.x = open * 0.5
    frog.current.scale.set(1, 1 + Math.sin(t * 2.4) * 0.03 - (f.mode === 'aim' ? 0.06 : 0), 1)
    // 혀: 입에서 겨눈 자리까지
    const show = f.tongue > 0.02
    tongue.current.visible = tip.current.visible = show
    if (show) {
      const ax = FROG.x + Math.sin(f.facing) * 1.3, ay = fy + 0.9, az = FROG.z + Math.cos(f.facing) * 1.3
      const bx = ax + (f.tx - ax) * f.tongue, by = ay + (height(f.tx, f.tz) + 0.3 - ay) * f.tongue, bz = az + (f.tz - az) * f.tongue
      const dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.hypot(dx, dy, dz) || 0.01
      tongue.current.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2)
      tongue.current.quaternion.setFromUnitVectors(TONGUE_UP, new THREE.Vector3(dx / len, dy / len, dz / len))
      tongue.current.scale.set(1, len, 1)
      tip.current.position.set(bx, by, bz)
    }
  })
  return (
    <>
      {SHELTERS.map((s, i) => <mesh key={i} geometry={big} material={plantMat} position={[s.x, height(s.x, s.z) - 0.1, s.z]} rotation={[0, i * 1.3, 0]} scale={[s.r, 1.25 + (i % 2) * 0.2, s.r]} castShadow receiveShadow />)}
      {PUDDLES.map((w, i) => (
        <mesh key={i} position={[w.x, height(w.x, w.z) + 0.16, w.z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <circleGeometry args={[w.r, 40]} /><meshStandardMaterial color="#7fc3e6" roughness={0.05} metalness={0.3} transparent opacity={0.82} />
        </mesh>
      ))}
      {/* 개구리가 앉은 연잎 */}
      <mesh geometry={pad} material={plantMat} position={[FROG.x, fy - 0.02, FROG.z]} scale={2.4} receiveShadow />
      {[[2.8, 2.2, 1.1], [-3, -1.6, 0.9], [1.2, -3.4, 1.2]].map(([x, z, r], i) => <mesh key={i} geometry={pad} material={plantMat} position={[FROG.x + x, fy - 0.03, FROG.z + z]} rotation={[0, i * 2, 0]} scale={r} />)}
      <group ref={frog} position={[FROG.x, fy, FROG.z]}>
        <mesh geometry={body} castShadow><meshStandardMaterial vertexColors roughness={0.35} /></mesh>
        <FrogFace ref={jaw} />
      </group>
      <mesh ref={tongue} visible={false}><cylinderGeometry args={[0.1, 0.13, 1, 8]} /><meshStandardMaterial color="#f06a86" roughness={0.3} /></mesh>
      <mesh ref={tip} visible={false}><sphereGeometry args={[0.24, 12, 9]} /><meshStandardMaterial color="#f58aa2" roughness={0.3} /></mesh>
    </>
  )
}

/** 큰 빗방울: 그림자가 먼저 진다 (정글과 작은 맵이 같이 쓴다) */
function Drops() {
  const drops = useRef<(THREE.Group | null)[]>([])
  useFrame(() => {
    world.rain.drops.forEach((d, i) => {
      const g = drops.current[i]
      if (!g) return
      g.visible = d.on
      if (!d.on) return
      const gy = height(d.x, d.z), k = 1 - d.t / 0.95
      g.position.set(d.x, gy, d.z)
      g.children[0].position.y = d.t * 26 + 0.4
      g.children[1].scale.setScalar(0.4 + 0.6 * k)
      ;((g.children[1] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.4 * k
    })
  })
  return (
    <>
      {world.rain.drops.map((_, i) => (
        <group key={i} ref={(g) => void (drops.current[i] = g)} visible={false}>
          <mesh scale={[1, 1.5, 1]}><sphereGeometry args={[0.42, 14, 10]} /><meshStandardMaterial color="#cfeeff" roughness={0.03} metalness={0.2} transparent opacity={0.8} emissive="#9ad7ff" emissiveIntensity={0.3} /></mesh>
          <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.95, 24]} /><meshBasicMaterial color="#1c2a3a" transparent opacity={0.3} depthWrite={false} /></mesh>
        </group>
      ))}
    </>
  )
}

// ── 동쪽 지역들: 개울과 나뭇잎 배, 바람의 고리, 밤의 숲(나무·거미줄·빛나는 버섯), 알집 ──
export function webTex() {
  const s = 256, cv = document.createElement('canvas')
  cv.width = cv.height = s
  const c = cv.getContext('2d')!, h = s / 2
  c.strokeStyle = 'rgba(255,255,255,0.95)'; c.lineWidth = 2
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; c.beginPath(); c.moveTo(h, h); c.lineTo(h + Math.cos(a) * h, h + Math.sin(a) * h); c.stroke() }
  for (let k = 1; k <= 6; k++) { c.beginPath(); for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU, r = (k / 6.3) * h; i ? c.lineTo(h + Math.cos(a) * r, h + Math.sin(a) * r) : c.moveTo(h + Math.cos(a) * r, h + Math.sin(a) * r) } c.stroke() }
  return new THREE.CanvasTexture(cv)
}
export const lampGeo = () => merge([
    dye(cyl(0.12, 0.18, 0.9, 8), '#e9f6ff', at(0, 0.45, 0)),
    dye(new THREE.SphereGeometry(0.55, 16, 9, 0, TAU, 0, Math.PI / 2), '#ffffff', at(0, 0.8, 0, 0, 0, 0, 1, 0.8, 1)),
])
function East() {
  const boats = useRef<(THREE.Group | null)[]>([]), rings = useRef<(THREE.Mesh | null)[]>([]), webs = useRef<(THREE.Group | null)[]>([])
  const water = useRef<(THREE.Mesh | null)[]>([]), egg = useRef<THREE.Group>(null!)
  const fish = useRef<THREE.Group>(null!), ripple = useRef<THREE.Mesh>(null!)
  const mission = useGame((s) => s.mission)
  const pad = useMemo(() => dye(leafGeo(3.6, 1.5, 0.12, 0.25, 0.7), '#7cc64a', at(0, 0, -1.8)), [])
  const web = useMemo(webTex, [])
  // 거미: 거미줄 한가운데에 여덟 다리를 펴고 붙어 있다 (거미줄 면이 xy, 몸은 +z 로 나와 있다)
  const spider = useMemo(() => merge([
    dye(ball(0.2, 12), '#2c2630', at(0, -0.12, 0.04, 0, 0, 0, 0.95, 1.15, 0.8)),
    dye(ball(0.12, 10), '#3a3340', at(0, 0.14, 0.03)),
    dye(ball(0.07, 8), '#e9b54a', at(0, -0.14, 0.19, 0, 0, 0, 1, 1.4, 0.4)),
    ...[1, -1].flatMap((s) => [dye(ball(0.028, 6), '#d94a3a', at(0.045 * s, 0.2, 0.11)), dye(ball(0.016, 5), '#d94a3a', at(0.09 * s, 0.17, 0.09))]),
    ...[1, -1].flatMap((s) => [0.95, 0.4, -0.25, -0.85].flatMap((a) => {
      const cx = Math.cos(a) * s, cy = Math.sin(a)
      return [rod([0.08 * cx, 0.12 + 0.05 * cy, 0.03], [0.34 * cx, 0.12 + 0.34 * cy, 0.2], 0.018, '#2c2630'), rod([0.34 * cx, 0.12 + 0.34 * cy, 0.2], [0.62 * cx, 0.12 + 0.62 * cy, -0.03], 0.018, '#2c2630', 0.008)]
    })),
  ]), [])
  const lamp = useMemo(lampGeo, [])
  const trunks = useMemo(() => { const r = rng(91); return Array.from({ length: 16 }, (_, i) => ({ x: FOREST.x0 + 3 + (i >> 1) * 7.4 + r() * 3, z: (i % 2 ? 1 : -1) * (21 + r() * 7), s: 1.6 + r() * 1.4 })) }, [])
  const nest = PLANTS[plantOf('nest')]
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    world.boats.forEach((b, i) => {
      const g = boats.current[i]
      if (g) { g.position.set(b.x, b.y - 0.02 + Math.sin(t * 2 + i) * 0.03, b.z); g.rotation.set(Math.sin(t * 1.3 + i) * 0.03, Math.PI / 2, Math.sin(t * 1.7) * 0.03) }
    })
    const course = COURSES[STORY[world.mission]?.id ?? '']
    rings.current.forEach((m, i) => {
      if (!m) return
      const r = course?.[i]
      m.visible = !!r && !world.rings[i]
      if (!r) return
      m.position.set(r.x, r.y, r.z)
      // 다음에 지나갈 고리는 더 밝고 크게
      const next = world.rings.findIndex((d, j) => !d && j < course.length) === i
      ;(m.material as THREE.MeshBasicMaterial).opacity = next ? 1 : 0.45
      m.rotation.y = t * 0.8 + i
      m.scale.setScalar((next ? 1.15 : 1) + Math.sin(t * 3 + i) * 0.06)
    })
    // 거미줄은 가까이 가야 보인다
    WEBS.forEach((w, i) => {
      const g = webs.current[i]
      if (!g) return
      const d = Math.hypot(P.x - w.x, P.z - w.z)
      ;((g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - THREE.MathUtils.smoothstep(d, 4, 11)) + 0.05
    })
    water.current.forEach((m, i) => { if (m) m.position.y = height(RIVERS[i].x0 - 3, 0) - 0.42 + Math.sin(t * 1.1 + i) * 0.03 })
    egg.current.visible = world.egg
    // 물고기: 물결이 일고 나서 뛰어오른다
    const f = world.fish, bt = world.boats[f.boat], fx = bt.x + f.ox, fz = bt.z + f.oz
    ripple.current.visible = f.mode === 'aim'
    ripple.current.position.set(fx, bt.y + 0.06, fz)
    ripple.current.scale.setScalar(0.4 + f.t * 0.7)
    fish.current.visible = f.mode === 'leap'
    if (f.mode === 'leap') { const k = f.t / 0.7; fish.current.position.set(fx, bt.y - 0.6 + Math.sin(k * Math.PI) * 2.4, fz + 0.7 - k * 1.5); fish.current.rotation.set(0, Math.PI / 2, 1.2 - k * 2.4) }
  })
  return (
    <>
      {RIVERS.map((r, i) => (
        <mesh key={i} ref={(m) => void (water.current[i] = m)} position={[(r.x0 + r.x1) / 2, 0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[r.x1 - r.x0 + 1.2, D]} /><meshStandardMaterial color="#6fc0ea" roughness={0.04} metalness={0.35} transparent opacity={0.8} />
        </mesh>
      ))}
      {world.boats.map((_, i) => <group key={i} ref={(g) => void (boats.current[i] = g)}><mesh geometry={pad} material={plantMat} castShadow receiveShadow /></group>)}
      {Array.from({ length: MAX_RINGS }, (_, i) => (
        <mesh key={i} ref={(m) => void (rings.current[i] = m)} visible={false}>
          <torusGeometry args={[1.5, 0.12, 8, 36]} /><meshBasicMaterial color="#fff2a0" transparent opacity={0.9} fog={false} />
        </mesh>
      ))}
      {WEBS.map((w, i) => (
        <group key={i} ref={(g) => void (webs.current[i] = g)} position={[w.x, height(w.x, w.z) + 2.6, w.z]} rotation={[0, Math.PI / 2, 0]}>
          <mesh><planeGeometry args={[w.r * 2, 5]} /><meshBasicMaterial map={web} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} /></mesh>
          <mesh geometry={spider} position={[0, 0.4, 0.06]}><meshStandardMaterial vertexColors roughness={0.5} /></mesh>
        </group>
      ))}
      {LAMPS.map(([x, z], i) => (
        <group key={i} position={[x, height(x, z), z]} scale={1.2 + (i % 3) * 0.35}>
          <mesh geometry={lamp}><meshStandardMaterial vertexColors emissive={i % 2 ? '#7fe9ff' : '#9dffb0'} emissiveIntensity={1.6} roughness={0.6} /></mesh>
        </group>
      ))}
      {trunks.map((k, i) => <mesh key={i} position={[k.x, 30, k.z]} scale={[k.s, 1, k.s]}><cylinderGeometry args={[1.4, 2, 60, 10]} /><meshStandardMaterial color="#4f3a2b" roughness={1} /></mesh>)}
      {/* 알집: 둥지 가지에 굳은 거품 덩어리 */}
      <group ref={egg} position={[nest.x + 0.3, nest.h - 1.05, nest.z]} visible={false}>
        {[0, 1, 2, 3, 4, 5].map((i) => <mesh key={i} position={[0, i * 0.12, 0]} scale={[1, 0.42, 1]} castShadow><sphereGeometry args={[0.26 - Math.abs(i - 2.5) * 0.035, 12, 9]} /><meshStandardMaterial color={i % 2 ? '#dcc592' : '#cfb47e'} roughness={0.9} /></mesh>)}
      </group>
      <mesh ref={ripple} rotation={[-Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.8, 1, 28]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.85} depthWrite={false} /></mesh>
      <group ref={fish} visible={false} scale={1.3}>
        <mesh scale={[0.9, 0.42, 0.28]} castShadow><sphereGeometry args={[1, 16, 10]} /><meshStandardMaterial color="#f0913a" roughness={0.3} metalness={0.2} /></mesh>
        <mesh position={[-1, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.2]}><coneGeometry args={[0.45, 0.6, 3]} /><meshStandardMaterial color="#f7b25a" roughness={0.4} /></mesh>
        <mesh position={[0.55, 0.1, 0.24]}><sphereGeometry args={[0.08, 8, 6]} /><meshBasicMaterial color="#1c1c1c" /></mesh>
      </group>
      <group key={mission} />
    </>
  )
}

/** 참새 (언덕, 놀이터, 작은 맵) */
function Hunter() {
  const bird = useRef<THREE.Group>(null!), birdShade = useRef<THREE.Mesh>(null!), birdRing = useRef<THREE.Mesh>(null!), birdPrev = useRef({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 })
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    // 참새: 평소에는 높이 맴돌고, 노릴 때는 그림자가 먼저 따라붙는다
    const b = world.bird, hill = (P.x > HILL.x0 - 20 && P.x < HILL.x1 + 10) || (world.adv.on >= 0 && !!ADVENTURES[world.adv.on].pg) || !!land.f?.birds || b.mode !== 'idle'
    // 높은 하늘로 올라가 버린 새는 보이지 않는다
    bird.current.visible = hill && b.y - height(b.x, b.z) < 62
    const hunting = b.mode === 'aim' || b.mode === 'dive'
    birdShade.current.visible = birdRing.current.visible = hunting
    // 몸은 날아가는 쪽을 본다: 지난 프레임에서 움직인 만큼으로 방향과 기울기를 잡는다
    const bp = birdPrev.current, full = Math.hypot(b.x - bp.x, b.y - bp.y, b.z - bp.z)
    // 무엇을 피하느라 자리가 크게 바뀐 때에도 그림은 빠르게 날아서 옮겨 간다 (아주 멀면 바로)
    const part = full > 40 ? 1 : Math.min(1, (45 * dt) / (full || 1)), dx = (b.x - bp.x) * part, dy = (b.y - bp.y) * part, dz = (b.z - bp.z) * part, hl = Math.hypot(dx, dz)
    bp.x += dx; bp.y += dy; bp.z += dz
    if (hl > 1e-4 && hl < 5) {
      const yaw = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(yaw - bp.yaw), Math.cos(yaw - bp.yaw)), r = Math.min(1, dt * 10)
      bp.yaw += turn * r; bp.pitch += (Math.max(-1, Math.min(1.1, Math.atan2(-dy, hl))) - bp.pitch) * r; bp.roll += (Math.max(-0.7, Math.min(0.7, -turn * 3)) - bp.roll) * r
    }
    bird.current.position.set(bp.x, bp.y, bp.z)
    bird.current.rotation.set(bp.pitch - 0.25, bp.yaw, bp.roll, 'YXZ')
    if (hunting) {
      birdShade.current.position.set(b.tx, height(b.tx, b.tz) + 0.1, b.tz)
      birdShade.current.scale.setScalar(b.mode === 'aim' ? 1 + (BIRD_AIM - b.t) * 0.5 : 1)
      birdRing.current.position.set(b.tx, height(b.tx, b.tz) + 0.13, b.tz)
      birdRing.current.scale.setScalar(1.4 * (1 + Math.sin(t * 16) * 0.05))
      birdRing.current.visible = b.mode === 'dive' || b.t > BIRD_AIM - 0.8
    }
    // 날갯짓: 맴돌 때는 느긋하게, 쫓을 때는 빠르게, 덮칠 때는 날개를 치켜든다
    const flap = b.mode === 'dive' ? 1.1 : Math.sin(t * (b.mode === 'idle' ? 8 : b.mode === 'aim' ? 17 : 14)) * (b.mode === 'idle' ? 0.5 : 0.75)
    birdWing.v = flap
  })
  return (
    <>
      <Bird ref={bird} visible={false} scale={1.35} />
      <mesh ref={birdRing} rotation={[-Math.PI / 2, 0, 0]} visible={false}><ringGeometry args={[0.9, 1, 40]} /><meshBasicMaterial color="#ff5a4a" transparent opacity={0.9} depthWrite={false} /></mesh>
      <mesh ref={birdShade} rotation={[-Math.PI / 2, 0, 0]} visible={false}><circleGeometry args={[1.3, 28]} /><meshBasicMaterial color="#1c2430" transparent opacity={0.4} depthWrite={false} /></mesh>
    </>
  )
}

export function Garden() {
  // 작은 맵(fields.ts)에 있을 때는 멀리 있는 정원을 그리지 않는다
  const away = useGame((s) => s.adv >= 0 && !!ADVENTURES[s.adv].field)
  return (
    <>
      <Sky />
      <Lawn />
      <Drops />
      <Hunter />
      {/* 벌레는 작은 맵에서도 그린다 (작은 맵의 먹이가 여기에 있다) */}
      <Bugs />
      <group visible={!away}>
        <Ground />
        <Blades />
        <Meadow />
        <Plants />
        <Props />
        <Backdrop />
        <Jar />
        <Jungle />
        <East />
        <Beacon />
      </group>
    </>
  )
}
