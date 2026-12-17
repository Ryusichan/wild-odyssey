// 작은 맵(fields.ts)의 규칙: 발판, 물, 바람, 벌, 물고기, 개구리, 거미줄, 바퀴, 발, 잠든 새, 길잡이.
// world.ts 가 걸음마다 부르고, 화면(Field.tsx)은 fw 를 읽기만 한다. 맵이 없으면(land.f 가 null) 아무 일도 하지 않는다.
import { CYCLE, TAP, WHEEL, gustAt, laneCars, walkSign, type Lane, type Pad, type Plate } from './fields'
import { FAR, FIELD_THINGS, FIRST_FIELD, FX, PLANTS, height, land, raftAt, waterAt, type FieldThing } from './level'
import { crisis, flung, player as P, sheltered, world } from './world'
import { toast, type Alert } from './store'
import { sfx } from './audio'

/** 지금 작은 맵의 움직이는 것들 */
export const fw = {
  t: 0,
  rafts: [] as { x: number; y: number; z: number; r: number; dx: number; dy: number; dz: number }[],
  /** anger = 벌이 알아챈 정도 (1 이면 쏜다), cd = 쏜 뒤 쉬는 시간 */
  bees: [] as { x: number; z: number; r: number; anger: number; cd: number }[],
  fish: [] as { cx: number; cz: number; r: number; x: number; z: number; a: number; facing: number; mode: 'swim' | 'aim' | 'leap'; t: number; cd: number; raft: number; ox: number; oz: number }[],
  frogs: [] as { x: number; z: number; y: number; facing: number; mode: 'idle' | 'aim' | 'shoot' | 'rest'; t: number; tx: number; ty: number; tz: number; tongue: number }[],
  /** 앉은 사람의 발: up = 들린 높이, k = 내려오기까지 찬 정도 */
  taps: [] as { up: number; k: number; down: boolean }[],
  /** 잠든 새: noise = 깨어나는 정도, flap = 날개를 퍼덕이는 남은 시간 */
  owl: { noise: 0, flap: 0, cd: 0, warned: false },
  guide: { i: 0, rest: 0 },
  wind: { x: 0, z: 0, pre: 0 },
  alert: '' as Alert,
  /** 마지막으로 서 있던 안전한 자리. land 는 그 가운데 연잎이 아닌 자리 (물고기에게 밀려나면 여기로) */
  safe: { x: 0, y: 0, z: 0 },
  land: { x: 0, y: 0, z: 0 },
  told: {} as Record<string, boolean>,
  side: 1,
}
const D = (ax: number, az: number, bx: number, bz: number) => Math.hypot(ax - bx, az - bz)
const once = (key: string, title: string, sub: string) => { if (!fw.told[key]) { fw.told[key] = true; toast(title, sub) } }
/** 작은 맵에 있는가 */
export const inField = () => !!land.f && P.x < FAR

export function resetField() {
  const f = land.f
  fw.t = 0; fw.told = {}; fw.alert = ''; fw.owl = { noise: 0, flap: 0, cd: 0, warned: false }; fw.guide = { i: 0, rest: 0 }; fw.wind = { x: 0, z: 0, pre: 0 }
  fw.rafts = (f?.rafts ?? []).map((r) => { const [x, y, z] = raftAt(r, world.t); return { x, y, z, r: r.r, dx: 0, dy: 0, dz: 0 } })
  fw.bees = (f?.bees ?? []).map(([x, z, r]) => ({ x: FX + x, z, r, anger: 0, cd: 0 }))
  fw.fish = (f?.fish ?? []).map(([x, z, r], i) => ({ cx: FX + x, cz: z, r, x: FX + x + r, z, a: i * 2, facing: 0, mode: 'swim', t: 0, cd: 2, raft: -1, ox: 0, oz: 0 }))
  fw.frogs = (f?.frogs ?? []).map(([x, z]) => ({ x: FX + x, z, y: (f!.water?.[0].y ?? 0) + 0.18, facing: -Math.PI / 2, mode: 'idle', t: 0, tx: 0, ty: 0, tz: 0, tongue: 0 }))
  fw.taps = (f?.taps ?? []).map(() => ({ up: 0, k: 0, down: true }))
  fw.safe = { x: P.x, y: P.y, z: P.z }; fw.land = { ...fw.safe }
  if (f?.guide) { const [x, z, up] = f.guide.path[0]; Object.assign(world.guide, { on: true, path: f.guide.bug ? 1 : 0, i: 0, x: FX + x, z, y: height(FX + x, z) + up }) }
}

// ── 발판 ──
const inPlate = (p: Plate, x: number, z: number) => x - FX > p.x0 && x - FX < p.x1 && z > p.z0 && z < p.z1
const inPad = (p: Pad, x: number, z: number) => D(x - FX, z, p.x, p.z) < p.r
/** 발판 가운데 가장 높은 것. on: 배 -20-i, 연잎 -40-i, 그 밖의 판 -1. 없으면 null */
export function fieldSupport(x: number, z: number, y: number, best: number) {
  const f = land.f
  if (!f || x > FAR) return null
  let on = -1, hit = false
  for (const p of f.plates ?? []) if (p.top > best && y >= p.top - 0.35 && inPlate(p, x, z)) { best = p.top; on = -1; hit = true }
  f.pads?.forEach((p, i) => { if (p.top > best && y >= p.top - 0.35 && inPad(p, x, z)) { best = p.top; on = p.k === 'lily' ? -40 - i : -1; hit = true } })
  fw.rafts.forEach((r, i) => { if (r.y > best && y >= r.y - 0.4 && D(x, z, r.x, r.z) < r.r) { best = r.y; on = -20 - i; hit = true } })
  return hit ? { y: best, on } : null
}
/** 낮은 판이나 큰 잎 밑 (비를 피한다). 연잎은 물에 붙어 있어 밑이 없다 */
export function underField() {
  const f = land.f
  if (!f || P.x > FAR) return false
  return (f.plates ?? []).some((p) => P.y < p.under - 0.3 && p.under - P.y < 14 && inPlate(p, P.x, P.z)) || (f.pads ?? []).some((p) => p.k !== 'lily' && P.y < p.under - 0.3 && p.under - P.y < 14 && inPad(p, P.x, P.z))
    || FIELD_THINGS[land.id].some((t) => t.kind === 'leaf' && t.tr >= 1.6 && P.y < t.h - 0.3 && D(P.x, P.z, t.x, t.z) < t.tr)
}
/** 이동한 뒤: 가파른 벼랑은 걸어 오르지 못하고, 두꺼운 판은 옆에서 뚫지 못하고, 판 밑에서는 머리가 닿는다 */
export function fieldBlock(px: number, py: number, pz: number) {
  const f = land.f
  if (!f || P.x > FAR) return
  const steep = (x: number, z: number) => { const h = height(x, z), run = D(x, z, px, pz); return h > P.y + 0.02 && run > 1e-5 && (h - height(px, pz)) / run > 1.9 }
  const side = (x: number, z: number) => {
    const hitY = (top: number, under: number) => top - under >= 0.55 && py < top - 0.35 && py + 0.45 > under
    return (f.plates ?? []).some((p) => hitY(p.top, p.under) && inPlate(p, x, z) && !inPlate(p, px, pz)) || (f.pads ?? []).some((p) => hitY(p.top, p.under) && inPad(p, x, z) && !inPad(p, px, pz))
  }
  const bad = (x: number, z: number) => steep(x, z) || side(x, z)
  if (bad(P.x, P.z)) {
    if (!bad(P.x, pz)) P.z = pz
    else if (!bad(px, P.z)) P.x = px
    else { P.x = px; P.z = pz }
  }
  if (P.vy > 0) {
    const head = (top: number, under: number) => { if (top - under > 0.25 && py + 0.5 <= under && P.y + 0.5 > under) { P.y = under - 0.5; P.vy = 0 } }
    for (const p of f.plates ?? []) if (inPlate(p, P.x, P.z)) head(p.top, p.under)
    for (const p of f.pads ?? []) if (p.k !== 'lily' && inPad(p, P.x, P.z)) head(p.top, p.under)
  }
}

// ── 바람과 물 ──
/** 바위 뒤: 바람이 오는 쪽 6 안에 나보다 높은 바위가 있으면 잔잔하다 */
function lee(ax: number, az: number) {
  const n = Math.hypot(ax, az) || 1, ux = ax / n, uz = az / n
  return (land.f!.rocks ?? []).some((r) => { if (r.r < 1.3) return false; const dx = P.x - FX - r.x, dz = P.z - r.z, a = dx * ux + dz * uz, b = Math.abs(dx * uz - dz * ux); return a > 0 && a < 6.5 && b < r.r + 0.7 && height(FX + r.x, r.z) + r.h > P.y + 0.1 })
}
/** 걸음마다의 힘: 바람에 밀리고, 상승기류에 떠오른다 */
export function fieldForce(dt: number) {
  const f = land.f
  if (!f || P.x > FAR) return
  let wx = 0, wz = 0, pre = 0
  for (const g of f.gusts ?? []) {
    const x = P.x - FX
    if (x < g.x0 || x > g.x1 || P.z < g.z0 || P.z > g.z1) continue
    const { k, pre: p } = gustAt(g, world.t)
    pre = Math.max(pre, p)
    if (k > 0 && !lee(g.ax, g.az) && !sheltered()) { wx += g.ax * k; wz += g.az * k }
  }
  const b = P.grounded ? (P.on >= 0 ? 0.22 : 0.5) : 1
  P.vx += wx * b * dt; P.vz += wz * b * dt
  if (wx || wz) once('gust', '바람이 분다!', '바위 뒤는 잔잔하다. 바람이 그친 틈에 나아가자')
  fw.wind.x += (wx - fw.wind.x) * Math.min(1, dt * 4); fw.wind.z += (wz - fw.wind.z) * Math.min(1, dt * 4); fw.wind.pre = pre
  for (const l of f.lifts ?? []) if (!P.grounded && P.wings && D(P.x - FX, P.z, l.x, l.z) < l.r && P.y < height(FX + l.x, l.z) + l.top) {
    P.vy += (5.4 - P.vy) * Math.min(1, dt * 4); P.energy = Math.min(1, P.energy + dt * 0.35)
    once('lift', '바람을 탔다!', '빙글빙글 오르는 바람 안에서는 힘을 쓰지 않아도 떠오른다')
  }
}
/** 작은 맵에서는 한 번에 끝까지 날아갈 수 없게 나는 힘이 조금 빨리 준다 */
const TIRE = 1.8
/** 나는 힘이 줄어드는 빠르기 (물안개 위에서는 더 빠르다) */
export function fieldDrain() {
  const f = land.f
  if (!f || P.x > FAR) return 1
  if (!f.mist || !waterAt(P.x, P.z)) return TIRE
  once('mist', '물안개에 날개가 무겁다', '물 위에서는 나는 힘이 빨리 준다. 발판에서 쉬어 가자')
  return f.mist
}
export const fieldWade = () => (land.f?.wade && P.x < FAR && P.grounded && P.on === -1 && P.y < height(P.x, P.z) + 0.2 ? land.f.wade(P.x - FX, P.z) : 1)

/** 발판이 움직인다 (사마귀가 움직이기 전에 부른다) */
export function moveRafts() {
  const f = land.f
  if (!f?.rafts) return
  f.rafts.forEach((r, i) => {
    const o = fw.rafts[i]
    if (!o) return
    const [x, y, z] = raftAt(r, world.t)
    o.dx = x - o.x; o.dy = y - o.y; o.dz = z - o.z
    // 처음 자리로 돌아가는 순간에는 끌고 가지 않는다
    if (Math.hypot(o.dx, o.dz) > 1) o.dx = o.dz = 0
    o.x = x; o.y = y; o.z = z
  })
}
/** 안전했던 자리로 돌아간다 (물에 빠지거나 밀려났을 때) */
function back(why: string, title: string, sub: string, s = fw.safe) {
  Object.assign(P, { x: s.x, y: s.y, z: s.z, vx: 0, vy: 0, vz: 0, wetT: 0.9, on: -1, mode: 'ground', wings: false, fly: 0, grounded: false, noClimb: 0.5 })
  world.tops = []; crisis(why, true); sfx.slam(); toast(title, sub)
}
const laneEdge = (l: Lane) => (l.k === 'car' ? 8 : 2.6)
const inLane = (x: number) => !!land.f?.lanes?.some((l) => x - FX > l.tracks[0] - laneEdge(l) && x - FX < l.tracks[l.tracks.length - 1] + laneEdge(l))

export function updateField(dt: number) {
  const f = land.f
  fw.alert = ''
  if (!f) return
  fw.t += dt
  const gy = height(P.x, P.z), ok = P.caughtT <= 0 && world.toss.t <= 0 && world.adv.doneT <= 0
  // 물: 바닥으로 가라앉으면 마지막으로 서 있던 안전한 자리로
  const w = waterAt(P.x, P.z)
  if (ok && w && P.y < w.y - 0.12 && P.mode === 'ground') { back('river', '풍덩!', '물살에 떠밀려 안전한 자리로 돌아왔다'); return }
  if (ok && P.grounded && P.wetT <= 0 && !inLane(P.x)) {
    const rock = P.on >= FIRST_FIELD && !(PLANTS[P.on] as FieldThing).sink && PLANTS[P.on].kind === 'post' && PLANTS[P.on].sr >= 1
    // 바위와 연잎에서는 한가운데로 돌아온다 (가장자리로 돌아오면 또 미끄러진다)
    const pad = P.on <= -40 ? land.f!.pads![-40 - P.on] : null
    if (pad) Object.assign(fw.safe, { x: FX + pad.x, y: pad.top, z: pad.z })
    else if (rock) Object.assign(fw.safe, { x: PLANTS[P.on].x, y: PLANTS[P.on].h, z: PLANTS[P.on].z })
    else if ((P.on === -1 && P.y < gy + 0.1 && !waterAt(P.x - 0.7, P.z) && !waterAt(P.x + 0.7, P.z) && !waterAt(P.x, P.z - 0.7) && !waterAt(P.x, P.z + 0.7))) Object.assign(fw.safe, { x: P.x, y: P.y, z: P.z })
  }
  if (P.grounded && P.on > -40) Object.assign(fw.land, fw.safe)
  P.safeX = fw.safe.x; P.safeZ = fw.safe.z
  // 가라앉는 돌
  const T = FIELD_THINGS[land.id]
  for (let i = 0; i < T.length; i++) if (T[i].sink) {
    const on = P.grounded && P.on === FIRST_FIELD + i, t = T[i]
    if (on) { t.h -= dt * 0.42; once('sink', '돌이 가라앉는다!', '젖은 작은 돌에는 오래 머물지 말자') } else t.h = Math.min(t.h0, t.h + dt * 0.8)
  }
  if (!ok) return
  // 벌: 둘레에서 소란스럽게 움직이면 화가 난다. 은밀로 지나가면 괜찮다
  for (const b of fw.bees) {
    b.cd -= dt
    const d = D(P.x, P.z, b.x, b.z), inside = d < b.r && P.y - gy < 13 && world.dizzy <= 0 && b.cd <= 0
    const loud = inside && !P.camo && P.mode !== 'hang' && (P.fly > 0 || P.speed > 0.4 || !P.grounded)
    const was = b.anger
    b.anger = loud ? b.anger + dt / 1.5 : Math.max(0, b.anger - dt * 0.6)
    if (was < 0.15 && b.anger >= 0.15) { sfx.buzz(); once('bee', '윙윙! 벌이 알아챘다', '은밀로 천천히 지나가거나, 벌이 모인 곳 밖으로 나가자') }
    if (b.anger > 0.15) fw.alert = 'call'
    if (b.anger >= 1) {
      b.anger = 0; b.cd = 3
      const ux = (P.x - b.x) / (d || 1), uz = (P.z - b.z) / (d || 1)
      flung('따끔! 벌에게 쫓겨났다', '벌이 모인 곳에서는 은밀로 천천히 움직이자', ux * 1.5, uz * 1.5, 'bee')
    }
  }
  stepFish(dt); stepFrogs(dt, gy); stepWebs(); stepLanes(dt, gy); stepTaps(gy); stepOwl(dt); stepGuide(dt)
}

/** 물고기: 연잎이나 배 위의 사마귀에게 다가와 물결을 일으키고(0.95초) 그 자리로 뛰어오른다 */
function stepFish(dt: number) {
  const lily = P.grounded && P.on <= -40, raft = P.grounded && P.on <= -20 && P.on > -40, on = lily || raft
  for (const q of fw.fish) {
    q.cd -= dt
    const tx = q.raft >= 0 ? fw.rafts[q.raft].x + q.ox : q.ox, tz = q.raft >= 0 ? fw.rafts[q.raft].z + q.oz : q.oz
    if (q.mode === 'swim') {
      const hunt = on && q.cd <= 0 && D(P.x, P.z, q.cx, q.cz) < q.r + 2.5 && !P.hidden
      q.a += (dt * 3.2) / q.r
      const gx = hunt ? P.x : q.cx + Math.cos(q.a) * q.r, gz = hunt ? P.z : q.cz + Math.sin(q.a) * q.r, dx = gx - q.x, dz = gz - q.z, d = Math.hypot(dx, dz), v = Math.min(d, (hunt ? 4.6 : 4) * dt)
      if (d > 0.05) { q.x += (dx / d) * v; q.z += (dz / d) * v; q.facing = Math.atan2(dx, dz) }
      if (hunt && d < 1.4) { q.mode = 'aim'; q.t = 0; q.raft = raft ? -20 - P.on : -1; q.ox = raft ? P.x - fw.rafts[q.raft].x : P.x; q.oz = raft ? P.z - fw.rafts[q.raft].z : P.z; sfx.sip() }
    } else if (q.mode === 'aim') {
      fw.alert = 'fish'; q.x = tx; q.z = tz
      if ((q.t += dt) >= 0.95) {
        q.mode = 'leap'; q.t = 0; sfx.slam()
        if (on && D(P.x, P.z, tx, tz) < 1.1 && world.dizzy <= 0) { back('fish', '첨벙! 물고기에게 밀려났다', '물결이 일면 다른 쪽이나 다른 잎으로 비키자', fw.land); world.dizzy = 1.5 }
        else if (D(P.x, P.z, tx, tz) < 6) { sfx.dodge(); toast('물고기를 피했다!') }
      }
    } else if ((q.t += dt) > 0.7) { q.mode = 'swim'; q.cd = 4; q.raft = -1 }
  }
}

/** 바위가 개구리의 눈과 혀를 막는가 */
const rockBetween = (ax: number, az: number) => (land.f!.rocks ?? []).some((r) => {
  const rx = FX + r.x, dx = P.x - ax, dz = P.z - az, A = dx * dx + dz * dz || 1, u = ((rx - ax) * dx + (r.z - az) * dz) / A
  return u > 0 && u < 1 && D(ax + dx * u, az + dz * u, rx, r.z) < r.r && height(rx, r.z) + r.h > P.y + 0.2
})
export const FROG_RANGE = 8.5
function stepFrogs(dt: number, gy: number) {
  void gy
  for (const q of fw.frogs) {
    const d = D(q.x, q.z, P.x, P.z), want = Math.atan2(P.x - q.x, P.z - q.z), near = P.y - q.y < 2.8
    if (q.mode === 'idle') { if (d < FROG_RANGE && d > 1.2 && near && !P.hidden && world.dizzy <= 0 && !rockBetween(q.x, q.z)) { q.mode = 'aim'; q.t = 0; sfx.spot() } }
    else if (q.mode === 'aim') {
      q.t += dt; fw.alert = 'frog'
      if (q.t < 0.65) { q.tx = P.x; q.ty = P.y; q.tz = P.z; q.facing += Math.atan2(Math.sin(want - q.facing), Math.cos(want - q.facing)) * Math.min(1, dt * 8) }
      if (q.t >= 1.05) { q.mode = 'shoot'; q.t = 0; sfx.whoosh() }
    } else if (q.mode === 'shoot') {
      q.t += dt; q.tongue = Math.min(1, q.t / 0.12)
      if (q.t < 0.12) continue
      q.mode = 'rest'; q.t = 0
      if (D(P.x, P.z, q.tx, q.tz) < 0.9 && !P.hidden && near && !rockBetween(q.x, q.z)) {
        P.caughtT = 1.8; P.vx = P.vy = P.vz = 0; P.mode = 'ground'
        Object.assign(world.kid, { tx: q.x + Math.sin(q.facing) * 1.2, ty: q.y + 0.8, tz: q.z + Math.cos(q.facing) * 1.2 })
        crisis('frog'); sfx.caught(); toast('꿀꺽… 퉤!', '개구리가 삼키려다 뱉었다. 바위 뒤에서는 혀가 닿지 않는다'); world.dizzy = 3.5
      } else if (d < 12) { sfx.dodge(); toast('혀를 피했다!') }
    } else { q.t += dt; q.tongue = Math.max(0, q.tongue - dt * 6); if (q.t > 2.2) q.mode = 'idle' }
  }
}

/** 거미줄: 닿으면 잠깐 붙들렸다가, 오던 쪽으로 풀려난다 */
function stepWebs() {
  if (P.wetT > 0) return
  for (const w of land.f!.webs ?? []) {
    const x = FX + w.x, y = height(x, w.z) + w.y
    if (Math.abs(P.x - x) > 0.4 || Math.hypot(P.z - w.z, P.y + 0.3 - y) > w.r) continue
    if (P.mode === 'climb') continue
    const side = Math.abs(P.vx) > 0.2 ? -Math.sign(P.vx) : P.x < x ? -1 : 1
    Object.assign(P, { x: x + side * 1, vx: 0, vy: 0, vz: 0, wetT: 1.1, wings: false, fly: 0 })
    crisis('web2', true); sfx.grab(); toast('끈적! 거미줄이다', '빛나는 버섯 곁에 빈틈이 있다')
    return
  }
}

/** 이번 걸음에 있는 탈것들 (그림도 읽는다) */
export const traffic = (l: Lane, t: number) => laneCars(l, t, !!land.f?.signal)
let bellId = ''
function stepLanes(dt: number, gy: number) {
  const f = land.f!
  for (const l of f.lanes ?? []) {
    const base = WHEEL[l.k].base, lx = P.x - FX, last = l.tracks[l.tracks.length - 1], edge = laneEdge(l)
    if (lx < l.tracks[0] - 14 || lx > last + 14) continue
    for (const c of traffic(l, world.t)) {
      const ahead = (P.z - c.z) * l.dir, fast = Math.abs(c.v)
      if (fast < 4) continue
      if (lx > l.tracks[0] - edge && lx < last + edge && ahead > -base && ahead < fast * 1.9 && P.y - gy < 14) fw.alert = 'car'
      if (l.k === 'bike' && ahead > 0 && ahead < fast * 2.4 && bellId !== `${l.tracks[0]}:${c.id}`) { bellId = `${l.tracks[0]}:${c.id}`; sfx.bell(Math.max(0.2, 1 - Math.abs(lx - l.tracks[0]) / 14)) }
      if (world.dizzy > 0) continue
      const reach = 2.4 + (fast * dt) / 2
      const wheel = P.y - gy < 10 && l.tracks.some((x) => Math.abs(lx - x) < l.w / 2 + 0.45) && [c.z, c.z - l.dir * base].some((z) => Math.abs(P.z - z) < reach)
      const body = l.k === 'car' && P.y - gy > 10 && P.y - gy < 46 && lx > l.tracks[0] - 5 && lx < last + 5 && ahead < 16 && ahead > -base - 16
      if (wheel || body) {
        flung('부웅! 바퀴에 치일 뻔했다', l.k === 'car' ? '안전한 길가로 튕겨 나왔다. 차가 멈추는 신호를 기다리자' : '안전한 길가로 튕겨 나왔다. 지나간 틈에 한 차선씩 건너자', 0, 0, 'car')
        world.toss = { t: 0.8, T: 0.8, x0: P.x, z0: P.z, x1: fw.safe.x, z1: fw.safe.z }
        return
      }
      if (l.tracks.some((x) => Math.abs(lx - x) < 6) && Math.abs(P.z - c.z) < 4 && P.mode === 'ground') world.quake = Math.max(world.quake, l.k === 'car' ? 0.1 : 0.05)
    }
  }
}
/** 지금 신호: 건너도 되는가 */
export const canWalk = () => !land.f?.signal || walkSign(world.t)
export { CYCLE }

/** 앉은 사람의 발: 대부분 디디고 있고(벽이다), 가끔 들었다가 쿵 내려온다 */
export const TAP_UP = 1.7
function stepTaps(gy: number) {
  const f = land.f!
  f.taps?.forEach((p, i) => {
    const s = fw.taps[i], u = (world.t + p.ph) % p.every, a = u - (p.every - TAP_UP), was = s.down
    s.down = a < 0; s.up = a < 0 ? 0 : a < 0.5 ? (a / 0.5) * 2 : a < TAP_UP - 0.15 ? 2 : Math.max(0, (2 * (TAP_UP - a)) / 0.15); s.k = a < 0 ? 0 : a / TAP_UP
    const dx = P.x - FX - p.x, dz = P.z - p.z, al = dx * Math.sin(p.face) + dz * Math.cos(p.face), ac = dx * Math.cos(p.face) - dz * Math.sin(p.face), hl = TAP.len / 2, hw = TAP.wid / 2
    if (Math.hypot(dx, dz) > 12 || P.y - gy > (s.down && was ? 4.5 : 1.8)) return
    if (!s.down) { if (Math.abs(al) < hl + 1.4 && Math.abs(ac) < hw + 1.4) fw.alert = 'step' }
    else if (!was) {
      world.quake = Math.max(world.quake, 0.12); sfx.slam()
      if (Math.abs(al) < hl + 0.3 && Math.abs(ac) < hw + 0.3 && world.dizzy <= 0) { const sd = ac < 0 ? -1 : 1; flung('쿵! 발에 밟힐 뻔했다', '발이 들리면 그림자 밖으로 비키자', Math.cos(p.face) * sd, -Math.sin(p.face) * sd, 'ped') }
    } else if (Math.abs(al) < hl && Math.abs(ac) < hw && P.mode === 'ground') {
      // 디디고 있는 신발은 벽이다
      const sd = ac < 0 ? -1 : 1, push = hw - Math.abs(ac); P.x += Math.cos(p.face) * sd * push; P.z -= Math.sin(p.face) * sd * push
    }
  })
}

/** 잠든 새: 곁에서 뛰거나 날면 깨어나 날개를 퍼덕인다 */
function stepOwl(dt: number) {
  const s = land.f!.sleeper, o = fw.owl
  if (!s) return
  o.cd -= dt; o.flap = Math.max(0, o.flap - dt)
  const d = Math.hypot(P.x - FX - s.x, P.y - s.y, P.z - s.z)
  const loud = d < s.r && o.cd <= 0 && world.dizzy <= 0 ? (P.camo || P.mode === 'climb' ? -0.4 : P.fly === 2 ? 0.9 : P.speed > 3.6 ? 0.9 : !P.grounded ? 0.4 : P.speed > 0.5 ? 0.22 : -0.4) : -0.5
  o.noise = Math.max(0, o.noise + loud * dt)
  if (o.noise > 0.25) fw.alert = 'call'
  if (o.noise > 0.35 && !o.warned) { o.warned = true; toast('쉿…', '새가 뒤척인다. 은밀로 살금살금 걷자') }
  if (o.noise === 0) o.warned = false
  if (o.noise >= 1) {
    o.noise = 0; o.cd = 5; o.flap = 1.4
    const a = Math.atan2(P.z - s.z, P.x - FX - s.x); sfx.tweet(); sfx.whoosh()
    flung('푸드덕! 새가 깨어났다', '날갯바람에 밀려났다. 다음에는 은밀로 지나가자', Math.cos(a) * 1.2, Math.sin(a) * 1.2, 'owl')
  }
}

/** 길잡이: 가까이 오면 다음 자리로 날아간다. 앞질러 가면 그다음 자리로 건너뛴다 */
function stepGuide(dt: number) {
  const q = land.f!.guide, g = world.guide
  if (!q || !g.on) return
  const at = (i: number) => { const [x, z, up] = q.path[i]; return { x: FX + x, y: height(FX + x, z) + up, z } }
  const to = at(g.i), dx = to.x - g.x, dy = to.y - g.y, dz = to.z - g.z, d = Math.hypot(dx, dy, dz)
  if (d > 0.1) { const v = Math.min(d, 5.4 * dt); g.x += (dx / d) * v; g.y += (dy / d) * v; g.z += (dz / d) * v; return }
  if (g.i === q.path.length - 1) return
  // 앉아 쉬는 자리에서는 조금 더 기다린다
  if (D(P.x, P.z, g.x, g.z) < (g.i === q.rest ? 5 : 7) || P.x > g.x + 6) { let n = g.i + 1; while (n < q.path.length - 1 && P.x > at(n).x + 6) n++; g.i = n }
}
