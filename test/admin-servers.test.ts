import assert from 'node:assert/strict'
import { test } from 'node:test'
import { draftOf, limitChanges, limitProblems, room, roomText, size, sizeOr } from '../src/lib/admin/server-form.ts'
import { notesOf, signalsFor, type Noted } from '../src/lib/admin/server-notes.ts'
import { awayTimes, fillHistory, lasted, type Sample } from '../src/lib/admin/node-history.ts'

const s = { limits: { memoryMiB: 1000, swapMiB: -1, diskMiB: 0, cpuPct: 150, databases: 1, backups: 2, ports: 3 }, ioWeight: 500, threads: null, oomKiller: true, pids: null }

test('only the limits that changed are sent, in the numbers people typed', () => {
  assert.deepEqual(limitChanges(draftOf(s), s), {})
  assert.deepEqual(limitChanges({ ...draftOf(s), databases: 4 }, s), { limits: { databases: 4 } })
  assert.deepEqual(limitChanges({ ...draftOf(s), threads: ' 0-3 ', pids: 512, oomKiller: false }, s), { threads: '0-3', oomKiller: false, pids: 512 })
  assert.deepEqual(limitChanges({ ...draftOf({ ...s, pids: 512 }), pids: '' }, { ...s, pids: 512 }), { pids: null })
})

test('empty and odd limits are caught before they are sent', () => {
  assert.deepEqual(limitProblems(draftOf(s)), {})
  assert.deepEqual(Object.keys(limitProblems({ ...draftOf(s), memory: '', swap: -2, ioWeight: 5, threads: 'a', pids: 3 })).sort(), ['ioWeight', 'memory', 'pids', 'swap', 'threads'])
})

test('sizes read well and no limit is never shown as 0', () => {
  assert.deepEqual([size(512), size(1536), size(2_097_152), sizeOr(0)], ['512 MB', '1.5 GB', '2 TB', 'No limit'])
  assert.deepEqual([room(1000, -1, 5000), room(1000, 50, 200), roomText(null), roomText(-1024)], [null, 1300, 'No limit', '1 GB over'])
})

const base: Noted = { status: null, installedAt: null, node: { name: 'fra1' }, sync: { waiting: false, error: null }, live: { power: 'running' }, nodeSays: null, tasks: [] }
const says = { status: 'ready', detail: null, startError: null, work: null, disk: null, pendingRestart: [], unmet: [] }
const ids = (n: Noted) => notesOf(n).map((x) => x.id)

test('a healthy server has nothing to say', () => assert.deepEqual(ids({ ...base, nodeSays: says }), []))

test('a node that is away is one note, not two', () => {
  assert.deepEqual(ids({ ...base, live: { power: 'unknown' } }), ['silent'])
  assert.deepEqual(ids({ ...base, live: { power: 'unknown' }, sync: { waiting: true, error: 'away' } }), ['sync'])
})

test('a failed install says why and offers a way out', () => {
  const [n] = notesOf({ ...base, status: 'install_failed', tasks: [{ kind: 'reinstall', state: 'failed', error: 'No space left' }] })
  assert.match(n!.body, /^No space left\. /)
  assert.deepEqual(n!.acts, ['again', 'installed', 'console'])
})

test('what the node could not do is listed', () => {
  assert.deepEqual(ids({ ...base, nodeSays: { ...says, disk: { limitMiB: 1, usedMiB: 2, over: true }, pendingRestart: ['limits'], unmet: [{ what: 'mount /maps', reason: 'not allowed' }] } }), ['disk', 'restart', 'unmet'])
  assert.deepEqual(ids({ ...base, live: { power: 'offline' }, nodeSays: { ...says, startError: 'Port in use', pendingRestart: ['limits'] } }), ['start'])
})

test('power buttons fit the state', () => {
  assert.deepEqual(signalsFor(null, 'offline'), ['start'])
  assert.deepEqual(signalsFor(null, 'crashed'), ['start'])
  assert.deepEqual(signalsFor(null, 'unknown'), [])
  assert.deepEqual(signalsFor('suspended', 'running'), [])
})

const at = (m: number) => Date.parse('2026-12-21T12:00:00Z') + m * 60_000
const sample = (m: number): Sample => ({ t: new Date(at(m)).toISOString(), cpuPct: 1, load: 1, memMiB: 1, memTotalMiB: 2, diskMiB: 1, diskTotalMiB: 2, running: 0 })

test('minutes without a sample are holes, and holes are the times the node was away', () => {
  const list = fillHistory([sample(0), sample(1), sample(4), sample(5)], 60, '1h', at(6))
  assert.deepEqual(list.map((p) => p.running), [0, 0, null, null, 0, 0])
  assert.deepEqual(awayTimes(list, 60, null), [{ from: at(2), to: at(4) }])
  const gone = fillHistory([sample(0)], 60, '1h', at(4))
  assert.deepEqual(awayTimes(gone, 60, new Date(at(1)).toISOString()), [{ from: at(1), to: null }])
  assert.deepEqual(fillHistory([], 60, '1h', at(0)), [])
  assert.deepEqual([lasted(90_000), lasted(5_400_000), lasted(172_800_000)], ['2 min', '1.5 h', '2 days'])
})
