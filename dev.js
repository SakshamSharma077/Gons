import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import arena from './api/arena.js'
const types = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  woff2: 'font/woff2',
  txt: 'text/plain',
  svg: 'image/svg+xml',
}
const server = createServer(async (req, res) => {
  const path = req.url.split('?')[0]
  const file = path === '/' ? 'index.html' : path.slice(1)
  try {
    if (!/^[\w.-]+$/.test(file)) throw Error()
    const bytes = await readFile(new URL('./public/' + file, import.meta.url))
    res.writeHead(200, { 'Content-Type': types[file.split('.').pop()] || 'application/octet-stream' })
    res.end(bytes)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
server.on('upgrade', (req, s, head) => arena.emit('upgrade', req, s, head))
server.listen(Number(process.env.PORT) || 4173, '127.0.0.1', () =>
  console.log('Listening on ' + server.address().port),
)
