// 진행 상황 저장 (브라우저 localStorage)

import { STORY } from './story'

export interface SaveData {
  v: 1
  /** 이야기 판: 4 = 미션 40개, 3 = 35개, 2 = 32개 (없으면 12개이던 때의 저장) */
  s?: 2 | 3 | 4
  mission: number
  fat: number
  /** 성장 레벨과 그 레벨에서 쌓은 경험 (예전 저장에는 없다) */
  level?: number
  xp?: number
  /** 한 번이라도 해 본 놀이 */
  plays?: string[]
  /** 연어 낚시: 가장 큰 연어(cm)와 잡은 수 */
  fishBest?: number
  fishCount?: number
  /** 만난 동물, 나무에 남긴 영역 표시, 새 굴에 깐 잠자리(0~4) */
  seen?: string[]
  marks?: { x: number; y: number; z: number; ry: number }[]
  nest?: number
}

const KEY = 'grizzly-save'
/** 미션이 32개이던 때의 순서 */
const V2_IDS = ['out', 'follow', 'butterfly', 'berries', 'findmom', 'splash', 'fish', 'honey', 'bees', 'perch', 'seek', 'hide', 'golden', 'feast', 'fatten', 'sleep', 'wake', 'swim', 'ledge', 'wolves', 'grubs', 'fox', 'run', 'summit', 'strange', 'standoff', 'deer', 'hardwinter', 'shelter', 'mark', 'memory', 'legend']
/** 미션이 35개이던 때의 순서 */
const V3_IDS = [...V2_IDS.slice(0, 26), 'wind', 'storm', ...V2_IDS.slice(26, 31), 'stars', 'legend']
const OLD_IDS = ['out', 'follow', 'butterfly', 'berries', 'fish', 'honey', 'hide', 'fatten', 'sleep', 'swim', 'wolves', 'summit']

export function loadSave(): SaveData | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!d || d.v !== 1) return null
    // 미션이 12개이던 때의 저장: 같은 미션의 새 번호로 옮긴다 (끝까지 깬 저장은 새 4장의 다음 이야기부터)
    if (d.s !== 2 && d.s !== 3 && d.s !== 4) {
      const id = OLD_IDS[d.mission]
      const i = STORY.findIndex((m) => m.id === (id ?? 'strange'))
      d.mission = i < 0 ? 0 : i
      d.s = 4
    }
    // 미션이 32개·35개이던 때의 저장: 같은 미션의 새 번호로 (다 깬 저장은 그대로 다 깬 것으로)
    if (d.s === 2 || d.s === 3) {
      const id = (d.s === 2 ? V2_IDS : V3_IDS)[d.mission]
      d.mission = id ? Math.max(0, STORY.findIndex((m) => m.id === id)) : STORY.length
      d.s = 4
    }
    return d
  } catch {
    return null // 저장소를 못 쓰는 환경에서는 새 게임으로
  }
}

export function writeSave(d: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    // 저장만 건너뛴다
  }
}

export function clearSave() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // 지울 것이 없다
  }
}
