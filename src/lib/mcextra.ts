import { reactive } from 'vue'

const MR = 'https://api.modrinth.com/v2'

function seeded(s: number) {
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export function gameVersion(version: string, loader: string) {
  const m = version.match(/1\.\d+(\.\d+)?/)
  if (m) return m[0]
  if (loader === 'neoforge') {
    const n = version.match(/(\d+)\.(\d+)/)
    if (n) return n[2] === '0' ? `1.${n[1]}` : `1.${n[1]}.${n[2]}`
  }
  return undefined
}

export const gameVersions = ['1.21.4', '1.21.3', '1.21.1', '1.21', '1.20.6', '1.20.4', '1.20.1', '1.19.4', '1.19.2', '1.18.2']

export type TickPoint = { t: number; tps: number; tpsMin: number; mspt: number; msptMax: number; players: number }

function ticks(points: number, stepMs: number, seed: number, heavy: boolean): TickPoint[] {
  const r = seeded(seed)
  const end = Date.now()
  const out: TickPoint[] = []
  let pl = 4
  for (let i = 0; i < points; i++) {
    const t = end - (points - i) * stepMs
    const hour = new Date(t).getHours()
    const busy = hour >= 17 && hour <= 23 ? 1 : hour >= 12 ? 0.5 : 0.15
    pl = clamp(Math.round(pl + (r() - 0.5) * 3 + (busy * 14 - pl) * 0.15), 0, 20)
    const spike = r() > 0.965 ? 24 + r() * 40 : 0
    const base = (heavy ? 21 : 13) + pl * (heavy ? 1.6 : 1.05) + (r() - 0.5) * 6
    const mspt = clamp(base + spike * 0.35, 4, 95)
    const msptMax = clamp(mspt + 6 + r() * 14 + spike, mspt, 180)
    const tps = clamp(mspt <= 50 ? 20 - r() * 0.04 : 1000 / mspt, 4, 20)
    const tpsMin = clamp(msptMax <= 50 ? 20 - r() * 0.3 : 1000 / msptMax, 3, tps)
    out.push({ t, tps: +tps.toFixed(2), tpsMin: +tpsMin.toFixed(2), mspt: +mspt.toFixed(1), msptMax: +msptMax.toFixed(1), players: pl })
  }
  return out
}

const tickCache = new Map<string, TickPoint[]>()
export function tickHistory(server: string, range: '24h' | '7d', heavy: boolean) {
  const key = `${server}-${range}-${heavy}`
  if (!tickCache.has(key)) tickCache.set(key, range === '24h' ? ticks(96, 15 * 60_000, server.length * 31 + 5, heavy) : ticks(168, 3600_000, server.length * 17 + 9, heavy))
  return tickCache.get(key)!
}

export type Reading = { tps: [number, number, number]; mspt: { avg: number; min: number; max: number }; players: number; at: number }

export function readNow(heavy: boolean, players: number): Reading {
  const r = Math.random
  const avg = (heavy ? 27 : 14) + players * (heavy ? 1.4 : 0.9) + (r() - 0.5) * 4
  const max = avg + 8 + r() * 30
  const tps1 = avg > 50 ? 1000 / avg : 20 - r() * 0.03
  return { tps: [+tps1.toFixed(2), +(20 - r() * 0.05).toFixed(2), +(20 - r() * 0.02).toFixed(2)], mspt: { avg: +avg.toFixed(1), min: +(avg * 0.45).toFixed(1), max: +max.toFixed(1) }, players, at: Date.now() }
}

export type Chunk = { world: string; x: number; z: number; entities: number; blocks: number; ms: number; what: string }
export type Heavy = { name: string; count?: number; ms: number; note?: string }

export const chunks: Chunk[] = [
  { world: 'world', x: -12, z: 40, entities: 214, blocks: 96, ms: 4.8, what: 'Mob farm, 180 zombies' },
  { world: 'world', x: 3, z: -7, entities: 12, blocks: 412, ms: 3.1, what: 'Hoppers and furnaces' },
  { world: 'world', x: 88, z: 102, entities: 340, blocks: 8, ms: 2.6, what: 'Dropped items on the ground' },
  { world: 'world_nether', x: -2, z: -1, entities: 96, blocks: 22, ms: 1.4, what: 'Gold farm' },
  { world: 'world', x: 0, z: 0, entities: 31, blocks: 154, ms: 0.9, what: 'Spawn' },
]

export const entities: Heavy[] = [
  { name: 'Item', count: 1840, ms: 2.9, note: 'Dropped items' },
  { name: 'Zombie', count: 412, ms: 2.4 },
  { name: 'Villager', count: 136, ms: 2.1, note: 'Villagers think a lot' },
  { name: 'Hopper', count: 688, ms: 1.7, note: 'Block entity' },
  { name: 'Cow', count: 254, ms: 0.8 },
  { name: 'Experience orb', count: 302, ms: 0.4 },
]

export const pluginCost: Heavy[] = [
  { name: 'CoreProtect', ms: 1.6, note: 'Logs every block change' },
  { name: 'squaremap', ms: 1.2, note: 'Renders the web map' },
  { name: 'EssentialsX', ms: 0.6 },
  { name: 'LuckPerms', ms: 0.3 },
  { name: 'Vault', ms: 0.1 },
]

export const modCost: Heavy[] = [
  { name: 'Create', ms: 4.2, note: 'Moving contraptions and belts' },
  { name: 'Mekanism', ms: 3.1, note: 'Pipes and machines' },
  { name: 'Applied Energistics 2', ms: 2.4, note: 'ME networks' },
  { name: 'Productive Bees', ms: 1.3 },
  { name: 'FTB Chunks', ms: 0.7 },
]

export type Hotspot = { name: string; pct: number; source: string }

export function profile(modded: boolean): { id: string; hot: Hotspot[] } {
  const id = Math.random().toString(36).slice(2, 12)
  const hot: Hotspot[] = modded
    ? [
        { name: 'Block entity ticking', pct: 34.2, source: 'Create, Mekanism' },
        { name: 'Entity ticking', pct: 21.7, source: 'Minecraft' },
        { name: 'AE2 grid updates', pct: 11.4, source: 'Applied Energistics 2' },
        { name: 'Chunk loading', pct: 8.9, source: 'Minecraft' },
        { name: 'Mob spawning', pct: 5.1, source: 'Minecraft' },
      ]
    : [
        { name: 'Entity ticking', pct: 31.8, source: 'Minecraft' },
        { name: 'Hopper transfers', pct: 14.6, source: 'Minecraft' },
        { name: 'Block logging', pct: 9.2, source: 'CoreProtect' },
        { name: 'Chunk loading', pct: 8.3, source: 'Minecraft' },
        { name: 'Map rendering', pct: 6.7, source: 'squaremap' },
      ]
  return { id, hot }
}

export type Tip = { id: string; title: string; body: string; action?: string; done?: boolean; icon: 'warning' | 'info' }

export function tipsFor(modded: boolean): Tip[] {
  return modded
    ? [
        { id: 'pregen', icon: 'warning', title: 'New chunks cause most lag spikes', body: 'Players exploring makes the server build new land while they play. Pre-generate a few thousand blocks around spawn with Chunky while nobody is on.', action: 'Copy Chunky command' },
        { id: 'sim', icon: 'info', title: 'Lower the simulation distance', body: 'Fewer chunks around each player keep ticking. Machines near players still run. 6 is a good start for big packs.', action: 'Set to 6' },
        { id: 'aikar', icon: 'info', title: 'Use tuned Java flags', body: 'Aikar\'s flags make Java clean up memory in smaller, more frequent steps, so the server stutters less.', action: 'Turn on' },
      ]
    : [
        { id: 'items', icon: 'warning', title: 'Lots of dropped items', body: 'About 1,800 items are lying on the ground, most of them in chunk 88, 102. Letting them merge from further away cuts that down a lot.', action: 'Merge items from 4 blocks' },
        { id: 'farm', icon: 'warning', title: 'One mob farm uses 5 ms every tick', body: 'Chunk -12, 40 holds about 180 zombies. Capping mobs per chunk keeps the farm working without the lag.', action: 'Limit to 50 per chunk' },
        { id: 'sim', icon: 'info', title: 'Lower the simulation distance', body: 'Fewer chunks around each player keep ticking. Players still see just as far. 6 is a good start.', action: 'Set to 6' },
        { id: 'pregen', icon: 'info', title: 'Pre-generate the world', body: 'Making new land while people explore causes spikes. Chunky can build it ahead of time while nobody is on.', action: 'Copy Chunky command' },
      ]
}

export type Datapack = { id: string; name: string; file: boolean; size: number; ago: number; enabled: boolean; desc: string; icon?: string; slug?: string }

export const datapacks = reactive<Record<string, Datapack[]>>({
  world: [
    { id: 'terralith', name: 'Terralith', file: true, size: 3.4 * 1024 ** 2, ago: 60 * 24 * 40, enabled: true, desc: 'Over 95 new biomes, made with vanilla blocks only.', slug: 'terralith' },
    { id: 'graves', name: 'Graves', file: true, size: 182 * 1024, ago: 60 * 24 * 12, enabled: true, desc: 'Keeps your items in a grave where you die.' },
    { id: 'afk-display', name: 'AFK display', file: false, size: 24 * 1024, ago: 60 * 24 * 90, enabled: true, desc: 'Shows a grey name for players who are away.' },
    { id: 'more-mob-heads', name: 'More mob heads', file: true, size: 1.1 * 1024 ** 2, ago: 60 * 24 * 3, enabled: false, desc: 'Mobs sometimes drop their heads.' },
  ],
  creative: [],
})

export type PackHit = { id: string; slug: string; name: string; author: string; desc: string; downloads: number; icon?: string; games: string[] }

const fallbackPacks: PackHit[] = [
  { id: '8oi3bsk5', slug: 'terralith', name: 'Terralith', author: 'Stardust Labs', desc: 'Explore almost 100 new biomes consisting of both realism and light fantasy, using just vanilla blocks.', downloads: 9_800_000, games: ['1.21.4'] },
  { id: 'lWDHr9jE', slug: 'tectonic', name: 'Tectonic', author: 'Apollo', desc: 'Mountains, rivers and huge cliffs. Terrain that feels like real land.', downloads: 4_200_000, games: ['1.21.4'] },
  { id: 'ZVzW5oNS', slug: 'incendium', name: 'Incendium', author: 'Stardust Labs', desc: 'A full overhaul of the Nether, with new biomes, structures and bosses.', downloads: 3_100_000, games: ['1.21.4'] },
  { id: 'NOk5jPDE', slug: 'nullscape', name: 'Nullscape', author: 'Stardust Labs', desc: 'Turns the End into a strange, beautiful place worth exploring.', downloads: 2_400_000, games: ['1.21.4'] },
  { id: 'HSfsxuTo', slug: 'dungeons-and-taverns', name: 'Dungeons and Taverns', author: 'nova_wostra', desc: 'New dungeons, taverns and villages that blend into vanilla.', downloads: 2_900_000, games: ['1.21.4'] },
  { id: 'BIZ2fEyB', slug: 'explorify', name: 'Explorify', author: 'Bernasss12', desc: 'Over 100 small structures spread across the world.', downloads: 1_600_000, games: ['1.21.4'] },
]

type MrHit = { project_id: string; slug: string; title: string; author: string; description: string; downloads: number; icon_url?: string; versions: string[] }

export async function searchDatapacks(query: string, version: string | undefined, offset = 0): Promise<{ hits: PackHit[]; total: number; live: boolean }> {
  const facets = [['project_type:datapack']]
  if (version) facets.push([`versions:${version}`])
  const q = new URLSearchParams({ limit: '20', offset: String(offset), index: query ? 'relevance' : 'downloads', facets: JSON.stringify(facets) })
  if (query) q.set('query', query)
  try {
    const r = await fetch(`${MR}/search?${q}`)
    if (!r.ok) throw new Error(String(r.status))
    const j = (await r.json()) as { hits: MrHit[]; total_hits: number }
    return {
      live: true,
      total: j.total_hits,
      hits: j.hits.map((h) => ({ id: h.project_id, slug: h.slug, name: h.title, author: h.author, desc: h.description, downloads: h.downloads, icon: h.icon_url || undefined, games: h.versions })),
    }
  } catch {
    const t = query.toLowerCase()
    const hits = offset ? [] : fallbackPacks.filter((p) => !t || p.name.toLowerCase().includes(t) || p.desc.toLowerCase().includes(t))
    return { live: false, total: hits.length, hits }
  }
}

export async function datapackFile(p: PackHit, version: string | undefined): Promise<{ id?: string; filename: string; size: number; number: string } | null> {
  const q = new URLSearchParams({ loaders: JSON.stringify(['datapack']) })
  if (version) q.set('game_versions', JSON.stringify([version]))
  try {
    const r = await fetch(`${MR}/project/${p.slug}/version?${q}`)
    if (!r.ok) throw new Error(String(r.status))
    const vs = (await r.json()) as { id: string; version_number: string; date_published: string; files: { filename: string; size: number; primary: boolean; url: string }[] }[]
    const v = vs[0]
    if (!v) return null
    const f = v.files.find((x) => x.primary) ?? v.files[0]
    if (!f || !f.filename.endsWith('.zip') || !f.url.startsWith('https://cdn.modrinth.com/')) return null
    return { id: v.id, filename: f.filename, size: f.size, number: v.version_number }
  } catch {
    return { filename: `${p.slug}.zip`, size: 1.2 * 1024 ** 2, number: '1.0.0' }
  }
}

export type GeyserPlatform = 'spigot' | 'velocity' | 'bungeecord' | 'fabric' | 'neoforge'
export const platformNames: Record<GeyserPlatform, string> = { spigot: 'Paper, Purpur and Spigot', velocity: 'Velocity', bungeecord: 'BungeeCord', fabric: 'Fabric', neoforge: 'NeoForge' }

export function platformOf(loader: string): GeyserPlatform | null {
  if (['paper', 'purpur', 'spigot', 'folia', 'bukkit'].includes(loader)) return 'spigot'
  if (loader === 'velocity') return 'velocity'
  if (loader === 'bungeecord' || loader === 'waterfall') return 'bungeecord'
  if (loader === 'fabric' || loader === 'quilt') return 'fabric'
  if (loader === 'neoforge') return 'neoforge'
  return null
}
export const floodgateWorks = (p: GeyserPlatform) => p === 'spigot' || p === 'velocity' || p === 'bungeecord'

export type GeyserState = {
  installed: boolean
  version: string
  floodgate: boolean
  floodgateVersion: string
  port: number
  prefix: string
  motd: boolean
  coords: boolean
  netherRoof: boolean
  achievements: boolean
  fabricApi: boolean
}

export const geyserLatest = { version: '2.6.1-b768', floodgate: '2.2.4-b116' }

const blank = (): GeyserState => ({ installed: false, version: '', floodgate: false, floodgateVersion: '', port: 25565, prefix: '.', motd: true, coords: true, netherRoof: false, achievements: false, fabricApi: true })

export const geyser = reactive<Record<string, GeyserState>>({
  smp: { ...blank(), installed: true, version: '2.6.0-b752', floodgate: true, floodgateVersion: '2.2.4-b116', port: 25565 },
  fabric: { ...blank(), fabricApi: false },
})

export function geyserFor(id: string) {
  if (!geyser[id]) geyser[id] = blank()
  return geyser[id]!
}

export const bedrockOnline = ['.Steve4821', '.PixelPanda']

export type BedrockPack = { type: 'behavior' | 'resource'; folder: string; name: string; desc: string; uuid: string; version: number[]; enabled: boolean; broken?: boolean; size: number }

export const bedrockPacks = reactive<Record<string, BedrockPack[]>>({
  smp: [
    { type: 'resource', folder: 'smp_textures', name: 'Survival SMP textures', desc: 'Custom item models and the server logo for Bedrock players.', uuid: '6f1c2a9e-1b0d-4c3e-9a77-0e52b1d7c4a1', version: [1, 3, 0], enabled: true, size: 4.2 * 1024 ** 2 },
    { type: 'resource', folder: 'better_leaves', name: 'Better leaves', desc: 'Bushier leaves on trees.', uuid: '0a7b8c2d-55e1-4f0a-8d1b-3c9e7a2f6b10', version: [2, 0, 1], enabled: false, size: 1.1 * 1024 ** 2 },
    { type: 'resource', folder: 'old_ui', name: 'old_ui', desc: '', uuid: '', version: [], enabled: false, broken: true, size: 320 * 1024 },
  ],
})

export const bedrockWorlds = reactive<Record<string, { active: string; worlds: { name: string; size: number; ago: number }[] }>>({})
export function bedrockWorldsFor(id: string) {
  if (!bedrockWorlds[id]) bedrockWorlds[id] = { active: 'Bedrock level', worlds: [{ name: 'Bedrock level', size: 210 * 1024 ** 2, ago: 12 }, { name: 'Skyblock', size: 18 * 1024 ** 2, ago: 60 * 24 * 9 }] }
  return bedrockWorlds[id]!
}

export function packsFor(id: string) {
  if (!bedrockPacks[id]) bedrockPacks[id] = []
  return bedrockPacks[id]!
}
