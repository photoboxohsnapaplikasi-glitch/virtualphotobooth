import { variantOf } from '../../../lib/keepsake.ts'
import { z } from 'zod'
import { formSchema, settingsSchema } from '../../../lib/validation.ts'

export type Media = { key: string; mime: string; bytes: number; source: string }
type Interval = { start: number; end: number }
type Result = { status: number; body: unknown; token?: string; logout?: boolean; media?: Media }
export type Cloud = {
  origins: string[]
  adminEmail: string
  adminPassword: string
  page: (event: string, after: string) => Promise<{ id: string; detail: { type: string } }[]>
  rpc: (op: string, p: Record<string, unknown>) => Promise<Result>
  put: (key: string, mime: string, bytes: Uint8Array) => Promise<Media>
  read: (m: Media, interval?: Interval) => Promise<Uint8Array>
}
class HttpError extends Error {
  constructor(public status: number) { super('Request rejected') }
}
const reject = (status: number): never => { throw new HttpError(status) }
const uuid = z.string().uuid()
const password = z.string().min(10).max(128)
const login = z.object({ admin: z.boolean(), code: z.string().max(160), password })
const update = z.object({
  id: uuid, active: z.boolean().optional(), password: password.optional(),
  paid: z.number().int().nonnegative().max(1e9).optional(),
  status: z.enum(['Menunggu','Dikonfirmasi','Selesai','Dibatalkan']).optional(),
})
const secureHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
}
const json = (body: unknown, status = 200, headers = new Headers()) => {
  Object.entries(secureHeaders).forEach(([k,v]) => headers.set(k,v))
  return Response.json(body, { status, headers })
}
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), n => n.toString(16).padStart(2,'0')).join('')
const hash = async (s: string | Uint8Array<ArrayBuffer>) => hex(await crypto.subtle.digest('SHA-256',
  typeof s === 'string' ? new TextEncoder().encode(s) : s))
async function equalSecret(a: string, b: string) {
  const [x,y] = await Promise.all([hash(a),hash(b)])
  let diff = 0
  for (let i=0;i<x.length;i++) diff |= x.charCodeAt(i)^y.charCodeAt(i)
  return diff === 0
}
async function body(r: Request, limit: number) {
  if (Number(r.headers.get('Content-Length') || 0)>limit) reject(413)
  if (!r.body) return new Uint8Array()
  const reader = r.body.getReader(), parts: Uint8Array[] = []
  let size = 0
  try {
    for (;;) {
      const item = await reader.read()
      if (item.done) break
      size += item.value.byteLength
      if (size > limit) { await reader.cancel(); reject(413) }
      parts.push(item.value)
    }
  } finally { reader.releaseLock() }
  const all = new Uint8Array(size)
  let offset = 0
  for (const part of parts) { all.set(part, offset); offset += part.length }
  return all
}
async function form(r: Request) {
  const type = r.headers.get('Content-Type') || ''
  if (!type.startsWith('multipart/form-data;')) reject(415)
  const data = await body(r,13_500_000)
  try { return await new Response(data, {headers:{'Content-Type':type}}).formData() }
  catch { return reject(400) }
}
async function object(r: Request) {
  if (!r.headers.get('Content-Type')?.startsWith('application/json')) reject(415)
  const data = await body(r,12000)
  try { return JSON.parse(new TextDecoder().decode(data)) } catch { return reject(400) }
}
async function jpeg(file: FormDataEntryValue | null) {
  if (!file || typeof file === 'string' || file.type !== 'image/jpeg' || file.size > 10_500_000) return reject(400)
  const bytes = new Uint8Array(await file.arrayBuffer())
  if (bytes[0]!==255 || bytes[1]!==216 || bytes[2]!==255) reject(400)
  return bytes
}
async function entryData(f: FormData) {
  const type = String(f.get('type'))
  const author = (String(f.get('author') || '').trim().slice(0,45) || 'Tamu')
  const note = String(f.get('note') || '').trim().slice(0,300)
  let mime = 'text/plain', ext = 'txt', bytes = new Uint8Array()
  const file = f.get('file')
  if (type==='Ucapan') {
    if (!note) reject(400)
  } else if (type==='Foto') {
    bytes = await jpeg(file)
    mime = 'image/jpeg'; ext = 'jpg'
  } else if (type==='GIF' || type==='Video' || type==='Suara') {
    if (!file || typeof file==='string' || !file.size || file.size > (type==='GIF'?5_000_000:12_000_000)) return reject(400)
    mime = file.type.split(';')[0]
    const allowed = type==='GIF' ? ['image/gif'] : type==='Video' ?
      ['video/webm','video/mp4'] : ['audio/webm','audio/mp4','audio/mpeg','audio/ogg','audio/wav']
    if (!allowed.includes(mime)) reject(400)
    bytes = new Uint8Array(await file.arrayBuffer())
    if (type==='GIF' && new TextDecoder().decode(bytes.subarray(0,6))!=='GIF89a') reject(400)
    ext = mime.split('/')[1].replace('mpeg','mp3')
  } else reject(400)
  const variant = variantOf(f.get('variant'), type)
  if (f.has('variant') && (!variant || !String(f.get('author') || '').trim())) reject(400)
  if (variant === 'note') bytes = new TextEncoder().encode(note)
  return { detail: {type,author,note,ext,variant,size:bytes.length,destination:'IDrive e2 (media utama)'}, mime, bytes }
}
function checked<T>(schema: z.ZodType<T>, value: unknown): T {
  const p = schema.safeParse(value)
  return p.success ? p.data : reject(400)
}
function route(r: Request) {
  return new URL(r.url).pathname.replace(/^\/(?:functions\/v1\/)?virtualphotobooth(?=\/|$)/,'').replace(/\/$/,'')
}
function reply(result: Result) {
  const headers = new Headers()
  if (result.token) headers.set('Set-Cookie','ohsnap='+result.token+'; Path=/; Max-Age=28800; HttpOnly; Secure; SameSite=Lax')
  if (result.logout) headers.set('Set-Cookie','ohsnap=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax')
  return json(result.body,result.status,headers)
}
async function asset(r: Request, media: Media, cloud: Cloud) {
  const headers = new Headers({...secureHeaders,'Content-Type':media.mime,
    'Accept-Ranges':'bytes','Content-Security-Policy':"default-src 'none'; sandbox"})
  const match = r.headers.has('if-range') ? null : r.headers.get('range')?.match(/^bytes=(\d*)-(\d*)$/i)
  let interval: Interval | undefined
  if (match && (match[1] || match[2])) {
    const start = match[1] ? Number(match[1]) : Math.max(0,media.bytes-Number(match[2]))
    const end = match[1] && match[2] ? Math.min(media.bytes-1,Number(match[2])) : media.bytes-1
    if (!Number.isSafeInteger(start) || start>end || start>=media.bytes) {
      headers.set('Content-Range','bytes */'+media.bytes)
      return new Response(null,{status:416,headers})
    }
    interval = {start,end}
    headers.set('Content-Range','bytes '+start+'-'+end+'/'+media.bytes)
  }
  const bytes = await cloud.read(media,interval).catch(()=>reject(503))
  if (bytes.length!==(interval?interval.end-interval.start+1:media.bytes)) reject(503)
  return new Response(bytes as Uint8Array<ArrayBuffer>,{status:interval?206:200,headers})
}

export function createHandler(cloud: Cloud) {
  return async (r: Request): Promise<Response> => {
    try {
      const path = route(r), q = new URL(r.url).searchParams
      const validMethod = r.method === 'GET' || r.method === 'POST'
      if (!validMethod) return json({error:true},405)
      // Vercel rewrites preserve the frontend origin; don't use incoming Host
      // to authorize mutations. No cross-origin CORS or credentials are exposed.
      if (r.method==='POST' && !cloud.origins.includes(r.headers.get('Origin') || '')) reject(403)
      const cookie = /(?:^|;\s*)ohsnap=([0-9a-f]{64})(?:;|$)/.exec(r.headers.get('cookie')||'')?.[1]
      const session = cookie ? await hash(cookie) : ''
      const call = (op: string, p: Record<string,unknown> = {}) => cloud.rpc(op,{...p,session})
      const ip = (r.headers.get('x-forwarded-for') || r.headers.get('cf-connecting-ip') || 'unknown').split(',')[0].trim().slice(0,80)
      async function rate(key: string, max: number, seconds: number) {
        const res = await call('rate',{key:await hash('vp:'+key),max,seconds})
        if (res.status!==200) reject(res.status)
      }
      async function put(kind: string, id: string, mime: string, ext: string, bytes: Uint8Array) {
        return cloud.put('virtualphotobooth/'+kind+'/'+id+'/'+crypto.randomUUID()+'.'+ext,mime,bytes).catch(()=>reject(503))
      }
      async function respond(op:string,p:Record<string,unknown>={}) {
        const result = await call(op,p)
        return result.media && result.status===200 ? asset(r,result.media,cloud) : reply(result)
      }
      if (path==='/api/health' && r.method==='GET') {
        const res = await call('settings')
        return json({ok:res.status===200},res.status===200?200:503)
      }
      if (path.startsWith('/api/portal/')) {
        const action = path.slice('/api/portal/'.length)
        if (r.method==='GET') {
          if (action==='settings' || action==='dashboard') return respond(action)
          reject(404)
        }
        if (action==='login') {
          await rate('login-ip:'+ip,50,900)
          const input = checked(login,await object(r))
          await rate('login-code:'+input.code.trim().toUpperCase(),12,900)
          const adminOk = input.admin && await equalSecret(input.code.trim().toLowerCase(),cloud.adminEmail.toLowerCase()) &&
            await equalSecret(input.password,cloud.adminPassword)
          return respond('login',{...input,adminOk})
        }
        if (action==='logout') return respond('logout')
        if (action==='settings') return respond('settings_set',{data:checked(settingsSchema,await object(r))})
        if (action==='customer') return respond('customer',{data:checked(update,await object(r))})
        reject(404)
      }
      if (path==='/api/order') {
        if (r.method==='GET') return respond('order',{id:checked(uuid,q.get('id')),proof:q.has('proof')})
        await rate('order-ip:'+ip,30,60)
        const f = await form(r)
        const img = await jpeg(f.get('image'))
        if (f.has('id')) {
          const id = checked(uuid,f.get('id'))
          const eligible = await call('proof_check',{id})
          if (eligible.status!==200) return reply(eligible)
          return respond('proof_set',{id,media:await put('proof',id,'image/jpeg','jpg',img)})
        }
        let raw: unknown
        try { raw = JSON.parse(String(f.get('data'))) } catch { reject(400) }
        const data = checked(formSchema,raw)
        const requestId = checked(uuid,f.get('requestId')), secret = checked(password,f.get('password'))
        const price = Number(f.get('price'))
        if (!Number.isSafeInteger(price) || price<=0 || f.get('mode')!=='live') reject(409)
        const fingerprint = await hash(JSON.stringify([data,price,await hash(img)]))
        const input = {data,requestId,password:secret,price,fingerprint}
        const before = await call('booking_check',input)
        if (before.status!==202) return reply(before)
        const media = await put('cover',requestId,'image/jpeg','jpg',img)
        return respond('booking_create',{...input,media})
      }
      if (path==='/api/event') {
        if (r.method==='GET') {
          const file = q.get('file')||''
          if (file && file!=='cover' && !/^\d{13}-[a-f0-9-]{36}$/.test(file)) reject(400)
          const id = checked(uuid,q.get('id'))
          if (!file && q.has('owner') && q.get('paged')==='1') {
            const after = q.get('after') || ''
            if (after && !/^\d{13}-[a-f0-9-]{36}$/.test(after)) reject(400)
            // Recheck this event's visibility for every cursor, including expired sessions.
            const access = await call('event',{id,owner:true,summary:true,file:''})
            if (access.status!==200) return reply(access)
            const {album} = access.body as {album?: {locked?:boolean}}
            if (album?.locked!==false) reject(403)
            const rows = await cloud.page(id,after)
            const entries = rows.map(row => ({
              ...row.detail, id:row.id, src:row.detail.type==='Ucapan' ? '' :
                '/api/event?id='+id+'&file='+row.id+'&owner=1',
            }))
            return json({album,entries,next:rows.length ? rows[rows.length-1].id : undefined},200)
          }
          return respond('event',{id,file,owner:q.has('owner'),summary:q.get('summary')==='1'})
        }
        await rate('guest-ip:'+ip,150,60)
        const f = await form(r), id = checked(uuid,f.get('id'))
        await rate('event:'+id,240,60)
        const eligible = await call('entry_check',{id})
        if (eligible.status!==200) return reply(eligible)
        const {detail,mime,bytes} = await entryData(f)
        const key = String(9999999999999-Date.now())+'-'+crypto.randomUUID()
        const media = bytes.length ? await put('entry',id,mime,detail.ext,bytes) : null
        return respond('entry_create',{id,key,detail,media})
      }
      return json({error:true},404)
    } catch (error) {
      return json({error:true},error instanceof HttpError ? error.status : 503)
    }
  }
}
