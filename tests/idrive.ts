import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'

test('e2 primary media stays private, supports seeking, and survives a storage outage', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'ohsnap-e2-'))
  Object.assign(process.env, {
    DATA_DIR: dir, BOOKING_MODE: 'simulation', IDRIVE_MODE: 'primary',
    IDRIVE_ENDPOINT: 'https://example.test', IDRIVE_REGION: 'test',
    IDRIVE_BUCKET: 'private-example', IDRIVE_ACCESS_KEY_ID: 'test',
    IDRIVE_SECRET_ACCESS_KEY: crypto.randomUUID(),
  })
  const objects = new Map<string, Uint8Array>()
  let reads = 0, offline = false
  t.mock.method(S3Client.prototype, 'send', async (cmd: PutObjectCommand | GetObjectCommand) => {
    if (offline) throw Error('Simulated outage')
    assert.equal(cmd.input.Bucket, 'private-example')
    const key = cmd.input.Key!
    if (cmd instanceof PutObjectCommand) {
      objects.set(key, cmd.input.Body as Uint8Array)
      return {}
    }
    assert.ok(cmd instanceof GetObjectCommand)
    reads++
    const all = objects.get(key)!
    const parts = cmd.input.Range?.match(/^bytes=(\d+)-(\d+)$/)
    const data = parts ? all.slice(Number(parts[1]), Number(parts[2]) + 1) : all
    return {
      Body: { transformToByteArray: async () => data },
      ContentLength: data.length,
      ContentRange: parts ? 'bytes ' + parts[1] + '-' + parts[2] + '/' + all.length : undefined,
    }
  })
  const { db, bucket } = await import('../lib/storage')
  const { createSession, listOrders } = await import('../lib/accounts')
  const { POST, GET } = await import('../app/api/event/route')
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }) })
  const owner = crypto.randomUUID(), event = crypto.randomUUID()
  const cookie = 'ohsnap=' + createSession(owner)
  db.prepare("INSERT INTO customers(id,code) VALUES(?, 'QA')").run(owner)
  bucket().put('orders/' + owner, JSON.stringify({ id: owner, event }))
  bucket().put('events/' + event, JSON.stringify({ owner, title: 'Test' }))
  const url = 'https://example.test/api/event?id=' + event
  const send = (type: string, mime?: string, bytes?: Uint8Array<ArrayBuffer>) => {
    const form = new FormData()
    form.set('id', event)
    form.set('type', type)
    form.set('note', 'Pesan privat')
    if (bytes) form.set('file', new Blob([bytes], { type: mime }))
    return POST(new Request(url, { method: 'POST', body: form }))
  }
  let total = 0
  for (const [kind, mime, bytes] of [
    ['Foto', 'image/jpeg', Uint8Array.of(255,216,255,217)],
    ['GIF', 'image/gif', new TextEncoder().encode('GIF89a')],
    ['Video', 'video/webm', Uint8Array.of(26,69,223,163,5)],
    ['Suara', 'audio/webm', Uint8Array.of(26,69,223,163,6)],
  ] as const) {
    const result = await send(kind, mime, bytes)
    assert.equal(result.status, 201)
    const key = (await result.json()).key
    const file = url + '&owner=1&file=' + key
    const row = db.prepare('SELECT body FROM assets WHERE key=?').get('entries/' + event + '/' + key)
    assert.equal(row?.body, null)
    const before = reads
    assert.equal((await GET(new Request(file))).status, 403)
    const read = (range?: string) => GET(new Request(file, { headers: range ? { cookie, range } : { cookie } }))
    assert.equal((await read('bytes=100-')).status, 416)
    assert.equal(reads, before)
    const res = await read()
    assert.equal(res.headers.get('content-type'), mime)
    assert.deepEqual(new Uint8Array(await res.arrayBuffer()), bytes)
    const partial = await read('bytes=-2')
    assert.equal(partial.status, 206)
    assert.deepEqual(new Uint8Array(await partial.arrayBuffer()), bytes.slice(-2))
    offline = true
    assert.equal((await read()).status, 503)
    assert.equal((await send(kind, mime, bytes)).status, 503)
    offline = false
    total += bytes.length
  }
  assert.equal((await send('Ucapan')).status, 201)
  assert.equal(objects.size, 4)
  const order = listOrders(owner)[0]
  assert.equal(order.bytes, total)
  assert.equal(order.count, 5)
  const gallery = await GET(new Request(url + '&owner=1', { headers: { cookie } }))
  assert.doesNotMatch(await gallery.text(), /example.test|private-example|ohsnap\//)

  // Each guided export is individually downloadable and goes to e2, including text.
  const variants = ['framed', 'original1', 'original2', 'original3', 'original4', 'gif', 'live', 'movie', 'voice', 'note']
  for (const variant of variants) {
    const form = new FormData()
    form.set('id', event)
    form.set('variant', variant)
    form.set('author', 'Nara')
    form.set('type', 'Foto')
    form.set('file', new Blob([Uint8Array.of(255,216,255,217)], { type: 'image/jpeg' }))
    if (variant === 'note') {
      form.set('type', 'Ucapan')
      form.set('note', 'Selamat!')
      form.delete('file')
    } else if (variant === 'gif') {
      form.set('type', 'GIF')
      form.set('file', new Blob(['GIF89a'], { type: 'image/gif' }))
    } else if (['movie','live','voice'].includes(variant)) {
      form.set('type', variant === 'voice' ? 'Suara' : 'Video')
      form.set('file', new Blob(['mock'], { type: variant === 'voice' ? 'audio/webm' : 'video/mp4' }))
    }
    const res = await POST(new Request(url, { method: 'POST', body: form }))
    assert.equal(res.status, 201)
  }
  assert.equal(objects.size, 14)
  const album = await (await GET(new Request(url+'&owner=1&paged=1', { headers: {cookie} }))).json()
  const received = album.entries.map((e: { variant?:string }) => e.variant).filter(Boolean)
  assert.deepEqual(received.sort(), variants.sort())
  assert.ok([...objects.entries()].some(([key,bytes]) => key.endsWith('.txt') && new TextDecoder().decode(bytes)==='Selamat!'))
})
