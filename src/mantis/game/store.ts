import { create } from 'zustand'

/** cut = 엔딩 화면, paused = 메뉴를 열어 멈춘 상태 */
export type Status = 'title' | 'playing' | 'paused' | 'cut' | 'born'
/** 아이가 지금 무엇을 하는가 (화면 위쪽 경고) */
export type Alert = '' | 'seen' | 'hand' | 'net' | 'search' | 'frog' | 'bird' | 'fish' | 'lizard' | 'car' | 'step'

interface GameState {
  status: Status
  mission: number
  level: number
  /** 다음 레벨까지 찬 정도 (0~1) */
  xp: number
  /** 세는 미션에서 지금까지 한 수 */
  count: number
  /** 위장 중인가, 지금 자리가 얼마나 잘 숨겨 주는가 (0~1) */
  camo: boolean
  cover: number
  alert: Alert
  /** 날 수 있는 힘 (0~1). 성충만 쓴다 */
  energy: number
  /** 지금 할 수 있는 행동 (없으면 빈 문자열) */
  prompt: string
  toast: { id: number; title: string; sub?: string; big?: boolean } | null
  /** 방금 다 먹고 얻은 경험치 (+N 으로 잠깐 띄운다) */
  gain: { id: number; n: number } | null
  /** 공중에 떠 있는가 (점프 버튼이 활공·날기로 바뀐다) */
  air: boolean
  /** 몇 세대째인가, 미션 없이 자유롭게 자라는 중인가 */
  gen: number
  free: boolean
}

// HUD 가 구독하는 최소한의 상태. 매 프레임 바뀌는 값은 world.ts 에 둔다.
export const useGame = create<GameState>(() => ({
  status: 'title', mission: 0, level: 1, xp: 0, count: 0, camo: false, cover: 0, alert: '', energy: 1, prompt: '', toast: null, gain: null, air: false, gen: 1, free: false,
}))

let toastId = 0
export function toast(title: string, sub?: string, big = false) {
  useGame.setState({ toast: { id: ++toastId, title, sub, big } })
}
