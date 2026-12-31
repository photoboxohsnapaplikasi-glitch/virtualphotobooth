import { z } from 'zod'

export const live = z.enum(['simulation', 'live'])
  .parse(process.env.BOOKING_MODE || 'simulation') === 'live'
export const origin = process.env.APP_ORIGIN
if (origin && (new URL(origin).origin !== origin || !origin.startsWith('https://')))
  throw Error('APP_ORIGIN harus berupa origin HTTPS tanpa garis miring penutup.')
if (live) {
  z.string().email().parse(process.env.ADMIN_EMAIL)
  z.string().min(10).max(128).parse(process.env.ADMIN_PASSWORD)
  z.string().min(1).parse(process.env.DATA_DIR)
}

export function allowedOrigin(value: string | null | undefined, host: string | undefined) {
  if (!value) return true
  if (origin) return value === origin
  try {
    const url = new URL(value)
    return url.origin === value && url.host === host &&
      (url.protocol === 'https:' || (url.protocol === 'http:' && process.env.NODE_ENV !== 'production'))
  } catch {
    return false
  }
}

export function jakartaDate() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date())
}
