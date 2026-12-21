import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adminPermissions, allPermissions, permissions } from '../src/lib/api/contract.ts'
import { addressLines, scopeWords } from '../src/lib/app/scope-words.ts'

const { permsOf, scopeText, serverScopes } = scopeWords(permissions, adminPermissions)

test('the server choices cover every permission exactly once', () => {
  const list = serverScopes.flatMap((s) => s.perms)
  assert.deepEqual([...list].sort(), [...allPermissions].sort())
})

test('picks become scopes, and everything is one star', () => {
  assert.deepEqual(permsOf({ backups: true, 'admin.users': true }, false).at(-1), 'admin.users')
  assert.deepEqual(permsOf({ backups: true }, true), ['*'])
  assert.deepEqual(permsOf({}, false), [])
})

test('scopes read as words', () => {
  assert.equal(scopeText(['*']), 'Everything')
  assert.equal(scopeText(permsOf({ files: true, 'admin.servers': true }, false)), 'Files, Admin servers')
  assert.equal(scopeText(['admin', 'files.read']), 'The whole admin area, 1 more permission')
  assert.equal(scopeText([]), 'Nothing')
})

test('addresses split on lines, spaces and commas', () => {
  assert.deepEqual(addressLines(' 203.0.113.4,\n2001:db8::/32  203.0.113.4 '), ['203.0.113.4', '2001:db8::/32'])
})
