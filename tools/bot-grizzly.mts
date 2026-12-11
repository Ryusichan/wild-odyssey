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
const near = (list: any[]) => [...list].sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]
const honey = () => {
  const h = near(world.hives.filter((h: any) => h.state !== 'eaten' && (p.age === 'young' || h.x < 0)))
  const d = go(h.x, h.z)
  if (d < 2.6) { if (h.state === 'up' && t - swipeT > 0.5) { I.queueSwipe(); swipeT = t } if (h.state === 'down') I.queueInteract() }
}
// 뒤집을 바위·통나무: 한 번 뒤집은 것은 한동안 건너뛴다
const flipped = new Map<any, number>()
const flip = () => {
  const side = p.x > T.riverX(p.z) ? 1 : -1
  const r = near(L.SOLIDS.filter((s: any) => s.kind !== 'stump' && (flipped.get(s) ?? -999) < t - 95 && Math.sign(s.x - T.riverX(s.z)) === side))
  if (go(r.x, r.z) < r.r + 1.8 && t - swipeT > 0.5) { I.queueSwipe(); swipeT = t; flipTry.set(r, (flipTry.get(r) ?? 0) + 1); if ((flipTry.get(r) ?? 0) >= 2) flipped.set(r, t) }
}
const flipTry = new Map<any, number>()
let stormFrom = 0, stormGo = false
let wp = 0
const east = () => p.x > T.riverX(p.z) + 16
const log: string[] = []
while (t < 4000) {
  const st = useGame.getState()
  if (st.status === 'cut') { log.push(`  cut:${st.cut} @${t.toFixed(0)}s`); W.continueStory(); I.cam.yaw = I.cam.moveYaw = 0 }
  const m = S.STORY[world.mission]
  if (world.mission !== lastM) {
    if (lastM >= 0) log.push(`✔ ${S.STORY[lastM].id} ${(t - mStart).toFixed(1)}s  pos=(${p.x.toFixed(0)},${p.z.toFixed(0)}) fat=${world.fat} lv=${world.level}`)
    lastM = world.mission; mStart = t
    wp = 0
    if (!m) break
  }
  if (t - mStart > 240) { log.push(`✘ TIMEOUT ${m.id} pos=(${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)}) swim=${p.swimming} age=${p.age}`); break }
  const mo = world.mother
  switch (m.id) {
    case 'out': case 'wake': go(L.ZONES.outside.x, L.ZONES.outside.z); break
    case 'follow': go(mo.x, mo.z); break
    case 'butterfly': { const [x, z] = L.BUTTERFLY_PATH[world.butterfly.i]; go(x, z); break }
    case 'berries': eatBush(); break
    case 'findmom': go(mo.x, mo.z); break
    case 'splash': if (mo.path.length) go(mo.x, mo.z); else { if (go(T.riverX(-80) - 8, -80) < 3 && t - swipeT > 0.5) { I.queueJump(); I.queueSwipe(); swipeT = t } } break
    case 'fish': case 'run': fish(); break
    case 'honey': honey(); break
    case 'bees': case 'hide': go(L.ZONES.thicket.x, L.ZONES.thicket.z); break
    case 'perch': {
      const st = near(L.SOLIDS.filter((s: any) => s.kind === 'stump' && s.x < 0))
      if (go(st.x, st.z) < st.r + 1.6 && Math.floor(t * 10) % 8 === 0) I.queueJump()
      break
    }
    case 'seek': { const r = near(world.rabbits.filter((r: any) => r.on)); go(r.x, r.z); break }
    case 'golden': go(T.HILL.x, T.HILL.z); break
    case 'feast': if (!world.eaten.berry) eatBush(); else if (!world.eaten.grub) flip(); else honey(); break
    case 'fatten': eatBush(); break
    case 'sleep': case 'shelter': go(L.ZONES.den.x, L.ZONES.den.z); break
    case 'swim': go(T.riverX(10) + 24, 10); break
    case 'ledge': go(L.ZONES.ledge.x, L.ZONES.ledge.z); break
    case 'wolves': { go(L.WOLF_HOME[0], L.WOLF_HOME[1]); if (world.wolves.some((w: any) => Math.hypot(w.x - p.x, w.z - p.z) < 12)) I.queueRoar(); break }
    case 'grubs': case 'hardwinter': flip(); break
    case 'fox': { const r = near(world.foxes.filter((r: any) => r.on)); go(r.x, r.z); break }
    case 'summit': if (!east()) go(T.riverX(-50) + 24, -50); else go(T.PEAK.x, T.PEAK.z); break
    case 'strange': go(L.RIVAL_HOME[0], L.RIVAL_HOME[1]); break
    case 'standoff': { const r = world.rival; const d = Math.hypot(r.x - p.x, r.z - p.z); if (d > 12) go(r.x, r.z); else { I.touch.x = I.touch.z = 0; I.queueRoar() } break }
    case 'wind': { const h = world.hives[1]; const d = go(h.x, h.z); if (d < 2.6) { if (h.state === 'up' && t - swipeT > 0.5) { I.queueSwipe(); swipeT = t } if (h.state === 'down') I.queueInteract() } break }
    case 'storm': {
      // 건너는 쪽 기슭의 여울 어귀까지 간 다음, 곧장 건넌다
      stormFrom = 1
      const side = Math.sign(p.x - T.riverX(p.z)) || 1
      if (side === stormFrom && !stormGo) { if (go(T.riverX(-86) + (stormFrom > 0 ? 16 : -22), -86) < 1.5) stormGo = true }
      else go(T.riverX(-80) - stormFrom * 26, -80)
      break
    }
    case 'stars': if (!east()) go(T.riverX(-50) + 24, -50); else go(T.PEAK.x, T.PEAK.z); break
    case 'grotto': {
      // 폭포 서쪽 기슭 → 얕은 물길 → 폭포 뒤
      const G = T.GROTTO
      if (wp === 0 && go(G.x - 10, -94) < 2) wp = 1
      if (wp === 1 && go(G.x - 2, -99.5) < 1.5) wp = 2
      if (wp === 2) go(L.ZONES.grotto.x, L.ZONES.grotto.z)
      break
    }
    case 'icepass': if (!east()) go(T.riverX(-20) + 24, -20); else { if (wp < 10 && go(100, -34) < 3) wp = 10; if (wp === 10) go(L.ZONES.icecave.x, L.ZONES.icecave.z) } break
    case 'lake': if (!east()) go(T.riverX(10) + 24, 10); else { if (wp < 10 && go(70, 52) < 4) wp = 10; if (wp === 10) go(T.LAKE.x, T.LAKE.z) } break
    case 'newden': go(L.ZONES.newden.x, L.ZONES.newden.z); break
    case 'nest': {
      if (p.carry) { if (go(L.ZONES.newden.x, L.ZONES.newden.z) < 2) I.queueInteract() }
      else { const b = near(world.bedding.filter((b: any) => b.taken <= 0)); if (go(b.x, b.z) < 1.5 || world.near.startsWith('bed')) I.queueInteract() }
      break
    }
    case 'deer': { const r = near(world.deer.filter((r: any) => r.on)); go(r.x, r.z); break }
    case 'mark': {
      const tr = near(L.TREES.filter((k: any) => k.s >= 0.9 && !world.marks.some((q: any) => Math.hypot(q.x - k.x, q.z - k.z) < 12.5)))
      if (go(tr.x, tr.z) < 2.2 && t - swipeT > 0.5) { I.queueSwipe(); swipeT = t }
      break
    }
    case 'memory': { const k = L.MEMORIES.find((_: any, i: number) => !world.memo[i]); go(k.x, k.z); break }
    case 'legend': if (!east()) go(T.riverX(-50) + 24, -50); else if (go(T.PEAK.x, T.PEAK.z) < 5) I.queueRoar(); break
    default: log.push(`? no bot for ${m.id}`); t = 1e9
  }
  for (let i = 0; i < 12; i++) step(STEP)
  t += 0.1
  const mv = Math.hypot(p.x - px, p.z - pz); px = p.x; pz = p.z
  stuck = mv < 0.1 && Math.hypot(I.touch.x, I.touch.z) > 0.1 ? stuck + 0.1 : 0
  if (stuck > 3 && Math.floor(t * 10) % 20 === 0) I.queueJump()
}
console.log(log.join('\n'))
console.log(world.mission >= S.STORY.length ? `ALL DONE in ${t.toFixed(0)}s (bot time)` : 'INCOMPLETE')
