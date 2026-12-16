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

/** 세로로 든 폰에서는 화면을 90도 돌려 그린다 (App.tsx 의 turned). 손가락이 움직인 방향도 같이 돌려 준다 */
const local = (dx: number, dy: number): [number, number] =>
  document.documentElement.classList.contains('turned') ? [dy, -dx] : [dx, dy]

export function Stick({ onMove }: { onMove: (x: number, z: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const move = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect()
    let [x, y] = local((e.clientX - (r.left + r.width / 2)) / (r.width / 2), (e.clientY - (r.top + r.height / 2)) / (r.height / 2))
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
const HOLD = typeof location !== 'undefined' && new URLSearchParams(location.search).has('hold')

export function Toast({ toast }: { toast: ToastData | null }) {
  const [shown, setShown] = useState<ToastData | null>(null)
  useEffect(() => {
    if (!toast) return setShown(null)
    setShown(toast)
    // 점검용: 주소에 ?hold 를 붙이면 알림이 사라지지 않는다
    if (HOLD) return
    const id = setTimeout(() => setShown(null), toast.big ? 4500 : 3200)
    return () => clearTimeout(id)
  }, [toast])
  if (!shown) return null
  return (
    <div key={shown.id} className={`${shown.big ? 'toast big' : 'toast'}${HOLD ? ' hold' : ''}`}>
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
    onDrag(...local(e.clientX - lx, e.clientY - ly))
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

/** 결과 화면의 별 3개: 하나씩 "칭" 소리와 함께 차오른다. count = 얻은 별 수, chime(i) = i번째 별이 찰 때 낼 소리 */
export function Stars({ count, chime }: { count: number; chime?: (i: number) => void }) {
  const [lit, setLit] = useState(0)
  useEffect(() => {
    setLit(0)
    const ids = Array.from({ length: count }, (_, i) => setTimeout(() => { setLit(i + 1); chime?.(i) }, 700 + i * 550))
    return () => ids.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])
  return (
    <div className={`stars${lit === 3 ? ' full' : ''}`} aria-label={`별 ${count}개`}>
      {[0, 1, 2].map((i) => (
        <span key={i} className={i < lit ? 'on' : ''}>
          <svg viewBox="0 0 48 48"><path d="M24 3.5l6.2 12.9 14.1 1.9-10.3 9.8 2.6 14-12.6-6.9-12.6 6.9 2.6-14L3.7 18.3l14.1-1.9z" /></svg>
          <i />
        </span>
      ))}
    </div>
  )
}

/** 임무 안내를 잠깐만 펼친다: key 가 바뀌면 ms 동안 열렸다가 접힌다. 누르면 다시 열리거나 닫힌다 */
export function usePeek(key: unknown, ms = 6000): [boolean, () => void] {
  const [open, setOpen] = useState(true)
  const [n, setN] = useState(0)
  useEffect(() => {
    setOpen(true)
    const id = setTimeout(() => setOpen(false), ms)
    return () => clearTimeout(id)
  }, [key, n, ms])
  return [open, () => (open ? setOpen(false) : setN((v) => v + 1))]
}

/**
 * 게임의 첫 화면 (그리즐리·사마귀 공통). 실제 게임 풍경 위에 제목과 큰 시작 버튼만 얹는다.
 * no = 'WILD ODYSSEY' 뒤의 번호, title = 제목(줄마다), feats = [그림, 한마디] 의 짧은 소개, cont = 이어할 자리의 이름(없으면 처음 시작)
 */
export function TitleScreen({ no, title, lead, feats, cont, onContinue, onNew, onExit, credit, goLabel, alt }: {
  no: string; title: string[]; lead: string; feats: [string, string][]; cont?: string
  onContinue: () => void; onNew: () => void; onExit: () => void; credit?: string
  /** goLabel = 큰 버튼의 글(없으면 이어하기/시작하기), alt = 그 밑의 둘째 큰 버튼(다른 놀이 방식) */
  goLabel?: string; alt?: { icon: string; label: string; note?: string; onClick: () => void }
}) {
  const [sure, setSure] = useState(false), [info, setInfo] = useState(false)
  // 저장이 있을 때 "처음부터"는 한 번 더 물어본다 (실수로 지우지 않게)
  const fresh = () => { if (cont && !sure) { setSure(true); setTimeout(() => setSure(false), 3500) } else onNew() }
  return (
    <div className="overlay title">
      <button className="tback" onClick={onExit} aria-label="게임 선택"><svg viewBox="0 0 24 24"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg></button>
      <div className="tlogo">
        <small>WILD ODYSSEY · {no}</small>
        <h1>{title.map((t) => <span key={t}>{t}</span>)}</h1>
        <p className="tlead"><i>✦</i>{lead}<i>✦</i></p>
      </div>
      <div className="tfeats">{feats.map(([icon, text]) => <span key={text}><i>{icon}</i>{text}</span>)}</div>
      <div className="tmenu">
        <button className="pick-go" onClick={cont ? onContinue : onNew}>
          <i>▶</i><b>{goLabel ?? (cont ? '이어하기' : '시작하기')}</b>{cont && <span>{cont}</span>}
        </button>
        {alt && <button className="pick-go alt" onClick={alt.onClick}><i>{alt.icon}</i><b>{alt.label}</b>{alt.note && <span>{alt.note}</span>}</button>}
        <div className="tsub">
          {cont && <button className={sure ? 'warn' : ''} onClick={fresh}>{sure ? '한 번 더 누르면 처음부터' : '처음부터'}</button>}
          <button onClick={onExit}>게임 선택</button>
          {credit && <button onClick={() => setInfo((v) => !v)}>만든 재료</button>}
        </div>
      </div>
      {info && credit && <div className="tcredit" onClick={() => setInfo(false)}><p>{credit}</p></div>}
    </div>
  )
}
