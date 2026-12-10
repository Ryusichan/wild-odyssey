import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { MOVE, player as P, world } from '../game/world'
import { STAGES } from '../game/stages'
import { WATER, height } from '../game/terrain'
import { useGame } from '../game/store'
import { hush, sfx, slideSound, surfSound, underSound, windSound } from '../game/audio'

/**
 * 움직임과 주변에서 나는 소리. 게임 규칙(world.ts)은 건드리지 않고, 매 프레임 상태를 보고 소리만 낸다.
 * - 눈: 걷는 발소리, 미끄러져 나가는 순간, 미끄럼 타는 동안, 착지
 * - 물: 수면 헤엄, 잠김·떠오름, 물속 먹먹한 소리와 공기방울, 빠른 헤엄, 물 밖으로 올라옴, 숨 모자람
 * - 주변: 바람(눈보라가 셀수록), 바닷가 물결, 동료가 물에 드나드는 소리
 */
export function Sounds() {
  const w = useRef({ slide: false, air: 0, swim: false, under: false, fast: false, phase: 0, stroke: 0, bub: 0, low: 0, wet: [] as boolean[], gap: 0 })
  useEffect(() => hush, []) // 게임에서 나가면 조용히
  useFrame(({ clock }, dt) => {
    const s = w.current, t = clock.elapsedTime
    if (useGame.getState().status !== 'playing') { hush(); s.slide = s.swim = s.under = s.fast = false; s.air = 0; s.wet.length = 0; return }
    const onSnow = P.grounded && !P.swimming
    const under = P.swimming && P.y < WATER - 0.9

    // ── 눈 위 ──
    const sliding = onSnow && P.sliding && P.speed > 1.5
    slideSound(sliding ? Math.min(1, P.speed / MOVE.slideMax) : 0)
    if (sliding && !s.slide) sfx.slideGo()
    s.slide = sliding
    // 0.25초 넘게 떠 있다가 땅에 닿으면 착지 소리
    if (onSnow && s.air > 0.25) sfx.land(Math.min(1, s.air / 1.2))
    s.air = !P.grounded && !P.swimming ? s.air + dt : 0
    // 발소리: 걸음 박자(phase)가 반 바퀴 돌 때마다 한 번
    if (onSnow && !P.sliding && P.speed > 0.8) {
      const k = Math.floor(P.phase / Math.PI)
      if (k !== s.phase) { s.phase = k; sfx.step(Math.min(1, P.speed / MOVE.run)) }
    }

    // ── 물 ──
    if (s.swim && !P.swimming && P.grounded) sfx.climb()
    s.swim = P.swimming
    if (under !== s.under) { if (under) sfx.dive(); else if (P.swimming) sfx.surface(); s.under = under }
    underSound(under, Math.min(1, P.speed / MOVE.dash))
    const fast = under && P.speed > MOVE.under + 1.2
    if (fast && !s.fast) sfx.dash()
    s.fast = fast
    if (P.swimming && !under && P.speed > 1.2) {
      s.stroke -= dt
      if (s.stroke <= 0) { s.stroke = 0.5 - Math.min(0.2, P.speed * 0.02); sfx.paddle() }
    }
    if (under) {
      s.bub -= dt
      if (s.bub <= 0) { s.bub = 0.35 + Math.random() * 0.9; sfx.bubble() }
      // 숨이 30% 아래면 1.2초마다 알린다
      s.low -= dt
      if (P.air < 30 && s.low <= 0) { s.low = 1.2; sfx.lowAir() }
    } else s.low = 0

    // ── 주변 ──
    const snow = STAGES[world.stage].theme.snow
    // 빠르게 미끄러지면 귓가에 바람이 세차게 분다
    const rush = sliding ? Math.min(1, Math.max(0, (P.speed - 8) / 8)) : 0
    windSound(under ? 0 : Math.min(0.11, 0.012 + snow * 0.03) + rush * 0.12, t)
    // 물가(얕은 곳, 낮은 땅)에 가까울수록 물결 소리
    const h = height(P.x, P.z)
    surfSound(under ? 0 : Math.max(0, 1 - Math.abs(h - WATER) / 2.2) * 0.07, t)
    // 동료가 물에 들어가거나 나올 때 (가까운 동료만, 너무 잦지 않게)
    s.gap -= dt
    world.buddies.forEach((b, i) => {
      const wet = b.wet && b.state !== 'dead' && b.state !== 'lost'
      if (s.wet[i] !== undefined && wet !== s.wet[i] && s.gap <= 0) {
        const d = Math.hypot(b.x - P.x, b.z - P.z)
        if (d < 22) { s.gap = 0.12; sfx.buddySplash(1 - d / 22) }
      }
      s.wet[i] = wet
    })
  })
  return null
}
