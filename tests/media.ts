import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = mkdtempSync(join(tmpdir(), 'ohsnap-media-'))
process.env.DATA_DIR = dir
const { bucket, db } = await import('../lib/storage')
const { GET } = await import('../app/api/event/route')
const id = crypto.randomUUID()
const prefix = 'entries/' + id + '/'
const media = '1234567890123-' + crypto.randomUUID()
const bytes = Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7])
const video = {
  httpMetadata: { contentType: 'video/mp4' },
  customMetadata: { detail: encodeURIComponent(JSON.stringify({ type: 'Video', note: 'Test' })) },
}
bucket().put('events/' + id, JSON.stringify({ title: 'Test' }))
bucket().put(prefix + media, bytes, video)
bucket().put('entries/' + crypto.randomUUID() + '/' + media, bytes, video)
const read = (suffix: string, headers?: HeadersInit) =>
  GET(new Request('http://localhost/api/event?id=' + id + suffix, { headers }))
test.after(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

test('A QR summary omits entries and counts only its own album', async () => {
  const summary = await (await read('&summary=1')).json()
  assert.deepEqual(summary, { album: { title: 'Test' }, count: 1 })
  const gallery = await (await read('')).json()
  assert.equal(gallery.entries.length, 1)
  assert.equal(gallery.entries[0].id, media)
})

test('Media supports probes, seeks, suffixes and full downloads', async () => {
  const path = '&file=' + media
  for (const [range, start, end] of [
    ['bytes=0-1', 0, 1], ['bytes=3-5', 3, 5], ['bytes=6-', 6, 7],
    ['bytes=-3', 5, 7], ['bytes=5-300', 5, 7],
  ] as const) {
    const response = await read(path, { range })
    assert.equal(response.status, 206)
    assert.equal(response.headers.get('content-range'), 'bytes ' + start + '-' + end + '/8')
    assert.equal(response.headers.get('content-type'), 'video/mp4')
    assert.match(response.headers.get('cache-control')!, /no-store/)
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes.slice(start, end + 1))
  }
  for (const range of ['bytes=8-', 'bytes=6-4', 'bytes=-0']) {
    const response = await read(path, { range })
    assert.equal(response.status, 416)
    assert.equal(response.headers.get('content-range'), 'bytes */8')
  }
  for (const headers of [undefined, { range: 'bytes=0-1', 'if-range': '"old"' }]) {
    const response = await read(path, headers)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('accept-ranges'), 'bytes')
    assert.deepEqual(new Uint8Array(await response.arrayBuffer()), bytes)
  }
})

test('A legacy private album still requires its viewer link for ranges and summaries', async () => {
  const viewer = crypto.randomUUID()
  const album = JSON.stringify({ title: 'Test', viewer })
  bucket().put('events/' + id, album)
  const summary = await (await read('&summary=1')).json()
  assert.equal(summary.album.locked, true)
  assert.equal(summary.count, undefined)
  assert.equal(summary.album.viewer, undefined)
  const path = '&file=' + media
  const forbidden = await read(path, { range: 'bytes=0-1' })
  assert.equal(forbidden.status, 403)
  assert.equal(forbidden.headers.get('content-range'), null)
  assert.equal((await read(path + '&viewer=' + viewer, { range: 'bytes=0-1' })).status, 206)
})

test('Collection cursors are confined to this album and include the oldest file', async () => {
  const event = crypto.randomUUID()
  bucket().put('events/' + event, JSON.stringify({ title: 'Paged' }))
  for (let i=0; i<201; i++) {
    bucket().put('entries/' + event + '/' + (1000000000000+i) + '-' + crypto.randomUUID(), bytes, video)
  }
  const list = (after='') => GET(new Request('http://localhost/api/event?id='+event+'&owner=1&paged=1&after='+after))
  const first = await (await list()).json()
  const second = await (await list(first.next)).json()
  assert.equal(first.entries.length,200)
  assert.equal(second.entries.length,1)
  assert.equal(second.next,undefined)
  assert.ok(second.entries[0].id.startsWith('1000000000200-'))
  assert.equal((await list('../x')).status,400)
})
