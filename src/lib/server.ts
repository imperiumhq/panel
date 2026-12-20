import { reactive, ref } from 'vue'
import { toast } from './toast'

export type Database = { id: number; name: string; host: string; port: number; user: string; password: string; remote: string; connections: number; max: number; size: number; plugin?: string }

export const dbHost = { host: 'db-fsn1.imperiumhq.gg', port: 3306 }

export const databases = reactive<Database[]>([
  { id: 1, name: 's12_luckperms', host: dbHost.host, port: dbHost.port, user: 'u12_kX9pQe', password: 'v7Lr!q2Hn8ZpWc4T', remote: '%', connections: 4, max: 10, size: 18.4 * 1024 ** 2, plugin: 'LuckPerms' },
  { id: 2, name: 's12_coreprotect', host: dbHost.host, port: dbHost.port, user: 'u12_Mw3tAz', password: 'Qe9#bT1sYx6mRk2L', remote: '%', connections: 2, max: 10, size: 412 * 1024 ** 2, plugin: 'CoreProtect' },
])

export function password(n = 16) {
  const c = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!#%'
  return Array.from({ length: n }, () => c[Math.floor(Math.random() * c.length)]).join('')
}

export type PermGroup = { id: string; label: string; perms: { id: string; label: string; hint: string }[] }

export const permGroups: PermGroup[] = [
  {
    id: 'console',
    label: 'Console',
    perms: [
      { id: 'console.read', label: 'See the console', hint: 'Read the live log' },
      { id: 'console.send', label: 'Send commands', hint: 'Type into the console' },
      { id: 'console.power', label: 'Start, stop and restart', hint: 'Use the power buttons' },
    ],
  },
  {
    id: 'files',
    label: 'Files',
    perms: [
      { id: 'files.read', label: 'Browse and open files', hint: 'Read only' },
      { id: 'files.write', label: 'Edit and upload', hint: 'Change and add files' },
      { id: 'files.delete', label: 'Delete files', hint: 'Removed files go to the bin' },
      { id: 'files.sftp', label: 'Connect over SFTP', hint: 'Use FileZilla and the like' },
    ],
  },
  {
    id: 'backups',
    label: 'Backups',
    perms: [
      { id: 'backups.create', label: 'Make backups', hint: 'Back up now' },
      { id: 'backups.restore', label: 'Restore backups', hint: 'Overwrites the server' },
      { id: 'backups.delete', label: 'Delete backups', hint: 'Locked ones are safe' },
    ],
  },
  {
    id: 'schedules',
    label: 'Schedules',
    perms: [
      { id: 'schedules.read', label: 'See schedules', hint: 'View tasks and history' },
      { id: 'schedules.edit', label: 'Edit schedules', hint: 'Add, change and pause' },
    ],
  },
  {
    id: 'databases',
    label: 'Databases',
    perms: [
      { id: 'databases.read', label: 'See databases', hint: 'Without passwords' },
      { id: 'databases.password', label: 'See passwords', hint: 'Reveal and copy' },
      { id: 'databases.edit', label: 'Create and delete', hint: 'Also rotate passwords' },
    ],
  },
  {
    id: 'players',
    label: 'Players',
    perms: [
      { id: 'players.manage', label: 'Kick and whitelist', hint: 'Everyday moderation' },
      { id: 'players.ban', label: 'Ban players', hint: 'And unban them' },
      { id: 'players.op', label: 'Make operators', hint: 'Gives full in-game power' },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    perms: [
      { id: 'settings.startup', label: 'Change startup', hint: 'Java, flags and variables' },
      { id: 'settings.network', label: 'Change network', hint: 'Ports and subdomain' },
      { id: 'settings.rename', label: 'Rename the server', hint: 'Name and description' },
    ],
  },
]

export const allPerms = permGroups.flatMap((g) => g.perms.map((p) => p.id))

export type Role = 'Viewer' | 'Moderator' | 'Admin'

export const presets: Record<Role, string[]> = {
  Viewer: ['console.read', 'files.read', 'schedules.read', 'databases.read'],
  Moderator: ['console.read', 'console.send', 'console.power', 'files.read', 'backups.create', 'schedules.read', 'databases.read', 'players.manage', 'players.ban'],
  Admin: allPerms.filter((p) => p !== 'settings.rename'),
}

export function roleOf(perms: string[]): Role | 'Custom' {
  const s = [...perms].sort().join()
  for (const r of Object.keys(presets) as Role[]) if ([...presets[r]].sort().join() === s) return r
  return 'Custom'
}

export type SubUser = { id: number; name: string; email: string; perms: string[]; active: number; pending?: boolean; twofa?: boolean }

export const subusers = reactive<SubUser[]>([
  { id: 1, name: 'Mara Okafor', email: 'mara@example.net', perms: [...presets.Admin], active: 12, twofa: true },
  { id: 2, name: 'Theo Lindqvist', email: 'theo.l@proton.me', perms: [...presets.Moderator], active: 60 * 26, twofa: true },
  { id: 3, name: 'Priya Shah', email: 'priya.builds@example.com', perms: [...presets.Viewer, 'files.write'], active: 60 * 24 * 6 },
])

export const owner = { name: 'luckyz', email: 'owner@imperiumhq.gg' }

export function initials(n: string) {
  return n
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('')
}

export type Allocation = { id: number; ip: string; port: number; note: string; primary?: boolean }

export const allocations = reactive<Allocation[]>([
  { id: 1, ip: '198.51.100.19', port: 25565, note: 'Game', primary: true },
  { id: 2, ip: '198.51.100.19', port: 8123, note: 'squaremap web map' },
  { id: 3, ip: '198.51.100.19', port: 24454, note: 'Simple Voice Chat' },
])

export const allocLimit = 5
export const freePorts = [25566, 25567, 25570, 25571, 25580, 25590]

export const subdomain = reactive({ name: 'survival', zone: 'play.imperiumhq.gg', on: true })
export const takenNames = ['hub', 'lobby', 'smp', 'skyblock', 'creative', 'mc', 'minecraft', 'test', 'play', 'admin']

export type Variable = { key: string; label: string; desc: string; value: string; rule: 'number' | 'text' | 'bool' | 'version'; min?: number; max?: number; editable: boolean }

export const variables = reactive<Variable[]>([
  { key: 'SERVER_JARFILE', label: 'Server jar', desc: 'The file Java runs. Change it only if you uploaded your own jar.', value: 'paper-1.21.4-232.jar', rule: 'text', editable: true },
  { key: 'MINECRAFT_VERSION', label: 'Minecraft version', desc: 'Set from the Versions page. Change it there.', value: '1.21.4', rule: 'version', editable: false },
  { key: 'BUILD_NUMBER', label: 'Paper build', desc: 'Use latest to always get the newest build on restart.', value: 'latest', rule: 'text', editable: true },
  { key: 'MAX_PLAYERS', label: 'Player slots', desc: 'How many players can be online at once. Your plan allows up to 40.', value: '20', rule: 'number', min: 1, max: 40, editable: true },
  { key: 'VIEW_DISTANCE', label: 'View distance', desc: 'Chunks sent to each player. Lower is lighter on memory.', value: '10', rule: 'number', min: 2, max: 32, editable: true },
  { key: 'ACCEPT_EULA', label: 'Accept the EULA', desc: 'You agree to the Minecraft EULA. The server will not start without it.', value: 'true', rule: 'bool', editable: true },
])

export const javaImages = [
  { value: 'java25', label: 'Java 25', hint: 'ghcr.io/imperiumhq/java:25', group: 'Recommended' },
  { value: 'java21', label: 'Java 21', hint: 'ghcr.io/imperiumhq/java:21 · best for 1.20.5 and up', group: 'Recommended' },
  { value: 'java17', label: 'Java 17', hint: 'ghcr.io/imperiumhq/java:17 · 1.18 to 1.20.4', group: 'Older versions' },
  { value: 'java11', label: 'Java 11', hint: 'ghcr.io/imperiumhq/java:11 · 1.17', group: 'Older versions' },
  { value: 'java8', label: 'Java 8', hint: 'ghcr.io/imperiumhq/java:8 · 1.16 and below', group: 'Older versions' },
  { value: 'graal21', label: 'GraalVM 21', hint: 'ghcr.io/imperiumhq/graalvm:21', group: 'Other' },
]

export const flagPresets = {
  aikar: {
    label: "Aikar's flags",
    hint: 'Tuned garbage collection. The usual pick for Paper.',
    flags: ['-XX:+UseG1GC', '-XX:+ParallelRefProcEnabled', '-XX:MaxGCPauseMillis=200', '-XX:+UnlockExperimentalVMOptions', '-XX:+DisableExplicitGC', '-XX:+AlwaysPreTouch', '-XX:G1NewSizePercent=30', '-XX:G1MaxNewSizePercent=40', '-XX:G1HeapRegionSize=8M', '-XX:G1ReservePercent=20', '-XX:InitiatingHeapOccupancyPercent=15', '-Dusing.aikars.flags=https://mcflags.emc.gs'],
  },
  default: { label: 'Java default', hint: 'Nothing extra. Fine for small servers.', flags: [] as string[] },
  custom: { label: 'Custom', hint: 'Write your own flags.', flags: [] as string[] },
}

export const startup = reactive({ image: 'java21', flags: 'aikar' as keyof typeof flagPresets, custom: '-XX:+UseZGC -XX:+ZGenerational', memory: 4096, cpu: 200, disk: 20 })

export const settings = reactive({
  name: 'Survival SMP',
  desc: 'Friends-only survival world. Season 4 started in October.',
  autostart: true,
  crash: true,
  crashLimit: 3,
  node: 'fsn1-03',
})

export const sftp = { host: 'sftp.fsn1.imperiumhq.gg', port: 2022, user: 'luckyz.8f3a21c4' }

export const nodes = [
  { value: 'fsn1-03', label: 'Falkenstein 3', hint: 'Germany · this node · 62% full', group: 'Europe' },
  { value: 'fsn1-05', label: 'Falkenstein 5', hint: 'Germany · 31% full', group: 'Europe' },
  { value: 'hel1-01', label: 'Helsinki 1', hint: 'Finland · 48% full', group: 'Europe' },
  { value: 'ash1-02', label: 'Ashburn 2', hint: 'US East · 55% full', group: 'North America' },
  { value: 'hil1-01', label: 'Hillsboro 1', hint: 'US West · 22% full', group: 'North America' },
  { value: 'sin1-01', label: 'Singapore 1', hint: 'Asia · 40% full', group: 'Asia' },
]

export type ActKind = 'power' | 'files' | 'console' | 'backups' | 'users' | 'settings' | 'players'
export type Act = { id: number; at: number; who: string; player?: boolean; kind: ActKind; text: string; detail?: { lines?: { t: '+' | '-' | ' '; s: string }[]; command?: string; meta?: [string, string][] }; ip?: string }

const H = 60
const D = 24 * H

export const activity: Act[] = [
  { id: 1, at: 8, who: 'Mara Okafor', kind: 'files', text: 'edited plugins/LuckPerms/config.yml', ip: '198.51.100.26', detail: { lines: [{ t: ' ', s: 'storage-method: h2' }, { t: '-', s: 'storage-method: h2' }, { t: '+', s: 'storage-method: mysql' }, { t: '+', s: '  address: db-fsn1.imperiumhq.gg:3306' }, { t: '+', s: '  database: s12_luckperms' }], meta: [['Lines', '+3 −1'], ['Size', '14.2 KiB']] } },
  { id: 2, at: 17, who: 'System', kind: 'backups', text: 'made a scheduled backup', detail: { meta: [['Name', 'Scheduled backup'], ['Size', '2.53 GiB'], ['Stored', 'Backblaze B2'], ['Took', '41 seconds']] } },
  { id: 3, at: 34, who: 'Juniper', player: true, kind: 'players', text: 'joined for the first time', detail: { meta: [['UUID', '4f1c…a29e'], ['From', 'Netherlands'], ['Client', '1.21.4 Fabric']] } },
  { id: 4, at: 52, who: 'Theo Lindqvist', kind: 'console', text: 'ran a command', ip: '198.51.100.37', detail: { command: 'whitelist add Juniper' } },
  { id: 5, at: 2 * H + 5, who: 'Theo Lindqvist', kind: 'players', text: 'banned xX_Griefer_Xx', ip: '198.51.100.37', detail: { meta: [['Reason', 'Burning down spawn'], ['Length', '30 days']] } },
  { id: 6, at: 3 * H + 22, who: 'luckyz', kind: 'power', text: 'restarted the server', ip: '198.51.100.15', detail: { meta: [['Down for', '18 seconds'], ['Players kicked', '3']] } },
  { id: 7, at: 3 * H + 30, who: 'luckyz', kind: 'files', text: 'uploaded 2 files to plugins/', ip: '198.51.100.15', detail: { lines: [{ t: '+', s: 'plugins/Chunky-1.4.28.jar' }, { t: '+', s: 'plugins/squaremap-1.3.4.jar' }], meta: [['Total', '3.1 MiB']] } },
  { id: 8, at: 5 * H, who: 'System', kind: 'power', text: 'restarted after a crash', detail: { command: 'java.lang.OutOfMemoryError: Java heap space', meta: [['Attempt', '1 of 3'], ['Back up in', '22 seconds']] } },
  { id: 9, at: D + 2 * H, who: 'luckyz', kind: 'users', text: 'invited Priya Shah', ip: '198.51.100.15', detail: { meta: [['Email', 'priya.builds@example.com'], ['Role', 'Viewer, plus edit files']] } },
  { id: 10, at: D + 4 * H + 12, who: 'Mara Okafor', kind: 'settings', text: 'changed the Java version', ip: '198.51.100.26', detail: { lines: [{ t: '-', s: 'Java 17' }, { t: '+', s: 'Java 21' }] } },
  { id: 11, at: D + 4 * H + 14, who: 'Mara Okafor', kind: 'settings', text: "switched to Aikar's flags", ip: '198.51.100.26', detail: { lines: [{ t: '-', s: 'Java default' }, { t: '+', s: "Aikar's flags (12 flags)" }] } },
  { id: 12, at: D + 9 * H, who: 'mossy_kat', player: true, kind: 'console', text: 'used /tp in game', detail: { command: 'tp mossy_kat -812 64 1290' } },
  { id: 13, at: D + 11 * H, who: 'System', kind: 'backups', text: 'made a backup before an update', detail: { meta: [['Size', '2.49 GiB'], ['Locked', 'Yes']] } },
  { id: 14, at: 2 * D + H, who: 'luckyz', kind: 'files', text: 'deleted logs/2026-12-14-1.log.gz', ip: '198.51.100.15', detail: { lines: [{ t: '-', s: 'logs/2026-12-14-1.log.gz' }], meta: [['Size', '812 KiB'], ['In the bin for', '30 days']] } },
  { id: 15, at: 2 * D + 3 * H, who: 'Theo Lindqvist', kind: 'power', text: 'stopped the server', ip: '198.51.100.37', detail: { meta: [['Was up for', '2 days 4 hours']] } },
  { id: 16, at: 2 * D + 3 * H + 6, who: 'Theo Lindqvist', kind: 'power', text: 'started the server', ip: '198.51.100.37', detail: { meta: [['Took', '6.2 seconds']] } },
  { id: 17, at: 2 * D + 7 * H, who: 'luckyz', kind: 'users', text: "changed Theo Lindqvist's access", ip: '198.51.100.15', detail: { lines: [{ t: '+', s: 'Ban players' }, { t: '+', s: 'Start, stop and restart' }, { t: '-', s: 'Delete backups' }] } },
]

export type World = { id: string; name: string; dim: 'overworld' | 'nether' | 'end' | 'custom'; size: number; seed: string; played: number; gen?: string; isDefault?: boolean; resetting?: boolean }

export const worlds = reactive<World[]>([
  { id: 'world', name: 'world', dim: 'overworld', size: 1.84 * 1024 ** 3, seed: '-4172144997902289642', played: 0, isDefault: true },
  { id: 'world_nether', name: 'world_nether', dim: 'nether', size: 312 * 1024 ** 2, seed: '-4172144997902289642', played: 34 },
  { id: 'world_the_end', name: 'world_the_end', dim: 'end', size: 88 * 1024 ** 2, seed: '-4172144997902289642', played: 60 * 26 },
  { id: 'creative', name: 'creative', dim: 'custom', size: 146 * 1024 ** 2, seed: '0', played: 60 * 24 * 4, gen: 'Superflat' },
])

export function copy(text: string, title = 'Copied', body?: string) {
  navigator.clipboard?.writeText(text).catch(() => {})
  toast({ title, body })
}

export const serverIcon = ref<string | null>(null)
