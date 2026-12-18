// 작은 맵(fields.ts)의 모양들: 땅, 바위, 나무, 판, 버섯. 딛고 서는 면은 fields.ts 의 숫자를 그대로 쓴다 (여기서는 마감만 한다).
import * as THREE from 'three'
import type { Field, Paint, Pad, Plate, Rock } from '../game/fields'
import { FX, fieldCaps } from '../game/level'
import { at, dye, leafGeo, merge, padGeo, petalGeo, rng } from './shape'
import { lathe, rbox, tube } from './shapes'

const ss = THREE.MathUtils.smoothstep
type HSL = [number, number, number]
const BASE: Record<Field['kind'], HSL> = { sun: [0.21, 0.56, 0.45], stream: [0.26, 0.5, 0.42], storm: [0.28, 0.42, 0.33], city: [0.25, 0.5, 0.42], night: [0.38, 0.36, 0.24] }
const TONE: Record<Paint, HSL> = { path: [0.095, 0.42, 0.56], soil: [0.07, 0.36, 0.3], sand: [0.11, 0.48, 0.68], mud: [0.075, 0.34, 0.27], moss: [0.29, 0.48, 0.32], tile: [0.09, 0.08, 0.72], road: [0.6, 0.05, 0.27], curb: [0.1, 0.05, 0.8], lane: [0.02, 0.44, 0.47], wood: [0.08, 0.42, 0.55], stripe: [0.12, 0.1, 0.93] }
const NIGHT: Partial<Record<Paint, HSL>> = { path: [0.12, 0.2, 0.36], moss: [0.4, 0.42, 0.26], mud: [0.07, 0.26, 0.2] }

/** 맵 밖으로 땅이 이어지는 거리: 찻길과 물길은 멀리까지 보인다 */
export const reachZ = (f: Field) => (f.lanes || f.water ? 165 : 76)
/** 땅: 가운데는 촘촘하고 맵 밖으로 갈수록 성기다. 색은 꼭짓점에 칠한다 */
export function groundGeo(f: Field) {
  const fine = f.kind === 'city' ? 0.5 : 0.62, near = f.wid + 12, far = reachZ(f), xs: number[] = [], zs: number[] = []
  for (let x = -46; x < -12; x += 3) xs.push(x)
  for (let x = -12; x < f.len + 12; x += fine) xs.push(x)
  for (let x = f.len + 12; x <= f.len + 48; x += 3) xs.push(x)
  for (let z = -far; z < -near; z += 4) zs.push(z)
  for (let z = -near; z < near; z += fine) zs.push(z)
  for (let z = near; z <= far; z += 4) zs.push(z)
  const pos = new Float32Array(xs.length * zs.length * 3), col = new Float32Array(pos.length), uv = new Float32Array(xs.length * zs.length * 2), idx: number[] = [], c = new THREE.Color(), q = new THREE.Color(), B = BASE[f.kind], dark = new THREE.Color().setHSL(B[0] + 0.04, B[1], B[2] * 0.62)
  let i = 0
  for (const x of xs) for (const z of zs) {
    const y = f.ground(x, z), n = 0.5 + 0.5 * Math.sin(x * 1.3 + z * 0.7) * Math.cos(z * 1.1 - x * 0.4), big = 0.5 + 0.5 * Math.sin(x * 0.21 - z * 0.33 + 2) * Math.cos(z * 0.17 + x * 0.09)
    c.setHSL(B[0] + 0.035 * big + 0.015 * n, B[1], B[2] + 0.05 * n + 0.04 * big)
    let shade = 0
    for (const [a, b, r] of f.cover ?? []) shade = Math.max(shade, 1 - ss(Math.hypot(x - a, z - b), r * 0.6, r * 1.25))
    c.lerp(dark, shade * 0.75)
    for (const [p, w] of f.paint?.(x, z) ?? []) if (w > 0) {
      const [h, s, l] = (f.kind === 'night' && NIGHT[p]) || TONE[p]
      let v = l + 0.05 * n
      // 마루널의 이음매
      if (p === 'wood') { const m = (((z + 100) % 4.2) + 4.2) % 4.2; v = m < 0.5 ? l * 0.62 : l + 0.05 * ((Math.floor((z + 100) / 4.2) % 3) - 1) + 0.03 * n }
      // 틈과 줄눈은 어둡다
      c.lerp(q.setHSL(h, s, p === 'curb' && f.ground(x, z) < 0.6 ? 0.3 : v), Math.min(1, w))
    }
    // 물속 바닥은 젖은 모래
    for (const w of f.water ?? []) if (x > w.box[0] - 1 && x < w.box[1] + 1 && y < w.y - 0.1) c.lerp(q.setHSL(0.12, 0.35, 0.4 + 0.05 * n), 0.8)
    pos.set([FX + x, y, z], i * 3); col.set([c.r, c.g, c.b], i * 3); uv.set([x / 2.4, z / 2.4], i * 2); i++
  }
  const w = zs.length
  for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < w - 1; b++) { const k = a * w + b; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 꼭짓점마다 색을 정한다 */
function tint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number, c: THREE.Color) => void) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color()
  for (let i = 0; i < p.count; i++) { f(p.getX(i), p.getY(i), p.getZ(i), c.set('#ffffff')); col.set([c.r, c.g, c.b], i * 3) }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
const ball = (r: number, n = 12) => new THREE.SphereGeometry(r, n, Math.max(6, Math.round(n * 0.7)))
const TAU = Math.PI * 2

/** 바위: 위가 넓적하고 모서리가 둥글다. 밑은 땅에 묻힌다. 원점 = 땅, 꼭대기 = h */
function boulder(r: number, h: number, moss: boolean, seed: number) {
  const g = new THREE.SphereGeometry(1, 26, 18), p = g.attributes.position, v = new THREE.Vector3(), wob = (x: number, y: number, z: number) => 0.045 * Math.sin(x * 4 + seed) * Math.cos(z * 3.4 - seed) + 0.03 * Math.sin(y * 7 + x * 3 + seed * 2)
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const flat = Math.hypot(v.x, v.z) || 1e-6, rad = Math.pow(flat, 0.42) * (1 + wob(v.x, v.y, v.z)), up = Math.sign(v.y) * Math.pow(Math.abs(v.y), 0.5)
    p.setXYZ(i, (v.x / flat) * rad * r * 1.02, up > 0 ? up * h : up * 0.8, (v.z / flat) * rad * r * 1.02)
  }
  g.computeVertexNormals()
  const a = new THREE.Color(), b = new THREE.Color('#5f9a3f')
  return tint(g, (x, y, z, c) => {
    const n = 0.5 + 0.5 * Math.sin(x * 2.3 + seed) * Math.cos(z * 2.1 + y * 1.7)
    c.copy(a.setHSL(0.1 + 0.03 * Math.sin(seed), 0.05, 0.46 + 0.16 * n + 0.1 * Math.min(1, Math.max(0, y / h)) - (y < 0.25 ? 0.12 : 0)))
    if (moss) c.lerp(b, ss(y / h + 0.25 * Math.sin(x * 3 + z * 2 + seed), 0.45, 0.95) * 0.9)
  })
}
const BARK = '#6b4c33', BARK2 = '#7d5c40'
/** 나무껍질: 세로로 골이 지고 밑동이 퍼진 줄기. 꼭대기는 잘린 면과 나이테 */
function bark(r: number, h: number, flare: number, n = 22) {
  const g = new THREE.CylinderGeometry(1, 1, 1, n, 8, true).translate(0, 0.5, 0), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), foot = Math.exp((-y * h) / (r * 0.9))
    const k = r * (1 + 0.035 * Math.sin(a * 7) + 0.02 * Math.sin(a * 13 + y * 5) + flare * foot * (1 + 0.5 * Math.sin(a * 5)))
    p.setXYZ(i, x * k, y * (h + 0.6) - 0.6, z * k)
  }
  g.computeVertexNormals()
  const c0 = new THREE.Color(BARK), c1 = new THREE.Color(BARK2)
  const out = [tint(g, (x, y, z, c) => { const a = Math.atan2(z, x); c.copy(c0).lerp(c1, 0.5 + 0.5 * Math.sin(a * 11 + y * 0.7)).multiplyScalar(0.86 + 0.16 * Math.min(1, y / h)) })]
  out.push(dye(lathe([[r * 1.0, h - 0.25], [r * 1.02, h - 0.08], [r * 0.94, h + 0.02], [0, h + 0.02]], n), '#c9a474'))
  for (const k of [0.75, 0.5, 0.25]) out.push(dye(new THREE.RingGeometry(r * k - 0.04, r * k + 0.04, 30), '#a67c4e', at(0, h + 0.035, 0, -Math.PI / 2)))
  return out.map((x) => dye(x, '#ffffff'))
}
/** 큰 나무: 꼭대기 아래 둘레로 굵은 가지와 잎 뭉치가 달렸다 (꼭대기는 훤하다) */
function tree(r: number, h: number, seed: number) {
  const out = bark(r, h, 0.28), rd = rng(Math.round(seed * 97) + 7)
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + seed, y = h * (0.62 + 0.055 * i), d = r + 4.4
    out.push(dye(tube([[Math.sin(a) * r * 0.6, y - 1.2, Math.cos(a) * r * 0.6], [Math.sin(a) * (r + 2), y, Math.cos(a) * (r + 2)], [Math.sin(a) * (d + 2), y + 1.6, Math.cos(a) * (d + 2)]], 0.5, 7, 0.2), BARK))
    for (let k = 0; k < 4; k++) out.push(dye(ball(2.1 + rd() * 1.3, 11), ['#3f8a3c', '#4c9c46', '#58a84b'][k % 3], at(Math.sin(a + k * 0.28 - 0.4) * (d + k * 0.9), y + 1.6 + rd() * 1.6, Math.cos(a + k * 0.28 - 0.4) * (d + k * 0.9), 0, 0, 0, 1, 0.74, 1)))
  }
  return out
}
/** 바위, 그루터기, 나무, 기둥. 원점 = 그 자리의 땅 */
export function rockGeo(r: Rock): THREE.BufferGeometry {
  const seed = r.x * 0.7 + r.z * 1.3
  if (r.ghost === 'trunk') return merge(tree(r.r, r.h, seed))
  if (r.ghost === 'stump') return merge(bark(r.r, r.h, 0.35))
  if (r.ghost === 'table') return merge([dye(lathe([[r.r * 1.5, 0], [r.r * 1.4, 0.5], [r.r, 1.1], [r.r * 0.92, 3], [r.r * 0.92, r.h - 2], [r.r * 1.6, r.h - 0.2], [r.r * 1.6, r.h]], 24), '#5a6470')])
  if (r.ghost === 'pole') return merge([dye(lathe([[r.r * 2.1, -0.2], [r.r * 2, 0.9], [r.r * 1.3, 1.5], [r.r, 2.2], [r.r * 0.94, r.h - 0.3], [r.r * 0.7, r.h], [0, r.h]], 20), '#4f5c62')])
  if (r.ghost === 'post') return merge(r.r < 0.4 ? [dye(tube([[0, 0.3, 0], [0, r.h - 0.2, 0]], r.r * 1.15, 12, r.r * 1.35), '#9a6a44'), dye(ball(r.r * 1.6, 12), '#f4f1ea', at(0, 0.2, 0, 0, 0, 0, 1, 0.6, 1))] : [dye(tube([[0, -0.3, 0], [0, r.h - 0.2, 0]], r.r, 12), '#e8503a')])
  return merge([dye(boulder(r.r, r.h, !!r.moss, seed), '#ffffff')])
}

/** 눕힌 통나무·가지: x 쪽으로 뻗고, 딛는 면은 넓적하다 */
function logGeo(len: number, w: number, h: number, seed: number, moss: boolean) {
  const g = new THREE.CylinderGeometry(1, 1, 1, 20, 14).rotateZ(Math.PI / 2), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = Math.hypot(y, z) || 1, a = Math.atan2(y, z), sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))), k = d * (1 + (sq - 1) * 0.55) * (1 + 0.03 * Math.sin(a * 6 + x * 9 + seed))
    p.setXYZ(i, x * len, (y / d) * k * (h / 2), (z / d) * k * (w / 2) + 0.1 * Math.sin(x * 7 + seed))
  }
  g.computeVertexNormals()
  const c0 = new THREE.Color(BARK), c1 = new THREE.Color(BARK2), m = new THREE.Color('#6a9a48')
  return tint(g, (x, y, z, c) => {
    c.copy(c0).lerp(c1, 0.5 + 0.5 * Math.sin(Math.atan2(y, z) * 9 + x * 0.5 + seed))
    if (Math.abs(x) > len / 2 - 0.02) c.set('#c9a474')
    else if (moss) c.lerp(m, ss(y / (h / 2) + 0.4 * Math.sin(x * 0.9 + seed), 0.4, 1.2) * 0.85)
  })
}
export function plateGeo(q: Plate): THREE.BufferGeometry | null {
  const w = q.x1 - q.x0, d = q.z1 - q.z0, h = q.top - q.under, x = FX + (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, y = (q.top + q.under) / 2, seed = q.x0 + q.z0
  if (q.k === 'wheel') return null
  if (q.k === 'log' || q.k === 'root' || q.k === 'branch') {
    const along = w >= d, out = [dye(logGeo(along ? w : d, along ? d : w, h, seed, q.k !== 'branch'), '#ffffff', at(x, y, z, 0, along ? 0 : Math.PI / 2, 0))], r = rng(Math.round(Math.abs(seed) * 13) + 3)
    // 곁가지와 새잎
    if (q.k !== 'root') for (let i = 0; i < 4; i++) {
      const u = (i + 0.5) / 4 - 0.5 + (r() - 0.5) * 0.1, s = i % 2 ? 1 : -1, bx = x + (along ? u * w : 0), bz = z + (along ? 0 : u * d), ox = along ? 0.4 : s * 1.6, oz = along ? s * 1.6 : 0.4, e = d / 2
      out.push(dye(tube([[bx, y, bz + (along ? s * e * 0.7 : 0)], [bx + ox, y + 0.3, bz + oz + s * e * 0.5], [bx + ox * 1.6, y + 0.9, bz + oz * 1.7 + s * e * 0.4]], 0.16, 6, 0.06), BARK))
      for (let k = 0; k < 3; k++) out.push(dye(leafGeo(1 + r() * 0.5, 0.36, -0.2), k % 2 ? '#6cc046' : '#86d058', at(bx + ox * (1 + k * 0.25), y + 0.4 + k * 0.2, bz + oz * (1 + k * 0.25) + s * e * 0.4, -0.2, r() * TAU, 0)))
    }
    return merge(out)
  }
  if (q.k === 'petal') return merge([-0.1, 0.06].map((a, i) => dye(petalGeo(d * 1.12, w * 0.62, 0.05, 10, 6), i ? '#ff9dbd' : '#ffc2d4', at(x + i * 0.3 - 0.15, q.top - 0.1 + i * 0.06, q.z0 - d * 0.06, 0, a, 0))))
  if (q.k === 'slab') return merge([dye(boulder(1, 1, true, 4), '#ffffff', at(x, q.under - 0.1, z, 0, 0, 0, w * 0.52, h + 0.1, d * 0.52)), dye(boulder(1, 1, true, 9), '#e2e2e2', at(x - w * 0.3, q.under - 3.6, z - d * 0.5, 0, 0, 0, 1.2, 3.8, 1.1))])
  if (q.k === 'curb') {
    // 경계석: 한 덩이씩 이어 놓은 둥근 모서리의 돌
    const n = Math.round(w / 12), out: THREE.BufferGeometry[] = []
    for (let i = 0; i < n; i++) out.push(dye(rbox(w / n - 0.12, q.top + 1, d, 0.45, 3), i % 2 ? '#c9c5bb' : '#bfbbb2', at(FX + q.x0 + (w / n) * (i + 0.5), (q.top - 1) / 2, z)))
    return merge(out)
  }
  if (q.k === 'seat') {
    // 카페 의자: 둥근 등나무 자리 (엮은 무늬)와 폭신한 방석, 다리를 잇는 둥근 테
    const out = [dye(rbox(w, h, d, 0.38, 3), '#d9a86a', at(x, y, z))]
    for (let i = 0; i < 6; i++) out.push(dye(rbox(w + 0.06, h * 0.5, 0.18, 0.08, 1), '#b98450', at(x, y, q.z0 + (d / 6) * (i + 0.5))), dye(rbox(0.18, h * 0.5, d + 0.06, 0.08, 1), '#c99560', at(q.x0 + (w / 6) * (i + 0.5), y, z)))
    out.push(dye(rbox(w * 0.78, 0.5, d * 0.78, 0.24, 3), ['#ffb3c7', '#9fd8c8', '#ffe08a', '#b9c8ff'][Math.abs(Math.round(seed)) % 4], at(x, q.top + 0.12, z)))
    for (const s of [-1, 1]) out.push(dye(tube([[x - 3.9, q.under - 3, z + s * 3.2], [x + 3.9, q.under - 3, z + s * 3.2]], 0.28, 8), '#8a5a38'), dye(tube([[x + s * 3.9, q.under - 3.6, z - 3.2], [x + s * 3.9, q.under - 3.6, z + 3.2]], 0.28, 8), '#8a5a38'))
    return merge(out)
  }
  return null
}

/** 그루터기의 선반버섯, 연잎, 탁자 */
export function padMesh(q: Pad): THREE.BufferGeometry {
  const x = FX + q.x, r = rng(Math.round(Math.abs(q.x * 7 + q.z * 3)) + 5)
  if (q.k === 'lily') {
    const a = r() * TAU, out = [dye(padGeo(q.r, 12, 10), '#4fa043', at(x, q.top - 0.01, q.z, 0, a, 0))]
    for (let i = 0; i < 9; i++) { const b = a + (i / 9) * TAU; out.push(dye(rbox(0.05, 0.03, q.r * 0.82, 0.014, 1), '#8fd06a', at(x + Math.sin(b) * q.r * 0.44, q.top + 0.012 + 0.016 * q.r, q.z + Math.cos(b) * q.r * 0.44, -0.04, b, 0))) }
    // 어떤 연잎 곁에는 연꽃이 핀다
    if (r() < 0.4) { const fx = x + Math.cos(a) * (q.r + 0.7), fz = q.z + Math.sin(a) * (q.r + 0.7); for (let i = 0; i < 14; i++) { const b = (i / 14) * TAU * 2, u = i < 7; out.push(dye(petalGeo(u ? 0.95 : 0.7, 0.26, 0.5), u ? '#ffb3d0' : '#ffe0ec', at(fx, 0.12, fz, u ? -0.35 : -0.85, b, 0))) } out.push(dye(ball(0.2, 10), '#ffd257', at(fx, 0.35, fz))) }
    return merge(out)
  }
  if (q.k === 'shelf') {
    const h = q.top - q.under, out = [dye(lathe([[0, -0.15], [q.r * 0.6, 0], [q.r * 0.94, h * 0.35], [q.r, h * 0.62], [q.r * 0.96, h * 0.9], [q.r * 0.8, h], [0, h]], 30), '#e8a05a', at(x, q.under, q.z))]
    for (const [k, c] of [[0.86, '#fff0d8'], [0.62, '#c9743a'], [0.4, '#f0b878']] as const) out.push(dye(new THREE.RingGeometry(q.r * k - 0.16, q.r * k, 34), c, at(x, q.top + 0.015, q.z, -Math.PI / 2)))
    return merge(out)
  }
  if (q.k === 'table') return merge([dye(lathe([[0, 0], [q.r - 0.5, 0], [q.r - 0.1, 0.18], [q.r, 0.45], [q.r - 0.12, 0.75], [q.r - 0.4, q.top - q.under], [0, q.top - q.under]], 48), '#f3ead8', at(x, q.under, q.z)), dye(new THREE.RingGeometry(q.r - 1, q.r - 0.72, 48), '#58b3a6', at(x, q.top + 0.02, q.z, -Math.PI / 2)), dye(new THREE.CircleGeometry(q.r - 0.4, 40), '#b08a5f', at(x, q.under - 0.01, q.z, Math.PI / 2)),
    // 납작한 냅킨과 과자 부스러기 (부딪힐 것은 올려 두지 않는다)
    dye(rbox(3.4, 0.06, 3.4, 0.03, 1), '#ffffff', at(x + 4, q.top + 0.03, q.z + 3, 0, 0.5, 0)), dye(rbox(2.6, 0.05, 2.6, 0.02, 1), '#ff9d8a', at(x + 4, q.top + 0.07, q.z + 3, 0, 0.5, 0)), ...[0, 1, 2, 3, 4].map((i) => dye(ball(0.16, 8), '#c98f4e', at(x - 3 + i * 0.7, q.top + 0.08, q.z - 2 + (i % 2) * 0.9, 0, 0, 0, 1.2, 0.6, 1)))])
  if (q.k === 'base') return merge([dye(lathe([[0, -0.2], [q.r * 0.7, 0], [q.r * 0.98, 0.16], [q.r, 0.36], [q.r * 0.9, q.top - q.under - 0.04], [0, q.top - q.under]], 32), '#5a6470', at(x, q.under, q.z)), ...[0, 1, 2, 3].map((i) => dye(tube([[x + Math.sin(i * 1.57 + 0.8) * q.r * 0.86, q.under + 0.1, q.z + Math.cos(i * 1.57 + 0.8) * q.r * 0.86], [x + Math.sin(i * 1.57 + 0.8) * q.r * 0.96, 0.95, q.z + Math.cos(i * 1.57 + 0.8) * q.r * 0.96]], 0.28, 10), '#48515b'))])
  // 안장
  return merge([dye(ball(1, 18), '#2d2b30', at(x, q.top - 0.5, q.z, 0, 0, 0, q.r * 0.72, 0.52, q.r * 1.05)), dye(ball(1, 14), '#3a3740', at(x, q.top - 0.5, q.z + q.r * 0.95, 0, 0, 0, q.r * 0.3, 0.4, q.r * 0.75))])
}

/** 갓 버섯: 갓 밑(under)과 갓 위(top)는 level.ts 의 fieldCaps 그대로 */
export function capGeos(f: Field) {
  const plain: THREE.BufferGeometry[] = [], glow: THREE.BufferGeometry[] = []
  fieldCaps(f).forEach((m, i) => {
    const c = f.caps![i], gy = f.ground(c.x, c.z), H = m.under - gy, out = c.glow ? glow : plain, hue = ['#e4493a', '#e58a3a', '#c9574a'][i % 3], cap = c.glow ? ['#7fe0d0', '#9db8ff', '#b6f0a0'][i % 3] : hue
    const th = m.top - m.under
    out.push(dye(lathe([[m.r * 0.34, -0.3], [m.r * 0.32, H * 0.12], [m.r * 0.24, H * 0.5], [m.r * 0.26, H * 0.9], [m.r * 0.42, H]], 18), c.glow ? '#dff5ee' : '#fff3e2', at(m.x, gy, m.z)))
    out.push(dye(new THREE.SphereGeometry(1, 32, 14, 0, TAU, 0, Math.PI / 2), cap, at(m.x, m.under, m.z, 0, 0, 0, m.r, th, m.r)))
    // 갓 밑: 말려 들어간 테두리와 주름살
    out.push(dye(lathe([[m.r, 0.01], [m.r * 0.985, -0.12], [m.r * 0.9, -0.1], [m.r * 0.42, -0.02]], 32), c.glow ? '#c8f2e8' : '#ffe6cf', at(m.x, m.under, m.z)))
    for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; out.push(dye(rbox(0.04, 0.16, m.r * 0.5, 0.015, 1), c.glow ? '#a5ddd0' : '#f0cba8', at(m.x + Math.sin(a) * m.r * 0.66, m.under - 0.06, m.z + Math.cos(a) * m.r * 0.66, 0, a, 0))) }
    for (const [d, a, s] of [[0.5, 0.4, 0.15], [0.62, 2, 0.12], [0.3, 3.3, 0.17], [0.7, 4.4, 0.12], [0.15, 5.4, 0.12], [0.76, 3.1, 0.1]]) out.push(dye(ball(1, 10), '#ffffff', at(m.x + Math.sin(a + i) * d * m.r, m.under + Math.sqrt(1 - d * d) * th, m.z + Math.cos(a + i) * d * m.r, 0, 0, 0, s * m.r, 0.06 * m.r, s * m.r)))
  })
  return { plain: plain.length ? merge(plain) : null, glow: glow.length ? merge(glow) : null }
}

/** 움직이는 발판: 나뭇잎 배, 연잎, 나뭇가지 뗏목. 원점 = 딛는 면 */
export function raftGeo(k: 'leaf' | 'lily' | 'twig', r: number) {
  if (k === 'leaf') return merge([dye(leafGeo(r * 2.5, r * 1.02, 0.05, 0.2, 0.55), '#7cc64a', at(0, -0.06, -r * 1.25)), dye(tube([[0, -0.04, -r * 1.2], [0, 0, -r * 1.5], [0.1, 0.25, -r * 1.75]], 0.07, 7, 0.04), '#5aa53c')])
  if (k === 'lily') return merge([dye(padGeo(r, 12, 10), '#63b552', at(0, 0, 0)), ...Array.from({ length: 9 }, (_, i) => dye(rbox(0.05, 0.03, r * 0.82, 0.014, 1), '#a3dc7c', at(Math.sin((i / 9) * TAU) * r * 0.44, 0.02 + 0.016 * r, Math.cos((i / 9) * TAU) * r * 0.44, -0.04, (i / 9) * TAU, 0)))])
  const out: THREE.BufferGeometry[] = []
  for (let i = 0; i < 5; i++) { const z = (i - 2) * r * 0.36, l = r * (i % 2 ? 2 : 2.3); out.push(dye(tube([[-l / 2, -0.2, z - 0.1], [0, -0.17, z], [l / 2, -0.2, z + 0.12]], r * 0.18, 9, r * 0.14), i % 2 ? '#8a6238' : '#9a7046')) }
  for (const s of [-1, 1]) out.push(dye(tube([[s * r * 0.55, -0.02, -r * 0.85], [s * r * 0.6, 0, 0], [s * r * 0.5, -0.02, r * 0.85]], 0.08, 7), '#7fb24a'))
  return merge(out)
}

/** 세워 둔 어린이 자전거 (city.s03): 윗대와 안장, 두 바퀴의 자리는 fields.ts 의 판과 기둥에 맞춘다. 보조 바퀴, 꽃바구니, 손잡이 리본 */
export function bikeGeo() {
  const x = FX + 50, g = 1, out: THREE.BufferGeometry[] = [], R = 5.4, wy = g + R, frame = '#ff7f8e', cream = '#fff4e2', steel = '#c9d0d6'
  for (const z of [-8.5, 10]) {
    out.push(dye(new THREE.TorusGeometry(R - 0.6, 0.62, 14, 48), '#34353b', at(x, wy, z, 0, Math.PI / 2, 0)), dye(new THREE.TorusGeometry(R - 1.25, 0.24, 10, 44), cream, at(x, wy, z, 0, Math.PI / 2, 0)), dye(ball(0.9, 16), frame, at(x, wy, z, 0, 0, 0, 1, 1, 1)))
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; out.push(dye(tube([[x, wy + Math.sin(a) * 0.6, z + Math.cos(a) * 0.6], [x, wy + Math.sin(a) * (R - 1.3), z + Math.cos(a) * (R - 1.3)]], 0.11, 5), '#f2f4f6')) }
    // 둥근 흙받이
    out.push(dye(tube(Array.from({ length: 11 }, (_, i) => { const a = 0.3 + (i / 10) * 2.4; return [x, wy + Math.sin(a) * (R + 0.45), z + Math.cos(a) * (R + 0.45)] as [number, number, number] }), 0.34, 10), cream))
  }
  // 보조 바퀴
  for (const s of [-1, 1]) out.push(dye(tube([[x, wy, -8.5], [x + s * 3.4, g + 1.7, -9.4]], 0.22, 8), steel), dye(new THREE.TorusGeometry(1.25, 0.42, 10, 28), '#34353b', at(x + s * 3.6, g + 1.7, -9.4, 0, Math.PI / 2, 0)), dye(ball(0.55, 12), cream, at(x + s * 3.6, g + 1.7, -9.4)))
  out.push(dye(tube([[x, 12.8, -2.6], [x, 12.8, 10.4]], 0.75, 16), frame), dye(tube([[x, 12.2, 9.8], [x, 5.6, -0.8], [x, 5.2, -2.4]], 0.62, 14), frame), dye(tube([[x, 5.2, -2.4], [x, wy, -8.5]], 0.45, 12), frame), dye(tube([[x, 12, -2.5], [x, wy, -8.5]], 0.42, 12), frame))
  // 앞 포크와 손잡이, 리본
  out.push(dye(tube([[x, 13, 10], [x, 17.6, 9]], 0.5, 12), frame), dye(tube([[x - 3.6, 18.6, 7.6], [x - 1.4, 18, 9], [x + 1.4, 18, 9], [x + 3.6, 18.6, 7.6]], 0.36, 12), steel), ...[-1, 1].flatMap((s) => [dye(tube([[x + s * 3.4, 18.55, 7.7], [x + s * 4.7, 18.95, 6.9]], 0.62, 14), cream), ...[0, 1, 2].map((k) => dye(tube([[x + s * 4.8, 18.9, 6.8], [x + s * (5.6 + k * 0.4), 17.4 - k * 0.6, 6.4 - k * 0.5], [x + s * (6 + k * 0.5), 15.6 - k * 0.9, 6.6 - k * 0.6]], 0.13, 6, 0.06), ['#ff9ec0', '#ffd257', '#8fd3ff'][k]))]))
  // 꽃바구니와 종
  out.push(dye(rbox(7, 4.6, 5.4, 1.2, 3), '#d9a463', at(x, 16.4, 12.4)), dye(rbox(7.4, 0.7, 5.8, 0.3, 2), '#b8844a', at(x, 18.7, 12.4)), ...[[-1.8, 0.2, '#ff8fb1'], [0.4, -0.8, '#ffe066'], [1.9, 0.9, '#ffffff'], [-0.2, 1.4, '#b197fc']].map(([a, b, c]) => dye(ball(1, 14), c as string, at(x + (a as number), 19.4, 12.4 + (b as number), 0, 0, 0, 1, 0.75, 1))), dye(ball(0.75, 14), '#ffd257', at(x - 2.2, 18.9, 8.6)))
  // 페달, 받침 다리
  out.push(dye(new THREE.TorusGeometry(1.5, 0.28, 10, 26), steel, at(x + 0.7, 5.2, -2.4, 0, Math.PI / 2, 0)), dye(tube([[x + 0.8, 5.2, -2.4], [x + 1.1, 2.6, -1.2]], 0.24, 8), steel), dye(rbox(1.6, 0.5, 1.2, 0.22), cream, at(x + 1.9, 2.5, -1.1)), dye(tube([[x, 12.6, -2.6], [x, 14.4, -3.4]], 0.4, 10), steel))
  return merge(out)
}

const FACE = '#f1c9a5'
/** 자전거 타는 사람 (지나가는 큰 자전거): 머리가 큰 귀여운 사람과 바구니 달린 자전거. 다리는 따로 돈다. 원점 = 앞바퀴가 땅에 닿은 곳, 앞은 +z */
export function riderGeo(shirt: string, frame = '#5ab0e8') {
  const R = 13, B = 40, out: THREE.BufferGeometry[] = [], steel = '#d5dbe0', cream = '#fff4e2'
  out.push(dye(tube([[0, R, -B], [0, 14, -24], [0, 33, -8], [0, 36, -9]], 1.4, 14), frame), dye(tube([[0, 14, -24], [0, 36, -29]], 1.4, 14), frame), dye(tube([[0, 34, -28.4], [0, 34, -8.4]], 1.25, 14), frame), dye(tube([[0, R, -B], [0, 33, -28]], 0.95, 10), frame), dye(tube([[0, 36, -9], [0, 33, -7.6], [0, R, 0]], 1.15, 12), steel))
  out.push(dye(tube([[-8, 43, -11], [-3, 43, -8], [3, 43, -8], [8, 43, -11]], 0.9, 10), steel), ...[-1, 1].map((s) => dye(tube([[s * 7.4, 43.1, -10.6], [s * 9.8, 43.6, -12.4]], 1.4, 12), cream)), dye(tube([[0, 36, -9], [0, 43, -8]], 0.9, 10), steel), dye(ball(1, 16), '#7a5134', at(0, 39.4, -30, 0, 0, 0, 3, 1.5, 4.8)))
  // 앞 바구니와 꽃
  out.push(dye(rbox(12, 8, 10, 2.4, 3), '#d9a463', at(0, 40.5, -1)), dye(rbox(12.6, 1.2, 10.6, 0.5, 2), '#b8844a', at(0, 44.6, -1)), ...[[-3, 0, '#ff8fb1'], [0.5, -2, '#ffe066'], [3, 1.5, '#ffffff'], [-0.5, 2.5, '#b197fc']].map(([a, b, c]) => dye(ball(1.9, 14), c as string, at(a as number, 45.6, -1 + (b as number), 0, 0, 0, 1, 0.75, 1))))
  // 흙받이
  for (const z of [0, -B]) out.push(dye(tube(Array.from({ length: 11 }, (_, i) => { const a = 0.4 + (i / 10) * 2.3; return [0, R + Math.sin(a) * (R + 1.3), z + Math.cos(a) * (R + 1.3)] as [number, number, number] }), 0.9, 10), cream))
  // 사람: 둥근 몸, 큰 머리, 헬멧, 웃는 얼굴
  out.push(dye(tube([[0, 41, -29], [0, 52, -25], [0, 60, -21]], 6.6, 18, 7.4), shirt), dye(ball(5.4, 18), '#3b4a6b', at(0, 41, -29, 0, 0, 0, 1.25, 1, 1.1)), dye(tube([[0, 61, -20], [0, 66, -18]], 2.4, 10), FACE), dye(ball(8.4, 26), FACE, at(0, 72.5, -15.5)))
  out.push(dye(new THREE.SphereGeometry(9.1, 28, 14, 0, TAU, 0, Math.PI * 0.55), shirt, at(0, 73.2, -16.4, -0.25, 0, 0)), dye(tube(Array.from({ length: 9 }, (_, i) => { const a = -1.2 + (i / 8) * 2.4; return [Math.sin(a) * 9.15, 73.4 + 1.4, -16.4 + Math.cos(a) * 9.15 - 0.6] as [number, number, number] }), 0.7, 8), '#ffffff'))
  for (const s of [-1, 1]) out.push(dye(ball(1.25, 14), '#24252a', at(s * 3, 72.5, -7.6)), dye(ball(0.45, 8), '#ffffff', at(s * 3 + 0.4, 73.1, -6.6)), dye(ball(1.4, 12), '#ff9aa8', at(s * 5.2, 70.3, -8.8, 0, 0, 0, 1, 0.6, 0.4)))
  out.push(dye(new THREE.TorusGeometry(1.5, 0.35, 8, 18, Math.PI), '#7a3b2e', at(0, 70.2, -7.3, 0, 0, Math.PI)))
  for (const s of [-1, 1]) out.push(dye(tube([[s * 7, 58, -21], [s * 9.4, 50, -15], [s * 7.6, 44, -11]], 2.3, 12, 1.7), shirt), dye(ball(3.4, 14), shirt, at(s * 7, 58, -21)), dye(ball(2.3, 12), FACE, at(s * 7.6, 44, -11)))
  return merge(out)
}
export const wheelGeo = (r: number, w: number, hub: string) => merge([dye(lathe([[r * 0.6, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.28], [r, w * 0.28], [r * 0.93, w / 2], [r * 0.6, w / 2]], 40), '#2c2d33', at(0, 0, 0, 0, 0, Math.PI / 2)), dye(lathe([[0, -w * 0.42], [r * 0.5, -w * 0.42], [r * 0.62, -w * 0.52], [r * 0.62, w * 0.52], [r * 0.5, w * 0.42], [0, w * 0.42]], 32), hub, at(0, 0, 0, 0, 0, Math.PI / 2)), ...[-1, 1].map((s) => dye(ball(r * 0.2, 14), '#ffd257', at(s * w * 0.46, 0, 0, 0, 0, 0, 0.45, 1, 1))), ...[0, 1, 2, 3, 4].flatMap((i) => [-1, 1].map((s) => dye(ball(r * 0.07, 8), '#aab2ba', at(s * w * 0.48, Math.sin(i * 1.257) * r * 0.36, Math.cos(i * 1.257) * r * 0.36))))])
export const spokeGeo = (r: number) => merge([dye(new THREE.TorusGeometry(r - 1.1, 1.15, 12, 52), '#2c2d33', at(0, 0, 0, 0, Math.PI / 2, 0)), dye(new THREE.TorusGeometry(r - 2.4, 0.5, 10, 48), '#fff4e2', at(0, 0, 0, 0, Math.PI / 2, 0)), dye(ball(1.6, 16), '#ffd257', at(0, 0, 0, 0, 0, 0, 1.2, 1, 1)), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return dye(tube([[0, Math.sin(a) * 1.2, Math.cos(a) * 1.2], [0, Math.sin(a) * (r - 2.6), Math.cos(a) * (r - 2.6)]], 0.22, 6), '#f2f4f6') })])
/** 작은 차: 동글동글한 차체, 눈처럼 큰 전조등, 웃는 그릴, 볼. 원점 = 앞바퀴 축 아래의 땅, 앞은 +z. 바퀴는 따로 돈다 */
export function carGeo(color: string) {
  const w = 25, out: THREE.BufferGeometry[] = []
  out.push(dye(rbox(w, 20, 90, 9, 6), color, at(0, 21, -26)), dye(rbox(w - 2.6, 22, 56, 10, 6), color, at(0, 37, -32)), dye(rbox(w - 2, 10.5, 51, 4.6, 4), '#9cc8e2', at(0, 39.5, -32)), dye(rbox(w - 8, 1.6, 34, 0.8, 2), '#ffffff', at(0, 48.2, -33)), dye(rbox(w + 1.4, 5, 5, 2.4, 3), '#e9edf0', at(0, 12.5, 17.5)), dye(rbox(w + 1.4, 5, 5, 2.4, 3), '#e9edf0', at(0, 12.5, -69.5)), dye(rbox(w - 1, 4, 84, 1.8, 3), '#3a3e46', at(0, 10.5, -26)))
  // 창틀
  for (const z of [-8, -32, -56]) out.push(dye(rbox(w - 1.4, 11.2, 2.2, 1, 2), color, at(0, 39.5, z)))
  for (const s of [-1, 1]) {
    // 눈: 흰자, 큰 눈동자, 반짝임
    out.push(dye(ball(1, 22), '#ffffff', at(s * 7.4, 25, 18.6, 0, 0, 0, 4.4, 4.4, 1.8)), dye(ball(1, 18), '#2b3a55', at(s * 7.2, 24.6, 20.1, 0, 0, 0, 2.5, 2.7, 0.9)), dye(ball(0.8, 10), '#ffffff', at(s * 7.2 + 0.9, 25.8, 20.8)))
    out.push(dye(ball(1, 14), '#ff9aa8', at(s * 11.4, 18.5, 17, 0, 0, 0, 2.4, 1.6, 0.8)), dye(ball(1, 12), '#ff5a4a', at(s * 9, 21, -70.6, 0, 0, 0, 2.2, 2.4, 1)), dye(ball(1, 12), color, at(s * 13.4, 31, -8, 0, 0, 0, 1.4, 2.6, 2.2)))
  }
  out.push(dye(new THREE.TorusGeometry(4, 0.7, 8, 24, Math.PI), '#3a3e46', at(0, 18.6, 19.6, 0, 0, Math.PI)))
  return merge(out)
}
