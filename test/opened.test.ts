import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findOpened, keepOpened } from '../src/lib/app/opened.ts'

const mine = [{ id: 'a' }, { id: 'b' }]
const blank = (id: string) => ({ id })

test('an unknown server is never swapped for the first one', () => {
  assert.equal(findOpened(mine, null, 'theirs'), null)
  assert.equal(keepOpened(null, mine[0]!, 'theirs', blank).id, 'theirs')
  assert.equal(findOpened([], null, ''), null)
})

test('a server opened by an admin is found although it is not theirs', () => {
  const guest = { id: 'theirs' }
  assert.equal(findOpened(mine, guest, 'theirs'), guest)
  assert.equal(findOpened(mine, guest, 'b'), mine[1])
})

test('your own entry wins over a stale copy', () => {
  assert.equal(findOpened(mine, { id: 'a' }, 'a'), mine[0])
})

test('the last known details stay while the list reloads', () => {
  const last = { id: 'a' }
  assert.equal(keepOpened(null, last, 'a', blank), last)
})
