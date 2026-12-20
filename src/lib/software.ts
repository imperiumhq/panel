const FILL = 'https://fill.papermc.io/v3/projects'

export type Build = { id: string; when?: number; channel: 'stable' | 'beta' | 'alpha'; notes: string[]; label?: string }

const days = (iso?: string) => (iso ? Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000)) : undefined)
const stable = (v: string) => !/(rc|pre|snapshot|beta|alpha|w\d|craftmine)/i.test(v)
const byVersion = (a: string, b: string) => b.localeCompare(a, undefined, { numeric: true })

async function json<T>(url: string): Promise<T> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(String(r.status))
  return r.json() as Promise<T>
}

const vCache = new Map<string, Promise<string[]>>()
const bCache = new Map<string, Promise<Build[]>>()

function neoToMc(v: string) {
  const p = v.split('.').map(Number)
  if (p[0] >= 26) return p.slice(0, p.length - 1).join('.')
  return p[1] ? `1.${p[0]}.${p[1]}` : `1.${p[0]}`
}

let neoAll: Promise<string[]> | undefined
const neoforgeAll = () => (neoAll ??= json<{ versions: string[] }>('https://maven.neoforged.net/api/maven/versions/releases/net/neoforged/neoforge').then((r) => r.versions.filter(stable)))

export function versionsFor(id: string): Promise<string[]> {
  if (!vCache.has(id)) {
    let p: Promise<string[]>
    if (id === 'paper' || id === 'folia' || id === 'velocity')
      p = json<{ versions: Record<string, string[]> }>(`${FILL}/${id}`).then((r) => Object.values(r.versions).flat().filter(stable).sort(byVersion))
    else if (id === 'purpur') p = json<{ versions: string[] }>('https://api.purpurmc.org/v2/purpur').then((r) => r.versions.filter(stable).sort(byVersion))
    else if (id === 'fabric') p = json<{ version: string; stable: boolean }[]>('https://meta.fabricmc.net/v2/versions/game').then((r) => r.filter((v) => v.stable).map((v) => v.version))
    else if (id === 'vanilla')
      p = json<{ versions: { id: string; type: string }[] }>('https://piston-meta.mojang.com/mc/game/version_manifest_v2.json').then((r) => r.versions.filter((v) => v.type === 'release').map((v) => v.id))
    else if (id === 'neoforge') p = neoforgeAll().then((all) => [...new Set(all.map(neoToMc))].sort(byVersion))
    else p = Promise.reject(new Error('no api'))
    vCache.set(id, p.then((l) => l.slice(0, 16)))
  }
  return vCache.get(id)!
}

export function buildsFor(id: string, version: string): Promise<Build[]> {
  const key = `${id}@${version}`
  if (!bCache.has(key)) {
    let p: Promise<Build[]>
    if (id === 'paper' || id === 'folia' || id === 'velocity')
      p = json<{ id: number; time: string; channel: string; commits: { message: string }[] }[]>(`${FILL}/${id}/versions/${version}/builds`).then((r) =>
        r.slice(0, 10).map((b) => ({
          id: String(b.id),
          when: days(b.time),
          channel: b.channel === 'STABLE' || b.channel === 'RECOMMENDED' ? 'stable' : b.channel === 'BETA' ? 'beta' : 'alpha',
          notes: b.commits.map((c) => c.message.split('\n')[0].replace(/^\[ci skip]\s*/i, '').replace(/\s*\(#\d+\)$/, '')).filter(Boolean),
        })),
      )
    else if (id === 'purpur')
      p = json<{ builds: { all: string[] } }>(`https://api.purpurmc.org/v2/purpur/${version}`).then((r) => [...r.builds.all].reverse().slice(0, 10).map((b) => ({ id: b, channel: 'stable' as const, notes: [] })))
    else if (id === 'fabric')
      p = json<{ version: string; stable: boolean }[]>('https://meta.fabricmc.net/v2/versions/loader').then((r) =>
        r.slice(0, 10).map((l) => ({ id: l.version, channel: l.stable ? ('stable' as const) : ('beta' as const), notes: [], label: `Loader ${l.version}` })),
      )
    else if (id === 'neoforge')
      p = neoforgeAll().then((all) =>
        all
          .filter((v) => neoToMc(v) === version)
          .sort(byVersion)
          .slice(0, 10)
          .map((v) => ({ id: v, channel: 'stable' as const, notes: [], label: v })),
      )
    else if (id === 'vanilla') p = Promise.resolve([{ id: version, channel: 'stable', notes: [], label: 'Official release' }])
    else p = Promise.reject(new Error('no api'))
    bCache.set(key, p)
  }
  return bCache.get(key)!
}
