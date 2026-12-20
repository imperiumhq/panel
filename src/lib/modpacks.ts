import { reactive } from 'vue'

const MR = 'https://api.modrinth.com/v2'

export type Pack = { id: string; name: string; author: string; desc: string; downloads: number; icon?: string; loaders: string[]; games: string[]; updated: number; source: 'Modrinth' | 'CurseForge' }
export type PackVersion = { id: string; name: string; number: string; games: string[]; loaders: string[]; date: number; channel: 'release' | 'beta' | 'alpha' }
export type Installed = { pack: Pack; version: string; game: string; loader: string; latest?: string }

const days = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000))
const loaderNames: Record<string, string> = { fabric: 'Fabric', forge: 'Forge', neoforge: 'NeoForge', quilt: 'Quilt' }
const loadersOf = (c: string[]) => c.filter((x) => loaderNames[x]).map((x) => loaderNames[x]!)

export const installed = reactive<Record<string, Installed | undefined>>({})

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
    return { live: false, packs: [] }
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
      .catch(() => [] as PackVersion[])
    cache.set(p.id, load)
  }
  return cache.get(p.id)!
}

export const installSteps = ['Back up the server', 'Download the pack', 'Download mods', 'Install the loader', 'Copy configs', 'Accept the EULA']
