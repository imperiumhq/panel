import { computed, reactive } from 'vue'
import { ApiError, message } from './client'
import { poke } from './admin'
import { serversApi, type ServerDetail } from './admin-servers'

export type Queued = { id: string; name: string; to: { id: string; name: string }; state: 'waiting' | 'moving' | 'done' | 'failed'; error: string }

export const moves = reactive<Queued[]>([])
export const moveCounts = computed(() => {
  const n = { waiting: 0, moving: 0, done: 0, failed: 0 }
  for (const m of moves) n[m.state]++
  return n
})
export const movesBusy = computed(() => moveCounts.value.waiting + moveCounts.value.moving > 0)

const AT_ONCE = 2
let going = 0
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

async function follow(m: Queued) {
  for (;;) {
    await pause(5000)
    let s: ServerDetail
    try {
      s = await serversApi.one(m.id)
    } catch (e) {
      if (e instanceof ApiError && [401, 403, 404].includes(e.status)) throw e
      continue
    }
    if (s.status === 'transferring') continue
    if (s.node.id === m.to.id) return
    throw new Error(s.transfers[0]?.error || 'The move stopped before it was done.')
  }
}

async function one(m: Queued) {
  try {
    await serversApi.move(m.id, m.to.id)
    poke.value++
    await follow(m)
    m.state = 'done'
  } catch (e) {
    m.state = 'failed'
    m.error = e instanceof ApiError ? message(e) : e instanceof Error ? e.message : message(e)
  }
  poke.value++
}

function hold(e: BeforeUnloadEvent) {
  if (moveCounts.value.waiting) e.preventDefault()
}

function pump() {
  while (going < AT_ONCE) {
    const next = moves.find((m) => m.state === 'waiting')
    if (!next) break
    next.state = 'moving'
    going++
    void one(next).finally(() => {
      going--
      pump()
    })
  }
  if (movesBusy.value) window.addEventListener('beforeunload', hold)
  else window.removeEventListener('beforeunload', hold)
}

export function queueMoves(list: readonly { id: string; name: string }[], to: { id: string; name: string }) {
  const busy = new Set(moves.filter((m) => m.state === 'waiting' || m.state === 'moving').map((m) => m.id))
  const fresh = list.filter((s) => !busy.has(s.id))
  const ids = new Set(fresh.map((s) => s.id))
  for (let i = moves.length - 1; i >= 0; i--) if (ids.has(moves[i]!.id)) moves.splice(i, 1)
  moves.push(...fresh.map((s) => ({ id: s.id, name: s.name, to: { ...to }, state: 'waiting' as const, error: '' })))
  pump()
}

export function dropMoves(which: 'waiting' | 'ended') {
  for (let i = moves.length - 1; i >= 0; i--) if (which === 'waiting' ? moves[i]!.state === 'waiting' : ['done', 'failed'].includes(moves[i]!.state)) moves.splice(i, 1)
  pump()
}
