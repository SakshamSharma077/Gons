import { W, H, TAU, dx, dy, layout, clamp } from './world.js'
import { colors, ink, line, polygon } from './art.js'
const grey = '#657184',
  light = '#ffffffee'
function box(g, x, y, w, h, r, c = light) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = c
  g.fill()
  g.strokeStyle = '#19263828'
  g.lineWidth = 1
  g.stroke()
}
function label(g, s, x, y, size, c = ink, align = 'center', weight = 900, halo = false) {
  g.font = weight + ' ' + size + 'px Nunito,Arial,sans-serif'
  g.textAlign = align
  g.textBaseline = 'middle'
  if (halo) {
    g.strokeStyle = '#f8faf8'
    g.lineWidth = size * 0.24
    g.lineJoin = 'round'
    g.strokeText(s, x, y)
  }
  g.fillStyle = c
  g.fillText(s, x, y)
}
function ring(g, x, y, r, c, w) {
  g.beginPath()
  g.arc(x, y, r, 0, TAU)
  g.lineWidth = w
  g.strokeStyle = c
  g.stroke()
}
function field(g, cells, x, y, w, h, z) {
  const a = Math.floor(x) - 1,
    b = Math.floor(y) - 1
  g.fillStyle = '#263649'
  g.fillRect(x, y, w, h)
  g.fillStyle = '#f8faf8'
  for (let j = Math.max(0, b); j < Math.min(H, b + h + 4); j++)
    for (let i = Math.max(0, a); i < Math.min(W, a + w + 4); i++) {
      const id = j * W + i
      if (!cells[id]) continue
      g.fillRect(i - 0.51, j - 0.51, 1.02, 1.02)
    }
  for (let j = Math.max(0, b); j < Math.min(H, b + h + 4); j++)
    for (let i = Math.max(0, a); i < Math.min(W, a + w + 4); i++) {
      const id = j * W + i
      if (!cells[id]) continue
      const l = i - 0.5,
        t = j - 0.5
      g.fillStyle = '#dfe7e8'
      if (cells[id - W]) g.fillRect(l, t, 1, 1.2 / z)
      else {
        g.fillStyle = '#ced8dc'
        g.fillRect(l, t, 1, 0.075)
      }
      if (cells[id - 1]) {
        g.fillStyle = '#dfe7e8'
        g.fillRect(l, t, 1.2 / z, 1)
      }
    }
}
function overhead(g, w, h, cells, me, players, edges) {
  const z = Math.min((w - 56) / W, (h - 92) / H, 16)
  g.fillStyle = '#0e18268c'
  g.fillRect(0, 0, w, h)
  g.save()
  g.translate((w - z * W) / 2, (h - z * H) / 2)
  box(g, -10, -10, W * z + 20, H * z + 20, 15, '#263649')
  g.scale(z, z)
  g.fillStyle = '#ecf0ee'
  cells.forEach((c, i) => {
    if (c) g.fillRect(i % W, Math.floor(i / W), 1.015, 1.015)
  })
  g.fillStyle = grey
  for (const [i] of edges) g.fillRect((i % W) + 0.37, Math.floor(i / W) + 0.27, 0.26, 0.46)
  for (const p of players)
    if (p !== me) polygon(g, p.x + 0.5, p.y + 0.5, 0.44, p.sides, colors[p.c], 0, 0.1)
  ring(g, me.x + 0.5, me.y + 0.5, 1.2, ink, 0.23)
  polygon(g, me.x + 0.5, me.y + 0.5, 0.78, me.sides, colors[me.c], 0, 0.18)
  g.restore()
}
export class View {
  constructor(seed) {
    this.seed = seed
    this.cells = layout(seed).cells
    this.edges = []
    this.players = []
    this.bolts = []
    this.fx = []
    this.message = ''
    this.life = 0
  }
  receive(state, id, sound) {
    this.snapshot = state.p
    const old = this.players
    this.players = state.p
      .map(([pid, x, y, sides, c, dir, name, kills, shield, age, peak, bot, wind]) => {
        const q = old.find((p) => p.id === pid)
        return {
          id: pid,
          x: q?.x ?? x / 100,
          y: q?.y ?? y / 100,
          tx: x / 100,
          ty: y / 100,
          sides,
          c,
          dir,
          name,
          kills,
          shield,
          age,
          peak,
          bot,
          wind,
        }
      })
      .sort((a, b) => b.sides - a.sides || b.kills - a.kills || a.id - b.id)
    this.me = this.players.find((p) => p.id === id)
    if (state.e) this.edges = state.e
    const prev = this.bolts
    this.bolts = state.b.map(([id, x, y, c, dir]) => {
      const q = prev.find((b) => b.id === id)
      return { id, x: q?.x ?? x / 100, y: q?.y ?? y / 100, tx: x / 100, ty: y / 100, dir, c }
    })
    for (const [kind, x, y, c, who, n, by] of state.f) {
      if (kind === 'grow' && !state.e) this.edges = this.edges.filter(([i]) => i !== by)
      if (who === id && kind !== 'out') sound(kind)
      const mine = kind === 'out' && by === id
      if (mine) {
        sound('kill')
        this.message = (old.find((p) => p.id === who)?.name || 'Rival') + '  +' + n + ' edges'
        this.life = 1.4
      }
      if (kind === 'shoot') continue
      this.fx.push({
        x: x / 100,
        y: y / 100,
        c,
        kind,
        t: 0,
        txt: kind === 'grow' && who === id ? '+' + n : kind === 'cross' ? '×2' : '',
      })
    }
  }
  draw(g, w, h, t, dt, control) {
    const me = this.me
    if (!me) return
    const small = w < 740 || h < 480
    const z = small ? Math.min(w / 10.4, h / 8) : clamp(Math.min(h / 12, w / 17), 36, 83)
    for (const p of [...this.players, ...this.bolts]) {
      const f = 1 - Math.exp(-dt * (control.solo ? 45 : 30))
      p.x += (p.tx - p.x) * f
      p.y += (p.ty - p.y) * f
    }
    const left = me.x - w / 2 / z,
      top = me.y - h / 2 / z
    const visible = (x, y) =>
      x > left - 1.7 && y > top - 1.7 && x < left + w / z + 1.7 && y < top + h / z + 1.7
    g.save()
    g.scale(z, z)
    g.translate(-left, -top)
    field(g, this.cells, left, top, w / z, h / z, z)
    for (const [i, n] of this.edges) {
      const x = i % W,
        y = Math.floor(i / W)
      if (!visible(x, y)) continue
      g.save()
      g.translate(x, y)
      g.rotate(t * 1.85 + i * 2.13)
      for (let k = 0; k < Math.min(n, 3); k++) {
        const d = (k - (Math.min(n, 3) - 1) / 2) * 0.155
        line(g, -0.297, d, 0.297, d, 0.096, ink)
      }
      g.restore()
      if (n > 2) label(g, '×' + n, x + 0.31, y - 0.29, 12 / z, ink, 'center', 1000, true)
    }
    for (const p of [...this.players.filter((q) => q !== me), me]) {
      if (!visible(p.x, p.y)) continue
      const { x, y, c, dir, sides } = p
      if (p.shield > 0) ring(g, x, y, 0.475, '#00a58c', 0.035)
      if (p.wind) ring(g, x, y, 0.466, '#e24937', 0.05)
      polygon(g, x, y, 0.39, sides, colors[c], 0, Math.max(0.04, 2 / z))
      if (p === me || p.wind) {
        g.save()
        g.translate(x, y)
        g.rotate(Math.PI * 0.5 * dir)
        const col = p.wind ? '#ff4737' : ink
        line(g, 0.49, -0.116, 0.606, 0, 0.068, col)
        line(g, 0.49, 0.116, 0.606, 0, 0.068, col)
        g.restore()
      }
      if (sides >= 10)
        label(g, sides, x, y + 0.012, Math.min(0.29, 1.05 / String(sides).length), ink, 'center', 1000)
      if (p !== me) {
        const size = clamp(z * 0.22, 11, 15) / z
        label(g, p.name, x, y - 0.48 - size * 0.5, size, ink, 'center', 900, true)
      }
    }
    for (const b of this.bolts) {
      if (!visible(b.x, b.y)) continue
      const x = b.x,
        y = b.y,
        u = dx[b.dir],
        v = dy[b.dir]
      line(g, x - u * 0.79, y - v * 0.79, x, y, 0.145, '#ff503936')
      line(g, x - u * 0.32, y - v * 0.32, x + u * 0.32, y + v * 0.32, 0.137, ink)
      line(g, x - u * 0.3, y - v * 0.3, x + u * 0.3, y + v * 0.3, 0.075, '#ff5438')
    }
    for (const e of this.fx) {
      e.t += dt
      if (!visible(e.x, e.y)) continue
      g.globalAlpha = Math.max(0, 1 - e.t * 2.3)
      if (e.kind === 'out' || e.kind === 'cross') {
        for (let i = 0; i < 8; i++) {
          const x = Math.cos(i * 0.7854),
            y = Math.sin(i * 0.7854),
            r = 0.24 + 1.7 * e.t
          line(
            g,
            e.x + x * r,
            e.y + y * r,
            e.x + x * (r + 0.17),
            e.y + y * (r + 0.17),
            0.06,
            colors[e.c],
          )
        }
      } else ring(g, e.x, e.y, 0.13 + e.t * 0.88, '#419c8e', 0.03)
      if (e.txt) label(g, e.txt, e.x + 0.45, e.y - 0.37 - e.t, 17 / z, ink, 'center', 1000, true)
    }
    this.fx = this.fx.filter((e) => e.t < 0.46)
    g.restore()
    const rank = this.players.indexOf(me) + 1
    const online = this.players.filter((p) => !p.bot).length
    const topText = me.sides.toLocaleString() + ' edges'
    box(g, 12, 12, small ? 158 : 195, small ? 66 : 78, 12)
    polygon(g, 35, small ? 34 : 37, 13, me.sides, colors[me.c], 0, 2)
    label(g, topText, 57, small ? 35 : 38, small ? 18 : 22, ink, 'left', 1000)
    label(
      g,
      '#' + rank + '   ·   ' + me.kills + ' KO   ·   ' + (control.solo ? 'Solo' : online + ' online'),
      26,
      small ? 61 : 71,
      small ? 12 : 14,
      grey,
      'left',
    )
    if (!small) {
      const count = 10,
        rw = 176
      box(g, w - rw - 12, 59, rw, 41 + count * 23, 12)
      label(g, 'Top edges', w - rw + 2, 80, 14, ink, 'left')
      for (const [i, p] of this.players.slice(0, count).entries()) {
        const y = 106 + i * 23
        if (p === me) {
          g.fillStyle = '#d5f6ee'
          g.fillRect(w - rw - 10, y - 11, rw - 4, 22)
        }
        polygon(g, w - rw + 9, y, 6.4, p.sides, colors[p.c], 0, 1.25)
        label(
          g,
          p.name.length > 10 ? p.name.slice(0, 9) + '…' : p.name,
          w - rw + 23,
          y + 1,
          13,
          ink,
          'left',
          p === me ? 1000 : 800,
        )
        label(g, p.sides, w - 25, y + 1, 13, ink, 'right')
      }
    }
    if (small && this.life > 0) label(g, this.message, w / 2, h - 157, 15, ink, 'center', 900, true)
    if (!control.touch) {
      const hint =
        this.life > 0 && !small
          ? this.message
          : me.sides === 3
            ? 'Pick up a spinning edge'
            : me.age < 10
              ? 'Space to fire · Misses can be collected'
              : ''
      if (hint) {
        const width = hint.length * 7.4 + 30
        box(g, (w - width) / 2, h - 53, width, 35, 12)
        label(g, hint, w / 2, h - 35, 14)
      }
      if (!small) {
        box(g, 14, h - 48, 97, 34, 10)
        label(g, 'Tab   Map', 62, h - 30, 14)
      }
    } else {
      const stick = control.sticks[0]
      const a = stick?.x ?? 75,
        b = stick?.y ?? h - 86
      ring(g, a, b, 44, '#647789aa', 3)
      ring(g, a + (stick?.dx || 0), b + (stick?.dy || 0), 17, '#647789cf', 8)
      box(g, w - 127, h - 116, 105, 66, 25, me.sides > 3 ? '#35e0bae8' : '#e8efefdc')
      label(g, me.sides > 3 ? 'Fire' : 'Need 4', w - 75, h - 82, 16)
    }
    this.life -= dt
    if (control.map) overhead(g, w, h, this.cells, me, this.players, this.edges)
  }
}
