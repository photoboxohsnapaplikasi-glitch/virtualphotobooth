import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

test('Booking, confirmation, private media, restart and snapshot restore over HTTP', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'ohsnap-http-'))
  mkdirSync(join(dir, 'dist/assets'), { recursive: true })
  writeFileSync(join(dir, 'dist/index.html'), '<html><head></head></html>')
  const env = {
    PATH: process.env.PATH, HOST: '127.0.0.1', PORT: '0', BOOKING_MODE: 'live',
    ADMIN_PASSWORD: crypto.randomUUID(), ADMIN_EMAIL: 'admin@example.test',
    DATA_DIR: join(dir, 'data'), BACKUP_DIR: join(dir, 'backups'),
    NODE_ENV: 'production', APP_ORIGIN: 'https://booth.example.test',
  }
  let base = ''
  let child: ReturnType<typeof spawn> | undefined
  async function stop() {
    if (!child || child.exitCode !== null || child.signalCode) return
    const exit = once(child, 'exit')
    child.kill()
    await exit
  }
  t.after(async () => {
    await stop()
    rmSync(dir, { recursive: true, force: true })
  })
  async function start() {
    child = spawn(process.execPath, ['--import', import.meta.resolve('tsx'), resolve('server.ts')],
      { cwd: dir, env, stdio: ['ignore', 'pipe', 'inherit'] })
    for await (const line of child.stdout!) {
      const port = /ready on (\d+)/.exec(String(line))?.[1]
      if (!port) continue
      base = 'http://127.0.0.1:' + port
      return
    }
    throw Error('Server did not start')
  }
  const get = (path: string, cookie = '') => fetch(base + path, { headers: { cookie } })
  const post = (path: string, data: object, cookie = '', origin = env.APP_ORIGIN) => {
    const headers = new Headers({ cookie, origin })
    if (!(data instanceof FormData)) headers.set('Content-Type', 'application/json')
    return fetch(base + path, {
      method: 'POST', headers, body: data instanceof FormData ? data : JSON.stringify(data),
    })
  }
  const cookie = (r: Response) => r.headers.get('set-cookie')!.split(';')[0]
  const login = (code: string, password: string, admin = false) =>
    post('/api/portal/login', { code, password, admin })
  await start()
  assert.equal((await get('/healthz')).status, 200)
  assert.equal((await get('/api/portal/dashboard')).status, 401)
  assert.equal((await post('/api/portal/login', {}, '', 'null')).status, 403)
  assert.equal((await post('/api/portal/login', {}, '', 'https://other.example')).status, 403)
  const admin = cookie(await login(env.ADMIN_EMAIL, env.ADMIN_PASSWORD, true))
  const password = crypto.randomUUID()
  const order = {
    name: 'QA', phone: '08123456789', email: 'test@example.test', address: 'Kediri',
    kind: 'Ulang tahun', first: 'Test', nick: 'QA', second: '', otherNick: '',
    place: 'Kediri', date: '2099-12-01', theme: 'Mint', colors: ['#112233','#ffffff','#000000'],
    note: '', pack: 1, agreement: true,
  }
  const image = new Blob([Uint8Array.of(255,216,255,217)], { type: 'image/jpeg' })
  const form = new FormData()
  form.set('image', image)
  form.set('data', JSON.stringify(order))
  form.set('password', password)
  form.set('requestId', crypto.randomUUID())
  form.set('mode', 'live')
  form.set('price', '10')
  assert.equal((await post('/api/order', form)).status, 409)
  form.set('price', '275000')
  form.set('data', JSON.stringify({ ...order, date: '2001-01-01' }))
  assert.equal((await post('/api/order', form)).status, 422)
  form.set('data', JSON.stringify(order))
  const responses = await Promise.all([post('/api/order', form), post('/api/order', form)])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 201])
  const [record, retry] = await Promise.all(responses.map(r => r.json()))
  assert.equal(record.id, retry.id)
  assert.equal(record.privateAlbum, true)
  assert.equal(record.status, 'Menunggu')
  assert.equal(record.price, 275000)
  assert.match(responses[0].headers.get('set-cookie')!, /HttpOnly.*Secure/)
  const owner = cookie(responses[0])
  const id = record.id
  const url = '/api/event?id=' + record.event
  const proof = new FormData()
  proof.set('id', id)
  proof.set('image', image)
  assert.equal((await post('/api/order', proof)).status, 403)
  assert.equal((await post('/api/order', proof, owner)).status, 200)
  const guest = new FormData()
  guest.set('id', record.event)
  guest.set('type', 'Foto')
  guest.set('file', image)
  assert.equal((await post('/api/event', guest)).status, 409)
  const change = { id, status: 'Dikonfirmasi', paid: 150000 }
  assert.equal((await post('/api/portal/customer', change, owner)).status, 403)
  assert.equal((await post('/api/portal/customer', change, admin)).status, 200)
  const uploaded = await post('/api/event', guest)
  assert.equal(uploaded.status, 201)
  const file = url + '&file=' + (await uploaded.json()).key
  assert.equal((await get(file)).status, 403)
  assert.equal((await get(url)).headers.get('cache-control'), 'no-store')
  const locked = await (await get(url)).json()
  assert.equal(locked.album.bookingId, undefined)
  assert.equal(locked.album.closed, false)
  assert.deepEqual(locked.entries, [])
  assert.equal((await post('/api/portal/customer', { id, status: 'Selesai' }, admin)).status, 200)
  assert.equal((await post('/api/event', guest)).status, 409)
  const snapshot = execFileSync(process.execPath, ['scripts/backup.mjs'], { env }).toString().trim()
  await stop()
  await start()
  const invoice = await (await get('/api/order?id=' + id, owner)).json()
  assert.equal(invoice.history.length, 3)
  assert.equal(invoice.status, 'Selesai')
  assert.equal(invoice.paid, 150000)
  assert.equal(invoice.proof, true)
  assert.equal((await post('/api/portal/customer', { id, active: false }, admin)).status, 200)
  assert.equal((await get('/api/portal/dashboard', owner)).status, 401)
  assert.equal((await login(record.code, password)).status, 401)
  await stop()
  env.DATA_DIR = join(dir, 'restored')
  mkdirSync(env.DATA_DIR)
  const restore = () => execFileSync(process.execPath, ['scripts/restore.mjs', snapshot], {
    env, stdio: 'pipe',
  })
  restore()
  assert.throws(restore, /Direktori tujuan harus kosong/)
  await start()
  assert.equal((await get('/api/portal/dashboard', admin)).status, 401)
  const restored = cookie(await login(record.code, password))
  const bytes = await (await get(file + '&owner=1', restored)).arrayBuffer()
  assert.deepEqual(bytes, await image.arrayBuffer())
  const dashboard = await (await get('/api/portal/dashboard', restored)).json()
  assert.equal(dashboard.orders.length, 1)
  assert.equal(dashboard.orders[0].count, 1)
  assert.equal(dashboard.orders[0].paid, 150000)
  assert.equal(dashboard.freeBytes, undefined)
  assert.equal((await post('/api/portal/logout', {}, restored)).status, 200)
  assert.equal((await get('/api/portal/dashboard', restored)).status, 401)

  // Failure after creating the account must roll back all associated writes.
  const db = new DatabaseSync(join(env.DATA_DIR, 'ohsnap.sqlite'))
  try {
    db.exec(`CREATE TRIGGER fail_test BEFORE INSERT ON assets WHEN NEW.key LIKE 'orders/%'
      BEGIN SELECT RAISE(ABORT, 'storage test'); END`)
    form.set('requestId', crypto.randomUUID())
    assert.equal((await post('/api/order', form)).status, 500)
    for (const table of ['customers','booking_requests']) {
      assert.equal(db.prepare('SELECT COUNT(*) AS n FROM ' + table).get()!.n, 1)
    }
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM assets WHERE key LIKE 'cover/%'").get()!.n, 1)
  } finally {
    db.close()
  }
})
