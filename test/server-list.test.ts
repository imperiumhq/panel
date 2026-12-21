import assert from 'node:assert/strict'
import { test } from 'node:test'
import { choices, matching, sorted, type Filters, type Listed } from '../src/lib/admin/server-list.ts'

const one = (id: string, o: Partial<Listed> = {}): Listed => ({ id, uuid: `${id}-uuid`, name: id, node: '1', owner: 1, game: 'minecraft', status: 'running', memory: 4, memUsed: 0, cpuUsed: 0, diskUsed: 0, port: 1, ownerName: 'lucky', nodeName: 'fra1', ...o })
const all: Filters = { q: '', status: 'all', node: 'all', owner: 'all', game: 'all', template: 'all' }
const ids = (l: Listed[]) => l.map((s) => s.id)
const list = [one('a10', { memUsed: 2 }), one('a9', { status: 'crashed', owner: 2, ownerName: 'ann', memUsed: 3 }), one('b', { status: 'offline', node: '2', nodeName: 'hel1', waiting: true, externalId: 'whmcs-12' })]

test('every word has to match something people know the server by', () => {
  assert.deepEqual(ids(matching(list, { ...all, q: 'ANN fra' })), ['a9'])
  assert.deepEqual(ids(matching(list, { ...all, q: 'whmcs-12' })), ['b'])
  assert.deepEqual(ids(matching(list, { ...all, q: 'nope' })), [])
})

test('filters work together and problems include changes that wait', () => {
  assert.deepEqual(ids(matching(list, { ...all, status: 'problems' })), ['a9', 'b'])
  assert.deepEqual(ids(matching(list, { ...all, status: 'waiting' })), ['b'])
  assert.deepEqual(ids(matching(list, { ...all, node: '1', owner: '1' })), ['a10'])
})

test('names sort like people count, and use sorts by what is used', () => {
  assert.deepEqual(ids(sorted(list, { key: 'name', down: false })), ['a9', 'a10', 'b'])
  assert.deepEqual(ids(sorted(list, { key: 'memory', down: true })), ['a9', 'a10', 'b'])
  assert.deepEqual(ids(sorted(list, { key: 'status', down: false })), ['a9', 'a10', 'b'])
  assert.deepEqual(ids(sorted(list, { key: 'made', down: true })), ['a10', 'a9', 'b'])
})

test('filter choices come from the servers themselves', () => {
  assert.deepEqual(choices(list, (s) => s.node, (s) => s.nodeName ?? ''), [{ value: '1', label: 'fra1', hint: '2 servers' }, { value: '2', label: 'hel1', hint: '1 server' }])
})
