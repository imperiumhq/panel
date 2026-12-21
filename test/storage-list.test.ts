import assert from 'node:assert/strict'
import { test } from 'node:test'
import { withStorage } from '../src/lib/admin/storage-list.ts'

const now = [
  { id: '1', name: 'A', kind: 's3' as const, isDefault: true, nodes: [] },
  { id: '2', name: 'B', kind: 'b2' as const, isDefault: false, nodes: ['7', '8'] },
]

test('saving one storage keeps what others added and never sends their settings', () => {
  const out = withStorage(now, { id: null, name: 'C', kind: 'local', isDefault: false, nodes: ['8'], config: {} })
  assert.deepEqual(out.map((d) => [d.id, d.isDefault, d.nodes, 'config' in d]), [['1', true, [], false], ['2', false, ['7'], false], [null, false, ['8'], true]])
})

test('there is one default, and it has no nodes of its own', () => {
  const out = withStorage(now, { id: '2', name: 'B', kind: 'b2', isDefault: true, nodes: ['7', '8'], config: {} })
  assert.deepEqual(out.map((d) => [d.id, d.isDefault, d.nodes]), [['1', false, []], ['2', true, []]])
})
