// Produce a single TypeScript file for Supabase's browser-based function editor.
// Keep the canonical validation, handler and adapter as the source of truth.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
const read = p => readFile(new URL('../'+p,import.meta.url),'utf8')
const dir = 'supabase/functions/virtualphotobooth/'
const imports = JSON.parse(await read(dir+'deno.json')).imports
const source = await Promise.all(['lib/validation.ts','lib/keepsake.ts',dir+'handler.ts',dir+'index.ts'].map(read))
const strip = s => s.replace(/^import .*\r?\n/gm,'').trim()
const text = [
  '// Generated from lib/validation.ts, lib/keepsake.ts and supabase/functions/virtualphotobooth by node scripts/export-edge.mjs.',
  '// Paste the entire file in the Supabase dashboard editor as index.ts. Do not paste credentials.',
  "import { z } from '"+imports.zod+"'",
  "import { S3Client, GetObjectCommand, PutObjectCommand } from '"+imports['@aws-sdk/client-s3']+"'",
  ...source.map(strip),
].join('\n\n')+'\n'
const out = new URL('../supabase/dashboard/',import.meta.url)
await mkdir(out,{recursive:true})
await writeFile(new URL('virtualphotobooth.ts.txt',out),text)
