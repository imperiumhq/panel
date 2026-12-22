import assert from 'node:assert/strict'
import { test } from 'node:test'
import { steamNow } from '../src/lib/steam-vars.ts'

test('the branch and update switch come from the startup variables, in the order the panel writes them', () => {
  assert.deepEqual(steamNow([{ env: 'BRANCH', value: 'old' }, { env: 'SRCDS_BETAID', value: 'staging' }, { env: 'AUTO_UPDATE', value: '1' }]), { branch: 'staging', autoUpdate: true })
  assert.deepEqual(steamNow([{ env: 'AUTO_UPDATE', value: '0' }]), { autoUpdate: false })
  assert.deepEqual(steamNow([{ env: 'STEAM_BRANCH', value: '' }]), { branch: '' })
  assert.deepEqual(steamNow([]), {})
})
