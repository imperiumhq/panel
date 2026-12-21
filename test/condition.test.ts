import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isLive, lookOf, noticeOf, reachOf, signalsOf, waitOf, type Condition } from '../src/lib/condition.ts'

const c = (x: Partial<Condition> = {}): Condition => ({ status: null, reach: 'ok', power: 'offline', checked: true, ...x })

test('errors tell a missing node from a missing panel', () => {
  assert.equal(reachOf({ status: 503, code: 'node_offline' }), 'node')
  assert.equal(reachOf({ status: 503, code: 'node_maintenance' }), 'maintenance')
  assert.equal(reachOf({ status: 0, code: 'network' }), 'panel')
  assert.equal(reachOf({ status: 502, code: 'http' }), 'panel')
  assert.equal(reachOf({ status: 502, code: 'daemon_error' }), null)
  assert.equal(reachOf({ status: 403, code: 'forbidden' }), null)
  assert.equal(reachOf({ status: 404, code: 'not_found' }), 'gone')
})

test('start only shows when it can work', () => {
  assert.deepEqual(signalsOf(c()), ['start'])
  assert.deepEqual(signalsOf(c({ status: 'reinstall_failed' })), ['start'])
  assert.deepEqual(signalsOf(c({ checked: false })), [])
  for (const status of ['installing', 'install_failed', 'suspended', 'restoring', 'transferring'] as const) assert.deepEqual(signalsOf(c({ status })), [], status)
  for (const reach of ['node', 'maintenance', 'panel', 'gone', 'unlinked'] as const) for (const power of ['running', 'offline'] as const) assert.deepEqual(signalsOf(c({ reach, power })), [], reach)
})

test('a stuck start can always be forced off', () => {
  assert.deepEqual(signalsOf(c({ power: 'starting' })), ['kill'])
  assert.deepEqual(signalsOf(c({ power: 'stopping' })), ['kill'])
})

test('a lost node never reads as running or offline', () => {
  for (const power of ['running', 'offline'] as const) assert.equal(lookOf(c({ reach: 'node', power })).label, 'Node not reachable')
  assert.equal(isLive(c({ reach: 'node', power: 'running' })), false)
  assert.equal(lookOf(c({ status: 'suspended', reach: 'node' })).label, 'Suspended')
})

test('every state but the normal ones explains itself', () => {
  assert.equal(noticeOf(c(), 'n1'), null)
  assert.equal(noticeOf(c({ power: 'running' }), 'n1'), null)
  for (const status of ['installing', 'install_failed', 'reinstall_failed', 'suspended', 'restoring', 'transferring'] as const) assert.ok(noticeOf(c({ status }), 'n1')!.body, status)
  assert.match(noticeOf(c({ reach: 'node' }), 'n1')!.title, /n1/)
  assert.equal(noticeOf(c({ reach: 'panel', status: 'installing' }), '')!.act, 'check')
})

test('it looks more often while something is going on', () => {
  assert.ok(waitOf(c({ status: 'installing' }), 0) < waitOf(c(), 0))
  assert.ok(waitOf(c({ reach: 'node' }), 0) < waitOf(c({ reach: 'node' }), 5))
  assert.equal(waitOf(c({ reach: 'node' }), 99), 15_000)
})

test('a suspension gives the reason the host wrote', () => {
  assert.match(noticeOf(c({ status: 'suspended', reason: 'Unpaid invoice.' }), '')!.body, /^Unpaid invoice\. It can not/)
  assert.match(noticeOf(c({ status: 'suspended', reason: '' }), '')!.body, /^Your host turned it off/)
})

test('maintenance does not hide a server that still runs', () => {
  const running = c({ power: 'running', quiet: true })
  assert.equal(lookOf(running).label, 'Running')
  assert.deepEqual(signalsOf(running), ['restart', 'stop'])
  assert.match(noticeOf(running, 'n1')!.title, /maintenance/)
})
