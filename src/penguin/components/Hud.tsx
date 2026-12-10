import { useEffect } from 'react'
import { useGame } from '../game/store'
import { STAGES } from '../game/stages'
import { announce, loadWorld, player, world } from '../game/world'
import { height } from '../game/terrain'
import { queueCall, queueJump, touch } from '../game/input'
import { loadStars } from '../game/save'
import { sfx } from '../game/audio'
import { Keys, Stars, Stick, Toast, useTouch, usePeek } from '../../shared/ui'

function start(stage: number) {
  sfx.unlock()
  loadWorld(stage)
  useGame.setState({ status: 'playing' })
  announce()
  debugStart()
}

/**
 * 개발·점검용 주소: #penguin-play 로 타이틀을 건너뛰고,
 * ?stage=3 (1~5) 스테이지 고르기 · ?at=x,z 그 자리에서 · ?dive 물속에서 · ?flock 동료를 모두 데리고 · ?end=N 동료 N마리와 골인한 장면
 */
function debugStart() {
  const q = new URLSearchParams(location.search)
  const at = q.get('at')?.split(',').map(Number)
  if (q.has('flock')) world.buddies.forEach((b) => { if (!b.off) { b.state = 'follow'; b.t = 0 } })
  // ?roll: 계속 구른다 (물보라 확인용. ?dive&at=x,z 와 함께)
  if (q.has('roll')) setInterval(() => { if (player.flip <= 0) player.flip = 1 }, 60)
  if (q.has('end')) {
    let n = Number(q.get('end'))
    world.buddies.forEach((b, i) => { if (!b.off) { b.state = n-- > 0 ? 'follow' : 'stray'; b.t = 0; b.x = player.x + 1.5 + (i % 4) * 1.2; b.z = player.z + 1 + Math.floor(i / 4) * 1.2; b.y = height(b.x, b.z) } })
    world.party = 0.001
  }
  if (at?.length === 2 && at.every(Number.isFinite)) {
    Object.assign(player, { x: at[0], z: at[1], y: Math.max(height(at[0], at[1]), -0.35) })
    if (q.has('dive')) Object.assign(player, { y: -4, swimming: true, vx: 0, vz: 9 })
    world.buddies.forEach((b, i) => { if (b.state === 'follow') { b.x = at[0] - 2 + (i % 4) * 1.3; b.z = at[1] - 2 - Math.floor(i / 4) * 1.3 } })
  }
}

function TouchControls() {
  const hold = (on: (v: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); on(true) },
    onPointerUp: () => on(false),
    onPointerCancel: () => on(false),
  })
  return (
    <>
      <Stick onMove={(x, z) => { touch.x = x; touch.z = z }} />
      <div className="pad">
        <button className="act c1" onPointerDown={queueCall}>울음</button>
        <button className="act c3" {...hold((v) => (touch.slide = v))}>미끄럼</button>
        <button className="act main" {...hold((v) => { touch.jump = v; if (v) queueJump() })}>점프</button>
      </div>
    </>
  )
}

const STAR_LINE = ['', '도착했다', '아무도 잃지 않았다', '이탈 없이 모두 함께!']

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, stage, mission, total, stars, flock, stray, missing, dead, found, fish, under, air, toast } = useGame()
  const isTouch = useTouch()
  const st = STAGES[stage]
  const m = st.missions[mission]
  const goal = m?.goal
  const [peek, togglePeek] = usePeek(`${status}:${stage}:${mission}`)
  const best = loadStars()
  /** 앞 스테이지에서 별을 하나라도 얻어야 열린다 */
  const open = (i: number) => i === 0 || (best[i - 1] ?? 0) > 0
  const next = STAGES.findIndex((_, i) => open(i) && !(best[i] > 0))
  const toTitle = () => useGame.setState({ status: 'title' })

  // 주소 끝에 #penguin-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => {
    if (location.hash.includes('play')) start((Number(new URLSearchParams(location.search).get('stage')) || 1) - 1)
  }, [])

  useEffect(() => {
    if (status === 'playing') return
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Enter') return
      if (status === 'ending') start(Math.min(stage + 1, STAGES.length - 1))
      else start(next < 0 ? 0 : next)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [status, stage, next])

  return (
    <div className={under ? 'hud ice under' : 'hud ice'}>
      {status === 'playing' && (
        <>
          <div className={peek ? 'quest' : 'quest mini'} onPointerDown={togglePeek}>
            <div className="ribbon">{stage + 1} · {st.name}</div>
            <div className="panel">
              <b>{m.title}</b>
              <span>{m.text}</span>
            </div>
            <div className="chips">
              <span className="chip"><i>🐧</i>{flock}<small>/{total}</small></span>
              {(goal.type === 'FISH' || fish > 0) && <span className="chip"><i>🐟</i>{fish}{goal.type === 'FISH' && <small>/{goal.count}</small>}</span>}
              {found < total && <span className="chip"><i>📣</i>{total - found}<small>찾기</small></span>}
              {stray > 0 && <span className="chip warn"><i>⚠</i>{stray}<small>이탈</small></span>}
              {missing > 0 && <span className="chip warn"><i>❓</i>{missing}<small>실종</small></span>}
              {dead > 0 && <span className="chip gone"><i>✖</i>{dead}<small>잃음</small></span>}
            </div>
            {air < 100 && (
              <div className={air < 30 ? 'meter air low' : 'meter air'}>
                <i style={{ width: `${air}%` }} />
                <em>🫧 숨 {air}%</em>
              </div>
            )}
          </div>
          <button className="exit" onClick={toTitle} aria-label="스테이지 선택">☰</button>
          <Toast toast={toast} />
          {isTouch ? (
            <TouchControls />
          ) : (
            <Keys keys={[['WASD', '이동'], ['Shift', '빠르게 · 잠수'], ['Space', '점프'], ['C', '배 미끄럼'], ['E', '울음소리']]} />
          )}
        </>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card wide">
            <small className="eyebrow">WILD ODYSSEY · 02</small>
            <h1 className="small">PENGUIN ODYSSEY</h1>
            <p className="sub">흩어진 무리를 모아 안식처까지. 이탈 없이 모두 함께 도착하면 별 3개</p>
            <div className="stages">
              {STAGES.map((s, i) => (
                <button
                  key={i}
                  className={`stage${s.theme.night ? ' night' : ''}${i === next ? ' next' : ''}`}
                  style={{ background: `linear-gradient(160deg, ${s.theme.card[0]} 30%, ${s.theme.card[1]})` }}
                  disabled={!open(i)}
                  onClick={() => start(i)}
                >
                  <em>{open(i) ? i + 1 : '🔒'}</em>
                  <b>{s.name}</b>
                  <span>{s.line}</span>
                  <i>{[0, 1, 2].map((k) => <u key={k} className={k < (best[i] ?? 0) ? 'on' : ''}>★</u>)}</i>
                </button>
              ))}
            </div>
            <div className="row">
              <button className="cta ghost" onClick={onExit}>게임 선택</button>
            </div>
            <p className="credit">모델: 펭귄 hirairmak · 물고기 kharalos · 오징어 Omabuarts Studio · 물범 Google Data Arts Team · 상어 Poly by Google · 게 jeremy (CC BY) · 쥐가오리 Quaternius (CC0) · 표범물범·범고래 WildPoly3D (CC BY-NC) — 손질해서 사용</p>
          </div>
        </div>
      )}

      {status === 'ending' && (
        <div className="overlay clear">
          <div className="card">
            <small className="eyebrow">스테이지 {stage + 1} 완료</small>
            <h1 className="small">{st.name}</h1>
            <Stars count={stars} chime={sfx.star} />
            <p className="starline">{STAR_LINE[stars]}</p>
            <div className="stats">
              <div>{flock}<small>/{total} 함께 도착</small></div>
              {total - flock - dead > 0 && <div>{total - flock - dead}<small>이탈</small></div>}
              {dead > 0 && <div>{dead}<small>잃은 동료</small></div>}
            </div>
            <div className="row">
              {stage < STAGES.length - 1 && <button className="cta" onClick={() => start(stage + 1)}>다음 스테이지</button>}
              <button className={stage < STAGES.length - 1 ? 'cta ghost' : 'cta'} onClick={() => start(stage)}>다시 하기</button>
              <button className="cta ghost" onClick={toTitle}>스테이지 선택</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
