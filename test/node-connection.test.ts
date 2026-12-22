import assert from 'node:assert/strict'
import { test } from 'node:test'
import { certificateWords, commandWarning, connectionWords, keyFixedWords, passwordWords, plainWords, printed, type ConnectionState, type ConnectionWhy, type NodeConnection } from '../src/lib/admin/node-connection.ts'

const of = (state: ConnectionState, why: ConnectionWhy | null = null, more: Partial<NodeConnection> = {}): NodeConnection => ({ state, why, fingerprint: null, since: null, keyChangedAt: null, ...more })

test('a connection is only called encrypted when it is', () => {
  for (const state of ['encrypted', 'certificate'] as const) assert.equal(connectionWords(of(state)).title, 'Encrypted')
  for (const why of ['old_daemon', 'soon', 'no_answer', 'hidden', null] as const) {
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

test('a changed certificate says what is wrong and that servers go on', () => {
  const w = connectionWords(of('encrypted', 'offered'))
  assert.deepEqual([w.tone, w.title], ['bad', 'Certificate changed'])
  assert.match(w.body, /sends it nothing/)
  assert.match(w.body, /keep running/)
  assert.match(certificateWords.why, /installed again/)
  assert.match(certificateWords.danger, /stolen key/)
})

test('a node that can encrypt is never called old when something is in between', () => {
  for (const why of ['blocked', 'no_answer', 'old_daemon', 'soon', null] as const) {
    const w = connectionWords(of('open', why, { proven: true }))
    assert.equal(w.tone, 'bad')
    assert.match(w.body, /sends it nothing/)
    assert.doesNotMatch(w.body, /too old|Update it/)
  }
  assert.doesNotMatch(connectionWords(of('open', 'hidden')).body, /too old|Update it/)
  const allowed = connectionWords(of('open', 'blocked', { proven: true, plainAllowed: true }))
  assert.equal(allowed.title, 'Not encrypted')
  assert.match(allowed.body, /You allowed http/)
  assert.equal(connectionWords(of('open', 'changed_answer', { proven: true, plainAllowed: true })).tone, 'bad')
})

test('every fingerprint reads in groups of four', () => {
  assert.equal(printed('abcd'.repeat(16)).split(' ').length, 16)
  assert.equal(printed(''), '')
})

test('no long dashes in what people read', () => {
  const all = [commandWarning, ...Object.values(passwordWords), ...(['old_daemon', 'soon', 'no_answer', 'changed_answer', 'blocked', 'hidden', 'offered'] as const).flatMap((w) => [connectionWords(of('open', w)), connectionWords(of('open', w, { proven: true }))]), keyFixedWords, { title: plainWords, body: `${certificateWords.why} ${certificateWords.danger}` }]
  for (const w of all) assert.doesNotMatch(`${w.title} ${w.body}`, /[\u2013\u2014]/)
})
