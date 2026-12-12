// 게임 시뮬레이션. React 와 무관한 순수 로직이며, 컴포넌트는 매 프레임 이 값을 읽어 그리기만 한다.
import { BOUND, ROOF, WATER, blocked, dynAt, flow, gradient, height, iceWall, map, nearestIce, rampAt, runZ, setMap, shelfAt, tickFloes } from './terrain'
import { FLOCK, type P2 } from './story'
import { STAGES, rate } from './stages'
import { cam, readInput } from './input'
import { sfx } from './audio'
import { toast, useGame } from './store'
import { addSet, loadSet, saveGold, saveStars } from './save'

/** 물리는 항상 이 간격으로 진행한다 */
export const STEP = 1 / 120
const GRAVITY = 28

/** 몸놀림 수치: 땅에서는 뒤뚱뒤뚱 느리고, 배로 밀면 빠르고, 물속에서는 가장 빠르다 */
export const MOVE = { walk: 2.4, run: 3.9, belly: 6.5, slideMax: 18, jump: 7.2, swim: 7, under: 11.5, dash: 15, rise: 7.5, slope: 1.1 }
/** 헤엄칠 때 몸이 떠 있는 높이, 물에 뜨기 시작하는 깊이 */
const SURF = WATER - 0.35
const FLOAT = 0.55
/** 숨을 참을 수 있는 시간(초) */
const BREATH = 25

export type Pose = 'walk' | 'slide' | 'swim'
/** 화면에 그려지는 펭귄이 공통으로 갖는 값 */
/** tilt = 헤엄칠 때 위아래로 향한 각도(라디안), bank = 방향을 틀 때 몸이 기우는 정도 */
export interface Actor { x: number; y: number; z: number; facing: number; phase: number; speed: number; pose: Pose; tilt: number; bank: number }
const actor = (x: number, z: number): Actor => ({ x, y: Math.max(height(x, z), SURF), z, facing: 0, phase: 0, speed: 0, pose: 'walk', tilt: 0, bank: 0 })

export const player = {
  ...actor(0, 0),
  vx: 0, vy: 0, vz: 0,
  grounded: false,
  onTerrain: false,
  swimming: false,
  sliding: false,
  coyote: 0,
  buffer: 0,
  air: 100,
  /** 숨이 차서 수면으로 올라가는 중 */
  gasp: false,
  invuln: 0,
  /** 마지막으로 서 있던 얼음 위 */
  safe: [0, 0] as P2,
  // 연출용
  callT: 0, callCd: 0, squash: 0,
  /** 기뻐서 깡충 뛰는 시간, 물고기를 잡고 한 바퀴 도는 시간 */
  cheer: 0, flip: 0,
  /** 한 바퀴 도는 방향(±1), 다음 회전까지 쉬는 시간 */
  flipDir: 1, rollCd: 0,
}

/**
 * 동료의 상태
 * lost: 아직 못 찾음 · follow: 무리와 함께 · stray: 이탈(뒤처짐/흩어짐) · missing: 실종(울음으로 찾아야 함) · dead: 사망
 */
export type BState = 'lost' | 'follow' | 'stray' | 'missing' | 'dead'
export interface Buddy extends Actor {
  i: number
  state: BState
  hear: number
  scale: number
  /** 지금 상태로 지낸 시간 */
  t: number
  /** 달아나는 목적지 */
  flee: P2 | null
  panic: boolean
  /** 울음에 대답해 빛기둥이 보이는 시간 */
  ping: number
  /** 울음을 듣고 힘을 내는 시간 */
  boost: number
  /** 벽을 돌아가는 중인 남은 시간 (길 지도를 따라간다) */
  nav: number
  /** 따라 우는 남은 시간. 1 보다 크면 아직 차례를 기다리는 중이고, 1 → 0 동안 고개를 들고 운다 */
  cry: number
  wet: boolean
  /** 반가워서 깡충 뛰는 시간 */
  cheer: number
  /** 이번 스테이지에 나오지 않는다 */
  off: boolean
  /** 눈사태에 휩쓸려 내려가는 중 */
  swept: boolean
  /** 도감에 남는 특별한 친구 */
  special: boolean
}

type Target = typeof player | Buddy
/** 사냥꾼: 표범물범 두 마리와 범고래 한 마리. 스테이지에 나오지 않으면 세상 밖에서 잔다 */
const mkSeal = (wp: number, kind: 'seal' | 'orca' = 'seal') => ({ x: 400, y: -0.7, z: 0, facing: 0, phase: wp, speed: 0, mode: 'patrol' as 'patrol' | 'chase' | 'rest', wp, start: wp, target: null as Target | null, t: 0, lostT: 0, kind, stalk: 0, dashT: 0 })
export type Seal = ReturnType<typeof mkSeal>
/** 먹이를 두고 다투는 물범: 펭귄은 건드리지 않고 물고기만 쫓아다니며 먹는다 */
const mkRival = () => ({ x: 400, y: -1.5, z: 0, facing: 0, phase: 0, speed: 0, hx: 400, hz: 0, target: -1, rest: 9 })
export type Rival = ReturnType<typeof mkRival>
let warnCd = 0
let coldToast = 3, gustToast = false
/** 점프대를 연달아 밟지 않게 쉬는 시간, 점프대 안내를 했는가 */
let rampCd = 0, rampToast = false, rockCd = 0
/** 골인한 뒤 무리가 함께 우는 박자 */
let partyCry = 0
/** 울음을 듣고 무리가 모여드는 시간 */
let huddleT = 0
let stolenCd = 0

export const world = {
  time: 0,
  stage: 0,
  mission: 0,
  /** 골인한 뒤 흐른 시간 (0 = 아직). 모두가 뛰며 기뻐한다 */
  party: 0,
  /** 반짝이가 터지는 자리 (n 이 바뀌면 새로 터진다) */
  burst: { n: 0, x: 0, y: 0, z: 0 },
  fish: 0,
  buddies: Array.from({ length: FLOCK }, (_, i): Buddy => ({
    ...actor(0, 0), i, state: 'dead', hear: 30, scale: 0.78 + ((i * 37) % 10) / 50,
    t: 0, flee: null, panic: false, ping: 0, boost: 0, nav: 0, cry: 0, wet: false, cheer: 0, off: true, swept: false, special: false,
  })),
  /** 표범물범 두 마리가 바다 한가운데를 서로 반대편에서 돈다 */
  seals: [mkSeal(0), mkSeal(3), mkSeal(0, 'orca')],
  rivals: [mkRival(), mkRival()],
  /** 물고기 떼 4곳에 6마리씩 */
  fishes: [0, 1, 2, 3].flatMap((s) =>
    [0, 1, 2, 3, 4, 5].map((i) => ({ sx: 0, sz: 0, sy: -4, a: i * 1.05 + s, r: 2.5 + (i % 3) * 1.1, on: true, wait: 0, x: 0, y: -4, z: 0, facing: 0, scare: 0, ox: 0, oy: 0, oz: 0, kind: 0 as 0 | 1 | 2 })),
  ),
  /** 체온 0~100, 눈보라가 몰아치는 세기 0~1 */
  warm: 100,
  gust: 0,
  /** 눈사태: 앞머리의 x 좌표. on = 내려오는 중, done = 다 내려갔다 */
  aval: { on: false, done: false, x: 0, t: 0 },
  /** 주인공이 지나온 길 (동료가 벽에 막히면 이 길을 따라온다) */
  trail: [] as P2[],
  /** 물고기를 먹고 무리가 기운이 난 시간 */
  fed: 0,
  /** 이 스테이지의 추억의 풍경을 이미 찾았는가 */
  viewGot: false,
  /** 울음소리가 퍼져 나가는 고리 (0→1, 1 이상이면 꺼짐) */
  ring: { t: 1, x: 0, y: 0, z: 0 },
}

/** 한 판의 목숨 수 */
export const LIVES = 3

const P = player
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const inFlock = (b: Buddy) => b.state === 'follow'

// ───────── 이야기 진행 ─────────

const events = new Set<string>()
const stage = () => STAGES[world.stage]
const mission = () => stage().missions[world.mission]
const cast = () => world.buddies.filter((b) => !b.off)
const foundN = () => cast().filter((b) => b.state !== 'lost').length

function burst(a: { x: number; y: number; z: number }) {
  Object.assign(world.burst, { n: world.burst.n + 1, x: a.x, y: a.y + 0.6, z: a.z })
}

function placeAt([x, z]: P2) {
  P.x = x; P.z = z; P.y = height(x, z)
  P.vx = P.vy = P.vz = 0
  P.grounded = false; P.swimming = false; P.sliding = false
  P.air = 100; P.gasp = false
  P.safe = [x, z]
}

function startMission(i: number, quiet = false) {
  world.mission = i
  useGame.setState({ mission: i })
  const m = mission()
  if (m && !quiet) toast(m.title, m.text)
}

function completeMission() {
  sfx.done()
  if (world.mission < stage().missions.length - 1) return startMission(world.mission + 1)
  // 골인: 모두가 뛰며 기뻐한 뒤 결과 화면으로
  world.party = 0.001
  sfx.arrive()
  toast('도착!', undefined, true)
  for (const b of world.buddies) if (inFlock(b)) b.boost = 4
}

function finish() {
  const s = useGame.getState()
  const stars = rate(s.flock, s.total)
  saveStars(world.stage, stars)
  useGame.setState({ status: 'ending', stars })
}

/** 골인으로 치는 거리: 깃발 바로 앞, 한가운데까지 가야 한다 (전에는 넓은 원의 가장자리만 밟아도 됐다) */
export const REACH = 2.4

function goalMet() {
  const g = mission().goal
  switch (g.type) {
    case 'SLIDE': return events.has('slid')
    case 'FOUND': return cast().every((b) => (g.ids && !g.ids.includes(b.i)) || b.state !== 'lost')
    case 'FISH': return world.fish >= g.count
    case 'GOAL': {
      const z = stage().goal
      return P.grounded && !P.swimming && dist(P, z) < REACH && world.buddies.every((b) => !inFlock(b) || dist(b, P) < 22)
    }
  }
}

/** 스테이지를 처음 상태로 차린다: 맵을 바꾸고 모두 제자리에 둔다 */
export function loadWorld(n = 0) {
  const st = STAGES[(world.stage = Math.max(0, Math.min(STAGES.length - 1, n)))]
  setMap(st.map)
  world.time = 0
  world.fish = 0
  world.party = 0
  world.warm = 100; world.gust = 0
  Object.assign(world.aval, { on: false, done: false, x: (st.map.run?.x0 ?? 0) - 26, t: 0 })
  world.trail.length = 0
  world.fed = 0; huddleT = 0; rampCd = 0; rampToast = false; partyCry = 0
  world.viewGot = loadSet('penguin-cards').includes(world.stage)
  coldToast = 3; gustToast = false
  placeAt(st.start)
  P.invuln = 0; P.callCd = 0; P.callT = 0; P.cheer = 0; P.flip = 0; P.rollCd = 0
  P.facing = st.yaw + Math.PI
  P.pose = 'walk'
  cam.yaw = cam.moveYaw = st.yaw
  for (const b of world.buddies) {
    b.t = 0; b.flee = null; b.panic = false; b.swept = false; b.ping = 0; b.boost = 0; b.speed = 0; b.pose = 'walk'; b.tilt = 0; b.bank = 0; b.cheer = 0
    // 번호 순서대로: 찾아야 하는 동료, 처음부터 함께인 동료, 나머지는 이번 스테이지에 없다
    const l = st.lost[b.i], k = b.i - st.lost.length
    b.special = st.friend?.[0] === b.i
    b.off = !l && k >= st.have
    b.state = b.off ? 'dead' : l ? 'lost' : 'follow'
    b.hear = l?.[2] ?? 30
    if (l) { b.x = l[0]; b.z = l[1] }
    else {
      // 무리는 주인공 둘레에 모여서 시작한다
      const a = k * 2.4, r = 2 + k * 0.35
      b.x = st.start[0] + Math.cos(a) * r; b.z = st.start[1] + Math.sin(a) * r
    }
    b.y = Math.max(height(b.x, b.z), SURF)
    b.facing = b.i * 1.7
  }
  for (const s of world.seals) {
    s.target = null; s.t = 0; s.stalk = 0; s.dashT = 0
    const c = s.kind === 'orca' ? st.orca : st.seals
    if (c) {
      ;[s.x, s.z] = c.path[s.start % c.path.length]
      s.mode = 'patrol'; s.wp = (s.start + 1) % c.path.length
    } else { s.x = 400; s.mode = 'rest'; s.t = 1e9 } // 세상 밖에 재워 둔다
  }
  world.fishes.forEach((f, i) => {
    const sc = Math.floor(i / 6)
    ;[f.sx, f.sz, f.sy] = st.schools[sc]; f.on = true; f.wait = 0; f.scare = f.ox = f.oy = f.oz = 0
    // 떼마다 종류가 다르다: 보통, 빠른 물고기, 그리고 떼에 한 마리 섞인 황금 물고기
    f.kind = st.gold === sc && i % 6 === 0 ? 2 : st.fast?.includes(sc) ? 1 : 0
  })
  world.rivals.forEach((r, i) => {
    ;[r.hx, r.hz] = st.rivals?.[i] ?? [400, 0]
    r.x = r.hx; r.z = r.hz; r.y = -1.5; r.target = -1; r.rest = st.rivals ? 6 + i * 5 : 1e9
  })
  world.ring.t = 1
  useGame.setState({ stage: world.stage, total: cast().length, stars: 0, fish: 0, lives: LIVES, warm: 100, aval: -1, fin: -1, under: false, swim: false, air: 100, toast: null })
  syncHud()
  startMission(0, true)
}
loadWorld()

/** 스테이지를 시작한 직후: 이름과 첫 할 일을 알려 준다 */
export function announce() {
  toast(`${world.stage + 1} · ${stage().name}`, mission().title, true)
}

function syncHud() {
  let flock = 0, stray = 0, missing = 0, dead = 0, found = 0
  for (const b of world.buddies) {
    if (b.off) continue
    if (b.state === 'follow') flock++
    else if (b.state === 'stray') stray++
    else if (b.state === 'missing') missing++
    else if (b.state === 'dead') dead++
    if (b.state !== 'lost') found++
  }
  const under = P.swimming && P.y < -0.9
  const air = Math.round(P.air / 5) * 5
  const s = useGame.getState()
  const warm = Math.round(world.warm / 5) * 5
  const aval = world.aval.on ? Math.max(0, Math.round((P.x - world.aval.x) / 2) * 2) : -1
  if (s.aval !== aval) useGame.setState({ aval })
  const oc = world.seals[2], od = stage().orca && oc.x < 300 && oc.mode !== 'rest' ? Math.hypot(oc.x - P.x, oc.z - P.z) : 999
  const fin = od < 70 ? Math.round(od / 5) * 5 : -1
  if (s.fin !== fin) useGame.setState({ fin })
  if (s.flock !== flock || s.stray !== stray || s.missing !== missing || s.dead !== dead || s.found !== found || s.under !== under || s.swim !== P.swimming || s.air !== air || s.warm !== warm) {
    useGame.setState({ flock, stray, missing, dead, found, under, swim: P.swimming, air, warm })
  }
}

// ───────── 무리 ─────────

function join(b: Buddy) {
  const first = b.state === 'lost'
  // 다시 만나면 반가워서 깡충 뛴다
  if (first || b.state === 'missing') { b.cheer = 1.5; P.cheer = Math.max(P.cheer, 0.8); burst(b) }
  b.state = 'follow'; b.t = 0; b.flee = null; b.panic = false; b.ping = 0; b.boost = 3
  if (first) sfx.coin()
  if (first && b.special) {
    const fr = stage().friend!
    addSet('penguin-friends', world.stage)
    toast(`${fr[1]}를 만났다!`, fr[2], true)
  }
  return first
}

function setStray(b: Buddy, panic: boolean) {
  b.state = 'stray'; b.t = 0; b.panic = panic
  b.flee = b.wet || panic ? nearestIce(b.x, b.z) : null
}

/** 울음소리: 가까운 동료는 달려오고, 먼 동료는 대답해서 위치를 알려 준다 */
function call() {
  P.callT = 1; P.callCd = 2.2
  sfx.call()
  Object.assign(world.ring, { t: 0, x: P.x, y: P.y, z: P.z })
  let joined = 0, fresh = 0, heard = 0, chorus = 0
  // 울면 무리가 바짝 모여든다. 동굴에서는 메아리가 멀리까지 닿아 대답이 오래 남는다
  huddleT = 3.5
  const echo = stage().echo
  for (const b of world.buddies) {
    if (b.state === 'dead') continue
    if (inFlock(b)) {
      b.boost = 3.5
      // 무리도 따라 운다: 저마다 다른 때에 고개를 들고, 앞의 몇 마리는 소리도 낸다
      // 한꺼번에가 아니라 제각각, 그래도 모두 1초 안에 따라 운다
      const wait = 0.15 + ((b.i * 0.618 + chorus * 0.37) % 1) * 0.8
      b.cry = 1 + wait
      if (chorus < 5) sfx.chorus(chorus, wait)
      chorus++
      continue
    }
    const d = dist(b, P)
    if (d < b.hear) { joined++; if (join(b)) fresh++ }
    else if (d < (echo ? 160 : 95)) { b.ping = echo ? 10 : 6; sfx.answer(heard++) }
  }
  // 물고기 떼 곁에서 울면 무리가 몰려가 배를 채운다: 한동안 지치지 않고 뒤처지지도 않는다
  if (P.swimming && world.fed <= 0 && world.buddies.some(inFlock) && world.fishes.some((f) => f.on && Math.hypot(f.x - P.x, f.z - P.z) < 18)) {
    world.fed = 12
    for (const b of world.buddies) if (inFlock(b)) { b.cheer = 0.8; b.boost = 6 }
    toast('무리가 물고기 떼로 몰려든다', '배를 채운 무리는 한동안 지치지 않는다')
  }
  if (joined) {
    if (!fresh) sfx.found()
    toast(fresh ? `동료를 찾았다! (${foundN()}/${cast().length})` : `${joined}마리가 돌아왔다`, heard ? '멀리서도 대답이 들린다' : undefined)
  } else if (heard) toast('멀리서 대답이 들린다', '빛기둥이 선 쪽으로 가서 다시 불러 보자')
  else if (!world.buddies.some(inFlock)) toast('…대답이 없다', '다른 곳에서 다시 불러 보자')
}

/** 표범물범이 덮쳤을 때: 무리가 흩어진다 */
function scatter(from: { x: number; z: number }, count: number, first?: Buddy) {
  const list = world.buddies.filter((b) => inFlock(b) && b !== first).sort((a, b) => dist(a, from) - dist(b, from)).slice(0, count)
  if (first) list.push(first)
  for (const b of list) setStray(b, true)
  return list.length
}

function moveBuddy(b: Buddy, tx: number, tz: number, max: number, dt: number) {
  const dx = tx - b.x, dz = tz - b.z
  const d = Math.hypot(dx, dz)
  const sp = Math.min(max, d * 2.5)
  b.speed = sp
  if (d > 0.05 && sp > 0.15) {
    const nx = b.x + (dx / d) * sp * dt, nz = b.z + (dz / d) * sp * dt
    // 벽 속에 끼어 있으면(서로 밀치다 들어갔을 때) 그대로 빠져나온다
    if (!walled || !blocked(nx, nz) || blocked(b.x, b.z)) { b.x = nx; b.z = nz }
    else if (!blocked(nx, b.z)) b.x = nx
    else if (!blocked(b.x, nz)) b.z = nz
    else {
      // 둥근 벽 모서리에 끼면 가로·세로로는 못 빠져나온다: 가려는 쪽에서 조금씩 비껴 가며 벽을 타고 돈다
      const a0 = Math.atan2(dx, dz), st = Math.max(sp * dt, 0.03)
      for (const da of [0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) {
        const ax = b.x + Math.sin(a0 + da) * st, az = b.z + Math.cos(a0 + da) * st
        if (!blocked(ax, az)) { b.x = ax; b.z = az; break }
      }
    }
    b.facing += wrap(Math.atan2(dx, dz) - b.facing) * Math.min(1, dt * 7)
    b.phase += sp * dt * 2.4
  } else b.speed = 0
  return d
}

let strayToastT = -99
/** 이 맵에 얼음벽이 있는가 (있을 때만 길 찾기를 한다) */
let walled = false

/** 둘 사이가 벽에 막혔는가 */
function walledOff(ax: number, az: number, bx: number, bz: number) {
  for (let k = 1; k <= 5; k++) if (blocked(ax + ((bx - ax) * k) / 6, az + ((bz - az) * k) / 6)) return true
  return false
}
/** 벽 너머의 주인공에게 가는 길: 주인공이 지나온 자국 가운데 지금 보이는 가장 앞선 곳 */
function viaTrail(b: Buddy): P2 | null {
  const t = world.trail
  for (let i = t.length - 1; i >= 0; i--) {
    if (Math.hypot(t[i][0] - b.x, t[i][1] - b.z) < 30 && !walledOff(b.x, b.z, t[i][0], t[i][1])) return t[i]
  }
  return null
}

// ── 벽 사이 길 찾기: 주인공에게서 번져 나간 거리 지도를 따라 내려오면 벽을 돌아 주인공에게 닿는다 ──
const NAV = 2, NN = 128, NAV_FAR = 30000
let navOf: unknown = null, navT = 0
const navFree = new Uint8Array(NN * NN), navDist = new Int16Array(NN * NN), navQ = new Int32Array(NN * NN)
const navC = (v: number) => Math.max(0, Math.min(NN - 1, Math.round(v / NAV) + NN / 2)), navW = (c: number) => (c - NN / 2) * NAV
/** 주인공이 있는 칸에서부터 거리를 번지게 한다 (맵이 바뀌면 빈칸 지도부터 새로 만든다) */
function navFlood() {
  if (navOf !== map()) {
    navOf = map()
    for (let i = 0; i < NN; i++) for (let j = 0; j < NN; j++) navFree[i * NN + j] = blocked(navW(i), navW(j)) ? 0 : 1
  }
  navDist.fill(NAV_FAR)
  let start = navC(P.x) * NN + navC(P.z)
  if (!navFree[start]) {
    // 주인공이 벽에 바짝 붙어 있으면 옆 칸에서 시작한다
    for (const o of [1, -1, NN, -NN, NN + 1, NN - 1, -NN + 1, -NN - 1]) if (navFree[start + o]) { start += o; break }
  }
  let head = 0, tail = 0
  navQ[tail++] = start; navDist[start] = 0
  while (head < tail) {
    const k = navQ[head++], dk = navDist[k]
    if (dk > 90) continue
    const i = (k / NN) | 0, j = k % NN
    if (i > 0 && navFree[k - NN] && navDist[k - NN] > dk + 1) { navDist[k - NN] = dk + 1; navQ[tail++] = k - NN }
    if (i < NN - 1 && navFree[k + NN] && navDist[k + NN] > dk + 1) { navDist[k + NN] = dk + 1; navQ[tail++] = k + NN }
    if (j > 0 && navFree[k - 1] && navDist[k - 1] > dk + 1) { navDist[k - 1] = dk + 1; navQ[tail++] = k - 1 }
    if (j < NN - 1 && navFree[k + 1] && navDist[k + 1] > dk + 1) { navDist[k + 1] = dk + 1; navQ[tail++] = k + 1 }
  }
}
/** 벽을 돌아 주인공에게 가는 길 위의 다음 자리 (곧장 보이는 데까지 몇 칸 앞을 본다). 길이 없으면 null */
function navNext(b: Buddy): P2 | null {
  let i = navC(b.x), j = navC(b.z)
  if (navDist[i * NN + j] >= NAV_FAR) {
    // 벽 칸에 걸쳐 있으면 닿을 수 있는 가장 가까운 옆 칸부터
    let best = NAV_FAR, bi = -1, bj = -1
    for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) {
      const u = i + a, v = j + c
      if (u < 0 || v < 0 || u >= NN || v >= NN) continue
      const dd = navDist[u * NN + v]
      if (dd < best && !walledOff(b.x, b.z, navW(u), navW(v))) { best = dd; bi = u; bj = v }
    }
    if (bi < 0) return null
    i = bi; j = bj
  }
  // 지금 선 칸의 한가운데조차 곧장 안 보이면(모서리에 걸쳐 있다) 거기부터 간다
  let out: P2 | null = null
  const ci = navW(i), cj = navW(j)
  for (let n = 0; n < 5; n++) {
    const k = i * NN + j
    let best = navDist[k], ni = i, nj = j
    if (i > 0 && navDist[k - NN] < best) { best = navDist[k - NN]; ni = i - 1; nj = j }
    if (i < NN - 1 && navDist[k + NN] < best) { best = navDist[k + NN]; ni = i + 1; nj = j }
    if (j > 0 && navDist[k - 1] < best) { best = navDist[k - 1]; ni = i; nj = j - 1 }
    if (j < NN - 1 && navDist[k + 1] < best) { ni = i; nj = j + 1 }
    if (ni === i && nj === j) break
    if (walledOff(b.x, b.z, navW(ni), navW(nj))) { if (!out && Math.hypot(ci - b.x, cj - b.z) > 0.4) out = [ci, cj]; if (out) break }
    i = ni; j = nj; out = [navW(i), navW(j)]
  }
  return out
}

/** 추위에 몸이 굳은 정도: 걷고 헤엄치는 빠르기에 곱한다 */
const chill = () => (!stage().cold || world.warm >= 70 ? 1 : world.warm >= 40 ? 0.85 : world.warm >= 10 ? 0.7 : 0.45)

function updateBuddies(dt: number) {
  const fwdX = Math.sin(P.facing), fwdZ = Math.cos(P.facing)
  let rank = 0
  // 무리가 클수록 조금 더 뒤에 뭉친다
  const back = 1.1 + 0.85 * Math.sqrt(world.buddies.filter(inFlock).length)
  let ice: P2 | null = null
  huddleT = Math.max(0, huddleT - dt); world.fed = Math.max(0, world.fed - dt)
  // 멈춰 있으면 곁으로 모여든다 (추우면 더 바짝). 울음을 들어도 모여든다
  const tight = P.speed < 0.6 ? (stage().cold ? 0.55 : 0.8) : huddleT > 0 ? 0.7 : 1
  // 좁은 길: 양옆이 벽이면 주인공이 지나온 자국을 따라 한 줄로 선다
  const sx = Math.cos(P.facing), sz = -Math.sin(P.facing)
  const narrow = walled && (blocked(P.x + sx * 7, P.z + sz * 7) || blocked(P.x - sx * 7, P.z - sz * 7))
  if (walled && (navT -= dt) <= 0) { navT = 0.3; navFlood() }
  for (const b of world.buddies) {
    if (b.state === 'dead') continue
    b.t += dt
    b.ping = Math.max(0, b.ping - dt)
    b.boost = Math.max(0, b.boost - dt)
    b.cheer = Math.max(0, b.cheer - dt)
    b.cry = Math.max(0, b.cry - dt)
    const th = height(b.x, b.z)
    b.wet = th < -FLOAT
    const d = dist(b, P)

    if (b.state === 'follow') {
      // 줄을 서지 않는다: 주인공 뒤에 둥글게 뭉쳐서, 저마다 조금씩 어슬렁거리며 따라온다
      const r = 0.85 * Math.sqrt(rank + 0.5) * tight, ang = rank * 2.4 + b.i
      rank++
      const ox = Math.cos(ang) * r + Math.sin(world.time * 0.31 + b.i * 1.7) * 0.4
      const oz = Math.sin(ang) * r + Math.cos(world.time * 0.27 + b.i * 2.3) * 0.4
      let tx = P.x - fwdX * (back + oz) + fwdZ * ox, tz = P.z - fwdZ * (back + oz) - fwdX * ox
      // 주인공이 얼음 위에 서 있으면 무리도 물 밖으로 올라와 곁에 모인다
      if (!P.swimming && P.y > 0.3 && height(tx, tz) < -0.2) {
        const [ix, iz] = ice ?? (ice = nearestIce(P.x, P.z))
        for (const k of [0.4, 0.7, 0.95]) {
          const ax = tx + (ix - tx) * k, az = tz + (iz - tz) * k
          if (height(ax, az) > 0.3 || k > 0.9) { tx = ax; tz = az; break }
        }
      }
      if (narrow && P.speed > 0.6) {
        const k = world.trail.length - 2 - Math.floor(rank * 0.8)
        if (k >= 0) [tx, tz] = world.trail[k]
      }
      // 벽 너머에 있으면 주인공이 지나온 길을 따라온다
      // (자국이 안 보여도 길 지도를 따라 벽을 돌아온다: 벽 뒤에 갇혀 서 있지 않는다)
      // 한번 돌아가기 시작하면 모서리를 다 돌 때까지 잠깐 이어 간다 (곧장 가려다 모서리에 걸려 제자리에서 떨지 않는다)
      if (walled) {
        const off = walledOff(b.x, b.z, tx, tz)
        if (off) b.nav = 0.9
        if (b.nav > 0) { b.nav -= dt; const v = navNext(b) ?? (off ? viaTrail(b) : null); if (v) [tx, tz] = v }
      }
      // 가끔 제자리에서 폴짝 뛴다 (가만히 서 있을 때)
      if (b.cheer <= 0 && P.speed < 0.6 && !b.wet && Math.random() < dt * 0.03) b.cheer = 0.55
      // 몸이 식으면 동료부터 뒤처진다
      const max = (b.wet ? 9.5 : P.sliding ? 12 : 4.2) * (b.boost > 0 ? 1.35 : 1) * (stage().cold && world.warm < 40 ? 0.8 : 1) * (world.fed > 0 ? 1.2 : 1) * (d > 10 ? 1.25 : 1)
      if (P.speed < 0.6 && Math.hypot(tx - b.x, tz - b.z) < 1.1 && !b.wet) {
        // 멈춰 있을 때는 제자리에서 저마다 두리번거린다 (가끔 주인공을 본다)
        b.speed = 0
        const look = Math.sin(world.time * 0.23 + b.i * 1.9) > 0.55 ? Math.atan2(P.x - b.x, P.z - b.z) : b.i * 2.1 + Math.sin(world.time * 0.4 + b.i * 3.3) * 1.2
        b.facing += wrap(look - b.facing) * Math.min(1, dt * 2)
      } else {
        moveBuddy(b, tx, tz, max, dt)
        // 제자리에 거의 다 왔으면 주인공이 가는 쪽으로 몸을 맞춘다 (저마다 다른 쪽을 보며 떨지 않는다)
        if (P.speed > 1 && Math.hypot(tx - b.x, tz - b.z) < 1.5) b.facing += wrap(P.facing - b.facing) * Math.min(1, dt * 4)
      }
      // 울음을 듣고 달려오는 중(8초)에는 봐준다. 듣는 거리(40)보다 멀어져야 뒤처진 것이다.
      if (d > stage().leash && b.t > 8 && world.fed <= 0) {
        setStray(b, false)
        if (world.time - strayToastT > 6) { strayToastT = world.time; sfx.stray(); toast('동료가 뒤처졌다', '너무 빨리 가면 무리가 흩어진다. 울음소리로 부르자') }
      }
    } else if (b.swept) {
      b.speed = 9 // 눈사태에 떠밀려 내려가는 중 (updateAvalanche 가 옮긴다)
    } else {
      if (b.flee) {
        const left = moveBuddy(b, b.flee[0], b.flee[1], b.wet ? (b.panic ? 14 : 9.5) : 4.2, dt)
        if (left < 1.2 || (!b.wet && !b.panic)) { b.flee = null; b.panic = false }
      } else {
        b.speed = 0
        if (b.wet && b.state !== 'lost') b.flee = nearestIce(b.x, b.z)
        // 두리번거린다
        b.facing += Math.sin(world.time * 0.7 + b.i) * dt * 0.8
      }
      // 빠르게 미끄러지며 스칠 때는 조금 멀어도 낚아챈다
      const swoop = P.sliding && P.speed > 6
      if (b.state === 'lost' && d < (swoop ? 5 : 3.5)) {
        join(b)
        toast(swoop ? `낚아챘다! (${foundN()}/${cast().length})` : `동료를 찾았다! (${foundN()}/${cast().length})`)
      } else if (b.state === 'stray' && !b.panic && d < 8) join(b)
      else if (b.state === 'missing' && d < 5) { join(b); sfx.found(); toast('사라졌던 동료를 찾았다!') }
      else if (b.state === 'stray' && b.t > 45) {
        b.state = 'missing'; b.t = 0
        sfx.stray()
        toast('동료 하나가 보이지 않는다', '울음소리로 대답을 들어 보자')
      }
    }
  }
  // 서로 겹치지 않게 밀어낸다
  const bs = world.buddies
  for (let i = 0; i < bs.length; i++) {
    const a = bs[i]
    if (a.state === 'dead' || a.state === 'lost') continue
    for (let j = i + 1; j < bs.length; j++) {
      const c = bs[j]
      if (c.state === 'dead' || c.state === 'lost') continue
      const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz)
      if (d < 0.7 && d > 0.001) {
        const k = ((0.7 - d) / d) * 0.5
        // 벽 속으로는 밀려 들어가지 않는다
        if (!walled || !blocked(a.x - dx * k, a.z - dz * k)) { a.x -= dx * k; a.z -= dz * k }
        if (!walled || !blocked(c.x + dx * k, c.z + dz * k)) { c.x += dx * k; c.z += dz * k }
      }
    }
    const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz)
    if (d < 0.75 && d > 0.001) {
      const nx = a.x + (dx / d) * (0.75 - d), nz = a.z + (dz / d) * (0.75 - d)
      if (!walled || !blocked(nx, nz)) { a.x = nx; a.z = nz }
    }
  }
  // 높이와 자세
  const roofs = !!map().shelves?.length
  for (const b of bs) {
    if (b.state === 'dead') continue
    // 움직이는 유빙 위에 서 있으면 함께 실려 간다
    const fl = dynAt(b.x, b.z)
    if (fl && height(b.x, b.z) > 0.2) { b.x += fl.dx; b.z += fl.dz }
    const th = height(b.x, b.z)
    b.wet = th < -FLOAT
    if (b.wet && b.state !== 'lost') {
      // 물살에 떠밀린다
      const [cx, cz] = flow(b.x, b.y, b.z, world.time)
      if (cx || cz) { const nx = b.x + cx * dt, nz = b.z + cz * dt; if (!blocked(nx, nz)) { b.x = nx; b.z = nz } }
    }
    if (b.wet) {
      // 무리는 주인공이 잠수하면 얕게 따라 잠수한다
      let want = inFlock(b) && P.swimming ? Math.max(th + 0.4, Math.min(SURF, P.y - 0.5 + (b.i % 3) * 0.35)) : SURF
      // 얼음 지붕 밑에서는 동료도 지붕 아래로 잠수한다 (얼음 속에 박혀 보이지 않게). 지붕에 닿기 조금 전부터 내려간다
      const ahead = 1.4 + Math.min(2.4, b.speed * 0.3)
      const roofed = roofs && (shelfAt(b.x, b.z) || shelfAt(b.x + Math.sin(b.facing) * ahead, b.z + Math.cos(b.facing) * ahead)
        || shelfAt(b.x + 1.4, b.z) || shelfAt(b.x - 1.4, b.z) || shelfAt(b.x, b.z + 1.4) || shelfAt(b.x, b.z - 1.4))
      if (roofed) want = Math.max(th + 0.4, Math.min(want, ROOF - 0.15 - (b.i % 3) * 0.3))
      const dy = (want - b.y) * Math.min(1, dt * (roofed ? 12 : 4))
      b.y += dy
      b.tilt += (Math.max(-1, Math.min(1, Math.atan2(dy / dt, Math.max(b.speed, 3)))) - b.tilt) * Math.min(1, dt * 5)
      b.pose = 'swim'
    } else {
      b.y = b.y < th - 0.3 ? b.y + (th - b.y) * Math.min(1, dt * 12) : th
      b.tilt = 0
      b.pose = b.speed > 4.6 ? 'slide' : 'walk'
    }
  }
}

// ───────── 표범물범 ─────────

/** 그 사냥꾼의 설정: 도는 길, 남쪽 한계선, 쫓는 속도 */
const cfg = (s: Seal) => (s.kind === 'orca' ? stage().orca : stage().seals)!
const lim = (s: Seal) => (s.kind === 'orca' ? stage().orca?.limit : stage().seals?.limit) ?? 999
/** 범고래는 훨씬 멀리서 알아채고 한입이 크지만, 몸이 커서 방향을 느리게 튼다 (옆으로 꺾으면 따돌린다) */
const SEE = { seal: 23, orca: 32 }, BITE = { seal: 1.5, orca: 2.6 }, TURN = { seal: 5, orca: 1.5 }

function sealPrey(s: Seal): Target[] {
  const list: Target[] = []
  if (P.swimming && P.z > lim(s) && P.invuln <= 0) list.push(P)
  for (const b of world.buddies) if (b.state !== 'dead' && b.state !== 'lost' && b.wet && b.z > lim(s)) list.push(b)
  return list
}

function sealMove(s: Seal, tx: number, tz: number, sp: number, dt: number) {
  let dx = tx - s.x, dz = tz - s.z
  const d = Math.hypot(dx, dz) || 1
  if (s.kind === 'orca') {
    // 범고래는 보는 쪽으로만 나아간다: 방향을 다 틀 때까지 크게 돈다
    s.facing += wrap(Math.atan2(dx, dz) - s.facing) * Math.min(1, dt * TURN.orca)
    dx = Math.sin(s.facing) * d; dz = Math.cos(s.facing) * d
  }
  const ok = (x: number, z: number) => height(x, z) < -1.4 && z > lim(s) - 4 && !shelfAt(x, z)
  const nx = s.x + (dx / d) * sp * dt, nz = s.z + (dz / d) * sp * dt
  // 얼음에 막히면 옆으로 미끄러져 돈다
  if (ok(nx, nz)) { s.x = nx; s.z = nz }
  else if (ok(nx, s.z)) s.x = nx
  else if (ok(s.x, nz)) s.z = nz
  else { s.x += (dz / d) * sp * dt; s.z -= (dx / d) * sp * dt }
  if (s.kind !== 'orca') s.facing += wrap(Math.atan2(dx, dz) - s.facing) * Math.min(1, dt * TURN.seal)
  s.phase += sp * dt * 0.9
  s.speed = sp
  return d
}

function sealCatch(s: Seal, t: Target) {
  // 한 번 덮치고 나면 두 마리 모두 한동안 조용해진다 (다시 모일 틈)
  for (const o of world.seals) { o.mode = 'rest'; o.t = o === s ? 8 : 5; o.target = null; o.stalk = 0; o.dashT = 0 }
  sfx.hurt()
  if (t === P) {
    // 주인공이 잡히면 목숨이 하나 준다. 다 떨어지면 게임 오버: "새로 시작하기" 창이 뜨고 이 판은 끝난다
    const lives = useGame.getState().lives - 1
    if (lives <= 0) { useGame.setState({ lives: 0, status: 'over', why: s.kind }); return }
    useGame.setState({ lives })
    const n = scatter(P, 2)
    toast(`${s.kind === 'orca' ? '범고래' : '표범물범'}에게 잡혔다 (남은 목숨 ${lives})`, n ? `놀란 동료 ${n}마리가 흩어졌다` : '얼음 위에서 정신을 차렸다')
    placeAt(P.safe)
    P.invuln = 3
    return
  }
  const b = t as Buddy
  if (inFlock(b)) {
    const n = scatter(b, 2, b)
    toast('무리가 흩어졌다!', `${n}마리가 달아났다. 유빙에 올라 울음소리로 다시 모으자`)
  } else {
    // 혼자 떨어진 동료는 죽지 않는다: 겁에 질려 가까운 얼음으로 달아나 숨는다 (실종 → 울음소리로 다시 찾아야 한다)
    setStray(b, true)
    b.state = 'missing'
    sfx.sad()
    toast('동료가 멀리 달아났다', '겁먹고 얼음 위에 숨었다. 울음소리로 찾아서 데려오자')
  }
}

function updateSeal(s: Seal, dt: number) {
  if (!(s.kind === 'orca' ? stage().orca : stage().seals)) return // 이 스테이지에는 나오지 않는다
  s.y = -0.7 + Math.sin(world.time * 1.3) * 0.15
  if (s.mode === 'rest') {
    s.t -= dt
    s.speed *= 1 - Math.min(1, dt * 2)
    s.phase += dt * 0.6
    if (s.t <= 0) s.mode = 'patrol'
    return
  }
  const prey = sealPrey(s)
  if (s.mode === 'patrol') {
    const path = cfg(s).path
    const [tx, tz] = path[s.wp]
    if (sealMove(s, tx, tz, 5, dt) < 2) s.wp = (s.wp + 1) % path.length
    // 혼자 떨어진 동료를 먼저 노린다
    const near = prey.filter((t) => dist(t, s) < SEE[s.kind]).sort((a, b) => dist(a, s) - (a !== P && !inFlock(a as Buddy) ? 8 : 0) - dist(b, s) + (b !== P && !inFlock(b as Buddy) ? 8 : 0))[0]
    if (near) {
      s.mode = 'chase'; s.target = near; s.lostT = 0
      if (warnCd <= 0) {
        warnCd = 8
        if (s.kind === 'orca') sfx.danger(); else sfx.growl()
        if (s.kind === 'orca') toast('검은 지느러미!', '범고래는 방향을 느리게 튼다. 옆으로 꺾어 유빙으로!')
        else toast('표범물범이다!', '가까운 유빙 위로 올라가자')
      }
    }
    return
  }
  // 쫓는 중
  const t = s.target
  if (!t || !prey.includes(t) || dist(t, s) > 34) {
    s.lostT += dt
    s.speed = 2
    s.phase += dt * 2
    // 놓치면 다른 먹잇감을 찾거나 포기한다
    const other = prey.filter((o) => dist(o, s) < 14)[0]
    if (other) { s.target = other; s.lostT = 0 }
    else if (s.lostT > 2) { s.mode = 'rest'; s.t = 1.5; s.target = null }
    return
  }
  s.lostT = 0
  if (s.kind === 'seal') {
    // 짧은 돌진: 놓치면 지쳐서 쉰다
    if (s.dashT > 0) {
      s.dashT -= dt
      if (sealMove(s, t.x, t.z, cfg(s).chase * 1.25, dt) < BITE.seal) sealCatch(s, t)
      else if (s.dashT <= 0) { s.mode = 'rest'; s.t = 3; s.target = null }
      return
    }
    // 무리가 모여 있으면 바로 덮치지 않는다: 둘레를 돌며 떨어진 동료를 찾고, 참다못해 돌진한다
    let near = 0
    for (const b of world.buddies) if (inFlock(b) && b.wet && dist(b, t) < 7) near++
    const guarded = (t === P || inFlock(t as Buddy)) && near >= 3
    if (guarded && dist(t, s) < 16) {
      const lone = prey.find((o) => o !== P && !inFlock(o as Buddy) && dist(o, s) < 30)
      if (lone) { s.target = lone; s.stalk = 0; return }
      s.stalk += dt
      const a = Math.atan2(s.x - t.x, s.z - t.z) + 0.7
      sealMove(s, t.x + Math.sin(a) * 12, t.z + Math.cos(a) * 12, 6.5, dt)
      // 물범마다 성격이 다르다: 한 마리는 오래 참고, 한 마리는 금방 달려든다
      if (s.stalk > (s.start === 0 ? 5 : 2.8)) { s.stalk = 0; s.dashT = 1.6; sfx.growl() }
      return
    }
  }
  if (sealMove(s, t.x, t.z, cfg(s).chase, dt) < BITE[s.kind]) sealCatch(s, t)
}

function updateRival(r: Rival, dt: number) {
  r.phase += dt * (2 + r.speed * 0.5)
  stolenCd -= dt
  let tx = r.hx, tz = r.hz, ty = -1.5, sp = 1.6
  if (r.rest > 0) r.rest -= dt
  else {
    // 집 근처에서 가장 가까운 물고기를 고른다
    if (r.target < 0 || !world.fishes[r.target].on) {
      r.target = -1
      let best = 45
      world.fishes.forEach((f, i) => {
        const d = Math.hypot(f.x - r.hx, f.z - r.hz)
        if (f.on && d < best) { best = d; r.target = i }
      })
    }
    const f = world.fishes[r.target]
    if (f) {
      tx = f.x; tz = f.z; ty = f.y; sp = 5.2
      if (Math.hypot(f.x - r.x, f.y - r.y, f.z - r.z) < 1.1) {
        f.on = false; f.wait = 25
        r.target = -1; r.rest = 9 + Math.random() * 5
        if (stolenCd <= 0 && Math.hypot(P.x - r.x, P.z - r.z) < 26) {
          stolenCd = 30
          sfx.steal()
          toast('물범이 물고기를 채 갔다', '해치지는 않지만, 먼저 잡지 않으면 빼앗긴다')
        }
      }
    }
  }
  const dx = tx - r.x, dz = tz - r.z, d = Math.hypot(dx, dz)
  r.speed = d > 0.5 ? sp : 0
  if (d > 0.5) {
    r.x += (dx / d) * sp * dt; r.z += (dz / d) * sp * dt
    r.facing += wrap(Math.atan2(dx, dz) - r.facing) * Math.min(1, dt * 4)
  }
  r.y += (Math.min(ty, -0.9) - r.y) * Math.min(1, dt * 1.5)
}

/** 물고기가 놀라는 거리, 달아나는 빠르기, 떼에서 벗어날 수 있는 거리 */
const FLEE_R = 5, FLEE_SPEED = 3, FLEE_MAX = 1.8

function updateFish(dt: number) {
  for (const f of world.fishes) {
    if (!f.on) { if ((f.wait -= dt) <= 0) f.on = true; continue }
    // 쫓아오는 것(펭귄, 먹이 경쟁자 물범)이 가까우면 놀라서 달아난다.
    // 떼에서 멀리는 못 가니(FLEE_MAX) 끝까지 쫓으면 잡힌다.
    let ax = 0, ay = 0, az = 0, near = 0
    const hunters: { x: number; y: number; z: number }[] = P.swimming ? [P, ...world.rivals] : world.rivals
    for (const h of hunters) {
      const dx = f.x - h.x, dy = f.y - h.y, dz = f.z - h.z, d = Math.hypot(dx, dy, dz)
      if (d > FLEE_R || d < 0.01) continue
      const k = 1 - d / FLEE_R
      ax += (dx / d) * k; ay += (dy / d) * k * 0.5; az += (dz / d) * k
      near = Math.max(near, k)
    }
    f.scare += ((near > 0 ? 1 : 0) - f.scare) * Math.min(1, dt * (near > 0 ? 8 : 1.5))
    // 빠른 물고기와 황금 물고기는 더 멀리, 더 빨리 달아난다
    const quick = f.kind ? 1.8 : 1, far = FLEE_MAX * (f.kind ? 1.7 : 1)
    if (near > 0) {
      const al = Math.hypot(ax, ay, az) || 1
      f.ox += (ax / al) * FLEE_SPEED * quick * dt; f.oy += (ay / al) * FLEE_SPEED * quick * dt; f.oz += (az / al) * FLEE_SPEED * quick * dt
      const ol = Math.hypot(f.ox, f.oy, f.oz)
      if (ol > far) { f.ox *= far / ol; f.oy *= far / ol; f.oz *= far / ol }
    } else {
      const back = Math.max(0, 1 - dt * 0.8)
      f.ox *= back; f.oy *= back; f.oz *= back
    }
    f.a += dt * (0.5 + f.r * 0.08) * (1 + f.scare * 0.45) * (f.kind === 1 ? 1.5 : 1)
    const px = f.x, pz = f.z
    f.x = f.sx + Math.cos(f.a) * f.r + f.ox; f.z = f.sz + Math.sin(f.a) * f.r + f.oz
    f.y = Math.min(-0.8, Math.max(height(f.x, f.z) + 0.5, f.sy + Math.sin(f.a * 2 + f.r) * 0.8 + f.oy))
    // 실제로 움직인 쪽을 본다 (달아날 때 몸을 홱 돌린다)
    if (Math.hypot(f.x - px, f.z - pz) > 1e-4) f.facing += wrap(Math.atan2(f.x - px, f.z - pz) - f.facing) * Math.min(1, dt * 10)
    if (P.swimming && Math.hypot(P.x - f.x, P.y - f.y, P.z - f.z) < 1.5) {
      f.on = false; f.wait = 25
      world.fish++
      sfx.eat()
      // 잡으면 신나서 한 바퀴 돈다
      P.flip = 1; P.flipDir = 1; burst(f)
      useGame.setState({ fish: world.fish })
      // 먹이는 무리의 기운이 된다: 한동안 지치지 않고, 추울 때는 몸이 녹고, 가까이서 헤매던 동료 하나가 돌아온다
      world.fed = Math.max(world.fed, 6)
      // 곁에 있던 동료 둘이 받아먹고 폴짝 뛴다
      world.buddies.filter((b) => inFlock(b) && dist(b, P) < 9).sort((a, b) => dist(a, P) - dist(b, P)).slice(0, 2).forEach((b, k) => { b.cheer = 0.7 + k * 0.2; burst(b) })
      if (stage().cold) world.warm = Math.min(100, world.warm + 10)
      const back = world.buddies.filter((b) => b.state === 'stray' && !b.panic && !b.swept && dist(b, P) < 45).sort((a, b) => dist(a, P) - dist(b, P))[0]
      if (back) join(back)
      const g = mission()?.goal
      if (f.kind === 2) { saveGold(world.stage); sfx.found(); toast('황금 물고기를 잡았다!', '이 바다에 한 마리뿐인 물고기', true) }
      else if (g?.type === 'FISH' && world.fish < g.count) toast(`물고기를 잡았다 (${world.fish}/${g.count})`)
    }
  }
}

// ───────── 날씨와 체온 ─────────

/** 그 자리가 바람을 막아 주는 쉼터인가 */
const sheltered = (x: number, z: number) => (stage().shelters ?? []).some(([sx, sz, r]) => Math.hypot(x - sx, z - sz) < r)

function updateWeather(dt: number) {
  const st = stage()
  // 눈보라는 22초마다 8초씩 몰아친다
  const blow = st.gusts && world.time % 22 > 13
  world.gust += ((blow ? 1 : 0) - world.gust) * Math.min(1, dt * 1.2)
  if (blow && !gustToast) { gustToast = true; toast('눈보라가 몰아친다', st.cold ? '동료 곁에 붙거나 바위 뒤에서 버티자' : '앞이 안 보인다. 울음소리로 무리를 모으자') }
  if (!st.cold) return
  // 체온: 혼자 바람을 맞으면 식고, 동료가 곁에 많을수록 덜 식는다. 멈춰서 모여 있거나 바위 뒤에 있으면 다시 오른다.
  let near = 0
  for (const b of world.buddies) if (inFlock(b) && dist(b, P) < 7) near++
  let d = -st.cold * (1 + world.gust * 0.8) * (1 - Math.min(0.8, near * 0.06))
  if (P.swimming) d = -st.cold * 3 // 찬물에 빠지면 훨씬 빨리 식는다
  else if (sheltered(P.x, P.z)) d = 14
  else if (P.speed < 1 && near >= 3) d = 6 + near * 0.4
  world.warm = Math.max(0, Math.min(100, world.warm + d * dt))
  const lv = world.warm >= 70 ? 3 : world.warm >= 40 ? 2 : world.warm >= 10 ? 1 : 0
  if (lv < coldToast) {
    sfx.stray()
    toast(['몸이 얼어붙는다', '너무 춥다', '몸이 식어 간다'][lv], '멈춰서 동료들과 모여 있거나 바위 뒤로 가면 따뜻해진다')
  }
  coldToast = lv
}

// ───────── 눈사태 ─────────

/** 눈사태: 썰매 길 꼭대기에서 끝까지 쓸고 내려온다. 쉼터(바위 뒤)에 있으면 지나간다 */
function updateAvalanche(dt: number) {
  const a = world.aval, av = stage().avalanche!, r = map().run!
  if (a.done) return
  if (!a.on) {
    // 길에 들어서고 조금 뒤에 무너지기 시작한다
    if (P.x > r.x0 + 6) a.t += dt
    if (a.t > av.delay) { a.on = true; sfx.danger(); toast('눈사태다!', '미끄러져 내려가라. 바위 뒤에 숨으면 지나간다', true) }
    return
  }
  a.x += av.speed * dt
  const inRun = (x: number, z: number) => x > r.x0 - 30 && x < r.x1 + 6 && Math.abs(z - runZ(r, x)) < r.half + 14
  for (const b of world.buddies) {
    if (b.off || b.state === 'dead') continue
    if (!b.swept && b.x < a.x && inRun(b.x, b.z) && !sheltered(b.x, b.z)) {
      b.swept = true
      if (b.state === 'follow') { setStray(b, true); b.flee = null }
    }
    // 휩쓸린 동료는 눈과 함께 길 끝까지 떠밀려 간다 (다치지 않는다)
    if (b.swept) { b.x = Math.min(r.x1 + 4, a.x + 1.5 + (b.i % 5)); b.z += (runZ(r, b.x) + ((b.i % 7) - 3) * 1.6 - b.z) * Math.min(1, dt * 3) }
  }
  if (P.invuln <= 0 && P.x < a.x && inRun(P.x, P.z) && !sheltered(P.x, P.z)) {
    const lives = useGame.getState().lives - 1
    sfx.hurt()
    if (lives <= 0) { useGame.setState({ lives: 0, status: 'over', why: 'avalanche' }); return }
    useGame.setState({ lives })
    // 눈 속에서 빠져나와 조금 아래에서 다시 달린다
    const x = Math.min(r.x1 - 4, a.x + 22)
    placeAt([x, runZ(r, x)])
    P.invuln = 2.5
    toast(`눈사태에 휩쓸렸다 (남은 목숨 ${lives})`, '멈추지 말고 미끄러져 내려가자')
  }
  if (a.x > r.x1 + 12) {
    a.done = true; a.on = false
    let n = 0
    for (const b of world.buddies) if (b.swept) { b.swept = false; b.panic = false; if (b.state !== 'lost') n++ }
    toast('눈사태가 멎었다', n ? `휩쓸려 내려온 동료 ${n}마리가 길 끝에 있다` : undefined)
  }
}

// ───────── 한 스텝 ─────────

/** 방향키를 누르기 시작했을 때의 입력 방향 */
const steer = { on: false, x: 0, z: 0 }

export function step(dt: number) {
  if (useGame.getState().status !== 'playing') return
  world.time += dt
  if (world.party > 0) {
    // 골인: 조작을 멈추고 무리가 곁에 모여 함께 뛴다
    world.party += dt
    P.vx = P.vz = 0; P.speed = 0; P.sliding = false; P.pose = 'walk'
    // 모두 함께 울며 기뻐한다 (무리가 클수록 소리가 겹친다)
    partyCry -= dt
    if (partyCry <= 0) {
      const n = world.buddies.filter(inFlock).length
      partyCry = 0.12 + 0.5 / Math.sqrt(n + 1)
      sfx.answer(Math.floor(Math.random() * 6))
      const b = world.buddies.filter(inFlock)[Math.floor(Math.random() * Math.max(1, n))]
      if (b && b.cheer <= 0) b.cheer = 0.7
    }
    updateBuddies(dt)
    syncHud()
    // 마지막 스테이지는 큰 무리와 함께 오래 기뻐한다
    if (world.party > (world.stage === STAGES.length - 1 ? 8 : 3)) finish()
    return
  }
  const inp = readInput()
  const st = stage()
  rampCd -= dt; rockCd -= dt
  walled = !!map().walls?.length || !!map().rocks?.length
  const roofs = !!map().shelves?.length
  // 얼음벽은 넘지 못한다. 얼음 지붕은 충분히 잠수했을 때만 밑으로 지나간다
  const hit = (x: number, z: number) => (walled && iceWall(x, z)) || (roofs && shelfAt(x, z) && !(P.swimming && P.y <= ROOF + 0.2))
  // 움직이는 유빙·얇은 얼음: 주인공이 올라서 있으면 금이 간다
  tickFloes(world.time, dt, (d) => P.grounded && !P.swimming && Math.hypot(P.x - d.x, P.z - d.z) < d.r)
  if (P.grounded && !P.swimming) { const fl = dynAt(P.x, P.z); if (fl) { P.x += fl.dx; P.z += fl.dz } }
  const slow = chill()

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

  const depth = WATER - height(P.x, P.z)
  // 물에 들어가고 나오는 것은 따로 버튼이 없다: 깊어지면 뜨고, 얕아지면 걷는다
  if (!P.swimming && depth > FLOAT && P.y <= SURF + 0.05 && P.vy <= 0.5) {
    P.swimming = true; P.sliding = false
    sfx.splash(Math.min(1, 0.35 + Math.abs(P.vy) / 14 + P.speed / 30)) // 세게 뛰어들수록 풍덩
    if (P.vy < -4) P.vy = -5 // 뛰어들면 그 기세로 잠수한다
  }
  if (P.swimming && depth <= FLOAT - 0.1) P.swimming = false

  const prevY = P.y
  const wasGrounded = P.grounded
  let jumped = false
  P.buffer = inp.jumpPressed ? 0.15 : P.buffer - dt

  if (P.swimming) {
    // ── 물속: 날듯이 헤엄친다 ──
    // 수면에서는 느긋하게, 잠수하면 훨씬 빠르다. 입력을 놓으면 물살을 타고 미끄러지듯 느려진다.
    const deep = P.y < SURF - 0.5
    const top = (deep ? (inp.sprint ? MOVE.dash : MOVE.under) : MOVE.swim) * slow
    const acc = (len > 0.1 ? 15 : 3.5) * dt
    const dvx = mx * top - P.vx, dvz = mz * top - P.vz
    const d = Math.hypot(dvx, dvz)
    if (d <= acc) { P.vx = mx * top; P.vz = mz * top }
    else { P.vx += (dvx / d) * acc; P.vz += (dvz / d) * acc }
    if (len > 0.1) {
      const turn = wrap(Math.atan2(mx, mz) - P.facing) * Math.min(1, dt * 5)
      P.facing += turn
      // 방향을 틀면 몸이 그쪽으로 기운다
      P.bank += (Math.max(-0.9, Math.min(0.9, (turn / dt) * 0.35)) - P.bank) * Math.min(1, dt * 6)
      // 물속에서 좌우로 크게 틀면 그쪽으로 몸을 한 바퀴 굴린다 (잠깐 쉬었다가 또)
      const off = wrap(Math.atan2(mx, mz) - P.facing)
      if (deep && Math.abs(off) > 0.4 && P.flip <= 0 && P.rollCd <= 0 && P.speed > 3) {
        P.flip = 1; P.flipDir = off > 0 ? 1 : -1; P.rollCd = 1.0
        sfx.roll()
      }
    }

    // 잠수(누르고 있기) / 떠오르기. 숨이 다하면 저절로 떠오른다.
    const atTop = P.y > SURF - 0.3
    if (P.buffer > 0 && atTop) {
      // 수면에서 점프: 물 밖으로 솟구친다 (유빙에 뛰어오를 때)
      P.swimming = false
      P.vy = 8
      P.buffer = 0
      P.grounded = false; P.onTerrain = false
      jumped = true
      sfx.jump(); sfx.splash(0.45)
    } else {
      // 물속에서는 가만두면 그 깊이에 머문다. 수면 가까이에서만 저절로 떠오른다.
      // 버튼 없이 잠수한다: 힘껏 밀면(달리기) 저절로 물속으로 들어가 빠르게 헤엄치고, 힘을 빼면 수면으로 떠오른다.
      // 물고기가 가까우면 그 깊이로 맞춘다. 숨이 다하면 숨을 돌릴 때까지 수면에 머문다.
      if (P.air <= 0 && !P.gasp) { P.gasp = true; sfx.gasp() }
      else if (P.air > 35) P.gasp = false
      let goalY = SURF
      if (inp.sprint && len > 0.1 && !P.gasp) {
        goalY = -3
        let best = 9
        for (const f of world.fishes) {
          const fd = Math.hypot(f.x - P.x, f.z - P.z)
          if (f.on && fd < best) { best = fd; goalY = f.y }
        }
        goalY = Math.max(goalY, height(P.x, P.z) + 0.8)
      }
      const auto = Math.max(-MOVE.rise, Math.min(MOVE.rise, (goalY - P.y) * 2.5))
      // 직접 조작(잠수/떠오르기 버튼)이 있으면 그쪽이 우선이다
      const want = P.gasp ? MOVE.rise : inp.slide ? -MOVE.rise : inp.jump ? MOVE.rise : auto
      P.vy += (want - P.vy) * Math.min(1, dt * 5)
    }
  } else {
    // ── 얼음 위 ──
    P.sliding = inp.slide
    if (P.sliding) {
      // 배 미끄럼: 내리막에서는 중력이 밀어 주고, 평지에서는 발로 민다
      let sp = Math.hypot(P.vx, P.vz)
      if (P.onTerrain) {
        const [gx, gz] = gradient(P.x, P.z)
        P.vx -= gx * 20 * dt; P.vz -= gz * 20 * dt
        const f = 1 - 0.3 * dt
        P.vx *= f; P.vz *= f
      }
      if (len > 0.1) {
        sp = Math.hypot(P.vx, P.vz)
        // 발로 미는 힘은 약하다: 평지에서는 걷기보다 빠르지만, 오르막에서는 중력에 져서 뒤로 미끄러진다
        if (sp < MOVE.belly) { P.vx += mx * 5.5 * dt; P.vz += mz * 5.5 * dt }
        else {
          // 빠를 때는 방향만 튼다
          P.vx += mx * 9 * dt; P.vz += mz * 9 * dt
          const n = Math.hypot(P.vx, P.vz)
          P.vx *= sp / n; P.vz *= sp / n
        }
      }
      sp = Math.hypot(P.vx, P.vz)
      if (sp > MOVE.slideMax) { P.vx *= MOVE.slideMax / sp; P.vz *= MOVE.slideMax / sp }
      if (sp > 1) P.facing += wrap(Math.atan2(P.vx, P.vz) - P.facing) * Math.min(1, dt * 8)
      if (sp > 9 && P.onTerrain) events.add('slid')
      // 점프대: 빠르게 지나가면 솟구친다
      if (sp > 7 && P.onTerrain && rampCd <= 0 && rampAt(P.x, P.z)) {
        P.vy = 6.5 + sp * 0.3; P.vx *= 1.12; P.vz *= 1.12
        P.grounded = false; P.onTerrain = false; jumped = true; rampCd = 1.2
        P.flip = 1; P.flipDir = 1
        sfx.jump(); sfx.cheer()
        if (!rampToast) { rampToast = true; toast('점프대!', '배를 깔고 빠르게 지나가면 날아오른다') }
      }
    } else {
      const top = (inp.sprint ? MOVE.run : MOVE.walk) * (depth > 0.1 ? 0.8 : 1) * slow
      const acc = (P.grounded ? 40 : 12) * dt
      const dvx = mx * top - P.vx, dvz = mz * top - P.vz
      const d = Math.hypot(dvx, dvz)
      if (d <= acc) { P.vx = mx * top; P.vz = mz * top }
      else { P.vx += (dvx / d) * acc; P.vz += (dvz / d) * acc }
      if (len > 0.1) P.facing += wrap(Math.atan2(mx, mz) - P.facing) * Math.min(1, dt * 10)
      // 가파른 얼음벽은 걸어서 오르지 못한다 (물가에서는 봐준다: 물에서 얼음 위로 올라설 수 있어야 한다)
      if (P.onTerrain && P.y > 1.2) {
        const [gx, gz] = gradient(P.x, P.z)
        const s = Math.hypot(gx, gz)
        if (s > MOVE.slope) {
          const up = (P.vx * gx + P.vz * gz) / s
          if (up > 0) { P.vx -= (gx / s) * up; P.vz -= (gz / s) * up }
          P.vx -= (gx / s) * 50 * dt; P.vz -= (gz / s) * 50 * dt
        }
      }
    }
    // 점프 (코요테 타임 + 입력 버퍼)
    P.coyote = P.grounded ? 0.12 : P.coyote - dt
    if (P.buffer > 0 && P.coyote > 0 && !jumped) {
      P.vy = MOVE.jump
      P.coyote = 0; P.buffer = 0
      P.grounded = false; P.onTerrain = false
      jumped = true
      sfx.jump()
    }
    if (!P.grounded && !inp.jump && P.vy > 3) P.vy -= 30 * dt
    P.vy = Math.max(P.vy - GRAVITY * dt, -30)
  }

  // ── 이동 ──
  // 물살에 떠밀린다 (파도는 잠수하면 피할 수 있다)
  let [cx, cz] = P.swimming ? flow(P.x, P.y, P.z, world.time) : [0, 0]
  // 범고래가 지나가면 큰 물결이 인다: 수면 가까이 있으면 옆으로 떠밀린다
  const orca = world.seals[2]
  if (st.orca && P.swimming && P.y > -2 && orca.speed > 4) {
    const dx = P.x - orca.x, dz = P.z - orca.z, d = Math.hypot(dx, dz)
    if (d < 13 && d > 0.1) { const k = 4 * (1 - d / 13); cx += (dx / d) * k; cz += (dz / d) * k }
  }
  // 추억의 풍경: 숨은 자리에 올라서면 엽서가 남는다
  if (st.view && !world.viewGot && P.grounded && !P.swimming && Math.hypot(P.x - st.view.x, P.z - st.view.z) < 5) {
    world.viewGot = true
    addSet('penguin-cards', world.stage)
    sfx.found(); burst(P)
    toast('추억의 풍경을 찾았다', st.view.name, true)
  }
  let nx = Math.max(-BOUND, Math.min(BOUND, P.x + (P.vx + cx) * dt))
  let nz = Math.max(-BOUND, Math.min(BOUND, P.z + (P.vz + cz) * dt))
  // 얼음벽은 넘지 못한다: 벽을 따라 미끄러진다
  // (이미 벽 속에 끼어 있다면 막지 않는다: 그대로 걸어 나올 수 있다)
  if (hit(nx, nz) && !hit(P.x, P.z)) {
    if (!hit(nx, P.z)) { nz = P.z; P.vz = 0 }
    else if (!hit(P.x, nz)) { nx = P.x; P.vx = 0 }
    else { nx = P.x; nz = P.z; P.vx = P.vz = 0 }
  }
  // 바위: 둥근 겉을 따라 비켜 간다 (정면으로 박으면 속도를 잃는다)
  for (const [rx, rz, r] of map().rocks ?? []) {
    const dx = nx - rx, dz = nz - rz, d = Math.hypot(dx, dz), R = r + 0.5
    if (d >= R || d < 0.001) continue
    const ux = dx / d, uz = dz / d
    nx = rx + ux * R; nz = rz + uz * R
    const into = P.vx * ux + P.vz * uz
    if (into < 0) {
      P.vx -= ux * into; P.vz -= uz * into
      if (into < -6 && rockCd <= 0) { rockCd = 0.8; P.squash = 1; sfx.land(1) }
    }
  }
  P.x = nx; P.z = nz
  P.y += P.vy * dt
  const tr = world.trail, last = tr[tr.length - 1]
  if (!last || Math.hypot(P.x - last[0], P.z - last[1]) > 1.6) { tr.push([P.x, P.z]); if (tr.length > 90) tr.shift() }
  const th = height(P.x, P.z)
  P.grounded = false
  if (P.swimming) {
    P.onTerrain = false
    if (P.y > SURF) {
      if (P.vy > 4.5 && Math.hypot(P.vx, P.vz) > 6 && inp.jump) {
        // 빠르게 솟아오르면 그대로 수면을 뚫고 뛰어오른다 (펭귄의 돌고래 뛰기)
        P.swimming = false
        P.vy = 8
        sfx.splash(0.6)
      } else { P.y = SURF; P.vy = Math.min(P.vy, 0) }
    }
    if (P.y < th + 0.35) { P.y = th + 0.35; P.vy = Math.max(P.vy, 0) }
    // 얼음 지붕 밑에서는 떠오르지 못한다
    if (roofs && P.y > ROOF && shelfAt(P.x, P.z)) { P.y = ROOF; P.vy = Math.min(P.vy, 0) }
  } else if (P.y <= th + (P.onTerrain && !jumped ? 0.04 : 0)) {
    if (!wasGrounded && P.vy < -8) P.squash = 1
    P.vy = Math.max(-20, Math.min(12, (th - prevY) / dt))
    P.y = th
    P.grounded = true; P.onTerrain = true
    if (th > 0.4) P.safe = [P.x, P.z]
  } else P.onTerrain = false

  P.speed = Math.hypot(P.vx, P.vz)
  // 물 위로 뛰어올랐다가 다시 들어갈 때까지는 헤엄 자세를 유지한다
  P.pose = P.swimming || (!P.grounded && P.y < 3 && height(P.x, P.z) < -FLOAT) ? 'swim' : P.sliding ? 'slide' : 'walk'
  // 몸은 나아가는 방향을 향한다: 내려갈 땐 머리를 숙이고, 올라올 땐 든다
  const air = !P.swimming && !P.grounded && P.y < 3 && height(P.x, P.z) < -FLOAT
  P.tilt += ((P.swimming || air ? Math.max(-1.1, Math.min(1.1, Math.atan2(P.vy, Math.max(P.speed, 3)))) : 0) - P.tilt) * Math.min(1, dt * 7)
  if (!P.swimming) P.bank *= 1 - Math.min(1, dt * 6)
  else if (len <= 0.1) P.bank *= 1 - Math.min(1, dt * 3)
  P.phase += (P.swimming ? 3 + P.speed * 0.9 : P.sliding ? P.speed * 0.4 : P.grounded ? P.speed * 2.6 : 0) * dt
  P.invuln = Math.max(0, P.invuln - dt)
  P.squash = Math.max(0, P.squash - dt * 5)
  P.cheer = Math.max(0, P.cheer - dt); P.flip = Math.max(0, P.flip - dt * 1.6)
  if (P.flip <= 0) P.rollCd = Math.max(0, P.rollCd - dt)
  P.callT = Math.max(0, P.callT - dt); P.callCd -= dt
  // 숨: 물속에서 줄고, 수면이나 땅에서 금방 찬다
  const under = P.swimming && P.y < -0.9
  P.air = Math.max(0, Math.min(100, P.air + (under ? -100 / BREATH : 60) * dt))

  if (inp.call && P.callCd <= 0) call()
  if (world.ring.t < 1) world.ring.t += dt / 1.6

  updateWeather(dt)
  if (st.avalanche) updateAvalanche(dt)
  if (useGame.getState().status !== 'playing') return
  updateBuddies(dt)
  warnCd -= dt
  for (const s of world.seals) updateSeal(s, dt)
  for (const r of world.rivals) updateRival(r, dt)
  updateFish(dt)
  syncHud()

  if (goalMet()) completeMission()
  events.clear()
}
