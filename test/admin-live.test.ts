import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyLive, isStale, mergeById, statusFrom, type Shown } from '../src/lib/admin/live.ts'

const server = (id: string, node = 'n1'): Shown => ({ id, node, status: 'unknown', rawStatus: null, players: 0, memUsed: 0, cpuUsed: 0, diskUsed: 0 })
const row = (id: string, o = {}) => ({ id, status: null, power: 'running' as const, players: 0, cpuPct: 0, memMiB: 0, diskMiB: 0, ...o })

test('what the panel is doing to a server wins over its power', () => {
  assert.equal(statusFrom(null, 'running'), 'running')
  assert.equal(statusFrom('suspended', 'running'), 'suspended')
  assert.equal(statusFrom('transferring', 'offline'), 'moving')
  assert.equal(statusFrom('restoring', 'offline'), 'installing')
  assert.equal(statusFrom('install_failed', 'offline'), 'failed')
  assert.equal(statusFrom('reinstall_failed'), 'failed')
  assert.equal(statusFrom(null), 'unknown')
})

test('servers that are not mentioned are off, unless their node is silent', () => {
  const list = [server('a'), server('b'), server('c', 'n2')]
  applyLive(list, { total: 3, newest: 'a', silent: ['n2'], servers: [row('a', { players: 4, cpuPct: 51.6, memMiB: 1536, diskMiB: 512 })] })
  assert.deepEqual(list.map((s) => s.status), ['running', 'offline', 'unknown'])
  assert.deepEqual([list[1]!.players, list[2]!.players], [0, null])
  assert.deepEqual([list[0]!.players, list[0]!.cpuUsed, list[0]!.memUsed, list[0]!.diskUsed], [4, 52, 1.5, 0.5])
})

test('a server that stops loses its numbers but keeps its disk', () => {
  const a = server('a')
  applyLive([a], { total: 1, newest: 'a', silent: [], servers: [row('a', { players: 2, memMiB: 1024, diskMiB: 1024 })] })
  applyLive([a], { total: 1, newest: 'a', silent: [], servers: [] })
  assert.deepEqual([a.status, a.players, a.memUsed, a.diskUsed], ['offline', 0, 0, 1])
})

test('changes that wait for a node show up and go away again', () => {
  const a = server('a')
  applyLive([a], { total: 1, newest: 'a', silent: [], servers: [row('a', { power: 'offline', waiting: true })] })
  assert.equal(a.waiting, true)
  applyLive([a], { total: 1, newest: 'a', silent: [], servers: [] })
  assert.equal(a.waiting, false)
})

test('a finished install clears the status', () => {
  const a = { ...server('a'), rawStatus: 'installing', status: 'installing' as const }
  applyLive([a], { total: 1, newest: 'a', silent: [], servers: [row('a')] })
  assert.deepEqual([a.rawStatus, a.status], [null, 'running'])
})

test('the list is read again when servers came or went', () => {
  const list = [{ id: 'a' }, { id: 'b' }]
  assert.equal(isStale(list, { total: 2, newest: 'b' }), false)
  assert.equal(isStale(list, { total: 3, newest: 'c' }), true)
  assert.equal(isStale(list, { total: 2, newest: 'c' }), true)
  assert.equal(isStale([], { total: 0, newest: null }), false)
})

test('reading a list again keeps the rows people have open', () => {
  const a = { id: 'a', n: 1 }
  const list = [a, { id: 'b', n: 1 }]
  mergeById(list, [{ id: 'c', n: 1 }, { id: 'a', n: 2 }])
  assert.equal(list[1], a)
  assert.deepEqual(list, [{ id: 'c', n: 1 }, { id: 'a', n: 2 }])
})
