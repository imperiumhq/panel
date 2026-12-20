import { reactive } from 'vue'

export type Entry = { name: string; dir?: boolean; size?: number; ago: number; children?: Entry[] }

const KiB = 1024
const MiB = KiB * 1024

export const tree: Entry[] = [
  {
    name: 'plugins',
    dir: true,
    ago: 22,
    children: [
      { name: 'CoreProtect', dir: true, ago: 4, children: [{ name: 'config.yml', size: 6.1 * KiB, ago: 320 }, { name: 'database.db', size: 212 * MiB, ago: 1 }] },
      { name: 'LuckPerms', dir: true, ago: 60, children: [{ name: 'config.yml', size: 31 * KiB, ago: 4000 }] },
      { name: 'squaremap', dir: true, ago: 3, children: [{ name: 'config.yml', size: 9.4 * KiB, ago: 900 }] },
      { name: 'Chunky-1.4.28.jar', size: 410 * KiB, ago: 8200 },
      { name: 'CoreProtect-22.4.jar', size: 1.1 * MiB, ago: 8200 },
      { name: 'EssentialsX-2.20.1.jar', size: 3.2 * MiB, ago: 2900 },
      { name: 'LuckPerms-Bukkit-5.4.145.jar', size: 2.4 * MiB, ago: 8200 },
      { name: 'squaremap-paper-1.3.4.jar', size: 1.8 * MiB, ago: 610 },
      { name: 'spark-1.10.119.jar', size: 4.6 * MiB, ago: 610 },
    ],
  },
  { name: 'world', dir: true, ago: 1, children: [{ name: 'region', dir: true, ago: 1, children: [] }, { name: 'level.dat', size: 5.2 * KiB, ago: 1 }] },
  { name: 'world_nether', dir: true, ago: 6, children: [] },
  { name: 'world_the_end', dir: true, ago: 41, children: [] },
  { name: 'config', dir: true, ago: 610, children: [{ name: 'paper-global.yml', size: 12 * KiB, ago: 610 }, { name: 'paper-world-defaults.yml', size: 18 * KiB, ago: 610 }] },
  { name: 'logs', dir: true, ago: 0, children: [{ name: 'latest.log', size: 88 * KiB, ago: 0 }] },
  { name: 'libraries', dir: true, ago: 8200, children: [] },
  { name: 'server.properties', size: 1.4 * KiB, ago: 202 },
  { name: 'bukkit.yml', size: 1.1 * KiB, ago: 8200 },
  { name: 'spigot.yml', size: 5.3 * KiB, ago: 8200 },
  { name: 'ops.json', size: 214, ago: 1300 },
  { name: 'whitelist.json', size: 1.9 * KiB, ago: 95 },
  { name: 'banned-players.json', size: 380, ago: 4400 },
  { name: 'eula.txt', size: 158, ago: 9000 },
  { name: 'start.sh', size: 212, ago: 9000 },
  { name: 'paper-1.21.4-232.jar', size: 48.2 * MiB, ago: 8200 },
]

export const properties = reactive([
  { key: 'motd', value: 'Survival SMP · season 4', kind: 'text', label: 'Message of the day', hint: 'Shown in the server list' },
  { key: 'max-players', value: '20', kind: 'number', label: 'Player slots', hint: 'Match your plan for best results' },
  { key: 'difficulty', value: 'normal', kind: 'select', options: ['peaceful', 'easy', 'normal', 'hard'], label: 'Difficulty', hint: 'How hard mobs hit and how fast you get hungry' },
  { key: 'gamemode', value: 'survival', kind: 'select', options: ['survival', 'creative', 'adventure', 'spectator'], label: 'Game mode', hint: 'For new players' },
  { key: 'pvp', value: 'true', kind: 'bool', label: 'PvP', hint: 'Players can hurt each other' },
  { key: 'white-list', value: 'true', kind: 'bool', label: 'Whitelist', hint: 'Only listed players can join' },
  { key: 'online-mode', value: 'true', kind: 'bool', label: 'Online mode', hint: 'Check accounts with Mojang' },
  { key: 'allow-flight', value: 'false', kind: 'bool', label: 'Allow flight', hint: 'Stops anti-cheat kicks on modded clients' },
  { key: 'view-distance', value: '10', kind: 'range', min: 3, max: 32, label: 'View distance', hint: 'Chunks sent to players' },
  { key: 'simulation-distance', value: '8', kind: 'range', min: 3, max: 32, label: 'Simulation distance', hint: 'Chunks that tick' },
  { key: 'spawn-protection', value: '16', kind: 'number', label: 'Spawn protection', hint: 'Blocks around spawn only ops can edit' },
  { key: 'level-seed', value: '-4172144997902289642', kind: 'text', label: 'World seed', hint: 'Only used for new worlds' },
] as { key: string; value: string; kind: 'text' | 'number' | 'select' | 'bool' | 'range'; label: string; hint: string; options?: string[]; min?: number; max?: number }[])

export type Addon = {
  id: string
  name: string
  author: string
  desc: string
  downloads: number
  updated: number
  tags: string[]
  source: string
  installed?: string
  latest: string
  icon?: string
  banner?: string
  api?: 'modrinth' | 'hangar'
  ref?: string
  url?: string
}

export const plugins = reactive<Addon[]>([
  { id: 'essentialsx', name: 'EssentialsX', author: 'EssentialsX Team', desc: 'Homes, warps, kits, economy and around 130 everyday commands.', downloads: 4_820_000, updated: 9, tags: ['Utility', 'Economy'], source: 'Hangar', installed: '2.20.1', latest: '2.21.0' },
  { id: 'luckperms', name: 'LuckPerms', author: 'Luck', desc: 'A permissions plugin with a web editor, groups and tracks.', downloads: 3_910_000, updated: 14, tags: ['Admin'], source: 'Modrinth', installed: '5.4.145', latest: '5.4.145' },
  { id: 'coreprotect', name: 'CoreProtect', author: 'Intelli', desc: 'Logs every block change so you can roll back griefing in seconds.', downloads: 2_400_000, updated: 31, tags: ['Admin', 'Anti-grief'], source: 'Modrinth', installed: '22.4', latest: '23.0' },
  { id: 'chunky', name: 'Chunky', author: 'pop4959', desc: 'Pre-generates chunks so exploring never lags the server.', downloads: 1_980_000, updated: 22, tags: ['Optimization'], source: 'Modrinth', installed: '1.4.28', latest: '1.4.28' },
  { id: 'squaremap', name: 'squaremap', author: 'jpenilla', desc: 'A fast, minimal live web map of your worlds.', downloads: 640_000, updated: 40, tags: ['Map'], source: 'Hangar', installed: '1.3.4', latest: '1.3.5' },
  { id: 'spark', name: 'spark', author: 'lucko', desc: 'Find what is causing lag with a CPU and memory profiler.', downloads: 5_100_000, updated: 6, tags: ['Optimization', 'Admin'], source: 'Modrinth', installed: '1.10.119', latest: '1.10.119' },
  { id: 'geyser', name: 'Geyser', author: 'GeyserMC', desc: 'Let Bedrock players on phones and consoles join your Java server.', downloads: 6_300_000, updated: 2, tags: ['Utility'], source: 'Modrinth', latest: '2.6.1' },
  { id: 'worldedit', name: 'WorldEdit', author: 'EngineHub', desc: 'Build faster with in-game map editing, brushes and schematics.', downloads: 9_800_000, updated: 18, tags: ['Building'], source: 'Modrinth', latest: '7.3.9' },
  { id: 'worldguard', name: 'WorldGuard', author: 'EngineHub', desc: 'Protect regions and set flags like no-PvP or no-mob-spawning.', downloads: 7_200_000, updated: 25, tags: ['Anti-grief', 'Admin'], source: 'Hangar', latest: '7.0.12' },
  { id: 'viaversion', name: 'ViaVersion', author: 'ViaVersion', desc: 'Let newer Minecraft versions join an older server.', downloads: 8_700_000, updated: 3, tags: ['Utility'], source: 'Hangar', latest: '5.2.1' },
  { id: 'discordsrv', name: 'DiscordSRV', author: 'Scarsz', desc: 'Bridge in-game chat with a Discord channel, both ways.', downloads: 2_900_000, updated: 60, tags: ['Social'], source: 'Spigot', latest: '1.29.0' },
  { id: 'bluemap', name: 'BlueMap', author: 'Blue', desc: 'A 3D web map of your world that you can fly around in.', downloads: 1_200_000, updated: 11, tags: ['Map'], source: 'Modrinth', latest: '5.5' },
  { id: 'griefprevention', name: 'GriefPrevention', author: 'RoboMWM', desc: 'Players claim land with a golden shovel. No staff needed.', downloads: 3_100_000, updated: 90, tags: ['Anti-grief'], source: 'Spigot', latest: '16.18.4' },
  { id: 'tab', name: 'TAB', author: 'NEZNAMY', desc: 'Custom tab list, name tags and a sidebar scoreboard.', downloads: 1_700_000, updated: 7, tags: ['Social', 'Cosmetic'], source: 'Polymart', latest: '5.0.3' },
])

export const mods = reactive<Addon[]>([
  { id: 'fabric-api', name: 'Fabric API', author: 'FabricMC', desc: 'The core library most Fabric mods need.', downloads: 98_000_000, updated: 3, tags: ['Library'], source: 'Modrinth', latest: '0.110.0' },
  { id: 'lithium', name: 'Lithium', author: 'CaffeineMC', desc: 'Faster game logic without changing how anything behaves.', downloads: 41_000_000, updated: 12, tags: ['Optimization'], source: 'Modrinth', latest: '0.14.3' },
  { id: 'ferritecore', name: 'FerriteCore', author: 'malte0811', desc: 'Cuts memory use, often by a third.', downloads: 36_000_000, updated: 40, tags: ['Optimization'], source: 'Modrinth', latest: '7.1.1' },
  { id: 'c2me', name: 'C2ME', author: 'ishland', desc: 'Generates and loads chunks on every CPU core.', downloads: 9_400_000, updated: 8, tags: ['Optimization'], source: 'Modrinth', latest: '0.3.1' },
  { id: 'krypton', name: 'Krypton', author: 'astei', desc: 'Lighter, faster networking for busy servers.', downloads: 12_000_000, updated: 120, tags: ['Optimization'], source: 'Modrinth', latest: '0.2.8' },
  { id: 'distant-horizons', name: 'Distant Horizons', author: 'James Seibel', desc: 'Far render distance using level-of-detail chunks.', downloads: 14_000_000, updated: 5, tags: ['World'], source: 'CurseForge', latest: '2.3.0' },
  { id: 'terralith', name: 'Terralith', author: 'Stardust Labs', desc: 'Over 95 new biomes using only vanilla blocks.', downloads: 22_000_000, updated: 33, tags: ['World'], source: 'Modrinth', latest: '2.5.8' },
  { id: 'create', name: 'Create', author: 'simibubi', desc: 'Gears, belts and contraptions to automate everything.', downloads: 64_000_000, updated: 16, tags: ['Technology'], source: 'CurseForge', latest: '6.0.4' },
  { id: 'servercore', name: 'ServerCore', author: 'Wesley1808', desc: 'Server-side tweaks that keep tick times low.', downloads: 2_800_000, updated: 9, tags: ['Optimization'], source: 'Modrinth', latest: '1.5.8' },
])

export type Backup = { id: number; name: string; ago: number; size: number; kind: 'Scheduled' | 'Manual' | 'Before update'; where: 'B2' | 'Node'; locked?: boolean }

export const backups = reactive<Backup[]>(
  Array.from({ length: 12 }, (_, i) => ({
    id: 12 - i,
    name: i === 3 ? 'Before Paper 1.21.4' : i === 7 ? 'Before the end reset' : `Scheduled backup`,
    ago: i === 0 ? 17 : i * 360 + 17,
    size: (2.1 + Math.sin(i * 1.7) * 0.18 + (12 - i) * 0.035) * 1024 * MiB,
    kind: i === 3 ? 'Before update' : i === 7 ? 'Manual' : 'Scheduled',
    where: i % 4 === 1 ? 'Node' : 'B2',
    locked: i === 3 || i === 7,
  })),
)

export const backupSettings = reactive({ every: 6, keep: 12, offsite: true, ignore: 'logs/, cache/, plugins/squaremap/web/' })

export type Player = { name: string; first: number; last: number; hours: number; op?: boolean; listed?: boolean; banned?: string; ping?: number }

export const players = reactive<Player[]>([
  { name: 'Juniper', first: 140, last: 0, hours: 312, op: true, listed: true },
  { name: 'mossy_kat', first: 120, last: 0, hours: 201, listed: true },
  { name: 'Teo_builds', first: 96, last: 0, hours: 166, listed: true },
  { name: 'quartzling', first: 88, last: 0, hours: 140, listed: true },
  { name: 'Bramblefox', first: 61, last: 0, hours: 97, listed: true },
  { name: 'NorthPaw', first: 54, last: 1, hours: 88, listed: true },
  { name: 'ellie.mc', first: 40, last: 3, hours: 52, op: true, listed: true },
  { name: 'Saffron', first: 21, last: 2, hours: 31, listed: true },
  { name: 'pixelpine', first: 18, last: 9, hours: 12, listed: true },
  { name: 'Corvid_', first: 12, last: 12, hours: 4, banned: 'X-ray client' },
  { name: 'tidewalker', first: 9, last: 5, hours: 22, listed: true },
  { name: 'oakleaf', first: 3, last: 3, hours: 2, listed: false },
])

export type Software = { id: string; name: string; kind: 'Plugins' | 'Mods' | 'Vanilla' | 'Proxy'; desc: string; versions: string[] }

export const software: Software[] = [
  { id: 'paper', name: 'Paper', kind: 'Plugins', desc: 'Fast, stable and runs Bukkit and Spigot plugins. The usual choice.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.19.4', '1.18.2', '1.16.5', '1.12.2', '1.8.8'] },
  { id: 'purpur', name: 'Purpur', kind: 'Plugins', desc: 'Paper with hundreds of extra gameplay settings.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4', '1.19.4'] },
  { id: 'folia', name: 'Folia', kind: 'Plugins', desc: 'Paper split across CPU cores for very large servers.', versions: ['1.21.4', '1.20.6'] },
  { id: 'fabric', name: 'Fabric', kind: 'Mods', desc: 'Light and quick to update. Most performance mods live here.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.1', '1.19.2'] },
  { id: 'neoforge', name: 'NeoForge', kind: 'Mods', desc: 'The home of big modpacks like Create and ATM.', versions: ['1.21.4', '1.21.1', '1.20.6', '1.20.4'] },
  { id: 'forge', name: 'Forge', kind: 'Mods', desc: 'The classic loader, for older modpacks.', versions: ['1.20.1', '1.19.2', '1.18.2', '1.16.5', '1.12.2'] },
  { id: 'vanilla', name: 'Vanilla', kind: 'Vanilla', desc: 'The official server from Mojang, nothing added.', versions: ['1.21.4', '1.21.3', '1.21.1', '1.20.6', '1.20.4'] },
  { id: 'velocity', name: 'Velocity', kind: 'Proxy', desc: 'A proxy that links several servers into one network.', versions: ['3.4.0', '3.3.0'] },
]

export function size(b: number) {
  if (b < KiB) return `${b} B`
  if (b < MiB) return `${(b / KiB).toFixed(1)} KiB`
  if (b < 1024 * MiB) return `${(b / MiB).toFixed(1)} MiB`
  return `${(b / 1024 / MiB).toFixed(2)} GiB`
}

export function ago(min: number) {
  if (min < 1) return 'just now'
  if (min < 60) return `${Math.round(min)} min ago`
  if (min < 60 * 24) return `${Math.round(min / 60)} h ago`
  const d = Math.round(min / 60 / 24)
  return d === 1 ? 'yesterday' : `${d} days ago`
}

export function days(d: number) {
  if (d === 0) return 'today'
  if (d === 1) return 'yesterday'
  return `${d} days ago`
}

export function compact(n: number) {
  if (n >= 1e6) return `${(n / 1e6).toFixed(1).replace(/\.0$/, '')}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(0)}k`
  return String(n)
}
