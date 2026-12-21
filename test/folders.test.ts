import assert from 'node:assert/strict'
import { test } from 'node:test'
import { folderAfter, folderBody, folderProblems, shifted } from '../src/lib/app/folders.ts'

test('folders move one place and stop at the ends', () => {
  assert.deepEqual(shifted(['a', 'b', 'c'], 1, -1), ['b', 'a', 'c'])
  assert.deepEqual(shifted(['a', 'b', 'c'], 1, 1), ['a', 'c', 'b'])
  assert.deepEqual(shifted(['a', 'b'], 0, -1), ['a', 'b'])
  assert.deepEqual(shifted(['a', 'b'], 1, 1), ['a', 'b'])
})

test('names have to be there, be different and not be the one for the rest', () => {
  const f = (key: number, name: string, id: string | null = String(key)) => ({ key, id, name })
  assert.deepEqual(folderProblems([f(1, 'Main'), f(2, 'Events')], 'Servers'), {})
  assert.deepEqual(Object.keys(folderProblems([f(1, 'Main'), f(2, ' main '), f(3, ''), f(4, 'servers')], 'Servers')), ['2', '3', '4'])
  assert.deepEqual(folderProblems([f(1, '', null)], 'Servers'), {})
})

test('new folders go without an id, and empty new ones stay out', () => {
  assert.deepEqual(folderBody([{ key: 1, id: '7', name: ' Main ' }, { key: 2, id: null, name: 'New' }, { key: 3, id: null, name: ' ' }]), [{ id: '7', name: 'Main' }, { name: 'New' }])
})

test('the open folder follows its new name, or closes when it is gone', () => {
  const was = [{ id: '1', name: 'Main' }, { id: '2', name: 'Events' }]
  assert.equal(folderAfter('Main', was, [{ id: '1', name: 'Survival' }]), 'Survival')
  assert.equal(folderAfter('Events', was, [{ id: '1', name: 'Survival' }]), 'all')
  assert.equal(folderAfter('Servers', was, []), 'Servers')
  assert.equal(folderAfter('all', was, []), 'all')
})
