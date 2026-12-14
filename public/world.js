// Shared simulation. Time is measured in seconds, distance in arena units.
export const W = 2880,
  H = 2160,
  DASH = 3,
  MAX = 12,
  TAU = 2 * Math.PI
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const radius = (p) => 20 + 1.75 * (p.sides - 3)
const random = (n) => Math.random() * n,
  dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const names = [
  'Pixel',
  'Gizmo',
  'Orbit',
  'Comet',
  'Jelly',
  'Zigzag',
  'Noodle',
  'Lyra',
  'Rush',
  'Flux',
  'Mochi',
  'Blitz',
  'Luma',
  'Echo',
  'Soda',
  'Nova',
  'Pogo',
  'Zest',
  'Miso',
  'Taro',
  'Dusk',
  'Jinx',
  'Rocket',
  'Sprout',
]
export const walls = []
for (const fx of [false, true])
  for (const fy of [false, true]) {
    for (const [x, y, w, h] of [
      [250, 240, 400, 74],
      [250, 314, 78, 192],
      [900, 100, 78, 325],
      [587, 560, 292, 80],
      [590, 640, 78, 154],
      [1080, 676, 80, 210],
      [1160, 676, 125, 80],
      [130, 800, 220, 72],
      [1300, 360, 140, 76],
      [851, 990, 76, 90],
    ]) {
      walls.push([fx ? W - x - w : x, fy ? H - y - h : y, w, h])
    }
  }
function inside(x, y, r) {
  return (
    x < r ||
    y < r ||
    x > W - r ||
    y > H - r ||
    walls.some(([a, b, w, h]) => x > a - r && x < a + w + r && y > b - r && y < b + h + r)
  )
}
function move(p, dx, dy) {
  const r = radius(p)
  p.x = clamp(p.x + dx, r, W - r)
  p.y = clamp(p.y + dy, r, H - r)
  for (const [x, y, w, h] of walls) {
    const vx = p.x - clamp(p.x, x, x + w),
      vy = p.y - clamp(p.y, y, y + h)
    if (Math.abs(vx) >= r || Math.abs(vy) >= r) continue
    const d = Math.hypot(vx, vy)
    if (d > 0 && d < r) {
      p.x += vx * (r / d - 1)
      p.y += vy * (r / d - 1)
    }
  }
}
function clear(p, q, d) {
  for (let t = 0; t < 1; t += 30 / d)
    if (inside(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, 5)) return false
  return true
}
export function cleanName(s) {
  return typeof s === 'string'
    ? s
        .replace(/[^\p{L}\p{N} _.-]/gu, '')
        .trim()
        .slice(0, 14) || 'Rookie'
    : 'Rookie'
}
export class World {
  constructor(bots = 17) {
    this.players = []
    this.edges = []
    this.bolts = []
    this.events = []
    this.uid = 0
    this.time = 0
    this.spawnClock = 0
    this.queue = []
    for (let i = 0; i < 142; i++) this.seed()
    for (let i = 0; i < bots; i++) this.join(names[i % names.length], i % 6, true)
  }
  point(avoid = 0) {
    for (let i = 0; ; i++) {
      const x = 66 + random(W - 132),
        y = 66 + random(H - 132)
      if (
        !inside(x, y, 48) &&
        (i > 65 || !avoid || this.players.every((p) => dist({ x, y }, p) > avoid))
      )
        return { x, y }
    }
  }
  seed(at = this.point()) {
    this.edges.push({ ...at, id: ++this.uid, c: Math.floor(random(6)) })
  }
  join(name, color, bot = false) {
    const p = {
      ...this.point(bot ? 180 : 340),
      id: ++this.uid,
      name: cleanName(name),
      c: Number.isInteger(color) && color >= 0 && color < 6 ? color : 0,
      bot,
      sides: bot ? 3 + Math.floor(random(4)) : 3,
      score: 0,
      kills: 0,
      peak: 3,
      spawn: this.time,
      a: 0,
      vx: 0,
      vy: 0,
      fire: 0,
      shield: bot ? 1 : 3,
      dash: 0,
      burst: 0,
      think: 0,
      turn: random(2) < 1 ? -1 : 1,
      input: {},
    }
    this.players.push(p)
    if (!bot)
      for (let i = 0; i < 3; i++) {
        let a = random(TAU),
          x = p.x + Math.cos(a) * 110,
          y = p.y + Math.sin(a) * 110
        if (!inside(x, y, 22) && this.edges.length < 155) this.seed({ x, y })
      }
    return p
  }
  leave(p) {
    this.players = this.players.filter((q) => q !== p)
    this.bolts = this.bolts.filter((b) => b.p !== p)
  }
  emit(type, p, target = 0) {
    this.events.push([type, Math.round(p.x), Math.round(p.y), p.c, p.id, target])
  }
  brain(p) {
    p.think = 0.16 + random(0.18)
    let enemy,
      food,
      range = 470,
      near = 660
    for (const q of this.players) {
      if (q === p || q.shield > 0.5) continue
      const d = dist(p, q)
      if (d < range && clear(p, q, d)) {
        range = d
        enemy = q
      }
    }
    for (const e of this.edges) {
      const d = dist(p, e)
      if (d < near && clear(p, e, d)) {
        near = d
        food = e
      }
    }
    if (random(1) < 0.09) p.turn *= -1
    const aim = enemy || food
    const skill = enemy?.bot ? 0.13 : 0.27
    let a = aim ? Math.atan2(aim.y - p.y, aim.x - p.x) : p.a + 0.55
    let heading = a
    if (enemy) {
      if (food && near < 180 && p.sides < 6) heading = Math.atan2(food.y - p.y, food.x - p.x)
      else heading += p.turn * (range < 135 ? 2.5 : range < 295 ? 1.5 : 0.55)
      a += (random(2) - 1) * skill
    }
    for (
      let i = 0;
      i < 6 && inside(p.x + 68 * Math.cos(heading), p.y + 68 * Math.sin(heading), radius(p));
      i++
    )
      heading += p.turn * 0.88
    p.input = {
      x: Math.cos(heading),
      y: Math.sin(heading),
      a,
      fire: !!enemy && random(1) < 0.47,
      dash: !!enemy && range < 145 && random(1) < 0.18,
    }
  }
  step(dt) {
    this.time += dt
    while (this.queue.length && this.queue[0].t <= this.time) {
      const { name, c } = this.queue.shift()
      this.join(name, c, true)
    }
    this.spawnClock -= dt
    if (this.spawnClock <= 0) {
      this.spawnClock = 0.09
      if (this.edges.length < 142) this.seed()
    }
    for (const p of this.players) {
      if (p.bot && (p.think -= dt) <= 0) this.brain(p)
      const i = p.input
      p.fire -= dt
      p.shield = Math.max(0, p.shield - dt)
      p.dash = Math.max(0, p.dash - dt)
      p.burst -= dt
      p.a = i.a || 0
      const len = Math.hypot(i.x || 0, i.y || 0)
      const dx = (i.x || 0) / Math.max(1, len),
        dy = (i.y || 0) / Math.max(1, len)
      if (i.dash && !p.dash) {
        p.dash = DASH
        p.burst = 0.15
        p.shield = Math.max(0.2, p.shield)
        p.vx = 910 * (len ? dx : Math.cos(p.a))
        p.vy = 910 * (len ? dy : Math.sin(p.a))
        this.emit('dash', p)
      }
      i.dash = false
      if (p.burst <= 0) {
        const speed = (p.bot ? 172 : 242) - (p.sides - 3) * 4
        p.vx = dx * speed
        p.vy = dy * speed
      }
      move(p, p.vx * dt, p.vy * dt)
      for (let j = this.edges.length - 1; j >= 0; j--) {
        const e = this.edges[j]
        if (Math.abs(e.x - p.x) < 55 && dist(p, e) < radius(p) + 18) {
          this.edges.splice(j, 1)
          p.score += 10
          p.sides = Math.min(MAX, p.sides + 1)
          p.peak = Math.max(p.sides, p.peak)
          this.emit('grow', p)
        }
      }
      if (i.fire && p.fire <= 0 && p.burst <= 0) {
        p.fire = (p.bot ? 1.04 : 0.53) - 0.03 * (p.sides - 3)
        if (p.shield > 0.5) p.shield = 0
        if (p.sides > 3) p.sides--
        this.bolts.push({
          x: p.x,
          y: p.y,
          id: ++this.uid,
          p,
          c: p.c,
          a: p.a,
          life: 1.25,
          vx: Math.cos(p.a) * (p.bot ? 407 : 638),
          vy: Math.sin(p.a) * (p.bot ? 407 : 638),
        })
        this.emit('shoot', p)
      }
      if (!p.bot) i.fire = false
    }
    for (let j = this.bolts.length - 1; j >= 0; j--) {
      const b = this.bolts[j]
      b.life -= dt
      for (let n = 0; n < 2 && b.life > 0; n++) {
        b.x += (b.vx * dt) / 2
        b.y += (b.vy * dt) / 2
        if (inside(b.x, b.y, 5)) {
          this.emit('spark', b)
          b.life = 0
          break
        }
        for (const q of this.players) {
          if (q === b.p || q.shield > 0 || Math.abs(q.x - b.x) > 55 || dist(b, q) > radius(q) + 10)
            continue
          b.life = 0
          const out = q.sides === 3
          b.p.score += out ? 100 : 25
          if (out) {
            b.p.kills++
            this.emit('out', q, b.p.id)
            this.players.splice(this.players.indexOf(q), 1)
            if (q.bot) this.queue.push({ t: this.time + 2, name: q.name, c: q.c })
          } else {
            q.sides = Math.max(3, q.sides - 2)
            q.shield = 0.45
            move(q, Math.cos(b.a) * 16, Math.sin(b.a) * 16)
            this.emit('hit', q, b.p.id)
          }
          for (let k = 0; k < (out ? 5 : 1) && this.edges.length < 170; k++) {
            const a = random(TAU),
              x = q.x + Math.cos(a) * 66,
              y = q.y + Math.sin(a) * 66
            if (!inside(x, y, 14)) this.seed({ x, y })
          }
          break
        }
      }
      if (b.life <= 0) this.bolts.splice(j, 1)
    }
  }
  // Compact arrays keep online payloads small. The same packets drive solo rendering.
  packet(withEdges = true) {
    const r = Math.round
    return {
      p: this.players.map((p) => [
        p.id,
        r(p.x),
        r(p.y),
        p.sides,
        p.c,
        r(p.a * 100),
        p.name,
        p.score,
        p.kills,
        r(p.shield * 100),
        r(p.dash * 100),
        +p.bot,
        r(this.time - p.spawn),
        p.peak,
      ]),
      b: this.bolts.map((b) => [b.id, r(b.x), r(b.y), b.c, r(b.a * 100)]),
      e: withEdges ? this.edges.map((e) => [e.id, r(e.x), r(e.y), e.c]) : undefined,
      f: this.events.splice(0),
    }
  }
}
