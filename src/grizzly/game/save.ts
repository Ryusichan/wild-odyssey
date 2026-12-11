// 진행 상황 저장 (브라우저 localStorage)

import { STORY } from './story'

export interface SaveData {
  v: 1
  /** 이야기 판: 2 = 미션 32개 (없으면 12개이던 때의 저장) */
  s?: 2
  mission: number
  fat: number
  /** 성장 레벨과 그 레벨에서 쌓은 경험 (예전 저장에는 없다) */
  level?: number
  xp?: number
}

const KEY = 'grizzly-save'
const OLD_IDS = ['out', 'follow', 'butterfly', 'berries', 'fish', 'honey', 'hide', 'fatten', 'sleep', 'swim', 'wolves', 'summit']

export function loadSave(): SaveData | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (!d || d.v !== 1) return null
    // 미션이 12개이던 때의 저장: 같은 미션의 새 번호로 옮긴다 (끝까지 깬 저장은 새 4장의 다음 이야기부터)
    if (d.s !== 2) {
      const id = OLD_IDS[d.mission]
      const i = STORY.findIndex((m) => m.id === (id ?? 'strange'))
      d.mission = i < 0 ? 0 : i
      d.s = 2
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
