// 레벨 데이터: 섬 지형, 블럭 더미, 적, 그리고 따라 만들 도안(스테이지)

export type Vec3 = [number, number, number]
export type Theme = 'grass' | 'sun' | 'candy' | 'sky'

export interface PlatformDef {
  x: number
  /** 윗면 높이 */
  top: number
  z: number
  w: number
  d: number
  h?: number
  theme?: Theme
  /** 지정하면 (x, top, z) <-> to 사이를 왕복한다 */
  move?: { to: Vec3; period: number; phase?: number }
}

export interface EnemyDef {
  x: number; y: number; z: number
  axis: 'x' | 'z'
  range: number
  speed?: number
  phase?: number
}
export interface SpringDef { x: number; top: number; z: number; power: number }
export interface TreeDef { x: number; y: number; z: number; s: number; color: string }
export interface DispenserDef { color: string; x: number; y: number; z: number }

/** 블럭 색상표 (도안에서 쓰는 글자 → 색) */
export const PALETTE: Record<string, { hex: string; name: string }> = {
  R: { hex: '#ff5d5d', name: '빨강' },
  Y: { hex: '#ffd23f', name: '노랑' },
  N: { hex: '#a86b3c', name: '갈색' },
  B: { hex: '#4aa8ff', name: '파랑' },
  T: { hex: '#2ec4b6', name: '청록' },
  K: { hex: '#2b2f4a', name: '검정' },
  C: { hex: '#fff1cf', name: '크림' },
  O: { hex: '#ff9f43', name: '주황' },
}

export const MAX_COLS = 5
export const MAX_ROWS = 5

/** 건축대 위치 (열은 x=0 을 중심으로 1칸 간격) */
export const WALL_Z = -4.5

export const SPAWN: Vec3 = [0, 0, 3]

export interface StageDef {
  name: string
  place: string
  sky: string
  /**
   * 도안. 위 → 아래 순서, '.' 은 빈 칸.
   * 블럭은 아래부터 쌓이므로 빈 칸은 각 열의 맨 위쪽에만 올 수 있다.
   */
  rows: string[]
  /** 0번은 건축대가 놓이는 본섬 (윗면 높이 0, 중심 0,0) */
  platforms: PlatformDef[]
  dispensers: DispenserDef[]
  enemies: EnemyDef[]
  springs: SpringDef[]
  trees: TreeDef[]
}

export const STAGES: StageDef[] = [
  // ───────── 1. 풀밭 섬: 조작을 익히는 곳 ─────────
  {
    name: '작은 집',
    place: '풀밭 섬',
    sky: '#6ec3ff',
    rows: ['.R.', 'RRR', 'YNY'],
    platforms: [
      { x: 0, top: 0, z: 0, w: 18, d: 14, h: 2, theme: 'grass' }, // 0 본섬
      { x: -12.5, top: 1, z: 2, w: 4, d: 4, theme: 'grass' }, // 1 계단
      { x: -19, top: 2, z: 2, w: 6, d: 6, theme: 'grass' }, // 2 갈색
    ],
    dispensers: [
      { color: 'Y', x: -6, y: 0, z: 3 },
      { color: 'R', x: 6, y: 0, z: 3 },
      { color: 'N', x: -20.5, y: 2, z: 2 },
    ],
    enemies: [{ x: -17.6, y: 2, z: 2, axis: 'z', range: 2 }],
    springs: [],
    trees: [
      { x: -7.8, y: 0, z: -5.6, s: 1.2, color: '#57c84d' },
      { x: 7.8, y: 0, z: -5.6, s: 1.1, color: '#ff9ecb' },
      { x: 7.9, y: 0, z: 5.8, s: 0.9, color: '#7ed957' },
      { x: -21, y: 2, z: -0.2, s: 0.8, color: '#57c84d' },
    ],
  },
  // ───────── 2. 모래 성터: 움직이는 발판과 엘리베이터 ─────────
  {
    name: '노란 성',
    place: '모래 성터',
    sky: '#7fdcec',
    rows: ['Y.Y.Y', 'YYYYY', 'YBYBY', 'YYNYY'],
    platforms: [
      { x: 0, top: 0, z: 0, w: 20, d: 14, h: 2, theme: 'sun' }, // 0 본섬
      { x: 12.5, top: 0, z: 2, w: 3, d: 3, h: 0.6, move: { to: [17.5, 0, 2], period: 5 } }, // 1
      { x: 23, top: 0, z: 2, w: 6, d: 6, theme: 'sun' }, // 2 파랑
      { x: -12.5, top: 0, z: 0, w: 3, d: 3, h: 0.6, move: { to: [-12.5, 4, 0], period: 6 } }, // 3 엘리베이터
      { x: -18, top: 4, z: 0, w: 5, d: 5, theme: 'sun' }, // 4 갈색
    ],
    dispensers: [
      { color: 'Y', x: -7, y: 0, z: 3.5 },
      { color: 'B', x: 24.5, y: 0, z: 2 },
      { color: 'N', x: -19, y: 4, z: 0 },
    ],
    enemies: [
      { x: 0, y: 0, z: 0.8, axis: 'x', range: 6, phase: Math.PI / 2 },
      { x: 22.5, y: 0, z: 4, axis: 'x', range: 2 },
    ],
    springs: [],
    trees: [
      { x: -8.8, y: 0, z: -5.6, s: 1.1, color: '#ff9f5a' },
      { x: 8.8, y: 0, z: -5.6, s: 1.2, color: '#ffd84d' },
      { x: 25.2, y: 0, z: -0.2, s: 0.9, color: '#ff9f5a' },
    ],
  },
  // ───────── 3. 하늘 정원: 계단, 발판, 스프링을 모두 ─────────
  {
    name: '말랑이',
    place: '하늘 정원',
    sky: '#a9b4ff',
    rows: ['T...T', 'TTTTT', 'TKTKT', 'TCCCT', 'TOTOT'],
    platforms: [
      { x: 0, top: 0, z: 0, w: 22, d: 16, h: 2, theme: 'candy' }, // 0 본섬
      { x: -14.5, top: 1, z: 2, w: 4, d: 4, theme: 'sky' }, // 1
      { x: -21, top: 2, z: 2, w: 5, d: 5, theme: 'sky' }, // 2 크림
      { x: 13.5, top: 0, z: 2, w: 3, d: 3, h: 0.6, move: { to: [18.5, 0, 2], period: 5 } }, // 3
      { x: 24, top: 0, z: 2, w: 6, d: 6, theme: 'sun' }, // 4
      { x: 24, top: 1.5, z: -6, w: 4, d: 4, theme: 'sun' }, // 5 주황
      { x: -7, top: 5, z: -13.5, w: 5, d: 5, h: 1, theme: 'sky' }, // 6 검정 (스프링으로)
    ],
    dispensers: [
      { color: 'T', x: -8, y: 0, z: 3 },
      { color: 'C', x: -22, y: 2, z: 2 },
      { color: 'O', x: 24, y: 1.5, z: -6.8 },
      { color: 'K', x: -7, y: 5, z: -14.5 },
    ],
    enemies: [
      { x: 0, y: 0, z: 0.8, axis: 'x', range: 6, phase: Math.PI / 2 },
      { x: 5, y: 0, z: 5.5, axis: 'x', range: 4, phase: Math.PI / 2 },
      { x: 23.5, y: 0, z: 4, axis: 'x', range: 2 },
    ],
    springs: [{ x: -7, top: 0, z: -6.8, power: 20 }],
    trees: [
      { x: -9.8, y: 0, z: -6.6, s: 1.2, color: '#ff9ecb' },
      { x: 9.8, y: 0, z: -6.6, s: 1.1, color: '#c9a4ff' },
      { x: 9.9, y: 0, z: 6.8, s: 0.9, color: '#ff9ecb' },
      { x: 26.2, y: 0, z: 4.2, s: 0.9, color: '#ff9f5a' },
      { x: -22.8, y: 2, z: 3.9, s: 0.8, color: '#8fe3ff' },
    ],
  },
]

/** 스테이지 i 의 크기와 열별 정답(아래 → 위) */
export function stageInfo(i: number) {
  const rows = STAGES[i].rows
  const W = rows[0].length, H = rows.length
  const target: string[][] = []
  for (let c = 0; c < W; c++) {
    const col: string[] = []
    for (let r = H - 1; r >= 0; r--) {
      const ch = rows[r][c]
      if (ch === '.') continue
      if (col.length !== H - 1 - r) throw new Error(`도안 "${STAGES[i].name}" ${c}열에 떠 있는 블럭이 있습니다`)
      col.push(ch)
    }
    target.push(col)
  }
  return { W, H, target, total: target.reduce((n, c) => n + c.length, 0) }
}

