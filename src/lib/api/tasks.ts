import { computed, onBeforeUnmount, reactive, watch } from 'vue'
import { currentId } from '../app/data'
import { api, ApiError } from './client'
import type { ServerTask, TaskKind } from './contract'
import { loadServer } from './sync'

const at = (server: string) => `/servers/${encodeURIComponent(server)}/tasks`

export const tasksApi = {
  list: (server: string) => api.get<{ items: ServerTask[] }>(at(server)),
  get: (server: string, task: string, wait = 0) => api.get<ServerTask>(`${at(server)}/${task}`, wait ? { wait } : undefined),
}

const SEEN = 'panel-concept:tasks-seen'
const RECENT = 24 * 3_600_000

const readSeen = (): string[] => {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
  } catch {
    return []
  }
}

const state = reactive({ server: '', task: null as ServerTask | null, lost: false })

let turn = 0

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))

type Ended = (t: ServerTask, server: string) => void
const listeners = new Set<Ended>()

async function follow(server: string, id: string, mine: number) {
  const here = () => mine === turn && state.server === server
  while (here()) {
    let t: ServerTask
    try {
      t = await tasksApi.get(server, id, 15)
    } catch (e) {
      if (!here()) return
      if (e instanceof ApiError && [401, 403, 404].includes(e.status)) {
        state.task = null
        return
      }
      state.lost = true
      await pause(4000)
      continue
    }
    if (!here()) return
    const moved = t.step !== state.task?.step
    state.lost = false
    state.task = t
    if (t.state !== 'running') {
      loadServer(server).catch(() => {})
      for (const f of listeners) f(t, server)
      return
    }
    if (moved) loadServer(server).catch(() => {})
    await pause(500)
  }
}

export function startTask(server: string, id: string, first: Pick<ServerTask, 'kind' | 'subject' | 'steps'>) {
  if (currentId.value !== server) return
  state.server = server
  state.lost = false
  state.task = { id, ...first, state: 'running', step: first.steps[0] ?? null, result: null, error: null, startedAt: new Date().toISOString(), finishedAt: null }
  void follow(server, id, ++turn)
}

async function open(server: string) {
  const mine = ++turn
  Object.assign(state, { server, task: null, lost: false })
  if (!server) return
  let items: ServerTask[]
  try {
    items = (await tasksApi.list(server)).items
  } catch {
    return
  }
  if (mine !== turn) return
  const t = items[0]
  if (!t) return
  if (t.state !== 'running') {
    if (Date.now() - Date.parse(t.finishedAt ?? t.startedAt) < RECENT && !readSeen().includes(t.id)) state.task = t
    return
  }
  state.task = t
  void follow(server, t.id, mine)
}

export function closeTask() {
  const t = state.task
  if (!t || t.state === 'running') return
  localStorage.setItem(SEEN, JSON.stringify([t.id, ...readSeen()].slice(0, 40)))
  state.task = null
}

let users = 0

export function useTask(kinds: TaskKind[], ended?: Ended) {
  const stop = watch(currentId, (id) => (users === 0 || state.server !== id || state.task?.state !== 'running') && void open(id), { immediate: true })
  users++
  const heard: Ended = (t, server) => kinds.includes(t.kind) && ended?.(t, server)
  listeners.add(heard)
  onBeforeUnmount(() => {
    stop()
    listeners.delete(heard)
    if (--users === 0) turn++
  })
  const task = computed(() => (state.server === currentId.value && state.task && kinds.includes(state.task.kind) ? state.task : null))
  const busy = computed(() => state.server === currentId.value && state.task?.state === 'running')
  const other = computed(() => (busy.value && !task.value ? state.task : null))
  const lost = computed(() => state.lost)
  return { task, busy, other, lost }
}

const words: Record<string, string> = {
  backup: 'Back up the server',
  files: 'Clear old files',
  stop: 'Stop the server',
  switch: 'Save the new setup',
  install: 'Run the installer',
  pack: 'Download the pack',
  download: 'Download mods',
  configs: 'Copy configs',
  restore: 'Put files back',
  move: 'Move to the other node',
}

export const stepText = (id: string) => words[id] ?? id

const running: Record<TaskKind, (t: ServerTask) => string> = {
  game: (t) => `Switching to ${t.subject}`,
  version: (t) => `Changing to ${t.subject}`,
  modpack: (t) => `Installing ${t.subject}`,
  reinstall: () => 'Reinstalling',
  restore: (t) => `Restoring ${t.subject}`,
  transfer: (t) => `Moving to ${t.subject}`,
}

const done: Record<TaskKind, (t: ServerTask) => string> = {
  game: (t) => `Switched to ${t.subject}`,
  version: (t) => `Changed to ${t.subject}`,
  modpack: (t) => `Installed ${t.subject}`,
  reinstall: () => 'Reinstalled',
  restore: (t) => `Restored ${t.subject}`,
  transfer: (t) => `Moved to ${t.subject}`,
}

const failed: Record<TaskKind, (t: ServerTask) => string> = {
  game: (t) => `The switch to ${t.subject} did not finish`,
  version: (t) => `The change to ${t.subject} did not finish`,
  modpack: (t) => `${t.subject} was not installed`,
  reinstall: () => 'The reinstall did not finish',
  restore: (t) => `${t.subject} was not restored`,
  transfer: (t) => `The move to ${t.subject} did not finish`,
}

export const taskTitle = (t: ServerTask) => (t.state === 'running' ? running : t.state === 'done' ? done : failed)[t.kind](t)
