// 스테이지 20개, 챕터 5개(4개씩). 스테이지마다 맵(지형)·분위기(하늘·빛·날씨)·할 일·쓰는 장치가 다르다.
// 장치는 모두 데이터로 켠다: 썰매 길(run), 얼음벽 미로(walls), 잠수해야 지나는 얼음 지붕(shelves), 움직이는 유빙(movers),
// 얇은 얼음(thin), 물살과 파도(flows), 추위(cold)와 쉼터(shelters), 눈보라(gusts), 눈사태(avalanche), 표범물범(seals), 범고래(orca).
import { CAVE, HAVEN, runZ, type MapDef, type Run, type Wall } from './terrain'
import type { P2 } from './story'

/** 스테이지의 분위기 */
export interface Theme {
  sky: string
  /** 안개가 시작되는 거리, 완전히 가리는 거리 */
  fog: [number, number]
  /** 하늘빛, 땅에서 되비치는 빛, 세기 */
  hemi: [string, string, number]
  /** 햇빛(달빛) 색, 세기 */
  sun: [string, number]
  water: string
  /** 눈발: 1 = 보통, 3 = 눈보라 */
  snow: number
  /** 밤하늘의 별과 오로라 (aurora: false 면 별만) */
  night?: boolean
  aurora?: boolean
  /** 스테이지 선택 화면의 카드 색 */
  card: [string, string]
}

export type Goal =
  /** 배 미끄럼으로 빠르게 내려간다 */
  | { type: 'SLIDE' }
  /** 흩어진 동료를 찾는다 (ids 가 있으면 그 동료들만) */
  | { type: 'FOUND'; ids?: number[] }
  | { type: 'FISH'; count: number }
  /** 무리와 함께 골인 지점에 도착한다 */
  | { type: 'GOAL' }

export interface Mission { id: string; title: string; text: string; goal: Goal }

export interface Stage {
  name: string
  /** 선택 화면에 보이는 한 줄 설명 */
  line: string
  theme: Theme
  map: MapDef
  start: P2
  /** 시작할 때 카메라가 보는 방향 */
  yaw: number
  /** 처음부터 함께 있는 동료 수 (앞 스테이지에서 구한 친구들) */
  have: number
  /** 찾아야 하는 동료 [x, z, 울음이 들리는 거리] */
  lost: [number, number, number][]
  missions: Mission[]
  /** 골인 지점 */
  goal: { x: number; z: number; r: number }
  /** 물고기 떼 4곳 [x, z, 깊이] */
  schools: [number, number, number][]
  /** 먹이 경쟁자 물범 2마리의 자리 (없으면 나오지 않는다) */
  rivals?: [P2, P2]
  /** 표범물범이 도는 길 (없으면 나오지 않는다), 이 선보다 남쪽으로는 오지 않는다, 쫓는 속도 */
  seals?: { path: P2[]; limit: number; chase: number }
  /** 범고래 한 마리: 멀리서 알아채고 빠르지만 방향을 느리게 튼다 */
  orca?: { path: P2[]; limit: number; chase: number }
  /** 추위: 1초에 식는 체온. 동료가 곁에 많을수록 덜 식고, 쉼터에서는 오른다 */
  cold?: number
  /** 바람을 막아 주는 쉼터 [x, z, 반지름] (눈사태도 여기는 지나간다) */
  shelters?: [number, number, number][]
  /** 눈보라가 주기적으로 몰아쳐 앞이 안 보인다 */
  gusts?: boolean
  /** 눈사태: 썰매 길(map.run)을 따라 쓸고 내려온다 */
  avalanche?: { speed: number; delay: number }
  /** 빠른 물고기 떼의 번호, 황금 물고기가 섞인 떼의 번호 */
  fast?: number[]
  gold?: number
  /** 도착지의 모습: 깃발 대신 햇살 쉼터, 큰 바위, 얼음섬, 펭귄 무리 */
  goalKind?: 'flag' | 'sun' | 'rock' | 'isle' | 'colony'
  /** 안식처에서 기다리는 무리의 수 (기본 26) */
  colony?: number
  /** 특별한 친구 [동료 번호, 이름, 한 줄 소개]: 찾으면 도감에 남는다. 목도리와 귀마개를 하고 있다 */
  friend?: [number, string, string]
  /** 추억의 풍경: 숨은 자리에 올라서면 엽서가 남는다 */
  view?: { x: number; z: number; name: string }
  /** 흐린 물속: 물속에서 이 거리 너머는 보이지 않는다 (기본 74) */
  murk?: number
  /** 메아리: 울음에 대답이 훨씬 멀리서도 돌아온다 */
  echo?: boolean
  /** 이 거리보다 멀어지면 동료가 뒤처진다 (작을수록 어렵다) */
  leash: number
}

export const CHAPTERS = [
  { name: '홀로 시작된 여행', line: '조작을 배우고 첫 친구들을 만난다' },
  { name: '바다를 배우다', line: '잠수와 사냥, 물속 탐험' },
  { name: '거대한 자연', line: '눈보라와 얼음, 파도에 맞선다' },
  { name: '위험한 여정', line: '사냥꾼을 피해 무리를 지킨다' },
  { name: '우리의 안식처', line: '긴 여정의 끝' },
]

const ids = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)
/** 한 점 둘레에 n 마리 */
const ring = (x: number, z: number, n: number, r: number, hear: number, a0 = 0.4): [number, number, number][] =>
  Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + (i / n) * Math.PI * 2) * r, z + Math.sin(a0 + (i / n) * Math.PI * 2) * r, hear])
/** 물고기가 없는 맵: 떼를 세상 밖에 둔다 */
const NOFISH: [number, number, number][] = [[300, 300, -4], [300, 320, -4], [320, 300, -4], [320, 320, -4]]
const LAND: MapDef['south'] = [170, 0, 30]

/**
 * 격자 미로를 얼음벽으로 만든다. links = 이어진 칸 "c,r-c,r", open = 바깥으로 뚫린 곳 "S2"(남쪽 2번 칸)·"N4",
 * under = 벽 대신 얼음 지붕(잠수해서 지나는 곳)으로 이을 칸.
 */
function maze(x0: number, z0: number, cell: number, cols: number, rows: number, links: string[], top: number, w: number, open: string[], under: string[] = []) {
  const key = (a: string, b: string) => (a < b ? a + '-' + b : b + '-' + a)
  const pair = (l: string) => { const [a, b] = l.split('-'); return key(a, b) }
  const linked = new Set(links.map(pair)), roofed = new Set(under.map(pair))
  const walls: Wall[] = [], shelves: Wall[] = []
  const put = (k: string, seg: [number, number, number, number]) => {
    if (linked.has(k)) return
    if (roofed.has(k)) shelves.push([...seg, 4, w])
    else walls.push([...seg, top, w])
  }
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    const x = x0 + c * cell, z = z0 + r * cell
    // 동쪽 벽, 북쪽 벽 (바깥 테두리는 open 에 적힌 곳만 뚫는다)
    if (c < cols - 1) put(key(`${c},${r}`, `${c + 1},${r}`), [x + cell, z, x + cell, z + cell])
    else walls.push([x + cell, z, x + cell, z + cell, top, w])
    if (r < rows - 1) put(key(`${c},${r}`, `${c},${r + 1}`), [x, z + cell, x + cell, z + cell])
    else if (!open.includes('N' + c)) walls.push([x, z + cell, x + cell, z + cell, top, w])
    if (c === 0) walls.push([x, z, x, z + cell, top, w])
    if (r === 0 && !open.includes('S' + c)) walls.push([x, z, x + cell, z, top, w])
  }
  /** 칸의 한가운데 */
  const at = (c: number, r: number, dx = 0, dz = 0): [number, number] => [x0 + (c + 0.5) * cell + dx, z0 + (r + 0.5) * cell + dz]
  return { walls, shelves, at }
}

// 3스테이지: 땅 위의 얼음 동굴 미로 (막다른 방 여섯에 동료가 둘씩)
const CAVES = maze(-50, -70, 20, 5, 5, ['0,0-1,0', '1,0-2,0', '2,0-2,1', '2,1-1,1', '1,1-0,1', '2,1-3,1', '3,1-3,0', '3,0-4,0', '3,1-3,2', '3,2-4,2', '4,2-4,1', '3,2-2,2', '2,2-1,2', '1,2-0,2', '0,2-0,3', '0,3-0,4', '1,2-1,3', '1,3-2,3', '2,3-2,4', '2,4-1,4', '2,3-3,3', '3,3-4,3', '4,3-4,4', '3,3-3,4'], 7, 3, ['S0', 'N4'], ['3,2-3,3'])
// 8스테이지: 바닷속 미로 (바위벽이 물 위로 솟아 있다)
const REEF = maze(-60, -46, 24, 5, 5, ['2,0-2,1', '2,1-1,1', '1,1-1,0', '1,0-0,0', '1,1-0,1', '0,1-0,2', '0,2-1,2', '1,2-1,3', '1,3-0,3', '0,3-0,4', '0,4-1,4', '1,3-2,3', '2,3-2,2', '2,3-2,4', '2,1-3,1', '3,1-3,0', '3,0-4,0', '3,1-4,1', '4,1-4,2', '4,2-3,2', '4,2-4,3', '4,3-3,3', '3,3-3,4', '3,4-4,4'], 3.2, 3.2, ['S2', 'N2'])
// 14스테이지: 빙산 미로 (길이 여럿이고, 얼음 지붕 밑 지름길이 하나 있다)
const BERGS = maze(-60, -40, 30, 4, 4, ['1,0-0,0', '0,0-0,1', '0,1-1,1', '1,1-1,2', '1,2-0,2', '0,2-0,3', '1,0-2,0', '2,0-3,0', '3,0-3,1', '3,1-2,1', '3,1-3,2', '3,2-2,2', '2,2-2,3', '2,2-1,2', '2,3-3,3', '1,2-1,3'], 11, 3.6, ['S1', 'N2'], ['1,1-2,1'])
/** 미로 남쪽 면을 세상 끝까지 막는다 (옆으로 돌아가지 못하게) */
const sides = (z: number, top: number, w: number): Wall[] => [[-128, z, -60, z, top, w], [60, z, 128, z, top, w]]
const floeAt = (p: [number, number], r: number): [number, number, number] => [p[0], p[1], r]
const lostAt = (p: [number, number], hear: number): [number, number, number] => [p[0], p[1], hear]
const school = (p: [number, number], y: number): [number, number, number] => [p[0], p[1], y]

/** 2스테이지의 썰매 길: 서쪽 꼭대기에서 동굴 앞까지 굽이치며 내려간다 */
const SLED: Run = { x0: -86, x1: 48, z: -78, amp: 9, top: 34, half: 11 }
/** 썰매 길 위의 동료: 길 가운데에서 side 만큼 비켜 서 있다. 가까이 지나가야 낚아챌 수 있다 */
const onSled = (x: number, side: number): [number, number, number] => [x, runZ(SLED, x) + side, 9]
/** 11스테이지의 눈사태 길 */
const AVAL: Run = { x0: -92, x1: 56, z: -30, amp: 12, top: 40, half: 12 }
const onAval = (x: number, side: number): [number, number, number] => [x, runZ(AVAL, x) + side, 9]

const T: Record<string, Theme> = {
  dusk: { sky: '#8f8fe0', fog: [26, 120], hemi: ['#d8d0ff', '#6f6fb8', 1.5], sun: ['#c8b4ff', 1.6], water: '#6a7fe0', snow: 0.4, card: ['#8f8fe0', '#d6c8ff'] },
  day: { sky: '#9fd4f5', fog: [50, 210], hemi: ['#ffffff', '#a8cdea', 1.9], sun: ['#fffdf4', 2.3], water: '#3aa6e0', snow: 0.5, card: ['#9fd4f5', '#eaf8ff'] },
  deep: { sky: '#5f9ed6', fog: [40, 170], hemi: ['#cfe8ff', '#5f8fc0', 1.6], sun: ['#dff0ff', 1.8], water: '#2a7fc8', snow: 0.3, card: ['#3f8fd0', '#9fe0f0'] },
  teal: { sky: '#8fdccf', fog: [40, 170], hemi: ['#e6fff8', '#6fb8a8', 1.7], sun: ['#f4ffe8', 2.0], water: '#22b0a0', snow: 0.2, card: ['#5fd0c0', '#d8fff0'] },
  reef: { sky: '#7fd0e8', fog: [36, 150], hemi: ['#e0fbff', '#5fa8b8', 1.7], sun: ['#fff8d8', 2.0], water: '#1f9fc0', snow: 0.2, card: ['#3fb0d0', '#c8f4ff'] },
  blizzard: { sky: '#aab4c0', fog: [14, 90], hemi: ['#e2e8f0', '#8f9aa8', 1.7], sun: ['#eef2f8', 1.0], water: '#5d8fac', snow: 3.4, card: ['#aab4c0', '#f0f4f8'] },
  pale: { sky: '#cfe6f2', fog: [40, 170], hemi: ['#ffffff', '#b8d4e6', 1.8], sun: ['#fff6e6', 1.9], water: '#6fbfe0', snow: 0.8, card: ['#cfe6f2', '#ffffff'] },
  slope: { sky: '#d8e4f4', fog: [44, 180], hemi: ['#ffffff', '#c0cfe6', 1.8], sun: ['#ffeeda', 2.0], water: '#6aa8e0', snow: 1.4, card: ['#d8e4f4', '#f6faff'] },
  storm: { sky: '#5f6f86', fog: [16, 110], hemi: ['#b8c4d6', '#5a6a80', 1.5], sun: ['#c8d4e6', 0.9], water: '#34607f', snow: 2.6, card: ['#5f6f86', '#b8c8dc'] },
  sunset: { sky: '#ffb58f', fog: [45, 190], hemi: ['#ffe0c8', '#c88f78', 1.7], sun: ['#ff8f55', 2.2], water: '#3f9fb8', snow: 0.3, card: ['#ffb58f', '#ff8f7a'] },
  ember: { sky: '#e88f8f', fog: [40, 180], hemi: ['#ffd6d0', '#a86f80', 1.6], sun: ['#ff7f66', 2.0], water: '#4f6fb0', snow: 0.4, card: ['#e88f8f', '#ffc8a8'] },
  rose: { sky: '#c89ad0', fog: [34, 160], hemi: ['#f0d8f4', '#8f6fa0', 1.6], sun: ['#ffa8c0', 1.8], water: '#5a6ab8', snow: 0.5, card: ['#c89ad0', '#ffd0e0'] },
  stars: { sky: '#101a3a', fog: [36, 170], hemi: ['#7f96e0', '#222e5a', 1.6], sun: ['#c8d6ff', 1.1], water: '#24468c', snow: 0.2, night: true, aurora: false, card: ['#1a2a5c', '#c8d6ff'] },
  frost: { sky: '#9aa6b8', fog: [12, 80], hemi: ['#e2e8f0', '#8f9aa8', 1.7], sun: ['#eef2f8', 1.0], water: '#5d8fac', snow: 3.8, card: ['#8f9db4', '#e8eef6'] },
  dawn: { sky: '#ffd9c0', fog: [55, 220], hemi: ['#fff4ea', '#e0c0b0', 1.9], sun: ['#ffe0b0', 2.4], water: '#5fb8e0', snow: 0.2, card: ['#ffd9c0', '#fff6d8'] },
}

export const STAGES: Stage[] = [
  // ───────── 1장. 홀로 시작된 여행 ─────────
  {
    // 높은 산꼭대기에서 시작해 언덕을 타고 바닷가까지 내려간 뒤, 앞바다의 둥근 유빙까지 잠깐 헤엄쳐 둘을 데려온다. 위험은 없다
    name: '눈보라가 지나간 뒤',
    line: '산꼭대기에서 미끄러져 내려가며 동료를 찾자',
    theme: { sky: '#bfe3f7', fog: [50, 210], hemi: ['#ffffff', '#b9d8ee', 1.9], sun: ['#fff8ec', 2.2], water: '#49b0e4', snow: 1, card: ['#bfe3f7', '#ffffff'] },
    map: {
      south: [62, 6, 30], north: [140, 0, 30],
      hills: [[-70, -85, 26, 19], [-28, -50, 12, 14], [12, -72, 9, 12], [-82, -18, 11, 14], [22, -8, 13, 15], [-30, 26, 8, 12], [58, -40, 10, 13], [62, 22, 9, 13]],
      floes: [[0, 80, 8], [34, 94, 7], [-42, 88, 9]],
    },
    start: [-70, -85], yaw: -Math.PI * 0.75,
    have: 0,
    // 마지막 둘은 앞바다 유빙 위에 있다
    lost: [[-46, -60, 30], [-41, -54, 30], [-50, -53, 30], [-28, -50, 30], [12, -72, 30], [-82, -18, 30], [22, -8, 30], [-30, 26, 30], [-2, 79, 26], [2.5, 81, 26]],
    missions: [
      { id: 'slide', title: '눈보라가 지나간 뒤', text: '배를 깔고 산을 미끄러져 내려가 보자', goal: { type: 'SLIDE' } },
      { id: 'call', title: '누구 없어요?', text: '울음소리를 내면 근처의 동료가 대답한다', goal: { type: 'FOUND', ids: [0, 1, 2] } },
      { id: 'gather', title: '언덕 위의 동료들', text: '빛기둥이 선 언덕마다 동료가 있다. 올라가서 데리고 미끄러져 내려오자', goal: { type: 'FOUND', ids: [0, 1, 2, 3, 4, 5, 6, 7] } },
      { id: 'floe', title: '유빙 위의 둘', text: '앞바다의 둥근 유빙에 동료 둘이 있다. 바다로 뛰어들어 헤엄쳐 가서 데려오자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바닷가로', text: '모두 데리고 바닷가 깃발까지 돌아오자', goal: { type: 'GOAL' } },
    ],
    goal: { x: 15, z: 44, r: 8 },
    schools: [[-20, 84, -4], [20, 98, -4], [52, 84, -4], [-62, 98, -4]],
    gold: 0, goalKind: 'sun',
    friend: [9, '꼬마', '유빙 끝에서 발만 담그던 겁쟁이'],
    view: { x: 58, z: -40, name: '아침 해가 드는 언덕' },
    leash: 64,
  },
  {
    // 썰매장: 서쪽 꼭대기에서 굽이치는 긴 골짜기를 미끄러져 내려가며 길 위의 동료를 낚아채고, 끝의 동굴까지
    name: '빙글빙글 눈썰매장',
    line: '썰매 길을 타고 내려가며 동료를 낚아채자',
    theme: { sky: '#c3b2ee', fog: [40, 170], hemi: ['#ecdcff', '#8f7fc8', 1.6], sun: ['#ffb4dc', 1.9], water: '#7c8fe6', snow: 0.6, card: ['#c3b2ee', '#ffd0ea'] },
    map: {
      south: [38, 5, 26], north: [140, 0, 30],
      hills: [
        [-86, -36, 13, 13], [-56, -38, 15, 13], [-26, -40, 14, 13], [4, -42, 13, 13], [32, -44, 11, 12],
        [-50, -112, 12, 12], [-14, -114, 12, 12], [22, -114, 12, 12],
        [CAVE.x + 4, CAVE.z - 14, 5, 9], [60, 0, 8, 12],
      ],
      floes: [[0, 62, 8], [-36, 78, 8], [40, 84, 9]],
      cave: true,
      run: SLED,
      // 바위 줄이 길을 둘로 가른다: 한쪽에는 동료, 다른 쪽에는 점프대
      rocks: [-14, -10, -6, -2, 2, 6, 10].map((x): [number, number, number] => [x, runZ(SLED, x), 2]),
      ramps: [[-50, runZ(SLED, -50), 3.2], [0, runZ(SLED, 0) - 6, 3.2]],
    },
    start: [-90, -78], yaw: -Math.PI / 2,
    have: 1,
    // 앞의 일곱은 썰매 길 위에 좌우로 번갈아 서 있고, 뒤의 셋은 동굴 안에 있다
    lost: [
      onSled(-68, -4), onSled(-56, 4), onSled(-44, -4), onSled(-32, 4), onSled(-20, -4), onSled(-8, 6), onSled(4, 6), onSled(16, 4), onSled(28, -4), onSled(38, 3),
      [CAVE.x + 2, CAVE.z - 3, 13], [CAVE.x - 2, CAVE.z - 5, 13], [CAVE.x + 3, CAVE.z - 7, 13],
      [52, 10, 26], [70, 8, 26],
    ],
    missions: [
      { id: 'sled', title: '썰매 길', text: '배를 깔고 미끄러지며 빛기둥 곁을 스치면 동료를 낚아챈다. 바위가 길을 가르면 빛기둥 쪽으로, 푸른 점프대에서는 날아오른다', goal: { type: 'FOUND', ids: ids(0, 9) } },
      { id: 'cave', title: '골짜기 끝의 눈 터널', text: '길이 끝나는 곳, 동쪽 얼음 터널 안에서 불러 보자', goal: { type: 'FOUND', ids: ids(0, 12) } },
      { id: 'rest', title: '고개 위의 쉼터', text: '고개 위에서 둘이 기다린다. 뒤처진 동료가 있으면 쉼터에서 불러 모으자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바닷가로', text: '고개를 넘어 북쪽 바닷가 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 62, z: 16, r: 8 },
    schools: [[-20, 64, -4], [22, 70, -4], [50, 90, -4], [-60, 92, -4]],
    goalKind: 'rock',
    friend: [14, '솜이', '고개 위에서 눈을 뭉치고 있었다'],
    view: { x: 60, z: 0, name: '고개 위의 전망' },
    leash: 56,
  },
  {
    // 얼음벽이 미로처럼 이어진 동굴. 막다른 방마다 동료가 숨어 있어, 안으로 들어가서 불러야 듣는다
    name: '메아리치는 얼음 동굴',
    line: '갈림길마다 불러 보자. 막다른 방에 동료가 숨어 있다',
    theme: T.dusk,
    map: { south: LAND, north: [200, 0, 30], hills: [], floes: [], walls: CAVES.walls, shelves: CAVES.shelves, pools: [[20, -10, 16, -5]] },
    start: [-40, -88], yaw: Math.PI,
    have: 2,
    lost: [
      lostAt(CAVES.at(0, 1, -3, 2), 13), lostAt(CAVES.at(0, 1, 3, -2), 13), lostAt(CAVES.at(4, 0, -2, 2), 13), lostAt(CAVES.at(4, 0, 3, -2), 13),
      lostAt(CAVES.at(4, 1, -2, 2), 13), lostAt(CAVES.at(4, 1, 3, -1), 13), lostAt(CAVES.at(0, 4, -2, 2), 13), lostAt(CAVES.at(0, 4, 3, -2), 13),
      lostAt(CAVES.at(1, 4, -2, 1), 13), lostAt(CAVES.at(1, 4, 3, -2), 13), lostAt(CAVES.at(3, 4, -2, 2), 13), lostAt(CAVES.at(3, 4, 3, -1), 13),
    ],
    missions: [
      { id: 'echo', title: '메아리', text: '동굴 안에서 울면 멀리서 대답이 돌아온다. 빛기둥 쪽 갈림길로 들어가 보자', goal: { type: 'FOUND', ids: ids(0, 5) } },
      { id: 'rooms', title: '숨겨진 얼음방', text: '막다른 방마다 둘씩 숨어 있다. 동굴 속 물웅덩이에서 얼음 밑으로 잠수하면 지름길이다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '빛이 드는 출구', text: '북동쪽 끝, 빛이 쏟아지는 출구로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 40, z: 44, r: 8 },
    schools: NOFISH,
    goalKind: 'sun', echo: true,
    friend: [11, '메아리', '제 울음이 돌아오는 게 좋아 동굴에 남았다'],
    view: { x: CAVES.at(4, 1)[0] + 4, z: CAVES.at(4, 1)[1] + 4, name: '얼음 수정 방' },
    leash: 60,
  },
  {
    // 유빙이 천천히 오가는 바다. 움직이는 유빙 위의 동료를 데리러 간다
    name: '떠다니는 얼음섬',
    line: '움직이는 유빙에 올라타 동료를 데려오자',
    theme: T.day,
    map: {
      south: [-50, 5, 30], north: [72, 5, 24],
      hills: [[0, -86, 10, 14], [-56, -84, 7, 12], [52, -82, 7, 12], [10, 108, 8, 12]],
      floes: [[0, -30, 9], [30, 52, 8], [-30, 56, 8]],
      movers: [[-22, -8, 8, 14, 0, 16], [22, 8, 8, 0, 12, 18], [-4, 32, 9, 16, 4, 21], [-48, 22, 7, 0, 13, 15], [50, 28, 7, 9, 8, 17]],
    },
    start: [0, -86], yaw: Math.PI,
    have: 2,
    lost: [
      ...ring(0, -72, 6, 9, 26),
      [-23, -8, 20], [-20, -7, 20], [21, 8, 20], [24, 9, 20], [-5, 32, 20], [-2, 33, 20], [50, 28, 20], [30, 52, 20],
    ],
    missions: [
      { id: 'near', title: '바닷가의 친구들', text: '언덕 아래 여섯을 불러 모으자', goal: { type: 'FOUND', ids: ids(0, 5) } },
      { id: 'ride', title: '떠다니는 유빙', text: '유빙이 오가는 때를 맞춰 뛰어오르자. 그 위에 동료가 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '건너편 얼음섬으로', text: '무리가 모두 올라올 때까지 기다렸다가 북쪽 해안으로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 10, z: 94, r: 8 },
    schools: [[-30, 10, -4], [34, -14, -4], [10, 60, -4], [-52, 46, -4]],
    gold: 3, goalKind: 'isle',
    friend: [13, '둥둥이', '유빙을 타고 떠다니는 게 취미'],
    view: { x: -30, z: 56, name: '혼자 떠 있는 얼음섬' },
    leash: 56,
  },
  // ───────── 2장. 바다를 배우다 ─────────
  {
    // 섬이 흩어진 넓은 만. 언덕에서 바다로 뛰어들어 물고기를 잡고 큰 섬까지
    name: '물고기가 가득한 만',
    line: '물범보다 먼저 물고기를 잡고 큰 섬으로',
    theme: { sky: '#ffc891', fog: [45, 190], hemi: ['#ffe6c8', '#d89a78', 1.7], sun: ['#ff9c55', 2.3], water: '#3fb8b0', snow: 0.3, card: ['#ffc891', '#ff9c7a'] },
    map: {
      south: [-56, 6, 30], north: [140, 0, 30],
      hills: [[0, -92, 13, 14], [-60, -88, 8, 12], [58, -86, 8, 12]],
      floes: [[0, -22, 10], [-36, -12, 8], [36, -6, 9], [-16, 24, 9], [26, 36, 10], [0, 72, 15], [-56, 30, 8], [62, 46, 8], [-34, 76, 7]],
    },
    start: [0, -92], yaw: Math.PI,
    have: 3,
    lost: [[24, 35, 18], [28, 38, 18], [-18, -76, 26], [18, -76, 26], [-12, -66, 26], [12, -66, 26], [-24, -88, 26], [24, -88, 26]],
    missions: [
      { id: 'near', title: '다들 어디 있지?', text: '언덕 둘레에 동료 여섯이 흩어져 있다. 울음소리로 불러 모으자', goal: { type: 'FOUND', ids: [2, 3, 4, 5, 6, 7] } },
      { id: 'fish', title: '배고픈 무리', text: '언덕을 미끄러져 바다로! 힘껏 헤엄치면 잠수한다. 빠른 물고기와 황금 물고기도 있다. 10마리', goal: { type: 'FISH', count: 10 } },
      { id: 'bay', title: '섬 위의 둘', text: '만 가운데 섬에 동료가 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '큰 섬으로', text: '모두 데리고 북쪽 큰 섬의 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 0, z: 72, r: 9 },
    schools: [[-20, -36, -4], [24, -26, -4], [4, 6, -5], [-40, 12, -4]],
    rivals: [[-30, -2], [30, 12]],
    fast: [1], gold: 2, goalKind: 'isle',
    friend: [0, '먹보', '물고기 떼만 보면 정신을 놓는다'],
    view: { x: 62, z: 46, name: '석양의 외딴 섬' },
    leash: 50,
  },
  {
    // 얼음벽이 바다를 가로막고 있다. 얼음 지붕 밑으로 잠수해야 그 너머의 숨은 바다로 들어간다
    name: '얼음 아래 숨겨진 세계',
    line: '얼음 지붕 밑으로 잠수하면 숨은 바다가 나온다',
    theme: T.deep,
    map: {
      south: [-58, 4, 30], north: [86, 4, 24],
      hills: [[0, -90, 9, 13], [0, 120, 5, 16]],
      floes: [[-50, 12, 8], [0, 14, 9], [56, 10, 8], [-44, 60, 8], [42, 62, 8], [0, -32, 8], [0, 69, 3.2]],
      walls: [[-128, -10, -34, -10, 5, 3.5], [-18, -10, 28, -10, 5, 3.5], [44, -10, 128, -10, 5, 3.5], [-128, 38, -8, 38, 5, 3.5], [8, 38, 128, 38, 5, 3.5]],
      // 북쪽의 넓은 얼음판: 한가운데에 숨구멍이 뚫려 있다 (얼음 밑으로 잠수해야 들어간다)
      shelves: [[-34, -10, -18, -10, 4, 3.5], [28, -10, 44, -10, 4, 3.5], [-8, 38, 8, 38, 4, 3.5], [-24, 60, 24, 60, 1.6, 3], [-24, 78, 24, 78, 1.6, 3], [-24, 69, -13, 69, 1.6, 6], [13, 69, 24, 69, 1.6, 6]],
    },
    start: [0, -90], yaw: Math.PI,
    have: 3,
    lost: [
      ...ring(0, -76, 4, 8, 26),
      [-51, 12, 18], [-48, 13, 18], [-1, 14, 18], [2, 15, 18], [55, 10, 18], [58, 11, 18],
      [-45, 60, 18], [-42, 61, 18], [41, 62, 18], [44, 63, 18],
      [-1, 69, 12], [1.5, 70, 12],
    ],
    missions: [
      { id: 'near', title: '얼음벽 앞에서', text: '바닷가의 넷을 먼저 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'under', title: '얼음 지붕 아래로', text: '벽 사이, 푸르게 비치는 얼음 지붕 밑으로 힘껏 잠수해 지나가자', goal: { type: 'FOUND', ids: ids(0, 9) } },
      { id: 'deep', title: '더 깊은 곳', text: '두 번째 얼음벽 너머에도 동료가 있다. 넓은 얼음판 한가운데 숨구멍에도 둘: 얼음 밑으로 잠수해 구멍에서 올라오자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '숨은 바다의 끝', text: '북쪽 해안으로 올라서자', goal: { type: 'GOAL' } },
    ],
    goal: { x: 0, z: 104, r: 8 },
    schools: [[-24, 10, -4.5], [28, 20, -4.5], [0, 50, -5], [-60, 58, -4]],
    fast: [2], goalKind: 'isle',
    friend: [13, '수정이', '얼음 지붕 아래의 빛을 제일 먼저 찾았다'],
    view: { x: 56, z: 10, name: '얼음벽 너머의 고요' },
    leash: 52,
  },
  {
    // 세찬 물살이 가로지르는 바다. 도와주는 물살은 타고, 거스르는 물살은 힘껏 헤엄쳐 건넌다
    name: '바닷속 급류',
    line: '물살을 타고, 휩쓸린 동료를 구하자',
    theme: T.teal,
    map: {
      south: [-56, 4, 30], north: [80, 4, 24],
      hills: [[0, -88, 9, 13], [20, 114, 6, 11]],
      floes: [[-40, -36, 8], [0, -4, 8], [46, 2, 8], [-30, 36, 8], [30, 68, 9], [-58, 66, 7], [18, 18, 4.5], [-14, 50, 4.5]],
      // 물살 한가운데의 작은 얼음 바위: 그 뒤(물살이 흘러가는 쪽)는 물이 잔잔하다
      lees: [[9, 18, 9], [-5, 50, 9]],
      flows: [[-40, -28, -40, 24, 9, 7], [96, 18, -96, 18, 9, 7.5], [-96, 50, 96, 50, 9, 8]],
    },
    start: [0, -88], yaw: Math.PI,
    have: 4,
    lost: [
      ...ring(0, -74, 4, 8, 26),
      [-1, -4, 18], [2, -3, 18], [45, 2, 18], [48, 3, 18], [-31, 36, 18], [-28, 37, 18], [-59, 66, 18], [-56, 67, 18], [29, 68, 18], [32, 69, 18],
    ],
    missions: [
      { id: 'near', title: '물살 앞에서', text: '바닷가의 넷을 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'ride', title: '물살을 타고', text: '서쪽의 물살은 북쪽으로 실어다 준다. 가로지르는 물살은 얼음 바위 뒤 잔잔한 곳에서 쉬어 가며 건너자', goal: { type: 'FOUND', ids: ids(0, 9) } },
      { id: 'swept', title: '휩쓸린 동료', text: '물살 너머 유빙에 넷이 더 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '잔잔한 바닷가로', text: '모두 데리고 북쪽 해안으로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 20, z: 92, r: 8 },
    schools: [[-40, 0, -4], [20, -22, -4], [0, 34, -5], [44, 62, -4]],
    fast: [0], goalKind: 'isle',
    friend: [13, '물살이', '물살에 실려 가장 멀리까지 떠내려갔다'],
    view: { x: -58, z: 66, name: '물살이 멎는 곳' },
    leash: 50,
  },
  {
    // 바위벽이 미로를 이룬 바다. 막다른 물길의 유빙에 동료가 있고, 물고기 떼가 출구 쪽 길을 알려 준다
    name: '바닷속 미로',
    line: '물속이 흐리다. 물고기 떼를 따라가면 출구가 나온다',
    theme: T.reef,
    map: {
      south: [-64, 3, 30], north: [92, 3, 24],
      hills: [[0, -92, 8, 12], [0, 120, 4, 15]],
      floes: [floeAt(REEF.at(0, 0), 6), floeAt(REEF.at(1, 4), 6), floeAt(REEF.at(2, 2), 6), floeAt(REEF.at(4, 0), 6), floeAt(REEF.at(3, 2), 6), floeAt(REEF.at(4, 4), 6)],
      walls: [...REEF.walls, ...sides(-46, 3.2, 3.2)],
    },
    start: [0, -92], yaw: Math.PI,
    have: 4,
    lost: [
      lostAt(REEF.at(0, 0, -1, 0), 14), lostAt(REEF.at(0, 0, 2, 1), 14), lostAt(REEF.at(1, 4, -1, 0), 14), lostAt(REEF.at(1, 4, 2, 1), 14),
      lostAt(REEF.at(2, 2, -1, 0), 14), lostAt(REEF.at(2, 2, 2, 1), 14), lostAt(REEF.at(4, 0, -1, 0), 14), lostAt(REEF.at(4, 0, 2, 1), 14),
      lostAt(REEF.at(3, 2, -1, 0), 14), lostAt(REEF.at(3, 2, 2, 1), 14), lostAt(REEF.at(4, 4, -1, 0), 14), lostAt(REEF.at(4, 4, 2, 1), 14),
    ],
    missions: [
      { id: 'in', title: '바위 사이로', text: '남쪽 가운데 물길로 들어가자. 막다른 길의 유빙마다 동료가 있다', goal: { type: 'FOUND', ids: ids(0, 5) } },
      { id: 'all', title: '흩어진 무리', text: '울어서 빛기둥을 보고, 그쪽으로 이어진 물길을 찾자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '출구', text: '물고기 떼가 모인 길이 북쪽 출구로 이어진다', goal: { type: 'GOAL' } },
    ],
    goal: { x: 0, z: 104, r: 8 },
    schools: [school(REEF.at(2, 1), -4), school(REEF.at(0, 2), -4), school(REEF.at(1, 3), -4), school(REEF.at(2, 3), -4)],
    gold: 1, goalKind: 'isle', murk: 30,
    friend: [11, '미로', '길을 잃은 게 아니라 탐험 중이었다고 한다'],
    view: { x: REEF.at(4, 4)[0], z: REEF.at(4, 4)[1], name: '미로 끝의 작은 섬' },
    leash: 54,
  },
  // ───────── 3장. 거대한 자연 ─────────
  {
    // 눈보라 치는 설원. 혼자 바람을 맞으면 몸이 식는다: 바위 뒤에서 쉬고, 동료와 붙어 다닌다
    name: '하얀 눈보라',
    line: '바위 뒤에서 쉬고, 동료와 붙어 체온을 지키자',
    theme: T.blizzard,
    map: { south: LAND, north: [200, 0, 30], hills: [[-20, -62, 8, 12], [42, -22, 9, 13], [-52, 18, 10, 14], [8, 52, 8, 12]], floes: [] },
    start: [-84, -72], yaw: -Math.PI * 0.75,
    have: 3,
    lost: [...ring(-58, -50, 2, 4, 18), ...ring(-30, -26, 2, 4, 18), ...ring(0, -6, 2, 4, 18), ...ring(28, 16, 2, 4, 18), ...ring(52, 42, 2, 4, 18), ...ring(-24, 30, 2, 4, 18)],
    missions: [
      { id: 'first', title: '눈보라 속으로', text: '바위 뒤는 바람이 없다. 바위에서 바위로 옮겨 가며 동료를 찾자', goal: { type: 'FOUND', ids: ids(0, 5) } },
      { id: 'all', title: '서로의 곁', text: '동료가 곁에 많을수록 덜 춥다. 나머지도 모두 찾자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바람을 막아 주는 바위', text: '북동쪽 큰 바위 아래까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 70, z: 66, r: 8 },
    schools: NOFISH,
    cold: 1.5, gusts: true,
    shelters: [[-60, -52, 8], [-30, -28, 8], [0, -8, 8], [28, 14, 8], [52, 40, 8], [-24, 32, 8], [70, 66, 9]],
    goalKind: 'rock',
    friend: [11, '눈꽃', '눈보라 속에서도 눈송이를 세고 있었다'],
    view: { x: -24, z: 32, name: '눈보라 속의 바위' },
    leash: 44,
  },
  {
    // 꽁꽁 언 호수. 얇은 얼음은 오래 서 있으면 꺼지고, 찬물에 빠지면 몸이 빨리 식는다
    name: '부서지는 얼음 호수',
    line: '얇은 얼음 위에 오래 서 있지 마라',
    theme: T.pale,
    map: {
      south: [-34, 4, 30], north: [56, 4, 26],
      hills: [[0, -80, 9, 13], [-50, -70, 7, 12], [10, 96, 8, 12]],
      floes: [[-24, 2, 9], [24, 18, 9], [8, 36, 8]],
      thin: [-40, -24, -8, 8, 24, 40].flatMap((x) => [-14, 2, 18, 34].map((z): [number, number, number] => [x, z, 8.5]))
        .filter(([x, z]) => !((x === -24 && z === 2) || (x === 24 && z === 18) || (x === 8 && z === 34))),
    },
    start: [0, -80], yaw: Math.PI,
    have: 4,
    lost: [...ring(0, -64, 4, 8, 26), [-25, 2, 20], [-22, 3, 20], [23, 18, 20], [26, 19, 20], [7, 36, 20], [10, 37, 20], [-20, 76, 24], [34, 78, 24]],
    missions: [
      { id: 'near', title: '얼어붙은 호숫가', text: '호숫가의 넷을 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'ice', title: '얇은 얼음', text: '금이 가면 얼른 옮겨 가자. 눈 덮인 두꺼운 얼음 위에 동료가 있다', goal: { type: 'FOUND', ids: ids(0, 9) } },
      { id: 'far', title: '호수 건너편', text: '건너편 기슭에도 둘이 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '단단한 땅으로', text: '모두 데리고 북쪽 기슭으로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 10, z: 82, r: 8 },
    schools: [[-30, 10, -4], [30, 0, -4], [0, 24, -5], [-50, 30, -4]],
    cold: 0.9, goalKind: 'sun',
    friend: [11, '살얼음', '얇은 얼음 위를 살금살금 잘 걷는다'],
    view: { x: 8, z: 36, name: '호수 한가운데' },
    leash: 50,
  },
  {
    // 뒤에서 눈사태가 쫓아오는 썰매 길. 멈추지 않고 내려가거나, 길가 바위 뒤에서 흘려보낸다
    name: '눈사태를 피해',
    line: '멈추지 말고 미끄러져라. 바위 뒤는 안전하다',
    theme: T.slope,
    map: { south: [40, 5, 26], north: [200, 0, 30], hills: [[76, -30, 6, 12]], floes: [[0, 66, 8], [-40, 80, 8]], run: AVAL,
      rocks: [[-62, runZ(AVAL, -62) + 4, 2.2], [-27, runZ(AVAL, -27) - 5, 2.2], [-9, runZ(AVAL, -9) + 6, 2.2], ...[22, 26, 30].map((x): [number, number, number] => [x, runZ(AVAL, x), 2])],
      ramps: [[-46, runZ(AVAL, -46) - 5, 3.2], [38, runZ(AVAL, 38) + 4, 3.2]],
    },
    start: [-96, -30], yaw: -Math.PI / 2,
    have: 3,
    lost: [onAval(-72, -4), onAval(-54, 4), onAval(-36, -4), onAval(-18, 4), onAval(0, -4), onAval(18, 4), onAval(34, -3), [72, -24, 26], [76, -31, 26], [72, -38, 26]],
    missions: [
      { id: 'run', title: '산이 무너진다', text: '눈사태가 쫓아온다! 바위를 피해 미끄러지며 길 위의 동료를 낚아채자. 길가 큰 바위 뒤는 안전하다', goal: { type: 'FOUND', ids: ids(0, 6) } },
      { id: 'regroup', title: '다시 모이기', text: '길 끝에서 기다리던 셋과, 휩쓸려 내려온 동료를 모으자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '안전한 고개', text: '모두 데리고 동쪽 고개의 쉼터로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 84, z: -30, r: 8 },
    schools: [[-20, 70, -4], [22, 76, -4], [50, 90, -4], [-60, 92, -4]],
    avalanche: { speed: 10.5, delay: 4 },
    shelters: [[-44, runZ(AVAL, -44) + 9, 6], [-4, runZ(AVAL, -4) - 9, 6], [30, runZ(AVAL, 30) + 9, 6]],
    goalKind: 'rock',
    friend: [9, '번개', '눈사태보다 빨리 미끄러진다고 자랑한다'],
    view: { x: 0, z: 66, name: '눈사태가 닿지 않는 바다' },
    leash: 56,
  },
  {
    // 폭풍 치는 바다. 파도가 남쪽으로 밀어낸다: 잠수하면 파도 밑으로 지나갈 수 있다
    name: '파도가 몰아치는 바다',
    line: '파도는 수면에서만 민다. 잠수해서 지나가자',
    theme: T.storm,
    map: {
      south: [-56, 5, 30], north: [76, 5, 24],
      hills: [[0, -90, 10, 14], [15, 108, 8, 12]],
      floes: [[0, -34, 9], [-36, -6, 8], [40, 22, 8], [0, 56, 9]],
      movers: [[-10, 12, 8, 14, 0, 14], [34, -10, 7, 0, 10, 16], [-40, 36, 8, 12, 6, 18], [26, 50, 7, 10, 0, 15]],
      flows: [[0, 74, 0, -44, 100, 5.5, 1]],
    },
    start: [0, -90], yaw: Math.PI,
    have: 4,
    lost: [...ring(0, -76, 4, 8, 26), [-1, -34, 18], [2, -33, 18], [-37, -6, 18], [-34, -5, 18], [39, 22, 18], [42, 23, 18], [-1, 56, 18], [2, 57, 18]],
    missions: [
      { id: 'near', title: '폭풍 전의 바닷가', text: '바닷가의 넷을 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'waves', title: '파도 밑으로', text: '파도가 밀려올 때는 잠수하자. 유빙마다 동료가 버티고 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '해안까지', text: '흩어진 무리를 모아 북쪽 해안으로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 15, z: 96, r: 8 },
    schools: [[-20, -20, -4], [24, -26, -4], [4, 30, -5], [-44, 14, -4]],
    goalKind: 'isle',
    friend: [11, '파도', '큰 파도를 타고 넘는 걸 좋아한다'],
    view: { x: 40, z: 22, name: '폭풍 속의 얼음섬' },
    leash: 46,
  },
  // ───────── 4장. 위험한 여정 ─────────
  {
    // 유빙이 떠 있는 좁은 바다를 눈보라 속에 건넌다. 표범물범이 돈다
    name: '표범물범의 영역',
    line: '눈보라 속, 표범물범을 피해 건너라',
    theme: { sky: '#93a0ae', fog: [10, 85], hemi: ['#d6dee8', '#7f8c9c', 1.6], sun: ['#e4eaf2', 0.9], water: '#4d7f9c', snow: 3.2, card: ['#93a0ae', '#dfe6ee'] },
    map: {
      south: [-22, 9, 28], north: [72, 6, 22],
      hills: [[12, -62, 15, 16], [-60, -60, 9, 13], [62, 92, 12, 14], [-24, 98, 10, 13]],
      floes: [[15, -2, 9], [-12, 14, 7], [10, 30, 11], [34, 18, 6], [-8, 48, 7], [18, 58, 8], [-40, 25, 8], [55, 40, 9], [-30, 55, 6]],
    },
    start: [12, -62], yaw: Math.PI,
    have: 4,
    lost: [[8, 30, 22], [12, 32, 22], [-12, -58, 26], [30, -58, 26], [-6, -46, 26], [24, -46, 26], [0, -40, 26], [18, -40, 26], [36, -46, 26], [-12, -40, 26], [6, -34, 26], [24, -34, 26]],
    missions: [
      { id: 'near', title: '눈보라 속에 혼자', text: '바닷가로 내려가는 비탈에 동료 열이 흩어져 있다. 모두 불러 모으자', goal: { type: 'FOUND', ids: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } },
      { id: 'floe', title: '유빙 위의 동료', text: '언덕을 내려가 바다로. 북쪽 큰 유빙에 동료 둘이 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바다를 건너', text: '유빙에서 유빙으로, 북쪽 해안의 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 20, z: 86, r: 8 },
    schools: [[-20, -5, -3.5], [40, -3, -4], [0, 8, -5], [-45, 5, -4]],
    seals: { path: [[-25, 36], [25, 44], [45, 26], [22, 14], [-25, 22]], limit: 9, chase: 10.5 },
    goalKind: 'isle',
    friend: [0, '용감이', '물범 앞에서도 유빙을 지켰다'],
    view: { x: 55, z: 40, name: '물범이 오지 못하는 유빙' },
    leash: 46,
  },
  {
    // 높은 빙산이 미로를 이룬 바다. 표범물범이 물길을 돌고, 얼음 지붕 밑 지름길이 하나 있다
    name: '거대한 빙산 미로',
    line: '빙산 사이를 도는 물범을 피해 길을 찾자',
    theme: T.rose,
    map: {
      south: [-58, 3, 30], north: [96, 3, 24],
      hills: [[-30, -86, 8, 12]],
      floes: [floeAt(BERGS.at(0, 3), 7), floeAt(BERGS.at(2, 1), 7), floeAt(BERGS.at(3, 3), 7), floeAt(BERGS.at(1, 3), 7), floeAt(BERGS.at(1, 1), 7), floeAt(BERGS.at(3, 0), 7)],
      walls: [...BERGS.walls, ...sides(-40, 11, 3.6)],
      shelves: BERGS.shelves,
    },
    start: [-30, -86], yaw: Math.PI,
    have: 4,
    lost: [
      ...ring(-30, -72, 4, 8, 26),
      lostAt(BERGS.at(0, 3, -1, 0), 16), lostAt(BERGS.at(0, 3, 2, 1), 16), lostAt(BERGS.at(2, 1, -1, 0), 16), lostAt(BERGS.at(2, 1, 2, 1), 16),
      lostAt(BERGS.at(3, 3, -1, 0), 16), lostAt(BERGS.at(3, 3, 2, 1), 16), lostAt(BERGS.at(1, 3, -1, 0), 16), lostAt(BERGS.at(1, 3, 2, 1), 16),
    ],
    missions: [
      { id: 'near', title: '빙산 앞에서', text: '바닷가의 넷을 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'maze', title: '빙산 사이로', text: '울어서 빛기둥을 보자. 물범이 지나가면 유빙에서 유빙으로', goal: { type: 'FOUND' } },
      { id: 'goal', title: '빙산 너머', text: '북쪽 출구로 빠져나가 해안까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 15, z: 108, r: 8 },
    schools: [school(BERGS.at(2, 0), -4), school(BERGS.at(0, 1), -4), school(BERGS.at(3, 2), -4), school(BERGS.at(2, 3), -4)],
    seals: { path: [BERGS.at(2, 0), BERGS.at(3, 0), BERGS.at(3, 1), BERGS.at(3, 2), BERGS.at(2, 2), BERGS.at(1, 2), BERGS.at(1, 1), BERGS.at(0, 1), BERGS.at(0, 0), BERGS.at(1, 0)], limit: -44, chase: 10.5 },
    goalKind: 'isle',
    friend: [11, '빙산이', '빙산 꼭대기를 올려다보다 목이 굳었다'],
    view: { x: BERGS.at(3, 0)[0], z: BERGS.at(3, 0)[1], name: '빙산 사이의 쉼터' },
    leash: 48,
  },
  {
    // 먼바다. 범고래 한 마리가 돈다: 빠르지만 방향을 느리게 트니, 옆으로 꺾어 유빙에 오른다
    name: '검은 지느러미',
    line: '범고래는 크게 돈다. 옆으로 꺾어 따돌려라',
    theme: T.ember,
    map: {
      south: [-60, 5, 30], north: [78, 5, 24],
      hills: [[0, -92, 10, 14], [15, 110, 8, 12]],
      floes: [[0, -38, 9], [-34, -14, 8], [34, -8, 8], [0, 12, 9], [-44, 30, 8], [40, 36, 8], [-6, 52, 9], [-60, 0, 7]],
      flows: [[0, 60, 0, -30, 70, 3, 1]],
    },
    start: [0, -92], yaw: Math.PI,
    have: 5,
    lost: [...ring(0, -78, 4, 8, 26), [-35, -14, 20], [-32, -13, 20], [33, -8, 20], [36, -7, 20], [-45, 30, 20], [-42, 31, 20]],
    missions: [
      { id: 'near', title: '먼바다 앞에서', text: '바닷가의 넷을 모으자', goal: { type: 'FOUND', ids: ids(0, 3) } },
      { id: 'fin', title: '검은 지느러미', text: '지느러미가 다가오면 유빙 위로. 유빙마다 동료가 떨고 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '안전한 해안', text: '무리를 지켜 북쪽 해안까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 15, z: 98, r: 8 },
    schools: [[-20, -24, -4], [22, 4, -4], [-22, 40, -5], [26, 58, -4]],
    orca: { path: [[-50, -22], [48, -14], [58, 36], [0, 62], [-56, 40]], limit: -52, chase: 13.5 },
    goalKind: 'isle',
    friend: [9, '까망이', '검은 지느러미를 제일 먼저 알아봤다'],
    view: { x: -60, z: 0, name: '먼바다의 외딴 유빙' },
    leash: 44,
  },
  {
    // 가장 긴 바다. 물범과 물살이 함께 나온다. 유빙에서 쉬어 가며 스무 마리를 모두 데리고 건넌다
    name: '마지막 바다 건너기',
    line: '스무 마리 모두와 함께, 쉬어 가며 건너자',
    theme: T.sunset,
    map: {
      south: [-78, 4, 30], north: [84, 4, 24],
      hills: [[0, -104, 8, 11]],
      floes: [[0, -58, 9], [-36, -40, 8], [36, -34, 8], [0, -14, 10], [-44, 8, 8], [42, 14, 8], [0, 34, 10], [-34, 56, 8], [36, 60, 8], [-64, -20, 7]],
      flows: [[96, -2, -96, -2, 8, 6], [-96, 46, 96, 46, 8, 6.5]],
    },
    start: [0, -104], yaw: Math.PI,
    have: 5,
    lost: [...ring(0, -94, 9, 9, 26), [-37, -40, 20], [-34, -39, 20], [35, -34, 20], [38, -33, 20], [-45, 8, 20], [-42, 9, 20]],
    missions: [
      { id: 'near', title: '마지막 바다 앞에서', text: '바닷가의 아홉을 모두 모으자', goal: { type: 'FOUND', ids: ids(0, 8) } },
      { id: 'floes', title: '쉬어 가며', text: '유빙에 오르면 무리도 따라 올라온다. 유빙의 여섯도 데려가자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바다를 건너', text: '스무 마리 모두와 북쪽 해안까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 20, z: 102, r: 8 },
    schools: [[-20, -48, -4], [22, -24, -4], [-20, 22, -5], [20, 48, -4]],
    seals: { path: [[-34, -10], [30, 0], [50, 30], [10, 48], [-44, 30]], limit: -46, chase: 11.5 },
    fast: [1, 3], gold: 2, goalKind: 'isle',
    friend: [14, '느림보', '느려도 끝까지 따라온다'],
    view: { x: -64, z: -20, name: '긴 바다의 첫 쉼터' },
    leash: 42,
  },
  // ───────── 5장. 우리의 안식처 ─────────
  {
    // 별빛뿐인 밤. 사냥꾼은 없다. 울음소리와 빛기둥으로 길을 찾고, 별빛이 비치는 얼음길을 건넌다
    name: '별빛을 따라',
    line: '고요한 밤, 울음소리와 빛기둥으로 길을 찾자',
    theme: T.stars,
    map: {
      south: [8, 4, 30], north: [56, 4, 24],
      hills: [[-70, -80, 14, 15], [-20, -50, 9, 13], [40, -60, 10, 14], [-50, -10, 8, 12], [20, 92, 11, 14], [-40, 96, 8, 12]],
      // 호수를 가로지르는 얼음길: 유빙이 맞닿아 이어진다
      floes: [[-30, 10, 8], [-22, 20, 8], [-10, 26, 8], [2, 32, 8], [12, 40, 8], [18, 51, 8], [40, 30, 7], [-52, 36, 7]],
    },
    start: [-70, -80], yaw: -Math.PI * 0.75,
    have: 4,
    lost: [...ring(-20, -50, 3, 5, 16), ...ring(40, -60, 3, 5, 16), ...ring(-50, -10, 2, 4, 16), [-10, 26, 16], [2, 33, 16], [20, 92, 20], [-40, 96, 20]],
    missions: [
      { id: 'hills', title: '별이 뜬 언덕', text: '어두워서 멀리 보이지 않는다. 울어서 빛기둥을 세우자', goal: { type: 'FOUND', ids: ids(0, 7) } },
      { id: 'road', title: '별빛이 비치는 얼음길', text: '호수 위로 이어진 얼음길을 따라가자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '별빛 아래 쉼터', text: '모두 데리고 북쪽 언덕 아래로', goal: { type: 'GOAL' } },
    ],
    goal: { x: 4, z: 78, r: 8 },
    schools: [[-40, 26, -4], [30, 18, -4], [0, 48, -4], [56, 36, -4]],
    gold: 1, goalKind: 'sun',
    friend: [11, '별이', '별자리 이름을 지어 붙인다'],
    view: { x: 40, z: 30, name: '별이 비치는 얼음' },
    leash: 50,
  },
  {
    // 넓은 밤바다의 군도. 유빙과 북쪽 봉우리에 흩어진 동료를 모두 모아 안식처로
    name: '오로라의 밤',
    line: '밤바다에 흩어진 모두를 안식처로',
    theme: { sky: '#0d1a3c', fog: [40, 190], hemi: ['#6a88d8', '#1c2a55', 1.5], sun: ['#a8c4ff', 1.0], water: '#1f4f9c', snow: 0.5, night: true, card: ['#16285c', '#5fe0b8'] },
    map: {
      south: [-70, 5, 30], north: [66, 6, 22],
      hills: [[0, -98, 12, 13], [62, 92, 13, 14], [-26, 98, 11, 13]],
      floes: [[0, -46, 10], [-30, -30, 8], [30, -26, 9], [-10, -6, 9], [40, 4, 8], [-46, 4, 8], [10, 24, 10], [-26, 36, 8], [46, 34, 9], [0, 50, 8], [-52, 50, 7], [62, 56, 7]],
      haven: true,
    },
    start: [0, -98], yaw: Math.PI,
    have: 0,
    lost: [[30, -26, 22], [-46, 4, 22], [46, 34, 22], [-26, 36, 22], [62, 92, 30], [-26, 98, 30], [-18, -94, 26], [18, -94, 26], [-24, -106, 26], [24, -106, 26], [-12, -82, 26], [12, -82, 26], [-24, -88, 26], [24, -88, 26], [0, -76, 26]],
    missions: [
      { id: 'near', title: '밤의 언덕에 혼자', text: '언덕 둘레의 어둠 속에 동료 아홉이 있다. 울음소리로 불러 모으자', goal: { type: 'FOUND', ids: [6, 7, 8, 9, 10, 11, 12, 13, 14] } },
      { id: 'night', title: '어둠 속의 대답', text: '유빙과 북쪽 봉우리에 흩어진 동료 여섯. 빛기둥을 따라가자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '안식처로', text: '북쪽 얼음 절벽 아래, 빛이 솟는 곳까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: HAVEN.x, z: HAVEN.z, r: 11 },
    schools: [[-16, -22, -4], [22, 10, -4], [-30, 20, -5], [28, 50, -4]],
    seals: { path: [[-30, -14], [24, -10], [52, 20], [22, 42], [-38, 22]], limit: -54, chase: 12.2 },
    goalKind: 'colony',
    friend: [5, '오로라', '하늘의 빛을 따라 봉우리까지 올라갔다'],
    view: { x: 62, z: 56, name: '오로라 아래의 유빙' },
    leash: 40,
  },
  {
    // 지금까지 없던 추위. 스물다섯 마리가 한데 모여야 버틴다: 걷다가 멈춰 모이고, 다시 걷는다
    name: '서로의 온기',
    line: '혼자서는 얼어붙는다. 모여서 쉬고, 다시 걷자',
    theme: T.frost,
    map: { south: LAND, north: [200, 0, 30], hills: [[60, -56, 9, 13], [10, -30, 10, 14], [-40, 0, 9, 13], [30, 34, 8, 12], [-66, 58, 10, 14]], floes: [] },
    start: [84, -80], yaw: Math.PI * 0.75,
    have: 5,
    lost: [...ring(56, -52, 4, 5, 18), ...ring(14, -28, 4, 5, 18), ...ring(-36, 2, 4, 5, 18), ...ring(26, 36, 4, 5, 18), ...ring(-24, 46, 4, 5, 18)],
    missions: [
      { id: 'first', title: '얼어붙는 바람', text: '가까운 바위 뒤부터. 동료를 만날수록 덜 춥다', goal: { type: 'FOUND', ids: ids(0, 7) } },
      { id: 'all', title: '서로의 온기', text: '추우면 멈춰서 모여 있자. 스무 마리를 모두 찾는다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바람이 닿지 않는 곳', text: '북서쪽 큰 바위 아래까지 함께', goal: { type: 'GOAL' } },
    ],
    goal: { x: -70, z: 70, r: 9 },
    schools: NOFISH,
    cold: 2.1, gusts: true,
    shelters: [[58, -54, 8], [12, -30, 8], [-38, 0, 8], [28, 34, 8], [-26, 44, 8], [-70, 70, 10]],
    goalKind: 'rock',
    friend: [19, '온기', '추운 친구 곁에 먼저 가서 선다'],
    view: { x: 30, z: 34, name: '바람이 멎는 언덕' },
    leash: 40,
  },
  {
    // 눈보라가 걷힌 아침. 서른 마리를 모아 마지막 언덕을 넘으면, 수백 마리의 무리가 기다린다
    name: '우리가 돌아갈 곳',
    line: '마지막 언덕 너머에서 울음소리가 들린다',
    theme: T.dawn,
    map: {
      south: LAND, north: [200, 0, 30],
      hills: [[-80, -90, 12, 14], [-56, -44, 9, 13], [-6, -62, 8, 12], [44, -34, 10, 14], [-48, 12, 9, 13], [2, 22, 8, 12], [62, 30, 10, 14], [22, 70, 15, 17]],
      floes: [], haven: true,
    },
    start: [-80, -90], yaw: -Math.PI * 0.75,
    have: 6,
    lost: [...ring(-56, -44, 4, 5, 26), ...ring(-6, -62, 4, 5, 26), ...ring(44, -34, 4, 5, 26), ...ring(-48, 12, 4, 5, 26), ...ring(2, 22, 4, 5, 26), ...ring(62, 30, 4, 5, 26)],
    missions: [
      { id: 'gather', title: '따뜻한 아침', text: '눈보라가 걷혔다. 언덕마다 흩어진 친구들을 불러 모으자', goal: { type: 'FOUND', ids: ids(0, 11) } },
      { id: 'all', title: '서른 마리', text: '한 마리도 빠짐없이', goal: { type: 'FOUND' } },
      { id: 'goal', title: '우리가 돌아갈 곳', text: '마지막 언덕을 함께 넘자. 저 너머에서 수많은 울음소리가 들린다', goal: { type: 'GOAL' } },
    ],
    goal: { x: HAVEN.x, z: HAVEN.z, r: 11 },
    schools: NOFISH,
    goalKind: 'colony', colony: 280,
    friend: [23, '할아버지', '안식처로 가는 길을 기억하고 있었다'],
    view: { x: 22, z: 70, name: '마지막 언덕 꼭대기' },
    leash: 60,
  },
]

/** 별: 도착하면 1개, 2/3 이상과 함께면 2개, 흩어진 동료 없이 모두 함께면 3개 (동료는 죽지 않는다) */
export function rate(flock: number, total: number) {
  return flock >= total ? 3 : flock >= (total * 2) / 3 ? 2 : 1
}
