import assert from 'node:assert/strict'
import { test } from 'node:test'
import { amount, changes, fromField, leftOf, toField } from '../src/lib/app/limits.ts'

const limits = { servers: 2, memoryMiB: 8192, diskMiB: -1, cpuPct: 400, databases: 0, backups: 4, ports: 2 }
const used = { servers: 1, memoryMiB: 9000, diskMiB: 10, cpuPct: 100, databases: 0, backups: 0, ports: 0 }

test('amounts read like people say them', () => {
  assert.equal(amount('memoryMiB', 8192), '8 GB')
  assert.equal(amount('cpuPct', 400), '400%')
  assert.equal(amount('servers', 2), '2')
  assert.equal(amount('diskMiB', -1), 'No limit')
})

test('memory is typed in GB and sent in MiB without drifting', () => {
  for (const v of [512, 1024, 1536, 8192]) assert.equal(fromField('memoryMiB', toField('memoryMiB', v)), v)
  assert.equal(fromField('servers', 3), 3)
})

test('what is left never goes below zero', () => {
  assert.equal(leftOf('servers', limits, used), 1)
  assert.equal(leftOf('memoryMiB', limits, used), 0)
  assert.equal(leftOf('diskMiB', limits, used), Infinity)
})

test('only sends what changed', () => {
  const own = { servers: null, memoryMiB: 1024, diskMiB: null, cpuPct: null, databases: null, backups: null, ports: null }
  assert.deepEqual(changes(own, { ...own, servers: 5, memoryMiB: null }), { servers: 5, memoryMiB: null })
  assert.deepEqual(changes(own, { ...own }), {})
})
