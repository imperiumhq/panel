import { onScopeDispose, ref, shallowRef } from 'vue'
import { api, ApiError, message } from './client'
import type { Activity, Losses, Page, ServerTask } from './contract'
import { poke, putServer, run, type ApiServer, type ApiTemplateVar, type ServerChange } from './admin'
import type { Port } from '../admin/ports'
import type { Signal } from '../admin/server-notes'
import { toast } from '../toast'

export type NodeSays = {
  status: 'ready' | 'node_starting' | 'docker_down' | 'installing' | 'install_failed' | 'install_interrupted' | 'suspended' | 'moving' | 'restoring' | null
  detail: string | null
  startError: string | null
  work: { action: string; step: string; percent: number | null; text: string | null } | null
  disk: { limitMiB: number | null; usedMiB: number; trashMiB: number; over: boolean } | null
  pendingRestart: string[]
  unmet: { what: string; reason: string }[]
}
export type Move = { id: string; from: string; to: string; startedAt: string; finishedAt: string | null; ok: boolean | null; error: string | null }
export type ServerDetail = ApiServer & {
  nodeSays: NodeSays | null
  task: ServerTask | null
  tasks: ServerTask[]
  move: { stage: 'stopping' | 'packing' | 'sending' | 'done' | 'failed'; bytes: number; pct?: number } | null
  splits: { id: string; name: string }[]
  transfers: Move[]
}
export type MovePort = { port: number; variable: string | null }
export type NodeOption = { id: string; name: string; location: string | null; maintenance: boolean; linked: boolean; online: boolean; memoryMiB: number; memoryOver: number; diskMiB: number; diskOver: number; used: { memoryMiB: number; diskMiB: number }; freePorts: number }
export type TemplateOption = { id: string; name: string; game: string; software: string }
export type TemplateDetail = TemplateOption & { description: string; startup: string; images: { label: string; image: string }[]; defaults: { memoryMiB?: number; cpuPct?: number; diskMiB?: number }; variables: ApiTemplateVar[] }
export type Person = { id: string; username: string; name: string }
export type FreePort = Pick<Port, 'id' | 'ip' | 'alias' | 'port'> & { note: string; dedicated: boolean }
export type ServerPort = { id: string; ip: string; alias: string | null; port: number; note: string; variable: string | null; primary: boolean }
export type ServerMount = { id: string; name: string; description: string; target: string; readOnly: boolean; userMountable: boolean; picked: boolean; always: boolean }
export type ServerDatabase = { id: string; name: string; username: string; host: string; port: number; hostName: string; hostId: string; remote: string; state: 'unknown' | 'creating' | 'ready' | 'missing' | 'conflict'; ready: boolean; message: string | null; sizeBytes: number | null; maxConnections: number; createdAt: string }
export type ServerVariable = { env: string; name: string; description: string; value: string; default: string; rules: string; required: boolean; editable: boolean; viewable: boolean; hidden?: boolean }
type Sent = { synced: boolean; error?: string | null }

const at = (id: string, rest = '') => `/admin/servers/${encodeURIComponent(id)}${rest}`
const enc = encodeURIComponent

export const serversApi = {
  one: (id: string) => api.get<ServerDetail>(at(id)),
  update: (id: string, b: ServerChange) => api.patch<ApiServer>(at(id), b),
  options: () => api.get<{ nodes: NodeOption[]; templates: TemplateOption[] }>('/admin/servers/options'),
  template: (id: string) => api.get<{ template: TemplateDetail }>('/admin/servers/options', { template: id }).then((r) => r.template),
  freePorts: (node: string) => api.get<{ ports: FreePort[] }>('/admin/servers/options', { node }).then((r) => r.ports),
  people: (q: string) => api.get<{ people: Person[] }>('/admin/servers/options', { people: q }).then((r) => r.people),
  power: (id: string, signal: Signal) => api.post<{ state: string | null }>(at(id, '/power'), { signal }),
  suspend: (id: string, suspended: boolean, reason?: string) => api.post<ApiServer>(at(id, '/suspend'), { suspended, reason }),
  reinstall: (id: string) => api.post<{ task: string }>(at(id, '/reinstall'), { stop: true }),
  installed: (id: string) => api.post<{ status: null }>(at(id, '/installed')),
  send: (id: string) => api.post<Sent>(at(id, '/sync')),
  losses: async (ids: string[]) => {
    const out: Losses[] = []
    for (let i = 0; i < ids.length; i += 50) out.push(...(await api.get<{ items: Losses[] }>('/admin/servers/losses', { ids: ids.slice(i, i + 50).join(',') })).items)
    return out
  },
  remove: (id: string, opts: { force?: boolean; locked?: boolean } = {}) => api.del<{ deleted: number; waiting: number }>(`${at(id)}?${new URLSearchParams({ ...(opts.force ? { force: '1' } : {}), ...(opts.locked ? { locked: '1' } : {}) })}`),
  movePorts: (id: string, node: string) => api.get<{ kept: MovePort[]; lost: MovePort[] }>(at(id, '/move-ports'), { node }),
  move: (id: string, node: string, allocation?: string) => api.post<{ to: { id: string; name: string }; allocation: { ip: string; port: number } }>(at(id, '/transfer'), { node, allocation }),
  variables: (id: string) => api.get<{ variables: ServerVariable[] }>(at(id, '/variables')),
  saveVariables: (id: string, variables: Record<string, string>) => api.put<{ variables: ServerVariable[]; synced: boolean }>(at(id, '/variables'), { variables }),
  ports: (id: string) => api.get<{ items: ServerPort[]; free: FreePort[] }>(at(id, '/ports')),
  addPort: (id: string, b: { allocation?: string; variable?: string; note?: string }) => api.post<{ items: ServerPort[] } & Sent>(at(id, '/ports'), b),
  changePort: (id: string, port: string, b: { primary?: true; variable?: string | null; note?: string }) => api.patch<{ items: ServerPort[] } & Sent>(at(id, `/ports/${enc(port)}`), b),
  removePort: (id: string, port: string) => api.del<{ items: ServerPort[] } & Sent>(at(id, `/ports/${enc(port)}`)),
  mounts: (id: string) => api.get<{ items: ServerMount[] }>(at(id, '/mounts')),
  saveMounts: (id: string, mounts: string[]) => api.put<{ items: ServerMount[] } & Sent>(at(id, '/mounts'), { mounts }),
  databases: (id: string) => api.get<ServerDatabase[]>(at(id, '/databases')),
  addDatabase: (id: string, b: { name: string; remote: string; hostId?: string }) => api.post<ServerDatabase>(at(id, '/databases'), b),
  changeDatabase: (id: string, db: string, b: { remote?: string; maxConnections?: number }) => api.patch<ServerDatabase>(at(id, `/databases/${enc(db)}`), b),
  rotateDatabase: (id: string, db: string) => api.post<ServerDatabase>(at(id, `/databases/${enc(db)}/rotate`)),
  removeDatabase: (id: string, db: string, force = false) => api.del<{ queued: boolean }>(`${at(id, `/databases/${enc(db)}`)}${force ? '?force=1' : ''}`),
  activity: (id: string, before?: string) => api.get<Page<Activity>>(at(id, '/activity'), { before }),
}

const waits = (s: ServerDetail) => ['installing', 'restoring', 'transferring'].includes(s.status ?? '') || !!s.task || ['starting', 'stopping'].includes(s.live?.power ?? '')

export function useServer(id: string) {
  const server = shallowRef<ServerDetail | null>(null)
  const error = ref('')
  const gone = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let on = true
  let turn = 0

  async function load() {
    clearTimeout(timer)
    const mine = ++turn
    try {
      const s = await serversApi.one(id)
      if (!on || mine !== turn) return
      if (server.value && server.value.status !== s.status) poke.value++
      server.value = s
      error.value = ''
    } catch (e) {
      if (!on || mine !== turn) return
      if (e instanceof ApiError && e.status === 404) return void (gone.value = true)
      error.value = message(e)
    }
    plan()
  }
  function plan() {
    clearTimeout(timer)
    if (on) timer = setTimeout(() => (document.visibilityState === 'visible' ? load() : plan()), server.value && waits(server.value) ? 4000 : 15_000)
  }

  load()
  onScopeDispose(() => {
    on = false
    clearTimeout(timer)
  })
  return { server, error, gone, load }
}

export function tellSent(r: { synced?: boolean }, title: string, body?: string) {
  if (r.synced === false) toast({ title, body: 'Saved. The node does not answer right now, so the panel sends it as soon as it does.', tone: 'info' }, 5200)
  else toast({ title, body })
}

export async function changeServer(s: { id: string; name: string }, b: ServerChange, title: string, body?: string) {
  const r = await run(`Could not save ${s.name}`, () => serversApi.update(s.id, b))
  if (!r) return false
  putServer(r)
  tellSent(r, title, body)
  return true
}

export type Failed = { name: string; error: string }

export async function eachOf<T extends { name: string }>(list: readonly T[], work: (t: T) => Promise<unknown>, step?: (done: number) => void, width = 4) {
  const left = [...list]
  const failed: Failed[] = []
  let done = 0
  await Promise.all(
    Array.from({ length: Math.min(width, left.length) }, async () => {
      for (let t = left.shift(); t; t = left.shift()) {
        try {
          await work(t)
        } catch (e) {
          failed.push({ name: t.name, error: message(e) })
        }
        step?.(++done)
      }
    }),
  )
  poke.value++
  return { done: list.length - failed.length, failed }
}

export function tellMany(r: { done: number; failed: Failed[] }, title: (n: number) => string, body?: string) {
  if (r.done) toast({ title: title(r.done), body: r.failed.length ? undefined : body, tone: r.failed.length ? 'info' : undefined })
  if (r.failed.length) toast({ title: r.failed.length === 1 ? `${r.failed[0]!.name} was left alone` : `${r.failed.length} servers were left alone`, body: r.failed.slice(0, 3).map((f) => (r.failed.length === 1 ? f.error : `${f.name}: ${f.error}`)).join(' '), tone: 'bad' }, 9000)
}
