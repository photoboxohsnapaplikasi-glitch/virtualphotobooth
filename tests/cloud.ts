import test from 'node:test'
import assert from 'node:assert/strict'
import { createHandler, type Cloud, type Media } from '../supabase/functions/virtualphotobooth/handler.ts'
import { defaults } from '../lib/config'

test('Edge API preserves frontend routes, cookie sessions, validation and authenticated media', async()=>{
  const origin='https://virtual.example.test'
  const adminPassword=crypto.randomUUID()
  const token='a'.repeat(64), owner='b'.repeat(64)
  const sha=async (s:string)=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex')
  const adminHash=await sha(token),ownerHash=await sha(owner)
  const oid=crypto.randomUUID(),event=crypto.randomUUID()
  const key='1234567890123-'+crypto.randomUUID()
  let status='Menunggu',outage=false, writes=0, reads=0, booking:unknown
  const objects=new Map<string,Uint8Array>()
  let detail:unknown, pages=0
  let photo:Media|undefined
  const rpc:Cloud['rpc']=async(op,p)=>{
    const admin=p.session===adminHash, mine=p.session===ownerHash
    if(op==='rate')return {status:200,body:{}}
    if(op==='settings')return {status:200,body:{...defaults,live:true}}
    if(op==='login')return p.admin&&p.adminOk?{status:200,body:{ok:true},token}:{status:401,body:{}}
    if(op==='booking_check')return booking?{status:200,body:booking,token:owner}:{status:202,body:{}}
    if(op==='booking_create'){
      booking={...p.data as object,id:oid,event,code:'OS-TEST',price:p.price,live:true,status}
      assert.ok(p.media)
      return {status:201,body:booking,token:owner}
    }
    if(op==='dashboard')return admin||mine?{status:200,body:{admin,orders:[booking]}}:{status:401,body:{}}
    if(op==='customer'){
      if(!admin)return {status:403,body:{}}
      status=String((p.data as Record<string,unknown>).status)
      return {status:200,body:{ok:true}}
    }
    if(op==='proof_check')return mine?{status:200,body:{ok:true}}:{status:403,body:{}}
    if(op==='proof_set')return {status:200,body:{ok:true}}
    if(op==='entry_check')return {status:status==='Dikonfirmasi'?200:409,body:{}}
    if(op==='entry_create'){detail=p.detail;photo=p.media as Media;return {status:201,body:{key}}}
    if(op==='event'){
      if(p.file&&!(admin||mine))return {status:403,body:{}}
      if(p.file)return {status:200,body:{},media:photo}
      return {status:200,body:{album:{locked:!mine},entries:[]}}
    }
    if(op==='logout')return {status:200,body:{ok:true},logout:true}
    return {status:404,body:{}}
  }
  const handler=createHandler({origins:[origin],adminEmail:'admin@example.test',adminPassword,rpc,
    async page(id,after){
      pages++
      assert.equal(id,event)
      return after ? [] : [{id:key,detail:{type:'Video',variant:'live'}}]
    },
    async put(key,mime,bytes){if(outage)throw Error('offline');writes++;objects.set(key,bytes);return {key,mime,bytes:bytes.length,source:'mock'}},
    async read(media,interval){if(outage)throw Error('offline');reads++;const data=objects.get(media.key)!;return interval?data.slice(interval.start,interval.end+1):data},
  })
  const send=(path:string, data?:FormData|object, cookie='', customOrigin=origin, range='')=>{
    const headers=new Headers({cookie,origin:customOrigin})
    if(range) headers.set('Range',range)
    if(data && !(data instanceof FormData))headers.set('Content-Type','application/json')
    return handler(new Request('https://mock.supabase.co/functions/v1/virtualphotobooth/api/'+path,{
      method:data?'POST':'GET',headers,body:data?(data instanceof FormData?data:JSON.stringify(data)):undefined,
    }))
  }
  assert.equal((await send('health')).status,200)
  assert.equal((await send('portal/dashboard')).status,401)
  const loginData={admin:true,code:'admin@example.test',password:adminPassword}
  assert.equal((await send('portal/login',loginData,'','https://wrong.test')).status,403)
  assert.equal((await send('portal/login',{...loginData,password:'wrong-password'})).status,401)
  const login=await send('portal/login',loginData)
  assert.equal(login.status,200)
  assert.doesNotMatch(await login.text(),/a{64}/)
  assert.match(login.headers.get('set-cookie')!,/HttpOnly; Secure; SameSite=Lax/)
  const cookie='ohsnap='+token,own='ohsnap='+owner
  const form=new FormData()
  const img=Uint8Array.of(255,216,255,217)
  form.set('image',new Blob([img],{type:'image/jpeg'}))
  const data={name:'QA',phone:'08123456789',email:'qa@example.test',address:'Kediri',kind:'Ulang tahun',first:'QA',
    nick:'QA',second:'',otherNick:'',place:'Kediri',date:'2099-01-01',theme:'Rose',
    colors:['#001122','#ffffff','#ff0011'],note:'',pack:0,privateAlbum:true,agreement:true}
  form.set('data',JSON.stringify(data))
  form.set('requestId',crypto.randomUUID())
  form.set('price','200000')
  form.set('mode','simulation')
  form.set('password',crypto.randomUUID())
  assert.equal((await send('order',form)).status,409)
  form.set('mode','live')
  assert.equal(writes,0)
  assert.equal((await send('order',form)).status,201)
  assert.equal((await send('order',form)).status,200)
  assert.equal(writes,1)
  const proof=new FormData()
  proof.set('id',oid);proof.set('image',new Blob([img],{type:'image/jpeg'}))
  assert.equal((await send('order',proof)).status,403)
  assert.equal((await send('order',proof,own)).status,200)
  const guest=new FormData()
  guest.set('id',event);guest.set('type','Video')
  // More than Vercel's typical Function limit: handled by the external Edge API.
  const video=new Uint8Array(5_000_000); video.set([26,69,223,163,1,2])
  guest.set('file',new Blob([video],{type:'video/webm'}))
  assert.equal((await send('event',guest)).status,409)
  assert.equal((await send('portal/customer',{id:oid,status:'Dikonfirmasi'},own)).status,403)
  assert.equal((await send('portal/customer',{id:oid,status:'Dikonfirmasi'},cookie)).status,200)
  outage=true
  assert.equal((await send('event',guest)).status,503)
  outage=false
  assert.equal((await send('event',guest)).status,201)
  const file='event?id='+event+'&owner=1&file='+key
  assert.equal((await send(file)).status,403)
  assert.equal(reads,0)
  const partial=await send(file,undefined,own,origin,'bytes=0-5')
  assert.equal(partial.status,206)
  assert.equal(partial.headers.get('content-range'),'bytes 0-5/5000000')
  assert.deepEqual(new Uint8Array(await partial.arrayBuffer()),video.subarray(0,6))
  assert.equal((await send(file,undefined,own,origin,'bytes=6000000-')).status,416)
  assert.equal(reads,1)
  assert.equal((await send('event?id='+event+'&file=../x')).status,400)
  const oversized=new Request('https://mock.supabase.co/functions/v1/virtualphotobooth/api/event',{
    method:'POST',headers:{origin,'content-type':'multipart/form-data; boundary=x','content-length':'14000000'},body:'x',
  })
  assert.equal((await handler(oversized)).status,413)
  const album='event?id='+event+'&owner=1&paged=1'
  assert.equal((await send(album)).status,403)
  assert.equal((await send(album+'&after=bad',undefined,own)).status,400)
  assert.equal(pages,0)
  const page=await (await send(album,undefined,own)).json()
  assert.equal(page.entries[0].variant,'live')
  assert.equal(page.next,key)
  assert.deepEqual((await (await send(album+'&after='+key,undefined,own)).json()).entries,[])
  const note=new FormData()
  note.set('id',event);note.set('type','Ucapan');note.set('note','Bahagia selalu')
  note.set('variant','note')
  assert.equal((await send('event',note)).status,400)
  note.set('author','Dina')
  note.set('variant','live')
  assert.equal((await send('event',note)).status,400)
  note.set('variant','note')
  assert.equal((await send('event',note)).status,201)
  assert.equal((detail as {variant:string}).variant,'note')
  assert.equal(new TextDecoder().decode(objects.get(photo!.key)),'Bahagia selalu')
  const logout=await send('portal/logout',{},own)
  assert.match(logout.headers.get('set-cookie')!,/Max-Age=0/)
})
