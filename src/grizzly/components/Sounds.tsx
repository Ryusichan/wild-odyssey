import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { bear, player as P, world } from '../game/world'
import { WATER, height, riverX } from '../game/terrain'
import { useGame } from '../game/store'
import { beeSound, birdSound, hush, leafSound, nightSound, songSound, rainSound, riverSound, sfx, windSound } from '../game/audio'

/**
 * 움직임과 주변에서 나는 소리. 게임 규칙(world.ts)은 건드리지 않고, 매 프레임 상태를 보고 소리만 낸다.
 * - 발소리(걸은 거리만큼, 눈 위에서는 뽀득), 착지, 얕은 물 걷기, 헤엄, 물 밖으로 나와 몸 털기
 * - 주변: 강물(가까울수록), 바람(겨울에 크게), 벌떼
 */
export function Sounds() {
  const s = useRef({ air: 0, walked: 0, swim: false, stroke: 0, x: P.x, z: P.z, leafWait: 6 + Math.random() * 10, leafOn: 0, leafVol: 0, songWait: 12 + Math.random() * 15, songOn: 0 })
  useEffect(() => hush, [])
  useFrame(({ clock }, dt) => {
    const w = s.current, t = clock.elapsedTime
    if (useGame.getState().status !== 'playing') { hush(); w.air = 0; w.swim = false; w.x = P.x; w.z = P.z; return }
    const grown = P.age === 'young'
    const snow = world.season === 'winter'
    const depth = WATER - height(P.x, P.z)
    const wet = depth > 0.08 // 발이 물에 잠긴다

    // 착지: 0.25초 넘게 떠 있다가 땅에 닿으면
    if (P.grounded && !P.swimming && w.air > 0.25) { if (wet) sfx.wade(0.35); else sfx.land(Math.min(1, w.air / 1.1), grown) }
    w.air = !P.grounded && !P.swimming ? w.air + dt : 0

    // 발소리: 걸은 거리로 박자를 센다 (큰 곰은 보폭이 넓다)
    const moved = Math.min(1, Math.hypot(P.x - w.x, P.z - w.z)) // 순간 이동은 세지 않는다
    w.x = P.x; w.z = P.z
    if (P.grounded && !P.swimming) {
      w.walked += moved
      const stride = grown ? 1.5 : 0.9
      if (w.walked > stride) {
        w.walked = 0
        const run = Math.min(1, P.speed / bear().sprint)
        if (wet) sfx.wade(0.08 + 0.1 * run)
        else sfx.step(run, grown, snow)
      }
    }

    // 헤엄: 물장구, 물 밖으로 나오면 몸을 턴다
    if (P.swimming) {
      w.swim = true
      w.stroke -= dt
      if (w.stroke <= 0) { w.stroke = 0.55; sfx.wade(grown ? 0.22 : 0.14) }
    } else if (w.swim && depth < 0.08) { w.swim = false; sfx.shake() } // 얕은 물까지 다 나와야 턴다

    // 주변
    const dr = Math.abs(P.x - riverX(P.z))
    riverSound(Math.max(0, 1 - dr / 38) ** 1.6, t)
    const storm = world.sky === 'storm'
    windSound(storm ? 0.12 : snow ? 0.09 : world.season === 'autumn' ? 0.04 : 0.022, t)
    rainSound(storm ? 1 : 0)
    // 숲의 새소리: 은은하게 깔린다. 폭풍에는 멎고, 겨울에는 드문드문 들리듯 작아진다
    const dark = world.sky === 'night'
    birdSound(storm || dark ? 0 : snow ? 0.3 : 1)
    // 밤에는 새소리 대신 밤 숲의 소리가 깔린다 (겨울밤에는 작게)
    nightSound(dark ? (snow ? 0.35 : 1) : 0)
    // 나뭇잎 흔들리는 소리: 18~40초에 한 번, 7~11초 동안 불어왔다 잦아든다. 폭풍에는 없고 겨울에는 작다
    if (w.leafOn > 0) w.leafOn -= dt
    else if ((w.leafWait -= dt) <= 0) { w.leafOn = 7 + Math.random() * 4; w.leafWait = 18 + Math.random() * 22; w.leafVol = 0.6 + Math.random() * 0.4 }
    leafSound(storm || w.leafOn <= 0 ? 0 : w.leafVol * (snow ? 0.4 : 1))
    // 새 지저귐: 낮에만, 25~55초에 한 번, 6~10초 동안 가까이서 들린다. 폭풍·밤에는 없고 겨울에는 작다
    if (w.songOn > 0) w.songOn -= dt
    else if ((w.songWait -= dt) <= 0) { w.songOn = 6 + Math.random() * 4; w.songWait = 25 + Math.random() * 30 }
    songSound(storm || dark || w.songOn <= 0 ? 0 : snow ? 0.4 : 1)
    const b = world.bees
    beeSound(b.on ? Math.max(0, 1 - Math.hypot(b.x - P.x, b.z - P.z) / 16) : 0)
  })
  return null
}
