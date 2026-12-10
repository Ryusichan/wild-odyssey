import { create } from 'zustand'

/** title(스테이지 선택) → playing → clear(도안 완성) */
export type Status = 'title' | 'playing' | 'clear'

interface GameState {
  status: Status
  stage: number
  /** 들고 있는 블럭 (아래 → 위) */
  carried: string[]
  /** 건축대 내용이 바뀔 때마다 증가 — HUD 도안을 다시 그리게 한다 */
  rev: number
  /** 지금 할 수 있는 행동 안내 */
  prompt: string
  stageTime: number
  /** 스테이지별 최고 기록(초). 아직 못 깬 스테이지는 null */
  best: (number | null)[]
}

const KEY = 'mallang-block-best'

function loadBest(): (number | null)[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return [] // 저장소를 못 쓰는 환경에서는 기록 없이 진행
  }
}

// HUD가 구독하는 최소한의 상태. 매 프레임 바뀌는 값은 world.ts 에 둔다.
export const useGame = create<GameState>(() => ({
  status: 'title',
  stage: 0,
  carried: [],
  rev: 0,
  prompt: '',
  stageTime: 0,
  best: loadBest(),
}))

export function saveClear(stage: number, time: number) {
  const best = [...useGame.getState().best]
  while (best.length <= stage) best.push(null)
  const old = best[stage]
  best[stage] = old == null ? time : Math.min(old, time)
  useGame.setState({ best })
  try {
    localStorage.setItem(KEY, JSON.stringify(best))
  } catch {
    // 기록 저장만 건너뛴다
  }
}
