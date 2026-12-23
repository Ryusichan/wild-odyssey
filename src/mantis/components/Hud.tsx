import { useEffect, useRef, useState } from 'react'
import { CHAPTERS, STORY } from '../game/story'
import { useGame } from '../game/store'
import { view } from './Rig'
import { cam, queueInteract, queueJump, queueStrike, queueDrop, touch } from '../game/input'
import { ADULT, MAX_LV, leaveAdventure, loadWorld, player, startAdventure, world } from '../game/world'
import { fromProg, loadSave, resetStory, told } from '../game/save'
import { ADV_ORDER, ADVENTURES, FIRST_PERSON, PLANTS, badgeCount, codeOf, height, nextUp } from '../game/level'
import { sfx } from '../game/audio'
import { Keys, Stick, Toast, useTouch } from '../../shared/ui'
import { setMuted } from '../../shared/sound'
import { AdventureMap, BugIcon, MantisTitle, type MainButton } from './Menu'
import { ClearCard } from './Clear'
import { Book, EndCard, PauseCard } from './Panels'

const CREDIT = '모델: 새 carbofos · 아이 Bhushan · 도마뱀 Necrobotany, AlicePandaArt (CC BY 4.0, Sketchfab) — 날갯짓과 색, 움직임을 더해 사용. 사마귀와 나머지는 직접 만듦.'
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
  if (at && at.length > 1 && at.every(Number.isFinite)) Object.assign(player, { x: at[0], z: at[1], y: at[2] ?? height(at[0], at[1]), on: -1 })
  if (q.has('yaw')) { cam.yaw = cam.moveYaw = Number(q.get('yaw')); cam.lastInput = 1e9 }
  // ?ride=10,0.4,1.2 는 사람 10번(world.people 차례)의 키 0.4 높이, 1.2 라디안 쪽에 붙여 둔다 (모습 점검용)
  const ride = q.get('ride')?.split(',').map(Number)
  if (ride) setInterval(() => {
    const i = FIRST_PERSON + ride[0], pl = PLANTS[i]
    if (pl.h > 0 && player.mode !== 'climb' && player.on !== i && world.people[ride[0]].on) Object.assign(player, { mode: 'climb', plant: i, ang: ride[2], on: -1, slide: false, cr: 0, y: height(pl.x, pl.z) + (pl.h - height(pl.x, pl.z)) * ride[1] })
  }, 60)
  if (q.has('pitch')) cam.pitch = Number(q.get('pitch'))
  // ?eye=x,y,z,거리 는 사마귀 대신 그 점을 본다 (모습 점검용)
  const eye = q.get('eye')?.split(',').map(Number)
  if (eye?.length === 4) Object.assign(view, { on: true, x: eye[0], y: eye[1], z: eye[2], d: eye[3] })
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

/** 위험 경고: 짧은 한 줄 */
const ALERT: Record<string, string> = { ball: '공이 굴러온다, 비키자!', call: '들켰다! 친구들을 부른다', car: '차가 온다! 길 밖으로', step: '발을 조심해!', seen: '들켰다! 숨자', hand: '손이 온다, 피해!', net: '채집망이다, 피해!', search: '두리번거린다… 가만히', frog: '개구리가 노린다, 움직여!', bird: '참새다! 좌우로 흔들며 날자', fish: '물결이 인다, 비키자!', lizard: '도마뱀이다, 비키자!' }
/** 조심하라는 뜻의 알림 (세모 그림). 나머지는 좋은 소식이다 */
const WARN = /^(앗|퉁|쿵|통|윙|덥석|철퍽|꿀꺽|풍덩|끈적|첨벙|부웅|으앗|“저기|손에 잡혔다|채집통에|날개가 젖|귀뚜라미는)|조심/
const Tri = () => <svg className="mtri" viewBox="0 0 24 24"><path d="M12 4L2.8 20h18.4z" /><path d="M12 10v4.6M12 17.2v.1" /></svg>
const Flag = () => <svg className="mflag" viewBox="0 0 24 24"><path d="M6 21V4" /><path className="f" d="M6 4.5c4-2 7 2 12 0v8.5c-5 2-8-2-12 0z" /></svg>

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, mission, level, xp, count, camo, alert, prompt, toast, energy, gain, air, down, adv, clear, bugs, badge } = useGame()
  const A = adv >= 0 ? ADVENTURES[adv] : null
  // 도착 화면에서 "다음 모험"을 누르면 지도에서 그 스테이지를 짚어 준 뒤 시작한다
  const [to, setTo] = useState<number>()
  const openMap = (go?: number) => {
    setTo(go)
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
  // 모험은 큰 제목이 이름과 목표를 이미 보여 주므로 처음부터 접혀 있다 (펼치면 그 제목과 겹친다)
  const [mini, setMini] = useState(false)
  useEffect(() => { setMini(adv >= 0); const id = setTimeout(() => setMini(true), 7000); return () => clearTimeout(id) }, [mission, adv])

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
  const begun = !!saved && saved.mission > 0, turn = nextUp(fromProg(saved).done)
  // 지도와 자유 탐험은 이야기를 마치면 쓴다. 그 전에 이미 열어 둔 모험이 있는 저장은 그대로 쓰게 둔다
  const free = told(saved) || side >= 0 || world.done.some(Boolean) || fromProg(saved).done.some(Boolean)
  const main: MainButton = begun && going ? { label: '이어하기', sub: ADVENTURES[saved!.adv!].name, onClick: story }
    : side >= 0 ? { label: '이어하기', sub: ADVENTURES[side].name, onClick: () => { sfx.unlock(); startAdventure(side, undefined, true) } }
    // 이야기를 마쳤으면 다음 차례의 모험으로 바로 간다 (처음에는 놀이터 1)
    : begun && told(saved) && turn >= 0 ? { label: turn === ADV_ORDER[0] ? '모험 시작' : '이어하기', sub: ADVENTURES[turn].name, onClick: () => { sfx.unlock(); startAdventure(turn, undefined, false) } }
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
          <button className="exit" onClick={pause} aria-label="메뉴"><svg viewBox="0 0 24 24"><path d="M5 7.5h14M5 12h14M5 16.5h14" /></svg></button>
          <Toast toast={toast?.big ? toast : null} />
          {alert ? <div className="mpill" key={alert} role="status"><Tri />{ALERT[alert]}</div>
            : note ? <div className="mpill" key={note.id} role="status">{WARN.test(note.title) ? <Tri /> : note.title.includes('무당벌레') ? <BugIcon /> : null}<p>{note.title}{m && note.sub && <small>{note.sub}</small>}</p></div>
            : xp >= 1 && level < MAX_LV ? <div className="mpill" key="molt"><p>오르거나 매달려 허물을 벗자</p></div> : null}
          {fly && <span className="bugfly" key={fly.id} style={{ '--x': `${fly.x}px`, '--y': `${fly.y}px` } as React.CSSProperties}><BugIcon /></span>}
          {isTouch ? (
            <>
              <Stick onMove={(x, z) => { touch.x = x; touch.z = z }} />
              <div className="pad">
                <button className={!down && camo ? 'act c2 on two' : 'act c2'} onPointerDown={() => { if (down) queueDrop(); else touch.camo = !touch.camo }}>{down ? '다운' : camo ? <>🌿<br />은밀 중</> : '은밀'}</button>
                <button className="act c3" onPointerDown={queueStrike}>공격</button>
                <button className="act main" onPointerDown={() => { queueJump(); touch.fly = true }} onPointerUp={() => (touch.fly = false)} onPointerLeave={() => (touch.fly = false)} onPointerCancel={() => (touch.fly = false)}>{air && level >= ADULT ? '날기' : air && level >= 3 ? '활공' : '점프'}</button>
              </div>
              {prompt && <button className="prompt btn" onPointerDown={queueInteract}>{prompt}</button>}
            </>
          ) : (
            <>
              {prompt && <div className="prompt key3"><kbd>3</kbd>{prompt}</div>}
              <div className="mkeys3"><span><kbd>1</kbd>공격</span><span className={!down && camo ? 'on' : ''}><kbd>2</kbd>{down ? '다운' : camo ? '은밀 중' : '은밀'}</span></div>
              <Keys keys={[['WASD', level >= ADULT ? '이동' : '이동 (줄기에서는 W·S 로 오르내리기)'], ['Shift', '달리기'], ['Space', level >= ADULT ? '점프 · 공중에서 꾹 누르면 날기' : '점프'], ['드래그', '카메라']]} />
            </>
          )}
        </>
      )}

      {status === 'paused' && book && <Book onClose={() => setBook(false)} />}
      {status === 'paused' && !book && (
        <PauseCard
          name={m ? `${CHAPTERS[m.chapter].split(' · ').pop()} · ${m.title}` : A ? `${codeOf(adv)} · ${A.name.split(' · ').pop()}` : '자유 탐험'} adv={adv} bugs={bugs}
          onResume={resume} onMap={m ? undefined : () => openMap()} onAgain={A ? () => startAdventure(adv) : undefined} onNote={() => setBook(true)} onTitle={() => useGame.setState({ status: 'title' })} onExit={onExit}
        />
      )}

      {status === 'title' && (
        <MantisTitle
          main={main} onMap={() => openMap()} onExit={onExit} muted={muted} onMute={() => setMute(!muted)} credit={CREDIT}
          links={[
            ...(side >= 0 && !(begun && going) ? [{ label: begun ? '이야기 이어하기' : '이야기 시작', onClick: begun ? story : () => start(true) }] : []),
            ...(begun ? [{ label: '이야기 다시 시작', ask: '한 번 더 누르면 다시 시작', onClick: () => start(true) }] : []),
            ...(free ? [{ label: '자유 탐험', onClick: roam }] : []),
          ]}
        />
      )}

      {status === 'cut' && <EndCard onMap={() => openMap()} onResume={resume} />}

      {status === 'map' && (
        <AdventureMap
          stars={world.stars} done={world.done} told={free} to={to} at={from !== 'title' && A && !world.adv.fin ? adv : -1} onStart={startAdventure}
          onResume={from !== 'title' && A && !world.adv.fin ? resume : undefined} onRoam={free ? roam : undefined} onBack={() => useGame.setState({ status: from })}
        />
      )}

      {status === 'clear' && A && clear && <ClearCard adv={adv} bugs={bugs} stars={clear.stars} t={clear.t} slips={clear.slips} opened={clear.opened} next={next} onStart={startAdventure} onMap={() => openMap()} onNext={() => openMap(next)} />}
    </div>
  )
}
