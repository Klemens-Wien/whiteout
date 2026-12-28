/** NORDIC ELITE online service: npm run build && npm run server. PORT, DB_FILE, TRUST_PROXY=1 behind a reverse proxy. */
import { createHash } from 'node:crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { dirname, extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createApi } from './api.ts'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist'), port = Number(process.env.PORT ?? 8787), file = process.env.DB_FILE ?? resolve(root, '..', 'data', 'nordic.db')
mkdirSync(dirname(file), { recursive: true }); const api = createApi({ file, trustProxy: process.env.TRUST_PROXY === '1' })
const MIME: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' }
const HOOK = 'window.__NE_SERVER=location.origin', csp = `default-src 'self'; script-src 'self' 'sha256-${createHash('sha256').update(HOOK).digest('base64')}'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; frame-ancestors 'self'; base-uri 'none'; form-action 'none'`
const page = () => readFileSync(join(root, 'index.html'), 'utf8').replace('<head>', `<head><script>${HOOK}</script>`)
const srv = createServer((req, res) => {
  const path = (req.url ?? '/').split('?')[0]!; if (path.startsWith('/api/')) { void api.handle(req, res); return }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return }
  let f: string; try { f = normalize(join(root, decodeURIComponent(path))) } catch { res.writeHead(400).end(); return }
  res.setHeader('x-content-type-options', 'nosniff'); res.setHeader('referrer-policy', 'no-referrer')
  if (path === '/' || path === '/index.html') { if (!existsSync(join(root, 'index.html'))) { res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' }).end('Erst "npm run build" ausführen.'); return } res.writeHead(200, { 'content-type': MIME['.html'], 'cache-control': 'no-cache', 'content-security-policy': csp }).end(page()); return }
  if (!f.startsWith(root + sep) || !existsSync(f) || !statSync(f).isFile()) { res.writeHead(404).end(); return }
  res.writeHead(200, { 'content-type': MIME[extname(f)] ?? 'application/octet-stream', 'content-length': statSync(f).size, 'cache-control': /-[\w-]{8}\.\w+$/.test(f) ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' }); if (req.method === 'HEAD') res.end(); else createReadStream(f).pipe(res)
})
srv.requestTimeout = 30_000; srv.listen(port, () => console.log(`NORDIC ELITE auf http://localhost:${port}`))
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { srv.close(); srv.closeAllConnections(); api.close(); process.exit(0) })
