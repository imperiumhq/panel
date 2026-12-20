import { reactive } from 'vue'

const MR = 'https://api.modrinth.com/v2'

export type Pack = { id: string; name: string; author: string; desc: string; downloads: number; icon?: string; loaders: string[]; games: string[]; updated: number; source: 'Modrinth' | 'CurseForge' }
export type PackVersion = { id: string; name: string; number: string; games: string[]; loaders: string[]; date: number; channel: 'release' | 'beta' | 'alpha' }
export type Installed = { pack: Pack; version: string; game: string; loader: string; ago: number; latest?: string }

const days = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000))
const loaderNames: Record<string, string> = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' }
const loadersOf = (c: string[]) => c.filter((x) => loaderNames[x]).map((x) => loaderNames[x]!)

export const installed = reactive<Record<string, Installed | undefined>>({
  atm: {
    pack: { id: 'all-the-mods-10', name: 'All the Mods 10', author: 'ATMTeam', desc: 'A kitchen-sink pack with over 400 mods.', downloads: 4_100_000, loaders: ['NeoForge'], games: ['1.21.1'], updated: 6, source: 'CurseForge' },
    version: '3.2',
    game: '1.21.1',
    loader: 'NeoForge 21.1.77',
    ago: 21,
    latest: '3.4',
  },
})

const fallback: Pack[] = [
  { id: 'cobblemon-fabric', name: 'Cobblemon Official Modpack [Fabric]', author: 'Cobblemon', desc: 'The official Cobblemon pack: catch, train and battle Pokémon in Minecraft.', downloads: 3_900_000, loaders: ['Fabric'], games: ['1.21.1'], updated: 12, source: 'Modrinth' },
  { id: 'better-mc-fabric-bmc2', name: 'Better MC [FABRIC] - BMC2', author: 'LunaPixelStudios', desc: 'Vanilla, but better: new structures, mobs, biomes and quality of life.', downloads: 2_800_000, loaders: ['Fabric'], games: ['1.20.1'], updated: 30, source: 'Modrinth' },
  { id: 'vanilla-perfected', name: 'Vanilla Perfected', author: 'Vanilla Perfected', desc: 'Small fixes and performance mods that keep the game feeling vanilla.', downloads: 900_000, loaders: ['Fabric'], games: ['1.21.4'], updated: 4, source: 'Modrinth' },
]

type Hit = { slug: string; title: string; author: string; description: string; downloads: number; icon_url?: string; categories: string[]; versions: string[]; date_modified: string }

export async function searchPacks(query: string): Promise<{ packs: Pack[]; live: boolean }> {
  const q = new URLSearchParams({
    limit: '20',
    index: query ? 'relevance' : 'downloads',
    facets: JSON.stringify([['project_type:modpack'], ['server_side:required', 'server_side:optional']]),
  })
  if (query) q.set('query', query)
  try {
    const r = await fetch(`${MR}/search?${q}`)
    if (!r.ok) throw new Error(String(r.status))
    const { hits } = (await r.json()) as { hits: Hit[] }
    return {
      live: true,
      packs: hits.map((h) => ({
        id: h.slug,
        name: h.title,
        author: h.author,
        desc: h.description,
        downloads: h.downloads,
        icon: h.icon_url || undefined,
        loaders: loadersOf(h.categories),
        games: h.versions,
        updated: days(h.date_modified),
        source: 'Modrinth' as const,
      })),
    }
  } catch {
    const t = query.toLowerCase()
    return { live: false, packs: fallback.filter((p) => !t || p.name.toLowerCase().includes(t)) }
  }
}

const cache = new Map<string, Promise<PackVersion[]>>()

export function packVersions(p: Pack): Promise<PackVersion[]> {
  if (!cache.has(p.id)) {
    const load = fetch(`${MR}/project/${p.id}/version`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((vs: { id: string; name: string; version_number: string; game_versions: string[]; loaders: string[]; date_published: string; version_type: PackVersion['channel'] }[]) =>
        vs.slice(0, 20).map((v) => ({ id: v.id, name: v.name, number: v.version_number, games: v.game_versions, loaders: loadersOf(v.loaders), date: days(v.date_published), channel: v.version_type })),
      )
      .catch(() => [{ id: `${p.id}-latest`, name: 'Latest', number: '1.0.0', games: p.games.slice(-1), loaders: p.loaders, date: p.updated, channel: 'release' as const }])
    cache.set(p.id, load)
  }
  return cache.get(p.id)!
}

export const installSteps = ['Back up the server', 'Download the pack', 'Download mods', 'Install the loader', 'Copy configs', 'Accept the EULA']
