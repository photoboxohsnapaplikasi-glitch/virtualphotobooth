import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import express from 'express'

test('Serve current public settings and cache compressed build assets independently', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'ohsnap-site-'))
  process.env.DATA_DIR = join(dir, 'data')
  const { site } = await import('../lib/site')
  const { db } = await import('../lib/storage')
  const { defaults } = await import('../lib/config')
  const dist = join(dir, 'dist')
  mkdirSync(join(dist, 'assets'), { recursive: true })
  const code = 'console.log("test");\n'.repeat(100)
  writeFileSync(join(dist, 'index.html'), '<html><head></head><body></body></html>')
  writeFileSync(join(dist, 'assets', 'page-12345678.js'), code)
  const app = express()
  app.use(site(dist))
  const server = app.listen(0, '127.0.0.1')
  t.after(() => {
    server.close()
    db.close()
    rmSync(dir, { recursive: true, force: true })
  })
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = 'http://127.0.0.1:' + address.port

  async function readSettings(path: string) {
    const response = await fetch(base + path)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('cache-control'), 'no-cache')
    const html = await response.text()
    const json = html.match(/id="ohsnap-settings">([^<]+)<\/script>/)
    assert.ok(json)
    return JSON.parse(json[1])
  }
  assert.deepEqual(await readSettings('/'), defaults)
  const current = { ...defaults, title: '$& </script> Test', booking: false }
  db.prepare('INSERT INTO preferences VALUES(1,?)').run(JSON.stringify(current))
  assert.deepEqual(await readSettings('/booking?paket=1'), current)

  const file = base + '/assets/page-12345678.js'
  for (const encoding of ['gzip', 'identity']) {
    const response = await fetch(file, { headers: { 'Accept-Encoding': encoding } })
    assert.equal(response.headers.get('content-encoding'), encoding === 'gzip' ? 'gzip' : null)
    assert.match(response.headers.get('cache-control')!, /immutable/)
    assert.match(response.headers.get('vary')!, /Accept-Encoding/i)
    assert.equal(await response.text(), code)
  }
})
