import express from 'express'
import { rateLimit } from 'express-rate-limit'
import * as event from './app/api/event/route'
import * as order from './app/api/order/route'
const app = express()
app.disable('x-powered-by')
app.use((_req, res, next) => {
  res.set('Referrer-Policy', 'no-referrer')
  res.set('X-Content-Type-Options', 'nosniff')
  next()
})
app.use(
  '/api',
  rateLimit({ windowMs: 60000, limit: 120 }),
  express.raw({ type: () => true, limit: 13500000 }),
)
for (const [path, api] of Object.entries({ event, order })) {
  app.all('/api/' + path, async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'POST')
      return res.sendStatus(405)
    const request = new Request(
      'http://' + req.headers.host + req.originalUrl,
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
app.use(express.static('dist', { index: 'index.html' }))
app.get(['/demo', '/booking', '/acara'], (_req, res) =>
  res.sendFile('index.html', { root: 'dist' }),
)
app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () =>
  console.log('OH SNAP! ready'),
)
