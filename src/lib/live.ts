import { reactive, ref } from 'vue'
import { mods, plugins, type Addon } from './data'

export const GAME = '1.21.4'

const MR = 'https://api.modrinth.com/v2'
const HANGAR = 'https://hangar.papermc.io/api/v1'
const PLUGIN_LOADERS = ['paper', 'purpur', 'folia', 'spigot', 'bukkit']

export type Status = 'idle' | 'loading' | 'live' | 'offline'
export const status = reactive<Record<'plugins' | 'mods', Status>>({ plugins: 'idle', mods: 'idle' })

const days = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000))

const nice: Record<string, string> = {
  'game-mechanics': 'Gameplay',
  worldgen: 'World',
  management: 'Admin',
  admin_tools: 'Admin',
  ADMIN_TOOLS: 'Admin',
  CHAT: 'Social',
  ECONOMY: 'Economy',
  GAMEPLAY: 'Gameplay',
  GAMES: 'Games',
  PROTECTION: 'Anti-grief',
  ROLE_PLAYING: 'Role play',
  WORLD_MANAGEMENT: 'World',
  MISC: 'Utility',
  DEV_TOOLS: 'Library',
  library: 'Library',
}
const skip = new Set([...PLUGIN_LOADERS, 'fabric', 'forge', 'neoforge', 'quilt', 'velocity', 'bungeecord', 'waterfall', 'datapack', 'cursed', 'sponge', 'minecraft', 'iris', 'optifine', 'vanilla', 'canvas'])
const tagName = (t: string) => nice[t] ?? nice[t.toUpperCase()] ?? t.replace(/[-_]/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase())
const tagsOf = (list: string[]) => [...new Set(list.filter((t) => !skip.has(t)).map(tagName))].slice(0, 3)

type MrHit = { slug: string; title: string; author: string; description: string; downloads: number; date_modified: string; display_categories?: string[]; categories: string[]; icon_url?: string; gallery?: string[]; featured_gallery?: string | null; project_id: string }

function fromModrinth(h: MrHit, latest = ''): Addon {
  return {
    id: h.slug,
    name: h.title,
    author: h.author,
    desc: h.description,
    downloads: h.downloads,
    updated: days(h.date_modified),
    tags: tagsOf(h.display_categories ?? h.categories),
    source: 'Modrinth',
    latest,
    icon: h.icon_url || undefined,
    banner: h.featured_gallery || (typeof h.gallery?.[0] === 'string' ? h.gallery[0] : undefined),
    api: 'modrinth',
    ref: h.slug,
    url: `https://modrinth.com/project/${h.slug}`,
  }
}

type HgProject = { name: string; namespace: { owner: string; slug: string }; stats: { downloads: number }; category: string; description: string; lastUpdated: string; avatarUrl?: string }

function fromHangar(p: HgProject): Addon {
  return {
    id: `hangar-${p.namespace.slug.toLowerCase()}`,
    name: p.name,
    author: p.namespace.owner,
    desc: p.description,
    downloads: p.stats.downloads,
    updated: days(p.lastUpdated),
    tags: tagsOf([p.category]),
    source: 'Hangar',
    latest: '',
    icon: p.avatarUrl,
    api: 'hangar',
    ref: `${p.namespace.owner}/${p.namespace.slug}`,
    url: `https://hangar.papermc.io/${p.namespace.owner}/${p.namespace.slug}`,
  }
}

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  return r.json() as Promise<T>
}

function mrSearch(kind: 'plugins' | 'mods', query = '', limit = 40) {
  const facets = kind === 'plugins' ? [['project_type:plugin'], PLUGIN_LOADERS.map((l) => `categories:${l}`)] : [['project_type:mod'], ['categories:fabric'], ['server_side:required', 'server_side:optional']]
  const q = new URLSearchParams({ limit: String(limit), index: query ? 'relevance' : 'downloads', facets: JSON.stringify(facets) })
  if (query) q.set('query', query)
  return json<{ hits: MrHit[] }>(`${MR}/search?${q}`).then((r) => r.hits)
}

function hgSearch(query = '', limit = 25) {
  const q = new URLSearchParams({ limit: String(limit), sort: query ? '-downloads' : '-downloads' })
  if (query) q.set('query', query)
  return json<{ result: HgProject[] }>(`${HANGAR}/projects?${q}`).then((r) => r.result)
}

export type Version = { id: string; number: string; date: number; games: string[]; channel: 'release' | 'beta' | 'alpha'; changelog: string; downloads: number }

const versionCache = new Map<string, Promise<Version[]>>()

export function versionsOf(a: Addon, kind: 'plugins' | 'mods'): Promise<Version[]> {
  const key = `${a.api}:${a.ref}`
  if (!a.api || !a.ref) return Promise.resolve([])
  if (!versionCache.has(key)) {
    const p =
      a.api === 'modrinth'
        ? json<{ id: string; version_number: string; date_published: string; game_versions: string[]; version_type: Version['channel']; changelog: string | null; downloads: number }[]>(
            `${MR}/project/${a.ref}/version?${new URLSearchParams({ loaders: JSON.stringify(kind === 'plugins' ? PLUGIN_LOADERS : ['fabric']) })}`,
          ).then((vs) => vs.slice(0, 16).map((v) => ({ id: v.id, number: v.version_number, date: days(v.date_published), games: v.game_versions, channel: v.version_type, changelog: v.changelog ?? '', downloads: v.downloads })))
        : json<{ result: { name: string; createdAt: string; platformDependencies: Record<string, string[]>; channel: { name: string }; description: string; stats: { totalDownloads: number } }[] }>(
            `${HANGAR}/projects/${a.ref.split('/')[1]}/versions?limit=8`,
          ).then((r) =>
            r.result.map((v) => ({
              id: v.name,
              number: v.name,
              date: days(v.createdAt),
              games: v.platformDependencies.PAPER ?? [],
              channel: (/beta|snapshot|dev/i.test(v.channel.name) ? 'beta' : /alpha/i.test(v.channel.name) ? 'alpha' : 'release') as Version['channel'],
              changelog: v.description ?? '',
              downloads: v.stats?.totalDownloads ?? 0,
            })),
          )
    versionCache.set(key, p.catch(() => []))
  }
  return versionCache.get(key)!
}

export type Details = { body: string; gallery: { url: string; title?: string }[]; links: { label: string; url: string }[]; license?: string }
const detailCache = new Map<string, Promise<Details>>()

export function detailsOf(a: Addon): Promise<Details> {
  const key = `${a.api}:${a.ref}`
  if (!a.api || !a.ref) return Promise.resolve({ body: '', gallery: [], links: [] })
  if (!detailCache.has(key)) {
    const p =
      a.api === 'modrinth'
        ? json<{ body: string; gallery: { url: string; title?: string; featured: boolean }[]; source_url?: string; issues_url?: string; wiki_url?: string; discord_url?: string; license?: { id: string } }>(`${MR}/project/${a.ref}`).then((d) => ({
            body: d.body,
            gallery: [...d.gallery].sort((x, y) => Number(y.featured) - Number(x.featured)),
            links: [
              { label: 'Source', url: d.source_url ?? '' },
              { label: 'Wiki', url: d.wiki_url ?? '' },
              { label: 'Issues', url: d.issues_url ?? '' },
              { label: 'Discord', url: d.discord_url ?? '' },
            ].filter((l) => l.url),
            license: d.license?.id,
          }))
        : json<{ mainPageContent?: string; settings?: { license?: { name?: string } } }>(`${HANGAR}/projects/${a.ref.split('/')[1]}`).then((d) => ({
            body: d.mainPageContent ?? '',
            gallery: [],
            links: [],
            license: d.settings?.license?.name,
          }))
    detailCache.set(
      key,
      p.catch(() => ({ body: '', gallery: [], links: [] })),
    )
  }
  return detailCache.get(key)!
}

export function plainText(md: string, max = 600) {
  return md
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n\n')
    .trim()
    .slice(0, max)
}

export function bullets(md: string, n = 5) {
  return md
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => /^[-*+]\s+/.test(l))
    .map((l) => plainText(l.replace(/^[-*+]\s+/, ''), 140))
    .filter((l) => l.length >= 14 && !/crowdin|discord|github|support channel|translations? on/i.test(l))
    .slice(0, n)
}

const knownRefs: Record<string, string> = {
  essentialsx: 'essentialsx',
  luckperms: 'luckperms',
  coreprotect: 'coreprotect',
  chunky: 'chunky',
  squaremap: 'squaremap',
  spark: 'spark',
}

async function hydrateInstalled(list: Addon[], kind: 'plugins' | 'mods') {
  await Promise.all(
    list
      .filter((a) => a.installed)
      .map(async (a) => {
        const stale = a.installed !== a.latest
        const vs = await versionsOf(a, kind)
        const all = vs.filter((v) => v.channel === 'release')
        const fit = all.filter((v) => v.games.includes(GAME))
        const rel = fit.length ? fit : all
        if (!rel.length) return
        a.latest = rel[0].number
        a.installed = stale ? (rel[1]?.number ?? rel[0].number) : rel[0].number
      }),
  )
}

export async function loadLive(kind: 'plugins' | 'mods') {
  if (status[kind] === 'loading' || status[kind] === 'live') return
  status[kind] = 'loading'
  const target = kind === 'plugins' ? plugins : mods
  try {
    const installed = target.filter((a) => a.installed)
    const [mr, hg, extra] = await Promise.all([
      mrSearch(kind),
      kind === 'plugins' ? hgSearch().catch(() => [] as HgProject[]) : Promise.resolve([] as HgProject[]),
      Promise.all(installed.map((a) => json<MrHit & { id: string; team: string; published: string; updated: string }>(`${MR}/project/${knownRefs[a.id] ?? a.id}`).catch(() => null))),
    ])
    const out: Addon[] = []
    const seen = new Set<string>()
    installed.forEach((a, i) => {
      const p = extra[i]
      if (!p) return out.push(a)
      const g = (p as unknown as { gallery: { url: string; featured: boolean }[] }).gallery ?? []
      const live = fromModrinth({ ...p, gallery: [], author: a.author, date_modified: p.updated, display_categories: p.categories, project_id: p.id } as MrHit)
      live.banner = (g.find((x) => x.featured) ?? g[0])?.url
      live.installed = a.installed
      live.latest = a.latest
      out.push(live)
      seen.add(live.name.toLowerCase())
    })
    for (const h of mr) {
      if (seen.has(h.title.toLowerCase())) continue
      seen.add(h.title.toLowerCase())
      out.push(fromModrinth(h))
    }
    for (const p of hg) {
      if (seen.has(p.name.toLowerCase())) continue
      seen.add(p.name.toLowerCase())
      out.push(fromHangar(p))
    }
    await hydrateInstalled(out, kind)
    target.splice(0, target.length, ...out)
    status[kind] = 'live'
  } catch {
    status[kind] = 'offline'
  }
}

export const searching = ref(false)

export async function searchLive(kind: 'plugins' | 'mods', query: string): Promise<Addon[]> {
  searching.value = true
  try {
    const [mr, hg] = await Promise.all([mrSearch(kind, query, 30), kind === 'plugins' ? hgSearch(query, 15).catch(() => []) : Promise.resolve([] as HgProject[])])
    const seen = new Set<string>()
    const out: Addon[] = []
    for (const h of mr) if (!seen.has(h.title.toLowerCase())) (seen.add(h.title.toLowerCase()), out.push(fromModrinth(h)))
    for (const p of hg) if (!seen.has(p.name.toLowerCase())) (seen.add(p.name.toLowerCase()), out.push(fromHangar(p)))
    return out
  } finally {
    searching.value = false
  }
}
