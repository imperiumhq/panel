import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandWarning, connectionWords, passwordWords, printed, type ConnectionState, type ConnectionWhy, type NodeConnection } from '../src/lib/admin/node-connection.ts'

const of = (state: ConnectionState, why: ConnectionWhy | null = null): NodeConnection => ({ state, why, fingerprint: null, since: null, keyChangedAt: null })

test('a connection is only called encrypted when it is', () => {
  for (const state of ['encrypted', 'certificate'] as const) assert.equal(connectionWords(of(state)).title, 'Encrypted')
  for (const why of ['old_daemon', 'soon', 'no_answer', 'blocked', null] as const) {
    const w = connectionWords(of('open', why))
    assert.equal(w.title, 'Not encrypted')
    assert.equal(w.tone, 'warn')
  }
  assert.match(connectionWords(of('open', 'old_daemon')).body, /too old/)
  assert.equal(connectionWords(of('local')).tone, 'good')
})

test('a stranger at the address is loud', () => {
  assert.equal(connectionWords(of('encrypted', 'certificate')).tone, 'bad')
  assert.equal(connectionWords(of('open', 'changed_answer')).tone, 'bad')
})

test('every fingerprint reads in groups of four', () => {
  assert.equal(printed('abcd'.repeat(16)).split(' ').length, 16)
  assert.equal(printed(''), '')
})

test('no long dashes in what people read', () => {
  const all = [commandWarning, ...Object.values(passwordWords), ...(['old_daemon', 'soon', 'no_answer', 'changed_answer', 'blocked'] as const).map((w) => connectionWords(of('open', w)))]
  for (const w of all) assert.doesNotMatch(`${w.title} ${w.body}`, /[\u2013\u2014]/)
})
