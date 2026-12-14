// Positions use tile units. Every turn starts at the center of an open tile.
export const W = 56
export const H = 38
export const TAU = 2 * Math.PI
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const directions = [1, W, -1, -W]
export const dx = [1, 0, -1, 0]
export const dy = [0, 1, 0, -1]
const names =
  'Pip Koi Comet Willow Lime Moss Fern Orbit Zest Echo Atlas Axel Finn Indy Rio Miso Rook Vale Bloom Gale Fizz Ivy Jem Theo Coco Maze Basil Kite Mia Lou Faye Ash Ada Birch Reef Nico Vega Ibis'.split(
    ' ',
  )
const pick = (a) => a[Math.floor(Math.random() * a.length)]
const col = (i) => i % W,
  row = (i) => Math.floor(i / W)
const distance = (p, q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y)
export function cleanName(s) {
  return typeof s === 'string'
    ? s
        .replace(/[^\p{L}\p{N} _.-]/gu, '')
        .trim()
        .slice(0, 14) || 'Rookie'
    : 'Rookie'
}
export function shape(n) {
  return (
    {
      3: 'Triangle',
      4: 'Square',
      5: 'Pentagon',
      6: 'Hexagon',
      7: 'Heptagon',
      8: 'Octagon',
      9: 'Nonagon',
      10: 'Decagon',
      11: 'Hendecagon',
      12: 'Dodecagon',
      20: 'Icosagon',
      100: 'Hectogon',
      1000: 'Chiliagon',
    }[n] || n.toLocaleString('en-US') + '-gon'
  )
}
export function layout(seed) {
  const cells = new Uint8Array(W * H)
  function rand(n) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return Math.floor((n * seed) / 4294967296)
  }
  function rect(x, y, w, h) {
    for (let j = y; j < y + h; j++) cells.fill(1, j * W + x, j * W + x + w)
  }
  // Carve offset rooms, then stitch adjacent centers with dogleg corridors.
  const rooms = []
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 6; x++) {
      const cx = 4 + x * 9 + rand(3),
        cy = 4 + y * 9 + rand(3)
      const rx = 1 + rand(3),
        ry = 1 + rand(3)
      rect(cx - rx, cy - ry, rx * 2 + 1, ry * 2 + 1)
      if (rx > 1 && ry > 1) rect(cx - 3, cy - 1, 7, 3)
      rooms.push([cx, cy])
    }
  function link([x, y], [a, b]) {
    if (a - x > 4) {
      const m = x + Math.floor((a - x) / 2)
      rect(x, y, m - x + 1, 1)
      rect(m, Math.min(y, b), 1, Math.abs(b - y) + 1)
      rect(m, b, a - m + 1, 1)
    } else {
      const m = y + Math.floor((b - y) / 2)
      rect(x, y, 1, m - y + 1)
      rect(Math.min(x, a), m, Math.abs(a - x) + 1, 1)
      rect(a, m, 1, b - m + 1)
    }
  }
  rooms.forEach((r, i) => {
    if (i % 6 !== 5) link(r, rooms[i + 1])
    if (i < 18) link(r, rooms[i + 6])
    const [x, y] = r
    if (i % 6 !== 5 && rand(3) === 0) rect(x, y + 2, 10, 1)
  })
  // Mark reachable tiles. Optional alcoves must not become isolated spawn pockets.
  const first = rooms[0][0] + rooms[0][1] * W,
    open = [first]
  cells[first] = 2
  for (const i of open)
    for (const d of directions)
      if (cells[i + d] === 1) {
        cells[i + d] = 2
        open.push(i + d)
      }
  for (let i = 0; i < cells.length; i++) cells[i] = +(cells[i] === 2)
  return { cells, open }
}

function position(p) {
  p.x = col(p.cell) + dx[p.dir] * p.travel
  p.y = row(p.cell) + dy[p.dir] * p.travel
}
function grow(p, n) {
  p.sides += n
  p.peak = Math.max(p.peak, p.sides)
}
export class World {
  constructor(bots = 25, seed = Math.floor(Math.random() * 4294967296)) {
    this.seed = seed
    const { cells, open } = layout(seed)
    this.cells = cells
    this.open = open
    this.players = []
    this.edges = new Map()
    this.bolts = []
    this.events = []
    this.queue = []
    this.time = 0
    this.uid = 0
    this.refill = 0
    this.visit = new Int32Array(cells.length)
    this.search = 0
    this.target = Math.floor(open.length * 0.105)
    while (this.edges.size < this.target) this.drop(pick(open))
    for (let i = 0; i < bots; i++) {
      const p = this.join(names[i % names.length], i % 6, true)
      p.sides = p.peak = [63, 42, 28, 19, 14][i] ?? 3 + Math.floor(Math.random() * 6)
    }
  }
  // An interrupted online run can continue locally with its last authoritative snapshot.
  static resume(seed, state, id) {
    const w = new World(0, seed)
    w.edges.clear()
    for (const [i, v] of state.e) w.drop(i, v)
    for (const [pid, x, y, sides, c, dir, name, kills, shield, age, peak] of state.p) {
      const p = w.join(name, c, pid !== id, false)
      Object.assign(p, {
        id: pid,
        sides,
        dir,
        kills,
        peak,
        shield: pid === id ? 1.6 : shield / 100,
        spawn: -age,
        cell: Math.round(x / 100) + W * Math.round(y / 100),
      })
      position(p)
      w.uid = Math.max(w.uid, pid)
    }
    return w
  }
  drop(i, n = 1, delay = 0) {
    if (!this.cells[i]) return
    this.edges.set(i, { count: (this.edges.get(i)?.count || 0) + n, ready: this.time + delay })
  }
  spawn(bot) {
    let best,
      quality = -Infinity
    for (let n = 0; n < 42; n++) {
      const i = pick(this.open)
      if (this.edges.has(i) && n < 38) continue
      const x = col(i),
        y = row(i)
      let d = 16
      for (const q of this.players) d = Math.min(d, Math.abs(q.x - x) + Math.abs(q.y - y))
      const s =
        d +
        (bot ? 0 : Math.min(x, y, W - 1 - x, H - 1 - y, 6) * 0.65) +
        directions.filter((k) => this.cells[i + k]).length * 0.35
      if (s > quality) {
        quality = s
        best = i
      }
      if (d > (bot ? 3 : 8) && (bot || Math.min(x, y, W - 1 - x, H - 1 - y) > 4)) break
    }
    return best
  }
  join(name, color, bot = false, starter = true) {
    const cell = this.spawn(bot)
    const exits = [0, 1, 2, 3].filter((d) => this.cells[cell + directions[d]])
    const dir = pick(exits)
    const p = {
      id: ++this.uid,
      name: cleanName(name),
      c: Number.isInteger(color) && color >= 0 && color < 6 ? color : 0,
      cell,
      dir,
      travel: 0,
      sides: 3,
      peak: 3,
      kills: 0,
      bot,
      spawn: this.time,
      shield: bot ? 1 : 5,
      cool: 0,
      input: {},
      wind: 0,
    }
    position(p)
    this.players.push(p)
    if (!bot && starter) {
      const near = cell + directions[dir]
      if (!this.edges.has(near)) this.drop(near)
      for (const d of exits) {
        const far = cell + directions[d] * 3
        if (this.cells[far] && this.cells[far - directions[d]] && !this.edges.has(far)) {
          this.drop(far)
          break
        }
      }
    }
    return p
  }
  leave(p) {
    this.players = this.players.filter((q) => q !== p)
    this.bolts = this.bolts.filter((b) => b.owner !== p)
  }
  event(type, p, n = 0, by = 0) {
    this.events.push([type, Math.round(p.x * 100), Math.round(p.y * 100), p.c, p.id, n, by])
  }
  findEdge(p) {
    const seen = this.visit,
      stamp = ++this.search,
      start = p.cell
    const todo = [start],
      first = [-1],
      order = pick([0, 1, 2, 3])
    seen[start] = stamp
    for (let k = 0; k < todo.length && k < 95; k++) {
      const i = todo[k]
      if (k && this.edges.has(i)) return first[k]
      for (let j = 0; j < 4; j++) {
        const d = (order + j) % 4,
          next = i + directions[d]
        if (seen[next] === stamp || !this.cells[next]) continue
        seen[next] = stamp
        todo.push(next)
        first.push(k ? first[k] : d)
      }
    }
    return this.cells[start + directions[p.dir]]
      ? p.dir
      : pick([0, 1, 2, 3].filter((d) => this.cells[start + directions[d]]))
  }
  plan(p) {
    let rival,
      dir,
      closest = 7.8
    const x = col(p.cell),
      y = row(p.cell)
    for (const q of this.players) {
      if (q === p || q.shield > 0) continue
      const a = q.x - x,
        b = q.y - y,
        d = Math.abs(a) + Math.abs(b)
      if (d < 0.45 || d >= closest || Math.min(Math.abs(a), Math.abs(b)) > 0.29) continue
      const face = Math.abs(a) > Math.abs(b) ? (a > 0 ? 0 : 2) : b > 0 ? 1 : 3
      let open = true
      for (let j = 1; j <= Math.round(d); j++)
        if (!this.cells[p.cell + directions[face] * j]) open = false
      if (open) {
        rival = q
        dir = face
        closest = d
      }
    }
    const dodge = this.bolts.find(
      (b) =>
        b.owner !== p &&
        distance(p, b) < 3.4 &&
        Math.abs((x - b.x) * dy[b.dir] - (y - b.y) * dx[b.dir]) < 0.35 &&
        (x - b.x) * dx[b.dir] + (y - b.y) * dy[b.dir] > 0,
    )
    if (dodge && Math.random() < 0.58) {
      for (const d of [(dodge.dir + 1) % 4, (dodge.dir + 3) % 4])
        if (this.cells[p.cell + directions[d]]) return d
    }
    if (rival && p.sides > 3 && p.cool <= 0 && Math.random() < (rival.bot ? 0.41 : 0.25)) {
      p.wind = rival.bot ? 0.16 : 0.4
      return dir
    }
    if (rival && p.sides === 3 && closest < 3 && !this.edges.has(p.cell + directions[dir])) {
      const exits = [0, 1, 2, 3].filter((d) => d !== dir && this.cells[p.cell + directions[d]])
      if (exits.length) return pick(exits)
    }
    return this.findEdge(p)
  }
  collect(p) {
    const edge = this.edges.get(p.cell)
    if (!edge || edge.ready > this.time) return
    grow(p, edge.count)
    this.edges.delete(p.cell)
    this.event('grow', p, edge.count, p.cell)
  }
  shoot(p) {
    p.shield = 0
    p.sides--
    p.cool = (p.bot ? 0.42 : 0.13) + 0.29 / (1 + 0.09 * (p.sides - 3))
    this.bolts.push({
      id: ++this.uid,
      x: p.x,
      y: p.y,
      dir: p.dir,
      owner: p,
      c: p.c,
      speed: (p.bot ? 7.2 : 9.4) + Math.min(4, Math.log2(p.sides / 3) * 0.92),
    })
    this.event('shoot', p)
  }
  advance(p, dt) {
    p.shield = Math.max(0, p.shield - dt)
    p.cool -= dt
    const i = p.input
    if (p.bot && p.travel === 0) {
      if (p.wind > 0) {
        p.wind = Math.max(0, p.wind - dt)
        if (!p.wind && p.sides > 3) this.shoot(p)
        return
      }
      i.dir = this.plan(p)
      if (p.wind) {
        p.dir = i.dir
        return
      }
    }
    if (!p.bot && i.dir >= 0 && p.shield > 3) p.shield = 3
    // Reversing is immediate. Other turns are buffered until the next junction.
    if (!p.bot && p.travel && i.dir >= 0 && i.dir !== p.dir && i.dir !== (p.dir + 2) % 4)
      p.queued = i.dir
    if (p.travel && i.dir === (p.dir + 2) % 4) {
      p.cell += directions[p.dir]
      p.dir = i.dir
      p.travel = 1 - p.travel
      p.queued = null
    }
    if (!p.travel) {
      this.collect(p)
      if (p.queued != null && i.dir < 0) i.dir = p.queued
      p.queued = null
      if (i.dir >= 0) p.dir = i.dir
    }
    if (i.fire && p.cool <= 0 && p.sides > 3) {
      if (p.queued != null) p.fireOnTurn = true
      else this.shoot(p)
    }
    if (!p.travel && p.fireOnTurn) {
      p.fireOnTurn = false
      if (p.cool <= 0 && p.sides > 3) this.shoot(p)
    }
    i.fire = false
    if (p.travel === 0 && (i.dir == null || i.dir < 0 || !this.cells[p.cell + directions[p.dir]])) return
    p.travel += dt * (p.bot ? 3.25 + (p.id % 5) * 0.17 : 5.15)
    if (p.travel >= 1) {
      p.cell += directions[p.dir]
      p.travel = 0
      position(p)
      this.collect(p)
    } else position(p)
  }
  resolve(b, victim) {
    const p = b.owner
    victim.killer = p.name
    this.players.splice(this.players.indexOf(victim), 1)
    if (victim.bot) this.queue.push({ at: this.time + 1.65, c: victim.c, name: victim.name })
    // Keep the hunt risky for leaders. One clean hit wins the duel at any size.
    let gain = 0
    if (this.players.includes(p)) {
      p.kills++
      gain = Math.ceil(victim.sides * 0.67)
      grow(p, gain)
    }
    const impact = Math.round(victim.x) + W * Math.round(victim.y)
    const pile = victim.sides - gain
    if (pile) this.drop(impact, pile, 0.15)
    this.event('out', victim, gain, p.id)
  }
  project(dt) {
    const live = []
    for (const b of this.bolts) {
      const last = Math.round(b.x) + W * Math.round(b.y)
      b.x += dx[b.dir] * b.speed * dt
      b.y += dy[b.dir] * b.speed * dt
      if (!this.cells[Math.round(b.x) + W * Math.round(b.y)]) {
        this.drop(last, 1, 0.28)
        this.event('wall', b)
        continue
      }
      const other = live.findIndex((q) => q.dir === (b.dir + 2) % 4 && distance(b, q) < 0.48)
      if (other >= 0) {
        // Counterfire leaves a double pickup to fight over.
        live.splice(other, 1)
        this.drop(Math.round(b.x) + W * Math.round(b.y), 2, 0.1)
        this.event('cross', b)
        continue
      }
      const victim = this.players.find(
        (q) => q !== b.owner && !q.shield && Math.hypot(b.x - q.x, b.y - q.y) < 0.45,
      )
      if (victim) this.resolve(b, victim)
      else live.push(b)
    }
    this.bolts = live
  }
  step(dt) {
    this.time += dt
    while (this.queue.length && this.queue[0].at <= this.time) {
      const { name, c } = this.queue.shift()
      this.join(name, c, true)
    }
    this.refill -= dt
    if (this.refill <= 0 && this.edges.size < this.target) {
      this.refill = 0.05
      const i = pick(this.open)
      if (!this.edges.has(i) && !this.players.some((p) => p.cell === i)) this.drop(i)
    }
    for (const p of this.players) this.advance(p, dt)
    this.project(dt)
  }
  packetEdges() {
    return Array.from(this.edges, ([i, e]) => [i, e.count])
  }
  packet(withEdges = true) {
    const r = Math.round
    return {
      p: this.players.map((p) => [
        p.id,
        r(p.x * 100),
        r(p.y * 100),
        p.sides,
        p.c,
        p.dir,
        p.name,
        p.kills,
        r(p.shield * 100),
        Math.floor(this.time - p.spawn),
        p.peak,
        +p.bot,
        +!!p.wind,
      ]),
      b: this.bolts.map((b) => [b.id, r(b.x * 100), r(b.y * 100), b.c, b.dir]),
      e: withEdges ? this.packetEdges() : undefined,
      f: this.events.splice(0),
    }
  }
}
