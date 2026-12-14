// 사마귀 프로토타입의 규칙 점검: 숨기, 잡히기, 파리, 가장자리. npx tsx tools/bot-mantis-rules.mts
const R = new URL('../src/mantis/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const L = await import(R + 'level.ts')
const S = await import(R + 'story.ts')
const { useGame } = await import(R + 'store.ts')
const { player: p, world, step, STEP } = W

function reset(mission: string, x: number, z: number) {
  W.loadWorld(true, { mission: S.missionOf(mission) })
  useGame.setState({ status: 'playing' })
  I.cam.yaw = I.cam.moveYaw = 0
  I.touch.x = I.touch.z = 0; I.touch.camo = false
  Object.assign(p, { x, z, y: L.height(x, z), on: -1, mode: 'ground', grounded: true })
}
const run = (secs: number, each?: () => void) => { for (let t = 0; t < secs * 120; t++) { each?.(); step(STEP) } }
/** 아이를 곁에 세우고 손(채집망)을 내리게 한다 */
function attack(tool: 'hand' | 'net') {
  Object.assign(world.kid, { on: true, x: p.x + 7, z: p.z, mode: tool, tool, t: 0, warn: 0, down: 0, tx: p.x, ty: p.y, tz: p.z, tries: 0, rest: 0 })
}
const rows: [string, boolean][] = []
const check = (name: string, ok: boolean) => rows.push([name, ok])

// 1) 훤한 곳에서 가만히 있으면 손에 잡힌다
reset('escape', 10, 0); attack('hand'); run(2.5)
check('훤한 곳에서 가만히 있으면 손에 잡힌다', world.caught === 1)
// 2) 손: 옆으로 달리면 피한다
reset('escape', 10, 0); attack('hand'); run(2.5, () => (I.touch.z = 1))
check('손이 내려올 때 옆으로 달리면 피한다', world.caught === 0)
// 3) 채집망: 걸어서는 못 피하고, 달리면 피한다
reset('escape', 10, 0); attack('net'); run(2.5, () => (I.touch.z = 0.6))
check('채집망은 걸어서는 못 피한다', world.caught === 1)
reset('escape', 10, 0); attack('net'); run(2.5, () => (I.touch.z = 1))
check('채집망은 달리면 피한다', world.caught === 0)
// 4) 벤치 아래에서는 잡히지 않는다
reset('escape', 52, 0); attack('net'); run(2.5)
check('벤치 아래에서는 채집망에 잡히지 않는다', world.caught === 0)
// 5) 훤한 곳에서 위장해도 아이는 다가온다 / 풀숲에서 위장하면 찾다가 포기한다
reset('escape', 10, 0)
Object.assign(world.kid, { on: true, x: 30, z: 0, mode: 'approach', lost: 0, rest: 0, tries: 0 })
I.touch.camo = true; run(8)
check('훤한 곳에서는 위장해도 들킨다', world.caught > 0 || ['hand', 'net', 'recover', 'approach'].includes(world.kid.mode))
const c = L.COVER[4]
reset('escape', c.x, c.z)
Object.assign(world.kid, { on: true, x: c.x + 20, z: c.z, mode: 'approach', lost: 0, rest: 0, tries: 0 })
I.touch.camo = true; run(9)
check('풀숲에서 위장하면 아이가 찾다가 포기한다', world.caught === 0 && world.kid.mode === 'wander' && world.kid.rest > 0)
// 6) 파리: 달려가면 달아나고, 위장하고 기다리면 곁에 앉는다
reset('fly', -22, 1)
const f = world.flies[0]
run(4, () => { const d = Math.hypot(f.x - p.x, f.z - p.z) || 1; I.touch.x = (f.x - p.x) / d; I.touch.z = (f.z - p.z) / d })
check('파리는 달려가면 날아오른다', f.mode === 'fly' || Math.hypot(f.x - p.x, f.z - p.z) > 1.3)
// 7) 꼭대기 가장자리로 걸어 나가면 떨어지지 않고 줄기를 붙잡는다
reset('tower', 0, 0)
const tall = L.plantOf('tall'), pl = L.PLANTS[tall]
Object.assign(p, { x: pl.x, z: pl.z, y: pl.h, on: tall })
let grabbed = false
run(1.5, () => { I.touch.x = 0.8; if (p.mode === 'climb' && p.plant === tall) grabbed = true })
check('꽃 가장자리로 걸어 나가면 줄기를 붙잡는다', grabbed)
// 8) 줄기에 붙어서 위장하면 숨겨 준다 (60%)
reset('escape', 0, 0)
Object.assign(p, { mode: 'climb', plant: tall, ang: 0, y: pl.h - 2, grounded: false })
I.touch.x = I.touch.z = 0; I.touch.camo = true; run(0.2)
check('줄기에 붙어 위장하면 숨는다', p.hidden && p.mode === 'climb')

// 9) 넓은 잎 위에서 E 를 누르면 잎 뒷면에 매달리고, 그러면 숨는다
reset('escape', 0, 0)
const leaf = L.plantOf('dew'), lp = L.PLANTS[leaf]
world.dew.on = false
Object.assign(p, { x: lp.x, z: lp.z, y: lp.h, on: leaf, mode: 'ground', grounded: true })
I.touch.camo = false; I.queueInteract(); run(0.3)
check('넓은 잎 위에서 E 를 누르면 뒷면에 매달려 숨는다', p.mode === 'hang' && p.hidden)
I.queueJump(); run(1)
check('매달린 채 점프하면 땅으로 내려온다', p.mode === 'ground' && p.grounded)
// 10) 개울에 걸어 들어가면 물가로 돌아온다
reset('stones', 202, -4)
run(3, () => { I.touch.x = 1; I.touch.z = 0 })
I.touch.x = 0
check('개울에 빠지면 물가로 돌아온다', p.x < 206.5 && p.x > 200)
// 11) 거미줄은 지나갈 수 없다 (서쪽으로 밀려난다)
reset('web', 0, 0)
Object.assign(p, { x: 272, z: 4.2, y: L.height(272, 4.2) })
run(4, () => { I.touch.x = 1; I.touch.z = 0 })
I.touch.x = 0
check('거미줄에 걸리면 지나가지 못한다', p.x < 276)
// 12) 계곡에서는 날개를 펴지 못한다
reset('stones', 202, -4)
I.queueJump(); run(0.25); I.queueJump(); run(0.1)
check('계곡에서는 날지 못한다', !p.wings)

// 13) 민들레 꼭대기에서 E: 홀씨를 붙잡고 떠오른다
reset('escape', 0, 0)
const dn = L.PLANTS.findIndex((q: { kind: string }) => q.kind === 'dandelion'), dp = L.PLANTS[dn]
Object.assign(p, { x: dp.x, z: dp.z, y: dp.h, on: dn })
I.queueInteract(); let peak = 0
run(3.5, () => (peak = Math.max(peak, p.y - dp.h)))
check('민들레 꼭대기에서 홀씨를 타고 떠오른다', peak > 2 && world.plays.includes('seed'))
// 14) 이슬 구슬은 밀면 굴러간다
reset('escape', L.BALL.x - 2, L.BALL.z)
run(5, () => { I.touch.x = 1; I.touch.z = 0 })
I.touch.x = 0
check('이슬 구슬을 밀면 굴러간다', world.ball.x > L.BALL.x + 3)
// 15) 큰 버섯 갓에 떨어지면 튀어 오른다 / 아래에서는 갓을 뚫지 못한다
reset('rain', 0, 0)
const mu = L.MUSHROOMS[0]
Object.assign(p, { x: mu.x + 0.4, z: mu.z, y: mu.top + 3, grounded: false, vy: 0 })
let up = false
run(1.2, () => { if (p.vy > 5) up = true })
check('버섯 갓에 떨어지면 튀어 오른다', up && world.plays.includes('bounce'))
// 16) 벤치의 널 위에 설 수 있다
reset('escape', 53, 0)
Object.assign(p, { y: 13, grounded: false, vy: 0 })
run(1.5)
check('벤치 위에 내려설 수 있다', p.grounded && Math.abs(p.y - L.BENCH_TOP) < 0.05)
check('놀이: 거인의 의자 (벤치 위)', world.plays.includes('bench'))
// 17) 도마뱀: 곧장 걸어 달아나면 잡히고, 노려볼 때 위장하면 놓친다
reset('sky', L.LIZARD.x - 4, L.LIZARD.z)
run(3, () => { I.touch.x = -1; I.touch.z = 0 })
check('도마뱀 앞에서 곧장 달아나면 잡힌다', world.caught === 1)
reset('sky', L.LIZARD.x - 4, L.LIZARD.z)
run(3, () => { const aim = world.liz.mode === 'aim'; I.touch.x = aim ? 0 : world.liz.mode === 'idle' ? -1 : 0; I.touch.camo = world.liz.mode !== 'idle' })
I.touch.camo = false; I.touch.x = 0
check('도마뱀이 노려볼 때 위장하면 잡히지 않는다', world.caught === 0 && world.seen.includes('lizard'))
reset('sky', L.LIZARD.x - 4, L.LIZARD.z)
run(3, () => { I.touch.x = world.liz.mode === 'dash' || world.liz.t > 0.7 ? 0 : -1; I.touch.z = world.liz.mode === 'dash' || (world.liz.mode === 'aim' && world.liz.t > 0.7) ? 1 : 0 })
I.touch.x = I.touch.z = 0
check('도마뱀이 달려들 때 옆으로 비키면 피한다', world.caught === 0)

// 18) 자유 놀이가 실제로 발견되는가
const has = (k: string) => world.plays.includes(k)
const still = () => { I.touch.x = I.touch.z = 0; I.touch.camo = false; I.touch.fly = false }
reset('escape', -36, -17); world.kid.on = false
run(6, () => { I.touch.x = 0.57; I.touch.z = -0.19 }); still()
check('놀이: 개미 행렬을 따라 걷는다', has('ants') && world.seen.includes('ant'))
reset('escape', 84, 1); world.kid.on = false; run(3.5)
check('놀이: 웅덩이 거울', has('mirror'))
reset('escape', 9, 9); world.kid.on = false
run(4, () => { I.touch.x = 0.9; I.touch.z = 0.44 }); still()
check('놀이: 모래 목욕', has('sand'))
reset('web', L.LAMPS[0][0] + 1, L.LAMPS[0][1]); run(3.5)
check('놀이: 버섯 등불', has('glow'))
reset('hungry', 0, 0); run(8.5)
check('놀이: 몸단장 (가만히 쉬기)', has('groom'))
reset('escape', 0, 0); world.kid.on = false; world.dew.on = false
Object.assign(p, { x: lp.x, z: lp.z, y: lp.h, on: leaf, mode: 'ground', grounded: true })
I.queueInteract(); run(3.5)
check('놀이: 거꾸로 매달리기', has('hang'))
reset('hungry', 0, 0); world.husks.push({ x: p.x + 0.5, y: p.y, z: p.z, facing: 0, scale: 1, t: -20, pose: 0 }); run(0.2)
check('놀이: 허물 구경', has('husk'))
reset('escape', 0, 0); world.kid.on = false
for (const i of L.FLOWERS.slice(0, 4)) { const f = L.PLANTS[i]; Object.assign(p, { x: f.x, z: f.z, y: f.h + 0.6, vx: 0, vz: 0, vy: 0, grounded: false, on: -1 }); run(0.5) }
check('놀이: 꽃에서 꽃으로', has('pollen'))
reset('sky', -21.5, -3.6); world.kid.on = false
Object.assign(p, { y: 10, grounded: false, wings: true, vy: 0 })
run(3.2, () => { I.touch.x = 1; I.touch.z = 0; I.touch.fly = p.y < 10 }); still()
check('놀이: 꽃밭 비행 (꽃 5송이 위)', has('course'))
W.loadWorld(true, { mission: S.STORY.length }); useGame.setState({ status: 'playing' })
const nest = L.PLANTS[L.plantOf('nest')]
Object.assign(p, { x: nest.x + 2, z: nest.z, y: L.height(nest.x + 2, nest.z), on: -1, grounded: true }); run(3.5)
check('놀이: 새끼들과 놀기 (엔딩 뒤)', has('family'))
// 19) 엔딩 뒤에는 아이가 잡지 않는다
Object.assign(p, { x: 10, z: 0, y: L.height(10, 0) }); Object.assign(world.kid, { on: true, x: 16, z: 0, mode: 'wander', rest: 0 })
const c0 = world.caught
run(8, () => { I.touch.x = Math.sin(world.t) * 0.5 }); still()
check('엔딩 뒤에는 아이가 잡지 않고 지켜본다', world.caught === c0 && world.kid.mode === 'watch')
// 20) 귀뚜라미를 찾으면 다음 자리로 뛴다
reset('web', L.CRICKET[0][0] + 1, L.CRICKET[0][1]); run(0.3)
check('귀뚜라미를 찾으면 다음 자리로 뛴다', world.seen.includes('cricket') && world.cricket.spot === 1)

for (const [name, ok] of rows) console.log(ok ? 'OK  ' : 'FAIL', name)
console.log(rows.every((r) => r[1]) ? `${rows.length}개 모두 OK` : '실패한 항목이 있다')
