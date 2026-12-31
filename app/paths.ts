import { defaults, packages, type Settings } from '../lib/config'
export const base = import.meta.env.BASE_URL
export const coverPhoto = {
  src: base + 'photos/ceremony.webp',
  srcSet: base + 'photos/preview/cover.webp 768w, ' + base + 'photos/ceremony.webp 1448w',
  sizes: '(max-width: 780px) min(75vw, 488px), (max-width: 1520px) 40vw, 586px',
}
export const staticSite = base !== '/'
export const server = staticSite
  ? (import.meta.env.VITE_APP_URL || '').replace(/\/$/, '')
  : ''
export const offline = staticSite && !server
export const path = (slug = '') => base + slug + (slug && staticSite ? '/' : '')
export const service = (slug: string) =>
  server ? server + '/' + slug : path(slug)
export const config = {
  ...defaults,
  booking: import.meta.env.VITE_CLOUD_BACKEND === 'true' ? false : defaults.booking,
  whatsapp: import.meta.env.VITE_ADMIN_WA || '',
}
export async function loadConfig() {
  if (staticSite) return true
  try {
    const embedded = document.getElementById('ohsnap-settings')?.textContent
    let values: Settings
    if (embedded) {
      values = JSON.parse(embedded)
    } else {
      // Also support independently served builds with the API behind a proxy.
      const res = await fetch('/api/portal/settings', {
        signal: AbortSignal.timeout(import.meta.env.VITE_CLOUD_BACKEND === 'true' ? 8000 : 3500),
      })
      if (!res.ok) return false
      values = await res.json()
    }
    Object.assign(config, values, {
      whatsapp: values.whatsapp || config.whatsapp,
    })
    packages.forEach((p, i) => (p.price = config.prices[i]))
    return true
  } catch {
    return false
  }
}
