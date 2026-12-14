import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './polish.css'
import { pressFx } from './shared/press'

pressFx()

// 아이폰 사파리는 viewport 의 user-scalable=no 를 무시한다: 빠르게 여러 번 두드리거나 두 손가락을 벌려도 화면이 커지지 않게 막는다
document.addEventListener('gesturestart', (e) => e.preventDefault())
document.addEventListener('gesturechange', (e) => e.preventDefault())
document.addEventListener('dblclick', (e) => e.preventDefault())
let lastTap = 0
document.addEventListener('touchend', (e) => {
  const now = Date.now(), el = e.target as HTMLElement | null
  // 두 번째 두드림의 기본 동작(확대)을 막고, 그 때문에 사라지는 클릭은 직접 일으킨다
  if (now - lastTap < 350 && e.touches.length === 0 && e.cancelable && !el?.closest('input, textarea, select')) { e.preventDefault(); el?.click() }
  lastTap = now
}, { passive: false })

createRoot(document.getElementById('root')!).render(<App />)
