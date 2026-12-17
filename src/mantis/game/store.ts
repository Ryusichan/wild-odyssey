import { create } from 'zustand'

/** cut = 엔딩 화면, paused = 메뉴를 열어 멈춘 상태 */
/** map = 모험 고르기, clear = 모험을 마친 화면 */
export type Status = 'title' | 'playing' | 'paused' | 'cut' | 'map' | 'clear'
/** 아이가 지금 무엇을 하는가 (화면 위쪽 경고) */
export type Alert = '' | 'seen' | 'hand' | 'net' | 'search' | 'frog' | 'bird' | 'fish' | 'lizard' | 'car' | 'step' | 'ball' | 'call'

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
  /** 날개나 홀씨로 천천히 내려오는 중 (날개를 접은 뒤에도 땅에 닿을 때까지): 은밀 버튼이 다운이 된다 */
  down: boolean
  air: boolean
  /** 하고 있는 모험 (없으면 -1), 이번 모험에서 붙잡히거나 빠진 횟수, 마친 모험의 결과 */
  adv: number
  slips: number
  /** 이번 모험에서 찾은 배지 (1·2·4 를 더한 값), 방금 얻은 배지 (화면 위 칸으로 날아간다) */
  bugs: number
  badge: { id: number; i: number } | null
  /** stars = 별, found = 이번에 새로 찾은 배지, opened = 처음 도착해서 다음이 열렸다 */
  clear: { stars: number; slips: number; t: number; found: number; opened: boolean } | null
}

// HUD 가 구독하는 최소한의 상태. 매 프레임 바뀌는 값은 world.ts 에 둔다.
export const useGame = create<GameState>(() => ({
  status: 'title', mission: 0, level: 1, xp: 0, count: 0, camo: false, cover: 0, alert: '', energy: 1, prompt: '', toast: null, gain: null, air: false, down: false, adv: -1, slips: 0, bugs: 0, badge: null, clear: null,
}))

let toastId = 0
export function toast(title: string, sub?: string, big = false) {
  useGame.setState({ toast: { id: ++toastId, title, sub, big } })
}
