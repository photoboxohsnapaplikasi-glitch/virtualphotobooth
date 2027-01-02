import { owns } from '../../../lib/accounts'
import { variantOf } from '../../../lib/keepsake'
import { storeEntry, hasIDrive, destination, type RemoteMedia } from '../../../lib/backup'
import {
  bucket, db,
  invalid,
  json,
  valid,
  guard,
  asset,
  jpeg,
} from '../../../lib/storage'
function accepting(bookingId?: string) {
  if (!bookingId) return true // Existing albums and simulations
  const row = db.prepare('SELECT status FROM customers WHERE id=?').get(bookingId)
  return row?.status === 'Dikonfirmasi'
}

export async function GET(r: Request) {
  const q = new URL(r.url).searchParams,
    id = q.get('id') || '',
    file = q.get('file') || ''
  if (!valid(id)) return invalid()
  const range = r.headers.has('if-range') ? null : r.headers.get('range')
  if (file === 'cover') return asset('cover/' + id, range)
  const record = await bucket().get('events/' + id)
  if (!record) return invalid(404)
  const { owner, viewer, bookingId, ...info } = record.json<{
    bookingId?: string
    owner?: string
    viewer?: string
  }>()
  const album = bookingId ? { ...info, closed: !accepting(bookingId) } : info
  if (
    (owner && (!q.has('owner') || !owns(r, owner))) ||
    (viewer && q.get('viewer') !== viewer)
  )
    return file
      ? invalid(403)
      : json({ album: { ...album, locked: true }, entries: [] })
  if (file)
    return /^\d{13}-[a-f0-9-]{36}$/.test(file)
      ? asset('entries/' + id + '/' + file, range)
      : invalid()
  const prefix = 'entries/' + id + '/'
  if (q.get('summary') === '1')
    return json({ album, count: bucket().count(prefix) })
  const entries: import('../../../lib/model').Entry[] = []
  const paged = q.get('paged') === '1'
  const after = paged ? q.get('after') || '' : ''
  if (after && !/^\d{13}-[a-f0-9-]{36}$/.test(after)) return invalid()
  for (const obj of bucket().list({ prefix, after, limit: paged ? 201 : 3000 })) {
    const key = obj.key.slice(prefix.length),
      data = obj.customMetadata
    if (!data?.detail) continue
    const payload = JSON.parse(decodeURIComponent(data.detail))
    entries.push({
      ...payload,
      id: key,
      src:
        payload.type === 'Ucapan'
          ? ''
          : '/api/event?id=' +
            id +
            '&file=' +
            key +
            (owner ? '&owner=1' : viewer ? '&viewer=' + viewer : ''),
    })
  }
  const next = paged && entries.length > 200 ? entries[199].id : undefined
  return json({ album, entries: next ? entries.slice(0, 200) : entries, next })
}
export async function POST(r: Request) {
  if (!guard(r)) return invalid(403)
  const f = await r.formData().catch(() => null)
  if (!f) return invalid()
  const id = String(f.get('id'))
  const event = valid(id) && bucket().get('events/' + id)
  if (!event) return invalid(404)
  const { bookingId } = event.json<{ bookingId?: string }>()
  if (!accepting(bookingId)) return invalid(409)
  const type = String(f.get('type')),
    author =
      String(f.get('author') || '')
        .trim()
        .slice(0, 45) || 'Tamu',
    note = String(f.get('note') || '')
      .trim()
      .slice(0, 300)
  const file = f.get('file')
  let contentType = 'text/plain',
    src: Uint8Array | ArrayBuffer | string = '',
    ext = 'txt'
  if (type === 'Ucapan') {
    if (!note) return invalid()
  } else if (type === 'GIF') {
    if (
      !file ||
      typeof file === 'string' ||
      file.type !== 'image/gif' ||
      file.size > 5000000
    )
      return invalid()
    src = await file.arrayBuffer()
    if (new TextDecoder().decode(src.slice(0, 6)) !== 'GIF89a') return invalid()
    ext = 'gif'
    contentType = 'image/gif'
  } else if (type === 'Foto') {
    const arr = await jpeg(file)
    if (!arr) return invalid()
    src = arr
    contentType = 'image/jpeg'
    ext = 'jpg'
  } else if (type === 'Video' || type === 'Suara') {
    if (!file || typeof file === 'string' || !file.size || file.size > 12000000)
      return invalid()
    contentType = file.type.split(';')[0]
    if (
      !(
        type === 'Video'
          ? ['video/webm', 'video/mp4']
          : ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav']
      ).includes(contentType)
    )
      return invalid()
    src = await file.arrayBuffer()
    ext = contentType.split('/')[1].replace('mpeg', 'mp3')
  } else return invalid()
  const variant = variantOf(f.get('variant'), type)
  if (f.has('variant') && (!variant || !String(f.get('author') || '').trim())) return invalid()
  // A guided session must never silently degrade to local-only storage.
  if (variant && !hasIDrive) return invalid(503)
  if (variant === 'note') src = new TextEncoder().encode(note).buffer
  const meta = { type, author, note, ext, variant }
  const detail = encodeURIComponent(
    JSON.stringify({
      ...meta,
      size: typeof src === 'string' ? 0 : src.byteLength,
      destination,
    }),
  )
  const key = String(9999999999999 - Date.now()) + '-' + crypto.randomUUID()
  let remote: RemoteMedia | undefined
  try {
    remote = await storeEntry(
      id,
      key,
      typeof src === 'string' ? new Uint8Array() : new Uint8Array(src),
      contentType,
      meta,
    )
  } catch {
    return invalid(503)
  }
  if (!accepting(bookingId)) return invalid(409)
  const localKey = 'entries/' + id + '/' + key
  if (remote) bucket().putRemote(localKey, remote, contentType, detail)
  else bucket().put(localKey, src, {
    httpMetadata: { contentType },
    customMetadata: { detail },
  })
  return json({ key }, 201)
}
