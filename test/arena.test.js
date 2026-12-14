import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import arena from '../api/arena.js'

test('two clients see each other, movement, shots and a disconnect', { timeout: 6000 }, async (t) => {
  arena.listen(0, '127.0.0.1')
  await once(arena, 'listening')
  const uri = 'ws://127.0.0.1:' + arena.address().port + '/api/arena'
  const a = new WebSocket(uri),
    b = new WebSocket(uri)
  t.after(() => {
    a.terminate()
    b.terminate()
    arena.close()
  })
  await Promise.all([once(a, 'open'), once(b, 'open')])
  a.send(JSON.stringify(['join', 'Alice', 0]))
  b.send(JSON.stringify(['join', 'Bob', 3]))
  async function wait(socket, ok) {
    for (;;) {
      const [d] = await once(socket, 'message')
      const m = JSON.parse(d)
      if (m.p && ok(m)) return m
    }
  }
  const find = (m) => m.p.find((p) => p[6] === 'Alice')
  const state = await wait(b, find)
  assert.equal(state.p.filter((p) => !p[11]).length, 2)
  a.send('[1,0,0,1,0]')
  const next = await wait(b, (m) => m.f.some((e) => e[0] === 'shoot' && e[4] === find(state)[0]))
  assert.ok(find(next)[1] > find(state)[1])
  a.close()
  await wait(b, (m) => !find(m))
})
