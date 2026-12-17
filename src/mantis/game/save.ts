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
  /** 모험을 놀이터 1 부터 차례로 하게 된 뒤의 저장이면 2. 그 전의 모험 기록은 progOld 에 보관만 한다 */
  pgv?: number; progOld?: Record<string, StageSave>
}

const KEY = 'mantis-save'

export function loadSave(): SaveData | null {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
    const d = JSON.parse(raw ?? 'null')
    if (d && d.v === 1) {
      // 놀이터가 하나였을 때의 기록은 지금의 놀이터 5 가 되어, 5번부터 시작하거나 5번만 열려 있었다.
      // 그런 저장은 한 번만 모험을 놀이터 1(번호 6)부터 다시 시작하게 한다. 이야기는 그대로 두고, 옛 기록은 progOld 와 stars 에 보관한다
      if (!d.pgv) {
        const had = (d.adv ?? -1) >= 0 || (d.tadv ?? -1) >= 0 || (d.stars ?? []).some((n: number) => n > 0) || Object.keys(d.prog ?? {}).length > 0
        if (d.prog) { d.progOld = d.prog; delete d.prog }
        delete d.advAt; delete d.advT; delete d.advN
        d.adv = -1; d.tadv = !told(d) && had ? 6 : -1
        d.pgv = 2
      }
      return d
    }
  } catch { /* 아래에서 따로 남겨 둔다. 저장소를 못 쓰는 환경에서는 새 게임으로 */ }
  // 읽지 못한 저장은 지우지 않고 옆에 남겨 둔다 (새로 저장하면 덮이므로)
  if (raw) try { if (!localStorage.getItem(KEY + '-backup')) localStorage.setItem(KEY + '-backup', raw) } catch { /* 남기지 못해도 게임은 한다 */ }
  return null
}
export function writeSave(d: SaveData) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...d, pgv: 2 })) } catch { /* 저장만 건너뛴다 */ }
}
/** 이야기를 처음부터 다시 시작한다: 이야기의 진행만 지운다. 모험의 기록(배지·별·도착)은 그대로 둔다 */
export function resetStory() {
  const s = loadSave()
  if (s) writeSave({ v: 1, mission: 0, level: 1, xp: 0, seen: [], told: told(s), prog: toProg(fromProg(s), s.prog), stars: s.stars, finds: s.finds, progOld: s.progOld })
}
/** 이야기를 마친 적이 있는가 */
export const told = (s: SaveData | null) => !!s && (!!s.told || s.mid === 'END' || (!s.mid && s.mission >= OLD_ORDER.length))

/** 게임이 쓰는 모양: 모험 번호마다 찾은 배지(1·2·4 를 더한 값), 별, 도착, 가장 빠른 시간 */
export interface Progress { bugs: number[]; stars: number[]; done: boolean[]; best: number[] }
/**
 * 저장에서 읽는다. 잘못된 값(다른 스테이지의 배지, 겹친 배지, 범위를 벗어난 별)은 바로잡는다.
 * 옛 별(stars)은 세지 않는다: 모험은 놀이터 1 부터 차례로 한다. 몇 번을 읽어도 결과가 같다
 */
export function fromProg(s: SaveData | null): Progress {
  const p: Progress = { bugs: [], stars: [], done: [], best: [] }
  STAGE_IDS.forEach((id, i) => {
    const r = s?.prog?.[id], list = Array.isArray(r?.b) ? r.b : []
    p.bugs[i] = BADGES[i].reduce((n, _, k) => n | (list.includes(badgeId(i, k)) ? 1 << k : 0), 0)
    p.done[i] = !!r?.c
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
