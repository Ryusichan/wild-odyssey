import { useEffect } from 'react'
import { useGame } from '../game/store'
import { CHAPTERS, STORY } from '../game/story'
import { announce, continueStory, loadWorld, player, world } from '../game/world'
import { TREES } from '../game/level'
import { height } from '../game/terrain'
import { cam, queueInteract, queueJump, queueRoar, queueSwipe, touch } from '../game/input'
import { clearSave, loadSave } from '../game/save'
import { sfx } from '../game/audio'
import { Keys, Stick, Toast, useTouch, usePeek } from '../../shared/ui'

function start(fresh: boolean) {
  sfx.unlock()
  if (fresh) clearSave()
  // 점검용: ?m=4 는 그 미션(0부터)에서, &fat=40 은 겨울 준비 40%로 시작한다. ?cheer 는 계속 기뻐한다.
  const dbg = new URLSearchParams(location.search)
  if (dbg.has('m')) loadWorld(false, { mission: Number(dbg.get('m')), fat: Number(dbg.get('fat')) || 0, level: Number(dbg.get('lv')) || undefined })
  else loadWorld(fresh)
  if (dbg.has('cheer')) setInterval(() => (player.cheer = 1), 200)
  useGame.setState({ status: 'playing' })
  announce()
  // 개발·점검용: 주소에 ?at=x,z 를 붙이면 그 자리에서 시작한다
  const at = new URLSearchParams(location.search).get('at')?.split(',').map(Number)
  if (at?.length === 2 && at.every(Number.isFinite)) Object.assign(player, { x: at[0], z: at[1], y: height(at[0], at[1]) })
  // ?yaw=라디안 으로 카메라 방향을 정한다 (옆모습 점검용)
  const yaw = Number(new URLSearchParams(location.search).get('yaw'))
  if (yaw) { cam.yaw = cam.moveYaw = yaw; cam.lastInput = 1e9 }
  const q = new URLSearchParams(location.search)
  if (q.has('walk')) touch.z = -0.6
  if (q.has('run')) touch.z = -1
  // ?move=x,z 로 조이스틱을 고정한다 (옆·앞모습 점검용)
  const mv = q.get('move')?.split(',').map(Number)
  if (mv?.length === 2) { touch.x = mv[0]; touch.z = mv[1] }
  // ?mark 는 곰에게서 가장 가까운 큰 나무에 영역 표시를 남긴다 (자국 모양 점검용)
  if (q.has('mark')) {
    const t = [...TREES].filter((k) => k.s >= 0.9).sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0]
    const dx = player.x - t.x, dz = player.z - t.z, d = Math.hypot(dx, dz) || 1
    world.marks.push({ x: t.x + (dx / d) * 0.34 * t.s, y: height(t.x, t.z) + 1.4, z: t.z + (dz / d) * 0.34 * t.s, ry: Math.atan2(dx, dz) })
  }
  // ?roar 는 계속 포효시킨다 (일어선 자세 점검용)
  if (q.has('roar')) setInterval(queueRoar, 300)
}

const FOOD = { berry: '🍒', salmon: '🐟', honey: '🍯', meat: '🍖', grub: '🐛' }

function TouchControls({ prompt, scent }: { prompt: string; scent: boolean }) {
  return (
    <>
      <Stick onMove={(x, z) => { touch.x = x; touch.z = z }} />
      <div className="pad">
        <button className="act c1" onPointerDown={queueRoar}>포효</button>
        <button className={scent ? 'act c2 on' : 'act c2'} onPointerDown={() => (touch.scent = !touch.scent)}>냄새</button>
        <button className="act c3" onPointerDown={queueSwipe}>앞발</button>
        <button
          className="act main"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); touch.jump = true; queueJump() }}
          onPointerUp={() => (touch.jump = false)}
          onPointerCancel={() => (touch.jump = false)}
        >
          점프
        </button>
      </div>
      {prompt && <button className="prompt btn" onPointerDown={queueInteract}>{prompt}</button>}
    </>
  )
}

export function Hud({ onExit }: { onExit: () => void }) {
  const { status, cut, mission, fat, eaten, grown, level, xp, prompt, scent, toast } = useGame()
  const isTouch = useTouch()
  const m = STORY[mission]
  const [peek, togglePeek] = usePeek(`${status}:${mission}`)
  const saved = loadSave()

  // 주소 끝에 #grizzly-play 를 붙이면 타이틀을 건너뛴다
  useEffect(() => {
    if (location.hash.includes('play')) start(false)
  }, [])

  useEffect(() => {
    if (status === 'playing') return
    const on = (e: KeyboardEvent) => {
      if (e.code !== 'Enter') return
      if (status === 'cut') continueStory()
      else start(false)
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [status])

  return (
    <div className={scent ? 'hud scenting' : 'hud'}>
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
                  <b>숲은 이제 네 것이다</b>
                  <span>마음껏 돌아다녀 보자</span>
                </>
              )}
            </div>
            {/* 숫자만 짧게: 먹기 미션은 1/3, 겨울 준비는 막대(그 미션일 때만) 또는 % 칩 */}
            <div className="chips">
              {/* 성장 레벨: 먹고 사냥할수록 둘레의 띠가 차오른다 */}
              <span className="chip lv pop" key={`lv${level}`} style={{ '--xp': xp } as React.CSSProperties}><i>🐾</i><small>Lv.</small>{level}</span>
              {m?.goal.type === 'EAT' && <span className="chip pop" key={eaten}><i>{FOOD[m.goal.food]}</i>{eaten}<small>/{m.goal.count}</small></span>}
              {m?.goal.type === 'COUNT' && <span className="chip pop" key={eaten}><i>{m.goal.icon}</i>{eaten}<small>/{m.goal.count}</small></span>}
              {m?.goal.type === 'KINDS' && <span className="chip pop" key={eaten}><i>🍽</i>{eaten}<small>/{m.goal.count}가지</small></span>}
              {!grown && m?.goal.type === 'FAT' && (
                <div className="meter food">
                  <i style={{ width: `${fat}%` }} />
                  <em>🍯 겨울 준비 {Math.round(fat)}%</em>
                </div>
              )}
              {!grown && m?.goal.type !== 'FAT' && fat > 0 && <span className="chip pop" key={`f${Math.round(fat)}`}><i>🍯</i>{Math.round(fat)}<small>%</small></span>}
            </div>
          </div>
          <button className="exit" onClick={onExit} aria-label="게임 선택">☰</button>
          <Toast toast={toast} />
          {isTouch ? (
            <TouchControls prompt={prompt} scent={scent} />
          ) : (
            <>
              {prompt && <div className="prompt"><kbd>E</kbd>{prompt}</div>}
              <Keys keys={[['WASD', '이동'], ['Shift', '달리기'], ['Space', '점프'], ['Q', '냄새 맡기'], ['E', '먹기'], ['F', '앞발'], ['R', '포효'], ['드래그', '카메라']]} />
            </>
          )}
        </>
      )}

      {status === 'title' && (
        <div className="overlay">
          <div className="card">
            <small className="eyebrow">WILD ODYSSEY · 01</small>
            <h1>GRIZZLY</h1>
            <p className="sub">작은 생명으로 태어나, 야생의 전설이 되기까지</p>
            <ul>
              <li>엄마 곰을 따라 숲을 배우고, <b>냄새</b>로 먹이를 찾는다</li>
              <li>겨울이 오기 전에 배를 채우고 <b>첫 동면</b>에 든다</li>
              <li>봄에 깨어나면 몸이 자라 있다. <b>같은 숲이 달라 보인다</b></li>
            </ul>
            <div className="row">
              {saved && saved.mission > 0 && <button className="cta" onClick={() => start(false)}>이어하기</button>}
              <button className={saved && saved.mission > 0 ? 'cta ghost' : 'cta'} onClick={() => start(true)}>처음부터</button>
              <button className="cta ghost" onClick={onExit}>게임 선택</button>
            </div>
            <p className="credit">모델: 늑대·사슴 Quaternius (CC0) · 푸두·사향쥐·참새·도마뱀붙이 Omabuarts Studio · 여우 Pandaaaaaaaa · 토끼 Abdisabiruk · 물고기 kharalos · 오리 Poly by Google · 닭 jeremy (CC BY) — 손질해서 사용. 곰은 직접 만듦.</p>
          </div>
        </div>
      )}

      {status === 'cut' && cut === 'winter' && (
        <div className="overlay dark">
          {/* 긴 잠: 눈이 쌓이고, 낮과 밤이 지나가고, 눈이 녹아 꽃이 핀다. 한 줄씩 차례로 나타난다 */}
          <div className="card night seq">
            <small className="eyebrow">첫 번째 겨울</small>
            <h1>긴 꿈</h1>
            <p className="sub">❄ 눈이 동굴 입구를 덮고, 숲이 조용해진다.</p>
            <p className="sub">🌙 엄마 곁에서 깊이 잠든 사이, 낮과 밤이 수없이 지나간다.</p>
            <p className="sub">🌱 눈이 녹아 흐르고, 언 땅에서 새싹이 올라온다.</p>
            <p className="sub">🌸 꽃 냄새가 동굴 안까지 들어온다. 몸이 훌쩍 자랐다.</p>
            <button className="cta" onClick={continueStory}>봄에 눈을 뜬다</button>
          </div>
        </div>
      )}

      {status === 'cut' && cut === 'ending' && (
        <div className="overlay">
          <div className="card seq">
            <small className="eyebrow">야생의 전설</small>
            <h1>이곳은 나의 숲</h1>
            <p className="sub">처음에는 모든 것이 크고 두려웠습니다.</p>
            <p className="sub">엄마를 따라 걷던 오솔길, 나비를 쫓던 언덕, 떠내려가던 강.</p>
            <p className="sub">하지만 이제 이곳은 당신의 숲입니다.<br />그리고 새로운 이야기가 시작됩니다.</p>
            <button className="cta" onClick={continueStory}>숲으로 돌아가기</button>
          </div>
        </div>
      )}
    </div>
  )
}
