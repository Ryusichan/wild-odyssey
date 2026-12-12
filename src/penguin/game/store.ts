import { create } from 'zustand'
import { loadLook } from './save'

/** paused = 플레이 도중 메뉴를 열어 멈춘 상태 (계속하기로 돌아간다) */
export type Status = 'title' | 'playing' | 'paused' | 'ending' | 'over'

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
  /** 남은 목숨: 표범물범에게 잡힐 때마다 하나 줄고, 0 이 되면 게임 오버 */
  lives: number
  /** 게임 오버가 된 까닭 */
  why: 'seal' | 'orca' | 'avalanche'
  /** 체온 0~100 (추운 스테이지에서만 쓴다) */
  warm: number
  /** 눈사태까지 남은 거리 (-1 = 눈사태 없음) */
  aval: number
  /** 범고래까지의 거리 (-1 = 멀거나 없음) */
  fin: number
  /** 고른 꾸미기 (save.ts 의 LOOKS 번호) */
  look: number[]
  /** 물속에 있는가 (화면이 파랗게 바뀐다), 남은 숨 0~100 */
  under: boolean
  /** 물에 떠 있거나 잠수 중 (버튼 글자가 바뀐다: 미끄럼 → 깊게) */
  swim: boolean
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
  lives: 3,
  why: 'seal',
  warm: 100,
  aval: -1,
  fin: -1,
  look: loadLook(),
  under: false,
  swim: false,
  air: 100,
  toast: null,
}))

let toastId = 0
export function toast(title: string, sub?: string, big = false) {
  useGame.setState({ toast: { id: ++toastId, title, sub, big } })
}
