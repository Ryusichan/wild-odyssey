// 계곡 안의 장소·먹이·동물 배치
import { DEN, GROTTO, HILL, LAKE, PEAK, gradient, height, riverX } from './terrain'

export type P2 = [number, number]

export interface Zone { x: number; z: number; r: number }
export const ZONES: Record<string, Zone> = {
  den: { x: DEN.x, z: DEN.z, r: 3.6 },
  outside: { x: DEN.x + 12, z: DEN.z + 1, r: 5 },
  thicket: { x: -78, z: 30, r: 3.4 },
  summit: { x: PEAK.x, z: PEAK.z, r: 8 },
  /** 꽃 언덕 꼭대기 */
  hill: { x: HILL.x, z: HILL.z, r: 6 },
  /** 큰 산의 가파른 띠를 지난 곳: 새끼 곰은 그 아래에서 미끄러진다 */
  ledge: { x: PEAK.x - 8.2, z: PEAK.z + 15, r: 5 },
  /** 다른 곰이 지키는 동쪽 숲 */
  rivalland: { x: 102, z: 46, r: 20 },
  /** 폭포 뒤의 비밀 동굴 */
  grotto: { x: GROTTO.x, z: GROTTO.z - 0.5, r: 3.2 },
  /** 고요한 호수, 호숫가의 새 굴 */
  lake: { x: LAKE.x, z: LAKE.z, r: LAKE.r },
  newden: { x: LAKE.x - 13, z: LAKE.z - 18, r: 3.2 },
  /** 큰 산의 남쪽 어깨 너머에 있는 얼음 동굴 */
  icecave: { x: 108, z: -50, r: 3.4 },
}
/** 경쟁 곰이 서서 지키는 자리 */
export const RIVAL_HOME: P2 = [ZONES.rivalland.x, ZONES.rivalland.z]
/** 다 자란 뒤 다시 찾아가는 어린 시절의 장소 */
export const MEMORIES: { x: number; z: number; text: string }[] = [
  { x: -20, z: 2, text: '엄마를 따라 처음 걸었던 풀밭' },
  { x: HILL.x, z: HILL.z, text: '나비를 쫓아 올랐던 꽃 언덕' },
  { x: riverX(-80) - 12, z: -80, text: '첫 연어를 잡았던 여울' },
]
/** 엄마가 숨바꼭질하듯 먼저 가 있는 곳 */
export const MOM_HIDE: P2 = [-54, 18]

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
  [ZONES.newden.x, ZONES.newden.z, 7], [ZONES.icecave.x, ZONES.icecave.z, 6],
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

// ── 숲 바닥에 흩어진 것들의 자리 ──
export interface Spot { x: number; y: number; z: number; s: number; r: number; k: number }
/** 땅 위에 흩뿌릴 자리를 고른다 (물가·가파른 곳·오솔길·동굴은 피한다) */
export function spots(seed: number, count: number, opts: { nearTree?: boolean; trail?: number } = {}): Spot[] {
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const out: Spot[] = []
  for (let i = 0; i < count * 6 && out.length < count; i++) {
    let x = (rnd() - 0.5) * 250, z = (rnd() - 0.5) * 250
    const s = rnd(), r = rnd() * Math.PI * 2, k = rnd()
    if (opts.nearTree) {
      // 나무 밑동 가까이에
      const t = TREES[Math.floor(rnd() * TREES.length)]
      x = t.x + Math.cos(r) * (0.9 + s); z = t.z + Math.sin(r) * (0.9 + s)
    }
    const y = height(x, z)
    if (y < 1.1 || y > 36) continue
    const [gx, gz] = gradient(x, z)
    if (Math.hypot(gx, gz) > 1) continue
    if (Math.abs(x - riverX(z)) < 15) continue
    if (trailDist(x, z) < (opts.trail ?? 1.6)) continue
    if (Math.hypot(x - DEN.x, z - DEN.z) < 7) continue
    out.push({ x, y, z, s, r, k })
  }
  return out
}
export const ROCKS = spots(37, 130, { trail: 2.6 })
export const LOGS = spots(53, 46, { trail: 3.5 })
export const STUMPS = spots(89, 70, { trail: 2.4 }).filter((p) => !TREES.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 1.6))

// ── 부딪히는 것들: 옆에서는 막히고, 뛰어오르면 위에 올라설 수 있다 ──
/** 둥근 것은 반지름 r 의 원, 통나무는 (ax, az) 방향으로 half 만큼 뻗은 알약 모양. top 은 바닥에서 윗면까지의 높이 */
export interface Solid { x: number; y: number; z: number; r: number; top: number; ax: number; az: number; half: number; kind: 'rock' | 'log' | 'stump' }
export const SOLIDS: Solid[] = [
  // 작은 돌멩이는 그냥 넘어 다닌다
  ...ROCKS.map((p) => ({ p, s: 0.35 + p.s * 1.1 })).filter(({ s }) => s >= 0.6).map(({ p, s }) => ({ x: p.x, y: p.y, z: p.z, r: s * 0.85, top: s * 0.9, ax: 0, az: 0, half: 0, kind: 'rock' as const })),
  ...LOGS.map((p) => ({ x: p.x, y: p.y, z: p.z, r: 0.42, top: 0.68, ax: -Math.sin(p.r), az: Math.cos(p.r), half: (1.6 + p.s * 2.2) / 2, kind: 'log' as const })),
  ...STUMPS.map((p) => ({ x: p.x, y: p.y, z: p.z, r: 0.45 + p.s * 0.35, top: 0.45 + p.k * 0.4, ax: 0, az: 0, half: 0, kind: 'stump' as const })),
]
/** (x, z) 에서 가장 가까운, 그 물체의 가운데 선 위의 점까지의 벡터와 거리 */
export function solidOffset(s: Solid, x: number, z: number): [number, number, number] {
  let dx = x - s.x, dz = z - s.z
  if (s.half) {
    const t = Math.max(-s.half, Math.min(s.half, dx * s.ax + dz * s.az))
    dx -= s.ax * t; dz -= s.az * t
  }
  return [dx, dz, Math.hypot(dx, dz)]
}

// ── 놀이터: 낙엽 더미(가을), 민들레(봄), 개구리가 앉는 강가 ──
const clear = (p: { x: number; z: number }, tree = 1.8, solid = 2.2) =>
  !TREES.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < tree) && !SOLIDS.some((s) => solidOffset(s, p.x, p.z)[2] < s.r + solid) && !BUSHES.some(([x, z]) => Math.hypot(x - p.x, z - p.z) < 3)
/** 가을에 쌓이는 낙엽 더미 (새끼가 가을을 보내는 강 서쪽) */
export const LEAF_PILES = spots(131, 700, { trail: 1.4 }).filter((p) => p.x < riverX(p.z) - 18 && trailDist(p.x, p.z) < 9 && clear(p)).slice(0, 24)
/** 봄 풀밭의 민들레 홀씨 */
/** 오솔길 둘레에 많고, 강 건너에도 드문드문 핀다 */
export const DANDELIONS = spots(151, 900, { trail: 0.8 }).filter((p) => p.y < 12 && (trailDist(p.x, p.z) < 12 || (p.x > riverX(p.z) + 20 && p.k < 0.25)) && clear(p, 1.2, 1)).slice(0, 80)
/** 개구리가 앉아 있는 강가 (물에서 조금 떨어진 땅) */
const bank = (z: number): P2 => { let d = 3; while (d < 30 && height(riverX(z) - d, z) < 0.2) d += 1; return [riverX(z) - d - 1, z] }
export const FROGS: P2[] = [-84, -76, -52, -30, -6, 18, 40, 60].map(bank)

// ── 새 굴 둘레의 마른 풀 더미(잠자리 재료), 진흙 웅덩이, 땅속에 먹이가 묻힌 자리 ──
const ND = ZONES.newden
export const BEDDING = spots(197, 1400, { trail: 0 }).filter((p) => { const d = Math.hypot(p.x - ND.x, p.z - ND.z); return d > 7 && d < 26 && Math.hypot(p.x - LAKE.x, p.z - LAKE.z) > LAKE.r + 5 && Math.hypot(...gradient(p.x, p.z)) < 0.5 && clear(p) }).slice(0, 7)
/** 진흙 웅덩이: 풀밭 가까이 둘, 호숫가에 하나 */
export const MUD: { x: number; y: number; z: number }[] = [[-30, -6], [-14, -40], [LAKE.x + 2, LAKE.z - LAKE.r - 7]].map(([x, z]) => ({ x, y: height(x, z), z }))
/** 땅속에 뿌리와 도토리가 묻힌 자리 (냄새를 맡으면 보인다) */
export const DIGS = spots(233, 500, { trail: 1 }).filter((p) => p.y < 12 && Math.hypot(...gradient(p.x, p.z)) < 0.5 && clear(p, 1.6, 1.6) && !MUD.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 5)).slice(0, 18)
