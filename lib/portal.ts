import express, { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { settingsSchema } from './validation'
import { db, diskSpace } from './storage'
import { allowedOrigin } from './runtime'
import {
  changes,
  listOrders,
  login,
  revoke,
  session,
  settings,
  updateCustomer,
} from './accounts'
import { destination } from './backup'

export const portal = Router()
portal.use(express.json({ limit: '12kb' }))
portal.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (
    req.method !== 'GET' &&
    (!req.is('application/json') ||
      !allowedOrigin(req.headers.origin, req.headers.host))
  )
    return res.sendStatus(403)
  next()
})
portal.get('/settings', (_, res) => res.json(settings()))
portal.post(
  '/login',
  rateLimit({ windowMs: 15 * 60000, limit: 12, skipSuccessfulRequests: true }),
  async (req, res) => {
    const input = z
      .object({
        admin: z.boolean(),
        code: z.string().max(160),
        password: z.string().max(128),
      })
      .safeParse(req.body)
    if (!input.success) return res.sendStatus(400)
    const { code, password, admin } = input.data
    const token = await login(code, password, admin)
    if (!token) return res.sendStatus(401)
    revoke(session(req.headers.cookie).key)
    res
      .cookie('ohsnap', token, {
        secure:
          req.secure ||
          process.env.NODE_ENV === 'production' ||
          req.get('x-forwarded-proto') === 'https',
        sameSite: 'lax',
        httpOnly: true,
        path: '/',
        maxAge: 8 * 3600000,
      })
      .json({ ok: true })
  },
)
portal.post('/logout', (req, res) => {
  revoke(session(req.headers.cookie).key)
  res.clearCookie('ohsnap', { path: '/' }).json({ ok: true })
})
portal.use((req, res, next) => {
  const { id } = session(req.headers.cookie)
  if (!id) return res.sendStatus(401)
  res.locals.account = id
  next()
})
portal.get('/dashboard', (_, res) => {
  const id = res.locals.account
  res.json({
    admin: id === 'admin',
    orders: listOrders(id),
    settings: settings(),
    freeBytes: id === 'admin' ? diskSpace() : undefined,
    destination: id === 'admin' ? destination : undefined,
  })
})
portal.use((_, res, next) =>
  res.locals.account === 'admin' ? next() : res.sendStatus(403),
)
portal.post('/settings', (req, res) => {
  const data = settingsSchema.safeParse(req.body)
  if (!data.success) return res.sendStatus(400)
  db.prepare('INSERT OR REPLACE INTO preferences VALUES(1,?)').run(
    JSON.stringify(data.data),
  )
  res.json(data.data)
})
portal.post('/customer', async (req, res) => {
  const data = changes.safeParse(req.body)
  if (!data.success) return res.sendStatus(400)
  if (!(await updateCustomer(data.data))) return res.sendStatus(404)
  res.json({ ok: true })
})
