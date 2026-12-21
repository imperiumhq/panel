import assert from 'node:assert/strict'
import { test } from 'node:test'
import { find, grouped } from '../src/lib/admin/find.ts'

const items = [
  { label: 'My Survival', group: 'Servers', hint: 'sam' },
  { label: 'Survival', group: 'Servers', hint: 'kim' },
  { label: 'survival-node', group: 'Nodes' },
  { label: 'Settings', group: 'Pages', words: 'mail smtp' },
]
const labels = (q: string, most?: number) => find(items, q, most).map((i) => i.label)

test('the closest name comes first', () => {
  assert.deepEqual(labels('survival'), ['Survival', 'survival-node', 'My Survival'])
})

test('every word has to match somewhere', () => {
  assert.deepEqual(labels('survival kim'), ['Survival'])
  assert.deepEqual(labels('smtp'), ['Settings'])
  assert.deepEqual(labels('nothing'), [])
})

test('a big panel gives a short list, quickly', () => {
  const many = Array.from({ length: 20_000 }, (_, i) => ({ label: `server-${i}`, group: 'Servers' }))
  assert.equal(find(many, 'server').length, 60)
  assert.equal(find(many, 'server-19999')[0]!.label, 'server-19999')
  assert.equal(find(items, '', 2).length, 2)
})

test('groups stay together in the order of their best hit', () => {
  assert.deepEqual(grouped([{ group: 'b', n: 1 }, { group: 'a', n: 2 }, { group: 'b', n: 3 }]).map((x) => x.n), [1, 3, 2])
})
