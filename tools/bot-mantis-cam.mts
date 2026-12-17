// 카메라가 사람 몸속에 들어가는 일이 없는지 본다: npx tsx tools/bot-mantis-cam.mts
// 놀이터 다섯 스테이지와 도시에서 사람들 곁을 맴돌며, 고치기 전의 카메라 자리(raw)와 지금의 자리(now)를 견준다
const mem = new Map<string, string>()
;(globalThis as any).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) }
;(globalThis as any).window ??= globalThis; (globalThis as any).location ??= { search: '', hash: '' }
const W: any = await import('../src/mantis/game/world'), C: any = await import('../src/mantis/game/camera'), L: any = await import('../src/mantis/game/level')
const { world, player: p, step, STEP } = W
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
let fail = 0
const ok = (name: string, on: boolean, v = '') => { if (!on) fail++; console.log(`${on ? 'OK  ' : 'FAIL'} ${name}  ${v}`) }
for (const a of [6, 7, 8, 9, 0, 4]) {
  W.startAdventure(a, undefined, false)
  let n = 0, raw = 0, now = 0, short = 0, jump = 0, worst = '', f = [0, 0, 0], px = 0, pz = 0, yaw = 0
  for (let i = 0; i < 120 / STEP; i++) {
    step(STEP)
    // 2초마다 아무 사람의 곁으로 옮겨 놓고, 아무 방향에서 본다 (잡혀 있을 때는 그대로 둔다)
    const moved = i % Math.round(2 / STEP) === 0
    if (moved && p.caughtT <= 0 && !p.jar) {
      const on = C.bodies(), b = on[Math.floor(rnd() * on.length)]
      if (b) { const t = rnd() * 6.283, d = b.r + rnd() * 6; p.x = b.x + Math.cos(t) * d; p.z = b.z + Math.sin(t) * d; p.y = L.height(p.x, p.z); p.mode = 'ground'; p.on = -1; p.vx = p.vy = p.vz = 0 }
      yaw = rnd() * 6.283; f = [0, 0, 0]
    }
    if (world.adv.doneT > 0 || world.adv.fin) { W.startAdventure(a, undefined, false); continue }
    const d = 5.5, pitch = 0.32, fy = p.y + 0.7
    const c = [p.x + Math.sin(yaw) * Math.cos(pitch) * d, fy + Math.sin(pitch) * d, p.z + Math.cos(yaw) * Math.cos(pitch) * d]
    // Rig.tsx 와 같은 계산
    C.clearCamera(p.x, fy, p.z, c[0], c[1], c[2]); const o = [C.camOut.x, C.camOut.y, C.camOut.z], e = 1 - Math.exp(-7 * STEP)
    f = f.map((v, j) => v + (o[j] - c[j] - v) * e)
    if (C.insideBody(c[0] + f[0], c[1] + f[1], c[2] + f[2])) f = o.map((v, j) => v - c[j])
    const q = c.map((v, j) => v + f[j])
    { const w = Math.atan2(Math.sin(C.camOut.yaw - yaw), Math.cos(C.camOut.yaw - yaw)); yaw += w * Math.min(1, STEP * 4) }
    n++
    if (C.insideBody(c[0], c[1], c[2])) raw++
    if (C.insideBody(q[0], q[1], q[2])) { now++; worst = `사마귀 ${p.mode} ${p.caughtT > 0 ? '잡힘' : p.jar ? '통' : ''} (${p.x.toFixed(1)}, ${p.z.toFixed(1)})` }
    if (Math.hypot(q[0] - p.x, q[1] - fy, q[2] - p.z) < 2) short++
    if (!moved && i % Math.round(2 / STEP) > 2 && Math.hypot(q[0] - px, q[2] - pz) > 2.5) jump++
    px = q[0]; pz = q[2]
  }
  const bad = now / n > 0.002; if (bad) fail++
  console.log(`${bad ? 'FAIL' : 'OK  '} ${L.codeOf(a)}  몸속: 전 ${(raw / n * 100).toFixed(1)}% → 지금 ${(now / n * 100).toFixed(2)}%   아주 가까움 ${(short / n * 100).toFixed(1)}%   한 걸음에 2.5 넘게 튐 ${jump}번  ${worst}`)
}

// ── 새: 무엇도 뚫지 않고, 사냥이 끝나면 높이 사라진다 ──
{ const S: any = await import('../src/mantis/game/sky'), I: any = await import('../src/mantis/game/input'), b = world.bird
  let inside = 0, n = 0, aims = 0, fast = 0, top = 0, low = 99, was = 'idle', lx = 0, ly = 0, lz = 0; const ends: Record<string, number> = {}
  for (const a of [0, 8, 9]) { W.startAdventure(a, undefined, false); world.bird.t = 0; was = 'idle'
    for (let i = 0; i < 150 / STEP; i++) {
      // 놀이터를 이리저리 곧게 날아다닌다 (사람과 기구 사이로도)
      if (i % Math.round(5 / STEP) === 0 && p.caughtT <= 0) { const yaw = rnd() * 6.283; I.cam.yaw = I.cam.moveYaw = yaw; if (p.x < 485 || p.x > 640 || Math.abs(p.z) > 22) Object.assign(p, { x: 500 + rnd() * 125, z: rnd() * 30 - 15 }); if (b.mode === 'idle' && b.t < 3) b.t = Math.min(b.t, 0.5) }
      if (p.caughtT <= 0 && !p.jar) { p.energy = 1; p.airT = Math.max(p.airT, 3); p.wings = true; if (p.grounded) Object.assign(p, { grounded: false, on: -1, y: p.y + 1 }); p.mode = 'ground'; const h = p.y - L.height(p.x, p.z); if (h < 13) p.vy = 4; if (h > 19) p.vy = -2; I.touch.z = -1; I.touch.fly = true }
      step(STEP); if (world.adv.doneT > 0 || world.adv.fin) { W.startAdventure(a, undefined, false); was = 'idle'; continue }
      n++; if (b.mode !== 'idle' && S.birdInside(b.x, b.y, b.z)) { inside++; if (process.env.DBG) console.log(a, b.mode, b.t.toFixed(2), b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1), S.birdInside(b.x, b.y, b.z, true)) }
      const v = Math.hypot(b.x - lx, b.y - ly, b.z - lz); if (b.mode !== 'dive' && i > 5 && v > 1.2 && process.env.DBG) console.log('튐', was, b.mode, b.t.toFixed(2), v.toFixed(1), 'dy', (b.y - ly).toFixed(1), b.x.toFixed(0), b.z.toFixed(0)); if (b.mode !== 'dive' && b.y - L.height(p.x, p.z) < 60 && i > 5) fast = Math.max(fast, v / STEP); lx = b.x; ly = b.y; lz = b.z
      if (was !== b.mode) { if (b.mode === 'aim') aims++; if (b.mode === 'away') ends[was] = (ends[was] ?? 0) + 1; if (was === 'away' && b.mode === 'idle') { const h = b.y - L.height(p.x, p.z); top = Math.max(top, h); low = Math.min(low, h) } was = b.mode }
    } }
  I.touch.z = 0; I.touch.fly = false
  ok('새가 사람·나무·기구를 뚫지 않는다', inside === 0 && aims > 5, `사냥 ${aims}번, 속에 든 걸음 ${inside}/${n}, 끝난 까닭 ${JSON.stringify(ends)}, 가장 빠를 때 ${fast.toFixed(0)}`)
  ok('사냥이 끝나면 보이지 않을 만큼 높이 올라간다 (62 넘게)', low > 62, `높이 ${low.toFixed(0)}~${top.toFixed(0)}`) }

// ── 등 뒤로 돌아 서기 ──
const { followTurn, follow }: any = await import('../src/mantis/game/follow'), DT = 1 / 60, wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const sim = (sec: number, yaw: number, since: number, mv: (y: number) => [boolean, number, number]) => { let top = 0; for (let i = 0; i < sec / DT; i++) { const [m, go, be] = mv(yaw), d = followTurn(DT, yaw, m, since + i * DT, go, be); yaw += d; top = Math.max(top, Math.abs(d) / DT) } return { yaw, top } }
Object.assign(follow, { hand: false, idle: 0 })
{ const r = sim(3, 0, 99, () => [false, 0, 2.6]); ok('멈추면 3초 안에 사마귀가 보는 쪽으로 돈다', Math.abs(wrap(r.yaw - 2.6)) < 0.15, `남은 각 ${wrap(2.6 - r.yaw).toFixed(2)}, 가장 빠를 때 초당 ${r.top.toFixed(1)}`) }
{ follow.idle = 0; sim(0.1, 0, 0, () => [false, 0, 2]); const r = sim(20, 1, 0.1, () => [false, 0, 2.6]); ok('손으로 돌려 놓고 서 있으면 그대로 둔다', r.yaw === 1) }
{ const r = sim(5, 1, 0.1, () => [true, 0, 0]); ok('다시 걸으면 가는 쪽으로 돌아온다', Math.abs(r.yaw) < 0.15, `남은 각 ${r.yaw.toFixed(2)}`) }
{ const r = sim(4, 0, 99, (y) => [true, y + Math.PI / 2, 0]); ok('옆으로 계속 밀어도 빙빙 돌지 않는다', Math.abs(r.yaw) / 4 < 0.6, `초당 ${(r.yaw / 4).toFixed(2)}`) }
{ const r = sim(4, 0, 99, (y) => [true, y + Math.PI, 0]); ok('카메라 쪽으로 걸어올 때는 돌지 않는다', Math.abs(r.yaw) < 1e-6) }
// ── 이야기(튜토리얼)에서도 같은 시선: 첫 미션에서 걷고, 멈추고, 줄기를 오른다 (Rig 와 같은 followMantis 를 부른다) ──
{ const I: any = await import('../src/mantis/game/input'), { followMantis }: any = await import('../src/mantis/game/follow'), St: any = await import('../src/mantis/game/store')
  W.loadWorld(true); St.useGame.setState({ status: 'playing' }); Object.assign(follow, { hand: false, idle: 0 }); I.touch.camo = false; I.touch.fly = false
  const gap = () => Math.abs(wrap(p.facing + Math.PI - I.cam.yaw)), turn = (yaw: number) => { I.cam.yaw = I.cam.moveYaw = yaw }
  let since = 99
  const run = (sec: number, x: number, z: number, each?: () => void) => { for (let i = 0; i < sec / STEP; i++) { each?.(); I.touch.x = x; I.touch.z = z; step(STEP); followMantis(STEP, p, since); since += STEP } I.touch.x = I.touch.z = 0 }
  ok('이야기의 첫 미션이다', world.adv.on < 0 && world.mission === 0, `미션 ${world.mission}, Lv.${world.level}`)
  run(1.5, 0.6, -0.6); const a0 = gap(); run(3, 0, 0); ok('이야기: 비스듬히 걷다 멈추면 등 뒤로 돈다', gap() < 0.15, `${a0.toFixed(2)} → ${gap().toFixed(2)}`)
  // 가까운 줄기에 붙는다: 카메라는 일부러 옆에 둔다
  const st = L.PLANTS.filter((q: any) => q.kind === 'flower' && q.h - L.height(q.x, q.z) > 4).sort((q: any, r: any) => Math.hypot(q.x - p.x, q.z - p.z) - Math.hypot(r.x - p.x, r.z - p.z))[0]
  const cling = () => Object.assign(p, { mode: 'climb', plant: L.PLANTS.indexOf(st), ang: 1, on: -1, slide: false, cr: 0, y: L.height(st.x, st.z) + 1, grounded: false })
  cling(); step(STEP); turn(p.facing + Math.PI + 2.4); since = 99; const b0 = gap(); run(1.5, 0, -0.5)
  ok('이야기: 줄기를 오르면 등 쪽으로 돈다', p.mode === 'climb' && gap() < 0.3, `${b0.toFixed(2)} → ${gap().toFixed(2)}`)
  run(1, 1, 0); run(2.5, 0, 0); ok('이야기: 줄기를 옆으로 돌고 멈추면 등 쪽에 와 있다', p.mode === 'climb' && gap() < 0.15, `남은 각 ${gap().toFixed(2)}`)
  turn(p.facing + 1); since = 0; const y0 = I.cam.yaw; run(5, 0, 0); ok('이야기: 줄기에서 손으로 돌려 놓으면 그대로 둔다', I.cam.yaw === y0)
}
process.exit(fail ? 1 : 0)
