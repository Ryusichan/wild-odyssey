// 이야기와 동료 배치는 데이터로 둔다.
import { CAVE, HAVEN, HILL } from './terrain'

export type P2 = [number, number]

/** 처음에 동료들이 흩어져 있는 곳 */
export type Group = 'near' | 'land' | 'cave' | 'bay' | 'sea'
export interface Buddy { x: number; z: number; group: Group; /** 이 거리 안에서 울어야 듣는다 (동굴 속은 소리가 잘 안 닿는다) */ hear: number }

const b = (x: number, z: number, group: Group, hear = 30): Buddy => ({ x, z, group, hear })
export const BUDDIES: Buddy[] = [
  b(-42, -58, 'near'), b(-38, -52, 'near'), b(-46, -50, 'near'),
  b(-5, -70, 'land'), b(0, -64, 'land'), b(-95, -40, 'land'), b(-100, -46, 'land'), b(30, -45, 'land'),
  b(CAVE.x + 2, CAVE.z - 3, 'cave', 13), b(CAVE.x - 2, CAVE.z - 5, 'cave', 13), b(CAVE.x + 3, CAVE.z - 7, 'cave', 13),
  b(13, -2, 'bay', 18), b(17, 0, 'bay', 18),
  b(8, 30, 'sea', 22), b(12, 32, 'sea', 22),
]

export const SPAWN: P2 = [HILL.x, HILL.z]
/** 다시 일어나는 곳: 남쪽 바닷가 / 북쪽 바닷가 */
export const CAMP_SOUTH: P2 = [10, -36]
export const CAMP_NORTH: P2 = [20, 86]
export const HAVEN_ZONE = { x: HAVEN.x, z: HAVEN.z, r: 11 }

/** 물고기 떼 [x, z, 깊이(y)] — 표범물범이 오지 않는 남쪽 만 */
export const SCHOOLS: [number, number, number][] = [[-20, -5, -3.5], [40, -3, -4], [0, 8, -5], [-45, 5, -4]]

/** 표범물범이 도는 길 (바다 한가운데) */
export const SEAL_PATH: P2[] = [[-25, 36], [25, 44], [45, 26], [22, 14], [-25, 22]]
/** 이 선보다 남쪽(만)으로는 오지 않는다 */
export const SEAL_LIMIT = 9

export type Goal =
  | { type: 'EVENT'; event: string }
  /** 해당 무리의 동료를 모두 찾는다 */
  | { type: 'GROUP'; groups: Group[] }
  | { type: 'FISH'; count: number }
  /** 북쪽 해안에 오른다 */
  | { type: 'NORTH' }
  /** 뒤처지거나 실종된 동료가 없다 */
  | { type: 'REGROUP' }
  /** 무리와 함께 안식처에 도착한다 */
  | { type: 'HAVEN' }

export interface Mission { id: string; chapter: number; title: string; text: string; goal: Goal }

export const CHAPTERS = ['1 · 혼자 남은 펭귄', '2 · 작은 무리', '3 · 바다를 건너', '4 · 안식처']

export const STORY: Mission[] = [
  { id: 'slide', chapter: 0, title: '눈보라가 지나간 뒤', text: '아무도 없다. 배를 깔고 언덕을 미끄러져 내려가 보자', goal: { type: 'EVENT', event: 'slid' } },
  { id: 'call', chapter: 0, title: '누구 없어요?', text: '울음소리를 내면 근처의 동료가 대답한다. 언덕 아래에서 불러 보자', goal: { type: 'GROUP', groups: ['near'] } },
  { id: 'gather', chapter: 1, title: '흩어진 동료들', text: '빙원 곳곳에서 울어 보자. 빛기둥이 대답한 동료의 위치다. 걷기 힘들면 배로 밀고 가자(오르막은 걸어서)', goal: { type: 'GROUP', groups: ['near', 'land'] } },
  { id: 'cave', chapter: 1, title: '얼음 동굴', text: '동쪽 얼음 동굴 안에서 희미한 소리가 난다. 안에 들어가서 불러 보자', goal: { type: 'GROUP', groups: ['cave'] } },
  { id: 'fish', chapter: 1, title: '배고픈 무리', text: '남쪽 만에 뛰어들자. 물에서 힘껏 헤엄치면 저절로 잠수한다. 물고기 5마리를 잡자', goal: { type: 'FISH', count: 5 } },
  { id: 'bay', chapter: 1, title: '유빙 위의 둘', text: '만 가운데 유빙에 동료가 있다. 헤엄쳐 가서 데려오자', goal: { type: 'GROUP', groups: ['bay'] } },
  { id: 'cross', chapter: 2, title: '위험한 바다', text: '표범물범이 돈다. 유빙에서 유빙으로, 무리를 이끌고 북쪽 해안까지', goal: { type: 'NORTH' } },
  { id: 'regroup', chapter: 2, title: '모두 왔을까', text: '뒤처지거나 사라진 동료가 있다. 울음소리로 찾아 다시 모으자', goal: { type: 'REGROUP' } },
  { id: 'haven', chapter: 3, title: '안식처로', text: '북쪽 얼음 절벽 아래 안식처까지 무리를 데려가자', goal: { type: 'HAVEN' } },
]

/** 이 미션부터는 북쪽 해안에서 다시 일어난다 */
export const NORTH_AT = STORY.findIndex((m) => m.id === 'regroup')
