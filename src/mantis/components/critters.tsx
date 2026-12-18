// 귀여운 작은 동물들: 거리 함수로 빚어 한 번만 굽는다 (머리는 크게, 몸은 동그랗게, 눈은 크고 반짝이게)
// 개구리(놀이 정원과 습지), 잠든 부엉이(밤 숲), 잉어(연못)
import { forwardRef, type Ref } from 'react'
import * as THREE from 'three'
import { capsule, ellipsoid, smin } from '../../shared/blob'
import { at, blobGeo, dye, merge, rod } from './shape'

const C = (s: string) => new THREE.Color(s)
const ss = THREE.MathUtils.smoothstep
const once = <T,>(make: () => T) => { let v: T | undefined; return () => (v ??= make()) }

// ── 개구리: 앉은 키 약 2, +z 를 본다 ──
const FROG_GREEN = C('#7fcf4e'), FROG_DARK = C('#5aa83a'), FROG_BELLY = C('#f3f7c6'), BLUSH = C('#ff9aa8')
function frogSdf(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 0.72, -0.15], [1.05, 0.74, 1.0]) // 동그란 몸
  d = smin(d, ellipsoid(x, y, z, [0, 1.08, 0.5], [1.02, 0.72, 0.82]), 0.45) // 큰 머리
  for (const s of [1, -1]) {
    d = smin(d, ellipsoid(x, y, z, [0.52 * s, 1.62, 0.62], [0.42, 0.4, 0.4]), 0.18) // 눈두덩
    d = smin(d, ellipsoid(x, y, z, [0.98 * s, 0.36, -0.42], [0.46, 0.36, 0.72]), 0.22) // 접은 뒷다리
    d = smin(d, ellipsoid(x, y, z, [1.08 * s, 0.1, 0.22], [0.36, 0.12, 0.32]), 0.12) // 뒷발
    d = smin(d, capsule(x, y, z, [0.52 * s, 0.55, 0.75], [0.62 * s, 0.12, 1.05], 0.16), 0.14) // 앞다리
    d = smin(d, ellipsoid(x, y, z, [0.64 * s, 0.08, 1.15], [0.24, 0.09, 0.22]), 0.08) // 앞발
  }
  return d
}
/** 개구리 몸 (눈과 입은 FrogFace) */
export const cuteFrogGeo = once(() => blobGeo(frogSdf, [-1.7, -0.1, -1.4], [1.7, 2.15, 1.6], 0.06, (x, y, z, c) => {
  c.copy(FROG_GREEN).lerp(FROG_DARK, ss(y, 1.3, 2) * 0.5)
  // 배와 턱 밑은 밝게
  c.lerp(FROG_BELLY, ss(0.75 - y + z * 0.35, 0, 0.3) * (z > -0.2 ? 1 : 0.3) * (1 - ss(Math.abs(x), 0.55, 0.8)))
  // 등의 동그란 무늬
  if (y > 0.9 && z < 0.3 && Math.sin(x * 4.2 + 1) * Math.cos(z * 4.6) > 0.78) c.lerp(FROG_DARK, 0.7)
  // 볼의 분홍
  for (const s of [1, -1]) c.lerp(BLUSH, (1 - ss(Math.hypot(x - 0.74 * s, y - 1.0, z - 0.98), 0.08, 0.24)) * 0.85)
}))

/** 개구리 눈과 벌어지는 입. 몸과 같은 자리에 둔다 (mouth 의 rotation.x 를 0~0.5 로 돌리면 입이 벌어진다) */
export const FrogFace = forwardRef(function FrogFace(_: object, mouth: Ref<THREE.Group>) {
  return (
    <>
      {[1, -1].map((s) => (
        <group key={s} position={[0.52 * s, 1.68, 0.84]} rotation={[-0.1, 0.32 * s, 0]}>
          <mesh scale={[1, 1, 0.75]}><sphereGeometry args={[0.36, 22, 16]} /><meshStandardMaterial color="#ffffff" roughness={0.2} /></mesh>
          <mesh position={[0, -0.02, 0.2]} scale={[1, 1.1, 0.6]}><sphereGeometry args={[0.22, 18, 12]} /><meshBasicMaterial color="#1c2018" /></mesh>
          <mesh position={[0.08 * s, 0.09, 0.33]}><sphereGeometry args={[0.07, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh>
          <mesh position={[-0.06 * s, -0.08, 0.32]}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
      ))}
      {/* 웃는 입 */}
      <mesh position={[0, 1.0, 1.24]} rotation={[-0.2, 0, Math.PI]} scale={[1, 0.5, 0.6]}><torusGeometry args={[0.4, 0.045, 8, 28, Math.PI]} /><meshBasicMaterial color="#2f5a24" /></mesh>
      <group ref={mouth} position={[0, 0.88, 1.02]}>
        <mesh position={[0, -0.1, 0.02]} scale={[0.5, 0.2, 0.2]}><sphereGeometry args={[1, 18, 10]} /><meshBasicMaterial color="#b8405a" /></mesh>
        <mesh position={[0, -0.16, 0.08]} scale={[0.26, 0.08, 0.12]}><sphereGeometry args={[1, 14, 8]} /><meshBasicMaterial color="#ff8fa6" /></mesh>
      </group>
    </>
  )
})

// ── 잠든 부엉이: 키 약 6.8, +z 를 본다. 날개는 따로 (퍼덕인다) ──
const OWL = C('#b07d52'), OWL_TOP = C('#8c603c'), OWL_FACE = C('#f7e8cc'), OWL_BELLY = C('#f2dcb8'), OWL_SPOT = C('#c99a6a')
function owlSdf(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 2.3, 0], [1.95, 2.25, 1.75]) // 통통한 몸
  d = smin(d, ellipsoid(x, y, z, [0, 4.55, 0.12], [1.85, 1.5, 1.6]), 0.9) // 큰 머리가 몸에 녹아 붙는다
  for (const s of [1, -1]) {
    d = smin(d, capsule(x, y, z, [1.05 * s, 5.55, 0], [1.42 * s, 6.55, -0.15], 0.3), 0.35) // 귀깃
    d = Math.max(d, -ellipsoid(x, y, z, [0.66 * s, 4.55, 2.0], [0.78, 0.82, 0.55])) // 얼굴의 오목한 눈자리
  }
  return d
}
export const owlGeo = once(() => blobGeo(owlSdf, [-2.3, -0.1, -2.1], [2.3, 7.1, 2.3], 0.07, (x, y, z, c) => {
  c.copy(OWL).lerp(OWL_TOP, ss(y, 4.5, 6.4) * 0.7)
  // 하트 모양 얼굴
  const face = Math.min(...[1, -1].map((s) => Math.hypot((x - 0.62 * s) / 0.95, (y - 4.5) / 1.0))) < 1 && z > 0.6 ? 1 : 0
  c.lerp(OWL_FACE, face)
  // 배: 밝은 바탕에 작은 비늘 무늬
  const belly = (1 - ss(Math.hypot(x / 1.35, (y - 2.0) / 1.7), 0.8, 1)) * (z > 0.4 ? 1 : 0)
  c.lerp(OWL_BELLY, belly)
  if (belly > 0.5 && Math.sin(x * 5) * Math.sin(y * 4.4 + (Math.floor(y * 1.4) % 2) * 1.6) > 0.82) c.copy(OWL_SPOT)
  for (const s of [1, -1]) c.lerp(BLUSH, (1 - ss(Math.hypot(x - 1.25 * s, y - 3.95, z - 1.3), 0.12, 0.38)) * 0.7)
}))
/** 날개 하나: 어깨(원점)에서 아래로 늘어진다. s = 1 이 +x 쪽 */
export const owlWingGeo = once(() => blobGeo((x, y, z) => smin(ellipsoid(x, y, z, [0.15, -1.25, -0.1], [0.4, 1.55, 1.1]), ellipsoid(x, y, z, [0.2, -2.5, -0.5], [0.28, 0.6, 0.6]), 0.4),
  [-0.5, -3.3, -1.4], [0.8, 0.5, 1.2], 0.06, (_x, y, z, c) => { c.copy(OWL_TOP); if (Math.sin(y * 4 + z * 2) > 0.6) c.lerp(C('#74502f'), 0.6) }))

// ── 잉어: 길이 약 2.4 (z 쪽), +z 를 본다 ──
const KOI = C('#ff8a3d'), KOI_WHITE = C('#fff4e6'), KOI_FIN = C('#ffa060')
function fishSdf(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 0, 0.15], [0.52, 0.62, 0.95]) // 통통한 몸
  d = smin(d, ellipsoid(x, y, z, [0, 0.02, -0.75], [0.3, 0.36, 0.5]), 0.3) // 꼬리 자루
  for (const s of [1, -1]) {
    d = smin(d, ellipsoid(x, y, z, [0, 0.24 * s, -1.12], [0.05, 0.3, 0.3]), 0.1) // 갈라진 꼬리
    d = smin(d, ellipsoid(x, y, z, [0.46 * s, -0.36, -0.05], [0.2, 0.05, 0.2]), 0.08) // 가슴지느러미
  }
  d = smin(d, ellipsoid(x, y, z, [0, 0.6, -0.15], [0.05, 0.2, 0.4]), 0.1) // 등지느러미
  return d
}
export const koiGeo = once(() => blobGeo(fishSdf, [-0.95, -0.85, -1.85], [0.95, 0.95, 1.25], 0.035, (x, y, z, c) => {
  const fin = Math.abs(x) < 0.12 && (z < -0.95 || y > 0.55) ? 1 : Math.abs(x) > 0.42 && y < -0.15 ? 1 : 0
  c.copy(KOI)
  // 흰 얼룩
  if (Math.sin(x * 3 + z * 4.1 + 1.2) * Math.cos(y * 3.3 - z * 2.2) > 0.35) c.copy(KOI_WHITE)
  c.lerp(KOI_WHITE, ss(-y, 0.1, 0.45))
  if (fin) c.copy(KOI_FIN)
  for (const s of [1, -1]) c.lerp(BLUSH, (1 - ss(Math.hypot(x - 0.38 * s, y + 0.1, z - 0.62), 0.04, 0.14)) * 0.8)
}))
/** 잉어 눈과 동그란 입 */
export function KoiFace() {
  return (
    <>
      {[1, -1].map((s) => (
        <group key={s} position={[0.34 * s, 0.16, 0.66]} rotation={[0, 0.9 * s, 0]}>
          <mesh scale={[1, 1, 0.6]}><sphereGeometry args={[0.17, 16, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.2} /></mesh>
          <mesh position={[0, 0, 0.08]} scale={[1, 1, 0.5]}><sphereGeometry args={[0.11, 12, 10]} /><meshBasicMaterial color="#1c1c1c" /></mesh>
          <mesh position={[0.03 * s, 0.05, 0.12]}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
      ))}
      <mesh position={[0, -0.1, 1.02]} scale={[1, 0.8, 0.5]}><sphereGeometry args={[0.1, 14, 10]} /><meshBasicMaterial color="#b8405a" /></mesh>
    </>
  )
}

/** 잠든 동물 머리 위로 떠오르는 Z */
export const zTex = once(() => {
  const s = 64, cv = document.createElement('canvas'); cv.width = cv.height = s
  const c = cv.getContext('2d')!
  c.font = 'bold 52px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'
  c.lineWidth = 10; c.strokeStyle = 'rgba(40,52,90,0.9)'; c.strokeText('z', s / 2, s / 2 + 2)
  c.fillStyle = '#fff6c8'; c.fillText('z', s / 2, s / 2 + 2)
  return new THREE.CanvasTexture(cv)
})

// ── 달팽이: 길이 약 2.2, +z 를 본다. 눈자루는 따로 (SnailFace) ──
const SNAIL_BODY = C('#ffe2b6'), SNAIL_SOLE = C('#f3c995'), SHELL = C('#ffb877'), SHELL_LINE = C('#e98a5a'), SHELL_TOP = C('#ffd9a8')
const SHELL_C = [0, 0.98, -0.22]
function snailSdf(x: number, y: number, z: number) {
  let d = ellipsoid(x, y, z, [0, 0.2, 0.05], [0.34, 0.22, 1.05]) // 납작한 발
  d = smin(d, capsule(x, y, z, [0, 0.28, 0.6], [0, 0.66, 0.92], 0.27), 0.2) // 목
  d = smin(d, ellipsoid(x, y, z, [0, 0.76, 0.98], [0.34, 0.32, 0.31]), 0.16) // 동그란 머리
  for (const s of [1, -1]) d = smin(d, capsule(x, y, z, [0.1 * s, 0.95, 1.02], [0.24 * s, 1.5, 1.12], 0.05), 0.06) // 눈자루
  d = Math.min(d, ellipsoid(x, y, z, SHELL_C, [0.46, 0.72, 0.74])) // 동그란 집
  return d
}
export const snailGeo = once(() => blobGeo(snailSdf, [-0.6, -0.05, -1.15], [0.6, 1.75, 1.4], 0.035, (x, y, z, c) => {
  const dy = y - SHELL_C[1], dz = z - SHELL_C[2], shell = ellipsoid(x, y, z, SHELL_C, [0.46, 0.72, 0.74]) < 0.04
  if (shell) {
    // 집에는 소용돌이 줄무늬, 꼭대기는 밝게
    const r = Math.hypot(dy, dz) / 0.73, a = Math.atan2(dy, dz) / (Math.PI * 2), k = r * 2.3 - a
    c.copy(SHELL).lerp(SHELL_TOP, ss(Math.abs(x), 0.2, 0.46) * (1 - r) * 0.8)
    if (k - Math.floor(k) < 0.22) c.lerp(SHELL_LINE, 0.85)
    return
  }
  c.copy(SNAIL_BODY).lerp(SNAIL_SOLE, ss(0.18 - y, -0.04, 0.08))
  for (const s of [1, -1]) c.lerp(BLUSH, (1 - ss(Math.hypot(x - 0.24 * s, y - 0.7, z - 1.17), 0.04, 0.12)) * 0.85)
}))
/** 달팽이의 눈(눈자루 끝)과 웃는 입 */
export function SnailFace() {
  return (
    <>
      {[1, -1].map((s) => (
        <group key={s} position={[0.25 * s, 1.55, 1.13]}>
          <mesh><sphereGeometry args={[0.13, 16, 12]} /><meshStandardMaterial color="#ffffff" roughness={0.2} /></mesh>
          <mesh position={[0, 0, 0.07]} scale={[1, 1.1, 0.6]}><sphereGeometry args={[0.085, 12, 10]} /><meshBasicMaterial color="#1f1d1c" /></mesh>
          <mesh position={[0.02 * s, 0.04, 0.12]}><sphereGeometry args={[0.028, 8, 6]} /><meshBasicMaterial color="#ffffff" /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.72, 1.27]} rotation={[-0.25, 0, Math.PI]} scale={[1, 0.6, 0.6]}><torusGeometry args={[0.1, 0.02, 6, 16, Math.PI]} /><meshBasicMaterial color="#8a4b30" /></mesh>
    </>
  )
}

// ── 나비: 날개 한 장 (오른쪽, +x 로 펼친다). 왼쪽은 scale.x = -1 로 뒤집어 쓴다 ──
export function wingGeo(color: string, spot: string) {
  const disc = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)
  const top = merge([
    dye(disc, color, at(0.62, 0, 0.22, 0, -0.35, 0, 0.62, 1, 0.44)), // 앞날개
    dye(disc, color, at(0.42, -0.005, -0.3, 0, 0.4, 0, 0.42, 1, 0.34)), // 뒷날개
    dye(disc, spot, at(0.8, 0.01, 0.3, 0, 0, 0, 0.16, 1, 0.14)), // 동그란 무늬
    dye(disc, '#ffffff', at(0.48, 0.008, -0.32, 0, 0, 0, 0.1, 1, 0.09)),
  ])
  // 아랫면: 감는 차례만 뒤집고 법선은 위를 보게 둔다 (밑에서 봐도 그늘지지 않고 고운 색으로 보인다)
  const bot = top.clone(), p = bot.attributes.position, c = bot.attributes.color
  for (let i = 0; i < p.count; i += 3) for (const a of [p, c]) { const t = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)]; a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, t[0], t[1], t[2]) }
  bot.translate(0, -0.012, 0)
  return merge([top, bot])
}
export const butterflyBodyGeo = once(() => merge([
  dye(new THREE.CapsuleGeometry(0.09, 0.6, 4, 8).rotateX(Math.PI / 2), '#5b4636'),
  dye(new THREE.SphereGeometry(0.15, 12, 10), '#5b4636', at(0, 0.02, 0.45)),
  ...[1, -1].map((s) => rod([0.05 * s, 0.1, 0.52], [0.25 * s, 0.42, 0.85], 0.015, '#5b4636')),
  ...[1, -1].map((s) => dye(new THREE.SphereGeometry(0.05, 8, 6), '#ffd36b', at(0.25 * s, 0.42, 0.85))),
  ...[1, -1].map((s) => dye(new THREE.SphereGeometry(0.045, 8, 6), '#ffffff', at(0.09 * s, 0.08, 0.57))),
]))
