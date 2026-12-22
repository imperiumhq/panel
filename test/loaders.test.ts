import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadersOf } from '../src/lib/loaders.ts'

test('mods are looked up for the loader of the server', () => {
  assert.deepEqual(loadersOf('mods', 'NeoForge'), ['neoforge'])
  assert.deepEqual(loadersOf('mods', 'forge'), ['forge'])
  assert.deepEqual(loadersOf('mods', 'quilt'), ['quilt', 'fabric'])
  assert.deepEqual(loadersOf('mods', 'fabric'), ['fabric'])
  assert.deepEqual(loadersOf('mods', 'vanilla'), ['fabric'])
})

test('plugins for a proxy are not the ones for Paper', () => {
  assert.deepEqual(loadersOf('plugins', 'velocity'), ['velocity'])
  assert.ok(loadersOf('plugins', 'purpur').includes('paper'))
})
