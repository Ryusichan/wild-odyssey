// 표범물범에게 세 번 잡히면 게임 오버가 되는지, 혼자 떨어진 동료가 죽지 않는지 확인한다.  npx tsx tools/bot-penguin-over.mts
const R = new URL('../src/penguin/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const { useGame } = await import(R + 'store.ts')
const { world, player: p, step, STEP } = W
W.loadWorld(12) // 13스테이지: 표범물범의 영역
useGame.setState({ status: 'playing' })
const log: string[] = []
let last = useGame.getState().lives, t = 0
// 물범이 도는 길 한가운데 물속에 가만히 떠 있는다
while (t < 240 && useGame.getState().status === 'playing') {
  if (!p.swimming) Object.assign(p, { x: 0, z: 30, y: -1, swimming: true, grounded: false, vx: 0, vy: 0, vz: 0 })
  step(STEP); t += STEP
  const l = useGame.getState().lives
  if (l !== last) { log.push(`@${t.toFixed(0)}s lives=${l}`); last = l }
}
const g = useGame.getState()
const dead = world.buddies.filter((b: any) => !b.off && b.state === 'dead').length
console.log(log.join(' → '), '| status =', g.status, '| dead =', dead)
const ok = g.status === 'over' && g.lives === 0 && dead === 0
console.log(ok ? 'OK' : 'FAIL')
process.exit(ok ? 0 : 1)
