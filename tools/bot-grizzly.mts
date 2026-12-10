const R = new URL('../src/grizzly/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const S = await import(R + 'story.ts')
const L = await import(R + 'level.ts')
const T = await import(R + 'terrain.ts')
const { useGame } = await import(R + 'store.ts')
const { world, player: p, step, STEP } = W
W.loadWorld(true)
useGame.setState({ status: 'playing' })
I.cam.yaw = I.cam.moveYaw = 0
let t = 0, lastM = -1, mStart = 0
const go = (x: number, z: number, run = true) => {
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz)
  if (d < 0.3) { I.touch.x = I.touch.z = 0; return d }
  const k = run ? 1 : 0.6
  // 막히면 옆으로 살짝 비튼다
  const j = stuck > 1 ? Math.sin(t * 2) * 1.2 : 0
  let ux = dx / d - (dz / d) * j, uz = dz / d + (dx / d) * j
  const l = Math.hypot(ux, uz); ux /= l; uz /= l
  I.touch.x = ux * k; I.touch.z = uz * k
  return d
}
let stuck = 0, px = p.x, pz = p.z, swipeT = 0
const nearestBush = () => world.bushes.filter((b: any) => b.fruit && b.x < T.riverX(b.z) - 20).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
const eatBush = () => { const b = nearestBush(); if (!b) return; if (go(b.x, b.z) < 1.5 || world.near.startsWith('bush')) I.queueInteract() }
const fish = () => {
  const s = world.salmon.find((s: any) => s.on)
  const z = s ? s.z - 1 : -81
  go(T.riverX(z) - 5.5, z)
  if (t - swipeT > 0.5) { I.queueSwipe(); swipeT = t }
}
const log: string[] = []
while (t < 1500) {
  const st = useGame.getState()
  if (st.status === 'cut') { log.push(`  cut:${st.cut} @${t.toFixed(0)}s`); W.continueStory(); I.cam.yaw = I.cam.moveYaw = 0 }
  const m = S.STORY[world.mission]
  if (world.mission !== lastM) {
    if (lastM >= 0) log.push(`✔ ${S.STORY[lastM].id} ${(t - mStart).toFixed(1)}s  pos=(${p.x.toFixed(0)},${p.z.toFixed(0)}) fat=${world.fat}`)
    lastM = world.mission; mStart = t
    if (!m) break
  }
  if (t - mStart > 240) { log.push(`✘ TIMEOUT ${m.id} pos=(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) swim=${p.swimming} age=${p.age}`); break }
  const mo = world.mother
  switch (m.id) {
    case 'out': go(L.ZONES.outside.x, L.ZONES.outside.z); break
    case 'follow': go(mo.x, mo.z); break
    case 'butterfly': { const [x, z] = L.BUTTERFLY_PATH[world.butterfly.i]; go(x, z); break }
    case 'berries': eatBush(); break
    case 'fish': if (mo.path.length) go(mo.x, mo.z); else fish(); break
    case 'honey': {
      const h = world.hives[0]
      const d = go(h.x, h.z)
      if (d < 2.2) { if (h.state === 'up' && t - swipeT > 0.5) { I.queueSwipe(); swipeT = t } if (h.state === 'down') I.queueInteract() }
      break
    }
    case 'hide': go(L.ZONES.thicket.x, L.ZONES.thicket.z); break
    case 'fatten': eatBush(); break
    case 'sleep': go(L.ZONES.den.x, L.ZONES.den.z); break
    case 'swim': go(T.riverX(10) + 24, 10); break
    case 'wolves': { const d = go(L.WOLF_HOME[0], L.WOLF_HOME[1]); if (world.wolves.some((w: any) => Math.hypot(w.x - p.x, w.z - p.z) < 12)) I.queueRoar(); break }
    case 'summit': go(T.PEAK.x, T.PEAK.z); break
  }
  for (let i = 0; i < 12; i++) step(STEP)
  t += 0.1
  const mv = Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z
  stuck = mv < 0.1 && Math.hypot(I.touch.x, I.touch.z) > 0.1 ? stuck + 0.1 : 0
  if (stuck > 3 && Math.floor(t * 10) % 20 === 0) I.queueJump()
}
console.log(log.join('\n'))
console.log(world.mission >= S.STORY.length ? `ALL DONE in ${t.toFixed(0)}s (bot time)` : 'INCOMPLETE')
