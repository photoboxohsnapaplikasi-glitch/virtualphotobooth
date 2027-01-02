import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
for (const key of Object.keys(process.env)) {
  if (key.startsWith('IDRIVE_')) delete process.env[key]
}
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ohsnap-test-'))
const { session, login, updateCustomer } = await import('../lib/accounts')
const orders = await import('../app/api/order/route')
const events = await import('../app/api/event/route')
const request = (path: string, body?: FormData, cookie = '') =>
  new Request('http://localhost/api/' + path, {
    headers: { cookie },
    method: body ? 'POST' : 'GET',
    body,
  })
test('Private album accepts posts but only the viewer can list and read media', async () => {
  const form = new FormData()
  const image = new Blob([new Uint8Array([255, 216, 255, 217])], {
    type: 'image/jpeg',
  })
  form.set('image', image)
  form.set('password', crypto.randomUUID())
  form.set(
    'data',
    JSON.stringify({
      name: 'Test',
      email: 'demo@example.com',
      phone: '08123456789',
      address: 'Bandung',
      kind: 'Ulang tahun',
      first: 'Test',
      nick: 'T',
      second: '',
      otherNick: '',
      place: 'Bandung',
      date: '2030-01-01',
      theme: 'Mint',
      colors: ['#001122', '#000000', '#ffffff'],
      note: '',
      pack: 0,
      privateAlbum: true,
      agreement: true,
    }),
  )
  const response = await orders.POST(request('order', form))
  const order = await response.json()
  const original = response.headers.get('set-cookie')!
  assert.equal(session(original).id, order.id)
  const second = await orders.POST(request('order', form))
  const other = second.headers.get('set-cookie')!
  assert.equal(
    (await orders.GET(request('order?id=' + order.id, undefined, other)))
      .status,
    403,
  )
  const token = await login(order.code, String(form.get('password')), false)
  const cookie = 'ohsnap=' + token
  assert.equal(session(cookie).id, order.id)
  assert.equal(
    (await orders.GET(request('order?id=' + order.id, undefined, cookie)))
      .status,
    200,
  )

  const url = 'event?id=' + order.event
  const media = new FormData()
  media.set('type', 'Foto')
  media.set('file', image)
  media.set('id', order.event)
  const { key } = await (await events.POST(request('event', media))).json()
  assert.ok(key)
  media.set('variant','framed')
  media.set('author','Dina')
  assert.equal((await events.POST(request('event', media))).status, 503)
  media.delete('variant')
  const guest = await (await events.GET(request(url))).json()
  assert.equal(guest.entries.length, 0)
  assert.equal(guest.album.viewer, undefined)
  assert.equal((await events.GET(request(url + '&file=' + key))).status, 403)
  assert.equal(
    (await events.GET(request(url + '&owner=1&file=' + key, undefined, other)))
      .status,
    403,
  )
  const summary = await (await events.GET(request(url + '&summary=1'))).json()
  assert.equal(summary.album.locked, true)
  assert.equal(summary.count, undefined)
  const ranged = request(url + '&owner=1&file=' + key, undefined, other)
  ranged.headers.set('range', 'bytes=0-1')
  assert.equal((await events.GET(ranged)).status, 403)
  const owner = await (
    await events.GET(request(url + '&owner=1', undefined, cookie))
  ).json()
  assert.equal(owner.entries.length, 1)
  assert.equal(
    (
      await events.GET(
        request(owner.entries[0].src.slice(5), undefined, cookie),
      )
    ).status,
    200,
  )
  await updateCustomer({ id: order.id, active: false })
  assert.equal(
    (
      await events.GET(
        request(owner.entries[0].src.slice(5), undefined, cookie),
      )
    ).status,
    403,
  )
  assert.equal(
    await login(order.code, String(form.get('password')), false),
    null,
  )
})
