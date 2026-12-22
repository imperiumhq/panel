import assert from 'node:assert/strict'
import { test } from 'node:test'
import { steamNow } from '../src/lib/steam-vars.ts'

test('the branch and the update switch show what Startup has now', () => {
  assert.deepEqual(steamNow({ branch: 'staging', autoUpdate: '1', validate: '0' }), { branch: 'staging', autoUpdate: true })
  assert.deepEqual(steamNow({ autoUpdate: 'false' }), { autoUpdate: false })
  assert.deepEqual(steamNow({ branch: '' }), { branch: 'public' })
  assert.deepEqual(steamNow(undefined), {})
})
