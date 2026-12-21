import assert from 'node:assert/strict'
import { test } from 'node:test'
import { resourcesFrom, setStart, startsWith, worldsFrom } from '../src/lib/worlds.ts'

test('the nether and the end belong to their world', () => {
  const w = worldsFrom(['/world/level.dat', '/world_nether/level.dat', '/world_the_end/level.dat', '/lobby/level.dat', '/world/level.dat_old', '/plugins/x/y/z/level.dat'], 'world')
  assert.deepEqual(w.map((x) => x.name), ['world', 'lobby'])
  assert.deepEqual(w[0]!.folders, ['world', 'world_nether', 'world_the_end'])
  assert.equal(w[0]!.active, true)
})

test('a nether on its own is a world', () => {
  assert.deepEqual(worldsFrom(['/old_nether/level.dat'], '').map((x) => x.name), ['old_nether'])
})

test('the next world shows before it is made', () => {
  assert.deepEqual(worldsFrom([], 'fresh'), [{ name: 'fresh', folders: [], active: true, made: false }])
})

test('resources are found inside category folders only', () => {
  const r = resourcesFrom(['/resources/[core]/es_extended/fxmanifest.lua', '/resources/map/fxmanifest.lua', '/resources/map/sub/fxmanifest.lua', '/cache/x/fxmanifest.lua'])
  assert.deepEqual(r, [
    { name: 'es_extended', path: 'resources/[core]/es_extended', group: '[core]' },
    { name: 'map', path: 'resources/map', group: '' },
  ])
})

test('server.cfg says what starts with the server', () => {
  const cfg = 'ensure chat\n# ensure map\nensure [core]\nstart "spawn" # main\nensure map2'
  assert.equal(startsWith(cfg, 'chat'), true)
  assert.equal(startsWith(cfg, 'map'), false)
  assert.equal(startsWith(cfg, 'spawn'), true)
  assert.equal(startsWith(cfg, 'es_extended', '[core]'), true)
  assert.equal(startsWith(cfg, 'cha'), false)
})

test('turning a resource on and off touches only its line', () => {
  const cfg = 'sv_hostname "x"\r\nensure chat\r\n# ensure map\r\nset a b\r\n'
  const on = setStart(cfg, 'map', true)
  assert.equal(on, 'sv_hostname "x"\r\nensure chat\r\nensure map\r\nset a b\r\n')
  assert.equal(setStart(on, 'map', false), cfg)
  assert.equal(setStart(cfg, 'new', true), 'sv_hostname "x"\r\nensure chat\r\nensure new\r\n# ensure map\r\nset a b\r\n')
  assert.equal(setStart('', 'new', true), 'ensure new\n')
})
