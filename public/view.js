import { W, H, walls, TAU, DASH, clamp } from './world.js'
import { colors, line, gem, path, glow, dot, star } from './art.js'

const { cos, sin, PI } = Math
const panel = '#0d0c31de',
  faint = '#b5b7e2',
  white = '#fff',
  gold = '#ffdb44'
function box(g, x, y, w, h, r, col, border) {
  g.beginPath()
  g.roundRect(x, y, w, h, r)
  g.fillStyle = col
  g.fill()
  if (border) {
    g.strokeStyle = border
    g.lineWidth = 1.5
    g.stroke()
  }
}
function label(g, s, x, y, size, c = white, align = 'center', border = false) {
  g.font = '900 ' + size + 'px Nunito, sans-serif'
  g.textAlign = align
  g.textBaseline = 'middle'
  if (border) {
    g.lineWidth = 4
    g.strokeStyle = '#0b0b2e'
    g.lineJoin = 'round'
    g.strokeText(s, x, y)
  }
  g.fillStyle = c
  g.fillText(s, x, y)
}
function ring(g, x, y, r, c, w = 2, f = 1) {
  g.beginPath()
  g.arc(x, y, r, -PI / 2, TAU * f - PI / 2)
  g.lineWidth = w
  g.strokeStyle = c
  g.stroke()
}
function crown(g, x, y) {
  g.save()
  g.translate(x, y)
  path(
    g,
    [
      [-10, 4],
      [-13, -7],
      [-5, -2],
      [0, -10],
      [5, -2],
      [13, -7],
      [10, 4],
    ],
    gold,
    '#452553',
    2,
  )
  g.restore()
}
function map(g, w, h, me, players, leader, small) {
  const size = small ? 92 : 164,
    k = size / W,
    hh = H * k,
    x = w - size - 18,
    y = h - hh - 18
  box(g, x - 5, y - 5, size + 10, hh + 10, 13, panel, '#827bf066')
  g.save()
  g.translate(x, y)
  g.fillStyle = '#504b86'
  for (const [a, b, r, s] of walls) g.fillRect(a * k, b * k, r * k, s * k)
  for (const p of players)
    if (p !== me) dot(g, p.x * k, p.y * k, p === leader ? 3 : 2, p === leader ? gold : colors[p.c])
  ring(g, me.x * k, me.y * k, 4.4, white, 1.6)
  dot(g, me.x * k, me.y * k, 2.7, colors[me.c])
  g.restore()
}
function floor(g, x, y, w, h, t) {
  g.fillStyle = '#0e0e2a'
  g.fillRect(x, y, w, h)
  if (x < 0 || y < 0 || x + w > W || y + h > H) {
    for (let i = Math.floor(x / 90); i < (x + w) / 90; i++)
      for (let j = Math.floor(y / 90); j < (y + h) / 90; j++) {
        const a = i * 90 + sin(i * 37 + j * 53) * 32,
          b = j * 90 + cos(i * 11 - j * 40) * 32
        if (a > 5 && a < W - 5 && b > 5 && b < H - 5) continue
        dot(g, a, b, 1.6, '#665dad')
        if ((i + j) % 4 === 0) star(g, a + 32, b - 18, 5 + sin(t + i), '#514c93')
      }
  }
  g.save()
  box(g, -6, -6, W + 12, H + 12, 24, '#1e1a4b', '#8e7bff')
  g.clip()
  for (let i = Math.max(0, Math.floor(x / 60) * 60); i < x + w; i += 60)
    line(g, i, 0, i, H, 1, '#343064')
  for (let j = Math.max(0, Math.floor(y / 60) * 60); j < y + h; j += 60) {
    line(g, 0, j, W, j, 1, '#343064')
    for (let i = Math.max(0, Math.floor(x / 120) * 120); i < x + w; i += 120)
      dot(g, i, j, 1.7, '#554b8d')
  }
  ring(g, W / 2, H / 2, 184, '#42347b', 3)
  ring(g, W / 2, H / 2, 158, '#42347b', 2)
  g.save()
  g.translate(W / 2, H / 2)
  g.rotate(t * 0.06)
  path(
    g,
    [
      [0, -115],
      [99, 57],
      [-99, 57],
    ],
    null,
    '#3d3174',
    14,
  )
  g.restore()
  for (const [a, b, r, s] of walls) {
    if (a > x + w || b > y + h || a + r < x || b + s + 20 < y) continue
    box(g, a - 2, b + 5, r + 4, s + 13, 13, '#0a092970')
    box(g, a, b + 9, r, s, 12, '#100d36')
    box(g, a, b, r, s, 11, '#484080', '#776dd1')
    box(g, a + 5, b + 5, r - 10, s - 12, 8, '#302962', '#5b5198')
    line(g, a + 12, b + 1, a + r - 12, b + 1, 3, '#a596f3')
    for (const i of [a + 13, a + r - 13])
      for (const j of [b + 13, b + s - 15]) dot(g, i, j, 2.4, '#756abd')
    if (r > s) line(g, a + r * 0.37, b + s - 3, a + r * 0.63, b + s - 3, 3, '#ac8dff')
    else line(g, a + r - 3, b + s * 0.36, a + r - 3, b + s * 0.64, 3, '#ac8dff')
  }
  g.restore()
}
function pickup(g, x, y, c, a) {
  g.save()
  g.translate(x, y)
  g.rotate(a)
  line(g, -12, 2, 12, 2, 10, '#0e0a37')
  line(g, -12, 0, 12, 0, 8, colors[c])
  line(g, -12, -1, 10, -1, 2.5, '#ffffffb8')
  g.restore()
}
export class View {
  constructor() {
    this.players = []
    this.bolts = []
    this.edges = []
    this.effects = []
    this.flash = 0
    this.feed = []
  }
  receive(state, id, beep) {
    const old = this.players
    this.players = state.p
      .map(([pid, x, y, sides, c, rot, name, score, kills, shield, dash, bot, age, peak]) => {
        const prev = old.find((q) => q.id === pid)
        return {
          id: pid,
          x: prev?.x ?? x,
          y: prev?.y ?? y,
          tx: x,
          ty: y,
          sides,
          c,
          a: rot / 100,
          name,
          score,
          kills,
          shield: shield / 100,
          dash: dash / 100,
          bot,
          age,
          peak,
        }
      })
      .sort((a, b) => b.score - a.score || b.sides - a.sides)
    this.me = this.players.find((p) => p.id === id)
    const bolts = this.bolts
    this.bolts = state.b.map(([id, x, y, c, a]) => {
      const prev = bolts.find((b) => b.id === id)
      return { id, c, a: a / 100, x: prev?.x ?? x, y: prev?.y ?? y, tx: x, ty: y }
    })
    if (state.e) this.edges = state.e
    for (const [type, x, y, c, who, by] of state.f) {
      if (type === 'grow' && !state.e)
        this.edges = this.edges.filter((e) => Math.hypot(e[1] - x, e[2] - y) > 54)
      if (who === id || by === id) {
        beep(by === id ? (type === 'out' ? 'kill' : 'tag') : type)
        if (who === id && type === 'hit') this.flash = 0.28
      }
      if (!this.me) continue
      if (type === 'out' && by === id) {
        this.feed.push({
          text: 'Shattered ' + (old.find((q) => q.id === who)?.name || 'a rival'),
          life: 1.9,
        })
      }
      const text =
        who === id && type === 'grow' ? '+10' : by === id ? (type === 'hit' ? '+25' : '+100') : ''
      if (text) this.effects.push({ x, y: y - 48, text, c, life: 0.7, max: 0.7 })
      const count = { out: 26, hit: 13, grow: 8, shoot: 3, spark: 5, dash: 12 }[type] || 0
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU,
          v = 40 + Math.random() * 200,
          life = 0.12 + Math.random() * (type === 'out' ? 0.5 : 0.24)
        this.effects.push({ x, y, vx: v * cos(a), vy: v * sin(a), life, max: life, c })
      }
    }
  }
  draw(g, w, h, t, dt, control) {
    const me = this.me
    if (!me) return
    const small = w < 700 || h < 510,
      touch = control.touch,
      rank = this.players.indexOf(me) + 1
    const zoom = clamp(Math.min(w, h) / 760, 0.62, 1.28)
    const sx = w / zoom,
      sy = h / zoom
    const mix = 1 - Math.exp(-dt * 25)
    for (const p of [...this.players, ...this.bolts]) {
      p.x += (p.tx - p.x) * mix
      p.y += (p.ty - p.y) * mix
    }
    const x = me.x - sx / 2,
      y = me.y - sy / 2
    const visible = (a, b) => a > x - 90 && a < x + sx + 90 && b > y - 90 && b < y + sy + 90
    g.save()
    g.scale(zoom, zoom)
    g.translate(-x, -y)
    floor(g, x, y, sx, sy, t)
    for (const [id, a, b, c] of this.edges)
      if (visible(a, b)) {
        glow(g, a, b, 31, colors[c] + '39')
        pickup(g, a, b, c, t * 1.8 + id)
        if (sin(t * 3 + id) > 0.7) star(g, a + 13, b - 11, 5, white)
      }
    for (const p of this.players) {
      if (!visible(p.x, p.y)) continue
      const r = 22 + (p.sides - 3) * 1.75,
        mine = p === me
      const a = mine ? control.aim : p.a
      dot(g, p.x, p.y + r * 0.8, r, '#0c092b88', r * 0.36)
      if (mine) {
        ring(g, p.x, p.y, r + 9, '#ffffff6b', 2)
        g.save()
        g.translate(p.x, p.y)
        g.rotate(a)
        path(
          g,
          [
            [r + 27, 0],
            [r + 13, -7],
            [r + 13, 7],
          ],
          white,
          '#110d3f',
          2,
        )
        g.restore()
      }
      if (p.shield > 0) {
        dot(g, p.x, p.y, r + 14, '#51fbff20')
        ring(g, p.x, p.y, r + 14 + sin(t * 9) * 2, '#79ebff', 2)
      }
      gem(g, p.x, p.y, r, p.sides, p.c, 0.08 * sin(t * 2 + p.id), a)
      label(g, p.name, p.x, p.y - r - 21, 15, mine ? white : colors[p.c], 'center', true)
      if (p === this.players[0] && p.score) crown(g, p.x, p.y - r - 39)
      if (mine) {
        for (let i = 0; i < p.sides; i++)
          box(g, p.x + 6 * (i - p.sides * 0.5), p.y + r + 15, 4.5, 6, 1.8, colors[p.c])
      }
    }
    for (const b of this.bolts) {
      if (!visible(b.x, b.y)) continue
      g.save()
      g.translate(b.x, b.y)
      g.rotate(b.a)
      path(
        g,
        [
          [0, -13],
          [-46, -3],
          [-46, 3],
          [0, 13],
        ],
        colors[b.c] + '66',
      )
      line(g, -29, 0, 0, 0, 4, colors[b.c])
      line(g, 0, -12, 0, 12, 9, colors[b.c])
      line(g, 0, -12, 0, 12, 4, white)
      g.restore()
    }
    for (const e of this.effects) {
      e.life -= dt
      g.globalAlpha = clamp((e.life / e.max) * 2, 0, 1)
      if (e.text) {
        e.y -= dt * 68
        label(g, e.text, e.x, e.y, 19, gold, 'center', true)
      } else {
        e.x += e.vx * dt
        e.y += e.vy * dt
        line(g, e.x, e.y, e.x + e.vx * 0.035, e.y + e.vy * 0.035, 4, colors[e.c])
      }
    }
    this.effects = this.effects.filter((e) => e.life > 0)
    g.restore()
    if (this.flash > 0) {
      g.fillStyle = 'rgba(255,60,112,' + this.flash * 0.6 + ')'
      g.fillRect(0, 0, w, h)
      this.flash -= dt
    }
    const humans = this.players.filter((p) => !p.bot).length
    const status = control.solo ? 'Solo' : humans + ' online'
    const left = Math.max(0, 240 - me.age)
    if (!control.solo) {
      const cx = small ? w - 56 : w / 2,
        cy = small ? 76 : 34
      box(g, cx - 30, cy - 16, 60, 32, 12, panel)
      label(
        g,
        Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'),
        cx,
        cy + 1,
        16,
        left <= 15 ? gold : white,
      )
    }
    box(g, 14, 14, small ? 148 : 192, small ? 68 : 92, 16, panel, '#6f64aa88')
    gem(g, 36, 36, 14, me.sides, me.c)
    label(g, me.score.toLocaleString(), 56, 38, small ? 20 : 24, gold, 'left')
    label(g, me.sides + ' sides  ·  ' + me.kills + ' KO', 28, small ? 65 : 67, 14, white, 'left')
    if (!small)
      label(g, status + '  ·  #' + rank + ' of ' + this.players.length, 28, 89, 13, faint, 'left')
    if (small) label(g, status + '  ·  #' + rank, 21, 97, 12, white, 'left', true)
    if (!small) {
      box(g, w - 196, 66, 182, 187, 16, panel, '#6f64aa88')
      label(g, 'LEADERBOARD', w - 105, 88, 13, faint)
      this.players.slice(0, 5).forEach((p, i) => {
        const cy = 117 + i * 28
        if (!i) crown(g, w - 174, cy + 1)
        else label(g, i + 1, w - 174, cy, 14, faint)
        label(
          g,
          p.name.length > 9 ? p.name.slice(0, 8) + '…' : p.name,
          w - 153,
          cy,
          14,
          p === me ? white : colors[p.c],
          'left',
        )
        label(g, p.score, w - 28, cy, 14, white, 'right')
      })
    }
    if (!touch) map(g, w, h, me, this.players, this.players[0], small)
    else if (h > 600) {
      g.save()
      g.translate(0, 130 - h + 69)
      map(g, w, h, me, this.players, this.players[0], true)
      g.restore()
    }
    for (const [i, item] of this.feed.entries()) {
      label(g, item.text, w / 2, small ? 131 + i * 24 : 73 + i * 26, 18, gold, 'center', true)
      item.life -= dt
    }
    this.feed = this.feed.filter((v) => v.life > 0)
    if (!touch) {
      box(g, w / 2 - 85, h - 65, 170, 45, 14, panel)
      label(
        g,
        me.dash > 0 ? 'Dash in ' + me.dash.toFixed(1) + 's' : 'SPACE   •   Dash',
        w / 2,
        h - 47,
        14,
        white,
      )
      box(g, w / 2 - 69, h - 34, 138, 5, 2, '#514e82')
      box(g, w / 2 - 69, h - 34, 138 * (1 - me.dash / DASH), 5, 2, colors[me.c])
    } else {
      for (const side of [0, 1]) {
        const stick = control.sticks[side],
          a = stick?.x ?? (side ? w - 78 : 78),
          b = stick?.y ?? h - 88
        dot(g, a, b, 47, '#0d093676')
        ring(g, a, b, 47, '#ffffff65')
        dot(g, a + (stick?.dx || 0), b + (stick?.dy || 0), 21, '#dadbff5e')
        if (!stick) label(g, side ? 'FIRE' : 'MOVE', a, b, 12)
      }
      const [dx, dy] = control.dashAt()
      dot(g, dx, dy, 29, panel)
      ring(g, dx, dy, 29, colors[me.c], 3, 1 - me.dash / DASH)
      label(g, me.dash ? me.dash.toFixed(1) : 'DASH', dx, dy, 12)
    }
  }
}
