import assert from 'node:assert/strict'
import { test } from 'node:test'
import { goesWith, lockedIn, lockedText, topOnes, wordFor, type Loss } from '../src/lib/losses.ts'

const bytes = (n: number) => `${n} B`
const loss = (id: string, more: Partial<Loss> = {}): Loss => ({ server: { id, name: id.toUpperCase() }, splits: [], databases: 0, addresses: [], backups: { count: 0, locked: 0, nodes: [], storages: [] }, ...more })

test('a bare server only loses its files', () => {
  assert.deepEqual(goesWith([loss('a')], bytes), ['All its files'])
  assert.equal(wordFor([loss('a')]), 'A')
  assert.equal(lockedIn([loss('a')]), 0)
})

test('backups are told per place, on nodes and in storage', () => {
  const a = loss('a', { databases: 1, addresses: ['a.example.com'], splits: [{ id: 'c', name: 'Lobby' }], backups: { count: 3, locked: 1, nodes: [{ name: 'Node 1', count: 2, bytes: 10 }], storages: [{ name: 'Offsite', count: 1, bytes: 5 }] } })
  assert.deepEqual(goesWith([a], bytes), ['All its files', '1 server split from it: Lobby', '1 database with everything in it', 'The address a.example.com', '2 backups on Node 1, 10 B', '1 backup in Offsite, 5 B'])
  const b = loss('b', { databases: 2, backups: { count: 1, locked: 1, nodes: [{ name: 'Node 1', count: 1, bytes: 7 }], storages: [] } })
  const both = goesWith([a, b], bytes)
  assert.ok(both.includes('3 backups on Node 1, 17 B'))
  assert.ok(both.includes('3 databases with everything in them'))
  assert.equal(lockedIn([a, b]), 2)
  assert.equal(lockedText(2), 'Also delete the 2 locked backups')
  assert.equal(lockedText(1), 'Also delete the locked backup')
})

test('a server that goes with another one is not counted twice', () => {
  const parent = loss('a', { splits: [{ id: 'b', name: 'B' }], backups: { count: 1, locked: 1, nodes: [], storages: [] } })
  const child = loss('b', { backups: { count: 1, locked: 1, nodes: [], storages: [] } })
  assert.deepEqual(topOnes([child, parent, loss('c')]).map((l) => l.server.id), ['a', 'c'])
  assert.equal(lockedIn([child, parent]), 1)
  assert.equal(wordFor([child, parent, loss('c')]), 'delete 2 servers')
})

test('long lists are cut short', () => {
  const addresses = ['a', 'b', 'c', 'd', 'e', 'f']
  assert.ok(goesWith([loss('a', { addresses })], bytes).includes('The addresses a, b, c, d and 2 more'))
})
