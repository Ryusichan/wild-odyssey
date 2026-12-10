// 동료·물고기·물범의 배치. 스테이지 구성은 stages.ts 에 있다.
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
