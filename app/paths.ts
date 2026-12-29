import { defaults, packages } from '../lib/config'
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
  whatsapp: import.meta.env.VITE_ADMIN_WA || '',
}
export async function loadConfig() {
  if (staticSite) return
  try {
    const res = await fetch('/api/portal/settings', {
      signal: AbortSignal.timeout(3500),
    })
    if (!res.ok) return
    const values = await res.json()
    Object.assign(config, values, {
      whatsapp: values.whatsapp || config.whatsapp,
    })
    packages.forEach((p, i) => (p.price = config.prices[i]))
  } catch {}
}
