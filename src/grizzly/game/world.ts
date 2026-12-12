// 게임 시뮬레이션. React 와 무관한 순수 로직이며, 컴포넌트는 매 프레임 이 값을 읽어 그리기만 한다.
import { BOUND, DEN, LAKE, WATER, gradient, height, riverFlow, riverX } from './terrain'
import {
  BEDDING, BUSHES, BUTTERFLY_PATH, DANDELIONS, DEER, DIGS, FROGS, LEAF_PILES, MUD, DEN_FRONT, FOXES, MEMORIES, MOM_HIDE, RATS, HIVES, PATH_MEADOW, RIVAL_HOME, PATH_RIVER, RABBITS, SALMON_RUN, SOLIDS, SPAWN, TREES, WOLF_HOME, WOLVES, ZONES, solidOffset,
  type P2,
} from './level'
import { CHAPTERS, CHAPTER_XP, GROWN_AT, STORY, seasonAt, skyAt, type Food } from './story'
import { cam, readInput } from './input'
import { sfx } from './audio'
import { toast, useGame, type Season, type Sky } from './store'
import { loadSave, writeSave } from './save'

/** 물리는 항상 이 간격으로 진행한다 (프레임률과 무관하게 같은 조작감) */
export const STEP = 1 / 120
const GRAVITY = 30

/** 성장 단계마다 몸이 달라진다 — 같은 세상이 다르게 느껴지는 이유 */
export const AGES = {
  cub: { scale: 0.55, walk: 3.8, sprint: 6, jump: 8, slope: 0.8, swim: 2.6, wade: 0.5, nose: 45, cam: 6.5 },
  young: { scale: 1, walk: 5.6, sprint: 9, jump: 9.5, slope: 1.25, swim: 5.4, wade: 0.9, nose: 85, cam: 9.5 },
}
export type Age = keyof typeof AGES

// ── 성장: 먹고 사냥하면 경험이 쌓여 레벨이 오르고, 레벨마다 몸이 조금씩 크고 빨라진다 ──
export const LV_MAX = 10
/** 겨울잠을 자고 나야 이 레벨이 된다. 그 전에는 한 단계 아래에서 멈춘다 */
export const LV_GROWN = 5
/** NEED[n] = 레벨 n 에서 다음 레벨까지 필요한 경험 */
const NEED = [0, 3, 5, 7, 8, 10, 12, 14, 16, 18]
/** 이 레벨부터 잡을 수 있다 */
export const HUNT_LV = { rat: 1, rabbit: 3, fox: 6, deer: 8 }
const LV_NEWS: Record<number, string> = {
  2: '몸이 조금 커지고 빨라졌다', 3: '이제 토끼를 잡을 수 있다', 4: '겨울잠을 자고 나면 더 크게 자란다',
  5: '어엿한 젊은 곰이 되었다', 6: '이제 여우도 잡을 수 있다', 7: '숲의 동물들이 멀리서부터 피한다',
  8: '이제 사슴도 잡을 수 있다', 9: '누구도 얕보지 못한다', 10: '숲에서 가장 큰 곰이 되었다',
}
const mixStats = (a: typeof AGES.cub, b: typeof AGES.cub, k: number) =>
  Object.fromEntries(Object.keys(a).map((key) => [key, a[key as keyof typeof a] + (b[key as keyof typeof a] - a[key as keyof typeof a]) * k])) as typeof AGES.cub
/** 새끼(레벨 1~4)와 젊은 곰(5~10)이 각각 그 구간 안에서 자란다 */
const CUB_TOP = { scale: 0.78, walk: 4.5, sprint: 7.2, jump: 8.8, slope: 0.95, swim: 3, wade: 0.65, nose: 60, cam: 7.6 }
const YOUNG_TOP = { scale: 1.3, walk: 6.2, sprint: 10.4, jump: 10.5, slope: 1.35, swim: 6.4, wade: 1.1, nose: 110, cam: 11.5 }
const NOW = { ...AGES.cub }
/** 지금 레벨의 몸 (크기·속도·점프 …) */
export const bear = () => NOW

/** 화면에 그려지는 모든 동물이 공통으로 갖는 값 */
export interface Actor { x: number; y: number; z: number; facing: number; phase: number; speed: number; on: boolean }
const actor = (x: number, z: number, on = true): Actor => ({ x, y: height(x, z), z, facing: 0, phase: 0, speed: 0, on })

export const player = {
  ...actor(SPAWN[0], SPAWN[1]),
  vx: 0, vy: 0, vz: 0,
  age: 'cub' as Age,
  grounded: false,
  onTerrain: false,
  swimming: false,
  coyote: 0,
  buffer: 0,
  stun: 0,
  invuln: 0,
  /** 어린 곰이 깊은 물에 떠 있은 시간 */
  deepT: 0,
  /** 마지막으로 서 있던 마른 땅 */
  safe: [SPAWN[0], SPAWN[1]] as P2,
  bites: 0,
  // 연출용
  swipeT: 0, swipeCd: 0, roarT: 0, roarCd: 0, eatT: 0, squash: 0,
  /** 기뻐서 폴짝거리는 남은 시간 (먹었을 때 짧게, 미션을 끝냈을 때 길게) */
  cheer: 0,
  // 놀이
  /** 언덕에서 몸을 말고 구르는 중. rollA = 구른 각도, rollT = 평지에서 버틴 시간 */
  roll: false, rollA: 0, rollT: 0,
  /** 쉬지 않고 구른 시간. 오래 구르면 일어나서 어지러워한다 */
  rollDur: 0,
  /** 어지러운 남은 시간 (DIZZY 초). 비틀거리다가 마지막 FLOP 초 동안 철퍼덕 엎어져 있다 */
  dizzy: 0,
  /** 나무에 등을 긁는 남은 시간 */
  scratch: 0,
  /** 낮잠 자는 중. idleT = 가만히 있은 시간 */
  nap: false, idleT: 0,
  /** 눈썰매: 겨울 비탈에서는 구르는 대신 배를 깔고 미끄러진다 */
  sled: false,
  /** 진흙 목욕을 하는 남은 시간, 몸에 묻은 진흙(0~1. 물에 들어가면 씻긴다) */
  wallow: 0, mud: 0,
  /** 마른 풀을 물고 있다 (잠자리 만들기) */
  carry: false,
}

/** tired = 쉬지 않고 달아난 시간(지치면 느려진다), gone = 잡혀서 사라진 뒤 다시 나타날 때까지 남은 시간 */
/** hide = 굴에 숨어 있는 남은 시간(들쥐), cx·cz·ct = 몸을 숨길 나무 뒤의 자리와 다시 고를 때까지의 시간(여우) */
type Animal = Actor & { home: P2; tx: number; tz: number; wait: number; flee: number; tired: number; gone: number; hide: number; cx: number; cz: number; ct: number }
const animal = ([x, z]: P2): Animal => ({ ...actor(x, z), home: [x, z], tx: x, tz: z, wait: 0, flee: 0, tired: 0, gone: 0, hide: 0, cx: x, cz: z, ct: 0 })
/** 눈 위에 남는 발자국의 최대 개수 */
export const PRINT_MAX = 140
/** 개구리가 뛰어드는 가장 가까운 물 */
const frogWater = ([x, z]: P2): number => { let wx = x; while (wx < riverX(z) && height(wx, z) > -0.15) wx += 0.5; return wx + 0.8 }
type Wolf = Animal & { mode: 'idle' | 'hunt' | 'hit'; cd: number }

/** 이만큼 구르면 어지럽다 / 어지러운 시간 / 그중 엎어져 있는 시간 (초) */
/** 진흙 목욕 시간 (초) */
export const WALLOW = 2.8
export const ROLL_DIZZY = 2, DIZZY = 3.4, FLOP = 1.5

export const world = {
  time: 0,
  mission: 0,
  season: 'spring' as Season,
  /** 하늘: 낮 · 밤 · 폭우 (이야기를 따라 바뀐다) */
  sky: 'day' as Sky,
  fat: 0,
  level: 1,
  /** 지금 레벨에서 쌓은 경험 */
  xp: 0,
  /** 이번 미션에서 먹은 것 */
  eaten: { berry: 0, salmon: 0, honey: 0, meat: 0, grub: 0 } as Record<Food, number>,
  /** 이번 미션에서 센 횟수 (물장구, 영역 표시 …) */
  count: 0,
  /** 추억의 장소 중 이미 다녀온 곳 */
  memo: [false, false, false],
  /** 앞발로 긁어 남긴 영역 표시 (나무 줄기 위) */
  marks: [] as { x: number; y: number; z: number; ry: number }[],
  /** 물장구를 친 횟수 (화면의 물보라가 이 값을 지켜본다) */
  fxSplash: 0,
  /** 한 번이라도 해 본 놀이 (처음 할 때 경험을 얻는다) */
  plays: [] as string[],
  /** 엄마도 잠들었다 (겨울잠 장면, 새끼가 낮잠 잘 때) */
  momNap: false,
  /** 가을의 낙엽 더미. flat = 흩어진 뒤 다시 쌓일 때까지 남은 시간 */
  piles: LEAF_PILES.map((p) => ({ x: p.x, y: p.y, z: p.z, s: 0.8 + p.s * 0.5, flat: 0 })),
  /** 봄의 민들레 홀씨. gone = 날아간 뒤 다시 필 때까지 남은 시간 */
  puffs: DANDELIONS.map((p) => ({ x: p.x, y: p.y, z: p.z, s: 0.7 + p.s * 0.6, gone: 0 })),
  /** 강가의 개구리. t = 뛰는 중(0~1), hide = 물속에 숨은 남은 시간 */
  frogs: FROGS.map((h) => ({ x: h[0], y: height(h[0], h[1]), z: h[1], home: h, wx: frogWater(h), t: 0, ax: 0, ay: 0, az: 0, bx: 0, bz: 0, len: 1, face: Math.PI / 2, hide: 0 })),
  /** 눈 위의 발자국 (고리처럼 돌려 쓴다). printN = 지금까지 찍은 수 */
  prints: [] as { x: number; y: number; z: number; ry: number; s: number }[],
  printN: 0,
  /** 화면 효과가 지켜보는 값: 낙엽이 흩어진 횟수와 자리, 홀씨가 날아간 횟수와 자리 */
  fx: { leaves: 0, lx: 0, ly: 0, lz: 0, seeds: 0, sx: 0, sy: 0, sz: 0 },
  /** 연어 낚시 기록: 가장 큰 연어(cm), 잡은 수 */
  fish: { best: 0, count: 0 },
  /** 새 굴 둘레의 마른 풀 더미. taken = 물어 간 뒤 다시 자랄 때까지 남은 시간 */
  bedding: BEDDING.map((p) => ({ x: p.x, y: p.y, z: p.z, taken: 0 })),
  /** 새 굴에 깐 잠자리 (0~4) */
  nest: 0,
  /** 땅속에 먹이가 묻힌 자리. t = 파낸 뒤 다시 찰 때까지 남은 시간 */
  digs: DIGS.map((p) => ({ x: p.x, y: p.y, z: p.z, t: 0 })),
  /** 한 번이라도 가까이서 본 동물 (곰 수첩) */
  seen: [] as string[],
  /** 이야기를 다 끝낸 뒤 자유롭게 돌아다닌 시간 (계절과 낮밤이 저절로 돈다) */
  roamT: 0,
  /** 연어 떼가 올라오는 중 */
  salmonRush: false,
  scent: false,
  /** 냄새로 보이는 것들 */
  scents: [] as { x: number; z: number; color: string }[],

  mother: { ...actor(DEN_FRONT[0] + 2, DEN_FRONT[1]), path: [] as P2[], event: '', away: false, roarT: 0, cheer: 0, callT: 0, warnT: 0 },
  rival: { ...actor(0, 0, false), mode: 'warn' as 'warn' | 'chase' | 'leave' | 'guard', t: 0, roarT: 0 },
  butterfly: { on: false, i: 0, x: 0, y: 0, z: 0 },
  bees: { on: false, x: 0, y: 0, z: 0, t: 0 },
  rabbits: RABBITS.map(animal),
  deer: DEER.map(animal),
  foxes: FOXES.map(animal),
  rats: RATS.map(animal),
  wolves: WOLVES.map<Wolf>((p) => ({ ...animal(p), mode: 'idle', cd: 0 })),
  wolvesScared: false,
  salmon: [0, 1, 2, 3].map((i) => ({ on: false, t: 0, wait: 1 + i * 0.9, ax: 0, az: 0, bx: 0, bz: 0, x: 0, y: -1, z: 0, size: 60 })),
  bushes: BUSHES.map(([x, z]) => ({ x, y: height(x, z), z, fruit: true, regrow: 0 })),
  hives: HIVES.map(([x, z]) => ({ x, y: height(x, z), z, hits: 0, state: 'up' as 'up' | 'down' | 'eaten', shake: 0 })),
  /** 지금 먹을 수 있는 것: 'bush:3' 또는 'hive:0' */
  near: '',
}

const P = player
const A = () => NOW
/** 레벨을 정한다: 몸의 수치와 성장 단계(새끼/젊은 곰)가 따라 바뀐다 */
export function setLevel(lv: number, xp = 0) {
  world.level = Math.max(1, Math.min(LV_MAX, Math.round(lv)))
  world.xp = xp
  P.age = world.level >= LV_GROWN ? 'young' : 'cub'
  Object.assign(NOW, world.level >= LV_GROWN
    ? mixStats(AGES.young, YOUNG_TOP, (world.level - LV_GROWN) / (LV_MAX - LV_GROWN))
    : mixStats(AGES.cub, CUB_TOP, (world.level - 1) / (LV_GROWN - 2)))
  syncLevel()
}
const syncLevel = () => useGame.setState({ level: world.level, xp: world.level >= LV_MAX ? 1 : Math.min(1, world.xp / NEED[world.level]) })
/** 경험을 얻는다. 가득 차면 레벨이 오른다 (새끼는 겨울잠 전까지 LV_GROWN - 1 에서 멈춘다) */
function gainXp(n: number) {
  if (world.level >= LV_MAX) return
  world.xp += n
  const cap = world.level === LV_GROWN - 1 && world.mission < GROWN_AT
  if (world.xp < NEED[world.level] || cap) { world.xp = Math.min(world.xp, NEED[world.level]); syncLevel(); return }
  setLevel(world.level + 1, world.xp - NEED[world.level])
  P.cheer = 1.5
  sfx.found()
  toast(`레벨 ${world.level}`, LV_NEWS[world.level], true)
}
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)

/** 동물의 몸통 반지름 (장애물을 비켜 갈 때 쓴다) */
const BODY = 0.4
const nearList: number[] = []
/**
 * 동물을 목표 쪽으로 걷게 한다. 물에는 들어가지 않는다. 남은 거리를 돌려준다.
 * 가는 길 앞에 나무·바위·통나무·그루터기가 있으면 옆으로 비켜서 돌아간다.
 */
function walk(a: Actor, tx: number, tz: number, sp: number, dt: number) {
  const dx = tx - a.x, dz = tz - a.z
  const d = Math.hypot(dx, dz)
  a.speed = 0
  if (d < 0.05) return d
  const ux = dx / d, uz = dz / d
  let sx = ux, sz = uz, arrived = false
  nearList.length = 0
  // (ox, oz) = 장애물의 가운데에서 동물까지의 벡터, r = 장애물 반지름
  const feel = (ox: number, oz: number, r: number) => {
    const od = Math.hypot(ox, oz) || 0.001, R = r + BODY
    if (od > R + 1.8) return
    nearList.push(a.x - ox, a.z - oz, R)
    // 목표가 장애물에 붙어 있으면(바위 위의 곰, 바위 속의 지점) 닿은 것으로 친다: 둘레를 맴돌지 않는다
    if (d < R + 0.5 && od < R + 0.5) arrived = true
    const ahead = -(ux * ox + uz * oz) / od
    if (ahead <= 0) return
    // 가까울수록, 정면일수록 세게 옆으로 튼다 (가던 방향에 가까운 쪽으로 돈다)
    const w = ahead * (1 - Math.max(0, od - R) / 1.8)
    let px = -oz / od, pz = ox / od
    if (px * ux + pz * uz < 0) { px = -px; pz = -pz }
    sx += px * w * 1.6; sz += pz * w * 1.6
  }
  for (const t of TREES) {
    const ox = a.x - t.x, oz = a.z - t.z
    if (Math.abs(ox) > 4 || Math.abs(oz) > 4) continue
    feel(ox, oz, 0.36 * t.s)
  }
  for (const s of SOLIDS) {
    if (Math.abs(a.x - s.x) > 5 || Math.abs(a.z - s.z) > 5) continue
    const [ox, oz] = solidOffset(s, a.x, a.z)
    feel(ox, oz, s.r)
  }
  if (arrived) return 0
  const sl = Math.hypot(sx, sz) || 1
  sx /= sl; sz /= sl
  const step = Math.min(d, sp * dt)
  let nx = a.x + sx * step, nz = a.z + sz * step
  // 그래도 겹치면 밖으로 밀어낸다
  for (let i = 0; i < nearList.length; i += 3) {
    const ox = nx - nearList[i], oz = nz - nearList[i + 1], od = Math.hypot(ox, oz), R = nearList[i + 2]
    if (od < R && od > 0) { nx += (ox / od) * (R - od); nz += (oz / od) * (R - od) }
  }
  if (height(nx, nz) < 0.25) return d
  a.x = nx; a.z = nz; a.y = height(nx, nz)
  a.facing += wrap(Math.atan2(sx, sz) - a.facing) * Math.min(1, dt * 8)
  a.phase += sp * dt * 1.7
  a.speed = sp
  return d
}

// ───────── 이야기 진행 ─────────

/** 뒤집은 바위·통나무: 다시 먹이가 숨을 때까지의 시각 (SOLIDS 의 순번 → world.time) */
const rockT = new Map<number, number>()
/** 이번 스텝에 일어난 사건 */
const events = new Set<string>()

const save = () => writeSave({ v: 1, s: 4, mission: world.mission, fat: world.fat, level: world.level, xp: world.xp, plays: world.plays, fishBest: world.fish.best, fishCount: world.fish.count, seen: world.seen, marks: world.marks, nest: world.nest })

function setSeason(s: Season) {
  if (s !== world.season) { world.prints.length = 0; world.printN = 0 }
  world.season = s
  useGame.setState({ season: s })
}

function setSky(s: Sky) {
  world.sky = s
  useGame.setState({ sky: s })
}
/** 바람이 부는 방향 (서쪽에서 동쪽으로). 냄새는 이 방향으로 흘러간다 */
export const WIND: P2 = [0.97, -0.24]
/** 폭우에 강을 건널 수 있는 여울 (폭포 아래) */
export const FORD = { x: riverX(-84) + 2, z: -84 }

function placeAt([x, z]: P2) {
  P.x = x; P.z = z; P.y = height(x, z)
  P.vx = P.vy = P.vz = 0
  P.grounded = false; P.swimming = false; P.stun = 0; P.deepT = 0; P.bites = 0
  P.safe = [x, z]
}

/** 놀이를 처음 해 봤을 때: 경험을 조금 얻고 알려 준다 */
function firstPlay(key: string, name: string) {
  if (world.plays.includes(key)) return false
  world.plays.push(key)
  toast(`새로운 놀이: ${name}`, '숲에는 재미있는 일이 많다')
  sfx.found()
  gainXp(1)
  save()
  return true
}
/** 겨울잠 장면에서 눈이 녹는 순간 (HUD 가 부른다) */
export function thaw() {
  if (useGame.getState().status === 'cut') setSeason('spring')
}

const goalNow = () => STORY[world.mission]?.goal
/** HUD 의 진행 숫자 (1/3 같은) 를 지금 목표에 맞춰 보낸다 */
function syncGoal() {
  const g = goalNow()
  const n = !g ? 0 : g.type === 'EAT' ? world.eaten[g.food] : g.type === 'COUNT' ? world.count : g.type === 'KINDS' ? Object.values(world.eaten).filter((v) => v > 0).length : 0
  useGame.setState({ eaten: n })
}
/** 횟수를 세는 미션: 지금 목표가 이 행동이면 하나 올린다 */
function tally(key: string) {
  const g = goalNow()
  if (g?.type !== 'COUNT' || g.key !== key) return false
  world.count++
  syncGoal()
  return true
}

/** 미션이 시작될 때 월드에 일어나는 일 */
function runStart(key?: string) {
  const m = world.mother
  m.away = false
  if (key === 'lead_meadow') { m.path = [...PATH_MEADOW]; m.event = 'lead_done' }
  if (key === 'lead_river') { m.path = [...PATH_RIVER]; m.event = '' }
  if (key === 'mom_hide') {
    // 엄마가 먼저 가서 기다린다: 새끼가 냄새와 울음소리로 찾아온다
    m.path = [MOM_HIDE]; m.event = 'mom_found'; m.away = true; m.callT = 4
  }
  if (key === 'bees') {
    const s = world.bees
    s.on = true; s.t = 999; s.x = P.x + 5; s.z = P.z + 5; s.y = P.y + 2
  }
  if (key === 'run') world.salmonRush = true
  // 바람에 실려 오는 꿀 냄새: 동쪽 숲 벌집에 꿀이 다시 찼다
  if (key === 'wind') { const h = world.hives[1]; h.hits = 0; h.state = 'up' }
  // 폭우는 늘 강 동쪽에서 맞는다 (저장을 불러와 서쪽에서 시작했다면 동쪽 기슭으로 옮긴다)
  if (key === 'storm' && P.x < riverX(P.z) + 15) placeAt([riverX(10) + 22, 10])
  if (key === 'rival_guard') {
    const r = world.rival
    if (!r.on || r.mode !== 'guard') {
      ;[r.x, r.z] = RIVAL_HOME
      r.y = height(r.x, r.z); r.on = true; r.mode = 'guard'; r.t = 0; r.roarT = 0; r.speed = 0
    }
  }
  if (key === 'hardwinter') {
    setSeason('winter')
    for (const b of world.bushes) { b.fruit = false; b.regrow = 1e9 }
  }
  if (key === 'thaw') {
    setSeason('spring')
    for (const b of world.bushes) { b.fruit = true; b.regrow = 0 }
  }
  if (key === 'butterfly') {
    const b = world.butterfly
    b.on = true; b.i = 0
    ;[b.x, b.z] = BUTTERFLY_PATH[0]
    b.y = height(b.x, b.z) + 1.2
  }
  if (key === 'rival') {
    // 덤불 반대편에서 나타난다 → 덤불 쪽으로 도망치면 된다
    const t = ZONES.thicket
    const d = Math.hypot(P.x - t.x, P.z - t.z) || 1
    const r = world.rival
    r.x = P.x + ((P.x - t.x) / d) * 22; r.z = P.z + ((P.z - t.z) / d) * 22
    r.y = height(r.x, r.z)
    r.on = true; r.mode = 'warn'; r.t = 0; r.roarT = 1
    r.facing = Math.atan2(P.x - r.x, P.z - r.z)
    sfx.growl()
  }
  if (key === 'autumn') {
    setSeason('autumn')
    // 여름내 먹은 것은 몸이 크는 데 쓰였다: 겨울 준비는 가을부터가 진짜다
    world.fat = Math.min(world.fat, 25)
    useGame.setState({ fat: world.fat })
    // 가을에는 벌집에 꿀이 다시 찬다
    for (const h of world.hives) { h.hits = 0; h.state = 'up' }
  }
  if (key === 'winter') setSeason('winter')
  if (key === 'grown') {
    // 겨울잠에서 깨어나면 몸이 자라 있다. 엄마는 먼저 길을 떠났다.
    setLevel(Math.max(world.level, LV_GROWN))
    setSeason('spring')
    m.on = false
    world.fat = 0
    placeAt(SPAWN)
    P.facing = Math.PI / 2
    cam.yaw = cam.moveYaw = -Math.PI / 2
    useGame.setState({ grown: true, fat: 0 })
  }
}

function startMission(i: number, quiet = false) {
  world.mission = i
  world.eaten = { berry: 0, salmon: 0, honey: 0, meat: 0, grub: 0 }
  world.count = 0
  world.memo = [false, false, false]
  world.salmonRush = false
  useGame.setState({ mission: i, eaten: 0 })
  setSky(skyAt(i))
  const m = STORY[i]
  if (!m) return save()
  runStart(m.start)
  if (!quiet) {
    if (i === 0 || STORY[i - 1].chapter !== m.chapter) toast(CHAPTERS[m.chapter], m.title, true)
    else toast(m.title, m.text)
  }
  save()
}

function completeMission() {
  const m = STORY[world.mission]
  sfx.done()
  P.cheer = 1.5
  // 이야기가 성장을 이끈다: 미션을 끝낼 때마다 경험이 쌓인다
  gainXp(CHAPTER_XP[m.chapter] ?? 1)
  P.roll = false; P.dizzy = 0; P.scratch = 0; P.wallow = 0; P.carry = false
  if (m.id === 'sleep') {
    // 긴 잠: 엄마 곁에 누워 잠든 모습을 동굴 밖에서 바라본다
    const mom = world.mother
    P.nap = true; P.cheer = 0; P.speed = 0
    world.momNap = true
    mom.x = DEN.x + 1.6; mom.z = DEN.z + 1.2; mom.y = height(mom.x, mom.z); mom.speed = 0; mom.facing = Math.PI / 2; mom.path = []
    P.x = DEN.x - 0.4; P.z = DEN.z - 0.3; P.y = height(P.x, P.z); P.facing = Math.PI / 2
  }
  if (m.id === 'sleep' || m.id === 'legend') {
    // 장면 전환 화면을 보여 주고, 이어서 continueStory() 로 넘어간다
    useGame.setState({ status: 'cut', cut: m.id === 'sleep' ? 'winter' : 'ending', prompt: '' })
    return
  }
  startMission(world.mission + 1)
}

/** 동면·엔딩 화면에서 "계속"을 눌렀을 때 */
export function continueStory() {
  P.nap = false; world.momNap = false
  startMission(world.mission + 1)
  useGame.setState({ status: 'playing', cut: null })
}

function goalMet() {
  const g = STORY[world.mission].goal
  if (g.type === 'EVENT') return events.has(g.event)
  if (g.type === 'EAT') return world.eaten[g.food] >= g.count
  if (g.type === 'COUNT') return world.count >= g.count
  if (g.type === 'KINDS') return Object.values(world.eaten).filter((v) => v > 0).length >= g.count
  if (g.type === 'FAT') return world.fat >= 100
  // 'east' 는 강 건너편 마른 땅 전체
  if (g.zone === 'east') return P.x > riverX(P.z) + 17 && P.grounded && P.y > 0.6
  if (g.zone === 'west') return P.x < riverX(P.z) - 17 && P.grounded && P.y > 0.6
  return dist(P, ZONES[g.zone]) < ZONES[g.zone].r
}

/** 저장된 진행 상황으로 월드를 되돌린다. fresh 면 처음부터. */
export function loadWorld(fresh = false, at?: { mission: number; fat: number; level?: number }) {
  const d = at ?? (fresh ? null : loadSave())
  const i = Math.min(d?.mission ?? 0, STORY.length)
  const grown = i >= GROWN_AT
  world.time = 0
  world.fat = d?.fat ?? 0
  world.scent = false
  // 저장에 레벨이 없으면(예전 저장) 이야기 진행에 맞춰 정한다
  const lv = d?.level ?? (grown ? LV_GROWN : 1)
  setLevel(grown ? Math.max(lv, LV_GROWN) : Math.min(lv, LV_GROWN - 1), (d as { xp?: number } | null)?.xp ?? 0)
  setSeason(seasonAt(i))
  placeAt(i === 0 ? SPAWN : DEN_FRONT)
  P.facing = Math.PI / 2
  P.invuln = 0
  cam.yaw = cam.moveYaw = -Math.PI / 2
  const m = world.mother
  m.on = !grown
  m.x = DEN_FRONT[0] + 2; m.z = DEN_FRONT[1] - 2; m.y = height(m.x, m.z)
  m.path = []; m.event = ''; m.facing = -Math.PI / 2; m.away = false; m.roarT = 0; m.cheer = 0
  world.rival.on = false
  const sx = d as { seen?: string[]; marks?: typeof world.marks; nest?: number } | null
  world.marks.length = 0
  for (const k of sx?.marks ?? []) world.marks.push({ ...k })
  world.seen = [...(sx?.seen ?? [])]
  world.nest = sx?.nest ?? 0
  world.roamT = 0
  for (const b of world.bedding) b.taken = 0
  for (const g of world.digs) g.t = 0
  world.butterfly.on = false
  world.bees.on = false
  world.wolvesScared = i > STORY.findIndex((s) => s.id === 'wolves')
  for (const b of world.bushes) { b.fruit = true; b.regrow = 0 }
  for (const h of world.hives) { h.hits = 0; h.state = 'up' }
  rockT.clear()
  ;[...world.rabbits, ...world.deer, ...world.foxes, ...world.rats, ...world.wolves].forEach((a) => {
    ;[a.x, a.z] = a.home
    a.y = height(a.x, a.z); a.flee = 0; a.wait = 0; a.tx = a.x; a.tz = a.z; a.on = true; a.tired = 0; a.gone = 0; a.hide = 0; a.ct = 0
  })
  for (const p of world.piles) p.flat = 0
  for (const p of world.puffs) p.gone = 0
  for (const f of world.frogs) { f.x = f.home[0]; f.z = f.home[1]; f.y = height(f.x, f.z); f.t = 0; f.hide = 0 }
  world.prints.length = 0; world.printN = 0
  const sv = d as { fishBest?: number; fishCount?: number } | null
  world.fish.best = sv?.fishBest ?? 0; world.fish.count = sv?.fishCount ?? 0
  P.cheer = 0
  P.roll = false; P.dizzy = 0; P.scratch = 0; P.nap = false; P.idleT = 0; P.sled = false; P.wallow = 0; P.mud = 0; P.carry = false
  world.momNap = false
  world.plays = [...((d as { plays?: string[] } | null)?.plays ?? [])]
  useGame.setState({ grown, fat: world.fat, eaten: 0, scent: false, prompt: '', toast: null, cut: null })
  startMission(i, true)
}
loadWorld()

/** 타이틀에서 "시작"을 누른 직후: 지금 미션을 한 번 알려 준다 */
export function announce() {
  const m = STORY[world.mission]
  if (m) toast(CHAPTERS[m.chapter], `${m.title} — ${m.text}`, true)
}

// ───────── 먹기 · 위험 ─────────

function eat(food: Food, amount: number, title: string, xp = 1) {
  world.eaten[food]++
  world.fat = Math.min(100, world.fat + amount)
  P.eatT = 0.7
  P.cheer = Math.max(P.cheer, 1.15) // 고개 숙여 먹고 나서 한 번 폴짝
  sfx.eat()
  useGame.setState({ fat: world.fat })
  if (!tally('food')) syncGoal()
  // 새끼가 처음 맛보는 먹이: 곁에 있던 엄마도 함께 기뻐한다
  const mom = world.mother
  if (mom.on && world.eaten[food] === 1 && dist(mom, P) < 22) mom.cheer = 1.4
  if (STORY[world.mission]?.goal.type !== 'EAT' || world.eaten[food] < 2) toast(title, P.age === 'cub' ? `겨울 준비 ${Math.round(world.fat)}%` : undefined)
  gainXp(xp)
  save()
}

/** 위험한 동물에게 당했다: 잃는 것 없이 안전한 곳에서 다시 시작한다 */
function caught(text: string) {
  P.roll = false; P.dizzy = 0; P.scratch = 0; P.nap = false; P.wallow = 0
  sfx.hurt()
  toast(text, '안전한 곳에서 다시 일어났다')
  world.rival.on = false
  for (const w of world.wolves) w.mode = 'idle'
  placeAt(P.age === 'cub' ? DEN_FRONT : P.x > riverX(P.z) ? [riverX(10) + 22, 10] : DEN_FRONT)
  P.invuln = 2
  if (STORY[world.mission]?.id === 'hide') runStart('rival')
  else runStart(STORY[world.mission]?.start === 'rival_guard' ? 'rival_guard' : undefined)
}

// ───────── 동물들 ─────────

function updateMother(dt: number) {
  const m = world.mother
  if (!m.on) return
  const dp = dist(m, P)
  m.roarT = Math.max(0, m.roarT - dt)
  m.cheer = Math.max(0, m.cheer - dt)
  const look = () => { m.facing += wrap(Math.atan2(P.x - m.x, P.z - m.z) - m.facing) * Math.min(1, dt * 4) }
  // 새끼가 멀리 떨어지면 이따금 울음으로 부른다
  if (dp > (m.away ? 12 : 26) && (m.callT -= dt) <= 0) {
    m.callT = m.away ? 7 : 9
    m.roarT = 0.7
    sfx.mom(Math.max(0.25, 1 - dp / 90))
    if (!m.away && STORY[world.mission]?.chapter === 0) toast('엄마가 부른다', '엄마 곁으로 돌아가자')
  }
  // 새끼가 깊은 물에 들어가면 다급하게 부른다
  m.warnT -= dt
  if (P.age === 'cub' && P.swimming && !m.away && m.warnT <= 0) {
    m.warnT = 8; m.roarT = 0.8
    sfx.mom(1)
    toast('엄마가 다급하게 부른다', '깊은 물은 아직 위험하다. 얕은 곳으로 돌아가자')
  }
  // 새끼가 낮잠을 자면 곁에 와서 함께 눕는다
  if (P.nap && !m.path.length && !m.event) {
    if (dp > 2.8) walk(m, P.x, P.z, 3.4, dt)
    else { m.speed = 0; world.momNap = true }
    return
  }
  world.momNap = false
  if (m.path.length) {
    const [tx, tz] = m.path[0]
    // 새끼가 따라오는지 보면서 간다. 너무 멀어지면 멈춰서 기다린다. (먼저 가서 기다릴 때는 돌아보지 않는다)
    if (m.away || dp < 11 || Math.hypot(P.x - tx, P.z - tz) < Math.hypot(m.x - tx, m.z - tz)) {
      if (walk(m, tx, tz, m.away ? 7.5 : 3.6, dt) < 0.6) m.path.shift()
    } else {
      m.speed = 0
      look()
    }
  } else if (m.event) {
    m.speed = 0
    if (dp < 20) look()
    if (dp < (m.away ? 5 : 8)) {
      events.add(m.event); m.event = ''
      if (m.away) { m.away = false; m.cheer = 1.6; sfx.mom(1); toast('엄마를 찾았다!', '엄마가 반갑게 맞아 준다') }
    }
  } else if (dp < 4.5 && P.speed < 0.3) { m.speed = 0; look() } // 가만히 있으면 곁에서 바라본다
  else if (dp > 9 && !P.swimming) walk(m, P.x, P.z, dp > 16 ? 6 : 3.4, dt)
  else m.speed = 0
}

function updateRival(dt: number) {
  const r = world.rival
  if (!r.on) return
  r.t += dt
  r.roarT = Math.max(0, r.roarT - dt)
  if (r.mode === 'guard') {
    // 제 영역을 지킨다: 다가오면 돌아보며 으르렁대고, 너무 가까우면 밀쳐 낸다 (다치거나 잃는 것은 없다)
    const d = dist(r, P)
    r.speed = 0
    if (d < 30) r.facing += wrap(Math.atan2(P.x - r.x, P.z - r.z) - r.facing) * Math.min(1, dt * 4)
    if (d < 22 && r.t > 6) { r.t = 0; r.roarT = 1; sfx.growl() }
    if (d < 3.6 && P.invuln <= 0) {
      P.stun = 0.35; P.invuln = 1.2
      P.vx = ((P.x - r.x) / (d || 1)) * 11; P.vz = ((P.z - r.z) / (d || 1)) * 11; P.vy = 6
      P.grounded = false; P.onTerrain = false
      r.roarT = 1
      sfx.thud(); sfx.growl()
      toast('큰 곰이 밀쳐 냈다', '조금 떨어져서 포효로 맞서자')
    }
  } else if (r.mode === 'warn') {
    r.speed = 0
    if (r.t > 2.2) r.mode = 'chase'
  } else if (r.mode === 'chase') {
    if (dist(P, ZONES.thicket) < ZONES.thicket.r) {
      // 큰 곰은 덤불 속까지 들어오지 못한다
      r.mode = 'leave'; r.t = 0
      events.add('hidden')
    } else if (walk(r, P.x, P.z, 6.4, dt) < 1.9 && P.invuln <= 0) caught('큰 곰에게 쫓겨났다')
  } else {
    walk(r, r.x + (r.x - P.x), r.z + (r.z - P.z), 3, dt)
    if (r.t > 7) r.on = false
  }
}

let missT = -99
let seenT = 0
let momT = -99
let splashT = -99
/** 물장구: 소리를 내고, 그 미션이면 센다 */
function splashPlay(size: number) {
  if (world.time - splashT < 0.35) return
  splashT = world.time
  world.fxSplash++
  sfx.splash(size)
  tally('splash')
}
/** 겁 많은 동물: 평소엔 어슬렁거리다가 곰이 다가오면 달아난다 */
let burrowT = -99
function updateGrazer(a: Animal, dt: number, fear: number, run: number, zig = 0, style: '' | 'burrow' | 'cover' = '') {
  if (!a.on) {
    if (a.hide > 0) {
      // 굴에 숨은 들쥐: 곰이 멀어지거나, 굴 옆에서 가만히 기다리면 다시 고개를 내민다
      if ((a.hide -= dt) <= 0) {
        if (Math.hypot(P.x - a.home[0], P.z - a.home[1]) > 7 || P.speed < 0.3) { a.on = true; a.flee = 0; a.tired = 0; a.wait = 0; a.ct = 2.5 }
        else a.hide = 0.5
      }
      return
    }
    // 잡힌 동물은 한참 뒤, 곰이 멀리 있을 때 제 굴 근처에 다시 나타난다
    if ((a.gone -= dt) <= 0 && Math.hypot(P.x - a.home[0], P.z - a.home[1]) > 30) {
      a.on = true; a.x = a.tx = a.home[0]; a.z = a.tz = a.home[1]; a.y = height(a.x, a.z); a.flee = 0; a.tired = 0
    }
    return
  }
  // 들쥐는 곰이 가만히 있으면 코앞에 올 때까지 알아채지 못한다
  // 굴에서 막 나왔을 때는 잠깐 아무것도 모른다 (그때가 잡을 기회다)
  if (style === 'burrow') { a.ct -= dt; if (P.speed < 0.3) fear = a.ct > 0 ? 0 : fear * 0.4 }
  if (a.flee <= 0 && dist(a, P) < fear && !P.swimming) { a.flee = 2.5; a.ct = 0 }
  if (a.flee > 0) {
    a.flee -= dt
    // 오래 쫓기면 지쳐서 느려진다: 끈질기게 쫓으면 따라잡을 수 있다
    a.tired = Math.min(6, a.tired + dt)
    const d = dist(a, P) || 1
    const pace = run * (a.tired > 3 ? 0.72 : 1)
    if (style === 'burrow') {
      // 들쥐: 제 굴로 달려가 쏙 숨는다 (곰이 굴 쪽을 막고 있으면 그냥 달아난다)
      const hd = Math.hypot(a.home[0] - a.x, a.home[1] - a.z)
      if (Math.hypot(P.x - a.home[0], P.z - a.home[1]) > hd) {
        if (hd < 0.7 || walk(a, a.home[0], a.home[1], pace, dt) < 0.7) {
          a.on = false; a.hide = 5; a.speed = 0; a.flee = 0
          ;[a.x, a.z] = a.home; a.y = height(a.x, a.z)
          if (d < 12 && world.time - burrowT > 40) { burrowT = world.time; toast('들쥐가 굴로 숨었다', '굴 옆에서 가만히 기다리면 다시 나온다') }
        }
        return
      }
    }
    if (style === 'cover') {
      // 여우: 곰 반대쪽의 큰 나무 뒤로 돌아가 몸을 숨기고 살핀다
      if ((a.ct -= dt) <= 0) {
        a.ct = 1.5
        let best = -1e9
        a.cx = a.x + ((a.x - P.x) / d) * 8; a.cz = a.z + ((a.z - P.z) / d) * 8
        for (const t of TREES) {
          const tx = t.x - a.x, tz = t.z - a.z
          if (Math.abs(tx) > 22 || Math.abs(tz) > 22 || t.s < 1) continue
          const bd = Math.hypot(t.x - P.x, t.z - P.z)
          if (bd < d + 3 || height(t.x, t.z) < 0.6) continue
          const score = (tx * (a.x - P.x) + tz * (a.z - P.z)) / d * 0.6 - Math.hypot(tx, tz)
          if (score > best) { best = score; const k = (0.36 * t.s + 1.1) / bd; a.cx = t.x + (t.x - P.x) * k; a.cz = t.z + (t.z - P.z) * k }
        }
      }
      if (walk(a, a.cx, a.cz, pace, dt) < 0.8) {
        a.speed = 0
        a.tired = Math.max(0, a.tired - dt * 2)
        a.facing += wrap(Math.atan2(P.x - a.x, P.z - a.z) - a.facing) * Math.min(1, dt * 5)
        if (d < 7) a.ct = 0 // 너무 가까이 오면 다음 나무로
        else if (d < fear + 4) a.flee = Math.max(a.flee, 0.5) // 곰이 근처에 있는 동안은 숨어 있는다
      }
      return
    }
    // zig: 토끼처럼 이리저리 꺾으며 달아난다
    const turn = zig * Math.sin(world.time * 4.2 + a.home[0])
    const ux = (a.x - P.x) / d, uz = (a.z - P.z) / d, c = Math.cos(turn), sn = Math.sin(turn)
    walk(a, a.x + (ux * c - uz * sn) * 5, a.z + (ux * sn + uz * c) * 5, pace, dt)
    return
  }
  a.tired = Math.max(0, a.tired - dt * 0.5)
  a.wait -= dt
  if (a.wait <= 0) {
    // 집 근처에서 새 목적지를 고른다
    a.tx = a.home[0] + (Math.random() - 0.5) * 16
    a.tz = a.home[1] + (Math.random() - 0.5) * 16
    a.wait = 3 + Math.random() * 5
  }
  if (walk(a, a.tx, a.tz, run * 0.22, dt) < 0.3) a.speed = 0
}

/** 사슴: 무리로 다닌다. 한 마리가 놀라면 모두 함께 달아나고, 평소에는 우두머리 곁에서 풀을 뜯는다 */
function updateDeer(dt: number) {
  const list = world.deer
  for (const d of list) {
    const lead = list.find((o) => Math.hypot(o.home[0] - d.home[0], o.home[1] - d.home[1]) < 26) ?? d
    if (d.on && d.flee > 2.3) for (const o of list) if (o !== d && o.on && o.flee <= 0 && dist(o, d) < 28) o.flee = 2.4
    if (d !== lead && lead.on && d.flee <= 0 && d.wait <= dt) {
      d.tx = lead.tx + (Math.random() - 0.5) * 9; d.tz = lead.tz + (Math.random() - 0.5) * 9
      d.wait = 3 + Math.random() * 4
    }
    updateGrazer(d, dt, 11, 10)
  }
}

// ───────── 놀이터: 낙엽 더미 · 민들레 · 개구리 · 눈 발자국 ─────────

let printD = 0, printSide = 1
function updatePlay(dt: number, landed: boolean) {
  const a = A()
  const low = (o: { x: number; y: number; z: number }, r: number) => Math.abs(P.x - o.x) < r && Math.abs(P.z - o.z) < r && Math.hypot(P.x - o.x, P.z - o.z) < r && P.y < o.y + 1
  // 낙엽 더미(가을): 달려들거나 뛰어내리면 낙엽이 흩날린다. 한참 뒤 다시 쌓인다
  for (const p of world.piles) {
    if (p.flat > 0) { p.flat -= dt; continue }
    if (world.season !== 'autumn' || !low(p, 0.9 * p.s + 0.5 * a.scale) || !(P.speed > 2 || landed || P.roll)) continue
    p.flat = 30
    const f = world.fx
    f.leaves++; f.lx = p.x; f.ly = p.y; f.lz = p.z
    sfx.rustle()
    firstPlay('leaves', '낙엽 더미에 뛰어들기')
  }
  // 민들레(봄): 스치면 홀씨가 날아오른다
  for (const p of world.puffs) {
    if (p.gone > 0) { p.gone -= dt; continue }
    if (world.season !== 'spring' || !low(p, 0.55 + 0.45 * a.scale) || !P.grounded) continue
    p.gone = 45
    const f = world.fx
    f.seeds++; f.sx = p.x; f.sy = p.y + 0.5 * p.s; f.sz = p.z
    sfx.poof()
    firstPlay('dandelion', '민들레 홀씨 날리기')
  }
  // 개구리: 다가가면 개굴 하고 물로 뛰어든다. 잠시 뒤 제자리로 돌아온다
  for (const f of world.frogs) {
    if (f.hide > 0) {
      if ((f.hide -= dt) <= 0) {
        if (Math.hypot(P.x - f.home[0], P.z - f.home[1]) > 9) { f.x = f.home[0]; f.z = f.home[1]; f.y = height(f.x, f.z); f.face = Math.PI / 2 }
        else f.hide = 1
      }
      continue
    }
    if (f.t > 0) {
      f.t = Math.min(1, f.t + (dt * 8) / f.len)
      f.x = f.ax + (f.bx - f.ax) * f.t; f.z = f.az + (f.bz - f.az) * f.t
      f.y = f.ay + (WATER - 0.1 - f.ay) * f.t + Math.sin(Math.PI * f.t) * (0.6 + f.len * 0.12)
      if (f.t >= 1) { f.t = 0; f.hide = 8; f.y = -9; if (dist(f, P) < 14) sfx.splash(0.12) }
      continue
    }
    if (world.season === 'winter') { f.y = -9; continue }
    f.y = height(f.x, f.z)
    if (P.swimming || dist(f, P) > 2.4 + a.scale) continue
    f.t = 0.001; f.ax = f.x; f.ay = f.y; f.az = f.z
    f.bx = f.wx; f.bz = f.z + (Math.random() - 0.5) * 2
    f.len = Math.max(1.5, Math.hypot(f.bx - f.ax, f.bz - f.az))
    f.face = Math.atan2(f.bx - f.ax, f.bz - f.az)
    sfx.croak()
    tally('splash') // 개구리가 물에 뛰어들어도 첨벙
    firstPlay('frog', '개구리 놀래키기')
  }
  // 눈 위의 발자국(겨울): 걸은 자리마다 좌우로 번갈아 남는다
  if (world.season === 'winter' && P.grounded && !P.roll) {
    const gy = height(P.x, P.z)
    if (gy > WATER + 0.05 && P.y < gy + 0.15) {
      printD += P.speed * dt
      if (printD > 0.5 * a.scale + 0.25) {
        printD = 0; printSide = -printSide
        const off = 0.2 * a.scale * printSide
        world.prints[world.printN % PRINT_MAX] = { x: P.x + Math.cos(P.facing) * off, y: gy, z: P.z - Math.sin(P.facing) * off, ry: P.facing, s: a.scale }
        if (++world.printN === 40) firstPlay('prints', '눈 위에 발자국 남기기')
      }
    }
  }
}

function updateWolves(dt: number) {
  for (const w of world.wolves) {
    w.cd -= dt
    if (world.wolvesScared) { updateGrazer(w, dt, 12, 9); continue }
    const d = dist(w, P)
    if (w.mode === 'hit') {
      // 앞발에 맞으면 잠시 물러난다
      w.flee -= dt
      walk(w, w.x + (w.x - P.x), w.z + (w.z - P.z), 7, dt)
      if (w.flee <= 0) w.mode = 'idle'
    } else if (d < 20 && !P.swimming && Math.hypot(P.x - WOLF_HOME[0], P.z - WOLF_HOME[1]) < 45) {
      if (w.mode !== 'hunt') sfx.snarl()
      w.mode = 'hunt'
      if (d > 1.6) walk(w, P.x, P.z, 7.6, dt)
      else if (w.cd <= 0 && P.invuln <= 0) {
        w.cd = 1.6
        P.bites++
        sfx.hurt()
        P.stun = 0.25; P.invuln = 0.5
        P.vx = ((P.x - w.x) / (d || 1)) * 6; P.vz = ((P.z - w.z) / (d || 1)) * 6; P.vy = 5
        P.grounded = false; P.onTerrain = false
        if (P.bites >= 4) caught('늑대 무리에 밀려났다')
        else if (P.bites === 1) toast('늑대다!', '포효로 겁을 주자')
      }
    } else { w.mode = 'idle'; updateGrazer(w, dt, 0, 9) }
  }
}

function updateSalmon(dt: number) {
  for (const s of world.salmon) {
    if (!s.on) {
      s.wait -= dt
      if (s.wait > 0) continue
      // 물살을 거슬러(북쪽으로) 뛰어오른다
      const z = SALMON_RUN.z0 + Math.random() * (SALMON_RUN.z1 - SALMON_RUN.z0)
      s.ax = riverX(z) + SALMON_RUN.off; s.az = z
      s.bx = riverX(z - 4) + SALMON_RUN.off; s.bz = z - 4
      s.on = true; s.t = 0
      // 크기는 제각각: 큰 연어는 드물다 (연어 떼가 올라올 땐 더 큰 놈이 섞인다)
      s.size = Math.round(45 + Math.random() ** 2 * (world.salmonRush ? 60 : 45))
      continue
    }
    s.t += dt / 1.15
    s.x = s.ax + (s.bx - s.ax) * s.t; s.z = s.az + (s.bz - s.az) * s.t
    s.y = WATER + Math.sin(Math.PI * s.t) * 1.7 - 0.2
    if (s.t >= 1) { s.on = false; s.wait = (1.4 + Math.random() * 2.6) * (world.salmonRush ? 0.3 : 1) }
  }
}

function updateSmall(dt: number) {
  // 나비: 곰이 다가오면 다음 꽃으로 날아간다
  const b = world.butterfly
  if (b.on) {
    const [tx, tz] = BUTTERFLY_PATH[b.i]
    b.x += (tx - b.x) * Math.min(1, dt * 2.5); b.z += (tz - b.z) * Math.min(1, dt * 2.5)
    b.y = height(b.x, b.z) + 1.1 + Math.sin(world.time * 5) * 0.25
    if (Math.hypot(P.x - tx, P.z - tz) < 3.2) {
      if (b.i < BUTTERFLY_PATH.length - 1) { b.i++; sfx.catch() }
      else if (STORY[world.mission]?.id === 'butterfly') events.add('butterfly_done')
    }
  }
  // 벌떼: 꿀을 건드리면 잠깐 쫓아온다
  const s = world.bees
  if (s.on) {
    s.t -= dt
    const d = Math.hypot(P.x - s.x, P.z - s.z) || 1
    s.x += ((P.x - s.x) / d) * 5.6 * dt; s.z += ((P.z - s.z) / d) * 5.6 * dt
    s.y = P.y + 1.2 * A().scale
    if (d < 0.9 && P.stun <= 0 && P.invuln <= 0) { P.stun = 0.2; P.invuln = 0.8; sfx.sting() }
    if (s.t <= 0) s.on = false
    // 물속이나 빽빽한 덤불 속까지는 쫓아오지 못한다
    if (STORY[world.mission]?.id === 'bees' && (height(P.x, P.z) < WATER - 0.1 || dist(P, ZONES.thicket) < ZONES.thicket.r)) {
      s.on = false
      events.add('bees_lost')
      toast('벌떼가 흩어졌다', '휴, 살았다')
    }
  }
  for (const bush of world.bushes) {
    if (!bush.fruit && (bush.regrow -= dt) <= 0) bush.fruit = true
  }
  for (const h of world.hives) h.shake = Math.max(0, h.shake - dt * 3)
}

/** 냄새 맡기: 종류별로 가까운 것만 골라 보여 준다 */
function updateScents() {
  const range = A().nose
  const out: typeof world.scents = []
  const add = (list: { x: number; z: number }[], color: string, max: number) =>
    list.filter((o) => dist(o, P) < range).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, max).forEach((o) => out.push({ x: o.x, z: o.z, color }))
  add(world.bushes.filter((b) => b.fruit), '#ffd43b', 3) // 먹을 것
  const id = STORY[world.mission]?.id
  // 바람을 읽는 미션에서는 꿀 냄새가 기둥이 아니라 바람에 흘러오는 줄기로만 보인다 (components/Weather.tsx)
  if (id !== 'wind') add(world.hives.filter((h) => h.state !== 'eaten'), '#ffa94d', 1)
  add([{ x: riverX(-80) - 5, z: -80 }], '#4dabf7', 1) // 물고기
  if (world.mother.on) add([world.mother], '#69db7c', 1) // 엄마, 보금자리
  add([{ x: DEN.x, z: DEN.z }], '#69db7c', 1)
  const danger: Actor[] = world.wolvesScared ? [] : [...world.wolves]
  if (world.rival.on) danger.push(world.rival)
  add(danger, '#ff6b6b', 3) // 위험
  // 이번 미션에서 찾는 것: 동물의 흔적(보라), 가야 할 곳(초록), 돌 밑의 먹이(노랑)
  const far = (list: { x: number; z: number }[], color: string, max: number) =>
    [...list].sort((a, b) => dist(a, P) - dist(b, P)).slice(0, max).forEach((o) => out.push({ x: o.x, z: o.z, color }))
  if (id === 'seek') far(world.rabbits.filter((r) => r.on), '#e599f7', 2)
  if (id === 'fox') far(world.foxes.filter((r) => r.on), '#e599f7', 1)
  if (id === 'deer') far(world.deer.filter((r) => r.on), '#e599f7', 1)
  if (id === 'bees') far([ZONES.thicket], '#69db7c', 1)
  if (id === 'storm') far([FORD], '#69db7c', 1)
  if (id === 'grotto' || id === 'lake' || id === 'newden' || id === 'icepass') far([ZONES[id === 'icepass' ? 'icecave' : id]], '#69db7c', 1)
  if (id === 'nest') { if (P.carry) far([ZONES.newden], '#69db7c', 1); else far(world.bedding.filter((b) => b.taken <= 0), '#ffd43b', 2) }
  add(world.digs.filter((g) => g.t <= 0), '#ffd43b', 2) // 땅속에 묻힌 먹이
  if (id === 'memory') far(MEMORIES.filter((_, i) => !world.memo[i]), '#69db7c', 3)
  if (id === 'grubs' || id === 'feast' || id === 'hardwinter') add(SOLIDS.filter((r, i) => r.kind !== 'stump' && world.time >= (rockT.get(i) ?? 0)), '#ffd43b', 2)
  world.scents = out
}

/** 이야기를 다 끝낸 뒤: 낮과 밤, 계절이 저절로 돈다 (봄 낮 → 봄 밤 → 가을 낮 → 가을 밤 → 겨울 낮 → 겨울 밤 → …) */
const ROAM: [Season, Sky, string, string][] = [
  ['spring', 'day', '봄 아침', '꽃이 피고 민들레가 날린다'], ['spring', 'night', '봄밤', '반딧불이가 떠오른다'],
  ['autumn', 'day', '가을', '낙엽 더미가 쌓였다'], ['autumn', 'night', '가을밤', '오로라가 일렁인다'],
  ['winter', 'day', '겨울', '눈 위에 발자국이 남는다'], ['winter', 'night', '겨울밤', '별이 쏟아진다'],
]
export const ROAM_SPAN = 150
function roam(dt: number) {
  const before = Math.floor(world.roamT / ROAM_SPAN)
  world.roamT += dt
  const now = Math.floor(world.roamT / ROAM_SPAN)
  if (now === before) return
  const [season, sky, title, sub] = ROAM[now % ROAM.length]
  setSeason(season); setSky(sky)
  // 겨울에는 열매가 없고, 봄이 오면 다시 열린다
  for (const b of world.bushes) { b.fruit = season !== 'winter'; b.regrow = season === 'winter' ? 1e9 : 0 }
  toast(title, sub, true)
}

// ───────── 한 스텝 ─────────

/** 방향키를 누르기 시작했을 때의 입력 방향 */
const steer = { on: false, x: 0, z: 0 }

export function step(dt: number) {
  if (useGame.getState().status !== 'playing') return
  const a = A()
  world.time += dt
  const inp = readInput()

  // 입력을 카메라 기준 방향으로 바꾼다.
  // 카메라는 캐릭터 등 뒤로 따라 돌기 때문에, 방향키를 누르고 있는 동안에는 누르기 시작했을 때의 카메라 방향을 기준으로 삼는다.
  // (그러지 않으면 "뒤로"를 누르는 동안 카메라가 돌면서 방향이 계속 뒤집힌다)
  const raw = Math.hypot(inp.x, inp.z)
  if (raw < 0.1) { cam.moveYaw = cam.yaw; steer.on = false }
  else if (!steer.on || (inp.x * steer.x + inp.z * steer.z) / raw < 0.6) {
    // 새로 누르기 시작했거나 방향을 크게 바꿨다: 지금 카메라를 기준으로 다시 잡는다
    cam.moveYaw = cam.yaw
    steer.on = true; steer.x = inp.x / raw; steer.z = inp.z / raw
  }
  const cy = Math.cos(cam.moveYaw), sy = Math.sin(cam.moveYaw)
  let mx = cy * inp.x + sy * inp.z, mz = -sy * inp.x + cy * inp.z
  const len = Math.hypot(mx, mz)
  if (len > 1) { mx /= len; mz /= len }

  const th0 = height(P.x, P.z)
  const depth = WATER - th0
  const surface = WATER - 0.5 * a.scale
  if (!P.swimming && depth > a.wade && P.y <= surface + 0.05) { P.swimming = true; sfx.splash(Math.min(1, 0.4 + Math.abs(P.vy) / 14 + (P.age === 'young' ? 0.25 : 0))) }
  if (P.swimming && depth <= a.wade) P.swimming = false

  // ── 놀이: 구르기 · 등 긁기 · 낮잠 ──
  const [sgx, sgz] = gradient(P.x, P.z)
  const slope = Math.hypot(sgx, sgz)
  const busy = len > 0.15 || inp.jumpPressed || inp.swipe || inp.roar
  if (P.nap && (busy || world.bees.on || (world.rival.on && world.rival.mode === 'chase') || P.stun > 0)) { P.nap = false; P.idleT = 0 }
  if (P.scratch > 0) {
    P.scratch -= dt
    if (inp.jumpPressed || P.stun > 0) P.scratch = 0
    else if (P.scratch <= 0) { P.cheer = 1; if (!firstPlay('scratch', '나무에 등 긁기')) toast('아, 시원하다!') }
  }
  if (P.roll) {
    P.rollT = slope < 0.1 ? P.rollT + dt : 0
    P.rollDur += dt
    // 비탈이 끝나거나, 물에 닿거나, 점프를 누르면 일어난다
    if (P.swimming || inp.jumpPressed || P.stun > 0 || P.rollT > 0.45 || !(P.grounded || P.coyote > 0)) {
      P.roll = false; P.squash = 1; P.cheer = 0.9
      if (P.sled) firstPlay('sled', '눈썰매 타기'); else firstPlay('roll', '언덕에서 데굴데굴 구르기')
      // 오래 굴렀으면 세상이 빙빙 돈다: 비틀거리다가 철퍼덕 엎어진다 (눈썰매는 구르지 않으니 괜찮다)
      if (!P.sled && P.rollDur >= ROLL_DIZZY && !P.swimming && P.stun <= 0) { P.dizzy = DIZZY; P.cheer = 0; toast('어질어질…', '너무 오래 굴렀다') }
    }
  }
  if (P.dizzy > 0) {
    const was = P.dizzy
    P.dizzy -= dt
    if (P.swimming || P.stun > 0) P.dizzy = 0
    else if (was > FLOP && P.dizzy <= FLOP) { P.squash = 1; sfx.land(1, P.age !== 'cub'); sfx.thud() } // 철퍼덕
    else if (P.dizzy <= 0) P.cheer = 0.5
  }
  if (P.wallow > 0) {
    // 진흙 목욕: 제자리에서 뒹군다. 끝나면 온몸이 진흙투성이가 된다
    P.wallow -= dt
    if (P.wallow <= 0) { P.mud = 1; P.cheer = 1; if (!firstPlay('mud', '진흙 목욕')) toast('온몸이 진흙투성이!', '물에 들어가면 씻긴다') }
  }
  // 물에 들어가면 진흙이 씻겨 나간다
  if (P.mud > 0 && depth > 0.25) { P.mud = Math.max(0, P.mud - dt * 0.6); if (P.mud === 0) toast('말끔해졌다') }
  const held = P.scratch > 0 || P.nap || P.wallow > 0 || P.dizzy > 0

  // ── 수평 속도 ──
  if (P.stun > 0) P.stun -= dt
  else if (P.dizzy > 0) {
    // 구르던 힘이 남아 몇 걸음 비틀비틀 밀려가다 멈춘다. 몸도 제멋대로 돈다
    const f = Math.max(0, 1 - 3.2 * dt)
    P.vx *= f; P.vz *= f
    if (P.dizzy > FLOP) P.facing += Math.sin(world.time * 2.3) * 2.2 * dt
  }
  else if (held) { P.vx = P.vz = 0 }
  else if (P.roll) {
    // 비탈 아래로 점점 빨라진다. 좌우로 조금 틀 수 있다
    const k = slope > 0.001 ? 1 / slope : 0
    P.vx += (-sgx * k * 16 * Math.min(1, slope * 2.2) + mx * 5) * dt
    P.vz += (-sgz * k * 16 * Math.min(1, slope * 2.2) + mz * 5) * dt
    // 눈 위에서는 덜 멈칫거리고 더 빠르다
    const f = 1 - (P.sled ? 0.25 : 0.5) * dt, sp = Math.hypot(P.vx, P.vz) || 1, top = (P.sled ? 16 : 13) + 2 * a.scale
    P.vx *= f * Math.min(1, top / sp); P.vz *= f * Math.min(1, top / sp)
    P.rollA += (sp * dt) / (0.5 * a.scale)
    if (sp > 0.5) P.facing += wrap(Math.atan2(P.vx, P.vz) - P.facing) * Math.min(1, dt * 8)
  } else {
    const top = P.swimming ? a.swim : (inp.sprint ? a.sprint : a.walk) * (depth > 0.1 ? 0.75 : 1)
    const acc = (P.swimming ? 12 : P.grounded ? 45 : 14) * dt
    const dvx = mx * top - P.vx, dvz = mz * top - P.vz
    const d = Math.hypot(dvx, dvz)
    if (d <= acc) { P.vx = mx * top; P.vz = mz * top }
    else { P.vx += (dvx / d) * acc; P.vz += (dvz / d) * acc }
    if (len > 0.1) P.facing += wrap(Math.atan2(mx, mz) - P.facing) * Math.min(1, dt * 10)
  }
  // 가파른 비탈은 몸이 작으면 오르지 못한다
  if (P.onTerrain) {
    const [gx, gz] = gradient(P.x, P.z)
    const s = Math.hypot(gx, gz)
    if (s > a.slope) {
      const up = (P.vx * gx + P.vz * gz) / s
      if (up > 0) { P.vx -= (gx / s) * up; P.vz -= (gz / s) * up }
      P.vx -= (gx / s) * 5 * dt * 10; P.vz -= (gz / s) * 5 * dt * 10
    }
  }

  // ── 점프 (코요테 타임 + 입력 버퍼) ──
  P.buffer = inp.jumpPressed ? 0.15 : P.buffer - dt
  P.coyote = P.grounded ? 0.12 : P.coyote - dt
  let jumped = false
  if (P.buffer > 0 && P.coyote > 0 && P.stun <= 0 && !P.swimming && !P.roll && P.dizzy <= 0) {
    P.vy = a.jump
    P.coyote = 0; P.buffer = 0
    P.grounded = false; P.onTerrain = false
    jumped = true
    sfx.jump()
  }
  if (!P.grounded && !inp.jump && P.vy > 3) P.vy -= 35 * dt
  P.vy = Math.max(P.vy - GRAVITY * dt, -34)

  // ── 이동 ──
  const prevY = P.y
  const wasGrounded = P.grounded
  let cx = 0, cz = 0
  if (P.swimming) {
    // 물살: 어린 곰은 떠내려가고, 다 자란 곰은 버틴다
    const [fx, fz] = Math.hypot(P.x - LAKE.x, P.z - LAKE.z) < LAKE.r + 6 ? [0, 0] : riverFlow(P.z) // 호수는 흐르지 않는다
    // 폭우에는 강이 불어나 다 자란 곰도 떠밀린다
    const k = (P.age === 'cub' ? 5.5 : world.sky === 'storm' && world.season !== 'winter' ? 4.4 : 2.2) * Math.min(1, depth / 1.5)
    cx = fx * k - (P.age === 'cub' ? 1.5 : 0); cz = fz * k
  }
  P.x += (P.vx + cx) * dt
  P.z += (P.vz + cz) * dt
  for (const t of TREES) {
    const dx = P.x - t.x, dz = P.z - t.z
    if (Math.abs(dx) > 1.2 || Math.abs(dz) > 1.2) continue
    // 줄기 굵기 + 곰의 몸통 폭
    const r = 0.36 * t.s + 0.45 * a.scale, d = Math.hypot(dx, dz)
    if (d < r && d > 0) { P.x = t.x + (dx / d) * r; P.z = t.z + (dz / d) * r }
  }
  // 벌집 나무도 줄기에 막힌다
  for (const h of world.hives) {
    const dx = P.x - h.x, dz = P.z - h.z, r = 0.5 + 0.45 * a.scale, d = Math.hypot(dx, dz)
    if (d < r && d > 0) { P.x = h.x + (dx / d) * r; P.z = h.z + (dz / d) * r }
  }
  // 바위·통나무·그루터기: 옆에서는 막히고, 발이 윗면 높이에 닿으면(뛰어오르면) 그 위에 선다
  let perch = -Infinity
  for (const s of SOLIDS) {
    if (Math.abs(P.x - s.x) > 4 || Math.abs(P.z - s.z) > 4) continue
    const [dx, dz, d] = solidOffset(s, P.x, P.z)
    const topY = s.y + s.top
    if (P.y >= topY - 0.3) { if (d < s.r) perch = Math.max(perch, topY) }
    else {
      const r = s.r + 0.4 * a.scale
      if (d < r && d > 0) { P.x += (dx / d) * (r - d); P.z += (dz / d) * (r - d) }
    }
  }
  P.x = Math.max(-BOUND, Math.min(BOUND, P.x))
  P.z = Math.max(-BOUND, Math.min(BOUND, P.z))
  P.y += P.vy * dt

  const th = Math.max(height(P.x, P.z), perch)
  P.grounded = false
  if (P.swimming) {
    P.y += (surface - P.y) * Math.min(1, dt * 10)
    P.vy = 0
    P.onTerrain = false
  } else if (P.y <= th + (P.onTerrain && !jumped ? 0.04 : 0)) {
    if (!wasGrounded && P.vy < -8) P.squash = 1
    P.vy = Math.max(-20, Math.min(12, (th - prevY) / dt))
    P.y = th
    P.grounded = true; P.onTerrain = true
    if (th > 0.6) P.safe = [P.x, P.z]
    if (perch > -Infinity && th === perch && !wasGrounded) {
      events.add('perched')
      if (STORY[world.mission]?.id === 'perch') toast('올라왔다!', '높은 곳에서는 숲이 다르게 보인다')
    }
    // 얕은 물에 뛰어들면 첨벙
    if (!wasGrounded && prevY - th > 0.25 && height(P.x, P.z) < WATER - 0.05) splashPlay(0.35)
  } else P.onTerrain = false

  P.speed = Math.hypot(P.vx, P.vz)
  if (P.grounded || P.swimming) P.phase += P.speed * dt * (1.7 / a.scale ** 0.5)
  P.invuln = Math.max(0, P.invuln - dt)
  P.squash = Math.max(0, P.squash - dt * 5)
  P.swipeT = Math.max(0, P.swipeT - dt); P.swipeCd -= dt
  P.roarT = Math.max(0, P.roarT - dt); P.roarCd -= dt
  P.eatT = Math.max(0, P.eatT - dt)
  P.cheer = Math.max(0, P.cheer - dt)

  // 어린 곰이 깊은 물에서 버티지 못하면 뭍으로 돌아온다
  const flood = world.sky === 'storm' && world.season !== 'winter' && P.age !== 'cub' // 겨울의 눈보라에는 강이 불어나지 않는다
  P.deepT = P.swimming && (P.age === 'cub' || flood) ? P.deepT + dt : 0
  if (P.deepT > (flood ? 3 : 3.2)) {
    if (flood) toast('불어난 물살에 떠밀렸다', '폭포 아래 얕은 여울에서는 건널 수 있다')
    else toast('물살이 너무 세다', '더 크면 건널 수 있을 거야')
    sfx.splash()
    placeAt(P.safe)
    P.invuln = 1
  }

  // ── 냄새 맡기 ──
  if (inp.scent !== world.scent) {
    world.scent = inp.scent
    useGame.setState({ scent: inp.scent })
    if (inp.scent) sfx.sniff()
  }
  if (world.scent) updateScents()

  // ── 앞발 휘두르기 ──
  if (inp.swipe && P.swipeCd <= 0 && P.stun <= 0 && !P.roll && P.dizzy <= 0) {
    P.swipeT = 0.35; P.swipeCd = 0.45
    sfx.swipe()
    const reach = 1.6 + 1.4 * a.scale
    for (const s of world.salmon) {
      if (s.on && s.y > WATER && Math.hypot(P.x - s.x, P.z - s.z) < reach + 0.8) {
        s.on = false; s.wait = 2 + Math.random() * 2
        sfx.catch(); sfx.splash(0.3)
        const rec = s.size > world.fish.best
        if (rec) world.fish.best = s.size
        world.fish.count++
        eat('salmon', 10 + Math.round(s.size / 8), `연어를 잡았다! ${s.size}cm`, 3)
        if (rec && world.fish.count > 1) toast(`연어 ${s.size}cm`, '지금까지 잡은 것 중에 가장 크다!')
      }
    }
    for (const h of world.hives) {
      if (h.state !== 'up' || dist(h, P) > reach + 0.6) continue
      h.hits++; h.shake = 1
      sfx.thud()
      if (h.hits >= 3) {
        h.state = 'down'
        sfx.drop()
        const s = world.bees
        s.on = true; s.t = 7; s.x = h.x; s.z = h.z; s.y = h.y + 2
        toast('벌집이 떨어졌다!', '꿀을 먹고 벌떼를 피해 달아나자')
      }
    }
    // 얕은 물에서 앞발을 휘두르면 물장구
    if (!P.swimming && height(P.x, P.z) < WATER - 0.05) splashPlay(0.3)
    // 바위·통나무 뒤집기: 밑에 숨은 애벌레를 찾는다 (조금 자라야 들 수 있다)
    for (let i = 0; i < SOLIDS.length; i++) {
      const s = SOLIDS[i]
      if (s.kind === 'stump' || Math.abs(P.x - s.x) > 5 || Math.abs(P.z - s.z) > 5) continue
      if (solidOffset(s, P.x, P.z)[2] > s.r + reach * 0.6) continue
      if (world.level < 2) { if (world.time - missT > 6) { missT = world.time; toast('꿈쩍도 하지 않는다', '조금 더 자라면 뒤집을 수 있다') } break }
      if (world.time < (rockT.get(i) ?? 0)) continue
      rockT.set(i, world.time + 90)
      sfx.thud()
      eat('grub', 4, '애벌레를 찾았다!', 1)
      break
    }
    // 영역 표시: 큰 나무 줄기를 긁는다 (그 미션에서, 또는 다 자란 뒤 자유롭게)
    if (STORY[world.mission]?.id === 'mark' || world.level >= 7) {
      for (const t of TREES) {
        const dx = P.x - t.x, dz = P.z - t.z
        if (Math.abs(dx) > 4 || Math.abs(dz) > 4 || t.s < 0.9) continue
        const d = Math.hypot(dx, dz)
        if (d > 0.36 * t.s + reach * 0.75) continue
        if (world.marks.some((k) => Math.hypot(k.x - t.x, k.z - t.z) < 12)) continue
        const r = 0.34 * t.s
        world.marks.push({ x: t.x + (dx / d) * r, y: height(t.x, t.z) + 0.9 * a.scale + 0.5, z: t.z + (dz / d) * r, ry: Math.atan2(dx, dz) })
        if (world.marks.length > 12) world.marks.shift()
        sfx.thud()
        tally('mark')
        toast('영역 표시를 남겼다', '이 숲에 내 흔적이 생겼다')
        break
      }
    }
    // 사냥: 레벨이 오를수록 큰 동물을 잡는다 (들쥐 → 토끼 → 여우 → 사슴)
    const hunt = (g: Animal, food: number, title: string, xp: number) => {
      g.on = false; g.gone = 40; g.speed = 0
      sfx.catch(); sfx.thud()
      eat('meat', food, title, xp)
    }
    const prey: [Animal[], number, number, number, number, string][] = [
      [world.rats, HUNT_LV.rat, 0, 8, 2, '들쥐'], [world.rabbits, HUNT_LV.rabbit, 0.4, 14, 4, '토끼'],
      [world.foxes, HUNT_LV.fox, 0.5, 18, 6, '여우'], [world.deer, HUNT_LV.deer, 0.8, 30, 10, '사슴'],
    ]
    for (const [list, lv, extra, food, xp, name] of prey) {
      for (const g of list) {
        if (!g.on || dist(g, P) > reach + extra) continue
        if (world.level >= lv) hunt(g, food, `${name}${name === '사슴' ? '을' : '를'} 잡았다!`, xp)
        else if (world.time - missT > 6) { missT = world.time; g.flee = 3; toast(`${name}${name === '사슴' ? '이' : '가'} 빠져나갔다`, `아직은 힘이 모자란다. 레벨 ${lv}부터 잡을 수 있다`) }
      }
    }
    if (P.age === 'young') {
      for (const w of world.wolves) {
        if (dist(w, P) < reach && !world.wolvesScared) { w.mode = 'hit'; w.flee = 1.5; sfx.thud() }
      }
    }
  }

  // ── 포효 ──
  if (inp.roar && P.roarCd <= 0 && !P.swimming && !P.roll && P.dizzy <= 0) {
    P.roarT = 1; P.roarCd = 2
    sfx.roar(P.age === 'young')
    // 새끼의 포효는 쥐나 겨우 놀래킨다
    for (const g of [...world.rabbits, ...world.deer, ...world.rats, ...(P.age === 'young' ? world.foxes : [])]) if (dist(g, P) < 16) g.flee = 3
    if (P.age === 'young' && !world.wolvesScared && world.wolves.some((w) => dist(w, P) < 14)) {
      world.wolvesScared = true
      P.bites = 0
      for (const w of world.wolves) w.flee = 4
      sfx.yelp()
      events.add('wolves_scared')
      toast('늑대들이 물러난다', '어릴 땐 상상도 못 했던 일이다')
    } else if (P.age === 'cub' && world.rival.on) toast('낑…', '아직은 아무도 겁내지 않는다')
    // 엄마는 새끼의 울음에 대답한다
    const mom = world.mother
    if (mom.on && dist(mom, P) < 70) {
      mom.roarT = 0.8; mom.callT = 6
      sfx.mom(Math.max(0.3, 1 - dist(mom, P) / 90), 0.45)
      if (dist(mom, P) < 20 && world.time - momT > 20) { momT = world.time; toast('엄마가 대답했다') }
    }
    // 다 자란 곰은 경쟁 곰과 포효로 맞선다. 세 번 물러서지 않으면 상대가 자리를 뜬다
    const rv = world.rival
    if (rv.on && rv.mode === 'guard' && P.age === 'young' && dist(rv, P) < 18 && STORY[world.mission]?.id === 'standoff') {
      tally('standoff')
      if (world.count >= 3) {
        rv.mode = 'leave'; rv.t = 0
        sfx.yelp()
        toast('큰 곰이 물러난다', '이제는 도망치지 않아도 된다')
      } else {
        rv.roarT = 1; rv.t = 0
        sfx.growl()
        toast('큰 곰이 으르렁거린다', '물러서지 말고 다시 포효하자')
      }
    }
    if (STORY[world.mission]?.id === 'legend' && dist(P, ZONES.summit) < ZONES.summit.r) events.add('legend')
  }

  // ── 찾아내기 · 다시 찾아가기 ──
  const mid = STORY[world.mission]?.id
  const spot = (list: Animal[], r: number, ev: string, title: string, sub: string) => {
    if (list.some((g) => g.on && dist(g, P) < r)) { events.add(ev); sfx.found(); toast(title, sub) }
  }
  if (mid === 'seek') spot(world.rabbits, 9, 'rabbit_found', '토끼를 찾았다!', '깡충깡충 달아난다')
  if (mid === 'fox') spot(world.foxes, 16, 'fox_found', '여우를 찾았다!', '눈이 마주치자 숲으로 사라진다')
  if (mid === 'deer') spot(world.deer, 13, 'deer_found', '사슴 떼를 찾았다!', '숲 깊은 곳에서 풀을 뜯고 있다')
  if (mid === 'lake' && dist(P, LAKE) < LAKE.r - 1 && height(P.x, P.z) < WATER - 0.1 && P.y < WATER + 0.3) { events.add('lake_swim'); sfx.found(); toast('고요한 호수', '물이 거울처럼 잔잔하다. 여기서 살고 싶다') }
  if (mid === 'grotto' && dist(P, ZONES.grotto) < ZONES.grotto.r) toast('폭포 뒤의 비밀 동굴!', '쏟아지는 물 너머로 숲이 어른거린다')
  if (mid === 'icepass' && dist(P, ZONES.icecave) < ZONES.icecave.r) toast('얼음 동굴', '바람이 들지 않는다. 눈보라가 잦아들기를 기다리자')
  // 곰 수첩: 가까이서 본 동물을 적어 둔다
  if ((seenT -= dt) <= 0) {
    seenT = 0.5
    const look = (key: string, list: { x: number; z: number; on?: boolean }[], r = 12) => { if (!world.seen.includes(key) && list.some((o) => o.on !== false && dist(o, P) < r)) { world.seen.push(key); save() } }
    look('mom', [world.mother]); look('rival', [world.rival], 24); look('wolf', world.wolves, 20); look('deer', world.deer, 14); look('fox', world.foxes, 16)
    look('rabbit', world.rabbits); look('rat', world.rats, 8); look('frog', world.frogs.filter((f) => f.hide <= 0), 6)
    look('salmon', world.salmon, 9); look('butterfly', [world.butterfly], 8); look('bees', [world.bees], 6)
  }
  if (mid === 'memory') {
    MEMORIES.forEach((k, i) => {
      if (world.memo[i] || dist(k, P) > 7) return
      world.memo[i] = true
      tally('memory')
      sfx.found()
      P.cheer = 1.2
      toast(k.text, '그때는 모든 것이 크게만 보였다')
    })
  }

  // ── 먹을 것 찾기 ──
  let near = ''
  world.bushes.forEach((b, i) => { if (b.fruit && dist(b, P) < 1.6 + a.scale) near = `bush:${i}` })
  world.hives.forEach((h, i) => { if (h.state === 'down' && dist(h, P) < 1.8 + a.scale) near = `hive:${i}` })
  // 잠자리 만들기: 마른 풀 더미를 물어다 새 굴에 깐다
  if (mid === 'nest') {
    if (P.carry) { if (dist(P, ZONES.newden) < ZONES.newden.r) near = 'lay' }
    else world.bedding.forEach((b, i) => { if (b.taken <= 0 && dist(b, P) < 1.4 + a.scale) near = `bed:${i}` })
  }
  for (const b of world.bedding) b.taken -= dt
  world.digs.forEach((g, i) => { if ((g.t -= dt) <= 0 && !near && dist(g, P) < 1.2 + 0.6 * a.scale) near = `dig:${i}` })
  if (!near && P.grounded && P.wallow <= 0 && P.mud < 0.5 && world.season !== 'winter' && MUD.some((m) => dist(m, P) < 1.9)) near = 'mud'
  // 먹을 것이 없으면 놀이: 비탈에서는 구르기, 큰 나무 옆에 서 있으면 등 긁기, 한참 가만히 있으면 낮잠
  const calm = P.grounded && !P.swimming && !P.roll && !held && P.stun <= 0 && height(P.x, P.z) > WATER + 0.1
  P.idleT = calm && P.speed < 0.3 && !busy && !world.scent ? P.idleT + dt : 0
  let scratchAt: { x: number; z: number } | null = null
  if (!near && calm) {
    if (slope > 0.2 && slope <= a.slope) near = 'roll'
    else if (P.speed < 0.6) {
      for (const t of TREES) {
        const dx = P.x - t.x, dz = P.z - t.z
        if (Math.abs(dx) > 2 || Math.abs(dz) > 2 || t.s < 0.8) continue
        if (Math.hypot(dx, dz) < 0.36 * t.s + 0.45 * a.scale + 0.45) { near = 'scratch'; scratchAt = t; break }
      }
      if (!near && P.idleT > 3 && !world.bees.on && !(world.rival.on && world.rival.mode !== 'guard')) near = 'nap'
    }
  }
  if (P.dizzy > 0) near = '' // 어지러운 동안에는 아무것도 못 한다
  world.near = near
  if (inp.interact && near === 'roll') {
    P.roll = true; P.rollT = 0; P.rollDur = 0; P.sled = world.season === 'winter'
    const k = 1 / slope
    P.vx = -sgx * k * 4.5; P.vz = -sgz * k * 4.5
    sfx.jump()
  } else if (inp.interact && near === 'scratch' && scratchAt) {
    P.scratch = 2.4
    P.facing = Math.atan2(P.x - scratchAt.x, P.z - scratchAt.z) // 등을 나무에 댄다
    sfx.sniff()
  } else if (inp.interact && near === 'mud') {
    P.wallow = WALLOW
    sfx.wade(0.3)
  } else if (inp.interact && near === 'lay') {
    P.carry = false
    world.nest = Math.min(4, world.nest + 1)
    sfx.rustle()
    toast(world.nest >= 4 ? '푹신한 잠자리가 생겼다' : '마른 풀을 깔았다', world.nest >= 4 ? '이제 여기가 내 집이다' : undefined)
    tally('bed')
    save()
  } else if (inp.interact && near.startsWith('bed:')) {
    world.bedding[+near.slice(4)].taken = 90
    P.carry = true
    sfx.rustle()
    toast('마른 풀을 물었다', '호숫가의 굴로 가져가자')
  } else if (inp.interact && near.startsWith('dig:') && P.eatT <= 0) {
    world.digs[+near.slice(4)].t = 150
    P.swipeT = 0.35
    sfx.thud()
    eat('grub', 5, '땅속에서 뿌리를 캤다!', 1)
    firstPlay('dig', '숨겨진 먹이 파내기')
  } else if (inp.interact && near === 'nap') {
    P.nap = true
    if (!firstPlay('nap', '햇볕 아래 낮잠')) toast('쿨쿨…', '움직이면 깨어난다')
  } else if (inp.interact && near && P.eatT <= 0) {
    const [kind, idx] = near.split(':')
    if (kind === 'bush') {
      const b = world.bushes[+idx]
      b.fruit = false; b.regrow = 70
      eat('berry', 6, '열매를 먹었다')
    } else {
      world.hives[+idx].state = 'eaten'
      if (+idx === 1) events.add('wind_honey') // 바람에 실려 온 냄새의 주인: 동쪽 숲의 벌집
      eat('honey', 25, '달콤한 꿀!', 3)
    }
  }
  const prompt = !near ? '' : near.startsWith('bush') ? '열매 먹기' : near.startsWith('hive') ? '꿀 먹기' : near.startsWith('bed') ? '마른 풀 물기' : near === 'lay' ? '잠자리에 깔기' : near.startsWith('dig') ? '땅 파기' : near === 'mud' ? '진흙 목욕'
    : near === 'roll' ? (world.season === 'winter' ? '눈썰매 타기' : '데굴데굴 구르기') : near === 'scratch' ? '등 긁기' : '낮잠 자기'
  if (prompt !== useGame.getState().prompt) useGame.setState({ prompt })

  // ── 동물들 ──
  updateMother(dt)
  updateRival(dt)
  for (const r of world.rabbits) updateGrazer(r, dt, 7, 8.5, 0.9)
  // 몸집이 커질수록 작은 동물들이 멀리서부터 피한다
  const big = P.age === 'young'
  for (const f of world.foxes) updateGrazer(f, dt, big ? 15 : 3.5, 9.5, 0, 'cover')
  for (const r of world.rats) updateGrazer(r, dt, big ? 10 : 4.5, 6.5, 0, 'burrow')
  updateDeer(dt)
  updatePlay(dt, P.grounded && !wasGrounded)
  updateWolves(dt)
  updateSalmon(dt)
  updateSmall(dt)

  // ── 이야기 ──
  if (!STORY[world.mission]) roam(dt)
  if (STORY[world.mission] && goalMet()) completeMission()
  events.clear()
}
