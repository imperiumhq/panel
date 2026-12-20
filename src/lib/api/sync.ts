import { watch } from 'vue'
import { currentId, folders, hooks, notes, pickServer, playerTrail, servers, type AppServer } from '../app/data'
import { go, root } from '../app/route'
import { backups } from '../data'
import { limits, mockHooks, state } from '../mock'
import { toast } from '../toast'
import { api, message, titleFor } from './client'
import { connect, disconnect, sendLine } from './console'
import type { ServerCard } from './contract'
import { serverApi, type Signal } from './server'
import { loadBrand } from '../brand'
import { bootSession, user } from './session'
import { apiKeys, connections, events, passkeys, sessions, sshKeys } from '../app/account'
import { startAppearanceSync } from './account'
import { startNotes } from './notifications'

const UNSORTED = 'Servers'

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

function toApp(c: ServerCard, was?: AppServer): AppServer {
  return {
    id: c.id,
    name: c.name,
    game: c.game,
    loader: c.software,
    icon: c.icon ?? undefined,
    version: [cap(c.software), c.version].filter(Boolean).join(' '),
    address: c.address,
    node: c.node,
    power: c.status === 'installing' ? 'installing' : c.power,
    players: c.players,
    slots: c.slots,
    cpu: was?.cpu ?? Array.from({ length: 24 }, () => 1),
    cpuMax: c.limits.cpuPct || 100,
    ram: was?.ram ?? 0,
    ramMax: c.limits.memoryMiB ? +(c.limits.memoryMiB / 1024).toFixed(1) : 1,
    folder: c.folder ?? UNSORTED,
    tags: c.tags,
    pinned: c.pinned,
    owner: c.owner ? undefined : c.ownerName,
  }
}

type Folder = { id: string; name: string; sort: number }

export async function loadServers() {
  const [cards, saved] = await Promise.all([serverApi.list(), api.get<Folder[]>('/me/folders').catch(() => [] as Folder[])])
  const next = cards.map((c) => toApp(c, servers.find((s) => s.id === c.id)))
  servers.splice(0, servers.length, ...next)
  const order = saved.map((f) => f.name)
  const used = [...new Set(next.map((s) => s.folder))]
  const names = [...new Set([...order.filter((n) => used.includes(n)), ...used.filter((n) => !order.includes(n)).sort((a, b) => Number(a === UNSORTED) - Number(b === UNSORTED) || a.localeCompare(b))])]
  if (names.includes(UNSORTED)) names.push(...names.splice(names.indexOf(UNSORTED), 1))
  folders.splice(0, folders.length, ...names)
  if (next.length && !next.some((s) => s.id === currentId.value)) pickServer(next[0]!.id)
  playerTrail.value = [...playerTrail.value.slice(1), next.reduce((a, s) => a + s.players, 0)]
}

export async function placeServer(a: AppServer, change: { folder?: string; tags?: string[]; pinned?: boolean }) {
  const folder = (change.folder ?? a.folder).trim() || UNSORTED
  const tags = change.tags ?? a.tags
  const pinned = change.pinned ?? !!a.pinned
  const was = { folder: a.folder, tags: a.tags, pinned: a.pinned }
  Object.assign(a, { folder, tags, pinned })
  const at = folders.indexOf(UNSORTED)
  if (!folders.includes(folder)) folders.splice(folder === UNSORTED || at < 0 ? folders.length : at, 0, folder)
  try {
    await api.put(`/servers/${encodeURIComponent(a.id)}/place`, { folder: folder === UNSORTED ? null : folder, tags, pinned })
  } catch (e) {
    Object.assign(a, was)
    toast({ title: `Could not move ${a.name}`, body: message(e), tone: 'bad' })
  }
}

export const unsorted = UNSORTED

export async function loadServer(id: string) {
  const s = await serverApi.get(id)
  const a = servers.find((x) => x.id === id)
  if (a) Object.assign(a, toApp(s, a))
  limits.memGiB = s.limits.memoryMiB ? s.limits.memoryMiB / 1024 : limits.memGiB
  limits.diskGiB = s.limits.diskMiB ? s.limits.diskMiB / 1024 : limits.diskGiB
  limits.cpu = s.limits.cpuPct || limits.cpu
  limits.slots = s.slots || limits.slots
  if (currentId.value === id) state.power = s.power
  return s
}

async function power(id: string, signal: Signal) {
  const a = servers.find((x) => x.id === id)
  try {
    const r = await serverApi.power(id, signal)
    if (a) a.power = r.power
    if (currentId.value === id) state.power = r.power
  } catch (e) {
    toast({ title: titleFor(e, `Could not ${signal} ${a?.name ?? 'the server'}`), body: message(e), tone: 'bad' }, 5200)
  }
}

const inServer = () => !!user.value && root.value === null

function follow() {
  watch(
    [inServer, currentId],
    ([on, id]) => {
      if (!on || !servers.some((s) => s.id === id)) return disconnect()
      loadServer(id).catch((e) => toast({ title: titleFor(e, 'Could not open the server'), body: message(e), tone: 'bad' }))
      connect(id)
    },
    { immediate: true },
  )
  watch(
    () => root.value,
    (r) => r === 'home' && user.value && loadServers().catch(() => {}),
  )
}

function openLinked() {
  const m = location.hash.match(/^#\/servers\/([^/?]+)/)
  if (!m) return
  if (servers.some((s) => s.id === m[1])) {
    pickServer(m[1]!)
    go('')
  } else go('home')
}

export function startLive() {
  servers.splice(0, servers.length)
  backups.splice(0, backups.length)
  notes.splice(0, notes.length)
  playerTrail.value = playerTrail.value.map(() => 0)
  for (const list of [passkeys, sessions, apiKeys, sshKeys, events] as unknown[][]) list.splice(0, list.length)
  for (const c of connections) c.as = ''
  startNotes()
  startAppearanceSync()
  hooks.setPower = (s, action) => power(s.id, action)
  mockHooks.power = (action) => power(currentId.value, action)
  mockHooks.send = (line) => sendLine(currentId.value, line)
  loadBrand()
  bootSession(async () => {
    await loadServers()
    openLinked()
    if (root.value === null && !servers.length) go('home')
  }).then(follow)
}
