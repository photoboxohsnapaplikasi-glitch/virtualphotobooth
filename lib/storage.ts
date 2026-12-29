import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
const folder = process.env.DATA_DIR || 'data'
mkdirSync(folder, { recursive: true, mode: 0o700 })
export const db = new DatabaseSync(folder + '/ohsnap.sqlite')
db.exec(
  'CREATE TABLE IF NOT EXISTS assets (key TEXT PRIMARY KEY, body BLOB, mime TEXT, detail TEXT)',
)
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
  head(key: string) {
    return db.prepare('SELECT 1 FROM assets WHERE key=?').get(key)
  },
  get(key: string) {
    const row = db.prepare('SELECT body,mime FROM assets WHERE key=?').get(key)
    if (!row) return null
    const body = row.body as Uint8Array
    return {
      body,
      httpMetadata: { contentType: String(row.mime) },
      json: <T>() => JSON.parse(Buffer.from(body).toString()) as T,
    }
  },
  list({ prefix }: { prefix: string }) {
    const rows = db
      .prepare(
        'SELECT key,detail FROM assets WHERE key LIKE ? ORDER BY key LIMIT 3000',
      )
      .all(prefix + '%')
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
    (!origin ||
      origin === process.env.APP_ORIGIN ||
      new URL(origin).host ===
        (r.headers.get('host') || new URL(r.url).host)) &&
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
export async function asset(key: string) {
  const a = await bucket().get(key)
  if (!a) return invalid(404)
  return new Response(new Uint8Array(a.body), {
    headers: {
      'Content-Type': a.httpMetadata?.contentType || 'image/jpeg',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; sandbox",
    },
  })
}
