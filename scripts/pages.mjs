import { build } from 'vite'
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises'

const server = process.env.VITE_APP_URL?.replace(/\/$/, '')
if (server && (!server.startsWith('https://') || new URL(server).origin !== server))
  throw Error('Gunakan origin HTTPS server tanpa jalur tambahan.')
process.env.DEPLOY_TARGET = 'pages'
const base = '/virtualphotobooth/docs/'
await build({ build: { outDir: 'docs', emptyOutDir: true } })
await writeFile('docs/.nojekyll', '')
await cp('docs/index.html', 'docs/404.html')
for (const route of [
  'demo',
  'booking',
  'login',
  'admin',
  'dashboard',
  'acara',
]) {
  await mkdir('docs/' + route, { recursive: true })
  await cp('docs/index.html', 'docs/' + route + '/index.html')
}
for (const file of ['docs/studio/index.html', 'docs/studio/style.css']) {
  const content = await readFile(file, 'utf8')
  await writeFile(file, content.replace(/(href="|src="|url\()\//g, '$1' + base))
}
