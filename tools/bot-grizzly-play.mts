// 놀이 점검: 언덕에서 구르면 아래로 내려가다 멈추는지, 나무 옆에서 등 긁기가 뜨는지, 가만히 있으면 낮잠을 잘 수 있는지.
const R = new URL('../src/grizzly/game/', import.meta.url).href
const W = await import(R + 'world.ts'); const I = await import(R + 'input.ts'); const L = await import(R + 'level.ts'); const T = await import(R + 'terrain.ts')
const { useGame } = await import(R + 'store.ts')
const { world, player: p, step, STEP } = W
const reset = (x: number, z: number, lv = 3) => {
  W.loadWorld(true, { mission: 9, fat: 0, level: lv })
  useGame.setState({ status: 'playing' }); I.cam.yaw = I.cam.moveYaw = 0
  world.mother.on = false; for (const b of world.bushes) { b.fruit = false; b.regrow = 1e9 }
  Object.assign(p, { x, z, y: T.height(x, z) }); I.touch.x = I.touch.z = 0
  for (let i = 0; i < 30; i++) step(STEP)
}
const run = (secs: number, each?: () => void) => { for (let i = 0; i < secs * 120; i++) { each?.(); step(STEP) } }
const out: [string, boolean, string][] = []

// 구르기: 꽃 언덕 중턱에서
reset(T.HILL.x + 9, T.HILL.z + 6)
const y0 = p.y, prompt0 = world.near
I.queueInteract(); run(0.1)
const started = p.roll
let top = 0, t = 0
while (p.roll && t < 20) { run(0.1); t += 0.1; top = Math.max(top, p.speed) }
out.push(['구르기: 버튼이 뜬다', prompt0 === 'roll', prompt0])
out.push(['구르기: 시작된다', started, ''])
out.push(['구르기: 아래로 내려간다', y0 - p.y > 2, `${y0.toFixed(1)} → ${p.y.toFixed(1)}, 최고 속도 ${top.toFixed(1)}`])
out.push(['구르기: 스스로 멈춘다', !p.roll && t < 20, `${t.toFixed(1)}초`])
out.push(['구르기: 처음 한 놀이로 기록', world.plays.includes('roll'), world.plays.join(',')])

// 등 긁기: 평평한 곳의 큰 나무 옆
const tree = L.TREES.filter((k: any) => k.s >= 0.9 && Math.hypot(...T.gradient(k.x, k.z)) < 0.1 && k.x < 0).sort((a: any, b: any) => Math.hypot(a.x + 40, a.z) - Math.hypot(b.x + 40, b.z))[0]
reset(tree.x + 0.36 * tree.s + 0.6, tree.z)
run(0.3)
out.push(['등 긁기: 버튼이 뜬다', world.near === 'scratch', world.near])
I.queueInteract(); run(0.1)
out.push(['등 긁기: 시작된다', p.scratch > 0, ''])
run(3)
out.push(['등 긁기: 끝난다', p.scratch <= 0 && world.plays.includes('scratch'), ''])

// 낮잠: 평지에서 가만히
const flat = (() => { for (let x = -60; x < -10; x += 3) for (let z = -20; z < 20; z += 3) if (Math.hypot(...T.gradient(x, z)) < 0.08 && !L.TREES.some((k: any) => Math.hypot(k.x - x, k.z - z) < 3)) return [x, z]; return [-40, 0] })()
reset(flat[0], flat[1])
run(1); const early = world.near
run(3)
out.push(['낮잠: 바로는 뜨지 않는다', early !== 'nap', early])
out.push(['낮잠: 한참 가만히 있으면 뜬다', world.near === 'nap', world.near])
I.queueInteract(); run(0.5)
out.push(['낮잠: 잠든다', p.nap, ''])
I.touch.x = 1; run(0.3)
out.push(['낮잠: 움직이면 깬다', !p.nap && p.speed > 1, ''])

for (const [n, ok, note] of out) console.log(ok ? 'OK  ' : 'FAIL', n, note ? `(${note})` : '')

// ── 놀이터와 동물 행동 ──
const out2: [string, boolean, string][] = []
const S = await import(R + 'story.ts')
const at = (id: string) => S.STORY.findIndex((m: any) => m.id === id)
const start = (mission: string, lv: number, x: number, z: number) => {
  W.loadWorld(true, { mission: at(mission), fat: 0, level: lv })
  useGame.setState({ status: 'playing' }); I.cam.yaw = I.cam.moveYaw = 0
  world.mother.on = false
  Object.assign(p, { x, z, y: T.height(x, z) }); I.touch.x = I.touch.z = 0
  for (let i = 0; i < 30; i++) step(STEP)
}
const toward = (x: number, z: number) => { const d = Math.hypot(x - p.x, z - p.z) || 1; I.touch.x = (x - p.x) / d; I.touch.z = (z - p.z) / d; return d }

// 낙엽 더미 (가을)
{
  const open = (o: any) => !L.TREES.some((k: any) => Math.hypot(k.x - o.x, k.z - o.z) < 7) && !L.SOLIDS.some((k: any) => Math.hypot(k.x - o.x, k.z - o.z) < 7)
  const pi = world.piles.findIndex(open), pile = world.piles[pi]
  start('golden', 4, pile.x - 5, pile.z)
  run(3, () => toward(pile.x + 3, pile.z))
  out2.push(['낙엽: 가을에 달려들면 흩어진다', world.piles[pi].flat > 0 && world.fx.leaves > 0 && world.plays.includes('leaves'), `${world.season}`])
  start('berries', 2, pile.x - 5, pile.z)
  const n0 = world.fx.leaves
  run(3, () => toward(pile.x + 3, pile.z))
  out2.push(['낙엽: 봄에는 없다', world.fx.leaves === n0, ''])
}
// 민들레 (봄)
{
  const d = world.puffs[3]
  start('berries', 2, d.x - 4, d.z)
  run(3, () => toward(d.x + 2, d.z))
  out2.push(['민들레: 스치면 홀씨가 날린다', world.puffs[3].gone > 0 && world.plays.includes('dandelion'), ''])
}
// 개구리
{
  const f = world.frogs[2]
  start('berries', 2, f.home[0] - 8, f.home[1])
  let jumped = false
  run(4, () => { toward(f.home[0], f.home[1]); if (f.t > 0) jumped = true })
  out2.push(['개구리: 다가가면 물로 뛰어든다', jumped && f.hide > 0 && world.plays.includes('frog'), `hide=${f.hide.toFixed(1)}`])
  I.touch.x = I.touch.z = 0
  run(0.1, () => toward(f.home[0] - 30, f.home[1])); run(6, () => toward(f.home[0] - 30, f.home[1]))
  I.touch.x = I.touch.z = 0; run(6)
  out2.push(['개구리: 멀어지면 돌아온다', f.hide <= 0 && Math.hypot(f.x - f.home[0], f.z - f.home[1]) < 0.1, ''])
}
// 눈 발자국 (겨울)
{
  start('sleep', 4, -40, 0)
  run(8, () => toward(-20, 2))
  out2.push(['발자국: 겨울에 걸으면 남는다', world.prints.length > 20 && world.plays.includes('prints'), `${world.prints.length}개`])
}
// 들쥐: 굴로 숨고, 가만히 기다리면 나온다
{
  const r = world.rats[3]
  start('fatten', 4, r.home[0] + 9, r.home[1])
  for (const b of world.bushes) { b.fruit = false; b.regrow = 1e9 }
  let hid = false, t = 0
  while (!hid && t < 20) { run(0.1, () => toward(r.x, r.z)); t += 0.1; hid = r.hide > 0 }
  out2.push(['들쥐: 쫓기면 굴로 숨는다', hid, `${t.toFixed(1)}초`])
  // 굴 옆에 가만히 서서 기다린다
  run(2, () => toward(r.home[0] + 1.2, r.home[1])); I.touch.x = I.touch.z = 0
  let outAgain = false, caught = false; t = 0
  const fat0 = world.fat
  while (t < 12 && !caught) { run(0.1); t += 0.1; if (r.on) { outAgain = true; I.queueSwipe() } caught = world.fat > fat0 }
  out2.push(['들쥐: 굴 옆에서 기다리면 다시 나온다', outAgain, `${t.toFixed(1)}초`])
  out2.push(['들쥐: 기다렸다가 잡을 수 있다', caught, ''])
}
// 여우: 나무 뒤로 숨는다
{
  const f = world.foxes[0]
  start('fox', 6, f.home[0] + 14, f.home[1])
  let hidden = false, note = ''
  run(8, () => {
    if (Math.hypot(f.x - p.x, f.z - p.z) > 11) toward(f.x, f.z); else I.touch.x = I.touch.z = 0
    if (f.flee > 0 && f.speed === 0) {
      const tree = L.TREES.reduce((b: any, k: any) => (Math.hypot(k.x - f.x, k.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? k : b))
      const td = Math.hypot(tree.x - f.x, tree.z - f.z)
      if (td < 2.2 && Math.hypot(tree.x - p.x, tree.z - p.z) < Math.hypot(f.x - p.x, f.z - p.z)) { hidden = true; note = `나무까지 ${td.toFixed(1)}, 곰까지 ${Math.hypot(f.x - p.x, f.z - p.z).toFixed(1)}` }
    }
  })
  out2.push(['여우: 큰 나무 뒤로 돌아가 숨는다', hidden, note])
}
// 사슴: 한 마리가 놀라면 무리가 함께 달아난다
{
  const herd = world.deer.slice(2)
  start('deer', 8, herd[0].x + 16, herd[0].z)
  let all = false
  run(6, () => { toward(herd[0].x, herd[0].z); if (herd.every((d: any) => d.flee > 0)) all = true })
  const spread = Math.max(...herd.map((d: any) => Math.hypot(d.x - herd[0].x, d.z - herd[0].z)))
  out2.push(['사슴: 무리가 함께 달아난다', all, `흩어진 폭 ${spread.toFixed(0)}`])
}
// 연어: 크기와 기록
{
  start('run', 6, T.riverX(-81) - 5.5, -81)
  let t = 0, sw = 0
  while (world.fish.count < 3 && t < 90) {
    const s = world.salmon.find((s: any) => s.on); const z = s ? s.z - 1 : -81
    toward(T.riverX(z) - 5.5, z); if (t - sw > 0.5) { I.queueSwipe(); sw = t }
    run(0.1); t += 0.1
  }
  out2.push(['연어: 크기가 기록된다', world.fish.count >= 3 && world.fish.best >= 45, `${world.fish.count}마리, 최고 ${world.fish.best}cm`])
}
// 엄마: 낮잠을 자면 곁에 와서 함께 눕는다
{
  start('berries', 2, flat[0], flat[1])
  world.mother.on = true; Object.assign(world.mother, { x: flat[0] + 8, z: flat[1], path: [], event: '' })
  run(4); I.queueInteract(); run(6)
  out2.push(['엄마: 새끼가 낮잠을 자면 곁에 눕는다', p.nap && world.momNap, `거리 ${Math.hypot(world.mother.x - p.x, world.mother.z - p.z).toFixed(1)}`])
}
for (const [n, ok, note] of out2) console.log(ok ? 'OK  ' : 'FAIL', n, note ? `(${note})` : '')

// ── 폭우: 불어난 강은 여울에서만 건널 수 있다 ──
{
  const out3: [string, boolean, string][] = []
  const cross = (x0: number, z0: number, x1: number, z1: number, secs: number) => {
    start('storm', 8, x0, z0)
    W.loadWorld(true, { mission: at('wind'), fat: 0, level: 8 }); useGame.setState({ status: 'playing' }); I.cam.yaw = I.cam.moveYaw = 0
    Object.assign(p, { x: x0, z: z0, y: T.height(x0, z0) }); for (let i = 0; i < 30; i++) step(STEP)
    // 사슴 찾기를 끝내 폭우 미션을 그 자리에서 시작시킨다
    const hv = world.hives[1]; hv.state = 'down'; Object.assign(p, { x: hv.x + 1.5, z: hv.z, y: T.height(hv.x + 1.5, hv.z) }); I.queueInteract(); run(0.3)
    Object.assign(p, { x: x0, z: z0, y: T.height(x0, z0), vx: 0, vz: 0 }); run(0.2)
    const m0 = world.mission
    run(secs, () => toward(x1, z1))
    return { done: world.mission > m0, sky: world.sky, side: p.x - T.riverX(p.z) }
  }
  let r = cross(T.riverX(10) + 22, 10, T.riverX(10) - 30, 10, 25)
  out3.push(['폭우: 깊은 곳으로는 건너지 못한다', !r.done && r.sky === 'storm', `강에서 ${r.side.toFixed(0)}`])
  r = cross(T.riverX(-86) + 16, -86, T.riverX(-80) - 26, -80, 25)
  out3.push(['폭우: 여울에서는 서쪽으로 건넌다', r.done && r.sky === 'day', ''])
  // 저장을 불러와 폭우 미션에서 시작하면 강 동쪽에 서 있다
  W.loadWorld(true, { mission: at('storm'), fat: 0, level: 8 })
  out3.push(['폭우: 이 미션은 늘 강 동쪽에서 시작한다', p.x > T.riverX(p.z) + 15, ''])
  for (const [n, ok, note] of out3) console.log(ok ? 'OK  ' : 'FAIL', n, note ? `(${note})` : '')
}

// ── 진흙 목욕 · 땅 파기 · 눈썰매 · 엔딩 뒤 계절 순환 · 예전 저장 ──
{
  const o4: [string, boolean, string][] = []
  // 진흙 목욕 → 물에 들어가면 씻긴다
  const m = L.MUD[0]
  start('berries', 2, m.x + 0.5, m.z)
  for (const b of world.bushes) { b.fruit = false; b.regrow = 1e9 }
  run(0.3); const pm = world.near
  I.queueInteract(); run(3)
  o4.push(['진흙: 웅덩이에서 버튼이 뜨고 진흙투성이가 된다', pm === 'mud' && p.mud === 1 && world.plays.includes('mud'), pm])
  Object.assign(p, { x: T.riverX(-80) - 8, z: -80, y: 0 }); run(3)
  o4.push(['진흙: 물에 들어가면 씻긴다', p.mud === 0, `${p.mud.toFixed(2)}`])
  // 땅 파기
  const g = world.digs[0]
  start('berries', 2, g.x + 0.4, g.z)
  run(0.3); const pd = world.near
  I.queueInteract(); run(0.3)
  o4.push(['땅 파기: 먹이를 캔다', pd.startsWith('dig') && world.eaten.grub === 1 && g.t > 0 && world.plays.includes('dig'), pd])
  // 눈썰매: 겨울 비탈
  start('sleep', 4, T.HILL.x + 9, T.HILL.z + 6)
  for (const b of world.bushes) { b.fruit = false; b.regrow = 1e9 }
  for (const d of world.digs) d.t = 1e9
  run(0.3); const ps = world.near; I.queueInteract(); run(0.1)
  const sled = p.roll && p.sled
  let t = 0; while (p.roll && t < 20) { run(0.1); t += 0.1 }
  o4.push(['눈썰매: 겨울 비탈에서 미끄러진다', sled && world.plays.includes('sled'), `${ps} ${t.toFixed(1)}초`])
  // 엔딩 뒤: 낮밤과 계절이 저절로 돈다
  W.loadWorld(true, { mission: S.STORY.length, fat: 0, level: 10 }); useGame.setState({ status: 'playing' })
  const seq: string[] = []
  for (let k = 0; k < 6; k++) { seq.push(`${world.season}/${world.sky}`); run(W.ROAM_SPAN + 0.1) }
  o4.push(['자유 탐험: 봄 낮 → 봄 밤 → 가을 → … → 겨울 밤', seq.join(' ') === 'spring/day spring/night autumn/day autumn/night winter/day winter/night', seq.join(' ')])
  // 예전 저장 옮기기 (브라우저 저장소를 흉내 낸다)
  const store: Record<string, string> = {}
  ;(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v), removeItem: (k: string) => void delete store[k] }
  const SV = await import(R + 'save.ts')
  const mig = (d: any) => { store['grizzly-save'] = JSON.stringify(d); return S.STORY[SV.loadSave().mission]?.id ?? 'END' }
  const r = [mig({ v: 1, mission: 9 }), mig({ v: 1, s: 2, mission: 27 }), mig({ v: 1, s: 3, mission: 33 }), mig({ v: 1, s: 3, mission: 35 }), mig({ v: 1, s: 4, mission: 11 })]
  o4.push(['저장: 12·32·35개이던 때의 저장이 같은 미션으로 이어진다', r.join(' ') === 'swim hardwinter stars END grotto', r.join(' ')])
  for (const [n, ok, note] of o4) console.log(ok ? 'OK  ' : 'FAIL', n, note ? `(${note})` : '')
}
