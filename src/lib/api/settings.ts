import { reactive } from 'vue'
import { currentId, serverById } from '../app/data'
import { toast } from '../toast'
import { api, ApiError, message, nodeDown, titleFor } from './client'
import { ownerPermissions, permissions, type Allocation, type CustomDomain, type Deploy, type DnsRecord, type GitRepo, type Invite, type Losses, type Member, type Server, type SftpDetails, type TemplateChoice } from './contract'
import { user } from './session'

const s = (id = currentId.value) => `/servers/${encodeURIComponent(id)}`

export type StartupVar = { env: string; name: string; description: string; value: string; default: string; rules: string; required: boolean; editable: boolean }
export type Startup = { startup: string; templateStartup: string; image: string; images: { label: string; image: string }[]; memoryMiB: number; variables: StartupVar[] }
export type Network = { primary: Allocation | null; allocations: Allocation[]; limit: number; used: number; subdomain: { name: string; zone: string; address: string; records: DnsRecord[]; state?: string; error?: string | null } | null; zones: string[]; domains: CustomDomain[]; domainLimit: number }
export type Db = { id: string; name: string; username: string; host: string; port: number; hostName: string; remote: string; password: string | null; ready?: boolean; message?: string | null; sizeBytes?: number | null }
export type Dbs = { items: Db[]; limit: number; used: number; prefix: string; canViewPassword: boolean; available?: boolean }
export type People = { owner: { id: string; username: string; email: string } | null; members: Member[]; invites: Invite[] }
export type Secret = { key: string; label: string; set: boolean; updatedAt: string | null; variable: string | null }
export type SecretKey = 'gslt' | 'cfx_license' | 'rcon_password' | 'rustmaps_key' | 'companion_token' | 'steam_web_key' | 'curseforge_key'
export type StateKey = 'geyser' | 'steam' | 'cfx' | 'workshop' | 'rust' | 'performance'
export type StateSaved = { key: string; value: Record<string, unknown>; variables?: string[]; applied?: Record<string, string | null>; synced?: boolean }
export type SplitLimits = { memoryMiB: number; diskMiB: number; cpuPct: number; databases: number; backups: number; ports: number }
export type SplitChild = { id: string; uuid: string; name: string; game: string; software: string; status: string; limits: SplitLimits }
export type HostKey = { fingerprint: string; kind: string }
export type HostSource = { protocol: 'sftp' | 'ftp' | 'ftps'; host: string; port: number; username: string; secret: string; keyAuth: boolean; path: string; hostKey?: string; hostKeyKind?: string }
export type HostFile = { name: string; size: number; kind: 'file' | 'directory' }
export type HostLook = { ok: true; kind: 'remote'; path: string; files: HostFile[] } | { ok: false; kind: 'host-key'; hostKey: HostKey; trusted: string | null }
export type ImportRun = { id: string; url: string | null; source: string | null; overwrite: boolean; filesDone: number | null; filesSkipped: number | null; profile: string | null; targetDir: string; status: string; bytesDone: number; bytesTotal: number | null; error: string | null; startedAt: string | null; finishedAt: string | null }
export type Repo = GitRepo & { lastDeploy?: Deploy | null }

const calls = (s: (id?: string) => string) => ({
  rename: (b: { name?: string; description?: string; icon?: string | null; crashRestart?: boolean }) => api.patch<{ name: string; description: string; icon: string | null; crashRestart?: boolean; synced?: boolean; serverIcon?: { written: boolean; reason: string | null } | null }>(`${s()}/settings`, b),
  startup: () => api.get<Startup>(`${s()}/startup`),
  variables: (variables: Record<string, string>) => api.put<{ variables: StartupVar[]; synced?: boolean }>(`${s()}/startup/variables`, { variables }),
  image: (image: string) => api.put<{ image: string; label: string; synced?: boolean }>(`${s()}/startup/image`, { image }),
  reinstall: (stop = false) => api.post<{ status: string | null; task?: string }>(`${s()}/reinstall`, stop ? { stop } : undefined),
  stopInstall: (id?: string) => api.post<unknown>(`${s(id)}/install/abort`),
  network: () => api.get<Network>(`${s()}/network`),
  addPort: (b: { port?: number; note?: string; variable?: string }) => api.post<Allocation>(`${s()}/network/ports`, b),
  editPort: (port: string, b: { note?: string; primary?: true }) => api.patch<Allocation>(`${s()}/network/ports/${port}`, b),
  removePort: (port: string) => api.del<void>(`${s()}/network/ports/${port}`),
  subdomain: (name: string | null, zone?: string) => api.put<{ subdomain: Network['subdomain'] }>(`${s()}/network/subdomain`, { name, zone }),
  addDomain: (b: { domain: string; kind: 'game' | 'web'; port: number }) => api.post<CustomDomain>(`${s()}/network/domains`, b),
  verifyDomain: (id: string) => api.post<CustomDomain>(`${s()}/network/domains/${id}/verify`),
  removeDomain: (id: string) => api.del<void>(`${s()}/network/domains/${id}`),
  databases: () => api.get<Dbs>(`${s()}/databases`),
  createDb: (name: string, remote: string) => api.post<Db>(`${s()}/databases`, { name, remote }),
  rotateDb: (id: string) => api.post<Db>(`${s()}/databases/${id}/rotate`),
  removeDb: (id: string) => api.del<void>(`${s()}/databases/${id}`),
  people: () => api.get<People>(`${s()}/people`),
  invite: (email: string, perms: string[]) => api.post<{ invite: Invite; mailed: boolean }>(`${s()}/people`, { email, permissions: perms }),
  editMember: (id: string, perms: string[]) => api.put<{ member: Member }>(`${s()}/people/${id}`, { permissions: perms }),
  removeMember: (ref: string) => api.del<void>(`${s()}/people/${encodeURIComponent(ref)}`),
  sftp: () => api.get<SftpDetails>(`${s()}/sftp`),
  secrets: () => api.get<{ items: Secret[] }>(`${s()}/secrets`),
  setSecret: (key: SecretKey, value: string) => api.put<Secret>(`${s()}/secrets/${key}`, { value }),
  clearSecret: (key: SecretKey) => api.del<void>(`${s()}/secrets/${key}`),
  getState: (key: StateKey, id?: string) => api.get<{ key: string; value: Record<string, unknown> | null; updatedAt: string | null; current?: Record<string, string> }>(`${s(id)}/game-state/${key}`),
  putState: (key: StateKey, value: Record<string, unknown>, id?: string, fields?: string[]) => api.put<StateSaved>(`${s(id)}/game-state/${key}`, { value, fields }),
  switchGame: (b: { template: string; keepFiles: boolean; backupFirst: boolean; version?: string }) => api.post<{ status: string; game: string; software: string; task?: string }>(`${s()}/game`, b),
  split: (b: { name: string; memoryMiB: number; diskMiB: number; cpuPct: number; databases: number; backups: number; template?: string }) => api.post<{ child: SplitChild; parent: SplitLimits }>(`${s()}/split`, b),
  merge: (child: string, locked = false) => api.del<{ parent: SplitLimits }>(`${s()}/split/${encodeURIComponent(child)}${locked ? '?locked=1' : ''}`),
  repos: () => api.get<{ items: Repo[]; limit: number }>(`${s()}/github`),
  addRepo: (b: Record<string, unknown>) => api.post<{ repo: GitRepo; secret: string }>(`${s()}/github`, b),
  editRepo: (id: string, b: Record<string, unknown>) => api.put<{ repo: GitRepo }>(`${s()}/github/${id}`, b),
  removeRepo: (id: string) => api.del<void>(`${s()}/github/${id}`),
  deploy: (id: string) => api.post<Deploy>(`${s()}/github/${id}/deploy`),
  newSecret: (id: string) => api.post<{ secret: string }>(`${s()}/github/${id}/secret`),
  deploys: (repo?: string) => api.get<{ items: Deploy[] }>(`${s()}/github/deploys`, { repo }),
  losses: (id?: string) => api.get<Losses>(`${s(id)}/losses`),
  remove: (id: string, opts: { force?: boolean; locked?: boolean } = {}) => api.del<{ waiting?: unknown } | undefined>(`${s(id)}?${new URLSearchParams({ ...(opts.force ? { force: '1' } : {}), ...(opts.locked ? { locked: '1' } : {}) })}`),
  detail: (id?: string) => api.get<Server>(s(id)),
})

export const settingsApi = calls(s)

export const settingsFor = (server: string) => calls((id = server) => s(id))

export const importsApi = {
  list: (id: string) => api.get<{ items: ImportRun[]; remote?: boolean }>(`${s(id)}/imports`),
  look: (id: string, b: HostSource) => api.post<HostLook>(`${s(id)}/imports/test`, b),
  forgetHost: (id: string, host: string, port: number) => api.del<void>(`${s(id)}/imports/hosts/${encodeURIComponent(host)}?port=${port}`),
  start: (id: string, b: ({ url: string; extract: boolean } | HostSource) & { targetDir: string; overwrite: boolean }) => api.post<ImportRun>(`${s(id)}/imports`, b),
  cancel: (id: string, run: string) => api.del<void>(`${s(id)}/imports/${encodeURIComponent(run)}`),
}

export function fail(e: unknown, what: string) {
  toast({ title: titleFor(e, what), body: nodeDown(e) ? offlineText(e) : message(e), tone: 'bad' }, 5600)
}

export function offlineText(e: unknown) {
  if (e instanceof ApiError && e.code === 'node_unlinked') return "This server's node hasn't finished connecting yet, so the change couldn't reach it. Nothing was saved. Try again once the node is online."
  if (e instanceof ApiError && e.code === 'node_maintenance') return "This server's node is under maintenance, so nothing was changed. Try again once it is back."
  return "This server's node isn't answering right now. Try again in a minute."
}

export function fieldOf(e: unknown) {
  return e instanceof ApiError ? (e.field ?? '') : ''
}

export function errorText(e: unknown) {
  if (nodeDown(e)) return offlineText(e)
  return message(e)
}

export const detail = reactive<{ id: string; server: Server | null; error: string }>({ id: '', server: null, error: '' })

export async function loadDetail(force = false) {
  const id = currentId.value
  if (detail.id !== id) Object.assign(detail, { id, server: null, error: '' })
  if (!force && detail.server) return detail.server
  try {
    const srv = await settingsApi.detail(id)
    if (detail.id === id) Object.assign(detail, { server: srv, error: '' })
    return srv
  } catch (e) {
    if (detail.id === id) detail.error = message(e)
    return null
  }
}

const mine = () => (detail.id === currentId.value ? detail.server : null)

export const can = (perm: string) => !mine() || mine()!.permissions.includes(perm)

export const isOwner = () => !!mine()?.owner || !!user.value?.admin

export function rename(next: { name?: string; description?: string; icon?: string | null }, id = currentId.value) {
  return settingsFor(id).rename(next).then((r) => {
    const a = serverById(id)
    if (a) {
      a.name = r.name
      a.icon = r.icon ?? undefined
    }
    if (detail.server && detail.id === id) Object.assign(detail.server, { name: r.name, description: r.description, icon: r.icon })
    return r
  })
}

const labels: Record<string, [string, string]> = {
  'console.read': ['See the console', 'Read the live log'],
  'console.send': ['Send commands', 'Type into the console'],
  'console.prompts': ['Answer prompts', 'EULA, license key and the like'],
  'power.start': ['Start', 'Turn the server on'],
  'power.stop': ['Stop', 'Turn the server off'],
  'power.restart': ['Restart', 'Stop and start again'],
  'power.kill': ['Kill', 'Force it off'],
  'files.read': ['Browse files', 'See folders and names'],
  'files.read-content': ['Open files', 'Read and download'],
  'files.write': ['Edit and upload', 'Change and add files'],
  'files.delete': ['Delete files', 'Removed files go to the bin'],
  'files.archive': ['Zip and unzip', 'Make and open archives'],
  'files.sftp': ['Connect over SFTP', 'Use FileZilla and the like'],
  'content.read': ['See content', 'Plugins, mods and packs'],
  'content.install': ['Install content', 'Add and update'],
  'content.remove': ['Remove content', 'Uninstall plugins and mods'],
  'content.modpack': ['Install modpacks', 'Replaces the server files'],
  'players.read': ['See players', 'Who is online and bans'],
  'players.message': ['Message players', 'Say and broadcasts'],
  'players.kick': ['Kick players', 'Remove someone for now'],
  'players.ban': ['Ban players', 'And unban them'],
  'players.in-game': ['In-game actions', 'Heal, freeze and the like'],
  'players.notes': ['Player notes', 'Write notes and watch'],
  'map.read': ['See the map', 'Live map and places'],
  'map.edit': ['Change places', 'Add and remove places on the map'],
  'map.teleport': ['Teleport', 'Move players on the map'],
  'backups.read': ['See backups', 'The list and sizes'],
  'backups.create': ['Make backups', 'Back up now'],
  'backups.restore': ['Restore backups', 'Overwrites the server'],
  'backups.delete': ['Delete backups', 'Locked ones are safe'],
  'backups.download': ['Download backups', 'Get a copy'],
  'schedules.read': ['See schedules', 'View tasks and history'],
  'schedules.write': ['Edit schedules', 'Add, change and pause'],
  'schedules.run': ['Run schedules', 'Start one now'],
  'databases.read': ['See databases', 'Without passwords'],
  'databases.write': ['Create and delete', 'Also rotate passwords'],
  'databases.view-password': ['See passwords', 'Reveal and copy'],
  'network.read': ['See network', 'Ports and addresses'],
  'network.ports': ['Change ports', 'Add, note and remove'],
  'network.domains': ['Change domains', 'Subdomain and custom domains'],
  'startup.read': ['See startup', 'Command and variables'],
  'startup.write': ['Change variables', 'Startup values'],
  'startup.image': ['Change the image', 'Java or runtime version'],
  'settings.rename': ['Rename the server', 'Name, description and icon'],
  'settings.reinstall': ['Reinstall', 'And change versions'],
  'settings.game': ['Game settings', 'Switch game and game options'],
  'settings.split': ['Split the server', 'Make and merge splits'],
  'settings.import': ['Import files', 'From another host'],
  'settings.github': ['GitHub deploys', 'Connect repositories'],
  'settings.secrets': ['Keys and tokens', 'Login tokens and license keys'],
  'people.read': ['See people', 'Who has access'],
  'people.invite': ['Invite people', 'Send invites'],
  'people.edit': ['Change access', 'Edit what others can do'],
  'people.remove': ['Remove people', 'Take access away'],
  'activity.read': ['See activity', 'Who did what'],
  'usage.read': ['See usage', 'CPU, memory and disk charts'],
}

const groupLabels: Record<string, string> = { console: 'Console', power: 'Power', files: 'Files', content: 'Content', players: 'Players', map: 'Map', backups: 'Backups', schedules: 'Schedules', databases: 'Databases', network: 'Network', startup: 'Startup', settings: 'Settings', people: 'People', activity: 'Activity', usage: 'Usage' }

export const permGroups = Object.entries(permissions).map(([id, list]) => ({
  id,
  label: groupLabels[id] ?? id,
  perms: list.filter((p) => !(ownerPermissions as readonly string[]).includes(p)).map((p) => ({ id: p, label: labels[p]?.[0] ?? p, hint: labels[p]?.[1] ?? '' })),
}))

export const allPerms = permGroups.flatMap((g) => g.perms.map((p) => p.id))

const pick = (...groups: string[]) => permGroups.filter((g) => groups.includes(g.id)).flatMap((g) => g.perms.map((p) => p.id))

export const presets = {
  Viewer: ['console.read', 'files.read', 'files.read-content', 'content.read', 'players.read', 'map.read', 'backups.read', 'schedules.read', 'databases.read', 'network.read', 'startup.read', 'people.read', 'activity.read', 'usage.read'],
  Moderator: ['console.read', 'console.send', 'console.prompts', ...pick('power'), 'files.read', 'files.read-content', 'content.read', 'players.read', 'players.message', 'players.kick', 'players.ban', 'players.notes', 'map.read', 'backups.read', 'backups.create', 'schedules.read', 'databases.read', 'network.read', 'startup.read', 'people.read', 'activity.read', 'usage.read'],
  Admin: allPerms.filter((p) => p !== 'settings.rename'),
}

type Bag = Record<string, unknown>
const states = reactive<Record<string, { value: Bag; loaded: boolean; error: string }>>({})
const inflight = new Map<string, Promise<Bag>>()

const slot = (key: StateKey, id = currentId.value) => `${id}:${key}`

export function loadState(key: StateKey, id = currentId.value): Promise<Bag> {
  const k = slot(key, id)
  if (states[k]?.loaded) return Promise.resolve(states[k].value)
  if (inflight.has(k)) return inflight.get(k)!
  const p = settingsApi
    .getState(key, id)
    .then((r) => {
      states[k] = { value: (r.value ?? {}) as Bag, loaded: true, error: '' }
      return states[k].value
    })
    .catch((e) => {
      states[k] = { value: {}, loaded: false, error: message(e) }
      throw e
    })
    .finally(() => inflight.delete(k))
  inflight.set(k, p)
  return p
}

export async function saveState(key: StateKey, ns: string, value: Bag, id = currentId.value): Promise<StateSaved> {
  const was = await loadState(key, id)
  const next = { ...was, [ns]: { ...((was[ns] as Bag | undefined) ?? {}), ...value } }
  const r = await settingsApi.putState(key, next, id, Object.keys(value))
  states[slot(key, id)] = { value: next, loaded: true, error: '' }
  return r
}

export const nsOf = async (key: StateKey, ns: string, id = currentId.value) => ((await loadState(key, id))[ns] ?? {}) as Bag

export const startupOf = (key: StateKey, id = currentId.value) => settingsApi.getState(key, id).then((r) => r.current)

export function savedText(r: StateSaved, field: string, does: string) {
  if (r.applied && r.applied[field] === null) return "This server's template has no setting for it, so nothing changes until an admin adds one."
  if (r.synced === false) return `The node is away. It gets this when it is back, and ${does}`
  return does[0]!.toUpperCase() + does.slice(1)
}

const secretCache = reactive<Record<string, Secret[]>>({})

export async function loadSecrets(force = false) {
  const id = currentId.value
  if (!force && secretCache[id]) return secretCache[id]
  const r = await settingsApi.secrets()
  secretCache[id] = r.items
  return r.items
}

export const secretOf = (key: SecretKey) => secretCache[currentId.value]?.find((x) => x.key === key)

export async function setSecret(key: SecretKey, value: string, id = currentId.value) {
  const r = await settingsFor(id).setSecret(key, value)
  secretCache[id] ??= []
  const list = secretCache[id]!
  const i = list.findIndex((x) => x.key === key)
  const row = { ...(list[i] ?? { label: r.label, updatedAt: null }), ...r, updatedAt: new Date().toISOString() }
  if (i >= 0) list.splice(i, 1, row)
  else list.push(row)
  return r
}

export async function clearSecret(key: SecretKey, id = currentId.value) {
  await settingsFor(id).clearSecret(key)
  const x = secretCache[id]?.find((s) => s.key === key)
  if (x) x.set = false
}

let templateList: Promise<TemplateChoice[]> | null = null

export function templates(): Promise<TemplateChoice[]> {
  templateList ??= api.get<TemplateChoice[]>('/templates').catch((e) => {
    templateList = null
    throw e
  })
  return templateList
}
