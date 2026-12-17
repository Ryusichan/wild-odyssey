// 사마귀의 도착 화면 (사용자의 시안대로). 별 = 찾은 배지의 수
import { ADVENTURES, BADGES, REGIONS, badgeCount, codeOf } from '../game/level'
import '../clear.css'

const Star = ({ on, i }: { on: boolean; i: number }) => (
  <svg className={on ? 'on' : ''} style={{ animationDelay: `${0.25 + i * 0.25}s` }} viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4-5.7-3.1-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" /></svg>
)
const Lady = () => (
  <svg className="lady" viewBox="3.5 2.5 25 26.5">
    <path className="a" d="M14 7.4c-.4-2-1.4-3-3-3.2M18 7.4c.4-2 1.4-3 3-3.2" /><circle className="k" cx="10.8" cy="4.2" r="1" /><circle className="k" cx="21.2" cy="4.2" r="1" />
    <path className="k" d="M10.8 11.4a5.2 4.9 0 0 1 10.4 0z" /><ellipse className="b" cx="16" cy="18.6" rx="9.2" ry="9" /><path className="l" d="M16 9.8v17.6" />
    {[[12, 14.8], [20, 14.8], [10.4, 20], [21.6, 20], [13, 24], [19, 24]].map(([x, y]) => <circle key={`${x},${y}`} className="k" cx={x} cy={y} r="1.6" />)}
  </svg>
)

/** next = 다음 모험 (마지막이면 없다. 누르면 지도에서 그 자리를 보여 준다), opened = 이번에 처음 도착해서 다음이 열렸다 */
export function ClearCard({ adv, bugs, stars, t, slips, opened, next, onStart, onMap, onNext }: {
  adv: number; bugs: number; stars: number; t: number; slips: number; opened: boolean; next?: number; onStart: (i: number) => void; onMap: () => void; onNext: () => void
}) {
  // 새 지역이 열렸으면 다음 모험 버튼에 그 이름을 함께 적는다
  const region = opened && next !== undefined && codeOf(next).endsWith('-1') ? REGIONS.find((r) => r.stages.includes(next)) : undefined
  return (
    <div className="mc">
      <div className="mcard done" role="dialog" aria-label="모험 완료">
        <button className="mcmap" onClick={onMap} aria-label="모험 지도">
          <svg viewBox="0 0 24 24"><path d="M12.4 7L9 5.8 3 8v12l6-2.2 6 2.2 6-2.2v-5M9 5.8v12M15 13.4V20" /><path d="M17.6 11.6c-2.2-2.4-3.4-4-3.4-5.6a3.4 3.4 0 0 1 6.8 0c0 1.6-1.2 3.2-3.4 5.6z" /><circle cx="17.6" cy="6" r=".9" /></svg>
        </button>
        <span className="mcname">{codeOf(adv)} · {ADVENTURES[adv].name.split(' · ').pop()}</span>
        <h1>{next === undefined ? '마지막 모험 완료!' : '모험 완료!'}</h1>
        <div className="mcstars" role="img" aria-label={`별 ${stars}개`}>{[0, 1, 2].map((i) => <Star key={i} i={i} on={i < stars} />)}</div>
        <h2><span>배지 {badgeCount(bugs)}/3</span></h2>
        <ul>
          {BADGES[adv].map((b, i) => {
            const on = !!(bugs >> i & 1)
            return <li key={b.name} className={on ? 'on' : ''}><i>{on ? <><Lady /><svg className="ok" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" /><path d="M7 12.4l3.4 3.400L17 9.2" /></svg></> : '?'}</i><b>{on ? b.name : '미발견'}</b></li>
          })}
        </ul>
        <p>
          <span><svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="8" /><path d="M12 9.500v4.300l2.4 1.500M9.5 2.500h5M12 2.500v3M18.2 6.200l1.3 1.3" /></svg>{t >= 60 && `${Math.floor(t / 60)}분 `}{t % 60}초</span>
          <span><svg viewBox="0 0 24 24"><path d="M12 2.800c2.4 1.6 5 2.4 8 2.600v6.200c0 4.8-3.2 7.9-8 9.8-4.8-1.9-8-5-8-9.800V5.400c3-.2 5.6-1 8-2.600z" /></svg>위기 {slips}회</span>
        </p>
        <div className="mcrow">
          <button onClick={() => onStart(adv)}>다시 탐험</button>
          <button className="go" onClick={() => (next === undefined ? onMap() : onNext())}>{next === undefined ? '모험 지도' : '다음 모험'}{region && <small>새로 열림 · {region.title}</small>}</button>
        </div>
      </div>
    </div>
  )
}
