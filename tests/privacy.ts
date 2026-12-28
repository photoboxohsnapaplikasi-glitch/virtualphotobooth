import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'ohsnap-test-'))
const orders = await import('../app/api/order/route')
const events = await import('../app/api/event/route')
const request = (path: string, body?: FormData) =>
  new Request('http://localhost/api/' + path, {
    method: body ? 'POST' : 'GET',
    body,
  })
test('Private album accepts posts but only the viewer can list and read media', async () => {
  const form = new FormData()
  const image = new Blob([new Uint8Array([255, 216, 255, 217])], {
    type: 'image/jpeg',
  })
  form.set('image', image)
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
  const order = await (await orders.POST(request('order', form))).json()
  assert.ok(order.viewer)
  const url = 'event?id=' + order.event
  const media = new FormData()
  media.set('type', 'Foto')
  media.set('file', image)
  media.set('id', order.event)
  const { key } = await (await events.POST(request('event', media))).json()
  assert.ok(key)
  const guest = await (await events.GET(request(url))).json()
  assert.equal(guest.entries.length, 0)
  assert.equal(guest.album.viewer, undefined)
  assert.equal((await events.GET(request(url + '&file=' + key))).status, 403)
  const owner = await (
    await events.GET(request(url + '&viewer=' + order.viewer))
  ).json()
  assert.equal(owner.entries.length, 1)
  assert.equal(
    (await events.GET(request(owner.entries[0].src.slice(5)))).status,
    200,
  )
})
