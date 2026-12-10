const R = new URL('../src/penguin/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const S = await import(R + 'story.ts')
const T = await import(R + 'terrain.ts')
const { useGame } = await import(R + 'store.ts')
const { world, player: p, step, STEP } = W
const careful = process.argv[2] !== 'rush'
W.loadWorld(true)
useGame.setState({ status: 'playing' })
I.cam.yaw = I.cam.moveYaw = 0
let t = 0, lastM = -1, mStart = 0, callT = -9
const go = (x: number, z: number, k = 1) => {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
  if (d < 0.3) { I.touch.x = I.touch.z = 0; return d }
  I.touch.x = (dx / d) * k; I.touch.z = (dz / d) * k
  return d
}
const call = () => { if (t - callT > 2.5) { I.queueCall(); callT = t } }
const D = (a: any) => Math.hypot(a.x - p.x, a.z - p.z)
const log: string[] = []
const toasts: string[] = []
useGame.subscribe((s: any, o: any) => { if (s.toast && s.toast !== o.toast) toasts.push(`${t.toFixed(0)}s ${s.toast.title} / ${s.toast.sub ?? ''}`) })
let route: number[][] = [], ri = 0, waiting = false, waitT = 0
while (t < 1500) {
  const st = useGame.getState()
  if (st.status === 'ending') { log.push(`ENDING @${t.toFixed(0)}s flock=${st.flock} stray=${st.stray} missing=${st.missing} dead=${st.dead} found=${st.found} fish=${st.fish}`); break }
  const m = S.STORY[world.mission]
  if (world.mission !== lastM) {
    if (lastM >= 0) log.push(`✔ ${S.STORY[lastM].id} ${(t - mStart).toFixed(1)}s pos=(${p.x.toFixed(0)},${p.z.toFixed(0)}) flock=${st.flock} stray=${st.stray} miss=${st.missing} dead=${st.dead}`)
    lastM = world.mission; mStart = t; ri = 0
    if (!m) break
  }
  if (t - mStart > 300) { log.push(`✘ TIMEOUT ${m.id} pos=(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) swim=${p.swimming} seals=${world.seals.map((s: any)=>s.x.toFixed(0)+','+s.z.toFixed(0)+s.mode).join(' ')} far=${world.buddies.filter((b: any)=>b.state==='follow'&&D(b)>=12).map((b: any)=>b.x.toFixed(0)+','+b.y.toFixed(1)+','+b.z.toFixed(0)).join(' ')}`); break }
  I.touch.slide = false; I.touch.jump = false
  const lost = (gs: string[]) => world.buddies.filter((b: any) => b.state === 'lost' && gs.includes(b.group)).sort((a: any, b: any) => D(a) - D(b))[0]
  const seek = (b: any) => { if (!b) return; const d = go(b.x, b.z); if (d < b.hear - 3) call() }
  switch (m.id) {
    case 'slide': I.touch.slide = true; go(-42, -58); break
    case 'call': seek(lost(['near'])); break
    case 'gather': seek(lost(['near', 'land'])); break
    case 'cave': seek(lost(['cave'])); break
    case 'bay': seek(lost(['bay'])); break
    case 'fish': {
      const f = world.fishes.filter((f: any) => f.on).sort((a: any, b: any) => D(a) - D(b))[0]
      go(f.x, f.z, 0.8)
      if (p.swimming) { if (p.y > f.y + 0.2) I.touch.slide = true; else if (p.y < f.y - 0.4) I.touch.jump = true }
      break
    }
    case 'cross': {
      route = careful ? [[15, -2], [10, 30], [18, 58], [20, 88]] : [[20, 88]]
      const onIce = !p.swimming && p.grounded && p.y > 0.4
      if (onIce && ri < route.length - 1 && Math.hypot(route[ri][0] - p.x, route[ri][1] - p.z) < 4) { ri++; waiting = true; waitT = t }
      const [x, z] = route[ri]
      const flockNear = world.buddies.every((b: any) => b.state !== 'follow' || D(b) < 12)
      const sealFar = world.seals.every((s: any) => s.mode === 'rest' || (D(s) > 30 && Math.hypot(s.x - x, s.z - z) > 26))
      if (flockNear && (sealFar || t - waitT > 20)) waiting = false
      if (careful && waiting) { I.touch.x = I.touch.z = 0; if (!flockNear) call(); break }
      go(x, z, careful ? 0.85 : 1)
      if (p.swimming && T.height(p.x + I.touch.x * 2.5, p.z + I.touch.z * 2.5) > -0.5) I.queueJump()
      break
    }
    case 'regroup': {
      const a = world.buddies.filter((b: any) => b.state === 'stray' || b.state === 'missing').sort((a: any, b: any) => D(a) - D(b))[0]
      if (a) { const d = go(a.x, a.z, 0.85); if (d < 36) call() }
      break
    }
    case 'haven': go(S.HAVEN_ZONE.x, S.HAVEN_ZONE.z, 0.85); if (Math.floor(t) % 6 === 0) call(); break
  }
  if (process.argv[3] && Math.round(t*10)%20===0 && t<100) console.log(t.toFixed(0), m.id, p.x.toFixed(0), p.z.toFixed(0), 'v', p.speed.toFixed(1), 'seal', world.seals.map((s)=>s.x.toFixed(0)+','+s.z.toFixed(0)+s.mode).join(' '), 'far', Math.max(0,...world.buddies.filter((b)=>b.state==='follow').map(D)).toFixed(0))
  for (let i = 0; i < 12; i++) step(STEP)
  t += 0.1
}
console.log(log.join('\n'))
console.log('--- toasts'); console.log(toasts.join('\n'))
