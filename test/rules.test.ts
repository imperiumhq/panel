import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ruleOf, ruleProblem } from '../src/lib/rules.ts'

test('switches keep the way the template writes them', () => {
  assert.deepEqual(ruleOf('required|boolean', '1'), { kind: 'bool', on: '1', off: '0' })
  assert.deepEqual(ruleOf('required|boolean', 'true'), { kind: 'bool', on: 'true', off: 'false' })
  assert.deepEqual(ruleOf('required|string|in:true,false', ''), { kind: 'bool', on: 'true', off: 'false' })
  assert.deepEqual(ruleOf('required|in:0,1', '0'), { kind: 'bool', on: '1', off: '0' })
})

test('lists become a choice', () => {
  const r = ruleOf('required|string|in:survival,creative', 'survival')
  assert.deepEqual(r, { kind: 'pick', options: ['survival', 'creative'] })
  assert.ok(ruleProblem(r, 'other', true))
  assert.equal(ruleProblem(r, 'creative', true), '')
})

test('numbers follow their limits, below zero too', () => {
  const r = ruleOf('required|integer|between:-1,20', '5')
  assert.equal(ruleProblem(r, '-1', true), '')
  assert.ok(ruleProblem(r, '-2', true))
  assert.ok(ruleProblem(r, '21', true))
  assert.ok(ruleProblem(r, '1.5', true))
  assert.equal(ruleProblem(ruleOf('numeric'), '1.5', false), '')
})

test('text is measured in characters', () => {
  const r = ruleOf('nullable|string|max:5')
  assert.equal(ruleProblem(r, '', false), '')
  assert.ok(ruleProblem(r, 'longer', false))
  assert.ok(ruleProblem(r, ' ', true))
})
