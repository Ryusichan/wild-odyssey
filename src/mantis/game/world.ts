// 사마귀 게임의 규칙. 화면(components)은 여기의 world / player 를 읽기만 한다.
import { cam, readInput } from './input'
import { FX, land, loadField, BALL, ADVENTURES, skyOver, applyLayout, LAYOUTS, FIRST_PERSON, isPerson, PEOPLE_MAX, ADULT_PG, ADULT_CITY, runnerAt, PG, DECKS, RAMPS, rampY, seatAt, PG_BENCH, SLIDE, SEESAW, seesawTilt, pgPush, PG_SOLID, SLIDER_PATH, BALL_FIELD, BUILD_SPOTS, FLOWER_SPOTS, NET_BEAT, BENCH_FEET, BADGES, badgeCount, CASTLE, PG_BUCKET, CITY, CITY_FLY_FROM, CRICKET, BENCH_TOP, BENCH_UNDER, LAMPS, LIZARD, MUSHROOMS, antDist, night, FENCE_POSTS, FENCE_X, APHIDS, BEE_ROUTES, BENCH, BOUNDS, COVER, FLOWERS, BOATS, FLY_SPOTS, FROG, GUIDES, HOPPERS, JAR, MOTH_FROM, OBST, PARK_X1, PLANTS, PUDDLES, COURSES, MAX_RINGS, SAND, SHELTERS, THICKET, VALLEY, HILL, WEBS, boatX, height, inRiver, plantOf, swayAt, surfaceR, pebbleTop, BUTTERFLY_HOMES, butterflyAt, FIELD_PREY, FIRST_PREY, fieldPrey } from './level'
import { OLD_ORDER, STORY, missionOf } from './story'
import { PLAYS } from './plays'
import { birdPush, skyBlocked } from './sky'
import { toast, useGame, type Alert } from './store'
import { fromProg, loadSave, toProg, told, writeSave } from './save'
import { sfx } from './audio'
import { fieldBlock, fieldDrain, fieldForce, fieldSupport, fieldWade, fw, moveRafts, resetField, underField, updateField } from './fieldsim'

export const STEP = 1 / 120
/** 먹어서 자라는 것은 Lv.4 까지. Lv.5(성충, 날개)는 이야기의 마지막 탈피로 된다 */
export const MAX_LV = 4
export const ADULT = 5
const GRAVITY = 18

export const player = {
  x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, facing: Math.PI / 2, speed: 0,
  grounded: true,
  /** climb = 줄기나 화분 벽에 붙어 있다 */
  /** hang = 넓은 잎의 뒷면에 거꾸로 매달려 있다 (hx, hz = 잎 가운데에서 벗어난 만큼) */
  mode: 'ground' as 'ground' | 'climb' | 'hang', hx: 0, hz: 0,
  /** 붙어 있는 식물, 줄기 둘레에서의 각도 */
  plant: -1, ang: 0,
  /** 지금 서 있는 꼭대기 (땅이면 -1) */
  on: -1,
  noClimb: 0,
  /** 꼭대기 가장자리에서 막 붙잡았다: 조이스틱을 놓을 때까지는 어느 쪽으로 밀든 내려간다 */
  slide: false,
  strikeT: 0, strikeCd: 0, eatT: 0, cheer: 0,
  /** 위장 자세인가, 그 자리가 숨겨 주는 정도, 그래서 아이 눈에 안 보이는가 */
  camo: false, cover: 0, hidden: false,
  /** 손에 잡혀 있는 남은 시간 */
  caughtT: 0,
  walked: 0,
  /** 탈피하는 동안 남은 시간 (움직이지 못한다) */
  moltT: 0,
  /** 오르는 중: 줄기 축에서 떨어진 거리 */
  cr: 0,
  /** 날개: 공중에서 점프를 다시 누르면 편다. fly = 0 접음, 1 활공, 2 날갯짓 */
  wings: false, fly: 0, energy: 1, airT: 0,
  /** 먹고 난 뒤 날개에 힘이 찬 남은 시간(초): 빛나고, 더 빠르게 날고, 힘이 덜 준다 */
  boost: 0,
  /** 이번 비행에서 날아온 거리 (땅에 닿으면 0) */
  airD: 0,
  /** 채집통 안에 갇혀 있다 */
  jar: false,
  /** 빗방울에 맞아 젖었다: 잠깐 못 움직인다 */
  wetT: 0,
  /** 마지막으로 서 있던 마른 땅 (물에 빠지면 돌아온다) */
  safeX: 0, safeZ: 0,
  /** 민들레 홀씨를 붙잡고 떠 있는 남은 시간 */
  seedT: 0,
  /** 서 있는 비탈 (RAMPS, 없으면 -1) */
  ramp: -1,
}
const P = player

type Rect = { x0: number; x1: number; z0: number; z1: number }
const inRect = (r: Rect, x: number, z: number) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1
/** 아이 한 명. role 이 있으면 그 도구만 쓴다. lo~hi = 다니는 범위(x), r0~r1 = 한가할 때 어슬렁거리는 범위, hint = 사마귀가 있을 만한 곳을 아는 남은 시간 */
const mkKid = () => ({ on: false, x: 40, z: 16, facing: 0, mode: 'wander' as KidMode, t: 0, rest: 0, tries: 0, lost: 0, wx: 40, wz: 16, tx: 0, ty: 0, tz: 0, warn: 0, down: 0, tool: 'hand' as 'hand' | 'net', walk: 0, moving: false, near: 9, role: '' as '' | 'hand' | 'net', lo: -34, hi: PARK_X1 - 6, r0: 6, r1: 56, hint: 0, slip: 0, slipR: -1, slipF: 0, busy: false, busyT: 0, beat: 0, far: 0 })
export type KidMode = 'wander' | 'notice' | 'approach' | 'hand' | 'net' | 'recover' | 'search' | 'watch' | 'hold'
export const world = {
  t: 0,
  mission: 0, level: 1, xp: 0, count: 0,
  /** 성충의 모험: on = 하고 있는 모험(없으면 -1), t = 흐른 시간, c0 = 시작할 때의 잡힌 횟수, wet = 물에 빠지거나 젖거나 걸린 횟수, doneT = 도착한 뒤 결과 화면까지 남은 시간, fin = 마쳤다, ct·cn = 마지막 쉼터까지의 시간과 위기, b0 = 시작할 때 이미 있던 배지, near = 곁을 지나며 알린 배지 */
  adv: { on: -1, t: 0, c0: 0, wet: 0, doneT: 0, fin: false, n: 0, cx: 0, cz: 0, ct: 0, cn: 0, b0: 0, near: 0, stay: 0 },
  /** 모험마다 딴 별 (도착했을 때까지 찾은 배지의 수), 찾은 배지(1·2·4 를 더한 값), 도착한 적이 있는가 */
  stars: [] as number[],
  bugs: [] as number[],
  done: [] as boolean[],
  /** 모험마다 가장 빨랐던 시간(초) */
  best: [] as number[],
  /** 놀이터를 뛰어다니는 아이들 (a = 길 위의 자리) */
  runners: [0, 1, 2, 3].map((i) => ({ x: 0, z: 0, y: 0, facing: 0, walk: 0, a: i * 2.4, vx: 0, vz: 0, pose: 'run' as 'run' | 'climb' | 'sit' | 'slide' | 'idle', off: false, bang: 0, ph: 0, t: 0, wp: 0, slip: 0, slipR: -1, slipF: 0 })),
  /** 도시: 보도를 걷는 사람들(발만 보인다), 차도를 지나는 자동차(x 는 앞바퀴), 땅 울림, 튕겨 나간 뒤 잠깐의 무적 */
  peds: [0, 1, 2, 3, 4].map((i) => ({ x0: 0, z: -18 + i * 5, dir: i % 2 ? -1 : 1, t: 0, T: 1.1, v: 20, wait: 1 + i * 2.5, n: [0, 0], look: i })),
  cars: [0, 1, 2].map((i) => ({ x: 0, v: 46, wait: 3 + i * 5, on: false, look: i })),
  quake: 0, dizzy: 0,
  /** 치인 뒤 안전한 자리로 날려 보내는 중 (t = 남은 시간) */
  toss: { t: 0, T: 1, x0: 0, z0: 0, x1: 0, z1: 0 },
  /** 차도에 어느 쪽에서 들어섰나 (-1 = 보도 쪽, 1 = 건너편): 치이면 그쪽 길가로 되돌아간다 */
  roadFrom: -1,
  /** 위기 기록: 언제, 무엇 때문에, 어디서 (디버그와 봇이 읽는다) */
  crises: [] as { t: number; why: string; x: number; z: number; counted: boolean }[],
  /** 땅을 밟지 않고 디딘 꼭대기들 */
  tops: [] as number[],
  aphids: APHIDS.map((a) => ({ ...a, y: height(a.x, a.z), on: true, t: 0 })),
  flies: FLY_SPOTS.map((spots, i) => ({ spots, kind: (i >= MOTH_FROM && i < CITY_FLY_FROM ? 'moth' : 'fly') as 'fly' | 'moth', spot: 0, x: spots[0].x, y: spots[0].y, z: spots[0].z, mode: 'sit' as 'sit' | 'fly', t: 3 + i * 2, settle: 0, fx: 0, fy: 0, fz: 0, on: true })),
  dew: { on: true, t: 0 },
  /** 공원의 아이. tx/ty/tz = 손이나 채집망이 내려올 자리, warn = 내려오기까지 찬 정도(0~1), down = 내려온 정도(0~1) */
  kid: mkKid(),
  /** 놀이터 모험의 둘째 아이 (채집망). 첫째는 손으로만 잡는다 */
  kid2: mkKid(),
  /** 놀이터: 사마귀를 보면 친구들을 부르는 아이 */
  spot: { on: false, x: 504, z: -14, facing: 0, mode: 'walk' as 'walk' | 'look' | 'call', t: 0, cd: 0, wx: 500, wz: 0, walk: 0, moving: false, beat: 0, slip: 0, slipR: -1, slipF: 0 },
  /** 놀이터 산책로를 걷는 사람들 (도시의 peds 와 같은 걸음. 여기서는 z 쪽으로 걷는다: x0 가 z, z 가 x 다) */
  walkers: [0, 1, 2].map((i) => ({ x0: 0, z: 618, dir: i % 2 ? -1 : 1, t: 0, T: 1.1, v: 14, wait: 1 + i * 2, n: [0, 0], look: i + 1, s: ADULT_PG / ADULT_CITY })),
  /** 사람의 몸(PLANTS 의 FIRST_PERSON 부터)이 이번 걸음에 움직인 만큼, 그 사람이 누구인가 */
  people: Array.from({ length: PEOPLE_MAX }, () => ({ dx: 0, dz: 0, on: false, who: '', face: 0 })),
  /** 놀이터: 아이들이 차는 공 */
  kick: { x: 570, z: -16, vx: 0, vz: 0, t: 3, roll: 0, ax: 1, az: 0, by: 0 },
  /** 점검용으로 첫 화면에서 바로 연 모험인가: 이야기 저장은 건드리지 않고 별과 배지만 적는다 */
  trial: false,
  /** 놀이터: 그네 자리 (올라탈 수 있다. dx = 이번 걸음에 움직인 만큼) */
  seats: [0, 1].map((i) => ({ ...seatAt(i, 0), r: 2, dx: 0, vx: 0 })),
  caught: 0,
  seen: [] as string[],
  /** 벗어 놓은 허물 */
  husks: [] as { x: number; y: number; z: number; facing: number; scale: number; t: number; pose: 0 | 1 | 2 }[],
  /** 찾아낸 자유 놀이 */
  plays: [] as string[],
  /** 굴러다니는 이슬 구슬 (d = 지금까지 굴린 거리, roll = 굴러간 각도) */
  ball: { x: BALL.x, z: BALL.z, vx: 0, vz: 0, d: 0, roll: 0, ax: 1, az: 0 },
  /** 도마뱀. aim = 노려본다, dash = 겨눈 자리로 달려든다 */
  /** 귀뚜라미: 어느 자리에 있나, 다음 울음까지 남은 시간, 막 뛰어오른 정도(1→0) */
  /** gone > 0 이면 잡아먹혀서 없다 (그 시간이 지나면 다음 자리에 다시 나타난다) */
  /** 꽃밭의 나비: 잡아먹히면 t 초 뒤에 다시 나온다 */
  butterflies: BUTTERFLY_HOMES.map(() => ({ x: 0, y: 0, z: 0, on: true, t: 0 })),
  cricket: { spot: 0, t: 1, hop: 0, sing: 0, gone: 0 },
  liz: { x: LIZARD.x, z: LIZARD.z, facing: -1.6, mode: 'idle' as 'idle' | 'aim' | 'dash' | 'rest', t: 0, tx: 0, tz: 0 },
  /** 길잡이 나비 */
  guide: { on: false, path: 0, i: 0, x: 0, y: 0, z: 0 },
  /** 지나간 바람 고리 */
  rings: Array.from({ length: MAX_RINGS }, () => false),
  /** 나뭇잎 배 (dx = 이번 걸음에 움직인 만큼) */
  boats: BOATS.map((b) => ({ ...b, x: boatX(0, b.ph), y: height(234, b.z) + 1.25, r: 1.7, dx: 0 })),
  /** 알집을 만들었다, 봄 장면이 흐른 시간 */
  egg: false, springT: 0,
  /** 언덕의 참새: 높이 나는 사마귀를 노리고 내리꽂는다. aim = 그림자가 따라온다, dive = 내려온다 (k 0~1) */
  bird: { mode: 'idle' as 'idle' | 'aim' | 'dive' | 'carry' | 'away', t: 6, x: 150, y: 40, z: 0, tx: 0, ty: 0, tz: 0, k: 0, hx: 1, hz: 0, sx: 0, sy: 0, sz: 0, w: 0, pa: 0, lost: 0 },
  /** 둘째 개울의 물고기: 배 위의 사마귀를 노린다. ox/oz = 배 가운데에서 본 자리 */
  fish: { mode: 'idle' as 'idle' | 'aim' | 'leap', t: 3, boat: 0, ox: 0, oz: 0 },
  /** 꿀벌: 정해진 꽃을 차례로 돈다 */
  bees: BEE_ROUTES.map((route, i) => ({ route, r: 0, x: PLANTS[route[0]].x, y: PLANTS[route[0]].h + 0.25, z: PLANTS[route[0]].z, mode: 'sit' as 'sit' | 'fly', t: 2 + i * 2.5, fx: 0, fy: 0, fz: 0, cd: 0 })),
  beesOn: false,
  /** 꽃가루를 묻힌 꽃들 */
  pollen: [] as number[],
  hoppers: HOPPERS.map((h) => ({ home: h, x: h.x, y: height(h.x, h.z), z: h.z, mode: 'sit' as 'sit' | 'hop', t: 0, settle: 0, fx: 0, fz: 0, tx: 0, tz: 0, facing: 0, on: true })),
  /** 채집통. push = 뚜껑을 밀어 올린 정도(0~1), open = 뚜껑이 열렸다 */
  jar: { on: false, push: 0, open: false },
  /** 손에 움켜쥐인 동안: t 는 쥐인 시간, push 는 꿈틀거려 벌린 정도(1이면 빠져나온다), y0 는 잡힌 높이 */
  grip: { on: false, t: 0, push: 0, y0: 0 },
  /** 비: 빗방울은 떨어질 자리에 먼저 그림자가 생긴다 (t = 땅에 닿기까지 남은 시간) */
  rain: { on: false, heavy: false, next: 0, drops: Array.from({ length: 8 }, () => ({ on: false, x: 0, z: 0, t: 0 })) },
  /** 연못의 개구리. aim = 입을 벌리고 겨눈다, shoot = 혀가 날아간다 (tongue 0~1) */
  /** 비를 피해 본 버섯들 */
  dryAt: [] as number[],
  frog: { facing: 0, mode: 'idle' as 'idle' | 'aim' | 'shoot' | 'rest', t: 0, tx: 0, tz: 0, tongue: 0 },
}

/** 레벨마다 달라지는 몸 */
export function mantis() {
  const k = world.level - 1
  /** stage: 0 어린 사마귀, 1 날개 싹이 자란다, 2 성충 (날개) */
  return { scale: 1 + 0.09 * k, walk: 2.6 + 0.1 * k, sprint: 4.6 + 0.2 * k, climb: 2.4 + 0.15 * k, jump: 8.2 + 0.2 * k, reach: 1.7 + 0.08 * k, stage: world.level >= ADULT ? 2 : world.level >= 3 ? 1 : 0, fly: 7.5, glide: 5.5 }
}
const need = (lv: number) => 5 + 3 * lv
const PG_G0 = height(600, -30)

const dist = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz)
/** 날개를 펴고 높이 떠 있으면 손도 채집망도 닿지 않는다 */
const aloft = () => P.fly > 0 && P.y - height(P.x, P.z) > 4
/** 버섯 갓 밑에 있다 (땅에 서 있든 대에 붙어 있든) */
export const sheltered = () => MUSHROOMS.some((s) => dist(P.x, P.z, s.x, s.z) < s.r && P.y < s.under - 0.3) || underField()
const overBench = (x: number, z: number) => x > BENCH.x0 - 2 && x < BENCH.x1 + 2 && z > BENCH.z0 && z < BENCH.z1
/** 낮은 판이나 비탈 밑 (놀이터의 삽, 벤치, 미끄럼대 끝): 손도 채집망도 닿지 않는다 */
const underDeck = () => { const g = height(P.x, P.z); return DECKS.some((d) => d.under - g < 10 && inRect(d, P.x, P.z) && P.y < d.under - 0.4) || RAMPS.some((r) => inRect(r, P.x, P.z) && rampY(r, P.x) - g < 9 && P.y < rampY(r, P.x) - 1.4) }
const underBench = () => (P.x > BENCH.x0 && P.x < BENCH.x1 && P.z > BENCH.z0 && P.z < BENCH.z1 && P.y < BENCH_UNDER - 0.4) || (P.x > PG.gate && underDeck())
const inSand = () => P.x > SAND.x0 && P.x < SAND.x1 && P.z > SAND.z0 && P.z < SAND.z1
const inCover = () => COVER.some((c) => dist(P.x, P.z, c.x, c.z) < c.r) || dist(P.x, P.z, THICKET.x, THICKET.z) < THICKET.r

/** 직접 허물을 벗어 오를 수 있는 마지막 레벨: Lv.4 까지 (성충은 이야기가 준다) */
const cap = () => MAX_LV
const advId = () => (world.adv.on >= 0 ? ADVENTURES[world.adv.on].id : '')
/** 지금 하는 놀이터 스테이지 (놀이터가 아니면 undefined) */
const stage = () => (world.adv.on >= 0 ? ADVENTURES[world.adv.on].pg : undefined)
const FLOWER_SPOTS0 = FLOWER_SPOTS.map((s) => [...s] as [number, number])
/** 이번 모험에서 붙잡히거나 밟히거나 물에 빠진 횟수 */
const slips = () => world.caught - world.adv.c0 + world.adv.wet
function sync() {
  const s = useGame.getState()
  const xp = world.level >= cap() ? 1 : world.xp / need(world.level)
  const energy = Math.round(P.energy * 20) / 20
  const air = !P.grounded && P.mode === 'ground' && !P.jar && P.caughtT <= 0, down = air && (P.wings || P.seedT > 0 || s.down)
  const sl = world.adv.on >= 0 ? slips() : 0, bugs = world.adv.on >= 0 ? world.bugs[world.adv.on] ?? 0 : 0
  if (s.mission !== world.mission || s.level !== world.level || s.xp !== xp || s.count !== world.count || s.energy !== energy || s.air !== air || s.down !== down || s.adv !== world.adv.on || s.slips !== sl || s.bugs !== bugs) useGame.setState({ down, bugs, mission: world.mission, level: world.level, xp, count: world.count, energy, air, adv: world.adv.on, slips: sl })
}
function save() {
  const sv = loadSave(), prog = toProg(world, sv?.prog), A = world.adv, on = A.fin ? -1 : A.on
  if (world.trial) { writeSave({ ...(sv ?? { v: 1, mission: 0, level: 1, xp: 0, seen: [] }), prog, tadv: on }); return }
  const end = world.mission >= STORY.length
  writeSave({ v: 1, mid: STORY[world.mission]?.id ?? 'END', mission: world.mission, level: world.level, xp: world.xp, seen: world.seen, plays: world.plays, caught: world.caught, told: told(sv) || end, prog, stars: sv?.stars, finds: sv?.finds, progOld: sv?.progOld, adv: on, advAt: [A.cx, A.cz], advT: Math.round(A.ct), advN: A.cn })
}

/** 가장 높은 발판: 땅 또는 발밑에 있는 꼭대기 */
function support(x: number, z: number, y: number) {
  let best = height(x, z), on = -1, ramp = -1
  for (let i = 0; i < PLANTS.length; i++) {
    const pl = PLANTS[i]
    if (pl.h <= best || y < pl.h - 0.3) continue
    const [ox, oz] = swayAt(pl, world.t)
    if (dist(x, z, pl.x + ox, pl.z + oz) < pl.tr) { best = pl.h; on = i }
  }
  // 큰 버섯의 갓: 둥근 지붕 위를 걸어 다닐 수 있다
  for (const mu of MUSHROOMS) {
    const d = dist(x, z, mu.x, mu.z)
    if (d >= mu.r) continue
    const cap = mu.under + (mu.top - mu.under) * Math.sqrt(1 - (d / mu.r) ** 2)
    if (cap > best && y >= cap - 0.35) { best = cap; on = -1 }
  }
  // 돌멩이: 밟고 올라선다
  const peb = pebbleTop(x, z)
  if (peb > best && y >= peb - 0.35) { best = peb; on = -1 }
  // 벤치의 앉는 널
  if (BENCH_TOP > best && y >= BENCH_TOP - 0.3 && overBench(x, z)) { best = BENCH_TOP; on = -1 }
  // 나뭇잎 배 (on = -2, -3 …)
  world.boats.forEach((b, i) => { if (b.y > best && y >= b.y - 0.3 && dist(x, z, b.x, b.z) < b.r) { best = b.y; on = -2 - i } })
  const fs = fieldSupport(x, z, y, best)
  if (fs) { best = fs.y; on = fs.on }
  if (x > PG.gate) {
    // 놀이터: 판(마루, 삽, 벤치), 비탈(미끄럼대, 시소), 그네 자리(on = -10, -11)
    for (const d of DECKS) if (d.top > best && y >= d.top - 0.3 && inRect(d, x, z)) { best = d.top; on = -1; ramp = -1 }
    RAMPS.forEach((r, i) => { if (!inRect(r, x, z)) return; const ry = rampY(r, x); if (ry > best && y >= ry - 0.45) { best = ry; on = -1; ramp = i } })
    world.seats.forEach((st, i) => { if ((i > 0 || advId() !== 'play') && st.y > best && y >= st.y - 0.3 && dist(x, z, st.x, st.z) < st.r) { best = st.y; on = -10 - i; ramp = -1 } })
  }
  return { y: best, on, ramp }
}

export function loadWorld(fresh: boolean, dbg?: { mission: number }) {
  const s = fresh ? null : loadSave()
  // 저장된 미션: id 가 있으면 id 로, 옛 저장이면 옛 순서의 번호를 지금 번호로 옮긴다
  const saved = !s ? 0 : s.mid ? (s.mid === 'END' ? STORY.length : Math.max(0, missionOf(s.mid))) : s.mission >= OLD_ORDER.length ? STORY.length : missionOf(OLD_ORDER[s.mission])
  world.mission = dbg ? dbg.mission : saved
  world.level = dbg ? Math.min(MAX_LV, 1 + Math.floor(dbg.mission / 3)) : s?.level ?? 1
  if (world.mission > missionOf('grow')) world.level = ADULT
  Object.assign(world, fromProg(loadSave()))
  Object.assign(world.adv, { on: -1, t: 0, c0: 0, wet: 0, doneT: 0, fin: false })
  world.xp = s?.xp ?? 0
  world.seen = s?.seen ?? []; world.plays = s?.plays ?? []
  loadField(); placePrey()
  world.t = 0; world.count = 0; world.tops = []; world.caught = s?.caught ?? 0
  Object.assign(world.ball, { x: BALL.x, z: BALL.z, vx: 0, vz: 0, d: 0, roll: 0 })
  Object.assign(world.liz, { x: LIZARD.x, z: LIZARD.z, mode: 'idle', t: 0 })
  Object.assign(world.cricket, { spot: 0, t: 1, hop: 0, sing: 0, gone: 0 })
  for (const k in pt) pt[k] = 0
  pt.seatT = -9 // 그네에서 막 뛰어내린 것으로 치지 않게
  course.length = 0
  world.aphids.forEach((a) => { a.on = true; a.t = 0 })
  world.butterflies.forEach((b) => { b.on = true; b.t = 0 })
  world.flies.forEach((f, i) => { f.on = true; f.spot = 0; f.mode = 'sit'; f.t = 3 + i * 2; f.settle = 0; Object.assign(f, f.spots[0]) })
  world.dew.on = true
  world.husks = []; world.pollen = []; world.guide.on = false
  world.peds.forEach((q, i) => { q.wait = 1 + i * 2.5 }); world.cars.forEach((c, i) => { c.on = false; c.wait = 3 + i * 5 }); world.quake = 0; world.dizzy = 0; world.toss.t = 0; world.crises = []
  Object.assign(world.bird, { mode: 'idle', t: 6, k: 0 }); Object.assign(world.fish, { mode: 'idle', t: 3 })
  world.rings.fill(false); world.springT = 0; world.egg = world.mission > missionOf('egg')
  world.beesOn = world.mission >= missionOf('bees')
  world.bees.forEach((b, i) => { b.r = 0; b.mode = 'sit'; b.t = 2 + i * 2.5; b.cd = 0; const pl = PLANTS[b.route[0]]; b.x = pl.x; b.y = pl.h + 0.25; b.z = pl.z })
  world.hoppers.forEach((h) => { h.on = true; h.mode = 'sit'; h.t = 0; h.settle = 0; h.x = h.home.x; h.z = h.home.z; h.y = height(h.x, h.z) })
  Object.assign(world.jar, { on: false, push: 0, open: false }); jarT = 0; world.grip.on = false
  world.rain.drops.forEach((d) => (d.on = false)); world.rain.next = 0
  Object.assign(world.frog, { mode: 'idle', t: 0, tongue: 0 })
  const k = world.kid
  Object.assign(k, mkKid(), { on: world.mission >= missionOf('steps'), rest: 6 })
  Object.assign(world.kid2, mkKid()); world.spot.on = false; jarKid = k
  Object.assign(JAR, { x: 24, z: 0 })
  world.walkers.forEach((q, i) => { q.wait = 1 + i * 2 }); Object.assign(world.kick, { x: 570, z: -16, vx: 0, vz: 0, t: 3, by: 0 })
  Object.assign(P, { vx: 0, vy: 0, vz: 0, speed: 0, mode: 'ground', plant: -1, on: -1, noClimb: 0, slide: false, strikeT: 0, strikeCd: 0, eatT: 0, cheer: 0, camo: false, caughtT: 0, grounded: true, moltT: 0, wings: false, fly: 0, energy: 1, airT: 0, boost: 0, jar: false, wetT: 0, seedT: 0, ramp: -1 })
  // 처음에는 알집이 달린 나뭇가지 위에서, 이어할 때는 그 미션이 벌어지는 곳 가까이에서 시작한다
  const ch = STORY[world.mission]?.chapter ?? 7
  const at: [number, number] = STORY[world.mission]?.at ?? (!STORY[world.mission] ? [346, 8] : world.mission === 0 ? [PLANTS[0].x, PLANTS[0].z] : ch === 0 ? [-44, 0] : ch === 1 ? [-22, 0] : world.mission === missionOf('steps') ? [-14, 8] : ch === 2 ? [0, -2] : ch === 3 ? [TRAILHEAD[world.mission - missionOf('maze')]?.[0] ?? 66, TRAILHEAD[world.mission - missionOf('maze')]?.[1] ?? 0] : [121, 1])
  P.x = at[0]; P.z = at[1]
  const sup = support(P.x, P.z, 99)
  P.y = sup.y; P.on = sup.on; P.safeX = P.x; P.safeZ = P.z
  cam.yaw = cam.moveYaw = -Math.PI / 2
  useGame.setState({ count: 0, prompt: '', alert: '', camo: false })
  sync()
  if (STORY[world.mission]?.start) runStart(STORY[world.mission].start!)
}
/** 작은 맵의 진딧물 자리를 그 맵 곳곳으로 옮긴다 (한 무리에 셋). 작은 맵이 아니면 멀리 치워 둔다 */
function placePrey(id?: string) {
  const spots = id ? fieldPrey(id) : []
  for (let i = 0; i < FIELD_PREY; i++) {
    const a = world.aphids[FIRST_PREY + i], c = spots[Math.floor(i / 3)]
    if (!c) { Object.assign(a, { x: -9999, z: 0, y: -99, on: false, t: 1e9 }); continue }
    const r = c[2] === undefined ? 0.9 : 0.45, x = FX + c[0] + Math.cos(i * 2.1 + c[0]) * r, z = c[1] + Math.sin(i * 2.1 + c[0]) * r
    Object.assign(a, { x, z, y: c[2] ?? height(x, z), on: true, t: 0 })
  }
}
/** 모험을 시작한다: 다 자란 사마귀로 그 모험의 출발점에 선다. 목표는 하나뿐이다 */
export function startAdventure(i: number, from?: [number, number], trial = world.trial, run?: { t: number; n: number }) {
  world.trial = trial
  loadWorld(false)
  applyLayout(ADVENTURES[i].pg?.lay ?? 'A'); loadField(ADVENTURES[i].field)
  placePrey(ADVENTURES[i].field)
  const a = ADVENTURES[i], [x, z] = from ?? a.at, sup = support(x, z, 99), k = world.kid
  Object.assign(world, { mission: STORY.length, level: ADULT, xp: 0, count: 0 })
  Object.assign(world.adv, { on: i, t: 0, c0: world.caught, wet: 0, doneT: 0, fin: false, cx: x, cz: z, ct: 0, cn: 0, b0: world.bugs[i] ?? 0, near: 0, stay: 0 })
  // 하던 모험을 이을 때는 그때까지의 시간과 위기도 잇는다
  if (run) { const n = Math.max(0, Math.floor(run.n) || 0), t = Math.max(0, run.t || 0); Object.assign(world.adv, { t, ct: t, cn: n, c0: world.caught - n }) }
  Object.assign(P, { x, z, y: sup.y, on: sup.on, safeX: x, safeZ: z, facing: a.yaw + Math.PI })
  cam.yaw = cam.moveYaw = a.yaw
  k.on = false
  skyOver.dawn = a.pg?.sky[0] ?? 0; skyOver.dusk = a.pg?.sky[1] ?? 0
  if (a.pg) {
    const s = a.pg
    // 놀이터: 모래밭 쪽에는 손으로 잡는 아이, 잔디밭 쪽에는 채집망을 든 아이, 그리고 사마귀를 보면 친구들을 부르는 아이
    Object.assign(k, { on: true, role: 'hand', lo: 478, hi: 543, r0: 484, r1: 540, x: BUILD_SPOTS[0][0], z: BUILD_SPOTS[0][1], wx: BUILD_SPOTS[0][0], wz: BUILD_SPOTS[0][1], rest: 5, facing: -Math.PI / 2 })
    k.on = s.hand
    Object.assign(world.kid2, { on: true, role: 'net', lo: 566, hi: 638, r0: 570, r1: 634, x: NET_BEAT[4][0], z: NET_BEAT[4][1], wx: NET_BEAT[5][0], wz: NET_BEAT[5][1], beat: 5, rest: 5 })
    world.kid2.on = s.net
    // 3 스테이지는 미끄럼틀 끝에서 출발한다: 채집망 아이는 그네 건너편에서 돌기 시작한다
    if (s.no === 3) Object.assign(world.kid2, { x: NET_BEAT[2][0], z: NET_BEAT[2][1], wx: NET_BEAT[3][0], wz: NET_BEAT[3][1], beat: 3, rest: 8 })
    FLOWER_SPOTS.splice(0, FLOWER_SPOTS.length, ...(s.spots ?? FLOWER_SPOTS0))
    Object.assign(world.spot, { on: true, x: FLOWER_SPOTS[1][0], z: FLOWER_SPOTS[1][1], wx: FLOWER_SPOTS[1][0], wz: FLOWER_SPOTS[1][1], beat: 1, mode: 'look', t: 0, cd: 6 })
    world.spot.on = s.spot
    // 이어하기: 쉼터에서 다시 시작하면 잠깐은 아무도 건드리지 못한다
    if (from) world.dizzy = 3
    const lay = LAYOUTS[s.lay ?? 'A']
    Object.assign(JAR, { x: lay.jar[0], z: lay.jar[1] }); world.kid2.lo = lay.netLo; world.kid2.r0 = lay.netLo + 4
  }
  world.runners.forEach((r, j) => { const s = a.pg; r.off = !!s && !(j === 0 ? s.tag : j === 1 ? s.slider : s.ball); Object.assign(r, { a: j * 2.4, y: r.off ? -500 : 0, bang: 0, pose: 'run', ph: 0, t: 0, wp: 0, slip: 0 }); [r.x, r.z] = j === 0 ? runnerAt(r.a) : j === 1 ? SLIDER_PATH[0] : BALL_HOME[j - 2] })
  world.bird.t = 4; pt.kx = pt.kz = 0
  resetField()
  if (a.id === 'night' && !a.field) runStart('guide2')
  save(); sync()
  useGame.setState({ status: 'playing', clear: null })
  toast(a.name, a.goal, true)
}
/** 모험을 그만두고 자유 탐험으로 돌아간다. 이야기를 마치기 전(trial)이면 이야기 저장은 건드리지 않는다 */
export function leaveAdventure() {
  world.adv.on = -1
  skyOver.dawn = skyOver.dusk = 0
  applyLayout('A')
  save(); loadWorld(false, world.trial ? { mission: STORY.length } : undefined)
}
/** 무당벌레 배지: 가까이 가면 저절로 얻는다. 얻자마자 저장하고, 잡히거나 그만두어도 잃지 않는다 */
function updateBadges() {
  if (P.caughtT > 0 || P.jar || world.toss.t > 0) return
  const on = world.adv.on, had = world.bugs[on] ?? 0
  BADGES[on]?.forEach((b, i) => {
    if (had & (1 << i)) return
    const [x, y, z] = b.at(world.t)
    const d = Math.hypot(P.x - x, P.y + 0.6 - y, P.z - z)
    // 곁을 지나면 작은 종소리로 알린다 (어디 있는지는 말하지 않는다)
    if (d < 12 && !(world.adv.near & (1 << i))) { world.adv.near |= 1 << i; sfx.near() }
    if (d > 2.3) return
    world.bugs[on] = (world.bugs[on] ?? 0) | (1 << i)
    const n = badgeCount(world.bugs[on])
    save(); sfx.find(); P.cheer = Math.max(P.cheer, 1)
    useGame.setState({ badge: { id: world.t, i } })
    toast(n === 3 ? '무당벌레 배지를 모두 찾았다!' : `무당벌레 배지 ${n}/3`, b.name)
  })
}
function updateAdventure(dt: number) {
  const A = world.adv
  if (A.on < 0 || A.fin) return
  const a = ADVENTURES[A.on]
  A.t += dt
  world.count = Math.round(dist(P.x, P.z, a.beacon[0], a.beacon[1]))
  // 쉼터(풀숲, 벤치 밑)에 닿으면 거기까지 온 것을 저장한다: 껐다 켜면 그 자리에서 잇는다
  if (P.grounded && dist(P.x, P.z, a.beacon[0], a.beacon[1]) < dist(A.cx, A.cz, a.beacon[0], a.beacon[1]) - 18 && a.id !== 'city' && A.doneT <= 0 && (inCover() || underBench()) && safeSpot()) { A.cx = P.x; A.cz = P.z; A.ct = A.t; A.cn = slips(); save(); sfx.safe(); toast('쉼터에 닿았다', '여기까지 온 길이 저장되었다') }
  updateBadges()
  if (A.doneT > 0) {
    if ((A.doneT -= dt) > 0) return
    // 별 = 찾은 배지의 수. 하나도 못 찾아도 도착하면 다음이 열린다. 전에 딴 별보다 줄지는 않는다
    const n = A.n, stars = badgeCount(world.bugs[A.on])
    world.stars[A.on] = Math.max(world.stars[A.on], stars); world.best[A.on] = world.best[A.on] ? Math.min(world.best[A.on], Math.round(A.t)) : Math.round(A.t)
    const opened = !world.done[A.on]; world.done[A.on] = true
    A.fin = true
    save()
    useGame.setState({ status: 'clear', alert: '', clear: { stars, slips: n, t: Math.round(A.t), found: badgeCount(world.bugs[A.on] & ~A.b0), opened } })
    return
  }
  if (!P.grounded || P.caughtT > 0 || P.jar) return
  const g = a.pg?.goal, fa = g === 'castle' ? [CASTLE.x, CASTLE.h + 3.6, CASTLE.z] : [(SLIDE.x0 + SLIDE.x1) / 2, 23.5, 0]
  const fg = land.f?.goal
  const there = fg ? dist(P.x, P.z, a.beacon[0], a.beacon[1]) < fg.r && Math.abs(P.y - (fg.y ?? height(P.x, P.z))) < 1.6 && (!fg.dry || sheltered())
    : a.id === 'play' ? (g === 'west' ? P.x < 477 : g === 'bench' ? underBench() && dist(P.x, P.z, a.beacon[0], 0) < 2.6 : g === 'castle' || g === 'slide' ? dist(P.x, P.z, fa[0], fa[2]) < (g === 'castle' ? 6.5 : 4.5) && P.y - height(P.x, P.z) > fa[1] - 4.2 : P.x > PG.wood)
    : a.id === 'sun' ? P.on === plantOf('crown')
    : a.id === 'storm' ? dist(P.x, P.z, a.beacon[0], a.beacon[1]) < 2.3 && sheltered()
    : a.id === 'stream' ? P.on === -1 && P.x > 244
    : a.id === 'city' ? P.z > 23.5 && P.x > CITY.x0
    : P.on === plantOf('tree')
  // 벤치 밑은 지나가기만 해도 끝나 버리지 않게, 잠깐 머물러야 숨은 것으로 친다
  A.stay = there ? A.stay + dt : 0
  if (there && (g !== 'bench' || A.stay > 1)) { for (const k of [world.kid, world.kid2]) if (k.role && k.mode !== 'wander') { k.mode = 'wander'; k.warn = 0; k.down = 0; k.rest = 30 }
    A.n = slips(); A.doneT = 1.3; P.cheer = 1.6; sfx.done(); toast('도착!', '') }
}
/** 사람 몸에 붙어 있거나 머리 위에 서 있는가 */
const riding = () => (P.mode === 'climb' && isPerson(P.plant)) || (P.grounded && isPerson(P.on))
/**
 * 사람의 몸: 뚫고 지나갈 수 없고, 줄기처럼 붙잡고 오를 수 있다 (PLANTS 의 FIRST_PERSON 부터가 사람이다).
 * 걸음마다 사람들의 자리·키·굵기를 옮겨 적는다. 붙어 있으면 그 사람과 함께 움직인다.
 * 아이들은 몸에 붙은 것을 조금 있다가 알아채고 털어 낸다 (잡으러 다니는 아이는 더 빨리). 어른은 모른다.
 */
function updatePeople(dt: number) {
  const playing = advId() === 'play', G = world.people
  let n = 0
  // who: 'hunt' 잡는 아이, 'kid' 노는 아이, 'sit' 앉은 사람, 'adult' 어른. top = 땅에서 머리끝까지
  const put = (on: boolean, who: string, x: number, z: number, top: number, r: number, face: number) => {
    const base = height(x, z)
    const i = n++, pl = PLANTS[FIRST_PERSON + i], g = G[i]
    if (!on) { if (g.on && P.mode === 'climb' && P.plant === FIRST_PERSON + i) { P.mode = 'ground'; P.noClimb = 0.4 } g.on = false; pl.h = -999; pl.x = -999; g.dx = g.dz = 0; return }
    g.dx = g.on ? x - pl.x : 0; g.dz = g.on ? z - pl.z : 0
    // 순간 이동(채집통 곁으로 옮겨 앉기 따위)에는 끌려가지 않는다
    if (Math.hypot(g.dx, g.dz) > 3) { g.dx = g.dz = 0; if (P.mode === 'climb' && P.plant === FIRST_PERSON + i) { P.mode = 'ground'; P.noClimb = 0.4 } }
    // 몸을 돌리면 붙은 쪽도 같이 돈다
    if (g.on && P.mode === 'climb' && P.plant === FIRST_PERSON + i) P.ang -= Math.atan2(Math.sin(face - g.face), Math.cos(face - g.face))
    g.on = true; g.who = who; g.face = face
    pl.x = x; pl.z = z; pl.h = base + top; pl.sr = r; pl.tr = r + 0.2
    // 붙어 있지 않은데 몸 안에 들어와 있으면 밖으로 밀어낸다 (사람이 걸어와 부딪힌 경우)
    const mine = (P.mode === 'climb' && P.plant === FIRST_PERSON + i) || (P.grounded && P.on === FIRST_PERSON + i)
    if (!mine && !P.jar && P.caughtT <= 0 && world.toss.t <= 0 && P.mode !== 'hang' && P.y < pl.h - 0.3) {
      const d = dist(P.x, P.z, x, z)
      if (d < r) { const ux = (P.x - x) / (d || 1), uz = (P.z - z) / (d || 1); P.x = x + (d ? ux : 1) * r; P.z = z + uz * r; if (P.mode === 'climb') { P.mode = 'ground'; P.noClimb = 0.3 } }
    }
  }
  const held = P.jar || P.caughtT > 0
  for (const k of [world.kid, world.kid2]) {
    const low = k.mode === 'hand' || k.mode === 'hold' || k.mode === 'watch' || (k.busy && k.role === 'hand')
    put(k.on && !held && P.x < k.x + 80 && P.x > k.x - 80, 'hunt', k.x, k.z, low ? 12.5 : 22.4, low ? 3 : 1.9, k.facing)
  }
  const S = world.spot
  put(playing && S.on, 'kid', S.x, S.z, S.mode === 'look' ? 12.5 : 22.4, S.mode === 'look' ? 3 : 1.9, S.facing)
  for (const r of world.runners) put(playing && r.y === 0 && r.ph === 0, 'kid', r.x, r.z, 22.4, 1.9, r.facing)
  // 시소의 두 아이, 벤치의 어른
  // (카페의 작은 맵에서는 같은 세 자리를 의자에 앉은 어른들이 쓴다)
  const cafe = land.f?.sitters
  if (cafe) for (const [x, z] of cafe) put(true, 'adult', FX + x, z, 9.2 + 15 * ADULT_PG * 0.62, 2.6, 0)
  else {
  for (let i = 0; i < 2; i++) { const x = i ? SEESAW.x1 - 1.9 : SEESAW.x0 + 1.9; put(playing, 'sit', x, (SEESAW.z0 + SEESAW.z1) / 2, rampY(RAMPS[1], x) - PG_G0 + 14.5, 2, 0) }
  put(playing, 'adult', (PG_BENCH.x0 + PG_BENCH.x1) / 2, PG_BENCH.z0 + 2.2, 9.3 + 15 * ADULT_PG * 0.62, 2.6, 0)
  }
  for (const p of world.walkers) put(playing && p.wait <= 0, 'adult', p.z, p.x0 + p.dir * (p.v * p.t - p.v * p.T / 2), 22 * ADULT_PG * 0.93, 1.4 * ADULT_PG, 0)
  const city = (P.x > CITY.x0 - 60 && P.x < PG.gate) || !!land.f?.walk
  for (const p of world.peds) put(city && p.wait <= 0, 'adult', p.x0 + p.dir * (p.v * p.t - p.v * p.T / 2), p.z, 22 * ADULT_CITY * 0.93, 1.2 * ADULT_CITY, 0)
  // 붙어 있는 동안: 아이들은 조금 있다가 알아채고 털어 낸다
  const on = P.mode === 'climb' && isPerson(P.plant) ? P.plant : P.grounded && isPerson(P.on) ? P.on : -1
  if (on < 0) { pt.ride = 0; return }
  const g = G[on - FIRST_PERSON]
  if (!pt.rode) { pt.rode = 1; toast('사람에게 붙었다!', '몸을 타고 오를 수 있다. 아이들은 곧 알아채고 털어 내니 오래 있지는 말자') }
  pt.ride = (pt.ride ?? 0) + dt
  const lim = g.who === 'hunt' ? 6 : g.who === 'kid' ? 12 : g.who === 'sit' ? 14 : 1e9
  if (pt.ride > lim) {
    pt.ride = 0
    const pl = PLANTS[on], a = Math.atan2(P.z - pl.z, P.x - pl.x)
    flung('으앗, 간지러워!', '아이가 몸을 털었다. 사람에게는 잠깐만 붙어 있자', Math.cos(a) * 0.8, Math.sin(a) * 0.8)
    sfx.giggle(1)
    if (g.who === 'hunt') for (const k of [world.kid, world.kid2]) if (k.on && dist(k.x, k.z, pl.x, pl.z) < 0.5 && k.mode === 'wander') { k.rest = 0; k.hint = 6; k.busy = false }
  }
}
/** 쉼터로 저장해도 되는 자리인가: 누가 쫓아오는 중이 아니고, 공놀이 자리나 산책로 한가운데가 아니다 */
function safeSpot() {
  if (world.dizzy > 0 || [world.kid, world.kid2].some((k) => k.on && k.mode !== 'wander')) return false
  if (advId() !== 'play') return true
  return !(P.x > PG.path.x0 - 2 && P.x < PG.path.x1 + 2) && !inRect(BALL_FIELD, P.x, P.z)
}
/** 사람이 (x, z) 로 걸어간다. 놀이 기구는 뚫고 가지 않고 벽을 따라 돌아간다. 다 왔으면 true */
type Walker = { x: number; z: number; slip: number; slipR: number; slipF: number }
const BODY = 2.3
function humanGo(o: Walker, x: number, z: number, step: number) {
  const g = pgPush(x, z, BODY + 0.2); x = g.x; z = g.z
  const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz)
  if (d < 0.5) { o.slip = 0; return true }
  const q = pgPush(o.x + (dx / d) * Math.min(d, step), o.z + (dz / d) * Math.min(d, step), BODY)
  if (!q.hit) { o.x = q.x; o.z = q.z; o.slip = 0; return false }
  // 막혔다: 가까운 모퉁이 쪽으로 벽을 따라 돈다 (한번 정한 쪽은 그 벽을 벗어날 때까지 바꾸지 않는다)
  const r = PG_SOLID[q.r], face = q.tx ? 1 : 2
  if (!o.slip || o.slipR !== q.r || o.slipF !== face) {
    const a = q.tx ? r.x0 - BODY : r.z0 - BODY, b = q.tx ? r.x1 + BODY : r.z1 + BODY, at = q.tx ? q.x : q.z, to = q.tx ? x : z
    o.slip = Math.abs(at - a) + Math.abs(to - a) <= Math.abs(at - b) + Math.abs(to - b) ? -1 : 1; o.slipR = q.r; o.slipF = face
  }
  const n = pgPush(q.x + q.tx * o.slip * step, q.z + q.tz * o.slip * step, BODY)
  o.x = n.x; o.z = n.z
  return false
}
const BALL_HOME: [number, number][] = [[558, -17], [583, -16]]
/** 소리가 들리는 정도 (0~1): 멀수록 작다 */
const hear = (x: number, z: number, far = 45) => Math.max(0, 1 - dist(x, z, P.x, P.z) / far)
/** 놀이터의 움직이는 것들: 노는 아이들, 친구를 부르는 아이, 산책로의 발, 굴러오는 공, 그네, 시소 */
function updatePlayground(dt: number) {
  const playing = advId() === 'play'
  world.seats.forEach((st, i) => {
    const n = seatAt(i, world.t); st.dx = n.x - st.x
    const v = st.dx / dt
    // 끝까지 갔다가 돌아설 때 삐걱
    if (playing && v * st.vx < 0) sfx.creak(hear(st.x, st.z, 40))
    st.vx = v; st.x = n.x; st.y = n.y
    // 흔들리는 자리 위로 내려오면 붙잡아 준다 (아이가 탄 자리는 빼고): 움직이는 그네에도 내려앉을 수 있게
    if (P.grounded && P.on === -10 - i) pt.seatT = world.t
    // (방금 뛰어내렸으면 0.7초 동안은 다시 붙잡지 않는다)
    if ((i > 0 || !playing) && Math.abs(world.t - (pt.seatT ?? -9)) > 0.7 && !P.grounded && P.mode === 'ground' && P.vy <= 0.5 && !P.jar && P.caughtT <= 0 && world.toss.t <= 0 && dist(P.x, P.z, st.x, st.z) < 2.7 && P.y > st.y - 0.4 && P.y < st.y + 1.8) {
      const d = dist(P.x, P.z, st.x, st.z), k = d > 1.3 ? 1.3 / d : 1
      Object.assign(P, { x: st.x + (P.x - st.x) * k, z: st.z + (P.z - st.z) * k, y: st.y, vx: 0, vy: 0, vz: 0, grounded: true, on: -10 - i, ramp: -1, wings: false, fly: 0, airT: 0 })
      sfx.land()
    }
  })
  // 시소: 두 아이가 타고 있는 동안 오르내린다
  const tilt = playing ? seesawTilt(world.t) : 1, mid = (SEESAW.y0 + SEESAW.y1) / 2, amp = (SEESAW.y1 - SEESAW.y0) / 2
  if (playing && tilt * (pt.tilt ?? 1) < 0) sfx.creak(hear((SEESAW.x0 + SEESAW.x1) / 2, SEESAW.z0, 40))
  pt.tiltV = playing && dt > 0 ? (tilt - (pt.tilt ?? tilt)) / dt : 0
  pt.tilt = tilt
  RAMPS[1].y0 = mid - amp * tilt; RAMPS[1].y1 = mid + amp * tilt
  if (!playing) return
  const gy = height(P.x, P.z), low = P.y - gy < 2.2
  const ok = world.dizzy <= 0 && P.caughtT <= 0 && P.moltT <= 0 && !P.jar, safe = !ok || inCover() || underBench()
  const R = world.runners, B = world.kick
  // 걸어서 가는 아이: 놀이 기구를 돌아서 간다
  const run = (r: (typeof R)[number], x: number, z: number, sp: number) => {
    const px = r.x, pz = r.z, done = humanGo(r, x, z, sp * dt)
    r.vx = (r.x - px) / dt; r.vz = (r.z - pz) / dt
    if (Math.hypot(r.vx, r.vz) > 0.5) { const w = Math.atan2(r.vx, r.vz); r.facing += Math.atan2(Math.sin(w - r.facing), Math.cos(w - r.facing)) * Math.min(1, dt * 8); r.walk += dt * 2.6 * (sp / 8); r.pose = 'run' } else r.pose = 'idle'
    return done
  }
  // ① 꽃밭 둘레를 도는 아이 (술래잡기)
  if (!R[0].off) {
    const r = R[0], [x1, z1] = runnerAt(r.a + 0.01), [x0, z0] = runnerAt(r.a), sp = Math.hypot(x1 - x0, z1 - z0) / 0.01
    r.a += (8 * dt) / Math.max(4, sp)
    const [x, z] = runnerAt(r.a)
    r.vx = (x - r.x) / dt; r.vz = (z - r.z) / dt; r.x = x; r.z = z; r.facing = Math.atan2(r.vx, r.vz); r.walk += dt * 2.6; r.pose = 'run'
  }
  // ② 미끄럼틀 타는 아이: 사다리를 오르고, 마루에 앉았다가, 미끄러져 내려와서, 틀을 돌아 다시 사다리로
  if (!R[1].off) {
    const r = R[1], top = SLIDE.top - PG_G0, lx = SLIDE.x0 - 2.6, sit = SLIDE.x1 - 2.2, end = SLIDE.x2 + 1.5
    r.t += dt
    if (r.ph === 0) { if (run(r, SLIDER_PATH[r.wp][0], SLIDER_PATH[r.wp][1], 7.5) && ++r.wp >= SLIDER_PATH.length) { r.ph = 1; r.t = 0; r.wp = 0 } }
    else {
      r.vx = r.vz = 0; r.z = 0; r.facing += (Math.PI / 2 - r.facing) * Math.min(1, dt * 8)
      if (r.ph === 1) { const u = Math.min(1, r.t / 3.2); r.pose = 'climb'; r.x += (lx - r.x) * Math.min(1, dt * 6); r.y = u * (top - 4); r.walk += dt * 2.2; if (u >= 1) { r.ph = 2; r.t = 0 } }
      else if (r.ph === 2) { const u = Math.min(1, r.t / 0.9); r.pose = u > 0.5 ? 'sit' : 'climb'; r.x = lx + (sit - lx) * u; r.y = top - 4 + 4 * u; if (r.t > 1.9) { r.ph = 3; r.t = 0; sfx.whee(hear(r.x, r.z)) } }
      else if (r.ph === 3) {
        const u = Math.min(1, r.t / 2), e = u * u * (0.6 + 0.4 * u); r.pose = 'slide'
        r.x = sit + (end - sit) * e; r.vx = 12; r.y = Math.max(0.4, rampY(RAMPS[0], r.x) - PG_G0)
        if (u >= 1) { r.ph = 4; r.t = 0 }
      } else { const u = Math.min(1, r.t / 0.6); r.pose = 'idle'; r.x = end + (SLIDER_PATH[0][0] - end) * u; r.y = 0.4 * (1 - u); if (u >= 1) { r.ph = 0; r.y = 0 } }
      // 미끄럼대 위에 있다가 내려오는 아이와 마주치면 옆으로 밀려난다 (위기로 치지 않는다)
      const onSlide = P.y - PG_G0 > 1 && Math.abs(P.z) < 3 && Math.abs(P.y - PG_G0 - r.y) < 4.5
      if (ok && onSlide && r.ph >= 2 && r.ph <= 3 && Math.abs(P.x - r.x) < 2.6) flung('슈웅! 미끄럼 타는 아이에게 밀려났다', '아이가 사다리를 오르면 미끄럼대에서 비켜 주자', 0.3, P.z < 0 ? -1 : 1)
      else if (ok && onSlide && (r.ph === 2 || r.ph === 3) && P.x > r.x && P.x < SLIDE.x2) cityAlert = 'step'
    }
  }
  // ③ 공놀이: 받을 차례인 아이가 공으로 달려가 상대에게 찬다. 찬 아이는 제자리로 돌아간다
  B.t -= dt
  for (let i = 0; i < 2 && !R[2].off; i++) {
    const r = R[2 + i], mine = B.by !== i
    const bx = Math.max(BALL_FIELD.x0, Math.min(BALL_FIELD.x1, B.x + B.vx * 0.5)), bz = Math.max(BALL_FIELD.z0, Math.min(BALL_FIELD.z1, B.z + B.vz * 0.5))
    const there = mine ? run(r, bx, bz, 8.5) : run(r, BALL_HOME[i][0], BALL_HOME[i][1], 6)
    if (!mine && there) { const w = Math.atan2(B.x - r.x, B.z - r.z); r.facing += Math.atan2(Math.sin(w - r.facing), Math.cos(w - r.facing)) * Math.min(1, dt * 5) }
    if (mine && B.t <= 0 && dist(r.x, r.z, B.x, B.z) < 3.6) {
      // 가끔(열에 셋)은 사마귀 쪽으로 굴러온다
      const o = BALL_HOME[1 - i], near = low && dist(B.x, B.z, P.x, P.z) < 28 && P.x > BALL_FIELD.x0 - 6 && P.x < BALL_FIELD.x1 + 6 && P.z < BALL_FIELD.z1 + 6
      const a = near && Math.random() < 0.3 ? Math.atan2(P.z - B.z, P.x - B.x) + (Math.random() - 0.5) * 0.3 : Math.atan2(o[1] - B.z, o[0] - B.x) + (Math.random() - 0.5) * 0.7
      B.vx = Math.cos(a) * 24; B.vz = Math.sin(a) * 24; B.t = 1.2; B.by = i
      sfx.kick(hear(B.x, B.z)); if (Math.random() < 0.4) sfx.giggle(hear(r.x, r.z))
    }
  }
  // 뛰는 아이의 발: 채이면 밀려난다 (위기로 치지 않는다). 풀숲과 판 밑은 안전하다
  R.forEach((r, i) => {
    if (r.off || r.pose !== 'run') return
    const d = dist(r.x, r.z, P.x, P.z), before = Math.floor(r.walk - dt * 2.6)
    if (Math.floor(r.walk) !== before && d < 30) { sfx.stomp(1 - d / 30); world.quake = Math.max(world.quake, 0.1 * (1 - d / 30)) }
    if (!low || safe) return
    if (d < 2.2) flung('아이의 발을 조심해!', i > 1 ? '공놀이하는 자리는 돌아서 가자. 풀숲과 벤치 밑은 안전하다' : '뛰어다니는 아이들의 길은 피해서 가자. 풀숲과 벤치 밑은 안전하다', (P.x - r.x) / (d || 1), (P.z - r.z) / (d || 1))
    else if (d < 11 && r.vx * (P.x - r.x) + r.vz * (P.z - r.z) > 0.75 * d * 8) cityAlert = 'step'
  })
  const bv = Math.hypot(B.vx, B.vz)
  if (bv > 0.3) {
    B.x += B.vx * dt; B.z += B.vz * dt; B.roll += bv * dt / KICK_R; B.ax = B.vx / bv; B.az = B.vz / bv
    const k = Math.exp(-0.55 * dt); B.vx *= k; B.vz *= k
    if (B.z < BALL_FIELD.z0 - 1 || B.z > BALL_FIELD.z1 + 1) { B.vz *= -1; B.z = Math.max(BALL_FIELD.z0 - 1, Math.min(BALL_FIELD.z1 + 1, B.z)) }
    if (B.x < BALL_FIELD.x0 - 3 || B.x > BALL_FIELD.x1 + 3) { B.vx *= -1; B.x = Math.max(BALL_FIELD.x0 - 3, Math.min(BALL_FIELD.x1 + 3, B.x)) }
    const d = dist(B.x, B.z, P.x, P.z)
    if (bv > 5 && d < 24 && low && ok && (B.vx * (P.x - B.x) + B.vz * (P.z - B.z)) > 0.9 * d * bv) cityAlert = 'ball'
    if (bv > 4 && d < KICK_R + 0.5 && P.y - gy < 3 && !safe) flung('통! 굴러온 공에 맞았다', '공이 굴러오면 옆으로 비키거나 뛰어넘자', B.ax, B.az)
  } else B.vx = B.vz = 0
  // 그네: 공중에서 자리에 부딪히면 밀려난다
  if (!P.grounded && P.mode === 'ground' && ok) for (const st of world.seats) {
    if (Math.abs(P.x - st.x) < 2.3 && Math.abs(P.z - st.z) < 2.3 && P.y < st.y - 0.2 && P.y > st.y - 2.2 && Math.abs(st.vx) > 4) { P.vx = st.vx * 1.1; P.vy = Math.min(P.vy, -1); P.wings = false; P.fly = 0; sfx.slam(); toast('퉁! 그네에 부딪혔다', '그네는 위에 올라타거나 멀리 돌아가자') }
  }
  // 그네 타는 아이: 부딪히면 밀려난다 (위기로 치지 않는다)
  { const st = world.seats[0]; if (ok && Math.abs(P.x - st.x) < 2.4 && Math.abs(P.z - st.z) < 2.2 && P.y > st.y - 6 && P.y < st.y + 14) flung('퉁! 그네 타는 아이와 부딪혔다', '아이가 탄 그네는 멀리 돌아가자. 빈 그네에는 올라탈 수 있다', Math.sign(st.vx || 1), P.z < st.z ? -0.6 : 0.6) }
  // 꽃을 들여다보는 아이: 직접 잡지는 않는다. 사마귀를 보면 소리쳐서 가까운 아이가 그 자리를 살피러 온다
  const S = world.spot
  S.moving = false; S.cd -= dt
  const sd = dist(S.x, S.z, P.x, P.z), sees = S.on && ok && !P.hidden && !underBench() && sd < (S.mode === 'look' ? 13 : 22) && (P.speed > 0.4 || sd < 7 || inFront(S))
  if (S.mode !== 'call') {
    if (S.mode === 'walk') {
      const px = S.x, pz = S.z
      if (humanGo(S, S.wx, S.wz, 3.2 * dt)) { S.mode = 'look'; S.t = 0 }
      else { S.moving = true; S.walk += dt * 0.7; const w = Math.atan2(S.x - px, S.z - pz); S.facing += Math.atan2(Math.sin(w - S.facing), Math.cos(w - S.facing)) * Math.min(1, dt * 4) }
    } else if ((S.t += dt) > 7) { S.beat = (S.beat + 1 + Math.floor(Math.random() * 2)) % FLOWER_SPOTS.length; [S.wx, S.wz] = FLOWER_SPOTS[S.beat]; S.mode = 'walk' }
    if (sees && S.cd <= 0) {
      S.mode = 'call'; S.t = 0; callOut(S.x, S.z)
    }
  } else {
    const w = Math.atan2(P.x - S.x, P.z - S.z); S.facing += Math.atan2(Math.sin(w - S.facing), Math.cos(w - S.facing)) * Math.min(1, dt * 5)
    if (S.t < 2.5) cityAlert = 'call'
    if ((S.t += dt) > 2.5) { S.mode = 'walk'; S.cd = 10 + 2 * Math.min(5, slips()) }
  }
  // 놀던 아이들도 눈앞에 사마귀가 보이면 멈칫하고 소리친다 (잡지는 않는다)
  shout -= dt
  for (const r of R) {
    r.bang = Math.max(0, r.bang - dt)
    if (r.bang > 0) cityAlert = 'call'
    if (ok && shout <= 0 && stage()?.no !== 1 && r.y === 0 && !P.hidden && !underBench() && !riding() && P.y - height(P.x, P.z) < 14 && dist(r.x, r.z, P.x, P.z) < 12 * (stage()?.sight ?? 1) && inFront(r)) { r.bang = 2.2; shout = 9 + 2 * Math.min(5, slips()); callOut(r.x, r.z) }
  }
  // 벤치에 앉은 어른의 발: 비켜서 지나간다
  if (low) for (const [fx, fz] of BENCH_FEET) { const d = dist(P.x, P.z, fx, fz); if (d < 1.5) { P.x = fx + ((P.x - fx) / (d || 1)) * 1.5; P.z = fz + ((P.z - fz) / (d || 1)) * 1.5 } }
  // 멀리서 들리는 아이들 소리
  if ((pt.gig = (pt.gig ?? 4) - dt) <= 0) { pt.gig = 3.5 + Math.random() * 5; const r = R[Math.floor(Math.random() * R.length)]; sfx.giggle(0.25 + 0.75 * hear(r.x, r.z, 70)) }
  // 산책로: 어른들이 가로질러 걷는다. 발 디딜 자리에 그림자가 먼저 진다 (밟히면 위기)
  for (const p of world.walkers) {
    if (world.walkers.indexOf(p) >= (stage()?.walkers ?? 3)) { p.wait = 9; continue }
    if (p.wait > 0) {
      if ((p.wait -= dt) <= 0) { p.dir = Math.random() < 0.5 ? 1 : -1; p.x0 = p.dir > 0 ? -58 : 58; p.z = PG.path.x0 + 3 + Math.random() * (PG.path.x1 - PG.path.x0 - 6); p.t = 0; p.T = 1 + Math.random() * 0.3; p.n = [footAt(p, 0).n, footAt(p, 1).n] }
      continue
    }
    p.t += dt
    const along = p.x0 + p.dir * p.v * p.t
    if (along < -62 || along > 62) { p.wait = 1 + Math.random() * 3.5; continue }
    const SL = SHOE.len * p.s, SW = SHOE.wid * p.s
    for (let f = 0; f < 2; f++) {
      const ft = footAt(p, f), dx = P.x - ft.z, dz = P.z - ft.x
      if (ft.n !== p.n[f]) {
        p.n[f] = ft.n
        const d = Math.hypot(dx, dz)
        if (d < 36) { world.quake = Math.max(world.quake, 0.16 * (1 - d / 36)); sfx.slam() }
        if (ok && low && !riding() && Math.abs(dz) < SL / 2 + 0.4 && Math.abs(dx) < SW / 2 + 0.4) flung('쿵! 발에 밟힐 뻔했다', '산책로에서는 그림자가 지는 자리를 피하자. 발이 지나간 뒤에 건너면 된다', P.x < (PG.path.x0 + PG.path.x1) / 2 ? -1 : 1, p.dir * 0.4, 'walker')
      }
      if (ft.k > 0 && !riding() && Math.abs(P.z - ft.next) < SL / 2 + 3 && Math.abs(dx) < SW / 2 + 3) cityAlert = 'step'
    }
  }
}
export const KICK_R = 2.4

/** 정글 미션을 이어할 때 서는 자리 */
const TRAILHEAD = [[66, 0], [92, -6], [104, 8], [112, 3]]
const MOLT = ['', '', '허물을 벗고 몸이 자랐다. 더 빨리 걷고 더 멀리 뛴다', '등에 날개 싹이 돋았다. 뛰어내릴 때 점프를 한 번 더 누르면 날개를 펴고 천천히 내려온다', '거의 다 자랐다. 앞발이 더 멀리 닿는다', '날개가 돋았다! 이제 날 수 있다']
/** 탈피: 잠깐 멈춰 허물을 벗고, 그 자리에 허물이 남는다 */
function molt(quiet = false) {
  // 벗는 그 자세 그대로 남는다: 0 서서, 1 줄기를 붙잡고, 2 거꾸로 매달려
  world.husks.push({ x: P.x, y: P.y, z: P.z, facing: P.facing, scale: mantis().scale, t: world.t, pose: P.mode === 'hang' ? 2 : P.mode === 'climb' ? 1 : 0 })
  if (world.husks.length > 5) world.husks.shift()
  world.level++
  P.moltT = 2.6; P.vx = P.vz = 0
  sfx.molt()
  if (!quiet) toast(`탈피! Lv.${world.level}`, MOLT[world.level], true)
}
let gainPop = 0, gainId = 0
function gainXp(n: number) {
  if (world.level >= cap()) return
  // 다 차도 저절로 허물을 벗지 않는다: 어딘가에 오르거나 매달려서 직접 벗어야 레벨이 오른다
  const full = need(world.level), was = world.xp >= full
  world.xp = Math.min(full, world.xp + n)
  if (!was && world.xp >= full) toast('허물을 벗을 때가 됐다', '줄기나 기둥에 오르거나 잎 뒤에 매달려서 허물을 벗자', true)
}

function runStart(key: string) {
  const k = world.kid
  if (key === 'guide' || key === 'guide2') { const path = key === 'guide' ? 0 : 1; Object.assign(world.guide, { on: true, path, i: 0, ...GUIDES[path][0] }); return }
  if (key === 'rings') { world.rings.fill(false); return }
  if (key === 'spring') { world.springT = 0; world.egg = true; return }
  if (key === 'bees') { world.beesOn = true; world.pollen = []; return }
  k.on = true
  if (key === 'jar') {
    // 이야기: 채집망에 걸려 통에 담겼다. 아이가 곁에서 들여다본다
    intoJar(k)
    return
  }
  if (key === 'steps') {
    // 공원 쪽에서 곧장 걸어온다
    Object.assign(k, { x: Math.min(PARK_X1 - 6, P.x + 34), z: P.z + 6, mode: 'approach', t: 0, tries: 0, lost: 0, rest: 0 })
    toast('쿵… 쿵…', '땅이 흔들린다. 아이가 이쪽으로 온다!', true)
  } else if (key === 'chase') { k.rest = Math.min(k.rest, 3); k.tries = 0 }
}

function complete() {
  sfx.done()
  P.cheer = 1.4
  gainXp(2)
  const before = STORY[world.mission]
  // 마지막 탈피: 성충이 된다
  if (before.id === 'grow' && world.level < ADULT) { world.level = ADULT - 1; molt(true) }
  world.mission++
  world.count = 0
  world.tops = []
  const m = STORY[world.mission]
  if (!m) {
    save(); sync()
    useGame.setState({ status: 'cut', alert: '' })
    return
  }
  toast(m.title, m.text, m.chapter !== before.chapter)
  if (m.start) runStart(m.start)
  save(); sync()
}

function emit(ev: string) {
  const g = STORY[world.mission]?.goal
  if (g?.type === 'EVENT' && g.event === ev) complete()
}
function tally(key: string, value?: number) {
  const g = STORY[world.mission]?.goal
  if (g?.type !== 'COUNT' || g.key !== key) return
  world.count = value ?? world.count + 1
  if (world.count >= g.count) complete()
}
function see(name: string) { if (!world.seen.includes(name)) world.seen.push(name) }

// ── 자유 놀이 ──────────────────────────────────────────────
/** 놀이마다 이어서 한 시간 */
const pt: Record<string, number> = {}
/** 이번 비행에서 위를 지난 꽃들 */
const course: number[] = []
function play(key: string) {
  if (world.plays.includes(key)) return
  const p = PLAYS.find((p) => p[0] === key)
  if (!p) return
  world.plays.push(key)
  P.cheer = Math.max(P.cheer, 1); sfx.safe()
  toast(`${p[1]} 놀이 발견: ${p[2]}`, `관찰 노트에 적었다 (${world.plays.length}/${PLAYS.length})`)
  save()
}
function updatePlays(dt: number) {
  const gy = height(P.x, P.z)
  const hold = (key: string, on: boolean, need: number) => { pt[key] = on ? (pt[key] ?? 0) + dt : 0; if (pt[key] >= need) play(key) }
  const still = P.grounded && P.mode === 'ground' && P.speed < 0.05 && !P.camo && P.eatT <= 0
  hold('hang', P.mode === 'hang', 3)
  hold('boat', P.grounded && P.on <= -2, 6)
  hold('glide', P.fly === 1, 5)
  hold('groom', still && P.on === -1 && !PUDDLES.some((w) => dist(P.x, P.z, w.x, w.z) < w.r), 8)
  hold('mirror', still && P.on === -1 && PUDDLES.some((w) => dist(P.x, P.z, w.x, w.z) < w.r), 3)
  hold('glow', P.grounded && night(P.x) > 0.5 && LAMPS.some(([x, z]) => dist(P.x, P.z, x, z) < 2.4), 3)
  if (antDist(P.x, P.z) < 3) see('ant')
  hold('ants', P.grounded && P.on === -1 && P.speed > 0.5 && antDist(P.x, P.z) < 1.4, 4)
  hold('sand', P.grounded && inSand() && P.speed > 3.4, 3)
  hold('bench', P.grounded && P.y > BENCH_TOP - 0.1 && overBench(P.x, P.z) && P.on === -1, 0.5)
  hold('crown', P.grounded && P.on === plantOf('crown'), 2)
  hold('family', world.mission >= STORY.length && dist(P.x, P.z, PLANTS[plantOf('nest')].x, PLANTS[plantOf('nest')].z) < 5, 3)
  hold('seed', P.seedT > 0 && !P.grounded, 2.5)
  if (P.fly && P.y - gy > 21) play('high')
  if (!P.fly) course.length = 0
  else for (const i of FLOWERS) { const pl = PLANTS[i]; if (!course.includes(i) && P.y > pl.h && P.y < pl.h + 6 && dist(P.x, P.z, pl.x, pl.z) < 1.8) { course.push(i); if (course.length >= 5) play('course') } }
  if (world.husks.some((h) => world.t - h.t > 10 && Math.hypot(P.x - h.x, P.y - h.y, P.z - h.z) < 1.3)) play('husk')

  // 이슬 구슬: 몸으로 밀면 굴러간다. 낮은 쪽으로 조금씩 흘러내린다
  const b = world.ball, d = dist(P.x, P.z, b.x, b.z)
  if (d < BALL.r + 0.45 && d > 0.01 && P.y - gy < 1 && P.speed > 0.3) {
    const ux = (b.x - P.x) / d, uz = (b.z - P.z) / d, v = Math.max(1.2, P.speed * 1.2)
    if (Math.hypot(b.vx, b.vz) < 0.3) sfx.sip()
    b.vx = ux * v; b.vz = uz * v
  }
  b.vx -= (height(b.x + 0.3, b.z) - height(b.x - 0.3, b.z)) * 4 * dt; b.vz -= (height(b.x, b.z + 0.3) - height(b.x, b.z - 0.3)) * 4 * dt
  const sp = Math.hypot(b.vx, b.vz), fr = Math.exp(-1.5 * dt)
  if (sp > 0.02) { b.ax = b.vx / sp; b.az = b.vz / sp; b.roll += (sp * dt) / BALL.r; if (sp > 0.5) b.d += sp * dt }
  b.x += b.vx * dt; b.z += b.vz * dt; b.vx *= fr; b.vz *= fr
  // 정원 밖으로는 나가지 않는다
  if (b.x < BOUNDS.x0 + 2 || b.x > FENCE_X - 2) { b.x = Math.max(BOUNDS.x0 + 2, Math.min(FENCE_X - 2, b.x)); b.vx *= -0.5 }
  if (Math.abs(b.z) > BOUNDS.z1 - 2) { b.z = Math.sign(b.z) * (BOUNDS.z1 - 2); b.vz *= -0.5 }
  if (b.d >= 6) play('ball')

  // 귀뚜라미: 밤의 숲에서 운다. 소리가 커지는 쪽으로 가서 찾으면 다음 자리로 뛴다
  const c = world.cricket, [cx, cz] = CRICKET[c.spot], dc = dist(P.x, P.z, cx, cz)
  c.hop = Math.max(0, c.hop - dt * 1.4); c.sing = Math.max(0, c.sing - dt * 4)
  if (c.gone > 0 && (c.gone -= dt) <= 0) c.spot = (c.spot + 1) % CRICKET.length
  if (c.gone <= 0 && night(P.x) > 0.2 && (c.t -= dt) <= 0) { c.t = 1.5; c.sing = 1; sfx.chirp(Math.max(0, 1 - dc / 34) ** 2) }
  // 그냥 다가가면 1.6 앞에서 뛰어 달아난다. 은밀 자세로 기어가면 0.7 까지 눈치채지 못한다 (Lv.3 부터 앞발로 잡을 수 있다)
  if (c.gone <= 0 && dc < (P.camo ? 0.7 : 1.6) && c.hop <= 0 && P.strikeT <= 0) {
    c.spot = (c.spot + 1) % CRICKET.length; c.hop = 1; sfx.jump()
    if (!world.seen.includes('cricket')) { see('cricket'); P.cheer = Math.max(P.cheer, 1); toast('귀뚜라미를 찾았다!', '폴짝 뛰어 달아났다. 울음소리가 다시 들린다'); save() }
  }

  // 도마뱀: 움직이는 것만 본다. 노려볼 때(0.9초) 위장해 굳으면 놓친다. 0.7초부터는 겨눈 자리가 굳는다
  const L = world.liz, dl = dist(L.x, L.z, P.x, P.z), low = P.y - gy < 2.4, ok = P.caughtT <= 0 && P.moltT <= 0
  const turn = (x: number, z: number, r: number) => { const w = Math.atan2(x - L.x, z - L.z); L.facing += Math.atan2(Math.sin(w - L.facing), Math.cos(w - L.facing)) * Math.min(1, dt * r) }
  if (L.mode === 'idle') {
    if (ok && low && !(P.camo && P.speed < 0.3) && dist(P.x, P.z, LIZARD.x, LIZARD.z) < LIZARD.r && (P.speed > 0.3 || dl < 2)) { L.mode = 'aim'; L.t = 0; sfx.spot() }
  } else if (L.mode === 'aim') {
    L.t += dt; turn(P.x, P.z, 8)
    if (L.t < 0.7) { L.tx = P.x + P.vx * 0.3; L.tz = P.z + P.vz * 0.3 }
    const froze = P.camo && P.speed < 0.3
    if (froze || !low) { L.mode = 'rest'; L.t = 1.5; see('lizard'); toast(froze ? '도마뱀이 못 봤다' : '도마뱀을 따돌렸다!', P.camo ? '굳은 듯 가만히 있으면 풀잎인 줄 안다' : undefined); sfx.dodge() }
    else if (L.t >= 0.9) {
      // 겨눈 쪽으로 곧게 길게 달려든다: 곧장 달아나면 따라잡히고, 옆으로 비키면 지나쳐 간다
      const dx = L.tx - L.x, dz = L.tz - L.z, dd = Math.hypot(dx, dz) || 1
      L.tx = L.x + (dx / dd) * 16; L.tz = L.z + (dz / dd) * 16
      L.mode = 'dash'; L.t = 0; sfx.whoosh()
    }
  } else if (L.mode === 'dash') {
    L.t += dt
    const dx = L.tx - L.x, dz = L.tz - L.z, dd = Math.hypot(dx, dz), v = Math.min(dd, 16 * dt)
    if (dd > 0.01) { L.x += (dx / dd) * v; L.z += (dz / dd) * v; L.facing = Math.atan2(dx, dz) }
    if (dist(L.x, L.z, P.x, P.z) < 0.95 && low && ok) {
      P.caughtT = 1.8; P.vx = P.vy = P.vz = 0; P.mode = 'ground'; P.wings = false; P.fly = 0
      Object.assign(world.kid, { tx: L.x + Math.sin(L.facing) * 1.1, ty: height(L.x, L.z) + 0.5, tz: L.z + Math.cos(L.facing) * 1.1 })
      crisis('lizard'); see('lizard'); sfx.caught(); L.mode = 'rest'; L.t = 0
      toast('덥석! 도마뱀이다', '겨우 빠져나왔다. 노려볼 때 은밀 자세로 굳거나, 옆으로 비키자')
    } else if (dd < 0.1 || L.t > 0.95) { L.mode = 'rest'; L.t = 0; see('lizard'); if (dl < 10) { sfx.dodge(); toast('도마뱀을 따돌렸다!') } }
  } else {
    // 볕 좋은 제자리로 돌아가 쉰다
    L.t += dt
    const dx = LIZARD.x - L.x, dz = LIZARD.z - L.z, dd = Math.hypot(dx, dz)
    if (dd > 0.2) { const v = Math.min(dd, 3 * dt); L.x += (dx / dd) * v; L.z += (dz / dd) * v; turn(LIZARD.x, LIZARD.z, 4) }
    else if (L.t > 3.5) L.mode = 'idle'
  }
}

/** 꼭대기로 치는 높이: 여기까지 오르면 옆면이 아니라 위에 올라선다 (사람은 머리 높이, 굵은 기둥은 끝자락) */
const topZone = (pl: (typeof PLANTS)[number]) => (pl.id === 'person' ? Math.min(4.2, (pl.h - height(pl.x, pl.z)) * 0.2) : pl.kind === 'post' && pl.sr > 1 ? 1 : 0.3)
/** i 번 줄기·기둥·사람의 꼭대기에 올라선다. ang = 붙어 있던 쪽 */
function standOn(i: number, ang: number) {
  const pl = PLANTS[i], [ox, oz] = swayAt(pl, world.t)
  const r = pl.id === 'person' ? 0.45 : pl.sr > 1 ? pl.tr - 0.7 : Math.min(0.3, pl.tr * 0.4)
  Object.assign(P, { mode: 'ground', y: pl.h, grounded: true, on: i, vx: 0, vy: 0, vz: 0, x: pl.x + ox + Math.cos(ang) * r, z: pl.z + oz + Math.sin(ang) * r })
  if (P.fly) { P.wings = false; P.fly = 0; P.airT = 0; P.airD = 0 }
  P.facing = Math.atan2(-Math.cos(ang), -Math.sin(ang))
  landedOn(i)
}
function landedOn(i: number) {
  if (i < 0) { world.tops = []; tally('hop', 0); emit('ground'); return }
  const pl = PLANTS[i]
  const g = STORY[world.mission]?.goal
  if (g?.type === 'TOP' && pl.id === g.plant) complete()
  // 꽃가루: 꿀벌이 앉아 있지 않은 꽃에서만 묻힌다
  if (STORY[world.mission]?.id === 'bees' && FLOWERS.includes(i) && !world.pollen.includes(i) && !world.bees.some((b) => b.mode === 'sit' && b.route[b.r] === i)) {
    world.pollen.push(i); sfx.sip(); P.cheer = Math.max(P.cheer, 0.5)
    tally('pollen', world.pollen.length)
  }
  if ((pl.kind === 'flower' || pl.kind === 'dandelion' || pl.kind === 'stone') && !world.tops.includes(i)) {
    world.tops.push(i)
    // 놀이는 미션이 끝나 tops 가 비워지기 전에 먼저 센다
    const n = world.tops.length
    if (world.tops.filter((j) => PLANTS[j].kind === 'flower').length >= 4) play('pollen')
    if (world.tops.filter((j) => PLANTS[j].kind === 'stone').length >= 4) play('stones')
    tally(pl.kind === 'stone' ? 'stone' : 'hop', n)
  }
}

// ── 곤충 ──────────────────────────────────────────────
function updateBugs(dt: number) {
  for (const a of world.aphids) if (!a.on && (a.t -= dt) <= 0 && dist(a.x, a.z, P.x, P.z) > 8) a.on = true
  world.butterflies.forEach((b, i) => { Object.assign(b, butterflyAt(i, world.t)); if (!b.on && (b.t -= dt) <= 0 && dist(b.x, b.z, P.x, P.z) > 8) b.on = true })
  if (!world.dew.on && (world.dew.t -= dt) <= 0) world.dew.on = true
  for (const f of world.flies) {
    if (!f.on) { if ((f.t -= dt) <= 0 && dist(f.x, f.z, P.x, P.z) > 10) { f.on = true; f.mode = 'sit'; f.t = 4; Object.assign(f, f.spots[f.spot]) } continue }
    if (f.mode === 'sit') {
      f.t -= dt; f.settle -= dt
      const d = Math.hypot(f.x - P.x, f.y - P.y, f.z - P.z)
      // 위장하고 가만히 있으면 모른다. 막 내려앉은 동안에도 둔하다. 달려오면 멀리서도 알아챈다
      const scare = P.camo ? (P.speed > 0.3 ? 0.45 : 0) : P.speed > 3.4 ? 3.4 : P.speed > 0.3 ? 1.8 : 0.6
      if (f.t <= 0 || (f.settle <= 0 && d < scare)) {
        if (d < 6) sfx.buzz()
        f.mode = 'fly'; f.t = 0; f.fx = f.x; f.fy = f.y; f.fz = f.z
        f.spot = (f.spot + 1 + (Math.random() < 0.5 ? 1 : 0)) % f.spots.length
      }
    } else {
      f.t += dt / 1.7
      const to = f.spots[f.spot], k = Math.min(1, f.t), e = k * k * (3 - 2 * k)
      f.x = f.fx + (to.x - f.fx) * e; f.z = f.fz + (to.z - f.fz) * e
      f.y = f.fy + (to.y - f.fy) * e + Math.sin(k * Math.PI) * 2.6
      if (k >= 1) { f.mode = 'sit'; f.t = 5 + Math.random() * 3; f.settle = 1.3 }
    }
  }
  // 메뚜기: 다가가면 멀리 뛴다. 살금살금 가면 코앞까지 모른다. 막 내려앉았을 때도 둔하다
  for (const h of world.hoppers) {
    if (!h.on) { if ((h.t -= dt) <= 0 && dist(h.home.x, h.home.z, P.x, P.z) > 10) { h.on = true; h.mode = 'sit'; h.x = h.home.x; h.z = h.home.z; h.y = height(h.x, h.z) } continue }
    if (h.mode === 'sit') {
      h.settle -= dt
      const d = dist(h.x, h.z, P.x, P.z)
      const scare = P.camo ? (P.speed > 0.3 ? 0.45 : 0) : P.speed > 3.4 ? 3.6 : P.speed > 1.4 ? 2.2 : 0.8
      if (h.settle <= 0 && d < scare && P.y - h.y < 2) {
        let ux = (h.x - P.x) / (d || 1), uz = (h.z - P.z) / (d || 1)
        h.tx = h.x + ux * 5; h.tz = h.z + uz * 5
        // 제 자리에서 너무 멀어지면 옆으로 돌아 뛴다
        if (dist(h.tx, h.tz, h.home.x, h.home.z) > 8) { [ux, uz] = [-uz, ux]; h.tx = h.home.x + ux * 4; h.tz = h.home.z + uz * 4 }
        h.tx = Math.max(BOUNDS.x0 + 1, Math.min(BOUNDS.x1 - 1, h.tx)); h.tz = Math.max(BOUNDS.z0 + 1, Math.min(BOUNDS.z1 - 1, h.tz))
        h.mode = 'hop'; h.t = 0; h.fx = h.x; h.fz = h.z; h.facing = Math.atan2(h.tx - h.x, h.tz - h.z)
        if (d < 8) sfx.jump()
      }
    } else {
      h.t += dt / 0.6
      const k = Math.min(1, h.t)
      h.x = h.fx + (h.tx - h.fx) * k; h.z = h.fz + (h.tz - h.fz) * k
      h.y = height(h.x, h.z) + Math.sin(k * Math.PI) * 1.8
      if (k >= 1) { h.mode = 'sit'; h.settle = 1.2 }
    }
  }
  // 길잡이 나비: 가까이 따라오면 다음 자리로 날아간다
  const g = world.guide
  if (g.on && !land.f) {
    const path = GUIDES[g.path], to = path[g.i], dx = to.x - g.x, dz = to.z - g.z, d = Math.hypot(dx, dz)
    if (d > 0.1) { const v = Math.min(d, 3.4 * dt); g.x += (dx / d) * v; g.z += (dz / d) * v; g.y += (to.y - g.y) * Math.min(1, dt * 2) }
    else if (dist(P.x, P.z, g.x, g.z) < 5.5) {
      if (++g.i >= path.length) { g.on = false; g.i = 0; see(g.path ? 'firefly' : 'butterfly'); emit('guide') }
    }
  }
  // 꿀벌: 꽃에 앉았다가 다음 꽃으로. 벌이 앉은 꽃에 올라서면 밀려난다
  if (world.beesOn) for (const b of world.bees) {
    b.cd -= dt
    if (b.mode === 'sit') {
      const pl = PLANTS[b.route[b.r]], [ox, oz] = swayAt(pl, world.t)
      b.x = pl.x + ox; b.y = pl.h + 0.25; b.z = pl.z + oz
      if ((b.t -= dt) <= 0) { b.mode = 'fly'; b.t = 0; b.fx = b.x; b.fy = b.y; b.fz = b.z; b.r = (b.r + 1) % b.route.length }
      else if (b.cd <= 0 && P.on === b.route[b.r] && P.grounded) {
        const a = Math.atan2(P.z - b.z, P.x - b.x)
        P.vx = Math.cos(a) * 4; P.vz = Math.sin(a) * 4; P.vy = 5; P.grounded = false; P.on = -1; P.noClimb = 0.8
        b.cd = 2; see('bee'); sfx.buzz()
        toast('윙! 꿀벌의 꽃이다', '벌이 없는 꽃을 고르자')
      }
    } else {
      b.t += dt / 1.6
      const pl = PLANTS[b.route[b.r]], k = Math.min(1, b.t), e = k * k * (3 - 2 * k)
      b.x = b.fx + (pl.x - b.fx) * e; b.z = b.fz + (pl.z - b.fz) * e
      b.y = b.fy + (pl.h + 0.25 - b.fy) * e + Math.sin(k * Math.PI) * 1.5
      if (k >= 1) { b.mode = 'sit'; b.t = 5 }
    }
  }
}

/** 은밀 자세로 기어가는 빠르기 */
const CREEP = 1.15
/** 먹고 난 뒤 날개에 힘이 찬 시간(초), 그동안 나는 빠르기와 힘이 주는 정도 */
export const BOOST = 15, BOOST_SPEED = 1.3, BOOST_DRAIN = 0.4

function strike() {
  const m = mantis()
  P.strikeT = 0.24; P.strikeCd = 0.5
  sfx.strike()
  const fx = Math.sin(P.facing), fz = Math.cos(P.facing)
  // 앞으로 덮치듯 한 걸음 내닫는다
  if (P.mode === 'ground' && P.grounded) { P.vx += fx * 2.6; P.vz += fz * 2.6 }
  const hit = (x: number, y: number, z: number) => {
    const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz)
    return d < m.reach && Math.abs(y - P.y) < 1.3 && (P.mode === 'climb' || d < 0.35 || (dx * fx + dz * fz) / d > 0.1)
  }
  const got = (bug: 'aphid' | 'fly' | 'hopper' | 'moth' | 'cricket' | 'butterfly', xp: number) => {
    P.eatT = 0.8; sfx.catch(); setTimeout(sfx.eat, 180)
    // 먹으면 날개에 힘이 찬다 (날 수 있는 몸일 때)
    if (mantis().stage === 2) {
      if (P.boost <= 0) toast('냠! 날개에 힘이 찼다', '잠깐 동안 더 빠르게, 더 오래 날 수 있다')
      P.boost = BOOST; P.energy = Math.min(1, P.energy + 0.35)
    }
    if (world.level < cap()) gainPop = xp
    see(bug); gainXp(xp)
    const g = STORY[world.mission]?.goal
    if (g?.type === 'EAT' && g.bug === bug) { world.count++; if (world.count >= g.count) complete() }
    sync()
  }
  for (const a of world.aphids) if (a.on && hit(a.x, a.y, a.z)) { a.on = false; a.t = 25; return got('aphid', 1) }
  // 파리·나방: 앉아 있을 때, 그리고 막 날아오르는 순간(0.34초)과 내려앉기 직전(0.25초)에도 앞발이 닿으면 낚아챈다
  for (const f of world.flies) {
    if (!f.on) continue
    const air = f.mode === 'fly' && (f.t < 0.2 || f.t > 0.85)
    if ((f.mode === 'sit' && hit(f.x, f.y, f.z)) || (air && Math.hypot(f.x - P.x, f.z - P.z) < m.reach && f.y - P.y > -0.6 && f.y - P.y < 1.9)) { f.on = false; f.mode = 'sit'; f.t = 14; return got(f.kind, 2) }
  }
  for (const h of world.hoppers) if (h.on && h.mode === 'sit' && hit(h.x, h.y, h.z)) { h.on = false; h.t = 20; return got('hopper', 3) }
  // 나비: 날아다니므로 뛰어올라 공중에서 낚아챈다 (어느 쪽을 보든 앞발이 닿으면 된다)
  if (!P.grounded) for (const b of world.butterflies) if (b.on && Math.hypot(b.x - P.x, b.z - P.z) < m.reach + 0.2 && Math.abs(b.y - P.y - 0.3) < 1.4) { b.on = false; b.t = 30; return got('butterfly', 3) }
  // 귀뚜라미: 몸이 커진 Lv.3 부터 잡는다
  const c = world.cricket, [cx, cz] = CRICKET[c.spot]
  if (c.gone <= 0 && c.hop <= 0 && hit(cx, height(cx, cz), cz)) {
    if (world.level >= 3) { c.gone = 25; return got('cricket', 4) }
    toast('귀뚜라미는 아직 벅차다', '허물을 두 번 벗고(Lv.3) 다시 오자')
  }
}

// ── 비와 개구리 (풀잎 정글) ──────────────────────────────
function updateJungle(dt: number) {
  const id = STORY[world.mission]?.id, r = world.rain
  // 모험 '빗방울 폭풍': 걷다 보면 비가 오기 시작하고 점점 거세진다
  const storm = advId() === 'storm' && !world.adv.fin
  r.on = id === 'rain' || id === 'shelter' || (storm && world.adv.t > 3 && land.f?.rain !== 1) || (storm && land.f?.rain === 1 && world.adv.t > 5); r.heavy = id === 'shelter' || (storm && world.adv.t > 13 && (!land.f || (land.f.rain === 2 && world.t % 16 < 7)))
  const dry = sheltered()
  if (id !== 'shelter') world.dryAt = []
  else if (dry) {
    const i = SHELTERS.findIndex((s) => dist(P.x, P.z, s.x, s.z) < s.r)
    if (!world.dryAt.includes(i)) { world.dryAt.push(i); sfx.safe(); tally('dry', world.dryAt.length) }
  }
  if (r.on && (r.next -= dt) <= 0) {
    r.next = (r.heavy ? 0.4 : 1.0) * (0.7 + Math.random() * 0.6)
    const d = r.drops.find((d) => !d.on)
    if (d) {
      // 버섯 밖에 있으면 두 방울에 하나는 가는 길 앞에 떨어진다
      const aim = !dry && Math.random() < (r.heavy ? 0.6 : 0.5), a = Math.random() * 6.28, rr = aim ? Math.random() * 0.7 : 1.5 + Math.random() * 6
      d.on = true; d.t = 0.95
      d.x = P.x + (aim ? P.vx * 0.5 : 0) + Math.cos(a) * rr; d.z = P.z + (aim ? P.vz * 0.5 : 0) + Math.sin(a) * rr
    }
  }
  for (const d of r.drops) if (d.on && (d.t -= dt) <= 0) {
    d.on = false
    const near = dist(d.x, d.z, P.x, P.z)
    if (near < 6) sfx.land()
    if (near < 0.95 && !dry && P.caughtT <= 0 && P.y - height(P.x, P.z) < 1.5 && P.wetT <= 0) {
      P.wetT = 0.9; P.vx = P.vz = 0; crisis('wet', true)
      sfx.slam(); toast('철퍽! 젖었다', '그림자가 생기면 비키자. 버섯 아래는 안전하다')
    }
  }
  // 개구리: 가까이 오면 겨누고(1초), 겨눈 자리로 혀를 쏜다. 겨눈 뒤 0.6초부터는 자리가 굳으니 계속 움직이면 빗나간다
  const f = world.frog, d = dist(FROG.x, FROG.z, P.x, P.z)
  const want = Math.atan2(P.x - FROG.x, P.z - FROG.z)
  if (f.mode === 'idle') {
    if (d < FROG.range && d > 1.5 && !P.hidden && P.caughtT <= 0 && P.moltT <= 0 && P.y - height(P.x, P.z) < 3) { f.mode = 'aim'; f.t = 0; sfx.spot() }
  } else if (f.mode === 'aim') {
    f.t += dt
    if (f.t < 0.6) { f.tx = P.x; f.tz = P.z; f.facing += Math.atan2(Math.sin(want - f.facing), Math.cos(want - f.facing)) * Math.min(1, dt * 8) }
    if (f.t >= 1) { f.mode = 'shoot'; f.t = 0; sfx.whoosh() }
  } else if (f.mode === 'shoot') {
    f.t += dt
    f.tongue = Math.min(1, f.t / 0.12)
    if (f.t >= 0.12) {
      f.mode = 'rest'; f.t = 0
      if (dist(P.x, P.z, f.tx, f.tz) < 0.9 && P.caughtT <= 0 && !P.hidden && P.y - height(P.x, P.z) < 3) {
        // 잡혀서 끌려갔다가 뱉어진다 (화면은 아이의 손자리 값을 같이 쓴다)
        P.caughtT = 1.8; P.vx = P.vy = P.vz = 0; P.mode = 'ground'
        Object.assign(world.kid, { tx: FROG.x + Math.sin(f.facing) * 1.2, ty: height(FROG.x, FROG.z) + 0.8, tz: FROG.z + Math.cos(f.facing) * 1.2 })
        crisis('frog'); see('frog'); sfx.caught()
        toast('꿀꺽… 퉤!', '개구리가 삼키려다 뱉었다. 멈추지 말고 달리자')
      } else if (d < 12) { sfx.dodge(); toast('혀를 피했다!'); P.cheer = Math.max(P.cheer, 0.5); tally('tongue') }
    }
  } else {
    f.t += dt
    f.tongue = Math.max(0, f.tongue - dt * 6)
    if (f.t > 2.2) f.mode = 'idle'
  }
}

// ── 언덕의 고리, 계곡의 물과 배, 숲의 거미줄, 낙원의 봄 ──────────────
const noFly = () => P.x > VALLEY.x0 && P.x < VALLEY.x1
function updateBoats(dt: number) {
  for (const b of world.boats) { const x = boatX(world.t, b.ph); b.dx = x - b.x; b.x = x }
  void dt
}
/** 참새. 사마귀를 물고 있는 동안에도 움직여야 해서 따로 둔다 */
function updateBird(dt: number) {
  const gy = height(P.x, P.z)
  // 참새: 언덕에서 높이 날면 그림자가 따라붙는다(1.3초). 0.8초부터는 겨눈 자리가 굳으니 방향을 틀거나 내려앉으면 빗나간다
  // 놀이터 모험에서는 놀이터 하늘에도 참새가 있다 (날아서 넘는 길의 위험)
  const b = world.bird, hill = (P.x > HILL.x0 + 4 && P.x < HILL.x1 - 2) || (advId() === 'play' && P.x > PG.x0 + 6 && P.x < PG.wood) || (!!land.f?.birds && P.y - gy > 7)
  if (b.mode === 'idle') {
    b.t -= dt
    // 높이 맴돈다. 사냥이 끝나면 보이지 않을 만큼 높은 하늘에 있다가, 다시 노릴 때가 되면(3초 전) 내려온다
    const cx = P.x + Math.cos(world.t * 0.5) * 16, cz = P.z + Math.sin(world.t * 0.5) * 16, cy = gy + (b.t > 3 ? BIRD_SKY : 30)
    if (Math.hypot(cx - b.x, cz - b.z) > 70) { b.x = cx; b.y = gy + BIRD_SKY; b.z = cz }
    const r = Math.min(dt * 1.6, (30 * dt) / (Math.hypot(cx - b.x, cy - b.y, cz - b.z) || 1)); b.x += (cx - b.x) * r; b.y += (cy - b.y) * r; b.z += (cz - b.z) * r
    birdPush(b)
    // 해바라기 곁(4 안)에서는 덤비지 않는다
    // 모험에서는 오래(2.2초 넘게) 날 때만 눈에 띈다. 놀이터에서는 높은 기둥·나무 곁도 안전하다
    const nearFlower = PLANTS.some((pl) => ((pl.tr >= 2 && pl.kind === 'flower') || (pl.kind === 'post' && pl.id !== 'person' && pl.x > PG.gate && pl.h > 16)) && dist(P.x, P.z, pl.x, pl.z) < (pl.kind === 'post' ? 6 : 4))
    if (b.t <= 0 && hill && aloft() && (world.adv.on < 0 || P.airT > 2.2) && (advId() !== 'play' || (stage()!.bird > 0 && P.y - gy > stage()!.bird)) && !nearFlower && P.caughtT <= 0) {
      b.mode = 'aim'; b.t = 0; b.w = 0; b.lost = 0; b.pa = Math.atan2(P.vz, P.vx); sfx.spot(); sfx.tweet()
      const d = Math.hypot(P.x - b.x, P.z - b.z) || 1; b.hx = (P.x - b.x) / d; b.hz = (P.z - b.z) / d
    }
  } else if (b.mode === 'aim') {
    b.t += dt
    // 뒤쫓기(BIRD_AIM 초): 사마귀가 나는 쪽 뒤에 내려와 붙어서 점점 거리를 좁힌다. 날갯짓 소리가 뒤에서 다가온다
    const sp = Math.hypot(P.vx, P.vz), u = Math.min(1, b.t / BIRD_AIM), r = Math.min(1, dt * 4)
    if (sp > 1.5) { b.hx += (P.vx / sp - b.hx) * r; b.hz += (P.vz / sp - b.hz) * r; const n = Math.hypot(b.hx, b.hz) || 1; b.hx /= n; b.hz /= n }
    // 좌우로 흔들며 날면 따라붙지 못한다: 나는 방향이 바뀐 만큼(b.w, 라디안) 뒤처지고, 넉넉히 흔들면 포기하고 날아간다. 내려앉아도 포기한다
    if (sp > 2) { const a = Math.atan2(P.vz, P.vx); b.w += Math.abs(Math.atan2(Math.sin(a - b.pa), Math.cos(a - b.pa))); b.pa = a }
    b.w = Math.max(0, b.w - dt * 0.25)
    if (b.w > BIRD_WEAVE || P.grounded || P.mode !== 'ground') {
      const shook = b.w > BIRD_WEAVE
      b.mode = 'away'; b.t = 0; see('sparrow'); sfx.dodge(); P.cheer = Math.max(P.cheer, 0.6)
      toast(shook ? '참새를 따돌렸다!' : '참새를 피했다!', shook ? '좌우로 흔들며 날자 따라오지 못하고 포기했다' : undefined)
      return
    }
    const gap = 13 - 9 * u + 5 * Math.min(1, b.w / BIRD_WEAVE), up = 6 - 4.5 * u, q = Math.min(1, dt * 3.2)
    b.x += (P.x - b.hx * gap - b.x) * q; b.y += (P.y + up - b.y) * q; b.z += (P.z - b.hz * gap - b.z) * q
    birdPush(b)
    // 사람이나 나무, 놀이 기구가 사이를 가리면 놓친다
    b.lost = b.t > 0.6 && skyBlocked(b.x, b.y, b.z, P.x, P.y + 0.4, P.z) ? b.lost + dt : Math.max(0, b.lost - dt)
    if (b.lost > 0.3) { b.mode = 'away'; b.t = 0; see('sparrow'); sfx.dodge(); P.cheer = Math.max(P.cheer, 0.6); toast('참새를 따돌렸다!', '사이에 무엇이 가리면 새는 놓치고 만다'); return }
    // 모험에서는 더 오래, 더 멀리 내다보고 겨눈다: 곧게 날기만 하면 잡히고, 방향을 틀거나 내려앉아야 빗나간다
    const sharp = world.adv.on >= 0, lead = sharp ? 0.5 : 0.3
    if (b.t < BIRD_AIM - (sharp ? 0.25 : 0.6)) { b.tx = P.x + P.vx * lead; b.ty = P.y; b.tz = P.z + P.vz * lead }
    if (b.t >= BIRD_AIM) { b.mode = 'dive'; b.t = 0; b.k = 0; b.sx = b.x; b.sy = b.y; b.sz = b.z; sfx.whoosh() }
  } else if (b.mode === 'dive') {
    // 덮치기: 뒤에서 앞으로 확 달려든다
    b.t += dt; b.k = Math.min(1, b.t / 0.35)
    const ox = b.x, oy = b.y, oz = b.z
    b.x = b.sx + (b.tx - b.sx) * b.k; b.y = b.sy + (b.ty + 0.6 - b.sy) * b.k; b.z = b.sz + (b.tz - b.sz) * b.k
    // 덮치는 길을 사람이나 기구가 막으면 부딪히기 전에 날아오른다
    if (skyBlocked(ox, oy, oz, b.x, b.y, b.z)) { b.x = ox; b.y = oy; b.z = oz; b.mode = 'away'; b.t = 0; see('sparrow'); sfx.dodge(); toast('참새를 피했다!'); return }
    birdPush(b)
    if (b.t >= 0.35) {
      const d = Math.hypot(b.tx - b.sx, b.tz - b.sz); if (d > 0.5) { b.hx = (b.tx - b.sx) / d; b.hz = (b.tz - b.sz) / d }
      b.t = 0
      if (Math.hypot(P.x - b.tx, P.y - b.ty, P.z - b.tz) < 1.2 && P.caughtT <= 0 && !P.grounded) {
        b.mode = 'carry'
        P.caughtT = 1.8; P.vx = P.vy = P.vz = 0; P.mode = 'ground'; P.wings = false; P.fly = 0
        crisis('sparrow'); see('sparrow'); sfx.caught()
        toast('앗, 참새다!', '부리에서 겨우 빠져나왔다. 뒤에서 쫓아오면 방향을 틀거나 내려앉자')
      } else { b.mode = 'away'; see('sparrow'); sfx.dodge(); toast('참새를 피했다!') }
    }
  } else {
    // 물고 날아오르거나(carry: 크게 돌며 오른다), 놓치고서 하늘 높이 날아가 버린다(away: 보이지 않을 때까지)
    b.t += dt
    const carry = b.mode === 'carry'
    if (carry) { const a = 1.5 * dt, c = Math.cos(a), s = Math.sin(a), hx = b.hx * c - b.hz * s; b.hz = b.hx * s + b.hz * c; b.hx = hx }
    const v = carry ? 9 : 14 - 4 * Math.min(1, b.t / 2)
    b.x += b.hx * v * dt; b.z += b.hz * v * dt; b.y += (carry ? 4.5 : -2 + 28 * Math.min(1, b.t / 1.1)) * dt
    birdPush(b)
    if (carry) Object.assign(world.kid, { tx: b.x + b.hx * 1.3, ty: b.y - 0.35, tz: b.z + b.hz * 1.3 })
    // 물린 사마귀도 함께 실려 간다 (카메라가 따라간다)
    if (carry && P.caughtT > 0) Object.assign(P, { x: b.x + b.hx * 1.3, y: b.y - 0.35, z: b.z + b.hz * 1.3 })
    // 물었다가 놓친 뒤에도 하늘로 날아가 버린다
    if (carry && (P.caughtT <= 0 || b.t > 1.9)) { b.mode = 'away'; b.t = 0 }
    else if (!carry && (b.y > gy + BIRD_SKY - 4 || b.t > 7)) { b.mode = 'idle'; b.t = world.adv.on >= 0 ? 8 : 12 }
  }
}
function updateEast(dt: number) {
  const id = STORY[world.mission]?.id, gy = height(P.x, P.z)
  // 바람의 고리
  COURSES[id ?? '']?.forEach((r, i) => {
    if (!world.rings[i] && Math.hypot(P.x - r.x, P.y + 0.4 - r.y, P.z - r.z) < 1.9) { world.rings[i] = true; sfx.safe(); P.energy = Math.min(1, P.energy + 0.3); tally('ring') }
  })
  // 물안개: 계곡에서는 날개가 젖어 날지 못한다
  if (noFly() && P.wings) { P.wings = false; P.fly = 0; toast('날개가 젖었다', '물안개가 짙다. 계곡에서는 걸어서 가자') }
  // 물에 빠지면 마지막으로 서 있던 마른 땅으로 돌아온다
  if (P.grounded && P.on === -1 && P.caughtT <= 0) {
    if (inRiver(P.x)) {
      Object.assign(P, { x: P.safeX, z: P.safeZ, y: height(P.safeX, P.safeZ), vx: 0, vy: 0, vz: 0, wetT: 0.9 })
      world.tops = []; crisis('river', true)
      sfx.slam(); toast('풍덩!', '물살에 떠밀려 물가로 돌아왔다')
    } else if (!inRiver(P.x - 0.6) && !inRiver(P.x + 0.6)) { P.safeX = P.x; P.safeZ = P.z }
  }
  // 거미줄: 닿으면 잠깐 붙들렸다가 서쪽으로 밀려난다
  if (P.wetT <= 0 && P.y - gy < 12) for (const w of WEBS) if (dist(P.x, P.z, w.x, w.z) < w.r) {
    Object.assign(P, { x: w.x - w.r - 0.8, vx: 0, vy: 0, vz: 0, wetT: 1.4, wings: false, fly: 0 })
    crisis('wet2', true)
    see('spider'); sfx.grab(); toast('끈적! 거미줄이다', '줄과 줄 사이의 틈을 찾자')
    break
  }
  if (P.caughtT <= 0) updateBird(dt)
  // 물고기: 배에 타고 있으면 물결이 일고(0.9초) 그 자리로 뛰어오른다. 배 위에서 비켜서면 빗나간다
  const f = world.fish, onBoat = P.grounded && P.on <= -2 && P.on > -10, fishy = (world.mission >= missionOf('danger') && world.mission <= missionOf('boat')) || advId() === 'stream'
  if (f.mode === 'idle') {
    if (onBoat && fishy && (f.t -= dt) <= 0) { f.mode = 'aim'; f.t = 0; f.boat = -2 - P.on; f.ox = P.x - world.boats[f.boat].x; f.oz = P.z - world.boats[f.boat].z; sfx.sip() }
  } else if (f.mode === 'aim') {
    if ((f.t += dt) >= 0.9) {
      f.mode = 'leap'; f.t = 0; sfx.slam()
      const bt = world.boats[f.boat]
      if (onBoat && Math.hypot(P.x - bt.x - f.ox, P.z - bt.z - f.oz) < 0.75) {
        Object.assign(P, { x: P.safeX, z: P.safeZ, y: height(P.safeX, P.safeZ), vx: 0, vy: 0, vz: 0, wetT: 0.9, on: -1 })
        crisis('web', true)
        see('fish'); toast('첨벙! 물고기에게 밀려났다', '물결이 일면 배 위에서 다른 쪽으로 비키자')
      } else if (onBoat) { see('fish'); sfx.dodge(); toast('물고기를 피했다!'); tally('fish') }
    }
  } else if ((f.t += dt) > 0.7) { f.mode = 'idle'; f.t = 2.2 }
  // 알집 만들기와 봄
  if (id === 'spring') {
    const before = world.springT
    if (before < 2.5 && (world.springT += dt) >= 2.5) toast('봄이 왔다', '알집에서 작은 사마귀들이 하나둘 나온다', true)
    else if (before >= 2.5) world.springT += dt
    if (world.springT > 7) emit('spring')
  }
}

// ── 아이 ──────────────────────────────────────────────
const REACH = 7
/** 눈앞에 있는가: 보는 쪽에서 cone(라디안) 안 */
function inFront(o: { x: number; z: number; facing: number }, cone = 1.05) { const w = Math.atan2(P.x - o.x, P.z - o.z); return Math.abs(Math.atan2(Math.sin(w - o.facing), Math.cos(w - o.facing))) < cone }
let shout = 0
/** “저기 사마귀다!”: 잡는 아이들이 그 자리를 살피러 온다 */
function callOut(x: number, z: number) {
  sfx.call(hear(x, z))
  toast('“저기 사마귀다!”', '아이가 친구들을 부른다. 숨거나 자리를 뜨자')
  for (const k of [world.kid, world.kid2]) if (k.on && k.mode === 'wander') { k.hint = 9; k.rest = Math.min(k.rest, 1); k.busy = false; k.wx = Math.max(k.lo, Math.min(k.hi, P.x)); k.wz = P.z }
}
/** 참새가 뒤쫓는 시간(초). 이 뒤에 덮친다 */
/** 사냥이 끝난 새가 올라가 있는 높이: 안개에 묻혀 보이지 않는다 */
const BIRD_SKY = 75
export const BIRD_AIM = 2.4
/** 이만큼(라디안) 방향을 바꾸며 날면 참새가 포기한다 */
export const BIRD_WEAVE = 2.2
/** 지금 딛고 선 움직이는 발판의 속도 (시소 판, 그네 자리). 그 밖에는 0 */
function carryV() {
  if (P.ramp === 1) { const mid = (SEESAW.x0 + SEESAW.x1) / 2, half = (SEESAW.x1 - SEESAW.x0) / 2, amp = (SEESAW.y1 - SEESAW.y0) / 2; return { x: 0, y: (pt.tiltV ?? 0) * amp * ((P.x - mid) / half), z: 0 } }
  if (P.on <= -20) { const r = fw.rafts[-20 - P.on]; return r ? { x: r.dx / STEP, y: 0, z: r.dz / STEP } : { x: 0, y: 0, z: 0 } }
  if (P.on <= -10) { const st = world.seats[-10 - P.on]; return st ? { x: st.vx, y: 0, z: 0 } : { x: 0, y: 0, z: 0 } }
  return { x: 0, y: 0, z: 0 }
}
function kidVisible(k: typeof world.kid) { return !riding() && (P.x < PARK_X1 + 2 || (k.role !== '' && P.x > k.lo - 9 && P.x < k.hi + 9 && P.x < PG.wood - 1)) && !P.hidden && !underBench() && P.caughtT <= 0 && P.moltT <= 0 && !P.jar && dist(k.x, k.z, P.x, P.z) < 28 }
function kidGo(k: typeof world.kid, x: number, z: number, speed: number, dt: number) {
  const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz)
  if (k.role) {
    const px = k.x, pz = k.z
    if (humanGo(k, x, z, speed * dt)) { k.moving = false; return true }
    face(k, k.x + (k.x - px) * 400, k.z + (k.z - pz) * 400, dt)
  } else {
    if (d < 0.5) { k.moving = false; return true }
    k.x += (dx / d) * Math.min(d, speed * dt); k.z += (dz / d) * Math.min(d, speed * dt)
    face(k, x, z, dt)
  }
  k.moving = true
  const before = Math.floor(k.walk)
  k.walk += dt * speed * 0.22
  // 발이 땅에 닿을 때마다 쿵
  if (Math.floor(k.walk) !== before) sfx.stomp(Math.max(0, 1 - dist(k.x, k.z, P.x, P.z) / 30))
  return false
}
function face(k: typeof world.kid, x: number, z: number, dt: number) {
  const want = Math.atan2(x - k.x, z - k.z), d = Math.atan2(Math.sin(want - k.facing), Math.cos(want - k.facing))
  k.facing += d * Math.min(1, dt * 4)
}
/** 놀이터의 아이가 하던 놀이를 하는 자리 */
const beatOf = (k: typeof world.kid): [number, number] => (k.role === 'hand' ? BUILD_SPOTS[k.beat % BUILD_SPOTS.length] : NET_BEAT[k.beat % NET_BEAT.length])
/** 손이나 채집망이 닿는 높이 (땅에서). 그보다 높이 올라간 사마귀는 잡지 못한다 */
const reachUp = (k: typeof world.kid) => (k.role === 'net' ? 11 : 6)
function giveUp(k: typeof world.kid, rest: number, high = false) {
  k.mode = 'wander'; k.rest = rest; k.tries = 0; k.warn = 0; k.down = 0
  // 다른 곤충을 찾으러 멀리 간다
  k.wx = P.x > (k.r0 + k.r1) / 2 ? k.r0 + 2 : k.r1 - 4; k.wz = P.z > 0 ? -18 : 18; k.hint = 0; k.far = 0
  if (k.role) [k.wx, k.wz] = beatOf(k)
  sfx.safe()
  if (high) toast('휴, 닿지 않는다', k.role === 'net' ? '채집망도 높은 곳에는 닿지 않는다. 아이가 돌아갔다' : '손은 높은 곳에 닿지 않는다. 아이가 모래성으로 돌아갔다')
  else toast('휴, 지나갔다', k.role === 'hand' ? '아이가 모래성을 쌓으러 돌아갔다' : '아이가 다른 곤충을 찾으러 갔다')
  if (P.hidden) play('hide')
  emit('kid_lost')
}
/** 채집망에 걸린 뒤 채집통에 담기기까지 남은 시간, 채집통을 들여다보는 아이 */
let jarT = 0
let jarKid = world.kid
/** 채집통 안에 넣는다. 아이는 곁에 쪼그려 앉아 들여다본다. 뛰어서 뚜껑을 밀어 올려야 나온다 */
function intoJar(k: typeof world.kid) {
  Object.assign(world.jar, { on: true, push: 0, open: false }); jarKid = k
  Object.assign(P, { x: JAR.x, z: JAR.z, y: height(JAR.x, JAR.z), vx: 0, vy: 0, vz: 0, mode: 'ground', grounded: true, on: -1, jar: true, caughtT: 0, wings: false, fly: 0 })
  Object.assign(k, { x: JAR.x + 6, z: JAR.z + 3, mode: 'watch', warn: 0, down: 0, tries: 0, rest: 0 })
}
function caught(k: typeof world.kid) {
  P.caughtT = 1.8; P.vx = P.vy = P.vz = 0; P.mode = 'ground'; P.wings = false; P.fly = 0
  jarKid = k; if (k !== world.kid) Object.assign(world.kid, { tx: k.tx, ty: k.ty, tz: k.tz })
  crisis('kid')
  sfx.caught()
  // 채집망에 걸리면 채집통으로 옮겨진다. 손은 손가락 사이로 빠져나온다
  if (k.tool === 'net') { jarT = 1.3; toast('앗, 채집망에 걸렸다!', '채집통에 담긴다… 점프로 뚜껑을 밀어 올려 빠져나오자'); k.tries = 0; return }
  // 손: 움켜쥔 채 들어 올린다. 들려 올라가는 동안 점프를 연타하면 손가락을 벌리고 튀어나온다. 못 나오면 채집통행
  Object.assign(world.grip, { on: true, t: 0, push: 0, y0: k.ty })
  P.caughtT = 99; k.mode = 'hold'; k.down = 1
  toast('손에 잡혔다!', '점프를 연타해 손가락 사이로 빠져나오자')
  return
  k.mode = 'wander'; k.rest = 10; k.tries = 0
  k.wx = P.x > 30 ? 8 : 52; k.wz = P.z > 0 ? -18 : 18
}

function updateKid(dt: number) {
  updatePlayground(dt)
  updatePeople(dt)
  const ks = [world.kid, world.kid2].filter((k) => k.on)
  if (ks.length && jarT > 0 && (jarT -= dt) <= 0) intoJar(jarKid)
  for (const k of ks) kidStep(k, dt)
  const has = (...m: KidMode[]) => ks.some((k) => m.includes(k.mode))
  const alert: Alert = cityAlert ? cityAlert : fw.alert ? fw.alert : world.liz.mode === 'aim' || world.liz.mode === 'dash' ? 'lizard' : world.bird.mode !== 'idle' && world.bird.mode !== 'away' ? 'bird' : world.fish.mode === 'aim' ? 'fish' : world.frog.mode === 'aim' ? 'frog' : has('hand') ? 'hand' : has('net') ? 'net' : has('notice', 'approach') ? 'seen' : has('search') ? 'search' : ''
  if (useGame.getState().alert !== alert) useGame.setState({ alert })
}
function kidStep(k: typeof world.kid, dt: number) {
  const play = k.role !== ''
  k.hint -= dt
  k.moving = false
  const d = dist(k.x, k.z, P.x, P.z)
  k.near = d
  const id = STORY[world.mission]?.id
  k.rest -= dt
  k.warn = k.mode === 'hand' || k.mode === 'net' ? k.warn : Math.max(0, k.warn - dt * 3)
  k.down = k.mode === 'hand' || k.mode === 'net' || k.mode === 'recover' || k.mode === 'hold' ? k.down : Math.max(0, k.down - dt * 3)
  // 이야기가 끝난 뒤: 아이는 더 잡지 않는다. 가까이 가면 쪼그려 앉아 지켜보기만 한다
  const over = world.mission >= STORY.length && advId() !== 'play'
  if (over && k.mode !== 'watch' && k.mode !== 'wander') { k.mode = 'wander'; k.warn = 0; k.down = 0 }
  if (over && P.x < PARK_X1 && k.mode === 'wander' && d < 12) { k.mode = 'watch'; if (!pt.friend) { pt.friend = 1; toast('아이가 가만히 지켜본다', '이제는 잡지 않는다. 손을 흔들어 인사한다') } }
  else if (over && k.mode === 'watch' && d > 16) k.mode = 'wander'
  if (k.mode === 'watch') face(k, over ? P.x : JAR.x, over ? P.z : JAR.z, dt)
  else if (k.mode === 'wander') {
    const hunt = k.rest <= 0 && !over && (!play || k.hint > 0)
    if (kidGo(k, k.wx, k.wz, 3.6, dt)) {
      // 쉬는 중이 아니면 사마귀가 있는 쪽을 기웃거린다
      // 놀이터에서는 사마귀가 어디 있는지 모른다: 누가 불러 주었거나 방금 놓쳤을 때만 그 둘레를 살핀다. 그 밖에는 하던 놀이를 한다
      if (play && !hunt) {
        // 모래성을 쌓거나(쪼그려 앉는다), 곤충을 찾아 잔디밭을 둘러본다
        if (!k.busy) { k.busy = true; k.busyT = k.role === 'hand' ? 9 + Math.random() * 4 : 2.5 }
        const [fx, fz] = k.role === 'hand' ? (k.beat % 2 ? [PG_BUCKET.x, PG_BUCKET.z] : [CASTLE.x, CASTLE.z]) : [k.x + Math.sin(world.t * 0.7) * 9, k.z + Math.cos(world.t * 0.7) * 9]
        face(k, fx, fz, dt)
        if ((k.busyT -= dt) <= 0) { k.busy = false; k.beat++; [k.wx, k.wz] = beatOf(k) }
      } else {
        const a = Math.random() * 6.28, r = hunt ? 7 + Math.random() * 8 : 0
        k.wx = hunt ? P.x + Math.cos(a) * r : k.r0 + Math.random() * (k.r1 - k.r0)
        k.wz = hunt ? P.z + Math.sin(a) * r : -22 + Math.random() * 44
        k.wx = Math.max(k.lo, Math.min(k.hi, k.wx)); k.wz = Math.max(-24, Math.min(24, k.wz))
      }
    } else k.busy = false
    if (play && hunt && k.busy) { k.busy = false; k.wx = Math.max(k.lo, Math.min(k.hi, P.x)); k.wz = P.z }
    // 놀이에 빠져 있는 아이는 가까이 온 것만 알아챈다
    if (!over && k.rest <= 0 && kidVisible(k) && ((play && d < 24 * (stage()?.sight ?? 1) && inFront(k)) || (d < (k.busy ? (k.role === 'hand' ? 13 : 18) : 26) && (P.speed > 0.4 || d < 8)))) { k.mode = 'notice'; k.t = 0; k.busy = false; k.far = 0; sfx.spot() }
  } else if (k.mode === 'notice') {
    face(k, P.x, P.z, dt)
    if ((k.t += dt) > (play ? 1 : 1.5)) { k.mode = kidVisible(k) ? 'approach' : 'search'; k.t = 0; k.lost = 0 }
  } else if (k.mode === 'approach') {
    k.lost = kidVisible(k) ? 0 : k.lost + dt
    const hi = play && P.y - height(P.x, P.z) > reachUp(k)
    // 놀이터: 너무 높이 있거나 놀이 기구에 막혀 닿지 않으면 잠깐 올려다보다가 하던 놀이로 돌아간다
    k.far = play && (hi || (d > REACH && k.slip !== 0)) ? k.far + dt : Math.max(0, k.far - dt)
    if (k.lost > 2) { k.mode = 'search'; k.t = 0 }
    else if (k.far > 3) giveUp(k, 6, true)
    else if (hi && d < REACH + 3) face(k, P.x, P.z, dt)
    // 놀이터: 제 구역 밖으로는 쫓아가지 않는다. 여러 번 붙잡힌 뒤에는 조금 느려진다. 다른 아이가 손이나 채집망을 쓰는 동안에는 기다린다
    else if (d > REACH) { if (play) kidGo(k, Math.max(k.lo, Math.min(k.hi, P.x)), P.z, 6.2 + (stage()?.fast ?? 0) - 0.3 * Math.min(4, slips()), dt); else kidGo(k, P.x, P.z, 5.2, dt) }
    else if (k.lost === 0 && (play ? !hi : !aloft()) && !(play && [world.kid, world.kid2].some((o) => o !== k && o.on && (o.mode === 'hand' || o.mode === 'net' || o.mode === 'hold')))) {
      // 숨을 곳이 가까이 없는 넓은 곳에서는 채집망, 아니면 손
      const open = !COVER.some((c) => dist(P.x, P.z, c.x, c.z) < c.r + 3) && P.mode !== 'climb'
      k.tool = k.role || (id === 'hand' ? 'hand' : id === 'net' ? 'net' : open ? 'net' : 'hand')
      k.mode = k.tool; k.t = 0; k.warn = 0; k.down = 0
      k.tx = P.x; k.ty = P.y; k.tz = P.z
      if (k.tool === 'net') sfx.net(); else sfx.whoosh()
    }
  } else if (k.mode === 'hand' || k.mode === 'net') {
    const net = k.mode === 'net'
    const warn = net ? 1.5 : 1.2, follow = net ? (play ? 1.15 : 1.0) : 1.2, drop = 0.35
    k.t += dt
    face(k, k.tx, k.tz, dt)
    if (k.t < follow && !P.hidden) {
      const r = Math.min(1, dt * (net ? 4 : 5))
      k.tx += (P.x - k.tx) * r; k.ty += (P.y - k.ty) * r; k.tz += (P.z - k.tz) * r
    }
    k.warn = Math.min(1, k.t / warn)
    k.down = Math.max(0, Math.min(1, (k.t - warn) / drop))
    if (k.t >= warn + drop) {
      sfx.slam()
      const near = dist(P.x, P.z, k.tx, k.tz)
      const hit = P.caughtT <= 0 && P.moltT <= 0 && !underBench() && (play ? P.y - height(P.x, P.z) < reachUp(k) + 1 : !aloft()) && (net ? near < 2.9 && P.y - k.ty < 3.5 : near < 1.25 && Math.abs(P.y - k.ty) < 1.4 && !P.hidden)
      k.tries++
      k.mode = 'recover'; k.t = 0
      if (hit) caught(k)
      else if (near < 9) { sfx.dodge(); toast(net ? '채집망을 피했다!' : '손을 피했다!'); P.cheer = Math.max(P.cheer, 0.6); tally(net ? 'net' : 'hand') }
    }
  } else if (k.mode === 'hold') {
    // 움켜쥔 손을 천천히 들어 올린다 (3.6초에 걸쳐 6.5 높이까지). 사마귀는 손안에 있다
    const g = world.grip
    g.t += dt; g.push = Math.max(0, g.push - dt * 0.12)
    const u = Math.max(0, Math.min(1, (g.t - 0.5) / 3.1))
    k.ty = g.y0 + u * u * (3 - 2 * u) * 6.5
    Object.assign(P, { x: k.tx, y: k.ty, z: k.tz, vx: 0, vy: 0, vz: 0 })
    if (k !== world.kid) Object.assign(world.kid, { tx: k.tx, ty: k.ty, tz: k.tz })
    if (g.push >= 1) {
      // 빠져나왔다: 아이 반대쪽으로 튀어 오른다
      const a = Math.atan2(P.z - k.z, P.x - k.x)
      g.on = false; P.caughtT = 0
      Object.assign(P, { vx: Math.cos(a) * 5, vy: 6.5, vz: Math.sin(a) * 5, grounded: false, on: -1, mode: 'ground', noClimb: 0.6 })
      sfx.dodge(); toast('손에서 빠져나왔다!', '아이가 깜짝 놀라 손을 털었다'); P.cheer = Math.max(P.cheer, 0.6)
      k.mode = 'recover'; k.t = 1; k.tries = 3
    } else if (g.t > 4.2) { g.on = false; toast('채집통에 담겼다', '점프로 뚜껑을 밀어 올려 빠져나오자'); intoJar(k) }
  } else if (k.mode === 'recover') {
    if ((k.t += dt) > 1) {
      k.down = Math.max(0, k.down - dt * 2)
      if (k.t > 1.5) {
        if (k.tries >= 3) giveUp(k, play ? 4 + Math.min(8, 1.5 * slips()) : 12)
        else if (kidVisible(k)) { k.mode = 'approach'; k.lost = 0 } else { k.mode = 'search'; k.t = 0; k.hint = 6 }
      }
    }
  } else if (k.mode === 'search') {
    k.facing += Math.sin(world.t * 1.6) * dt * 1.2
    if (kidVisible(k) && P.speed > 0.4 && d < 16) { k.mode = 'approach'; k.lost = 0; sfx.spot() }
    else if ((k.t += dt) > 4) giveUp(k, 8)
  }
  // (걷는 아이와 부딪히는 것은 updatePeople 이 맡는다: 몸은 뚫을 수 없는 기둥이다)
}

// ── 도시 ──────────────────────────────────────────────
export const SHOE = { len: 12, wid: 4.6, gap: 2.6 }, WHEELBASE = 52, TIRE = { r: 13, w: 7 }
/** 발 f(0, 1)의 지금 자리. 디디고 있으면 y = 0, 옮기는 중이면 들려 있고 next 가 디딜 자리, k 가 옮긴 정도(0~1) */
export function footAt(p: (typeof world.peds)[number], f: number) {
  const s = p.t / p.T + f, n = Math.floor(s / 2), u = s - 2 * n, D = p.v * p.T, a = p.x0 + p.dir * D * (2 * n - f)
  const k = u < 1 ? 0 : u - 1, e = k * k * (3 - 2 * k)
  const sc = (p as { s?: number }).s ?? 1
  return { x: a + p.dir * 2 * D * e, y: Math.sin(k * Math.PI) * 3.4 * sc, z: p.z + (f ? 1 : -1) * SHOE.gap * sc, next: a + p.dir * 2 * D, k, n }
}
/** 위기 한 번. 한 사건은 한 번만 센다: 바로 앞 위기에서 1.5초가 지나지 않았으면 세지 않는다 */
export function crisis(why: string, wet = false) {
  const last = world.crises[world.crises.length - 1], counted = !last || !last.counted || world.t - last.t > 1.5
  world.crises.push({ t: world.t, why, x: P.x, z: P.z, counted }); if (world.crises.length > 60) world.crises.shift()
  if (counted) { if (wet) world.adv.wet++; else world.caught++ }
  if (typeof location !== 'undefined' && /[?&]debug/.test(location.search)) console.log('[crisis]', why, counted ? '' : '(dup, not counted)', 't', world.t.toFixed(1), 'x', P.x.toFixed(1), 'z', P.z.toFixed(1))
}
/** 밟히거나 치이면: 다치지는 않고 멀리 튕겨 나간다 */
export function flung(title: string, sub: string, ax: number, az: number, why = '') {
  Object.assign(P, { vx: ax * 7, vy: 10, vz: az * 7, grounded: false, on: -1, mode: 'ground', noClimb: 0.8, wings: false, fly: 0, camo: false })
  if (why) crisis(why)
  world.dizzy = why ? 4 : 1.6; world.quake = 0.22
  sfx.caught(); toast(title, sub)
}
let cityAlert: '' | 'car' | 'step' | 'ball' | 'call' = ''
function updateCity(dt: number) {
  cityAlert = ''
  world.dizzy = Math.max(0, world.dizzy - dt)
  if (world.toss.t > 0) {
    const o = world.toss; o.t -= dt
    const k = Math.min(1, 1 - o.t / o.T), e = k * (2 - k), x = o.x0 + (o.x1 - o.x0) * e, z = o.z0 + (o.z1 - o.z0) * e
    Object.assign(P, { x, z, vx: 0, vz: 0, vy: 0, y: height(x, z) + Math.sin(k * Math.PI) * 5 + 0.05, grounded: false, on: -1 })
  }
  const fwalk = land.f?.walk
  if (!fwalk && (P.x < CITY.x0 - 40 || P.x > PG.gate)) return
  const W0 = fwalk ? { x0: FX + fwalk.x0 + 26, x1: FX + fwalk.x1 - 26, z0: fwalk.z0, z1: fwalk.z1 } : { x0: CITY.x0, x1: CITY.x1, z0: CITY.walk.z0, z1: CITY.walk.z1 }
  const gy = height(P.x, P.z), low = P.y - gy < 2.6 && !(fwalk && P.y < 0.5), ok = world.dizzy <= 0 && P.caughtT <= 0 && P.moltT <= 0
  const busy = advId() === 'city'
  for (const p of world.peds) {
    if (world.peds.indexOf(p) >= (fwalk ? fwalk.n : busy ? 9 : 3)) { p.wait = 1; continue }
    if (p.wait > 0) {
      if ((p.wait -= dt) <= 0) { p.dir = Math.random() < 0.5 ? 1 : -1; p.x0 = p.dir > 0 ? W0.x0 - 26 : W0.x1 + 26; p.z = W0.z0 + Math.min(3.5, (W0.z1 - W0.z0) / 2) + Math.random() * Math.max(0, W0.z1 - W0.z0 - 7); p.t = 0; p.T = 1 + Math.random() * 0.3; p.n = [footAt(p, 0).n, footAt(p, 1).n] }
      continue
    }
    p.t += dt
    const bx = p.x0 + p.dir * p.v * p.t
    if (bx < W0.x0 - 30 || bx > W0.x1 + 30) { p.wait = busy ? 0.4 + Math.random() * 1.6 : 1.5 + Math.random() * 4; continue }
    for (let f = 0; f < 2; f++) {
      const ft = footAt(p, f), dx = P.x - ft.x, dz = P.z - ft.z
      if (ft.n !== p.n[f]) {
        // 발이 땅을 디딘 순간: 땅이 울리고, 그 밑에 있었으면 튕겨 나간다
        p.n[f] = ft.n
        const d = Math.hypot(dx, dz)
        if (d < 36) { world.quake = Math.max(world.quake, 0.16 * (1 - d / 36)); sfx.slam() }
        if (ok && low && !riding() && Math.abs(dx) < SHOE.len / 2 + 0.4 && Math.abs(dz) < SHOE.wid / 2 + 0.4) flung('쿵! 발에 밟힐 뻔했다', '그림자가 지는 자리를 피하자. 담 밑 화단이나 가로수 밑이 안전하다', p.dir * 0.4, P.z < (W0.z0 + W0.z1) / 2 ? -1 : 1, 'ped')
      } else if (ft.k === 0 && low && Math.abs(dx) < SHOE.len / 2 && Math.abs(dz) < SHOE.wid / 2) {
        // 디디고 선 신발은 벽이다: 옆으로 밀려난다
        P.z = ft.z + (dz < 0 ? -1 : 1) * SHOE.wid / 2
      }
      // 곧 디딜 자리 가까이에 있으면 알린다
      if (ft.k > 0 && Math.abs(P.x - ft.next) < SHOE.len / 2 + 3 && Math.abs(dz) < SHOE.wid / 2 + 3) cityAlert = 'step'
    }
  }
  if (fwalk) return
  const road = gy < 0.75 && P.z > CITY.road.z0 && P.z < CITY.road.z1 && P.x > CITY.x0 - 6
  if (P.z <= CITY.road.z0) world.roadFrom = -1; else if (P.z >= CITY.road.z1) world.roadFrom = 1
  for (const c of world.cars) {
    if (!busy && world.cars.indexOf(c) > 1) { c.on = false; continue }
    if (!c.on) { if ((c.wait -= dt) <= 0) { c.on = true; c.x = CITY.x0 - 110; c.v = 40 + Math.random() * 14; c.look = (c.look + 1) % 4 } continue }
    const px = c.x
    c.x += c.v * dt
    if (c.x - WHEELBASE > CITY.x1 + 70) { c.on = false; c.wait = busy ? 0.6 + Math.random() * 2.2 : 2.5 + Math.random() * 5; continue }
    if (world.cars.some((o) => o !== c && o.on && o.x > c.x && o.x - c.x < 130)) c.x = px + (c.v * 0.6) * dt
    if (road && c.x - WHEELBASE < P.x + 4 && P.x - c.x < 75) cityAlert = 'car'
    for (const tx of [c.x, c.x - WHEELBASE]) {
      const was = tx - (c.x - px), near = Math.abs(P.z - CITY.tire)
      if (P.x < was - 3 || P.x > tx + 3) continue
      // 바퀴가 지나간 자리에 있었으면 튕겨 나가고, 곁에 있었으면 바람에 밀린다
      if (ok && near < TIRE.w / 2 + 0.5 && P.y - gy < 8) {
        // 차도 밖 턱 위로 날려 보낸다: 차도 안에 다시 떨어져 또 치이는 일이 없게
        const side = world.roadFrom
        flung('부웅! 바퀴에 치일 뻔했다', '길가로 튕겨 나왔다. 차가 지나간 틈에 건너자', 0, 0, 'car')
        world.toss = { t: 0.8, T: 0.8, x0: P.x, z0: P.z, x1: Math.min(CITY.x1 - 2, P.x + 5), z1: side < 0 ? CITY.road.z0 - 3.5 : CITY.road.z1 + 3.5 }
      }
      else if (ok && near < 11 && P.y - gy < 14 && P.mode === 'ground') { const s = P.z < CITY.tire ? -1 : 1, g = P.grounded ? 2.5 : 6; P.vx += g; P.vz += s * g; world.quake = Math.max(world.quake, 0.1) }
    }
  }
}

// ── 한 걸음 ──────────────────────────────────────────────
export function step(dt: number) {
  if (useGame.getState().status !== 'playing') return
  world.t += dt
  const inp = readInput()
  const m = mantis()
  updateBoats(dt); moveRafts()
  updateCity(dt)
  P.noClimb -= dt; P.strikeCd -= dt
  P.wetT = Math.max(0, P.wetT - dt)
  P.strikeT = Math.max(0, P.strikeT - dt)
  // 다 먹은 순간에 얻은 경험치를 +N 으로 띄운다
  if (P.eatT > 0 && P.eatT <= dt && gainPop) { useGame.setState({ gain: { id: ++gainId, n: gainPop } }); gainPop = 0 }
  P.eatT = Math.max(0, P.eatT - dt); P.cheer = Math.max(0, P.cheer - dt)

  // 탈피하는 동안은 꼼짝하지 않는다 (아이도 알아채지 못한다)
  if (P.moltT > 0) {
    P.moltT -= dt
    if (P.moltT <= 0) P.cheer = 1.4
    updateBugs(dt); updateJungle(dt); updateKid(dt); sync()
    return
  }

  // 손에 잡혀 있는 동안: 풀려나면 가장 가까운 풀숲에서 다시 시작한다
  if (P.caughtT > 0) {
    // 손안에서: 점프를 누를 때마다 꿈틀거려 손가락이 조금씩 벌어진다
    if (world.grip.on && inp.jumpPressed) { world.grip.push += 0.2; sfx.slam() }
    if (!world.grip.on) P.caughtT -= dt
    if (!world.grip.on && P.caughtT <= 0) {
      const c = COVER.reduce((a, b) => (dist(P.x, P.z, a.x, a.z) < dist(P.x, P.z, b.x, b.z) ? a : b))
      Object.assign(P, { x: c.x, z: c.z, y: height(c.x, c.z), vx: 0, vy: 0, vz: 0, grounded: true, on: -1, mode: 'ground' })
    }
    if (world.bird.mode !== 'idle') updateBird(dt)
    updateBugs(dt); updateJungle(dt); updateKid(dt)
    return
  }

  // 이동은 언제나 지금 화면 기준이다: 조이스틱을 위로 밀면 화면 안쪽으로, 옆으로 밀면 화면 옆으로 간다
  cam.moveYaw = cam.yaw
  const sy = Math.sin(cam.moveYaw), cy = Math.cos(cam.moveYaw)
  let mx = cy * inp.x + sy * inp.z, mz = -sy * inp.x + cy * inp.z
  const len = Math.hypot(mx, mz)
  if (len > 1) { mx /= len; mz /= len }

  // 은밀: 몸을 낮춘다. 가만히 있을 수도, 살금살금 기어갈 수도 있다. 먹이는 바로 곁에 올 때까지 눈치채지 못한다.
  // 숨겨 주는 정도는 자리에 따라 다르다
  P.camo = inp.camo && (P.grounded || P.mode === 'climb') && P.eatT <= 0
  P.cover = underBench() ? 1 : P.mode === 'hang' ? 0.9 : !P.grounded && P.mode !== 'climb' ? 0 : inCover() ? 0.95 : P.mode === 'climb' ? 0.6 : inSand() ? 0.1 : P.on >= 0 ? 0.4 : 0.25
  // 잎 뒷면에 매달려 있으면 가만히 있지 않아도 보이지 않는다
  P.hidden = (P.camo && P.cover >= 0.6) || P.mode === 'hang'
  if (P.eatT > 0.3 || P.wetT > 0) mx = mz = 0
  const s = useGame.getState()
  const shown = P.camo || P.mode === 'hang'
  if (s.camo !== shown || (shown && s.cover !== P.cover)) useGame.setState({ camo: shown, cover: P.cover })

  // 허물 벗기: 경험치가 다 찼고, 어딘가에 올라 있거나(줄기를 붙잡았거나 꼭대기에 섰거나) 매달려 있을 때
  const perch = P.mode === 'hang' || (P.mode === 'climb' && P.y - height(P.x, P.z) > 0.8) || (P.mode === 'ground' && P.grounded && P.on >= 0)
  let canMolt = world.level < cap() && world.xp >= need(world.level) && perch && P.moltT <= 0 && P.caughtT <= 0
  if (canMolt && inp.interact) { inp.interact = false; world.xp = 0; molt(); sync(); canMolt = false }
  if (P.mode === 'hang') {
    // 잎 뒷면: 거꾸로 붙어서 잎 아래를 기어 다닌다. 점프나 E 로 떨어진다
    const pl = PLANTS[P.plant], [ox, oz] = swayAt(pl, world.t)
    P.hx += mx * 1.5 * dt; P.hz += mz * 1.5 * dt
    const d = Math.hypot(P.hx, P.hz), lim = pl.tr - 0.35
    if (d > lim) { P.hx *= lim / d; P.hz *= lim / d }
    // 잎은 가운데가 살짝 꺼지고 가장자리가 들린 접시 모양이다: 그 밑면에 발이 닿게 높이를 맞춘다
    const hd = Math.hypot(P.hx, P.hz)
    Object.assign(P, { x: pl.x + ox + P.hx, z: pl.z + oz + P.hz, y: pl.h - 0.06 - 0.03 * pl.tr + 0.1 * hd * hd / pl.tr, vx: 0, vy: 0, vz: 0, grounded: false, on: -1, speed: len > 0.1 ? 1.5 * len : 0 })
    if (len > 0.1) P.facing = Math.atan2(mx, mz)
    if (inp.jumpPressed || inp.interact) { P.mode = 'ground'; P.y = pl.h - 0.95; P.noClimb = 0.5; inp.interact = false; sfx.jump() }
  } else if (P.mode === 'climb') {
    const pl = PLANTS[P.plant]
    if (len < 0.2) P.slide = false
    const up = (P.slide ? -1 : -inp.z) * (P.camo ? 0.4 : 1), turn = P.slide ? 0 : inp.x * (P.camo ? 0.4 : 1)
    P.ang += turn * dt * (1.7 / Math.max(0.5, pl.sr + 0.2))
    P.y += Math.max(-1, Math.min(1, up)) * m.climb * dt
    const [ox, oz] = swayAt(pl, world.t), base = height(pl.x, pl.z), k = Math.max(0, (P.y - base) / (pl.h - base))
    // 발이 눈에 보이는 겉면에 닿게: 그 높이의 실제 굵기에 맞춘다 (붙잡는 순간에는 부드럽게 다가붙는다)
    const want = surfaceR(pl, P.y) + 0.03
    P.cr = P.cr > 0 ? P.cr + (want - P.cr) * Math.min(1, dt * 14) : want
    P.x = pl.x + ox * k + Math.cos(P.ang) * P.cr
    P.z = pl.z + oz * k + Math.sin(P.ang) * P.cr
    P.facing = Math.atan2(-Math.cos(P.ang), -Math.sin(P.ang))
    P.speed = Math.abs(up) * m.climb
    P.vx = P.vy = P.vz = 0; P.grounded = false; P.on = -1
    if (P.y >= pl.h - (pl.id === 'person' ? topZone(pl) : 0)) {
      // 꼭대기에 올라선다 (사람은 머리 옆에 붙지 않고 머리 위로 올라선다)
      standOn(P.plant, P.ang)
    } else if (up >= 0 && P.y <= height(P.x, P.z)) {
      // 비탈에서 붙잡으면 줄기 밑의 땅이 더 높을 수 있다: 오르는 중이면 땅 위로 올려 준다
      P.y = height(P.x, P.z) + 0.02
    } else if (P.y <= height(P.x, P.z)) {
      P.mode = 'ground'; P.y = height(P.x, P.z); P.grounded = true; P.noClimb = 0.35
      landedOn(-1)
    } else if (inp.jumpPressed && !P.camo) {
      // 줄기를 박차고 뛰어내린다
      P.mode = 'ground'; P.noClimb = 0.5
      P.vx = Math.cos(P.ang) * 3.4; P.vz = Math.sin(P.ang) * 3.4; P.vy = 5.5
      P.facing += Math.PI
      sfx.jump()
    }
  } else {
    // 날개: 공중에서 점프를 다시 누르면 편다. 성충은 누르고 있으면 날갯짓, 놓으면 활공.
    // 날개 싹(Lv.3~4)은 아직 작아서 내려올 때만 펴지고, 날아오르지는 못한 채 느리게 미끄러져 내려온다
    if (P.grounded) {
      if (P.fly) world.count = STORY[world.mission]?.goal.type === 'COUNT' && ['air', 'far'].includes((STORY[world.mission].goal as { key: string }).key) ? 0 : world.count
      P.wings = false; P.fly = 0; P.airT = 0; P.airD = 0; P.energy = Math.min(1, P.energy + dt / 3)
    } else if ((m.stage === 2 || (m.stage === 1 && P.vy < 1)) && inp.jumpPressed && !P.jar && !noFly()) { if (!P.wings) sfx.whoosh(); P.wings = true; P.seedT = 0 }
    else if (inp.drop && (P.wings || P.seedT > 0)) {
      // 다운: 날개를 접고 (홀씨를 놓고) 그냥 떨어진다. 점프를 다시 누르면 또 편다
      if (P.fly && STORY[world.mission]?.goal.type === 'COUNT' && ['air', 'far'].includes((STORY[world.mission].goal as { key: string }).key)) world.count = 0
      P.wings = false; P.fly = 0; P.seedT = 0; P.airT = 0; P.airD = 0; P.vy = Math.min(P.vy, -2); sfx.whoosh()
    }
    if (P.grounded) P.seedT = 0
    // 웅덩이에서는 걸음이 느려진다
    const wade = P.grounded && P.on === -1 && PUDDLES.some((w) => dist(P.x, P.z, w.x, w.z) < w.r) ? 0.5 : fieldWade()
    const sp = (P.fly === 2 ? m.fly : P.fly === 1 ? m.glide * (m.stage === 2 ? 1 : 0.75) : P.camo ? CREEP : inp.sprint ? m.sprint : m.walk) * Math.min(1, len) * wade * (P.fly && P.boost > 0 ? BOOST_SPEED : 1)
    P.boost = Math.max(0, P.boost - dt)
    const acc = Math.min(1, dt * (P.grounded ? 14 : P.fly ? 3 : 7))
    P.vx += (mx * sp - P.vx) * acc; P.vz += (mz * sp - P.vz) * acc
    if (len > 0.1) P.facing = Math.atan2(mx, mz)
    if (inp.jumpPressed && P.grounded && !P.camo) {
      P.vy = m.jump
      // 움직이는 발판에서 뛰면 그 움직임이 실린다: 올라가는 시소 끝에서 박자를 맞춰 뛰면 높이 튀어 오르고, 그네는 흔들리는 쪽으로 멀리 날아간다
      const cv = carryV()
      if (cv.y > 1 || Math.hypot(cv.x, cv.z) > 2) {
        P.vy += Math.max(0, cv.y) * 2.4; // 옆으로 뛰어내릴 때는 실리지 않는다: 발판이 가는 쪽으로(또는 가만히) 뛸 때만
        const hv = Math.hypot(cv.x, cv.z), along = hv > 0 && len > 0.2 ? Math.max(0, (mx * cv.x + mz * cv.z) / (len * hv)) : 1
        pt.kx = cv.x * along; pt.kz = cv.z * along
        if (cv.y > 2.5 || Math.hypot(pt.kx, pt.kz) > 5) { sfx.whee(1); P.cheer = Math.max(P.cheer, 0.5); if (!pt.launch) { pt.launch = 1; toast('슈웅! 박자를 맞췄다', '움직이는 시소·그네에서 뛰면 그 힘이 실려 멀리 날아간다') } }
      }
      P.grounded = false; sfx.jump()
    }
    // 발판에서 받은 속도는 공중에서 천천히 줄어든다 (날개를 펴면 그 속도로 날아간다)
    if (P.grounded || P.caughtT > 0 || P.jar) pt.kx = pt.kz = 0
    else if (pt.kx || pt.kz) { P.x += pt.kx * dt; P.z += pt.kz * dt; const f = Math.exp(-dt * 0.9); pt.kx *= f; pt.kz *= f }
    if (!P.grounded && P.wings) {
      const bud = m.stage < 2, power = !bud && inp.jumpHeld && P.energy > 0 && P.y < height(P.x, P.z) + 24
      P.fly = power ? 2 : 1
      // 활공은 날갯짓의 4분의 1만 힘을 쓴다. 힘이 다 떨어져도 추락하지 않고 천천히 내려온다
      if (!bud) P.energy = Math.max(0, P.energy - dt * (power ? 0.1 : 0.025) * fieldDrain() * (P.boost > 0 ? BOOST_DRAIN : 1))
      if (power) P.vy += (2.8 - P.vy) * Math.min(1, dt * 5)
      else P.vy = Math.max(bud ? -2.4 : P.energy > 0 ? -1.4 : -2.6, P.vy - GRAVITY * dt)
      if (power) sfx.flap()
      P.airT += dt; P.airD += Math.hypot(P.vx, P.vz) * dt
      tally('air', Math.floor(P.airT)); tally('far', Math.floor(P.airD))
      const fg = STORY[world.mission]?.goal
      if (fg?.type === 'FLYTO' && P.airD >= 15 && dist(P.x, P.z, fg.x, fg.z) < fg.r) { sfx.safe(); complete() }
    } else if (!P.grounded && P.seedT > 0) {
      // 홀씨: 천천히 떠올랐다가 바람에 실려 느리게 내려온다
      P.seedT -= dt; P.vy = Math.max(-0.9, P.vy - 4.5 * dt); P.vx += (1.4 - P.vx) * Math.min(1, dt * 0.8)
    } else if (!P.grounded) P.vy = Math.max(-10, P.vy - GRAVITY * dt)
    // 꼭대기가 흔들리면 그 위의 사마귀도 같이 움직인다
    if (P.grounded && P.on <= -20) { const r = fw.rafts[-20 - P.on]; if (r) { P.x += r.dx; P.z += r.dz } }
    else if (P.grounded && P.on <= -10) P.x += world.seats[-10 - P.on].dx
    else if (P.grounded && P.on <= -2) P.x += world.boats[-2 - P.on].dx
    // 미끄럼대: 올라서면 미끄러져 내려간다
    if (P.grounded && P.ramp >= 0 && RAMPS[P.ramp].slide) {
      P.vx += (RAMPS[P.ramp].slide - P.vx) * Math.min(1, dt * 4)
      if (!pt.slide) { pt.slide = 1; sfx.whoosh(); toast('슈웅!', '미끄럼틀을 탄다') }
    }
    if (P.grounded && isPerson(P.on)) { const q = world.people[P.on - FIRST_PERSON]; P.x += q.dx; P.z += q.dz }
    if (P.grounded && P.on >= 0) {
      const a = swayAt(PLANTS[P.on], world.t), b = swayAt(PLANTS[P.on], world.t - dt)
      P.x += a[0] - b[0]; P.z += a[1] - b[1]
    }
    fieldForce(dt)
    const px = P.x, pz = P.z, py = P.y
    P.x += P.vx * dt; P.z += P.vz * dt; P.y += P.vy * dt
    // 울타리 널(높이 16)은 지나갈 수 없다. 널 사이의 열린 곳으로 가거나 그 위로 날아 넘는다
    if ((px - FENCE_X) * (P.x - FENCE_X) <= 0 && px !== P.x && P.y < height(FENCE_X, P.z) + 16 && FENCE_POSTS.some((z) => Math.abs(P.z - z) < 2.05)) { P.x = px; P.vx = 0 }
    // 화분과 큰 나무의 몸통은 날아서도 뚫지 못한다
    if (P.fly) for (const pl of PLANTS) if (pl.sr >= 0.3 && P.y < pl.h - 0.3) { const d = dist(P.x, P.z, pl.x, pl.z); if (d < pl.sr + 0.2) { P.x = px; P.z = pz; P.vx = P.vz = 0 } }
    if (land.f) { P.x = Math.max(FX + 1, Math.min(FX + land.f.len - 1, P.x)); P.z = Math.max(1 - land.f.wid, Math.min(land.f.wid - 1, P.z)); fieldBlock(px, py, pz) }
    else { P.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, P.x)); P.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, P.z)) }
    // 도시와 놀이터 사이에는 담이 있다
    if (advId() === 'play') P.x = Math.max(PG.x0 - 6, P.x); else P.x = Math.min(CITY.x1, P.x)
    for (const o of OBST) { const d = dist(P.x, P.z, o.x, o.z); if (d < o.r && P.y < o.h) { P.x = o.x + ((P.x - o.x) / (d || 1)) * o.r; P.z = o.z + ((P.z - o.z) / (d || 1)) * o.r } }
    // 벤치의 널과 버섯 갓: 아래에서는 뚫지 못하고, 버섯 갓 위에 떨어지면 튀어 오른다
    if (P.vy > 0 && py + 0.5 <= BENCH_UNDER && P.y + 0.5 > BENCH_UNDER && overBench(P.x, P.z)) { P.y = BENCH_UNDER - 0.5; P.vy = 0 }
    if (P.x > PG.gate && P.vy > 0) {
      for (const d of DECKS) if (py + 0.5 <= d.under && P.y + 0.5 > d.under && inRect(d, P.x, P.z)) { P.y = d.under - 0.5; P.vy = 0 }
      for (const r of RAMPS) if (inRect(r, P.x, P.z)) { const u = rampY(r, P.x) - 0.4; if (py + 0.5 <= u && P.y + 0.5 > u) { P.y = u - 0.5; P.vy = 0 } }
    }
    for (const mu of MUSHROOMS) {
      const d = dist(P.x, P.z, mu.x, mu.z)
      if (d >= mu.r) continue
      const cap = mu.under + (mu.top - mu.under) * Math.sqrt(1 - (d / mu.r) ** 2)
      if (P.vy > 0 && py + 0.5 <= mu.under && P.y + 0.5 > mu.under) { P.y = mu.under - 0.5; P.vy = 0 }
      // 높은 데서 떨어지면 튀어 오르고, 살짝 내려서거나 걸어 올라오면 갓 위에 선다 (support 가 받친다)
      else if (P.vy < -4 && py >= cap - 0.05 && P.y < cap) {
        P.y = cap; P.vy = Math.min(12, Math.max(8.5, -P.vy * 0.9)); P.grounded = false; P.on = -1
        const a = Math.atan2(P.z - mu.z, P.x - mu.x); P.vx += Math.cos(a) * 1.2; P.vz += Math.sin(a) * 1.2
        sfx.jump(); play('bounce')
      }
    }
    // 채집통 안: 유리벽과 뚜껑에 막힌다. 뛰어서 뚜껑을 들이받으면 조금씩 밀려 올라간다
    if (P.jar) {
      const j = world.jar, d = dist(P.x, P.z, JAR.x, JAR.z), gy = height(JAR.x, JAR.z)
      if (d > JAR.r - 0.3) { P.x = JAR.x + ((P.x - JAR.x) / d) * (JAR.r - 0.3); P.z = JAR.z + ((P.z - JAR.z) / d) * (JAR.r - 0.3) }
      j.push = Math.max(0, j.push - dt * 0.05)
      if (P.y > gy + JAR.h - 1.2 && P.vy > 0) {
        P.y = gy + JAR.h - 1.2; P.vy = -1
        j.push += 0.13; sfx.slam()
        if (j.push >= 1) {
          j.open = true; P.jar = false
          const k = jarKid, a = Math.atan2(P.z - k.z, P.x - k.x)
          P.vy = 9; P.vx = Math.cos(a) * 5; P.vz = Math.sin(a) * 5
          sfx.dodge(); toast('빠져나왔다!', '뚜껑이 열렸다. 아이가 깜짝 놀랐다')
          Object.assign(k, { mode: 'wander', rest: 14, tries: 0, wx: Math.max(k.lo, Math.min(k.hi, 44)), wz: 18 })
          // 빠져나온 뒤 잠깐은 아무도 잡으러 오지 않는다
          for (const o of [world.kid, world.kid2]) o.rest = Math.max(o.rest, 6)
          emit('jar_out')
        }
      }
    }
    P.speed = Math.hypot(P.vx, P.vz)
    const sup = support(P.x, P.z, P.y)
    // 비탈을 내려가거나 그네 자리가 내려갈 때는 발이 떨어지지 않게 붙여 준다
    const stick = P.grounded && P.vy <= 0 && (sup.ramp >= 0 || sup.on <= -10) && P.y - sup.y < 0.7
    if (P.vy <= 0 && (stick || P.y <= sup.y + (P.grounded ? 0.3 : 0))) {
      const was = P.on, air = !P.grounded
      P.y = sup.y; P.vy = 0; P.grounded = true; P.on = sup.on; P.ramp = sup.ramp
      if (air) sfx.land()
      if (air || was !== sup.on) landedOn(sup.on)
    } else if (P.grounded) { P.grounded = false; P.on = -1; P.ramp = -1 }
    if (P.grounded && P.speed > 0.5 && (P.walked += P.speed * dt) > 0.45) { P.walked = 0; if (P.on === -1 && inRect(PG.sand, P.x, P.z)) sfx.sand(); else sfx.step() }

    // 줄기나 화분 벽으로 밀고 들어가면 붙잡는다 (뛰어서 붙을 수도 있다)
    // 날거나 활공하다가도 붙는다: 줄기·풀잎 옆면에 닿으면 붙잡고, 넓은 잎 가장자리로 날아들면 잎 뒤에 매달린다
    if (P.noClimb <= 0 && len > 0.2 && P.fly) {
      for (let i = 0; i < PLANTS.length; i++) {
        const pl = PLANTS[i]
        if (pl.kind !== 'leaf' || P.y >= pl.h || P.y < pl.h - 1) continue
        const [ox, oz] = swayAt(pl, world.t), dx = P.x - pl.x - ox, dz = P.z - pl.z - oz, d = Math.hypot(dx, dz)
        if (d < pl.tr + 0.3 && d > pl.sr + 0.45 && mx * dx + mz * dz < 0) {
          P.mode = 'hang'; P.plant = i; P.hx = dx; P.hz = dz; P.on = -1; P.wings = false; P.fly = 0; P.airT = 0; P.airD = 0
          see('hang'); sfx.grab()
          break
        }
      }
    }
    if (P.mode === 'ground' && P.noClimb <= 0 && len > 0.2) {
      for (let i = 0; i < PLANTS.length; i++) {
        const pl = PLANTS[i]
        if (P.y > pl.h - 0.3 || pl.kind === 'stone') continue
        const base = height(pl.x, pl.z), [ox, oz] = swayAt(pl, world.t), k = Math.max(0, (P.y - base) / (pl.h - base))
        const dx = P.x - pl.x - ox * k, dz = P.z - pl.z - oz * k, d = Math.hypot(dx, dz)
        // 나는 중에는 스치기만 해서는 안 붙고, 겉면에 바짝 닿아야 붙는다
        if (d < Math.max(pl.sr, surfaceR(pl, P.y)) + (P.fly ? 0.22 : 0.3) && mx * dx + mz * dz < 0) {
          if (P.fly) { P.wings = false; P.fly = 0; P.airT = 0; P.airD = 0 }
          // 사람의 머리 높이나 기둥 꼭대기 바로 밑에 닿았으면 옆에 붙지 않고 그 위에 올라선다
          if (P.y > pl.h - topZone(pl)) { standOn(i, Math.atan2(dz, dx)); sfx.grab(); break }
          P.mode = 'climb'; P.plant = i; P.ang = Math.atan2(dz, dx); P.on = -1; P.slide = false; P.cr = d
          sfx.grab()
          break
        }
      }
    }
    // 꼭대기 가장자리 밖으로 걸어 나가면 줄기를 붙잡고 내려간다 (떨어지지 않는다)
    if (!P.grounded && P.vy <= 0.01 && P.noClimb <= 0 && !inp.jumpPressed && !P.fly) {
      for (let i = 0; i < PLANTS.length; i++) {
        const pl = PLANTS[i]
        if (pl.sr > 1 || pl.kind === 'stone' || Math.abs(P.y - pl.h) > 0.25) continue
        const [ox, oz] = swayAt(pl, world.t)
        if (dist(P.x, P.z, pl.x + ox, pl.z + oz) < pl.tr + 0.25 && P.vy > -1.5) {
          P.mode = 'climb'; P.plant = i; P.ang = Math.atan2(P.z - pl.z - oz, P.x - pl.x - ox); P.y = pl.h - 0.35; P.slide = true; P.cr = 0
          break
        }
      }
    }
  }

  // 위장한 채로도 낚아챌 수 있다 (매복 사냥)
  if (inp.strike && P.strikeCd <= 0) strike()

  // 이슬
  const dewPl = PLANTS[plantOf('dew')]
  const nearDew = world.dew.on && Math.hypot(P.x - dewPl.x, P.y - dewPl.h, P.z - dewPl.z) < 1.5
  if (nearDew && inp.interact) { inp.interact = false; world.dew.on = false; world.dew.t = 20; sfx.sip(); P.eatT = 0.6; toast('시원하다!', '이슬 한 방울로 목을 축였다'); emit('dew') }
  const canEgg = STORY[world.mission]?.id === 'egg' && P.on === plantOf('nest')
  if (canEgg && inp.interact) { inp.interact = false; world.egg = true; P.cheer = 1.5; sfx.molt(); toast('알집을 만들었다', '거품이 굳어 알들을 겨울 내내 지켜 줄 것이다', true); emit('egg') }
  // 민들레 꼭대기에서는 홀씨를 붙잡고 날아오른다
  const dandy = P.mode === 'ground' && P.grounded && P.on >= 0 && PLANTS[P.on].kind === 'dandelion'
  if (dandy && inp.interact) {
    inp.interact = false
    Object.assign(P, { seedT: 6, vy: 5.2, grounded: false, on: -1, noClimb: 1.2 })
    sfx.whoosh(); toast('홀씨를 붙잡았다', '바람을 타고 둥실 떠간다')
  }
  // 넓은 잎 위에서는 잎 뒷면으로 돌아 들어가 매달릴 수 있다
  const leafTop = P.mode === 'ground' && P.grounded && P.on >= 0 && PLANTS[P.on].kind === 'leaf' && !(nearDew && world.dew.on)
  if (leafTop && inp.interact) {
    P.mode = 'hang'; P.plant = P.on; P.hx = P.hz = 0; P.on = -1; see('hang'); sfx.grab()
    toast('잎 뒷면에 매달렸다', '여기서는 아무도 못 본다. 점프를 누르면 내려온다')
    // 이야기: 잎 아래에 숨어서 허물을 벗는다
    if (STORY[world.mission]?.id === 'newbody') { if (world.level < MAX_LV) molt(); emit('hang') }
  }
  const prompt = canMolt ? '허물 벗기' : nearDew && world.dew.on ? '이슬 마시기' : canEgg ? '알집 만들기' : dandy ? '홀씨 타기' : leafTop ? '잎 뒤에 매달리기' : P.mode === 'hang' ? '내려오기' : ''
  if (useGame.getState().prompt !== prompt) useGame.setState({ prompt })

  const goal = STORY[world.mission]?.goal
  if (goal?.type === 'AT' && dist(P.x, P.z, goal.x, goal.z) < goal.r && P.grounded) complete()
  if (STORY[world.mission]?.goal.type === 'THICKET' && dist(P.x, P.z, THICKET.x, THICKET.z) < THICKET.r && P.grounded) complete()

  updateBugs(dt)
  updateJungle(dt)
  updateEast(dt)
  updateField(dt)
  updatePlays(dt)
  updateKid(dt)
  updateAdventure(dt)
  sync()
}
