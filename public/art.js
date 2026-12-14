import { TAU } from './world.js'
export const colors = ['#28e5ff', '#64f291', '#ffe03c', '#ff8851', '#ff578d', '#ae7aff']
const light = ['#b0ffff', '#d4ffb8', '#ffffae', '#ffdd9e', '#ffb4d6', '#e3bcff']
const base = ['#2184f3', '#15bd8c', '#ff8b1f', '#fa442c', '#d71c69', '#7041ea']
const ink = '#0c092c'
const { sin, cos, PI } = Math
export function path(g, pts, fill, stroke, width = 1) {
  g.beginPath()
  for (const [x, y] of pts) g.lineTo(x, y)
  g.closePath()
  if (fill) {
    g.fillStyle = fill
    g.fill()
  }
  if (stroke) {
    g.lineJoin = 'round'
    g.strokeStyle = stroke
    g.lineWidth = width
    g.stroke()
  }
}
export function dot(g, x, y, r, col, ry = r, angle = 0) {
  g.fillStyle = col
  g.beginPath()
  g.ellipse(x, y, r, ry, angle, 0, TAU)
  g.fill()
}
export function line(g, x, y, a, b, w, c) {
  g.strokeStyle = c
  g.lineWidth = w
  g.lineCap = 'round'
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(a, b)
  g.stroke()
}
export function star(g, x, y, r, color) {
  g.fillStyle = color
  g.beginPath()
  g.moveTo(x, y - r)
  for (const [dx, dy] of [
    [r * 0.79, 0],
    [0, r],
    [-r * 0.79, 0],
    [0, -r],
  ])
    g.quadraticCurveTo(x, y, x + dx, y + dy)
  g.fill()
}
export function glow(g, x, y, r, color) {
  const grad = g.createRadialGradient(x, y, 0, x, y, r)
  grad.addColorStop(0, color)
  grad.addColorStop(1, color.slice(0, 7) + '00')
  g.fillStyle = grad
  g.fillRect(x - r, y - r, r * 2, r * 2)
}
export function gem(g, x, y, r, n, c, angle = 0, look = 0, face = 'normal', detail = false) {
  g.save()
  g.translate(x, y)
  g.rotate(angle)
  g.scale(r / 100, r / 100)
  const tri = n === 3
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (TAU * i) / n - PI / 2 + (n % 2 ? 0 : PI / n)
    return [cos(a) * 96, sin(a) * 96 + (tri ? 14 : 0)]
  })
  const w = tri ? 17 : 12
  const gradient = g.createLinearGradient(0, -75, 0, 72)
  gradient.addColorStop(0, light[c])
  gradient.addColorStop(0.23, colors[c])
  gradient.addColorStop(0.62, colors[c])
  gradient.addColorStop(1, base[c])
  const drop = pts.map(([a, b]) => [a, b + 8])
  path(g, drop, ink, ink, w + 15)
  path(g, pts, ink, ink, w + 15)
  path(g, drop, base[c], base[c], w)
  path(g, pts, gradient, gradient, w)
  if (detail) {
    path(g, pts, null, light[c], 4)
    const bottom = tri ? 64 : Math.max(...pts.map((p) => p[1]))
    g.save()
    path(g, pts)
    g.clip()
    path(
      g,
      [
        [-110, bottom * 0.4],
        [16, bottom * 0.84],
        [104, bottom * 0.45],
        [104, 110],
        [-110, 110],
      ],
      '#4419ac25',
    )
    path(
      g,
      [
        [-110, -15],
        [114, -85],
        [106, -120],
        [-100, -120],
      ],
      '#ffffff38',
    )
    g.restore()
    if (tri) {
      line(g, -35, -16, -10, -60, 7, '#eaffff')
      dot(g, -42, -5, 3.6, '#fff')
    } else {
      const [a, b] = pts.at(-1),
        [d, e] = pts[0]
      line(
        g,
        a * 0.85 + d * 0.15,
        b * 0.85 + e * 0.15,
        a * 0.64 + d * 0.36,
        b * 0.64 + e * 0.36,
        6,
        '#ffffffd9',
      )
    }
  }
  g.translate(cos(look) * (tri ? 6 : 10), sin(look) * 7 + (tri ? 21 : 0))
  if (detail) {
    for (const s of [-1, 1]) dot(g, s * 37, 13, 9, '#ffffff69', 4.8)
  }
  for (const s of [-1, 1]) {
    const a = s * (tri ? 19 : 24)
    if (face === 'happy') {
      line(g, a - 10, 0, a, -11, 8, ink)
      line(g, a, -11, a + 10, 0, 8, ink)
    } else {
      const tilt = face === 'angry' ? s * 0.42 : 0
      dot(g, a, -3, detail ? 9 : 10, ink, detail ? 16 : 17, tilt)
      if (detail) dot(g, a - 2, -10, 3, '#fff')
      if (face === 'angry') line(g, a - s * 11, -12, a + s * 14, -25, 8, ink)
    }
  }
  if (detail) {
    if (face === 'happy') {
      g.fillStyle = ink
      g.beginPath()
      g.moveTo(-14, 9)
      g.lineTo(14, 9)
      g.bezierCurveTo(13, 34, -13, 34, -14, 9)
      g.fill()
      dot(g, 0, 21, 7, '#ff7184', 3.2)
    } else {
      g.beginPath()
      g.moveTo(-9, 14)
      g.quadraticCurveTo(0, face === 'angry' ? 7 : 24, 10, face === 'angry' ? 14 : 12)
      g.lineWidth = 4.5
      g.strokeStyle = ink
      g.lineCap = 'round'
      g.stroke()
    }
  }
  g.restore()
}
let seed = 9215
function rand() {
  seed = (1664525 * seed + 1013904223) >>> 0
  return seed / 4294967296
}
const sky = Array.from({ length: 245 }, () => [rand(), rand(), rand(), rand()])
export function backdrop(g, w, h) {
  const u = Math.max(w, h)
  g.fillStyle = '#0e0d30'
  g.fillRect(0, 0, w, h)
  glow(g, w * 0.5, h * 0.48, u * 0.63, '#482997')
  glow(g, w * 0.08, h * 0.62, u * 0.33, '#103580a1')
  glow(g, w * 0.94, h * 0.32, u * 0.35, '#5120818c')
  g.save()
  g.translate(w * 0.5, h * 0.49)
  for (const [a, b, l, v] of sky.slice(0, 72)) {
    g.save()
    g.rotate(a * TAU)
    path(
      g,
      [
        [u * (0.13 + b * 0.32), 0],
        [u, -v * 26],
        [u, l * 90],
      ],
      v < 0.5 ? '#9f91ff08' : '#0c063a12',
    )
    g.restore()
  }
  g.rotate(-0.19)
  for (let i = -u; i < u; i += 53) {
    line(g, -u, i, u, i, 1, '#aaa0ff0b')
    line(g, i, -u, i, u, 1, '#aaa0ff0b')
  }
  g.restore()
  for (const [x, y, r, v] of sky) {
    dot(g, x * w, y * h, 0.4 + r * 1.7, 'rgba(201,206,255,' + (0.12 + v * 0.48) + ')')
  }
}
function comet(g, x, y, r, n, c, tilt, travel, face, t) {
  g.save()
  g.translate(x, y)
  g.scale(r / 100, r / 100)
  glow(g, 0, 0, 196, colors[c] + '43')
  g.save()
  g.rotate(travel)
  const grad = g.createLinearGradient(-420, 0, 0, 0)
  grad.addColorStop(0, colors[c] + '00')
  grad.addColorStop(1, base[c] + 'ba')
  path(
    g,
    [
      [-460, -118],
      [-24, -61],
      [6, 74],
      [-410, 127],
      [-125, 13],
    ],
    grad,
  )
  for (let i = 0; i < 17; i++) {
    const [u, v, z, k] = sky[i + 25 * c]
    const a = -95 - u * 260 + ((t * 22 + i * 20) % 40),
      b = (v - 0.5) * 220
    path(
      g,
      [
        [a, b],
        [a - 48 - z * 170, b * (1.12 + k * 0.32)],
        [a + z * 22, b + 2 + z * 5],
      ],
      colors[c] + (i % 3 ? '78' : 'c7'),
    )
  }
  for (let j = 0; j < 9; j++) {
    const [a, b, v] = sky[j + 16 * c]
    const xx = -76 - 125 * v,
      yy = (b - 0.5) * 235
    path(
      g,
      [
        [xx, yy],
        [xx - 13 - a * 15, yy - 4],
        [xx - 8, yy + 7 + a * 9],
      ],
      j % 2 ? light[c] : colors[c],
    )
  }
  g.restore()
  gem(g, 0, 0, 100, n, c, tilt, travel - tilt, face, true)
  g.restore()
}
export function scene(g, w, h, t, bg) {
  g.drawImage(bg, 0, 0, w, h)
  const mobile = w <= 760 && w < h * 1.25
  const r = Math.min(w / 1300, h / 820) * 115
  for (const [a, b, v, k] of sky.slice(0, mobile ? 28 : 52)) {
    const x = a * w,
      y = b * h + sin(t * 0.75 + k * 32) * 6
    if (Math.abs(x - w / 2) < Math.min(0.44 * w, 240) && Math.abs(y - h / 2) < 250) continue
    if (v > 0.32)
      star(g, x, y, (3 + 9 * k) * (1 + 0.25 * sin(t * 2 + v * 42)), k > 0.55 ? '#ececff' : '#9f96ff')
    else {
      g.save()
      g.translate(x, y)
      g.rotate(t * 0.24 + k * 11)
      const c = colors[Math.floor(k * 6)]
      if (k < 0.5)
        path(
          g,
          [
            [-5, 7],
            [0, -8],
            [8, 6],
          ],
          null,
          c + 'aa',
          3,
        )
      else line(g, -10, 0, 10, 0, 5, c + 'cc')
      g.restore()
    }
  }
  if (mobile) {
    const s = Math.min(w * 0.149, h * 0.081)
    comet(g, w * 0.21, h * 0.183 + sin(t) * 4, s, 3, 0, 0.22, -0.44, 'normal', t)
    comet(g, w * 0.84, h * 0.84 + sin(t) * 5, s * 1.06, 5, 4, -0.23, 3.64, 'angry', t)
    comet(g, w * 0.15, h * 0.89 + cos(t) * 5, s * 0.67, 4, 2, 0.18, -0.7, 'happy', t)
  } else {
    const x = Math.min(w * 0.16, (w - 405) * 0.34)
    comet(g, x, h * 0.517 + sin(t * 1.6) * 8, r * 1.25, 3, 0, 0.24 + sin(t) * 0.035, -0.4, 'normal', t)
    comet(
      g,
      w - x * 0.89,
      h * 0.437 + cos(t * 1.5) * 9,
      r,
      5,
      4,
      -0.21 + cos(t) * 0.045,
      2.67,
      'angry',
      t,
    )
    comet(
      g,
      w - x * 1.44,
      h * 0.807 + sin(t + 1) * 9,
      r * 0.66,
      4,
      2,
      0.29 + cos(t) * 0.07,
      3.75,
      'happy',
      t,
    )
    comet(g, x * 1.19, h * 0.143 + sin(t) * 6, r * 0.49, 6, 5, -0.28 + sin(t) * 0.09, 0.58, 'normal', t)
  }
}
