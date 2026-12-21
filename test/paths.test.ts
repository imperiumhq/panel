import assert from 'node:assert/strict'
import { test } from 'node:test'
import { batches, bundleName, hasBit, isArchive, isBinary, joined, modeText, moveProblem, nameProblem, parentOf, sorted, topNames, withBit } from '../src/lib/paths.ts'

test('paths are joined and split without empty parts', () => {
  assert.equal(joined('', 'a'), 'a')
  assert.equal(joined('/a/b/', '/c'), 'a/b/c')
  assert.equal(parentOf('a/b/c'), 'a/b')
  assert.equal(parentOf('c'), '')
})

test('archives are the ones the node can open', () => {
  for (const n of ['a.zip', 'a.tar.gz', 'a.TGZ', 'a.7z', 'a.tar.zst', 'latest.log.gz']) assert.ok(isArchive(n), n)
  for (const n of ['a.rar', 'a.jar', 'zip']) assert.ok(!isArchive(n), n)
  assert.ok(isBinary('icon.PNG'))
  assert.ok(!isBinary('server.properties'))
})

test('bad names are caught before the node sees them', () => {
  assert.equal(nameProblem(' '), '')
  assert.ok(nameProblem('..'))
  assert.ok(nameProblem('a/b'))
  assert.ok(nameProblem('a.yml', ['a.yml']))
  assert.equal(nameProblem('b.yml', ['a.yml']), '')
  assert.ok(nameProblem('é'.repeat(200)))
})

test('nothing moves into itself or over something else', () => {
  assert.ok(moveProblem(['a'], ['x'], ['a'], []))
  assert.ok(moveProblem([], ['world'], ['world', 'region'], []))
  assert.equal(moveProblem([], ['world'], ['world2'], []), '')
  assert.match(moveProblem([], ['a', 'b'], ['c'], ['a', 'b']), /^2 of these/)
})

test('folders come first and names sort as people expect', () => {
  const list = [
    { name: 'file10', dir: false, size: 1, at: 1 },
    { name: 'file2', dir: false, size: 5, at: 9 },
    { name: 'zeta', dir: true, size: 0, at: 2 },
    { name: 'alpha', dir: true, size: 0, at: 3 },
  ]
  assert.deepEqual(sorted(list, 'name', false).map((x) => x.name), ['alpha', 'zeta', 'file2', 'file10'])
  assert.deepEqual(sorted(list, 'size', true, { zeta: 10 }).map((x) => x.name), ['zeta', 'alpha', 'file2', 'file10'])
})

test('permission boxes and numbers agree', () => {
  assert.equal(modeText(0o100644), '644')
  assert.equal(withBit('644', 0, 1, true), '744')
  assert.equal(withBit('777', 2, 2, false), '775')
  assert.equal(hasBit('750', 2, 4), false)
  assert.equal(hasBit('75', 0, 4), false)
})

test('a bundle is named after what is in it', () => {
  const now = new Date(2026, 0, 2, 3, 4, 5)
  assert.equal(bundleName(['world'], now), 'world-2026-01-02-030405.zip')
  assert.equal(bundleName(['a', 'b'], now), 'files-2026-01-02-030405.zip')
  assert.equal(bundleName(['...'], now), 'files-2026-01-02-030405.zip')
})

test('uploads are grouped by folder and stay small', () => {
  const f = (name: string, size = 1) => ({ name, size }) as File
  const list = [...Array.from({ length: 30 }, (_, i) => ({ file: f(`${i}`), dir: 'w' })), { file: f('big', 1e9), dir: '' }, { file: f('b'), dir: '' }]
  const b = batches(list)
  assert.deepEqual(b.map((x) => [x.dir, x.files.length]), [['w', 25], ['w', 5], ['', 1], ['', 1]])
  assert.deepEqual(topNames([{ file: f('a'), dir: 'world/region' }, { file: f('b'), dir: '' }]), ['world', 'b'])
})
