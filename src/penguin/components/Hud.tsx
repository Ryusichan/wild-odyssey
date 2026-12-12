import { useEffect, useState } from 'react'
import { useGame } from '../game/store'
import { CHAPTERS, STAGES } from '../game/stages'
import { announce, loadWorld, player, world } from '../game/world'
import { height } from '../game/terrain'
import { queueCall, queueJump, touch } from '../game/input'
import { LOOKS, LOOK_ON, loadGold, loadSet, loadStars, saveSet } from '../game/save'
import { sfx } from '../game/audio'
import { Keys, Stars, Stick, Toast, useTouch, usePeek } from '../../shared/ui'
import { LookPreview } from './Creatures'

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
  // 물에서는 같은 버튼이 더 깊이 잠수하는 버튼이 된다
  const swim = useGame((s) => s.swim)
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
        <button className="act c3" {...hold((v) => (touch.slide = v))}>{swim ? '깊게' : '미끄럼'}</button>
        <button className="act main" {...hold((v) => { touch.jump = v; if (v) queueJump() })}>점프</button>
      </div>
    </>
  )
}

/** 스테이지 카드의 그림 (이름만 읽지 않아도 어떤 곳인지 보이게) */
const ICONS = ['❄️', '🛷', '💎', '🏝️', '🐟', '🫧', '🌊', '🪸', '🌨️', '🧊', '🏔️', '🌊', '🦭', '🗻', '🐋', '🌅', '⭐', '🌌', '🤍', '🏠']

const STAR_LINE = ['', '도착했다', '대부분 함께 왔다', '흩어진 동료 없이 모두 함께!']

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, stage, mission, total, stars, flock, stray, missing, dead, found, fish, lives, why, warm, aval, fin, look, under, swim, air, toast } = useGame()
  /** 타이틀에서 여는 창: 친구 도감, 추억의 풍경, 꾸미기 */
  const [panel, setPanel] = useState<null | 'friends' | 'cards' | 'look'>(null)
  const isTouch = useTouch()
  const st = STAGES[stage]
  const m = st.missions[mission]
  const goal = m?.goal
  const [peek, togglePeek] = usePeek(`${status}:${stage}:${mission}`)
  const best = loadStars()
  const gold = loadGold()
  const starSum = best.reduce((a, b) => a + (b || 0), 0)
  const friends = loadSet('penguin-friends'), cards = loadSet('penguin-cards')
  /** 아직 못 연 물건을 눌러 입어만 보는 중 (저장하지 않는다) */
  const [tryOn, setTryOn] = useState<number | null>(null)
  const wear = (list: number[], i: number) => [...list.filter((k) => LOOKS[k]?.slot !== LOOKS[i].slot), i]
  const shown = tryOn === null ? look : wear(look, tryOn)
  const toggleLook = (i: number) => {
    if (starSum < LOOKS[i].need) return setTryOn(tryOn === i ? null : i)
    setTryOn(null)
    // 같은 자리(머리/얼굴/목)의 다른 물건은 벗는다
    const next = look.includes(i) ? look.filter((k) => k !== i) : [...look.filter((k) => LOOKS[k]?.slot !== LOOKS[i].slot), i]
    saveSet('penguin-look', next)
    useGame.setState({ look: next })
  }
  /** 앞 스테이지에서 별을 하나라도 얻어야 열린다 */
  const open = (i: number) => i === 0 || (best[i - 1] ?? 0) > 0
  const next = STAGES.findIndex((_, i) => open(i) && !(best[i] > 0))
  const toTitle = () => useGame.setState({ status: 'title' })
  const pause = () => { touch.x = touch.z = 0; touch.jump = touch.slide = false; useGame.setState({ status: 'paused' }) }
  const resume = () => useGame.setState({ status: 'playing' })
  /** 스테이지 고르기에서 펼쳐 둔 장. 처음에는 다음에 할 스테이지가 있는 장 */
  const [chapter, setChapter] = useState(() => Math.floor(Math.max(0, next) / 4))
  useEffect(() => { if (status === 'title') setChapter(Math.floor(Math.max(0, next) / 4)) }, [status, next])

  // 주소 끝에 #penguin-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => {
    if (location.hash.includes('play')) start((Number(new URLSearchParams(location.search).get('stage')) || 1) - 1)
  }, [])

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      // Esc: 플레이 중에는 메뉴를 열고, 메뉴에서는 닫는다
      if (e.code === 'Escape' && (status === 'playing' || status === 'paused')) return status === 'playing' ? pause() : resume()
      if (status === 'playing' || e.code !== 'Enter') return
      if (status === 'paused') resume()
      else if (status === 'over') start(stage)
      else if (status === 'ending') start(Math.min(stage + 1, STAGES.length - 1))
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
              {(st.seals || st.orca || st.avalanche) && <span className="chip"><i>❤️</i>{lives}</span>}
              {fin >= 0 && <span className={fin < 30 ? 'chip warn' : 'chip'}><i>🦈</i>{fin}<small>m</small></span>}
              {aval >= 0 && <span className={aval < 16 ? 'chip warn' : 'chip'}><i>🏔</i>{aval}<small>m 뒤</small></span>}
              {found < total && <span className="chip"><i>📣</i>{total - found}<small>찾기</small></span>}
              {stray > 0 && <span className="chip warn"><i>⚠</i>{stray}<small>이탈</small></span>}
              {missing > 0 && <span className="chip warn"><i>❓</i>{missing}<small>실종</small></span>}
            </div>
            {st.cold && (
              <div className={warm < 40 ? 'meter warm low' : 'meter warm'}>
                <i style={{ width: `${warm}%` }} />
                <em>🌡 체온 {warm}%</em>
              </div>
            )}
            {air < 100 && (
              <div className={air < 30 ? 'meter air low' : 'meter air'}>
                <i style={{ width: `${air}%` }} />
                <em>🫧 숨 {air}%</em>
              </div>
            )}
          </div>
          <button className="exit" onClick={pause} aria-label="메뉴">☰</button>
          <Toast toast={toast} />
          {isTouch ? (
            <TouchControls />
          ) : (
            <Keys keys={[['WASD', '이동'], ['Shift', '빠르게 · 잠수'], ['Space', '점프'], ['C', swim ? '깊게' : '배 미끄럼'], ['E', '울음소리']]} />
          )}
        </>
      )}

      {status === 'paused' && (
        <div className="overlay clear" onClick={resume}>
          <div className="card pause" onClick={(e) => e.stopPropagation()}>
            <small>{stage + 1} · {st.name}</small>
            <h1 className="small">잠깐 멈춤</h1>
            <button className="pick-go" onClick={resume}><i>▶</i><b>계속하기</b></button>
            <div className="pause-row">
              <button onClick={() => start(stage)}><i>↺</i>처음부터</button>
              <button onClick={toTitle}><i>🗺️</i>스테이지 선택</button>
              <button onClick={onExit}><i>🏠</i>게임 선택</button>
            </div>
          </div>
        </div>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card wide pick">
            <div className="pick-top">
              <button className="pick-back" onClick={onExit} aria-label="게임 선택">‹</button>
              <h1>PENGUIN ODYSSEY</h1>
              <span className="pick-sum">★ {starSum}<small>/{STAGES.length * 3}</small></span>
              <div className="pick-tools">
                <button onClick={() => setPanel('friends')}>🧣<b>친구</b><small>{friends.length}/{STAGES.length}</small></button>
                <button onClick={() => setPanel('cards')}>✨<b>풍경</b><small>{cards.length}/{STAGES.length}</small></button>
                {LOOK_ON && <button onClick={() => { setTryOn(null); setPanel('look') }}>👑<b>꾸미기</b></button>}
              </div>
            </div>
            {/* 가장 큰 버튼 하나: 고르지 않아도 바로 이어서 한다 */}
            <button className="pick-go" onClick={() => start(next < 0 ? 0 : next)}>
              <i>▶</i>
              <b>{next < 0 ? '처음부터 다시 하기' : starSum === 0 ? '시작하기' : '이어서 하기'}</b>
              <span>{(next < 0 ? 0 : next) + 1} · {STAGES[next < 0 ? 0 : next].name}</span>
            </button>
            {/* 장 고르기: 여정의 순서대로 왼쪽에서 오른쪽으로 */}
            <div className="pick-chapters">
              {CHAPTERS.map((ch, c) => {
                const got = [0, 1, 2, 3].reduce((a, k) => a + (best[c * 4 + k] ?? 0), 0)
                return (
                  <button key={c} className={`${c === chapter ? 'on' : ''}${open(c * 4) ? '' : ' locked'}`} onClick={() => setChapter(c)}>
                    <em>{open(c * 4) ? c + 1 : '🔒'}</em>
                    <b>{ch.name}</b>
                    <small>★ {got}/12</small>
                  </button>
                )
              })}
            </div>
            <div className="stages" key={chapter}>
              {STAGES.map((s, i) => Math.floor(i / 4) === chapter && (
                <button
                  key={i}
                  className={`stage2${i === next ? ' next' : ''}${(best[i] ?? 0) > 0 ? ' done' : ''}`}
                  disabled={!open(i)}
                  onClick={() => start(i)}
                >
                  <span className="pic" style={{ background: `linear-gradient(160deg, ${s.theme.card[0]} 20%, ${s.theme.card[1]})` }}>
                    <em>{i + 1}</em>
                    <i>{open(i) ? ICONS[i] : '🔒'}</i>
                    {s.gold !== undefined && open(i) && <s className={gold.includes(i) ? 'on' : ''} title="황금 물고기">🐠</s>}
                    {i === next && <u>여기부터 ▶</u>}
                  </span>
                  <b>{s.name}</b>
                  <small>{open(i) ? s.line : `${i}번을 깨면 열려요`}</small>
                  <span className="st">{[0, 1, 2].map((k) => <u key={k} className={k < (best[i] ?? 0) ? 'on' : ''}>★</u>)}</span>
                </button>
              ))}
            </div>
            <p className="pick-tip">모두 함께 도착하면 ★★★ · 카드를 누르면 그 스테이지를 시작해요</p>
            <details className="pick-credit"><summary>만든 재료</summary>
            <p className="credit">모델: 펭귄 hirairmak · 물고기 kharalos · 오징어 Omabuarts Studio · 물범 Google Data Arts Team · 상어 Poly by Google · 게·나비넥타이 jeremy · 모자·안경 J-Toastie (CC BY) · 왕관 Quaternius (CC0) · 쥐가오리 Quaternius (CC0) · 표범물범·범고래 WildPoly3D (CC BY-NC) — 손질해서 사용 · 소리: 바람·도착·물속 DRAGON-STUDIO, 만남 pwlpl, 점프 bestuploadsever67aryan, 울음 sondangsirait419, 잠수 freesound_community, 물 밖으로 UNIVERSFIELD, 물방울·별 Liecio (Pixabay), 물범 diim_1, 펭귄 무리 albarbosa (Freesound)</p>
            </details>
          </div>
        </div>
      )}

      {status === 'title' && panel && (
        <div className="overlay clear" onClick={() => setPanel(null)}>
          <div className="card wide" onClick={(e) => e.stopPropagation()}>
            <h1 className="small">{panel === 'friends' ? '친구 도감' : panel === 'cards' ? '추억의 풍경' : '꾸미기'}</h1>
            <p className="sub">
              {panel === 'friends' ? '스테이지마다 목도리를 한 특별한 친구가 한 마리씩 있다' : panel === 'cards' ? '스테이지마다 숨은 자리에 금빛 별이 떠 있다. 올라서면 엽서가 남는다' : `모은 별로 주인공을 꾸민다. 머리·얼굴·목에 하나씩 · ★ ${starSum}`}
            </p>
            {panel !== 'look' ? (
              <div className="book">
                {STAGES.map((s, i) => {
                  const got = (panel === 'friends' ? friends : cards).includes(i)
                  return (
                    <div key={i} className={got ? 'on' : ''} style={got && panel === 'cards' ? { background: `linear-gradient(160deg, ${s.theme.card[0]} 30%, ${s.theme.card[1]})` } : undefined}>
                      <em>{i + 1}</em>
                      <b>{got ? (panel === 'friends' ? s.friend?.[1] : s.view?.name) : '???'}</b>
                      <span>{got ? (panel === 'friends' ? s.friend?.[2] : s.name) : s.name}</span>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="dress">
                <div className="dress-shot">
                  <LookPreview look={shown} />
                  <em>{tryOn !== null ? `입어 보는 중 · 별 ${LOOKS[tryOn].need}개에 열린다` : shown.length ? shown.map((k) => LOOKS[k].name).join(' · ') : '아무것도 안 썼다'}</em>
                </div>
                <div className="book looks">
                  {LOOKS.map((l, i) => ({ l, i })).sort((a, b) => a.l.need - b.l.need).map(({ l, i }) => (
                    <button key={i} className={(look.includes(i) ? 'on' : '') + (starSum < l.need ? ' locked' : '') + (tryOn === i ? ' try' : '')} onClick={() => toggleLook(i)}>
                      <i>{l.icon}</i>
                      <b>{l.name}</b>
                      <span>{starSum < l.need ? (tryOn === i ? '입어 보는 중' : `별 ${l.need}개 · 입어 보기`) : look.includes(i) ? '쓰는 중' : '눌러서 쓰기'}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="row">
              <button className="cta" onClick={() => setPanel(null)}>닫기</button>
            </div>
          </div>
        </div>
      )}

      {status === 'over' && (
        <div className="overlay clear">
          <div className="card">
            <small className="eyebrow">스테이지 {stage + 1}</small>
            <h1 className="small">{why === 'avalanche' ? '눈사태에 휩쓸렸다' : why === 'orca' ? '범고래에게 잡혔다' : '표범물범에게 잡혔다'}</h1>
            <p className="starline">{why === 'avalanche' ? '멈추지 말고 미끄러지거나, 길가 바위 뒤에 숨자' : why === 'orca' ? '범고래는 방향을 느리게 튼다. 옆으로 꺾어 유빙 위로' : '물범이 다가오면 가까운 유빙 위로 올라가자'}</p>
            <div className="row">
              <button className="cta" onClick={() => start(stage)}>새로 시작하기</button>
              <button className="cta ghost" onClick={toTitle}>스테이지 선택</button>
            </div>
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
            {stage === STAGES.length - 1 && <p className="sub">혼자 눈 언덕을 내려오던 펭귄은, 이제 큰 무리의 하나가 되었다.</p>}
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
