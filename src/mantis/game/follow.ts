// 카메라가 사마귀의 등 뒤로 돌아 서는 규칙 (그림과 상관없는 계산: tools/bot-mantis-cam.mts 로 확인한다)
// 걸을 때: 가는 쪽으로 천천히. 멈췄을 때: 사마귀가 보는 쪽으로. 손으로 돌려 놓았으면 다시 걷기 시작할 때까지 그대로 둔다
// 이야기(튜토리얼)와 모험이 같은 규칙을 쓴다
import { cam } from './input'
import type { player } from './world'

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const follow = { hand: false, idle: 0 }

/** 이번 프레임에 카메라를 돌릴 만큼. since = 손으로 돌린 뒤 지난 시간(초), behind = 사마귀가 보는 쪽의 등 뒤, go = 가는 쪽의 등 뒤 */
export function followTurn(dt: number, yaw: number, moving: boolean, since: number, go: number, behind: number) {
  if (since < 0.05) { follow.hand = true; follow.idle = 0 }
  if (moving) {
    follow.idle = 0
    if (since < 2) return 0
    follow.hand = false
    const d = wrap(go - yaw), a = Math.abs(d)
    // 앞쪽으로 갈수록 빨리 돈다. 옆으로 갈 때는 조금만 돌고(조작이 화면 기준이라 크게 돌면 빙빙 돈다), 카메라 쪽으로 올 때는 돌지 않는다
    const f = a < Math.PI / 2 ? 0.18 + 0.82 * Math.cos(d) : 0.18 * Math.max(0, 1 - (a - Math.PI / 2) / (Math.PI / 4))
    return Math.sign(d) * Math.min(a, (0.4 + a * 1.1) * f * dt)
  }
  follow.idle += dt
  if (follow.hand || since < 2 || follow.idle < 0.6) return 0
  const d = wrap(behind - yaw), a = Math.abs(d), soft = Math.min(1, (follow.idle - 0.6) / 0.5)
  return a < 0.02 ? 0 : Math.sign(d) * Math.min(a, Math.min(2, a * 1.8) * soft * dt)
}

/** 줄기·기둥·사람에 붙어 오를 때: 사마귀의 등 쪽에 선다 (줄기가 사마귀를 가리지 않는다). 이때는 조작이 화면 방향과 상관없어서 계속 돌아도 된다 */
export function climbTurn(dt: number, yaw: number, moving: boolean, since: number, behind: number) {
  if (since < 0.05) follow.hand = true
  follow.idle = 0
  if (since < 2 || (follow.hand && !moving)) return 0
  follow.hand = false
  const d = wrap(behind - yaw), a = Math.abs(d)
  return a < 0.02 ? 0 : Math.sign(d) * Math.min(a, Math.min(1.8, a * 2) * dt)
}
/** 지금 사마귀에 맞춰 카메라를 돌린다. since = 손으로 돌린 뒤 지난 시간(초) */
export function followMantis(dt: number, p: typeof player, since: number) {
  if (p.caughtT > 0 || p.jar) return
  const behind = p.facing + Math.PI
  if (p.mode === 'ground') cam.yaw += followTurn(dt, cam.yaw, p.speed > 1.6, since, Math.atan2(-p.vx, -p.vz), behind)
  else if (p.mode === 'climb') cam.yaw += climbTurn(dt, cam.yaw, p.speed > 0.3, since, behind)
}
