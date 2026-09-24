import fs from 'node:fs'
import path from 'node:path'
import type { IncomingMessage } from 'node:http'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const FUNCTIONS_DIR = path.resolve(import.meta.dirname, 'netlify/functions')

function readBody(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}

/**
 * Local development only: serves `netlify/functions/<name>.ts` at `/api/<name>`
 * so `npm run dev` works without the Netlify CLI. In production the same
 * handlers run as Netlify Functions (see each function's `config.path`).
 */
function netlifyFunctionsDev(): Plugin {
  return {
    name: 'ft-netlify-functions-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '')
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) process.env[key] = value
      }
      process.env.FT_LOCAL_DEV = '1'

      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const match = url.pathname.match(/^\/api\/([a-z0-9-]+)\/?$/)
        if (!match) return next()
        const file = path.join(FUNCTIONS_DIR, `${match[1]}.ts`)
        if (!fs.existsSync(file)) return next()
        try {
          const mod = (await server.ssrLoadModule(file)) as {
            default: (req: Request, ctx: unknown) => Promise<Response>
          }
          const method = req.method ?? 'GET'
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === 'string') headers.set(k, v)
            else if (Array.isArray(v)) headers.set(k, v.join(', '))
          }
          const body = method === 'GET' || method === 'HEAD' ? undefined : await readBody(req)
          const request = new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, {
            method,
            headers,
            body: body && body.length ? new Uint8Array(body) : undefined,
          })
          const response = await mod.default(request, { ip: req.socket.remoteAddress ?? '127.0.0.1' })
          res.statusCode = response.status
          response.headers.forEach((value, key) => {
            if (key.toLowerCase() !== 'set-cookie') res.setHeader(key, value)
          })
          const cookies = response.headers.getSetCookie()
          if (cookies.length) res.setHeader('set-cookie', cookies)
          res.end(Buffer.from(await response.arrayBuffer()))
        } catch (error) {
          if (error instanceof Error) server.ssrFixStacktrace(error)
          console.error(error)
          res.statusCode = 500
          res.setHeader('content-type', 'application/json')
          res.end(JSON.stringify({ error: { code: 'INTERNAL', message: 'Local function crashed — see terminal.' } }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), netlifyFunctionsDev()],
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    chunkSizeWarningLimit: 900,
  },
})
