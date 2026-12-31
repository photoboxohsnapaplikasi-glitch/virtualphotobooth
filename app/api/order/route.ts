import { createHash } from 'node:crypto'
import {
  createSession, session, sessionCookie, revoke, owns, settings, register,
  hashPassword, passwordSchema, login, orderDetail, recordHistory,
} from '../../../lib/accounts'
import {
  db, atomic, bucket, invalid, json, valid, guard, jpeg, asset,
} from '../../../lib/storage'
import { formSchema } from '../../../lib/validation'
import { jakartaDate, live } from '../../../lib/runtime'
import { caption, type Order } from '../../../lib/model'

function receipt(r: Request, id: string, status: number, token?: string) {
  const record = orderDetail(id)
  if (!record) throw Error('Booking tidak ditemukan')
  const response = json(record, status)
  const old = session(r.headers.get('cookie') || '')
  if (old.id === 'admin' || old.id === id) {
    if (token) revoke(session('ohsnap=' + token).key)
  } else {
    revoke(old.key)
    response.headers.set('Set-Cookie', sessionCookie(token || createSession(id),
      r.headers.get('x-forwarded-proto') === 'https' || r.url.startsWith('https:')))
  }
  return response
}

export async function POST(r: Request) {
  if (!guard(r)) return invalid(403)
  let data: FormData
  try {
    data = await r.formData()
  } catch {
    return invalid()
  }
  const img = await jpeg(data.get('image'))
  if (!img) return invalid()
  const id = String(data.get('id') || '')
  if (id) {
    if (!valid(id) || !owns(r, id)) return invalid(403)
    if (!bucket().head('orders/' + id)) return invalid(404)
    bucket().put('proof/' + id, img)
    return json({ ok: true })
  }
  let input: unknown
  try {
    input = JSON.parse(String(data.get('data')))
  } catch {
    return invalid()
  }
  const parsed = formSchema.safeParse(input)
  const secret = passwordSchema.safeParse(data.get('password'))
  const request = String(data.get('requestId') || '')
  if (!parsed.success || !secret.success || (request && !valid(request))) return invalid()
  const b = parsed.data
  const quote = Number(data.get('price'))
  if (live && (!request || data.get('mode') !== 'live' || !quote)) return invalid(409)
  if (!live && data.get('mode') === 'live') return invalid(409)
  const fingerprint = createHash('sha256').update(JSON.stringify([b, quote, live])).update(img).digest('hex')
  const digest = await hashPassword(secret.data)
  // No asynchronous work between the uniqueness check and commit.
  const existing = request && db.prepare(`SELECT r.customer,r.fingerprint,c.code
    FROM booking_requests r JOIN customers c ON r.customer=c.id WHERE request=?`).get(request)
  if (existing) {
    if (existing.fingerprint !== fingerprint) return invalid(409)
    const token = await login(String(existing.code), secret.data, false)
    if (!token) return invalid(409)
    return receipt(r, String(existing.customer), 200, token)
  }
  const config = settings()
  if (!config.booking || (data.has('price') && quote !== config.prices[b.pack])) return invalid(409)
  if (live && b.date < jakartaDate()) return invalid(422)
  const order = crypto.randomUUID(), event = crypto.randomUUID()
  const record: Order = {
    ...b, price: config.prices[b.pack], id: order, event, live,
    code: 'OS-' + order.slice(0, 8).toUpperCase(),
    time: new Date().toISOString(), proof: false,
    terms: live ? 'Booking v1.0' : 'Simulasi v1.0',
  }
  return atomic(() => {
    register(record, digest)
    if (request) db.prepare('INSERT INTO booking_requests VALUES(?,?,?)')
      .run(request, order, fingerprint)
    bucket().put('cover/' + event, img)
    bucket().put('events/' + event, JSON.stringify({
      bookingId: live ? order : undefined,
      owner: b.privateAlbum ? order : undefined,
      title: caption(b.nick, b.otherNick),
      date: b.date,
      colors: b.colors,
      cover: '/api/event?id=' + event + '&file=cover',
    }))
    bucket().put('orders/' + order, JSON.stringify(record))
    recordHistory(order)
    return receipt(r, order, 201)
  })
}

export async function GET(r: Request) {
  const params = new URL(r.url).searchParams
  const id = params.get('id') || ''
  if (!valid(id)) return invalid()
  if (!owns(r, id)) return invalid(403)
  if (params.has('proof')) return asset('proof/' + id)
  const detail = orderDetail(id)
  return detail ? json(detail) : invalid(404)
}
