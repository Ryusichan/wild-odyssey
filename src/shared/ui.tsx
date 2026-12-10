// 두 게임이 함께 쓰는 화면 부품: 터치 조이스틱, 알림, 터치 기기 감지
import { useEffect, useRef, useState } from 'react'

/** 터치 화면이거나, 한 번이라도 손가락으로 누르면 true (키보드 달린 태블릿 대응). ?touch 로 강제. */
export function useTouch() {
  const [isTouch, setTouch] = useState(() => matchMedia('(pointer: coarse)').matches || location.search.includes('touch'))
  useEffect(() => {
    const on = (e: PointerEvent) => e.pointerType === 'touch' && setTouch(true)
    const noMenu = (e: Event) => e.preventDefault() // 길게 눌러도 메뉴가 뜨지 않게
    window.addEventListener('pointerdown', on)
    window.addEventListener('contextmenu', noMenu)
    return () => {
      window.removeEventListener('pointerdown', on)
      window.removeEventListener('contextmenu', noMenu)
    }
  }, [])
  return isTouch
}

export function Stick({ onMove }: { onMove: (x: number, z: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    onMove(x, y)
    setKnob({ x, y })
  }
  const end = () => {
    onMove(0, 0)
    setKnob({ x: 0, y: 0 })
  }
  return (
    <div
      ref={ref}
      className="stick"
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={(e) => e.buttons && move(e)}
      onPointerUp={end}
      onPointerCancel={end}
    >
      <div className="knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
    </div>
  )
}

/** 키보드 조작 안내 띠: [키, 설명] 목록 */
export function Keys({ keys }: { keys: [string, string][] }) {
  return (
    <div className="hint">
      {keys.map(([k, t]) => <span key={k + t}><kbd>{k}</kbd>{t}</span>)}
    </div>
  )
}

export interface ToastData { id: number; title: string; sub?: string; big?: boolean }

/** 잠깐 떴다 사라지는 알림. big 은 챕터 제목처럼 크게. */
export function Toast({ toast }: { toast: ToastData | null }) {
  const [shown, setShown] = useState<ToastData | null>(null)
  useEffect(() => {
    if (!toast) return setShown(null)
    setShown(toast)
    const id = setTimeout(() => setShown(null), toast.big ? 4500 : 3200)
    return () => clearTimeout(id)
  }, [toast])
  if (!shown) return null
  return (
    <div key={shown.id} className={shown.big ? 'toast big' : 'toast'}>
      <b>{shown.title}</b>
      {shown.sub && <span>{shown.sub}</span>}
    </div>
  )
}

/** 화면을 끌어 카메라를 돌린다. 캔버스 DOM 에 붙인다. */
export function attachDrag(el: HTMLElement, onDrag: (dx: number, dy: number) => void) {
  let id = -1, lx = 0, ly = 0
  const down = (e: PointerEvent) => { id = e.pointerId; lx = e.clientX; ly = e.clientY }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    onDrag(e.clientX - lx, e.clientY - ly)
    lx = e.clientX; ly = e.clientY
  }
  const up = (e: PointerEvent) => { if (e.pointerId === id) id = -1 }
  el.addEventListener('pointerdown', down)
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
  window.addEventListener('pointercancel', up)
  return () => {
    el.removeEventListener('pointerdown', down)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    window.removeEventListener('pointercancel', up)
  }
}
