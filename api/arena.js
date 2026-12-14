import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import { World, clamp } from '../public/world.js'

const server = createServer((req, res) => {
  res.writeHead(426, { 'Content-Type': 'text/plain' })
  res.end('WebSocket connection required')
})
const sockets = new WebSocketServer({ server, maxPayload: 512, perMessageDeflate: false })
const rooms = new Set()
function createRoom() {
  const world = new World(14),
    clients = new Map()
  let tick = 0
  const room = { world, clients }
  rooms.add(room)
  // Rooms live only as long as their last human. No timer runs between games.
  const timer = setInterval(() => {
    world.step(0.02)
    if (++tick % 3) return
    const state = world.packet(tick % 12 === 0)
    const data = JSON.stringify(state)
    for (const [ws, p] of clients) {
      if (ws.readyState !== 1) continue
      if (world.time - p.spawn >= 240 && world.players.includes(p)) {
        ws.send(JSON.stringify({ end: [p.score, p.kills, p.peak, 240, null] }))
        clients.delete(ws)
        world.leave(p)
        ws.close(1000, 'Run complete')
      } else if (!world.players.includes(p)) {
        const event = state.f.find((e) => e[0] === 'out' && e[4] === p.id)
        const killer = world.players.find((q) => q.id === event?.[5])
        ws.send(
          JSON.stringify({
            ...state,
            end: [p.score, p.kills, p.peak, Math.round(world.time - p.spawn), killer?.name || 'a rival'],
          }),
        )
        clients.delete(ws)
        ws.close(1000, 'Round over')
      } else if (ws.bufferedAmount < 65000) ws.send(data)
    }
    if (!clients.size) {
      clearInterval(timer)
      rooms.delete(room)
    }
  }, 20)
  return room
}
sockets.on('connection', (ws, req) => {
  let room,
    p,
    deadline = Date.now() + 5000,
    windowStart = Date.now(),
    count = 0
  const origin = req.headers.origin
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== req.headers.host)) {
    ws.close(1008)
    return
  }
  const watchdog = setInterval(() => {
    if (Date.now() > deadline) ws.terminate()
  }, 2000)
  ws.on('error', () => ws.terminate())
  ws.on('close', () => {
    clearInterval(watchdog)
    if (room?.clients.delete(ws)) room.world.leave(p)
  })
  ws.on('message', (raw, binary) => {
    const now = Date.now()
    if (now - windowStart > 1000) {
      windowStart = now
      count = 0
    }
    if (binary || ++count > 100) {
      ws.close(1008)
      return
    }
    let m
    try {
      m = JSON.parse(raw.toString())
    } catch {
      return
    }
    if (!Array.isArray(m)) return
    if (!p) {
      if (m[0] !== 'join') return
      room = [...rooms].find((r) => r.clients.size < 12) || createRoom()
      p = room.world.join(m[1], m[2])
      room.clients.set(ws, p)
      ws.send(JSON.stringify({ id: p.id }))
    } else if (m.length === 5 && m.every(Number.isFinite)) {
      p.input = {
        x: clamp(m[0], -1, 1),
        y: clamp(m[1], -1, 1),
        a: clamp(m[2], -Math.PI, Math.PI),
        fire: p.input.fire || m[3] === 1,
        dash: p.input.dash || m[4] === 1,
      }
    }
    deadline = now + 16000
  })
})
export default server
