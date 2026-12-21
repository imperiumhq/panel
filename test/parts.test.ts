import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MISSES, sendParts, waitMs, type Parts } from '../src/lib/parts.ts'

function node(size: number, more: Partial<Parts> = {}) {
  const got = { bytes: 0, asked: [] as [number, number][], seen: [] as number[], waits: 0 }
  const parts: Parts = {
    size,
    part: 4,
    offset: 0,
    put: async (from, to) => {
      got.asked.push([from, to])
      if (from === got.bytes) got.bytes = to
      return { offset: got.bytes, done: got.bytes === size }
    },
    look: async () => got.bytes,
    passing: (e) => (e as Error).message === 'cut',
    pause: async () => void got.waits++,
    stopped: () => false,
    onBytes: (n) => void got.seen.push(n),
    ...more,
  }
  return { got, parts }
}

test('a file goes up piece by piece', async () => {
  const { got, parts } = node(10)
  assert.equal(await sendParts(parts), 'done')
  assert.deepEqual(got.asked, [[0, 4], [4, 8], [8, 10]])
  assert.deepEqual(got.seen, [0, 4, 8, 10])
})

test('it goes on where the node is, also after a break', async () => {
  const { got, parts } = node(12)
  got.bytes = 4
  assert.equal(await sendParts({ ...parts, offset: 0 }), 'done')
  assert.deepEqual(got.asked, [[0, 4], [4, 8], [8, 12]])

  const cut = node(12)
  let first = true
  const put = cut.parts.put
  cut.parts.put = async (from, to) => {
    const said = await put(from, to)
    if (from === 4 && first) {
      first = false
      throw new Error('cut')
    }
    return said
  }
  assert.equal(await sendParts(cut.parts), 'done')
  assert.deepEqual(cut.got.asked, [[0, 4], [4, 8], [8, 12]])
  assert.equal(cut.got.waits, 1)
})

test('a lost answer to the last piece is not called a failure or a success', async () => {
  const { parts } = node(4, { look: async () => null })
  parts.put = async () => {
    throw new Error('cut')
  }
  assert.equal(await sendParts(parts), 'unsure')
  await assert.rejects(sendParts({ ...parts, size: 9 }), /cut/)
})

test('real errors and a node that stays away end it', async () => {
  const { parts } = node(8)
  await assert.rejects(sendParts({ ...parts, put: () => Promise.reject(new Error('disk full')) }), /disk full/)
  let tries = 0
  const away = node(8, { look: () => Promise.reject(new Error('cut')) })
  away.parts.put = () => {
    tries++
    return Promise.reject(new Error('cut'))
  }
  await assert.rejects(sendParts(away.parts), /cut/)
  assert.equal(tries, MISSES + 1)
  await assert.rejects(sendParts({ ...parts, put: async () => ({ offset: 0, done: false }) }), /does not take more/)
})

test('stopping stops', async () => {
  let on = true
  const { got, parts } = node(12, { stopped: () => !on, onBytes: (n) => void (n === 4 && (on = false)) })
  assert.equal(await sendParts(parts), 'stopped')
  assert.equal(got.bytes, 4)
})

test('waits grow up to half a minute', () => {
  assert.deepEqual([1, 2, 3, 8].map(waitMs), [1000, 2000, 4000, 30_000])
})
