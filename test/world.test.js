import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World, W, H, directions, layout, cleanName, shape } from '../public/world.js'

function lane(two = false) {
  const w = new World(0, 1234),
    a = w.join('A', 0),
    b = two ? w.join('B', 1) : null
  const start = W * 5 + 6
  w.cells.fill(0)
  w.cells.fill(1, start, start + 7)
  w.edges.clear()
  w.target = 0
  Object.assign(a, { cell: start, x: 6, y: 5, shield: 0, dir: 0 })
  if (b) Object.assign(b, { cell: start + 6, x: 12, y: 5, shield: 0, dir: 2 })
  return {
    w,
    a,
    b,
    start,
    run(n) {
      for (let k = 0; k < n; k++) w.step(0.02)
    },
  }
}
test('a triangle must pick up an edge before firing', () => {
  const { a, w, start, run } = lane()
  a.input = { fire: true }
  run(1)
  assert.equal(w.bolts.length, 0)
  w.drop(start + 1)
  a.input = { dir: 0 }
  run(10)
  assert.equal(a.sides, 4)
  assert.equal(shape(a.sides), 'Square')
  a.input = { fire: true }
  run(1)
  assert.equal(a.sides, 3)
  assert.equal(a.peak, 4)
  assert.equal(w.bolts[0].dir, 0)
})
test('spent edges stop on the last open square and can be recovered', () => {
  const { a, w, start, run } = lane()
  a.sides = 4
  a.input = { fire: true }
  run(45)
  assert.equal(w.edges.get(start + 6).count, 1)
  assert.equal(w.bolts.length, 0)
  a.input = { dir: 0 }
  run(65)
  assert.equal(a.sides, 4)
  assert.equal(a.cell, start + 6)
  assert.equal(w.edges.size, 0)
})
test('anyone can recover a miss', () => {
  const { a, b, w, run } = lane(true)
  a.sides = 4
  b.shield = 2
  a.input = { fire: true }
  run(60)
  assert.equal(b.sides, 4)
  assert.equal(a.sides, 3)
  assert.equal(w.edges.size, 0)
})
test('a small player can defeat a leader and take its edges', () => {
  const { a, b, w, start, run } = lane(true)
  a.sides = 4
  b.sides = 2000
  a.input = { fire: true }
  run(35)
  assert.equal(a.kills, 1)
  assert.equal(b.killer, 'A')
  assert.ok(a.sides > 1000)
  assert.equal(a.peak, a.sides)
  assert.equal(a.sides + w.edges.get(start + 6).count, 2003)
  assert.deepEqual(w.players, [a])
})
test('intercepted projectiles leave a single double pickup', () => {
  const { a, b, w, run } = lane(true)
  a.sides = b.sides = 5
  a.input = { fire: true }
  b.input = { fire: true }
  run(35)
  assert.equal(w.bolts.length, 0)
  assert.equal(w.players.length, 2)
  assert.deepEqual(
    [...w.edges.values()].map((e) => e.count),
    [2],
  )
})
test('reversal is immediate and a quick perpendicular tap queues a turn', () => {
  const { a, w, start, run } = lane()
  a.input = { dir: 0 }
  run(4)
  const x = a.x
  a.input = { dir: 2 }
  run(1)
  assert.ok(a.x < x)
  run(5)
  assert.equal(a.cell, start)
  w.cells[start + 1 + W] = 1
  a.input = { dir: 0 }
  run(5)
  a.input = { dir: 1 }
  run(1)
  a.input = { dir: -1 }
  run(14)
  assert.equal(a.cell, start + 1 + W)
})
test('generated maps are connected and have no open borders', () => {
  for (let seed = 0; seed < 100; seed++) {
    const { cells, open } = layout(seed),
      seen = new Set([open[0]])
    for (const i of seen) {
      assert.ok(i % W > 0 && i % W < W - 1 && i >= W && i < W * (H - 1))
      for (const d of directions) if (cells[i + d]) seen.add(i + d)
    }
    assert.equal(seen.size, open.length)
    assert.ok(open.length > 400)
  }
})
test('resuming locally retains the map, growth, kills and peak', () => {
  const w = new World(3),
    p = w.join('A', 3)
  p.sides = 411
  p.kills = 18
  p.peak = 600
  const next = World.resume(w.seed, w.packet(), p.id)
  const q = next.players.find((a) => a.id === p.id)
  assert.equal(q.sides, 411)
  assert.equal(q.kills, 18)
  assert.equal(q.peak, 600)
  assert.deepEqual(w.cells, next.cells)
  assert.equal(next.players.filter((a) => !a.bot).length, 1)
})
test('bot population recovers and the world runs past four minutes', () => {
  const w = new World(25)
  for (let i = 0; i < 12500; i++) {
    w.step(0.02)
    if (i % 3 === 0) w.packet()
    assert.equal(w.players.length + w.queue.length, 25)
    for (const p of w.players)
      assert.ok(p.sides >= 3 && w.cells[p.cell] === 1 && Number.isFinite(p.x + p.y))
  }
  assert.ok(w.time > 240)
})
test('names and color indices are validated', () => {
  assert.equal(cleanName(' <> '), 'Rookie')
  assert.equal(cleanName('12345678901234567').length, 14)
  assert.equal(new World(0).join(null, 91).c, 0)
})
