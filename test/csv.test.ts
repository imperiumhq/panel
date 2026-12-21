import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toCsv } from '../src/lib/csv.ts'

test('commas, quotes and new lines stay in one cell', () => {
  assert.equal(toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['two\nlines', null]]), 'a,b\r\n"x,y","say ""hi"""\r\n"two\nlines",\r\n')
})

test('a command that looks like a formula stays text', () => {
  assert.equal(toCsv(['a'], [['=1+1'], ['@sum'], ['ok']]), "a\r\n'=1+1\r\n'@sum\r\nok\r\n")
})
