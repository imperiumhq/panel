import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plainPath, routeAddress, webLink } from '../src/lib/api/address.ts'

const here = 'https://panel.example.com/#/console'
const at = (path: string, query?: Record<string, string>, base = '') => routeAddress(base, here, 'acme.notes', path, query)
const folder = 'https://panel.example.com/api/plugins/acme.notes/'

test('the routes of a plugin keep working', () => {
  const same: Record<string, string> = {
    notes: 'notes',
    '/notes': 'notes',
    '/': '',
    'notes/12/tags': 'notes/12/tags',
    'notes/': 'notes/',
    'notes?sort=new&to=../x': 'notes?sort=new&to=../x',
    'files/a%20b.txt': 'files/a%20b.txt',
    'files/a b.txt': 'files/a%20b.txt',
    'files/50%25': 'files/50%25',
    'sale/100%': 'sale/100%',
    'files/na%C3%AFve': 'files/na%C3%AFve',
    'files/a%2Fb': 'files/a%2Fb',
    'v1..2/x...y/.hidden': 'v1..2/x...y/.hidden',
    'notes/at:12': 'notes/at:12',
    'rpcs': 'rpcs',
    'images/img': 'images/img',
    'img/12': 'img/12',
    'assets/list': 'assets/list',
  }
  for (const [path, want] of Object.entries(same)) assert.equal(at(path)?.href, folder + want, path)
})

test('query and hash stay out of the path', () => {
  assert.equal(at('notes', { q: 'a&b=../c' })?.href, `${folder}notes?q=a%26b%3D..%2Fc`)
  assert.equal(at('notes?a=1', { b: '2' })?.href, `${folder}notes?a=1&b=2`)
  assert.equal(at('notes#x/../../../me')?.href, `${folder}notes`)
  assert.equal(at('notes#x', { b: '2' })?.href, `${folder}notes?b=2`)
  assert.equal(at('..?a=1'), null)
  assert.equal(at('..#a'), null)
})

test('a plugin can not ask for an address outside its folder', () => {
  const bad = [
    '../../me', '/../../me', 'a/../../../me', './x', '..', 'a/..', 'a/.',
    '%2e%2e/%2e%2e/me', '%2E%2E/%2E%2E/me', '.%2e/%2E./me', 'a/%2e%2e/%2e%2e/%2e%2e/me', '%2e/x',
    '%252e%252e/%252e%252e/me', '%252E%252E/me', '%25252e%25252e/me', '..%2f..%2fme', '%2e%2e%2f%2e%2e%2fme', '%2e%2e%252fme',
    '.\t./.\t./me', '.\n./.\n./me', '.\r./me', '\t../me', 'a\tb', '%09../me', '.%0a./me',
    '..\\..\\me', '\\..\\me', 'a\\b', '..%5c..%5cme', '..%5C..%5Cme', '\\\\other.example/x',
    '//other.example/x', '///other.example/x', '/\t/other.example/x',
    'https://other.example/x', 'HTTPS://other.example/x', 'http:/other.example', 'https:other.example', 'javascript:alert(1)', 'data:text/html,x', 'web+x://other.example',
  ]
  for (const path of bad) assert.equal(at(path), null, JSON.stringify(path))
})

test('the reserved names stay closed however they are written', () => {
  for (const path of ['rpc', '/rpc', 'rpc/', 'rpc/x', 'rpc?x=1', 'rpc#x', '%72pc', 'rp%63?x=1', 'asset', 'asset/client.js', '%61sset/client.js', 'asset%2Fclient.js', 'img', 'img/', 'img?url=x', 'img#x', '%69mg?url=x']) assert.equal(at(path), null, path)
})

test('the folder is the one of this plugin, on the address of the API', () => {
  assert.equal(at('notes', undefined, 'https://api.example.com')?.href, 'https://api.example.com/api/plugins/acme.notes/notes')
  assert.equal(at('notes', undefined, 'https://example.com/panel')?.href, 'https://example.com/panel/api/plugins/acme.notes/notes')
  assert.equal(at('../../../me', undefined, 'https://example.com/panel'), null)
  for (const id of ['..', '.', '%2e%2e', '../x']) assert.equal(routeAddress('', here, id, 'notes'), null, id)
})

test('ids never change which address the panel asks for', () => {
  for (const path of ['/servers/a1b2c3', '/servers/a%2Fb/files', '/me/passkeys/12', '/admin/store/a%20b', '/servers/x...y']) assert.equal(plainPath(path), true, path)
  for (const path of ['/servers/..', '/servers/../me', '/servers/%2e%2e/me', '/servers/%252E%252e/me', '/servers/a%5cb', '/servers/a%0ab']) assert.equal(plainPath(path), false, path)
})

test('only web links from outside become links', () => {
  assert.equal(webLink('https://example.com/a?b=1'), 'https://example.com/a?b=1')
  assert.equal(webLink('http://example.com/'), 'http://example.com/')
  for (const raw of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', '/me', '', null, undefined, 4]) assert.equal(webLink(raw), undefined, String(raw))
})
