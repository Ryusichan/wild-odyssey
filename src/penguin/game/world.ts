// 게임 시뮬레이션. React 와 무관한 순수 로직이며, 컴포넌트는 매 프레임 이 값을 읽어 그리기만 한다.
import { BOUND, WATER, gradient, height, nearestIce, northShore } from './terrain'
import {
  BUDDIES, CAMP_NORTH, CAMP_SOUTH, CHAPTERS, HAVEN_ZONE, NORTH_AT, SCHOOLS, SEAL_LIMIT, SEAL_PATH, SPAWN, STORY,
  type Group, type P2,
} from './story'
import { cam, readInput } from './input'
import { sfx } from './audio'
import { toast, useGame } from './store'
import { loadSave, writeSave } from './save'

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
  ...actor(SPAWN[0], SPAWN[1]),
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
  safe: [SPAWN[0], SPAWN[1]] as P2,
  // 연출용
  callT: 0, callCd: 0, squash: 0,
}

/**
 * 동료의 상태
 * lost: 아직 못 찾음 · follow: 무리와 함께 · stray: 이탈(뒤처짐/흩어짐) · missing: 실종(울음으로 찾아야 함) · dead: 사망
 */
export type BState = 'lost' | 'follow' | 'stray' | 'missing' | 'dead'
export interface Buddy extends Actor {
  i: number
  state: BState
  group: Group
  hear: number
  home: P2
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
  wet: boolean
}

type Target = typeof player | Buddy
const mkSeal = (wp: number) => ({ x: SEAL_PATH[wp][0], y: -0.7, z: SEAL_PATH[wp][1], facing: 0, phase: wp, speed: 0, mode: 'patrol' as 'patrol' | 'chase' | 'rest', wp, start: wp, target: null as Target | null, t: 0, lostT: 0 })
export type Seal = ReturnType<typeof mkSeal>
/** 먹이를 두고 다투는 물범: 펭귄은 건드리지 않고 물고기만 쫓아다니며 먹는다 */
const mkRival = (x: number, z: number, wait: number) => ({ x, y: -1.5, z, facing: 0, phase: 0, speed: 0, hx: x, hz: z, target: -1, rest: wait })
export type Rival = ReturnType<typeof mkRival>
let warnCd = 0
let stolenCd = 0

export const world = {
  time: 0,
  mission: 0,
  fish: 0,
  buddies: BUDDIES.map<Buddy>((b, i) => ({
    ...actor(b.x, b.z), i, state: 'lost', group: b.group, hear: b.hear, home: [b.x, b.z], scale: 0.78 + ((i * 37) % 10) / 50,
    t: 0, flee: null, panic: false, ping: 0, boost: 0, wet: false,
  })),
  /** 표범물범 두 마리가 바다 한가운데를 서로 반대편에서 돈다 */
  seals: [0, 3].map(mkSeal),
  rivals: [mkRival(-34, 4, 6), mkRival(30, 2, 11)],
  fishes: SCHOOLS.flatMap(([sx, sz, sy], s) =>
    [0, 1, 2, 3, 4, 5].map((i) => ({ sx, sz, sy, a: i * 1.05 + s, r: 2.5 + (i % 3) * 1.1, on: true, wait: 0, x: sx, y: sy, z: sz, facing: 0 })),
  ),
  /** 울음소리가 퍼져 나가는 고리 (0→1, 1 이상이면 꺼짐) */
  ring: { t: 1, x: 0, y: 0, z: 0 },
}

const P = player
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const dist = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z)
const inFlock = (b: Buddy) => b.state === 'follow'
const away = (b: Buddy) => b.state === 'stray' || b.state === 'missing'

// ───────── 이야기 진행 ─────────

const events = new Set<string>()

function save() {
  writeSave({
    v: 1,
    mission: world.mission,
    buddies: world.buddies.map((b) => (b.state === 'lost' ? 'l' : b.state === 'dead' ? 'd' : 'f')).join(''),
    fish: world.fish,
  })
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
  const m = STORY[i]
  if (m && !quiet) {
    if (i === 0 || STORY[i - 1].chapter !== m.chapter) toast(CHAPTERS[m.chapter], m.title, true)
    else toast(m.title, m.text)
  }
  save()
}

function completeMission() {
  sfx.done()
  if (STORY[world.mission].id === 'haven') {
    world.mission = STORY.length
    save()
    useGame.setState({ status: 'ending', mission: world.mission })
    return
  }
  startMission(world.mission + 1)
}

/** 엔딩 화면에서 "계속 둘러보기" */
export function continueStory() {
  useGame.setState({ status: 'playing' })
}

function goalMet() {
  const g = STORY[world.mission].goal
  const bs = world.buddies
  switch (g.type) {
    case 'EVENT': return events.has(g.event)
    case 'GROUP': return bs.every((b) => !g.groups.includes(b.group) || b.state !== 'lost')
    case 'FISH': return world.fish >= g.count
    case 'NORTH': return P.grounded && !P.swimming && P.y > 0.5 && P.z > northShore(P.x) + 6
    case 'REGROUP': return !bs.some(away)
    case 'HAVEN': return dist(P, HAVEN_ZONE) < HAVEN_ZONE.r && bs.every((b) => !inFlock(b) || dist(b, P) < 22)
  }
}

/** 저장된 진행 상황으로 월드를 되돌린다. fresh 면 처음부터. */
export function loadWorld(fresh = false) {
  const d = fresh ? null : loadSave()
  const i = Math.min(d?.mission ?? 0, STORY.length)
  world.time = 0
  world.fish = d?.fish ?? 0
  const at = i === 0 ? SPAWN : i >= NORTH_AT ? CAMP_NORTH : CAMP_SOUTH
  placeAt(at)
  P.invuln = 0; P.callCd = 0; P.callT = 0
  P.facing = Math.PI / 4
  P.pose = 'walk'
  cam.yaw = cam.moveYaw = i === 0 ? -Math.PI * 0.75 : Math.PI
  let n = 0
  world.buddies.forEach((b, k) => {
    const c = d?.buddies[k] ?? 'l'
    b.state = c === 'f' ? 'follow' : c === 'd' ? 'dead' : 'lost'
    b.t = 0; b.flee = null; b.panic = false; b.ping = 0; b.boost = 0; b.speed = 0; b.pose = 'walk'; b.tilt = 0; b.bank = 0
    if (b.state === 'follow') {
      // 무리는 주인공 둘레에 모여서 시작한다
      const a = n * 2.4, r = 2 + n * 0.35
      b.x = at[0] + Math.cos(a) * r; b.z = at[1] + Math.sin(a) * r
      n++
    } else { b.x = b.home[0]; b.z = b.home[1] }
    b.y = height(b.x, b.z)
    b.facing = k * 1.7
  })
  for (const s of world.seals) {
    ;[s.x, s.z] = SEAL_PATH[s.start]
    s.mode = 'patrol'; s.wp = (s.start + 1) % SEAL_PATH.length; s.target = null; s.t = 0
  }
  for (const f of world.fishes) { f.on = true; f.wait = 0 }
  world.rivals.forEach((r, i) => { r.x = r.hx; r.z = r.hz; r.y = -1.5; r.target = -1; r.rest = 6 + i * 5 })
  world.ring.t = 1
  useGame.setState({ fish: world.fish, under: false, air: 100, toast: null })
  syncHud()
  startMission(i, true)
}
loadWorld()

/** 타이틀에서 "시작"을 누른 직후: 지금 미션을 한 번 알려 준다 */
export function announce() {
  const m = STORY[world.mission]
  if (m) toast(CHAPTERS[m.chapter], `${m.title} — ${m.text}`, true)
}

function syncHud() {
  let flock = 0, stray = 0, missing = 0, dead = 0, found = 0
  for (const b of world.buddies) {
    if (b.state === 'follow') flock++
    else if (b.state === 'stray') stray++
    else if (b.state === 'missing') missing++
    else if (b.state === 'dead') dead++
    if (b.state !== 'lost') found++
  }
  const under = P.swimming && P.y < -0.9
  const air = Math.round(P.air / 5) * 5
  const s = useGame.getState()
  if (s.flock !== flock || s.stray !== stray || s.missing !== missing || s.dead !== dead || s.found !== found || s.under !== under || s.air !== air) {
    useGame.setState({ flock, stray, missing, dead, found, under, air })
  }
}

// ───────── 무리 ─────────

function join(b: Buddy) {
  const first = b.state === 'lost'
  b.state = 'follow'; b.t = 0; b.flee = null; b.panic = false; b.ping = 0; b.boost = 3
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
  let joined = 0, fresh = 0, heard = 0
  for (const b of world.buddies) {
    if (b.state === 'dead') continue
    if (inFlock(b)) { b.boost = 3.5; continue }
    const d = dist(b, P)
    if (d < b.hear) { joined++; if (join(b)) fresh++ }
    else if (d < 95) { b.ping = 6; sfx.answer(heard++) }
  }
  if (joined) {
    sfx.found()
    const found = world.buddies.filter((b) => b.state !== 'lost').length
    toast(fresh ? `동료를 찾았다! (${found}/${BUDDIES.length})` : `${joined}마리가 돌아왔다`, heard ? '멀리서도 대답이 들린다' : undefined)
    save()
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
    b.x += (dx / d) * sp * dt; b.z += (dz / d) * sp * dt
    b.facing += wrap(Math.atan2(dx, dz) - b.facing) * Math.min(1, dt * 7)
    b.phase += sp * dt * 2.4
  } else b.speed = 0
  return d
}

let strayToastT = -99

function updateBuddies(dt: number) {
  const fwdX = Math.sin(P.facing), fwdZ = Math.cos(P.facing)
  let rank = 0
  let ice: P2 | null = null
  for (const b of world.buddies) {
    if (b.state === 'dead') continue
    b.t += dt
    b.ping = Math.max(0, b.ping - dt)
    b.boost = Math.max(0, b.boost - dt)
    const th = height(b.x, b.z)
    b.wet = th < -FLOAT
    const d = dist(b, P)

    if (b.state === 'follow') {
      // 주인공 뒤로 세 줄씩 늘어선다
      const row = Math.floor(rank / 3) + 1, col = (rank % 3) - 1
      rank++
      let tx = P.x - fwdX * row * 1.1 + fwdZ * col * 1.0, tz = P.z - fwdZ * row * 1.1 - fwdX * col * 1.0
      // 주인공이 얼음 위에 서 있으면 무리도 물 밖으로 올라와 곁에 모인다
      if (!P.swimming && P.y > 0.3 && height(tx, tz) < -0.2) {
        const [ix, iz] = ice ?? (ice = nearestIce(P.x, P.z))
        for (const k of [0.4, 0.7, 0.95]) {
          const ax = tx + (ix - tx) * k, az = tz + (iz - tz) * k
          if (height(ax, az) > 0.3 || k > 0.9) { tx = ax; tz = az; break }
        }
      }
      const max = (b.wet ? 9.5 : P.sliding ? 12 : 4.2) * (b.boost > 0 ? 1.35 : 1)
      moveBuddy(b, tx, tz, max, dt)
      // 울음을 듣고 달려오는 중(8초)에는 봐준다. 듣는 거리(40)보다 멀어져야 뒤처진 것이다.
      if (d > 46 && b.t > 8) {
        setStray(b, false)
        if (world.time - strayToastT > 6) { strayToastT = world.time; toast('동료가 뒤처졌다', '너무 빨리 가면 무리가 흩어진다. 울음소리로 부르자') }
      }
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
      if (b.state === 'lost' && d < 3.5) {
        join(b); sfx.found()
        toast(`동료를 찾았다! (${world.buddies.filter((o) => o.state !== 'lost').length}/${BUDDIES.length})`)
        save()
      } else if (b.state === 'stray' && !b.panic && d < 8) join(b)
      else if (b.state === 'missing' && d < 5) { join(b); sfx.found(); toast('사라졌던 동료를 찾았다!') }
      else if (b.state === 'stray' && b.t > 45) {
        b.state = 'missing'; b.t = 0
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
        a.x -= dx * k; a.z -= dz * k; c.x += dx * k; c.z += dz * k
      }
    }
    const dx = a.x - P.x, dz = a.z - P.z, d = Math.hypot(dx, dz)
    if (d < 0.75 && d > 0.001) { a.x += (dx / d) * (0.75 - d); a.z += (dz / d) * (0.75 - d) }
  }
  // 높이와 자세
  for (const b of bs) {
    if (b.state === 'dead') continue
    const th = height(b.x, b.z)
    b.wet = th < -FLOAT
    if (b.wet) {
      // 무리는 주인공이 잠수하면 얕게 따라 잠수한다
      const want = inFlock(b) && P.swimming ? Math.max(th + 0.4, Math.min(SURF, P.y + 0.3 + (b.i % 3) * 0.3)) : SURF
      const dy = (want - b.y) * Math.min(1, dt * 4)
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

function sealPrey(): Target[] {
  const list: Target[] = []
  if (P.swimming && P.z > SEAL_LIMIT && P.invuln <= 0) list.push(P)
  for (const b of world.buddies) if (b.state !== 'dead' && b.state !== 'lost' && b.wet && b.z > SEAL_LIMIT) list.push(b)
  return list
}

function sealMove(s: Seal, tx: number, tz: number, sp: number, dt: number) {
  const dx = tx - s.x, dz = tz - s.z, d = Math.hypot(dx, dz) || 1
  const ok = (x: number, z: number) => height(x, z) < -1.4 && z > SEAL_LIMIT - 4
  const nx = s.x + (dx / d) * sp * dt, nz = s.z + (dz / d) * sp * dt
  // 얼음에 막히면 옆으로 미끄러져 돈다
  if (ok(nx, nz)) { s.x = nx; s.z = nz }
  else if (ok(nx, s.z)) s.x = nx
  else if (ok(s.x, nz)) s.z = nz
  else { s.x += (dz / d) * sp * dt; s.z -= (dx / d) * sp * dt }
  s.facing += wrap(Math.atan2(dx, dz) - s.facing) * Math.min(1, dt * 5)
  s.phase += sp * dt * 0.9
  s.speed = sp
  return d
}

function sealCatch(s: Seal, t: Target) {
  // 한 번 덮치고 나면 두 마리 모두 한동안 조용해진다 (다시 모일 틈)
  for (const o of world.seals) { o.mode = 'rest'; o.t = o === s ? 8 : 5; o.target = null }
  sfx.hurt()
  if (t === P) {
    const n = scatter(P, 2)
    toast('표범물범에게 쫓겨났다', n ? `놀란 동료 ${n}마리가 흩어졌다` : '얼음 위에서 정신을 차렸다')
    placeAt(P.safe)
    P.invuln = 3
    return
  }
  const b = t as Buddy
  if (inFlock(b)) {
    const n = scatter(b, 2, b)
    toast('무리가 흩어졌다!', `${n}마리가 달아났다. 유빙에 올라 울음소리로 다시 모으자`)
  } else {
    // 혼자 떨어진 동료는 지켜 줄 수 없다
    b.state = 'dead'
    sfx.sad()
    toast('동료 하나를 잃었다', '뒤처진 동료는 바다에서 가장 위험하다')
    save()
  }
}

function updateSeal(s: Seal, dt: number) {
  s.y = -0.7 + Math.sin(world.time * 1.3) * 0.15
  if (s.mode === 'rest') {
    s.t -= dt
    s.speed *= 1 - Math.min(1, dt * 2)
    s.phase += dt * 0.6
    if (s.t <= 0) s.mode = 'patrol'
    return
  }
  const prey = sealPrey()
  if (s.mode === 'patrol') {
    const [tx, tz] = SEAL_PATH[s.wp]
    if (sealMove(s, tx, tz, 5, dt) < 2) s.wp = (s.wp + 1) % SEAL_PATH.length
    const near = prey.filter((t) => dist(t, s) < 23).sort((a, b) => dist(a, s) - dist(b, s))[0]
    if (near) {
      s.mode = 'chase'; s.target = near; s.lostT = 0
      if (warnCd <= 0) {
        warnCd = 8
        sfx.danger()
        toast('표범물범이다!', '가까운 유빙 위로 올라가자')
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
  if (sealMove(s, t.x, t.z, 11.5, dt) < 1.5) sealCatch(s, t)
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

function updateFish(dt: number) {
  for (const f of world.fishes) {
    if (!f.on) { if ((f.wait -= dt) <= 0) f.on = true; continue }
    f.a += dt * (0.5 + f.r * 0.08)
    f.x = f.sx + Math.cos(f.a) * f.r; f.z = f.sz + Math.sin(f.a) * f.r
    f.y = f.sy + Math.sin(f.a * 2 + f.r) * 0.8
    f.facing = -f.a
    if (P.swimming && Math.hypot(P.x - f.x, P.y - f.y, P.z - f.z) < 1.5) {
      f.on = false; f.wait = 25
      world.fish++
      sfx.eat()
      useGame.setState({ fish: world.fish })
      const g = STORY[world.mission]?.goal
      if (g?.type === 'FISH' && world.fish < g.count) toast(`물고기를 잡았다 (${world.fish}/${g.count})`)
      save()
    }
  }
}

// ───────── 한 스텝 ─────────

/** 방향키를 누르기 시작했을 때의 입력 방향 */
const steer = { on: false, x: 0, z: 0 }

export function step(dt: number) {
  if (useGame.getState().status !== 'playing') return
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

  const depth = WATER - height(P.x, P.z)
  // 물에 들어가고 나오는 것은 따로 버튼이 없다: 깊어지면 뜨고, 얕아지면 걷는다
  if (!P.swimming && depth > FLOAT && P.y <= SURF + 0.05 && P.vy <= 0.5) {
    P.swimming = true; P.sliding = false
    if (P.vy < -4) P.vy = -5 // 뛰어들면 그 기세로 잠수한다
    sfx.splash()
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
    const top = deep ? (inp.sprint ? MOVE.dash : MOVE.under) : MOVE.swim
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
      sfx.jump()
    } else {
      // 물속에서는 가만두면 그 깊이에 머문다. 수면 가까이에서만 저절로 떠오른다.
      // 버튼 없이 잠수한다: 힘껏 밀면(달리기) 저절로 물속으로 들어가 빠르게 헤엄치고, 힘을 빼면 수면으로 떠오른다.
      // 물고기가 가까우면 그 깊이로 맞춘다. 숨이 다하면 숨을 돌릴 때까지 수면에 머문다.
      if (P.air <= 0) P.gasp = true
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
    } else {
      const top = (inp.sprint ? MOVE.run : MOVE.walk) * (depth > 0.1 ? 0.8 : 1)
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
  P.x = Math.max(-BOUND, Math.min(BOUND, P.x + P.vx * dt))
  P.z = Math.max(-BOUND, Math.min(BOUND, P.z + P.vz * dt))
  P.y += P.vy * dt
  const th = height(P.x, P.z)
  P.grounded = false
  if (P.swimming) {
    P.onTerrain = false
    if (P.y > SURF) {
      if (P.vy > 4.5 && Math.hypot(P.vx, P.vz) > 6 && inp.jump) {
        // 빠르게 솟아오르면 그대로 수면을 뚫고 뛰어오른다 (펭귄의 돌고래 뛰기)
        P.swimming = false
        P.vy = 8
        sfx.splash()
      } else { P.y = SURF; P.vy = Math.min(P.vy, 0) }
    }
    if (P.y < th + 0.35) { P.y = th + 0.35; P.vy = Math.max(P.vy, 0) }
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
  P.callT = Math.max(0, P.callT - dt); P.callCd -= dt
  // 숨: 물속에서 줄고, 수면이나 땅에서 금방 찬다
  const under = P.swimming && P.y < -0.9
  P.air = Math.max(0, Math.min(100, P.air + (under ? -100 / BREATH : 60) * dt))

  if (inp.call && P.callCd <= 0) call()
  if (world.ring.t < 1) world.ring.t += dt / 1.6

  updateBuddies(dt)
  warnCd -= dt
  for (const s of world.seals) updateSeal(s, dt)
  for (const r of world.rivals) updateRival(r, dt)
  updateFish(dt)
  syncHud()

  if (STORY[world.mission] && goalMet()) completeMission()
  events.clear()
}
