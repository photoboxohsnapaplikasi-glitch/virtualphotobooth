import { db, atomic } from './storage'
import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto'
import { promisify } from 'node:util'
import { defaults } from './config'
import { settingsSchema } from './validation'
import type { Order } from './model'
import { z } from 'zod'
import { live } from './runtime'

db.exec(`
  CREATE TABLE IF NOT EXISTS customers(
    id TEXT PRIMARY KEY, code TEXT COLLATE NOCASE UNIQUE, password TEXT,
    active INTEGER DEFAULT 1, status TEXT DEFAULT 'Menunggu', paid INTEGER DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, account TEXT, expires INTEGER);
  CREATE INDEX IF NOT EXISTS sessions_account ON sessions(account);
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires);
  CREATE TABLE IF NOT EXISTS booking_requests(
    request TEXT PRIMARY KEY, customer TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS order_history(
    seq INTEGER PRIMARY KEY, customer TEXT NOT NULL, recorded TEXT NOT NULL,
    status TEXT NOT NULL, paid INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS history_customer ON order_history(customer, seq);
  CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY, content TEXT);
  INSERT OR IGNORE INTO customers(id,code)
    SELECT substr(key,8),json_extract(CAST(body AS TEXT),'$.code') FROM assets WHERE key LIKE 'orders/%';
`)
export function settings() {
  const row = db.prepare('SELECT content FROM preferences WHERE id=1').get()
  const values = row ? settingsSchema.parse(JSON.parse(String(row.content))) : defaults
  return { ...values, live }
}
const derive = promisify(scrypt)
export const passwordSchema = z.string().min(10).max(128)
export async function hashPassword(
  password: string,
  salt = randomBytes(16).toString('hex'),
) {
  const hash = (await derive(password, salt, 64)) as Buffer
  return salt + ':' + hash.toString('hex')
}
const dummy = await hashPassword(randomBytes(32).toString('hex'))
const adminPassword = process.env.ADMIN_PASSWORD
  ? await hashPassword(passwordSchema.parse(process.env.ADMIN_PASSWORD))
  : null
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex')
export async function login(code: string, password: string, admin: boolean) {
  const user = admin
    ? null
    : db
        .prepare('SELECT id,password FROM customers WHERE active=1 AND code=?')
        .get(code.trim())
  const stored = String((admin ? adminPassword : user?.password) || dummy)
  const hash = await hashPassword(password, stored.split(':')[0])
  if (
    !timingSafeEqual(Buffer.from(hash), Buffer.from(stored)) ||
    stored === dummy
  )
    return null
  if (
    admin &&
    (!process.env.ADMIN_EMAIL ||
      code.trim().toLowerCase() !== process.env.ADMIN_EMAIL.toLowerCase())
  )
    return null
  // A reset or suspension may have happened while scrypt was running.
  if (!admin && !db.prepare('SELECT 1 FROM customers WHERE id=? AND active=1 AND password=?')
    .get(String(user!.id), stored)) return null
  return createSession(admin ? 'admin' : String(user!.id))
}
export function createSession(id: string) {
  const token = randomBytes(32).toString('hex')
  db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now())
  db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(
    digest(token),
    id,
    Date.now() + 8 * 3600000,
  )
  return token
}
export function session(cookie = '') {
  const key = digest(cookie.match(/(?:^|;\s*)ohsnap=([0-9a-f]{64})/)?.[1] || '')
  const row = db
    .prepare('SELECT account FROM sessions WHERE token=? AND expires>?')
    .get(key, Date.now())
  return { key, id: String(row?.account || '') }
}
export function revoke(key: string) {
  db.prepare('DELETE FROM sessions WHERE token=?').run(key)
}
export function register(o: Order, password: string | null) {
  db.prepare('INSERT INTO customers(id,code,password) VALUES(?,?,?)').run(
    o.id,
    o.code,
    password,
  )
}
export const statuses = [
  'Menunggu',
  'Dikonfirmasi',
  'Selesai',
  'Dibatalkan',
] as const
export const changes = z.object({
  id: z.string().uuid(),
  active: z.boolean().optional(),
  password: passwordSchema.optional(),
  paid: z.number().int().nonnegative().max(1e9).optional(),
  status: z.enum(statuses).optional(),
})
export async function updateCustomer(input: z.infer<typeof changes>) {
  const hash = input.password ? await hashPassword(input.password) : null
  return atomic(() => {
    const result = db
      .prepare(
        'UPDATE customers SET password=coalesce(?,password),active=coalesce(?,active),paid=coalesce(?,paid),status=coalesce(?,status) WHERE id=?',
      )
      .run(
        hash,
        input.active === undefined ? null : Number(input.active),
        input.paid ?? null,
        input.status ?? null,
        input.id,
      )
    if (hash || input.active === false)
      db.prepare('DELETE FROM sessions WHERE account=?').run(input.id)
    if (result.changes && (input.paid !== undefined || input.status !== undefined))
      recordHistory(input.id)
    return result.changes
  })
}
export function recordHistory(id: string) {
  db.prepare(`INSERT INTO order_history(customer,recorded,status,paid)
    SELECT id,?,status,paid FROM customers WHERE id=?`).run(new Date().toISOString(), id)
}

export function orderDetail(id: string) {
  const item = db.prepare(`SELECT CAST(a.body AS TEXT) AS data, c.status, c.paid
    FROM customers c JOIN assets a ON a.key='orders/'||c.id WHERE c.id=?`).get(id)
  if (!item) return null
  const history = db.prepare(`SELECT recorded,status,paid FROM order_history
    WHERE customer=? ORDER BY seq DESC LIMIT 30`).all(id)
  return {
    ...JSON.parse(String(item.data)) as Order, proof: !!db.prepare(
      'SELECT 1 FROM assets WHERE key=?').get('proof/' + id),
    status: String(item.status), paid: Number(item.paid), history,
  }
}

export function listOrders(id: string) {
  const rows = db
    .prepare(
      `SELECT CAST(a.body AS TEXT) AS data,c.active,c.status,c.paid,c.password IS NOT NULL AS registered,
 EXISTS(SELECT 1 FROM assets WHERE key='proof/'||c.id) AS proof
 FROM customers c JOIN assets a ON a.key='orders/'||c.id
 WHERE ?='admin' OR (c.id=? AND c.active=1) ORDER BY c.rowid DESC`,
    )
    .all(id, id)
  const totals = db.prepare(
    `SELECT count(*) AS count, coalesce(sum(coalesce(r.bytes,length(a.body))),0) AS bytes
    FROM assets a LEFT JOIN remote_media r ON a.key=r.key WHERE a.key>=? AND a.key<?`,
  )
  return rows.map(({ data, ...rest }) => {
    const o = JSON.parse(String(data)) as Order
    const stats = totals.get('entries/' + o.event + '/', 'entries/' + o.event + '0')!
    return {
      ...o,
      ...rest,
      count: Number(stats.count),
      bytes: Number(stats.bytes),
    }
  })
}

export function owns(r: Request, owner: string) {
  const { id } = session(r.headers.get('cookie') || '')
  return id === 'admin' || id === owner
}
export function sessionCookie(token: string, secure: boolean) {
  return (
    'ohsnap=' +
    token +
    '; Path=/; Max-Age=28800; HttpOnly; SameSite=Lax' +
    (secure || process.env.NODE_ENV === 'production' ? '; Secure' : '')
  )
}
