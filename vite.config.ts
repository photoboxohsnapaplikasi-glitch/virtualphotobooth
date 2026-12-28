import { defineConfig } from 'vite'
const pages = process.env.DEPLOY_TARGET === 'pages'
const base = '/virtualphotobooth/docs/'
export default defineConfig({
  base: pages ? base : '/',
  plugins: pages ? [{
    name: 'pages-paths',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.tsx') || id.endsWith('/main.tsx')) return
      return code.replace(/(["'])\/(demo|booking|acara|photos\/|kitty\.webp|ohsnap\.webp|studio\/|#)/g,
        '$1' + base + '$2')
    }
  }] : []
})
