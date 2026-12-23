const keys = new Set<string>()
const queued = { jump: false, strike: false, interact: false, drop: false }

/** 터치 조이스틱/버튼이 직접 써넣는 값 */
export const touch = { x: 0, z: 0, camo: false, fly: false }

/** 카메라 방향 — 이동은 항상 카메라 기준이다 */
export const cam = { yaw: Math.PI / 2, moveYaw: Math.PI / 2, pitch: 0.32, lastInput: -10 }

export const queueJump = () => void (queued.jump = true)
/** 날개를 접고 떨어진다 (은밀은 꺼 둔다: 내려앉자마자 몸을 낮추지 않게) */
export const queueDrop = () => { queued.drop = true; touch.camo = false }
export const queueStrike = () => void (queued.strike = true)
export const queueInteract = () => void (queued.interact = true)

const GAME_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

export function initInput() {
  const down = (e: KeyboardEvent) => {
    if (GAME_KEYS.includes(e.code)) e.preventDefault()
    if (!e.repeat) {
      if (e.code === 'Space') queued.jump = true
      // 1 공격, 2 은밀·다운, 3 가운데 뜨는 행동 (F·Q·E 도 그대로 된다)
      if (e.code === 'KeyF' || e.code === 'Digit1' || e.code === 'Numpad1') queued.strike = true
      if (e.code === 'KeyE' || e.code === 'Digit3' || e.code === 'Numpad3') queued.interact = true
      if (e.code === 'KeyQ' || e.code === 'Digit2' || e.code === 'Numpad2') queued.drop = true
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
    // 터치에서는 조이스틱을 끝까지 밀면 달린다
    sprint: keys.has('ShiftLeft') || keys.has('ShiftRight') || tl > 0.92,
    /** 위장: 누르고 있는 동안 (터치는 켜고 끄기) */
    camo: keys.has('KeyQ') || keys.has('Digit2') || keys.has('Numpad2') || touch.camo,
    jumpPressed: queued.jump,
    /** 누르고 있는 동안 날갯짓한다 (성충) */
    jumpHeld: keys.has('Space') || touch.fly,
    strike: queued.strike,
    interact: queued.interact,
    /** 날거나 활공하다가 날개를 접는다 (터치: 다운, 키: Q) */
    drop: queued.drop,
  }
  queued.jump = queued.strike = queued.interact = queued.drop = false
  return out
}
