// 게임 시뮬레이션. React 와 무관한 순수 로직이며, 컴포넌트는 매 프레임 이 값을 읽어 그리기만 한다.
import { BOUND, DEN, WATER, gradient, height, riverFlow, riverX } from './terrain'
import {
  BUSHES, BUTTERFLY_PATH, DEER, DEN_FRONT, FOXES, MEMORIES, MOM_HIDE, RATS, HIVES, PATH_MEADOW, RIVAL_HOME, PATH_RIVER, RABBITS, SALMON_RUN, SOLIDS, SPAWN, TREES, WOLF_HOME, WOLVES, ZONES, solidOffset,
  type P2,
} from './level'
import { CHAPTERS, CHAPTER_XP, GROWN_AT, STORY, seasonAt, type Food } from './story'
import { cam, readInput } from './input'
import { sfx } from './audio'
import { toast, useGame, type Season } from './store'
import { loadSave, writeSave } from './save'

/** 물리는 항상 이 간격으로 진행한다 (프레임률과 무관하게 같은 조작감) */
export const STEP = 1 / 120
const GRAVITY = 30

/** 성장 단계마다 몸이 달라진다 — 같은 세상이 다르게 느껴지는 이유 */
export const AGES = {
  cub: { scale: 0.55, walk: 4.8, sprint: 7.4, jump: 8, slope: 0.8, swim: 2.6, wade: 0.5, nose: 45, cam: 6.5 },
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
const CUB_TOP = { scale: 0.78, walk: 5.2, sprint: 8.2, jump: 8.8, slope: 0.95, swim: 3, wade: 0.65, nose: 60, cam: 7.6 }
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
}

/** tired = 쉬지 않고 달아난 시간(지치면 느려진다), gone = 잡혀서 사라진 뒤 다시 나타날 때까지 남은 시간 */
type Animal = Actor & { home: P2; tx: number; tz: number; wait: number; flee: number; tired: number; gone: number }
const animal = ([x, z]: P2): Animal => ({ ...actor(x, z), home: [x, z], tx: x, tz: z, wait: 0, flee: 0, tired: 0, gone: 0 })
type Wolf = Animal & { mode: 'idle' | 'hunt' | 'hit'; cd: number }

export const world = {
  time: 0,
  mission: 0,
  season: 'spring' as Season,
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
  /** 연어 떼가 올라오는 중 */
  salmonRush: false,
  scent: false,
  /** 냄새로 보이는 것들 */
  scents: [] as { x: number; z: number; color: string }[],

  mother: { ...actor(DEN_FRONT[0] + 2, DEN_FRONT[1]), path: [] as P2[], event: '', away: false, roarT: 0, cheer: 0, callT: 0 },
  rival: { ...actor(0, 0, false), mode: 'warn' as 'warn' | 'chase' | 'leave' | 'guard', t: 0, roarT: 0 },
  butterfly: { on: false, i: 0, x: 0, y: 0, z: 0 },
  bees: { on: false, x: 0, y: 0, z: 0, t: 0 },
  rabbits: RABBITS.map(animal),
  deer: DEER.map(animal),
  foxes: FOXES.map(animal),
  rats: RATS.map(animal),
  wolves: WOLVES.map<Wolf>((p) => ({ ...animal(p), mode: 'idle', cd: 0 })),
  wolvesScared: false,
  salmon: [0, 1, 2, 3].map((i) => ({ on: false, t: 0, wait: 1 + i * 0.9, ax: 0, az: 0, bx: 0, bz: 0, x: 0, y: -1, z: 0 })),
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

const save = () => writeSave({ v: 1, s: 2, mission: world.mission, fat: world.fat, level: world.level, xp: world.xp })

function setSeason(s: Season) {
  world.season = s
  useGame.setState({ season: s })
}

function placeAt([x, z]: P2) {
  P.x = x; P.z = z; P.y = height(x, z)
  P.vx = P.vy = P.vz = 0
  P.grounded = false; P.swimming = false; P.stun = 0; P.deepT = 0; P.bites = 0
  P.safe = [x, z]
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
  if (m.id === 'sleep' || m.id === 'legend') {
    // 장면 전환 화면을 보여 주고, 이어서 continueStory() 로 넘어간다
    useGame.setState({ status: 'cut', cut: m.id === 'sleep' ? 'winter' : 'ending', prompt: '' })
    return
  }
  startMission(world.mission + 1)
}

/** 동면·엔딩 화면에서 "계속"을 눌렀을 때 */
export function continueStory() {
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
  world.marks.length = 0
  world.butterfly.on = false
  world.bees.on = false
  world.wolvesScared = i > STORY.findIndex((s) => s.id === 'wolves')
  for (const b of world.bushes) { b.fruit = true; b.regrow = 0 }
  for (const h of world.hives) { h.hits = 0; h.state = 'up' }
  rockT.clear()
  ;[...world.rabbits, ...world.deer, ...world.foxes, ...world.rats, ...world.wolves].forEach((a) => {
    ;[a.x, a.z] = a.home
    a.y = height(a.x, a.z); a.flee = 0; a.wait = 0; a.tx = a.x; a.tz = a.z; a.on = true; a.tired = 0; a.gone = 0
  })
  P.cheer = 0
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
let momT = -99
let splashT = -99
/** 물장구: 소리를 내고, 그 미션이면 센다 */
function splashPlay(size: number) {
  if (world.time - splashT < 0.35) return
  splashT = world.time
  sfx.splash(size)
  tally('splash')
}
/** 겁 많은 동물: 평소엔 어슬렁거리다가 곰이 다가오면 달아난다 */
function updateGrazer(a: Animal, dt: number, fear: number, run: number, zig = 0) {
  if (!a.on) {
    // 잡힌 동물은 한참 뒤, 곰이 멀리 있을 때 제 굴 근처에 다시 나타난다
    if ((a.gone -= dt) <= 0 && Math.hypot(P.x - a.home[0], P.z - a.home[1]) > 30) {
      a.on = true; a.x = a.tx = a.home[0]; a.z = a.tz = a.home[1]; a.y = height(a.x, a.z); a.flee = 0; a.tired = 0
    }
    return
  }
  if (a.flee <= 0 && dist(a, P) < fear && !P.swimming) a.flee = 2.5
  if (a.flee > 0) {
    a.flee -= dt
    // 오래 쫓기면 지쳐서 느려진다: 끈질기게 쫓으면 따라잡을 수 있다
    a.tired = Math.min(6, a.tired + dt)
    const d = dist(a, P) || 1
    // zig: 토끼처럼 이리저리 꺾으며 달아난다
    const turn = zig * Math.sin(world.time * 4.2 + a.home[0])
    const ux = (a.x - P.x) / d, uz = (a.z - P.z) / d, c = Math.cos(turn), sn = Math.sin(turn)
    walk(a, a.x + (ux * c - uz * sn) * 5, a.z + (ux * sn + uz * c) * 5, run * (a.tired > 3 ? 0.72 : 1), dt)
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
  add(world.hives.filter((h) => h.state !== 'eaten'), '#ffa94d', 1)
  add([{ x: riverX(-80) - 5, z: -80 }], '#4dabf7', 1) // 물고기
  if (world.mother.on) add([world.mother], '#69db7c', 1) // 엄마, 보금자리
  add([{ x: DEN.x, z: DEN.z }], '#69db7c', 1)
  const danger: Actor[] = world.wolvesScared ? [] : [...world.wolves]
  if (world.rival.on) danger.push(world.rival)
  add(danger, '#ff6b6b', 3) // 위험
  // 이번 미션에서 찾는 것: 동물의 흔적(보라), 가야 할 곳(초록), 돌 밑의 먹이(노랑)
  const id = STORY[world.mission]?.id
  const far = (list: { x: number; z: number }[], color: string, max: number) =>
    [...list].sort((a, b) => dist(a, P) - dist(b, P)).slice(0, max).forEach((o) => out.push({ x: o.x, z: o.z, color }))
  if (id === 'seek') far(world.rabbits.filter((r) => r.on), '#e599f7', 2)
  if (id === 'fox') far(world.foxes.filter((r) => r.on), '#e599f7', 1)
  if (id === 'deer') far(world.deer.filter((r) => r.on), '#e599f7', 1)
  if (id === 'bees') far([ZONES.thicket], '#69db7c', 1)
  if (id === 'memory') far(MEMORIES.filter((_, i) => !world.memo[i]), '#69db7c', 3)
  if (id === 'grubs' || id === 'feast' || id === 'hardwinter') add(SOLIDS.filter((r, i) => r.kind !== 'stump' && world.time >= (rockT.get(i) ?? 0)), '#ffd43b', 2)
  world.scents = out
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

  // ── 수평 속도 ──
  if (P.stun > 0) P.stun -= dt
  else {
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
  if (P.buffer > 0 && P.coyote > 0 && P.stun <= 0 && !P.swimming) {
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
    const [fx, fz] = riverFlow(P.z)
    const k = (P.age === 'cub' ? 5.5 : 2.2) * Math.min(1, depth / 1.5)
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
  P.deepT = P.swimming && P.age === 'cub' ? P.deepT + dt : 0
  if (P.deepT > 3.2) {
    toast('물살이 너무 세다', '더 크면 건널 수 있을 거야')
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
  if (inp.swipe && P.swipeCd <= 0 && P.stun <= 0) {
    P.swipeT = 0.35; P.swipeCd = 0.45
    sfx.swipe()
    const reach = 1.6 + 1.4 * a.scale
    for (const s of world.salmon) {
      if (s.on && s.y > WATER && Math.hypot(P.x - s.x, P.z - s.z) < reach + 0.8) {
        s.on = false; s.wait = 2 + Math.random() * 2
        sfx.catch(); sfx.splash(0.3)
        eat('salmon', 15, '연어를 잡았다!', 3)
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
  if (inp.roar && P.roarCd <= 0 && !P.swimming) {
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
  world.near = near
  if (inp.interact && near && P.eatT <= 0) {
    const [kind, idx] = near.split(':')
    if (kind === 'bush') {
      const b = world.bushes[+idx]
      b.fruit = false; b.regrow = 70
      eat('berry', 6, '열매를 먹었다')
    } else {
      world.hives[+idx].state = 'eaten'
      eat('honey', 25, '달콤한 꿀!', 3)
    }
  }
  const prompt = near ? (near.startsWith('bush') ? '열매 먹기' : '꿀 먹기') : ''
  if (prompt !== useGame.getState().prompt) useGame.setState({ prompt })

  // ── 동물들 ──
  updateMother(dt)
  updateRival(dt)
  for (const r of world.rabbits) updateGrazer(r, dt, 7, 8.5, 0.9)
  // 몸집이 커질수록 작은 동물들이 멀리서부터 피한다
  const big = P.age === 'young'
  for (const f of world.foxes) updateGrazer(f, dt, big ? 15 : 3.5, 9.5)
  for (const r of world.rats) updateGrazer(r, dt, big ? 10 : 4.5, 6.5)
  for (const d of world.deer) updateGrazer(d, dt, 11, 10)
  updateWolves(dt)
  updateSalmon(dt)
  updateSmall(dt)

  // ── 이야기 ──
  if (STORY[world.mission] && goalMet()) completeMission()
  events.clear()
}
