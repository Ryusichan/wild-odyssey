const keys = new Set<string>()
const queued = { jump: false, pick: false, place: false }

/** 터치 조이스틱/버튼이 직접 써넣는 값 */
export const touch = { x: 0, z: 0, jump: false }

export const queueJump = () => void (queued.jump = true)
export const queuePick = () => void (queued.pick = true)
export const queuePlace = () => void (queued.place = true)

const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function initInput() {
  const down = (e: KeyboardEvent) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault()
    if (!e.repeat) {
      if (e.code === 'Space') queued.jump = true
      if (e.code === 'KeyE' || e.code === 'KeyJ') queued.pick = true
      if (e.code === 'KeyF' || e.code === 'KeyK') queued.place = true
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

const k = (...codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0)

export function readInput() {
  const out = {
    x: k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + touch.x,
    z: k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + touch.z,
    jump: keys.has('Space') || touch.jump,
    run: keys.has('ShiftLeft') || keys.has('ShiftRight'),
    jumpPressed: queued.jump,
    pick: queued.pick,
    place: queued.place,
  }
  queued.jump = queued.pick = queued.place = false
  return out
}
