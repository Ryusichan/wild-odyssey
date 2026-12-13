import { create } from 'zustand'

/** cut = 동면·엔딩 같은 장면 전환 화면, paused = 플레이 도중 메뉴를 열어 멈춘 상태 */
export type Status = 'title' | 'playing' | 'paused' | 'cut'
export type Season = 'spring' | 'autumn' | 'winter'
/** 하늘: 낮, 밤(별과 오로라), 폭우 */
export type Sky = 'day' | 'night' | 'storm'

interface GameState {
  status: Status
  cut: 'winter' | 'ending' | null
  season: Season
  sky: Sky
  grown: boolean
  /** 성장 레벨과 다음 레벨까지 찬 정도(0~1) */
  level: number
  xp: number
  mission: number
  fat: number
  /** 먹기 미션에서 지금까지 먹은 수 */
  eaten: number
  scent: boolean
  /** 지금 할 수 있는 행동 (없으면 빈 문자열) */
  prompt: string
  toast: { id: number; title: string; sub?: string; big?: boolean } | null
}

// HUD가 구독하는 최소한의 상태. 매 프레임 바뀌는 값은 world.ts 에 둔다.
export const useGame = create<GameState>(() => ({
  status: 'title',
  cut: null,
  season: 'spring',
  sky: 'day',
  grown: false,
  level: 1,
  xp: 0,
  mission: 0,
  fat: 0,
  eaten: 0,
  scent: false,
  prompt: '',
  toast: null,
}))

let toastId = 0
export function toast(title: string, sub?: string, big = false) {
  useGame.setState({ toast: { id: ++toastId, title, sub, big } })
}
