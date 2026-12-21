import { reactive } from 'vue'
import type { Addon } from '../data'
import { api, ApiError } from './client'
import type { ContentKind, ContentSource, Installed } from './contract'

const s = (id: string) => `/servers/${encodeURIComponent(id)}`

export type Item = Installed & { versionName: string | null; dependsOn: string[] }
export type Outdated = Item & { latestName: string }
export type InstallBody = { kind: ContentKind; source: ContentSource; projectId: string; versionId?: string | null; world?: string; path?: string; name?: string }
export type InstallResult = { item: Item; dependencies: Item[]; missing: string[] }
export type PackBody = { source: 'modrinth'; projectId: string; versionId: string; backupFirst?: boolean; clean?: boolean }
export type PackResult = {
  item: Item
  installed: number
  skipped: number
  skippedFiles: string[]
  failed: { path: string; error: string }[]
  overrides: number
  warnings: string[]
  software: string | null
  version: string | null
  loader: string | null
}
export type UmodHit = { projectId: string; name: string; description: string; author: string; version: string | null; downloads: number; iconUrl: string | null; url: string }
export type VersionInfo = { software: string; current: string; versions: string[]; builds: string[]; supported: boolean }

export const contentApi = {
  list: (id: string, kind?: ContentKind) => api.get<Item[]>(`${s(id)}/content`, { kind }),
  install: (id: string, b: InstallBody) => api.post<InstallResult>(`${s(id)}/content`, b),
  update: (id: string, item: string, b: { enabled?: boolean; versionId?: string | null }) => api.patch<Item>(`${s(id)}/content/${item}`, b),
  remove: (id: string, item: string, force = false) => api.del<void>(`${s(id)}/content/${item}`, force ? { force: true } : {}),
  updates: (id: string) => api.post<{ checked: number; items: Outdated[] }>(`${s(id)}/content/updates`),
  modpack: (id: string, b: PackBody) => api.post<PackResult & { task?: string }>(`${s(id)}/content/modpack`, b),
  workshopOrder: (id: string, order: string[]) => api.put<Item[]>(`${s(id)}/content/workshop/order`, { order }),
  workshopApply: (id: string) => api.post<{ file: string; items: number }>(`${s(id)}/content/workshop/apply`),
  collection: (id: string, collection: string) => api.get<{ id: string; title: string; items: { id: string; title: string; updatedAt: string | null; found: boolean }[] }>(`${s(id)}/workshop/collection/${collection}`),
  serverCollection: (id: string) => api.get<{ key: string; value: { collection?: string } | null }>(`${s(id)}/game-state/workshop`),
  setServerCollection: (id: string, collection: string | null) => api.put<{ collection: string | null }>(`${s(id)}/workshop/collection`, { collection }),
  umodSearch: (id: string, q: string, page = 1) => api.get<{ items: UmodHit[]; page: number; pages: number; total: number }>(`${s(id)}/content/search`, { source: 'umod', q: q || undefined, page }),
  versions: (id: string, version?: string) => api.get<VersionInfo>(`${s(id)}/versions`, { version }),
  setVersion: (id: string, version: string, build: string | undefined, backupFirst: boolean, software?: string) =>
    api.post<{ software: string; version: string; build: string | null; variables: Record<string, string>; task?: string }>(`${s(id)}/versions`, { version, build: build || undefined, backupFirst, software }),
}

export const needsOthers = (e: unknown) => e instanceof ApiError && e.status === 409 && e.code === 'needed'

export const addonKind = (k: 'plugins' | 'mods'): 'plugin' | 'mod' => (k === 'plugins' ? 'plugin' : 'mod')

const PLUGIN_SOFTWARE = ['paper', 'purpur', 'folia', 'spigot', 'bukkit', 'velocity', 'bungeecord', 'waterfall']
const MOD_SOFTWARE = ['fabric', 'quilt', 'forge', 'neoforge']

export const canInstall = (k: 'plugins' | 'mods', software: string) => (k === 'plugins' ? PLUGIN_SOFTWARE : MOD_SOFTWARE).includes(software.toLowerCase())

export const installed = reactive({
  server: '',
  rows: { plugin: [] as Item[], mod: [] as Item[] },
  names: {} as Record<string, string>,
  links: {} as Record<string, Item>,
  loading: { plugin: false, mod: false },
  error: { plugin: '', mod: '' },
})

const cap = (v: string) => (v ? v[0]!.toUpperCase() + v.slice(1) : v)

function matches(a: Addon, r: Item) {
  if (a.api === 'modrinth' && r.source === 'modrinth' && a.ref === r.projectId) return true
  if (a.api === 'hangar' && r.source === 'hangar' && a.ref?.split('/').pop()?.toLowerCase() === r.projectId.split('/').pop()?.toLowerCase()) return true
  return a.name.toLowerCase() === r.name.toLowerCase() && a.source.toLowerCase() === r.source
}

function stub(r: Item): Addon {
  const api = r.source === 'modrinth' || r.source === 'hangar' ? r.source : undefined
  return {
    id: `installed-${r.id}`,
    name: r.name,
    author: cap(r.source),
    desc: r.path,
    downloads: 0,
    updated: 0,
    tags: [],
    source: cap(r.source),
    latest: r.versionName ?? '',
    api,
    ref: api === 'hangar' ? `${r.projectId}/${r.projectId}` : r.projectId,
  }
}

export function apply(list: Addon[], kind: 'plugin' | 'mod') {
  const rows = installed.rows[kind]
  for (const a of list) {
    if (!a.id.startsWith('installed-')) a.installed = undefined
    delete installed.links[a.id]
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i]!.id.startsWith('installed-') && !rows.some((r) => `installed-${r.id}` === list[i]!.id)) list.splice(i, 1)
  for (const r of rows) {
    let a = list.find((x) => matches(x, r))
    if (!a) {
      a = stub(r)
      list.unshift(a)
    }
    a.installed = r.versionName ?? r.versionId ?? 'installed'
    a.latest = r.latest && r.latest !== r.versionId ? (installed.names[r.id] ?? 'newer') : a.installed
    installed.links[a.id] = r
  }
}

export async function loadInstalled(server: string, kind: 'plugin' | 'mod', list: Addon[]) {
  if (installed.server !== server) {
    installed.server = server
    installed.rows = { plugin: [], mod: [] }
    installed.error = { plugin: '', mod: '' }
    installed.names = {}
  }
  const here = () => installed.server === server
  installed.loading[kind] = true
  installed.error[kind] = ''
  apply(list, kind)
  try {
    const rows = await contentApi.list(server, kind)
    if (!here()) return
    installed.rows[kind] = rows
    if (rows.some((r) => r.latest && r.latest !== r.versionId && !installed.names[r.id])) {
      const u = await contentApi.updates(server).catch(() => null)
      if (!here()) return
      for (const x of u?.items ?? []) installed.names[x.id] = x.latestName
    }
    apply(list, kind)
  } catch (e) {
    if (!here()) return
    installed.rows[kind] = []
    apply(list, kind)
    installed.error[kind] = e instanceof Error ? e.message : 'Could not load what is installed.'
  } finally {
    if (here()) installed.loading[kind] = false
  }
}
