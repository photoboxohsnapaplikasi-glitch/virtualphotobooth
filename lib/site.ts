import express from 'express'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { settings } from './accounts'

// Only Vite's content-hashed assets are immutable. HTML, settings and guest
// media must keep their own cache policies.
export function site(directory: string) {
  const router = express.Router()
  const html = readFileSync(join(directory, 'index.html'), 'utf8')
  const compressed = new Map<string, Buffer>()
  const assets = join(directory, 'assets')
  for (const name of readdirSync(assets)) {
    if (!/\.(js|css)$/.test(name)) continue
    const data = readFileSync(join(assets, name))
    if (data.length >= 1024) compressed.set('/' + name, gzipSync(data))
  }

  router.use('/assets', (req, res, next) => {
    const body = compressed.get(req.path)
    if (!body || !['GET', 'HEAD'].includes(req.method)) return next()
    res.vary('Accept-Encoding')
    if (req.headers.range || req.acceptsEncodings('gzip', 'identity') !== 'gzip')
      return next()
    res.set('Cache-Control', 'public, max-age=31536000, immutable')
    res.set('Content-Encoding', 'gzip')
    res.type(req.path.endsWith('.css') ? 'css' : 'js').send(body)
  }, express.static(assets, { immutable: true, maxAge: '1y', index: false }))

  router.get(
    ['/', '/index.html', '/demo', '/booking', '/acara', '/login', '/admin', '/dashboard'],
    (_req, res) => {
      // Escape markup and use a callback so user-entered dollar signs stay literal.
      const data = JSON.stringify(settings()).replace(/</g, '\\u003c')
      res.set('Cache-Control', 'no-cache').send(
        html.replace('</head>', () =>
          `<script type="application/json" id="ohsnap-settings">${data}</script></head>`,
        ),
      )
    },
  )
  router.use(express.static(directory))
  return router
}
