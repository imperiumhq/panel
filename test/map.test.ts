import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mapSize, sizeFor, toUV, worldPos } from '../src/lib/gameadmin.ts'

test('a spot on the map comes back to the same place', () => {
  for (const [game, size] of [['rust', 3500], ['minecraft', 8192], ['fivem', 8000]] as const) {
    const { u, v } = toUV(game, 420, -310, size)
    assert.deepEqual(worldPos(game, u, v, size), { x: 420, z: -310 })
  }
})

test('the size of this server wins over the usual one', () => {
  assert.equal(mapSize({ game: 'rust' }), 4250)
  assert.equal(mapSize({ game: 'rust', size: 3000 }), 3000)
})

test('far away players still fit', () => {
  assert.equal(sizeFor([], 3072), 3072)
  const size = sizeFor([{ x: 9000, z: 20 }], 3072)
  const { u } = toUV('minecraft', 9000, 20, size)
  assert.ok(u < 1 && u > 0.9)
})
