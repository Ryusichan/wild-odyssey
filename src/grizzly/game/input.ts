const keys = new Set<string>()
const queued = { jump: false, swipe: false, roar: false, interact: false }

/** 터치 조이스틱/버튼이 직접 써넣는 값 */
export const touch = { x: 0, z: 0, jump: false, scent: false }

/** 카메라 방향 — 이동은 항상 카메라 기준이다 */
/** moveYaw = 이동 방향을 계산할 때 기준으로 삼는 카메라 방향 (world.ts 의 step 참고) */
export const cam = { yaw: -Math.PI / 2, moveYaw: -Math.PI / 2, pitch: 0.4, lastInput: -10 }

export const queueJump = () => void (queued.jump = true)
export const queueSwipe = () => void (queued.swipe = true)
export const queueRoar = () => void (queued.roar = true)
export const queueInteract = () => void (queued.interact = true)

const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function initInput() {
  const down = (e: KeyboardEvent) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault()
    if (!e.repeat) {
      if (e.code === 'Space') queued.jump = true
      // 1 공격, 2 냄새 맡기, 3 가운데 뜨는 행동, 4 포효 (F·Q·E·R 도 그대로 된다)
      if (e.code === 'KeyF' || e.code === 'Digit1' || e.code === 'Numpad1') queued.swipe = true
      if (e.code === 'KeyR' || e.code === 'Digit4' || e.code === 'Numpad4') queued.roar = true
      if (e.code === 'KeyE' || e.code === 'Digit3' || e.code === 'Numpad3') queued.interact = true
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
    // 터치에서는 조이스틱을 끝까지 밀면 달린다
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || tl > 0.92,
    scent: keys.has('KeyQ') || keys.has('Digit2') || keys.has('Numpad2') || touch.scent,
    jumpPressed: queued.jump,
    swipe: queued.swipe,
    roar: queued.roar,
    interact: queued.interact,
  }
  queued.jump = queued.swipe = queued.roar = queued.interact = false
  return out
}
