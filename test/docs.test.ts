import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { isReactive } from 'vue'
import { closeDoc, deskOf, docOf, forgetAll, forgetPath, forNode, isDirty, keepMine, movePath, putDoc, takeTheirs, unsavedOn, wroteDoc } from '../src/lib/docs.ts'

beforeEach(forgetAll)

const file = 'server.properties'

test('the same path on two servers stays two files', () => {
  putDoc('a', file, 'motd=A')
  assert.equal(docOf('b', file), undefined)
  putDoc('b', file, 'motd=B')
  docOf('a', file)!.text = 'motd=A2'
  assert.equal(docOf('b', file)!.text, 'motd=B')
  assert.equal(docOf('b', file)!.server, 'b')
  assert.deepEqual(unsavedOn('b'), [])
  assert.equal(unsavedOn('a').length, 1)
})

test('server and path can not be mixed up in the key', () => {
  putDoc('a', 'b:c', 'one')
  assert.equal(docOf('a:b', 'c'), undefined)
})

test('open tabs belong to one server', () => {
  deskOf('a').tabs.push(file)
  deskOf('a').active = file
  assert.deepEqual(deskOf('b'), { tabs: [], active: '', path: [] })
})

test('reading an untouched file again shows the new text', () => {
  putDoc('a', file, 'old')
  putDoc('a', file, 'new')
  assert.equal(docOf('a', file)!.text, 'new')
  assert.equal(isDirty(docOf('a', file)), false)
})

test('reading again keeps unsaved work and notes the change', () => {
  const d = putDoc('a', file, 'old')
  d.text = 'mine'
  putDoc('a', file, 'old')
  assert.equal(d.theirs, null)
  putDoc('a', file, 'theirs')
  assert.equal(d.text, 'mine')
  assert.equal(d.original, 'old')
  assert.equal(d.theirs, 'theirs')
})

test('a changed file can be loaded or kept', () => {
  const d = putDoc('a', file, 'old')
  d.text = 'mine'
  putDoc('a', file, 'theirs')
  keepMine(d)
  assert.equal(d.text, 'mine')
  assert.equal(d.original, 'theirs')
  assert.equal(isDirty(d), true)
  putDoc('a', file, 'later')
  takeTheirs(d)
  assert.equal(d.text, 'later')
  assert.equal(isDirty(d), false)
})

test('typing while a save runs stays unsaved', () => {
  const d = putDoc('a', file, 'old')
  d.text = 'saved'
  const sent = d.text
  d.text = 'saved and more'
  wroteDoc(d, sent)
  assert.equal(isDirty(d), true)
})

test('files that are not text open read only', () => {
  assert.equal(putDoc('a', 'x', 'ab\0c').readonly, true)
  assert.equal(putDoc('a', 'y', 'caf\uFFFD').readonly, true)
  assert.equal(putDoc('a', 'z', 'café').readonly, false)
})

test('deleting a folder closes the files in it, on that server only', () => {
  for (const s of ['a', 'b']) {
    putDoc(s, 'plugins/x/config.yml', '1')
    putDoc(s, 'plugins2/config.yml', '1')
    deskOf(s).tabs.push('plugins/x/config.yml', 'plugins2/config.yml')
    deskOf(s).active = 'plugins/x/config.yml'
  }
  forgetPath('a', 'plugins')
  assert.equal(docOf('a', 'plugins/x/config.yml'), undefined)
  assert.deepEqual(deskOf('a').tabs, ['plugins2/config.yml'])
  assert.equal(deskOf('a').active, 'plugins2/config.yml')
  assert.ok(docOf('b', 'plugins/x/config.yml'))
  assert.equal(deskOf('b').tabs.length, 2)
})

test('renaming keeps unsaved work under the new name', () => {
  putDoc('a', 'world/a.yml', '1').text = '2'
  deskOf('a').tabs.push('world/a.yml')
  deskOf('a').active = 'world/a.yml'
  movePath('a', 'world', 'old/world')
  const d = docOf('a', 'old/world/a.yml')!
  assert.equal(d.text, '2')
  assert.equal(d.path, 'old/world/a.yml')
  assert.equal(docOf('a', 'world/a.yml'), undefined)
  assert.deepEqual(deskOf('a'), { tabs: ['old/world/a.yml'], active: 'old/world/a.yml', path: [] })
})

test('closing a tab moves to the one before it', () => {
  const desk = deskOf('a')
  desk.tabs.push('1', '2', '3')
  desk.active = '3'
  closeDoc('a', '3')
  assert.equal(desk.active, '2')
})

test('windows line endings survive an edit', () => {
  const d = putDoc('a', file, 'one\r\ntwo\r\n')
  assert.equal(d.text, 'one\ntwo\n')
  assert.equal(forNode(d, 'one\n2\n'), 'one\r\n2\r\n')
  const plain = putDoc('a', 'x', 'one\ntwo\r\n')
  assert.equal(forNode(plain, plain.text), 'one\ntwo\n')
})

test('a desk that was just made is the one the page watches', () => {
  const first = deskOf('fresh')
  assert.equal(isReactive(first), true)
  assert.equal(first, deskOf('fresh'))
})
