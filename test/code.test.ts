import assert from 'node:assert/strict'
import { test } from 'node:test'
import { diff, setProp } from '../src/lib/code.ts'

const rebuilt = (rows: ReturnType<typeof diff>, side: 'a' | 'b') => rows.filter((r) => r[side] !== undefined).map((r) => r.text).join('\n')

test('a diff holds both sides in order', () => {
  const cases = [
    ['a\nb\nc', 'a\nx\nc'],
    ['a\nb', 'a\nb'],
    ['', 'a'],
    ['a\na\na', 'a\na'],
    ['1\n2\n3\n4', '0\n2\n3\n5\n4'],
  ]
  for (const [a, b] of cases as [string, string][]) {
    const rows = diff(a, b)
    assert.equal(rebuilt(rows, 'a'), a)
    assert.equal(rebuilt(rows, 'b'), b)
    rows.forEach((r) => assert.equal(r.kind === 'same', r.a !== undefined && r.b !== undefined))
  }
  assert.deepEqual(diff('a\nb\nc', 'a\nc').map((r) => r.kind), ['same', 'del', 'same'])
})

test('one change in a very long file stays small', () => {
  const long = Array.from({ length: 60_000 }, (_, i) => `line ${i}`)
  const next = [...long]
  next[30_000] = 'changed'
  const rows = diff(long.join('\n'), next.join('\n'))
  assert.equal(rows.filter((r) => r.kind !== 'same').length, 2)
})

test('values with dollar signs are written as typed', () => {
  assert.equal(setProp('motd=old', 'motd', "$& $1 $'"), "motd=$& $1 $'")
})
