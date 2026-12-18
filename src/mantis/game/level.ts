// 사마귀가 사는 작은 세상의 배치. 단위 1 은 사람의 2cm 쯤이다 (사마귀 몸길이 약 0.9).
// 서쪽은 태어난 정원, 가운데는 꽃밭, 울타리 동쪽은 아이들의 공원이다.

import { FIELDS, FIELD_INFO, type Field, type Paint, type Raft } from './fields'

export const BOUNDS = { x0: -60, x1: 650, z0: -30, z1: 30 }
/** 거인들의 놀이터 (모험 전용 맵, 도시 동쪽 담 너머). gate = 이 선의 서쪽은 도시, 동쪽은 놀이터. sand = 모래밭, path = 사람들이 걷는 산책로, wood = 여기부터 안전한 숲 */
export const PG = { x0: 470, x1: 650, gate: 458, sand: { x0: 514, x1: 540, z0: -14, z1: 14 }, path: { x0: 612, x1: 626 }, wood: 641 }
export const inPG = (x: number) => x > PG.gate
/** 풀밭 세상의 동쪽 끝. 그 너머는 도시다 */
export const WILD_X1 = 370
/** 도시의 길모퉁이: 담 밑 화단(z<-22) · 보도(사람들이 걷는다) · 가로수 띠 · 차도(바퀴가 지나간다) · 길 건너 화단 */
export const CITY = { x0: 384, x1: 446, walk: { z0: -22, z1: -6 }, road: { z0: 2, z1: 22 }, tire: 12 }
export const inCity = (x: number) => x > CITY.x0 - 6
/** 공원의 동쪽 끝. 그 너머는 풀잎 정글이라 아이가 들어오지 않는다 */
export const PARK_X1 = 70

/** 지금 올라와 있는 작은 맵 (모험 2~6 지역의 1~4 스테이지: fields.ts). 정원 서쪽 멀리, x 가 FX 인 곳부터 놓인다 */
export const FX = -420, FAR = -200
export const land: { f: Field | null; id: string } = { f: null, id: '' }
/** 놀이터의 땅 높이 */
export const PG_G = 0.6
const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
/** 지역의 경계 (x). 언덕 → 계곡 → 밤의 숲 → 낙원 */
export const HILL = { x0: 130, x1: 190 }, VALLEY = { x0: 196, x1: 248 }, FOREST = { x0: 250, x1: 310 }, PARADISE = { x0: 310, x1: 370 }
/** 개울 두 줄기 (남북으로 흐른다). 첫째는 징검돌, 둘째는 나뭇잎 배로 건넌다 */
export const RIVERS = [{ x0: 206, x1: 216 }, { x0: 228, x1: 240 }]
export const inRiver = (x: number) => RIVERS.some((r) => x > r.x0 && x < r.x1)
/** 밤의 숲에 들어온 정도 (0~1) */
/** 놀이터 스테이지마다 다른 하늘빛 (0~1). 놀이터 안에서만 먹는다 */
export const skyOver = { dawn: 0, dusk: 0 }
const inPg = (x: number) => ss(x, PG.gate - 14, PG.gate + 4)
export const night = (x: number) => x < FAR ? (land.f?.kind === 'night' ? 1 : 0) : ss(x, FOREST.x0 - 2, FOREST.x0 + 12) * (1 - ss(x, FOREST.x1 - 6, FOREST.x1 + 6))

/** 땅의 높이: 사람에게는 평평한 잔디지만 사마귀에게는 낮은 둔덕이 있다. 동쪽에 해바라기 언덕과 개울이 있다 */
export function height(x: number, z: number) {
  if (x < FAR && land.f) return land.f.ground(x - FX, z)
  let h = 0.35 * Math.sin(x * 0.19 + 1) * Math.cos(z * 0.16) + 0.22 * Math.sin(x * 0.07 - z * 0.11) + 0.5
  if (x > 130) {
    h += 7 * ss(x, 134, 162) * (1 - ss(x, 170, 192))
    for (const r of RIVERS) h -= 1.1 * ss(x, r.x0 - 1, r.x0 + 1) * (1 - ss(x, r.x1 - 1, r.x1 + 1))
  }
  // 도시: 평평한 보도, 턱 아래로 꺼진 차도
  if (x > WILD_X1 + 2) h += (1 - 0.6 * ss(z, CITY.road.z0 - 0.3, CITY.road.z0 + 0.3) * (1 - ss(z, CITY.road.z1 - 0.3, CITY.road.z1 + 0.3)) * (1 - ss(x, 448, 455)) - h) * ss(x, WILD_X1 + 2, CITY.x0)
  // 놀이터: 거의 평평한 잔디밭 (모래밭과 산책로는 판판하다)
  if (x > 452) { const flat = (x > PG.sand.x0 && x < PG.sand.x1 && z > PG.sand.z0 && z < PG.sand.z1) || (x > PG.path.x0 && x < PG.path.x1) ? 0 : 1; h += (PG_G + flat * 0.14 * Math.sin(x * 0.31) * Math.cos(z * 0.27) - h) * ss(x, 452, 462) }
  return h
}

export type PlantKind = 'twig' | 'grass' | 'leaf' | 'pot' | 'flower' | 'dandelion' | 'stone' | 'tree' | 'post'
export interface Plant {
  id?: string
  kind: PlantKind
  x: number; z: number
  /** 꼭대기의 높이(땅 높이 포함), 줄기 반지름, 꼭대기에서 설 수 있는 반지름 */
  h: number; sr: number; tr: number
  /** 바람에 꼭대기가 흔들리는 폭 */
  sway: number
  ph: number
  color?: string
  /** 밑동의 반지름 (없으면 sr). 위로 갈수록 sr 로 바뀌는 기둥에 쓴다 */
  r0?: number
}

let seed = 7
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

function plant(kind: PlantKind, x: number, z: number, tall: number, o: Partial<Plant> = {}): Plant {
  const base = { twig: [0.16, 0.5, 0], grass: [0.13, 0.5, 0.25], leaf: [0.1, 1.3, 0.08], pot: [2.6, 2.6, 0], flower: [0.13, 1.05, 0.22], dandelion: [0.1, 0.8, 0.3], stone: [0.01, 1.05, 0], tree: [3, 3.6, 0], post: [0.3, 0.6, 0] }[kind]
  return { kind, x, z, h: height(x, z) + tall, sr: base[0], tr: base[1], sway: base[2], ph: rnd() * 6.28, ...o }
}

const PETALS = ['#ff8fab', '#ffd43b', '#ffa94d', '#da77f2', '#ff6b6b', '#fff3bf']

/** 오를 수 있는 식물과 화분. 모든 줄기는 다가가서 밀면 붙잡고 오른다 */
export const PLANTS: Plant[] = [
  // ── 탄생의 정원 ──
  plant('twig', -52, 0, 4, { id: 'start' }),
  plant('grass', -46, 4, 6, { id: 'blade' }),
  plant('grass', -49, -7, 4.2), plant('grass', -41, 9, 4.8), plant('grass', -37, 2, 3.6),
  plant('leaf', -36, -7, 1.7, { id: 'dew' }),
  plant('leaf', -43, -3, 1.3), plant('leaf', -31, -1, 1.5),
  plant('pot', -28, 9, 7, { id: 'pot' }),
  plant('dandelion', -33, 6, 3.4), plant('dandelion', -24, -3, 3.8),
  // ── 거대한 꽃밭: 꽃에서 꽃으로 건너뛸 수 있게 가까이 심었다 ──
  plant('flower', -20, -4, 5, { color: PETALS[0] }),
  plant('flower', -17.1, -2.8, 5.3, { color: PETALS[1] }),
  plant('flower', -14.3, -4.4, 5.6, { color: PETALS[2] }),
  plant('flower', -11.6, -2.6, 6, { color: PETALS[3] }),
  plant('flower', -8.6, -4.6, 8.5, { id: 'tall', color: PETALS[4], tr: 1.3 }),
  plant('flower', -16, 4, 4.6, { color: PETALS[5] }), plant('flower', -12.8, 5.4, 4.9, { color: PETALS[0] }),
  plant('flower', -9.6, 4, 5.2, { color: PETALS[1] }),
  // ── 공원: 드문드문한 풀과 꽃 ──
  plant('grass', 4, 6, 4), plant('flower', 12, -12, 4.5, { color: PETALS[2] }), plant('grass', 22, -4, 4.4),
  plant('dandelion', 34, 12, 3.6), plant('flower', 38, -16, 5, { color: PETALS[3] }), plant('grass', 56, 10, 4.2),
  // ── 해바라기 언덕: 날아서 오르는 커다란 해바라기 ──
  plant('flower', 142, -8, 10, { id: 'sun1', color: '#ffc928', tr: 2.1, sr: 0.3, sway: 0.25 }),
  plant('flower', 150, 6, 12, { color: '#ffd43b', tr: 2.1, sr: 0.3, sway: 0.25 }),
  plant('flower', 158, -4, 14, { color: '#ffc928', tr: 2.2, sr: 0.32, sway: 0.25 }),
  plant('flower', 166, 8, 15, { color: '#ffd43b', tr: 2.2, sr: 0.32, sway: 0.25 }),
  plant('flower', 174, -2, 18, { id: 'crown', color: '#ffb81f', tr: 2.6, sr: 0.36, sway: 0.2 }),
  // ── 물방울 계곡: 첫째 개울의 징검돌 ──
  plant('stone', 207.7, -6, 1.6), plant('stone', 210.3, -5.2, 1.6), plant('stone', 212.8, -6.6, 1.6), plant('stone', 215.2, -5.8, 1.6),
  // ── 반딧불이의 숲: 큰 나무 ──
  plant('tree', 294, 7, 18, { id: 'tree' }),
  // ── 비밀의 낙원 ──
  plant('twig', 346, 4, 5, { id: 'nest' }),
  plant('flower', 334, -8, 5, { color: PETALS[0] }), plant('flower', 340, 10, 5.6, { color: PETALS[3] }), plant('flower', 354, -6, 6, { color: PETALS[1] }),
  plant('flower', 360, 8, 5, { color: PETALS[4] }), plant('dandelion', 328, 8, 3.6), plant('grass', 350, -12, 4.6), plant('leaf', 338, -2, 1.5),
]
export const plantOf = (id: string) => PLANTS.findIndex((p) => p.id === id)

/** 줄기가 밑동(0)에서 꼭대기(1)까지 가늘어지는 비율. 그리는 쪽(Garden plantGeo)과 같은 값이다 */
const TAPER: Partial<Record<PlantKind, [number, number]>> = { twig: [1.25, 0.95], tree: [1.25, 0.92], flower: [1.05, 0.75], grass: [1.05, 0.7], leaf: [1.05, 0.9], dandelion: [1.05, 0.8] }
/** 높이 y 에서 눈에 보이는 겉면까지의 반지름. 오를 때 발이 겉면에 닿게 하려고 쓴다 */
export function surfaceR(pl: Plant, y: number) {
  const base = height(pl.x, pl.z), H = pl.h - base, k = Math.max(0, Math.min(1, (y - base) / H))
  if (pl.kind === 'pot') { const u = (y - base) / (H - 0.75); return u < 1 ? pl.sr * (0.7 + 0.285 * Math.max(0, u)) : pl.sr + 0.26 }
  if (pl.kind === 'post') return (pl.r0 ?? pl.sr) + (pl.sr - (pl.r0 ?? pl.sr)) * k
  const t = TAPER[pl.kind]
  // 각진 기둥이라 면 한가운데는 조금 더 안쪽이다
  return t ? pl.sr * (t[0] + (t[1] - t[0]) * k) * 0.96 : pl.sr
}

/** 꼭대기가 바람에 밀려난 만큼 (t 는 world.t). 화면과 물리가 같은 값을 쓴다 */
export function swayAt(pl: Plant, t: number): [number, number] {
  return pl.sway ? [pl.sway * Math.sin(t * 0.9 + pl.ph), pl.sway * 0.6 * Math.cos(t * 0.7 + pl.ph * 1.7)] : [0, 0]
}

/** 울창한 풀숲: 이 안에서 위장하면 아이가 찾지 못한다 */
export const COVER = [
  { x: -40, z: 12, r: 3.2 }, { x: -24, z: -11, r: 3.2 }, { x: -13, z: 11, r: 3.6 }, { x: -6, z: -13, r: 3.2 },
  { x: 3, z: -9, r: 3.6 }, { x: 15, z: -3, r: 3.2 }, { x: 27, z: -13, r: 3.6 }, { x: 31, z: 5, r: 3.2 }, { x: 42, z: -8, r: 3.4 }, { x: 44, z: 14, r: 3.2 },
  // 풀잎 정글
  { x: 77, z: -9, r: 3.4 }, { x: 87, z: 13, r: 3.4 }, { x: 100, z: -11, r: 3.4 }, { x: 111, z: 12, r: 3.4 }, { x: 123, z: -13, r: 3.4 },
  // 언덕, 계곡, 숲, 낙원
  { x: 150, z: -13, r: 3.2 }, { x: 178, z: 11, r: 3.2 }, { x: 200, z: 9, r: 3.2 }, { x: 222, z: 7, r: 3 }, { x: 244, z: -9, r: 3.2 },
  { x: 260, z: -13, r: 3.2 }, { x: 290, z: -13, r: 3.2 }, { x: 305, z: 12, r: 3.2 }, { x: 324, z: -11, r: 3.2 }, { x: 356, z: 12, r: 3.2 },
]
/** 모래 놀이터: 숨을 곳이 없다 */
export const SAND = { x0: 8, x1: 24, z0: 8, z1: 24 }
/** 벤치: 그 아래에는 손도 채집망도 닿지 않는다 */
export const BENCH = { x0: 48, x1: 58, z0: -4, z1: 4 }
/** 정원과 공원 사이의 울타리 */
export const FENCE_X = -3
/** 울타리 널이 서 있는 자리 (z). 가운데(-7 ~ 4)는 열려 있다 */
export const FENCE_POSTS: number[] = []
for (let z = BOUNDS.z0 - 14; z <= BOUNDS.z1 + 14; z += 5) if (Math.abs(z) > 4.5) FENCE_POSTS.push(z)
/** 공원 너머의 풀숲 */
export const THICKET = { x: 65, z: 0, r: 4.5 }

/** 진딧물이 모여 있는 자리 */
export const APHIDS: { x: number; z: number }[] = []
for (const [cx, cz] of [[-45, -1], [-39, 5], [-41, -8], [-30, 3], [338, -6], [352, 2]]) for (let i = 0; i < 3; i++) APHIDS.push({ x: cx + (rnd() - 0.5) * 2.4, z: cz + (rnd() - 0.5) * 2.4 })
// 어디서든 먹이를 찾을 수 있게: 공원, 정글, 언덕, 계곡 기슭, 밤의 숲, 낙원에도 무리를 둔다 (자리를 정해 둔다)
for (const [cx, cz] of [[12, -14], [38, 12], [62, -8], [80, -8], [100, 10], [140, 6], [158, -4], [176, 10], [200, -12], [222, 8], [244, -6], [258, -6], [284, 12], [300, 12], [325, 8], [362, -8]]) for (let i = 0; i < 3; i++) APHIDS.push({ x: cx + Math.cos(i * 2.1 + cx) * 0.9, z: cz + Math.sin(i * 2.1 + cx) * 0.9 })

const topSpot = (i: number) => ({ x: PLANTS[i].x, y: PLANTS[i].h, z: PLANTS[i].z })
const ground = (x: number, z: number) => ({ x, y: height(x, z), z })
/** 파리가 옮겨 다니며 앉는 자리 (파리마다 세 곳) */
export const FLY_SPOTS = [
  [ground(-18, 1), ground(-14, 0.5), ground(-16.5, -7.5)],
  [ground(-10, 0), ground(-6.5, 1.5), ground(-8, -9)],
  [topSpot(11), ground(-21, 4), ground(-23, -1)],
  // 공원, 정글, 언덕, 계곡, 낙원의 파리
  [ground(30, -10), ground(40, -14), ground(34, 6)],
  [ground(76, 5), ground(82, -6), ground(88, 8)],
  [ground(150, -6), ground(156, 6), ground(146, 10)],
  [ground(220, -4), ground(224, 6), ground(245, 2)],
  [ground(330, 6), ground(340, -10), ground(350, 10)],
  // 밤의 숲의 나방 (빛나는 버섯 둘레에 앉는다)
  [ground(262, 6), ground(266, -4), ground(258, -8)],
  [ground(298, -8), ground(301, -4), ground(296, -11)],
  [ground(303, 3), ground(305, 10), ground(305, -4)],
]
/** 이 번호부터는 나방이다 */
export const MOTH_FROM = 8

/** 꽃밭의 꽃들 (꿀벌과 꽃가루) */
export const FLOWERS = PLANTS.map((p, i) => (p.kind === 'flower' && p.x < FENCE_X ? i : -1)).filter((i) => i >= 0)
/** 꿀벌 두 마리가 차례로 도는 꽃 (가장 키 큰 꽃은 비워 둔다) */
export const BEE_ROUTES = [[FLOWERS[0], FLOWERS[2], FLOWERS[5]], [FLOWERS[3], FLOWERS[6], FLOWERS[1]]]
/** 길잡이가 지나가는 길: 0 = 꽃밭의 나비, 1 = 밤의 숲의 반딧불이 */
export const GUIDES = [
  [[-21, 1], [-15, 8], [-7, 7], [-5, -1], [-10, -9], [-18, -8]],
  [[254, 0], [259, 8], [265, -6], [270, 4], [273, 1]],
].map((path) => path.map(([x, z]) => ({ x, y: height(x, z) + 1.6, z })))
/** 바람의 길: 지나가야 하는 빛나는 고리 */
export const RINGS = [[146, -1, 6], [154, 1, 6.5], [162, 2, 7], [170, 3, 8], [181, -6, 9]].map(([x, z, up]) => ({ x, y: height(x, z) + up, z }))
/** 나뭇잎 배: 둘째 개울을 동서로 오간다 */
export const BOATS = [{ z: 10, ph: 0 }, { z: -10, ph: 3.14 }]
export const boatX = (t: number, ph: number) => 234 + 5.3 * Math.sin(t * 0.5 + ph)
/** 거미줄: 두 줄로 쳐져 있고 사이사이에 틈이 있다 */
export const WEBS = [-21.4, -15, -8.6, -2.2, 4.2, 10.6, 17, 23.4].map((z) => ({ x: 276, z, r: 2.2 })).concat([-24.6, -18.2, -11.8, -5.4, 1, 7.4, 13.8, 20.2].map((z) => ({ x: 283, z, r: 2.2 })))
/** 빛나는 버섯 (밤의 숲의 등불) */
export const LAMPS = [[262, -10], [268, 9], [288, -6], [298, -9], [302, 5], [306, -3], [257, 5]]
/** 메뚜기가 사는 자리 (공원 동쪽) */
export const HOPPERS = [{ x: 123, z: 8 }, { x: 126, z: -5 }, { x: 120, z: -11 }, { x: 127, z: 3 }, { x: 74, z: -12 }, { x: 108, z: -10 }, { x: 142, z: -8 }, { x: 168, z: 4 }, { x: 185, z: -10 }, { x: 320, z: -6 }, { x: 345, z: 8 }]
/** 채집통이 놓이는 자리 */
export const JAR = { x: 24, z: 0, r: 1.9, h: 2.4 }

// ── 풀잎 정글 (공원 동쪽) ──
/** 키 큰 풀 사이로 난 오솔길 */
export const TRAIL = [[70, 0], [80, 9], [92, -6], [100, 3], [104, 8], [112, 3], [117, 4.5], [123, 1]]
/** 그 점이 오솔길에서 얼마나 떨어져 있나 */
export function trailDist(x: number, z: number) {
  let best = 1e9
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az] = TRAIL[i], [bx, bz] = TRAIL[i + 1], dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
/** 큰 버섯: 그 아래에서는 비를 맞지 않는다 */
export const SHELTERS = [{ x: 92, z: -6, r: 2.3 }, { x: 98, z: 1.5, r: 2 }, { x: 104, z: 8, r: 2.6 }, { x: 108.5, z: 5, r: 2 }, { x: 112, z: 3, r: 2.3 }]
/** 웅덩이: 걸음이 느려진다. 첫 번째가 개구리의 연못이다 */
export const PUDDLES = [{ x: 116, z: -2.5, r: 5 }, { x: 84, z: 1, r: 2.6 }, { x: 96, z: -12, r: 3 }]
export const FROG = { x: 116, z: -2.5, range: 8.5 }
export const CLEARING = { x: 123, z: 1, r: 9 }

/** 장식으로 흩어 놓는 낮은 풀. 풀숲 안은 빽빽하고 키가 크다 */
export const BLADES: { x: number; z: number; h: number; lean: number; dark: number }[] = []
const inSand = (x: number, z: number) => x > SAND.x0 - 0.5 && x < SAND.x1 + 0.5 && z > SAND.z0 - 0.5 && z < SAND.z1 + 0.5
for (let i = 0; i < 7200; i++) {
  const x = BOUNDS.x0 + rnd() * (WILD_X1 - BOUNDS.x0), z = BOUNDS.z0 + rnd() * (BOUNDS.z1 - BOUNDS.z0)
  if (inSand(x, z) || Math.hypot(x + 52, z) < 1.2 || inRiver(x)) continue
  BLADES.push({ x, z, h: 0.5 + rnd() * 1.3, lean: rnd(), dark: rnd() * 0.5 + 0.4 * night(x) })
}
for (const c of [...COVER, THICKET]) for (let i = 0; i < 230; i++) {
  const a = rnd() * 6.28, r = Math.sqrt(rnd()) * c.r
  BLADES.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, h: 2 + rnd() * 1.8, lean: rnd(), dark: 0.6 + rnd() * 0.4 })
}

// 정글의 키 큰 풀: 오솔길, 버섯 밑, 웅덩이, 빈터는 비워 둔다
for (let i = 0; i < 1700; i++) {
  const x = PARK_X1 + 1 + rnd() * (130 - PARK_X1 - 1), z = BOUNDS.z0 + rnd() * (BOUNDS.z1 - BOUNDS.z0)
  if (trailDist(x, z) < 2.3 || PUDDLES.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.6) || Math.hypot(x - CLEARING.x, z - CLEARING.z) < CLEARING.r) continue
  BLADES.push({ x, z, h: 2.6 + rnd() * 3, lean: rnd(), dark: 0.4 + rnd() * 0.5 })
}

/** 작은 돌 (장식) */
export const PEBBLES = Array.from({ length: 110 }, () => ({ x: BOUNDS.x0 + rnd() * 428, z: BOUNDS.z0 + rnd() * 60, s: 0.3 + rnd() * 0.9, r: rnd() * 6 })).filter((p) => !inSand(p.x, p.z))
/** 돌멩이 위의 높이 (돌 밖이면 -Infinity). 그림과 같은 납작한 타원 돔: 반지름 s × 0.8s, 높이 0.55s, 가운데가 땅에서 0.2s 떠 있다 */
export function pebbleTop(x: number, z: number) {
  let best = -Infinity
  for (const p of PEBBLES) {
    const dx = x - p.x, dz = z - p.z
    if (Math.abs(dx) > p.s || Math.abs(dz) > p.s) continue
    const c = Math.cos(p.r), s = Math.sin(p.r), lx = dx * c - dz * s, lz = dx * s + dz * c, q = (lx / p.s) ** 2 + (lz / (0.8 * p.s)) ** 2
    if (q < 1) best = Math.max(best, height(p.x, p.z) + p.s * (0.2 + 0.53 * Math.sqrt(1 - q)))
  }
  return best
}

/** 지나갈 수 없는 큰 물건 (모래 놀이터의 양동이) */
export const OBST: { x: number; z: number; r: number; h: number }[] = [{ x: 20, z: 20, r: 2.9, h: 5 }]

// ── 날씨의 기운, 놀이터, 도마뱀 (여기부터는 rnd 를 쓰지 않는다: 위의 배치가 바뀌지 않게) ──
/** 계곡에 들어서면 해가 기운다(노을). 숲에서는 밤이 되고, 낙원에서 새벽이 밝아 온다 */
export const dusk = (x: number) => x < FAR ? (land.f?.kind === 'stream' ? 0.3 : 0) : Math.max(ss(x, 184, 204) * (1 - ss(x, FOREST.x0 - 2, FOREST.x0 + 10)), skyOver.dusk * inPg(x))
export const dawn = (x: number) => x < FAR ? 0 : Math.max(ss(x, FOREST.x1 - 6, FOREST.x1 + 6) * (1 - ss(x, 338, 366)), skyOver.dawn * inPg(x))
/** 큰 버섯의 갓: 위에 떨어지면 튀어 오르고, 아래에서는 뚫지 못한다 (모양은 Garden 의 Jungle 과 같은 수치) */
export const MUSHROOMS = SHELTERS.map((s, i) => { const sy = 1.25 + (i % 2) * 0.2, g = height(s.x, s.z) - 0.1; return { ...s, sy, under: g + 2.76 * sy, top: g + 3.37 * sy } })
/** 벤치의 앉는 널: 위에 설 수 있고 아래에서 뚫지 못한다 */
export const BENCH_TOP = 9.8, BENCH_UNDER = 9
for (const sx of [-1, 1]) for (const sz of [-1, 1]) OBST.push({ x: (BENCH.x0 + BENCH.x1) / 2 + sx * ((BENCH.x1 - BENCH.x0) / 2 + 1), z: sz * ((BENCH.z1 - BENCH.z0) / 2 - 0.2), r: 0.65, h: 9 })
/** 개미가 줄지어 다니는 길 (정원 남쪽) */
export const ANT_PATH = [[-36, -17], [-30, -19], [-24, -17.5], [-18, -19.5], [-12, -18]]
const ANT_LEN = ANT_PATH.slice(1).map(([x, z], i) => Math.hypot(x - ANT_PATH[i][0], z - ANT_PATH[i][1]))
export const ANTS = 16
/** i 번째 개미가 지금 있는 자리 (길 끝에 닿으면 처음으로 돌아간다) */
export function antAt(i: number, t: number) {
  const total = ANT_LEN.reduce((a, b) => a + b, 0)
  let s = (t * 0.9 + (i * total) / ANTS) % total, k = 0
  while (s > ANT_LEN[k]) s -= ANT_LEN[k++]
  const [ax, az] = ANT_PATH[k], [bx, bz] = ANT_PATH[k + 1], u = s / ANT_LEN[k]
  // 줄이 조금 구불거린다
  const w = Math.sin(t * 3 + i * 2.1) * 0.12
  return { x: ax + (bx - ax) * u + w, z: az + (bz - az) * u + w, facing: Math.atan2(bx - ax, bz - az) }
}
export function antDist(x: number, z: number) {
  let best = 1e9
  for (let i = 0; i < ANT_PATH.length - 1; i++) {
    const [ax, az] = ANT_PATH[i], [bx, bz] = ANT_PATH[i + 1], dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return best
}
/** 굴릴 수 있는 이슬 구슬이 놓인 자리 */
export const BALL = { x: -28, z: -7, r: 0.55 }
/** 귀뚜라미가 숨는 자리 (밤의 숲). 울음소리를 따라가 찾으면 다음 자리로 뛴다 */
export const CRICKET = [[267, -11], [280, 10], [296, -11], [258, 10]]
/** 도마뱀: 언덕 동쪽 비탈의 볕 좋은 자리. 움직이는 것만 본다 */
export const LIZARD = { x: 188, z: 14, r: 7.5 }

// ── 식물이 아닌 오를 거리 (rnd 를 쓰지 않는다. 모습은 Garden.tsx 의 Props 가 따로 그린다) ──
// 울타리 널, 벤치 다리와 등받이 기둥, 모래 양동이, 정글의 큰 버섯, 숲의 빛나는 버섯. 식물과 똑같이 밀고 들어가면 붙잡고 오른다
/** 여기부터가 식물이 아닌 것 */
export const FIRST_POST = PLANTS.length
const post = (x: number, z: number, h: number, sr: number, tr: number, r0?: number): Plant => ({ kind: 'post', x, z, h, sr, tr, sway: 0, ph: 0, r0 })
// 울타리 널 하나에 세 줄 (널의 윗변은 둥글어 가운데가 높다)
for (const z of FENCE_POSTS) for (const [dz, up] of [[-1.2, 16.9], [0, 17.7], [1.2, 16.9]]) PLANTS.push(post(FENCE_X, z + dz, height(FENCE_X, z) + up, 0.35, 0.75))
{
  const bx = (BENCH.x0 + BENCH.x1) / 2, hw = (BENCH.x1 - BENCH.x0) / 2 + 1, hd = (BENCH.z1 - BENCH.z0) / 2 - 0.2
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) PLANTS.push(post(bx + sx * hw, sz * hd, BENCH_TOP, 0.5, 0.9, 0.6))
    PLANTS.push(post(bx + sx * hw, BENCH.z0 - 0.6, 18.4, 0.45, 0.6))
  }
}
PLANTS.push(post(OBST[0].x, OBST[0].z, height(16, 16) + 5.4, OBST[0].r, OBST[0].r, 2.2))
for (const m of MUSHROOMS) PLANTS.push(post(m.x, m.z, m.top, 0.3 * m.r, 0.7, 0.42 * m.r))
LAMPS.forEach(([x, z], i) => { const k = 1.2 + (i % 3) * 0.35; PLANTS.push(post(x, z, height(x, z) + 1.24 * k, 0.12 * k, 0.5 * k, 0.18 * k)) })

/** 언덕 볕 좋은 풀밭을 느릿느릿 도는 힐러 몬스터(독도마뱀). 해치지 않는 구경거리다 */
export const GILA = { x: 160, z: -12, rx: 6, rz: 4.2, speed: 0.55 }
export function gilaAt(t: number) {
  // 걷다가 가끔 멈춰 볕을 쬔다 (12초 중 4초)
  const c = Math.floor(t / 12), u = t - c * 12, s = (c * 8 + Math.min(u, 8)) * GILA.speed, a = s / 5.1
  const x = GILA.x + GILA.rx * Math.cos(a), z = GILA.z + GILA.rz * Math.sin(a)
  return { x, z, y: height(x, z), facing: Math.atan2(-GILA.rx * Math.sin(a), GILA.rz * Math.cos(a)), walk: s, moving: u < 8 }
}

/** 꽃밭의 나비들: 저마다 제 꽃 둘레를 팔랑팔랑 맴돈다. 꽃 위에서 뛰어올라 앞발로 낚아챌 수 있다 */
export const BUTTERFLY_HOMES = [11, 14, 17, 20]
export function butterflyAt(i: number, t: number) {
  const h = PLANTS[BUTTERFLY_HOMES[i]], w = t * (0.42 + i * 0.07) + i * 2.1, R = 2.6 + Math.sin(t * 0.23 + i) * 1.2
  return { x: h.x + Math.cos(w) * R + Math.sin(t * 1.1 + i * 3) * 0.5, y: h.h + 1.3 + Math.sin(t * 1.7 + i * 2) * 0.6 + Math.abs(Math.sin(t * 9 + i)) * 0.12, z: h.z + Math.sin(w * 1.13) * R }
}

/** 날아서 지나가는 고리 길 (미션 id 별). wind = 해바라기 언덕, canopy = 밤 숲 위를 한 바퀴(거미줄보다 높다), tour = 낙원 한 바퀴 */
const ringsAt = (list: number[][]) => list.map(([x, z, up]) => ({ x, y: height(x, z) + up, z }))
export const COURSES: Record<string, { x: number; y: number; z: number }[]> = {
  wind: RINGS,
  canopy: ringsAt([[288, 2, 15], [279, -5, 13], [268, 0, 12], [279, 6, 13], [290, -2, 12]]),
  tour: ringsAt([[322, -6, 6], [334, 7, 8], [346, -8, 9], [358, 5, 8], [364, -6, 7], [352, -2, 6]]),
}
export const MAX_RINGS = 6
/**
 * 성충의 모험 (이야기를 마치면 열린다). 모험마다 큰 목표가 하나뿐이고 가는 길은 마음대로다.
 * at = 시작하는 자리, yaw = 시작할 때 카메라 방향, beacon = 목표를 알리는 빛기둥 [x, z, 땅에서의 높이]
 */
/**
 * 놀이터의 스테이지: 같은 놀이터지만 출발·도착 자리, 나와 있는 사람, 하늘빛이 다르다.
 * goal: 'castle' 모래성 꼭대기, 'slide' 미끄럼틀 전망대, 'bench' 벤치 밑, 'west' 울타리 문, 'east' 건너편 숲
 * fast = 잡는 아이의 걸음에 더하는 값, sight = 눈앞을 알아보는 거리의 배수, bird = 참새가 보는 높이(0 이면 참새 없음)
 */
export type LayId = 'A' | 'B' | 'C' | 'D'
export interface Stage { no: number; goal: 'castle' | 'slide' | 'bench' | 'west' | 'east'; hand: boolean; net: boolean; spot: boolean; tag: boolean; slider: boolean; ball: boolean; walkers: number; bird: number; fast: number; sight: number; sky: [number, number]; spots?: [number, number][]; lay?: LayId }
export interface Adventure { id: string; name: string; icon: string; goal: string; tip: string; at: [number, number]; yaw: number; beacon: [number, number, number]; pg?: Stage; /** 작은 맵의 ID (fields.ts) */ field?: string }
export const ADVENTURES: Adventure[] = [
  { id: 'play', name: '놀이터 5 · 북적이는 한낮', icon: '🧒', goal: '아이들에게 잡히지 않고 놀이터 건너편 숲까지 가자', tip: '모두 나와 있고 눈도 밝다. 풀숲과 벤치 밑에 숨어도, 미끄럼틀에 올라 날아도 된다. 참새가 따라붙으면 좌우로 흔들며 날자', at: [474, 0], yaw: -Math.PI / 2, beacon: [646, 0, 0], pg: { no: 5, goal: 'east', hand: true, net: true, spot: true, tag: true, slider: true, ball: true, walkers: 3, bird: 10, fast: 0.6, sight: 1.15, sky: [0, 0] } },
  { id: 'sun', name: '해바라기 언덕', icon: '🌻', goal: '언덕에서 가장 높은 해바라기 꼭대기에 내려앉자', tip: '해바라기에서 해바라기로 날아가며 쉬면 힘이 다시 찬다. 참새 그림자가 따라오면 방향을 틀자', at: [132, 0], yaw: -Math.PI / 2, beacon: [174, -2, 18] },
  { id: 'storm', name: '빗방울 폭풍', icon: '🌧️', goal: '비가 거세지기 전에 정글 끝의 큰 버섯 밑으로 피하자', tip: '곧 비가 온다. 빗방울 그림자를 피하고, 버섯에서 버섯으로 옮겨 가자. 마지막 버섯 곁 연못에는 개구리가 있다', at: [72, 0], yaw: -Math.PI / 2, beacon: [112, 3, 0] },
  { id: 'stream', name: '개울 건너기', icon: '🍃', goal: '물에 빠지지 않고 개울 두 줄기를 건너자', tip: '물안개 때문에 날 수 없다. 징검돌을 뛰어 건너고, 나뭇잎 배를 타자. 물결이 일면 배 위에서 비키자', at: [198, 0], yaw: -Math.PI / 2, beacon: [246, 0, 0] },
  { id: 'city', name: '도시 길모퉁이', icon: '🏙️', goal: '보도와 차도를 건너 길 건너 화단까지 가자', tip: '사람의 발 그림자와 자동차 바퀴를 피하자. 가로수 밑에서 숨을 고르고, 차가 지나간 틈에 건너자', at: [392, -26], yaw: Math.PI, beacon: [418, 27, 0] },
  { id: 'night', name: '반딧불이의 밤', icon: '🌙', goal: '밤의 숲에서 가장 큰 나무 꼭대기에 오르자', tip: '반딧불이가 길을 밝혀 준다. 거미줄은 틈으로 지나가거나 높이 날아 넘자', at: [252, 0], yaw: -Math.PI / 2, beacon: [294, 7, 18] },
  // 놀이터 1~4 스테이지 (번호는 맨 뒤에 더한다: 저장된 별의 자리가 밀리지 않게. 지도에 보이는 차례는 ADV_ORDER)
  { id: 'play', name: '놀이터 1 · 모래성 꼭대기', icon: '🏰', goal: '모래성 꼭대기에 올라서자', tip: '모래성을 쌓는 아이가 물통 쪽으로 간 틈에 오르자. 눈앞에 서면 들킨다. 풀숲에서 Q 로 몸을 낮추면 못 본다', at: [474, 0], yaw: -Math.PI / 2, beacon: [526, 4, 9], pg: { no: 1, goal: 'castle', hand: true, net: false, spot: false, tag: true, slider: false, ball: false, walkers: 0, bird: 0, fast: -1.4, sight: 0.6, sky: [0.55, 0] } },
  { id: 'play', name: '놀이터 2 · 미끄럼틀 전망대', icon: '🎠', goal: '미끄럼틀 꼭대기 전망대에 오르자', tip: '시소 옆에서 출발한다. 꽃을 보는 아이가 소리치면 숨자. 사다리로 오르는 아이와 공놀이 자리는 피해서, 기둥을 타고 오르자', at: [477, 19], yaw: -Math.PI / 2, beacon: [549.5, 0, 22], pg: { no: 2, goal: 'slide', hand: true, net: false, spot: true, tag: true, slider: true, ball: true, walkers: 0, bird: 0, fast: -0.7, sight: 0.8, sky: [0, 0], spots: [[514, -15], [536, 19], [541, -6], [509, 14]], lay: 'C' } },
  { id: 'play', name: '놀이터 3 · 해 질 녘 벤치 밑', icon: '🌆', goal: '그네와 산책로를 지나 벤치 밑 비밀 기지로 숨자', tip: '그네와 미끄럼틀의 자리가 바뀌었다. 채집망은 넓게 덮으니 그림자 밖으로 달리자. 산책로에서는 발 그림자를 피하자', at: [586, 17], yaw: -Math.PI / 2, beacon: [633, 0, 3], pg: { no: 3, goal: 'bench', hand: false, net: true, spot: true, tag: false, slider: true, ball: true, walkers: 2, bird: 12, fast: 0, sight: 0.9, sky: [0, 0.85], spots: [[600, 24], [566, -18], [596, -24], [609, 20]], lay: 'B' } },
  { id: 'play', name: '놀이터 4 · 거꾸로 돌아가는 길', icon: '🌅', goal: '숲에서 출발해 놀이터를 거꾸로 건너 울타리 문까지 가자', tip: '이번에는 숲에서 문 쪽으로 간다. 산책로와 채집망이 먼저 나오고, 모래밭의 손이 마지막이다. 참새가 따라붙으면 좌우로 흔들며 날자', at: [650, 0], yaw: Math.PI / 2, beacon: [473, 0, 0], pg: { no: 4, goal: 'west', hand: true, net: true, spot: true, tag: true, slider: true, ball: true, walkers: 3, bird: 12, fast: 0.3, sight: 1, sky: [0.75, 0], lay: 'D' } },
]
// 2~6 지역의 1~4 스테이지 (번호 10~29). 시작과 도착 자리는 작은 맵의 자료에서 온다
export const FIRST_FIELD_ADV = ADVENTURES.length
for (const [id, name, icon, goal, tip] of FIELD_INFO) {
  const f = FIELDS[id], g = f.goal
  ADVENTURES.push({ id: f.kind, name, icon, goal, tip, at: [FX + f.start[0], f.start[1]], yaw: -Math.PI / 2, beacon: [FX + g.x, g.z, g.y === undefined ? 0 : g.y - f.ground(g.x, g.z)], field: id })
}
/** 모험 지도의 지역과 그 안의 스테이지 (ADVENTURES 의 번호, 열리는 차례대로). 지역마다 스테이지 수가 달라도 된다 */
export const REGIONS: { id: string; name: string; title: string; stages: number[] }[] = [
  { id: 'play', name: '놀이터', title: '거인들의 놀이터', stages: [6, 7, 8, 9, 0] },
  { id: 'sun', name: '해바라기 언덕', title: '해바라기 언덕', stages: [10, 11, 12, 13, 1] },
  { id: 'storm', name: '빗방울 폭풍', title: '빗방울 폭풍', stages: [14, 15, 16, 17, 2] },
  { id: 'stream', name: '개울 건너기', title: '개울 건너기', stages: [18, 19, 20, 21, 3] },
  { id: 'city', name: '도시 길모퉁이', title: '도시 길모퉁이', stages: [22, 23, 24, 25, 4] },
  { id: 'night', name: '반딧불이의 밤', title: '반딧불이의 밤', stages: [26, 27, 28, 29, 5] },
]
/** 열리는 차례: 지역 차례대로, 그 안의 스테이지 차례대로 */
export const ADV_ORDER = REGIONS.flatMap((r) => r.stages)
/** 모험 i 의 이름표 "지역-스테이지" (1-2) */
export const codeOf = (i: number) => { const r = REGIONS.findIndex((g) => g.stages.includes(i)); return `${r + 1}-${REGIONS[r].stages.indexOf(i) + 1}` }
/** 모험 i 가 열려 있는가: 마친 적이 있거나, 앞의 것을 마쳤을 때 (배지를 못 찾아도 도착만 하면 열린다). 맨 처음 것은 이야기(PART 1)를 마치면 열린다 */
export const openAt = (i: number, done: boolean[], told = true) => { const n = ADV_ORDER.indexOf(i); return !!done[i] || (n === 0 ? told : !!done[ADV_ORDER[n - 1]]) }
/** 이제 할 차례인 모험: 열려 있고 아직 마치지 않은 첫 번째 (모두 마쳤으면 -1) */
export const nextUp = (done: boolean[]) => ADV_ORDER.find((i) => !done[i] && openAt(i, done)) ?? -1
/** 놀이터를 뛰어다니는 아이 i 가 길 위의 a 에서 있는 자리 (꽃밭 둘레의 동그라미, 잔디밭의 8 자, 남쪽 잔디의 물결) */
/** 꽃밭 둘레를 도는 아이의 길 (술래잡기) */
export const runnerAt = (a: number): [number, number] => [497 + 13 * Math.cos(a), -1 + 13 * Math.sin(a)]

// ── 도시 ── (맨 뒤에 더한다: 앞의 번호와 난수 순서를 건드리지 않는다)
/** 도시에서 오를 수 있는 큰 것들 (그림은 City.tsx): 가로등, 가로수, 소화전, 버려진 캔, 고깔 */
export const CITY_POSTS = [
  { kind: 'lamp', x: 400, z: -2, h: 46, r: 0.9, top: 0.9 },
  { kind: 'tree', x: 422, z: -2, h: 30, r: 2.4, top: 2.4 },
  { kind: 'hydrant', x: 438, z: -3, h: 7, r: 1.5, top: 1.2 },
  { kind: 'can', x: 410, z: -24.5, h: 5.6, r: 1.6, top: 1.6 },
  { kind: 'cone', x: 431, z: 0.4, h: 9, r: 0.5, top: 0.5, r0: 2.2 },
] as { kind: string; x: number; z: number; h: number; r: number; top: number; r0?: number }[]
export const FIRST_CITY = PLANTS.length
for (const c of CITY_POSTS) PLANTS.push({ kind: 'post', x: c.x, z: c.z, h: height(c.x, c.z) + c.h, sr: c.r, tr: c.top, sway: 0, ph: 0, r0: c.r0 })
// 담 밑 화단과 보도 틈, 가로수 밑, 길 건너 화단의 풀과 꽃
for (const [k, x, z, t, col] of [
  ['pot', 396, -26, 6.5], ['pot', 418, -26, 7.5], ['pot', 436, -26, 6],
  ['flower', 389, -27, 4.6, 0], ['flower', 403, -27.5, 5.4, 3], ['flower', 426, -27, 5, 1], ['grass', 407, -25, 4.4], ['grass', 429, -25.5, 4], ['dandelion', 412, -27.5, 3.6], ['leaf', 441, -27, 1.5],
  ['dandelion', 394, -14, 3.2], ['grass', 415, -9, 3.4], ['dandelion', 433, -17, 3], ['grass', 404, -19, 3],
  ['grass', 419, -4, 4.2], ['grass', 425, -1, 3.8], ['dandelion', 421, 0.6, 3.4], ['flower', 408, -3, 4.4, 4],
  ['flower', 392, 26, 5.2, 2], ['flower', 400, 27, 5.8, 0], ['flower', 409, 25.5, 5, 5], ['flower', 418, 27, 6.2, 1], ['flower', 427, 26, 5.4, 3], ['flower', 436, 27, 5, 4],
  ['grass', 396, 25, 4.6], ['grass', 414, 27.5, 4.2], ['leaf', 423, 25, 1.6], ['dandelion', 441, 26, 3.6],
] as [PlantKind, number, number, number, number?][]) PLANTS.push(plant(k, x, z, t, col === undefined ? {} : { color: PETALS[col] }))
/** 도시의 숨을 곳: 화단의 풀포기 */
const CITY_COVER = [{ x: 400, z: -26, r: 2.6 }, { x: 428, z: -26, r: 2.6 }, { x: 422, z: -2, r: 3.2 }, { x: 405, z: 26, r: 2.8 }, { x: 432, z: 26, r: 2.8 }]
for (const c of CITY_COVER) { COVER.push(c); for (let i = 0; i < 200; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * c.r; BLADES.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, h: 1.8 + rnd() * 1.6, lean: rnd(), dark: 0.6 + rnd() * 0.4 }) } }
// 먹이: 화단의 진딧물 (길 건너에 가장 많다)
for (const [cx, cz] of [[398, -27], [420, -27.5], [438, -27], [421, -3], [394, 26], [404, 27], [413, 26], [422, 27], [431, 26], [440, 27]]) for (let i = 0; i < 3; i++) APHIDS.push({ x: cx + Math.cos(i * 2.1 + cx) * 0.9, z: cz + Math.sin(i * 2.1 + cx) * 0.9 })
// 도시의 파리: 버려진 캔 둘레, 보도, 길 건너 화단
export const CITY_FLY_FROM = FLY_SPOTS.length
FLY_SPOTS.push([ground(412, -22), ground(406, -24), ground(414, -26)], [ground(398, -12), ground(424, -4), ground(436, -20)], [ground(398, 24.5), ground(416, 24.5), ground(434, 25)])

// ── 거인들의 놀이터 ── (맨 뒤에 더한다. 그림은 Playground.tsx)
/** 위에 설 수 있고 밑으로 들어갈 수 있는 판: 미끄럼틀 마루, 모래밭의 삽, 벤치, 그네 가로대. 밑(under 아래)에는 손도 채집망도 닿지 않는다 */
export interface Deck { x0: number; x1: number; z0: number; z1: number; top: number; under: number }
/** lip: 미끄럼대 끝의 평평한 자락 (x2 에서 lip 만큼) */
export const SLIDE = { x0: 546, x1: 553, x2: 579, z: 2.6, top: PG_G + 20, low: PG_G + 1.3, lip: 1.8 }
export const SWING = { x: 599, z: 10, top: PG_G + 34, len: 26, seats: [-4.5, 4.5] }
export const SEESAW = { x0: 498, x1: 512, z0: 20, z1: 23.6, y0: PG_G + 0.5, y1: PG_G + 7 }
export const PG_BENCH = { x0: 628, x1: 638, z0: -4, z1: 4 }
export const SHOVEL = { x0: 531.5, x1: 539, z0: -11, z1: -7.6 }
export const DECKS: Deck[] = [
  { x0: SLIDE.x0, x1: SLIDE.x1, z0: -3, z1: 3, top: SLIDE.top, under: SLIDE.top - 0.8 },
  { ...SHOVEL, top: PG_G + 2.5, under: PG_G + 2.1 },
  { ...PG_BENCH, top: PG_G + 9.3, under: PG_G + 8.5 },
  { x0: SWING.x - 0.8, x1: SWING.x + 0.8, z0: -SWING.z, z1: SWING.z, top: SWING.top + 0.6, under: SWING.top - 0.6 },
  { x0: SLIDE.x2, x1: SLIDE.x2 + SLIDE.lip, z0: -SLIDE.z, z1: SLIDE.z, top: SLIDE.low, under: SLIDE.low - 0.2 },
]
/** 비탈: 미끄럼대(올라서면 미끄러져 내려간다)와 시소. x0 에서 y0, x1 에서 y1 */
export interface Ramp { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number; slide: number }
export const RAMPS: Ramp[] = [
  { x0: SLIDE.x1, x1: SLIDE.x2, z0: -SLIDE.z, z1: SLIDE.z, y0: SLIDE.top, y1: SLIDE.low, slide: 11 },
  { ...SEESAW, slide: 0 },
]
export const rampY = (r: Ramp, x: number) => r.y0 + (r.y1 - r.y0) * Math.max(0, Math.min(1, (x - r.x0) / (r.x1 - r.x0)))
/** 그네 자리 i 의 지금 위치 (앞뒤로 흔들린다) */
export function seatAt(i: number, t: number) {
  const th = 0.5 * Math.sin(t * 1.25 + i * 2.2)
  return { x: SWING.x + SWING.len * Math.sin(th), y: SWING.top - SWING.len * Math.cos(th), z: SWING.seats[i], th }
}
/** 모래성: 가운데 성채와 네 귀퉁이의 탑 (모두 벽을 타고 오른다) */
export const CASTLE = { x: 526, z: 4, r: 3.4, h: 5, towers: [[-4, -4], [4, -4], [-4, 4], [4, 4]], th: 8.5, tr: 1.2 }
export const PG_BUCKET = { x: 520, z: -8, r: 2.9, h: 5 }
export const PG_POSTS = [
  { kind: 'tree', x: 634, z: -17, h: 30, r: 2.4, top: 2.4 },
  { kind: 'lamp', x: 607, z: 23, h: 44, r: 0.9, top: 0.9 },
] as { kind: string; x: number; z: number; h: number; r: number; top: number }[]
export const FIRST_PG = PLANTS.length
PLANTS.push(post(CASTLE.x, CASTLE.z, PG_G + CASTLE.h, CASTLE.r, CASTLE.r, CASTLE.r + 0.5))
for (const [dx, dz] of CASTLE.towers) PLANTS.push(post(CASTLE.x + dx, CASTLE.z + dz, PG_G + CASTLE.th, CASTLE.tr, CASTLE.tr, CASTLE.tr + 0.25))
OBST.push(PG_BUCKET); PLANTS.push(post(PG_BUCKET.x, PG_BUCKET.z, PG_G + 5.4, PG_BUCKET.r, PG_BUCKET.r, 2.2))
// 미끄럼틀: 사다리 기둥 둘(마루 높이까지)과 마루를 받치는 기둥 둘
for (const z of [-2.4, 2.4]) { PLANTS.push(post(SLIDE.x0 - 0.5, z, SLIDE.top, 0.4, 0.75)); PLANTS.push(post(SLIDE.x1 - 0.4, z * 1.2, SLIDE.top - 0.8, 0.4, 0.4)) }
// 그네 기둥, 벤치 다리, 나무와 가로등
for (const z of [-SWING.z, SWING.z]) PLANTS.push(post(SWING.x, z, SWING.top + 0.6, 0.6, 0.8, 0.7))
for (const sx of [0, 1]) for (const sz of [-1, 1]) PLANTS.push(post(sx ? PG_BENCH.x1 + 0.6 : PG_BENCH.x0 - 0.6, sz * 3.6, PG_G + 9.3, 0.5, 0.9, 0.6))
for (const c of PG_POSTS) PLANTS.push(post(c.x, c.z, PG_G + c.h, c.r, c.top))
for (const [k, x, z, t, col] of [
  ['flower', 484, -6, 5, 0], ['flower', 488, 4, 5.6, 1], ['flower', 495, -10, 6.5, 2], ['flower', 499, -4, 7.5, 3], ['flower', 503, 2, 8.5, 4], ['flower', 507, -8, 7, 5], ['flower', 510, 6, 6, 0], ['flower', 497, 10, 5.5, 1], ['flower', 505, 14, 6.2, 2], ['flower', 492, 16, 5, 3],
  ['grass', 478, 8, 4.5], ['grass', 481, -12, 4], ['grass', 476, -5, 3.6], ['leaf', 486, 12, 1.6], ['leaf', 501, -16, 1.5], ['dandelion', 490, -16, 3.6], ['dandelion', 509, -18, 3.4],
  ['grass', 568, -8, 4], ['grass', 588, 20, 4.2], ['grass', 602, -20, 4], ['dandelion', 572, 22, 3.4], ['leaf', 583, -6, 1.6], ['flower', 560, 8, 6, 4], ['flower', 594, -24, 5.5, 5],
  ['flower', 630, 12, 5.5, 0], ['flower', 636, 16, 6, 3], ['flower', 644, -6, 5, 1], ['flower', 646, 8, 6, 2], ['leaf', 642, 14, 1.6], ['grass', 648, -14, 4.6], ['grass', 631, -8, 4],
] as [PlantKind, number, number, number, number?][]) PLANTS.push(plant(k, x, z, t, col === undefined ? {} : { color: PETALS[col] }))
/** 놀이터의 풀숲 (숨을 곳이자, 잡혔다 풀려나면 돌아오는 쉼터) */
export const PG_COVER = [{ x: 480, z: -11, r: 3.2 }, { x: 486, z: 15, r: 3 }, { x: 494, z: -19, r: 3 }, { x: 510, z: 13, r: 3 }, { x: 544, z: -21, r: 3.2 }, { x: 562, z: 17, r: 3.2 }, { x: 586, z: -13, r: 3.2 }, { x: 604, z: 19, r: 3 }, { x: 632, z: 19, r: 3 }, { x: 646, z: 0, r: 4.5 }]
for (const c of PG_COVER) { COVER.push(c); for (let i = 0; i < 200; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * c.r; BLADES.push({ x: c.x + Math.cos(a) * r, z: c.z + Math.sin(a) * r, h: 1.9 + rnd() * 1.7, lean: rnd(), dark: 0.6 + rnd() * 0.4 }) } }
for (const [cx, cz] of [[478, 2], [498, -6], [506, 10], [566, -10], [632, 14], [646, -10]]) for (let i = 0; i < 3; i++) APHIDS.push({ x: cx + Math.cos(i * 2.1 + cx) * 0.9, z: cz + Math.sin(i * 2.1 + cx) * 0.9 })
FLY_SPOTS.push([ground(519, 10), ground(536, 11), ground(543, -12)], [ground(634, 0), ground(640, 10), ground(629, -12)])

// ── 놀이터의 사람들 ── (PHASE 2.5)
/** 사람이 지나갈 수 없는 자리: 미끄럼틀, 그네가 흔들리는 자리, 시소, 벤치, 모래성, 양동이, 삽, 나무, 가로등 */
export const PG_SOLID = [
  { x0: 544.4, x1: 580, z0: -3.2, z1: 3.2 },
  { x0: 585.5, x1: 612.5, z0: -11, z1: 11 },
  { x0: SEESAW.x0 - 1, x1: SEESAW.x1 + 1, z0: SEESAW.z0 - 0.4, z1: SEESAW.z1 + 0.4 },
  { x0: PG_BENCH.x0 - 1.2, x1: PG_BENCH.x1 + 1.2, z0: PG_BENCH.z0 - 1.4, z1: PG_BENCH.z1 + 3.4 },
  { x0: CASTLE.x - 5.4, x1: CASTLE.x + 5.4, z0: CASTLE.z - 5.4, z1: CASTLE.z + 5.4 },
  { x0: PG_BUCKET.x - 3, x1: PG_BUCKET.x + 3, z0: PG_BUCKET.z - 3, z1: PG_BUCKET.z + 3 },
  { x0: SHOVEL.x0, x1: SHOVEL.x1 + 5, z0: SHOVEL.z0, z1: SHOVEL.z1 },
  ...PG_POSTS.map((c) => ({ x0: c.x - c.r, x1: c.x + c.r, z0: c.z - c.r, z1: c.z + c.r })),
]
/** 사람(몸 반지름 m)이 (x, z) 에 서려 할 때 설 수 있는 가장 가까운 자리. hit = 막혀서 밀려났다, tx/tz = 벽을 따라 도는 방향 */
export function pgPush(x: number, z: number, m: number) {
  let hit = false, tx = 0, tz = 0, r = -1
  for (let n = 0; n < 2; n++) for (let i = 0; i < PG_SOLID.length; i++) {
    const q = PG_SOLID[i]
    const ax = q.x0 - m, bx = q.x1 + m, az = q.z0 - m, bz = q.z1 + m
    if (x <= ax || x >= bx || z <= az || z >= bz) continue
    const l = x - ax, rr = bx - x, d = z - az, u = bz - z, mn = Math.min(l, rr, d, u)
    hit = true; r = i
    if (mn === l) { x = ax; tx = 0; tz = 1 } else if (mn === rr) { x = bx; tx = 0; tz = 1 } else if (mn === d) { z = az; tx = 1; tz = 0 } else { z = bz; tx = 1; tz = 0 }
  }
  return { x, z, hit, tx, tz, r }
}
/** 시소가 기운 정도 (-1 ~ 1): 양 끝에서 잠깐 머문다. 양수면 x1 쪽이 올라간다 */
export const seesawTilt = (t: number) => Math.tanh(2.4 * Math.sin(t * 0.85)) / Math.tanh(2.4)
/** 미끄럼틀 타는 아이가 걷는 길: 미끄럼대 끝에서 틀을 돌아 사다리 앞으로 */
export const SLIDER_PATH: [number, number][] = [[SLIDE.x2 + 3, 0], [SLIDE.x2 + 3, 7.5], [SLIDE.x0 - 5, 7.5], [SLIDE.x0 - 4.2, 0]]
/** 공놀이 하는 자리 (미끄럼틀 남쪽 잔디밭) */
export const BALL_FIELD = { x0: 549, x1: 591, z0: -25, z1: -8 }
/** 아이들이 노는 자리: 모래성을 쌓는 아이, 꽃을 들여다보는 아이, 곤충을 찾아 잔디밭을 도는 아이 */
export const BUILD_SPOTS: [number, number][] = [[CASTLE.x + 9.5, CASTLE.z], [PG_BUCKET.x + 7, PG_BUCKET.z + 1]]
export const FLOWER_SPOTS: [number, number][] = [[491, 0], [501, -9], [507, 10], [499, 6]]
export const NET_BEAT: [number, number][] = [[572, 10], [582, 18], [606, 16], [617, 4], [606, -16], [594, -22]]
/** 벤치에 앉은 어른의 두 발 (디디고 있는 신발은 벽이다) */
export const BENCH_FEET: [number, number][] = [[631.7, PG_BENCH.z1 + 3.2], [634.3, PG_BENCH.z1 + 3.2]]
// ── 사람의 몸 ── (맨 뒤에 더한다) 사람은 움직이는 기둥이다: 뚫고 지나갈 수 없고, 줄기처럼 붙잡고 오를 수 있다.
// 자리와 키는 world 가 걸음마다 옮긴다 (없는 사람은 h 가 땅 밑이라 닿지 않는다)
export const PEOPLE_MAX = 18
/** PLANTS 의 i 번이 사람의 몸인가 (그 뒤로는 작은 맵의 식물과 바위가 붙는다) */
export const isPerson = (i: number) => i >= FIRST_PERSON && i < FIRST_PERSON + PEOPLE_MAX
export const FIRST_PERSON = PLANTS.length
for (let i = 0; i < PEOPLE_MAX; i++) PLANTS.push({ id: 'person', kind: 'post', x: -999, z: 0, h: -999, sr: 1.9, tr: 2.1, sway: 0, ph: 0 })
/** 어른의 크기: 놀이터의 어른은 아이의 1.7배, 도시의 어른은 사마귀 눈에 건물만 하다 (신발 길이가 SHOE.len) */
export const ADULT_PG = 1.7, ADULT_CITY = 3.6

// ── 놀이터의 배치 ── 스테이지마다 놀이 기구가 놓인 자리가 다르다
/**
 * 배치: 미끄럼틀·그네는 동서로(slide, swing = x 로 옮기는 거리), 모래성·양동이·삽·시소는 [x, z] 로 옮긴다.
 * ballZ1 = 공놀이 자리의 북쪽 끝, net = 채집망 아이가 도는 자리, jar = 채집통 자리
 */
export interface Layout { slide: number; swing: number; castle: [number, number]; bucket: [number, number]; shovel: [number, number]; seesaw: [number, number]; ballZ1: number; net: [number, number][]; jar: [number, number]; netLo: number }
export const LAYOUTS: Record<LayId, Layout> = {
  // A: 모래밭 → 미끄럼틀 → 그네 (처음의 배치)
  A: { slide: 0, swing: 0, castle: [0, 0], bucket: [0, 0], shovel: [0, 0], seesaw: [0, 0], ballZ1: -8, net: NET_BEAT.map((s) => [...s] as [number, number]), jar: [566, 12], netLo: 566 },
  // B: 그네가 먼저, 미끄럼틀이 산책로 앞에
  B: { slide: 30, swing: -39, castle: [0, 0], bucket: [0, 0], shovel: [0, 0], seesaw: [0, 0], ballZ1: -13, net: [[556, 17], [570, 20], [600, 16], [617, 6], [604, -17], [590, -22]], jar: [580, 15], netLo: 548 },
  // C: 모래밭이 뒤집히고(성은 남쪽, 양동이·삽은 북쪽) 시소가 남쪽 끝으로
  C: { slide: 0, swing: 0, castle: [2, -9], bucket: [-1, 16], shovel: [-3, 18], seesaw: [0, -43.6], ballZ1: -8, net: NET_BEAT.map((s) => [...s] as [number, number]), jar: [566, 12], netLo: 566 },
  // D: B 와 C 를 함께
  D: { slide: 30, swing: -39, castle: [2, -9], bucket: [-1, 16], shovel: [-3, 18], seesaw: [0, -43.6], ballZ1: -13, net: [[556, 17], [570, 20], [600, 16], [617, 6], [604, -17], [590, -22]], jar: [580, 15], netLo: 548 },
}
const BASE = { slide: { ...SLIDE }, swingX: SWING.x, seesaw: { ...SEESAW }, castle: { x: CASTLE.x, z: CASTLE.z }, bucket: { x: PG_BUCKET.x, z: PG_BUCKET.z }, shovel: { ...SHOVEL }, pl: PLANTS.slice(FIRST_PG, FIRST_PG + 12).map((p) => ({ x: p.x, z: p.z })) }
export const layout = { id: 'A' as LayId }
/** 놀이 기구를 그 배치대로 옮긴다: 모양(Playground.tsx)과 물리(기둥, 판, 비탈, 사람이 못 지나가는 자리)가 모두 이 수치를 읽는다 */
export function applyLayout(id: LayId) {
  const l = LAYOUTS[id]
  layout.id = id
  Object.assign(SLIDE, { x0: BASE.slide.x0 + l.slide, x1: BASE.slide.x1 + l.slide, x2: BASE.slide.x2 + l.slide })
  SWING.x = BASE.swingX + l.swing
  Object.assign(SEESAW, { x0: BASE.seesaw.x0 + l.seesaw[0], x1: BASE.seesaw.x1 + l.seesaw[0], z0: BASE.seesaw.z0 + l.seesaw[1], z1: BASE.seesaw.z1 + l.seesaw[1] })
  CASTLE.x = BASE.castle.x + l.castle[0]; CASTLE.z = BASE.castle.z + l.castle[1]
  PG_BUCKET.x = BASE.bucket.x + l.bucket[0]; PG_BUCKET.z = BASE.bucket.z + l.bucket[1]
  Object.assign(SHOVEL, { x0: BASE.shovel.x0 + l.shovel[0], x1: BASE.shovel.x1 + l.shovel[0], z0: BASE.shovel.z0 + l.shovel[1], z1: BASE.shovel.z1 + l.shovel[1] })
  // 기둥: 성채, 탑 넷, 양동이, 미끄럼틀 기둥 넷, 그네 기둥 둘 (FIRST_PG 부터 이 차례로 들어 있다)
  BASE.pl.forEach((b, i) => { const p = PLANTS[FIRST_PG + i], [dx, dz] = i < 5 ? l.castle : i === 5 ? l.bucket : i < 10 ? [l.slide, 0] : [l.swing, 0]; p.x = b.x + dx; p.z = b.z + dz })
  Object.assign(DECKS[0], { x0: SLIDE.x0, x1: SLIDE.x1 }); Object.assign(DECKS[1], SHOVEL); Object.assign(DECKS[3], { x0: SWING.x - 0.8, x1: SWING.x + 0.8 }); Object.assign(DECKS[4], { x0: SLIDE.x2, x1: SLIDE.x2 + SLIDE.lip })
  Object.assign(RAMPS[0], { x0: SLIDE.x1, x1: SLIDE.x2 }); Object.assign(RAMPS[1], { x0: SEESAW.x0, x1: SEESAW.x1, z0: SEESAW.z0, z1: SEESAW.z1 })
  Object.assign(PG_SOLID[0], { x0: SLIDE.x0 - 1.6, x1: SLIDE.x2 + 1 }); Object.assign(PG_SOLID[1], { x0: SWING.x - 13.5, x1: SWING.x + 13.5 })
  Object.assign(PG_SOLID[2], { x0: SEESAW.x0 - 1, x1: SEESAW.x1 + 1, z0: SEESAW.z0 - 0.4, z1: SEESAW.z1 + 0.4 })
  Object.assign(PG_SOLID[4], { x0: CASTLE.x - 5.4, x1: CASTLE.x + 5.4, z0: CASTLE.z - 5.4, z1: CASTLE.z + 5.4 })
  Object.assign(PG_SOLID[5], { x0: PG_BUCKET.x - 3, x1: PG_BUCKET.x + 3, z0: PG_BUCKET.z - 3, z1: PG_BUCKET.z + 3 })
  Object.assign(PG_SOLID[6], { x0: SHOVEL.x0, x1: SHOVEL.x1 + 5, z0: SHOVEL.z0, z1: SHOVEL.z1 })
  BUILD_SPOTS.splice(0, 2, [CASTLE.x + 9.5, CASTLE.z], [PG_BUCKET.x + 7, PG_BUCKET.z + 1])
  SLIDER_PATH.splice(0, 4, [SLIDE.x2 + 3, 0], [SLIDE.x2 + 3, 7.5], [SLIDE.x0 - 5, 7.5], [SLIDE.x0 - 4.2, 0])
  BALL_FIELD.z1 = l.ballZ1
  NET_BEAT.splice(0, NET_BEAT.length, ...l.net.map((s) => [...s] as [number, number]))
}

// ── 무당벌레 배지 ── 스테이지마다 세 개, 언제나 같은 자리다. ① 가는 길에서 보인다 ② 오르거나 날거나 뛰어야 닿는다 ③ 숨은 곳이거나 위험한 곳이다
// 자리는 부를 때마다 셈한다: 놀이 기구는 배치에 따라 옮겨 다니고, 그네·시소·나뭇잎 배는 움직인다. [x, y, z] 의 y 는 세상의 높이
// 위치는 처음부터 알려 주지 않는다: 이름은 찾은 뒤에, 못 찾은 것은 넓은 범위의 힌트(hint)만 보여 준다
export interface Badge { name: string; hint: string; at: (t: number) => [number, number, number] }
/** 땅 위 */
const low = (name: string, hint: string, x: () => number, z: () => number, up = 1): Badge => ({ name, hint, at: () => [x(), height(x(), z()) + up, z()] })
/** 기둥·꽃의 꼭대기 (흔들리면 같이 흔들린다) */
const tip = (name: string, hint: string, i: () => number): Badge => ({ name, hint, at: (t) => { const p = PLANTS[i()], [ox, oz] = swayAt(p, t); return [p.x + ox, p.h + 1, p.z + oz] } })
/** 줄기의 옆: k = 땅에서 꼭대기까지의 비율, side = 어느 쪽 (x 로 1 이면 해 뜨는 쪽) */
const stem = (name: string, hint: string, i: () => number, k: number, side: number): Badge => ({ name, hint, at: () => { const p = PLANTS[i()], g = height(p.x, p.z); return [p.x + side * (p.sr + 0.9), g + (p.h - g) * k, p.z] } })
const fixed = (x: number, z: number, n = PLANTS.findIndex((p) => p.x === x && p.z === z)) => () => n
/** 저장에 쓰는 스테이지 ID (ADVENTURES 의 번호 차례). 표시하는 번호나 이름이 바뀌어도 이것은 바꾸지 않는다 */
export const STAGE_IDS = ['playground.s05', 'sunflower.s05', 'storm.s05', 'stream.s05', 'city.s05', 'night.s05', 'playground.s01', 'playground.s02', 'playground.s03', 'playground.s04', ...FIELD_INFO.map(([id]) => id)]
/** 배지 ID: 스테이지 ID + a(쉬움)·b(보통)·c(숨김) */
export const badgeId = (adv: number, i: number) => `${STAGE_IDS[adv]}.${'abc'[i]}`
/** ADVENTURES 의 번호마다 배지 셋 */
export const BADGES: Record<number, [Badge, Badge, Badge]> = {
  6: [low('모래밭 입구', '모래밭으로 들어가는 쪽', () => 511, () => 5), tip('양동이 위', '모래 놀이 장난감 위', () => FIRST_PG + 5), tip('모래성 뒤편의 탑', '모래성의 높은 곳', () => FIRST_PG + 4)],
  7: [low('사다리 아래', '오르는 곳의 밑', () => SLIDE.x0 - 3, () => -4.5), { name: '미끄럼대 중간', hint: '미끄러져 내려오는 길', at: () => { const x = (SLIDE.x1 + SLIDE.x2) / 2; return [x, rampY(RAMPS[0], x) + 1, 0] } }, { name: '그네의 높은 가로대', hint: '놀이터에서 아주 높은 가로대', at: () => [SWING.x, SWING.top + 1.6, 0] }],
  8: [low('꽃밭 가장자리', '산책로를 건너면 나오는 꽃', () => 629, () => 12), { name: '벤치 등받이 앞', hint: '어른이 앉은 곳의 위', at: () => [PG_BENCH.x0 + 1.4, PG_G + 10.4, PG_BENCH.z0 + 1] }, low('벤치 아래 깊은 틈', '벤치 밑의 구석', () => PG_BENCH.x1 - 0.8, () => PG_BENCH.z0 + 0.4)],
  9: [low('시소 손잡이 아래', '오르내리는 놀이 기구 곁', () => (SEESAW.x0 + SEESAW.x1) / 2, () => SEESAW.z1 + 2.4), { name: '움직이는 그네 자리', hint: '흔들리는 빈자리', at: (t) => { const p = seatAt(1, t); return [p.x, p.y + 1, p.z] } }, tip('큰 나무 꼭대기', '놀이터에서 가장 큰 나무', fixed(634, -17))],
  0: [low('잔디밭 꽃 가장자리', '잔디밭에 핀 꽃 곁', () => 561.5, () => 9.5), low('채집망 구역의 낮은 풀', '채집망을 든 아이가 도는 곳', () => 590, () => 16), tip('산책로 너머 숨은 꽃밭', '산책로 건너편의 꽃 위', fixed(636, 16))],
  1: [low('낮은 해바라기 밑', '첫 해바라기 둘레', () => 144.5, () => -6), tip('중간 전망대', '언덕 가운데의 꽃 위', fixed(158, -4)), stem('가장 높은 꽃의 뒷면', '가장 높은 꽃의 줄기', () => plantOf('crown'), 0.72, 1)],
  2: [low('첫 번째 쉼터', '첫 버섯 밑', () => 93.4, () => -6), { name: '높은 버섯 갓', hint: '버섯 위쪽', at: () => [104, MUSHROOMS[2].top + 1, 8] }, low('버섯 뒤편의 틈', '마지막 버섯 뒤', () => 115.5, () => 7)],
  3: [{ name: '상류 바위', hint: '개울의 첫 돌', at: () => { const p = PLANTS.find((q) => q.kind === 'stone')!; return [p.x, p.h + 1, p.z] } }, low('중간 쉼터', '두 개울 사이의 풀숲', () => 222, () => 7), { name: '흘러가는 나뭇잎', hint: '물 위를 떠다니는 것', at: (t) => [boatX(t, BOATS[1].ph), height(234, BOATS[1].z) + 2.25, BOATS[1].z] }],
  4: [low('건물 앞 꽃밭', '건물 앞 화단', () => 400, () => -24), tip('소화전 위', '길가의 빨간 것 위', fixed(438, -3)), tip('길가의 높은 나무', '가로수의 높은 곳', fixed(422, -2))],
  5: [low('큰 나무뿌리', '가장 큰 나무의 밑', () => 288.5, () => 7), { name: '거미줄 사이', hint: '거미줄이 늘어선 곳', at: () => [276, height(276, -5.4) + 1.2, -5.4] }, stem('별빛이 보이는 줄기', '가장 큰 나무의 줄기', () => plantOf('tree'), 0.6, 1)],
}
/** 찾은 배지의 수 (bits = 찾은 것을 1, 2, 4 로 더한 값) */
export const badgeCount = (bits = 0) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1)

// ── 작은 맵 ── 스테이지를 시작할 때 세상에 올리고, 다른 것을 시작하면 내린다
/** 여기부터가 작은 맵의 식물과 기둥 */
export const FIRST_FIELD = PLANTS.length
const BASE_COVER = COVER.length, BASE_CAPS = MUSHROOMS.length
const hash = (x: number, z: number) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return (v - Math.floor(v)) * 6.28 }
const SPEC: Record<PlantKind, [number, number, number]> = { twig: [0.16, 0.5, 0], grass: [0.13, 0.5, 0.25], leaf: [0.1, 1.3, 0.08], pot: [2.6, 2.6, 0], flower: [0.13, 1.05, 0.22], dandelion: [0.1, 0.8, 0.3], stone: [0.01, 1.05, 0], tree: [3, 3.6, 0], post: [0.3, 0.6, 0] }
/** 작은 맵의 식물, 바위(와 나무, 기둥), 버섯 대. 세상의 자리로 바꿔 놓는다. 이 차례 그대로 PLANTS 의 뒤에 붙는다 */
export interface FieldThing extends Plant { glow?: boolean; rock?: number; sink?: boolean; h0: number }
const things = (f: Field): FieldThing[] => {
  const g = (x: number, z: number) => f.ground(x, z)
  return [
    ...(f.plants ?? []).map((p): FieldThing => { const [sr, tr, sway] = SPEC[p.k], h = g(p.x, p.z) + p.t; return { id: p.id, kind: p.k, x: FX + p.x, z: p.z, h, h0: h, sr: p.sr ?? sr, tr: p.tr ?? tr, sway: p.sway ?? sway, ph: hash(p.x, p.z), color: p.c === undefined ? undefined : PETALS[p.c], glow: p.glow } }),
    ...(f.rocks ?? []).map((r, i): FieldThing => { const h = g(r.x, r.z) + r.h; return { id: r.id, kind: 'post', x: FX + r.x, z: r.z, h, h0: h, sr: r.ghost === 'trunk' ? r.r : r.r * (r.ghost ? 1 : 0.94), tr: r.r * (r.ghost ? 1 : 0.96) + (r.r < 0.6 ? 0.25 : 0), sway: 0, ph: 0, r0: r.ghost === 'trunk' ? r.r * 1.18 : r.ghost ? undefined : r.r * 1.06, rock: i, sink: r.sink } }),
    ...fieldCaps(f).map((m): FieldThing => ({ kind: 'post', x: m.x, z: m.z, h: m.top, h0: m.top, sr: 0.26 * m.r, tr: 0.7, sway: 0, ph: 0, r0: 0.34 * m.r })),
  ]
}
/** 버섯 갓 (MUSHROOMS 와 같은 모양) */
export const fieldCaps = (f: Field) => (f.caps ?? []).map((c) => { const under = f.ground(c.x, c.z) + c.h; return { x: FX + c.x, z: c.z, r: c.r, sy: 1, under, top: under + c.r * 0.55 } })
export const FIELD_THINGS: Record<string, FieldThing[]> = Object.fromEntries(Object.entries(FIELDS).map(([id, f]) => [id, things(f)]))
export function loadField(id?: string) {
  PLANTS.length = FIRST_FIELD; COVER.length = BASE_COVER; MUSHROOMS.length = BASE_CAPS
  land.f = id ? FIELDS[id] : null; land.id = id ?? ''
  if (!id || !land.f) return
  for (const t of FIELD_THINGS[id]) { t.h = t.h0; PLANTS.push(t) }
  for (const [x, z, r] of land.f.cover ?? []) COVER.push({ x: FX + x, z, r })
  MUSHROOMS.push(...fieldCaps(land.f))
}
/** 움직이는 발판의 지금 자리 [x, y, z] */
export const raftAt = (r: Raft, t: number): [number, number, number] => { const [x, z, y] = r.at(t); return [FX + x, y ?? r.y, z] }
/** 물속인가 (물의 높이, 아니면 undefined) */
export function waterAt(x: number, z: number) { if (x < FAR && land.f?.water) for (const w of land.f.water) if (w.wet(x - FX, z)) return w; return undefined }
Object.keys(FIELDS).forEach((id) => {
  const f = FIELDS[id], T = FIELD_THINGS[id], of = (i: string) => T.find((t) => t.id === i)!
  BADGES[STAGE_IDS.indexOf(id)] = f.badges.map((b): Badge => {
    const p = b.p
    return { name: b.name, hint: b.hint, at: (t) => {
      if (p[0] === 'low') return [FX + p[1], f.ground(p[1], p[2]) + (p[3] ?? 1), p[2]]
      if (p[0] === 'abs') return [FX + p[1], p[2], p[3]]
      if (p[0] === 'raft') { const [x, y, z] = raftAt(f.rafts![p[1]], t); return [x, y + 1, z] }
      const pl = of(p[1]), [ox, oz] = swayAt(pl, t)
      if (p[0] === 'tip') return [pl.x + ox, pl.h + 1, pl.z + oz]
      const g = f.ground(pl.x - FX, pl.z), k = p[2]
      return [pl.x + ox * k + p[3] * (pl.sr + 0.9), g + (pl.h - g) * k, pl.z + oz * k]
    } }
  }) as [Badge, Badge, Badge]
})

// ── 작은 맵의 먹이 ──
/** 작은 맵의 진딧물 자리 수 (APHIDS 의 맨 뒤). 맵을 바꿀 때마다 그 맵의 자리로 옮긴다 */
export const FIELD_PREY = 42, FIRST_PREY = APHIDS.length
for (let i = 0; i < FIELD_PREY; i++) APHIDS.push({ x: -9999, z: 0 })
const BARE: Paint[] = ['road', 'curb', 'lane', 'stripe']
/** 작은 맵 곳곳의 진딧물 무리 [x, z, 높이?] (맵 안의 자리). 길을 따라 16 마다 좌우를 번갈아, 물·찻길·비탈·기둥은 피한다. 물뿐인 곳은 징검돌 위에 둔다 */
export function fieldPrey(id: string): [number, number, number?][] {
  const f = FIELDS[id], T = FIELD_THINGS[id], out: [number, number, number?][] = []
  const ok = (x: number, z: number) => {
    if (Math.abs(z) > f.wid - 2 || f.water?.some((w) => w.wet(x, z))) return false
    for (const [p, w] of f.paint?.(x, z) ?? []) if (BARE.includes(p) && w > 0.3) return false
    if (Math.hypot(f.ground(x + 0.5, z) - f.ground(x - 0.5, z), f.ground(x, z + 0.5) - f.ground(x, z - 0.5)) > 0.8) return false
    if (Math.hypot(x - f.start[0], z - f.start[1]) < 6 || Math.hypot(x - f.goal.x, z - f.goal.z) < f.goal.r + 3) return false
    return !T.some((t) => Math.hypot(t.x - FX - x, t.z - z) < t.sr + 1.6)
  }
  let side = 1
  for (let x = 10; x < f.len - 4 && out.length < FIELD_PREY / 3; x += 16, side = -side)
    find: for (const dx of [0, 4, -4, 7]) for (const k of [0.3, 0.12, 0.5, -0.12, -0.3, 0.7, -0.5, 0]) {
      const z = side * k * f.wid
      if (ok(x + dx, z)) { out.push([x + dx, z]); break find }
      // 땅이 없으면 그 둘레의 넓적한 돌 위에
      if (dx === 7 && k === 0) { const r = f.rocks?.find((q) => !q.sink && !q.ghost && q.r >= 1.2 && q.h < 4 && Math.abs(q.x - x) < 8 && !out.some((o) => Math.hypot(o[0] - q.x, o[1] - q.z) < 6)); if (r) out.push([r.x, r.z, f.ground(r.x, r.z) + r.h]) }
    }
  return out
}
