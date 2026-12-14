// 진행 상황 저장 (브라우저 localStorage)
export interface SaveData { v: 1; mission: number; level: number; xp: number; seen: string[]; plays?: string[]; caught?: number }

const KEY = 'mantis-save'

export function loadSave(): SaveData | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return d && d.v === 1 ? d : null
  } catch {
    return null // 저장소를 못 쓰는 환경에서는 새 게임으로
  }
}
export function writeSave(d: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* 저장만 건너뛴다 */ }
}
export function clearSave() {
  try { localStorage.removeItem(KEY) } catch { /* 지울 것이 없다 */ }
}
