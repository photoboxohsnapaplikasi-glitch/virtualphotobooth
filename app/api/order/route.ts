import {
  createSession,
  session,
  sessionCookie,
  revoke,
  owns,
  settings,
  register,
  hashPassword,
  passwordSchema,
} from '../../../lib/accounts'
import {
  bucket,
  invalid,
  json,
  valid,
  guard,
  jpeg,
  asset,
} from '../../../lib/storage'
import { formSchema } from '../../../lib/validation'
import { caption, type Order } from '../../../lib/model'
export async function POST(r: Request) {
  if (!guard(r)) return invalid(403)
  try {
    const data = await r.formData(),
      img = await jpeg(data.get('image'))
    if (!img) return invalid()
    const id = String(data.get('id') || '')
    if (id) {
      if (!valid(id) || !(await bucket().head('orders/' + id)))
        return invalid(404)
      if (!owns(r, id)) return invalid(403)
      await bucket().put('proof/' + id, img)
      return json({ ok: true })
    }
    const f = formSchema.safeParse(JSON.parse(String(data.get('data'))))
    if (!f.success) return invalid()
    const config = settings()
    if (!config.booking) return invalid(409)
    const secret = passwordSchema.safeParse(data.get('password'))
    if (!secret.success) return invalid()
    const digest = await hashPassword(secret.data)
    const b = f.data,
      order = crypto.randomUUID(),
      event = crypto.randomUUID()
    const record: Order = {
      ...b,
      price: config.prices[b.pack],

      id: order,
      event,
      code: 'OS-' + order.slice(0, 8).toUpperCase(),
      time: new Date().toISOString(),
      proof: false,
      terms: 'Simulasi v1.0',
    }
    await bucket().put('cover/' + event, img)
    await bucket().put(
      'events/' + event,
      JSON.stringify({
        owner: b.privateAlbum ? order : undefined,
        title: caption(b.nick, b.otherNick),
        date: b.date,
        colors: b.colors,
        cover: '/api/event?id=' + event + '&file=cover',
      }),
    )
    register(record, digest)
    await bucket().put('orders/' + order, JSON.stringify(record))
    const response = json(record, 201)
    const old = session(r.headers.get('cookie') || '')
    if (old.id !== 'admin') {
      revoke(old.key)
      response.headers.set(
        'Set-Cookie',
        sessionCookie(
          createSession(order),
          r.headers.get('x-forwarded-proto') === 'https' ||
            r.url.startsWith('https:'),
        ),
      )
    }
    return response
  } catch {
    return invalid(500)
  }
}
export async function GET(r: Request) {
  const params = new URL(r.url).searchParams,
    id = params.get('id') || ''
  if (!valid(id)) return invalid()
  if (!owns(r, id)) return invalid(403)
  if (params.has('proof')) return asset('proof/' + id)
  const a = await bucket().get('orders/' + id)
  if (!a) return invalid(404)
  const b = await a.json<Order>()
  return json({ ...b, proof: !!(await bucket().head('proof/' + id)) })
}
