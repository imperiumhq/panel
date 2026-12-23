import { startAuthentication } from '@simplewebauthn/browser'
import { computed, reactive } from 'vue'
import { api, ApiError, apiUrl, message, titleFor } from '../../lib/api/client'
import { toast } from '../../lib/toast'
import type { Choice, GroupId, ImportView, Overview } from './types'

type Ask = { title: string; body: string; action: string; go: () => void }

export const im = reactive<{ data: Overview | null; error: string; away: boolean; busy: string; upload: number | null; unlock: (() => void) | null; ask: Ask | null }>({
  data: null,
  error: '',
  away: false,
  busy: '',
  upload: null,
  unlock: null,
  ask: null,
})

export const typed = reactive({ host: '', port: '3306', database: 'panel', username: '', tls: true, url: '' })

export const open = computed<ImportView | null>(() => im.data?.open ?? null)
export const working = computed(() => !!open.value && ['reading', 'importing', 'undoing'].includes(open.value.state))

const groupNames: Record<GroupId, string> = {
  locations: 'Locations',
  nodes: 'Nodes',
  allocations: 'Ports',
  templates: 'Eggs',
  users: 'People',
  keys: 'SSH keys',
  servers: 'Servers',
  people: 'Subusers',
  schedules: 'Schedules',
  hosts: 'Database hosts',
  databases: 'Databases',
  mounts: 'Mounts',
  backups: 'Backups',
  activity: 'Activity',
}
export const groupName = (id: string) => groupNames[id as GroupId] ?? id

function take(next: Overview) {
  im.data = next
  im.error = ''
  im.away = false
}

export async function load() {
  try {
    take(await api.get<Overview>('/admin/import'))
  } catch (e) {
    if (im.data && e instanceof ApiError && (e.status === 0 || e.status >= 500)) im.away = true
    else im.error = message(e)
  }
}

let timer: ReturnType<typeof setTimeout> | undefined
let watching = false

const moving = () => open.value?.machines.some((m) => (m.takeover && ['waiting', 'checked', 'paired', 'moving', 'rolling_back'].includes(m.takeover.state)) || m.servers.some((s) => s.state === 'moving'))

function next() {
  clearTimeout(timer)
  if (!watching) return
  timer = setTimeout(
    async () => {
      if (!document.hidden) await load()
      next()
    },
    working.value ? 1500 : moving() ? 4000 : 20_000,
  )
}

export function watchImport() {
  watching = true
  void load().then(next)
  return () => {
    watching = false
    clearTimeout(timer)
  }
}

const RISKS: Record<string, { accept: string; title: string }> = {
  private_address: { accept: 'private', title: 'Connect to a private address?' },
  not_encrypted: { accept: 'plain', title: 'Connect without encryption?' },
}

export async function act<T>(name: string, what: string, work: (accept: string[]) => Promise<T>, accept: string[] = []): Promise<T | undefined> {
  if (im.busy) return
  im.busy = name
  try {
    return await work(accept)
  } catch (e) {
    const again = (more: string[]) => () => void act(name, what, work, more)
    const risk = e instanceof ApiError ? RISKS[e.code] : undefined
    if (e instanceof ApiError && e.code === 'confirm_needed') im.unlock = again(accept)
    else if (risk && !accept.includes(risk.accept)) im.ask = { title: risk.title, body: message(e), action: 'Connect', go: again([...accept, risk.accept]) }
    else toast({ title: titleFor(e, what), body: message(e), tone: 'bad' })
  } finally {
    im.busy = ''
  }
}

const change = (name: string, what: string, call: (accept: string[]) => Promise<Overview>) =>
  act(name, what, async (accept) => {
    take(await call(accept))
    next()
    return true
  })

export type Source = { kind: 'mysql'; host: string; port: string; database: string; username: string; password: string; tls: boolean; appKey: string } | { kind: 'api'; url: string; key: string }

export const connect = (s: Source) => change('connect', 'Could not connect', (accept) => api.post<Overview>('/admin/import/source', { ...s, accept }))
export const saveKey = (appKey: string) => change('key', 'Could not save the key', () => api.post<Overview>('/admin/import/key', { appKey }))
export const refresh = () => change('refresh', 'Could not read the old panel', () => api.post<Overview>('/admin/import/refresh'))
export const choose = (c: Partial<Choice>) => change('choice', 'Could not save that', () => api.put<Overview>('/admin/import/choice', c))
export const run = () => change('run', 'Could not start the import', () => api.post<Overview>('/admin/import/run'))
export const undo = () => change('undo', 'Could not undo the import', () => api.post<Overview>('/admin/import/undo'))
export const finish = (force: boolean) => change('finish', 'Could not finish the import', () => api.post<Overview>(`/admin/import/finish${force ? '?force=1' : ''}`))
export const discard = () => change('discard', 'Could not stop the import', () => api.del<Overview>('/admin/import'))
export const moveServer = (id: string, node: string) => change('move', 'Could not move the server', (accept) => api.post<Overview>(`/admin/import/servers/${id}/move`, { node, accept }))
export const putBack = (id: string) => change('back', 'Could not put the server back', () => api.post<Overview>(`/admin/import/servers/${id}/back`, { discard: true }))

export type Commands = { name: string; check: string; takeover: string; rollback: string }
export const commandsFor = (node: string) => act('command', 'Could not make the command', () => api.post<Commands>(`/admin/import/machines/${node}/takeover`))

function send(file: File): Promise<Overview> {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest()
    x.open('POST', apiUrl(`/api/admin/import/dump?name=${encodeURIComponent(file.name)}`))
    x.withCredentials = true
    x.setRequestHeader('accept', 'application/json')
    x.setRequestHeader('content-type', 'application/octet-stream')
    x.upload.onprogress = (e) => (im.upload = e.lengthComputable ? e.loaded / e.total : null)
    x.onerror = () => reject(new ApiError(0, 'network', 'The upload was cut off. Check your connection and try again.'))
    x.onload = () => {
      let data: any
      try {
        data = JSON.parse(x.responseText)
      } catch {
        data = undefined
      }
      if (x.status >= 200 && x.status < 300 && data) resolve(data)
      else reject(new ApiError(x.status, data?.error?.code ?? 'http', data?.error?.message ?? `The panel answered with ${x.status}.`))
    }
    x.send(file)
  })
}

export async function uploadDump(file: File, appKey: string) {
  if (!im.data?.confirm.until || Date.parse(im.data.confirm.until) < Date.now() + 60_000) {
    im.unlock = () => void uploadDump(file, appKey)
    return
  }
  im.upload = 0
  const done = await change('connect', 'Could not read the dump', () => send(file))
  im.upload = null
  await load()
  if (done && appKey && open.value?.state === 'ready') await saveKey(appKey)
}

export async function unlock(how: 'password' | 'passkey', password: string) {
  const proof = how === 'password' ? { password } : { passkey: await startAuthentication({ optionsJSON: await api.post<Parameters<typeof startAuthentication>[0]['optionsJSON']>('/admin/import/confirm') }) }
  take(await api.post<Overview>('/admin/import/unlock', proof))
  const go = im.unlock
  im.unlock = null
  go?.()
}
