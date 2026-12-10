import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AGES, player as P, world } from '../game/world'
import { WATER, height, riverX } from '../game/terrain'
import { useGame } from '../game/store'
import { beeSound, hush, riverSound, sfx, windSound } from '../game/audio'

/**
 * 움직임과 주변에서 나는 소리. 게임 규칙(world.ts)은 건드리지 않고, 매 프레임 상태를 보고 소리만 낸다.
 * - 발소리(걸은 거리만큼, 눈 위에서는 뽀득), 착지, 얕은 물 걷기, 헤엄, 물 밖으로 나와 몸 털기
 * - 주변: 강물(가까울수록), 바람(겨울에 크게), 벌떼
 */
export function Sounds() {
  const s = useRef({ air: 0, walked: 0, swim: false, stroke: 0, x: P.x, z: P.z })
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
        const run = Math.min(1, P.speed / AGES[P.age].sprint)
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
    windSound(snow ? 0.09 : world.season === 'autumn' ? 0.04 : 0.022, t)
    const b = world.bees
    beeSound(b.on ? Math.max(0, 1 - Math.hypot(b.x - P.x, b.z - P.z) / 16) : 0)
  })
  return null
}
