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
