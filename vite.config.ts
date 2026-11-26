import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'path'

/**
 * Dev only: serve SuperDoc's web-worker bundles as the files they are. They are self-contained (no imports);
 * through Vite's transform pipeline the 23 MB DOM worker grew to ~100 MB and opening a Word file took 15–25 s
 * instead of ~4 s. A production build already copies these files unchanged.
 */
function superDocWorkersAsIs(): Plugin {
  const dir = path.resolve(__dirname, 'node_modules/@superdoc/docx-engine/dist/assets')
  return {
    name: 'kltn:superdoc-workers-as-is',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = /\/@superdoc\/docx-engine\/dist\/assets\/([\w-]+-worker-entry-[\w-]+\.js)$/.exec((req.url ?? '').split('?')[0])
        if (!match) return next()
        const file = path.join(dir, match[1])
        if (!fs.existsSync(file)) return next()
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
        res.setHeader('Cache-Control', 'max-age=31536000, immutable') // content-hashed file names
        fs.createReadStream(file).pipe(res)
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  server: {
    watch: { ignored: ['**/artifacts/**'] },
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        // giống nginx production: bỏ tiền tố /api trước khi tới BE
        rewrite: (p) => p.replace(/^\/api/, ''),
      },
    },
  },
  plugins: [
    superDocWorkersAsIs(),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
