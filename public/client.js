import { World, cleanName, clamp } from './world.js'
import { gem, colors, scene, backdrop } from './art.js'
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
  aim: 0,
  dash: false,
  fire: false,
  tap: false,
  dashAt: () => [width - 62, height - 211],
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
    hit: [140, 52, 0.22],
    tag: [520, 260, 0.09],
    kill: [570, 1280, 0.26],
    dash: [150, 540, 0.11],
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
  gem(ctx, 48, 49, 42, 3, color, 0.07, 0)
  Array.from($('palette').children).forEach((el, j) => el.setAttribute('aria-pressed', j === i))
}
colors.forEach((c, i) => {
  const el = document.createElement('button')
  el.type = 'button'
  el.className = 'swatch'
  el.style.setProperty('--color', c)
  el.setAttribute('aria-label', ['Cyan', 'Mint', 'Yellow', 'Orange', 'Pink', 'Purple'][i])
  el.innerHTML = '<svg><use href="#check"/></svg>'
  el.onclick = () => {
    choose(i)
    enableSound()
    sound('select')
  }
  $('palette').append(el)
})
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
  const best = Math.max(Number(get('best', 0)) || 0, score)
  $('record').textContent = best.toLocaleString()
  if (score) save('best', best)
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
    '<p><b>Grow.</b> Collect glowing bars for 10 points and an extra side, up to 12. More sides let you fire faster.</p>' +
      '<p><b>Survive.</b> Each shot costs one side. Triangles shoot for free, but one hit shatters them. Hits strip two sides and earn 25 points. A knockout earns 100.</p>' +
      (control.touch
        ? '<p><b>Drag left</b> to move. <b>Drag right</b> to aim and fire. Tap <b>Dash</b> to dodge.</p>'
        : '<p>Move with <b>WASD</b> or the arrow keys. Aim with the mouse and hold <b>click</b> to fire. Press <b>Space</b> to dash and <b>Esc</b> for the menu.</p>') +
      '<p>Survive four minutes online alongside players and bots. Solo lets you play until you shatter.</p>',
    'Got it',
  )
function reset() {
  keys.clear()
  control.sticks = []
  control.fire = control.tap = control.dash = false
}
function busy(value) {
  joining = value
  $('play').disabled = value
  $('play').querySelector('span').textContent = value ? 'JOINING…' : 'PLAY'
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
  record(view?.me?.score)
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
function over([score, kills, peak, time, killer], lost = false) {
  disconnect()
  playing = paused = false
  record(score)
  const won = killer === null && !lost
  sound(won ? 'kill' : 'out')
  $('leave').hidden = true
  dialog(
    lost ? 'Disconnected' : won ? 'Rush complete!' : 'Shattered!',
    '<div class="score">' +
      score.toLocaleString() +
      '</div>points<div class="stats"><div><strong>' +
      kills +
      '</strong>KOs</div><div><strong>' +
      peak +
      '</strong>Top sides</div><div><strong>' +
      time +
      's</strong>Survived</div></div>' +
      (lost
        ? 'Your connection ended. Join a new arena to keep playing.'
        : won
          ? 'You survived the full four minutes!'
          : 'Knocked out by <b id="killer"></b>'),
    'Play again',
    start,
    'Main menu',
    home,
  )
  if (!lost && !won) $('killer').textContent = killer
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
    const p = view.me
    over([p.score, p.kills, p.peak, p.age], true)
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
  enableSound()
  disconnect()
  const name = cleanName(nick.value)
  if (nick.value.trim()) nick.value = name
  save('nick', nick.value)
  control.solo = mode.value === 'solo' || offline
  view = new View()
  myId = null
  world = null
  if (control.solo) {
    world = new World()
    player = world.join(name, color)
    myId = player.id
    view.receive(world.packet(), myId, sound)
    ready()
    return
  }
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
  if (e.code === 'Space') {
    e.preventDefault()
    if (!e.repeat) control.dash = true
  }
  keys.add(e.code)
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  reset()
  if (playing && control.solo) menu()
})
canvas.oncontextmenu = (e) => e.preventDefault()
function aim(e) {
  control.aim = Math.atan2(e.clientY - height / 2, e.clientX - width / 2)
}
canvas.onpointerdown = (e) => {
  if (!playing || panel.open) return
  canvas.setPointerCapture(e.pointerId)
  control.touch = e.pointerType !== 'mouse'
  if (!control.touch) {
    aim(e)
    if (!e.button) control.fire = control.tap = true
    else control.dash = true
    return
  }
  const x = e.clientX,
    y = e.clientY,
    [a, b] = control.dashAt()
  if (Math.hypot(x - a, y - b) < 40) {
    control.dash = true
    return
  }
  const side = x < width / 2 ? 0 : 1
  if (!control.sticks[side]) control.sticks[side] = { id: e.pointerId, x, y, dx: 0, dy: 0 }
}
canvas.onpointermove = (e) => {
  if (!playing || panel.open) return
  if (e.pointerType === 'mouse') {
    aim(e)
    return
  }
  control.sticks.forEach((s, i) => {
    if (s?.id !== e.pointerId) return
    const x = e.clientX - s.x,
      y = e.clientY - s.y,
      d = Math.hypot(x, y)
    s.dx = x / Math.max(1, d / 37)
    s.dy = y / Math.max(1, d / 37)
    if (i && d > 5) {
      control.aim = Math.atan2(y, x)
      control.tap = true
    }
  })
}
canvas.onlostpointercapture =
  canvas.onpointerup =
  canvas.onpointercancel =
    (e) => {
      if (e.pointerType === 'mouse') control.fire = false
      control.sticks.forEach((s, i) => {
        if (s?.id === e.pointerId) control.sticks[i] = null
      })
    }
function input() {
  const [left, right] = control.sticks
  const held = (a, b) => Number(keys.has(a) || keys.has(b))
  const u = {
    x: left ? left.dx / 37 : held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
    y: left ? left.dy / 37 : held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'),
    a: control.aim,
    fire: !!(control.fire || control.tap || (right && Math.hypot(right.dx, right.dy) > 5)),
    dash: control.dash,
  }
  control.tap = control.dash = false
  return u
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
          const id = world.events.find((e) => e[0] === 'out' && e[4] === myId)?.[5]
          over([
            player.score,
            player.kills,
            player.peak,
            Math.floor(world.time),
            world.players.find((p) => p.id === id)?.name || 'a rival',
          ])
          break
        }
      }
      if (playing) view.receive(world.packet(), myId, sound)
    } else if (socket?.readyState === 1 && now - lastSent >= 30) {
      const u = input()
      socket.send(JSON.stringify([u.x, u.y, u.a, +u.fire, +u.dash]))
      lastSent = now
      if (now - lastPacket > 6000) failed()
    }
    if (playing) view.draw(g, width, height, elapsed, dt, control)
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
