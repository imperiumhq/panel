import { onScopeDispose, ref, shallowRef } from 'vue'
import { api, message } from './client'
import type { ApiDestination, ApiLocation, ApiMount } from './admin'
import type { StorageTest } from './contract'

export type DbCheck = { ok: boolean; engine: 'mysql' | 'mariadb' | null; version: string | null; error: string | null }
export type DbHost = {
  id: string
  name: string
  host: string
  port: number
  username: string
  nodeId: string | null
  node: string | null
  locationId: string | null
  location: string | null
  publicHost: string | null
  publicPort: number | null
  tls: 'off' | 'require' | 'verify'
  ca: string | null
  maxDatabases: number | null
  maxConnections: number
  databases: number
  notReady: number
  leaving: number
  engine: 'mysql' | 'mariadb' | null
  version: string | null
  check: { at: string; ok: boolean; error: string | null } | null
}
export type DbHostBody = { name: string; host: string; port: number; username: string; password?: string; nodeId: string | null; locationId: string | null; publicHost: string | null; publicPort: number | null; tls: DbHost['tls']; ca: string | null; maxDatabases: number | null; maxConnections: number }
export type ResourceOptions = { nodes: { id: string; name: string; mounts: boolean | null; allowed?: string[] | null }[]; templates: { id: string; name: string; game: string; software: string }[]; locations: { id: string; name: string }[] }
export type MountBody = Omit<ApiMount, 'id'>
export type LocationBody = { short: string; name: string; country: string; note: string }
export type StorageBody = { id: string | null; name: string; kind: ApiDestination['kind']; isDefault: boolean; nodes?: string[]; config?: Record<string, unknown> }

const enc = encodeURIComponent

export const infraApi = {
  options: () => api.get<ResourceOptions>('/admin/resource-options'),
  locations: () => api.get<ApiLocation[]>('/admin/locations'),
  addLocation: (b: LocationBody) => api.post<ApiLocation>('/admin/locations', b),
  changeLocation: (id: string, b: Partial<LocationBody>) => api.patch<ApiLocation>(`/admin/locations/${enc(id)}`, b),
  removeLocation: (id: string) => api.del<void>(`/admin/locations/${enc(id)}`),
  dbHosts: () => api.get<DbHost[]>('/admin/database-hosts'),
  addDbHost: (b: DbHostBody) => api.post<DbHost>('/admin/database-hosts', b),
  changeDbHost: (id: string, b: Partial<DbHostBody>) => api.patch<DbHost>(`/admin/database-hosts/${enc(id)}`, b),
  removeDbHost: (id: string, force = false) => api.del<void>(`/admin/database-hosts/${enc(id)}${force ? '?force=1' : ''}`),
  tryDbHost: (b: Partial<DbHostBody>) => api.post<DbCheck>('/admin/database-hosts/test', b),
  testDbHost: (id: string) => api.post<DbCheck>(`/admin/database-hosts/${enc(id)}/test`),
  mounts: () => api.get<ApiMount[]>('/admin/mounts'),
  addMount: (b: MountBody) => api.post<ApiMount>('/admin/mounts', b),
  changeMount: (id: string, b: Partial<MountBody>) => api.patch<ApiMount>(`/admin/mounts/${enc(id)}`, b),
  removeMount: (id: string) => api.del<void>(`/admin/mounts/${enc(id)}`),
  storages: () => api.get<ApiDestination[]>('/admin/backup-destinations'),
  saveStorages: (destinations: StorageBody[]) => api.put<ApiDestination[]>('/admin/backup-destinations', { destinations }),
  removeStorage: (id: string) => api.del<ApiDestination[]>(`/admin/backup-destinations/${enc(id)}`),
  testStorage: (id: string) => api.post<StorageTest>(`/admin/backup-destinations/${enc(id)}/test`),
}

export async function hostsTiedTo(where: { node: string } | { location: string }) {
  const all = await infraApi.dbHosts().catch(() => [])
  const names = all.filter((h) => ('node' in where ? h.nodeId === where.node : h.locationId === where.location)).map((h) => h.name)
  if (!names.length) return ''
  return `${names.join(', ')} ${names.length === 1 ? 'is a database host' : 'are database hosts'} for it only. Give ${names.length === 1 ? 'it' : 'them'} another place first, or servers on every node can get databases there.`
}

export function useLoad<T>(read: () => Promise<T>) {
  const data = shallowRef<T | null>(null)
  const error = ref('')
  let on = true
  let turn = 0
  async function load() {
    const mine = ++turn
    error.value = ''
    try {
      const got = await read()
      if (on && mine === turn) data.value = got
    } catch (e) {
      if (on && mine === turn) error.value = message(e)
    }
  }
  load()
  onScopeDispose(() => (on = false))
  return { data, error, load }
}
