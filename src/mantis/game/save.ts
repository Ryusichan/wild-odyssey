// 진행 상황 저장 (브라우저 localStorage)
import { BADGES, STAGE_IDS, badgeCount, badgeId } from './level'
import { OLD_ORDER } from './story'

/** 모험 스테이지 하나의 기록. c = 도착한 적이 있다, b = 찾은 배지의 ID, s = 가장 많이 딴 별(0~3, 도착할 때만 적는다), t = 가장 빨랐던 시간(초) */
export interface StageSave { c: boolean; b: string[]; s: number; t?: number }
export interface SaveData {
  v: 1
  /** 미션 id (끝났으면 'END'). 미션이 더해져 번호가 밀려도 제자리를 찾는다 */
  mid?: string
  mission: number; level: number; xp: number; seen: string[]; plays?: string[]; caught?: number
  /** 이야기(PART 1)를 한 번이라도 끝까지 마쳤는가. "이야기 다시 시작"을 해도 남는다 */
  told?: boolean
  /** PART 2: 스테이지 ID 마다의 기록. 모르는 ID 는 건드리지 않고 그대로 둔다 */
  prog?: Record<string, StageSave>
  /** 하던 모험(없으면 -1), 마지막으로 닿은 쉼터, 그때까지의 시간과 위기 */
  adv?: number; advAt?: [number, number]; advT?: number; advN?: number
  /** 이야기를 마치기 전에 열려 있던 지도로 들어가 하던 모험 (없으면 -1) */
  tadv?: number
  /** 옛 기록: 위기 횟수로 매기던 때의 별(모험 번호 차례)과 놀이터의 숨은 곳. 배지로 바꾸지 않고 그대로 보존한다 */
  stars?: number[]; finds?: string[]
}

const KEY = 'mantis-save'

export function loadSave(): SaveData | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    const d = JSON.parse(raw ?? 'null')
    if (d && d.v === 1) return d
  } catch { /* 아래에서 따로 남겨 둔다. 저장소를 못 쓰는 환경에서는 새 게임으로 */ }
  // 읽지 못한 저장은 지우지 않고 옆에 남겨 둔다 (새로 저장하면 덮이므로)
  if (raw) try { if (!localStorage.getItem(KEY + '-backup')) localStorage.setItem(KEY + '-backup', raw) } catch { /* 남기지 못해도 게임은 한다 */ }
  return null
}
export function writeSave(d: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* 저장만 건너뛴다 */ }
}
/** 이야기를 처음부터 다시 시작한다: 이야기의 진행만 지운다. 모험의 기록(배지·별·도착)은 그대로 둔다 */
export function resetStory() {
  const s = loadSave()
  if (s) writeSave({ v: 1, mission: 0, level: 1, xp: 0, seen: [], told: told(s), prog: toProg(fromProg(s), s.prog), stars: s.stars, finds: s.finds })
}
/** 이야기를 마친 적이 있는가 */
export const told = (s: SaveData | null) => !!s && (!!s.told || s.mid === 'END' || (!s.mid && s.mission >= OLD_ORDER.length))

/** 게임이 쓰는 모양: 모험 번호마다 찾은 배지(1·2·4 를 더한 값), 별, 도착, 가장 빠른 시간 */
export interface Progress { bugs: number[]; stars: number[]; done: boolean[]; best: number[] }
/**
 * 저장에서 읽는다. 잘못된 값(다른 스테이지의 배지, 겹친 배지, 범위를 벗어난 별)은 바로잡는다.
 * 옛 저장(prog 가 없다): 옛 별이 있는 모험은 도착한 것으로 친다. 별은 옮기지 않는다 (배지를 찾은 적이 없으므로). 몇 번을 읽어도 결과가 같다
 */
export function fromProg(s: SaveData | null): Progress {
  const p: Progress = { bugs: [], stars: [], done: [], best: [] }
  STAGE_IDS.forEach((id, i) => {
    const r = s?.prog?.[id], list = Array.isArray(r?.b) ? r.b : []
    p.bugs[i] = BADGES[i].reduce((n, _, k) => n | (list.includes(badgeId(i, k)) ? 1 << k : 0), 0)
    p.done[i] = !!r?.c || (s?.stars?.[i] ?? 0) > 0
    p.stars[i] = p.done[i] ? Math.max(0, Math.min(badgeCount(p.bugs[i]), Math.floor(Number(r?.s)) || 0)) : 0
    p.best[i] = r?.t && r.t > 0 ? r.t : 0
  })
  return p
}
export function toProg(p: Progress, old?: Record<string, StageSave>): Record<string, StageSave> {
  const out: Record<string, StageSave> = { ...old }
  STAGE_IDS.forEach((id, i) => {
    if (!p.bugs[i] && !p.done[i]) { delete out[id]; return }
    out[id] = { c: !!p.done[i], b: BADGES[i].flatMap((_, k) => (p.bugs[i] & (1 << k) ? [badgeId(i, k)] : [])), s: p.stars[i] ?? 0, ...(p.best[i] ? { t: p.best[i] } : {}) }
  })
  return out
}
