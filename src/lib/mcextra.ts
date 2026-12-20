const MR = 'https://api.modrinth.com/v2'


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

export type PackHit = { id: string; slug: string; name: string; author: string; desc: string; downloads: number; icon?: string; games: string[] }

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
    return { live: false, total: 0, hits: [] }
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
    return null
  }
}
