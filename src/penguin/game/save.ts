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
/**
 * 꾸미기. 번호(순서)가 저장되므로 새 물건은 끝에만 덧붙인다.
 * slot 이 같은 것은 한 번에 하나만 쓴다 (머리 / 얼굴 / 목)
 */
export type LookSlot = 'head' | 'face' | 'neck'
export const LOOKS: { name: string; need: number; slot: LookSlot; icon: string }[] = [
  { name: '목도리와 귀마개', need: 12, slot: 'neck', icon: '🧣' },
  { name: '황금 왕관', need: 50, slot: 'head', icon: '👑' },
  { name: '선글라스', need: 3, slot: 'face', icon: '🕶️' },
  { name: '나비넥타이', need: 6, slot: 'neck', icon: '🎀' },
  { name: '털모자', need: 9, slot: 'head', icon: '🧶' },
  { name: '안전 고깔', need: 15, slot: 'head', icon: '🚧' },
  { name: '하트 안경', need: 20, slot: 'face', icon: '💗' },
  { name: '개구리 모자', need: 25, slot: 'head', icon: '🐸' },
  { name: '산타 모자', need: 30, slot: 'head', icon: '🎅' },
  { name: '신사 모자', need: 36, slot: 'head', icon: '🎩' },
  { name: '카우보이 모자', need: 42, slot: 'head', icon: '🤠' },
]

/** 꾸미기는 일단 빼 두었다. true 로 바꾸면 타이틀의 [꾸미기] 단추와 고른 물건이 다시 나온다 */
export const LOOK_ON = false

/** 주소에 ?look=2,4 를 붙이면 그 꾸미기로 본다 (확인용) */
export function loadLook(): number[] {
  const q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('look') : null
  return q ? q.split(',').map(Number) : LOOK_ON ? loadSet('penguin-look') : []
}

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
