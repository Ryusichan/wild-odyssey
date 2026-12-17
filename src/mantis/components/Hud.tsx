import { useEffect, useRef, useState } from 'react'
import { CHAPTERS, STORY } from '../game/story'
import { useGame } from '../game/store'
import { cam, queueInteract, queueJump, queueStrike, touch } from '../game/input'
import { ADULT, MAX_LV, leaveAdventure, loadWorld, player, startAdventure, world } from '../game/world'
import { fromProg, loadSave, resetStory, told } from '../game/save'
import { ADV_ORDER, ADVENTURES, BADGES, REGIONS, badgeCount, codeOf, height } from '../game/level'
import { sfx } from '../game/audio'
import { PLAYS, STAGES } from '../game/plays'
import { Keys, Stick, Toast, useTouch } from '../../shared/ui'
import { setMuted } from '../../shared/sound'
import { AdventureMap, BugIcon, MantisTitle, type MainButton } from './Menu'
import { ClearCard } from './Clear'

const CREDIT = '모델: 새 carbofos · 아이 Bhushan · 도마뱀 Necrobotany, AlicePandaArt (CC BY 4.0, Sketchfab) — 날갯짓과 색, 움직임을 더해 사용. 사마귀와 나머지는 직접 만듦.'
/** 못 찾은 배지의 힌트: 누르면 넓은 범위만 알려 준다 (써도 별은 줄지 않는다) */
function Hints({ adv, bugs }: { adv: number; bugs: number }) {
  const [open, setOpen] = useState(false)
  return open ? <div className="finds">{BADGES[adv].map((b, i) => (bugs >> i & 1 ? null : <span key={b.name}><BugIcon off />{b.hint}</span>))}</div>
    : <button className="hintbtn" onClick={() => setOpen(true)}>배지 힌트 보기</button>
}
const MUTE = 'mantis-mute'
const wasMuted = () => { try { return localStorage.getItem(MUTE) === '1' } catch { return false } }
/** 이야기를 다 마쳤는가. 마치기 전에 지도나 자유 탐험으로 들어가면 이야기 저장은 그대로 둔다 (world.trial) */
const storyDone = () => { const sv = loadSave(); return !!sv && sv.mission >= STORY.length }

function start(fresh: boolean) {
  sfx.unlock()
  world.trial = false
  if (fresh) resetStory()
  // 점검용: ?m=8 은 그 미션(0부터)에서, ?at=x,z 는 그 자리에서, ?yaw= 는 그 카메라 방향으로 시작한다
  const q = new URLSearchParams(location.search)
  if (q.has('m')) loadWorld(false, { mission: Number(q.get('m')) })
  else loadWorld(fresh)
  useGame.setState({ status: 'playing' })
  // 하던 모험이 있으면 그 모험의 처음부터 잇는다 (?adv=0 은 그 모험을 바로 연다: 점검용)
  const sv = fresh || q.has('m') ? null : loadSave()
  if (q.has('adv')) startAdventure(Number(q.get('adv')))
  else if (sv?.adv != null && sv.adv >= 0 && ADVENTURES[sv.adv]) startAdventure(sv.adv, sv.advAt, false, { t: sv.advT ?? 0, n: sv.advN ?? 0 })
  const at = q.get('at')?.split(',').map(Number)
  if (at?.length === 2 && at.every(Number.isFinite)) Object.assign(player, { x: at[0], z: at[1], y: height(at[0], at[1]), on: -1 })
  if (q.has('yaw')) { cam.yaw = cam.moveYaw = Number(q.get('yaw')); cam.lastInput = 1e9 }
  if (q.has('pitch')) cam.pitch = Number(q.get('pitch'))
  // ?kid=hand|net 은 아이가 곁에서 계속 손(채집망)을 내리게 한다 (모습 점검용)
  const tool = q.get('kid')
  if (tool === 'hand' || tool === 'net') setInterval(() => {
    const k = world.kid
    if (k.mode === 'hand' || k.mode === 'net' || k.mode === 'recover') return
    Object.assign(k, { on: true, x: player.x + 5, z: player.z - 5, mode: tool, tool, t: 0, warn: 0, down: 0, tx: player.x, ty: player.y, tz: player.z, tries: 0 })
  }, 200)
  // ?show=bird|fish|ripple|rain|seed|lizard 는 그 모습을 붙들어 둔다 (모습 점검용)
  const show = q.get('show')
  if (show) setInterval(() => {
    if (show === 'bird') Object.assign(world.bird, { mode: 'aim', t: 1, tx: player.x + 2, ty: player.y + 1.5, tz: player.z - 2 })
    if (show === 'fish') Object.assign(world.fish, { mode: 'leap', t: 0.3, boat: 0, ox: 0.5, oz: 2 })
    if (show === 'ripple') Object.assign(world.fish, { mode: 'aim', t: 0.5, boat: 0, ox: 0.5, oz: 2 })
    if (show === 'seed') Object.assign(player, { seedT: 5, grounded: false, vy: 0, y: height(player.x, player.z) + 3 })
    if (show === 'lizard') Object.assign(world.liz, { mode: 'aim', t: 0.3 })
    if (show === 'rain') Object.assign(world.rain, { on: true, heavy: true })
  }, 100)
  // ?pace 는 좌우로 서성인다 (아이가 알아채고 손·채집망을 쓰는 모습 점검용)
  if (q.has('pace')) setInterval(() => (touch.x = Math.sin(Date.now() / 900) * 0.7), 50)
  const m = STORY[useGame.getState().mission]
  if (m) useGame.setState({ toast: { id: Date.now(), title: m.title, sub: m.text, big: true } })
}

const SEEN: [string, string, string][] = [['aphid', '🐛', '진딧물'], ['fly', '🪰', '파리'], ['butterfly', '🦋', '나비'], ['bee', '🐝', '꿀벌'], ['ant', '🐜', '개미'], ['frog', '🐸', '개구리'], ['hopper', '🦗', '메뚜기'], ['sparrow', '🐦', '참새'], ['lizard', '🦎', '도마뱀'], ['fish', '🐟', '물고기'], ['firefly', '✨', '반딧불이'], ['cricket', '🎵', '귀뚜라미'], ['spider', '🕷️', '거미'], ['moth', '🌙', '나방']]

/** 관찰 노트: 찾아낸 놀이, 만난 곤충과 동물, 성장 앨범, 모험 기록. 열 때의 값을 보여 준다 */
function Book({ onClose }: { onClose: () => void }) {
  const done = Math.min(world.mission, STORY.length)
  return (
    <div className="overlay" onPointerDown={onClose}>
      <div className="card notebook" onPointerDown={(e) => e.stopPropagation()}>
        <h1 className="small">관찰 노트</h1>
        <h3>찾아낸 놀이 <small>{PLAYS.filter(([k]) => world.plays.includes(k)).length}/{PLAYS.length}</small></h3>
        <div className="marks">
          {PLAYS.map(([k, icon, name, how]) => (world.plays.includes(k) ? <span key={k} className="mark on"><i>{icon}</i>{name}</span> : <span key={k} className="mark"><i>?</i>{how}</span>))}
        </div>
        <h3>만난 곤충과 동물 <small>{SEEN.filter(([k]) => world.seen.includes(k)).length}/{SEEN.length}</small></h3>
        <div className="marks">
          {SEEN.map(([k, icon, name]) => (world.seen.includes(k) ? <span key={k} className="mark on"><i>{icon}</i>{name}</span> : <span key={k} className="mark"><i>?</i>아직 몰라요</span>))}
        </div>
        <h3>성장 앨범 <small>Lv.{world.level}</small></h3>
        <div className="marks">
          {STAGES.map((name, i) => <span key={name} className={i < world.level ? 'mark on' : 'mark'}><i>{i < world.level ? i + 1 : '?'}</i>{i < world.level ? name : '아직 몰라요'}</span>)}
        </div>
        <h3>모험 기록</h3>
        <div className="marks">
          <span className="mark on"><i>📖</i>이야기 {done}/{STORY.length}</span>
          <span className="mark on"><i>🗺️</i>{CHAPTERS[STORY[Math.min(world.mission, STORY.length - 1)].chapter]}</span>
          <span className="mark on"><i>✋</i>잡혔다 빠져나온 횟수 {world.caught}</span>
          {world.mission >= STORY.length && <span className="mark on"><i>⭐</i>모험의 별 {world.stars.reduce((a, b) => a + (b ?? 0), 0)}/{ADVENTURES.length * 3}</span>}
        </div>
        <button className="cta" onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}
/** 위험 경고: 짧은 한 줄 */
const ALERT: Record<string, string> = { ball: '공이 굴러온다, 비키자!', call: '들켰다! 친구들을 부른다', car: '차가 온다! 길 밖으로', step: '발을 조심해!', seen: '들켰다! 숨자', hand: '손이 온다, 피해!', net: '채집망이다, 피해!', search: '두리번거린다… 가만히', frog: '개구리가 노린다, 움직여!', bird: '참새다! 좌우로 흔들며 날자', fish: '물결이 인다, 비키자!', lizard: '도마뱀이다, 비키자!' }
/** 조심하라는 뜻의 알림 (세모 그림). 나머지는 좋은 소식이다 */
const WARN = /^(앗|퉁|쿵|통|윙|덥석|철퍽|꿀꺽|풍덩|끈적|첨벙|부웅|으앗|“저기|손에 잡혔다|채집통에|날개가 젖|귀뚜라미는)|조심/
const Tri = () => <svg className="mtri" viewBox="0 0 24 24"><path d="M12 4L2.8 20h18.4z" /><path d="M12 10v4.6M12 17.2v.1" /></svg>
const Flag = () => <svg className="mflag" viewBox="0 0 24 24"><path d="M6 21V4" /><path className="f" d="M6 4.5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0z" /></svg>

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, mission, level, xp, count, camo, alert, prompt, toast, energy, gain, air, adv, clear, bugs, badge } = useGame()
  const A = adv >= 0 ? ADVENTURES[adv] : null
  const openMap = () => {
    touch.x = touch.z = 0; touch.fly = false
    if (status === 'title') { sfx.unlock(); world.trial = !storyDone(); loadWorld(false) }
    if (status !== 'map') setFrom(status)
    useGame.setState({ status: 'map' })
  }
  const roam = () => { sfx.unlock(); if (status === 'title') { world.trial = !storyDone(); loadWorld(false) } leaveAdventure(); useGame.setState({ status: 'playing' }) }
  const next: number | undefined = ADV_ORDER[ADV_ORDER.indexOf(adv) + 1]
  const isTouch = useTouch()
  const fresh = A ? badgeCount(bugs & ~world.adv.b0) : 0
  // 작은 알림은 화면 아래의 한 줄로, 잠깐만
  const [note, setNote] = useState<typeof toast>(null)
  useEffect(() => {
    if (!toast || toast.big) return setNote(null)
    setNote(toast)
    if (new URLSearchParams(location.search).has('hold')) return
    const id = setTimeout(() => setNote(null), m ? 3600 : 2400)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toast])
  // 방금 얻은 배지: 화면 가운데(사마귀 자리)에서 위쪽의 칸으로 날아간다
  const tray = useRef<HTMLElement>(null)
  const [fly, setFly] = useState<{ id: number; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!badge || !tray.current) return
    // 화면을 돌려 그리는 폰에서도 맞도록 getBoundingClientRect 대신 놓인 자리를 더해 간다
    let x = (badge.i + 0.5) * (tray.current.offsetWidth / 3), y = tray.current.offsetHeight / 2
    for (let e: HTMLElement | null = tray.current; e && !e.classList.contains('hud'); e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop }
    setFly({ id: badge.id, x, y })
    const id = setTimeout(() => setFly(null), 1000)
    return () => clearTimeout(id)
  }, [badge])
  const m = STORY[mission]
  const saved = loadSave()
  // 지도를 연 화면: 뒤로 가면 거기로 돌아간다
  const [from, setFrom] = useState<'title' | 'playing' | 'paused' | 'cut' | 'clear'>('title')
  const [muted, setMute] = useState(wasMuted)
  useEffect(() => { setMuted(muted); try { localStorage.setItem(MUTE, muted ? '1' : '0') } catch { /* 저장만 건너뛴다 */ } }, [muted])
  useEffect(() => () => setMuted(false), [])
  const [book, setBook] = useState(false)
  // 임무 안내는 새 임무가 뜨면 잠깐 펼쳐 보이고, 곧 제목 한 줄로 접힌다 (누르면 다시 펼친다)
  const [mini, setMini] = useState(false)
  useEffect(() => { setMini(false); const id = setTimeout(() => setMini(true), 7000); return () => clearTimeout(id) }, [mission, adv])

  // 주소 끝에 #mantis-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => { if (location.hash.includes('play')) start(false) }, [])

  const pause = () => { touch.x = touch.z = 0; touch.fly = false; useGame.setState({ status: 'paused' }) }
  const resume = () => useGame.setState({ status: 'playing' })
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && (status === 'playing' || status === 'paused')) return status === 'playing' ? pause() : resume()
      if (status === 'playing' || status === 'map' || status === 'clear' || e.code !== 'Enter') return
      if (status === 'paused' || status === 'cut') resume()
      else main.onClick()
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })

  // 첫 화면의 큰 버튼: 하던 모험이 있으면 그 모험을, 없으면 이야기를 잇는다
  const story = () => start(false)
  const going = saved?.adv != null && saved.adv >= 0 && !!ADVENTURES[saved.adv]
  const side = saved?.tadv != null && saved.tadv >= 0 && ADVENTURES[saved.tadv] ? saved.tadv : -1
  const where = saved && STORY[saved.mission] ? `${CHAPTERS[STORY[saved.mission].chapter]?.split(' · ')[1] ?? ''} · ${STORY[saved.mission].title}` : '거대한 세상의 자유 탐험'
  const begun = !!saved && saved.mission > 0
  // 지도와 자유 탐험은 이야기를 마치면 쓴다. 그 전에 이미 열어 둔 모험이 있는 저장은 그대로 쓰게 둔다
  const free = told(saved) || side >= 0 || world.done.some(Boolean) || fromProg(saved).done.some(Boolean)
  const main: MainButton = begun && going ? { label: '이어하기', sub: ADVENTURES[saved!.adv!].name, onClick: story }
    : side >= 0 ? { label: '이어하기', sub: ADVENTURES[side].name, onClick: () => { sfx.unlock(); startAdventure(side, undefined, true) } }
    : begun ? { label: told(saved) ? '이어하기' : '이야기 이어하기', sub: where, onClick: story }
    : { label: '시작하기', sub: '작은 풀잎 위에서 태어나다', onClick: () => start(true) }

  return (
    <div className="hud mantis">
      {status === 'playing' && (
        <>
          <div className="mq" onClick={() => setMini(!mini)}>
            {!mini && <small>{m ? CHAPTERS[m.chapter] : A ? `${codeOf(adv)} · ${A.name}` : '자유 탐험'}</small>}
            <b>{m ? m.title : A ? A.goal : '마음껏 돌아다녀 보자'}</b>
            {!mini && (m || A) && <span>{m ? m.text : A!.tip}</span>}
            <div>
              {A ? <>
                <i className="bugs" ref={tray} aria-label={`무당벌레 배지 ${badgeCount(bugs)} / 3, 이번에 ${fresh}개`}>{[0, 1, 2].map((i) => <BugIcon key={`${i}${bugs >> i & 1}`} off={!(bugs >> i & 1)} />)}</i>
                <i><Flag />{count}m</i>
              </> : <i className="lv" style={{ '--xp': xp } as React.CSSProperties}>Lv.{level}</i>}
              {m?.goal.type === 'EAT' && <i key={count} className="pop">{m.goal.bug === 'fly' ? '🪰' : m.goal.bug === 'hopper' ? '🦗' : m.goal.bug === 'moth' ? '🦋' : '🐛'} {count}/{m.goal.count}</i>}
              {m?.goal.type === 'COUNT' && <i key={count} className="pop">{m.goal.icon} {count}/{m.goal.count}</i>}
              {level >= ADULT && energy < 1 && <i className={energy < 0.2 ? 'wing low' : 'wing'} aria-label={`날개 힘 ${Math.round(energy * 100)}%`} style={{ '--e': energy } as React.CSSProperties} />}
              {!m && !A && <button onClick={(e) => { e.stopPropagation(); openMap() }}>모험 지도</button>}
              {gain && <em className="gain" key={gain.id}>+{gain.n}</em>}
            </div>
          </div>
          <button className="exit" onClick={pause} aria-label="메뉴">☰</button>
          <Toast toast={toast?.big ? toast : null} />
          {alert ? <div className="mpill" key={alert} role="status"><Tri />{ALERT[alert]}</div>
            : note ? <div className="mpill" key={note.id} role="status">{WARN.test(note.title) ? <Tri /> : note.title.includes('무당벌레') ? <BugIcon /> : null}<p>{note.title}{m && note.sub && <small>{note.sub}</small>}</p></div>
            : xp >= 1 && level < MAX_LV ? <div className="mpill" key="molt"><p>오르거나 매달려 허물을 벗자</p></div> : null}
          {fly && <span className="bugfly" key={fly.id} style={{ '--x': `${fly.x}px`, '--y': `${fly.y}px` } as React.CSSProperties}><BugIcon /></span>}
          {isTouch ? (
            <>
              <Stick onMove={(x, z) => { touch.x = x; touch.z = z }} />
              <div className="pad">
                <button className={camo ? 'act c2 on two' : 'act c2'} onPointerDown={() => (touch.camo = !touch.camo)}>{camo ? <>🌿<br />은밀 중</> : '은밀'}</button>
                <button className="act c3" onPointerDown={queueStrike}>앞발</button>
                <button className="act main" onPointerDown={() => { queueJump(); touch.fly = true }} onPointerUp={() => (touch.fly = false)} onPointerLeave={() => (touch.fly = false)} onPointerCancel={() => (touch.fly = false)}>{air && level >= ADULT ? '날기' : air && level >= 3 ? '활공' : '점프'}</button>
              </div>
              {prompt && <button className="prompt btn" onPointerDown={queueInteract}>{prompt}</button>}
            </>
          ) : (
            <>
              {prompt && <div className="prompt"><kbd>E</kbd>{prompt}</div>}
              <Keys keys={[['WASD', level >= ADULT ? '이동' : '이동 (줄기에서는 W·S 로 오르내리기)'], ['Shift', '달리기'], ['Space', level >= ADULT ? '점프 · 공중에서 꾹 누르면 날기' : '점프'], ['F', '앞발'], ['Q', '은밀 (몸 낮추기)'], ['드래그', '카메라']]} />
            </>
          )}
        </>
      )}

      {status === 'paused' && book && <Book onClose={() => setBook(false)} />}
      {status === 'paused' && !book && (
        <div className="overlay clear" onClick={resume}>
          <div className="card pause" onClick={(e) => e.stopPropagation()}>
            <small>{m ? `${CHAPTERS[m.chapter]} · ${m.title}` : A ? `${codeOf(adv)} · ${A.name}` : '자유 탐험'}</small>
            <h1 className="small">잠깐 멈춤</h1>
            <button className="pick-go" onClick={resume}><i>▶</i><b>계속하기</b></button>
            {!m && <button className="pick-go" onClick={openMap}><i>🗺️</i><b>모험 지도</b></button>}
            {A && badgeCount(bugs) < 3 && <Hints adv={adv} bugs={bugs} />}
            <div className="pause-row">
              {A && <button onClick={() => startAdventure(adv)}><i>↺</i>모험 다시 시작</button>}
              <button onClick={() => setBook(true)}><i>📖</i>관찰 노트</button>
              <button onClick={() => useGame.setState({ status: 'title' })}><i>🌱</i>처음 화면</button>
              <button onClick={onExit}><i>🏠</i>게임 선택</button>
            </div>
            <details className="pick-credit"><summary>만든 재료</summary>
              <p className="credit">{CREDIT}</p>
            </details>
          </div>
        </div>
      )}

      {status === 'title' && (
        <MantisTitle
          main={main} onMap={openMap} onExit={onExit} muted={muted} onMute={() => setMute(!muted)} credit={CREDIT}
          links={[
            ...(side >= 0 && !(begun && going) ? [{ label: begun ? '이야기 이어하기' : '이야기 시작', onClick: begun ? story : () => start(true) }] : []),
            ...(begun ? [{ label: '이야기 다시 시작', ask: '한 번 더 누르면 다시 시작', onClick: () => start(true) }] : []),
            ...(free ? [{ label: '자유 탐험', onClick: roam }] : []),
          ]}
        />
      )}

      {status === 'cut' && (
        <div className="overlay">
          <div className="card seq">
            <small className="eyebrow">MANTIS ODYSSEY</small>
            <h1 className="small">다시 찾아온 봄</h1>
            <p className="sub">작은 풀잎 위에서 태어나, 거인들의 공원과 비 내리는 정글을 지나, 날개를 펴고 여기까지 왔습니다.</p>
            <p className="sub">이제 다 자란 사마귀 앞에 더 큰 세상이 열립니다. 목표는 하나, 가는 길은 마음대로.</p>
            <div className="row">
              <button className="cta" onClick={openMap}>거대한 세상으로</button>
              <button className="cta ghost" onClick={resume}>계속 돌아다니기</button>
            </div>
          </div>
        </div>
      )}

      {status === 'map' && (
        <AdventureMap
          stars={world.stars} done={world.done} told={told(saved)} at={from !== 'title' && A && !world.adv.fin ? adv : -1} onStart={startAdventure}
          onResume={from !== 'title' && A && !world.adv.fin ? resume : undefined} onRoam={free ? roam : undefined} onBack={() => useGame.setState({ status: from })}
        />
      )}

      {status === 'clear' && A && clear && <ClearCard adv={adv} bugs={bugs} stars={clear.stars} t={clear.t} slips={clear.slips} opened={clear.opened} next={next} onStart={startAdventure} onMap={openMap} />}
    </div>
  )
}
