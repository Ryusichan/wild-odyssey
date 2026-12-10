// 진행 상황 저장 (브라우저 localStorage)

export interface SaveData {
  v: 1
  mission: number
  /** 동료 15마리의 상태를 한 글자씩: l(아직 못 찾음) f(함께) d(사망) */
  buddies: string
  fish: number
}

const KEY = 'penguin-save'

export function loadSave(): SaveData | null {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return d && d.v === 1 && typeof d.buddies === 'string' ? d : null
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
