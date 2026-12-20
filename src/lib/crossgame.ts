import { reactive } from 'vue'
import type { AppServer } from './app/data'
import { gameOf } from './app/games'
import { allocations as smpPorts, type Allocation } from './server'

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export const sharedIp = '198.51.100.19'

const portSets: Record<string, Allocation[]> = { smp: smpPorts }

export function portsFor(s: AppServer): Allocation[] {
  if (portSets[s.id]) return portSets[s.id]
  const g = gameOf(s.game)
  const base = g?.port ?? 8080
  const list: Allocation[] = [{ id: 1, ip: sharedIp, port: base, note: 'Game', primary: true }]
  if (s.game === 'rust') list.push({ id: 2, ip: sharedIp, port: 28016, note: 'RCON' })
  if (s.game === 'fivem') list.push({ id: 2, ip: sharedIp, port: 40120, note: 'txAdmin web panel' })
  if (s.game === 'valheim') list.push({ id: 2, ip: sharedIp, port: 2457, note: 'Steam query' })
  portSets[s.id] = reactive(list)
  return portSets[s.id]
}

export const dedicated = reactive({ ip: '198.51.100.17', alias: 'smp-01.dedi.imperiumhq.gg', limit: 10 })
export const minPort = 1024

export type ExtraPort = { name: string; desc: string; variable: string; port: number | null }

const extraSets: Record<string, ExtraPort[]> = {
  minecraft: [
    { name: 'RCON', desc: 'Remote console for bots and admin tools', variable: 'RCON_PORT', port: null },
    { name: 'Query', desc: 'Lets server lists read the player count', variable: 'QUERY_PORT', port: null },
    { name: 'Bedrock players', desc: 'For Geyser, so phones and consoles can join', variable: 'GEYSER_PORT', port: null },
  ],
  rust: [
    { name: 'Rust+ app', desc: 'Lets players pair the Rust+ phone app', variable: 'APP_PORT', port: null },
    { name: 'Query', desc: 'Shows the server in the in-game browser', variable: 'QUERY_PORT', port: null },
  ],
  fivem: [{ name: 'Voice', desc: 'A separate port for an external voice server', variable: 'VOICE_PORT', port: null }],
  gmod: [
    { name: 'Client port', desc: 'Used by the game client to talk back', variable: 'CLIENT_PORT', port: null },
    { name: 'SourceTV', desc: 'Lets people spectate matches', variable: 'TV_PORT', port: null },
  ],
  valheim: [{ name: 'Crossplay', desc: 'For Xbox and Game Pass players', variable: 'CROSSPLAY_PORT', port: null }],
  palworld: [{ name: 'RCON', desc: 'Remote console for admin tools', variable: 'RCON_PORT', port: null }],
  terraria: [{ name: 'REST API', desc: 'For TShock web tools', variable: 'REST_PORT', port: null }],
}

const extraState: Record<string, ExtraPort[]> = {}
export function extrasFor(s: AppServer): ExtraPort[] {
  if (!extraState[s.id]) extraState[s.id] = reactive((extraSets[s.game] ?? []).map((e) => ({ ...e })))
  return extraState[s.id]
}

export type DomainRecord = { type: 'A' | 'CNAME' | 'TXT' | 'SRV'; name: string; value: string; optional?: boolean }
export type CustomDomain = { id: number; domain: string; type: 'game' | 'web'; port: number; status: 'pending' | 'checking' | 'active' | 'failed'; error?: string; cert?: number }

const domainState: Record<string, CustomDomain[]> = { smp: reactive<CustomDomain[]>([{ id: 1, domain: 'play.example.net', type: 'game', port: 25565, status: 'active' }]) }
export function domainsFor(s: AppServer): CustomDomain[] {
  if (!domainState[s.id]) domainState[s.id] = reactive<CustomDomain[]>([])
  return domainState[s.id]
}
export const domainLimit = 3

export function recordsFor(d: Pick<CustomDomain, 'domain' | 'type' | 'port'>, game: string): DomainRecord[] {
  const host = d.domain.split('.')[0] || '@'
  const out: DomainRecord[] = [
    { type: 'CNAME', name: host, value: 'fsn1.nodes.imperiumhq.gg' },
    { type: 'TXT', name: `_imperium.${host}`, value: `imperium-verify=${(hash(d.domain) % 1e8).toString(36)}k2q` },
  ]
  if (d.type === 'game' && game === 'minecraft') out.push({ type: 'SRV', name: `_minecraft._tcp.${host}`, value: `0 5 ${d.port} fsn1.nodes.imperiumhq.gg`, optional: true })
  return out
}

export const switchSteps = ['Making a backup', 'Removing old files', 'Installing the new game', 'Starting up']

export function planOf(s: AppServer) {
  const g = gameOf(s.game)
  return { memory: s.ramMax, cpu: s.cpuMax, disk: Math.max(20, (g?.disk ?? 20) * 2), databases: 4, backups: 10 }
}
export const splitMin = { memory: 1, cpu: 50, disk: 5 }

export type Child = { id: string; name: string; game: string; loader: string; memory: number; cpu: number; disk: number; databases: number; backups: number }
const childState: Record<string, Child[]> = {
  smp: reactive<Child[]>([{ id: 'lobby-split', name: 'Event world', game: 'minecraft', loader: 'paper', memory: 2, cpu: 100, disk: 10, databases: 1, backups: 2 }]),
}
export function childrenOf(s: AppServer): Child[] {
  if (!childState[s.id]) childState[s.id] = reactive<Child[]>([])
  return childState[s.id]
}

export type Profile = { id: number; name: string; protocol: 'sftp' | 'ftp' | 'ftps'; host: string; port: number; user: string; path: string; key?: boolean }
export const importProfiles = reactive<Profile[]>([{ id: 1, name: 'Old host', protocol: 'sftp', host: 'files.oldhost.com', port: 2022, user: 'smp_4821', path: '/' }])

export type RemoteEntry = { name: string; dir?: boolean; size: number; files?: number; children?: RemoteEntry[] }

const MiB = 1024 ** 2
export function remoteTree(game: string): RemoteEntry[] {
  if (game === 'minecraft')
    return [
      { name: 'world', dir: true, size: 1820 * MiB, files: 2140 },
      { name: 'world_nether', dir: true, size: 412 * MiB, files: 610 },
      { name: 'world_the_end', dir: true, size: 96 * MiB, files: 140 },
      { name: 'plugins', dir: true, size: 188 * MiB, files: 412 },
      { name: 'logs', dir: true, size: 64 * MiB, files: 88 },
      { name: 'server.properties', size: 1.4 * 1024, files: 1 },
      { name: 'bukkit.yml', size: 3.1 * 1024, files: 1 },
      { name: 'ops.json', size: 0.4 * 1024, files: 1 },
      { name: 'whitelist.json', size: 2.2 * 1024, files: 1 },
    ]
  if (game === 'rust')
    return [
      { name: 'server', dir: true, size: 2400 * MiB, files: 320 },
      { name: 'oxide', dir: true, size: 140 * MiB, files: 880 },
      { name: 'RustDedicated_Data', dir: true, size: 6100 * MiB, files: 4200 },
      { name: 'logs', dir: true, size: 40 * MiB, files: 60 },
    ]
  if (game === 'fivem')
    return [
      { name: 'resources', dir: true, size: 3200 * MiB, files: 9100 },
      { name: 'txData', dir: true, size: 220 * MiB, files: 410 },
      { name: 'cache', dir: true, size: 900 * MiB, files: 1200 },
      { name: 'server.cfg', size: 4.8 * 1024, files: 1 },
    ]
  return [
    { name: 'data', dir: true, size: 900 * MiB, files: 640 },
    { name: 'config', dir: true, size: 2 * MiB, files: 24 },
    { name: 'logs', dir: true, size: 30 * MiB, files: 40 },
    { name: 'start.sh', size: 0.6 * 1024, files: 1 },
  ]
}

export const privateHost = (h: string) => /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.|169\.254\.)/i.test(h.trim())

export type DeployStatus = 'queued' | 'running' | 'success' | 'failed'
export type Repo = {
  id: number
  name: string
  repository: string
  branch: string
  source: string
  directory: string
  mode: 'overwrite' | 'mirror'
  keep: string
  token: boolean
  auto: boolean
  after: 'none' | 'restart' | 'command'
  command: string
  secret: string
  status: DeployStatus
  commit: string
  message: string
  at: number
}
export type Deploy = { id: number; repo: number; commit: string; message: string; by: 'push' | 'manual'; author: string; status: DeployStatus; at: number; secs: number; error?: string }

export const repos = reactive<Repo[]>([
  {
    id: 1,
    name: 'Plugin configs',
    repository: 'examplesmp/server-config',
    branch: 'main',
    source: '',
    directory: '/plugins',
    mode: 'overwrite',
    keep: 'LuckPerms, CoreProtect/database.db',
    token: true,
    auto: true,
    after: 'restart',
    command: '',
    secret: 'whsec_8Hq2nVb6tK0pLx3RzE9mYc4A',
    status: 'success',
    commit: '4f9c2e1',
    message: 'Raise spawn protection to 32',
    at: 42,
  },
])
export const repoLimit = 3
export const folderPresets = ['/', '/plugins', '/config', '/datapacks', '/resources', '/oxide/plugins', '/garrysmod/addons']

export const deploys = reactive<Deploy[]>([
  { id: 6, repo: 1, commit: '4f9c2e1', message: 'Raise spawn protection to 32', by: 'push', author: 'mara-okafor', status: 'success', at: 42, secs: 14 },
  { id: 5, repo: 1, commit: 'b71a0d8', message: 'Add the summer crate to the shop', by: 'push', author: 'mara-okafor', status: 'success', at: 60 * 20, secs: 12 },
  { id: 4, repo: 1, commit: '02ce9f4', message: 'Try the new chat format', by: 'manual', author: 'luckyz', status: 'failed', at: 60 * 26, secs: 6, error: 'The folder plugins/Essentials is in use. Stop the server or add it to Keep.' },
  { id: 3, repo: 1, commit: 'e5d3317', message: 'Lower the view distance for the event', by: 'push', author: 'theo-l', status: 'success', at: 60 * 24 * 3, secs: 15 },
  { id: 2, repo: 1, commit: '9a1f6b0', message: 'First config import', by: 'manual', author: 'luckyz', status: 'success', at: 60 * 24 * 9, secs: 31 },
])

export const webhookUrl = (r: Repo) => `https://panel.imperiumhq.gg/api/webhooks/github/${(hash(r.repository + r.id) % 1e10).toString(16).padStart(8, '0')}-7c1e-4b9a`

export function secret() {
  const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789'
  return 'whsec_' + Array.from({ length: 24 }, () => c[Math.floor(Math.random() * c.length)]).join('')
}

export function sha() {
  return Array.from({ length: 7 }, () => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('')
}

export type UsageRange = '24h' | '7d' | '30d'
export type UsagePoint = { t: number; cpu: number | null; cpuMax: number | null; mem: number | null; disk: number; rx: number | null; tx: number | null; players: number | null }

const rangeSpec: Record<UsageRange, { n: number; step: number }> = {
  '24h': { n: 96, step: 15 * 60e3 },
  '7d': { n: 168, step: 3600e3 },
  '30d': { n: 120, step: 6 * 3600e3 },
}

const usageCache = new Map<string, UsagePoint[]>()

export function usageFor(s: AppServer, range: UsageRange): UsagePoint[] {
  const key = `${s.id}:${range}`
  const hit = usageCache.get(key)
  if (hit) return hit
  const { n, step } = rangeSpec[range]
  const r = seeded(hash(key))
  const end = Math.floor(Date.now() / step) * step
  const plan = planOf(s)
  const cpuBase = clamp((s.cpu.reduce((a, b) => a + b, 0) / s.cpu.length) / plan.cpu * 100, 4, 70)
  const memBase = s.ramMax * 0.55
  const slots = Math.max(1, s.slots)
  const offStart = Math.floor(n * (0.3 + r() * 0.4))
  const offLen = range === '24h' ? 3 : range === '7d' ? 4 : 2
  let disk = plan.disk * 0.28
  let mem = memBase
  const out: UsagePoint[] = []
  for (let i = 0; i < n; i++) {
    const t = end - (n - 1 - i) * step
    const hour = new Date(t).getHours() + new Date(t).getMinutes() / 60
    const day = Math.max(0, Math.sin(((hour - 9) / 24) * Math.PI * 2))
    disk = clamp(disk + plan.disk * (0.0006 + r() * 0.0012) - (r() > 0.985 ? plan.disk * 0.03 : 0), 1, plan.disk * 0.95)
    if (i >= offStart && i < offStart + offLen) {
      out.push({ t, cpu: null, cpuMax: null, mem: null, disk, rx: null, tx: null, players: null })
      continue
    }
    const pl = s.slots ? Math.round(clamp(slots * (0.08 + day * 0.55) + (r() - 0.5) * slots * 0.12, 0, slots)) : 0
    const cpu = clamp(cpuBase * 0.6 + day * cpuBase * 0.9 + (r() - 0.5) * 4 + (r() > 0.985 ? 18 : 0), 1, 99)
    mem = clamp(mem + (r() - 0.48) * s.ramMax * 0.03 + (i === offStart + offLen ? -s.ramMax * 0.2 : 0), s.ramMax * 0.25, s.ramMax * 0.92)
    out.push({ t, cpu, cpuMax: clamp(cpu * 1.35 + 4 + r() * 6, cpu, 100), mem, disk, rx: 40 + pl * 22 + r() * 25, tx: 30 + pl * 38 + r() * 20, players: pl })
  }
  usageCache.set(key, out)
  return out
}

export const rangeLabel: Record<UsageRange, string> = { '24h': 'the last 24 hours', '7d': 'the last 7 days', '30d': 'the last 30 days' }
export const rangeStep: Record<UsageRange, number> = { '24h': 15 * 60, '7d': 3600, '30d': 6 * 3600 }
