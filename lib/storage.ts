import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, realpathSync, statfsSync } from 'node:fs'
import { resolve, sep } from 'node:path'
import { readMedia, type RemoteMedia } from './backup'
import { allowedOrigin } from './runtime'
const folder = process.env.DATA_DIR || 'data'
mkdirSync(folder, { recursive: true, mode: 0o700 })
const path = realpathSync(folder) + sep
if (['dist', 'docs', 'public'].some(name => path.startsWith(resolve(name) + sep)))
  throw Error('Gunakan DATA_DIR di luar folder publik.')
export const db = new DatabaseSync(folder + '/ohsnap.sqlite')
db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL')

export function diskSpace() {
  const { bavail, bsize } = statfsSync(folder)
  return bavail * bsize
}

// Never await inside this transaction. The SQLite connection is shared.
export function atomic<T>(work: () => T): T {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = work()
    db.exec('COMMIT')
    return result
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK')
    throw error
  }
}
db.exec(
  'CREATE TABLE IF NOT EXISTS assets (key TEXT PRIMARY KEY, body BLOB, mime TEXT, detail TEXT)',
)
db.exec(`CREATE TABLE IF NOT EXISTS remote_media(
  key TEXT PRIMARY KEY REFERENCES assets(key) ON DELETE CASCADE,
  source TEXT NOT NULL, object TEXT NOT NULL, bytes INTEGER NOT NULL
)`)
// All entries share a literal directory prefix. Bound both ends to use the
// primary-key index and avoid scanning other events' images and recordings.
function entryBounds(prefix: string): [string, string] {
  if (!prefix.endsWith('/')) throw new Error('Expected an entry directory')
  return [prefix, prefix.slice(0, -1) + '0']
}
const store = {
  put(
    key: string,
    body: string | ArrayBuffer | Uint8Array,
    meta?: {
      httpMetadata: { contentType: string }
      customMetadata: { detail: string }
    },
  ) {
    db.prepare('INSERT OR REPLACE INTO assets VALUES (?,?,?,?)').run(
      key,
      body instanceof ArrayBuffer ? new Uint8Array(body) : Buffer.from(body),
      meta?.httpMetadata.contentType || 'image/jpeg',
      meta?.customMetadata.detail || '',
    )
  },
  putRemote(key: string, media: RemoteMedia, mime: string, detail: string) {
    atomic(() => {
      db.prepare('INSERT INTO assets(key,body,mime,detail) VALUES(?,NULL,?,?)')
        .run(key, mime, detail)
      db.prepare('INSERT INTO remote_media(key,source,object,bytes) VALUES(?,?,?,?)')
        .run(key, media.source, media.object, media.bytes)
    })
  },
  head(key: string) {
    return db.prepare('SELECT 1 FROM assets WHERE key=?').get(key)
  },
  get(key: string) {
    const row = db.prepare('SELECT body,mime FROM assets WHERE key=?').get(key)
    if (!row || row.body === null) return null
    const body = row.body as Uint8Array
    return {
      body,
      httpMetadata: { contentType: String(row.mime) },
      json: <T>() => JSON.parse(Buffer.from(body).toString()) as T,
    }
  },
  count(prefix: string) {
    const row = db.prepare(
      'SELECT count(*) AS total FROM assets WHERE key>=? AND key<?',
    ).get(...entryBounds(prefix))
    return Number(row!.total)
  },
  list({ prefix, after = '', limit = 3000 }: { prefix: string; after?: string; limit?: number }) {
    const [start, end] = entryBounds(prefix)
    const rows = db
      .prepare(
        'SELECT key,detail FROM assets WHERE key>? AND key<? ORDER BY key LIMIT ?',
      )
      .all(start + after, end, limit)
    return rows.map((row) => ({
      key: String(row.key),
      customMetadata: { detail: String(row.detail) },
    }))
  },
}
export const bucket = () => store
export const json = (a: unknown, status = 200) =>
  Response.json(a, { status, headers: { 'Cache-Control': 'no-store' } })
export const invalid = (code = 400) => json({ error: true }, code)
export function valid(id: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
}
export function guard(r: Request) {
  const origin = r.headers.get('origin')
  return (
    allowedOrigin(origin, r.headers.get('host') || new URL(r.url).host) &&
    Number(r.headers.get('content-length') || 0) < 13500000
  )
}
export async function jpeg(f: FormDataEntryValue | null) {
  if (
    !f ||
    typeof f === 'string' ||
    f.type !== 'image/jpeg' ||
    f.size > 10500000
  )
    return null
  const a = new Uint8Array(await f.arrayBuffer())
  return a[0] === 255 && a[1] === 216 && a[2] === 255 ? a : null
}
export async function asset(key: string, range?: string | null) {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
    'Accept-Ranges': 'bytes',
  })
  const row = db.prepare(`SELECT a.mime, coalesce(r.bytes,length(a.body)) AS size, r.source, r.object
    FROM assets a LEFT JOIN remote_media r ON a.key=r.key WHERE a.key=?`).get(key)
  if (!row) return invalid(404)
  headers.set('Content-Type', String(row.mime))
  const size = Number(row.size)
  const match = range?.trim().match(/^bytes=(\d*)-(\d*)$/i)
  let interval: { start: number; end: number } | undefined
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]))
    const end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1
    if (start > end || start >= size) {
      headers.set('Content-Range', 'bytes */' + size)
      return new Response(null, { status: 416, headers })
    }
    interval = { start, end }
    headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + size)
  }
  let data: Uint8Array
  if (row.object) {
    try {
      data = await readMedia({
        source: String(row.source), object: String(row.object), bytes: size,
      }, interval)
    } catch {
      return invalid(503)
    }
  } else if (interval) {
    const { start, end } = interval
    const part = db.prepare('SELECT substr(body,?,?) AS data FROM assets WHERE key=?')
      .get(start + 1, end - start + 1, key)!
    data = part.data as Uint8Array
  } else {
    const local = bucket().get(key)
    if (!local) return invalid(404)
    data = local.body
  }
  return new Response(data as Uint8Array<ArrayBuffer>, { status: interval ? 206 : 200, headers })
}
