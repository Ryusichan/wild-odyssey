// 사마귀 PART 2 모험 봇: 놀이터를 세 가지 길(숨어서 / 구조물을 타고 / 날아서)로, 나머지 다섯 모험도 처음부터 끝까지 가 본다.
// npx tsx tools/bot-mantis-adv.mts [횟수]   (세상을 들여다보고 피하는 "잘하는 아이" 봇이다)
const R = new URL('../src/mantis/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const L = await import(R + 'level.ts')
const { useGame } = await import(R + 'store.ts')
const { player: p, world, step, STEP } = W
const st = () => useGame.getState()
const N = Number(process.argv[2]) || 3
let T = 0
/** 걸음마다 살피는 것: 사람이 놀이 기구 안에 들어가 있지 않은가(through), 위기가 겹쳐 세어지지 않았는가(dup) */
let through = 0, dup = 0, lastCrisis = 0
const throughAt: Record<string, number> = {}
let birdW = 0, birdJump = 0, birdAim = 0, birdBehind = 0; const birdAt = { x: 0, y: 0, z: 0 }
let inBody = 0; const inBodyAt: Record<string, number> = {}
function watch() {
  if (world.adv.on === 0) {
    const R = world.runners, hs: [string, any][] = [['hand', world.kid], ['net', world.kid2], ['spot', world.spot], ['tag', R[0]], ['ball1', R[2]], ['ball2', R[3]]]
    if (R[1].ph === 0) hs.push(['slider', R[1]])
    for (const [n, h] of hs) if (h.on !== false && h.mode !== 'watch' && L.PG_SOLID.some((r: any) => h.x > r.x0 - 1.2 && h.x < r.x1 + 1.2 && h.z > r.z0 - 1.2 && h.z < r.z1 + 1.2)) { through++; throughAt[n] = (throughAt[n] ?? 0) + 1 }
  }
  // 사마귀가 사람 몸속에 들어가 있는 걸음 (붙어 있거나 머리 위에 선 것은 뺀다)
  if (p.caughtT <= 0 && !p.jar && world.toss.t <= 0 && p.mode !== 'hang') for (let i = 0; i < L.PEOPLE_MAX; i++) {
    const pl = L.PLANTS[L.FIRST_PERSON + i], mine = (p.mode === 'climb' && p.plant === L.FIRST_PERSON + i) || (p.grounded && p.on === L.FIRST_PERSON + i)
    if (world.people[i].on && !mine && p.y < pl.h - 1 && Math.hypot(p.x - pl.x, p.z - pl.z) < pl.sr - 0.5) { inBody++; inBodyAt[world.people[i].who] = (inBodyAt[world.people[i].who] ?? 0) + 1 }
  }
  // 참새: 순간 이동하지 않는다(한 걸음에 움직인 거리), 쫓는 동안에는 사마귀가 나는 쪽의 뒤에 있다
  { const b = world.bird, d = Math.hypot(b.x - birdAt.x, b.y - birdAt.y, b.z - birdAt.z); if (d < 60) birdJump = Math.max(birdJump, d); Object.assign(birdAt, { x: b.x, y: b.y, z: b.z })
    const sp = Math.hypot(p.vx, p.vz); if (b.mode === 'aim' && b.t > 1 && sp > 3) { birdAim++; if ((p.x - b.x) * p.vx + (p.z - b.z) * p.vz > 0) birdBehind++ } }
  const cs = world.crises
  if (cs.length !== lastCrisis) { const c = cs[cs.length - 1], b = cs[cs.length - 2]; if (c && cs.length > lastCrisis && (!c.counted || (b && c.t - b.t < 1.5))) { dup++; console.log(`  겹친 위기: ${b?.why}@${b?.t.toFixed(2)} → ${c.why}@${c.t.toFixed(2)} counted=${c.counted}`) } lastCrisis = cs.length }
}
const tick = () => { step(STEP); T += STEP; watch() }
const go = (wx: number, wz: number, k = 1) => { const d = Math.hypot(wx, wz) || 1, sy = Math.sin(I.cam.yaw), cy = Math.cos(I.cam.yaw); wx = (wx / d) * k; wz = (wz / d) * k; I.touch.x = cy * wx - sy * wz; I.touch.z = sy * wx + cy * wz }
const stop = () => { I.touch.x = I.touch.z = 0 }
const gy = () => L.height(p.x, p.z)
const playing = () => st().status === 'playing' && T < 900
const hunters = () => [world.kid, world.kid2].filter((k: any) => k.on)
const inCover = () => L.COVER.some((c: any) => Math.hypot(p.x - c.x, p.z - c.z) < c.r - 0.4)
let toasts: string[] = []
useGame.subscribe((s: any, o: any) => { if (s.toast && s.toast !== o.toast) { toasts.push(s.toast.title); if (process.env.TRACE) console.log(`  ${T.toFixed(1)}s ${s.toast.title} @(${p.x.toFixed(1)},${p.z.toFixed(1)}) h${(p.y - L.height(p.x, p.z)).toFixed(1)}`) } })

/** 어디서든 하는 일: 잡히면 버둥거리고, 손·채집망이 내려오면 옆으로 달리고, 뛰는 아이·공·발을 비킨다. true 면 이번 걸음은 피하는 데 썼다 */
function reflex(): boolean {
  I.touch.camo = false
  if (p.jar || world.grip.on) { stop(); if (Math.floor(T * 120) % 9 === 0) I.queueJump(); return true }
  if (p.caughtT > 0) return true
  for (const k of hunters()) if (k.mode === 'hand' || k.mode === 'net') {
    // 내려올 자리에서 멀어지는 쪽으로 달린다 (아이에게서도 멀어지게)
    const ax = p.x - k.x, az = p.z - k.z; go(ax + (p.x - k.tx) * 2, az + (p.z - k.tz) * 2); return true
  }
  if (p.y - gy() < 2.2 && p.grounded) {
    for (const r of world.runners) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < 8 && r.vx * (p.x - r.x) + r.vz * (p.z - r.z) > 0) { const s = (-r.vz * (p.x - r.x) + r.vx * (p.z - r.z)) > 0 ? 1 : -1; go(-r.vz * s, r.vx * s); return true } }
    const B = world.kick, bv = Math.hypot(B.vx, B.vz), bd = Math.hypot(B.x - p.x, B.z - p.z)
    if (bv > 5 && bd < 12 && B.vx * (p.x - B.x) + B.vz * (p.z - B.z) > 0) { const s = (-B.vz * (p.x - B.x) + B.vx * (p.z - B.z)) > 0 ? 1 : -1; go(-B.vz * s, B.vx * s); return true }
  }
  return false
}
/** 산책로를 건너도 되는가: 내 z 가까이로 오는 사람이 없을 때 */
const pathClear = () => world.walkers.every((w: any) => { if (w.wait > 0) return true; const along = w.x0 + w.dir * w.v * w.t, to = (p.z - along) * w.dir; return to < -14 || to > 70 })
/** 그 자리까지 걸어간다. 풀숲에 있을 때 아이가 찾고 있으면 숨어서 기다린다 */
function walkTo(x: number, z: number, r = 1.2, hide = true) {
  let stuck = 0
  while (playing() && Math.hypot(x - p.x, z - p.z) > r) {
    if (!reflex()) {
      const hunted = hunters().some((k: any) => (k.mode === 'notice' || k.mode === 'approach' || k.mode === 'search') && k.near < 26) || (world.spot.on && world.spot.mode === 'call')
      if (hide && hunted && (inCover() || W.sheltered())) { stop(); I.touch.camo = true }
      else if (p.x < L.PG.path.x0 - 1 && x > L.PG.path.x0 && p.x > L.PG.path.x0 - 4 && !pathClear()) stop()
      else go(x - p.x, z - p.z)
      if (p.mode === 'climb') { I.queueJump(); stuck++ }
    }
    tick()
    if (stuck > 2000) break
  }
  stop()
}
/** 기둥(식물)에 다가가 꼭대기까지 오른다 */
function climb(x: number, z: number) {
  const t0 = T
  while (playing() && T - t0 < 40) {
    if (p.caughtT > 0 || p.jar || world.grip.on) { reflex(); tick(); continue }
    if (p.mode === 'climb') { I.touch.x = 0; I.touch.z = -1 }
    else if (p.grounded && p.y - gy() > 3 && Math.hypot(x - p.x, z - p.z) < 3.5) break
    else if (!p.grounded && p.wings) { I.touch.fly = false; go(x - p.x, z - p.z, 0.5) }
    else go(x - p.x, z - p.z)
    tick()
  }
  stop()
}
/** 날아서 그쪽으로 간다 (alt = 땅에서의 높이). 참새가 겨누면 옆으로 튼다. 힘이 떨어지거나 닿으면 내려앉는다 */
function flyTo(x: number, z: number, alt: number, r = 3) {
  const t0 = T
  let swerve = 0
  while (playing() && T - t0 < 60) {
    if (p.caughtT > 0 || p.jar || world.grip.on) { I.touch.fly = false; reflex(); tick(); continue }
    const d = Math.hypot(x - p.x, z - p.z)
    if (p.grounded) { if (d < r) break; I.queueJump() } else if (!p.wings) I.queueJump()
    const b = world.bird
    if (b.mode === 'aim') { swerve = Math.floor(b.t / 0.45) % 2 ? -1 : 1; birdW = Math.max(birdW, b.w) }
    if (b.mode !== 'aim' && b.mode !== 'dive') swerve = 0
    if (swerve) go((x - p.x) / (d || 1) - swerve * 0.9 * (z - p.z) / (d || 1), (z - p.z) / (d || 1) + swerve * 0.9 * (x - p.x) / (d || 1)); else go(x - p.x, z - p.z)
    I.touch.fly = d > r * 1.5 && p.y - gy() < alt && p.energy > 0.05
    if (d < r && !p.grounded) { stop(); I.touch.fly = false }
    tick()
  }
  I.touch.fly = false; stop()
}

const ROUTES: Record<string, () => void> = {
  // 풀숲에서 풀숲으로, 모래밭은 삽 밑으로, 벤치 밑을 지나 숲으로
  sneak() {
    for (const [x, z] of [[480, -11], [494, -19], [512, -18], [535, -9.3], [544, -21], [552, -12], [564, -4], [586, -13], [604, 19], [610, 6]]) walkTo(x, z)
    walkTo(627, p.z, 1.5, false); walkTo(633, 0); walkTo(643, 0, 1.5)
  },
  // 모래성에 오르고, 미끄럼틀 사다리를 타고 올라 미끄러져 내려와, 그네 기둥 꼭대기에서 숲까지 난다
  climb() {
    walkTo(500, -6); walkTo(521, 4, 2); climb(L.CASTLE.x, L.CASTLE.z)
    flyTo(L.SLIDE.x0 - 0.5, -2.4, 9, 0.8); climb(L.SLIDE.x0 - 0.5, -2.4)
    walkTo(550, 0, 1, false); walkTo(556, 0, 1.5, false)
    { const t0 = T; while (playing() && T - t0 < 8 && p.x < L.SLIDE.x2 + 3) { reflex(); tick() } }
    walkTo(596, -9.5, 2); climb(L.SWING.x, -L.SWING.z)
    flyTo(645, 0, 40, 3)
  },
  // 날아서: 높은 것에서 높은 것으로 (꽃 → 미끄럼틀 마루 → 그네 가로대 → 가로등 곁 → 숲)
  fly() {
    flyTo(503, 2, 12, 2); flyTo(549.5, 0, 26, 2.5); flyTo(L.SWING.x, 0, 40, 2.5); flyTo(645, 0, 40, 3)
  },
}
/** 뛰어서 그 자리에 내려선다 (징검돌, 나뭇잎 배) */
function hopTo(at: () => number[], secs = 12) {
  for (let t = 0; t < secs * 120 && playing(); t++) {
    const [x, z] = at(), d = Math.hypot(x - p.x, z - p.z)
    if (p.grounded && d < 0.45) { stop(); return true }
    go(x - p.x, z - p.z, Math.min(1, 0.35 + d * 0.5))
    if (p.grounded && d > 0.9 && p.wetT <= 0) I.queueJump()
    if (!p.grounded && d < 0.3) stop()
    tick()
  }
  stop(); return false
}
const wait = (ok: () => boolean, secs = 30) => { stop(); for (let t = 0; t < secs * 120 && playing() && !ok(); t++) tick() }
const top = (id: string) => L.PLANTS[L.plantOf(id)]
/** 첫째 개울을 징검돌로 건넌다 */
function crossStones() {
  for (let tries = 0; tries < 8 && playing() && p.x < 217; tries++) {
    walkTo(204.8, -6, 0.5, false)
    for (const pl of L.PLANTS.filter((q: any) => q.kind === 'stone')) if (!hopTo(() => [pl.x, pl.z], 6)) break
    hopTo(() => [218.5, -5.8], 6)
  }
}
/** 나머지 모험: 번호(ADVENTURES) 와 가는 법 */
const OTHERS: [number, string, () => void][] = [
  // 놀이터 1~4 스테이지
  [6, 'pg1', () => { for (const [x, z] of [[480, -11], [494, -19]]) walkTo(x, z); wait(() => world.kid.mode === 'wander' && world.kid.busy && Math.hypot(world.kid.x - L.PG_BUCKET.x, world.kid.z - L.PG_BUCKET.z) < 9, 40); walkTo(512, 6); walkTo(521, 4, 2); climb(L.CASTLE.x, L.CASTLE.z) }],
  [7, 'pg2', () => { for (const [x, z] of [[480, -11], [494, -19], [512, -18], [535, -9.3]]) walkTo(x, z); flyTo(L.SLIDE.x0 - 0.5, -2.4, 9, 0.8); climb(L.SLIDE.x0 - 0.5, -2.4); walkTo(550, 0, 1, false) }],
  [8, 'pg3', () => { walkTo(604, 19); walkTo(610, 6); walkTo(627, p.z, 1.5, false); walkTo(633, 0) }],
  [9, 'pg4', () => { walkTo(633, 0); wait(pathClear, 20); walkTo(610, 6, 1.5, false); for (const [x, z] of [[604, 19], [586, -13], [564, -4], [552, -12], [544, -21], [535, -9.3], [512, -18], [494, -19], [480, -11]]) walkTo(x, z); walkTo(474, 0, 1.5, false) }],
  [1, 'sun', () => {
    const suns = L.PLANTS.filter((pl: any) => pl.kind === 'flower' && pl.x > 135 && pl.x < 180).sort((a: any, b: any) => a.x - b.x)
    for (const pl of suns) { for (let n = 0; n < 4 && playing() && !(p.grounded && Math.hypot(pl.x - p.x, pl.z - p.z) < 2.4 && p.y > pl.h - 0.5); n++) flyTo(pl.x, pl.z, pl.h - L.height(pl.x, pl.z) + 3.5, 1.3); wait(() => p.energy > 0.95, 6) }
    const c = top('crown'); for (let n = 0; n < 6 && playing() && p.on !== L.plantOf('crown'); n++) { if (p.mode === 'climb' || p.y < c.h - 3) climb(c.x, c.z); else flyTo(c.x, c.z, c.h - L.height(c.x, c.z) + 3.5, 1.3) }
  }],
  [2, 'storm', () => { for (const [x, z] of L.TRAIL.slice(1, 6)) walkTo(x, z, 1.2, false); walkTo(112, 3, 1.8, false) }],
  [3, 'stream', () => {
    crossStones()
    const b = world.boats[0], f = world.fish
    for (let tries = 0; tries < 8 && playing() && p.x < 241; tries++) {
      walkTo(226.6, 10, 0.5, false)
      wait(() => b.x < 229.6 && b.dx < 0, 40); hopTo(() => [b.x, b.z], 4)
      // 배 위: 물고기가 노리면 반대쪽으로 비킨다
      for (let t = 0; t < 60 * 120 && playing() && p.on === -2 && b.x < 238.4; t++) {
        const len = Math.hypot(f.ox, f.oz) || 1, [tx, tz] = f.mode === 'aim' ? (len < 0.3 ? [b.x, b.z + 1.1] : [b.x - f.ox / len, b.z - f.oz / len]) : [b.x, b.z]
        if (Math.hypot(tx - p.x, tz - p.z) < 0.15) stop(); else go(tx - p.x, tz - p.z, 0.6)
        tick()
      }
      if (p.on === -2) hopTo(() => [242.6, 10], 5)
    }
    walkTo(246, 8, 1, false)
  }],
  [4, 'city', () => {
    const C = L.CITY
    // 보도: 내 쪽으로 오는 발이 없을 때 한 번에 건넌다. 가로수 띠에서 쉬고, 바퀴 길은 차가 멀 때 건넌다
    walkTo(p.x, C.walk.z0 - 1.5, 0.6, false)
    wait(() => world.peds.every((q: any) => { if (q.wait > 0) return true; const bx = q.x0 + q.dir * q.v * q.t, to = (p.x - bx) * q.dir; return to < -16 || to > 85 }), 60)
    walkTo(p.x, C.walk.z1 + 2, 0.8, false); walkTo(p.x, C.tire - 5.5, 0.6, false)
    wait(() => world.cars.every((c: any) => (c.on ? c.x - W.WHEELBASE > p.x + 5 || c.x < p.x - 120 : c.wait > 0.4)), 60)
    walkTo(p.x, C.road.z1 + 3, 1, false)
  }],
  [5, 'night', () => { const t = top('tree'); for (let n = 0; n < 5 && playing() && p.on !== L.plantOf('tree'); n++) { flyTo(t.x, t.z, t.h - L.height(t.x, t.z) + 4, 1.6); wait(() => p.energy > 0.95, 6) } }],
]
const rows: string[] = []
// ── 무당벌레 배지: 모험마다 셋을 모두 찾고 도착해 본다 (잡히면 다시 간다) ──
/** 배지 하나를 찾으러 간다: 낮으면 걸어서, 줄기 옆이면 타고 올라서, 높으면 날아가 내려앉아서 */
function fetchBadge(adv: number, i: number) {
  const b = L.BADGES[adv][i], got = () => !!((world.bugs[adv] ?? 0) & (1 << i)), t0 = T
  for (let n = 0; n < 6 && playing() && !got() && T - t0 < 200; n++) {
    const [x, y, z] = b.at(world.t), up = y - L.height(x, z)
    if (adv === 3 && i === 2) { // 물안개 때문에 날 수 없다: 배가 이쪽 둑에 닿을 때 뛰어오른다
      const boat = world.boats[1]; walkTo(226.6, -10, 0.5, false); wait(() => boat.x < 229.6 && boat.dx < 0, 40); hopTo(() => [boat.x, boat.z], 4); if (p.on === -3) wait(() => boat.x > 238.4, 20); hopTo(() => [226, -10], 5); continue
    }
    if (adv === 3 && i === 1) crossStones()
    // 밤의 숲: 거미줄은 위로 날아 넘는다 (거미줄 사이의 배지는 바로 앞에 내려 걸어간다)
    if (adv === 5 && up < 2 && Math.hypot(x - p.x, z - p.z) > 8) { for (let t = 0; t < 8 * 120 && playing() && p.energy < 0.95; t++) tick(); flyTo(x < 280 ? x - 5 : x, z, 14, 1.5) }
    if (adv === 3 && i === 0) { walkTo(204.8, -6, 0.5, false); hopTo(() => [x, z], 6); continue }
    const stem = L.PLANTS.find((q: any) => q.id !== 'person' && Math.abs(Math.hypot(q.x - x, q.z - z) - (q.sr + 0.9)) < 0.01 && q.z === z && y < q.h - 2)
    if (stem && up > 3) { if (adv === 5 && Math.hypot(x - p.x, z - p.z) > 9) { for (let t = 0; t < 8 * 120 && playing() && p.energy < 0.95; t++) tick(); flyTo(x + 3, z, 16, 1.5) } walkTo(x + 2, z, 1.5, false); for (let t = 0; t < 30 * 120 && playing() && !got(); t++) { if (!reflex()) { if (p.mode === 'climb') { I.touch.x = 0; I.touch.z = -1 } else go(stem.x - p.x, stem.z - p.z) } tick() } stop(); if (p.mode === 'climb') { I.queueJump(); tick() } continue }
    // 벤치 아래: 가운데를 지나면 도착이 되니 벤치 바깥으로 돌아간다
    if (adv === 8 && i === 2) { walkTo(641, -7, 1, false); walkTo(x, z, 0.8, false); continue }
    if (up < 2) { walkTo(x, z, 0.8); continue }
    // 높은 가로대와 벤치 위는 기둥을 타고 올라가 걸어간다
    const via = adv === 7 && i === 2 ? [L.SWING.x, -L.SWING.z] : adv === 8 && i === 1 ? [L.PG_BENCH.x0 - 0.6, -3.6] : Math.hypot(x - p.x, z - p.z) < 3 && p.y < y - 3 ? [x, z] : null
    if (via) { walkTo(via[0] - 3, via[1], 1.5, false); climb(via[0], via[1]); if (p.y > y - 3) walkTo(x, z, 0.6, false); continue }
    for (let t = 0; t < 8 * 120 && playing() && p.energy < 0.95; t++) { reflex(); tick() }
    flyTo(x, z, up + 2.5, 1.1)
  }
  return got()
}
if (!process.argv[3] || process.argv[3] === 'badges') for (const [adv, name, fn] of [...OTHERS, [0, 'pg5', () => ROUTES.sneak()] as [number, string, () => void]]) {
  if (process.argv[4] && process.argv[4] !== name) continue
  W.startAdventure(adv); T = 0; toasts = []; stop(); I.touch.fly = false; I.touch.camo = false
  const at: string[] = []
  for (const i of [0, 1, 2]) { const t0 = T, c0 = world.caught, ok = fetchBadge(adv, i); at.push(`${ok ? 'OK' : 'FAIL'} ${L.BADGES[adv][i].name} ${(T - t0).toFixed(0)}s${world.caught > c0 ? ` 잡힘${world.caught - c0}` : ''}`) }
  if (playing()) fn()
  while (playing() && adv === 0 && T < 600) { if (!reflex()) go(1, -p.z * 0.1); tick() }
  for (let t = 0; t < 600 && playing(); t++) tick()
  const c = st().clear
  console.log(`배지 ${name.padEnd(6)} ${c?.stars === 3 && world.done[adv] ? 'OK  ' : 'FAIL'} 별 ${c?.stars ?? '-'} ${T.toFixed(0)}s 위기 ${c?.slips ?? '-'} | ${at.join(' / ')}${st().status === 'clear' ? '' : `  (끝: ${st().status} x=${p.x.toFixed(0)} z=${p.z.toFixed(0)})`}`)
}
/** 이번 판의 위기: 무엇 때문에, 어디서 */
const causes = () => world.crises.filter((c: any) => c.counted).map((c: any) => `${c.why}@${c.x.toFixed(0)},${c.z.toFixed(0)}`).join(' ') || '없음'
for (const [adv, name, fn] of OTHERS.filter((o) => !process.argv[3] || o[1] === process.argv[3])) for (let n = 0; n < N; n++) {
  W.startAdventure(adv); T = 0; toasts = []; stop(); I.touch.fly = false; I.touch.camo = false
  fn()
  for (let t = 0; t < 600 && playing(); t++) tick()
  const c = st().clear, seen: Record<string, number> = {}
  for (const t of toasts) seen[t] = (seen[t] ?? 0) + 1
  rows.push(`${name.padEnd(6)} ${st().status === 'clear' ? 'CLEAR' : 'FAIL '} ${String(Math.round(T)).padStart(4)}s  위기 ${c?.slips ?? '-'}  별 ${c?.stars ?? '-'}  x=${p.x.toFixed(0)} z=${p.z.toFixed(0)}  [${causes()}]  | ${Object.entries(seen).map(([k, v]) => `${k}×${v}`).join(', ')}`)
}
for (const name of Object.keys(ROUTES).filter((k) => !process.argv[3] || k === process.argv[3])) for (let n = 0; n < N; n++) {
  W.startAdventure(0); T = 0; toasts = []; stop(); I.touch.fly = false; I.touch.camo = false
  ROUTES[name]()
  // 길을 다 갔는데 아직이면 숲 쪽으로 마저 걷는다
  while (playing() && T < 600) { if (!reflex()) go(1, -p.z * 0.1); tick() }
  const c = st().clear, seen: Record<string, number> = {}
  for (const t of toasts) seen[t] = (seen[t] ?? 0) + 1
  rows.push(`${name.padEnd(6)} ${st().status === 'clear' ? 'CLEAR' : 'FAIL '} ${String(Math.round(T)).padStart(4)}s  위기 ${c?.slips ?? '-'}  별 ${c?.stars ?? '-'}  [${causes()}]  | ${Object.entries(seen).map(([k, v]) => `${k}×${v}`).join(', ')}`)
}
console.log(rows.join('\n'))

// ── 따로 살피는 것들 ──
if (!process.argv[3] || process.argv[3] === 'checks') {
  const out: string[] = []
  const ok = (name: string, v: boolean, note = '') => out.push(`${v ? 'OK  ' : 'FAIL'} ${name}${note ? '  (' + note + ')' : ''}`)
  const run = (secs: number, f?: () => void) => { for (let t = 0; t < secs * 120 && st().status === 'playing'; t++) { f?.(); tick() } }
  const put = (x: number, z: number, y?: number) => Object.assign(p, { x, z, y: y ?? L.height(x, z), vx: 0, vy: 0, vz: 0, grounded: y === undefined, on: -1, mode: 'ground', wings: false, fly: 0 })
  const quiet = () => { for (const k of [world.kid, world.kid2]) k.rest = 999; world.spot.cd = 999 }
  // 그네: 흔들리는 자리에 내려앉아 20초 타고, 뛰어서 내린다
  W.startAdventure(0); stop(); I.touch.fly = false; I.touch.camo = false; quiet(); run(0.3)
  { const s1 = world.seats[1]; put(s1.x, s1.z, s1.y + 0.25); let on = 0, n = 0; run(20, () => { quiet(); n++; if (p.on === -11) on++ }); ok('그네에 내려앉아 20초 동안 떨어지지 않는다', on > n * 0.95, `${Math.round(on / n * 100)}%`)
    I.queueJump(); run(3, () => { quiet(); go(0, 1) }); stop(); ok('그네에서 옆으로 뛰어내려 땅에 선다', p.grounded && p.on !== -11 && p.y - gy() < 0.5) }
  // 시소: 올라타면 같이 오르내린다
  { W.startAdventure(0); quiet(); const x = L.SEESAW.x1 - 2, z = (L.SEESAW.z0 + L.SEESAW.z1) / 2; put(x, z, L.SEESAW.y1 + 3); let lo = 99, hi = -99, on = 0, n = 0
    run(16, () => { quiet(); n++; if (p.grounded && p.ramp === 1) { on++; lo = Math.min(lo, p.y); hi = Math.max(hi, p.y) } }); ok('시소 위에서 같이 오르내린다', on > n * 0.9 && hi - lo > 2.5, `${Math.round(on / n * 100)}%, 높이 ${lo.toFixed(1)}~${hi.toFixed(1)}`) }
  // 미끄럼틀: 마루에서 미끄럼대로 걸어 나가면 미끄러져 내려온다. 아이와 마주쳐도 위기는 아니다
  { W.startAdventure(0); quiet(); const c0 = world.caught; put(L.SLIDE.x1 - 1, 0, L.SLIDE.top + 0.5); run(0.5); run(6, () => { quiet(); go(1, 0) }); stop()
    ok('미끄럼대를 타고 내려온다', p.x > L.SLIDE.x2 - 2, `x=${p.x.toFixed(0)}`); ok('미끄럼틀에서는 위기가 늘지 않는다', world.caught === c0) }
  // 높이: 손은 6, 채집망은 11 위로 닿지 않는다 (그네 기둥 높은 곳에 붙어 60초)
  { W.startAdventure(0); const c0 = world.caught; let seen = 0; run(60, () => { Object.assign(p, { x: L.SWING.x, z: -L.SWING.z - 0.9, y: L.height(L.SWING.x, 0) + 20, vx: 0, vy: 0, vz: 0, mode: 'ground', grounded: true }); world.kid2.rest = 0; world.kid2.hint = 5; if (world.kid2.mode !== 'wander') seen++ })
    ok('높이 20 에서는 채집망에 잡히지 않는다', world.caught === c0, `아이가 본 시간 ${(seen / 120).toFixed(0)}초`) }
  // 먹으면 날개에 힘이 찬다: 15초 동안 더 빠르게 날고 힘이 덜 준다
  { W.startAdventure(6); quiet(); stop(); run(0.3); const a = world.aphids.find((q) => q.on && q.x > 470)!; p.energy = 0.3; put(a.x, a.z + 0.2); p.facing = Math.PI; I.queueStrike(); run(0.4, quiet)
    ok('진딧물을 먹으면 날개에 힘이 찬다', p.boost > 14 && p.energy > 0.6 && !a.on, `남은 시간 ${p.boost.toFixed(1)}초, 힘 ${p.energy.toFixed(2)}`)
    const fly = (b: number) => { W.startAdventure(0); quiet(); stop(); put(560, -12, L.height(560, -12) + 8); p.boost = b; I.queueJump(); run(0.2, quiet); I.touch.fly = true; const x0 = p.x, e0 = p.energy; run(3, () => { quiet(); go(1, 0) }); I.touch.fly = false; stop(); return { d: p.x - x0, e: e0 - p.energy } }
    const n = fly(0), b = fly(10)
    ok('힘이 찬 동안 더 빠르게, 덜 지치며 난다', b.d > n.d * 1.15 && b.e < n.e * 0.6, `3초에 ${n.d.toFixed(1)} → ${b.d.toFixed(1)}, 힘 ${n.e.toFixed(2)} → ${b.e.toFixed(2)}`) }
  // 새 지역의 작은 맵마다 먹이가 곳곳에 있고, 먹으면 힘이 찬다 (돌 위의 먹이도)
  { const few: string[] = []; let eat = 0, n = 0
    L.ADVENTURES.forEach((A, i) => { if (!A.field) return; n++; W.startAdventure(i); quiet(); stop(); run(0.2)
      const ps = world.aphids.slice(L.FIRST_PREY).filter((q) => q.on); if (ps.length < 12) few.push(`${A.field} ${ps.length}`)
      const q = ps[ps.length - 1]; if (!q) return; Object.assign(p, { x: q.x, z: q.z + 0.2, y: q.y, vx: 0, vy: 0, vz: 0, grounded: true, on: -1, mode: 'ground', boost: 0 }); p.facing = Math.PI; I.queueStrike(); run(0.4, quiet); if (p.boost > 14) eat++ })
    ok('작은 맵마다 진딧물 무리가 넷 이상 있다', n === 20 && few.length === 0, few.join(', ') || `${n}개 맵`)
    ok('작은 맵의 먹이를 먹으면 힘이 찬다', eat === n, `${eat}/${n}`) }
  // 다운: 활공하다가 누르면 날개를 접고 떨어진다. 다시 점프하면 또 펴고, 땅에서는 아무 일도 없다
  { const fall = (drop: boolean) => { W.startAdventure(0); quiet(); stop(); I.touch.fly = false; put(560, 12, L.height(560, 12) + 16); I.queueJump(); run(1, quiet); const g = p.fly, d0 = st().down; if (drop) I.queueDrop(); tick(); const d1 = st().down, t0 = T; while (!p.grounded && T - t0 < 30) { quiet(); tick() } return { g, d0, d1, t: T - t0, d2: st().down } }
    const a = fall(false), b = fall(true)
    ok('다운을 누르면 활공을 멈추고 떨어진다', a.g === 1 && b.g === 1 && b.t < a.t / 3, `그냥 활공 ${a.t.toFixed(1)}초, 다운 ${b.t.toFixed(1)}초`)
    ok('내려앉을 때까지 다운 버튼이고 땅에서는 은밀로 돌아온다', b.d0 && b.d1 && !b.d2)
    put(560, 12, L.height(560, 12) + 22); I.queueJump(); run(0.5, quiet); I.queueDrop(); run(0.3, quiet); const v = p.vy; I.queueJump(); run(0.5, quiet); ok('떨어지다가 점프하면 다시 날개를 편다', v < -4 && p.fly === 1 && p.vy > -2, `떨어지는 빠르기 ${v.toFixed(1)} → ${p.vy.toFixed(1)}`) }
  // 쉼터: 저장한 자리에서 이어하면 그 자리에 서고, 3초 동안은 건드리지 못한다
  { W.startAdventure(0, [586, -13]); ok('쉼터에서 이어하기', Math.hypot(p.x - 586, p.z + 13) < 0.5 && world.dizzy > 2.5 && world.adv.on === 0, `dizzy ${world.dizzy.toFixed(1)}`) }
  // 사람과 놀이 기구: 90초 동안 아무도 기구 안으로 들어가지 않는다
  { through = 0; W.startAdventure(0); let hunted = 0; run(90, () => { put(600 + 30 * Math.sin(T * 0.21), 16 * Math.sin(T * 0.13)); world.dizzy = 1; for (const k of [world.kid, world.kid2]) { k.rest = 0; k.hint = 5; if (k.mode !== 'wander') hunted++ } })
    ok('사람이 놀이 기구를 뚫고 지나가지 않는다 (기구 사이를 도는 사마귀를 쫓게 하며 90초)', through === 0, `겹친 걸음 ${through} ${JSON.stringify(throughAt)}`) }
  // 사람에게 붙기: 서 있는 아이에게 걸어가면 몸에 붙고, 아이가 걸으면 같이 실려 가고, 조금 뒤 털려 난다 (위기는 아니다)
  { W.startAdventure(0); quiet(); run(0.3); const S = world.spot, c0 = world.caught; S.mode = 'call'; S.t = -99
    put(S.x - 5, S.z); run(3, () => { quiet(); S.t = -99; go(1, 0) }); stop()
    const rode = p.mode === 'climb' && p.plant >= L.FIRST_PERSON
    ok('서 있는 아이에게 걸어가면 몸에 붙는다', rode, `mode ${p.mode} plant ${p.plant - L.FIRST_PERSON}`)
    I.touch.z = 0; run(1.2, () => { quiet(); S.t = -99; go(0, 0); I.touch.x = 0; I.touch.z = -1 }); stop()
    ok('붙어서 몸을 타고 오른다', p.mode === 'climb' && p.y - gy() > 3, `높이 ${(p.y - gy()).toFixed(1)}`)
    S.mode = 'walk'; S.wx = S.x + 14; S.wz = S.z; const x0 = S.x; run(2, quiet)
    ok('아이가 걸으면 같이 실려 간다', p.mode === 'climb' && S.x - x0 > 3 && Math.hypot(p.x - S.x, p.z - S.z) < 3, `아이가 간 거리 ${(S.x - x0).toFixed(1)}, 떨어진 거리 ${Math.hypot(p.x - S.x, p.z - S.z).toFixed(1)}`)
    run(12, quiet); ok('조금 뒤 털려 나지만 위기는 아니다', p.mode !== 'climb' && world.caught === c0, `mode ${p.mode}`) }
  // 사람을 뚫지 못한다: 뛰어서도, 날아서도 아니고 그냥 밀고 들어가 본다 (서 있는 아이, 잡는 아이, 벤치 어른)
  { W.startAdventure(0); quiet(); run(0.3); inBody = 0; let minD = 99
    const S = world.spot; S.mode = 'call'; S.t = -99; put(S.x - 6, S.z); run(4, () => { quiet(); S.t = -99; p.noClimb = 1; go(1, 0); minD = Math.min(minD, Math.hypot(p.x - S.x, p.z - S.z)) }); stop()
    ok('붙지 않고 밀고 들어가도 사람을 통과하지 못한다', inBody === 0 && minD > 1.3 && p.x < S.x, `가장 가까웠던 거리 ${minD.toFixed(2)}, 몸속 걸음 ${inBody}`) }
  // 발견: 눈앞에 가만히 서 있어도 들킨다. 등 뒤에 가만히 있으면 모른다
  { W.startAdventure(0); run(0.3); const k = world.kid2; const at = (sgn: number) => { Object.assign(k, { mode: 'wander', rest: 0, hint: 0, busy: true, busyT: 99 }); k.wx = k.x; k.wz = k.z; put(k.x + Math.sin(k.facing) * 15 * sgn, k.z + Math.cos(k.facing) * 15 * sgn) }
    world.spot.cd = 999; let front = 0, back = 0
    at(-1); run(1.5, () => { const f = k.facing; at(-1); k.facing = f; if (k.mode !== 'wander') back++ })
    at(1); for (let t = 0; t < 180; t++) { tick(); if (k.mode !== 'wander') { front = 1; break } }
    ok('눈앞 15 거리에 가만히 있어도 들킨다', front === 1, `mode ${k.mode}`); ok('등 뒤 15 거리에 가만히 있으면 모른다', back === 0) }
  // 시소 점프: 끝자리가 올라갈 때 뛰면 판의 속도가 실려 훨씬 높이 오른다. 내려갈 때 뛰면 보통 점프다
  { const peak = (up: boolean) => { W.startAdventure(0); quiet(); const x = L.SEESAW.x1 - 4.5, z = (L.SEESAW.z0 + L.SEESAW.z1) / 2; put(x, z, L.SEESAW.y1 + 3); run(1, quiet)
      let prev = p.y, y0 = 0, top = -99, jumped = false
      run(14, () => { quiet(); const v = (p.y - prev) * 120; prev = p.y; if (!jumped && p.grounded && p.ramp === 1 && (up ? v > 1.5 : v < -1.5)) { y0 = p.y; I.queueJump(); jumped = true } if (jumped) top = Math.max(top, p.y - y0) })
      return top }
    const a = peak(true), b = peak(false); ok('올라가는 시소에서 박자를 맞춰 뛰면 더 높이 오른다', a > b * 1.6 && b > 2, `올라갈 때 ${a.toFixed(1)}, 내려갈 때 ${b.toFixed(1)}`) }
  // 그네 점프: 흔들리는 쪽으로 뛰면 그 속도가 실려 멀리 간다
  { W.startAdventure(0); quiet(); run(0.3); const s1 = world.seats[1]; for (let i = 0; i < 600 && Math.abs(s1.vx) > 1.5; i++) tick(); put(s1.x, s1.z, s1.y + 0.25); run(1.5, quiet); let x0 = 0, jumped = false, far = 0, vmax = 0, onN = 0
    run(10, () => { quiet(); vmax = Math.max(vmax, s1.vx); if (p.on === -11) onN++; if (!jumped && p.on === -11 && s1.vx > 2.5) { x0 = p.x; I.queueJump(); jumped = true } if (jumped) far = Math.max(far, p.x - x0) })
    ok('그네가 앞으로 갈 때 뛰면 그쪽으로 멀리 날아간다', far > 6, `앞으로 ${far.toFixed(1)} vmax ${vmax.toFixed(1)} on ${onN}`) }
  // 머리 위: 사람을 타고 오르면 머리 옆이 아니라 머리 위에 올라선다. 날아서 머리 높이에 닿아도 그렇다
  { W.startAdventure(0); quiet(); run(0.3); const S = world.spot; S.mode = 'call'; S.t = -99
    put(S.x - 5, S.z); run(3, () => { quiet(); S.t = -99; go(1, 0) }); run(12, () => { quiet(); S.t = -99; if (p.mode === 'climb') { I.touch.x = 0; I.touch.z = -1 } else stop() }); stop()
    const pl = L.PLANTS[L.FIRST_PERSON + 2]
    ok('사람을 타고 오르면 머리 위에 올라선다', p.grounded && p.on === L.FIRST_PERSON + 2 && Math.abs(p.y - pl.h) < 0.1 && Math.hypot(p.x - S.x, p.z - S.z) < 1.6, `mode ${p.mode} on ${p.on - L.FIRST_PERSON} 머리끝과의 차 ${(p.y - pl.h).toFixed(2)} 가운데에서 ${Math.hypot(p.x - S.x, p.z - S.z).toFixed(2)}`)
    Object.assign(p, { x: S.x - 4, z: S.z, y: pl.h - 2, vx: 0, vy: 0, vz: 0, grounded: false, on: -1, mode: 'ground', wings: true, fly: 1, noClimb: 0 }); world.ride = 0
    run(1.5, () => { quiet(); S.t = -99; if (!p.grounded) { I.touch.fly = true; go(1, 0) } else { stop(); I.touch.fly = false } }); stop(); I.touch.fly = false
    ok('날아서 머리 높이에 닿으면 머리 위에 내려선다', p.grounded && p.on === L.FIRST_PERSON + 2, `mode ${p.mode} on ${p.on - L.FIRST_PERSON}`) }
  // 참새: 곧게 날면 뒤에서 쫓아와 덮치고, 좌우로 흔들며 날면 포기한다
  for (const weave of [0, 0.45, 0.8]) { W.startAdventure(0); quiet(); run(0.3); const c0 = world.caught; let res = '', wmax = 0, t = 0
    Object.assign(p, { x: 500, z: 0, y: L.height(500, 0) + 22, vx: 6, vy: 0, vz: 0, grounded: false, on: -1, mode: 'ground', wings: true, fly: 1, airT: 3 }); world.bird.t = 0; world.bird.mode = 'idle'
    const seen: string[] = []
    run(9, () => { quiet(); t += 1 / 120; p.energy = 1; p.airT = Math.max(p.airT, 3); I.touch.fly = true; if (p.y - gy() < 20) p.vy = Math.max(p.vy, 1); if (p.x > 560) p.x -= 40
      go(1, weave ? (Math.floor(t / weave) % 2 ? -1 : 1) * 0.9 : 0); const b = world.bird; wmax = Math.max(wmax, b.w); if (seen[seen.length - 1] !== b.mode) seen.push(b.mode) })
    stop(); I.touch.fly = false; res = seen.join('>')
    if (!weave) ok('곧게 날면 참새가 뒤쫓아 와서 덮친다', world.caught > c0 && seen.includes('carry'), res)
    else ok(`좌우로 흔들며 날면(${weave}초마다) 참새가 포기한다`, world.caught === c0 && seen.includes('aim') && !seen.includes('dive'), `${res}, 흔든 양 ${wmax.toFixed(2)}`) }
  console.log(out.join('\n'))
}
console.log(`사람–기구 겹침 ${through}걸음 ${JSON.stringify(throughAt)}   겹쳐 센 위기 ${dup}회   사마귀가 사람 몸속에 든 걸음 ${inBody} ${JSON.stringify(inBodyAt)}\n참새: 한 걸음에 가장 많이 움직인 거리 ${birdJump.toFixed(2)} (1/120초), 쫓는 걸음 ${birdAim} 가운데 뒤에 있던 걸음 ${birdBehind}, 흔들며 난 양 최대 ${birdW.toFixed(2)}`)
