import assert from 'node:assert/strict'
import { test } from 'node:test'
import { daysBack } from '../src/lib/data.ts'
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

test('days are counted by the calendar, not by 24 hours', () => {
  const now = new Date(2026, 11, 22, 10)
  assert.equal(daysBack(9 * 60, now), 0)
  assert.equal(daysBack(11 * 60, now), 1)
  assert.equal(daysBack(33 * 60, now), 1)
  assert.equal(daysBack(35 * 60, now), 2)
})
