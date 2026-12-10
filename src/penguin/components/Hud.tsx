import { useEffect } from 'react'
import { useGame } from '../game/store'
import { BUDDIES, CHAPTERS, STORY } from '../game/story'
import { announce, continueStory, loadWorld, player, world } from '../game/world'
import { height } from '../game/terrain'
import { queueCall, queueJump, touch } from '../game/input'
import { clearSave, loadSave } from '../game/save'
import { sfx } from '../game/audio'
import { Keys, Stars, Stick, Toast, useTouch, usePeek } from '../../shared/ui'

function start(fresh: boolean) {
  sfx.unlock()
  if (fresh) clearSave()
  loadWorld(fresh)
  useGame.setState({ status: 'playing' })
  announce()
  debugStart()
}

/** 개발·점검용: 주소에 ?at=x,z 를 붙이면 그 자리에서, ?flock 을 붙이면 동료를 모두 데리고 시작한다 */
function debugStart() {
  const q = new URLSearchParams(location.search)
  const at = q.get('at')?.split(',').map(Number)
  // ?end=N 을 붙이면 동료 N마리와 도착한 결과 화면을 바로 본다
  if (q.has('end')) setTimeout(() => useGame.setState({ status: 'ending', flock: Number(q.get('end')), found: BUDDIES.length, dead: 0 }), 300)
  if (q.has('flock')) world.buddies.forEach((b) => { b.state = 'follow'; b.t = 0 })
  if (at?.length === 2 && at.every(Number.isFinite)) {
    Object.assign(player, { x: at[0], z: at[1], y: Math.max(height(at[0], at[1]), -0.35) })
    // ?dive 를 붙이면 물속에서 시작한다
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

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, mission, flock, stray, missing, dead, found, fish, under, air, toast } = useGame()
  // 별: 도착 1개, 잃은 동료 없이 2/3 이상과 함께 2개, 이탈 없이 모두 함께 3개
  const stars = flock === BUDDIES.length ? 3 : dead === 0 && flock >= BUDDIES.length * 2 / 3 ? 2 : 1
  const isTouch = useTouch()
  const m = STORY[mission]
  const [peek, togglePeek] = usePeek(`${status}:${mission}`)
  const saved = loadSave()
  const goal = m?.goal

  // 주소 끝에 #penguin-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => {
    if (location.hash.includes('play')) start(false)
  }, [])

  useEffect(() => {
    if (status === 'playing') return
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Enter') return
      if (status === 'ending') continueStory()
      else start(false)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [status])

  return (
    <div className={under ? 'hud ice under' : 'hud ice'}>
      {status === 'playing' && (
        <>
          <div className={peek ? 'quest' : 'quest mini'} onPointerDown={togglePeek}>
            <div className="ribbon">{m ? CHAPTERS[m.chapter] : '자유 탐험'}</div>
            <div className="panel">
              {m ? (
                <>
                  <b>{m.title}</b>
                  <span>{m.text}</span>
                </>
              ) : (
                <>
                  <b>안식처에 도착했다</b>
                  <span>못 찾은 동료가 있다면 다시 바다로 나가 보자</span>
                </>
              )}
            </div>
            <div className="chips">
              <span className="chip"><i>🐧</i>{flock + 1}<small>무리</small></span>
              <span className="chip"><i>📣</i>{found}<small>/{BUDDIES.length} 찾음</small></span>
              <span className="chip"><i>🐟</i>{fish}{goal?.type === 'FISH' && <small>/{goal.count}</small>}</span>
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
          <button className="exit" onClick={onExit} aria-label="게임 선택">☰</button>
          <Toast toast={toast} />
          {isTouch ? (
            <TouchControls />
          ) : (
            <Keys keys={[['WASD', '이동'], ['Shift', '빠르게 · 물에선 잠수'], ['Space', '점프'], ['C', '배 미끄럼'], ['E', '울음소리'], ['드래그', '카메라']]} />
          )}
        </>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card">
            <small className="eyebrow">WILD ODYSSEY · 02</small>
            <h1>PENGUIN<br />ODYSSEY</h1>
            <p className="sub">혼자 남은 어린 펭귄, 무리를 이끌고 바다를 건너다</p>
            <ul>
              <li><b>울음소리</b>로 흩어진 동료 15마리를 찾는다</li>
              <li>얼음 위에서는 느리다. <b>배로 밀면</b> 빨라진다</li>
              <li>바다에서는 <b>힘껏 헤엄치면 저절로 잠수</b>해서 가장 빠르다</li>
              <li>표범물범이 도는 바다 — <b>뒤처진 동료</b>를 지켜라</li>
            </ul>
            <div className="row">
              {saved && saved.mission > 0 && <button className="cta" onClick={() => start(false)}>이어하기</button>}
              <button className={saved && saved.mission > 0 ? 'cta ghost' : 'cta'} onClick={() => start(true)}>처음부터</button>
              <button className="cta ghost" onClick={onExit}>게임 선택</button>
            </div>
            <p className="credit">모델: 펭귄 hirairmak · 물고기 kharalos · 오징어 Omabuarts Studio · 물범 Google Data Arts Team · 상어 Poly by Google · 게 jeremy (CC BY) · 쥐가오리 Quaternius (CC0) · 표범물범·범고래 WildPoly3D (CC BY-NC) — 손질해서 사용</p>
          </div>
        </div>
      )}

      {status === 'ending' && (
        <div className="overlay">
          <div className="card">
            <small className="eyebrow">여정의 끝</small>
            <h1>안식처</h1>
            <p className="sub">
              {dead === 0 && found === BUDDIES.length
                ? '한 마리도 잃지 않았다. 혼자였던 펭귄은 이제 무리의 길잡이다.'
                : '모두를 데려오지는 못했다. 그래도 혼자였던 펭귄은 이제 혼자가 아니다.'}
            </p>
            <Stars count={stars} chime={sfx.star} />
            <p className="starline">{['', '안식처에 도착했다', '아무도 잃지 않았다', '이탈 없이 모두 함께!'][stars]}</p>
            <div className="stats">
              <div>{flock + 1}<small>함께 도착</small></div>
              <div>{stray + missing + (BUDDIES.length - found)}<small>아직 바다에</small></div>
              <div>{dead}<small>잃은 동료</small></div>
              <div>{fish}<small>잡은 물고기</small></div>
            </div>
            <div className="row">
              <button className="cta" onClick={continueStory}>계속 둘러보기</button>
              <button className="cta ghost" onClick={() => start(true)}>처음부터</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
