type Place = { name: string; count: number; bytes: number }
export type Loss = { server: { id: string; name: string }; splits: { id: string; name: string }[]; databases: number; addresses: string[]; backups: { count: number; locked: number; nodes: Place[]; storages: Place[] } }

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`
const listed = (names: string[], most = 4) => (names.length > most ? `${names.slice(0, most).join(', ')} and ${names.length - most} more` : names.join(', '))

function merged(places: Place[]) {
  const out = new Map<string, Place>()
  for (const p of places) {
    const was = out.get(p.name)
    out.set(p.name, was ? { name: p.name, count: was.count + p.count, bytes: was.bytes + p.bytes } : { ...p })
  }
  return [...out.values()]
}

export const topOnes = (list: Loss[]) => {
  const inside = new Set(list.flatMap((l) => l.splits.map((s) => s.id)))
  return list.filter((l) => !inside.has(l.server.id))
}

export function goesWith(all: Loss[], size: (bytes: number) => string) {
  const list = topOnes(all)
  const sum = (of: (l: Loss) => number) => list.reduce((a, l) => a + of(l), 0)
  const out = [list.length === 1 ? 'All its files' : 'All their files']
  const splits = list.flatMap((l) => l.splits.map((s) => s.name))
  if (splits.length) out.push(`${many(splits.length, 'server')} split from ${list.length === 1 ? 'it' : 'them'}: ${listed(splits)}`)
  if (sum((l) => l.databases)) out.push(`${many(sum((l) => l.databases), 'database')} with everything in ${sum((l) => l.databases) === 1 ? 'it' : 'them'}`)
  const addresses = list.flatMap((l) => l.addresses)
  if (addresses.length) out.push(`The ${addresses.length === 1 ? 'address' : 'addresses'} ${listed(addresses)}`)
  for (const p of merged(list.flatMap((l) => l.backups.nodes))) out.push(`${many(p.count, 'backup')} on ${p.name}, ${size(p.bytes)}`)
  for (const p of merged(list.flatMap((l) => l.backups.storages))) out.push(`${many(p.count, 'backup')} in ${p.name}, ${size(p.bytes)}`)
  return out
}

export const lockedIn = (list: Loss[]) => topOnes(list).reduce((a, l) => a + l.backups.locked, 0)
export const lockedText = (n: number) => `Also delete ${n === 1 ? 'the locked backup' : `the ${n} locked backups`}`
export const wordFor = (list: Loss[]) => (topOnes(list).length === 1 ? topOnes(list)[0]!.server.name : `delete ${topOnes(list).length} servers`)
