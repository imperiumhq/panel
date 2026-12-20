import { reactive } from 'vue'
import { games, type GameId } from '../app/games'
import { clearMock, loadAdmin } from '../api/admin'
import { live as apiLive } from '../api/client'

let seed = 20261219
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const between = (a: number, b: number) => Math.round(a + rnd() * (b - a))
const trail = (base: number, amp: number, n = 40) => Array.from({ length: n }, (_, i) => Math.max(1, Math.min(99, Math.round(base + Math.sin(i / 3 + base) * amp + (rnd() - 0.5) * amp))))

export type Location = { id: string; name: string; country: string; code: string; note: string }

export const locations = reactive<Location[]>([
  { id: 'eu-central', name: 'Falkenstein', country: 'Germany', code: 'DE', note: 'Hetzner FSN1-DC14' },
  { id: 'eu-north', name: 'Helsinki', country: 'Finland', code: 'FI', note: 'Hetzner HEL1-DC2' },
  { id: 'us-east', name: 'Ashburn', country: 'United States', code: 'US', note: 'OVH Vint Hill' },
  { id: 'us-west', name: 'Hillsboro', country: 'United States', code: 'US', note: 'OVH HIL1' },
  { id: 'ap-south', name: 'Singapore', country: 'Singapore', code: 'SG', note: 'OVH SGP1' },
])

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
  uptime: number
  cpu: number[]
  mem: number
  diskUsed: number
  netIn: number[]
  netOut: number[]
  ports: PortRange[]
  overMem: number
  overDisk: number
  upload: number
  daemonPort: number
  sftpPort: number
  proxied: boolean
  public: boolean
  storage: string
  apiUrl?: string | null
  linked?: boolean
  lastSeen?: string | null
  serverCount?: number
}

const range = (id: number, ip: string, from: number, to: number, alias: string, used: number): PortRange => ({ id, ip, from, to, alias, used })

export const nodes = reactive<AdminNode[]>([
  {
    id: 'fsn1', name: 'Falkenstein 1', location: 'eu-central', fqdn: 'fsn1.nodes.example.net', ip: '198.51.100.33', status: 'online', daemon: '0.4.2', heartbeat: 2,
    cpuModel: 'AMD Ryzen 9 7950X3D', cores: 16, memory: 128, disk: 1700, os: 'Debian 12', kernel: '6.1.0-28', uptime: 41,
    cpu: trail(38, 10), mem: 71.4, diskUsed: 612, netIn: trail(30, 12), netOut: trail(46, 14),
    ports: [range(1, '198.51.100.33', 25565, 25600, 'play.example.net', 14), range(2, '198.51.100.33', 19132, 19140, '', 2), range(3, '198.51.100.33', 2456, 2470, 'vh.example.net', 3)],
    overMem: 0, overDisk: 20, upload: 512, daemonPort: 8080, sftpPort: 2022, proxied: false, public: true, storage: 'b2',
  },
  {
    id: 'fsn2', name: 'Falkenstein 2', location: 'eu-central', fqdn: 'fsn2.nodes.example.net', ip: '198.51.100.32', status: 'online', daemon: '0.4.2', heartbeat: 4,
    cpuModel: 'AMD Ryzen 9 5950X', cores: 16, memory: 128, disk: 3600, os: 'Debian 12', kernel: '6.1.0-28', uptime: 88,
    cpu: trail(22, 8), mem: 52.2, diskUsed: 1310, netIn: trail(18, 8), netOut: trail(24, 10),
    ports: [range(4, '198.51.100.32', 25565, 25640, '', 9), range(5, '198.51.100.32', 28015, 28030, 'rust.example.net', 2)],
    overMem: 10, overDisk: 20, upload: 512, daemonPort: 8080, sftpPort: 2022, proxied: false, public: true, storage: 'b2',
  },
  {
    id: 'hel2', name: 'Helsinki 2', location: 'eu-north', fqdn: 'hel2.nodes.example.net', ip: '198.51.100.24', status: 'online', daemon: '0.4.1', heartbeat: 3,
    cpuModel: 'Intel Xeon E-2388G', cores: 8, memory: 64, disk: 900, os: 'Ubuntu 24.04', kernel: '6.8.0-49', uptime: 12,
    cpu: trail(54, 14), mem: 41.8, diskUsed: 388, netIn: trail(24, 10), netOut: trail(36, 12),
    ports: [range(6, '198.51.100.24', 25565, 25590, '', 7), range(7, '198.51.100.24', 8211, 8220, 'pal.example.net', 1)],
    overMem: 0, overDisk: 0, upload: 256, daemonPort: 8080, sftpPort: 2022, proxied: false, public: true, storage: 'b2',
  },
  {
    id: 'ash1', name: 'Ashburn 1', location: 'us-east', fqdn: 'ash1.nodes.example.net', ip: '198.51.100.21', status: 'online', daemon: '0.4.2', heartbeat: 6,
    cpuModel: 'AMD EPYC 4344P', cores: 8, memory: 96, disk: 1200, os: 'Debian 12', kernel: '6.1.0-28', uptime: 23,
    cpu: trail(81, 8), mem: 88.6, diskUsed: 1016, netIn: trail(52, 16), netOut: trail(64, 18),
    ports: [range(8, '198.51.100.21', 25565, 25610, 'us.example.net', 12), range(9, '198.51.100.21', 7777, 7790, '', 2)],
    overMem: 0, overDisk: 10, upload: 512, daemonPort: 8080, sftpPort: 2022, proxied: true, public: true, storage: 's3',
  },
  {
    id: 'hil1', name: 'Hillsboro 1', location: 'us-west', fqdn: 'hil1.nodes.example.net', ip: '198.51.100.14', status: 'offline', daemon: '0.4.0', heartbeat: 14 * 60,
    cpuModel: 'AMD EPYC 4244P', cores: 6, memory: 64, disk: 960, os: 'Rocky Linux 9', kernel: '5.14.0-503', uptime: 0,
    cpu: trail(2, 1), mem: 0, diskUsed: 242, netIn: trail(1, 0), netOut: trail(1, 0),
    ports: [range(10, '198.51.100.14', 25565, 25580, '', 4)],
    overMem: 0, overDisk: 0, upload: 256, daemonPort: 8080, sftpPort: 2022, proxied: false, public: true, storage: 'local',
  },
  {
    id: 'sin1', name: 'Singapore 1', location: 'ap-south', fqdn: 'sin1.nodes.example.net', ip: '198.51.100.13', status: 'draining', daemon: '0.4.2', heartbeat: 5,
    cpuModel: 'Intel Xeon E-2386G', cores: 6, memory: 64, disk: 960, os: 'Debian 12', kernel: '6.1.0-28', uptime: 64,
    cpu: trail(12, 5), mem: 14.2, diskUsed: 180, netIn: trail(8, 4), netOut: trail(10, 4),
    ports: [range(11, '198.51.100.13', 25565, 25580, 'sg.example.net', 3)],
    overMem: 0, overDisk: 0, upload: 256, daemonPort: 8080, sftpPort: 2022, proxied: false, public: false, storage: 'local',
  },
])

export const latestDaemon = '0.4.2'
export const nodeOf = (id?: string) => nodes.find((n) => n.id === id)
export const locationOf = (id?: string) => locations.find((l) => l.id === id)
export const cpuNow = (n: AdminNode) => (n.status === 'offline' || n.status === 'unlinked' ? 0 : n.cpu.at(-1) ?? 0)
export const memPct = (n: AdminNode) => (n.memory ? Math.round((n.mem / n.memory) * 100) : 0)
export const diskPct = (n: AdminNode) => (n.disk ? Math.round((n.diskUsed / n.disk) * 100) : 0)
export const portCount = (n: AdminNode) => n.ports.reduce((a, r) => a + r.to - r.from + 1, 0)
export const portsUsed = (n: AdminNode) => n.ports.reduce((a, r) => a + r.used, 0)

export type AdminRole = { id: string; name: string; desc: string; perms: string[]; locked?: boolean; members?: number }

export type PermGroup = { id: string; label: string; perms: { id: string; label: string; hint: string }[] }

export const adminPermGroups: PermGroup[] = [
  {
    id: 'nodes',
    label: 'Nodes',
    perms: [
      { id: 'nodes.view', label: 'See nodes', hint: 'Health, usage and configuration' },
      { id: 'nodes.manage', label: 'Add and edit nodes', hint: 'Ports, limits and daemon settings' },
      { id: 'nodes.maintain', label: 'Maintenance', hint: 'Drain, reboot and update the daemon' },
      { id: 'nodes.delete', label: 'Remove nodes', hint: 'Only once they have no servers' },
    ],
  },
  {
    id: 'servers',
    label: 'Servers',
    perms: [
      { id: 'servers.view', label: 'See every server', hint: 'Not only the ones they own' },
      { id: 'servers.create', label: 'Create servers', hint: 'For any user, on any node' },
      { id: 'servers.resources', label: 'Change limits', hint: 'Memory, CPU, disk and ports' },
      { id: 'servers.suspend', label: 'Suspend and unsuspend', hint: 'Stops the server and locks it' },
      { id: 'servers.move', label: 'Move between nodes', hint: 'Copies files, then switches over' },
      { id: 'servers.delete', label: 'Delete servers', hint: 'Files and backups go with them' },
    ],
  },
  {
    id: 'users',
    label: 'People',
    perms: [
      { id: 'users.view', label: 'See users', hint: 'Emails, sessions and servers' },
      { id: 'users.invite', label: 'Create and invite', hint: 'Sends an email with a link' },
      { id: 'users.edit', label: 'Edit users', hint: 'Names, emails and limits' },
      { id: 'users.suspend', label: 'Suspend users', hint: 'Signs them out everywhere' },
      { id: 'users.impersonate', label: 'Log in as a user', hint: 'Every step is written to the audit log' },
      { id: 'users.roles', label: 'Give admin roles', hint: 'Up to their own level' },
    ],
  },
  {
    id: 'templates',
    label: 'Templates',
    perms: [
      { id: 'templates.view', label: 'See templates', hint: 'Variables, scripts and images' },
      { id: 'templates.edit', label: 'Edit templates', hint: 'Changes reach new installs' },
      { id: 'templates.import', label: 'Import and install', hint: 'From eggs or the template store' },
    ],
  },
  {
    id: 'platform',
    label: 'Platform',
    perms: [
      { id: 'platform.settings', label: 'Panel settings', hint: 'Name, sign-in, email and limits' },
      { id: 'platform.domains', label: 'Domains', hint: 'Cloudflare zones and records' },
      { id: 'platform.keys', label: 'API keys', hint: 'Application keys and integrations' },
      { id: 'platform.announce', label: 'Announcements', hint: 'Banners shown to users' },
      { id: 'platform.updates', label: 'Updates', hint: 'Update and roll back the panel' },
    ],
  },
  {
    id: 'audit',
    label: 'Audit log',
    perms: [
      { id: 'audit.view', label: 'Read the audit log', hint: 'Everything admins have done' },
      { id: 'audit.export', label: 'Export', hint: 'Download the log as CSV' },
    ],
  },
]

export const allAdminPerms = adminPermGroups.flatMap((g) => g.perms.map((p) => p.id))

export const roles = reactive<AdminRole[]>([
  { id: 'owner', name: 'Owner', desc: 'Everything, and the only role that can delete the panel or change other owners.', perms: [...allAdminPerms], locked: true },
  { id: 'admin', name: 'Administrator', desc: 'Runs the panel day to day. Everything except roles and updates.', perms: allAdminPerms.filter((p) => !['users.roles', 'platform.updates'].includes(p)) },
  { id: 'support', name: 'Support', desc: 'Helps users with their servers. Can look, suspend and log in as users.', perms: ['nodes.view', 'servers.view', 'servers.suspend', 'users.view', 'users.edit', 'users.suspend', 'users.impersonate', 'templates.view', 'audit.view'] },
  { id: 'readonly', name: 'Read only', desc: 'Sees everything an admin sees, but changes nothing.', perms: ['nodes.view', 'servers.view', 'users.view', 'templates.view', 'audit.view'] },
])

export type UserStatus = 'active' | 'suspended' | 'invited'
export type Provider = 'discord' | 'github' | 'google'
export type Session = { id: number; device: string; where: string; ip: string; ago: number; current?: boolean }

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
  limit: { servers: number; memory: number; disk: number }
  sessions: Session[]
  owns?: number
  reason?: string
}

const people: [string, string, string, string | null, UserStatus, boolean, Provider?][] = [
  ['luckyz', 'Lucky Z', 'luckyz@example.net', 'owner', 'active', true],
  ['mara', 'Mara Lindqvist', 'mara@example.net', 'admin', 'active', true, 'github'],
  ['theo', 'Theo Brandt', 'theo@example.net', 'support', 'active', true],
  ['juno', 'Juno Park', 'juno.park@proton.me', 'support', 'active', false, 'discord'],
  ['kitsune', 'Aiko Tanaka', 'aiko.t@example.com', null, 'active', true, 'discord'],
  ['blockwright', 'Sam Okafor', 'sam@blockwright.dev', null, 'active', false, 'github'],
  ['voidwalker', 'Elias Weber', 'elias.weber@gmx.de', null, 'active', false],
  ['rustacean', 'Noor Haddad', 'noor@haddad.io', null, 'active', true, 'github'],
  ['pixelfox', 'Lena Novak', 'lena.novak@outlook.com', null, 'active', false, 'discord'],
  ['emberline', 'Chris Doyle', 'chris@emberline.gg', null, 'active', true],
  ['northwind', 'Freya Olsen', 'freya.olsen@icloud.com', null, 'active', false, 'google'],
  ['cobalt', 'Mateo Ruiz', 'mateo.ruiz@example.com', null, 'suspended', false, 'discord'],
  ['tinkerer', 'Priya Shah', 'priya@tinker.works', null, 'active', true, 'github'],
  ['wavecraft', 'Jonas Berg', 'jonas.berg@proton.me', null, 'active', false],
  ['redstone_rae', 'Rae Collins', 'rae.collins@example.com', null, 'active', false, 'discord'],
  ['oakhaven', 'Tom Fischer', 'tom@oakhaven.net', null, 'active', true],
  ['skyward', 'Mina Cho', 'mina.cho@example.com', null, 'active', false, 'google'],
  ['ironclad', 'Viktor Petrov', 'viktor.petrov@yandex.com', null, 'suspended', false],
  ['moss', 'Hannah Moss', 'hannah@moss.studio', null, 'active', true],
  ['glacier', 'Olli Virtanen', 'olli.virtanen@example.com', null, 'active', false, 'discord'],
  ['lumen', 'Zoe Martin', 'zoe.martin@hey.com', null, 'active', true, 'github'],
  ['quarry', 'Ben Walsh', 'ben.walsh@example.com', null, 'active', false],
  ['saltmarsh', 'Isla Reid', 'isla@saltmarsh.co.uk', null, 'active', false, 'google'],
  ['nebula', 'Kai Nakamura', 'kai.nakamura@example.com', null, 'active', true, 'discord'],
  ['copperfield', 'Ada Kowalski', 'ada.kowalski@wp.pl', null, 'active', false],
  ['driftwood', 'Leo Santos', 'leo.santos@example.com', null, 'invited', false],
  ['harbor', 'Maya Levi', 'maya@harbor.gg', null, 'invited', false],
  ['frostbyte', 'Erik Lund', 'erik.lund@example.com', null, 'active', false, 'discord'],
  ['wildgrove', 'Ruby Evans', 'ruby.evans@example.com', null, 'active', true],
  ['starling', 'Felix Wagner', 'felix@starling.dev', null, 'active', false, 'github'],
  ['bramble', 'Nina Rossi', 'nina.rossi@libero.it', null, 'active', false],
]

const devices = ['Firefox on Linux', 'Chrome on Windows', 'Safari on macOS', 'Safari on iPhone', 'Chrome on Android', 'Edge on Windows']
const places = ['Berlin, Germany', 'Stockholm, Sweden', 'London, United Kingdom', 'Toronto, Canada', 'Helsinki, Finland', 'Seoul, South Korea', 'Austin, United States']

export const users = reactive<AdminUser[]>(
  people.map(([name, display, email, role, status, twofa, via], i) => ({
    id: i + 1,
    name,
    display,
    email,
    role,
    status,
    twofa,
    passkeys: twofa && i % 3 === 0 ? 1 + (i % 2) : 0,
    joined: i === 0 ? 290 : between(6, 280),
    seen: status === 'invited' ? -1 : i === 0 ? 0 : i < 4 ? between(1, 90) : between(20, 60 * 24 * 21),
    via,
    limit: role ? { servers: 0, memory: 0, disk: 0 } : { servers: i % 4 === 0 ? 5 : 3, memory: i % 4 === 0 ? 24 : 12, disk: i % 4 === 0 ? 120 : 60 },
    sessions:
      status !== 'active'
        ? []
        : Array.from({ length: 1 + (i % 3) }, (_, k) => ({ id: i * 10 + k, device: devices[(i + k) % devices.length], where: places[(i + k * 2) % places.length], ip: `${80 + ((i * 7 + k) % 120)}.${(i * 13 + k * 3) % 255}.${(i * 29) % 255}.${(k * 41 + i) % 255}`, ago: k === 0 ? between(1, 600) : between(800, 9000), current: i === 0 && k === 0 })),
  })),
)

export const userOf = (id?: number) => users.find((u) => u.id === id)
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

type Row = [string, GameId, string, string, string, number, ServerStatus, number, number?]

const rows: Row[] = [
  ['Survival SMP', 'minecraft', 'paper', '1.21.4', 'fsn1', 1, 'running', 8],
  ['Lobby', 'minecraft', 'velocity', '3.4.0', 'fsn1', 1, 'running', 2],
  ['Creative plots', 'minecraft', 'purpur', '1.21.4', 'fsn1', 1, 'running', 6],
  ['All the Mods 10', 'minecraft', 'neoforge', '1.21.1', 'hel2', 1, 'offline', 12],
  ['Fabric skyblock', 'minecraft', 'fabric', '1.21.4', 'hel2', 1, 'crashed', 6],
  ['Rust monthly', 'rust', 'oxide', 'Release', 'fsn2', 1, 'running', 14],
  ['SMP bot', 'discord', 'node', '22 LTS', 'fsn1', 1, 'running', 1],
  ['Viking weekends', 'valheim', 'bepinex', 'Public', 'fsn1', 1, 'running', 6],
  ['Palworld co-op', 'palworld', 'palworld', 'v0.4.13', 'hel2', 1, 'offline', 16],
  ['Terraria journey', 'terraria', 'tmodloader', '2024.12', 'fsn1', 1, 'running', 3],
  ['Staging', 'minecraft', 'folia', '1.21.4', 'fsn1', 2, 'running', 4],
  ['Kitsune Network', 'minecraft', 'paper', '1.21.4', 'fsn2', 5, 'running', 10],
  ['Kitsune Proxy', 'minecraft', 'velocity', '3.4.0', 'fsn2', 5, 'running', 2],
  ['Blockwright Builds', 'minecraft', 'purpur', '1.21.3', 'fsn2', 6, 'running', 6],
  ['Void SMP', 'minecraft', 'paper', '1.21.1', 'ash1', 7, 'running', 8],
  ['Oxide Wipe Weekly', 'rust', 'carbon', 'Release', 'ash1', 8, 'running', 16],
  ['Pixel Prison', 'minecraft', 'paper', '1.20.4', 'ash1', 9, 'running', 8],
  ['Emberline RPG', 'minecraft', 'neoforge', '1.21.1', 'fsn2', 10, 'starting', 12],
  ['Northwind Valheim', 'valheim', 'valheim-vanilla', 'Public', 'hel2', 11, 'running', 4],
  ['Cobalt Factions', 'minecraft', 'spigot', '1.20.1', 'ash1', 12, 'suspended', 6],
  ['Tinker Labs', 'minecraft', 'fabric', '1.21.4', 'fsn2', 13, 'running', 6],
  ['Wavecraft Hub', 'minecraft', 'paper', '1.21.4', 'hel2', 14, 'running', 4],
  ['Redstone Academy', 'minecraft', 'paper', '1.21.4', 'fsn1', 15, 'running', 4],
  ['Oakhaven Towny', 'minecraft', 'purpur', '1.21.1', 'ash1', 16, 'running', 10],
  ['Skyward Islands', 'minecraft', 'fabric', '1.21.1', 'sin1', 17, 'running', 6],
  ['Ironclad Wars', 'minecraft', 'paper', '1.20.6', 'ash1', 18, 'suspended', 8],
  ['Moss Garden', 'minecraft', 'vanilla', '1.21.4', 'fsn1', 19, 'offline', 3],
  ['Glacier Survival', 'minecraft', 'paper', '1.21.4', 'hel2', 20, 'running', 6],
  ['Lumen Bot', 'discord', 'python', '3.13', 'fsn2', 21, 'running', 1],
  ['Quarry Bedrock', 'bedrock', 'bds', '1.21.51', 'fsn1', 22, 'running', 3],
  ['Saltmarsh Terraria', 'terraria', 'tshock', '5.2.1', 'hil1', 23, 'offline', 2],
  ['Nebula Pals', 'palworld', 'palworld', 'v0.4.13', 'ash1', 24, 'running', 16],
  ['Copperfield Creative', 'minecraft', 'paper', '1.21.4', 'hil1', 25, 'offline', 4],
  ['Frostbyte Modded', 'minecraft', 'forge', '1.20.1', 'hil1', 28, 'offline', 10],
  ['Wildgrove Rust', 'rust', 'rust-vanilla', 'Release', 'fsn2', 29, 'installing', 12],
  ['Starling Bot', 'discord', 'go', '1.23', 'sin1', 30, 'running', 1],
  ['Bramble Pocket', 'bedrock', 'pocketmine', '5.23.1', 'sin1', 31, 'moving', 2],
  ['Kitsune Events', 'minecraft', 'paper', '1.21.4', 'fsn2', 5, 'offline', 4],
  ['Tinker Quilt', 'minecraft', 'quilt', '1.21.1', 'fsn2', 13, 'running', 4],
  ['Void Creative', 'minecraft', 'purpur', '1.21.1', 'ash1', 7, 'running', 4],
  ['Pixel Lobby', 'minecraft', 'velocity', '3.3.0', 'ash1', 9, 'running', 2],
]

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const hex = () => Array.from({ length: 8 }, () => '0123456789abcdef'[Math.floor(rnd() * 16)]).join('')

export const servers = reactive<AdminServer[]>(
  rows.map(([name, game, software, version, node, owner, status, memory], i) => {
    const g = games.find((x) => x.id === game)!
    const live = status === 'running' || status === 'starting'
    const base = g.port ?? 25565
    const port = base + (i % 9)
    return {
      id: slug(name),
      name,
      owner,
      node,
      game,
      software,
      version,
      status,
      memory,
      cpu: Math.max(100, g.cpu * 100),
      disk: Math.max(10, g.disk + (i % 3) * 10),
      memUsed: live ? +(memory * (0.35 + rnd() * 0.5)).toFixed(1) : 0,
      cpuUsed: live ? between(4, 70) : 0,
      diskUsed: +(g.disk * (0.15 + rnd() * 0.6)).toFixed(1),
      port,
      ports: i % 4 === 0 ? [port, port + 100] : [port],
      databases: game === 'minecraft' ? i % 3 : 0,
      backups: between(0, 12),
      created: between(2, 280),
      image: game === 'minecraft' ? (version.startsWith('1.20') ? 'Java 17' : 'Java 21') : game === 'discord' ? software === 'node' ? 'Node 22' : software === 'python' ? 'Python 3.13' : 'Go 1.23' : 'SteamCMD Debian',
      startup: '',
      uuid: `${hex()}-${hex().slice(0, 4)}-${hex().slice(0, 4)}`,
    }
  }),
)

export const serverOf = (id?: string) => servers.find((s) => s.id === id)
export const serversOn = (node: string) => servers.filter((s) => s.node === node)
export const serversOf = (user: number) => servers.filter((s) => s.owner === user)

export type TemplateVar = { name: string; env: string; desc: string; value: string; rules: string; visible: boolean; editable: boolean }
export type Parser = { file: string; parser: 'properties' | 'yaml' | 'json' | 'ini' | 'file'; find: [string, string][] }

export type Template = {
  id: string
  game: GameId
  software: string
  name: string
  desc: string
  author: string
  source: 'built-in' | 'imported' | 'store'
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

const mcVars = (sw: string): TemplateVar[] => [
  { name: 'Server jar', env: 'SERVER_JARFILE', desc: 'The jar the server starts from.', value: 'server.jar', rules: 'required|regex:/^([\\w\\d._-]+)(\\.jar)$/', visible: true, editable: true },
  { name: 'Minecraft version', env: 'MINECRAFT_VERSION', desc: 'Which version to install. latest picks the newest release.', value: 'latest', rules: 'required|string|max:20', visible: true, editable: true },
  { name: 'Build number', env: 'BUILD_NUMBER', desc: `Which ${sw} build to use. latest picks the newest.`, value: 'latest', rules: 'required|string|max:20', visible: true, editable: true },
  { name: 'Download URL', env: 'DL_PATH', desc: 'Download a jar from here instead. Leave empty to use the version above.', value: '', rules: 'nullable|url', visible: false, editable: false },
]

const rustVars: TemplateVar[] = [
  { name: 'Server name', env: 'HOSTNAME', desc: 'Shown in the server browser.', value: 'A Rust server', rules: 'required|string|max:60', visible: true, editable: true },
  { name: 'Map', env: 'LEVEL', desc: 'Procedural Map, Barren or a custom map.', value: 'Procedural Map', rules: 'required|string|in:Procedural Map,Barren,HapisIsland,SavasIsland', visible: true, editable: true },
  { name: 'World size', env: 'WORLD_SIZE', desc: 'Between 1000 and 6000.', value: '3000', rules: 'required|integer|between:1000,6000', visible: true, editable: true },
  { name: 'Seed', env: 'WORLD_SEED', desc: 'Leave empty for a random seed.', value: '', rules: 'nullable|integer', visible: true, editable: true },
  { name: 'Max players', env: 'MAX_PLAYERS', desc: 'How many can join at once.', value: '50', rules: 'required|integer|min:1|max:500', visible: true, editable: true },
  { name: 'RCON password', env: 'RCON_PASS', desc: 'For remote admin tools.', value: 'CHANGEME', rules: 'required|string|min:8', visible: true, editable: true },
]

const valheimVars: TemplateVar[] = [
  { name: 'Server name', env: 'SRV_NAME', desc: 'Shown in the server list.', value: 'Valheim', rules: 'required|string|max:64', visible: true, editable: true },
  { name: 'World', env: 'WORLD_NAME', desc: 'The save file name.', value: 'Dedicated', rules: 'required|alpha_dash|max:32', visible: true, editable: true },
  { name: 'Password', env: 'PASSWORD', desc: 'At least 5 characters, and not part of the name.', value: '', rules: 'required|string|min:5', visible: true, editable: true },
  { name: 'Crossplay', env: 'CROSSPLAY', desc: 'Let Xbox and Game Pass players join.', value: '1', rules: 'required|boolean', visible: true, editable: true },
]

const simpleVars = (label: string, env: string, value: string): TemplateVar[] => [
  { name: label, env, desc: 'Passed to the server on start.', value, rules: 'required|string|max:64', visible: true, editable: true },
  { name: 'Max players', env: 'MAX_PLAYERS', desc: 'How many can join at once.', value: '16', rules: 'required|integer|min:1|max:64', visible: true, editable: true },
]

const botVars = (lang: string): TemplateVar[] => [
  { name: 'Git repository', env: 'GIT_ADDRESS', desc: 'Cloned on install. Leave empty to upload files yourself.', value: '', rules: 'nullable|url', visible: true, editable: true },
  { name: 'Branch', env: 'BRANCH', desc: 'Which branch to check out.', value: 'main', rules: 'nullable|string|max:64', visible: true, editable: true },
  { name: 'Start file', env: lang === 'go' ? 'EXECUTABLE' : 'MAIN_FILE', desc: 'The file the bot starts from.', value: lang === 'node' ? 'index.js' : lang === 'python' ? 'bot.py' : 'bot', rules: 'required|string|max:64', visible: true, editable: true },
  { name: 'Install packages', env: 'AUTO_UPDATE', desc: 'Run the package manager before every start.', value: '1', rules: 'required|boolean', visible: true, editable: true },
]

const mcInstall = (sw: string) => `#!/bin/ash
apk add --no-cache curl jq

cd /mnt/server
PROJECT=${sw}

if [ "\${MINECRAFT_VERSION}" = "latest" ]; then
  MINECRAFT_VERSION=$(curl -s https://api.papermc.io/v2/projects/\${PROJECT} | jq -r '.versions[-1]')
fi

if [ "\${BUILD_NUMBER}" = "latest" ]; then
  BUILD_NUMBER=$(curl -s https://api.papermc.io/v2/projects/\${PROJECT}/versions/\${MINECRAFT_VERSION} | jq -r '.builds[-1]')
fi

JAR=\${PROJECT}-\${MINECRAFT_VERSION}-\${BUILD_NUMBER}.jar
echo "Downloading \${JAR}"
curl -fsSL -o \${SERVER_JARFILE} https://api.papermc.io/v2/projects/\${PROJECT}/versions/\${MINECRAFT_VERSION}/builds/\${BUILD_NUMBER}/downloads/\${JAR}

if [ ! -f server.properties ]; then
  echo "server-port=\${SERVER_PORT}" > server.properties
fi

echo "eula=true" > eula.txt
echo "Install finished"`

const steamInstall = (app: number) => `#!/bin/bash
cd /tmp
mkdir -p /mnt/server/steamcmd
curl -sSL -o steamcmd.tar.gz https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz
tar -xzvf steamcmd.tar.gz -C /mnt/server/steamcmd

cd /mnt/server/steamcmd
export HOME=/mnt/server
./steamcmd.sh +force_install_dir /mnt/server +login anonymous +app_update ${app} validate +quit

mkdir -p /mnt/server/.steam/sdk64
cp -v linux64/steamclient.so /mnt/server/.steam/sdk64/steamclient.so
echo "Install finished"`

const botInstall = (lang: string) => `#!/bin/bash
cd /mnt/server

if [ -n "\${GIT_ADDRESS}" ]; then
  git clone --single-branch --branch \${BRANCH} \${GIT_ADDRESS} .
fi

${lang === 'node' ? 'if [ -f package.json ]; then npm install --omit=dev; fi' : lang === 'python' ? 'if [ -f requirements.txt ]; then pip install -U --prefix .local -r requirements.txt; fi' : 'if [ -f go.mod ]; then go build -o ${EXECUTABLE} .; fi'}
echo "Install finished"`

function details(game: GameId, sw: string, name: string): Omit<Template, 'id' | 'game' | 'software' | 'name' | 'desc' | 'author' | 'source' | 'updated'> {
  if (game === 'minecraft') {
    const proxy = sw === 'velocity'
    return {
      images: [
        { label: 'Java 21', image: 'ghcr.io/imperiumhq/images:java_21' },
        { label: 'Java 17', image: 'ghcr.io/imperiumhq/images:java_17' },
        { label: 'Java 11', image: 'ghcr.io/imperiumhq/images:java_11' },
        { label: 'Java 8', image: 'ghcr.io/imperiumhq/images:java_8' },
      ],
      startup: proxy ? 'java -Xms128M -Xmx{{SERVER_MEMORY}}M -XX:+UseG1GC -jar {{SERVER_JARFILE}}' : 'java -Xms128M -XX:MaxRAMPercentage=95.0 -Dterminal.jline=false -jar {{SERVER_JARFILE}} --nogui --port {{SERVER_PORT}}',
      stop: proxy ? 'end' : 'stop',
      done: proxy ? 'Done (' : ')! For help, type ',
      vars: mcVars(name),
      installImage: 'ghcr.io/imperiumhq/installers:alpine',
      install: mcInstall(sw === 'vanilla' ? 'paper' : sw),
      parsers: proxy
        ? [{ file: 'velocity.toml', parser: 'file', find: [['bind = ', 'bind = "0.0.0.0:{{server.build.default.port}}"']] }]
        : [
            { file: 'server.properties', parser: 'properties', find: [['server-ip', '0.0.0.0'], ['server-port', '{{server.build.default.port}}'], ['query.port', '{{server.build.default.port}}']] },
            { file: 'spigot.yml', parser: 'yaml', find: [['settings.restart-script', './start.sh']] },
          ],
      features: ['eula', 'java_version', 'pid_limit'],
    }
  }
  if (game === 'bedrock') {
    return {
      images: [{ label: 'Debian', image: 'ghcr.io/imperiumhq/images:debian' }],
      startup: sw === 'bds' ? './bedrock_server' : './bin/php7/bin/php ./PocketMine-MP.phar --no-wizard',
      stop: 'stop',
      done: 'Server started',
      vars: simpleVars('Server name', 'SERVERNAME', 'Bedrock server'),
      installImage: 'ghcr.io/imperiumhq/installers:debian',
      install: `#!/bin/bash\ncd /mnt/server\ncurl -fsSL -o bedrock.zip "$DOWNLOAD_URL"\nunzip -o bedrock.zip\nrm bedrock.zip\necho "Install finished"`,
      parsers: [{ file: 'server.properties', parser: 'properties', find: [['server-port', '{{server.build.default.port}}'], ['server-name', '{{server.build.env.SERVERNAME}}']] }],
      features: ['eula'],
    }
  }
  if (game === 'rust') {
    return {
      images: [{ label: 'SteamCMD Debian', image: 'ghcr.io/imperiumhq/games:rust' }],
      startup: './RustDedicated -batchmode +server.port {{SERVER_PORT}} +server.queryport {{QUERY_PORT}} +server.identity "rust" +rcon.port {{RCON_PORT}} +rcon.web true +server.hostname "{{HOSTNAME}}" +server.level "{{LEVEL}}" +server.worldsize "{{WORLD_SIZE}}" +server.seed "{{WORLD_SEED}}" +server.maxplayers {{MAX_PLAYERS}} +rcon.password "{{RCON_PASS}}"',
      stop: 'quit',
      done: 'Server startup complete',
      vars: rustVars,
      installImage: 'ghcr.io/imperiumhq/installers:steamcmd',
      install: steamInstall(258550),
      parsers: [],
      features: ['steam_disk_space'],
    }
  }
  if (game === 'valheim') {
    return {
      images: [{ label: 'SteamCMD Debian', image: 'ghcr.io/imperiumhq/games:source' }],
      startup: './valheim_server.x86_64 -nographics -batchmode -name "{{SRV_NAME}}" -port {{SERVER_PORT}} -world "{{WORLD_NAME}}" -password "{{PASSWORD}}" -crossplay {{CROSSPLAY}}',
      stop: '^C',
      done: 'Game server connected',
      vars: valheimVars,
      installImage: 'ghcr.io/imperiumhq/installers:steamcmd',
      install: steamInstall(896660),
      parsers: [],
      features: [],
    }
  }
  if (game === 'terraria') {
    return {
      images: [{ label: 'Mono', image: 'ghcr.io/imperiumhq/images:mono' }, { label: '.NET 8', image: 'ghcr.io/imperiumhq/images:dotnet_8' }],
      startup: sw === 'tshock' ? './TShock.Server -ip 0.0.0.0 -port {{SERVER_PORT}} -maxplayers {{MAX_PLAYERS}} -world /home/container/worlds/{{WORLD_NAME}}.wld' : './TerrariaServer.bin.x86_64 -config serverconfig.txt',
      stop: 'exit',
      done: 'Server started',
      vars: simpleVars('World name', 'WORLD_NAME', 'world'),
      installImage: 'ghcr.io/imperiumhq/installers:debian',
      install: `#!/bin/bash\ncd /mnt/server\ncurl -fsSL -o server.zip "$DOWNLOAD_URL"\nunzip -o server.zip\nchmod +x TerrariaServer.bin.x86_64\necho "Install finished"`,
      parsers: [{ file: 'serverconfig.txt', parser: 'file', find: [['port=', 'port={{server.build.default.port}}'], ['maxplayers=', 'maxplayers={{server.build.env.MAX_PLAYERS}}']] }],
      features: [],
    }
  }
  if (game === 'palworld') {
    return {
      images: [{ label: 'SteamCMD Debian', image: 'ghcr.io/imperiumhq/games:source' }],
      startup: './PalServer.sh -port={{SERVER_PORT}} -players={{MAX_PLAYERS}} -useperfthreads -NoAsyncLoadingThread -UseMultithreadForDS',
      stop: '^C',
      done: 'Setting breakpad minidump AppID',
      vars: simpleVars('Server name', 'SRV_NAME', 'Palworld'),
      installImage: 'ghcr.io/imperiumhq/installers:steamcmd',
      install: steamInstall(2394010),
      parsers: [{ file: 'Pal/Saved/Config/LinuxServer/PalWorldSettings.ini', parser: 'ini', find: [['ServerName', '{{server.build.env.SRV_NAME}}']] }],
      features: ['steam_disk_space'],
    }
  }
  return {
    images: sw === 'node' ? [{ label: 'Node 22', image: 'ghcr.io/imperiumhq/yolks:nodejs_22' }, { label: 'Node 20', image: 'ghcr.io/imperiumhq/yolks:nodejs_20' }] : sw === 'python' ? [{ label: 'Python 3.13', image: 'ghcr.io/imperiumhq/yolks:python_3.13' }, { label: 'Python 3.12', image: 'ghcr.io/imperiumhq/yolks:python_3.12' }] : [{ label: 'Go 1.23', image: 'ghcr.io/imperiumhq/yolks:go_1.23' }],
    startup: sw === 'node' ? 'if [[ "{{AUTO_UPDATE}}" == "1" ]]; then npm install; fi; node {{MAIN_FILE}}' : sw === 'python' ? 'if [[ "{{AUTO_UPDATE}}" == "1" ]]; then pip install -U --prefix .local -r requirements.txt; fi; python {{MAIN_FILE}}' : './{{EXECUTABLE}}',
    stop: '^C',
    done: 'change this',
    vars: botVars(sw),
    installImage: 'ghcr.io/imperiumhq/installers:debian',
    install: botInstall(sw),
    parsers: [],
    features: [],
  }
}

const authors: Record<string, string> = { paper: 'PaperMC', purpur: 'Purpur', folia: 'PaperMC', fabric: 'FabricMC', quilt: 'QuiltMC', neoforge: 'NeoForged', forge: 'MinecraftForge', velocity: 'PaperMC' }

export const templates = reactive<Template[]>([
  ...games.flatMap((g) =>
    g.software.map((s, i) => ({
      id: s.id,
      game: g.id,
      software: s.id,
      name: s.id === 'vanilla' ? 'Vanilla Minecraft' : s.name,
      desc: s.desc,
      author: authors[s.id] ?? 'Imperium',
      source: 'built-in' as const,
      updated: 3 + i * 11 + g.software.length * 3,
      ...details(g.id, s.id, s.name),
    })),
  ),
  {
    id: 'spigot',
    game: 'minecraft',
    software: 'spigot',
    name: 'Spigot',
    desc: 'Imported from the old panel, built with BuildTools',
    author: 'parker@pterodactyl.io',
    source: 'imported',
    updated: 46,
    ...details('minecraft', 'spigot', 'Spigot'),
  },
])

export const templateOf = (id?: string) => templates.find((t) => t.id === id)
export const serversUsing = (t: Template) => servers.filter((s) => (s.template ? s.template === t.id : s.software === t.software))

export type StoreItem = { id: string; name: string; game: GameId; software?: string; loader?: string; author: string; desc: string; installs: number; versions: string[]; updated: number; installed?: boolean; verified?: boolean }

export const store = reactive<StoreItem[]>([
  { id: 'paper-geyser', name: 'Paper with Geyser', game: 'minecraft', loader: 'paper', author: 'GeyserMC', desc: 'Paper plus Geyser and Floodgate, so Bedrock players can join Java servers.', installs: 18420, versions: ['2.6.1', '2.6.0', '2.5.4'], updated: 3, verified: true },
  { id: 'spigot-bt', name: 'Spigot (BuildTools)', game: 'minecraft', loader: 'spigot', author: 'SpigotMC', desc: 'Builds Spigot from source on install. Slower to set up, but always the official build.', installs: 9210, versions: ['1.21.4', '1.21.3', '1.20.6'], updated: 9, verified: true },
  { id: 'craftbukkit', name: 'CraftBukkit', game: 'minecraft', loader: 'bukkit', author: 'Bukkit', desc: 'The original plugin server, for very old plugins that need it.', installs: 2140, versions: ['1.21.4', '1.20.4', '1.12.2'], updated: 30 },
  { id: 'bungeecord', name: 'BungeeCord', game: 'minecraft', loader: 'bungeecord', author: 'SpigotMC', desc: 'The classic proxy. Velocity is faster, but plenty of networks still run Bungee.', installs: 7350, versions: ['1.21-R0.1', '1.20-R0.2'], updated: 21, verified: true },
  { id: 'waterfall', name: 'Waterfall', game: 'minecraft', loader: 'waterfall', author: 'PaperMC', desc: 'A BungeeCord fork. No longer updated, kept for networks that rely on it.', installs: 3820, versions: ['1.21-584', '1.20-569'], updated: 210 },
  { id: 'velocity-geyser', name: 'Velocity with Geyser', game: 'minecraft', loader: 'velocity', author: 'GeyserMC', desc: 'A Velocity proxy with Geyser set up for Bedrock players.', installs: 5110, versions: ['3.4.0', '3.3.0'], updated: 5, verified: true },
  { id: 'fabric-perf', name: 'Fabric performance', game: 'minecraft', loader: 'fabric', author: 'CaffeineMC', desc: 'Fabric with Lithium, FerriteCore and Krypton already in the mods folder.', installs: 6630, versions: ['0.16.9', '0.16.7'], updated: 12 },
  { id: 'quilt-server', name: 'Quilt server', game: 'minecraft', loader: 'quilt', author: 'QuiltMC', desc: 'The official Quilt installer, runs Fabric mods too.', installs: 1290, versions: ['0.27.1', '0.26.4'], updated: 18 },
  { id: 'forge-legacy', name: 'Forge 1.12.2', game: 'minecraft', loader: 'forge', author: 'MinecraftForge', desc: 'For classic modpacks like RLCraft and SevTech. Uses Java 8.', installs: 8840, versions: ['14.23.5.2860'], updated: 400, verified: true },
  { id: 'neoforge-atm', name: 'All the Mods 10', game: 'minecraft', loader: 'neoforge', author: 'ATMTeam', desc: 'Installs the full pack and its server files in one go.', installs: 4210, versions: ['3.2', '3.1', '3.0'], updated: 7 },
  { id: 'folia-region', name: 'Folia for big worlds', game: 'minecraft', loader: 'folia', author: 'PaperMC', desc: 'Folia with sane defaults for 200+ players.', installs: 860, versions: ['1.21.4', '1.21.3'], updated: 14 },
  { id: 'nukkit', name: 'PowerNukkitX', game: 'bedrock', author: 'PowerNukkitX', desc: 'A Java server for Bedrock players, with plugin support.', installs: 1730, versions: ['2.0.0', '1.20.40'], updated: 26 },
  { id: 'rust-carbon', name: 'Rust with Carbon', game: 'rust', author: 'CarbonCommunity', desc: 'Carbon instead of Oxide. Runs Oxide plugins, uses less memory.', installs: 3120, versions: ['Production', 'Preview'], updated: 4, verified: true },
  { id: 'valheim-plus', name: 'Valheim Plus', game: 'valheim', author: 'Grantapher', desc: 'BepInEx with Valheim Plus and a config you can edit from Files.', installs: 2280, versions: ['0.9.13', '0.9.12'], updated: 40 },
  { id: 'tshock-sss', name: 'TShock with SSC', game: 'terraria', author: 'Pryaxis', desc: 'TShock with server-side characters turned on.', installs: 1410, versions: ['5.2.1', '5.2.0'], updated: 33 },
  { id: 'paldefender', name: 'Palworld with PalDefender', game: 'palworld', author: 'Ultimeit', desc: 'Anti-cheat and admin tools for public Palworld servers.', installs: 2690, versions: ['1.2.4', '1.2.3'], updated: 6 },
  { id: 'bun-bot', name: 'Bun bot', game: 'discord', software: 'node', author: 'oven-sh', desc: 'Runs TypeScript bots on Bun, no build step.', installs: 1920, versions: ['1.1.42', '1.1.38'], updated: 2 },
  { id: 'redbot', name: 'Red Discord Bot', game: 'discord', software: 'python', author: 'Cog-Creators', desc: 'A self-hosted, modular bot with hundreds of community cogs.', installs: 3460, versions: ['3.5.14', '3.5.13'], updated: 15, verified: true },
])

export type DbHost = { id: number; name: string; host: string; port: number; user: string; node: string | null; databases: number; max: number; engine: string; ok: boolean; password?: string }

export const dbHosts = reactive<DbHost[]>([
  { id: 1, name: 'Falkenstein MariaDB', host: 'db-fsn.internal.example.net', port: 3306, user: 'imperium', node: 'fsn1', databases: 14, max: 100, engine: 'MariaDB 11.4', ok: true },
  { id: 2, name: 'Helsinki MariaDB', host: 'db-hel.internal.example.net', port: 3306, user: 'imperium', node: 'hel2', databases: 6, max: 50, engine: 'MariaDB 11.4', ok: true },
  { id: 3, name: 'Ashburn MySQL', host: '10.20.0.4', port: 3306, user: 'panel', node: 'ash1', databases: 9, max: 50, engine: 'MySQL 8.4', ok: true },
  { id: 4, name: 'Shared Postgres', host: 'pg.internal.example.net', port: 5432, user: 'imperium', node: null, databases: 3, max: 25, engine: 'PostgreSQL 17', ok: false },
])

export type Mount = { id: number; name: string; desc: string; source: string; target: string; readOnly: boolean; userMountable: boolean; nodes: string[]; templates: string[] }

export const mounts = reactive<Mount[]>([
  { id: 1, name: 'Shared maps', desc: 'Pre-generated worlds anyone can copy from.', source: '/srv/shared/maps', target: '/home/container/shared-maps', readOnly: true, userMountable: true, nodes: ['fsn1', 'fsn2'], templates: ['paper', 'purpur', 'fabric'] },
  { id: 2, name: 'Modpack cache', desc: 'Saves downloading big packs over and over.', source: '/var/cache/imperium/modpacks', target: '/home/container/.cache/packs', readOnly: true, userMountable: false, nodes: ['fsn1', 'fsn2', 'hel2'], templates: ['neoforge', 'forge', 'fabric', 'quilt'] },
  { id: 3, name: 'Network config', desc: 'Velocity forwarding secret for the whole network.', source: '/srv/network/forwarding', target: '/home/container/network', readOnly: true, userMountable: false, nodes: ['fsn1'], templates: ['velocity', 'paper'] },
])

export type StorageKind = 'local' | 's3' | 'b2'
export type Storage = { id: string; name: string; kind: StorageKind; bucket: string; region: string; endpoint: string; keyId: string; sealed: boolean; used: number; quota: number; keepDaily: number; keepWeekly: number; keepMonthly: number; maxPerServer: number; ok: boolean; tested: number; secret?: string; isDefault?: boolean; backups?: number }

export const storages = reactive<Storage[]>([
  { id: 'b2', name: 'Backblaze B2', kind: 'b2', bucket: 'examplesmp-backups', region: 'eu-central-003', endpoint: 's3.eu-central-003.backblazeb2.com', keyId: '003a8f21c9d0e7b0000000004', sealed: true, used: 1840, quota: 0, keepDaily: 7, keepWeekly: 4, keepMonthly: 3, maxPerServer: 12, ok: true, tested: 42 },
  { id: 's3', name: 'Wasabi US East', kind: 's3', bucket: 'ssmp-us-backups', region: 'us-east-1', endpoint: 's3.wasabisys.com', keyId: 'WSB4K7Q2ZP9XN3TRA1LE', sealed: true, used: 612, quota: 2000, keepDaily: 7, keepWeekly: 2, keepMonthly: 0, maxPerServer: 8, ok: true, tested: 260 },
  { id: 'local', name: 'On the node', kind: 'local', bucket: '/var/lib/imperium/backups', region: '', endpoint: '', keyId: '', sealed: false, used: 286, quota: 0, keepDaily: 3, keepWeekly: 0, keepMonthly: 0, maxPerServer: 4, ok: true, tested: 0 },
])

export type AuditKind = 'nodes' | 'servers' | 'users' | 'templates' | 'settings' | 'auth' | 'updates'
export type Audit = { id: number; at: number; who: string; kind: AuditKind; text: string; target?: string; ip?: string; meta?: [string, string][]; danger?: boolean }

export const audit = reactive<Audit[]>([
  { id: 1, at: 4, who: 'mara', kind: 'servers', text: 'raised the memory on', target: 'Survival SMP', ip: '198.51.100.28', meta: [['Memory', '6 GB → 8 GB'], ['CPU', 'unchanged']] },
  { id: 2, at: 11, who: 'System', kind: 'nodes', text: 'lost contact with', target: 'Hillsboro 1', meta: [['Last heartbeat', '14 min ago'], ['Servers affected', '3']], danger: true },
  { id: 3, at: 26, who: 'theo', kind: 'users', text: 'logged in as', target: 'kitsune', ip: '198.51.100.36', meta: [['Reason', 'Ticket #2214, plugin errors'], ['Session', 'ended after 6 min']] },
  { id: 4, at: 38, who: 'luckyz', kind: 'templates', text: 'edited the install script of', target: 'Paper', ip: '198.51.100.27', meta: [['Lines', '+3 −1']] },
  { id: 5, at: 52, who: 'System', kind: 'servers', text: 'restarted after a crash', target: 'Fabric skyblock', meta: [['Reason', 'Out of memory'], ['Exit code', '137']], danger: true },
  { id: 6, at: 75, who: 'mara', kind: 'servers', text: 'started moving', target: 'Bramble Pocket', ip: '198.51.100.28', meta: [['From', 'Singapore 1'], ['To', 'Falkenstein 2']] },
  { id: 7, at: 96, who: 'juno', kind: 'users', text: 'suspended', target: 'ironclad', ip: '198.51.100.23', meta: [['Reason', 'Chargeback on the host’s store']], danger: true },
  { id: 8, at: 130, who: 'luckyz', kind: 'nodes', text: 'started draining', target: 'Singapore 1', ip: '198.51.100.27', meta: [['Servers to move', '3']] },
  { id: 9, at: 190, who: 'System', kind: 'servers', text: 'could not back up', target: 'Oakhaven Towny', meta: [['Storage', 'Wasabi US East'], ['Error', 'Timed out after 10 min']], danger: true },
  { id: 10, at: 240, who: 'luckyz', kind: 'settings', text: 'turned on two-factor for every admin', ip: '198.51.100.27' },
  { id: 11, at: 320, who: 'mara', kind: 'templates', text: 'imported the egg', target: 'Spigot', ip: '198.51.100.28', meta: [['From', 'egg-spigot.json'], ['Variables', '4']] },
  { id: 12, at: 410, who: 'theo', kind: 'servers', text: 'reinstalled', target: 'Wildgrove Rust', ip: '198.51.100.36' },
  { id: 13, at: 600, who: 'luckyz', kind: 'updates', text: 'updated the panel to 0.9.3', ip: '198.51.100.27', meta: [['From', '0.9.2'], ['Took', '48 s']] },
  { id: 14, at: 720, who: 'luckyz', kind: 'auth', text: 'signed in with a passkey', ip: '198.51.100.27' },
  { id: 15, at: 860, who: 'mara', kind: 'users', text: 'invited', target: 'driftwood', ip: '198.51.100.28' },
  { id: 16, at: 1100, who: 'System', kind: 'nodes', text: 'updated the daemon on', target: 'Ashburn 1', meta: [['Version', '0.4.1 → 0.4.2']] },
  { id: 17, at: 1300, who: 'juno', kind: 'servers', text: 'unsuspended', target: 'Kitsune Events', ip: '198.51.100.23' },
  { id: 18, at: 1500, who: 'mara', kind: 'settings', text: 'changed the email provider to Resend', ip: '198.51.100.28' },
  { id: 19, at: 1720, who: 'luckyz', kind: 'nodes', text: 'added the node', target: 'Falkenstein 2', ip: '198.51.100.27', meta: [['Hardware', '16 cores, 128 GB, 3.6 TB']] },
  { id: 20, at: 2100, who: 'theo', kind: 'auth', text: 'failed to sign in twice', ip: '198.51.100.16', danger: true },
  { id: 21, at: 2500, who: 'mara', kind: 'servers', text: 'created', target: 'Tinker Quilt', ip: '198.51.100.28', meta: [['Owner', 'tinkerer'], ['Node', 'Falkenstein 2']] },
  { id: 22, at: 2900, who: 'luckyz', kind: 'settings', text: 'connected Cloudflare for free subdomains', ip: '198.51.100.27' },
  { id: 23, at: 3400, who: 'System', kind: 'servers', text: 'crashed three times in an hour', target: 'Pixel Prison', meta: [['Action', 'Stopped restarting it']], danger: true },
  { id: 24, at: 4100, who: 'juno', kind: 'users', text: 'reset two-factor for', target: 'pixelfox', ip: '198.51.100.23' },
  { id: 25, at: 5200, who: 'luckyz', kind: 'templates', text: 'installed from the store', target: 'Paper with Geyser', ip: '198.51.100.27', meta: [['Version', '2.6.0']] },
  { id: 26, at: 6600, who: 'mara', kind: 'settings', text: 'changed sign-ups to invite only', ip: '198.51.100.28' },
  { id: 27, at: 8100, who: 'luckyz', kind: 'users', text: 'gave the Support role to', target: 'juno', ip: '198.51.100.27' },
])

export type Problem = { id: number; tone: 'bad' | 'warn'; kind: 'crash' | 'node' | 'backup' | 'disk' | 'update'; title: string; body: string; ago: number; to: string }

export const problems = reactive<Problem[]>([
  { id: 1, tone: 'bad', kind: 'node', title: 'Hillsboro 1 is offline', body: 'No heartbeat for 14 minutes. 3 servers are down with it.', ago: 14, to: 'nodes/hil1' },
  { id: 2, tone: 'bad', kind: 'crash', title: 'Fabric skyblock keeps crashing', body: 'Out of memory twice in the last hour. It has 6 GB.', ago: 52, to: 'servers/fabric-skyblock' },
  { id: 3, tone: 'warn', kind: 'backup', title: 'A backup failed on Oakhaven Towny', body: 'Wasabi US East timed out after 10 minutes.', ago: 190, to: 'storage' },
  { id: 4, tone: 'warn', kind: 'disk', title: 'Ashburn 1 is 85% full', body: '184 GB left. Move a server or grow the disk soon.', ago: 300, to: 'nodes/ash1' },
  { id: 5, tone: 'warn', kind: 'update', title: 'Helsinki 2 runs an older daemon', body: '0.4.1, the newest is 0.4.2.', ago: 1500, to: 'updates' },
])

export type AppKey = { id: number; name: string; prefix: string; scopes: string[]; by: string; created: number; used: number; expires: string; ips: string }

export const appScopes = [
  { group: 'Nodes', items: [{ id: 'nodes:read', label: 'Read nodes' }, { id: 'nodes:write', label: 'Change nodes' }] },
  { group: 'Servers', items: [{ id: 'servers:read', label: 'Read servers' }, { id: 'servers:write', label: 'Create and change servers' }, { id: 'servers:power', label: 'Power and suspend' }] },
  { group: 'People', items: [{ id: 'users:read', label: 'Read users' }, { id: 'users:write', label: 'Create and change users' }] },
  { group: 'Templates', items: [{ id: 'templates:read', label: 'Read templates' }, { id: 'templates:write', label: 'Change templates' }] },
  { group: 'Other', items: [{ id: 'locations:read', label: 'Read locations' }, { id: 'audit:read', label: 'Read the audit log' }] },
]

export const appKeys = reactive<AppKey[]>([
  { id: 1, name: 'WHMCS billing', prefix: 'imp_app_4kQ9', scopes: ['servers:read', 'servers:write', 'servers:power', 'users:read', 'users:write', 'nodes:read', 'templates:read', 'locations:read'], by: 'luckyz', created: 120 * 1440, used: 3, expires: 'Never', ips: '198.51.100.22' },
  { id: 2, name: 'Status page', prefix: 'imp_app_Zt2m', scopes: ['nodes:read', 'servers:read'], by: 'mara', created: 41 * 1440, used: 1, expires: 'In 49 days', ips: '' },
  { id: 3, name: 'Grafana exporter', prefix: 'imp_app_r7Hc', scopes: ['nodes:read', 'servers:read', 'audit:read'], by: 'mara', created: 18 * 1440, used: 0, expires: 'In 72 days', ips: '10.0.0.0/8' },
  { id: 4, name: 'Old Discord bot', prefix: 'imp_app_b1Xw', scopes: ['servers:read', 'servers:power'], by: 'theo', created: 200 * 1440, used: 64 * 1440, expires: 'Never', ips: '' },
])

export type Announcement = { id: number; title: string; body: string; tone: 'info' | 'warn' | 'good'; audience: string; starts: string; ends: string; status: 'live' | 'scheduled' | 'ended' | 'draft'; dismissible: boolean; link?: string; views: number }

export const announcements = reactive<Announcement[]>([
  { id: 1, title: 'Hillsboro 1 is down', body: 'We are looking into it. Servers on that node will come back on their own.', tone: 'warn', audience: 'node:hil1', starts: 'Today, 19:02', ends: 'When resolved', status: 'live', dismissible: false, views: 41 },
  { id: 2, title: 'Maintenance on Sunday', body: 'Falkenstein nodes restart between 04:00 and 04:20 CET for kernel updates.', tone: 'info', audience: 'location:eu-central', starts: 'Sun 22 Dec, 00:00', ends: 'Sun 22 Dec, 05:00', status: 'scheduled', dismissible: true, views: 0 },
  { id: 3, title: 'Free subdomains are here', body: 'Pick a name like yourserver.play.example.net from Settings, Network.', tone: 'good', audience: 'everyone', starts: '2 Dec, 12:00', ends: '16 Dec, 12:00', status: 'ended', dismissible: true, link: 'https://docs.imperiumpanel.com/subdomains', views: 1240 },
])

export const panel = reactive({
  version: '0.9.3',
  latest: '0.10.0',
  channel: 'stable' as 'stable' | 'beta',
  checked: 18,
  auto: false,
  window: 'sun-04',
})

export type Release = { version: string; date: string; kind: 'panel' | 'daemon'; notes: { t: 'new' | 'fix' | 'change'; s: string }[] }

export const releases: Release[] = [
  {
    version: '0.10.0',
    date: '17 Dec 2026',
    kind: 'panel',
    notes: [
      { t: 'new', s: 'Template store, with community templates and one-click installs' },
      { t: 'new', s: 'Move servers between nodes without stopping them for long' },
      { t: 'new', s: 'Announcements can target a node or a location' },
      { t: 'change', s: 'The audit log keeps 180 days instead of 90' },
      { t: 'fix', s: 'Ports added in bulk no longer skip the last one in a range' },
      { t: 'fix', s: 'Passkeys work on Firefox for Android' },
    ],
  },
  {
    version: '0.9.3',
    date: '2 Dec 2026',
    kind: 'panel',
    notes: [
      { t: 'new', s: 'Free subdomains through Cloudflare' },
      { t: 'fix', s: 'Suspended users could still see their backups list' },
      { t: 'fix', s: 'The console reconnects after a node restarts' },
    ],
  },
  {
    version: '0.4.2',
    date: '28 Nov 2026',
    kind: 'daemon',
    notes: [
      { t: 'change', s: 'Uses 30% less memory when idle' },
      { t: 'fix', s: 'Backups to B2 retry when a part upload fails' },
    ],
  },
]

export type UpdateRun = { id: number; what: string; from: string; to: string; at: string; by: string; ok: boolean; took: string; rolled?: boolean }

export const updateHistory = reactive<UpdateRun[]>([
  { id: 1, what: 'Panel', from: '0.9.2', to: '0.9.3', at: 'Today, 09:14', by: 'luckyz', ok: true, took: '48 s' },
  { id: 2, what: 'Ashburn 1', from: '0.4.1', to: '0.4.2', at: 'Yesterday, 23:40', by: 'System', ok: true, took: '12 s' },
  { id: 3, what: 'Falkenstein 1', from: '0.4.1', to: '0.4.2', at: '29 Nov, 04:02', by: 'System', ok: true, took: '9 s' },
  { id: 4, what: 'Falkenstein 2', from: '0.4.1', to: '0.4.2', at: '29 Nov, 04:03', by: 'System', ok: true, took: '10 s' },
  { id: 5, what: 'Panel', from: '0.9.1', to: '0.9.2', at: '21 Nov, 18:30', by: 'mara', ok: false, took: '1 min 12 s', rolled: true },
  { id: 6, what: 'Panel', from: '0.9.1', to: '0.9.2', at: '21 Nov, 18:44', by: 'mara', ok: true, took: '51 s' },
  { id: 7, what: 'Singapore 1', from: '0.4.0', to: '0.4.2', at: '28 Nov, 11:20', by: 'luckyz', ok: true, took: '14 s' },
])

export const cloudflare = reactive({
  token: 'cf_live_8hQ2nVx7kLpR3wT9sYb4',
  sealed: true,
  zone: 'example.net',
  zones: [
    { id: 'z1', name: 'example.net', plan: 'Pro' },
    { id: 'z2', name: 'imphq.gg', plan: 'Free' },
    { id: 'z3', name: 'kitsune.network', plan: 'Free' },
  ],
  base: 'play',
  srv: true,
  limit: 2,
  reserved: ['www', 'mail', 'panel', 'api', 'admin', 'status', 'docs', 'play', 'store', 'shop', 'support', 'help', 'discord'],
  records: [
    { id: 1, name: 'survival', type: 'SRV' as const, target: 'fsn1.nodes.example.net:25565', server: 'survival-smp', created: 40 },
    { id: 2, name: 'lobby', type: 'A' as const, target: '198.51.100.33', server: 'lobby', created: 40 },
    { id: 3, name: 'kitsune', type: 'SRV' as const, target: 'fsn2.nodes.example.net:25566', server: 'kitsune-network', created: 22 },
    { id: 4, name: 'voidsmp', type: 'SRV' as const, target: 'ash1.nodes.example.net:25569', server: 'void-smp', created: 16 },
    { id: 5, name: 'towny', type: 'SRV' as const, target: 'ash1.nodes.example.net:25572', server: 'oakhaven-towny', created: 9 },
    { id: 6, name: 'glacier', type: 'SRV' as const, target: 'hel2.nodes.example.net:25565', server: 'glacier-survival', created: 4 },
    { id: 7, name: 'quarry', type: 'A' as const, target: '198.51.100.33', server: 'quarry-bedrock', created: 2 },
  ],
})

export const integrations = reactive({
  modrinth: { key: 'mrp_Xh8Q2kLv9Tz3', sealed: true, on: true, used: 'Used 1,204 times today' },
  curseforge: { key: '', sealed: false, on: false, used: '' },
  steam: { key: '', sealed: false, on: false, used: '' },
})

export const settings = reactive({
  name: 'SurvivalSMP Hosting',
  url: 'https://panel.example.net',
  theme: 'system' as 'light' | 'dark' | 'system',
  timezone: 'Europe/Berlin',
  language: 'en',
  logo: '',
  favicon: '',
  minLength: 10,
  requireMixed: true,
  breached: true,
  adminTwofa: true,
  everyoneTwofa: false,
  passkeys: true,
  sessionDays: 30,
  oauth: {
    discord: { on: true, id: '1184920374619283456', secret: 'Zq8nP2vLx7RkT3wY', sealed: true },
    github: { on: true, id: 'Iv23liR8kQ2xN7pW', secret: 'gh_9fK2mQ7xL3pV8tR', sealed: true },
    google: { on: false, id: '', secret: '', sealed: false },
  },
  oidc: { on: false, name: 'Company SSO', issuer: '', id: '', secret: '', sealed: false, auto: false },
  signups: 'invite' as 'open' | 'invite' | 'off',
  domains: ['example.net'],
  verify: true,
  defaults: { servers: 2, memory: 8, cpu: 200, disk: 40, databases: 2, backups: 5, ports: 2 },
  mail: { provider: 'resend' as 'smtp' | 'resend', from: 'Panel <panel@example.net>', replyTo: 'support@example.net', host: 'smtp.eu.mailgun.org', port: 587, user: 'postmaster@mg.example.net', secure: 'tls', password: 'smtp-secret', key: 're_7Kq2', sealed: true },
  captcha: { on: true, site: '0x4AAAAAAAx9Qz8Lk2mN7pRt', secret: '0x4AAAAAAAx9Qz8Lk2mN7pRtsecret', sealed: true, login: true, signup: true, forgot: true, mode: 'managed' as 'managed' | 'invisible' },
  limits: { apiPerMinute: 240, loginAttempts: 5, lockMinutes: 15, uploadMb: 512, maxBackups: 20, consoleLines: 2000, auditDays: 180 },
})

let live: ReturnType<typeof setInterval> | undefined
export function startAdminLive() {
  if (apiLive) {
    loadAdmin()
    return
  }
  if (live) return
  live = setInterval(() => {
    for (const n of nodes) {
      if (n.status === 'offline') {
        n.heartbeat += 2
        continue
      }
      n.heartbeat = Math.floor(Math.random() * 5) + 1
      const last = n.cpu.at(-1) ?? 20
      n.cpu = [...n.cpu.slice(1), Math.max(2, Math.min(98, Math.round(last + (Math.random() - 0.5) * 9)))]
      n.netIn = [...n.netIn.slice(1), Math.max(1, Math.min(99, Math.round((n.netIn.at(-1) ?? 20) + (Math.random() - 0.5) * 10)))]
      n.netOut = [...n.netOut.slice(1), Math.max(1, Math.min(99, Math.round((n.netOut.at(-1) ?? 20) + (Math.random() - 0.5) * 10)))]
      n.mem = Math.max(1, Math.min(n.memory * 0.97, +(n.mem + (Math.random() - 0.5) * 0.4).toFixed(1)))
    }
    for (const s of servers) {
      if (s.status !== 'running') continue
      s.cpuUsed = Math.max(1, Math.min(99, Math.round(s.cpuUsed + (Math.random() - 0.5) * 6)))
    }
  }, 2000)
}

if (apiLive) clearMock()
