import fs from 'fs'
import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const port = 4173
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.map': 'application/json'
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${port}`)
  let pathname = decodeURIComponent(url.pathname)
  if (req.method === 'POST' && pathname === '/__record') {
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    const outDir = path.join(root, 'out')
    fs.mkdirSync(outDir, { recursive: true })
    const stamp = new Date().toLocaleString('zh-CN', { hour12: false }).replace(/[/: ]/g, '-')
    const file = path.join(outDir, `tiaoyitiao-${stamp}.webm`)
    const buf = Buffer.concat(chunks)
    fs.writeFileSync(file, buf)
    console.log('record.saved===>', { file, bytes: buf.length })
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify({ ok: true, file, bytes: buf.length }))
    return
  }
  if (pathname === '/') pathname = '/src/view/index.html'
  const file = path.normalize(path.join(root, pathname))
  if (!file.startsWith(root)) {
    res.writeHead(403)
    res.end('forbidden')
    return
  }
  fs.readFile(file, (error, data) => {
    if (error) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' })
    res.end(data)
  })
})

server.listen(port, '127.0.0.1', () => {
  console.log(`跳一跳页面 http://127.0.0.1:${port}/`)
})
