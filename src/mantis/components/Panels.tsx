// 멈춤 메뉴, 관찰 노트, 이야기의 끝. 도착 화면(Clear.tsx)과 같은 카드를 쓴다
import { useState, type ReactNode } from 'react'
import { CHAPTERS, STORY } from '../game/story'
import { ADVENTURES, BADGES, badgeCount } from '../game/level'
import { PLAYS, STAGES } from '../game/plays'
import { world } from '../game/world'
import { BugIcon } from './Menu'
import '../clear.css'
import '../form.css'

const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24"><path d={d} /></svg>
const MAP = 'M3 6.6l6-2.4 6 2.4 6-2.4v13.2l-6 2.4-6-2.4-6 2.4zM9 4.2v13.2M15 6.6v13.2'
const AGAIN = 'M5.2 9.5a7.5 7.5 0 1 1-.6 4.5M4.6 4.8v5h5'
const NOTE = 'M12 6.5C10 5 7 4.5 3.5 4.8v13.4c3.5-.3 6.5.2 8.5 1.7 2-1.5 5-2 8.5-1.7V4.8C17 4.5 14 5 12 6.5zM12 6.5v13.4'
const SPROUT = 'M12 20.5v-9M12 12.5C12 8.5 9 6 4 6c0 4.5 3 6.5 8 6.5zM12 10.5c0-4 2.8-6.5 8-6.5 0 4.5-3 6.5-8 6.5z'
const HOME = 'M4 11.5L12 4.5l8 7M6.2 10v9.5h11.6V10M10 19.5v-5h4v5'

/** 멈춤 메뉴. adv = 하는 모험 (이야기나 자유 탐험이면 -1) */
export function PauseCard({ name, adv, bugs, onResume, onMap, onAgain, onNote, onTitle, onExit }: {
  name: string; adv: number; bugs: number; onResume: () => void; onMap?: () => void; onAgain?: () => void; onNote: () => void; onTitle: () => void; onExit: () => void
}) {
  const [hint, setHint] = useState(false)
  const left = adv >= 0 && badgeCount(bugs) < 3
  const Small = ({ d, onClick, children }: { d: string; onClick: () => void; children: ReactNode }) => <button onClick={onClick}><Ico d={d} />{children}</button>
  return (
    <div className="mc" onClick={onResume}>
      <div className="mcard mpause" role="dialog" aria-label="잠깐 멈춤" onClick={(e) => e.stopPropagation()}>
        <span className="mcname">{name}</span>
        <h1>잠깐 멈춤</h1>
        {adv >= 0 && (
          <div className="mbadges">
            {/* 힌트는 누르면 넓은 범위만 알려 준다 (써도 별은 줄지 않는다) */}
            {BADGES[adv].map((b, i) => { const on = !!(bugs >> i & 1); return <span key={b.name} className={on ? 'on' : ''}><BugIcon off={!on} />{on ? b.name : hint ? b.hint : '미발견'}</span> })}
          </div>
        )}
        {left && !hint && <button className="mhint" onClick={() => setHint(true)}>배지 힌트 보기</button>}
        <div className={onMap ? 'mcrow' : 'mcrow one'}>
          {onMap && <button onClick={onMap}><span><Ico d={MAP} />모험 지도</span></button>}
          <button className="go" onClick={onResume}><span><svg className="f" viewBox="0 0 24 24"><path d="M7 5.2v13.6L18.5 12z" /></svg>계속하기</span></button>
        </div>
        <div className="msmall">
          {onAgain && <Small d={AGAIN} onClick={onAgain}>다시 시작</Small>}
          <Small d={NOTE} onClick={onNote}>관찰 노트</Small>
          <Small d={SPROUT} onClick={onTitle}>처음 화면</Small>
          <Small d={HOME} onClick={onExit}>게임 선택</Small>
        </div>
      </div>
    </div>
  )
}

const SEEN: [string, string, string][] = [['aphid', '🐛', '진딧물'], ['fly', '🪰', '파리'], ['butterfly', '🦋', '나비'], ['bee', '🐝', '꿀벌'], ['ant', '🐜', '개미'], ['frog', '🐸', '개구리'], ['hopper', '🦗', '메뚜기'], ['sparrow', '🐦', '참새'], ['lizard', '🦎', '도마뱀'], ['fish', '🐟', '물고기'], ['firefly', '✨', '반딧불이'], ['cricket', '🎵', '귀뚜라미'], ['spider', '🕷️', '거미'], ['moth', '🌙', '나방']]

/** 관찰 노트: 찾아낸 놀이, 만난 곤충과 동물, 성장 앨범, 모험 기록. 열 때의 값을 보여 준다 */
export function Book({ onClose }: { onClose: () => void }) {
  const done = Math.min(world.mission, STORY.length)
  const Part = ({ title, n, children }: { title: string; n?: string; children: ReactNode }) => <section><h3>{title}{n && <small>{n}</small>}</h3><div>{children}</div></section>
  const Mark = ({ on = true, icon, children }: { on?: boolean; icon: ReactNode; children: ReactNode }) => <span className={on ? 'on' : ''}><i>{on ? icon : '?'}</i>{children}</span>
  return (
    <div className="mc" onClick={onClose}>
      <div className="mcard mnote" role="dialog" aria-label="관찰 노트" onClick={(e) => e.stopPropagation()}>
        <header><h1>관찰 노트</h1><button className="mcmap" onClick={onClose} aria-label="닫기"><Ico d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></button></header>
        <main>
          <Part title="찾아낸 놀이" n={`${PLAYS.filter(([k]) => world.plays.includes(k)).length}/${PLAYS.length}`}>
            {PLAYS.map(([k, icon, name, how]) => { const on = world.plays.includes(k); return <Mark key={k} on={on} icon={icon}>{on ? name : how}</Mark> })}
          </Part>
          <Part title="만난 곤충과 동물" n={`${SEEN.filter(([k]) => world.seen.includes(k)).length}/${SEEN.length}`}>
            {SEEN.map(([k, icon, name]) => { const on = world.seen.includes(k); return <Mark key={k} on={on} icon={icon}>{on ? name : '아직 몰라요'}</Mark> })}
          </Part>
          <Part title="성장 앨범" n={`Lv.${world.level}`}>
            {STAGES.map((name, i) => <Mark key={name} on={i < world.level} icon={i + 1}>{i < world.level ? name : '아직 몰라요'}</Mark>)}
          </Part>
          <Part title="모험 기록">
            <Mark icon="📖">이야기 {done}/{STORY.length}</Mark>
            <Mark icon="🗺️">{CHAPTERS[STORY[Math.min(world.mission, STORY.length - 1)].chapter]}</Mark>
            <Mark icon="✋">잡혔다 빠져나온 횟수 {world.caught}</Mark>
            {world.mission >= STORY.length && <Mark icon="⭐">모험의 별 {world.stars.reduce((a, b) => a + (b ?? 0), 0)}/{ADVENTURES.length * 3}</Mark>}
          </Part>
        </main>
      </div>
    </div>
  )
}

/** 이야기의 끝: 모험 지도가 열린다 */
export function EndCard({ onMap, onResume }: { onMap: () => void; onResume: () => void }) {
  return (
    <div className="mc">
      <div className="mcard mend" role="dialog" aria-label="다시 찾아온 봄">
        <span className="mcname">이야기 완료</span>
        <h1>다시 찾아온 봄</h1>
        <p>작은 풀잎 위에서 태어나, 거인들의 공원과 비 내리는 정글을 지나, 날개를 펴고 여기까지 왔습니다.</p>
        <p>이제 다 자란 사마귀 앞에 더 큰 세상이 열립니다. 목표는 하나, 가는 길은 마음대로.</p>
        <div className="mcrow"><button onClick={onResume}>계속 돌아다니기</button><button className="go" onClick={onMap}>거대한 세상으로</button></div>
      </div>
    </div>
  )
}
