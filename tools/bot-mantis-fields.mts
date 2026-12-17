// 사마귀 PART 2 의 2~6 지역 1~4 스테이지 봇: 스테이지마다 기본 길(main)과 다른 길(alt)로 도착해 보고, 배지 셋을 모두 찾고 도착해 본다.
// npx tsx tools/bot-mantis-fields.mts [횟수] [스테이지 ID 의 앞부분] [main|alt|badges|checks]
// 세상을 들여다보고 피하는 "잘하는 아이" 봇이다: 길이 있고 배지에 닿을 수 있음을 확인할 뿐, 사람에게 얼마나 어려운지는 모른다.
const R = new URL('../src/mantis/game/', import.meta.url).href
const W = await import(R + 'world.ts'), I = await import(R + 'input.ts'), L = await import(R + 'level.ts'), F = await import(R + 'fields.ts'), S = await import(R + 'fieldsim.ts')
const { useGame } = await import(R + 'store.ts')
const { player: p, world, step, STEP } = W, { fw } = S, FX = L.FX
const st = () => useGame.getState()
const N = Number(process.argv[2]) || 1, ONLY = process.argv[3] ?? '', KIND = process.argv[4] ?? ''
let T = 0, LIMIT = 400, stuckIn = 0
const X = () => p.x - FX, gy = () => L.height(p.x, p.z)
const playing = () => st().status === 'playing' && T < LIMIT
let trace: string[] = []
useGame.subscribe((s: any, o: any) => { if (s.toast && s.toast !== o.toast) { trace.push(s.toast.title); if (process.env.TRACE) console.log(`    ${T.toFixed(1)}s ${s.toast.title} @(${X().toFixed(1)},${p.z.toFixed(1)}) y${p.y.toFixed(1)}`) } })
/** 벽이나 판 속에 들어가 있는 걸음 (보이면 안 되는 일) */
function watch() {
  if (process.env.POS && Math.floor(T * +process.env.POS) !== Math.floor((T - STEP) * +process.env.POS)) console.log(`      ${T.toFixed(1)} (${X().toFixed(1)},${p.z.toFixed(1)}) y${p.y.toFixed(1)} ${p.mode} on${p.on} g${+p.grounded} e${p.energy.toFixed(2)} fly${p.fly}`)
  const f = L.land.f
  if (!f || p.caughtT > 0 || world.toss.t > 0 || p.mode !== 'ground') return
  const was = stuckIn
  if (p.y < gy() - 0.6) stuckIn++
  for (const q of f.plates ?? []) if (q.top - q.under > 0.5 && X() > q.x0 + 0.1 && X() < q.x1 - 0.1 && p.z > q.z0 + 0.1 && p.z < q.z1 - 0.1 && p.y > q.under + 0.05 && p.y < q.top - 0.4) stuckIn++
  if (process.env.TRACE && stuckIn > was && was % 60 === 0) console.log(`    끼임 ${T.toFixed(1)}s (${X().toFixed(2)},${p.z.toFixed(2)}) y${p.y.toFixed(2)}`)
}
const tick = () => { step(STEP); T += STEP; watch() }
const go = (wx: number, wz: number, k = 1) => { const d = Math.hypot(wx, wz) || 1, sy = Math.sin(I.cam.yaw), cy = Math.cos(I.cam.yaw); wx = (wx / d) * k; wz = (wz / d) * k; I.touch.x = cy * wx - sy * wz; I.touch.z = sy * wx + cy * wz }
const stop = () => { I.touch.x = I.touch.z = 0 }
const calm = () => { stop(); I.touch.fly = false; I.touch.camo = false }
const wait = (ok: () => boolean, secs = 30) => { calm(); for (let t = 0; t < secs * 120 && playing() && !ok(); t++) { const q = fw.fish.find((f: any) => f.mode === 'aim'); if (q && p.on <= -40 && Math.hypot(q.ox - p.x, q.oz - p.z) < 1.5) { const c = L.land.f.pads[-40 - p.on], a = c.x - X(), b = c.z - p.z; if (Math.hypot(a, b) > 0.5) go(a, b); else go(1, 0) } else stop(); tick() } return ok() }
const rest = () => wait(() => p.energy > 0.95 && p.grounded, 8)
const D = (x: number, z: number) => Math.hypot(x - X(), z - p.z)
/** 위험을 비킨다: 발·빗방울·혀. true 면 이번 걸음은 피하는 데 썼다 */
function dodge(): boolean {
  if (p.caughtT > 0) { stop(); return true }
  for (const q of fw.frogs) if (q.mode === 'aim' && q.t > 0.6 && Math.hypot(q.tx - p.x, q.tz - p.z) < 1.4 && p.grounded && !L.waterAt(p.x, p.z)) { const a = Math.atan2(p.z - q.z, p.x - q.x); go(-Math.sin(a), Math.cos(a)); return true }
  const fl = L.land.f
  fl?.taps?.forEach(() => {})
  return false
}
/** 보도를 걷는 사람이 가까운가 */
const pedNear = () => !!L.land.f?.walk && world.peds.some((q: any) => { if (q.wait > 0) return false; const bx = q.x0 + q.dir * q.v * q.t, to = (p.x - bx) * q.dir; return to > -14 && to < 46 && Math.abs(q.z - p.z) < 8 })
function walk(x: number, z: number, r = 0.8, o: { camo?: boolean; secs?: number } = {}) {
  const t0 = T; let last = 1e9, idle = 0
  while (playing() && D(x, z) > r && T - t0 < (o.secs ?? 60)) {
    I.touch.camo = !!o.camo; I.touch.fly = false
    if (!dodge()) {
      go(x - X(), z - p.z)
      if (p.mode === 'climb') I.queueJump()
      // 나아가지 못하면 뛰어 본다 (낮은 턱, 틈, 바위)
      const d = D(x, z); if (d < last - 0.02) { last = d; idle = 0 } else if (++idle > 30) { idle = 0; last = d + 0.5; if (p.grounded && !o.camo) I.queueJump() }
    }
    tick()
  }
  calm()
  return D(x, z) <= r + 0.5
}
/** 한 걸음 앞이 물이고 발판도 없는가: 여기서 뛴다 */
function edge(dx: number, dz: number) {
  const d = Math.hypot(dx, dz) || 1, x = p.x + (dx / d) * 0.6, z = p.z + (dz / d) * 0.6
  return !!L.waterAt(x, z) && !S.fieldSupport(x, z, p.y + 0.1, -9) && !L.FIELD_THINGS[L.land.id].some((t: any) => Math.hypot(t.x - x, t.z - z) < t.tr && Math.abs(t.h - p.y) < 0.4)
}
/** 뛰어서 그 자리에 내려선다. at 은 맵 안의 자리 */
function hop(at: () => number[], secs = 8, r = 0.5) {
  let slow = 0
  for (let t = 0; t < secs * 120 && playing(); t++) {
    const [x, z] = at(), d = D(x, z)
    slow = p.grounded && p.wetT <= 0 && p.speed < 0.5 ? slow + 1 : 0
    if (p.grounded && d < r) { stop(); return true }
    if (p.mode === 'climb') { I.touch.x = 0; I.touch.z = -1; tick(); continue }
    go(x - X(), z - p.z, Math.min(1, 0.35 + d * 0.5))
    if (p.grounded && d > Math.max(0.9, r) && p.wetT <= 0 && (d < 4.4 || edge(x - X(), z - p.z) || slow > 30)) I.queueJump()
    if (!p.grounded && d < 0.3) stop()
    tick()
  }
  stop(); return false
}
const hops = (list: readonly (readonly number[])[]) => { for (const q of list) if (!hop(() => [q[0], q[1]])) return false; return true }
/** 날아서 (x, z) 의 높이 y 에 내려앉는다. 지나는 높이는 y + up */
function fly(x: number, z: number, y?: number, r = 1.1, up = 3, secs = 25) {
  const t0 = T
  while (playing() && T - t0 < secs) {
    if (p.caughtT > 0) { calm(); tick(); continue }
    const d = D(x, z), top = y ?? L.height(FX + x, z)
    if (p.mode === 'climb') { if (d < 3.5 && p.y < top) { I.touch.x = 0; I.touch.z = -1; I.touch.fly = false; tick(); continue } I.queueJump(); tick(); continue }
    if (p.grounded) { if (d < r + 0.4 && Math.abs(p.y - top) < 1.2) break; if (p.wetT <= 0) I.queueJump() } else if (!p.wings) I.queueJump()
    const want = top + (d > 4 ? up : 1.2)
    // 판 위에 내릴 때는 판 밑으로 들어가지 않게 옆에서 먼저 떠오른다
    if (y !== undefined && d < 4 && p.y < top - 2.6 && S.fieldSupport(FX + x, z, 1e3, -99)) { go(X() - x, p.z - z, d < 3 ? 1 : 0); I.touch.fly = p.energy > 0.02; tick(); continue }
    go(x - X(), z - p.z, d < r ? 0.15 : 1); if (d < r * 0.5 && !p.grounded) stop()
    I.touch.fly = p.y < want && p.energy > 0.02 && (d > r || p.y < top)
    if (d < r * 0.6 && p.y > top + 0.4 && p.wings) { I.touch.fly = false; if (p.y > top + 2) I.queueDrop() }
    tick()
  }
  calm()
  return D(x, z) < r + 1 && p.grounded
}
/** 기둥을 타고 꼭대기(또는 높이 y)까지 오른다 */
function climb(x: number, z: number, y = 1e9, secs = 40) {
  const t0 = T
  while (playing() && T - t0 < secs) {
    if (p.mode === 'climb') { if (p.y > y) break; I.touch.x = 0; I.touch.z = -1 } else if (p.grounded && p.on >= L.FIRST_FIELD && Math.hypot(L.PLANTS[p.on].x - FX - x, L.PLANTS[p.on].z - z) < 0.5) break
    else { go(x - X(), z - p.z); if (p.grounded && p.speed < 0.3 && T - t0 > 1 && Math.floor(T * 120) % 60 === 0) I.queueJump() }
    tick()
  }
  stop()
  return p.mode === 'climb' || p.on >= 0
}
/** 꼭대기 가장자리로 걸어 나가 줄기를 잡고 내려온다 */
function down(x: number, z: number) { for (let t = 0; t < 120 * 20 && playing() && !(p.grounded && p.on === -1); t++) { if (p.mode === 'climb') { I.touch.x = 0; I.touch.z = 1 } else go(x - X(), z - p.z); tick() } calm() }
/** 꼭대기에 오른다: 가까우면 날고, 안 되면 줄기를 탄다 */
const thing = (id: string) => L.FIELD_THINGS[L.land.id].find((t: any) => t.id === id)
function perch(x: number, z: number, y: number) { for (let n = 0; n < 4 && playing(); n++) { rest(); if (fly(x, z, y)) return true } return climb(x, z) }
/** 배 i 에 올라탄다: 둑 b 에서 기다리다가 배가 닿을 만큼 오면 뛴다. 건너편 자리 out 가까이 가면 내린다 */
const raft = (i: number) => fw.rafts[i]
function board(i: number, b: [number, number], near = 5.2) {
  for (let n = 0; n < 4 && playing(); n++) {
    if (p.on !== -20 - i && D(...b) > 1.2 && !L.waterAt(p.x, p.z)) walk(...b, 0.5, { secs: 20 })
    wait(() => Math.hypot(raft(i).x - p.x, raft(i).z - p.z) < near, 45)
    if (hop(() => [raft(i).x - FX, raft(i).z], 4, 0.7) && p.on === -20 - i) return true
  }
  return false
}
function ride(i: number, out: [number, number], near = 5.2) {
  for (let t = 0; t < 60 * 120 && playing() && p.on === -20 - i && Math.hypot(raft(i).x - FX - out[0], raft(i).z - out[1]) > near; t++) {
    const q = fw.fish.find((f: any) => f.mode === 'aim')
    const o = q && q.raft === i ? [raft(i).x - p.x - (Math.sign(q.ox) || 1) * 1.3, raft(i).z - p.z] : [raft(i).x - p.x, raft(i).z - p.z]
    if (Math.hypot(o[0], o[1]) < 0.2) stop(); else go(o[0], o[1], 0.7)
    tick()
  }
  return hop(() => out, 4, 0.8)
}
/** 차선을 하나씩 건넌다: 바퀴가 지나간 뒤 다음 안전한 x 까지 */
function cross(xs: number[]) {
  const f = L.land.f
  for (const x of xs) for (let n = 0; n < 6 && playing() && X() < x - 0.8; n++) {
    const from = X(), need = (x - from) / 5 + 0.6
    wait(() => world.dizzy <= 0 && !(f.lanes ?? []).some((l: any) => { if (l.tracks[l.tracks.length - 1] + l.w < from || l.tracks[0] - l.w > x) return false; const base = F.WHEEL[l.k].base
      for (let u = 0; u <= need; u += 0.1) for (const c of S.traffic(l, world.t + u)) if (Math.abs(c.v) > 3 || l.k === 'car') { const a = (p.z - c.z) * l.dir; if (a > -base - 9 && a < 8) return true } return false }), 40)
    walk(x, p.z, 0.6, { secs: need + 3 })
  }
}

interface Plan { main: () => void; alt: () => void; badges: [() => void, () => void, () => void]; after?: () => void }
const PATH = (pts: [number, number][], r = 1.2) => { for (const q of pts) walk(q[0], q[1], r) }
const low = (x: number, z: number, via: [number, number][] = []) => () => { PATH(via); walk(x, z, 0.5) }
const FLOWERS1 = [[12, 3], [17, -1], [22, 4], [27, 0], [33, -4], [38, 1], [43, 5], [48, 0], [54, -4], [60, 1], [66, 5], [72, 0], [79, -3], [90, 0]]
const topOf = (x: number, z: number) => L.FIELD_THINGS[L.land.id].find((t: any) => Math.hypot(t.x - FX - x, t.z - z) < 0.2)!.h
const CLIFFS: [number, number][] = [[14, -8], [22, -13], [34, -13], [42, 2], [45.6, 12.6], [52, 13], [63, 13], [70, 5], [78, -11], [84, -11], [97, -11], [103, -4], [107, 0]]
const FRONT = (n: number) => CLIFFS.slice(n)
const PLANS: Record<string, Plan> = {
  'sunflower.s01': {
    main: () => { for (const [x, z] of FLOWERS1) { for (let n = 0; n < 3 && playing() && !(p.on >= 0 && D(x, z) < 2.5 && p.y > topOf(x, z) - 0.4); n++) fly(x, z, topOf(x, z), 0.8, 2.4); rest() } },
    alt: () => { PATH([[16, -4], [34, 3], [54, -1], [74, 3], [86, 0]]); climb(90, 0) },
    badges: [low(18, -7.4), () => perch(50, -14, thing('high').h), () => { PATH([[60, -2], [80, 13]]); climb(76, 13, thing('wide').h - 2) }],
  },
  'sunflower.s02': {
    main: () => { const g = world.guide; for (let t = 0; t < 120 * 150 && playing(); t++) { const d = Math.hypot(g.x - p.x, g.z - p.z); if (d > 2) { const k = L.land.f.guide.path; const i = k.findIndex((q: any) => Math.hypot(q[0] + FX - g.x, q[1] - g.z) < 0.4); if (i >= 0) { walk(k[i][0], k[i][1], 3, { secs: 12 }) } else tick() } else { stop(); tick() } } },
    alt: () => { PATH([[10, 8], [24, 11], [44, 13]]); rest(); fly(60, 12, undefined, 2, 4); rest(); fly(76, 12, undefined, 2, 8); rest(); fly(86, 8, undefined, 2, 8); PATH([[92, 10], [100, 15]]) },
    badges: [() => perch(12, -4, thing('first').h), () => { PATH([[24, 0], [48, -1], [50, -9], [55, -14]]); perch(57, -18, thing('rest').h) }, () => { PATH([[50, -8], [48, -1]]); rest(); PATH([[43, 1], [43.6, 11]]); PATH([[50, 20], [59, 21]]); walk(64.6, 20.7, 0.5) }],
    after: () => { PATH([[58, 20], [50, 18], [43.6, 11], [43.6, 0], [48, -1], [50, -8], [57, -14], [74, -16], [86, -9], [87, 5], [92, 10], [100, 15]]) },
  },
  'sunflower.s03': {
    main: () => PATH([[18, 0], [24, 17], [46, 17], [50, 2], [56, -2], [70, -2], [72.6, 10], [74, 18], [92, 14], [106, 0]]),
    alt: () => { PATH([[18, 0], [24.6, 0]]); walk(44, 0, 0.8, { camo: true, secs: 40 }); PATH([[50, 0], [56, -2], [68, -1]]); walk(73, -2); walk(92, -2, 1, { camo: true, secs: 40 }); walk(106, 0) },
    badges: [low(10.5, 8), () => { PATH([[18, 0], [24, -17], [42, -17]]); perch(46, -21, thing('small').h) }, () => { PATH([[48, -8], [51, 0], [56, -2], [70, -2], [73, 10]]); walk(70.8, 14.6, 0.5) }],
    after: () => PATH([[74, 18], [92, 14], [106, 0]]),
  },
  'sunflower.s04': {
    main: () => PATH(CLIFFS),
    alt: () => { for (const [x, z, tx, tz] of [[22.5, 6, 33, 4], [51, -6, 62, -2], [78.5, 12, 97, 4]]) { walk(x, z, 1.4); for (let n = 0; n < 4 && playing() && X() < tx - 4; n++) { if (D(x, z) > 2) walk(x, z, 1.4); I.queueJump(); for (let t = 0; t < 120 * 3 && playing(); t++) { if (!p.grounded && !p.wings) I.queueJump(); go(x - X(), z - p.z, 0.5); I.touch.fly = false; tick() } fly(tx, tz, undefined, 2, 3) } rest() } walk(107, 0) },
    badges: [low(12, 13), () => { PATH(CLIFFS.slice(0, 3)); perch(42, -13, thing('sway').h) }, () => { PATH(CLIFFS.slice(3, 7)); PATH([[72, 8], [79, 14]]); perch(82, 15, thing('sail').h) }],
    after: () => PATH(FRONT(8)),
  },
  'stream.s01': {
    main: () => { board(0, [25.4, -6]); ride(0, [47.4, -7]); PATH([[50, -4.4], [56.4, -6]]); board(1, [57, -8.4]); ride(1, [79, -9]); PATH([[84, -4], [94, 0]]) },
    alt: () => { walk(25.4, -20); hops(L.land.f.rocks.slice(0, 12).map((r: any) => [r.x, r.z])); hop(() => [79.4, -20]); PATH([[86, -8], [94, 0]]) },
    badges: [low(21.5, 15), () => { board(2, [25.4, 11], 5.8); }, () => { for (let n = 0; n < 4 && playing() && Math.hypot(X() - 52, p.z + 8) > 6; n++) { if (p.on === -22) ride(2, [25.4, 11], 5.6); board(0, [25.4, -6]); ride(0, [47.4, -7]) } PATH([[50, -12]]); walk(55, -12, 0.5) }],
    after: () => { PATH([[56.4, -9]]); board(1, [57, -8.4]); ride(1, [79, -9]); PATH([[84, -4], [94, 0]]) },
  },
  'stream.s02': {
    main: () => { for (let n = 0; n < 5 && playing() && X() < 89; n++) { if (X() < 14) walk(13.4, 0, 0.5); hops(L.land.f.rocks.slice(0, 6).map((r: any) => [r.x, r.z]).filter((q: any) => q[0] > X() + 1)); if (X() < 46) { hop(() => [43, -4]); hop(() => [47.6, -3.9]) } if (X() < 61) walk(60.6, -3.9, 0.5, { secs: 10 }); hops([...L.land.f.rocks.slice(6, 12).map((r: any) => [r.x, r.z]), [91.4, -0.4]].filter((q: any) => q[0] > X() + 1)) } walk(96, 0) },
    alt: () => { for (let n = 0; n < 6 && playing() && X() < 89; n++) { if (X() < 14) walk(13.4, 0, 0.5); hops([...L.land.f.rocks.slice(0, 6).map((r: any) => [r.x, r.z]), [43.4, -2], ...L.land.f.rocks.slice(12, 17).map((r: any) => [r.x, r.z]), ...L.land.f.rocks.slice(7, 12).map((r: any) => [r.x, r.z]), [91.4, -0.4]].filter((q: any) => q[0] > X() + 1)) } walk(96, 0) },
    badges: [() => { walk(13.4, 0, 0.5); hop(() => [17, 0]) }, () => { for (let n = 0; n < 5 && playing() && X() < 46.5; n++) { hops(L.land.f.rocks.slice(1, 6).map((r: any) => [r.x, r.z]).filter((q: any) => q[0] > X() + 1)); hop(() => [43, -4]); hop(() => [47.6, -3.9]) } walk(54, -3.9, 0.6) }, () => { walk(59.6, -3.9, 0.4); hop(() => [60, -8]); hop(() => [61.2, -13.2]) }],
    after: () => { hop(() => [60, -8]); hop(() => [60.4, -4]); hops([...L.land.f.rocks.slice(6, 12).map((r: any) => [r.x, r.z]), [91.4, -0.4]]); walk(96, 0) },
  },
  'stream.s03': {
    main: () => { for (let n = 0; n < 6 && playing() && X() < 83; n++) { if (X() < 15.6) walk(14.8, -3, 0.5); if (X() < 32) hops([[19.6, -3], [24.8, 0], [30, 3]].filter((q) => q[0] > X() + 1)); if (X() > 28 && X() < 40) { wait(() => raft(0).x - FX < 35.6, 14); hop(() => [raft(0).x - FX, raft(0).z], 4, 0.8); if (p.on === -20) ride(0, [45.6, -3.4], 5) } if (X() > 40) { if (X() < 50) hop(() => [50.6, 1.6]); if (X() < 55) hop(() => [56, -2.4]); if (X() < 60) { wait(() => raft(1).x - FX < 61.8, 16); hop(() => [raft(1).x - FX, raft(1).z], 4, 0.8) } if (p.on === -21) ride(1, [73, 2], 5); if (X() > 70) hops([[78.6, 0.4], [85.6, 0.4]]) } } walk(92, 0) },
    alt: () => { walk(14.8, 19.6, 0.6); for (let n = 0; n < 5 && playing() && X() < 83; n++) { if (X() < 15.6) walk(14.8, 19.6, 0.5); hops([...L.land.f.rocks.slice(1).map((r: any) => [r.x, r.z]), [86, 20]].filter((q: any) => q[0] > X() + 1)) } walk(92, 0) },
    badges: [low(10.6, -11), () => { for (let n = 0; n < 6 && playing() && !(world.bugs[world.adv.on] & 2); n++) { if (X() < 15.6) walk(14.8, -3, 0.5); hops([[19.6, -3], [24.8, 0], [30, 3]].filter((q) => q[0] > X() + 1)); wait(() => raft(0).x - FX < 35.6, 14); hop(() => [raft(0).x - FX, raft(0).z], 4, 0.6) } }, () => { for (let n = 0; n < 6 && playing() && !(world.bugs[world.adv.on] & 4); n++) { if (p.on === -20) ride(0, [45.6, -3.4], 5); else PLANS['stream.s03'].badges[1](); if (X() > 40) hop(() => [50.6, 1.6]); else if (X() < 16) { hops([[19.6, -3], [24.8, 0], [30, 3]]); wait(() => raft(0).x - FX < 35.6, 14); hop(() => [raft(0).x - FX, raft(0).z], 4, 0.8) } } }],
    after: () => PLANS['stream.s03'].main(),
  },
  'stream.s04': {
    main: () => { walk(12, -6.4, 0.5); for (let n = 0; n < 4 && playing() && X() < 50; n++) { walk(16, -6.4, 0.5); const i = (() => { let k = 0; wait(() => { k = fw.rafts.findIndex((r: any) => r.x - FX < 14.4 && r.x - FX > 11.2 && r.y > 10); return k >= 0 }, 20); return k })(); if (i < 0) continue; hop(() => [raft(i).x - FX + 1, raft(i).z], 3, 1.2); for (let t = 0; t < 120 * 20 && playing() && p.on === -20 - i && X() < 75.5; t++) { const a = raft(i).x - p.x, b = raft(i).z - p.z; if (Math.hypot(a, b) < 0.25) stop(); else go(a, b, 0.6); tick() } } hop(() => [81, 0], 5, 1); PATH([[88, 0], [98, 0]]) },
    alt: () => { PATH([[30, -14], [44, -18], [54, -19], [66, -19], [82, -12], [98, 0]]) },
    badges: [() => { walk(8, -8); walk(6, 0); PATH([[7, 8]]); walk(13.5, 8.4, 0.5) }, () => { walk(15, 6.4, 0.5); for (let n = 0; n < 5 && playing() && !(world.bugs[world.adv.on] & 2); n++) { wait(() => raft(0).x - FX < 14 && raft(0).y > 10, 20); hop(() => [raft(0).x - FX + 1, raft(0).z], 3, 1.2) } }, () => { for (let t = 0; t < 120 * 20 && playing() && p.on <= -20 && X() < 74; t++) { stop(); tick() } if (X() > 50) { hop(() => [80.6, 0], 5, 1); PATH([[82, 10], [70, 18], [64, 18]]) } else { PATH([[40, 9], [50, 12]]); fly(66, 15, undefined, 2); } walk(63, 14.4); walk(59, 14.4, 0.5) }],
    after: () => PATH([[64, 18], [80, 14], [98, 0]]),
  },
  'storm.s01': {
    main: () => PATH([[14, 2], [24, -3], [34, 3], [45, -2], [56, 3], [67, -1], [84, 1]]),
    alt: () => { PATH([[12, 8], [28, 14]]); rest(); fly(46, 9, thing('dew').h); rest(); fly(84, 0, thing('goal').h, 1.5); rest(); down(84, 7) },
    badges: [low(21, -11), () => perch(46, 9, thing('dew').h), () => { PATH([[62, -8], [70, -14]]); climb(66, -14, thing('deep').h - 2) }],
  },
  'storm.s02': {
    main: () => { for (const t of L.FIELD_THINGS['storm.s02'].slice(0, 13)) { for (let n = 0; n < 3 && playing() && !(p.on >= 0 && Math.hypot(t.x - p.x, t.z - p.z) < 1.4 && p.y > t.h - 0.4); n++) fly(t.x - FX, t.z, t.h, 0.5, 2); wait(() => p.energy > 0.7, 4) } for (let n = 0; n < 4 && playing(); n++) { rest(); fly(96, 0, 9.6, 2) } },
    alt: () => { PATH([[18, 4], [20, 14], [50, 18], [84, 13], [88, -2]]); climb(89, -8); hop(() => [92.4, -7]); hop(() => [94, -3], 5, 1.5); if (playing()) climb(96, 0) },
    badges: [low(16.2, 10), () => { PATH([[20, 14], [44, 17], [52, 2]]); walk(51, -4); climb(48, -4, L.height(FX + 48, -4) + 3.6) }, () => { PATH([[52, 16], [70, 13]]); climb(74, 12) }],
    after: () => { PATH([[84, 13], [88, 6], [88, -2]]); climb(89, -8); hop(() => [92.4, -7]); hop(() => [94, -3], 5, 1.5); if (playing()) climb(96, 0) },
  },
  'storm.s03': {
    main: () => { for (let n = 0; n < 4 && playing() && X() < 44; n++) { board(0, [17.2, -1], 6.2); ride(0, [46.6, 0], 5.6) } for (let n = 0; n < 4 && playing() && X() < 82; n++) { PATH([[50, 3]]); board(1, [54.4, 3], 5.6); ride(1, [84.4, 3], 5.6) } PATH([[86, 1]]); climb(96, 0) },
    alt: () => { PATH([[10, 12], [16, 12], [30, 20], [46, 18], [52, -10], [62, -19], [84, -17], [88, -2]]); climb(96, 0) },
    badges: [low(17.6, -13), () => { board(0, [17.2, -1], 6.2) }, () => { if (p.on === -20) ride(0, [46.6, 0], 5.6); for (let n = 0; n < 4 && playing() && X() < 44; n++) { board(0, [17.2, -1], 6.2); ride(0, [46.6, 0], 5.6) } PATH([[52, -10], [60, -17]]); perch(69, -10.4, thing('lone').h) }],
    after: () => { rest(); fly(70, -18, undefined, 1.5); PATH([[84, -17], [88, -2]]); climb(96, 0) },
  },
  'storm.s04': {
    main: () => { for (let n = 0; n < 8 && playing() && X() < 89; n++) { if (X() < 18) walk(17, 8, 0.6); hops([[24, 14], [33, 17], [43, 16.4], [53, 17], [62.4, 14.6], [67.6, 11.4], [72.4, 8], [80.4, 7], [85.4, 3], [91.6, 2]].filter((q) => q[0] > X() + 1.2)) } walk(101, 0) },
    alt: () => { for (let n = 0; n < 10 && playing() && X() < 89; n++) { if (X() < 18) walk(16.8, 0, 0.6); hops([[22, 2], [26.6, -2], [31, -6], [36, -8], [41, -10], [46.4, -7.6], [52, -4.4], [55.4, -9], [57.6, -14], [66, -17.4], [73.6, -13], [79, -13.6], [85, -9], [91.6, -7]].filter((q) => q[0] > X() + 1.2)) } walk(101, 0) },
    badges: [low(13.4, -8), () => { for (let n = 0; n < 4 && playing() && !(world.bugs[world.adv.on] & 2); n++) { if (X() < 18) walk(16.8, 0, 0.6); hops([[22, 2], [26.6, -2], [31, -6]].filter((q) => q[0] > X() + 1.2)) } }, () => { for (let n = 0; n < 8 && playing() && !(world.bugs[world.adv.on] & 4); n++) { if (X() < 18) { walk(16.8, 8, 0.6) } else if (X() < 34 && p.z < 4) { hops([[26.6, -2], [22, 2], [26.4, 7.6], [24.4, 13]]) } hops([[24, 14], [33, 17], [43, 16.4], [53, 17], [62.4, 14.6], [67.6, 11.4], [72.4, 8], [79.6, 7.4]].filter((q) => q[0] > X() + 1.2)); walk(81.6, 5, 0.6, { secs: 5 }) } }],
    after: () => { for (let n = 0; n < 6 && playing() && X() < 89; n++) hops([[85.4, 3], [91.6, 2]].filter((q) => q[0] > X() + 1.2)); walk(101, 0) },
  },
  'city.s01': {
    main: () => { PATH([[12, 15.4], [24, 15]]); for (const x of [36, 48, 60, 72, 84, 96]) { wait(() => !pedNear(), 8); walk(x, 15, 1) } wait(() => !pedNear() && world.peds.every((q: any) => q.wait > 0 || Math.abs(q.x0 + q.dir * q.v * q.t - p.x) > 60), 40); PATH([[104, 0], [106, -14], [108, -20.5]]) },
    alt: () => { wait(() => world.peds.every((q: any) => q.wait > 0 || Math.abs(q.x0 + q.dir * q.v * q.t - p.x) > 55), 40); PATH([[16, 8], [23, -14]]); hop(() => [24.4, -16.8], 5, 0.8); hop(() => [27.6, -17], 5, 0.8); walk(96.6, -17, 0.8); PATH([[102, -20], [108, -20.5]]) },
    badges: [low(18, 15.4), () => { wait(() => world.peds.every((q: any) => q.wait > 0 || Math.abs(q.x0 + q.dir * q.v * q.t - p.x) > 55), 40); PATH([[16, 8], [23, -14]]); hop(() => [24.4, -16.8], 5, 0.8); hop(() => [27.6, -17], 5, 0.8); walk(62, -17, 0.6) }, () => { walk(71.6, -17, 0.6); wait(() => world.peds.every((q: any) => q.wait > 0 || Math.abs(q.x0 + q.dir * q.v * q.t - p.x) > 50), 40); walk(72, -12, 0.8); walk(72, 0, 0.6) }],
    after: () => { wait(() => !pedNear(), 20); PATH([[84, -14], [99, -14.6], [104, -18], [108, -20.5]]) },
  },
  'city.s02': {
    main: () => PATH([[12, 0], [27, 4], [40, 9], [43, 12], [54, 18], [66, 3], [76, 3], [90, 0], [98, 0]]),
    alt: () => { PATH([[13, -9], [14.4, -13]]); climb(16.1, -12.3); walk(20, -15.5, 1); rest(); fly(32, -5, 15.9, 3); rest(); fly(56, 8, 15.9, 3); rest(); fly(79, -6, 15.9, 3); rest(); fly(98, 0, undefined, 1.5) },
    badges: [low(16.8, 14.6), () => { PATH([[30, 10], [39, 8]]); climb(41.1, 6.2); walk(45, 3, 0.8) }, () => { PATH([[46, -4], [60, -4], [73, 2], [80, 0]]); walk(81, -6, 0.5) }],
    after: () => PATH([[84, 0], [90, 0], [98, 0]]),
  },
  'city.s03': {
    main: () => { walk(18, 0, 0.6); cross([28.6, 39.4]); PATH([[47, -1], [59, -1]]); cross([69, 79]); PATH([[90, 0], [102, 0]]) },
    alt: () => { walk(18, 0, 0.6); cross([28.6, 39.4]); PATH([[47, -2.4]]); climb(50, -2.4); rest(); for (let n = 0; n < 3 && playing() && X() < 80; n++) { wait(() => !S.traffic(L.land.f.lanes[2], world.t + 1.5).some((c: any) => Math.abs(c.z - p.z) < 50), 20); fly(84, 0, undefined, 2, 12) } walk(102, 0) },
    badges: [() => { walk(18, 0, 0.6); cross([28.6, 39.4]); walk(48.6, -14, 0.5) }, () => { PATH([[47, 4]]); climb(50, 10); walk(50, 5.4, 0.6) }, () => { walk(59, 4); cross([69, 79]); walk(91.6, 22, 0.5) }],
    after: () => PATH([[96, 10], [102, 0]]),
  },
  'city.s04': {
    main: () => { walk(17.6, 0, 0.6); cross([47.6]); walk(54.4, 0, 0.6); cross([84.6]); PATH([[92, 0], [101, 0]]) },
    alt: () => { PATH([[10, -12]]); climb(13, -12); rest(); wait(() => world.t % F.CYCLE > 12.8 && world.t % F.CYCLE < 14, 30); for (let t = 0; t < 120 * 14 && playing() && X() < 90; t++) { if (p.grounded && X() < 30) I.queueJump(); else if (!p.wings && X() < 30) I.queueJump(); go(1, (0 - p.z) * 0.02); I.touch.fly = p.energy > 0.05 && p.y < 26; tick() } calm(); wait(() => p.grounded, 15); if (X() < 84) { walk(54.4, 0, 0.8); cross([84.6]) } walk(101, 0) },
    badges: [low(15.6, 11.6), () => { walk(17.6, 0, 0.6); cross([47.6]); walk(51, -9.6, 0.6) }, () => { walk(48, 0, 0.6); for (let n = 0; n < 6 && playing() && X() > 17; n++) { wait(() => world.t % F.CYCLE > 13.5 && world.t % F.CYCLE < 14.5, 25); walk(17, 0, 0.6, { secs: 9 }) } PATH([[10, -12]]); climb(13, -12) }],
    after: () => { walk(17.6, 0, 0.6); cross([47.6]); walk(54.4, 0, 0.6); cross([84.6]); walk(101, 0) },
  },
  'night.s01': {
    main: () => PATH([[14, 0], [26, -7], [38, 4], [45, 9.6], [56, 8], [66, -2], [72, -4.6], [80, -5], [95, 0]]),
    alt: () => { PATH([[26, -7], [38, -2]]); rest(); fly(56, -2, undefined, 2, 8); rest(); fly(80, 4, undefined, 2, 8); walk(95, 0) },
    badges: [low(16.4, -11.4), () => { PATH([[26, -7], [38, 4], [45, 9.6], [52, 12]]); perch(55, 15, thing('shine').h) }, () => { PATH([[56, 8], [66, -2], [72, -4.6], [85, -7], [85, -11]]); rest(); fly(85, -18, undefined, 1.5, 7); walk(80.6, -23.6, 0.6) }],
    after: () => { walk(84, -18); rest(); fly(84, -8, undefined, 1.5, 8); walk(95, 0) },
  },
  'night.s02': {
    main: () => { for (const [x, z] of [[14, 0], [20, 3.6], [26.6, 0], [33, -4.6], [40, -1], [47.6, 3], [65, -3], [78, -3]]) { const m = L.MUSHROOMS.find((q: any) => Math.hypot(q.x - FX - x, q.z - z) < 0.2); for (let n = 0; n < 4 && playing() && !(p.grounded && D(x, z) < m.r && p.y > m.under); n++) fly(x, z, m.top, 0.9, 2.4); wait(() => p.energy > 0.9, 5) } fly(96, 0, undefined, 1.5) },
    alt: () => PATH([[10, 8], [30, 8], [40, 8.4], [48, 14], [52, 17], [70, 16], [84, 8], [96, 0]]),
    badges: [low(14, -11.2), () => { PATH([[10, 8], [30, 8], [40, 8.4], [48, 14], [52, 17], [70, 16], [71, 6]]); const m = L.MUSHROOMS.find((q: any) => Math.hypot(q.x - FX - 71, q.z - 1) < 0.2); perch(71, 1, m.top) }, () => { PATH([[71, 8], [70, 16], [52, 17], [48, 14], [40, 8.4], [30, 8], [34.4, 11]]); walk(36.6, 14, 0.6); walk(37.2, 18.2, 0.6) }],
    after: () => { PATH([[36.6, 14], [33, 11], [31, 8], [40, 8.4], [48, 14], [52, 17], [70, 16], [84, 8], [96, 0]]) },
  },
  'night.s03': {
    main: () => PATH([[22, 2], [26, 8], [31, 8], [40, 4], [44, -10], [49, -10], [56, -12], [61, 2], [66, 2], [74, 8], [78, 14], [83, 14], [90, 8], [101, 0]]),
    alt: () => { PATH([[22, 2], [26, 8], [31, 8], [40, 4], [44, -10], [49, -10], [51, -6]]); climb(54, -3, 8.4); for (let n = 0; n < 4 && playing() && !(p.grounded && p.y > 7); n++) { I.queueJump(); hop(() => [56.4, -3], 2, 0.7) } walk(71, -3, 0.6); rest(); fly(80, 14, undefined, 1.2, 4); PATH([[84, 14], [90, 8], [101, 0]]) },
    badges: [low(18.6, 15), () => { PATH([[21, 6], [26, 8], [31, 8], [40, 4], [44, -10], [49, -10], [57, -12], [57, -7]]); rest(); for (let n = 0; n < 4 && playing() && p.y < 7; n++) fly(58, -3, 7.6, 0.7, 2); walk(63.5, -3, 0.5) }, () => { walk(68, -3); rest(); fly(71, 4, undefined, 1.5); PATH([[74, 8], [78, 14], [83, 14], [90, 6], [98, -10], [101, -17]]); perch(98, -18, thing('veil').h) }],
    after: () => PATH([[101, -10], [101, 0]]),
  },
  'night.s04': {
    main: () => { walk(14, 0); climb(18, 0); walk(37.4, 0, 0.5); hop(() => [38.4, -4], 5, 0.9); hop(() => [42.6, -6.2], 5, 0.9); for (let n = 0; n < 3 && playing() && p.y < 12; n++) fly(47, -5.6, 12.2, 0.7, 2); hop(() => [48, -7.6], 5, 0.9); for (let n = 0; n < 3 && playing() && p.y < 15.5; n++) fly(50.4, -2.6, 16, 0.8, 2); hop(() => [50.2, 1.6], 5, 0.8); for (let n = 0; n < 3 && playing() && p.y < 19.5; n++) fly(45.6, 5.9, 19.8, 0.7, 2); rest(); for (let n = 0; n < 3 && playing() && p.y < 22; n++) fly(50, 5.4, 22.6, 0.8, 2); walk(64, 5.4, 0.8) },
    alt: () => { PATH([[30, 5], [37, 2]]); climb(44, 0); rest(); fly(60, 5.4, 22.6, 0.8, 4); walk(64, 5.4, 0.8) },
    badges: [low(14.4, -13.6), () => { PATH([[26, -6], [37, 3]]); climb(44, 0); rest(); fly(50, -7.6, 14.2, 0.7, 4, 12); if (p.y > 12 && p.y < 15) walk(54.6, -7.6, 0.5, { camo: true, secs: 12 }) }, () => { walk(50, -7.6, 0.8, { camo: true, secs: 14 }); rest(); for (let n = 0; n < 4 && playing() && !(world.bugs[world.adv.on] & 4); n++) { if (p.y < 12) { PATH([[50, 10], [37, 3]]); climb(44, 0); rest() } fly(50.2, 1.6, 17.9, 0.8, 3, 12) } }],
    after: () => { for (let n = 0; n < 3 && playing() && p.y < 19.5; n++) fly(45.6, 5.9, 19.8, 0.7, 2); rest(); for (let n = 0; n < 4 && playing() && p.y < 22; n++) { if (p.y < 12) { PATH([[37, 3]]); climb(44, 0); rest() } fly(50, 5.4, 22.6, 0.8, 2) } walk(64, 5.4, 0.8) },
  },
}
let bad = 0
const causes = () => world.crises.filter((c: any) => c.counted).map((c: any) => `${c.why}@${(c.x - FX).toFixed(0)},${c.z.toFixed(0)}`).join(' ')
for (const id of Object.keys(PLANS)) {
  if (ONLY && !id.startsWith(ONLY)) continue
  const adv = L.STAGE_IDS.indexOf(id), pl = PLANS[id]
  for (const kind of ['main', 'alt', 'badges'] as const) for (let n = 0; n < N; n++) {
    if (KIND && KIND !== kind) continue
    localStorageClear(); W.startAdventure(adv, undefined, true); world.bugs[adv] = 0; T = 0; trace = []; stuckIn = 0; calm()
    const at: string[] = []
    if (kind === 'badges') {
      for (const i of [0, 1, 2]) { const t0 = T; pl.badges[i](); const ok = !!(world.bugs[adv] & (1 << i)); at.push(`${'ABC'[i]} ${ok ? 'OK' : `FAIL(${X().toFixed(1)},${p.z.toFixed(1)},y${p.y.toFixed(1)} ${p.mode})`} ${(T - t0).toFixed(0)}s`) }
      if (playing()) (pl.after ?? pl.alt)()
    } else pl[kind]()
    for (let t = 0; t < 360 && playing(); t++) tick()
    const c = st().clear, done = st().status === 'clear', good = done && (kind !== 'badges' || c.stars === 3) && stuckIn === 0
    if (!good) bad++
    console.log(`${good ? 'OK  ' : 'FAIL'} ${id.padEnd(14)} ${kind.padEnd(6)} ${T.toFixed(0).padStart(4)}s 위기 ${c?.slips ?? '-'} ${at.join(' / ')} ${causes()}${stuckIn ? ` 끼임 ${stuckIn}걸음` : ''}${done ? '' : `  (끝: x=${X().toFixed(1)} z=${p.z.toFixed(1)} y=${p.y.toFixed(1)} ${p.mode} on${p.on})`}`)
  }
}
function localStorageClear() { try { (globalThis as any).localStorage?.removeItem('mantis-save') } catch { /* 없으면 그만 */ } }
console.log(bad ? `실패 ${bad}` : '모두 OK')
process.exit(bad ? 1 : 0)
