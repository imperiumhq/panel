import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'

registerHooks({
  resolve: (specifier, context, next) => next(/^\.{1,2}\/.*[a-z]$/.test(specifier) && !/\.\w+$/.test(specifier) ? `${specifier}.ts` : specifier, context),
})
const { blankTemplate, blocks, newKey, problemsIn, reach, sameForm, toBody, toForm, usedIn } = await import('../src/lib/admin/template-form.ts')
const { checkValue, describeRules, isVersion, parseRules } = await import('../src/lib/admin/template-rules.ts')

const variable = (env: string, over = {}) => ({ env, name: env, description: '', defaultValue: '1', rules: 'required', userViewable: true, userEditable: true, ...over })
const stored = () => ({
  ...blankTemplate(),
  id: '7',
  game: 'minecraft',
  software: 'paper',
  name: 'Paper',
  images: [{ label: 'Java 21', image: 'j:21' }, { label: 'j:17', image: 'j:17' }],
  startup: 'java -jar {{SERVER_JARFILE}} -p {{SERVER_PORT}}',
  stop: 'stop',
  configFiles: { 'c.yml': { parser: 'yaml', find: { a: { 'regex:^x$': 'y' }, b: 1, c: 'text' }, odd: true } },
  configStartup: { done: ['a, b', ' c '], strip_ansi: false, userInteraction: ['x'] },
  configLogs: { custom: true, location: 'logs/x.log' },
  installImage: 'debian:12',
  installEntrypoint: '/bin/bash',
  installScript: '#!/bin/bash\r\necho hi  \n',
  features: ['eula', 'made_up'],
  fileDenylist: ['*.sh', ' spaced '],
  runAs: '1000:1000',
  defaults: { memoryMiB: 2048 },
  variables: [variable('SERVER_JARFILE', { defaultValue: ' x.jar ', rules: 'required|regex:/^([\\w\\d._-]+|a)(\\.jar)$/' }), variable('srv_name')],
  servers: 3,
  use: { servers: 3, startup: 2, images: { 'j:21': 3 } },
})

test('opening and saving without a change sends back exactly what was stored', () => {
  const t = stored()
  const b = toBody(toForm(t), t)
  for (const k of Object.keys(b)) assert.deepEqual(b[k as keyof typeof b], t[k as keyof typeof t], k)
})

test('an empty template stays empty too', () => {
  const t = { ...blankTemplate(), name: 'x', game: 'x', software: 'x', startup: 'x', images: [{ label: 'a', image: 'a' }] }
  const b = toBody(toForm(t), t)
  for (const k of Object.keys(b)) assert.deepEqual(b[k as keyof typeof b], t[k as keyof typeof t], k)
})

test('one change leaves everything else alone', () => {
  const t = stored()
  const f = toForm(t)
  f.stop = 'end'
  f.done = 'Ready'
  const b = toBody(f, t)
  assert.equal(b.stop, 'end')
  assert.deepEqual(b.configStartup, { done: 'Ready', strip_ansi: false, userInteraction: ['x'] })
  assert.equal(b.installScript, t.installScript)
  assert.deepEqual(b.configFiles, t.configFiles)
})

test('a renamed variable says what it was called', () => {
  const t = stored()
  const f = toForm(t)
  f.variables[1]!.env = 'SRV_NAME'
  f.variables.push({ ...variable('NEW'), key: newKey(), was: '' })
  const b = toBody(f, t)
  assert.deepEqual(b.variables.map((v) => (v as { was?: string }).was), [undefined, 'srv_name', undefined])
  assert.ok(b.variables.every((v) => !('key' in v)))
})

test('two forms of the same template are the same', () => {
  const t = stored()
  assert.ok(sameForm(toForm(t), toForm(t)))
  const f = toForm(t)
  f.images.reverse()
  assert.ok(!sameForm(f, toForm(t)))
})

test('problems are found where they are', () => {
  const t = stored()
  const f = toForm(t)
  assert.equal(blocks(problemsIn(f)), false)
  assert.deepEqual(problemsIn(f).unknown, [])
  assert.equal(problemsIn(f).defaults[f.variables[0]!.key], 'Doesn’t match the pattern.')
  f.variables[1]!.env = 'SERVER_JARFILE'
  f.startup += ' {{NOPE}} {{env.srv_gone}}'
  f.runAs = 'root'
  const p = problemsIn(f)
  assert.equal(Object.keys(p.variables).length, 2)
  assert.deepEqual(p.unknown, ['NOPE', 'srv_gone'])
  assert.ok(p.general.runAs)
  assert.ok(blocks(p))
})

test('names the panel fills in are refused for new variables only', () => {
  const t = { ...stored(), variables: [variable('SERVER_PORT')] }
  const f = toForm(t)
  assert.deepEqual(problemsIn(f).variables, {})
  f.variables.push({ ...variable('SERVER_IP'), key: newKey(), was: '' })
  assert.equal(Object.keys(problemsIn(f).variables).length, 1)
})

test('it knows how many servers a change reaches', () => {
  const t = stored()
  const f = toForm(t)
  assert.deepEqual(reach(f, t), { all: 0, start: 0, lost: [] })
  f.description = 'New'
  assert.equal(reach(f, t).all, 0)
  f.startup = 'java'
  assert.deepEqual(reach(f, t), { all: 0, start: 2, lost: [] })
  f.images[0]!.image = 'j:25'
  assert.equal(reach(f, t).start, 3)
  f.variables.pop()
  assert.deepEqual(reach(f, t), { all: 3, start: 3, lost: ['srv_name'] })
})

test('rules with a pattern that holds a pipe are read whole', () => {
  assert.deepEqual(parseRules('required|regex:/^(a|b)$/i|max:3'), [{ name: 'required', args: [] }, { name: 'regex', args: ['/^(a|b)$/i'] }, { name: 'max', args: ['3'] }])
  assert.equal(checkValue('required|regex:/^(a|b)$/i|max:3', 'B'), '')
  assert.equal(checkValue('required|regex:/^(a|b)$/', 'c'), 'Doesn’t match the pattern.')
  assert.equal(checkValue('nullable|integer|between:1,5', ''), '')
  assert.equal(checkValue('integer|between:1,5', '6'), 'Between 1 and 5.')
  assert.equal(checkValue('in:a,b', 'c'), 'Must be one of a, b.')
})

test('rules read as words, and unknown ones are not hidden', () => {
  assert.deepEqual(describeRules('required|string|max:20|exists:x'), ['Can’t be empty', 'Text', 'At most 20 characters', 'exists:x is kept but not checked here'])
})

test('variables in a command are found', () => {
  assert.deepEqual(usedIn('a {{X}} {{ env.Y }} {{server.build.env.z}}'), ['X', 'Y', 'z'])
  assert.deepEqual([isVersion('MINECRAFT_VERSION'), isVersion('BUILD_VERSION'), isVersion('VERSION')], [true, false, true])
})
