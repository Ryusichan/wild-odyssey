// 사마귀의 첫 화면과 모험 지도 (사용자의 시안대로). 그림에는 글자가 없고, 글·버튼·별·자물쇠는 모두 여기서 그린다
import { useEffect, useRef, useState } from 'react'
import { ADVENTURES, REGIONS, codeOf, nextUp, openAt } from '../game/level'
import '../menu.css'

const img = (n: string) => `${import.meta.env.BASE_URL}mantis/${n}.webp`
type Stars = (number | undefined)[]

const Back = ({ onClick, label }: { onClick: () => void; label: string }) => (
  <button className="mback" onClick={onClick} aria-label={label}><svg viewBox="0 0 24 24"><path d="M14.5 5.5L8 12l6.5 6.5" /></svg></button>
)
const Play = () => <svg className="mplay" viewBox="0 0 24 24"><path d="M7 5.2v13.6L18.5 12z" /></svg>
const Lock = () => <svg className="mlock" viewBox="0 0 24 24"><path d="M7.5 11V7.8a4.5 4.5 0 0 1 9 0V11" /><rect x="4.5" y="10.5" width="15" height="11" rx="3" /><circle cx="12" cy="15.2" r="1.6" /><path className="k" d="M12 15.5v2.4" /></svg>
const Check = () => <svg className="mcheck" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" /><path d="M7 12.4l3.4 3.4L17 9.2" /></svg>
const Star = ({ on }: { on?: boolean }) => <svg className={on ? 'mstar on' : 'mstar'} viewBox="0 0 24 24"><path d="M12 3.4l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9-5.3-2.9-5.3 2.9 1.1-5.9-4.3-4.1 5.9-.8z" /></svg>
const Gear = () => <svg viewBox="0 0 24 24"><path d="M10.2 2h3.6l.6 2.7 1.7.7 2.3-1.5 2.6 2.6-1.5 2.3.7 1.7 2.7.6v3.6l-2.7.6-.7 1.7 1.5 2.3-2.6 2.6-2.3-1.5-1.7.7-.6 2.7h-3.6l-.6-2.7-1.7-.7-2.3 1.5L3 19.3 4.5 17l-.7-1.7L1.1 14.7v-3.6l2.7-.6.7-1.7L3 6.5l2.6-2.6 2.3 1.5 1.7-.7zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z" /></svg>

export interface MainButton { label: string; sub: string; onClick: () => void }

/** 첫 화면: 왼쪽은 사마귀, 오른쪽은 메뉴. links = 아래의 작은 글 버튼들 (ask 가 있으면 한 번 더 물어본다) */
export function MantisTitle({ main, onMap, links, onExit, muted, onMute, credit }: {
  main: MainButton; onMap: () => void; links: { label: string; ask?: string; onClick: () => void }[]
  onExit: () => void; muted: boolean; onMute: () => void; credit: string
}) {
  const [set, setSet] = useState(false), [sure, setSure] = useState('')
  useEffect(() => { if (!sure) return; const id = setTimeout(() => setSure(''), 3500); return () => clearTimeout(id) }, [sure])
  return (
    <div className="mt" style={{ backgroundImage: `url(${img('title')})` }}>
      <Back onClick={onExit} label="게임 선택" />
      <button className="mgear" onClick={() => setSet(true)} aria-label="설정"><Gear /></button>
      <div className="mpanel">
        <h1><span>MANTIS</span><span>ODYSSEY</span></h1>
        <p>작은 생명, 거대한 세상</p>
        <button className="mgo" onClick={main.onClick}><Play /><span><b>{main.label}</b><small>{main.sub}</small></span></button>
        <button className="mmap" onClick={onMap}>
          <svg viewBox="0 0 24 24"><path d="M3 6.6l6-2.4 6 2.4 6-2.4v13.2l-6 2.4-6-2.4-6 2.4zM9 4.2v13.2M15 6.6v13.2" /></svg><span><b>모험 지도</b></span>
        </button>
        <div className="mlinks">
          {links.map((l) => <button key={l.label} className={sure === l.label ? 'warn' : ''} onClick={() => (l.ask && sure !== l.label ? setSure(l.label) : l.onClick())}>{sure === l.label ? l.ask : l.label}</button>)}
        </div>
      </div>
      {set && (
        <div className="mset" onClick={() => setSet(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <h2>설정</h2>
            <button className="mrow" role="switch" aria-checked={!muted} onClick={onMute}>소리<i className={muted ? '' : 'on'} /></button>
            <h3>만든 재료</h3><p>{credit}</p>
            <button className="mclose" onClick={() => setSet(false)}>닫기</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** 지역의 큰 그림 위 스테이지 자리 (그림 너비·높이의 %). 점선 길은 이 자리들을 이어서 그린다 */
const SPOTS: Record<string, [number, number][]> = {
  play: [[17.9, 60.6], [41.7, 46.8], [65.4, 38.0], [54.6, 68.7], [85.8, 48.5]],
  sun: [[14, 72], [31, 73], [45, 58], [63, 48], [84, 32]],
  storm: [[22.1, 59.0], [32.1, 73.0], [50.0, 62.2], [73.3, 59.0], [86.7, 38.0]],
  stream: [[17, 57], [31, 47], [46, 57], [63, 43], [83, 35]],
  city: [[19, 72], [38, 58], [54, 72], [66, 56], [78, 36]],
  night: [[18.8, 75.1], [28.8, 52.5], [47.1, 38.0], [75.0, 73.0], [79.2, 49.0]],
}
/** 자리들을 지나는 부드러운 길 */
const trail = (p: [number, number][]) => p.slice(1).reduce((d, [x, y], i) => {
  const a = p[i], o = p[i - 1] ?? a, n = p[i + 2] ?? [x, y]
  return `${d}C${a[0] + (x - o[0]) / 6} ${a[1] + (y - o[1]) / 6} ${x - (n[0] - a[0]) / 6} ${y - (n[1] - a[1]) / 6} ${x} ${y}`
}, `M${p[0]}`)
/** 점검용: 주소에 ?open 을 붙이면 모든 스테이지가 열린다 */
const OPEN = new URLSearchParams(location.search).has('open')
const ONE: [number, number][] = [[50, 60]]
const ALL = REGIONS.flatMap((r) => r.stages)

/** 길 위의 사마귀: 방금 마친 곳에서 다음 스테이지까지 점선을 따라 걸어가 그 곁에 선다. from 이 없으면 처음부터 곁에 서 있다 */
function Walker({ from, to }: { from?: [number, number][]; to: [number, number] }) {
  const ref = useRef<HTMLImageElement>(null)
  const still = !from || matchMedia('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (still) return
    // 전체 길에서 마지막 마디(방금 마친 곳 → 다음)만 잘라 쓴다
    const n = from!.findIndex((p) => p === to), p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    p.setAttribute('d', `M${from![n - 1]}C${trail(from!).split('C')[n]}`)
    const len = p.getTotalLength(), t0 = performance.now() + 450
    let id = 0
    const tick = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / 1300)), q = p.getPointAtLength(len * k * k * (3 - 2 * k)), el = ref.current
      if (el) { el.style.left = `${q.x}%`; el.style.top = `${q.y - (k > 0 && k < 1 ? Math.abs(Math.sin(k * 19)) * 1.6 : 0)}%` }
      if (k < 1) id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const a = still ? to : from![from!.indexOf(to) - 1]
  return <img ref={ref} className="awalk" src={img('face')} alt="" draggable={false} style={{ left: `${a[0]}%`, top: `${a[1]}%` }} />
}

/** 모험 지도: 왼쪽에서 지역을 고르고, 오른쪽에서 스테이지를 고른 뒤 시작한다. at = 하던 모험 (없으면 -1), to = 도착 화면의 "다음 모험"으로 왔을 때 이어서 갈 스테이지 */
export function AdventureMap({ stars, done, told, at, to, onStart, onResume, onRoam, onBack }: {
  stars: Stars; done: boolean[]; told: boolean; at: number; to?: number; onStart: (i: number) => void; onResume?: () => void; onRoam?: () => void; onBack: () => void
}) {
  const isOpen = (i: number) => OPEN || openAt(i, done, told), next = to ?? (told || done.some(Boolean) ? nextUp(done) : -1)
  const [pick, setPick] = useState(() => (to !== undefined ? to : at >= 0 ? at : next >= 0 ? next : REGIONS[0].stages[0]))
  const region = REGIONS.find((r) => r.stages.includes(pick))!
  const open = isOpen(pick), A = ADVENTURES[pick], going = !!onResume && pick === at
  const got = (list: number[]) => list.reduce((n, i) => n + (stars[i] ?? 0), 0)
  // 지역을 고르면 그 지역에서 지금 할 차례인 스테이지를 짚어 준다
  const enter = (list: number[]) => setPick(list.find((i) => !done[i] && isOpen(i)) ?? list[0])
  const go = () => { if (going) onResume!(); else if (open) onStart(pick) }
  const keys = useRef({ go, onBack }); keys.current = { go, onBack }
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.code === 'Enter' && !(e.target as HTMLElement).closest?.('button')) keys.current.go(); if (e.code === 'Escape') keys.current.onBack() }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])
  const all = SPOTS[region.id]
  // 아직 스테이지가 다섯이 안 되는 지역: 지금 있는 마지막 것이 그 지역의 5번(가장 큰 볼거리)이다
  const spots = all ? region.stages.map((_, n) => all[n === region.stages.length - 1 ? 4 : n]) : ONE
  return (
    <div className="amap">
      <header>
        <Back onClick={onBack} label="뒤로" /><i /><h1>모험 지도</h1>
        {onRoam && <button className="aroam" onClick={onRoam}>자유 탐험</button>}
        <span className="aall">전체 별 <b>{got(ALL)}</b> / {ALL.length * 3}</span>
        <span className="atotal" aria-label={`별 ${got(region.stages)}개`}><Star on />{got(region.stages)} / {region.stages.length * 3}</span>
      </header>
      <nav>
        {REGIONS.map((r) => {
          const ok = isOpen(r.stages[0])
          return (
            <button key={r.id} className={`${r === region ? 'on' : ''}${ok ? '' : ' shut'}`} aria-current={r === region} onClick={() => enter(r.stages)}>
              <img src={img(`th-${r.id}`)} alt="" draggable={false} /><b>{r.name}</b>
              {/* 그 지역의 별을 모두 모으면(스테이지마다 3개) 무당벌레 배지 */}
              {got(r.stages) === r.stages.length * 3 ? <BugIcon /> : ok ? <svg className="mgt" viewBox="0 0 24 24"><path d="M9.5 5.5L16 12l-6.5 6.5" /></svg> : <Lock />}
            </button>
          )
        })}
      </nav>
      <main>
        <div className="ascene" key={region.id}>
          <div className="astage"><img src={img(`map-${region.id}`)} alt="" draggable={false} />
            {spots.length > 1 && <svg className="atrail" viewBox="0 0 100 100" preserveAspectRatio="none"><path d={trail(spots)} /></svg>}
            {region.stages.map((i, n) => {
              const s = stars[i] ?? 0, ok = isOpen(i)
              return (
                <button key={i} className={`anode${done[i] ? ' done' : ''}${ok ? '' : ' shut'}${i === pick ? ' on' : ''}${i === next ? ' next' : ''}`} style={{ left: `${spots[n][0]}%`, top: `${spots[n][1]}%` }} onClick={() => setPick(i)} aria-label={`${codeOf(i)} ${ADVENTURES[i].name}${!ok ? ' 잠김' : done[i] ? ` 도착 완료, 별 ${s}개` : ' 진행 가능'}`}>
                  <i>{n + 1}{!ok ? <Lock /> : done[i] && <Check />}</i>
                  <b>{ADVENTURES[i].name.split(' · ').pop()}</b>
                  {ok && <em>{[0, 1, 2].map((k) => <Star key={k} on={k < s} />)}</em>}
                </button>
              )
            })}
            {to !== undefined && region.stages.includes(to) && <Walker key={to} from={region.stages.indexOf(to) > 0 ? spots : undefined} to={spots[region.stages.indexOf(to)]} />}
          </div>
        </div>
        <div className="ahead"><h2>{region.title}</h2><span>{region.stages.filter((i) => done[i]).length} / {region.stages.length} 완료</span></div>
        <footer>
          <div><b>{pick === to && <em>다음 모험</em>}{A.name}</b><span>{open ? A.goal : pick === REGIONS[0].stages[0] ? '이야기를 끝까지 마치면 열린다' : '앞의 스테이지에서 목적지에 도착하면 열린다'}</span></div>
          <button className="mgo" disabled={!open} onClick={go}>{open ? <Play /> : <Lock />}<b>{going ? '이어하기' : open ? '시작' : '잠김'}</b></button>
        </footer>
      </main>
    </div>
  )
}

/** 무당벌레 배지 그림 (화면 위의 칸, 결과 화면). off = 아직 못 찾은 빈 칸 */
export const BugIcon = ({ off }: { off?: boolean }) => (
  <svg className={off ? 'mbug off' : 'mbug'} viewBox="0 0 32 32">
    <circle className="r" cx="16" cy="16" r="15" /><circle className="c" cx="16" cy="16" r="12.5" />
    <circle className="k" cx="16" cy="9.5" r="4" /><ellipse className="b" cx="16" cy="17.5" rx="7.8" ry="7.3" /><path className="l" d="M16 10.5v14" />
    <circle className="k" cx="12.4" cy="15" r="1.5" /><circle className="k" cx="19.6" cy="15" r="1.5" /><circle className="k" cx="12.8" cy="20" r="1.4" /><circle className="k" cx="19.2" cy="20" r="1.4" />
  </svg>
)
