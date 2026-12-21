import assert from 'node:assert/strict'
import { test } from 'node:test'
import { managePages, pageAllowed, pagesFor, runsMods, runsPlugins, sectionAllowed, sectionsFor } from '../src/lib/features.ts'

test('only games the panel knows get content and player pages', () => {
  for (const g of ['valheim', 'palworld', 'terraria', 'bedrock', 'discord', 'something-new']) {
    assert.ok(!pagesFor(g).includes('Content'), g)
    assert.ok(!pagesFor(g).includes('Players'), g)
    assert.ok(pagesFor(g).includes('Files'), g)
  }
  for (const g of ['minecraft', 'rust', 'fivem', 'gmod']) assert.ok(pagesFor(g).includes('Content') && pagesFor(g).includes('Players'), g)
})

test('a viewer without a permission does not get the page', () => {
  const can = (p: string) => p === 'files.read'
  assert.ok(pageAllowed('Files', can))
  assert.ok(pageAllowed('Overview', can))
  assert.ok(pageAllowed('Settings', can))
  for (const p of managePages.filter((x) => x !== 'Settings')) assert.ok(!pageAllowed(p, can), p)
  assert.ok(sectionAllowed('General', can))
  assert.ok(!sectionAllowed('Databases', can))
})

test('sections follow the game', () => {
  const all = ['General', 'Minecraft', 'FiveM', 'Steam'] as const
  assert.deepEqual(sectionsFor('minecraft', all), ['General', 'Minecraft'])
  assert.deepEqual(sectionsFor('rust', all), ['General', 'Steam'])
})

test('software decides between plugins and mods', () => {
  assert.ok(runsPlugins('Paper') && !runsMods('paper'))
  assert.ok(runsMods('fabric') && !runsPlugins('fabric'))
  assert.ok(!runsMods('vanilla') && !runsPlugins('vanilla'))
})
