// 펭귄 스테이지 20개를 끝까지 깨 보는 봇.  npx tsx tools/bot-penguin.mts [careful|rush] [스테이지 번호]
// 길은 격자 길 찾기(A*)로 잡는다: 얼음벽 미로를 돌아가고, 얼음 지붕 앞에서는 잠수한다.
const R = new URL('../src/penguin/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const S = await import(R + 'stages.ts')
const T = await import(R + 'terrain.ts')
const { useGame } = await import(R + 'store.ts')
const { world, player: p, step, STEP } = W
const careful = process.argv[2] !== 'rush'
const only = Number(process.argv[3]) || 0
const D = (a: any) => Math.hypot(a.x - p.x, a.z - p.z)
let fails = 0

// ── 길 찾기: 4 간격 격자. 얼음벽 칸은 못 지나간다 ──
const CELL = 4, N = 64
const toC = (v: number) => Math.max(0, Math.min(N - 1, Math.round((v + 126) / CELL))), toW = (c: number) => c * CELL - 126
let grid = new Uint8Array(N * N)
function buildGrid() {
  grid = new Uint8Array(N * N)
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = toW(i), z = toW(j)
    let bad = Math.hypot(x, z) > 118
    for (const [dx, dz] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) if (T.blocked(x + dx, z + dz)) bad = true
    grid[i * N + j] = bad ? 1 : 0
  }
}
function path(tx: number, tz: number): [number, number][] {
  const free = (wx: number, wz: number) => {
    let k = toC(wx) * N + toC(wz)
    if (!grid[k]) return k
    let best = 1e9
    for (let q = 0; q < N * N; q++) if (!grid[q]) { const d = Math.hypot(toW((q / N) | 0) - wx, toW(q % N) - wz); if (d < best) { best = d; k = q } }
    return k
  }
  const s = free(p.x, p.z), g = free(tx, tz)
  const cost = new Float32Array(N * N).fill(1e9), f = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1)
  const h = (k: number) => Math.hypot(((k / N) | 0) - ((g / N) | 0), (k % N) - (g % N))
  const open: number[] = [s]; cost[s] = 0; f[s] = h(s)
  while (open.length) {
    let bi = 0
    for (let k = 1; k < open.length; k++) if (f[open[k]] < f[open[bi]]) bi = k
    const cur = open.splice(bi, 1)[0]
    if (cur === g) break
    const ci = (cur / N) | 0, cj = cur % N
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue
      const ni = ci + di, nj = cj + dj
      if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue
      const n = ni * N + nj
      if (grid[n] || (di && dj && (grid[ci * N + nj] || grid[ni * N + cj]))) continue
      const c = cost[cur] + Math.hypot(di, dj)
      if (c < cost[n]) { cost[n] = c; from[n] = cur; f[n] = c + h(n); if (!open.includes(n)) open.push(n) }
    }
  }
  const out: [number, number][] = []
  for (let k = g; k !== s && k >= 0; k = from[k]) out.push([toW((k / N) | 0), toW(k % N)])
  return out.reverse()
}

for (let n = 0; n < S.STAGES.length; n++) {
  if (only && only !== n + 1) continue
  const st = S.STAGES[n]
  W.loadWorld(n)
  useGame.setState({ status: 'playing' })
  const walled = !!st.map.walls?.length || !!st.map.rocks?.length
  if (walled) buildGrid()
  let t = 0, lastM = -1, mStart = 0, callT = -9, waitT = 0, route: [number, number][] = [], routeT = -9, routeTo = [1e9, 1e9]
  const steer = (x: number, z: number, k = 1) => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
    if (d < 0.3) { I.touch.x = I.touch.z = 0; return d }
    // touch 는 카메라 기준이다: 카메라 방향만큼 돌려서 넣는다
    const cy = Math.cos(I.cam.moveYaw), sy = Math.sin(I.cam.moveYaw)
    const wx = (dx / d) * k, wz = (dz / d) * k
    I.touch.x = cy * wx - sy * wz; I.touch.z = sy * wx + cy * wz
    return d
  }
  /** 목적지로 간다. 벽이 있는 맵에서는 길을 찾아 따라간다. 돌려주는 값은 목적지까지의 직선 거리 */
  const go = (x: number, z: number, k = 1) => {
    const d = Math.hypot(x - p.x, z - p.z)
    if (!walled) { steer(x, z, k); return d }
    if (t - routeT > 1.5 || Math.hypot(x - routeTo[0], z - routeTo[1]) > 6) { route = path(x, z); routeT = t; routeTo = [x, z] }
    while (route.length > 1 && Math.hypot(route[0][0] - p.x, route[0][1] - p.z) < 3.4) route.shift()
    const w = route.length > 1 ? route[0] : null
    steer(w ? w[0] : x, w ? w[1] : z, k)
    // 얼음 지붕이 앞에 있거나 그 밑이면 잠수한다
    if (p.swimming && [0, 3, 6, 9, 12].some((a) => T.shelfAt(p.x + Math.sin(p.facing) * a, p.z + Math.cos(p.facing) * a))) I.touch.slide = true
    return d
  }
  const call = () => { if (t - callT > 2.5) { I.queueCall(); callT = t } }
  const hopOut = () => { if (p.swimming && T.height(p.x + p.vx * 0.25, p.z + p.vz * 0.25) > -0.5) I.queueJump() }
  const seek = (b: any) => { const d = go(b.x, b.z, careful ? 0.9 : 1); if (d < b.hear - 3) call(); hopOut() }
  const lost = () => world.buddies.filter((b: any) => !b.off && b.state === 'lost').sort((a: any, b: any) => D(a) - D(b))
  const away = () => world.buddies.filter((b: any) => !b.off && (b.state === 'stray' || b.state === 'missing')).sort((a: any, b: any) => D(a) - D(b))
  let hideT = -1
  /** 깨어 있는 사냥꾼이 가까이 있는가 (얼음 위에서 너무 오래 기다렸으면 그냥 간다) */
  const hunted = () => {
    const near = world.seals.some((h: any) => h.mode !== 'rest' && h.x < 300 && D(h) < (h.mode === 'chase' ? 26 : 15))
    if (!near || (hideT >= 0 && t - hideT > 14)) { if (!near) hideT = -1; return false }
    return p.swimming || T.height(p.x, p.z) < 1.2
  }
  let out = ''
  while (t < 1500) {
    const g = useGame.getState()
    if (g.status === 'ending') { out = `★${g.stars} @${t.toFixed(0)}s flock=${g.flock}/${g.total} stray=${g.stray} missing=${g.missing} lives=${g.lives} fish=${g.fish}`; break }
    if (g.status === 'over') { out = `✘ GAME OVER(${g.why}) @${t.toFixed(0)}s pos=(${p.x.toFixed(1)},${p.z.toFixed(1)})`; fails++; break }
    const m = st.missions[world.mission]
    if (world.mission !== lastM) { lastM = world.mission; mStart = t }
    if (t - mStart > 420) { out = `✘ TIMEOUT ${m.id} pos=(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) swim=${p.swimming} warm=${world.warm.toFixed(0)} lost=${lost().map((b: any) => b.i)} away=${away().map((b: any) => b.i)}`; fails++; break }
    I.touch.jump = false; I.touch.slide = false
    // 추운 스테이지: 몸이 많이 식으면 멈춰서 동료들과 모여 몸을 녹인다
    const huddle = st.cold && !p.swimming && world.buddies.filter((b: any) => b.state === 'follow' && D(b) < 7).length >= 3
    if (huddle && (world.warm < 40 || (waitT > t && world.warm < 85))) {
      waitT = t + 1; I.touch.x = I.touch.z = 0
    } else if (hunted()) {
      // 사냥꾼이 가까우면: 물에서는 가까운 얼음으로 달아나 올라서고, 얼음 위에서는 지나갈 때까지 기다린다
      if (p.swimming) { const [ix, iz] = T.nearestIce(p.x, p.z); steer(ix, iz, 1); hopOut() }
      else { I.touch.x = I.touch.z = 0; if (hideT < 0) hideT = t; call() }
    } else switch (m.goal.type) {
      case 'SLIDE': go(st.goal.x, st.goal.z, 1); I.touch.slide = true; break
      case 'FOUND': {
        const ids = m.goal.ids
        const b = lost().filter((b: any) => !ids || ids.includes(b.i))[0]
        if (b) seek(b)
        // 썰매 길 위에서는 배를 깔고 내려간다
        const r = st.map.run
        if (b && r && !p.swimming && p.x > r.x0 - 2 && p.x < r.x1 - 6 && b.x > p.x) I.touch.slide = true
        break
      }
      case 'FISH': {
        const f = world.fishes.filter((f: any) => f.on).sort((a: any, b: any) => D(a) - D(b))[0]
        go(f.x, f.z, 0.8)
        if (p.swimming) { if (p.y > f.y + 0.2) I.touch.slide = true; else if (p.y < f.y - 0.4) I.touch.jump = true }
        break
      }
      case 'GOAL': {
        // 꼼꼼한 봇: 뒤처진 동료를 먼저 모으고, 물에서는 가까운 유빙에 들러 무리를 기다린다
        const a = careful ? away().filter((b: any) => !b.swept)[0] : null
        if (a) { const d = go(a.x, a.z, 0.9); if (d < 36) call(); hopOut(); break }
        const flockNear = world.buddies.every((b: any) => b.state !== 'follow' || D(b) < 12)
        if (careful && !p.swimming && p.grounded && !flockNear && t - waitT < 12) { I.touch.x = I.touch.z = 0; call(); break }
        if (flockNear || p.swimming) waitT = t
        go(st.goal.x, st.goal.z, careful ? 0.9 : 1); hopOut(); if (Math.floor(t) % 6 === 0) call()
        break
      }
    }
    for (let i = 0; i < 12; i++) step(STEP)
    t += 0.1
  }
  if (!out) { out = '✘ 시간 초과'; fails++ }
  console.log(`${n + 1} ${st.name}: ${out}`)
}
process.exit(fails ? 1 : 0)
