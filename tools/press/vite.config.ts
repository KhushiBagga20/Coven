import { createWriteStream, mkdirSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'

const root = path.resolve(import.meta.dirname, '../..')
const out = path.join(root, 'src/assets/print')

/** Serves the press, and saves what it prints into src/assets/print. */
export default defineConfig({
  root,
  resolve: { alias: { '@': path.join(root, 'src') } },
  server: { port: 5190, strictPort: true, open: false },
  plugins: [
    {
      name: 'press',
      configureServer(server) {
        server.middlewares.use('/__press/', (req, res) => {
          const name = path.basename(req.url ?? '')
          if (req.method !== 'POST' || !/^[a-z0-9-]+\.webp$/.test(name)) {
            res.statusCode = 400
            return void res.end()
          }
          mkdirSync(out, { recursive: true })
          req.pipe(createWriteStream(path.join(out, name))).on('finish', () => res.end('ok'))
        })
      },
    },
  ],
})
