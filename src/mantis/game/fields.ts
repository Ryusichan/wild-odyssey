// 모험 2~6 지역의 1~4 스테이지: 스테이지마다 땅·식물·위험이 따로 있는 작은 맵.
// 여기에는 자료만 있다 (level.ts 가 세상에 올리고, fieldsim.ts 가 움직이고, Field.tsx 가 그린다).
// 자리는 모두 맵 안의 자리다: x 는 0 ~ len (동쪽으로 간다), z 는 -wid ~ wid. 높이 y 는 세상의 높이.
import type { PlantKind } from './level'

export type Paint = 'path' | 'soil' | 'sand' | 'mud' | 'moss' | 'tile' | 'road' | 'curb' | 'lane' | 'wood' | 'stripe'
export interface FPlant { k: PlantKind; x: number; z: number; t: number; id?: string; c?: number; tr?: number; sr?: number; sway?: number; /** 밤에 빛난다 */ glow?: boolean }
/** 바위: 기둥처럼 밀고 들어가 오른다. h = 땅(물속이면 바닥)에서의 높이. sink = 오래 서 있으면 가라앉는 돌 */
export interface Rock { x: number; z: number; r: number; h: number; id?: string; moss?: boolean; sink?: boolean; ghost?: 'stump' | 'trunk' | 'post' | 'table' | 'pole' }
/** 네모난 판: 위에 서고 밑으로 들어간다 */
export interface Plate { k: 'log' | 'root' | 'branch' | 'curb' | 'seat' | 'slab' | 'tube' | 'petal' | 'wheel'; x0: number; x1: number; z0: number; z1: number; top: number; under: number }
/** 둥근 판 */
export interface Pad { k: 'lily' | 'shelf' | 'table' | 'base' | 'saddle'; x: number; z: number; r: number; top: number; under: number }
/** 버섯: h = 갓 밑까지의 높이. 떨어지면 튀어 오르고 밑은 비를 막는다 */
export interface Cap { x: number; z: number; r: number; h: number; glow?: boolean }
/** 움직이는 발판. at 은 [x, z] 또는 [x, z, y] */
export interface Raft { k: 'leaf' | 'lily' | 'twig'; r: number; at: (t: number) => number[]; y: number }
export interface Water { y: number; wet: (x: number, z: number) => boolean; /** 그림: 네모난 물 [x0, x1, z0, z1] */ box: [number, number, number, number]; /** 흐르는 쪽 (그림) */ flow?: [number, number] }
/** 바람: off 초 쉬고 on 초 분다 (불기 1.2초 전부터 잎이 날린다). ax, az 는 미는 힘 */
export interface Gust { x0: number; x1: number; z0: number; z1: number; ax: number; az: number; on: number; off: number; ph?: number }
export interface Lift { x: number; z: number; r: number; top: number }
/** 거미줄: y = 가운데의 높이(땅에서). x 쪽으로 가는 길을 막는다 */
export interface Web { x: number; z: number; r: number; y: number }
/** z 쪽으로 지나가는 바퀴: tracks = 바퀴가 구르는 x. every 초마다 한 대. 신호가 있으면 사람 신호에 멈춘다 */
export interface Lane { k: 'bike' | 'car'; tracks: number[]; dir: 1 | -1; v: number; every: number; ph: number; w: number }
/** 앉은 사람의 발: 가끔 들었다가 쿵 디딘다 */
export interface Tap { x: number; z: number; face: number; every: number; ph: number }
export interface FBadge { name: string; hint: string; p: ['low', number, number, number?] | ['abs', number, number, number] | ['tip', string] | ['stem', string, number, number] | ['raft', number] }
export interface Field {
  kind: 'sun' | 'stream' | 'storm' | 'city' | 'night'
  len: number; wid: number
  ground: (x: number, z: number) => number
  paint?: (x: number, z: number) => [Paint, number][]
  start: [number, number]
  /** 도착: 이 둘레(r)에 선다. y 는 그 자리의 높이(없으면 땅). dry = 비를 피한 곳이어야 한다 */
  goal: { x: number; z: number; y?: number; r: number; dry?: boolean }
  badges: [FBadge, FBadge, FBadge]
  plants?: FPlant[]; rocks?: Rock[]; plates?: Plate[]; pads?: Pad[]; caps?: Cap[]; rafts?: Raft[]
  water?: Water[]; /** 물 위의 안개: 나는 힘이 이만큼 빨리 준다 */ mist?: number
  /** 걸음을 늦추는 진흙 (1 = 그대로) */
  wade?: (x: number, z: number) => number
  cover?: [number, number, number][]
  bees?: [number, number, number][]
  gusts?: Gust[]; lifts?: Lift[]; webs?: Web[]; frogs?: [number, number][]
  fish?: [number, number, number][]
  rain?: 1 | 2
  birds?: boolean
  guide?: { path: [number, number, number][]; rest?: number; bug?: boolean }
  walk?: { z0: number; z1: number; x0: number; x1: number; n: number }
  lanes?: Lane[]; signal?: { x: number; z: number; h: number }[]; taps?: Tap[]; sitters?: [number, number, 1 | -1][]
  /** 잠든 새 */
  sleeper?: { x: number; y: number; z: number; r: number }
  /** 그림만 있는 것들: 빛나는 버섯 [x, z, 크기], 반딧불이 떼, 가장자리의 나무 [x, z, 굵기] */
  lamps?: [number, number, number][]
  swarm?: [number, number][]
  trunks?: [number, number, number][]
  decor?: 'wall' | 'cafe' | 'bike' | 'cross'
}

const ss = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const bell = (d: number, w: number) => Math.exp(-((d / w) ** 2))
const roll = (x: number, z: number, k = 0.22) => 0.5 + k * Math.sin(x * 0.19 + 1) * Math.cos(z * 0.16) + k * 0.6 * Math.sin(x * 0.07 - z * 0.11)
/** 벼랑: cx 에서 rise 만큼 오른다. rz 둘레만 완만한 비탈이라 걸어서 오른다 */
const cliff = (x: number, z: number, cx: number, rise: number, rz: number, w = 4.5) => { const k = 1.1 + 9 * bell(z - rz, w); return rise * ss(x, cx - k, cx + k) }
/** 둔덕 줄기: x0~x1 에 걸쳐 z = c 를 따라 솟은 벽 (걸어서는 넘지 못한다) */
const ridge = (x: number, z: number, x0: number, x1: number, c: number, h: number, w = 2.2) => h * (1 - ss(Math.abs(z - c), w * 0.35, w)) * ss(x, x0 - 1.4, x0 + 0.6) * (1 - ss(x, x1 - 0.6, x1 + 1.4))
/** z 쪽으로 뻗은 벽 */
const wall = (x: number, z: number, z0: number, z1: number, c: number, h: number, w = 2.2) => ridge(z, x, z0, z1, c, h, w)
/** 꺾인 길 위에서 1, 길에서 w 만큼 벗어나면 0 */
const line = (x: number, z: number, pts: [number, number][], w: number) => {
  let best = 1e9
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)))
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
  }
  return 1 - ss(best, w * 0.6, w * 1.3)
}
const fl = (x: number, z: number, t: number, c = 0, o: Partial<FPlant> = {}): FPlant => ({ k: 'flower', x, z, t, c, ...o })
const sun = (x: number, z: number, t: number, o: Partial<FPlant> = {}): FPlant => ({ k: 'flower', x, z, t, c: 1, tr: 2.1, sr: 0.3, sway: 0.25, ...o })
const gr = (x: number, z: number, t: number, o: Partial<FPlant> = {}): FPlant => ({ k: 'grass', x, z, t, ...o })
const lf = (x: number, z: number, t: number, tr = 1.3, o: Partial<FPlant> = {}): FPlant => ({ k: 'leaf', x, z, t, tr, sr: 0.08 + tr * 0.035, ...o })
const dn = (x: number, z: number, t: number): FPlant => ({ k: 'dandelion', x, z, t })
/** 물속 바닥: 물이면(wet 1) deep 만큼 깊다 */
const bed = (h: number, wet: number, deep = 1.7) => h - deep * wet
const isle = (x: number, z: number, cx: number, cz: number, r: number) => 1 - ss(Math.hypot(x - cx, z - cz), r - 1, r + 0.8)

// ── 2. 해바라기 언덕 ─────────────────────────────────────
const sun1: Field = {
  kind: 'sun', len: 100, wid: 26, start: [4, 0], goal: { x: 90, z: 0, y: 16.3, r: 3.4 },
  ground: (x, z) => roll(x, z) + 2.2 * ss(x, 28, 38) + 2.6 * ss(x, 58, 70) + 1.6 * ss(Math.abs(z), 14, 26),
  paint: (x, z) => [['path', line(x, z, [[0, 0], [16, -4], [34, 3], [54, -1], [74, 3], [90, 0]], 2)]],
  plants: [
    // 낮은 꽃에서 높은 꽃으로 이어지는 길
    fl(12, 3, 3.2, 0), fl(17, -1, 3.8, 1), fl(22, 4, 4.4, 2, { tr: 1.3 }), fl(27, 0, 5, 3), fl(33, -4, 5, 4), fl(38, 1, 5.5, 5, { tr: 1.3 }), fl(43, 5, 6, 0),
    fl(48, 0, 6.5, 1), fl(54, -4, 7.5, 2, { tr: 1.4 }), fl(60, 1, 7, 3), fl(66, 5, 7.5, 4), fl(72, 0, 8.5, 5, { tr: 1.4 }), fl(79, -3, 9.5, 0, { tr: 1.5 }),
    fl(90, 0, 11, 4, { id: 'goal', tr: 3.4, sr: 0.42, sway: 0.15 }),
    dn(18, -9, 3.4), fl(50, -14, 11, 3, { id: 'high', tr: 2.1, sr: 0.3 }), lf(76, 13, 6, 2.4, { id: 'wide' }),
    fl(10, -13, 3.6, 5), fl(28, 12, 4.4, 1), fl(36, -14, 4.8, 0), fl(58, 13, 6, 4), fl(64, -12, 5.2, 5), fl(84, 14, 5, 2),
    gr(8, 9, 4), gr(40, 14, 4.6), gr(70, -16, 5), lf(24, -6, 1.6), lf(46, 10, 1.7), lf(62, -6, 1.8), dn(44, -8, 3.8), dn(82, -12, 4),
  ],
  cover: [[26, -12, 3], [56, 9, 3], [80, 8, 2.8]],
  badges: [
    { name: '민들레 옆', hint: '홀씨를 단 꽃 곁', p: ['low', 18, -7.4] },
    { name: '높은 꽃잎 위', hint: '길에서 벗어난 키 큰 꽃', p: ['tip', 'high'] },
    { name: '넓은 잎의 뒷면', hint: '큰 잎이 만든 그늘', p: ['stem', 'wide', 0.78, 1] },
  ],
}
const sun2Wall = (x: number, z: number) => Math.max(
  ridge(x, z, 26, 46, -7, 6), ridge(x, z, 53, 84, -7, 6), ridge(x, z, 26, 40, 7, 6), ridge(x, z, 47, 80, 7, 6),
  wall(x, z, -7, 7, 80, 6), wall(x, z, 7, 17, 70, 5.5), ridge(x, z, 91, 108, 5, 5), ridge(x, z, 90, 108, 24, 5), wall(x, z, 14, 24, 89, 5),
)
const sun2: Field = {
  kind: 'sun', len: 112, wid: 28, start: [4, 0], goal: { x: 100, z: 15, r: 3 },
  ground: (x, z) => roll(x, z, 0.18) + sun2Wall(x, z) + 1.2 * ss(x, 84, 92),
  paint: (x, z) => [['path', line(x, z, [[0, 0], [24, 0], [48, -1], [50, -8], [57, -15], [74, -16], [87, -8], [87, 7], [92, 10], [100, 15]], 1.7)], ['moss', 0.7 * ss(sun2Wall(x, z), 1, 3)]],
  plants: [
    fl(12, -4, 4.2, 2, { id: 'first', tr: 1.4 }), fl(57, -18, 6.5, 3, { id: 'rest', tr: 1.6, sr: 0.2 }),
    fl(20, 4, 3.4, 0), fl(30, 3, 4, 4), fl(38, -3, 4.4, 5), fl(60, 0, 5, 1), fl(70, 2, 5.4, 0), fl(34, 14, 4.6, 1), fl(46, 18, 5, 3), fl(56, 12, 4.6, 4), fl(76, 14, 5, 5),
    fl(66, -13, 4.8, 0), fl(80, -20, 5.2, 4), fl(94, 11, 4, 0), fl(98, 20, 5, 1), fl(104, 11, 4.6, 3), fl(105, 18, 5.4, 5), fl(96, 17, 3.6, 2), sun(32, -16, 8), sun(88, -20, 9), sun(22, 20, 8),
    gr(14, 12, 4.6), gr(42, -14, 4.4), gr(91, -2, 4), dn(26, -13, 3.8), dn(62, 13, 3.6), lf(52, 14, 1.8, 1.6), lf(84, 0, 1.7, 1.5), lf(16, -14, 1.7, 1.5),
  ],
  plates: [{ k: 'petal', x0: 62.2, x1: 67, z0: 18.4, z1: 23, top: 2.9, under: 2.5 }],
  rocks: [{ x: 61.4, z: 18.2, r: 0.9, h: 2 }, { x: 67.3, z: 23.4, r: 0.9, h: 2 }, { x: 44, z: 3.4, r: 1.2, h: 1.6, moss: true }],
  cover: [[36, -18, 3], [74, -21, 3], [52, 20, 3]],
  guide: { path: [[12, -4, 5.6], [22, 0, 2.2], [36, -1, 2.2], [48, -1, 2.6], [50, -9, 2.6], [57, -18, 7.9], [72, -16, 2.4], [86, -9, 2.6], [87, 5, 2.8], [92, 10, 2.8], [100, 15, 3]], rest: 5 },
  birds: true,
  badges: [
    { name: '나비가 떠난 꽃', hint: '여행을 시작하는 꽃', p: ['tip', 'first'] },
    { name: '나비가 쉬어 간 꽃', hint: '안내자가 잠시 앉는 자리', p: ['tip', 'rest'] },
    { name: '꽃잎에 가린 비밀 입구', hint: '나비가 가지 않은 갈림길', p: ['low', 64.6, 20.7, 0.9] },
  ],
}
const BEDS: [number, number, number][] = [[34, 0, 7], [59, -13, 6.5], [60, 10, 6], [82, -2, 6.5]]
const sun3: Field = {
  kind: 'sun', len: 112, wid: 26, start: [4, 0], goal: { x: 106, z: 0, r: 3.2 },
  ground: (x, z) => roll(x, z, 0.12) + 6.5 * ss(x, 87, 103),
  paint: (x, z) => [
    ['path', Math.max(line(x, z, [[0, 0], [18, 0], [24, 17], [46, 17], [50, 0], [56, -2], [70, -2], [72, 18], [92, 14], [106, 0]], 1.8), line(x, z, [[18, 0], [24, -17], [44, -16], [50, 0]], 1.5))],
    ['soil', 0.8 * Math.max(...BEDS.map(([a, b, r]) => 1 - ss(Math.hypot(x - a, z - b), r * 0.8, r * 1.1)))],
  ],
  plants: [
    fl(34, 0, 7, 3, { tr: 1.9, sr: 0.22 }), fl(31, 3.5, 5, 0), fl(37.5, -3, 5.4, 4), fl(37, 3.6, 4.6, 5), fl(59, -13, 7.5, 2, { tr: 1.9, sr: 0.22 }), fl(56, -10, 5, 1), fl(62, -16, 5.4, 0),
    fl(60, 10, 8, 4, { tr: 1.9, sr: 0.24 }), fl(57, 12.5, 5, 3), fl(63, 8, 5.2, 5), fl(82, -2, 8, 0, { tr: 2, sr: 0.24 }), fl(79, -5, 5.4, 1), fl(85, 1, 5, 2),
    fl(46, -21, 5, 5, { id: 'small' }), fl(12, 8, 3.6, 2), fl(14, -9, 3.8, 1), fl(22, 11, 4, 0), fl(24, -10, 4.2, 3), fl(48, 9, 4.4, 4), fl(70, 22, 4.6, 0), fl(94, 10, 4.4, 5), fl(96, -11, 4.8, 3),
    gr(8, 14, 4.4), gr(40, 20, 4.8), gr(76, 12, 4.4), gr(90, -16, 5), lf(20, -4, 1.6), lf(52, -5, 1.8), lf(73, 6, 1.8), dn(28, 20, 3.6), dn(68, -20, 3.8), dn(100, 8, 3.2),
  ],
  rocks: [{ x: 68.4, z: 13.4, r: 1.5, h: 2.6, moss: true }, { x: 10.5, z: 5.4, r: 0.7, h: 0.9 }, { x: 10.5, z: -5.4, r: 0.7, h: 0.9 }, { x: 45, z: 4.6, r: 1, h: 1.4 }, { x: 50, z: -8, r: 1.2, h: 1.7, moss: true }, { x: 74, z: -10, r: 1.3, h: 1.8 }, { x: 90.5, z: 5, r: 1, h: 1.4 }],
  cover: [[26, 17, 3], [46, -17, 3], [73, 17, 3]],
  bees: [[34, 0, 8], [59, -13, 7.5], [60, 10, 7], [82, -2, 7.5]],
  badges: [
    { name: '화단 입구', hint: '정원으로 들어가는 길가', p: ['low', 10.5, 8] },
    { name: '벌이 없는 작은 꽃', hint: '조용한 구석의 꽃 위', p: ['tip', 'small'] },
    { name: '벌들 건너편 바위 뒤', hint: '벌이 가장 좋아하는 꽃의 반대쪽', p: ['low', 70.8, 14.6, 0.9] },
  ],
}
const sun4: Field = {
  kind: 'sun', len: 116, wid: 26, start: [4, 4], goal: { x: 107, z: 0, r: 3.4 },
  ground: (x, z) => roll(x, z, 0.16) + cliff(x, z, 27, 4.2, -13) + cliff(x, z, 56, 5, 13) + cliff(x, z, 90, 5.6, -11),
  paint: (x, z) => [
    ['path', line(x, z, [[0, 4], [14, -8], [27, -13], [40, -6], [46, 10], [56, 13], [70, 6], [80, -10], [90, -11], [100, -4], [107, 0]], 1.8)],
    ['sand', 0.75 * Math.max(...[[27, -13], [56, 13], [90, -11]].map(([c, r]) => (1 - ss(Math.abs(x - c), 1, 3)) * (1 - bell(z - r, 5))))],
  ],
  plants: [
    sun(42, -13, 9, { id: 'sway', sway: 1 }), sun(36, 8, 8, { sway: 0.9 }), sun(64, -8, 9, { sway: 1 }), sun(72, 14, 8.5, { sway: 0.9 }), sun(100, 12, 7, { sway: 0.6 }), lf(82, 15, 12, 2.2, { id: 'sail', sway: 0.5 }),
    fl(10, -4, 3.8, 0), fl(16, 8, 4.4, 2, { sway: 0.5 }), fl(21, -2, 4.6, 4, { sway: 0.5 }), fl(48, -2, 5, 3, { sway: 0.7 }), fl(60, 20, 5, 5, { sway: 0.6 }), fl(78, -2, 5.6, 1, { sway: 0.7 }), fl(96, -16, 5, 0, { sway: 0.6 }),
    gr(12, -15, 4.8, { sway: 0.6 }), gr(50, 18, 5, { sway: 0.7 }), gr(86, 4, 4.8, { sway: 0.7 }), dn(18, 16, 3.8), dn(44, 4, 4), dn(74, -16, 4), dn(104, 7, 3.4),
  ],
  rocks: [{ x: 38, z: -5, r: 1.8, h: 3.2 }, { x: 50, z: 7.5, r: 1.7, h: 3 }, { x: 45, z: 16, r: 1.4, h: 2.4, moss: true }, { x: 66, z: 8.5, r: 1.9, h: 3.4 }, { x: 74, z: 0, r: 2, h: 3.6 }, { x: 82, z: -8, r: 1.7, h: 3, moss: true }, { x: 99, z: -6, r: 1.6, h: 2.6 }],
  cover: [[20, 12, 3], [46, -19, 3], [70, -20, 3]],
  gusts: [{ x0: 31, x1: 53, z0: -26, z1: 26, ax: -13, az: 3, on: 3.2, off: 3.6 }, { x0: 60, x1: 87, z0: -26, z1: 26, ax: -15, az: -4, on: 3.4, off: 3.2, ph: 2 }],
  lifts: [{ x: 22.5, z: 6, r: 2.6, top: 9 }, { x: 51, z: -6, r: 2.6, top: 10 }, { x: 78.5, z: 12, r: 2.8, top: 15 }],
  badges: [
    { name: '언덕 아래', hint: '오르기 전의 조용한 자리', p: ['low', 12, 13] },
    { name: '흔들리는 해바라기', hint: '바람에 크게 흔들리는 꽃', p: ['tip', 'sway'] },
    { name: '하늘에 걸린 잎', hint: '상승기류가 데려다주는 높은 잎', p: ['tip', 'sail'] },
  ],
}

// ── 4. 개울 ─────────────────────────────────────────────
const st1Wet = (x: number) => ss(x, 25.4, 27) * (1 - ss(x, 77, 78.6))
const stream1: Field = {
  kind: 'stream', len: 104, wid: 26, start: [5, 0], goal: { x: 94, z: 0, r: 3.4 },
  ground: (x, z) => bed(roll(x, z, 0.1), st1Wet(x) * (1 - isle(x, z, 52, -8, 6))),
  paint: (x, z) => [['sand', Math.max(ss(x, 20, 26) * (1 - ss(x, 27, 30)), isle(x, z, 52, -8, 5), ss(x, 74, 77) * (1 - ss(x, 79, 84)))], ['path', line(x, z, [[0, 0], [14, -2], [25, -6]], 1.6)]],
  water: [{ y: 0, wet: (x, z) => x > 26 && x < 78 && Math.hypot(x - 52, z + 8) > 5.65, box: [25, 79, -46, 46], flow: [0, 0.5] }], mist: 3,
  rafts: [
    { k: 'leaf', r: 1.9, y: 0.15, at: (t) => [36.8 + 7.6 * Math.sin(t * 0.42), -6] }, { k: 'leaf', r: 1.9, y: 0.15, at: (t) => [67.6 + 7.6 * Math.sin(t * 0.42 + 1), -9] },
    { k: 'leaf', r: 2.3, y: 0.15, at: (t) => [52 + 22.6 * Math.sin(t * 0.17 + 2), 11] },
    { k: 'leaf', r: 1.4, y: 0.12, at: (t) => [44 + Math.sin(t * 0.3) * 1.5, ((t * 1.1) % 72) - 36] }, { k: 'leaf', r: 1.3, y: 0.12, at: (t) => [60 + Math.cos(t * 0.25) * 1.5, ((t * 0.9 + 30) % 72) - 36] },
  ],
  rocks: [
    ...[29, 33.2, 37.4, 41.6, 45.8, 50, 54.2, 58.4, 62.6, 66.8, 71, 75].map((x, i) => ({ x, z: -21 + (i % 2) * 1.4, r: 1.15, h: 1.9 + (i % 3) * 0.12 })),
    { x: 53.6, z: -9.6, r: 1.5, h: 2.6, moss: true }, { x: 20, z: 12, r: 1.4, h: 1.6 }, { x: 84, z: -12, r: 1.6, h: 1.8, moss: true },
  ],
  plants: [fl(10, -8, 4, 0), fl(16, 8, 4.4, 1), fl(84, 8, 4.6, 3), fl(90, -7, 5, 4), fl(98, 10, 5, 2), gr(22, -10, 4.6), gr(23, 6, 4.2), gr(81, 3, 4.6), gr(80, -16, 4.4), gr(49, -5, 3.8), lf(8, 6, 1.6), lf(96, -10, 1.7, 1.5), dn(14, -14, 3.6), dn(100, 2, 3.4)],
  cover: [[16, -18, 3], [84, 14, 3]],
  badges: [
    { name: '출발 물가', hint: '배를 기다리는 모래톱', p: ['low', 21.5, 15] },
    { name: '큰 나뭇잎 위', hint: '가장 느리고 큰 배', p: ['raft', 2] },
    { name: '작은 섬의 바위 뒤', hint: '물 한가운데', p: ['low', 55, -12, 0.9] },
  ],
}
const st2Wet = (x: number, z: number) => ss(x, 13.4, 15) * (1 - ss(x, 89, 90.6)) * (1 - isle(x, z, 44, -4, 3.4))
const stream2: Field = {
  kind: 'stream', len: 104, wid: 26, start: [4, 0], goal: { x: 96, z: 0, r: 3.2 },
  ground: (x, z) => bed(roll(x, z, 0.1), st2Wet(x, z)),
  paint: (x, z) => [['sand', Math.max(ss(x, 9, 14), isle(x, z, 44, -4, 3)) * (1 - ss(x, 91, 95))], ['path', line(x, z, [[0, 0], [13, 0]], 1.6)]],
  water: [{ y: 0, wet: (x, z) => x > 14 && x < 90 && Math.hypot(x - 44, z + 4) > 3.1, box: [13, 91, -46, 46], flow: [0, 0.9] }], mist: 3,
  rocks: [
    ...([[17, 0], [21.2, 2.5], [25.6, 3.4], [30, 1.6], [34.4, -1.4], [38.6, -3.4]] as const).map(([x, z], i) => ({ x, z, r: 1.35, h: 1.8 + (i % 2) * 0.3, id: i ? undefined : 'one' })),
    ...([[64.6, -3], [68.8, -0.6], [73, 1.8], [77.4, 1.2], [81.8, -1], [86.2, -0.6]] as const).map(([x, z], i) => ({ x, z, r: 1.35, h: 2 - (i % 2) * 0.3 })),
    // 지름길: 오래 서 있으면 가라앉는 돌
    ...([[47, 2.8], [50.8, 5], [55, 5.6], [59.2, 4.6], [62.4, 2]] as const).map(([x, z]) => ({ x, z, r: 0.95, h: 1.7, sink: true })),
    { x: 57, z: -12.4, r: 2.5, h: 5, moss: true }, { x: 60, z: -8, r: 1.1, h: 1.9 }, { x: 61.2, z: -13.2, r: 1.15, h: 1.8, id: 'back', moss: true }, { x: 26, z: -14, r: 2, h: 2.4 }, { x: 74, z: 14, r: 2.2, h: 3, moss: true },
  ],
  plates: [{ k: 'log', x0: 46.4, x1: 61.4, z0: -5, z1: -2.8, top: 1.7, under: 0.1 }],
  plants: [fl(7, 7, 4, 2), fl(9, -8, 4.4, 4), gr(11.5, 4, 4.4), gr(12, -5, 4), fl(94, 9, 4.6, 0), fl(98, -8, 5, 1), gr(92, -5, 4.6), gr(92.5, 5, 4.2), lf(6, -13, 1.7, 1.5), dn(100, 6, 3.6)],
  cover: [[8, 14, 3], [97, 14, 3]],
  badges: [
    { name: '첫 징검돌', hint: '물을 건너는 첫걸음', p: ['tip', 'one'] },
    { name: '쓰러진 통나무', hint: '물 위에 누운 것', p: ['abs', 54, 2.7, -3.9] },
    { name: '이끼 바위 뒤', hint: '가장 큰 바위가 가린 곳', p: ['tip', 'back'] },
  ],
}
const st3Wet = (x: number) => ss(x, 15.4, 17) * (1 - ss(x, 83, 84.6))
const stream3: Field = {
  kind: 'stream', len: 100, wid: 26, start: [4, 0], goal: { x: 92, z: 0, r: 3.2 },
  ground: (x, z) => bed(roll(x, z, 0.1), st3Wet(x)),
  paint: (x, z) => [['mud', 0.7 * (ss(x, 11, 16) * (1 - ss(x, 86, 91)))], ['path', line(x, z, [[0, 0], [15, -2]], 1.6)]],
  water: [{ y: 0, wet: (x) => x > 16 && x < 84, box: [15, 85, -46, 46] }], mist: 3,
  pads: ([[19.6, -3, 2.1], [24.8, 0, 2.2], [30, 3, 2], [45.6, -3.4, 2.2], [56, -2.4, 2.3], [73, 2, 2.2], [78.6, 0.4, 2.2], [36, -14, 2], [62, 14, 2.2], [26, 12, 1.8]] as const).map(([x, z, r]) => ({ k: 'lily' as const, x, z, r, top: 0.16, under: 0 })),
  rafts: [{ k: 'lily', r: 2, y: 0.18, at: (t) => [37.8 + 3.6 * Math.sin(t * 0.5), -0.4 - 2.6 * Math.sin(t * 0.5)] }, { k: 'lily', r: 2, y: 0.18, at: (t) => [64.6 + 4.2 * Math.sin(t * 0.45 + 1), 0] }],
  rocks: [{ x: 50.6, z: 1.6, r: 1.6, h: 2, id: 'safe' }, ...[19.4, 23.6, 27.8, 32, 36.2, 40.4, 44.6, 48.8, 53, 57.2, 61.4, 65.6, 69.8, 74, 78.2, 82].map((x, i) => ({ x, z: 19.6 + (i % 2) * 1.5, r: 1.2, h: 1.9 + (i % 3) * 0.14, moss: i % 3 === 0 }))],
  fish: [[31, 0, 7], [50, -3, 8], [68, 1, 7.5]],
  plants: [fl(9, -11, 4.4, 3), fl(7, 8, 4, 0), gr(13, 6, 4.8), gr(13.5, -7, 4.6), gr(14, 14, 5), gr(86, 7, 4.8), gr(86, -6, 4.6), fl(92, -9, 4.8, 4), fl(95, 8, 5, 1), lf(6, -5, 1.6), dn(97, -4, 3.4)],
  cover: [[10, 17, 3], [91, 15, 3]],
  badges: [
    { name: '물가의 꽃', hint: '연못에 들어가기 전', p: ['low', 10.6, -11] },
    { name: '움직이는 연잎', hint: '떠다니는 초록 접시', p: ['raft', 0] },
    { name: '물고기 한가운데의 돌', hint: '그림자가 오지 못하는 자리', p: ['tip', 'safe'] },
  ],
}
const st4Fall = (x: number, z: number) => cliff(x, z, 56, -10.4, -19, 4)
const stream4: Field = {
  kind: 'stream', len: 108, wid: 26, start: [5, -9], goal: { x: 98, z: 0, r: 3.2 },
  ground: (x, z) => roll(x, z, 0.1) + 10.6 + st4Fall(x, z) - 1.8 * (1 - ss(Math.abs(z), 4.2, 5.6)) * ss(x, 8, 10) * (1 - ss(x, 56, 57)) - 1.6 * (1 - ss(Math.abs(z), 8.2, 9.8)) * ss(x, 56.6, 58) * (1 - ss(x, 78, 80)),
  paint: (x, z) => [
    ['sand', Math.max((1 - ss(Math.abs(z), 5.6, 8)) * ss(x, 6, 10) * (1 - ss(x, 54, 58)), (1 - ss(Math.abs(z), 9, 12)) * ss(x, 57, 60) * (1 - ss(x, 82, 86)))],
    ['path', line(x, z, [[4, -10], [40, -14], [54, -19], [68, -18], [84, -10], [98, 0]], 1.7)], ['soil', 0.7 * (1 - ss(Math.abs(x - 56), 1, 2.4)) * (1 - bell(z + 19, 5))],
  ],
  water: [
    { y: 10.5, wet: (x, z) => x < 55.6 && x > 9 && Math.abs(z) < 5.05, box: [8.5, 56, -5.4, 5.4], flow: [4, 0] },
    { y: 0.1, wet: (x, z) => x > 57.2 && x < 79 && Math.abs(z) < 9.1, box: [56.4, 80, -9.8, 9.8], flow: [1, 0] },
  ], mist: 2,
  // 급류를 타는 큰 잎: 폭포에서 떨어져 웅덩이를 건너고, 다시 상류에서 내려온다
  rafts: [0, 1, 2].map((i) => ({
    k: 'leaf' as const, r: i ? 1.8 : 2.1, y: 0.15, at: (t: number) => {
      const u = (t + i * 6) % 18, x = u < 9 ? 11 + u * 4.8 : u < 10 ? 54.2 + (u - 9) * 4.6 : 58.8 + Math.min(1, (u - 10) / 7) * 17.5
      const y = u < 9.2 ? 10.65 : u < 10 ? 10.65 - 10.4 * ((u - 9.2) / 0.8) ** 2 : 0.25
      return [x, Math.sin(u * 0.9 + i * 2) * 1.6 * (u < 9 ? 1 : 0.6), y]
    },
  })),
  rocks: [{ x: 24, z: -7.4, r: 1.3, h: 1.8 }, { x: 38, z: 7, r: 1.5, h: 2.2, moss: true }, { x: 60, z: 10.8, r: 1.1, h: 2.4, moss: true }, { x: 72, z: 11.6, r: 1.5, h: 2, moss: true }, { x: 64, z: -11.4, r: 1.4, h: 1.8 }, { x: 88, z: 6, r: 1.3, h: 1.6 }, { x: 27, z: -4, r: 0.9, h: 2.6 }, { x: 42, z: 3.9, r: 0.9, h: 2.6 }],
  plates: [{ k: 'slab', x0: 57, x1: 62, z0: 11.6, z1: 17, top: 5, under: 4 }],
  plants: [
    fl(8, -15, 4, 0), fl(18, 11, 4.4, 1), fl(34, -18, 4.6, 3), fl(48, 12, 4.4, 4), gr(14, -8, 4.4), gr(20, 8, 4.2), gr(46, -9, 4.4), gr(70, -13, 5), gr(82, 8, 4.8), fl(86, -8, 5, 2), fl(94, 8, 5, 5), fl(102, -7, 5.4, 0),
    lf(30, 13, 1.8, 1.6), lf(90, -15, 1.8, 1.6), dn(40, 16, 3.6), dn(76, 18, 3.6),
  ],
  cover: [[26, -18, 3], [74, -18, 3]],
  badges: [
    { name: '급류의 물가', hint: '물살이 시작되는 곳', p: ['low', 13.5, 8.4] },
    { name: '떠내려가는 큰 잎', hint: '폭포로 달려가는 것', p: ['raft', 0] },
    { name: '폭포 옆의 틈', hint: '물보라에 가린 낮은 곳', p: ['low', 59, 14.4, 1] },
  ],
}

// ── 3. 빗방울 폭풍 ───────────────────────────────────────
const storm1: Field = {
  kind: 'storm', len: 94, wid: 24, start: [4, 0], goal: { x: 84, z: 0, r: 3.4, dry: true },
  ground: (x, z) => roll(x, z, 0.2) + 1.4 * ss(Math.abs(z), 14, 24) - 0.7 * bell(Math.hypot(x - 39, (z + 9) * 0.8), 5) - 0.6 * bell(Math.hypot(x - 62, (z - 12) * 0.9), 5),
  paint: (x, z) => [['path', line(x, z, [[0, 0], [14, 2], [24, -3], [34, 3], [45, -2], [56, 3], [67, -1], [84, 0]], 1.8)], ['mud', 0.8 * Math.max(bell(Math.hypot(x - 39, (z + 9) * 0.8), 5), bell(Math.hypot(x - 62, (z - 12) * 0.9), 5))]],
  wade: (x, z) => (Math.hypot(x - 39, (z + 9) * 0.8) < 5 || Math.hypot(x - 62, (z - 12) * 0.9) < 5 ? 0.6 : 1),
  plants: [
    lf(14, 2, 3, 2.2), lf(24, -3, 3.2, 2.3), lf(34, 3, 3.4, 2.5), lf(45, -2, 3.2, 2.4), lf(56, 3, 3.6, 2.5), lf(67, -1, 3.8, 2.6), lf(84, 0, 7, 4.4, { id: 'goal', sr: 0.42, sway: 0.1 }), lf(20, -11, 2.4, 1.8), lf(66, -14, 8, 2.6, { id: 'deep' }), lf(50, 13, 3, 2.1), lf(74, 11, 3.2, 2.2),
    fl(46, 9, 5.5, 3, { id: 'dew', tr: 1.4 }), fl(10, -7, 4, 0), fl(29, 10, 4.6, 4), fl(38, -15, 5, 2), fl(60, -8, 5, 5), fl(78, -10, 5, 1),
    gr(18, 8, 4.4), gr(31, -9, 4.6), gr(52, -12, 5), gr(71, 5, 4.8), gr(76, -4, 4.2), dn(8, 8, 3.2), dn(54, -18, 3.6),
  ],
  caps: [{ x: 41, z: 8, r: 1.9, h: 2.6 }, { x: 58, z: -4.4, r: 1.6, h: 2.2 }],
  cover: [[28, 15, 3], [64, 7, 2.8]],
  rain: 1,
  badges: [
    { name: '작은 잎 아래', hint: '비를 피하기 좋은 낮은 잎', p: ['low', 21, -11, 0.8] },
    { name: '이슬 맺힌 꽃', hint: '빗방울이 구르는 꽃 위', p: ['tip', 'dew'] },
    { name: '깊은 잎의 뒷면', hint: '비에 젖지 않는 높은 잎', p: ['stem', 'deep', 0.82, 1] },
  ],
}
const DRY2: [number, number][] = [[20, 14], [50, 18], [84, 13]]
const storm2: Field = {
  kind: 'storm', len: 106, wid: 24, start: [4, 2], goal: { x: 96, z: 0, y: 9.4, r: 4.7 },
  ground: (x, z) => roll(x, z, 0.16) - 0.5 * ss(x, 20, 26) * (1 - ss(x, 82, 88)),
  paint: (x, z) => [['mud', 0.85 * ss(x, 18, 26) * (1 - ss(x, 82, 89)) * (1 - 0.8 * line(x, z, DRY2, 1.6))], ['path', Math.max(line(x, z, [[0, 2], [18, 4], [20, 14]], 1.6), 0.8 * line(x, z, DRY2, 1.5))]],
  wade: (x, z) => (x > 21 && x < 86 && line(x, z, DRY2, 1.6) < 0.3 ? 0.5 : 1),
  plants: [
    // 풀 꼭대기로 이어지는 길
    ...([[13, -2, 4], [19, 1, 4.8], [25, -2, 5.6], [31, 1, 6.2], [36.5, -2.5, 7], [42, 1, 7.6], [48, -4, 9], [54, 0, 8.4], [60, 3, 9], [66, 0, 9.6], [72, -3, 9.4], [78, 0, 9.8], [84.5, 1, 10]] as const).map(([x, z, t]) => gr(x, z, t, { tr: 1.05, sr: 0.16, sway: 0.65, id: x === 48 ? 'mid' : undefined })),
    lf(74, 12, 12, 1.9, { id: 'flag', sway: 0.9 }), gr(15, 10, 3.4), gr(38, -14, 6, { sway: 0.6 }), gr(58, -13, 7, { sway: 0.6 }), gr(30, 11, 5, { sway: 0.5 }), gr(64, 16, 6, { sway: 0.6 }),
    fl(9, -7, 4, 0), fl(46, 16, 5, 3), lf(8, 8, 2, 1.6), lf(34, 15, 2.8, 2), lf(56, 18, 3, 2.1), lf(80, 13.5, 3, 2),
  ],
  rocks: [{ x: 96, z: 0, r: 5, h: 9, moss: true }, { x: 89, z: -8, r: 2, h: 3.2 }, { x: 92.4, z: -7, r: 1.8, h: 6 }, { x: 24, z: 8, r: 1.4, h: 1.5 }, { x: 52, z: -10, r: 1.6, h: 1.8, moss: true }],
  cover: [[14, 13, 2.8], [44, 19.5, 2.6], [78, 18, 3]],
  gusts: [{ x0: 22, x1: 88, z0: -24, z1: 24, ax: 0, az: 11, on: 2.2, off: 4.2 }],
  rain: 1,
  badges: [
    { name: '낮은 풀잎', hint: '폭풍이 시작되는 풀밭', p: ['low', 16.2, 10] },
    { name: '흔들리는 줄기', hint: '길 한가운데 풀의 허리', p: ['stem', 'mid', 0.5, 1] },
    { name: '깃발처럼 나부끼는 잎', hint: '풀밭에서 가장 높은 잎', p: ['tip', 'flag'] },
  ],
}
const s3Dry = (x: number, z: number) => Math.max(line(x, z, [[16, 12], [30, 20], [46, 18]], 2.6), line(x, z, [[52, -10], [62, -19], [84, -17]], 2.6))
const s3Wet = (x: number, z: number) => Math.max(ss(x, 19.4, 21) * (1 - ss(x, 44, 45.6)), ss(x, 55.4, 57) * (1 - ss(x, 82, 83.6))) * (1 - Math.min(1, s3Dry(x, z) * 1.6))
const storm3: Field = {
  kind: 'storm', len: 106, wid: 26, start: [4, 0], goal: { x: 96, z: 0, y: 6.9, r: 3.8 },
  ground: (x, z) => bed(roll(x, z, 0.12), s3Wet(x, z)) + 0.5 * s3Dry(x, z),
  paint: (x, z) => [['mud', 0.75 * Math.max(s3Dry(x, z), ss(x, 14, 20) * (1 - ss(x, 45, 50)), ss(x, 50, 56) * (1 - ss(x, 83, 88)))], ['path', line(x, z, [[0, 0], [18, 0]], 1.6)]],
  water: [{ y: 0, wet: (x, z) => s3Wet(x, z) > 0.32, box: [14, 88, -46, 46] }],
  wade: (x, z) => (s3Dry(x, z) > 0.4 && x > 14 ? 0.7 : 1),
  rafts: [{ k: 'twig', r: 1.6, y: 0.2, at: (t) => [32.4 + 9.6 * Math.sin(t * 0.36), 0] }, { k: 'twig', r: 1.6, y: 0.2, at: (t) => [69.4 + 10.4 * Math.sin(t * 0.34 + 2), 3] }, { k: 'twig', r: 1.5, y: 0.2, at: (t) => [66 + 2.4 * Math.sin(t * 0.4), -7 + 4.4 * Math.sin(t * 0.4 + 0.6)] }],
  rocks: [
    { x: 96, z: 0, r: 4.6, h: 6.4 }, { x: 90.2, z: 3.4, r: 1.8, h: 2.4, moss: true }, { x: 92, z: 5.6, r: 1.6, h: 4.4 }, { x: 69, z: -10.4, r: 1.9, h: 5.6, id: 'lone', moss: true },
    { x: 23.6, z: 6, r: 1.2, h: 2 }, { x: 28, z: 8.4, r: 1.2, h: 2.1 }, { x: 33, z: 9.4, r: 1.2, h: 2 }, { x: 38, z: 8, r: 1.2, h: 2.1 }, { x: 42.4, z: 5.6, r: 1.2, h: 2 }, { x: 48, z: -4, r: 1.5, h: 2 },
  ],
  caps: [{ x: 16, z: -2, r: 2.2, h: 2.6 }, { x: 31, z: 20, r: 2.1, h: 2.8 }, { x: 52.8, z: 3, r: 2.3, h: 2.8 }, { x: 74, z: -18.6, r: 2.1, h: 2.8 }, { x: 88, z: -6, r: 2, h: 2.6 }],
  plants: [fl(8, 7, 4, 4), gr(12, 6, 4.6), gr(17, -9, 4.8), gr(48, 9, 5), gr(53, -4, 4.6), lf(10, -9, 2.6, 2), lf(48, -13, 3, 2.1), lf(86, 9, 3, 2.1), fl(52, 12, 5, 1), fl(90, -12, 5, 0), gr(86, -13, 5)],
  cover: [[10, 14, 3], [50, 16, 3]],
  rain: 2,
  badges: [
    { name: '웅덩이 가장자리', hint: '물이 시작되는 곳', p: ['low', 17.6, -13] },
    { name: '떠다니는 나뭇가지', hint: '물 위의 좁은 다리', p: ['raft', 0] },
    { name: '물에 둘러싸인 바위', hint: '외따로 솟은 바위 위', p: ['tip', 'lone'] },
  ],
}
const s4Isles: [number, number, number][] = [[23.2, 14, 4], [33, 18, 4], [43, 17, 4.2], [53, 18, 4], [52, -3, 4], [58, -15, 4.2], [68, -18, 4], [79, -15, 4.2], [80.4, 5.6, 3.2], [63, 15, 3.8]]
const s4Wet = (x: number, z: number) => ss(x, 17.4, 19) * (1 - ss(x, 89, 90.6)) * (1 - Math.max(...s4Isles.map(([a, b, r]) => isle(x, z, a, b, r))))
const storm4: Field = {
  kind: 'storm', len: 110, wid: 26, start: [4, 0], goal: { x: 101, z: 0, r: 3.4 },
  ground: (x, z) => bed(roll(x, z, 0.1), s4Wet(x, z)),
  paint: (x) => [['mud', 0.8 * ss(x, 12, 18) * (1 - ss(x, 90, 96))]],
  water: [{ y: 0, wet: (x, z) => s4Wet(x, z) > 0.32, box: [17, 91, -46, 46] }],
  pads: ([[22, 2, 2.1], [26.6, -2, 2.1], [31, -6, 2.2], [36, -8, 2.1], [41, -10, 2], [46.4, -7.6, 2.1], [57.6, -1, 2], [62.4, 2, 2.1], [67.4, 5, 2.1], [67.6, 11.4, 2], [72.4, 8, 2.1], [85.4, 3, 2], [26.4, 7.6, 2], [47, 4, 1.9], [55.4, -9, 2], [73.6, -13, 2], [85, -9, 2.1]] as const).map(([x, z, r]) => ({ k: 'lily' as const, x, z, r, top: 0.16, under: 0 })),
  frogs: [[42, 2], [74, -3]],
  rocks: [{ x: 79, z: 3.2, r: 1.5, h: 2.6, moss: true }, { x: 50.4, z: -0.6, r: 1.5, h: 2.8, moss: true }, { x: 36, z: -3.8, r: 1.2, h: 3.4 }, { x: 68.6, z: 0.6, r: 1.2, h: 3.4 }, { x: 96, z: -8, r: 1.5, h: 1.8, moss: true }],
  plants: [
    gr(14, 9, 5), gr(15.5, 4, 5), gr(16, -7, 5), gr(23, 17, 5), gr(34, 20, 5.4), gr(44, 19, 5), gr(54, 20, 5), gr(58, -17, 5.4), gr(69, -20, 5), gr(80, -17, 5.2), gr(92, 6, 5), gr(93, -5, 5),
    fl(9, -6, 4, 3), fl(98, 9, 5, 0), lf(24, 13, 2.4, 1.9), lf(60, -13, 2.6, 2), lf(64, 13, 2.6, 2), lf(96, 4, 2.6, 2), dn(104, -6, 3.2),
  ],
  caps: [{ x: 10, z: 4, r: 1.9, h: 2.6 }, { x: 53.4, z: -4.6, r: 1.7, h: 2.4 }],
  cover: [[24, 16, 2.6], [43, 18, 2.8], [53, 18, 2.6], [58, -15, 2.8], [68, -18, 2.6], [79, -15, 2.8], [12, 12, 2.8], [97, -13, 3]],
  rain: 1,
  badges: [
    { name: '습지 입구', hint: '갈대가 시작되는 곳', p: ['low', 13.4, -8] },
    { name: '넓은 연잎', hint: '물 위의 초록 접시', p: ['abs', 31, 1.1, -6] },
    { name: '개구리 곁의 바위 뒤', hint: '혀가 닿지 않는 그늘', p: ['low', 81.6, 5, 0.9] },
  ],
}

// ── 5. 도시 ─────────────────────────────────────────────
/** 보도블록의 틈: 사마귀가 들어가면 발이 닿지 않는다 */
const crack = (v: number, every = 12) => { const m = ((v % every) + every) % every, d = Math.min(m, every - m); return 1 - ss(d, 0.45, 1.4) }
const c1In = (x: number, z: number) => ss(x, 3, 4) * ss(z, -16, -15.4) * (1 - ss(z, 18, 18.6))
const city1: Field = {
  kind: 'city', len: 116, wid: 26, start: [5, 21], goal: { x: 108, z: -20.5, r: 3.2 },
  ground: (x, z) => 1 - 0.95 * Math.max(crack(x), z > -14 && z < 17 ? crack(z) : 0) * c1In(x, z) + 0.5 * (ss(z, 18, 19) + (1 - ss(z, -17, -16))),
  paint: (x, z) => (z > 18.4 || z < -16.4 ? [['soil', 1]] : [['tile', 1], ['curb', 0.85 * Math.max(crack(x), crack(z)) * c1In(x, z)]]),
  walk: { z0: -12, z1: 13, x0: -30, x1: 146, n: 4 },
  plates: [{ k: 'curb', x0: 26, x1: 98, z0: -18.4, z1: -15.6, top: 3.2, under: -9 }],
  rocks: [{ x: 24.4, z: -16.8, r: 0.9, h: 1.5 }, { x: 99.4, z: -17.4, r: 0.9, h: 1.5 }],
  plants: [
    fl(9, 22, 4.4, 0), fl(16, 23, 5, 3), gr(12, 20.5, 4), fl(30, 23, 4.6, 1), gr(38, 21.5, 4.2), fl(52, 23, 5, 4), fl(68, 22, 4.6, 5), gr(82, 23, 4.4), fl(96, 22, 5, 2), fl(40, -22, 5, 1), fl(58, -23, 5.4, 0), fl(76, -22, 5, 3),
    fl(102, -22, 5.6, 4), fl(112, -22, 5.2, 0), fl(105, -24, 4.6, 5), gr(99, -22, 4.2), gr(88, -22, 4.6), dn(48, 0.2, 3), dn(36, -12.2, 2.8), dn(84, 11.8, 3), lf(111, -18.6, 1.6, 1.5), lf(20, 21, 1.6, 1.4),
  ],
  cover: [[24, 22, 2.6], [60, 22, 2.6], [90, 22, 2.6], [112, -23, 2.8]],
  decor: 'wall',
  badges: [
    { name: '보도블록 가장자리', hint: '화단을 막 벗어난 곳', p: ['low', 18, 15.4] },
    { name: '경계석 위', hint: '길가의 높은 돌', p: ['abs', 62, 4.2, -17] },
    { name: '블록 틈 안쪽', hint: '발이 닿지 않는 낮은 길', p: ['low', 72, 0, 0.8] },
  ],
}
// 테이블: 가운데 기둥과 둥근 상, 낮은 받침. 의자: 다리 넷과 앉는 판
const TABLES: [number, number][] = [[32, -5], [56, 8], [79, -6]], CHAIRS: [number, number][] = [[20, -15.5], [45, 3], [68, 18], [67, -16.5]]
/** 의자에 앉은 사람 [x, z, 보는 쪽]. 두 번째 의자는 비어 있다 */
const SITTERS: [number, number, 1 | -1][] = [[20, -15.5, 1], [68, 18, -1], [67, -16.5, 1]]
const city2: Field = {
  kind: 'city', len: 106, wid: 26, start: [5, 0], goal: { x: 98, z: 0, r: 3.2 },
  ground: (x, z) => 1 + (0.4 + 0.15 * Math.sin(z * 0.4)) * Math.max(1 - ss(x, 9, 10), ss(x, 90, 91)),
  paint: (x) => (x < 9.4 || x > 90.6 ? [['soil', 1]] : [['wood', 1]]),
  rocks: [...TABLES.map(([x, z]): Rock => ({ x, z, r: 0.9, h: 14.9, ghost: 'table' })), ...CHAIRS.flatMap(([x, z]) => [[-3.9, -3.2], [3.9, -3.2], [-3.9, 3.2], [3.9, 3.2]].map(([a, b]): Rock => ({ x: x + a, z: z + b, r: 0.35, h: 9.2, ghost: 'post' })))],
  pads: TABLES.flatMap(([x, z]): Pad[] => [{ k: 'table', x, z, r: 8, top: 15.9, under: 15 }, { k: 'base', x, z, r: 3.4, top: 3.5, under: 2.9 }]),
  plates: CHAIRS.map(([x, z]): Plate => ({ k: 'seat', x0: x - 3.6, x1: x + 3.6, z0: z - 3.6, z1: z + 3.6, top: 10.2, under: 9.4 })),
  sitters: SITTERS,
  taps: SITTERS.flatMap(([x, z, d], i) => [-4.2, 4.2].map((k, n): Tap => ({ x: x + d * (i ? 10.6 : 8.7), z: z + k, face: (d * Math.PI) / 2, every: 5.8 + ((i * 2 + n) % 4) * 0.6, ph: i * 2.3 + n * 3.1 }))),
  plants: [
    { k: 'pot', x: 13, z: 13, t: 6.5 }, { k: 'pot', x: 88, z: -19, t: 7 }, { k: 'pot', x: 44, z: -20, t: 6 }, fl(4, 8, 4.4, 0), fl(7, -8, 5, 3), gr(8, 4, 4), gr(7.5, -3.5, 3.8),
    fl(94, 8, 5, 4), fl(98, -8, 5.4, 1), fl(102, 4, 5, 0), gr(93, -4, 4.2), gr(93.5, 3.5, 4), lf(101, -4, 1.7, 1.5),
  ],
  cover: [[5, -15, 2.8], [96, 13, 2.8], [60, -21, 2.4]],
  decor: 'cafe',
  badges: [
    { name: '화분 옆', hint: '카페 입구의 큰 그릇', p: ['low', 16.8, 14.6] },
    { name: '의자 위', hint: '사람이 앉는 자리', p: ['abs', 45, 11.2, 3] },
    { name: '테이블 받침 속', hint: '상 아래의 좁은 틈', p: ['low', 81, -6, 0.9] },
  ],
}
const city3: Field = {
  kind: 'city', len: 110, wid: 28, start: [4, 0], goal: { x: 102, z: 0, r: 3.2 },
  ground: (x, z) => 1 - 0.6 * (ss(x, 19.4, 20) * (1 - ss(x, 37, 37.6)) + ss(x, 60.4, 61) * (1 - ss(x, 77, 77.6))) + 0.2 * Math.sin(x * 0.5) * Math.cos(z * 0.2) * ss(x, 38, 40) * (1 - ss(x, 58, 60)),
  paint: (x) => {
    if ([19.7, 37.3, 60.7, 77.3].some((c) => Math.abs(x - c) < 0.9)) return [['curb', 1]]
    if ((x > 19 && x < 38) || (x > 60 && x < 78)) return [['lane', 1], ['stripe', Math.abs(x - 28.6) < 0.35 || Math.abs(x - 69) < 0.35 ? 1 : 0]]
    return x < 12 || x > 84 || (x > 38 && x < 60) ? [['soil', 0.45]] : [['tile', 1]]
  },
  lanes: [{ k: 'bike', tracks: [24.2], dir: 1, v: 24, every: 6.5, ph: 0, w: 2.4 }, { k: 'bike', tracks: [33], dir: -1, v: 24, every: 7, ph: 3, w: 2.4 }, { k: 'bike', tracks: [65], dir: 1, v: 30, every: 6, ph: 1.5, w: 2.4 }, { k: 'bike', tracks: [73], dir: -1, v: 30, every: 6.4, ph: 4, w: 2.4 }],
  rocks: [{ x: 45, z: -15, r: 2.4, h: 28, ghost: 'trunk' }, { x: 52, z: 18, r: 2.2, h: 26, ghost: 'trunk' }, { x: 50, z: -2.4, r: 0.42, h: 12.6, ghost: 'post' }, { x: 50, z: 10, r: 0.42, h: 12.6, ghost: 'post' }],
  plates: [{ k: 'tube', x0: 49.3, x1: 50.7, z0: -2.6, z1: 10.6, top: 13.4, under: 12.2 }, { k: 'wheel', x0: 49.6, x1: 50.4, z0: 6.1, z1: 13.9, top: 10.4, under: 0.5 }, { k: 'wheel', x0: 49.6, x1: 50.4, z0: -12.4, z1: -4.6, top: 10.4, under: 0.5 }],
  pads: [{ k: 'saddle', x: 50, z: -3.6, r: 1.7, top: 15.2, under: 14.2 }],
  plants: [
    fl(8, 8, 4.4, 1), fl(6, -8, 5, 0), gr(10, 4, 4), gr(11, -5, 4.2), gr(43, -11.6, 4), gr(48, -18, 4.4), gr(55, 14, 4.2), fl(42, 6, 4.6, 3), fl(56, -8, 5, 4), dn(46, 22, 3.6),
    fl(88, 10, 5, 0), fl(92, -9, 5.4, 2), fl(90, 20, 5, 4), fl(98, 8, 5, 5), gr(86, 4, 4.4), gr(87, -5, 4.4), lf(95, 14, 1.7, 1.5), lf(55, 3, 1.7, 1.5),
  ],
  cover: [[8, 15, 2.8], [43, 13, 2.8], [55, -14, 2.8], [90, -16, 2.8]],
  decor: 'bike',
  badges: [
    { name: '가로수 아래', hint: '두 길 사이의 나무', p: ['low', 48.6, -14] },
    { name: '세워 둔 자전거', hint: '멈춰 선 바퀴 위쪽', p: ['abs', 50, 14.4, 5] },
    { name: '건너편 안전 화단', hint: '바퀴가 오지 못하는 꽃밭', p: ['low', 91.6, 22] },
  ],
}
const city4: Field = {
  kind: 'city', len: 112, wid: 26, start: [4, 4], goal: { x: 101, z: 0, r: 3.2 },
  ground: (x) => 1 - 0.6 * (ss(x, 18.4, 19) * (1 - ss(x, 46, 46.6)) + ss(x, 55.4, 56) * (1 - ss(x, 83, 83.6))),
  paint: (x, z) => {
    if ([18.7, 46.3, 55.7, 83.3].some((c) => Math.abs(x - c) < 0.9)) return [['curb', 1]]
    if ((x > 18.7 && x < 46.3) || (x > 55.7 && x < 83.3)) return [['road', 1], ['stripe', Math.abs(z) < 9 && (((z + 9) % 4.5) + 4.5) % 4.5 < 2.2 ? 1 : 0]]
    return x < 8 || x > 88 ? [['soil', 1]] : x > 47 && x < 55 ? [['tile', 1], ['soil', Math.abs(z) > 5 ? 0.9 : 0]] : [['tile', 1]]
  },
  lanes: [{ k: 'car', tracks: [24, 41], dir: 1, v: 44, every: 3.4, ph: 0, w: 6 }, { k: 'car', tracks: [61, 78], dir: -1, v: 44, every: 3.4, ph: 0.6, w: 6 }],
  signal: [{ x: 13, z: -12, h: 27 }, { x: 88, z: 12, h: 27 }],
  rocks: [{ x: 13, z: -12, r: 0.8, h: 27, id: 'pole', ghost: 'pole' }, { x: 88, z: 12, r: 0.8, h: 27, ghost: 'pole' }, { x: 51, z: 13, r: 1.4, h: 1.8 }],
  plants: [
    fl(4, -9, 4.6, 0), fl(6, 10, 5, 3), gr(7, -4, 4), gr(7.5, 7, 4), fl(51, -14, 4.6, 1), gr(49.5, -7.6, 4), gr(52, 8, 4.2), dn(52.6, -18, 3.4),
    fl(92, 8, 5, 4), fl(94, -9, 5.4, 2), fl(102, 8, 5, 0), gr(91, 3, 4.2), gr(91, -4, 4.2), lf(105, -4, 1.7, 1.5),
  ],
  cover: [[5, 16, 2.8], [51, -13, 2.6], [51, 18, 2.6], [95, 14, 2.8]],
  decor: 'cross',
  badges: [
    { name: '횡단보도 입구', hint: '신호를 기다리는 곳', p: ['low', 15.6, 11.6] },
    { name: '가운데 안전지대', hint: '두 찻길 사이의 섬', p: ['low', 51, -9.6] },
    { name: '신호등 기둥 위', hint: '빛이 바뀌는 높은 곳', p: ['tip', 'pole'] },
  ],
}

// ── 6. 반딧불이의 밤 ─────────────────────────────────────
const n1Wall = (x: number, z: number) => Math.max(wall(x, z, -28, 5, 45, 5), wall(x, z, 14, 30, 45, 5), wall(x, z, -28, -9, 72, 5), wall(x, z, 0, 30, 72, 5), wall(x, z, -28, -14, 88, 5), ridge(x, z, 75, 83, -13, 5))
const night1: Field = {
  kind: 'night', len: 104, wid: 26, start: [4, 0], goal: { x: 95, z: 0, r: 3 },
  ground: (x, z) => roll(x, z, 0.24) + n1Wall(x, z),
  paint: (x, z) => [['path', 0.8 * line(x, z, [[0, 0], [14, 0], [26, -7], [38, 4], [46, 10], [56, 8], [68, -4], [78, -5], [94, 0]], 1.6)], ['moss', 0.8 * ss(n1Wall(x, z), 1, 3)]],
  guide: { path: [[10, 0, 2], [26, -7, 2], [38, 4, 2], [45, 9.6, 2.4], [56, 8, 2], [66, -2, 2.2], [72, -4.6, 2.4], [80, -5, 2.2], [95, 0, 2.4]], bug: true },
  plants: [
    fl(13, 5, 4, 3, { glow: true }), fl(20, -3, 4.4, 5, { glow: true }), fl(32, 8, 4.6, 0, { glow: true }), fl(52, 3, 5, 3, { glow: true }), fl(61, 12, 5, 5, { glow: true }), fl(64, -10, 5, 0, { glow: true }), lf(55, 15, 4.4, 1.8, { id: 'shine', glow: true }),
    fl(80, -20, 4.6, 3, { glow: true }), fl(83.4, -17.6, 4, 5, { glow: true }), fl(77.4, -23, 4.2, 0, { glow: true }), gr(9, -6, 4.4), gr(24, 10, 4.8), gr(36, -10, 5), gr(40, 14, 5), gr(58, -4, 4.8), gr(86, 7, 5), dn(16, 12, 3.6), dn(50, -12, 3.8), lf(30, -14, 2, 1.7, { glow: true }), lf(76, 5, 2, 1.7, { glow: true }),
  ],
  rocks: [{ x: 98, z: 6.4, r: 2.6, h: 26, ghost: 'trunk' }, { x: 98, z: -6.4, r: 2.6, h: 26, ghost: 'trunk' }, { x: 30, z: 2, r: 1.4, h: 1.8, moss: true }, { x: 62, z: 2, r: 1.5, h: 2, moss: true }],
  lamps: [[18, -9, 1.4], [19.6, -7.4, 1], [43, 6.4, 1.3], [47, 12.6, 1.6], [70, -1.4, 1.3], [74, -7.6, 1.5], [91, -3, 1.2], [91, 4, 1.4], [85, -22, 1.5]],
  swarm: [[17, -10], [46, 10], [72, -4], [81, -20], [95, 0]],
  trunks: [[14, -24, 2.4], [38, 23, 2.8], [60, -23, 2.4], [84, 22, 2.8]],
  cover: [[26, -18, 3], [58, 18, 3], [82, 12, 3]],
  badges: [
    { name: '첫 반딧불이 군락', hint: '별이 낮게 모인 곳', p: ['low', 16.4, -11.4] },
    { name: '빛나는 잎', hint: '어둠 속의 초록빛 위', p: ['tip', 'shine'] },
    { name: '비밀 꽃밭 뒤편', hint: '둔덕이 감춘 꽃들', p: ['low', 80.6, -23.6] },
  ],
}
/** 큰 버섯을 감싼 둥근 둔덕 (서쪽 아래가 열려 있다) */
const n2Ring = (x: number, z: number) => { const a = Math.atan2(z - 17, x - 35); return 3.2 * (1 - ss(Math.abs(Math.hypot(x - 35, z - 17) - 6), 0.5, 1.5)) * (a > -2.5 && a < -0.9 ? 0 : 1) }
const N2WAY: [number, number][] = [[10, 8], [30, 8], [40, 8.4], [48, 14], [60, 17]]
const night2: Field = {
  kind: 'night', len: 104, wid: 26, start: [4, 0], goal: { x: 96, z: 0, r: 3.2 },
  ground: (x, z) => roll(x, z, 0.16) + cliff(x, z, 59, 5, 17) - 0.5 * ss(x, 12, 18) * (1 - ss(x, 50, 56)) + n2Ring(x, z),
  paint: (x, z) => [['moss', 0.75], ['mud', 0.7 * ss(x, 14, 19) * (1 - ss(x, 50, 55)) * (1 - line(x, z, N2WAY, 1.8))], ['path', 0.6 * line(x, z, [...N2WAY, [74, 14], [96, 0]], 1.5)]],
  wade: (x, z) => (x > 16 && x < 53 && line(x, z, N2WAY, 1.8) < 0.3 ? 0.6 : 1),
  caps: [
    { x: 14, z: 0, r: 2.2, h: 2 }, { x: 20, z: 3.6, r: 2.4, h: 3.2, glow: true }, { x: 26.6, z: 0, r: 2.6, h: 4.5 }, { x: 33, z: -4.6, r: 2.4, h: 6, glow: true }, { x: 40, z: -1, r: 3, h: 7.5 }, { x: 47.6, z: 3, r: 2.6, h: 6.4, glow: true },
    { x: 65, z: -3, r: 2.6, h: 4, glow: true }, { x: 71, z: 1, r: 3.2, h: 9 }, { x: 78, z: -3, r: 2.6, h: 5, glow: true }, { x: 85, z: 1, r: 2.6, h: 2.6 }, { x: 12, z: -10, r: 1.2, h: 1.1, glow: true }, { x: 35, z: 17, r: 3.8, h: 4 }, { x: 54, z: -12, r: 2.4, h: 3.6, glow: true }, { x: 80, z: 13, r: 2.4, h: 3, glow: true },
  ],
  plates: [{ k: 'root', x0: 49, x1: 63, z0: -7.6, z1: -5.4, top: 6.2, under: 5.1 }],
  rocks: [{ x: 48.6, z: -6.5, r: 1.3, h: 5.8, ghost: 'stump' }, { x: 74, z: -10, r: 1.4, h: 1.8, moss: true }],
  plants: [gr(8, 6, 4.4), gr(24, -10, 5), gr(44, 8, 4.8), gr(68, 10, 4.8), gr(90, 6, 4.8), fl(30, -13, 5, 3, { glow: true }), fl(66, -14, 5, 5, { glow: true }), fl(92, -8, 5, 0, { glow: true }), lf(9, -5, 2, 1.7, { glow: true }), lf(88, 12, 2.4, 1.8, { glow: true })],
  lamps: [[17, 10.6, 1.2], [42, 10, 1.4], [57, 21, 1.5], [90, 3, 1.3]],
  swarm: [[26, 8], [70, 5], [94, 0]],
  trunks: [[22, -22, 2.6], [50, 24, 2.8], [76, -22, 2.6], [98, 20, 3]],
  cover: [[20, 14.6, 3], [56, -19, 3], [84, -14, 3]],
  badges: [
    { name: '작은 버섯 옆', hint: '키 작은 불빛 곁', p: ['low', 14, -11.2] },
    { name: '높은 버섯 갓', hint: '정원에서 가장 높은 갓', p: ['abs', 71, 17.6, 1] },
    { name: '버섯 아래 작은 동굴', hint: '둥근 둔덕이 감싼 큰 버섯', p: ['low', 37.2, 18.2, 0.8] },
  ],
}
/** 거미줄 한 줄: 막힌 자리만 (gap 은 비워 둔다) */
const webRow = (x: number, gaps: number[], y: number, r: number): Web[] => [-22, -16, -10, -4, 2, 8, 14, 20].filter((_, i) => !gaps.includes(i)).map((z) => ({ x, z, r, y }))
const night3: Field = {
  kind: 'night', len: 110, wid: 25, start: [4, 0], goal: { x: 101, z: 0, r: 3.2 },
  ground: (x, z) => roll(x, z, 0.2),
  paint: (x, z) => [['moss', 0.55], ['path', 0.7 * line(x, z, [[0, 0], [22, 2], [28, 8], [40, 4], [46, -10], [56, -12], [63, 2], [72, 8], [80, 14], [90, 8], [101, 0]], 1.5)]],
  webs: [
    ...webRow(28, [1, 5], 2.6, 2.9), ...webRow(46, [2, 6], 2.6, 2.9), ...webRow(63, [0, 4], 2.6, 2.9), ...webRow(80, [1, 6], 2.6, 2.9),
    { x: 46, z: -1, r: 2.9, y: 8.4 }, { x: 46, z: 5, r: 2.9, y: 8.4 }, { x: 63, z: -10, r: 2.9, y: 9 }, { x: 63, z: 8, r: 2.9, y: 9 }, { x: 80, z: 2, r: 2.9, y: 8.4 }, { x: 80, z: -4, r: 2.9, y: 8.4 },
  ],
  rocks: [
    { x: 16, z: 11, r: 2.6, h: 26, ghost: 'trunk' }, { x: 54, z: -3, r: 1.7, h: 24, ghost: 'trunk' }, { x: 73, z: -3, r: 1.7, h: 24, ghost: 'trunk' }, { x: 36, z: -14, r: 2.2, h: 24, ghost: 'trunk' }, { x: 94, z: -15, r: 2.4, h: 26, ghost: 'trunk' }, { x: 88, z: 16, r: 2, h: 22, ghost: 'trunk' },
    { x: 37, z: 0, r: 1.4, h: 1.8, moss: true }, { x: 70, z: 14, r: 1.4, h: 1.8, moss: true },
  ],
  // 나무 사이에 걸린 가지: 거미줄 위로 건너가는 높은 길
  plates: [{ k: 'branch', x0: 54, x1: 73, z0: -4, z1: -2, top: 7.6, under: 6.6 }, { k: 'root', x0: 11, x1: 21, z0: 5.6, z1: 7.6, top: 2, under: 1 }],
  plants: [
    lf(98, -18, 10, 2, { id: 'veil', glow: true }), gr(9, -6, 4.6), gr(24, -10, 5), gr(33, 14, 5), gr(52, 10, 5), gr(60, -18, 5), gr(76, 4, 4.8), gr(86, -8, 5),
    fl(12, -13, 4.4, 3, { glow: true }), fl(40, 12, 5, 5, { glow: true }), fl(57, 15, 5, 0, { glow: true }), fl(86, 3, 5, 3, { glow: true }), lf(22, 16, 2, 1.7, { glow: true }),
  ],
  lamps: [[25.4, 5, 1.2], [30, 10.4, 1.4], [44, -12.4, 1.4], [61, 4.4, 1.3], [82, 16, 1.5], [96, 3, 1.3]],
  swarm: [[28, 8], [46, -10], [63, 2], [80, 14], [100, 0]],
  trunks: [[26, -23, 2.6], [58, 23, 2.8], [78, -23, 2.6], [104, 19, 3]],
  cover: [[20, -17, 3], [55, -18, 3], [72, 18, 3], [90, 10, 2.8]],
  badges: [
    { name: '나무뿌리', hint: '첫 큰 나무의 밑', p: ['low', 18.6, 15] },
    { name: '거미줄 사이의 가지', hint: '나무와 나무를 잇는 길', p: ['abs', 63.5, 8.6, -3] },
    { name: '가려진 높은 잎', hint: '숲 안쪽 큰 나무 뒤', p: ['tip', 'veil'] },
  ],
}
const night4: Field = {
  kind: 'night', len: 78, wid: 25, start: [4, 4], goal: { x: 64, z: 5.4, y: 22.6, r: 3 },
  ground: (x, z) => roll(x, z, 0.2) + 1.2 * bell(Math.hypot(x - 44, z), 9),
  paint: () => [['moss', 0.7]],
  rocks: [{ x: 44, z: 0, r: 4.4, h: 25, ghost: 'trunk' }, { x: 18, z: 0, r: 2.4, h: 5.6, ghost: 'stump' }, { x: 30, z: 12, r: 1.8, h: 3, moss: true }, { x: 73, z: -20, r: 2.4, h: 24, ghost: 'trunk' }, { x: 10, z: -18, r: 2.2, h: 24, ghost: 'trunk' }],
  // 층층 가지: 그루터기 → 쓰러진 가지 → 버섯 선반 → 잠든 새의 가지 → 나무를 돌아 → 높은 가지
  plates: [
    { k: 'branch', x0: 19, x1: 38, z0: -1.1, z1: 1.1, top: 6.4, under: 5.4 }, { k: 'branch', x0: 46, x1: 62, z0: -8.6, z1: -6.6, top: 14.2, under: 13.2 },
    { k: 'branch', x0: 48, x1: 68, z0: 4.2, z1: 6.6, top: 22.6, under: 21.4 }, { k: 'root', x0: 48, x1: 58, z0: -0.9, z1: 1.2, top: 2.6, under: 1.6 },
  ],
  pads: [{ k: 'shelf', x: 38.4, z: -4, r: 2.1, top: 8.4, under: 7.9 }, { k: 'shelf', x: 42.6, z: -6.2, r: 2.2, top: 10.2, under: 9.7 }, { k: 'shelf', x: 47, z: -5.6, r: 1.8, top: 12.2, under: 11.7 }, { k: 'shelf', x: 50.4, z: -2.6, r: 2.1, top: 16, under: 15.5 }, { k: 'shelf', x: 50.2, z: 1.6, r: 2, top: 17.9, under: 17.4 }, { k: 'shelf', x: 45.4, z: 5.6, r: 1.9, top: 19.8, under: 19.3 }],
  plants: [
    gr(12, 8, 4.6), gr(26, -8, 5), gr(36, 16, 5), gr(58, 14, 5), fl(22, 9, 4.6, 3, { glow: true }), fl(34, -12, 5, 5, { glow: true }), fl(56, -16, 5, 0, { glow: true }), lf(14, -8, 2.2, 1.8, { glow: true }), lf(60, 10, 2.2, 1.8, { glow: true }), dn(28, 18, 3.6),
  ],
  caps: [{ x: 13, z: -13, r: 2.4, h: 2.8, glow: true }, { x: 26, z: 6, r: 1.7, h: 2.2, glow: true }],
  lamps: [[8, 8, 1.2], [20, -5, 1.3], [40, 7.4, 1.6], [49, -6.6, 1.4], [62, 2, 1.3]],
  swarm: [[20, 0], [44, -8], [50, 6], [64, 6]],
  sleeper: { x: 59.6, y: 14.2, z: -7.6, r: 6.5 },
  trunks: [[24, -23, 2.8], [52, 23, 3], [72, 12, 3]],
  cover: [[18, 13, 3], [34, -18, 3]],
  badges: [
    { name: '달빛 쉼터', hint: '숲 들머리의 빛나는 버섯', p: ['low', 14.4, -13.6, 0.8] },
    { name: '잠든 새 곁의 가지', hint: '조용히 걸어야 하는 곳', p: ['abs', 54.6, 15.2, -7.6] },
    { name: '높은 나무 구멍', hint: '큰 나무를 돌아가면 보이는 어둠', p: ['abs', 50, 18.9, 1.2] },
  ],
}

export const FIELDS: Record<string, Field> = {
  'sunflower.s01': sun1, 'sunflower.s02': sun2, 'sunflower.s03': sun3, 'sunflower.s04': sun4,
  'storm.s01': storm1, 'storm.s02': storm2, 'storm.s03': storm3, 'storm.s04': storm4,
  'stream.s01': stream1, 'stream.s02': stream2, 'stream.s03': stream3, 'stream.s04': stream4,
  'city.s01': city1, 'city.s02': city2, 'city.s03': city3, 'city.s04': city4,
  'night.s01': night1, 'night.s02': night2, 'night.s03': night3, 'night.s04': night4,
}
/** 모험의 [스테이지 ID, 이름, 그림, 목표, 도움말] (이 차례로 ADVENTURES 의 뒤에 붙는다: 차례를 바꾸지 않는다) */
export const FIELD_INFO: [string, string, string, string, string][] = [
  ['sunflower.s01', '해바라기 1 · 꽃잎 사이로', '🌼', '꽃밭 끝의 가장 큰 꽃 위에 올라서자', '낮은 꽃에서 높은 꽃으로 건너뛰면 점점 높아진다. 꽃 밑으로 걸어가 줄기를 타고 올라도 된다'],
  ['sunflower.s02', '해바라기 2 · 나비를 따라서', '🦋', '나비를 따라 둔덕 너머 숨은 꽃밭을 찾자', '나비는 기다려 준다. 꼭 따라가지 않아도 되고, 갈림길에는 다른 것이 숨어 있다'],
  ['sunflower.s03', '해바라기 3 · 꿀벌의 정원', '🐝', '꿀벌을 놀라게 하지 않고 정원 건너 언덕에 오르자', '벌이 모인 꽃 둘레는 돌아가자. 은밀로 천천히 지나가면 벌도 신경 쓰지 않는다'],
  ['sunflower.s04', '해바라기 4 · 바람을 타고', '🍃', '바람 부는 언덕 꼭대기의 전망대까지 오르자', '잎이 날리기 시작하면 곧 바람이 분다. 바위 뒤는 잔잔하고, 잎이 빙글빙글 오르는 곳에서 날개를 펴면 높이 떠오른다'],
  ['storm.s01', '폭풍 1 · 첫 번째 빗방울', '💧', '비를 피해 커다란 잎 아래까지 가자', '그림자가 생기면 빗방울이 떨어진다. 잎에서 잎으로 옮겨 가면 젖지 않는다'],
  ['storm.s02', '폭풍 2 · 흔들리는 풀잎', '🌾', '흔들리는 풀 꼭대기를 건너 높은 바위에 오르자', '바닥은 진흙이라 느리다. 풀 꼭대기로 건너가거나, 남쪽의 마른 오솔길로 돌아가자'],
  ['storm.s03', '폭풍 3 · 물에 잠긴 길', '🌊', '물에 잠긴 길을 건너 높은 바위 쉼터에 오르자', '떠다니는 나뭇가지, 물 위의 바위, 멀리 돌아가는 진흙 둑. 건너는 길은 여러 가지다'],
  ['storm.s04', '폭풍 4 · 개구리의 습지', '🐸', '개구리 두 마리가 지키는 습지를 건너자', '개구리는 앞이 트여야 쏜다. 바위 뒤로 숨거나, 갈대 섬을 따라 멀리 돌아가자'],
  ['stream.s01', '개울 1 · 나뭇잎 배', '🚣', '나뭇잎 배를 타고 개울 건너편 물가로 가자', '물안개 속에서는 나는 힘이 빨리 준다. 배를 갈아타거나 북쪽의 징검돌로 건너자'],
  ['stream.s02', '개울 2 · 징검돌 사이', '🪨', '징검돌을 건너 개울 끝까지 가자', '작고 젖은 돌은 오래 서 있으면 가라앉는다. 통나무 길은 튼튼하다'],
  ['stream.s03', '개울 3 · 물속의 그림자', '🐟', '물고기가 도는 연못을 건너자', '그림자가 다가와 물결이 일면 다른 잎으로 옮기자. 바위 위는 안전하다'],
  ['stream.s04', '개울 4 · 작은 폭포의 모험', '💦', '폭포 아래 조용한 물가까지 내려가자', '큰 잎을 타고 급류를 내려가거나, 벼랑 옆 비탈길로 걷거나, 날개를 펴고 뛰어내리자'],
  ['city.s01', '도시 1 · 거대한 운동화', '👟', '보도블록을 지나 길 끝 화단까지 가자', '발 그림자가 지면 비키자. 블록 틈에 들어가면 발이 닿지 않는다. 경계석 위도 안전하다'],
  ['city.s02', '도시 2 · 카페 테이블 아래', '☕', '카페를 지나 반대편 화단까지 가자', '앉은 사람의 발이 들리면 곧 내려온다. 의자와 테이블 위로 건너가도 된다'],
  ['city.s03', '도시 3 · 두 바퀴의 세상', '🚲', '자전거 길 두 곳을 건너 건너편 화단으로 가자', '따르릉 소리와 바퀴를 보고 한 차선씩 건너자. 차선 사이와 나무가 있는 잔디는 안전하다'],
  ['city.s04', '도시 4 · 신호등이 바뀌면', '🚦', '큰 찻길을 건너 반대편 화단으로 가자', '차가 멈추는 신호에 건너고, 가운데 안전지대에서 쉬자. 높은 신호등 기둥에서 날아 건널 수도 있다'],
  ['night.s01', '밤 1 · 작은 별을 따라서', '✨', '반딧불이를 따라 비밀 숲의 입구까지 가자', '반딧불이는 기다려 준다. 빛나는 버섯이 모인 곳에 지나갈 틈이 있다'],
  ['night.s02', '밤 2 · 달빛 버섯 정원', '🍄', '버섯을 딛고 벼랑 위 정원 끝까지 가자', '버섯 갓에 떨어지면 튀어 오른다. 튀어 오르며 날개를 펴면 더 멀리 간다. 남쪽 비탈로 걸어가도 된다'],
  ['night.s03', '밤 3 · 은빛 거미줄', '🕸️', '거미줄 숲의 깊은 곳까지 가자', '거미줄에는 빈틈이 있고, 그 곁에 빛나는 버섯이 있다. 나무에 올라 가지를 타고 넘어도 된다'],
  ['night.s04', '밤 4 · 잠든 숲의 비밀', '🦉', '층층 가지를 올라 높은 나뭇가지에 닿자', '잠든 새 곁에서는 은밀로 걷자. 소리가 크면 새가 날개를 퍼덕여 떨어뜨린다'],
]
/** 바람의 세기 k (0~1): 0 이면 잔잔하다. pre = 불기 전의 기척(잎이 날린다) */
export function gustAt(g: Gust, t: number) {
  const T = g.on + g.off, u = (((t + (g.ph ?? 0)) % T) + T) % T
  return { k: u < g.off ? 0 : Math.min(1, (u - g.off) / 0.5, (T - u) / 0.5), pre: u > g.off - 1.2 ? 1 : 0 }
}
/** 신호등: 22초에 한 바퀴. 앞쪽은 차가 가고, 뒤쪽은 차가 멈추고 사람이 건넌다 */
/** 앉은 사람의 신발 */
export const TAP = { len: 9.8, wid: 4.2 }
export const CYCLE = 22
export const walkSign = (t: number) => { const u = t % CYCLE; return u > 12.6 && u < 21 }
/** 바퀴의 반지름과 앞뒤 바퀴 사이 */
export const WHEEL = { bike: { r: 13, base: 40 }, car: { r: 13, base: 52 } }
const SPAN = 150
/** 차선 l 의 탈것들이 지금 있는 z (앞바퀴)와 빠르기 */
export function laneCars(l: Lane, t: number, lit: boolean): { z: number; v: number; id: number }[] {
  const out: { z: number; v: number; id: number }[] = []
  if (!lit) {
    for (let i = Math.floor((t + l.ph) / l.every); i >= 0; i--) { const s = (t + l.ph - i * l.every) * l.v; if (s > 2 * SPAN) break; out.push({ z: l.dir * (s - SPAN), v: l.dir * l.v, id: i }) }
    return out
  }
  // 신호가 있는 길: 차의 시간에만 지나가고, 마지막 차는 건널목 앞에 멈춰 섰다가 다음 차례에 떠난다
  const u = t % CYCLE, c = Math.floor(t / CYCLE), stop = -16
  for (let i = 0; ; i++) { const t0 = 2.6 + l.ph + i * l.every; if (t0 > 6.8) break; const s = (u - t0) * l.v; if (s > 0 && s < 2 * SPAN) out.push({ z: l.dir * (s - SPAN), v: l.dir * l.v, id: c * 8 + i + 1 }) }
  if (u > 10) { const k = Math.min(1, (u - 10) / 4); out.push({ z: l.dir * (-SPAN + (stop + SPAN) * (1 - (1 - k) ** 2)), v: (l.dir * (stop + SPAN) * 2 * (1 - k)) / 4, id: c * 8 + 8 }) }
  else if (c > 0 && u < 4.4) { const z = stop + 9 * u * u; if (z < SPAN) out.push({ z: l.dir * z, v: l.dir * 18 * u, id: c * 8 }) }
  return out
}
