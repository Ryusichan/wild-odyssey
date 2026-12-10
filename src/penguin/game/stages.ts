// 스테이지 5개. 스테이지마다 맵(지형)·분위기(하늘·빛·날씨)·할 일이 모두 다르고, 뒤로 갈수록 어렵다.
import { CAVE, HAVEN, runZ, type MapDef, type Run } from './terrain'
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
  /** 밤하늘의 별과 오로라 */
  night?: boolean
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
  /** 처음부터 함께 있는 동료 수 */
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
  /** 이 거리보다 멀어지면 동료가 뒤처진다 (작을수록 어렵다) */
  leash: number
}

/** 2스테이지의 썰매 길: 서쪽 꼭대기에서 동굴 앞까지 굽이치며 내려간다 */
const SLED: Run = { x0: -86, x1: 48, z: -78, amp: 9, top: 34, half: 11 }
/** 썰매 길 위의 동료: 길 가운데에서 side 만큼 비켜 서 있다. 가까이 지나가야 낚아챌 수 있다 */
const onSled = (x: number, side: number): [number, number, number] => [x, runZ(SLED, x) + side, 9]

export const STAGES: Stage[] = [
  {
    // 높은 산꼭대기에서 시작해 언덕을 타고 바닷가까지 내려간 뒤, 앞바다의 둥근 유빙까지 잠깐 헤엄쳐 둘을 데려온다. 위험은 없다
    name: '눈 언덕',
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
    leash: 64,
  },
  {
    // 썰매장: 서쪽 꼭대기에서 굽이치는 긴 골짜기를 미끄러져 내려가며 길 위의 동료를 낚아채고, 끝의 동굴까지
    name: '얼음 동굴',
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
    },
    start: [-90, -78], yaw: -Math.PI / 2,
    have: 0,
    // 앞의 일곱은 썰매 길 위에 좌우로 번갈아 서 있고, 뒤의 셋은 동굴 안에 있다
    lost: [
      onSled(-66, -4), onSled(-48, 4), onSled(-30, -4), onSled(-12, 4), onSled(6, -4), onSled(22, 4), onSled(38, -3),
      [CAVE.x + 2, CAVE.z - 3, 13], [CAVE.x - 2, CAVE.z - 5, 13], [CAVE.x + 3, CAVE.z - 7, 13],
    ],
    missions: [
      { id: 'sled', title: '썰매 길', text: '배를 깔고 골짜기를 미끄러져 내려가자. 빛기둥 곁을 스치면 동료를 낚아챈다', goal: { type: 'FOUND', ids: [0, 1, 2, 3, 4, 5, 6] } },
      { id: 'cave', title: '골짜기 끝의 동굴', text: '길이 끝나는 곳, 동쪽 동굴 안에서 불러 보자', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바닷가로', text: '고개를 넘어 북쪽 바닷가 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 62, z: 16, r: 8 },
    schools: [[-20, 64, -4], [22, 70, -4], [50, 90, -4], [-60, 92, -4]],
    leash: 56,
  },
  {
    // 섬이 흩어진 넓은 만. 언덕에서 바다로 뛰어들어 물고기를 잡고 큰 섬까지
    name: '물고기 만',
    line: '물범보다 먼저 물고기를 잡고 큰 섬으로',
    theme: { sky: '#ffc891', fog: [45, 190], hemi: ['#ffe6c8', '#d89a78', 1.7], sun: ['#ff9c55', 2.3], water: '#3fb8b0', snow: 0.3, card: ['#ffc891', '#ff9c7a'] },
    map: {
      south: [-56, 6, 30], north: [140, 0, 30],
      hills: [[0, -92, 13, 14], [-60, -88, 8, 12], [58, -86, 8, 12]],
      floes: [[0, -22, 10], [-36, -12, 8], [36, -6, 9], [-16, 24, 9], [26, 36, 10], [0, 72, 15], [-56, 30, 8], [62, 46, 8], [-34, 76, 7]],
    },
    start: [0, -92], yaw: Math.PI,
    have: 0,
    lost: [[24, 35, 18], [28, 38, 18], [-18, -76, 26], [18, -76, 26], [-12, -66, 26], [12, -66, 26], [-24, -88, 26], [24, -88, 26]],
    missions: [
      { id: 'near', title: '다들 어디 있지?', text: '언덕 둘레에 동료 여섯이 흩어져 있다. 울음소리로 불러 모으자', goal: { type: 'FOUND', ids: [2, 3, 4, 5, 6, 7] } },
      { id: 'fish', title: '배고픈 무리', text: '언덕을 미끄러져 바다로! 힘껏 헤엄치면 잠수한다. 물고기 6마리', goal: { type: 'FISH', count: 6 } },
      { id: 'bay', title: '섬 위의 둘', text: '만 가운데 섬에 동료가 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '큰 섬으로', text: '모두 데리고 북쪽 큰 섬의 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 0, z: 72, r: 9 },
    schools: [[-20, -36, -4], [24, -26, -4], [4, 6, -5], [-40, 12, -4]],
    rivals: [[-30, -2], [30, 12]],
    leash: 50,
  },
  {
    // 유빙이 떠 있는 좁은 바다를 눈보라 속에 건넌다. 표범물범이 돈다
    name: '위험한 바다',
    line: '눈보라 속, 표범물범을 피해 건너라',
    theme: { sky: '#93a0ae', fog: [10, 85], hemi: ['#d6dee8', '#7f8c9c', 1.6], sun: ['#e4eaf2', 0.9], water: '#4d7f9c', snow: 3.2, card: ['#93a0ae', '#dfe6ee'] },
    map: {
      south: [-22, 9, 28], north: [72, 6, 22],
      hills: [[12, -62, 15, 16], [-60, -60, 9, 13], [62, 92, 12, 14], [-24, 98, 10, 13]],
      floes: [[15, -2, 9], [-12, 14, 7], [10, 30, 11], [34, 18, 6], [-8, 48, 7], [18, 58, 8], [-40, 25, 8], [55, 40, 9], [-30, 55, 6]],
    },
    start: [12, -62], yaw: Math.PI,
    have: 0,
    lost: [[8, 30, 22], [12, 32, 22], [-12, -58, 26], [30, -58, 26], [-6, -46, 26], [24, -46, 26], [0, -40, 26], [18, -40, 26], [36, -46, 26], [-12, -40, 26], [6, -34, 26], [24, -34, 26]],
    missions: [
      { id: 'near', title: '눈보라 속에 혼자', text: '바닷가로 내려가는 비탈에 동료 열이 흩어져 있다. 모두 불러 모으자', goal: { type: 'FOUND', ids: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } },
      { id: 'floe', title: '유빙 위의 동료', text: '언덕을 내려가 바다로. 북쪽 큰 유빙에 동료 둘이 있다', goal: { type: 'FOUND' } },
      { id: 'goal', title: '바다를 건너', text: '유빙에서 유빙으로, 북쪽 해안의 깃발까지', goal: { type: 'GOAL' } },
    ],
    goal: { x: 20, z: 86, r: 8 },
    schools: [[-20, -5, -3.5], [40, -3, -4], [0, 8, -5], [-45, 5, -4]],
    seals: { path: [[-25, 36], [25, 44], [45, 26], [22, 14], [-25, 22]], limit: 9, chase: 10.5 },
    leash: 46,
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
    leash: 40,
  },
]

/** 별: 도착하면 1개, 아무도 잃지 않고 2/3 이상과 함께면 2개, 이탈 없이 모두 함께면 3개 */
export function rate(flock: number, total: number, dead: number) {
  return flock >= total ? 3 : dead === 0 && flock >= (total * 2) / 3 ? 2 : 1
}
