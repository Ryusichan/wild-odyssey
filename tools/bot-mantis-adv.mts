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
const tick = () => { step(STEP); T += STEP }
const go = (wx: number, wz: number, k = 1) => { const d = Math.hypot(wx, wz) || 1, sy = Math.sin(I.cam.yaw), cy = Math.cos(I.cam.yaw); wx = (wx / d) * k; wz = (wz / d) * k; I.touch.x = cy * wx - sy * wz; I.touch.z = sy * wx + cy * wz }
const stop = () => { I.touch.x = I.touch.z = 0 }
const gy = () => L.height(p.x, p.z)
const playing = () => st().status === 'playing' && T < 900
const hunters = () => [world.kid, world.kid2].filter((k: any) => k.on)
const inCover = () => L.COVER.some((c: any) => Math.hypot(p.x - c.x, p.z - c.z) < c.r - 0.4)
let toasts: string[] = []
useGame.subscribe((s: any, o: any) => { if (s.toast && s.toast !== o.toast) toasts.push(s.toast.title) })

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
      const hunted = hunters().some((k: any) => (k.mode === 'notice' || k.mode === 'approach' || k.mode === 'search') && k.near < 26) || world.spot.mode === 'call'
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
    if (b.mode === 'aim' && b.t > 0.9 && !swerve) swerve = p.z > 0 ? -1 : 1
    if (b.mode === 'idle') swerve = 0
    if (swerve) go(0.2, swerve); else go(x - p.x, z - p.z)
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
    flyTo(543, -2.4, 8, 2.5); climb(L.SLIDE.x0 - 0.5, -2.4)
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
/** 나머지 모험: 번호(ADVENTURES) 와 가는 법 */
const OTHERS: [number, string, () => void][] = [
  [1, 'sun', () => {
    const suns = L.PLANTS.filter((pl: any) => pl.kind === 'flower' && pl.x > 135 && pl.x < 180).sort((a: any, b: any) => a.x - b.x)
    for (const pl of suns) { for (let n = 0; n < 4 && playing() && !(p.grounded && Math.hypot(pl.x - p.x, pl.z - p.z) < 2.4 && p.y > pl.h - 0.5); n++) flyTo(pl.x, pl.z, pl.h - L.height(pl.x, pl.z) + 3.5, 1.3); wait(() => p.energy > 0.95, 6) }
    const c = top('crown'); for (let n = 0; n < 6 && playing() && p.on !== L.plantOf('crown'); n++) { if (p.mode === 'climb' || p.y < c.h - 3) climb(c.x, c.z); else flyTo(c.x, c.z, c.h - L.height(c.x, c.z) + 3.5, 1.3) }
  }],
  [2, 'storm', () => { for (const [x, z] of L.TRAIL.slice(1, 6)) walkTo(x, z, 1.2, false); walkTo(112, 3, 1.8, false) }],
  [3, 'stream', () => {
    for (let tries = 0; tries < 8 && playing() && p.x < 217; tries++) {
      walkTo(204.8, -6, 0.5, false)
      for (const pl of L.PLANTS.filter((q: any) => q.kind === 'stone')) if (!hopTo(() => [pl.x, pl.z], 6)) break
      hopTo(() => [218.5, -5.8], 6)
    }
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
if (!process.argv[3]) for (const [adv, name, fn] of OTHERS) for (let n = 0; n < Math.min(N, 2); n++) {
  W.startAdventure(adv); T = 0; toasts = []; stop(); I.touch.fly = false; I.touch.camo = false
  fn()
  for (let t = 0; t < 600 && playing(); t++) tick()
  const c = st().clear, seen: Record<string, number> = {}
  for (const t of toasts) seen[t] = (seen[t] ?? 0) + 1
  rows.push(`${name.padEnd(6)} ${st().status === 'clear' ? 'CLEAR' : 'FAIL '} ${String(Math.round(T)).padStart(4)}s  위기 ${c?.slips ?? '-'}  별 ${c?.stars ?? '-'}  x=${p.x.toFixed(0)} z=${p.z.toFixed(0)}  | ${Object.entries(seen).map(([k, v]) => `${k}×${v}`).join(', ')}`)
}
for (const name of (process.argv[3] ? [process.argv[3]] : Object.keys(ROUTES))) for (let n = 0; n < N; n++) {
  W.startAdventure(0); T = 0; toasts = []; stop(); I.touch.fly = false; I.touch.camo = false
  ROUTES[name]()
  // 길을 다 갔는데 아직이면 숲 쪽으로 마저 걷는다
  while (playing() && T < 600) { if (!reflex()) go(1, -p.z * 0.1); tick() }
  const c = st().clear, seen: Record<string, number> = {}
  for (const t of toasts) seen[t] = (seen[t] ?? 0) + 1
  rows.push(`${name.padEnd(6)} ${st().status === 'clear' ? 'CLEAR' : 'FAIL '} ${String(Math.round(T)).padStart(4)}s  위기 ${c?.slips ?? '-'}  별 ${c?.stars ?? '-'}  x=${p.x.toFixed(0)}  | ${Object.entries(seen).map(([k, v]) => `${k}×${v}`).join(', ')}`)
}
console.log(rows.join('\n'))
