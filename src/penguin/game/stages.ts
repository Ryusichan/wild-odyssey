// 스테이지 5개. 같은 남극을 무대로, 스테이지마다 분위기(하늘·빛·날씨)와 할 일이 다르다.
import { HAVEN } from './terrain'
import { CAMP_NORTH, CAMP_SOUTH, SPAWN, type P2 } from './story'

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
  /** 밤하늘의 별과 오로라 */
  night?: boolean
  /** 스테이지 선택 화면의 카드 색 */
  card: [string, string]
}

export type Goal =
  | { type: 'EVENT'; event: string }
  /** 흩어진 동료를 찾는다 (ids 가 있으면 그 동료들만) */
  | { type: 'FOUND'; ids?: number[] }
  | { type: 'FISH'; count: number }
  /** 북쪽 해안에 오른다 */
  | { type: 'NORTH' }
  /** 무리와 함께 골인 지점에 도착한다 */
  | { type: 'GOAL' }

export interface Mission { id: string; title: string; text: string; goal: Goal }

export interface Stage {
  name: string
  /** 선택 화면에 보이는 한 줄 설명 */
  line: string
  theme: Theme
  start: P2
  /** 시작할 때 카메라가 보는 방향 */
  yaw: number
  /** 처음부터 함께 있는 동료 (BUDDIES 의 번호) */
  have: number[]
  /** 찾아야 하는 동료: 번호, 또는 [번호, x, z] 로 자리를 옮겨서 */
  lost: (number | [number, number, number])[]
  missions: Mission[]
  /** 골인 지점 */
  goal: { x: number; z: number; r: number }
  /** 표범물범이 나오는가 */
  seals: boolean
  /** 난이도(뒤로 갈수록 어렵다): 이 거리보다 멀어지면 동료가 뒤처진다 / 표범물범이 쫓는 속도 */
  leash: number
  chase: number
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i)

export const STAGES: Stage[] = [
  {
    name: '눈 언덕',
    line: '울음소리로 흩어진 동료를 찾자',
    theme: { sky: '#bfe3f7', fog: [50, 210], hemi: ['#ffffff', '#b9d8ee', 1.9], sun: ['#fff8ec', 2.2], water: '#49b0e4', snow: 1, card: ['#bfe3f7', '#ffffff'] },
    start: SPAWN, yaw: -Math.PI * 0.75,
    have: [], lost: range(0, 7),
    missions: [
      { id: 'slide', title: '눈보라가 지나간 뒤', text: '배를 깔고 언덕을 미끄러져 내려가 보자', goal: { type: 'EVENT', event: 'slid' } },
      { id: 'call', title: '누구 없어요?', text: '울음소리를 내면 근처의 동료가 대답한다', goal: { type: 'FOUND', ids: [0, 1, 2] } },
      { id: 'gather', title: '흩어진 동료들', text: '빛기둥이 대답한 동료의 위치다. 모두 찾자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바닷가로', text: '모두 데리고 남쪽 바닷가 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: CAMP_SOUTH[0], z: CAMP_SOUTH[1], r: 8 },
    seals: false, leash: 64, chase: 0,
  },
  {
    name: '얼음 동굴',
    line: '동굴 속 희미한 소리를 따라',
    theme: { sky: '#c3b2ee', fog: [40, 170], hemi: ['#ecdcff', '#8f7fc8', 1.6], sun: ['#ffb4dc', 1.9], water: '#7c8fe6', snow: 0.6, card: ['#c3b2ee', '#ffd0ea'] },
    start: [CAMP_SOUTH[0] + 9, CAMP_SOUTH[1] - 4], yaw: -Math.PI * 0.6,
    have: [0, 1, 2], lost: [7, 8, 9, 10],
    missions: [
      { id: 'cave', title: '얼음 동굴', text: '동쪽 얼음 동굴 안에 들어가서 불러 보자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '돌아가자', text: '모두 데리고 바닷가 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: CAMP_SOUTH[0], z: CAMP_SOUTH[1], r: 8 },
    seals: false, leash: 56, chase: 0,
  },
  {
    name: '물고기 만',
    line: '물범보다 먼저 물고기를 잡자',
    theme: { sky: '#ffc891', fog: [45, 190], hemi: ['#ffe6c8', '#d89a78', 1.7], sun: ['#ff9c55', 2.3], water: '#3fb8b0', snow: 0.3, card: ['#ffc891', '#ff9c7a'] },
    start: [CAMP_SOUTH[0] - 2, CAMP_SOUTH[1] + 10], yaw: Math.PI,
    have: range(0, 5), lost: [11, 12],
    missions: [
      { id: 'fish', title: '배고픈 무리', text: '만에 뛰어들어 힘껏 헤엄치면 잠수한다. 물고기 6마리', goal: { type: 'FISH', count: 6 } },
      { id: 'bay', title: '유빙 위의 둘', text: '만 가운데 유빙에 동료가 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '배부른 귀환', text: '모두 데리고 바닷가 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: CAMP_SOUTH[0], z: CAMP_SOUTH[1], r: 8 },
    seals: false, leash: 50, chase: 0,
  },
  {
    name: '위험한 바다',
    line: '눈보라 속, 표범물범을 피해 건너라',
    theme: { sky: '#93a0ae', fog: [10, 85], hemi: ['#d6dee8', '#7f8c9c', 1.6], sun: ['#e4eaf2', 0.9], water: '#4d7f9c', snow: 3.2, card: ['#93a0ae', '#dfe6ee'] },
    start: [15, -2], yaw: Math.PI,
    have: [...range(0, 7), 11, 12], lost: [13, 14],
    missions: [
      { id: 'floe', title: '유빙 위의 동료', text: '북쪽 큰 유빙에 동료 둘이 있다', goal: { type: 'FOUND' } },
      { id: 'cross', title: '바다를 건너', text: '유빙에서 유빙으로, 북쪽 해안까지', goal: { type: 'NORTH' } },
      { id: 'goal', title: '해안 깃발까지', text: '뒤처진 동료를 불러 모아 깃발로', goal: { type: 'GOAL' } },
    ],
    goal: { x: CAMP_NORTH[0], z: CAMP_NORTH[1], r: 8 },
    seals: true, leash: 46, chase: 10.5,
  },
  {
    name: '오로라의 밤',
    line: '모두를 안식처로',
    theme: { sky: '#0d1a3c', fog: [40, 190], hemi: ['#6a88d8', '#1c2a55', 1.5], sun: ['#a8c4ff', 1.0], water: '#1f4f9c', snow: 0.5, night: true, card: ['#16285c', '#5fe0b8'] },
    start: CAMP_NORTH, yaw: 0,
    have: range(0, 8),
    lost: [[9, 18, 58], [10, -8, 48], [11, 55, 40], [12, -30, 55], [13, 62, 86], [14, -22, 92]],
    missions: [
      { id: 'night', title: '어둠 속의 대답', text: '유빙과 해안에 흩어진 동료 여섯. 빛기둥을 따라가자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '안식처로', text: '북쪽 얼음 절벽 아래, 빛이 솟는 곳까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: HAVEN.x, z: HAVEN.z, r: 11 },
    seals: true, leash: 40, chase: 12.2,
  },
]

/** 별: 도착하면 1개, 아무도 잃지 않고 2/3 이상과 함께면 2개, 이탈 없이 모두 함께면 3개 */
export function rate(flock: number, total: number, dead: number) {
  return flock >= total ? 3 : dead === 0 && flock >= (total * 2) / 3 ? 2 : 1
}
