import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pageFor, renamedPage } from '../src/lib/app/links.ts'

test('links from older emails open the pages of today', () => {
  assert.equal(renamedPage('#/register?invite=abc_-1&email=me%2Bx%40example.com'), 'signup?invite=abc_-1&email=me%2Bx%40example.com')
  assert.equal(renamedPage('#/verify-email?token=abc'), 'verify?token=abc')
  assert.equal(renamedPage('#/login?twoFactor=1'), '2fa')
  assert.equal(renamedPage('#/login?error=x&twoFactor=1'), '2fa')
})

test('pages that kept their name are left alone', () => {
  for (const h of ['', '#/', '#/login', '#/login?error=oauth_state', '#/signup?invite=a', '#/reset?token=a', '#/home', '#/servers/abc']) assert.equal(renamedPage(h), null)
})

test('plain paths open the right page with their code', () => {
  assert.equal(pageFor('/reset?token=t'), 'reset?token=t')
  assert.equal(pageFor('/verify-email/?token=t'), 'verify?token=t')
  assert.equal(pageFor('/invite?account=t'), 'invite?account=t')
  assert.equal(pageFor('/login?error=oauth_state'), 'login?error=oauth_state')
  assert.equal(pageFor('/servers/abc'), 'servers/abc')
  assert.equal(pageFor('/account/connections?linked=github'), 'account/connections?linked=github')
  assert.equal(pageFor('/something'), null)
})
