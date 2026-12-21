import { computed, reactive } from 'vue'
import type { GameId } from '../app/games'

function firstBy<T, K>(list: T[], key: (t: T) => K) {
  const out = new Map<K, T>()
  for (const t of list) {
    const k = key(t)
    if (!out.has(k)) out.set(k, t)
  }
  return out
}

function groupBy<T, K>(list: T[], key: (t: T) => K) {
  const out = new Map<K, T[]>()
  for (const t of list) {
    const k = key(t)
    const g = out.get(k)
    if (g) g.push(t)
    else out.set(k, [t])
  }
  return out
}

export type Location = { id: string; name: string; country: string; code: string; note: string }

export const locations = reactive<Location[]>([])

export type NodeStatus = 'online' | 'offline' | 'draining' | 'updating' | 'unlinked' | 'maintenance'
export type PortRange = { id: number; ip: string; from: number; to: number; alias: string; used: number }

export type AdminNode = {
  id: string
  name: string
  location: string
  fqdn: string
  ip: string
  status: NodeStatus
  daemon: string
  heartbeat: number
  cpuModel: string
  cores: number
  memory: number
  disk: number
  os: string
  kernel: string
  mem: number
  diskUsed: number
  ports: PortRange[]
  overMem: number
  overDisk: number
  public: boolean
  apiUrl?: string | null
  linked?: boolean
  lastSeen?: string | null
  serverCount?: number
}

export const nodes = reactive<AdminNode[]>([])

const nodesById = computed(() => firstBy(nodes, (n) => n.id))
export const nodeOf = (id?: string) => nodesById.value.get(id!)
export const locationOf = (id?: string) => locations.find((l) => l.id === id)
export const memPct = (n: AdminNode) => (n.memory ? Math.round((n.mem / n.memory) * 100) : 0)
export const diskPct = (n: AdminNode) => (n.disk ? Math.round((n.diskUsed / n.disk) * 100) : 0)
export const portCount = (n: AdminNode) => n.ports.reduce((a, r) => a + r.to - r.from + 1, 0)
export const portsUsed = (n: AdminNode) => n.ports.reduce((a, r) => a + r.used, 0)

export type AdminRole = { id: string; name: string; desc: string; perms: string[]; locked?: boolean; members?: number }

export type PermGroup = { id: string; label: string; perms: { id: string; label: string; hint: string }[] }

export const adminPermGroups: PermGroup[] = [
  { id: 'overview', label: 'Overview', perms: [{ id: 'admin.overview', label: 'See the overview', hint: 'Counts, node health and recent changes' }] },
  { id: 'users', label: 'People', perms: [{ id: 'admin.users', label: 'Manage users', hint: 'Create, edit and suspend people without a role' }] },
  { id: 'servers', label: 'Servers', perms: [{ id: 'admin.servers', label: 'Manage servers', hint: 'Limits, owners, suspend and move' }] },
  { id: 'nodes', label: 'Nodes', perms: [{ id: 'admin.nodes', label: 'Manage nodes', hint: 'Nodes, ports and locations' }] },
  { id: 'templates', label: 'Templates', perms: [{ id: 'admin.templates', label: 'Manage templates', hint: 'Edit and import eggs' }] },
  { id: 'resources', label: 'Resources', perms: [{ id: 'admin.resources', label: 'Shared resources', hint: 'Database hosts, backup storage and mounts' }] },
  { id: 'settings', label: 'Settings', perms: [{ id: 'admin.settings', label: 'Panel settings', hint: 'Name, branding, sign-in buttons and email' }] },
  { id: 'audit', label: 'Audit log', perms: [{ id: 'admin.audit', label: 'Read and export the audit log', hint: 'Everything staff have done' }] },
]

export const allAdminPerms = adminPermGroups.flatMap((g) => g.perms.map((p) => p.id))

export const roles = reactive<AdminRole[]>([])

export type UserStatus = 'active' | 'suspended' | 'invited'
export type Provider = 'discord' | 'github' | 'google'

export type AdminUser = {
  id: number
  name: string
  display: string
  email: string
  role: string | null
  status: UserStatus
  twofa: boolean
  passkeys: number
  joined: number
  seen: number
  via?: Provider
  owns?: number
  reason?: string
}

export const users = reactive<AdminUser[]>([])

const usersById = computed(() => firstBy(users, (u) => u.id))
export const userOf = (id?: number) => usersById.value.get(id!)
export const userByName = (n?: string) => users.find((u) => u.name === n)
export const roleOf = (id?: string | null) => roles.find((r) => r.id === id)

export type ServerStatus = 'running' | 'offline' | 'starting' | 'installing' | 'suspended' | 'crashed' | 'moving'

export type AdminServer = {
  id: string
  name: string
  owner: number
  node: string
  game: GameId
  software: string
  version: string
  status: ServerStatus
  memory: number
  cpu: number
  disk: number
  memUsed: number
  cpuUsed: number
  diskUsed: number
  port: number
  ports: number[]
  databases: number
  backups: number
  created: number
  image: string
  startup: string
  uuid: string
  template?: string
  swap?: number
  portLimit?: number
  address?: string
  rawStatus?: string | null
}

export const servers = reactive<AdminServer[]>([])

const serversById = computed(() => firstBy(servers, (s) => s.id))
const serversByNode = computed(() => groupBy(servers, (s) => s.node))
const serversByOwner = computed(() => groupBy(servers, (s) => s.owner))
export const serverOf = (id?: string) => serversById.value.get(id!)
export const serversOn = (node: string) => serversByNode.value.get(node) ?? []
export const serversOf = (user: number) => serversByOwner.value.get(user) ?? []

export type TemplateVar = { name: string; env: string; desc: string; value: string; rules: string; visible: boolean; editable: boolean }
export type Parser = { file: string; parser: 'properties' | 'yaml' | 'json' | 'ini' | 'file'; find: [string, string][] }

export type Template = {
  id: string
  game: GameId
  software: string
  name: string
  desc: string
  author: string
  source: 'built-in' | 'imported'
  updated: number
  images: { label: string; image: string }[]
  startup: string
  stop: string
  done: string
  vars: TemplateVar[]
  installImage: string
  install: string
  parsers: Parser[]
  features: string[]
  servers?: number
}

export const templates = reactive<Template[]>([])

export const templateOf = (id?: string) => templates.find((t) => t.id === id)
export const serversUsing = (t: Template) => servers.filter((s) => (s.template ? s.template === t.id : s.software === t.software))

export type DbHost = { id: number; name: string; host: string; port: number; user: string; node: string | null; databases: number; max: number; engine: string; password?: string }

export const dbHosts = reactive<DbHost[]>([])

export type Mount = { id: number; name: string; desc: string; source: string; target: string; readOnly: boolean; userMountable: boolean; nodes: string[]; templates: string[] }

export const mounts = reactive<Mount[]>([])

export type StorageKind = 'local' | 's3' | 'b2'
export type Storage = { id: string; name: string; kind: StorageKind; bucket: string; region: string; endpoint: string; keyId: string; sealed: boolean; keepDaily: number; keepWeekly: number; keepMonthly: number; maxPerServer: number; secret?: string; isDefault?: boolean; backups?: number; prefix?: string; pathStyle?: boolean; privateNetwork?: boolean; nodes?: string[]; failing?: { since: string; error: string } | null }

export const storages = reactive<Storage[]>([])

export type AuditKind = 'nodes' | 'servers' | 'users' | 'templates' | 'settings' | 'auth' | 'updates'
export type Audit = { id: number; at: number; who: string; kind: AuditKind; text: string; target?: string; ip?: string; meta?: [string, string][]; danger?: boolean }

export const audit = reactive<Audit[]>([])

export type Problem = { id: number; tone: 'bad' | 'warn'; kind: 'crash' | 'node' | 'backup' | 'disk' | 'update'; title: string; body: string; ago: number; to: string }

export const problems = reactive<Problem[]>([])

export const settings = reactive({
  name: '',
  url: '',
  theme: 'system' as 'light' | 'dark' | 'system',
  logo: '',
  favicon: '',
  oauth: {
    discord: { on: false, id: '', secret: '', sealed: false },
    github: { on: false, id: '', secret: '', sealed: false },
    google: { on: false, id: '', secret: '', sealed: false },
  },
  signups: 'off' as 'open' | 'invite' | 'off',
  mail: { provider: 'smtp' as 'smtp' | 'resend', from: '', replyTo: '', host: '', port: 587, user: '', secure: 'starttls', password: '', passwordSealed: false, key: '', sealed: false },
  captcha: { on: false, site: '', secret: '', sealed: false },
})
