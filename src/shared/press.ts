// 터치 버튼 눌림 효과.
// 손가락으로 짧게 톡 치면 :active가 한 프레임도 안 보이고 지나가므로,
// 눌린 모습(.hit)을 최소 시간만큼 붙잡아 두고 퍼지는 고리(.pop)와 짧은 진동을 더한다.
import { uiClick } from './sound'

const MIN = 130
const held = new Map<number, { el: HTMLElement; at: number }>()

function down(e: PointerEvent) {
  // 화면 버튼 소리: 게임 동작 버튼(.act)은 저마다 소리가 있으니 뺀다
  if ((e.target as HTMLElement | null)?.closest?.('.cta, .stage, .exit, .prompt.btn, .mt button, .amap button')) uiClick()
  const el = (e.target as HTMLElement | null)?.closest?.<HTMLElement>('.act, .exit, .prompt')
  if (!el) return
  held.set(e.pointerId, { el, at: performance.now() })
  el.classList.add('hit')
  el.classList.remove('pop')
  void el.offsetWidth // 고리 애니메이션을 처음부터 다시
  el.classList.add('pop')
  if (e.pointerType === 'touch') navigator.vibrate?.(8)
}

function up(e: PointerEvent) {
  const h = held.get(e.pointerId)
  if (!h) return
  held.delete(e.pointerId)
  const wait = Math.max(0, MIN - (performance.now() - h.at))
  setTimeout(() => {
    for (const o of held.values()) if (o.el === h.el) return // 다른 손가락이 아직 누르고 있다
    h.el.classList.remove('hit')
  }, wait)
}

export function pressFx() {
  addEventListener('pointerdown', down, true)
  addEventListener('pointerup', up, true)
  addEventListener('pointercancel', up, true)
  // 확인용 ?press: 점프 버튼을 눌린 모습으로 붙잡아 둔다 (화면 캡처용)
  if (location.search.includes('press')) setInterval(() => document.querySelector('.act.main')?.classList.add('hit'), 300)
}
