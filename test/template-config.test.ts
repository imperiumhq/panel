import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brokenJson, doneIn, doneOut, parsersIn, parsersOut } from '../src/lib/admin/template-config.ts'

const roundTrip = (files: unknown) => parsersOut(JSON.parse(JSON.stringify(parsersIn(files))))

test('the text that says a server is ready survives with commas and spaces', () => {
  const paper = { done: ')! For help, type ' }
  assert.equal(doneIn(paper), ')! For help, type ')
  assert.deepEqual(doneOut(doneIn(paper), paper), paper)
})

test('several texts stay several, one per line', () => {
  const many = { done: ['Done (', 'Ready, set, go '], strip_ansi: true }
  assert.equal(doneIn(many), 'Done (\nReady, set, go ')
  assert.deepEqual(doneOut(doneIn(many), many), many)
  assert.deepEqual(doneOut('One, two\n\n three ', many), { done: ['One, two', ' three '], strip_ansi: true })
})

test('no text at all stays no text', () => {
  assert.deepEqual(doneOut('', {}), {})
  assert.deepEqual(doneOut('', null), {})
  assert.deepEqual(doneOut('', { done: 'x' }), { done: [] })
})

test('every parser keeps its name, also ones the panel does not know', () => {
  const files = Object.fromEntries(['properties', 'yaml', 'json', 'ini', 'file', 'xml', 'toml', 'hocon'].map((p) => [`a.${p}`, { parser: p, find: { port: '{{server.build.default.port}}' } }]))
  assert.deepEqual(roundTrip(files), files)
})

test('nested rules, numbers and switches keep their shape', () => {
  const bungee = {
    'config.yml': {
      parser: 'yaml',
      find: {
        'listeners[0].query_enabled': true,
        'listeners[0].query_port': 25577,
        'listeners[0].host': '0.0.0.0:{{server.build.default.port}}',
        'servers.*.address': { 'regex:^(127\\.0\\.0\\.1|localhost)(:\\d{1,5})?$': '{{config.docker.interface}}$2' },
        forced_hosts: null,
        list: ['a', 1, { b: false }],
      },
    },
  }
  assert.deepEqual(roundTrip(bungee), bungee)
})

test('text that looks like JSON stays text', () => {
  const files = { 'a.json': { parser: 'json', find: { a: 'true', b: '25565', c: '{"x":1}', d: '' } } }
  assert.deepEqual(roundTrip(files), files)
})

test('fields next to the rules are kept', () => {
  const files = { 'a.xml': { parser: 'xml', find: { '/a/b': '1' }, encoding: 'utf-16' }, 'b.cfg': { parser: 'file', find: ['odd'] } }
  assert.deepEqual(roundTrip(files), files)
})

test('renaming a nested rule or editing it keeps it nested', () => {
  const [p] = parsersIn({ 'c.yml': { parser: 'yaml', find: { a: { b: 'c' } } } })
  p!.find[0]![0] = 'renamed'
  p!.find[0]![1] = '{"b":"d"}'
  assert.deepEqual(parsersOut([p!]), { 'c.yml': { parser: 'yaml', find: { renamed: { b: 'd' } } } })
  p!.find[0]![1] = '{"b":'
  assert.equal(brokenJson(p!.find[0]!), true)
})

test('empty rows are left out', () => {
  assert.deepEqual(parsersOut([{ file: ' ', parser: 'yaml', find: [['a', 'b']] }, { file: 'a.yml', parser: 'yaml', find: [['', 'x'], ['k', '']] }]), { 'a.yml': { parser: 'yaml', find: { k: '' } } })
})
