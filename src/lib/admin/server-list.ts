import type { ServerStatus } from './live'

export type Listed = { id: string; uuid: string; name: string; node: string; owner: number; game: string; template?: string; status: ServerStatus; memory: number; memUsed: number; cpuUsed: number; diskUsed: number; port: number; address?: string; ownerName?: string; nodeName?: string; templateName?: string; externalId?: string; waiting?: boolean }
export type Filters = { q: string; status: string; node: string; owner: string; game: string; template: string }
export type SortKey = 'made' | 'name' | 'owner' | 'node' | 'status' | 'memory' | 'cpu'
export type Sort = { key: SortKey; down: boolean }

const order: ServerStatus[] = ['crashed', 'failed', 'unknown', 'installing', 'moving', 'starting', 'stopping', 'running', 'offline', 'suspended']
const problems = new Set<ServerStatus>(['crashed', 'failed', 'unknown'])

export function matching<T extends Listed>(list: readonly T[], f: Filters): T[] {
  const words = f.q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const fits = (s: T) => {
    if (f.status === 'problems' ? !problems.has(s.status) && !s.waiting : f.status === 'waiting' ? !s.waiting : f.status !== 'all' && s.status !== f.status) return false
    if (f.node !== 'all' && s.node !== f.node) return false
    if (f.owner !== 'all' && String(s.owner) !== f.owner) return false
    if (f.game !== 'all' && s.game !== f.game) return false
    if (f.template !== 'all' && s.template !== f.template) return false
    if (!words.length) return true
    const text = `${s.name} ${s.id} ${s.uuid} ${s.ownerName ?? ''} ${s.nodeName ?? ''} ${s.templateName ?? ''} ${s.address ?? ''} ${s.externalId ?? ''}`.toLowerCase()
    return words.every((w) => text.includes(w))
  }
  return list.filter(fits)
}

const text = new Intl.Collator('en', { numeric: true, sensitivity: 'base' }).compare

export function sorted<T extends Listed>(list: readonly T[], by: Sort): T[] {
  if (by.key === 'made') return by.down ? [...list] : [...list].reverse()
  const compare: Record<Exclude<SortKey, 'made'>, (a: T, b: T) => number> = {
    name: (a, b) => text(a.name, b.name),
    owner: (a, b) => text(a.ownerName ?? '', b.ownerName ?? ''),
    node: (a, b) => text(a.nodeName ?? '', b.nodeName ?? ''),
    status: (a, b) => order.indexOf(a.status) - order.indexOf(b.status),
    memory: (a, b) => a.memUsed - b.memUsed || a.memory - b.memory,
    cpu: (a, b) => a.cpuUsed - b.cpuUsed,
  }
  const f = compare[by.key]
  return [...list].sort((a, b) => (by.down ? f(b, a) : f(a, b)) || text(a.name, b.name))
}

export function choices<T extends Listed>(list: readonly T[], id: (s: T) => string, name: (s: T) => string) {
  const seen = new Map<string, { value: string; label: string; n: number }>()
  for (const s of list) {
    const had = seen.get(id(s))
    if (had) had.n++
    else seen.set(id(s), { value: id(s), label: name(s) || id(s), n: 1 })
  }
  return [...seen.values()].sort((a, b) => text(a.label, b.label)).map((x) => ({ value: x.value, label: x.label, hint: x.n === 1 ? '1 server' : `${x.n} servers` }))
}
