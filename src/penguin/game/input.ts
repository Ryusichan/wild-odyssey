const keys = new Set<string>()
const queued = { jump: false, call: false }

/** 터치 조이스틱/버튼이 직접 써넣는 값. slide = 땅에서는 배 미끄럼, 물에서는 잠수 */
export const touch = { x: 0, z: 0, jump: false, slide: false }

/** 카메라 방향 — 이동은 항상 카메라 기준이다 */
/** moveYaw = 이동 방향을 계산할 때 기준으로 삼는 카메라 방향 (world.ts 의 step 참고) */
export const cam = { yaw: Math.PI, moveYaw: Math.PI, pitch: 0.42, lastInput: -10 }

export const queueJump = () => void (queued.jump = true)
export const queueCall = () => void (queued.call = true)

const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft']

export function initInput() {
  const down = (e: KeyboardEvent) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault()
    if (!e.repeat) {
      if (e.code === 'Space') queued.jump = true
      if (e.code === 'KeyE' || e.code === 'KeyR') queued.call = true
    }
    keys.add(e.code)
  }
  const up = (e: KeyboardEvent) => keys.delete(e.code)
  const blur = () => keys.clear()
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  window.addEventListener('blur', blur)
  return () => {
    window.removeEventListener('keydown', down)
    window.removeEventListener('keyup', up)
    window.removeEventListener('blur', blur)
    keys.clear()
  }
}

const k = (code: string) => (keys.has(code) ? 1 : 0)

/** 방향키로 돌리는 카메라 (좌우, 상하) */
export const camKeys = () => [k('ArrowRight') - k('ArrowLeft'), k('ArrowUp') - k('ArrowDown')]

export function readInput() {
  const tl = Math.hypot(touch.x, touch.z)
  const out = {
    x: k('KeyD') - k('KeyA') + touch.x,
    z: k('KeyS') - k('KeyW') + touch.z,
    jump: keys.has('Space') || touch.jump,
    // 터치에서는 조이스틱을 끝까지 밀면 빨라진다
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || tl > 0.92,
    slide: keys.has('KeyC') || keys.has('ControlLeft') || touch.slide,
    jumpPressed: queued.jump,
    call: queued.call,
  }
  queued.jump = queued.call = false
  return out
}
