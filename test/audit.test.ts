import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changesOf, kindOf, show, textOf, toAudit, words } from '../src/lib/admin/audit.ts'

const entry = { id: '9', actor: { id: '1', username: 'sam' }, action: 'servers.suspend', target: 'smp00001', label: 'Survival', link: 'servers/smp00001', before: { status: null }, after: { status: 'suspended', reason: 'Unpaid' }, ip: '203.0.113.7', at: '2026-12-21T10:00:00.000Z' }

test('an entry reads as a sentence with a name and a link', () => {
  const a = toAudit(entry)
  assert.deepEqual([a.who, a.text, a.target, a.link, a.kind, a.danger], ['sam', 'suspended the server', 'Survival', 'servers/smp00001', 'servers', true])
  assert.deepEqual(a.changes, [{ name: 'Status', from: null, to: 'suspended' }, { name: 'Reason', from: null, to: 'Unpaid' }])
})

test('the panel itself and deleted people are named', () => {
  assert.equal(toAudit({ ...entry, actor: null }).who, 'Imperium')
  assert.equal(toAudit({ ...entry, actor: { id: '4', username: null } }).who, 'Deleted user')
})

test('actions without words still read like words', () => {
  assert.equal(textOf('odd_things.create'), 'create (odd things)')
  assert.equal(textOf('odd'), 'changed (odd)')
  assert.equal(kindOf('api_keys.create'), 'settings')
  assert.equal(kindOf('locations.replace'), 'nodes')
  for (const w of Object.values(words)) assert.doesNotMatch(w, /[—_]/)
})

test('only what changed is listed, with both sides', () => {
  assert.deepEqual(changesOf({ name: 'A', memory_mib: 1024, oom_killer: false }, { name: 'A', memory_mib: 2048, oom_killer: true }), [
    { name: 'Memory (MB)', from: '1024', to: '2048' },
    { name: 'Stop when out of memory', from: 'No', to: 'Yes' },
  ])
  assert.deepEqual(changesOf({ mail: { host: 'a', from: 'x' } }, { mail: { host: 'b', from: 'x' } }), [{ name: 'Mail, host', from: 'a', to: 'b' }])
})

test('secrets stay hidden', () => {
  assert.equal(show('[redacted]'), 'hidden')
})

test('whole lists show what came, went and changed', () => {
  const before = [{ id: '1', name: 'Frankfurt', note: '', servers: 3, password: { set: true } }, { id: '2', name: 'Paris' }]
  const after = [{ id: '1', name: 'Frankfurt', note: 'busy', password: 'unchanged' }, { id: '3', name: 'Oslo' }]
  assert.deepEqual(changesOf(before, after), [
    { name: 'Frankfurt: Note', from: null, to: 'busy' },
    { name: 'Oslo', from: null, to: 'added' },
    { name: 'Paris', from: null, to: 'removed' },
  ])
})

test('a deleted thing shows what it was', () => {
  assert.deepEqual(changesOf({ username: 'kim', admin: false, name: '' }, null), [{ name: 'Username', from: null, to: 'kim' }, { name: 'Admin', from: null, to: 'No' }])
  assert.deepEqual(changesOf(null, undefined), [])
})
