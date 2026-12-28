import { createRoot } from 'react-dom/client'
import Home from './page'
import Demo from './demo/page'
import Book from './booking/page'
import Guest from './acara/page'
import './globals.css'
import './flows.css'
const Page =
  { '/booking': Book, '/demo': Demo, '/acara': Guest }[
    location.pathname.replace(/^\/virtualphotobooth\/docs(?=\/|$)/, '').replace(/\/$/, '')
  ] || Home
createRoot(document.getElementById('root')!).render(<Page />)
if (location.hash)
  requestAnimationFrame(() =>
    document.getElementById(location.hash.slice(1))?.scrollIntoView(),
  )
