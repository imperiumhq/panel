import assert from 'node:assert/strict'
import { test } from 'node:test'
import { changesOf } from '../src/lib/plugins/changes.ts'

test('an update shows new sites and a lost trust', () => {
  const before = { id: 'a.b', trusted: true, network: ['one.example'], images: [] }
  assert.deepEqual(changesOf(before, { id: 'a.b', trusted: false, network: ['one.example', 'two.example'], images: ['pics.example'] }), { network: ['two.example'], images: ['pics.example'], lostTrust: true })
  assert.deepEqual(changesOf(before, before), { network: [], images: [], lostTrust: false })
})

test('a first install has no changes to point at', () => {
  assert.deepEqual(changesOf(undefined, { id: 'a.b', trusted: false, network: ['one.example'] }), { network: [], images: [], lostTrust: false })
})
