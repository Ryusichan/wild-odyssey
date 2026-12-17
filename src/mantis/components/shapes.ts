import * as THREE from 'three'
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// 둥글게 마감된 모양들. 재질이 같은 것끼리 하나로 합쳐 그린다 (그리기 횟수를 줄인다)
export type Pt = [number, number, number]
type Geo = THREE.BufferGeometry

/** 꺾인 선의 모서리를 반지름 r 만큼 둥글린 점들 */
export function fillet(pts: Pt[], r: number | number[], n = 7): Pt[] {
  const out: Pt[] = [pts[0]], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3()
  for (let i = 1; i < pts.length - 1; i++) {
    b.set(...pts[i]); a.set(...pts[i - 1]).sub(b); c.set(...pts[i + 1]).sub(b)
    const d = Math.min(typeof r === 'number' ? r : r[i - 1], a.length() * 0.49, c.length() * 0.49)
    a.setLength(d); c.setLength(d)
    for (let k = 0; k <= n; k++) { const u = k / n; p.copy(b).addScaledVector(a, (1 - u) ** 2).addScaledVector(c, u * u); out.push([p.x, p.y, p.z]) }
  }
  out.push(pts[pts.length - 1])
  return out
}

/** 점들을 잇는 둥근 관. 양 끝은 반구로 막는다. r1 을 주면 끝으로 갈수록 그 굵기가 된다 */
export function tube(pts: Pt[], r: number, seg = 12, r1 = r): Geo {
  const P = pts.map((p) => new THREE.Vector3(...p)), n = P.length
  const tan = P.map((_, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize())
  const u = new THREE.Vector3(Math.abs(tan[0].y) > 0.9 ? 1 : 0, Math.abs(tan[0].y) > 0.9 ? 0 : 1, 0), v = new THREE.Vector3(), d = new THREE.Vector3()
  const pos: number[] = [], nor: number[] = [], idx: number[] = []
  let rows = 0
  const ring = (c: THREE.Vector3, t: THREE.Vector3, rad: number, lift: number) => {
    // lift: 끝의 반구에서 법선이 길이 방향으로 기우는 정도 (-1 ~ 1)
    u.addScaledVector(t, -u.dot(t)).normalize(); v.crossVectors(t, u)
    const k = Math.sqrt(1 - lift * lift)
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2
      d.copy(u).multiplyScalar(Math.cos(a) * k).addScaledVector(v, Math.sin(a) * k).addScaledVector(t, lift)
      nor.push(d.x, d.y, d.z); pos.push(c.x + d.x * rad, c.y + d.y * rad, c.z + d.z * rad)
    }
    rows++
  }
  for (const l of [-1, -0.85, -0.45]) ring(P[0], tan[0], r, l)
  P.forEach((p, i) => ring(p, tan[i], r + ((r1 - r) * i) / (n - 1), 0))
  for (const l of [0.45, 0.85, 1]) ring(P[n - 1], tan[n - 1], r1, l)
  const w = seg + 1
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < seg; j++) { const a = i * w + j, b = a + w; idx.push(a, a + 1, b, a + 1, b + 1, b) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
  return g
}

/** x-y 평면의 길을 따라 ㄷ 자 홈을 끌고 간다. 안쪽(inn)과 바깥쪽(out)은 [옆, 위] 점들이고 수가 같다 */
export function trough(path: [number, number][], inn: [number, number][], out: [number, number][]): Geo {
  const n = path.length, loop = [...inn, ...[...out].reverse()], m = loop.length, pos: number[] = [], idx: number[] = []
  path.forEach(([x, y], i) => {
    const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l
    for (const [s, h] of loop) pos.push(x + nx * h, y + ny * h, s)
  })
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; idx.push(a, b, c, b, d, c) }
  for (const [o, f] of [[0, 1], [(n - 1) * m, 0]]) for (let j = 0; j < inn.length - 1; j++) { const a = o + j, b = o + j + 1, c = o + m - 1 - j, d = c - 1; if (f) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  return toCreasedNormals(g, 0.7)
}

export const rbox = (w: number, h: number, d: number, r: number, seg = 2): Geo => new RoundedBoxGeometry(w, h, d, seg, r)
/** 돌려 깎은 모양: [반지름, 높이] 점들 */
export const lathe = (pts: [number, number][], seg = 28, crease = 0.6): Geo => toCreasedNormals(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), crease)
export const at = (g: Geo, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): Geo => { g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); return g }

/** 같은 재질의 모양을 하나로 */
export function merge(gs: Geo[]): Geo {
  const flat = gs.map((g) => { const f = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(f.attributes)) if (k !== 'position' && k !== 'normal') f.deleteAttribute(k); return f })
  const out = mergeGeometries(flat)!
  for (const g of gs) g.dispose()
  return out
}
