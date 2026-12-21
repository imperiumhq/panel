import { reactive, ref, watch } from 'vue'
import type { GameId } from '../app/games'
import { cloudConfig, keySaved } from '../storage-form'
import { toast } from '../toast'
import {
  dbHosts,
  locations,
  mounts,
  nodes,
  roles,
  servers,
  settings,
  storages,
  templates,
  users,
  allAdminPerms,
  type AdminNode,
  type AdminServer,
  type AdminUser,
  type DbHost,
  type Location,
  type Mount,
  type NodeStatus,
  type PortRange,
  type Storage,
  type Template,
} from '../admin/data'
import type { AuditEntry } from '../admin/audit'
import { mergeById, statusFrom, type LiveState } from '../admin/live'
import type { Port } from '../admin/ports'
import { doneIn, doneOut, parsersIn, parsersOut } from '../admin/template-config'
import { loadUpdates } from '../admin/updates'
import { api, ApiError, message, titleFor } from './client'
import type { AdminLive, AdminPermission, AdminRole as ApiRole, AuditRetention, BrandingSettings, CreateServerBody, CustomizePolicy, CustomizeReset, LicenseStatus, LiveCounts, LoginStyle, Page, PersonLimits, Problem, ScimStatus, ServerCard, SsoSettings, StorageTest } from './contract'
import { user } from './session'

type Secret = { set: boolean }
type Limits = { memoryMiB: number; swapMiB: number; diskMiB: number; cpuPct: number; databases: number; backups: number; ports: number }

export type ApiNode = {
  id: string
  uuid: string
  name: string
  fqdn: string
  location: { id: string; short: string; name: string } | null
  public: boolean
  maintenance: boolean
  status: 'online' | 'offline' | 'unlinked' | 'maintenance'
  online: boolean
  linked: boolean
  apiUrl: string | null
  version: string | null
  lastSeenAt: string | null
  memoryMiB: number
  memoryOver: number
  diskMiB: number
  diskOver: number
  cpuThreads: number | null
  used: { memoryMiB: number; diskMiB: number }
  servers: number
  allocations: { total: number; used: number }
  sftpPort?: number | null
  sftp?: { enabled: boolean; port: number; fingerprint: string | null } | null
  host?: NodeHost | null
  reported?: { memoryMiB: number | null; diskMiB: number | null; cpuThreads: number | null } | null
  containerRuntime?: boolean | null
  features?: string[]
  offlineSince?: string | null
  waiting?: number
  insecure?: boolean
  createdAt: string
}
type Amount = { totalMiB: number; usedMiB: number } | null
export type NodeHost = {
  hostname: string | null
  os: string | null
  kernel: string | null
  arch: string | null
  cpu: { model: string | null; threads: number | null; usedPct: number | null } | null
  load: number[]
  memory: Amount
  swap: Amount
  disk: Amount
  uptimeSecs: number | null
  runtime: { name: string | null; version: string | null } | null
}
export type ApiAllocation = Port
export type ApiNodeDetail = ApiNode & { system: Record<string, unknown> | null; allocationList: ApiAllocation[] }
export type ApiUser = {
  id: string
  uuid: string
  username: string
  email: string
  name: string
  admin: boolean
  adminRole: { id: string; name: string } | null
  status: 'active' | 'suspended' | 'invited'
  suspendedAt: string | null
  suspendedReason: string | null
  twoFactor: boolean
  passkeys: number
  emailVerified: boolean
  oauth: string[]
  servers: number
  lastSeenAt: string | null
  createdAt: string
}
export type ApiServer = {
  id: string
  uuid: string
  name: string
  description: string
  game: string
  software: string
  version: string
  status: string | null
  public?: boolean
  owner: { id: string; username: string }
  node: { id: string; name: string }
  template: { id: string; name: string }
  address: string
  limits: Limits
  ioWeight: number
  threads: string | null
  oomKiller: boolean
  image: string
  startup: string
  installedAt: string | null
  createdAt: string
  synced?: boolean
  pids?: number | null
  externalId?: string | null
  suspended?: { at: string | null; reason: string; from: string | null } | null
  sync?: { waiting: boolean; since: string | null; error: string | null }
  live?: { power: LiveState; players: number | null; cpuPct: number; memMiB: number; diskMiB: number }
}
export type ServerChange = { name?: string; description?: string; externalId?: string | null; ownerId?: string; limits?: Partial<Limits>; ioWeight?: number; threads?: string | null; oomKiller?: boolean; pids?: number | null; public?: boolean; templateId?: string; image?: string; startup?: string; force?: boolean }
export type ApiTemplateVar = { env: string; name: string; description: string; defaultValue: string; rules: string; userViewable: boolean; userEditable: boolean }
export type ApiTemplate = {
  id: string
  uuid: string
  game: string
  software: string
  name: string
  description: string
  author: string
  imported: boolean
  images: { label: string; image: string }[]
  startup: string
  stop: string
  configFiles: Record<string, unknown> | null
  configStartup: Record<string, unknown> | null
  configLogs: Record<string, unknown> | null
  installImage: string | null
  installEntrypoint: string | null
  installScript: string | null
  features: string[]
  fileDenylist: string[]
  variables: ApiTemplateVar[]
  servers: number
  createdAt: string
  updatedAt: string
}
export type ApiLocation = { id: string; short: string; name: string; country: string; note: string; nodes: number }
export type ApiDbHost = { id: string; name: string; host: string; port: number; username: string; password: Secret; nodeId: string | null; node: string | null; maxDatabases: number | null; databases: number }
export type ApiDestination = { id: string; name: string; kind: 'local' | 's3' | 'b2'; isDefault: boolean; config: Record<string, unknown>; backups: number; nodes?: string[]; failing?: { since: string; error: string } | null }
export type ApiMount = { id: string; name: string; description: string; source: string; target: string; readOnly: boolean; userMountable: boolean; nodes: string[]; templates: string[] }
export type ApiOverviewNode = { id: string; name: string; fqdn: string; location: string | null; online: boolean; linked: boolean; maintenance: boolean; version: string | null; lastSeenAt: string | null; servers: number; memory: { usedMiB: number; totalMiB: number }; disk: { usedMiB: number; totalMiB: number } }
export type ApiOverview = {
  users: { total: number; suspended: number; admins: number }
  servers: { total: number; byStatus: Record<string, number>; live: LiveCounts; players: number }
  problems: Problem[]
  nodes: { total: number; online: number; list: ApiOverviewNode[] }
  audit: AuditEntry[]
}
type Provider = { enabled: boolean; clientId: string; secret: Secret }
export type ApiSettings = {
  limits: PersonLimits
  security: { staffTwoFactor: boolean }
  addresses: { panel: string; fixed: boolean; oauth: Record<'discord' | 'github' | 'google', string> }
  general: { name: string; url: string }
  branding: { logo: string; favicon: string; accent: string; theme: 'light' | 'dark' | 'system' }
  mail: { provider: 'resend' | 'smtp'; from: string; replyTo: string; host: string; port: number; user: string; secure: 'tls' | 'starttls' | 'none'; password: Secret; key: Secret }
  registration: 'open' | 'invite' | 'off'
  creation: 'anyone' | 'admins'
  oauth: { discord: Provider; github: Provider; google: Provider }
  captcha: { enabled: boolean; siteKey: string; secret: Secret }
  integrations: { curseforgeKey: Secret }
}
export type Enrol = { token: string; expiresAt: string; node: string | null; command: string }

const enc = encodeURIComponent

export const adminApi = {
  overview: () => api.get<ApiOverview>('/admin/overview'),
  live: () => api.get<AdminLive>('/admin/live'),
  settings: () => api.get<ApiSettings>('/admin/settings'),
  saveSettings: (b: Record<string, unknown>) => api.put<ApiSettings>('/admin/settings', b),
  mailTest: (to?: string) => api.post<{ sent: boolean; id?: string }>('/admin/settings/mail/test', to ? { to } : {}),
  users: (q?: { q?: string; status?: string; cursor?: string; limit?: number }) => api.get<Page<ApiUser>>('/admin/users', q),
  createUser: (b: { username: string; email: string; name?: string; admin?: boolean; password?: string }) => api.post<{ user: ApiUser; invite: { sent: boolean; url?: string } | null }>('/admin/users', b),
  updateUser: (id: string, b: { name?: string; email?: string; username?: string; admin?: boolean; suspended?: boolean; reason?: string }) => api.patch<ApiUser>(`/admin/users/${enc(id)}`, b),
  resetTwoFactor: (id: string) => api.post<ApiUser>(`/admin/users/${enc(id)}/reset-2fa`, {}),
  endSessions: (id: string) => api.del<{ ended: number }>(`/admin/users/${enc(id)}/sessions`, {}),
  deleteUser: (id: string, transferTo?: string) => api.del<void>(`/admin/users/${enc(id)}`, transferTo ? { transferTo } : {}),
  servers: (q?: { q?: string; status?: string; node?: string; owner?: string; cursor?: string; limit?: number; live?: 1 }) => api.get<Page<ApiServer>>('/admin/servers', q),
  createServer: (b: CreateServerBody) => api.post<ServerCard>('/servers', b),
  updateServer: (id: string, b: ServerChange) => api.patch<ApiServer>(`/admin/servers/${enc(id)}`, b),
  suspendServer: (id: string, suspended: boolean, reason?: string) => api.post<ApiServer>(`/admin/servers/${enc(id)}/suspend`, { suspended, reason }),
  transferServer: (id: string, node: string, allocation?: string) => api.post<{ id: string; status: string; to: { id: string; name: string }; allocation: { ip: string; port: number } }>(`/admin/servers/${enc(id)}/transfer`, { node, allocation }),
  nodes: () => api.get<ApiNode[]>('/admin/nodes'),
  node: (id: string) => api.get<ApiNodeDetail>(`/admin/nodes/${enc(id)}`),
  createNode: (b: { name: string; fqdn: string; locationId?: string | null; memoryMiB: number; diskMiB: number; public?: boolean; memoryOver?: number; diskOver?: number }) => api.post<ApiNode>('/admin/nodes', b),
  updateNode: (id: string, b: Partial<{ name: string; fqdn: string; locationId: string | null; memoryMiB: number; diskMiB: number; memoryOver: number; diskOver: number; public: boolean; maintenance: boolean; apiUrl: string | null; cpuThreads: number | null; sftpPort: number | null }>) => api.patch<ApiNode>(`/admin/nodes/${enc(id)}`, b),
  deleteNode: (id: string, force = false) => api.del<void>(`/admin/nodes/${enc(id)}${force ? '?force=1' : ''}`, {}),
  enrolToken: (node?: string) => api.post<Enrol>('/admin/nodes/enrol-token', node ? { node } : {}),
  addAllocations: (id: string, b: { ip: string; ports: string; alias?: string }) => api.post<{ added: number; skipped: number }>(`/admin/nodes/${enc(id)}/allocations`, b),
  removeAllocation: (id: string, allocation: string) => api.del<void>(`/admin/nodes/${enc(id)}/allocations/${enc(allocation)}`, {}),
  locations: () => api.get<ApiLocation[]>('/admin/locations'),
  saveLocations: (locations: unknown[]) => api.put<ApiLocation[]>('/admin/locations', { locations }),
  templates: () => api.get<ApiTemplate[]>('/admin/templates'),
  createTemplate: (b: Record<string, unknown>) => api.post<ApiTemplate>('/admin/templates', b),
  importTemplate: (egg: unknown, opts: { game?: string; software?: string; replace?: string } = {}) => api.post<ApiTemplate>('/admin/templates/import', { egg, ...opts }),
  updateTemplate: (id: string, b: Record<string, unknown>) => api.put<ApiTemplate>(`/admin/templates/${enc(id)}`, b),
  deleteTemplate: (id: string) => api.del<void>(`/admin/templates/${enc(id)}`, {}),
  dbHosts: () => api.get<ApiDbHost[]>('/admin/database-hosts'),
  saveDbHosts: (hosts: unknown[]) => api.put<ApiDbHost[]>('/admin/database-hosts', { hosts }),
  destinations: () => api.get<ApiDestination[]>('/admin/backup-destinations'),
  saveDestinations: (destinations: unknown[]) => api.put<ApiDestination[]>('/admin/backup-destinations', { destinations }),
  testDestination: (id: string) => api.post<StorageTest>(`/admin/backup-destinations/${enc(id)}/test`),
  mounts: () => api.get<ApiMount[]>('/admin/mounts'),
  saveMounts: (mounts: unknown[]) => api.put<ApiMount[]>('/admin/mounts', { mounts }),
  audit: (q?: { cursor?: string; action?: string; actor?: string; target?: string; q?: string; ip?: string; risky?: 1; since?: string; until?: string; limit?: number }) => api.get<Page<AuditEntry> & { people?: { id: string; name: string }[] }>('/admin/audit', q),
  license: () => api.get<LicenseStatus>('/admin/license'),
  setLicense: (license: string) => api.put<LicenseStatus>('/admin/license', { license }),
  removeLicense: () => api.del<void>('/admin/license'),
  roles: () => api.get<ApiRole[]>('/admin/roles'),
  createRole: (b: { name: string; description?: string; permissions: string[] }) => api.post<ApiRole>('/admin/roles', b),
  updateRole: (id: string, b: { name?: string; description?: string; permissions?: string[] }) => api.put<ApiRole>(`/admin/roles/${enc(id)}`, b),
  deleteRole: (id: string) => api.del<void>(`/admin/roles/${enc(id)}`),
  setUserRole: (id: string, role: string | null) => api.put<{ id: string; adminRole: { id: string; name: string } | null }>(`/admin/users/${enc(id)}/role`, { role }),
  sso: () => api.get<SsoSettings>('/admin/sso'),
  saveSso: (b: Record<string, unknown>) => api.put<SsoSettings>('/admin/sso', b),
  scim: () => api.get<ScimStatus>('/admin/scim'),
  scimToken: () => api.post<ScimStatus & { token: string }>('/admin/scim/token', {}),
  revokeScim: () => api.del<void>('/admin/scim/token'),
  retention: () => api.get<AuditRetention>('/admin/audit/retention'),
  setRetention: (days: number | null) => api.put<AuditRetention>('/admin/audit/retention', { days }),
  branding: () => api.get<BrandingSettings>('/admin/branding'),
  saveBranding: (b: Partial<{ name: string; logoUrl: string; accent: string; hideAttribution: boolean }>) => api.put<BrandingSettings>('/admin/branding', b),
  saveLogin: (b: Partial<{ style: LoginStyle; tagline: string; showServers: boolean }>) => api.put<BrandingSettings>('/admin/branding/login', b),
  uploadBackground: (file: Blob) => api.put<BrandingSettings>('/admin/branding/background', file),
  removeBackground: () => api.del<BrandingSettings>('/admin/branding/background'),
  customize: () => api.get<CustomizePolicy>('/admin/customize'),
  saveCustomize: (b: Partial<Pick<CustomizePolicy, 'enabled' | 'groups' | 'values' | 'themes'>>) => api.put<CustomizePolicy>('/admin/customize', b),
  resetCustomize: () => api.post<CustomizeReset>('/admin/customize/reset', {}),
}

export const auditExportUrl = (format: 'csv' | 'jsonl', from?: string, to?: string) => {
  const q = new URLSearchParams({ format, ...(from ? { from } : {}), ...(to ? { to } : {}) })
  const base = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/+$/, '') ?? ''
  return `${base}/api/admin/audit/export?${q}`
}

export const canAdmin = (perm: AdminPermission | 'admin') => {
  const u = user.value
  if (!u || u.admin) return true
  return perm !== 'admin' && !!u.adminRole?.permissions.includes(perm)
}

const toRole = (r: ApiRole) => ({ id: r.id, name: r.name, desc: r.description, perms: [...r.permissions], members: r.members })

export async function loadRoles() {
  if (!canAdmin('admin')) return replace(roles, [])
  const list = await adminApi.roles()
  replace(roles, [{ id: 'admin', name: 'Admin', desc: 'Can open the admin area and change everything in it, including roles and the license.', perms: [...allAdminPerms], locked: true }, ...list.map(toRole)])
}

export async function saveRole(id: string, b: { name?: string; description?: string; permissions?: string[] }) {
  const r = await run('Could not save the role', () => adminApi.updateRole(id, b))
  if (r) {
    const i = roles.findIndex((x) => x.id === id)
    if (i >= 0) roles.splice(i, 1, toRole(r))
  }
  return r
}

export async function createRole(b: { name: string; description?: string; permissions: string[] }) {
  const r = await run('Could not make the role', () => adminApi.createRole(b))
  if (r) roles.push(toRole(r))
  return r
}

export async function deleteRole(id: string) {
  const ok = await run('Could not delete the role', async () => (await adminApi.deleteRole(id), true))
  if (ok) {
    const i = roles.findIndex((x) => x.id === id)
    if (i >= 0) roles.splice(i, 1)
  }
  return !!ok
}

export async function setUserRole(u: AdminUser, role: string | null) {
  const r = await run('Could not change their role', () => adminApi.setUserRole(String(u.id), role))
  if (r) u.role = r.adminRole?.id ?? null
  return r
}

export const adminState = reactive({ loading: false, loaded: false, filling: false, error: '' })
export const overview = ref<ApiOverview | null>(null)
export const poke = ref(0)
export const fieldErrors = reactive<Record<string, string>>({})
export const rawSettings = ref<ApiSettings | null>(null)
export const SET = '•'

const rawServers = new Map<string, ApiServer>()
const rawTemplates = new Map<string, ApiTemplate>()
const rangeIds = new Map<number, string[]>()
const locationIds = new Map<string, string>()

const mins = (t: string | null | undefined) => (t ? Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60_000)) : -1)
const daysAgo = (t: string | null | undefined) => (t ? Math.max(0, (Date.now() - new Date(t).getTime()) / 864e5) : 0)
const gib = (mib: number) => Math.round((Number(mib) / 1024) * 100) / 100
const mib = (gb: number) => Math.round(Number(gb) * 1024)

function clearErrors() {
  for (const k of Object.keys(fieldErrors)) delete fieldErrors[k]
}

function fail(e: unknown, what: string) {
  if (e instanceof ApiError && e.field) fieldErrors[e.field] = e.message
  toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)
}

export async function run<T>(what: string, f: () => Promise<T>): Promise<T | null> {
  clearErrors()
  try {
    return await f()
  } catch (e) {
    fail(e, what)
    return null
  }
}

export const errorFor = (...keys: string[]) => keys.map((k) => fieldErrors[k] ?? Object.entries(fieldErrors).find(([f]) => f.startsWith(`${k}.`))?.[1]).find(Boolean) ?? ''

const nodeStatus = (n: ApiNode): NodeStatus => (n.maintenance ? 'maintenance' : !n.linked ? 'unlinked' : n.online ? 'online' : 'offline')

function ranges(list: ApiAllocation[]): PortRange[] {
  const out: PortRange[] = []
  const sorted = [...list].sort((a, b) => a.ip.localeCompare(b.ip) || (a.alias ?? '').localeCompare(b.alias ?? '') || a.port - b.port)
  for (const a of sorted) {
    const last = out.at(-1)
    if (last && last.ip === a.ip && last.alias === (a.alias ?? '') && last.to === a.port - 1) {
      last.to = a.port
      if (a.server) last.used++
      rangeIds.get(last.id)!.push(a.id)
    } else {
      const id = Number(a.id)
      out.push({ id, ip: a.ip, from: a.port, to: a.port, alias: a.alias ?? '', used: a.server ? 1 : 0 })
      rangeIds.set(id, [a.id])
    }
  }
  return out
}

function toNode(n: ApiNode, was?: AdminNode, d?: ApiNodeDetail): AdminNode {
  const h = n.host ?? null
  const firstIp = d?.allocationList[0]?.ip ?? was?.ip ?? ''
  return {
    id: n.id,
    name: n.name,
    location: n.location?.short ?? '',
    fqdn: n.fqdn,
    ip: firstIp,
    status: d ? (d.maintenance ? 'maintenance' : !d.linked ? 'unlinked' : d.status === 'online' ? 'online' : 'offline') : nodeStatus(n),
    daemon: n.version ?? '',
    heartbeat: n.lastSeenAt ? Math.round((Date.now() - new Date(n.lastSeenAt).getTime()) / 1000) : -1,
    cpuModel: h?.cpu?.model ?? h?.arch ?? '',
    cores: n.cpuThreads ?? h?.cpu?.threads ?? n.reported?.cpuThreads ?? 0,
    memory: gib(n.memoryMiB),
    disk: gib(n.diskMiB),
    os: h?.os ?? '',
    kernel: h?.kernel ?? '',
    mem: gib(n.used.memoryMiB),
    diskUsed: gib(n.used.diskMiB),
    ports: d ? ranges(d.allocationList) : (was?.ports ?? []),
    overMem: n.memoryOver,
    overDisk: n.diskOver,
    public: n.public,
    apiUrl: n.apiUrl,
    linked: n.linked,
    lastSeen: n.lastSeenAt,
    serverCount: n.servers,
    portTotal: n.allocations.total,
    portUsed: n.allocations.used,
    host: h,
    offlineSince: n.offlineSince ?? null,
    waiting: n.waiting ?? 0,
    runtimeDown: n.containerRuntime === false,
  }
}

function toUser(u: ApiUser): AdminUser {
  return {
    id: Number(u.id),
    name: u.username,
    display: u.name && u.name !== u.username ? u.name : '',
    email: u.email,
    role: u.admin ? 'admin' : (u.adminRole?.id ?? null),
    status: u.status,
    twofa: u.twoFactor,
    passkeys: u.passkeys,
    joined: daysAgo(u.createdAt),
    seen: mins(u.lastSeenAt),
    via: (['discord', 'github', 'google'] as const).find((p) => u.oauth.includes(p)),
    owns: u.servers,
    reason: u.suspendedReason ?? '',
  }
}

function toServer(s: ApiServer): AdminServer {
  rawServers.set(s.id, s)
  const port = Number(s.address.split(':').pop()) || 0
  const t = rawTemplates.get(s.template.id)
  return {
    id: s.id,
    name: s.name,
    owner: Number(s.owner.id),
    node: s.node.id,
    game: s.game as GameId,
    software: s.software,
    version: s.version,
    status: statusFrom(s.status, s.live?.power),
    memory: gib(s.limits.memoryMiB),
    cpu: s.limits.cpuPct,
    disk: gib(s.limits.diskMiB),
    memUsed: gib(s.live?.memMiB ?? 0),
    cpuUsed: Math.round(s.live?.cpuPct ?? 0),
    diskUsed: gib(s.live?.diskMiB ?? 0),
    players: s.live?.players ?? null,
    port,
    ports: port ? [port] : [],
    databases: s.limits.databases,
    backups: s.limits.backups,
    created: Math.floor(daysAgo(s.createdAt)),
    image: t?.images.find((i) => i.image === s.image)?.label ?? s.image,
    startup: s.startup,
    uuid: s.uuid,
    template: s.template.id,
    swap: s.limits.swapMiB,
    portLimit: s.limits.ports,
    address: s.address,
    rawStatus: s.status,
    ownerName: s.owner.username,
    nodeName: s.node.name,
    templateName: s.template.name,
    externalId: s.externalId ?? '',
    waiting: !!s.sync?.waiting,
  }
}

function toTemplate(t: ApiTemplate): Template {
  rawTemplates.set(t.id, t)
  return {
    id: t.id,
    game: t.game as GameId,
    software: t.software,
    name: t.name,
    desc: t.description,
    author: t.author,
    source: t.imported ? 'imported' : 'built-in',
    updated: Math.floor(daysAgo(t.updatedAt)),
    images: t.images.map((i) => ({ ...i })),
    startup: t.startup,
    stop: t.stop,
    done: doneIn(t.configStartup),
    vars: t.variables.map((v) => ({ name: v.name, env: v.env, desc: v.description, value: v.defaultValue, rules: v.rules, visible: v.userViewable, editable: v.userEditable })),
    installImage: t.installImage ?? '',
    install: t.installScript ?? '',
    parsers: parsersIn(t.configFiles),
    features: [...t.features],
    servers: t.servers,
  }
}

export function templateBody(t: Template) {
  const raw = rawTemplates.get(t.id)
  return {
    game: t.game,
    software: t.software,
    name: t.name,
    description: t.desc,
    author: t.author,
    images: t.images.filter((i) => i.image.trim()).map((i) => ({ label: i.label.trim() || i.image.trim(), image: i.image.trim() })),
    startup: t.startup,
    stop: t.stop,
    configFiles: parsersOut(t.parsers),
    configStartup: doneOut(t.done, raw?.configStartup),
    configLogs: raw?.configLogs ?? {},
    installImage: t.installImage,
    installEntrypoint: raw?.installEntrypoint ?? 'ash',
    installScript: t.install,
    features: t.features,
    fileDenylist: raw?.fileDenylist ?? [],
    variables: t.vars.map((v) => ({ env: v.env, name: v.name, description: v.desc, defaultValue: v.value, rules: v.rules, userViewable: v.visible, userEditable: v.editable })),
  }
}

const toLocation = (l: ApiLocation): Location => {
  locationIds.set(l.short, l.id)
  return { id: l.short, name: l.name, country: l.country, code: l.short.slice(0, 2).toUpperCase(), note: l.note }
}

const toDbHost = (h: ApiDbHost): DbHost => ({ id: Number(h.id), name: h.name, host: h.host, port: h.port, user: h.username, node: h.nodeId, databases: h.databases, max: h.maxDatabases ?? 0, engine: 'MySQL' })

const toMount = (m: ApiMount): Mount => ({ id: Number(m.id), name: m.name, desc: m.description, source: m.source, target: m.target, readOnly: m.readOnly, userMountable: m.userMountable, nodes: [...m.nodes], templates: [...m.templates] })

const cfg = (c: Record<string, unknown>, k: string) => (typeof c[k] === 'string' || typeof c[k] === 'number' ? String(c[k]) : '')

const toStorage = (d: ApiDestination): Storage => ({
  id: d.id,
  name: d.name,
  kind: d.kind,
  bucket: cfg(d.config, 'bucket'),
  region: cfg(d.config, 'region'),
  endpoint: cfg(d.config, 'endpoint'),
  keyId: cfg(d.config, 'keyId') || cfg(d.config, 'accessKeyId'),
  sealed: keySaved(d),
  keepDaily: Number(d.config.keepDaily ?? 0),
  keepWeekly: Number(d.config.keepWeekly ?? 0),
  keepMonthly: Number(d.config.keepMonthly ?? 0),
  maxPerServer: Number(d.config.maxPerServer ?? 0),
  isDefault: d.isDefault,
  backups: d.backups,
  prefix: cfg(d.config, 'prefix'),
  pathStyle: typeof d.config.pathStyle === 'boolean' ? d.config.pathStyle : undefined,
  privateNetwork: d.config.privateNetwork === true,
  nodes: [...(d.nodes ?? [])],
  failing: d.failing ?? null,
})

function applySettings(s: ApiSettings) {
  rawSettings.value = s
  const mark = (x: Secret) => (x.set ? SET : '')
  Object.assign(settings, {
    name: s.general.name,
    url: s.general.url,
    theme: s.branding.theme,
    logo: s.branding.logo,
    favicon: s.branding.favicon,
    signups: s.registration,
  })
  Object.assign(settings.mail, { provider: s.mail.provider, from: s.mail.from, replyTo: s.mail.replyTo, host: s.mail.host, port: s.mail.port, user: s.mail.user, secure: s.mail.secure, password: mark(s.mail.password), passwordSealed: s.mail.password.set, key: mark(s.mail.key), sealed: s.mail.key.set })
  for (const p of ['discord', 'github', 'google'] as const) Object.assign(settings.oauth[p], { on: s.oauth[p].enabled, id: s.oauth[p].clientId, secret: mark(s.oauth[p].secret), sealed: s.oauth[p].secret.set })
  Object.assign(settings.captcha, { on: s.captcha.enabled, site: s.captcha.siteKey, secret: mark(s.captcha.secret), sealed: s.captcha.secret.set })
}

const secretOut = (v: string) => (v === SET ? { set: true } : v === '' ? null : v)

export function settingsBody() {
  const s = settings
  return {
    general: { name: s.name, url: s.url },
    branding: { logo: s.logo, favicon: s.favicon, theme: s.theme },
    mail: { provider: s.mail.provider, from: s.mail.from, replyTo: s.mail.replyTo, host: s.mail.host, port: s.mail.port, user: s.mail.user, secure: s.mail.secure, password: secretOut(s.mail.password), key: secretOut(s.mail.key) },
    registration: s.signups,
    oauth: Object.fromEntries((['discord', 'github', 'google'] as const).map((p) => [p, { enabled: s.oauth[p].on, clientId: s.oauth[p].id, secret: secretOut(s.oauth[p].secret) }])),
    captcha: { enabled: s.captcha.on, siteKey: s.captcha.site, secret: secretOut(s.captcha.secret) },
  }
}

function replace<T>(arr: T[], next: T[]) {
  arr.splice(0, arr.length, ...next)
}

const WIDTH = 6

export async function loadNodes() {
  const list = await adminApi.nodes()
  mergeById(
    nodes,
    list.map((n) => {
      const was = nodes.find((x) => x.id === n.id)
      const next = toNode(n, was)
      return was ? { ...next, daemon: next.daemon || was.daemon } : next
    }),
  )
}

export async function loadNodeDetails() {
  const ids = nodes.map((n) => n.id)
  await Promise.all(
    Array.from({ length: Math.min(WIDTH, ids.length) }, async () => {
      for (let id = ids.shift(); id; id = ids.shift()) await refreshNode(id)
    }),
  )
}

export async function refreshNode(id: string) {
  try {
    const d = await adminApi.node(id)
    const was = nodes.find((x) => x.id === id)
    const next = toNode(d, was, d)
    if (was) Object.assign(was, next)
    else nodes.push(next)
    return d
  } catch {
    return null
  }
}

let pageSize = 500

async function pages<T>(read: (cursor: string | undefined, limit: number) => Promise<Page<T>>, each: (items: T[], first: boolean) => void) {
  let cursor: string | undefined
  let first = true
  for (;;) {
    let p: Page<T>
    try {
      p = await read(cursor, pageSize)
    } catch (e) {
      if (pageSize === 100 || !(e instanceof ApiError) || e.field !== 'limit') throw e
      pageSize = 100
      continue
    }
    each(p.items, first)
    first = false
    if (!p.next) return
    cursor = p.next
  }
}

let reads = 0

async function fill<A extends { id: string }, T extends { id: string | number }>(list: T[], read: (cursor: string | undefined, limit: number) => Promise<Page<A>>, to: (a: A) => T, whole: boolean) {
  const all: T[] = []
  const seen = new Set<string | number>()
  reads++
  adminState.filling = true
  let shown: (() => void) | undefined
  const firstPage = new Promise<void>((done) => (shown = done))
  const work = pages(read, (items, first) => {
    for (const x of items.map(to)) if (!seen.has(x.id)) (seen.add(x.id), all.push(x))
    if (!whole && (first || all.length > list.length)) mergeById(list, all)
    shown!()
  })
    .then(() => mergeById(list, all))
    .finally(() => {
      reads--
      adminState.filling = reads > 0
    })
  if (whole) return work
  await Promise.race([work, firstPage])
  work.catch((e) => fail(e, 'Could not load the whole list'))
}

export const loadUsers = () => fill(users, (cursor, limit) => adminApi.users({ cursor, limit }), toUser, users.length > 0)

export const loadServers = () => fill(servers, (cursor, limit) => adminApi.servers({ cursor, limit, live: 1 }), toServer, servers.length > 0)

export async function loadOverview() {
  overview.value = await adminApi.overview()
}

export async function loadTemplates() {
  replace(templates, (await adminApi.templates()).map(toTemplate))
}

const syncers: (() => void)[] = []

function listSync<T, R>(arr: T[], put: (list: T[]) => Promise<R[]>, from: (r: R) => T, what: string) {
  let last = JSON.stringify(arr)
  let timer: ReturnType<typeof setTimeout> | undefined
  const mark = () => (last = JSON.stringify(arr))
  syncers.push(mark)
  watch(
    arr,
    () => {
      if (JSON.stringify(arr) === last) return
      clearTimeout(timer)
      timer = setTimeout(async () => {
        clearErrors()
        try {
          const next = (await put(arr)).map(from)
          last = JSON.stringify(next)
          replace(arr, next)
        } catch (e) {
          fail(e, what)
          await reload().catch(() => {})
        }
      }, 350)
    },
    { deep: true },
  )
}

const locationsOut = (list: Location[]) => list.map((l) => ({ id: locationIds.get(l.id) ?? null, short: l.id, name: l.name, country: l.country, note: l.note }))
const known = (arr: { id: number }[], id: number) => id < 1e12

const dbHostsOut = (list: DbHost[]) =>
  list.map((h) => ({ id: known(list, h.id) ? String(h.id) : null, name: h.name, host: h.host, port: h.port, username: h.user, password: h.password ? h.password : { set: true }, nodeId: h.node, maxDatabases: h.max || null }))

const mountsOut = (list: Mount[]) => list.map((m) => ({ id: known(list, m.id) ? String(m.id) : null, name: m.name, description: m.desc, source: m.source, target: m.target, readOnly: m.readOnly, userMountable: m.userMountable, nodes: m.nodes.filter((n) => /^\d+$/.test(n)), templates: m.templates.filter((t) => /^\d+$/.test(t)) }))

const storagesOut = (list: Storage[]) =>
  list.map((s) => {
    const keep = { keepDaily: s.keepDaily || 0, keepWeekly: s.keepWeekly || 0, keepMonthly: s.keepMonthly || 0, maxPerServer: s.maxPerServer || 0 }
    const config = s.kind === 'local' ? keep : { ...cloudConfig({ kind: s.kind, bucket: s.bucket, region: s.region, endpoint: s.endpoint, prefix: s.prefix ?? '', keyId: s.keyId, secret: s.secret ?? '', pathStyle: s.pathStyle, privateNetwork: s.privateNetwork }), ...keep }
    return { id: /^\d+$/.test(s.id) ? s.id : null, name: s.name, kind: s.kind, isDefault: !!s.isDefault, nodes: s.isDefault ? [] : (s.nodes ?? []), config }
  })

async function loadLocations() {
  replace(locations, (await adminApi.locations()).map(toLocation))
}

async function loadResources() {
  const [hosts, dest, mnt] = await Promise.all([adminApi.dbHosts(), adminApi.destinations(), adminApi.mounts()])
  replace(dbHosts, hosts.map(toDbHost))
  replace(storages, dest.map(toStorage))
  replace(mounts, mnt.map(toMount))
}

const syncing = new Set<string>()

function syncLocations() {
  if (syncing.has('locations')) return
  syncing.add('locations')
  listSync(locations, (l) => adminApi.saveLocations(locationsOut(l)), toLocation, 'Could not save the locations')
}

function syncResources() {
  if (syncing.has('resources')) return
  syncing.add('resources')
  listSync(dbHosts, (l) => adminApi.saveDbHosts(dbHostsOut(l)), toDbHost, 'Could not save the database hosts')
  listSync(mounts, (l) => adminApi.saveMounts(mountsOut(l)), toMount, 'Could not save the mounts')
}

async function reload() {
  const done = await Promise.allSettled([canAdmin('admin.nodes') ? loadLocations().then(syncLocations) : null, canAdmin('admin.resources') ? loadResources().then(syncResources) : null])
  syncers.forEach((m) => m())
  const failed = done.find((d) => d.status === 'rejected')
  if (failed) throw (failed as PromiseRejectedResult).reason
}

export async function loadAdmin() {
  adminState.loading = true
  adminState.error = ''
  const part = (perm: AdminPermission | 'admin', what: string, load: () => Promise<unknown>) => (canAdmin(perm) ? load().catch((e) => Promise.reject(Object.assign(e as Error, { what }))) : Promise.resolve())
  const templatesIn = part('admin.templates', 'Templates', loadTemplates)
  const done = await Promise.allSettled([
    part('admin.overview', 'The overview', loadOverview),
    part('admin.settings', 'Settings', () => adminApi.settings().then(applySettings)),
    reload(),
    templatesIn,
    part('admin.nodes', 'Nodes', loadNodes),
    part('admin.users', 'People', loadUsers),
    part('admin', 'Roles', loadRoles),
    templatesIn.catch(() => {}).then(() => part('admin.servers', 'Servers', loadServers)),
    part('admin', 'Updates', loadUpdates),
  ])
  const failed = done.flatMap((d) => (d.status === 'rejected' ? [d.reason as Error & { what?: string }] : []))
  adminState.loaded = true
  adminState.loading = false
  if (canAdmin('admin.nodes')) loadNodeDetails().catch(() => {})
  if (!failed.length) return
  adminState.error = message(failed[0])
  const what = failed.map((f) => f.what).filter(Boolean)
  toast({ title: what.length === 1 ? `${what[0]} did not load` : 'Some of the admin area did not load', body: message(failed[0]), tone: 'bad' }, 6000)
}

export async function createUser(f: { username: string; email: string; name?: string; admin?: boolean; password?: string }) {
  const r = await run('Could not add them', () => adminApi.createUser(f))
  if (!r) return null
  const u = toUser(r.user)
  users.unshift(u)
  return { user: u, invite: r.invite }
}

export async function updateUser(u: AdminUser, b: Parameters<typeof adminApi.updateUser>[1]) {
  const r = await run(`Could not save ${u.name}`, () => adminApi.updateUser(String(u.id), b))
  if (r) Object.assign(u, toUser(r))
  return !!r
}

export async function resetTwoFactor(u: AdminUser) {
  const r = await run(`Could not reset two-factor for ${u.name}`, () => adminApi.resetTwoFactor(String(u.id)))
  if (r) Object.assign(u, toUser(r))
  return !!r
}

export async function endSessions(u: AdminUser) {
  return run(`Could not sign ${u.name} out`, () => adminApi.endSessions(String(u.id)))
}

export async function deleteUser(u: AdminUser, transferTo?: number) {
  const ok = await run(`Could not delete ${u.name}`, () => adminApi.deleteUser(String(u.id), transferTo ? String(transferTo) : undefined).then(() => true))
  if (!ok) return false
  const i = users.indexOf(u)
  if (i >= 0) users.splice(i, 1)
  if (transferTo) servers.filter((s) => s.owner === u.id).forEach((s) => (s.owner = transferTo))
  return true
}

export function putServer(r: ApiServer) {
  const { memUsed, cpuUsed, diskUsed, players, ...next } = toServer(r)
  const s = servers.find((x) => x.id === r.id)
  if (s) Object.assign(s, next)
  poke.value++
  return next
}

export const createServer = (b: CreateServerBody) => run('Could not create the server', () => adminApi.createServer(b))

export async function updateServer(s: AdminServer, b: Parameters<typeof adminApi.updateServer>[1]) {
  const r = await run(`Could not save ${s.name}`, () => adminApi.updateServer(s.id, b))
  if (!r) return null
  putServer(r)
  if (r.synced === false) toast({ title: 'Saved, waiting for the node', body: 'The panel sends it as soon as the node answers.', tone: 'info' }, 5200)
  return r
}

export const limitsBody = (memory: number, cpu: number, disk: number) => ({ memoryMiB: mib(memory), cpuPct: Math.round(cpu), diskMiB: mib(disk) })

export async function suspendServer(s: AdminServer, on: boolean, reason?: string) {
  const r = await run(on ? `Could not suspend ${s.name}` : `Could not unsuspend ${s.name}`, () => adminApi.suspendServer(s.id, on, reason))
  if (!r) return false
  putServer(r)
  if (r.synced === false) toast({ title: on ? 'Suspended in the panel' : 'Unsuspended in the panel', body: 'The node does not answer right now. The panel sends it as soon as it does.', tone: 'info' }, 5200)
  return true
}

export async function transferServer(s: AdminServer, node: string) {
  const r = await run(`Could not move ${s.name}`, () => adminApi.transferServer(s.id, node))
  if (!r) return null
  s.status = 'moving'
  poke.value++
  return r
}

export async function createNode(b: Parameters<typeof adminApi.createNode>[0]) {
  const r = await run('Could not add the node', () => adminApi.createNode(b))
  if (!r) return null
  const n = toNode(r)
  nodes.push(n)
  return n
}

export async function enrolToken(node?: string) {
  return run('Could not make a token', () => adminApi.enrolToken(node))
}

export async function updateNode(n: AdminNode, b: Parameters<typeof adminApi.updateNode>[1]) {
  const r = await run(`Could not save ${n.name}`, () => adminApi.updateNode(n.id, b))
  if (!r) return false
  await refreshNode(n.id)
  return true
}

export async function addPorts(n: AdminNode, ip: string, list: { from: number; to: number }[], alias: string) {
  const ports = list.map((r) => (r.from === r.to ? String(r.from) : `${r.from}-${r.to}`)).join(',')
  const r = await run('Could not add the ports', () => adminApi.addAllocations(n.id, { ip, ports, alias: alias || undefined }))
  if (!r) return null
  await refreshNode(n.id)
  return r
}

export async function removeRange(n: AdminNode, r: PortRange) {
  const ids = rangeIds.get(r.id) ?? []
  clearErrors()
  let done = 0
  for (const id of ids) {
    try {
      await adminApi.removeAllocation(n.id, id)
      done++
    } catch (e) {
      fail(e, done ? `Removed ${done} of ${ids.length} ports` : 'Could not remove the ports')
      break
    }
  }
  await refreshNode(n.id)
  return done === ids.length
}

export async function saveTemplate(t: Template, isNew: boolean) {
  const body = templateBody(t)
  const r = await run(`Could not save ${t.name}`, () => (isNew ? adminApi.createTemplate(body) : adminApi.updateTemplate(t.id, body)))
  if (!r) return null
  const next = toTemplate(r)
  const was = templates.find((x) => x.id === (isNew ? r.id : t.id))
  if (was) Object.assign(was, next)
  else templates.push(next)
  return next
}

export async function deleteTemplate(t: Template) {
  const ok = await run(`Could not delete ${t.name}`, () => adminApi.deleteTemplate(t.id).then(() => true))
  if (!ok) return false
  const i = templates.indexOf(t)
  if (i >= 0) templates.splice(i, 1)
  return true
}

export async function importEgg(egg: unknown, opts: { game?: string; software?: string; replace?: string } = {}) {
  const r = await run('Could not import the egg', () => adminApi.importTemplate(egg, opts))
  if (!r) return null
  const next = toTemplate(r)
  const was = templates.find((x) => x.id === r.id)
  if (was) Object.assign(was, next)
  else templates.push(next)
  return next
}

export async function saveSettings() {
  const r = await run('Could not save the settings', () => adminApi.saveSettings(settingsBody()))
  if (!r) return false
  applySettings(r)
  return true
}

export async function saveSetting(b: Record<string, unknown>) {
  const r = await run('Could not save the settings', () => adminApi.saveSettings(b))
  if (!r) return false
  applySettings(r)
  return true
}

export async function mailTest(to?: string) {
  return run('The test mail did not go out', () => adminApi.mailTest(to))
}

export async function reinstallServer(s: AdminServer) {
  const ok = await run(`Could not reinstall ${s.name}`, () => api.post(`/servers/${enc(s.id)}/reinstall`, {}).then(() => true))
  if (ok) {
    s.status = 'installing'
    poke.value++
  }
  return !!ok
}

export async function deleteNode(n: AdminNode, force = false): Promise<boolean | string> {
  let warning = ''
  const ok = await run(`Could not remove ${n.name}`, () =>
    adminApi.deleteNode(n.id, force).then(
      () => true,
      (e) => {
        if (!(e instanceof ApiError) || e.code !== 'only_backups') throw e
        warning = e.message
        return false
      },
    ),
  )
  if (warning) return warning
  if (!ok) return false
  const i = nodes.indexOf(n)
  if (i >= 0) nodes.splice(i, 1)
  return true
}

export async function deleteServer(s: AdminServer) {
  const ok = await run(`Could not delete ${s.name}`, () => api.del(`/servers/${enc(s.id)}`, {}).then(() => true))
  if (!ok) return false
  const i = servers.indexOf(s)
  if (i >= 0) servers.splice(i, 1)
  return true
}

export async function sendReset(u: AdminUser, title: string) {
  const r = await run('Could not send the link', () => api.post<{ ok: boolean; message: string }>('/auth/forgot', { email: u.email }))
  if (r) toast({ title, body: u.email })
}

export const locationIdOf = (short: string) => (short ? (locationIds.get(short) ?? null) : null)

export async function saveStorages() {
  const r = await run('Could not save backup storage', () => adminApi.saveDestinations(storagesOut(storages)))
  if (!r) return false
  replace(storages, r.map(toStorage))
  return true
}
