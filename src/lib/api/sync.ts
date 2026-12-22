import { computed, ref, watch } from 'vue'
import { currentId, folders, guest, pickServer, playerTrail, serverById, servers, type AppServer } from '../app/data'
import { gameOf, softwareOf } from '../app/games'
import { go, root, setOpener } from '../app/route'
import { limits, state, type PowerAction } from '../runtime'
import { toast } from '../toast'
import { api, message, titleFor } from './client'
import { connect, disconnect } from './console'
import { tookServer } from './health'
import type { ServerCard } from './contract'
import { serverApi } from './server'
import { loadBrand } from '../brand'
import { bootSession, user } from './session'
import { setupWaiting } from './setup'
import { startAppearanceSync } from './account'
import { startNotes } from './notifications'
import { startAnnouncements } from './announcements'

const UNSORTED = 'Servers'

const cap = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s)

function toApp(c: ServerCard, was?: AppServer): AppServer {
  return {
    id: c.id,
    name: c.name,
    game: c.game,
    loader: c.software,
    icon: c.icon ?? undefined,
    version: [softwareOf(gameOf(c.game), c.software)?.name ?? cap(c.software), c.version === 'public' ? '' : c.version].filter(Boolean).join(' '),
    address: c.address,
    node: c.node,
    power: c.status === 'installing' ? 'installing' : c.power === 'crashed' ? 'offline' : c.power,
    players: c.players,
    slots: c.slots ?? 0,
    cpu: c.cpuPct === null ? (was?.cpu ?? []) : [...(was?.cpu ?? []).slice(-23), Math.round(c.cpuPct)],
    cpuMax: c.limits.cpuPct || 100,
    ram: c.memMiB === null ? 0 : +(c.memMiB / 1024).toFixed(2),
    ramMax: c.limits.memoryMiB ? +(c.limits.memoryMiB / 1024).toFixed(1) : 1,
    folder: c.folder ?? UNSORTED,
    tags: c.tags,
    pinned: c.pinned,
    owner: c.owner ? undefined : c.ownerName,
  }
}

export type Folder = { id: string; name: string; sort: number }

export const savedFolders = ref<string[]>([])
export const readFolders = () => api.get<Folder[]>('/me/folders')

export async function saveFolders(list: { id?: string; name: string }[]) {
  const now = await api.put<Folder[]>('/me/folders', { folders: list })
  await loadServers().catch(() => {})
  return now
}

let loaded = { at: 0, by: '' }
let loading = 0

export async function loadServers() {
  loading++
  try {
    await fetchServers()
    loaded = { at: Date.now(), by: String(user.value?.id ?? '') }
  } finally {
    loading--
  }
}

async function fetchServers() {
  const [cards, saved] = await Promise.all([serverApi.list(), readFolders().catch(() => [] as Folder[])])
  const next = cards.map((c) => toApp(c, servers.find((s) => s.id === c.id)))
  servers.splice(0, servers.length, ...next)
  const order = saved.map((f) => f.name)
  savedFolders.value = order
  const used = [...new Set(next.map((s) => s.folder))]
  const names = [...new Set([...order.filter((n) => used.includes(n)), ...used.filter((n) => !order.includes(n)).sort((a, b) => Number(a === UNSORTED) - Number(b === UNSORTED) || a.localeCompare(b))])]
  if (names.includes(UNSORTED)) names.push(...names.splice(names.indexOf(UNSORTED), 1))
  folders.splice(0, folders.length, ...names)
  if (next.length && (root.value !== null || !currentId.value) && !serverById(currentId.value)) pickServer(next[0]!.id)
  playerTrail.value = [...playerTrail.value.slice(-23), next.reduce((a, s) => a + (s.players ?? 0), 0)]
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
  tookServer(s)
  const a = serverById(id)
  if (a) Object.assign(a, toApp(s, a))
  if (currentId.value === id) {
    limits.memGiB = s.limits.memoryMiB / 1024
    limits.diskGiB = s.limits.diskMiB / 1024
    limits.cpu = s.limits.cpuPct
    limits.slots = s.slots ?? 0
    limits.backups = s.limits.backups
    state.power = s.power === 'crashed' || s.power === 'unknown' ? 'offline' : s.power
  }
  return s
}

export async function powerServer(id: string, signal: PowerAction) {
  const a = serverById(id)
  try {
    const r = await serverApi.power(id, signal)
    if (a) a.power = r.power
    if (currentId.value === id) state.power = r.power
  } catch (e) {
    toast({ title: titleFor(e, `Could not ${signal} ${a?.name ?? 'the server'}`), body: message(e), tone: 'bad' }, 5200)
  }
}

let visits = 0

export async function visit(id: string, quiet = false) {
  const mine = ++visits
  try {
    const s = await serverApi.get(id)
    if (mine !== visits) return false
    if (!servers.some((x) => x.id === s.id)) guest.value = toApp(s)
    pickServer(s.id)
    return true
  } catch (e) {
    if (mine === visits && !quiet) toast({ title: titleFor(e, 'Could not open the server'), body: message(e), tone: 'bad' }, 5200)
    return false
  }
}

setOpener((id) => visit(id))

const inServer = () => !!user.value && root.value === null

let onlinePoll: ReturnType<typeof setInterval> | undefined

async function loadOnline(id: string) {
  if (state.power !== 'running') return void (state.online = [])
  try {
    const r = await api.get<{ items: { name: string; online: boolean }[] }>(`/servers/${encodeURIComponent(id)}/players`, { scope: 'online' })
    if (currentId.value === id) state.online = r.items.filter((p) => p.online).map((p) => p.name)
  } catch {}
}

function watchOnline(id: string, perms: string[]) {
  clearInterval(onlinePoll)
  state.online = []
  if (!perms.includes('players.read') && !perms.includes('*')) return
  loadOnline(id)
  onlinePoll = setInterval(() => document.visibilityState === 'visible' && currentId.value === id && loadOnline(id), 30_000)
}

function follow() {
  watch(
    [inServer, currentId, computed(() => !!serverById(currentId.value))],
    ([on, id, known]) => {
      if (!on || !known) {
        clearInterval(onlinePoll)
        disconnect()
        if (on) (id ? visit(id) : Promise.resolve(false)).then((ok) => !ok && inServer() && !serverById(currentId.value) && go('home'))
        return
      }
      loadServer(id)
        .then((s) => watchOnline(id, s.permissions))
        .catch((e) => e?.code !== 'suspended' && toast({ title: titleFor(e, 'Could not open the server'), body: message(e), tone: 'bad' }))
      connect(id)
    },
    { immediate: true },
  )
  let poll: ReturnType<typeof setInterval> | undefined
  watch(
    () => root.value,
    (r) => {
      clearInterval(poll)
      if (r !== 'home' || !user.value) return
      if (Date.now() - loaded.at > 3000 || loaded.by !== String(user.value.id)) loadServers().catch(() => {})
      poll = setInterval(() => document.visibilityState === 'visible' && user.value && !loading && loadServers().catch(() => {}), 5000)
    },
    { immediate: true },
  )
}

async function openLinked() {
  const m = location.hash.match(/^#\/servers\/([^/?]+)/)
  if (!m) return
  const id = decodeURIComponent(m[1]!)
  if (serverById(id)) pickServer(id)
  else if (!(await visit(id))) return go('home')
  go('')
}

export const setPower = (s: AppServer, action: PowerAction) => powerServer(s.id, action)

export function start() {
  startNotes()
  startAnnouncements()
  startAppearanceSync()
  loadBrand()
  bootSession(async () => {
    const waiting = user.value?.admin && (root.value === null || root.value === 'home') ? setupWaiting() : null
    await loadServers()
    await openLinked()
    if (root.value === null && !serverById(currentId.value) && !(currentId.value && (await visit(currentId.value, true)))) go('home')
    if ((await waiting) && root.value === 'home') go('setup')
  }).then(follow)
}
