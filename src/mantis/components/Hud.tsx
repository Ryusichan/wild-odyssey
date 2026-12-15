import { useEffect, useState } from 'react'
import { CHAPTERS, STORY } from '../game/story'
import { useGame } from '../game/store'
import { cam, queueInteract, queueJump, queueStrike, touch } from '../game/input'
import { ADULT, MAX_LV, loadWorld, nextGen, player, world } from '../game/world'
import { clearSave, loadSave } from '../game/save'
import { MAPS, height } from '../game/level'
import { sfx } from '../game/audio'
import { PLAYS, STAGES } from '../game/plays'
import { Keys, Stick, Toast, useTouch } from '../../shared/ui'

function start(fresh: boolean) {
  sfx.unlock()
  if (fresh) clearSave()
  // 점검용: ?m=8 은 그 미션(0부터)에서, ?at=x,z 는 그 자리에서, ?yaw= 는 그 카메라 방향으로 시작한다
  const q = new URLSearchParams(location.search)
  if (q.has('m')) loadWorld(false, { mission: Number(q.get('m')) })
  else loadWorld(fresh)
  useGame.setState({ status: 'playing' })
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
    if (show === 'bird') Object.assign(world.bird, { mode: 'dive', t: 0.2, k: 0.6, tx: player.x + 2, ty: player.y + 1.5, tz: player.z - 2 })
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
        </div>
        <button className="cta" onClick={onClose}>닫기</button>
      </div>
    </div>
  )
}
const ALERT = { car: ['🚗', '차가 온다! 길 밖으로'], step: ['👟', '발이 내려온다! 그림자를 피하자'], seen: ['👀', '들켰다! 풀숲에 숨자'], hand: ['✋', '손이 온다! 옆으로 뛰자'], net: ['🥅', '채집망이다! 그림자 밖으로 달리자'], search: ['❓', '아이가 두리번거린다. 가만히…'], frog: ['🐸', '개구리가 노린다! 멈추지 말고 달리자'], bird: ['🐦', '참새다! 방향을 틀거나 해바라기 곁으로'], fish: ['🐟', '물결이 인다! 배 위에서 비키자'], lizard: ['🦎', '도마뱀이다! 위장해 굳거나 옆으로 비키자'] } as const

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, mission, level, xp, count, camo, alert, prompt, toast, energy, gain, air, gen, free } = useGame()
  const born = () => { touch.x = touch.z = 0; touch.fly = false; useGame.setState({ status: 'born' }) }
  const isTouch = useTouch()
  const m = STORY[mission]
  const saved = loadSave()
  const [book, setBook] = useState(false)
  // 임무 안내는 새 임무가 뜨면 잠깐 펼쳐 보이고, 곧 제목 한 줄로 접힌다 (누르면 다시 펼친다)
  const [mini, setMini] = useState(false)
  useEffect(() => { setMini(false); const id = setTimeout(() => setMini(true), 7000); return () => clearTimeout(id) }, [mission])

  // 주소 끝에 #mantis-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => { if (location.hash.includes('play')) start(false) }, [])

  const pause = () => { touch.x = touch.z = 0; touch.fly = false; useGame.setState({ status: 'paused' }) }
  const resume = () => useGame.setState({ status: 'playing' })
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && (status === 'playing' || status === 'paused')) return status === 'playing' ? pause() : resume()
      if (status === 'playing' || status === 'born' || e.code !== 'Enter') return
      if (status === 'paused' || status === 'cut') resume()
      else start(false)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [status])

  return (
    <div className="hud mantis">
      {status === 'playing' && (
        <>
          <div className={mini ? 'quest mini' : 'quest'} onClick={() => setMini(!mini)}>
            <div className="ribbon">{m ? CHAPTERS[m.chapter] : free ? `${gen}세대 · ${MAPS[world.home].name}` : '자유 탐험'}</div>
            <div className="panel">
              {m ? <><b>{m.title}</b><span>{m.text}</span></> : free ? (level >= ADULT ? <><b>알집 만들기</b><span>다 자랐다. 높은 줄기나 가지 꼭대기에 올라 알집을 만들면 다음 세대로 이어진다</span></> : <><b>먹고 자라기</b><span>먹이를 잡아 경험치를 채우고, 줄기에 오르거나 잎 뒤에 매달려 허물을 벗자</span></>) : <><b>다시 찾아온 봄</b><span>정원에서 낙원까지, 지나온 길을 마음껏 날아다녀 보자</span></>}
            </div>
            <div className="chips">
              <span className="chip lv pop" key={`lv${level}`} style={{ '--xp': xp } as React.CSSProperties}><i>🌱</i><small>Lv.</small>{level}</span>
              {gain && <span className="gain" key={gain.id}>+{gain.n}</span>}
              {xp >= 1 && level < (free ? ADULT : MAX_LV) && <span className="chip pop" key="molt"><i>🍃</i>오르거나 매달려 허물 벗기</span>}
              {!m && !free && <span className="chip pop go" key="gen" onClick={(e) => { e.stopPropagation(); born() }}><i>🥚</i>다음 세대로</span>}
              {m?.goal.type === 'EAT' && <span className="chip pop" key={count}><i>{m.goal.bug === 'fly' ? '🪰' : m.goal.bug === 'hopper' ? '🦗' : m.goal.bug === 'moth' ? '🦋' : '🐛'}</i>{count}<small>/{m.goal.count}</small></span>}
              {m?.goal.type === 'COUNT' && <span className="chip pop" key={count}><i>{m.goal.icon}</i>{count}<small>/{m.goal.count}</small></span>}
              {level >= ADULT && energy < 1 && <span className={energy < 0.2 ? 'chip warn' : 'chip'}><i>⚡</i>{Math.round(energy * 100)}<small>%</small></span>}
              {alert && <span className={alert === 'search' ? 'chip pop' : 'chip warn pop'} key={alert}><i>{ALERT[alert][0]}</i>{ALERT[alert][1]}</span>}
            </div>
          </div>
          <button className="exit" onClick={pause} aria-label="메뉴">☰</button>
          <Toast toast={toast} />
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
            <small>{m ? `${CHAPTERS[m.chapter]} · ${m.title}` : free ? `${gen}세대 · ${MAPS[world.home].name}` : '자유 탐험'}</small>
            <h1 className="small">잠깐 멈춤</h1>
            <button className="pick-go" onClick={resume}><i>▶</i><b>계속하기</b></button>
            <div className="pause-row">
              <button onClick={() => setBook(true)}><i>📖</i>관찰 노트</button>
              <button onClick={() => useGame.setState({ status: 'title' })}><i>🌱</i>처음 화면</button>
              <button onClick={onExit}><i>🏠</i>게임 선택</button>
            </div>
            <details className="pick-credit"><summary>만든 재료</summary>
              <p className="credit">모델: 새 carbofos · 아이 Bhushan · 도마뱀 Necrobotany, AlicePandaArt (CC BY 4.0, Sketchfab) — 날갯짓과 색, 움직임을 더해 사용. 사마귀와 나머지는 직접 만듦.</p>
            </details>
          </div>
        </div>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card">
            <small className="eyebrow">WILD ODYSSEY · 03</small>
            <h1>MANTIS ODYSSEY</h1>
            <p className="sub">작은 풀잎 위에서 태어나, 거대한 세상을 지나</p>
            <ul>
              <li>풀줄기와 꽃을 <b>타고 오르고</b>, 꽃에서 꽃으로 건너뛴다</li>
              <li>가만히 기다렸다가 <b>앞발로 낚아챈다</b></li>
              <li>거인 같은 아이가 오면 풀숲에서 <b>은밀</b> 자세로 숨고, 손과 채집망을 피한다</li>
              <li>허물을 벗으며 자라, 마침내 <b>날개</b>를 펴고 난다</li>
            </ul>
            <div className="row">
              {saved && saved.mission > 0 && <button className="cta" onClick={() => start(false)}>이어하기</button>}
              <button className={saved && saved.mission > 0 ? 'cta ghost' : 'cta'} onClick={() => start(true)}>처음부터</button>
              <button className="cta ghost" onClick={onExit}>게임 선택</button>
            </div>
          </div>
        </div>
      )}

      {status === 'cut' && (
        <div className="overlay">
          <div className="card seq">
            <small className="eyebrow">MANTIS ODYSSEY</small>
            <h1 className="small">다시 찾아온 봄</h1>
            <p className="sub">작은 풀잎 위에서 태어나, 거인들의 공원과 비 내리는 정글을 지나, 날개를 펴고 여기까지 왔습니다.</p>
            <p className="sub">그리고 봄, 알집에서 새 생명들이 첫걸음을 뗍니다. 세상은 여전히 크고, 모험은 다시 시작됩니다.</p>
            <div className="row">
              <button className="cta" onClick={born}>다음 세대로</button>
              <button className="cta ghost" onClick={resume}>계속 돌아다니기</button>
            </div>
          </div>
        </div>
      )}

      {status === 'born' && (
        <div className="overlay">
          <div className="card seq born">
            <small className="eyebrow">{gen + 1}세대</small>
            <h1 className="small">어디에서 태어날까</h1>
            <p className="sub">갓 태어난 작은 사마귀로 다시 시작한다. 미션 없이 먹고 자라, 성충이 되어 알집을 만들면 또 다음 세대로 이어진다.</p>
            <div className="maps">
              {MAPS.map((mp, i) => (i <= gen ? (
                <button key={mp.name} onClick={() => nextGen(i)}><i>{mp.icon}</i><b>{mp.name}</b><span>{mp.text}</span></button>
              ) : (
                <button key={mp.name} disabled><i>🔒</i><b>{mp.name}</b><span>{i}세대를 마치면 열린다</span></button>
              )))}
            </div>
            {!world.egg || !free ? <button className="cta ghost" onClick={resume}>돌아가기</button> : null}
          </div>
        </div>
      )}
    </div>
  )
}
