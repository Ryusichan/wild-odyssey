import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MOVE, player } from '../game/world'
import { useGame } from '../game/store'
import { sfx, slideSound } from '../game/audio'

/** 움직임에서 나는 소리: 미끄럼 타는 동안 눈 긁는 소리(빠를수록 크고 높게), 미끄러져 나가는 순간, 착지 */
export function Sounds() {
  const was = useRef({ slide: false, air: 0 })
  useEffect(() => () => slideSound(0), []) // 게임에서 나가면 조용히
  useFrame((_, dt) => {
    const w = was.current
    const playing = useGame.getState().status === 'playing'
    const onSnow = playing && player.grounded && !player.swimming
    const sliding = onSnow && player.sliding && player.speed > 1.5
    slideSound(sliding ? Math.min(1, player.speed / MOVE.slideMax) : 0)
    if (sliding && !w.slide) sfx.slideGo()
    w.slide = sliding
    // 0.25초 넘게 떠 있다가 땅에 닿으면 착지 소리
    if (onSnow && w.air > 0.25) sfx.land(Math.min(1, w.air / 1.2))
    w.air = playing && !player.grounded && !player.swimming ? w.air + dt : 0
  })
  return null
}
