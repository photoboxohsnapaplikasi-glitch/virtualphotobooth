// Static Vite build plus external API proxy using Vercel Build Output API v3.
// The project ref is public. Credentials belong exclusively to Supabase secrets.
import { build } from 'vite'
import { mkdir, rm, writeFile } from 'node:fs/promises'
const project = process.env.SUPABASE_PROJECT_REF
if (!project || !/^[a-z0-9]{20}$/.test(project))
  throw Error('Set SUPABASE_PROJECT_REF to the NEW Virtual Photobooth project ref.')
const target = '.vercel/output'
const endpoint = 'https://'+project+'.supabase.co/functions/v1/virtualphotobooth'
await rm(target,{ recursive:true,force:true })
await mkdir(target,{ recursive:true })
process.env.VITE_CLOUD_BACKEND = 'true'
delete process.env.DEPLOY_TARGET
await build({build:{outDir:target+'/static',emptyOutDir:true}})
const routeConfig = {
  version: 3,
  routes: [
    {src:'^/api/(.*)$',dest:endpoint+'/api/$1'},
    {src:'^/(admin|login|dashboard|booking|acara)/?$',headers:{'X-Robots-Tag':'noindex, nofollow'},continue:true},
    {src:'^/(admin|login|dashboard|booking|acara|demo)/?$',dest:'/index.html'},
    {src:'^/studio$',status:308,headers:{Location:'/studio/'}},
    {src:'^/studio/$',dest:'/studio/index.html'},
    {handle:'filesystem'},
    {src:'^/$',dest:'/index.html'},
  ],
}
await writeFile(target+'/config.json',JSON.stringify(routeConfig,null,2)+'\n')
