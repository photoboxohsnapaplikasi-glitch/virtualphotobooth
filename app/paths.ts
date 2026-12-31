import { defaults, packages, type Settings } from '../lib/config'
export const base = import.meta.env.BASE_URL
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
  if (staticSite) return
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
      if (!res.ok) return
      values = await res.json()
    }
    Object.assign(config, values, {
      whatsapp: values.whatsapp || config.whatsapp,
    })
    packages.forEach((p, i) => (p.price = config.prices[i]))
  } catch {}
}
