// 사마귀 게임의 모양 도구: 매끈한 덩어리, 잎, 풀잎, 꽃잎
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { surfaceNets } from '../../shared/blob'

type Paint = (x: number, y: number, z: number, c: THREE.Color) => void

/** 거리 함수로 빚은 매끈한 덩어리. paint 로 꼭짓점마다 색을 칠한다 */
export function blobGeo(sdf: (x: number, y: number, z: number) => number, min: number[], max: number[], cell: number, paint?: Paint) {
  const { pos, index } = surfaceNets(sdf, min, max, cell)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setIndex(index)
  if (paint) {
    const col = new Float32Array(pos.length), c = new THREE.Color()
    for (let i = 0; i < pos.length; i += 3) { c.set(1, 1, 1); paint(pos[i], pos[i + 1], pos[i + 2], c); col.set([c.r, c.g, c.b], i) }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  }
  g.computeVertexNormals()
  return g
}

/** 격자 면을 만든다: f(u, v) 가 자리와 색을 정한다 (u 는 길이 0~1, v 는 폭 -1~1) */
function sheet(nu: number, nv: number, f: (u: number, v: number, p: THREE.Vector3, c: THREE.Color) => void) {
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const p = new THREE.Vector3(), c = new THREE.Color()
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    c.set(1, 1, 1)
    f(i / nu, (j / nv) * 2 - 1, p, c)
    pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b)
  }
  const w = nv + 1
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = i * w + j, b = a + 1, d = a + w, e = d + 1
    idx.push(a, d, b, b, d, e)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/**
 * 잎: 밑동(원점)에서 +z 로 뻗는다. 끝이 뾰족하고, 가운데 잎맥을 따라 살짝 접힌다.
 * bend = 끝이 처지는(음수) 또는 들리는(양수) 정도, fold = 양 가장자리가 들리는 정도
 */
export function leafGeo(len: number, wid: number, bend = -0.15, fold = 0.12, round = 0.75) {
  return sheet(8, 4, (u, v, p, c) => {
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)), round) * wid
    p.set(v * w, bend * u * u * len + fold * Math.abs(v) * w, u * len)
    // 잎맥은 밝고, 가장자리와 밑동은 짙다
    const k = 0.78 + 0.22 * (1 - Math.abs(v)) + 0.1 * u
    c.setRGB(k, k, k * 0.96)
  })
}

/** 둥근 잎 (발판으로 쓰는 넓은 잎): 가운데가 원점, 수평으로 누워 있고 가장자리가 살짝 들린다 */
export function padGeo(r: number, nu = 10, nv = 6) {
  const g = sheet(nu, nv, (u, v, p, c) => {
    const z = (u - 0.5) * 2, w = Math.sqrt(Math.max(0, 1 - z * z * 0.92)) * (1 - 0.18 * Math.max(0, z))
    const rim = Math.hypot(v * w, z)
    p.set(v * w * r, 0.1 * r * rim * rim - 0.03 * r, z * r * 1.05)
    const k = 0.8 + 0.2 * (1 - Math.abs(v)) - 0.06 * rim
    c.setRGB(k, k, k * 0.95)
  })
  return g
}

/** 풀잎: 높이 1 로 자라며 앞으로 휜다. 밑동은 짙고 끝은 밝다 (색은 인스턴스 색에 곱해진다) */
export function bladeGeo(bend = 0.35, wid = 0.085, seg = 5) {
  return sheet(seg, 1, (u, v, p, c) => {
    p.set(v * wid * Math.pow(1 - u * u, 0.85), u * (1 - 0.12 * bend), bend * u * u)
    const k = 0.5 + 0.62 * u
    c.setRGB(k, k, k)
  })
}

/** 꽃잎: 밑동(원점)에서 +z 로 뻗고 끝이 둥글며 위로 살짝 오목하다. 안쪽이 짙다 */
export function petalGeo(len: number, wid: number, lift = 0.18, nu = 6, nv = 4) {
  return sheet(nu, nv, (u, v, p, c) => {
    const w = Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.08)), 0.6) * wid
    p.set(v * w, lift * len * u * u - 0.25 * w * (1 - v * v) * u, u * len)
    const k = 0.72 + 0.34 * u
    c.setRGB(k, k, k)
  })
}

/** 선을 따라가는 가는 관 (더듬이, 넝쿨) */
export function tubeGeo(points: number[][], r: number, seg = 12) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 5)
}

/** 씨앗이 박힌 숫자 난수 (배치가 매번 같게) */
export function rng(seed: number) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
}

const eul = new THREE.Euler(), quat = new THREE.Quaternion()
/** 자리, 회전(먼저 기울이고 나서 돌린다), 크기로 행렬을 만든다 */
export function at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz))
}
/** 모양에 색을 입혀(이미 있는 명암에 곱한다) 합칠 수 있는 꼴로 만든다 */
export function dye(src: THREE.BufferGeometry, color: THREE.ColorRepresentation, m?: THREE.Matrix4) {
  const g = src.index ? src.toNonIndexed() : src.clone()
  g.deleteAttribute('uv')
  if (!g.attributes.normal) g.computeVertexNormals()
  if (m) g.applyMatrix4(m)
  const n = g.attributes.position.count, c = new THREE.Color(color), old = g.attributes.color, col = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) col.set(old ? [c.r * old.getX(i), c.g * old.getY(i), c.b * old.getZ(i)] : [c.r, c.g, c.b], i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return g
}
const UPV = new THREE.Vector3(0, 1, 0)
type P3 = [number, number, number]
/** 두 점을 잇는 가는 막대 (다리, 더듬이) */
export function rod(a: P3, b: P3, r: number, color: THREE.ColorRepresentation, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length()
  const m = new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UPV, d.normalize()), new THREE.Vector3(1, 1, 1))
  return dye(new THREE.CylinderGeometry(r2, r, len, 5), color, m)
}
/**
 * 곤충의 다리: 몸 옆(x, y)에서 나와 무릎이 위·바깥으로 솟았다가 발이 땅(ground)에 닿는다. zs 는 다리 쌍이 붙는 앞뒤 자리.
 * 앞다리는 앞으로, 뒷다리는 뒤로 벌어진다.
 */
export function insectLegs(o: { zs: number[]; x: number; y: number; reach: number; knee: number; ground: number; r: number; color: THREE.ColorRepresentation }) {
  const mid = (o.zs[0] + o.zs[o.zs.length - 1]) / 2, out: THREE.BufferGeometry[] = []
  for (const s of [1, -1]) for (const z of o.zs) {
    const fan = (z - mid) * 1.1
    const hip: P3 = [o.x * s, o.y, z], knee: P3 = [(o.x + o.reach * 0.55) * s, o.y + o.knee, z + fan * 0.5], foot: P3 = [(o.x + o.reach) * s, o.ground, z + fan]
    out.push(rod(hip, knee, o.r, o.color), rod(knee, foot, o.r, o.color, o.r * 0.6))
  }
  return out
}
/** 색 입힌 모양들을 하나로 합친다 (한 번에 그리려고) */
export const merge = (gs: THREE.BufferGeometry[]) => mergeGeometries(gs)!
