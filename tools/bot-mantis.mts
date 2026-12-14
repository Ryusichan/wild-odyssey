// 사마귀 프로토타입을 처음부터 끝까지 플레이하는 봇. npx tsx tools/bot-mantis.mts
const R = new URL('../src/mantis/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const L = await import(R + 'level.ts')
const S = await import(R + 'story.ts')
const { useGame } = await import(R + 'store.ts')
const { player: p, world, step, STEP } = W

W.loadWorld(true)
useGame.setState({ status: 'playing' })
I.cam.yaw = I.cam.moveYaw = 0 // 이 방향에서는 조이스틱 (x, z) 가 그대로 세계의 (x, z) 다

let time = 0
// 사람처럼: '허물 벗기'가 뜨면 바로 누르고, 허물을 다 벗을 때까지 기다린다
let jarN = 0
const tick = () => { step(STEP); time += STEP; if (p.jar && p.grounded && jarN++ % 20 === 0) I.queueJump(); if (world.grip.on && jarN++ % 12 === 0) I.queueJump(); if (useGame.getState().prompt === '허물 벗기') { I.queueInteract(); for (let i = 0; i < 330; i++) { step(STEP); time += STEP } } }
const stop = () => { I.touch.x = I.touch.z = 0 }
/** (x, z) 쪽으로 조이스틱을 민다. run 이면 끝까지 밀어 달린다 */
function steer(x: number, z: number, run = true) {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1, k = run ? 1 : 0.85
  I.touch.x = (dx / d) * k; I.touch.z = (dz / d) * k
  return d
}
const topOf = (i: number) => { const pl = L.PLANTS[i], [ox, oz] = L.swayAt(pl, world.t); return [pl.x + ox, pl.z + oz] }

/** 땅 위에서 그 자리까지 간다. 가는 길에 다른 줄기를 붙잡으면 뛰어내려 비켜 간다 */
function goto(x: number, z: number, near = 0.5, secs = 40, run = true) {
  for (let t = 0; t < secs * 120; t++) {
    if (p.caughtT > 0) { stop(); tick(); continue }
    if (p.mode === 'climb') { I.queueJump(); for (let i = 0; i < 40; i++) { I.touch.x = Math.cos(p.ang + 1.2); I.touch.z = Math.sin(p.ang + 1.2); tick() } continue }
    if (steer(x, z, run) < near) { stop(); return true }
    tick()
  }
  stop()
  return false
}
/** 그 식물의 꼭대기까지 오른다 */
function climb(i: number, secs = 40) {
  const pl = L.PLANTS[i]
  for (let t = 0; t < secs * 120; t++) {
    if (p.on === i) { stop(); return true }
    if (p.mode === 'climb' && p.plant === i) { I.touch.x = 0; I.touch.z = -1 }
    else if (p.mode === 'climb') { I.queueJump(); stop() }
    else steer(pl.x, pl.z)
    tick()
  }
  stop()
  return false
}
/** 꼭대기 a 에서 꼭대기 b 로 건너뛴다 */
function hop(b: number) {
  const [bx, bz] = topOf(b)
  steer(bx, bz); I.queueJump()
  for (let t = 0; t < 3 * 120; t++) {
    const [x, z] = topOf(b)
    if (steer(x, z) < 0.25) stop()
    tick()
    if (p.grounded && t > 20) break
  }
  stop()
  return p.on === b
}
/** 아이가 공격해 올 때까지 훤한 곳을 서성이다가, 그림자가 생기면 달려서 피한다 */
function dodge(key: 'hand' | 'net', want: number, secs: number) {
  const g = () => S.STORY[world.mission]?.id === key
  let dir = 1
  for (let t = 0; t < secs * 120 && g(); t++) {
    const k = world.kid
    if (p.caughtT > 0) stop()
    else if (k.mode === 'hand' || k.mode === 'net') {
      // 아이에게서 옆으로 달린다 (끝에 몰리면 반대로)
      const ux = (p.x - k.x) / k.near, uz = (p.z - k.z) / k.near
      if (p.z > 20) dir = uz > 0 ? (ux > 0 ? 1 : -1) : dir
      I.touch.x = -uz * dir * 0.8 + ux * 0.6; I.touch.z = ux * dir * 0.8 + uz * 0.6
      const l = Math.hypot(I.touch.x, I.touch.z); I.touch.x /= l; I.touch.z /= l
    } else steer(4 + 6 * Math.sin(time * 0.5), 2 + 5 * Math.cos(time * 0.37), false)
    tick()
  }
  stop()
  return !g() || world.count >= want
}

const start = () => time
function mission(id: string, play: () => void) {
  const i = S.missionOf(id), t0 = start()
  if (world.mission !== i) return console.log(`SKIP ${id} (지금 미션 ${world.mission})`)
  play()
  for (let t = 0; t < 240 && world.mission === i; t++) tick()
  console.log(world.mission > i ? '✔' : '✘', id, `${(time - t0).toFixed(1)}s`, `pos=(${p.x.toFixed(0)},${p.z.toFixed(0)}) y=${p.y.toFixed(1)} lv=${world.level} caught=${world.caught}`)
}

mission('hatch', () => { for (let t = 0; t < 20 * 120 && world.mission === 0; t++) { I.touch.x = 1; I.touch.z = 0; tick() } stop() })
mission('blade', () => climb(L.plantOf('blade')))
mission('hungry', () => {
  // 풀줄기 꼭대기에서 내려온다
  I.queueJump(); for (let t = 0; t < 200; t++) { I.touch.x = 1; tick() }
  for (const a of world.aphids) {
    if (world.mission !== S.missionOf('hungry')) break
    if (!goto(a.x, a.z, 0.7, 30, false)) continue
    I.queueStrike(); for (let t = 0; t < 130; t++) tick()
  }
})
mission('dew', () => { if (climb(L.plantOf('dew'))) { I.queueInteract(); tick() } })
mission('view', () => climb(L.plantOf('pot'), 60))
mission('tower', () => { goto(-24, 0, 1); climb(L.plantOf('tall'), 80) })
mission('hop', () => {
  const f = L.PLANTS.findIndex((pl: { kind: string }) => pl.kind === 'flower')
  goto(-23, -4, 1)
  for (let tries = 0; tries < 6 && world.mission === S.missionOf('hop'); tries++) {
    if (!climb(f, 40)) continue
    if (hop(f + 1)) hop(f + 2)
  }
})
mission('butterfly', () => {
  for (let t = 0; t < 90 * 120 && world.mission === S.missionOf('butterfly'); t++) {
    const g = world.guide
    if (p.mode === 'climb') { I.queueJump(); for (let i = 0; i < 40; i++) { I.touch.x = Math.cos(p.ang + 1.2); I.touch.z = Math.sin(p.ang + 1.2); tick() } continue }
    if (steer(g.x, g.z) < 1.5) stop()
    tick()
  }
  stop()
})
mission('fly', () => {
  const spot = L.FLY_SPOTS[0][1], fly = world.flies[0]
  goto(spot.x - 4, spot.z, 0.5)
  goto(spot.x - 0.8, spot.z, 0.15, 20, false)
  I.touch.camo = true
  for (let t = 0; t < 90 * 120 && world.mission === S.missionOf('fly'); t++) {
    if (fly.on && fly.mode === 'sit' && Math.hypot(fly.x - p.x, fly.z - p.z) < 1.1 && p.strikeCd <= 0) I.queueStrike()
    tick()
  }
  I.touch.camo = false
})
mission('bees', () => {
  for (let tries = 0; tries < 14 && world.mission === S.missionOf('bees'); tries++) {
    // 벌이 앉아 있지도, 날아오고 있지도 않은 꽃을 고른다
    const f = L.FLOWERS.find((i: number) => !world.pollen.includes(i) && !world.bees.some((b: { route: number[]; r: number }) => b.route[b.r] === i || b.route[(b.r + 1) % b.route.length] === i))
    if (f === undefined) { for (let t = 0; t < 240; t++) tick(); continue }
    climb(f, 30)
  }
})
mission('newbody', () => { const i = L.PLANTS.findIndex((pl: { kind: string; x: number }) => pl.kind === 'leaf' && pl.x === -31); if (climb(i, 60)) { I.queueInteract(); tick() } for (let t = 0; t < 480; t++) tick(); I.queueJump(); for (let t = 0; t < 200; t++) tick() })
mission('steps', () => {
  const c = L.COVER.reduce((a: { x: number; z: number }, b: { x: number; z: number }) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b))
  goto(c.x, c.z, 0.8)
  I.touch.camo = true
  for (let t = 0; t < 60 * 120 && world.mission === S.missionOf('steps'); t++) tick()
  I.touch.camo = false
})
mission('hand', () => { goto(-6, -1, 1); goto(4, 2, 2); dodge('hand', 1, 150) })
mission('net', () => dodge('net', 2, 240))
mission('jar', () => {
  for (let t = 0; t < 60 * 120 && world.mission === S.missionOf('jar'); t++) { if (p.grounded && t % 20 === 0) I.queueJump(); tick() }
})
mission('escape', () => {
  for (let t = 0; t < 120 * 120 && world.mission === S.missionOf('escape'); t++) {
    if (p.caughtT > 0) stop()
    else if (p.mode === 'climb') I.queueJump()
    else steer(L.THICKET.x, L.THICKET.z)
    tick()
  }
})
const walk = (pts: number[][]) => { for (const [x, z] of pts) goto(x, z, 1, 60) }
mission('maze', () => walk([[70, 0], [80, 9], [92, -6]]))
mission('rain', () => walk([[100, 3], [104, 8]]))
// 버섯 대는 밀고 들어가면 붙잡고 오르게 되므로, 갓 밑에서 대를 살짝 비켜 선다
mission('shelter', () => walk([[98, 3], [108.5, 6.5], [112, 4.5], [92, -4.5]]))
mission('frog', () => { for (let tries = 0; tries < 12 && world.mission === S.missionOf('frog'); tries++) walk([[111, 4], [121, 4]]) })
mission('grow', () => {
  for (let t = 0; t < 240 * 120 && world.mission === S.missionOf('grow'); t++) {
    const hs = world.hoppers.filter((h: { on: boolean }) => h.on)
    const h = hs.reduce((a: { x: number; z: number }, b: { x: number; z: number }) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b), hs[0])
    if (p.caughtT > 0 || !h) { stop(); tick(); continue }
    if (p.mode === 'climb') { I.queueJump(); tick(); continue }
    const dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1
    // 멀리서는 달리고, 가까이서는 살금살금
    const k = d > 5 ? 1 : 0.4
    I.touch.x = (dx / d) * k; I.touch.z = (dz / d) * k
    if (d < 1.05 && h.mode === 'sit' && p.strikeCd <= 0) I.queueStrike()
    tick()
  }
  stop()
})
/** 그 자리 위까지 날아가서 내려앉는다 */
function flyTo(x: number, z: number, top: number, secs: number, done: () => boolean) {
  for (let t = 0; t < secs * 120 && !done(); t++) {
    if (p.caughtT > 0 || p.moltT > 0) { stop(); I.touch.fly = false; tick(); continue }
    const d = steer(x, z)
    if (p.mode === 'climb') I.queueJump()
    else if (p.grounded) { I.touch.fly = false; if (p.energy > 0.9) I.queueJump(); else stop() }
    else if (!p.wings) { if (p.vy < 4) I.queueJump() }
    else I.touch.fly = p.y < top + 2.5 && (d > 0.8 || p.y < top + 0.4)
    if (d < 0.8) stop()
    tick()
  }
  stop(); I.touch.fly = false
}
const isAt = (x: number, z: number, r: number) => () => Math.hypot(p.x - x, p.z - z) < r && p.grounded
const topXZ = (id: string) => L.PLANTS[L.plantOf(id)]
/** 그 자리로 뛰어 건넌다 (움직이는 배도 따라간다) */
function hopTo(at: () => number[], secs = 12) {
  for (let t = 0; t < secs * 120; t++) {
    const [x, z] = at(), d = steer(x, z)
    if (p.grounded && d < 0.45) { stop(); return true }
    if (p.grounded && d > 0.9 && p.wetT <= 0) I.queueJump()
    if (!p.grounded && d < 0.3) stop()
    tick()
  }
  stop()
  return false
}
function follow(id: string) {
  for (let t = 0; t < 120 * 120 && world.mission === S.missionOf(id); t++) {
    const g = world.guide
    if (p.mode === 'climb') { I.queueJump(); for (let i = 0; i < 40; i++) { I.touch.x = Math.cos(p.ang + 1.2); I.touch.z = Math.sin(p.ang + 1.2); tick() } continue }
    if (steer(g.x, g.z) < 1.5) stop()
    tick()
  }
  stop()
}
const on = (id: string) => world.mission === S.missionOf(id)
mission('glide', () => flyTo(172, 12, 14, 60, () => !on('glide')))
mission('sunflower', () => { const pl = topXZ('sun1'); flyTo(pl.x, pl.z, pl.h, 120, () => !on('sunflower')) })
mission('wind', () => { for (let i = 0; i < L.RINGS.length && on('wind'); i++) { const r = L.RINGS[i]; flyTo(r.x, r.z, r.y - 2.6, 40, () => world.rings[i] || !on('wind')) } })
mission('sky', () => { const pl = topXZ('crown'); flyTo(pl.x, pl.z, pl.h, 120, () => !on('sky')) })
mission('long', () => { for (let i = 0; i < 6 && on('long'); i++) { const x = i % 2 ? 180 : 122; flyTo(x, 0, 16, 40, () => !on('long') || Math.abs(p.x - x) < 3) } })
mission('perch', () => {
  const suns = L.PLANTS.map((pl: any, i: number) => ({ pl, i })).filter((q: any) => q.pl.kind === 'flower' && q.pl.x > 130 && q.pl.x < 195)
  for (let round = 0; round < 4 && on('perch'); round++) for (const q of suns) { if (!on('perch')) break; if (world.tops.includes(q.i)) continue; flyTo(q.pl.x, q.pl.z, q.pl.h, 60, () => p.on === q.i || !on('perch')) }
})
mission('hillend', () => { for (let i = 0; i < 4 && on('hillend'); i++) { if (p.x > 168) flyTo(150, 0, 12, 30, () => p.x < 160 || !on('hillend')); flyTo(186, 2, 10, 60, () => !on('hillend') || (p.grounded && p.x > 180)) } })
mission('river', () => { flyTo(192, -4, 3, 60, isAt(192, -4, 2.5)); goto(202, -4, 1, 40) })
mission('stones', () => {
  for (let tries = 0; tries < 8 && on('stones'); tries++) {
    goto(204.8, -6, 0.5, 20)
    for (let i = 0; i < L.PLANTS.length && on('stones'); i++) if (L.PLANTS[i].kind === 'stone') { if (!hopTo(() => [L.PLANTS[i].x, L.PLANTS[i].z], 6) || p.on !== i) break }
  }
})
/** 배에 올라타서, 물고기가 노리면 배 위에서 반대쪽으로 비킨다. done 이 참이 되면 끝난다 */
function ride(done: () => boolean, secs: number) {
  const b = world.boats[0], f = world.fish
  for (let t = 0; t < secs * 120 && !done(); t++) {
    if (p.on !== -2) {
      if (p.wetT > 0) { stop(); tick(); continue }
      if (Math.hypot(p.x - 226.6, p.z - 10) > 0.6 && p.x < 228) { goto(226.6, 10, 0.5, 30); continue }
      if (b.x < 229.6) hopTo(() => [b.x, b.z], 4); else tick()
      continue
    }
    const len = Math.hypot(f.ox, f.oz) || 1
    const [tx, tz] = f.mode === 'aim' ? (len < 0.3 ? [b.x, b.z + 1.1] : [b.x - (f.ox / len) * 1.0, b.z - (f.oz / len) * 1.0]) : [b.x, b.z]
    if (steer(tx, tz, false) < 0.15) stop()
    tick()
  }
  stop()
}
mission('danger', () => { hopTo(() => [218.5, -5.8], 8); ride(() => !on('danger'), 240) })
mission('boat', () => {
  const b = world.boats[0]
  for (let tries = 0; tries < 8 && on('boat'); tries++) {
    ride(() => p.on === -2 && b.x > 238.4, 120)
    hopTo(() => [242.6, 10], 5)
  }
})
mission('forestway', () => goto(251, -2, 1, 40))
mission('firefly', () => follow('firefly'))
mission('web', () => walk([[273, 1], [279.6, 1], [279.6, 4.2], [286.5, 4.2], [288, 0]]))
mission('tree', () => { const pl = topXZ('tree'); flyTo(pl.x, pl.z, pl.h, 120, () => !on('tree')) })
mission('canopy', () => { const c = L.COURSES.canopy; for (let i = 0; i < c.length && on('canopy'); i++) flyTo(c[i].x, c[i].z, c[i].y - 2.6, 40, () => world.rings[i] || !on('canopy')) })
mission('moth', () => {
  for (const fly of world.flies.slice(L.MOTH_FROM)) {
    const spot = fly.spots[1]
    flyTo(spot.x - 4, spot.z, 2, 60, isAt(spot.x - 4, spot.z, 2))
    goto(spot.x - 0.8, spot.z, 0.15, 20, false)
    I.touch.camo = true
    for (let t = 0; t < 120 * 120 && on('moth') && fly.on; t++) {
      if (fly.mode === 'sit' && Math.hypot(fly.x - p.x, fly.z - p.z) < 1.1 && p.strikeCd <= 0) I.queueStrike()
      tick()
    }
    I.touch.camo = false
    for (let t = 0; t < 130; t++) tick()
  }
})
mission('dawn', () => goto(314, 0, 1, 60))
mission('secret', () => goto(332, 0, 1, 60))
mission('tour', () => { const c = L.COURSES.tour; for (let i = 0; i < c.length && on('tour'); i++) flyTo(c[i].x, c[i].z, c[i].y - 2.6, 40, () => world.rings[i] || !on('tour')) })
mission('place', () => climb(L.plantOf('nest'), 60))
mission('hunter', () => {
  I.queueJump(); for (let t = 0; t < 200; t++) { I.touch.x = -1; tick() }
  for (const a of world.aphids) {
    if (!on('hunter')) break
    if (a.x < 300 || !goto(a.x, a.z, 0.7, 30, false)) continue
    I.queueStrike(); for (let t = 0; t < 130; t++) tick()
  }
})
mission('egg', () => { if (climb(L.plantOf('nest'), 60)) { I.queueInteract(); tick() } })
mission('spring', () => { for (let t = 0; t < 10 * 120 && on('spring'); t++) tick() })
console.log(world.mission >= S.STORY.length ? `ALL DONE in ${time.toFixed(0)}s (bot time), 잡힌 횟수 ${world.caught}, Lv.${world.level}, 놀이 ${world.plays.length}/20 (${world.plays.join(' ')})` : `STOPPED at mission ${world.mission} (${S.STORY[world.mission]?.id})`)
