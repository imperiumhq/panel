import assert from 'node:assert/strict'
import { test } from 'node:test'
import { sentence } from '../src/lib/admin/activity.ts'

const base = { actor: { id: '1', name: 'mara', kind: 'user' }, server: null, properties: {} }

test('activity reads as a sentence', () => {
  assert.deepEqual(sentence({ ...base, event: 'auth.login' }), { who: 'mara', text: 'signed in', note: '' })
  assert.equal(sentence({ ...base, event: 'server.crashed', actor: { id: null, name: '', kind: 'daemon' }, server: { id: 'a', name: 'SMP' } }).who, 'The node')
  assert.equal(sentence({ ...base, event: 'network.port.add', server: { id: 'a', name: 'SMP' } }).text, 'add port network on')
})

test('what an admin did as someone else carries both names', () => {
  assert.equal(sentence({ ...base, event: 'server.power.stop', properties: { by: 'boss' } }).who, 'boss, as mara,')
  assert.deepEqual(sentence({ ...base, event: 'auth.staff_login', properties: { by: 'boss' } }), { who: 'mara', text: 'was opened by an admin', note: 'By boss' })
})
