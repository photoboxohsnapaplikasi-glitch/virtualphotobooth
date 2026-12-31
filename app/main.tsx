import { createRoot } from 'react-dom/client'
import { preload } from 'react-dom'
import { base, coverPhoto, loadConfig, server } from './paths'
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
const loadPage = routes.get(slug)
const root = createRoot(document.getElementById('root')!)

async function start() {
  const pending = setTimeout(() => {
    root.render(<p className="boot" role="status">Membuka OhSnap!…</p>)
  }, 300)
  try {
    const settings = loadConfig()
    if (!loadPage) {
      // The album preview and demo can open while the public settings load.
      preload(coverPhoto.src, {
        as: 'image',
        imageSrcSet: coverPhoto.srcSet,
        imageSizes: coverPhoto.sizes,
        fetchPriority: 'high',
      })
      const { default: Home } = await import('./page')
      clearTimeout(pending)
      root.render(<Home settings="pending" />)
      const ready = await settings
      root.render(<Home settings={ready ? 'ready' : 'error'} />)
      return
    }
    const [{ default: Page }, ready] = await Promise.all([loadPage(), settings])
    // Never quote fallback prices or invite a submission if settings failed.
    if (slug === 'booking' && !ready) throw new Error('Booking settings unavailable')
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
