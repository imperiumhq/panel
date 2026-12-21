import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adminAreas, holdsAdmin, rightsIn } from '../src/lib/api/contract.ts'
import { adminPermGroups, allAdminPerms, folded, onlyLooking, spread, switched } from '../src/lib/admin/rights.ts'

const group = (id: string) => adminPermGroups.find((g) => g.id === id)!

test('the editor offers every right the panel knows, and nothing else', () => {
  assert.deepEqual([...allAdminPerms].sort(), adminAreas.flatMap((a) => (rightsIn(a).length ? [...rightsIn(a)] : [a])).sort())
  assert.deepEqual(adminPermGroups.map((g) => g.area).sort(), [...adminAreas].sort())
})

test('a role from before opens with everything on and is saved as it was', () => {
  const was = ['admin.users', 'admin.servers', 'admin.overview']
  const open = spread(was)
  assert.equal(open.length, 4 + 6 + 1)
  assert.deepEqual([...folded(open)].sort(), [...was].sort())
})

test('a part of an area stays a part', () => {
  assert.deepEqual(folded(spread(['admin.servers.power'])), ['admin.servers.read', 'admin.servers.power'])
  assert.deepEqual(spread(['admin.audit']), ['admin.audit'])
})

test('switching follows looking', () => {
  assert.deepEqual(switched([], 'admin.nodes.edit', true), ['admin.nodes.read', 'admin.nodes.edit'])
  assert.deepEqual(switched(['admin.nodes.read', 'admin.nodes.edit', 'admin.audit'], 'admin.nodes.read', false), ['admin.audit'])
  assert.deepEqual(switched(['admin.nodes.read', 'admin.nodes.edit'], 'admin.nodes.edit', false), ['admin.nodes.read'])
})

test('only looking keeps the other areas', () => {
  assert.deepEqual(onlyLooking(spread(['admin.users', 'admin.audit']), group('users')), ['admin.users.read', 'admin.audit'])
  assert.deepEqual(onlyLooking([], group('audit')), ['admin.audit'])
})

test('what the editor shows is what the panel allows', () => {
  for (const perms of [['admin.users'], ['admin.servers.power'], ['admin.settings.read']]) for (const id of allAdminPerms) assert.equal(spread(perms).includes(id), holdsAdmin(perms, id as never), `${perms} ${id}`)
})
