// 남극의 지형. 스테이지마다 맵이 따로 있다: 해안선·언덕·유빙이 모두 다르다. 물리와 화면이 같은 함수를 쓴다.

export const WATER = 0
export const BOUND = 128

/** 얼음 동굴과 안식처가 서는 자리 (그 맵에 있을 때만 보인다) */
export const CAVE = { x: 70, z: -76 }
export const HAVEN = { x: 25, z: 106 }

/** 맵 하나의 생김새 */
export interface MapDef {
  /** 남쪽 해안선 z = a + b·sin(x / c). 이보다 북쪽이 바다다 */
  south: [number, number, number]
  /** 북쪽 해안선 z = a + b·sin(x / c + 1). 140 이면 끝까지 바다 */
  north: [number, number, number]
  /** 언덕 [x, z, 높이, 퍼짐]: 걸어서 오르고 배를 깔고 내려온다 */
  hills: [number, number, number, number][]
  /** 유빙 [x, z, 반지름] — 표범물범이 올라오지 못하는 쉼터 */
  floes: [number, number, number][]
  cave?: boolean
  haven?: boolean
  /** 썰매 길: x0(꼭대기)에서 x1(끝)까지 동쪽으로 내려가는 U자 골짜기. 가운데 선은 z 를 중심으로 amp 만큼 굽이친다 */
  run?: Run
}
export interface Run { x0: number; x1: number; z: number; amp: number; top: number; half: number }
/** 썰매 길의 가운데 선 (z 좌표) */
export const runZ = (r: Run, x: number) => r.z + r.amp * Math.sin(((x - r.x0) / (r.x1 - r.x0)) * Math.PI * 2)

let M: MapDef = { south: [-22, 9, 28], north: [72, 6, 22], hills: [], floes: [] }
/** 지금 맵의 유빙 */
export let FLOES: MapDef['floes'] = []
export const map = () => M
/** 맵을 바꾼다 (스테이지를 시작할 때) */
export function setMap(m: MapDef) { M = m; FLOES = m.floes }

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const bump = (x: number, z: number, cx: number, cz: number, s: number) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s))

/** 남쪽·북쪽 해안선 (z 좌표) */
export const southShore = (x: number) => M.south[0] + M.south[1] * Math.sin(x / M.south[2])
export const northShore = (x: number) => M.north[0] + M.north[1] * Math.sin(x / M.north[2] + 1)

export function height(x: number, z: number) {
  // 눈 덮인 완만한 빙원
  let land = 2.2 + 0.7 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 0.4 * Math.sin(x * 0.15 + z * 0.12)
  for (const [hx, hz, hh, hs] of M.hills) land += hh * bump(x, z, hx, hz, hs)
  if (M.run) {
    const r = M.run, d = Math.abs(z - runZ(r, x))
    // 꼭대기에서 끝까지 한결같이 낮아진다. 길 밖으로는 완만하게 꺼지고, 길 양옆에는 둑이 솟아 밖으로 새지 않는다.
    const h = r.top * (1 - Math.min(1, Math.max(0, (x - r.x0) / (r.x1 - r.x0)))) * smooth(r.x0 - 30, r.x0 - 12, x)
    const wide = 1 - smooth(r.half + 14, r.half + 40, d)
    land += h * wide + 4.5 * smooth(r.half * 0.5, r.half + 4, d) * wide * smooth(0, 8, h)
  }
  land += 30 * smooth(120, 140, Math.hypot(x, z)) // 세상을 둘러싼 빙벽

  // 바다: 두 해안선 사이
  const s = smooth(-10, 10, z - southShore(x)) * (1 - smooth(-10, 10, z - northShore(x)))
  const sea = -9 - 2 * Math.sin(x * 0.05) * Math.cos(z * 0.07)
  let h = land * (1 - s) + sea * s

  for (const [fx, fz, r] of M.floes) {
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
  if (n < 120 && Math.abs(z - n) < bd) { best = [x, n]; bd = Math.abs(z - n) }
  for (const [fx, fz] of M.floes) {
    const d = Math.hypot(x - fx, z - fz)
    if (d < bd) { best = [fx, fz]; bd = d }
  }
  return best
}
