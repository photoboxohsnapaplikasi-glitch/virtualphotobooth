import { site } from './lib/site'
import { portal } from './lib/portal'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import * as event from './app/api/event/route'
import * as order from './app/api/order/route'
import { db, diskSpace } from './lib/storage'
import { allowedOrigin } from './lib/runtime'

const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set('Referrer-Policy', 'no-referrer')
  res.set('X-Content-Type-Options', 'nosniff')
  next()
})
if (process.env.RENDER || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
app.get('/healthz', (_, res) => {
  res.set('Cache-Control', 'no-store')
  try {
    db.prepare('SELECT id FROM customers LIMIT 1').get()
    res.json({ ok: true })
  } catch {
    res.status(503).json({ ok: false })
  }
})
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method === 'POST' && !allowedOrigin(req.headers.origin, req.headers.host))
    return res.sendStatus(403)
  next()
})
app.use('/api/portal', portal)
// Guests often share the same venue Wi-Fi. Don't charge media reads against uploads.
app.post('/api/order', rateLimit({ windowMs: 60000, limit: 12 }))
app.post('/api/event', rateLimit({ windowMs: 60000, limit: 120 }))
app.post(['/api/order', '/api/event'], (req, res, next) => {
  if (!req.is('multipart/form-data')) return res.sendStatus(415)
  if (diskSpace() < 64 * 1024 * 1024) return res.status(507).json({ error: true })
  next()
}, express.raw({ type: () => true, limit: 13500000, inflate: false }))
for (const [path, api] of Object.entries({ event, order })) {
  app.all('/api/' + path, async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'POST')
      return res.sendStatus(405)
    const request = new Request(
      req.protocol + '://' + req.headers.host + req.originalUrl,
      {
        method: req.method,
        headers: req.headers as Record<string, string>,
        body: req.method === 'POST' ? req.body : undefined,
      },
    )
    const result = await api[req.method](request)
    res
      .status(result.status)
      .set(Object.fromEntries(result.headers))
      .send(Buffer.from(await result.arrayBuffer()))
  })
}
app.use(site('dist'))
app.use(
  (
    error: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    const status = [400, 413, 415].includes(error.status) ? error.status : 500
    if (status === 500) console.error('Server error', error.code || error.name)
    res
      .status(status)
      .json({ error: true })
  },
)
const server = app.listen(Number(process.env.PORT || 3000), process.env.HOST || '0.0.0.0', () => {
  const address = server.address()
  if (address && typeof address !== 'string') console.log('OH SNAP! ready on', address.port)
})
function shutdown() {
  server.close(() => {
    db.close()
    process.exit(0)
  })
}
process.once('SIGTERM', shutdown)
process.once('SIGINT', shutdown)
