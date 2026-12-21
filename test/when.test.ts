import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dayChoices, dayOf, join, timeOf } from '../src/lib/admin/when.ts'

test('a day and a time come back as they went in', () => {
  const d = join('2027-03-09', '07:05')
  assert.equal(dayOf(d), '2027-03-09')
  assert.equal(timeOf(d), '07:05')
})

test('the list starts today and keeps a day that has passed', () => {
  const now = new Date(2026, 11, 30, 12)
  const list = dayChoices(now, null, 3)
  assert.deepEqual(list.map((x) => x.value), ['2026-12-30', '2026-12-31', '2027-01-01'])
  assert.equal(list[0]!.label, 'Today')
  assert.equal(dayChoices(now, '2026-12-01', 3)[0]!.value, '2026-12-01')
})
