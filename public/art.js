import { TAU } from './world.js'
export const colors = ['#32e0b6', '#ffaa42', '#9391ff', '#ff6961', '#49baff', '#fad84c']
export const ink = '#192638'
export function line(g, x, y, a, b, w, c) {
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(a, b)
  g.lineCap = 'round'
  g.lineWidth = w
  g.strokeStyle = c
  g.stroke()
}
export function polygon(g, x, y, r, n, c, angle = 0, weight = 2.5) {
  g.beginPath()
  for (let i = 0; i < Math.min(n, 64); i++) {
    const a = (TAU * i) / Math.min(n, 64) - Math.PI / 2 + angle
    g.lineTo(x + r * Math.cos(a), y + r * Math.sin(a) + (n === 3 ? r * 0.15 : 0))
  }
  g.closePath()
  g.fillStyle = c
  g.fill()
  g.lineJoin = 'round'
  g.lineWidth = weight
  g.strokeStyle = ink
  g.stroke()
}
export function backdrop(g, w, h) {
  g.fillStyle = '#f8faf8'
  g.fillRect(0, 0, w, h)
  const step = Math.min(48, Math.max(26, w / 27))
  for (let x = (w / 2) % step; x < w; x += step)
    for (let y = (h / 2) % step; y < h; y += step) {
      g.fillStyle = '#cbd4d7'
      g.fillRect(x - 1, y - 1, 2, 2)
    }
  const transition = g.createRadialGradient(
    w / 2,
    h / 2,
    Math.min(190, w * 0.35),
    w / 2,
    h / 2,
    Math.max(260, Math.min(440, w * 0.44)),
  )
  transition.addColorStop(0, '#f8faf8')
  transition.addColorStop(1, '#f8faf800')
  g.fillStyle = transition
  g.fillRect(0, 0, w, h)
}
export function scene(g, w, h, t, bg) {
  g.drawImage(bg, 0, 0, w, h)
  const tall = w < 720 || w < h * 0.94
  const u = Math.min(w / 1200, h / 780)
  const objects = tall
    ? [
        [0.18, 0.19, 3, 0, 26],
        [0.79, 0.16, 5, 2, 21],
        [0.8, 0.84, 6, 3, 24],
        [0.17, 0.87, 4, 5, 16],
      ]
    : [
        [0.16, 0.34, 3, 0, 43],
        [0.806, 0.218, 5, 2, 31],
        [0.878, 0.607, 6, 3, 40],
        [0.267, 0.783, 4, 5, 28],
      ]
  const scale = tall ? Math.min(h / 790, w / 410) : Math.min(1.28, u)
  for (const [a, b, n, c, r] of objects) {
    const x = w * a,
      y = h * b + scale * 6 * Math.sin(t * 1.2 + n)
    const angle = Math.sin(t * 0.6 + c) * 0.1 + (c === 0 ? 0.18 : -0.2)
    if (tall && Math.abs(y - h / 2) < 207) continue
    polygon(g, x, y, r * scale, n, colors[c], angle, Math.max(2, scale * 3))
  }
  for (const [a, b, k] of tall
    ? [
        [0.38, 0.13, 2],
        [0.6, 0.893, 0],
      ]
    : [
        [0.274, 0.21, 1],
        [0.091, 0.662, 2],
        [0.233, 0.557, 4],
        [0.765, 0.47, 0],
        [0.735, 0.803, 3],
        [0.927, 0.293, 5],
      ]) {
    if (tall && Math.abs(h * b - h / 2) < 210) continue
    const v = t * 0.52 + k * 2,
      r = scale * (k % 2 ? 15 : 12),
      x = w * a,
      y = h * b
    line(
      g,
      x - Math.cos(v) * r,
      y - Math.sin(v) * r,
      x + Math.cos(v) * r,
      y + Math.sin(v) * r,
      Math.max(3, scale * 5),
      ink,
    )
  }
}
