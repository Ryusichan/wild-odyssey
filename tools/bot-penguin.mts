// 펭귄 스테이지 5개를 끝까지 깨 보는 봇.  npx tsx tools/bot-penguin.mts [careful|rush] [스테이지 번호 1~5]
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

for (let n = 0; n < S.STAGES.length; n++) {
  if (only && only !== n + 1) continue
  const st = S.STAGES[n]
  W.loadWorld(n)
  useGame.setState({ status: 'playing' })
  let t = 0, lastM = -1, mStart = 0, callT = -9, waitT = 0, waiting = false, ri = 0
  const go = (x: number, z: number, k = 1) => {
    const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
    if (d < 0.3) { I.touch.x = I.touch.z = 0; return d }
    // touch 는 카메라 기준이다: 카메라 방향만큼 돌려서 넣는다
    const cy = Math.cos(I.cam.moveYaw), sy = Math.sin(I.cam.moveYaw)
    const wx = (dx / d) * k, wz = (dz / d) * k
    I.touch.x = cy * wx - sy * wz; I.touch.z = sy * wx + cy * wz
    return d
  }
  const call = () => { if (t - callT > 2.5) { I.queueCall(); callT = t } }
  const hopOut = () => { if (p.swimming && T.height(p.x + p.vx * 0.25, p.z + p.vz * 0.25) > -0.5) I.queueJump() }
  const seek = (b: any) => { const d = go(b.x, b.z, careful ? 0.9 : 1); if (d < b.hear - 3) call(); hopOut() }
  const lost = () => world.buddies.filter((b: any) => b.state === 'lost').sort((a: any, b: any) => D(a) - D(b))
  const away = () => world.buddies.filter((b: any) => b.state === 'stray' || b.state === 'missing').sort((a: any, b: any) => D(a) - D(b))
  let out = ''
  while (t < 900) {
    const g = useGame.getState()
    if (g.status === 'ending') { out = `★${g.stars} @${t.toFixed(0)}s flock=${g.flock}/${g.total} stray=${g.stray} missing=${g.missing} dead=${g.dead} fish=${g.fish}`; break }
    const m = st.missions[world.mission]
    if (world.mission !== lastM) { lastM = world.mission; mStart = t; ri = 0; waiting = false }
    if (t - mStart > 300) { out = `✘ TIMEOUT ${m.id} pos=(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) swim=${p.swimming} lost=${lost().map((b: any) => b.i)} away=${away().map((b: any) => b.i)}`; fails++; break }
    I.touch.slide = false; I.touch.jump = false; I.touch.x = I.touch.z = 0
    if (world.party > 0) { /* 골인: 기다린다 */ }
    else switch (m.goal.type) {
      case 'EVENT': I.touch.slide = true; go(-42, -58); break
      case 'FOUND': {
        const ids = m.goal.ids
        const b = lost().filter((b: any) => !ids || ids.includes(b.i))[0]
        if (b) seek(b)
        break
      }
      case 'FISH': {
        const f = world.fishes.filter((f: any) => f.on).sort((a: any, b: any) => D(a) - D(b))[0]
        go(f.x, f.z, 0.8)
        if (p.swimming) { if (p.y > f.y + 0.2) I.touch.slide = true; else if (p.y < f.y - 0.4) I.touch.jump = true }
        break
      }
      case 'NORTH': {
        const route = careful ? [[10, 30], [18, 58], [20, 88]] : [[20, 88]]
        const onIce = !p.swimming && p.grounded && p.y > 0.4
        if (onIce && ri < route.length - 1 && Math.hypot(route[ri][0] - p.x, route[ri][1] - p.z) < 4) { ri++; waiting = true; waitT = t }
        const [x, z] = route[ri]
        const flockNear = world.buddies.every((b: any) => b.state !== 'follow' || D(b) < 12)
        const sealFar = world.seals.every((s: any) => s.mode === 'rest' || (D(s) > 30 && Math.hypot(s.x - x, s.z - z) > 26))
        if (flockNear && (sealFar || t - waitT > 20)) waiting = false
        if (careful && waiting) { if (!flockNear) call(); break }
        go(x, z, careful ? 0.85 : 1); hopOut()
        break
      }
      case 'GOAL': {
        // 꼼꼼한 봇은 뒤처진 동료를 먼저 모은다
        const a = careful ? away()[0] : null
        if (a) { const d = go(a.x, a.z, 0.9); if (d < 36) call(); hopOut() }
        else { go(st.goal.x, st.goal.z, 0.9); hopOut(); if (Math.floor(t) % 6 === 0) call() }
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
