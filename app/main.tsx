import { createRoot } from 'react-dom/client'
import { base, loadConfig, server } from './paths'
import './globals.css'

const slug = location.pathname.slice(base.length).replace(/\/$/, '')
const portal = () => import('./portal')
const routes = new Map([
  ['booking', () => import('./booking/page')],
  ['demo', () => import('./demo/page')],
  ['acara', () => import('./acara/page')],
  ['login', portal],
  ['admin', portal],
  ['dashboard', portal],
])
const loadPage = routes.get(slug) ?? (() => import('./page'))
const root = createRoot(document.getElementById('root')!)

async function start() {
  const pending = setTimeout(() => {
    root.render(<p className="boot" role="status">Membuka OhSnap!…</p>)
  }, 300)
  try {
    const [{ default: Page }] = await Promise.all([loadPage(), loadConfig()])
    root.render(<Page />)
  } catch {
    root.render(
      <main className="boot" role="alert">
        <p>Halaman belum termuat. Periksa koneksimu lalu coba lagi.</p>
        <button className="btn sun" onClick={() => location.reload()}>Muat ulang</button>
      </main>,
    )
  } finally {
    clearTimeout(pending)
  }
}
// Existing Pages links should open the same origin as the session cookies.
if (server && (routes.has(slug) || slug === '')) {
  location.replace(server + '/' + slug + location.search + location.hash)
} else {
  void start()
}
