import { create } from 'zustand'

export type Status = 'title' | 'playing' | 'ending'

interface GameState {
  status: Status
  stage: number
  mission: number
  /** 이번 스테이지의 동료 수, 도착했을 때 얻은 별 */
  total: number
  stars: number
  /** 무리 상태: 함께 있음 / 이탈 / 실종 / 사망 / 지금까지 찾은 수 */
  flock: number
  stray: number
  missing: number
  dead: number
  found: number
  fish: number
  /** 물속에 있는가 (화면이 파랗게 바뀐다), 남은 숨 0~100 */
  under: boolean
  air: number
  toast: { id: number; title: string; sub?: string; big?: boolean } | null
}

// HUD가 구독하는 최소한의 상태. 매 프레임 바뀌는 값은 world.ts 에 둔다.
export const useGame = create<GameState>(() => ({
  status: 'title',
  stage: 0,
  mission: 0,
  total: 0,
  stars: 0,
  flock: 0,
  stray: 0,
  missing: 0,
  dead: 0,
  found: 0,
  fish: 0,
  under: false,
  air: 100,
  toast: null,
}))

let toastId = 0
export function toast(title: string, sub?: string, big = false) {
  useGame.setState({ toast: { id: ++toastId, title, sub, big } })
}
