import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lostVariables } from '../src/lib/admin/lost-variables.ts'

const v = (env: string, name: string) => `${env}\n  Name: ${name}\n  Default: x\n  Rules: string\n  People can: see it`

test('variables that disappear are named', () => {
  const change = { part: 'variables', before: [v('MAP', 'Map'), v('SEED', 'World seed'), v('KEY', '')].join('\n\n'), after: [v('MAP', 'The map')].join('\n\n') }
  assert.deepEqual(lostVariables([{ part: 'startup', before: 'a', after: 'b' }, change]), ['World seed', 'KEY'])
})

test('a template without variables afterwards loses them all, and other parts lose none', () => {
  assert.deepEqual(lostVariables([{ part: 'variables', before: v('MAP', 'Map'), after: '' }]), ['Map'])
  assert.deepEqual(lostVariables([{ part: 'images', before: v('MAP', 'Map'), after: '' }]), [])
  assert.deepEqual(lostVariables([{ part: 'variables', before: '', after: v('MAP', 'Map') }]), [])
})
