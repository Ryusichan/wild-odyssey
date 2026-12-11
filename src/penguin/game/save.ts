// 스테이지마다 얻은 별을 저장한다 (브라우저 localStorage)
const KEY = 'penguin-stars'

export function loadStars(): number[] {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(d) ? d.map((n) => Number(n) || 0) : []
  } catch {
    return [] // 저장소를 못 쓰는 환경에서는 처음부터
  }
}

/** 번호 모음을 저장한다: 만난 특별한 친구(penguin-friends), 찾은 풍경(penguin-cards), 고른 꾸미기(penguin-look) */
export function loadSet(key: string): number[] {
  try {
    const d = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(d) ? d.map(Number) : []
  } catch {
    return []
  }
}
export function saveSet(key: string, list: number[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // 저장만 건너뛴다
  }
}
/** 모음에 하나 넣는다. 새로 들어갔으면 true */
export function addSet(key: string, n: number) {
  const d = loadSet(key)
  if (d.includes(n)) return false
  saveSet(key, [...d, n])
  return true
}
/** 꾸미기: 0 = 목도리와 귀마개(별 12개), 1 = 황금 왕관(별 36개) */
export const LOOKS = [
  { name: '목도리와 귀마개', need: 12 },
  { name: '황금 왕관', need: 36 },
]

/** 황금 물고기를 잡은 스테이지 (번호 목록) */
export function loadGold(): number[] {
  try {
    const d = JSON.parse(localStorage.getItem('penguin-gold') ?? '[]')
    return Array.isArray(d) ? d.map(Number) : []
  } catch {
    return []
  }
}
export function saveGold(stage: number) {
  const d = loadGold()
  if (d.includes(stage)) return
  try {
    localStorage.setItem('penguin-gold', JSON.stringify([...d, stage]))
  } catch {
    // 저장만 건너뛴다
  }
}

/** 더 많이 얻었을 때만 고쳐 쓴다 */
export function saveStars(stage: number, n: number) {
  const d = loadStars()
  for (let i = 0; i <= stage; i++) d[i] = d[i] ?? 0
  if (n <= d[stage]) return
  d[stage] = n
  try {
    localStorage.setItem(KEY, JSON.stringify(d))
  } catch {
    // 저장만 건너뛴다
  }
}
