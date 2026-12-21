import assert from 'node:assert/strict'
import { test } from 'node:test'
import { above, fileOf, goingText, hostOf, inside, keptText, pctOf, startOver, type Run } from '../src/lib/imports.ts'

const run = (r: Partial<Run>): Run => ({ url: null, source: null, status: 'running', bytesDone: 0, bytesTotal: null, filesDone: null, filesSkipped: null, targetDir: '/', ...r })

const bytes = (n: number) => `${n} B`

test('an import is named after its file or its host', () => {
  assert.equal(fileOf(run({ url: 'https://cdn.example.com/a/my%20world.zip?x=1' })), 'my world.zip')
  assert.equal(fileOf(run({ url: 'https://cdn.example.com/' })), 'cdn.example.com')
  assert.equal(fileOf(run({ source: 'sftp://old.example.com/servers/smp/' })), 'smp from old.example.com')
  assert.equal(fileOf(run({ source: 'ftp://old.example.com/' })), 'Everything on old.example.com')
  assert.equal(fileOf(run({ source: 'sftp://old.example.com/50%' })), '50% from old.example.com')
  assert.equal(fileOf(run({})), 'Files')
  assert.equal(hostOf(run({ source: 'sftp://old.example.com/x' })), 'old.example.com')
})

test('progress is only told when it is known', () => {
  assert.match(goingText(run({ source: 'sftp://a/b' }), bytes), /looking/)
  assert.match(goingText(run({ source: 'sftp://a/b', bytesTotal: 5000 }), bytes), /counting/)
  assert.match(goingText(run({ source: 'sftp://a/b', bytesTotal: 5000, bytesDone: 10, filesDone: 1 }), bytes), /1 file copied/)
  assert.match(goingText(run({ url: 'https://a/b.zip' }), bytes), /downloading/)
  assert.match(goingText(run({ url: 'https://a/b.zip', bytesDone: 9, bytesTotal: 9 }), bytes), /Unpacking/)
  assert.equal(pctOf(run({ source: 'sftp://a/b', bytesTotal: 400, bytesDone: 100 })), 25)
  assert.equal(pctOf(run({ source: 'sftp://a/b', bytesTotal: 400 })), null)
  assert.equal(pctOf(run({ url: 'https://a/b', bytesTotal: 400, bytesDone: 100 })), null)
})

test('files that stayed are counted', () => {
  assert.equal(keptText(run({})), '')
  assert.equal(keptText(run({ filesSkipped: 1 })), '1 file was there already and stayed as it was.')
  assert.equal(keptText(run({ filesSkipped: 3 })), '3 files were there already and stayed as they were.')
})

test('a host import can be set up again without its password', () => {
  assert.deepEqual(startOver('sftp://old.example.com/servers/smp'), { protocol: 'sftp', host: 'old.example.com', path: '/servers/smp' })
  assert.equal(startOver('https://old.example.com/x'), null)
  assert.equal(startOver(null), null)
})

test('folders of the other host', () => {
  assert.equal(inside('/', 'world'), '/world')
  assert.equal(inside('/a/', 'b'), '/a/b')
  assert.equal(above('/a/b'), '/a')
  assert.equal(above('/a'), '/')
  assert.equal(above('/'), '/')
})
