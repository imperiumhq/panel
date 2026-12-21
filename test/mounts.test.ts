import assert from 'node:assert/strict'
import { test } from 'node:test'
import { allows } from '../src/lib/admin/mounts.ts'

test('a node allows a folder and everything in it', () => {
  assert.ok(allows(['/srv/maps'], '/srv/maps'))
  assert.ok(allows(['/srv/maps/'], '/srv/maps/rust'))
  assert.ok(allows(['/a', '/srv'], '/srv/maps/'))
  assert.ok(!allows(['/srv/maps'], '/srv/maps2'))
  assert.ok(!allows(['/srv/maps'], '/srv'))
  assert.ok(!allows([], '/srv'))
})
