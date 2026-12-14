import { test } from 'node:test'
import assert from 'node:assert/strict'
import { World, cleanName, MAX } from '../public/world.js'

function lane() {
  const w = new World(0),
    a = w.join('A', 0),
    b = w.join('B', 1)
  Object.assign(a, { x: 1200, y: 1080, shield: 0 })
  Object.assign(b, { x: 1400, y: 1080, shield: 0 })
  w.edges = []
  w.spawnClock = 100
  return {
    w,
    a,
    b,
    run(ticks) {
      for (let i = 0; i < ticks; i++) w.step(0.02)
    },
  }
}

test('collect to cap, trade a side for a shot and strip two sides', () => {
  const { w, a, b, run } = lane()
  for (let i = 0; i < 12; i++) w.seed({ x: a.x, y: a.y })
  run(1)
  assert.equal(a.sides, MAX)
  assert.equal(a.score, 120)
  b.sides = 6
  a.input = { a: 0, fire: true }
  run(19)
  assert.equal(a.sides, MAX - 1)
  assert.equal(a.score, 145)
  assert.equal(b.sides, 4)
  assert.ok(b.shield > 0)
})
test('triangle can still fire and scores a KO against another triangle', () => {
  const { w, a, b, run } = lane()
  a.input = { fire: true }
  run(20)
  assert.equal(a.sides, 3)
  assert.equal(a.score, 100)
  assert.equal(a.kills, 1)
  assert.ok(!w.players.includes(b))
  assert.equal(w.edges.length, 5)
  assert.ok(w.packet().f.some((e) => e[0] === 'out' && e[4] === b.id && e[5] === a.id))
  assert.equal(w.packet().f.length, 0)
})
test('spawn protection, dash immunity and cooldown', () => {
  const { w, a, b, run } = lane()
  b.shield = 1
  a.input = { fire: true }
  run(30)
  assert.ok(w.players.includes(b))
  b.input = { dash: true, a: Math.PI / 2 }
  run(1)
  assert.ok(b.dash > 2.9 && b.shield > 0)
  run(9)
  const pos = b.y
  b.input.dash = true
  run(3)
  assert.equal(b.y, pos)
})
test('walls stop dashes and intercept shots', () => {
  const { w, a, b, run } = lane()
  Object.assign(a, { x: 170, y: 375 })
  Object.assign(b, { x: 385, y: 375 })
  a.input = { x: 1, dash: true }
  run(10)
  assert.ok(a.x <= 230)
  a.input = { fire: true }
  run(24)
  assert.ok(w.players.includes(b))
  assert.equal(w.bolts.length, 0)
})
test('names and color indices validated', () => {
  assert.equal(cleanName(' <> '), 'Rookie')
  assert.equal(cleanName('12345678901234567').length, 14)
  assert.equal(new World(0).join(null, 91).c, 0)
})
test('bots respawn, and a long match stays within arena limits', () => {
  const w = new World()
  for (let i = 0; i < 2600; i++) {
    w.step(0.02)
    if (i % 3 === 0) w.packet()
    assert.equal(w.players.length + w.queue.length, 17)
    assert.ok(w.edges.length <= 170)
    for (const p of w.players)
      assert.ok(p.sides >= 3 && p.sides <= 12 && p.x > 0 && p.x < 2880 && p.y > 0 && p.y < 2160)
  }
})
