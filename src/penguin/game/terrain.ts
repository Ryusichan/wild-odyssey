// 남극의 지형. 남쪽 빙원 → 바다(유빙) → 북쪽 안식처. 물리와 화면이 같은 함수를 쓴다.

export const WATER = 0
export const BOUND = 128

/** 혼자 깨어나는 언덕, 얼음 동굴, 안식처 */
export const HILL = { x: -70, z: -85 }
export const CAVE = { x: 70, z: -76 }
export const HAVEN = { x: 25, z: 106 }

/** 언덕 [x, z, 높이, 퍼짐] — 서쪽 능선, 남쪽 둔덕, 동굴 가는 길의 고개, 북쪽 해안의 두 봉우리 */
export const SLOPES: [number, number, number, number][] = [
  [-98, -44, 11, 15], [-4, -72, 8, 12], [40, -66, 9, 13], [62, 90, 12, 14], [-24, 96, 10, 13],
]

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const bump = (x: number, z: number, cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s))

/** 남쪽·북쪽 해안선 (z 좌표) */
export const southShore = (x: number) => -22 + 9 * Math.sin(x / 28)
export const northShore = (x: number) => 72 + 6 * Math.sin(x / 22 + 1)

/** 바다 위의 유빙 [x, z, 반지름] — 표범물범이 올라오지 못하는 쉼터 */
export const FLOES: [number, number, number][] = [
  [15, -2, 9], [-12, 14, 7], [10, 30, 11], [34, 18, 6], [-8, 48, 7], [18, 58, 8], [-40, 25, 8], [55, 40, 9], [-30, 55, 6],
]

export function height(x: number, z: number) {
  // 눈 덮인 완만한 빙원
  let land = 2.2 + 0.7 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 0.4 * Math.sin(x * 0.15 + z * 0.12)
  land += 16 * bump(x, z, HILL.x, HILL.z, 20) // 미끄럼 타기 좋은 큰 언덕
  land += 5 * bump(x, z, CAVE.x + 4, CAVE.z - 14, 9) // 동굴 뒤 얼음 언덕
  // 미끄럼 타기 좋은 언덕들: 걸어서 오르고, 배를 깔고 단숨에 내려온다
  for (const [hx, hz, hh, hs] of SLOPES) land += hh * bump(x, z, hx, hz, hs)
  land += 30 * smooth(120, 140, Math.hypot(x, z)) // 세상을 둘러싼 빙벽

  // 바다: 두 해안선 사이
  const s = smooth(-10, 10, z - southShore(x)) * (1 - smooth(-10, 10, z - northShore(x)))
  const sea = -9 - 2 * Math.sin(x * 0.05) * Math.cos(z * 0.07)
  let h = land * (1 - s) + sea * s

  for (const [fx, fz, r] of FLOES) {
    const d = Math.hypot(x - fx, z - fz)
    if (d > r) continue
    const t = 1 - smooth(r - 2.5, r, d)
    h = h * (1 - t) + 0.7 * t
  }
  return h
}

export function gradient(x: number, z: number): [number, number] {
  const e = 0.3
  return [(height(x + e, z) - height(x - e, z)) / (2 * e), (height(x, z + e) - height(x, z - e)) / (2 * e)]
}

/** 가장 가까운 얼음 위 지점 (유빙 또는 해안) */
export function nearestIce(x: number, z: number): [number, number] {
  let best: [number, number] = [x, southShore(x) - 10]
  let bd = Math.abs(z - best[1])
  const n = northShore(x) + 10
  if (Math.abs(z - n) < bd) { best = [x, n]; bd = Math.abs(z - n) }
  for (const [fx, fz] of FLOES) {
    const d = Math.hypot(x - fx, z - fz)
    if (d < bd) { best = [fx, fz]; bd = d }
  }
  return best
}
