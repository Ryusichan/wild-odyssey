import { useEffect, useRef, useState } from 'react'
import { useGame } from '../game/store'
import { PALETTE, STAGES } from '../game/level'
import { MAX_CARRY, cellState, loadStage, world } from '../game/world'
import { queueJump, queuePick, queuePlace, touch } from '../game/input'
import { sfx } from '../game/audio'

const fmt = (t: number) => {
  const m = Math.floor(t / 60)
  const s = t - m * 60
  return `${m}:${s.toFixed(1).padStart(4, '0')}`
}

function play(stage: number) {
  sfx.unlock()
  loadStage(stage)
  useGame.setState({ status: 'playing' })
}

const toSelect = () => useGame.setState({ status: 'title' })

function Clock() {
  const [t, setT] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setT(world.time), 100)
    return () => clearInterval(id)
  }, [])
  return <span>{fmt(t)}</span>
}

/** 따라 만들 도안. 맞게 쌓은 칸은 ✓, 잘못 쌓은 칸은 ✕ */
function Blueprint({ stage, live }: { stage: number; live: boolean }) {
  useGame((s) => s.rev)
  const rows = STAGES[stage].rows
  const H = rows.length
  return (
    <div className="grid" style={{ gridTemplateColumns: `repeat(${rows[0].length}, 1fr)` }}>
      {rows.flatMap((row, r) =>
        [...row].map((ch, c) => {
          const st = live ? cellState(c, H - 1 - r) : 'empty'
          const placed = world.cols[c]?.[H - 1 - r]
          const hex = st === 'wrong' && placed ? PALETTE[placed].hex : ch === '.' ? 'transparent' : PALETTE[ch].hex
          return (
            <div key={`${r}-${c}`} className={`cell ${ch === '.' && st === 'empty' ? 'blank' : ''} ${st}`} style={{ background: hex }}>
              {st === 'ok' ? '✓' : st === 'wrong' ? '✕' : ''}
            </div>
          )
        }),
      )}
    </div>
  )
}

const PROMPTS: Record<string, string[]> = {
  pick: ['E', '블럭 들기'],
  full: ['', '더 들 수 없어요 (최대 3개)'],
  place: ['F', '쌓기'],
  'place+take': ['F', '쌓기', 'E', '도로 빼기'],
  take: ['E', '도로 빼기'],
  toss: ['F', '맨 위 블럭 버리기'],
}

function Prompt({ isTouch }: { isTouch: boolean }) {
  const prompt = useGame((s) => s.prompt)
  const p = PROMPTS[prompt]
  if (!p) return null
  const parts = []
  for (let i = 0; i < p.length; i += 2)
    parts.push(
      <span key={i}>
        {!isTouch && p[i] && <kbd>{p[i]}</kbd>}
        {p[i + 1]}
      </span>,
    )
  return <div className="prompt">{parts}</div>
}

function TouchControls() {
  const stick = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const move = (e: React.PointerEvent) => {
    const r = stick.current!.getBoundingClientRect()
    let x = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
    let y = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
    const l = Math.hypot(x, y)
    if (l > 1) { x /= l; y /= l }
    touch.x = x; touch.z = y
    setKnob({ x, y })
  }
  const end = () => {
    touch.x = touch.z = 0
    setKnob({ x: 0, y: 0 })
  }
  return (
    <>
      <div
        ref={stick}
        className="stick"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
        onPointerMove={(e) => e.buttons && move(e)}
        onPointerUp={end}
        onPointerCancel={end}
      >
        <div className="knob" style={{ transform: `translate(${knob.x * 34}px, ${knob.y * 34}px)` }} />
      </div>
      <div className="pad">
        <button className="act pick" onPointerDown={queuePick}>들기</button>
        <button className="act place" onPointerDown={queuePlace}>놓기</button>
        <button
          className="act jump"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.jump = true; queueJump() }}
          onPointerUp={() => (touch.jump = false)}
          onPointerCancel={() => (touch.jump = false)}
        >
          점프
        </button>
      </div>
    </>
  )
}

export function Hud() {
  const { status, stage, carried, stageTime, best } = useGame()
  // 터치 화면이거나, 한 번이라도 손가락으로 누르면 터치 버튼을 띄운다 (키보드 달린 태블릿 대응).
  // 주소에 ?touch 를 붙이면 강제로 켠다.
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
  /** 앞 스테이지를 깨야 다음이 열린다 */
  const open = (i: number) => i === 0 || best[i - 1] != null
  const hasNext = stage + 1 < STAGES.length

  // 주소 끝에 #play 또는 #play2 처럼 붙이면 그 스테이지로 바로 들어간다
  useEffect(() => {
    const m = location.hash.match(/^#play(\d)?$/)
    if (m) play(Math.min(STAGES.length, Math.max(1, Number(m[1] ?? 1))) - 1)
  }, [])

  // 도안을 완성한 뒤 Enter 로 다음 스테이지
  useEffect(() => {
    if (status !== 'clear') return
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Enter') return
      if (hasNext) play(stage + 1)
      else toSelect()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [status, stage, hasNext])

  return (
    <div className="hud">
      {status === 'playing' && (
        <>
          <div className="bar">
            <button className="pill btn" onClick={toSelect}>← 스테이지</button>
            <div className="pill">{stage + 1}. {STAGES[stage].place}</div>
            <div className="pill"><Clock /></div>
          </div>

          <div className="panel blueprint">
            <div className="label">이대로 쌓아요 · {STAGES[stage].name}</div>
            <Blueprint stage={stage} live />
          </div>

          <div className="panel hands">
            <div className="label">들고 있는 블럭 {carried.length} / {MAX_CARRY}</div>
            <div className="stack">
              {Array.from({ length: MAX_CARRY }, (_, i) => {
                const ch = carried[MAX_CARRY - 1 - i]
                return <div key={i} className={ch ? 'slot' : 'slot none'} style={ch ? { background: PALETTE[ch].hex } : undefined} />
              })}
            </div>
          </div>

          <Prompt isTouch={isTouch} />
          {isTouch ? (
            <TouchControls />
          ) : (
            <div className="hint">이동 WASD · 방향키 &nbsp;|&nbsp; 점프 Space &nbsp;|&nbsp; 들기 E &nbsp;|&nbsp; 놓기 F &nbsp;|&nbsp; 달리기 Shift</div>
          )}
        </>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card wide">
            <h1><span>말랑</span> 블럭</h1>
            <p className="sub">블럭을 날라 그림대로 차곡차곡!</p>
            <div className="stages">
              {STAGES.map((st, i) => (
                <button key={i} className="stage" disabled={!open(i)} onClick={() => play(i)}>
                  <div className="stage-no">스테이지 {i + 1}</div>
                  <div className="stage-place">{st.place}</div>
                  <div className={open(i) ? '' : 'locked'}>
                    <Blueprint stage={i} live={false} />
                  </div>
                  <div className="stage-foot">
                    {!open(i) ? '🔒 앞 스테이지를 완성하면 열려요' : best[i] != null ? `★ 최고 ${fmt(best[i]!)}` : st.name}
                  </div>
                </button>
              ))}
            </div>
            <p className="how">블럭 더미에서 <b>들고</b>(최대 3개) → 건축대에서 도안대로 <b>아래부터 쌓기</b>. 적에게 부딪히면 블럭을 놓쳐요!</p>
          </div>
        </div>
      )}

      {status === 'clear' && (
        <div className="overlay">
          <div className="card">
            <h1><span>{hasNext ? '완성!' : '모두 완성!'}</span></h1>
            <p className="sub">"{STAGES[stage].name}" · {fmt(stageTime)}{best[stage] != null && stageTime <= best[stage]! && ' · 최고 기록'}</p>
            {hasNext && (
              <div className="next">
                <small>다음 · 스테이지 {stage + 2} {STAGES[stage + 1].place}</small>
                <Blueprint stage={stage + 1} live={false} />
              </div>
            )}
            <div className="row">
              <button className="cta ghost" onClick={toSelect}>스테이지 선택</button>
              {hasNext && <button className="cta" onClick={() => play(stage + 1)}>다음 스테이지</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
