import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './polish.css'
import { pressFx } from './shared/press'

pressFx()

createRoot(document.getElementById('root')!).render(<App />)
