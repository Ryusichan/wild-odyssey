// 거리 함수(SDF)로 정의한 덩어리를 한 장의 매끈한 메시로 바꾼다 (surface nets).
// 여러 부위를 smin 으로 녹여 붙이면 이음매 없는 몸이 된다.

/** 부드러운 합치기: k 가 클수록 두 덩어리가 넓게 녹아 붙는다 */
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
/** 타원체까지의 거리 (근사) */
export const ellipsoid = (x: number, y: number, z: number, c: number[], r: number[]) => {
  const k = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2])
  return (k - 1) * Math.min(r[0], r[1], r[2])
}
/** 두 점을 잇는 캡슐까지의 거리 */
export const capsule = (x: number, y: number, z: number, a: number[], b: number[], r: number) => {
  const ax = x - a[0], ay = y - a[1], az = z - a[2]
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]
  const h = Math.min(1, Math.max(0, (ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz)))
  return Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - r
}

export function surfaceNets(sdf: (x: number, y: number, z: number) => number, min: number[], max: number[], cell: number) {
  const n = [0, 1, 2].map((a) => Math.ceil((max[a] - min[a]) / cell) + 1)
  const [nx, ny, nz] = n
  const val = new Float32Array(nx * ny * nz)
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    val[at(i, j, k)] = sdf(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell)

  // 칸마다: 표면이 지나가면 꼭짓점 하나 (모서리와 만나는 점들의 평균)
  const cx = nx - 1, cy = ny - 1
  const cellAt = (i: number, j: number, k: number) => i + cx * (j + cy * k)
  const vid = new Int32Array(cx * cy * (nz - 1)).fill(-1)
  const pos: number[] = []
  const C = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]]
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]
  const v = new Float32Array(8)
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0
    for (let c = 0; c < 8; c++) { v[c] = val[at(i + C[c][0], j + C[c][1], k + C[c][2])]; if (v[c] < 0) neg++ }
    if (neg === 0 || neg === 8) continue
    let sx = 0, sy = 0, sz = 0, m = 0
    for (const [a, b] of E) {
      if (v[a] < 0 === v[b] < 0) continue
      const t = v[a] / (v[a] - v[b])
      sx += C[a][0] + t * (C[b][0] - C[a][0]); sy += C[a][1] + t * (C[b][1] - C[a][1]); sz += C[a][2] + t * (C[b][2] - C[a][2]); m++
    }
    vid[cellAt(i, j, k)] = pos.length / 3
    pos.push(min[0] + (i + sx / m) * cell, min[1] + (j + sy / m) * cell, min[2] + (k + sz / m) * cell)
  }

  // 부호가 바뀌는 격자 모서리마다: 그 모서리를 둘러싼 네 칸의 꼭짓점으로 사각형 하나
  const index: number[] = []
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return
    if (flip) index.push(a, c, b, a, d, c)
    else index.push(a, b, c, a, c, d)
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v0 = val[at(i, j, k)]
    const vx = val[at(i + 1, j, k)], vy = val[at(i, j + 1, k)], vz = val[at(i, j, k + 1)]
    if (v0 < 0 !== vx < 0) quad(vid[cellAt(i, j - 1, k - 1)], vid[cellAt(i, j, k - 1)], vid[cellAt(i, j, k)], vid[cellAt(i, j - 1, k)], v0 >= 0)
    if (v0 < 0 !== vy < 0) quad(vid[cellAt(i - 1, j, k - 1)], vid[cellAt(i - 1, j, k)], vid[cellAt(i, j, k)], vid[cellAt(i, j, k - 1)], v0 >= 0)
    if (v0 < 0 !== vz < 0) quad(vid[cellAt(i - 1, j - 1, k)], vid[cellAt(i, j - 1, k)], vid[cellAt(i, j, k)], vid[cellAt(i - 1, j, k)], v0 >= 0)
  }
  return { pos: new Float32Array(pos), index }
}
