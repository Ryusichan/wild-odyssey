// 새끼 곰이 강과 큰 산을 넘지 못하는지(= 성장해야 열리는지) 확인한다.
const R = new URL('../src/grizzly/game/', import.meta.url).href
const W = await import(R + 'world.ts')
const I = await import(R + 'input.ts')
const T = await import(R + 'terrain.ts')
const { useGame } = await import(R + 'store.ts')
const { player: p, step, STEP } = W

function run(age: 'cub' | 'young', from: [number, number], to: [number, number], secs: number, ok: () => boolean) {
  W.loadWorld(true)
  useGame.setState({ status: 'playing' })
  I.cam.yaw = I.cam.moveYaw = 0
  // 새끼는 겨울잠 전에 오를 수 있는 가장 높은 레벨로 시험한다 (그래도 못 넘어야 한다)
  W.setLevel(age === 'cub' ? W.LV_GROWN - 1 : W.LV_GROWN)
  Object.assign(p, { x: from[0], z: from[1], y: T.height(from[0], from[1]) })
  for (let t = 0; t < secs * 120; t++) {
    const dx = to[0] - p.x, dz = to[1] - p.z, d = Math.hypot(dx, dz) || 1
    I.touch.x = dx / d; I.touch.z = dz / d
    step(STEP)
    if (ok()) return true
  }
  return false
}
const east = () => p.x > T.riverX(p.z) + 17 && p.grounded
const top = () => Math.hypot(p.x - T.PEAK.x, p.z - T.PEAK.z) < 8
const rows: [string, boolean, boolean][] = [
  ['새끼 곰: 강 건너기', run('cub', [0, 10], [T.riverX(10) + 24, 10], 40, east), false],
  ['젊은 곰: 강 건너기', run('young', [0, 10], [T.riverX(10) + 24, 10], 40, east), true],
  ['새끼 곰: 산 정상', run('cub', [60, -40], [T.PEAK.x, T.PEAK.z], 60, top), false],
  ['젊은 곰: 산 정상', run('young', [60, -40], [T.PEAK.x, T.PEAK.z], 60, top), true],
]
for (const [name, got, want] of rows) console.log(got === want ? 'OK  ' : 'FAIL', name, '→', got ? '성공' : '실패', `(기대: ${want ? '성공' : '실패'})`)
