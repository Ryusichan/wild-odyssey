// 계곡 안의 장소·먹이·동물 배치
import { DEN, HILL, PEAK, gradient, height, riverX } from './terrain'

export type P2 = [number, number]

export interface Zone { x: number; z: number; r: number }
export const ZONES: Record<string, Zone> = {
  den: { x: DEN.x, z: DEN.z, r: 3.6 },
  outside: { x: DEN.x + 12, z: DEN.z + 1, r: 5 },
  thicket: { x: -78, z: 30, r: 3.4 },
  summit: { x: PEAK.x, z: PEAK.z, r: 8 },
}

/** 동굴 안 (게임 시작), 동굴 앞 (다시 깨어나는 곳) */
export const SPAWN: P2 = [DEN.x - 0.5, DEN.z]
export const DEN_FRONT: P2 = [DEN.x + 9, DEN.z + 1]

/** 엄마 곰이 앞장서는 길 */
export const PATH_MEADOW: P2[] = [[-58, -36], [-46, -26], [-34, -12], [-20, 2]]
export const PATH_RIVER: P2[] = [[-8, -22], [-3, -48], [-4, -66], [riverX(-80) - 18, -80]]
/** 나비가 날아가는 길 (꽃 언덕 꼭대기까지) */
export const BUTTERFLY_PATH: P2[] = [[-18, 8], [-20, 18], [-24, 30], [-28, 42], [HILL.x, HILL.z]]

/** 연어가 뛰어오르는 구간 (여울 옆 깊은 물) */
export const SALMON_RUN = { z0: -90, z1: -72, off: -3 }

export const BUSHES: P2[] = [
  [-24, 8], [-12, 14], [-30, 22], [-16, 34], [-36, 40], [-22, 56], [-40, 54], [-8, -8],
  [-52, -6], [-60, 14], [-44, 28], [-6, 52], [62, 6], [84, 40], [70, -20], [96, 10],
]
export const HIVES: P2[] = [[-46, 62], [72, 44]]
export const RABBITS: P2[] = [[-40, -20], [-28, 4], [-10, 24], [-50, 10], [-20, -30]]
/** 여우와 쥐: 새끼 곰은 본체만체하지만, 다 자란 곰이 오면 멀리서부터 달아난다 */
export const FOXES: P2[] = [[-30, 12], [-2, 30], [50, -34]]
export const RATS: P2[] = [[-52, -30], [-46, -38], [-36, -14], [-22, -2], [-12, 20], [-44, 4]]
export const DEER: P2[] = [[-4, 40], [6, 30], [60, -36], [70, -44], [54, -28]]
export const WOLF_HOME: P2 = [78, 24]
export const WOLVES: P2[] = [[76, 22], [81, 27], [74, 28]]

// ── 오솔길: 엄마 곰과 나비가 지나는 길. 나무가 비켜 서고 흙이 드러난다. ──
export const TRAILS: P2[][] = [[DEN_FRONT, ...PATH_MEADOW], [PATH_MEADOW[PATH_MEADOW.length - 1], ...PATH_RIVER], [PATH_MEADOW[PATH_MEADOW.length - 1], ...BUTTERFLY_PATH]]
/** 가장 가까운 오솔길까지의 거리 */
export function trailDist(x: number, z: number) {
  let best = 1e9
  for (const t of TRAILS) {
    for (let i = 0; i < t.length - 1; i++) {
      const [ax, az] = t[i], [bx, bz] = t[i + 1]
      const dx = bx - ax, dz = bz - az
      const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
      best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k))
    }
  }
  return best
}

// ── 나무: 정해진 난수로 숲을 채운다 (매번 같은 숲) ──
export interface TreeDef { x: number; z: number; s: number; pine: boolean; tint: number }
const CLEARINGS: [number, number, number][] = [
  [DEN.x + 6, DEN.z, 9], [-20, 2, 11], [HILL.x, HILL.z, 9], [riverX(-80) - 8, -80, 10],
  [ZONES.thicket.x, ZONES.thicket.z, 5], [WOLF_HOME[0], WOLF_HOME[1], 10], [PEAK.x, PEAK.z, 14],
  ...HIVES.map(([x, z]): [number, number, number] => [x, z, 4]),
  ...BUSHES.map(([x, z]): [number, number, number] => [x, z, 2.5]),
]
export const TREES: TreeDef[] = []
{
  let seed = 4321
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 6000 && TREES.length < 900; i++) {
    const x = (rnd() - 0.5) * 256, z = (rnd() - 0.5) * 256
    const s = 0.8 + rnd() * 0.9, tint = rnd(), pine = rnd() < 0.75
    const h = height(x, z)
    const [gx, gz] = gradient(x, z)
    if (h < 1.4 || h > 34 || Math.hypot(gx, gz) > 0.95) continue
    if (Math.abs(x - riverX(z)) < 19 && z > -104) continue
    if (CLEARINGS.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r)) continue
    if (trailDist(x, z) < 3.2) continue
    if (TREES.some((t) => Math.hypot(x - t.x, z - t.z) < 3.4)) continue
    TREES.push({ x, z, s, pine, tint })
  }
}

// ── 언덕의 꽃 ──
export const FLOWERS: [number, number, number][] = []
{
  let seed = 99
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 160; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 20
    FLOWERS.push([HILL.x + Math.cos(a) * r, HILL.z + Math.sin(a) * r, Math.floor(rnd() * 4)])
  }
}
