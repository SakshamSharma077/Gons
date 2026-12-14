import { World, cleanName, clamp, shape } from './world.js'
import { polygon, colors, scene, backdrop } from './art.js'
import { View } from './view.js'

const $ = (id) => document.getElementById(id)
const canvas = $('screen'),
  g = canvas.getContext('2d', { alpha: false }),
  bg = document.createElement('canvas')
const panel = $('panel'),
  mode = $('mode'),
  nick = $('nick')
const get = (k, def) => {
  try {
    return localStorage.getItem('facet-' + k) ?? def
  } catch {
    return def
  }
}
const save = (k, v) => {
  try {
    localStorage.setItem('facet-' + k, v)
  } catch {}
}
let width,
  height,
  muted = get('mute', '0') === '1',
  color = +get('color', 0) || 0
let audio,
  world,
  player,
  socket,
  view,
  myId,
  playing = false,
  joining = false,
  paused = false,
  lastPacket = 0
let lastLobbyFrame = -1000,
  previous = 0,
  elapsed = 0,
  lag = 0,
  lastSent = 0,
  noticeTimer,
  connectionTimer
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const keys = new Set()
const control = {
  touch: matchMedia('(pointer:coarse)').matches,
  sticks: [],
  map: false,
  fire: false,
  tap: false,
  queued: -1,
}
function resize() {
  width = innerWidth
  height = innerHeight
  const s = Math.min(devicePixelRatio || 1, 2)
  canvas.width = bg.width = width * s
  canvas.height = bg.height = height * s
  g.setTransform(s, 0, 0, s, 0, 0)
  const ctx = bg.getContext('2d')
  ctx.setTransform(s, 0, 0, s, 0, 0)
  backdrop(ctx, width, height)
}
resize()
window.addEventListener('resize', resize)
function sound(type) {
  if (muted || !audio) return
  const notes = {
    start: [410, 820, 0.2],
    shoot: [390, 95, 0.09],
    grow: [680, 1150, 0.12],
    out: [240, 42, 0.55],

    kill: [570, 1280, 0.26],

    select: [560, 750, 0.06],
  }
  if (!notes[type]) return
  const [a, b, d] = notes[type],
    t = audio.currentTime,
    o = audio.createOscillator(),
    v = audio.createGain()
  o.type = type === 'out' || type === 'hit' ? 'triangle' : 'sine'
  o.frequency.setValueAtTime(a, t)
  o.frequency.exponentialRampToValueAtTime(b, t + d)
  v.gain.setValueAtTime(0.0001, t)
  v.gain.exponentialRampToValueAtTime(type === 'shoot' ? 0.045 : 0.12, t + 0.01)
  v.gain.exponentialRampToValueAtTime(0.0001, t + d)
  o.connect(v)
  v.connect(audio.destination)
  o.start(t)
  o.stop(t + d)
}
function enableSound() {
  if (!muted && window.AudioContext) {
    audio ??= new AudioContext()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  }
}
function icon(id, ref, title) {
  const el = $(id)
  el.querySelector('use').setAttribute('href', '#' + ref)
  el.title = title
  el.setAttribute('aria-label', title)
}
function soundIcon() {
  icon('audio', muted ? 'mute' : 'volume', muted ? 'Turn sound on' : 'Mute sound')
}
soundIcon()
$('audio').onclick = () => {
  muted = !muted
  save('mute', +muted)
  soundIcon()
  enableSound()
  sound('select')
}
$('fullscreen').hidden = !document.fullscreenEnabled
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('Fullscreen unavailable')
  }
}
document.onfullscreenchange = () =>
  icon(
    'fullscreen',
    document.fullscreenElement ? 'shrink' : 'expand',
    document.fullscreenElement ? 'Exit fullscreen' : 'Fullscreen',
  )
function choose(i) {
  color = i
  save('color', i)
  const ctx = $('avatar').getContext('2d')
  ctx.clearRect(0, 0, 96, 96)
  polygon(ctx, 48, 47, 33, 3, colors[i], 0, 6)
}
$('choose').onclick = () => {
  choose((color + 1) % colors.length)
  enableSound()
  sound('select')
}
choose(colors[color] ? color : 0)
nick.value = get('nick', '')
$('random').onclick = () => {
  const pick = (a) => a[Math.floor(Math.random() * a.length)]
  nick.value =
    pick(['Astro', 'Turbo', 'Mega', 'Tiny', 'Funky', 'Spicy', 'Cosmo', 'Hyper']) +
    pick(['Fox', 'Byte', 'Frog', 'Duck', 'Cat', 'Bean', 'Kiwi', 'Panda'])
  enableSound()
  sound('select')
}
function record(score = 0) {
  const best = Math.max(Number(get('peak', 0)) || 0, score)
  $('record').textContent = best.toLocaleString()
  if (score) save('peak', best)
}
record()
const offline = location.protocol === 'file:'
mode.value = offline ? 'solo' : get('mode', 'online')
if (offline) mode.options[0].disabled = true
mode.onchange = () => {
  $('modeText').textContent = mode.value === 'solo' ? 'Solo' : 'Online'
  $('modeIcon').setAttribute('href', mode.value === 'solo' ? '#bot' : '#globe')
  if (!offline) save('mode', mode.value)
}
mode.onchange()
function toast(s) {
  clearTimeout(noticeTimer)
  $('notice').textContent = s
  noticeTimer = setTimeout(() => ($('notice').textContent = ''), 2500)
}
function dialog(title, html, primary, doIt, secondary = '', other = null, close = other || doIt) {
  reset()
  $('heading').textContent = title
  $('details').innerHTML = html
  $('action').textContent = primary
  $('secondary').textContent = secondary
  $('secondary').hidden = !secondary
  const run = (fn) => () => {
    panel.close()
    fn?.()
  }
  $('action').onclick = run(doIt)
  $('secondary').onclick = run(other)
  $('closeBtn').onclick = run(close)
  panel.oncancel = (e) => {
    e.preventDefault()
    run(close)()
  }
  if (!panel.open) panel.showModal()
  $('action').focus()
}
$('helpBtn').onclick = () =>
  dialog(
    'How to play',
    '<p>Start with three edges. Pick up a spinning line to grow. Climb the leaderboard by holding more edges than your rivals.</p>' +
      (control.touch
        ? '<p>Drag on the left to move. Touch the right side to fire in the direction you face. Hold your score to see the map.</p>'
        : '<p>Move with <b>WASD</b> or arrows. Press or hold <b>Space</b> to shoot along your last move. Hold <b>Tab</b> for the map. <b>Esc</b> opens the menu.</p>') +
      '<p>Fire from four edges or more. A hit takes out any rival and steals most of their edges. Watch for red warnings.</p>' +
      '<p>Misses stop at walls and anyone can collect them. Opposing shots cancel into a double pickup.</p>',
    'Got it',
  )
function reset() {
  keys.clear()
  control.sticks = []
  control.fire = control.tap = control.map = false
  control.queued = -1
  control.mapId = null
}
function busy(value) {
  joining = value
  $('play').disabled = value
  $('play').querySelector('span').textContent = value ? 'Joining…' : 'Play'
  mode.disabled = value
}
function disconnect() {
  clearTimeout(connectionTimer)
  if (socket) {
    const old = socket
    socket = null
    old.close()
  }
  busy(false)
  reset()
}
function home() {
  record(view?.me?.peak)
  disconnect()
  playing = paused = false
  world = player = view = null
  document.body.classList.remove('playing')
  $('leave').hidden = true
  toast('')
}
function menu() {
  if (!playing || panel.open) return
  paused = control.solo
  dialog(
    paused ? 'Paused' : 'Leave arena?',
    paused ? 'Your run is on hold.' : 'The online match continues while this menu is open.',
    'Resume',
    () => (paused = false),
    'Leave arena',
    home,
    () => (paused = false),
  )
}
$('leave').onclick = menu
function over([kills, peak, time, killer]) {
  disconnect()
  playing = paused = false
  record(peak)
  sound('out')
  $('leave').hidden = true
  dialog(
    'Run over',
    '<div class="peak">' +
      peak.toLocaleString() +
      ' edges</div>' +
      shape(peak) +
      ' at your peak' +
      '<div class="stats"><div><strong>' +
      kills +
      '</strong>Knockouts</div><div><strong>' +
      time +
      's</strong>Survived</div></div>' +
      'Hit by <b id="killer"></b>',
    'Play again',
    start,
    'Main menu',
    home,
  )
  $('killer').textContent = killer || 'a rival'
}
function ready() {
  clearTimeout(connectionTimer)
  busy(false)
  playing = true
  paused = false
  lag = 0
  reset()
  document.activeElement?.blur()
  document.body.classList.add('playing')
  $('leave').hidden = false
  icon('leave', control.solo ? 'pause' : 'exit', 'Game menu')
  sound('start')
}
function failed() {
  if (playing && view?.me) {
    // Do not end a live run just because the host closes its socket.
    disconnect()
    control.solo = true
    world = World.resume(view.seed, { p: view.snapshot, e: view.edges }, myId)
    player = world.players.find((p) => p.id === myId)
    view.receive(world.packet(), myId, sound)
    lag = 0
    icon('leave', 'pause', 'Game menu')
    if (panel.open) panel.close()
    toast('Connection ended · Continuing solo')
    return
  }
  home()
  dialog(
    'Arena offline',
    'Couldn’t connect to the arena. You can retry or play against bots on this device.',
    'Try again',
    start,
    'Play solo',
    () => {
      mode.value = 'solo'
      mode.onchange()
      start()
    },
    home,
  )
}
function start() {
  if (joining || playing) return
  if (panel.open) panel.close()
  enableSound()
  disconnect()
  const name = cleanName(nick.value)
  if (nick.value.trim()) nick.value = name
  save('nick', nick.value)
  control.solo = mode.value === 'solo' || offline
  myId = null
  if (control.solo) {
    world ??= new World()
    view = new View(world.seed)
    player = world.join(name, color)
    myId = player.id
    view.receive(world.packet(), myId, sound)
    ready()
    return
  }
  world = view = null
  busy(true)
  let ws
  try {
    ws = socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/api/arena',
    )
  } catch {
    failed()
    return
  }
  connectionTimer = setTimeout(failed, 8000)
  ws.onopen = () => {
    if (ws === socket) ws.send(JSON.stringify(['join', name, color]))
  }
  ws.onmessage = (event) => {
    if (ws !== socket) return
    lastPacket = performance.now()
    const state = JSON.parse(event.data)
    if (state.id) {
      myId = state.id
      view = new View(state.seed)
      view.edges = state.e
      return
    }
    if (state.end) {
      over(state.end)
      return
    }
    view.receive(state, myId, sound)
    if (joining && view.me) ready()
  }
  ws.onclose = () => {
    if (ws === socket) failed()
  }
}
$('entry').onsubmit = (e) => {
  e.preventDefault()
  start()
}
const moves = {
  KeyD: 0,
  ArrowRight: 0,
  KeyS: 1,
  ArrowDown: 1,
  KeyA: 2,
  ArrowLeft: 2,
  KeyW: 3,
  ArrowUp: 3,
}
window.addEventListener('keydown', (e) => {
  if (panel.open || e.metaKey || e.ctrlKey || e.altKey) return
  if (!playing) {
    if (e.code === 'Enter' && document.activeElement === document.body && !e.repeat) start()
    return
  }
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!e.repeat) menu()
    return
  }
  if (e.code === 'Tab') {
    e.preventDefault()
    control.map = true
    return
  }
  if (e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) control.tap = true
  }
  if (moves[e.code] !== undefined) {
    e.preventDefault()
    if (!e.repeat) control.queued = moves[e.code]
  }
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (e.code === 'Tab') control.map = false
})
window.addEventListener('blur', () => {
  reset()
  if (playing && control.solo) menu()
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onpointerdown = (e) => {
  if (!playing || panel.open) return
  canvas.setPointerCapture(e.pointerId)
  control.touch = e.pointerType !== 'mouse'
  const x = e.clientX,
    y = e.clientY
  if (x < 180 && y < 88) {
    control.map = true
    control.mapId = e.pointerId
    return
  }
  const side = !control.touch || x >= width / 2 ? 1 : 0
  if (!control.sticks[side]) control.sticks[side] = { id: e.pointerId, x, y, dx: 0, dy: 0 }
  if (side) control.tap = true
}
canvas.onpointermove = (e) => {
  const s = control.sticks[0]
  if (!s || s.id !== e.pointerId) return
  const x = e.clientX - s.x,
    y = e.clientY - s.y,
    d = Math.hypot(x, y)
  s.dx = x / Math.max(1, d / 34)
  s.dy = y / Math.max(1, d / 34)
  if (d > 8) control.queued = Math.abs(x) > Math.abs(y) ? (x > 0 ? 0 : 2) : y > 0 ? 1 : 3
}
canvas.onlostpointercapture =
  canvas.onpointerup =
  canvas.onpointercancel =
    (e) => {
      if (control.mapId === e.pointerId) {
        control.map = false
        control.mapId = null
      }
      control.sticks.forEach((s, i) => {
        if (s?.id === e.pointerId) control.sticks[i] = null
      })
    }
function input() {
  const [stick, right] = control.sticks
  let dir = control.queued
  if (dir < 0) {
    for (const code of keys) if (moves[code] !== undefined) dir = moves[code]
    if (stick && Math.hypot(stick.dx, stick.dy) > 8)
      dir = Math.abs(stick.dx) > Math.abs(stick.dy) ? (stick.dx > 0 ? 0 : 2) : stick.dy > 0 ? 1 : 3
  }
  const fire = !!(control.tap || right || keys.has('Space'))
  control.tap = false
  control.queued = -1
  return { dir, fire }
}
function frame(now) {
  const dt = clamp((now - previous) / 1000, 0, 0.08)
  previous = now
  elapsed += dt
  if (!playing) {
    if (!document.body.classList.contains('playing') && now - lastLobbyFrame >= 30) {
      scene(g, width, height, reduced ? 0 : elapsed, bg)
      lastLobbyFrame = now
    }
  } else if (!paused) {
    if (world) {
      lag += dt
      while (lag >= 0.02) {
        player.input = input()
        world.step(0.02)
        lag -= 0.02
        if (!world.players.includes(player)) {
          over([player.kills, player.peak, Math.floor(world.time - player.spawn), player.killer])
          break
        }
      }
      if (playing) view.receive(world.packet(), myId, sound)
    } else if (socket?.readyState === 1 && now - lastSent >= 30) {
      const u = input()
      socket.send(JSON.stringify([u.dir, +u.fire]))
      lastSent = now
      if (now - lastPacket > 6000) failed()
    }
    if (playing) view.draw(g, width, height, elapsed, dt, control)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
