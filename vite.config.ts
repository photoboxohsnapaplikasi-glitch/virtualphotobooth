import { defineConfig } from 'vite'

// The repo root also serves as the unbuilt GitHub Pages entry point.
// Only Vite should resolve the TypeScript entry, never a static browser.
export default defineConfig({
  base: process.env.DEPLOY_TARGET === 'pages' ? '/virtualphotobooth/docs/' : '/',
  plugins: [{
    name: 'ohsnap-entry',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html
          .replace(/<script>[\s\S]*?<\/script>/, '<link rel="icon" href="/mark.svg" />')
          .replace('<a href="./docs/">Buka OhSnap!</a>', '')
          .replace('</body>', '<script type="module" src="/app/main.tsx"></script></body>')
      }
    }
  }]
})
