import { createRoot } from 'react-dom/client'
import Home from './page'
import Demo from './demo/page'
import Book from './booking/page'
import Guest from './acara/page'
import Portal from './portal'
import { base, loadConfig } from './paths'
import './globals.css'
import './flows.css'
import './wedding.css'
const slug = location.pathname.slice(base.length).replace(/\/$/, '')
const Page =
  {
    booking: Book,
    demo: Demo,
    acara: Guest,
    login: Portal,
    admin: Portal,
    dashboard: Portal,
  }[slug] || Home
await loadConfig()
createRoot(document.getElementById('root')!).render(<Page />)
if (location.hash)
  requestAnimationFrame(() =>
    document.getElementById(location.hash.slice(1))?.scrollIntoView(),
  )
