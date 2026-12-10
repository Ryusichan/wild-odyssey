// 게임 시뮬레이션. React 와 무관한 순수 로직이며, 컴포넌트는 매 프레임 이 값을 읽어 그리기만 한다.
import { MAX_COLS, SPAWN, STAGES, WALL_Z, stageInfo, type EnemyDef, type PlatformDef, type SpringDef } from './level'
import { readInput } from './input'
import { sfx } from './audio'
import { saveClear, useGame } from './store'

export const MAX_CARRY = 3
const GRAVITY = 30
const JUMP = 11.5
const JUMP2 = 10
const WALK = 7
const RUN = 10
/** 플레이어 충돌 박스: 반폭 / 높이 (위치는 발 중앙) */
export const HW = 0.35
export const PH = 0.95
const EPS = 1e-4

export interface Solid {
  def: PlatformDef | null
  x: number; y: number; z: number
  hx: number; hy: number; hz: number
  dx: number; dy: number; dz: number
  move: null | { ax: number; ay: number; az: number; bx: number; by: number; bz: number; period: number; phase: number }
}

export interface Enemy { def: EnemyDef; x: number; y: number; z: number; t: number; alive: boolean; deadT: number; dir: number }
export interface Spring { def: SpringDef; t: number }

function makePlatform(d: PlatformDef): Solid {
  const h = d.h ?? 1.5
  const y = d.top - h / 2
  return {
    def: d, x: d.x, y, z: d.z, hx: d.w / 2, hy: h / 2, hz: d.d / 2, dx: 0, dy: 0, dz: 0,
    move: d.move
      ? { ax: d.x, ay: y, az: d.z, bx: d.move.to[0], by: d.move.to[1] - h / 2, bz: d.move.to[2], period: d.move.period, phase: d.move.phase ?? 0 }
      : null,
  }
}
// 쌓은 블럭 기둥도 밟고 올라설 수 있는 충돌체다 (열마다 하나, 높이는 쌓인 개수)
const colSolids: Solid[] = Array.from({ length: MAX_COLS }, () => ({
  def: null, x: 0, y: -100, z: WALL_Z, hx: 0.5, hy: 0, hz: 0.5, dx: 0, dy: 0, dz: 0, move: null,
}))
/** 충돌 대상 전체 = 지금 스테이지의 발판 + 블럭 기둥 */
let solids: Solid[] = []

export const world = {
  time: 0,
  stage: 0,
  def: STAGES[0],
  info: stageInfo(0),
  // 아래 셋은 스테이지를 불러올 때마다 새로 만든다
  platforms: [] as Solid[],
  enemies: [] as Enemy[],
  springs: [] as Spring[],
  /** 건축대: 열마다 아래 → 위로 쌓인 블럭 색 */
  cols: [] as string[][],
  carried: [] as string[],
  /** 지금 마주한 열 / 블럭 더미 (-1 이면 없음) */
  targetCol: -1,
  targetDisp: -1,
  /** 방금 놓은 블럭의 톡 튀는 연출 */
  pop: { c: -1, r: -1, t: 0 },
}

export const player = {
  x: 0, y: 0, z: 0,
  vx: 0, vy: 0, vz: 0,
  grounded: false,
  ground: null as Solid | null,
  lastGroundY: 0,
  coyote: 0,
  buffer: 0,
  canDouble: true,
  sprung: false,
  invuln: 0,
  stun: 0,
  // 연출용
  facing: Math.PI,
  squash: 0,
  spin: 0,
  runPhase: 0,
  shadowY: 0,
}

export const colX = (c: number) => c - (world.info.W - 1) / 2

function syncCols() {
  colSolids.forEach((s, c) => {
    const h = c < world.info.W ? world.cols[c].length : 0
    s.x = c < world.info.W ? colX(c) : 0
    s.hy = h / 2
    s.y = h > 0 ? h / 2 : -100
  })
  useGame.setState((g) => ({ rev: g.rev + 1 }))
}

function setCarried() {
  useGame.setState({ carried: [...world.carried] })
}

function placeAtSpawn() {
  const p = player
  ;[p.x, p.y, p.z] = SPAWN
  p.vx = p.vy = p.vz = 0
  p.grounded = false; p.ground = null
  p.lastGroundY = p.y
  p.stun = 0; p.spin = 0; p.sprung = false
}

export function loadStage(i: number) {
  const def = STAGES[i]
  world.stage = i
  world.def = def
  world.info = stageInfo(i)
  world.time = 0
  world.platforms = def.platforms.map(makePlatform)
  world.enemies = def.enemies.map((d) => ({ def: d, x: d.x, y: d.y, z: d.z, t: 0, alive: true, deadT: 0, dir: 1 }))
  world.springs = def.springs.map((d) => ({ def: d, t: 0 }))
  solids = [...world.platforms, ...colSolids]
  world.cols = Array.from({ length: world.info.W }, () => [])
  world.carried = []
  world.pop.c = -1
  world.targetCol = world.targetDisp = -1
  placeAtSpawn()
  player.invuln = 0
  player.facing = Math.PI
  syncCols()
  useGame.setState({ stage: i, carried: [], prompt: '', stageTime: 0 })
}
loadStage(0)

/** 건축대의 (열, 행) 칸 상태 — HUD 도안 표시용 */
export function cellState(c: number, r: number): 'empty' | 'ok' | 'wrong' {
  const have = world.cols[c]?.[r]
  if (!have) return 'empty'
  return have === world.info.target[c][r] ? 'ok' : 'wrong'
}

function isComplete() {
  return world.info.target.every((t, c) => t.length === world.cols[c].length && t.every((ch, r) => ch === world.cols[c][r]))
}

function hit(s: Solid) {
  const p = player
  return (
    p.x - HW < s.x + s.hx - EPS && p.x + HW > s.x - s.hx + EPS &&
    p.y < s.y + s.hy - EPS && p.y + PH > s.y - s.hy + EPS &&
    p.z - HW < s.z + s.hz - EPS && p.z + HW > s.z - s.hz + EPS
  )
}

function approach(v: number, target: number, step: number) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target)
}

function dropAll() {
  if (!world.carried.length) return
  world.carried = []
  setCarried()
}

/** 적에게 부딪힘: 들고 있던 블럭을 놓치고 튕겨난다 */
function bump(kx: number, kz: number) {
  const p = player
  if (p.invuln > 0) return
  sfx.hurt()
  dropAll()
  p.invuln = 1.2
  p.stun = 0.3
  p.vx = kx * 7; p.vz = kz * 7; p.vy = 8
  p.grounded = false; p.ground = null
}

function tryPick() {
  if (world.carried.length >= MAX_CARRY) return
  if (world.targetDisp >= 0) {
    world.carried.push(world.def.dispensers[world.targetDisp].color)
  } else if (world.targetCol >= 0 && world.cols[world.targetCol].length) {
    world.carried.push(world.cols[world.targetCol].pop()!)
    syncCols()
  } else return
  sfx.pick()
  setCarried()
}

function tryPlace() {
  if (!world.carried.length) return
  const c = world.targetCol
  if (c < 0) {
    // 건축대 밖에서는 맨 위 블럭을 버린다
    world.carried.pop()
    sfx.toss()
    setCarried()
    return
  }
  const col = world.cols[c]
  if (col.length >= world.info.H) return
  const ch = world.carried.pop()!
  col.push(ch)
  const r = col.length - 1
  world.pop = { c, r, t: 1 }
  // 기둥 자리에 서 있었다면 새 블럭 위로 올라선다
  const p = player
  if (Math.abs(p.x - colX(c)) < 0.5 + HW && Math.abs(p.z - WALL_Z) < 0.5 + HW && p.y < col.length) {
    p.y = col.length
    if (p.vy < 0) p.vy = 0
  }
  if (ch === world.info.target[c][r]) sfx.right()
  else sfx.place()
  setCarried()
  syncCols()
  if (isComplete()) {
    sfx.win()
    saveClear(world.stage, world.time)
    useGame.setState({ status: 'clear', stageTime: world.time, prompt: '' })
  }
}

export function step(dt: number) {
  if (useGame.getState().status !== 'playing') return
  const p = player
  world.time += dt

  // ── 움직이는 발판 ──
  for (const s of world.platforms) {
    const m = s.move
    if (!m) continue
    const k = 0.5 - 0.5 * Math.cos((world.time / m.period) * Math.PI * 2 + m.phase)
    const nx = m.ax + (m.bx - m.ax) * k, ny = m.ay + (m.by - m.ay) * k, nz = m.az + (m.bz - m.az) * k
    s.dx = nx - s.x; s.dy = ny - s.y; s.dz = nz - s.z
    s.x = nx; s.y = ny; s.z = nz
  }
  // 올라탄 발판과 함께 이동
  if (p.ground?.move) { p.x += p.ground.dx; p.y += p.ground.dy; p.z += p.ground.dz }
  // 발판이 밀고 들어온 경우 가장 얕은 방향으로 밀어낸다
  for (const s of world.platforms) {
    if (!s.move || !hit(s)) continue
    const up = s.y + s.hy - p.y
    const down = p.y + PH - (s.y - s.hy)
    const px = p.x > s.x ? s.x + s.hx + HW - p.x : s.x - s.hx - HW - p.x
    const pz = p.z > s.z ? s.z + s.hz + HW - p.z : s.z - s.hz - HW - p.z
    const m = Math.min(up, down, Math.abs(px), Math.abs(pz))
    if (m === up) { p.y += up; if (p.vy < 0) p.vy = 0 }
    else if (m === down) { p.y -= down; if (p.vy > 0) p.vy = 0 }
    else if (m === Math.abs(px)) p.x += px
    else p.z += pz
  }

  // ── 입력 → 수평 속도 ──
  const inp = readInput()
  let mx = inp.x, mz = inp.z
  const len = Math.hypot(mx, mz)
  if (len > 1) { mx /= len; mz /= len }
  const speed = inp.run ? RUN : WALK
  if (p.stun > 0) p.stun -= dt
  else {
    const a = (p.grounded ? 70 : 32) * dt
    p.vx = approach(p.vx, mx * speed, a)
    p.vz = approach(p.vz, mz * speed, a)
    if (len > 0.1) {
      const target = Math.atan2(mx, mz)
      let d = target - p.facing
      d = Math.atan2(Math.sin(d), Math.cos(d))
      p.facing += d * Math.min(1, dt * 14)
    }
  }

  // ── 점프 (코요테 타임 + 입력 버퍼 + 2단 점프) ──
  p.buffer = inp.jumpPressed ? 0.12 : p.buffer - dt
  p.coyote = p.grounded ? 0.1 : p.coyote - dt
  if (p.buffer > 0 && p.stun <= 0) {
    if (p.coyote > 0) {
      p.vy = JUMP; p.coyote = 0; p.buffer = 0
      p.grounded = false; p.ground = null; p.sprung = false
      sfx.jump()
    } else if (p.canDouble) {
      p.vy = JUMP2; p.canDouble = false; p.buffer = 0; p.spin = 1; p.sprung = false
      sfx.doubleJump()
    }
  }
  // 버튼을 일찍 떼면 낮게 뛴다
  if (!inp.jump && p.vy > 4 && !p.sprung) p.vy -= 40 * dt
  p.vy = Math.max(p.vy - GRAVITY * dt, -32)

  // ── 이동 + 충돌 (축별 분리) ──
  p.x += p.vx * dt
  for (const s of solids) {
    if (!hit(s)) continue
    if (p.vx > 0) p.x = s.x - s.hx - HW
    else if (p.vx < 0) p.x = s.x + s.hx + HW
    p.vx = 0
  }
  p.z += p.vz * dt
  for (const s of solids) {
    if (!hit(s)) continue
    if (p.vz > 0) p.z = s.z - s.hz - HW
    else if (p.vz < 0) p.z = s.z + s.hz + HW
    p.vz = 0
  }
  const wasGrounded = p.grounded
  p.y += p.vy * dt
  p.grounded = false; p.ground = null
  for (const s of solids) {
    if (!hit(s)) continue
    if (p.vy <= 0) {
      p.y = s.y + s.hy
      if (!wasGrounded && p.vy < -8) p.squash = 1
      p.vy = 0
      p.grounded = true; p.ground = s
      p.canDouble = true; p.sprung = false
      p.lastGroundY = p.y
    } else {
      p.y = s.y - s.hy - PH
      p.vy = 0
    }
  }

  // ── 연출 값 ──
  p.invuln = Math.max(0, p.invuln - dt)
  p.squash = Math.max(0, p.squash - dt * 5)
  p.spin = Math.max(0, p.spin - dt * 2.6)
  world.pop.t = Math.max(0, world.pop.t - dt * 5)
  if (p.grounded) p.runPhase += Math.hypot(p.vx, p.vz) * dt * 2.2
  let sy = -Infinity
  for (const s of solids) {
    const top = s.y + s.hy
    if (top <= p.y + 0.3 && top > sy && Math.abs(p.x - s.x) < s.hx + 0.1 && Math.abs(p.z - s.z) < s.hz + 0.1) sy = top
  }
  p.shadowY = sy

  // ── 스프링 ──
  for (const sp of world.springs) {
    sp.t = Math.max(0, sp.t - dt * 3)
    const d = sp.def
    if (p.vy <= 0 && Math.abs(p.x - d.x) < 0.8 && Math.abs(p.z - d.z) < 0.8 && p.y >= d.top - 0.1 && p.y < d.top + 0.4) {
      p.vy = d.power; p.sprung = true; p.canDouble = true
      p.grounded = false; p.ground = null; p.coyote = 0
      sp.t = 1
      sfx.spring()
    }
  }

  // ── 적 (밟으면 잠시 뒤 다시 나타난다) ──
  for (const e of world.enemies) {
    if (!e.alive) {
      e.deadT += dt
      if (e.deadT > 8 && Math.hypot(p.x - e.x, p.z - e.z) > 4) { e.alive = true; e.deadT = 0 }
      continue
    }
    const d = e.def
    e.t += dt
    const ph = (e.t * (d.speed ?? 2)) / d.range + (d.phase ?? 0)
    const off = Math.sin(ph) * d.range
    e.dir = Math.cos(ph) >= 0 ? 1 : -1
    if (d.axis === 'x') e.x = d.x + off
    else e.z = d.z + off
    const ex = p.x - e.x, ez = p.z - e.z
    if (Math.abs(ex) < HW + 0.5 && Math.abs(ez) < HW + 0.5 && p.y < e.y + 0.8 && p.y + PH > e.y) {
      if (p.vy < 0 && p.y > e.y + 0.3) {
        e.alive = false; e.deadT = 0
        p.vy = inp.jump ? 13 : 9
        p.canDouble = true; p.sprung = false
        sfx.stomp()
      } else {
        const l = Math.hypot(ex, ez) || 1
        bump(ex / l, ez / l)
      }
    }
  }

  // ── 마주한 블럭 더미 / 건축대 열 찾기 ──
  let disp = -1, best = 2
  world.def.dispensers.forEach((d, i) => {
    const dist = Math.hypot(p.x - d.x, p.z - d.z)
    if (dist < best && Math.abs(p.y - d.y) < 1.5) { best = dist; disp = i }
  })
  world.targetDisp = disp
  const { W, H } = world.info
  world.targetCol =
    disp < 0 && Math.abs(p.z - WALL_Z) < 2.6 && Math.abs(p.x) < W / 2 + 0.6 && p.y < H + 1
      ? Math.max(0, Math.min(W - 1, Math.round(p.x + (W - 1) / 2)))
      : -1

  if (inp.pick) tryPick()
  if (inp.place) tryPlace()
  if (useGame.getState().status !== 'playing') return

  // ── 행동 안내 ──
  const n = world.carried.length
  let prompt = ''
  if (disp >= 0) prompt = n < MAX_CARRY ? 'pick' : 'full'
  else if (world.targetCol >= 0) {
    const h = world.cols[world.targetCol].length
    prompt = n && h < H ? (h && n < MAX_CARRY ? 'place+take' : 'place') : h && n < MAX_CARRY ? 'take' : ''
  } else if (n) prompt = 'toss'
  if (prompt !== useGame.getState().prompt) useGame.setState({ prompt })

  // ── 낙사: 블럭을 잃고 본섬에서 다시 시작 ──
  if (p.y < p.lastGroundY - 14) {
    sfx.hurt()
    dropAll()
    placeAtSpawn()
    p.invuln = 1.2
  }
}
