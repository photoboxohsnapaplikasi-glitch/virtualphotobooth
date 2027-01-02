import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
import { createHandler, type Media } from './handler.ts'
declare const Deno: { env: { get: (key: string)=>string|undefined }; serve: (handler: (r: Request)=>Promise<Response>)=>void }
const required = (k: string) => {
  const v = Deno.env.get(k)
  if (!v) throw Error('Missing server configuration: '+k)
  return v
}
const projectUrl = required('SUPABASE_URL')
const role = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ||
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}').default
if (typeof role!=='string' || !role) throw Error('Missing server-side Supabase key')
const endpoint = required('IDRIVE_ENDPOINT').replace(/\/$/,'')
if (!endpoint.startsWith('https://') || new URL(endpoint).origin!==endpoint) throw Error('Invalid e2 endpoint')
const region = required('IDRIVE_REGION'), bucket = required('IDRIVE_BUCKET')
const source = JSON.stringify([endpoint,region,bucket])
const s3 = new S3Client({
  endpoint,region,forcePathStyle:true,requestChecksumCalculation:'WHEN_REQUIRED',maxAttempts:2,
  credentials:{accessKeyId:required('IDRIVE_ACCESS_KEY_ID'),secretAccessKey:required('IDRIVE_SECRET_ACCESS_KEY')},
})
const origins = required('APP_ORIGINS').split(',').map(s=>s.trim())
if (origins.some(s=>!s.startsWith('https://') || new URL(s).origin!==s)) throw Error('Invalid APP_ORIGINS')
const adminEmail = required('ADMIN_EMAIL')
const adminPassword = required('ADMIN_PASSWORD')
if (adminPassword.length<10 || adminPassword.length>128) throw Error('Invalid admin password length')

Deno.serve(createHandler({
  origins,adminEmail,adminPassword,
  async page(id,after) {
    const query = new URLSearchParams({select:'id,detail',event:'eq.'+id,order:'id.asc',limit:'200'})
    if (after) query.set('id','gt.'+after)
    const response = await fetch(projectUrl+'/rest/v1/vp_entries?'+query,{
      headers:{apikey:role,...(role.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+role})},
      signal:AbortSignal.timeout(20000),
    })
    if (!response.ok) throw Error('Album query failed')
    return response.json()
  },
  async rpc(op,p) {
    const response = await fetch(projectUrl+'/rest/v1/rpc/vp_dispatch',{
      method:'POST',headers:{apikey:role,...(role.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+role}),'Content-Type':'application/json'},
      body:JSON.stringify({op,p}),signal:AbortSignal.timeout(20000),
    })
    if (!response.ok) throw Error('Database request failed')
    return response.json()
  },
  async put(key,mime,bytes):Promise<Media> {
    await s3.send(new PutObjectCommand({Bucket:bucket,Key:key,ContentType:mime,Body:bytes}),
      {abortSignal:AbortSignal.timeout(45000)})
    return {key,mime,bytes:bytes.length,source}
  },
  async read(m,interval) {
    if (m.source!==source || !m.key.startsWith('virtualphotobooth/') ||
      !Number.isSafeInteger(m.bytes) || m.bytes<=0 || m.bytes>12_000_000) throw Error('Invalid media reference')
    const res = await s3.send(new GetObjectCommand({Bucket:bucket,Key:m.key,
      Range:interval?'bytes='+interval.start+'-'+interval.end:undefined}),{abortSignal:AbortSignal.timeout(45000)})
    const expected = interval?interval.end-interval.start+1:m.bytes
    if (!res.Body || res.ContentLength!==expected || (interval && res.ContentRange!=='bytes '+interval.start+'-'+interval.end+'/'+m.bytes)) {
      if (res.Body && 'destroy' in res.Body) res.Body.destroy()
      throw Error('Invalid media response')
    }
    return res.Body.transformToByteArray()
  },
}))
