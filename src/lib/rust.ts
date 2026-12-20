import { reactive } from 'vue'

export type Framework = 'vanilla' | 'oxide' | 'carbon' | 'carbon-minimal'

export type UmodPlugin = { name: string; title: string; desc: string; author: string; version: string; downloads: number; tags: string[]; unmaintained?: boolean; updated: string }

export type RustPlugin = { name: string; title: string; author: string; version: string; size: number; latest: string | null; unmaintained?: boolean }

export const umod: UmodPlugin[] = [
  { name: 'Kits', title: 'Kits', desc: 'Create kits players can redeem, with cooldowns and limits', author: 'k1lly0u', version: '4.4.2', downloads: 1_420_000, tags: ['kits', 'items'], updated: '3 days ago' },
  { name: 'NTeleportation', title: 'NTeleportation', desc: 'Homes, teleport requests and town teleports', author: 'nivex', version: '1.8.4', downloads: 1_210_000, tags: ['teleport', 'homes'], updated: '1 week ago' },
  { name: 'BetterChat', title: 'Better Chat', desc: 'Chat groups, titles and colours', author: 'LaserHydra', version: '5.2.12', downloads: 980_000, tags: ['chat'], updated: '2 months ago' },
  { name: 'RemoverTool', title: 'Remover Tool', desc: 'Lets players remove their own building blocks', author: 'Tryhard', version: '4.3.41', downloads: 860_000, tags: ['building'], updated: '5 days ago' },
  { name: 'Clans', title: 'Clans', desc: 'Clans with chat, alliances and friendly fire control', author: 'k1lly0u', version: '0.2.6', downloads: 740_000, tags: ['clans', 'teams'], updated: '3 weeks ago' },
  { name: 'GatherManager', title: 'Gather Manager', desc: 'Change gather, quarry and pickup rates', author: 'Mughisi', version: '2.2.78', downloads: 690_000, tags: ['rates'], updated: '1 month ago' },
  { name: 'StackSizeController', title: 'Stack Size Controller', desc: 'Set stack sizes per item or per category', author: 'AnExiledDev', version: '4.1.3', downloads: 520_000, tags: ['items'], updated: '2 weeks ago' },
  { name: 'Vanish', title: 'Vanish', desc: 'Lets admins go invisible', author: 'Whispers88', version: '1.7.9', downloads: 470_000, tags: ['admin'], updated: '6 days ago' },
  { name: 'InfoPanel', title: 'Info Panel', desc: 'A small HUD with time, players and messages', author: 'Ghosst', version: '0.9.9', downloads: 210_000, tags: ['ui'], unmaintained: true, updated: '2 years ago' },
  { name: 'AutoDoors', title: 'Auto Doors', desc: 'Doors close by themselves after a delay', author: 'Wulf', version: '3.3.10', downloads: 390_000, tags: ['building'], updated: '4 months ago' },
]

export const rust = reactive({
  framework: 'oxide' as Framework,
  variable: 'oxide',
  onDisk: { oxide: true, carbon: false },
  identity: 'rust_monthly',
  seed: 1847382,
  size: 4250,
  plugins: [
    { name: 'Kits', title: 'Kits', author: 'k1lly0u', version: '4.4.0', size: 61_400, latest: '4.4.2' },
    { name: 'NTeleportation', title: 'NTeleportation', author: 'nivex', version: '1.8.3', size: 142_800, latest: '1.8.4' },
    { name: 'BetterChat', title: 'Better Chat', author: 'LaserHydra', version: '5.2.12', size: 38_200, latest: '5.2.12' },
    { name: 'RemoverTool', title: 'Remover Tool', author: 'Tryhard', version: '4.3.41', size: 96_100, latest: '4.3.41' },
    { name: 'ServerRewards', title: 'ServerRewards', author: 'k1lly0u', version: '1.3.4', size: 54_900, latest: null },
  ] as RustPlugin[],
  extensions: [
    { id: 'rustedit', name: 'RustEdit', desc: 'Needed for custom maps made in RustEdit', installed: true },
    { id: 'discord', name: 'Discord', desc: 'Lets plugins post to and read from Discord', installed: false },
  ],
})

export type WipeType = 'map' | 'blueprints' | 'full'

export const wipeFiles: Record<WipeType, string[]> = {
  map: ['*.map', '*.sav', '*.sav.*', 'player.states.*.db', 'sv.files.*.db'],
  blueprints: ['*.map', '*.sav', '*.sav.*', 'player.states.*.db', 'sv.files.*.db', 'player.blueprints.*.db'],
  full: ['*.map', '*.sav', '*.sav.*', 'player.states.*.db*', 'sv.files.*.db', 'player.blueprints.*.db', 'player.deaths.*', 'player.identities.*', 'player.tokens.db', 'relationship.*.db'],
}

export const wipeNames: Record<WipeType, string> = { map: 'Map wipe', blueprints: 'Map and blueprints', full: 'Full wipe' }

export type WipeSchedule = { id: number; type: WipeType; cadence: 'weekly' | 'biweekly' | 'forced'; day: number; time: string; random: boolean; warn: boolean; next: string }
export type WipeRun = { id: number; type: WipeType; when: string; by: 'schedule' | 'hand'; files: number; seed: number; failed?: string }

export const wipes = reactive({
  schedules: [
    { id: 1, type: 'map', cadence: 'weekly', day: 4, time: '19:00', random: true, warn: true, next: 'Thu 25 Dec, 19:00' },
    { id: 2, type: 'blueprints', cadence: 'forced', day: 4, time: '20:00', random: true, warn: true, next: 'Thu 1 Jan, 20:00' },
  ] as WipeSchedule[],
  history: [
    { id: 4, type: 'map', when: 'Thu 18 Dec, 19:00', by: 'schedule', files: 6, seed: 1847382 },
    { id: 3, type: 'blueprints', when: 'Thu 4 Dec, 20:00', by: 'schedule', files: 9, seed: 902114 },
    { id: 2, type: 'map', when: 'Thu 27 Nov, 19:00', by: 'schedule', files: 6, seed: 55120931 },
    { id: 1, type: 'full', when: 'Sun 16 Nov, 14:22', by: 'hand', files: 0, seed: 55120931, failed: 'WORLD_SEED is locked by an admin' },
  ] as WipeRun[],
})

export const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const frameworks: { id: Framework; name: string; note: string }[] = [
  { id: 'oxide', name: 'Oxide (uMod)', note: 'The classic. Most plugins on uMod are written for it.' },
  { id: 'carbon', name: 'Carbon', note: 'Faster, runs Oxide plugins too, with its own admin tools.' },
  { id: 'carbon-minimal', name: 'Carbon Minimal', note: 'Carbon without the extra admin modules.' },
  { id: 'vanilla', name: 'Vanilla', note: 'No plugins. Patched files stay until you reinstall or validate.' },
]

export const fmtDownloads = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}K`)

export const rustTools = reactive({
  rcon: { port: 28016, source: 'startup' as 'startup' | 'saved', passwordSet: true, connected: true, latency: 4 },
  companion: { installed: '1.2.0' as string | null, latest: '1.3.1' },
  rustmaps: { enabled: false, keyLast4: '', cached: false },
})
