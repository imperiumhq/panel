export type Findable = { label: string; hint?: string; group: string; words?: string }

const text = (i: Findable) => `${i.label} ${i.hint ?? ''} ${i.words ?? ''} ${i.group}`.toLowerCase()

function score(i: Findable, q: string) {
  const l = i.label.toLowerCase()
  if (l === q) return 0
  if (l.startsWith(q)) return 1
  if (l.split(/[\s._-]+/).some((w) => w.startsWith(q))) return 2
  if (l.includes(q)) return 3
  return 4
}

export function find<T extends Findable>(items: readonly T[], query: string, most = 60): T[] {
  const parts = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!parts.length) return items.slice(0, most)
  const q = parts.join(' ')
  const hits: { i: T; s: number; at: number }[] = []
  items.forEach((i, at) => {
    const t = text(i)
    if (parts.every((p) => t.includes(p))) hits.push({ i, s: score(i, q), at })
  })
  hits.sort((a, b) => a.s - b.s || a.at - b.at)
  return hits.slice(0, most).map((h) => h.i)
}

export function grouped<T extends { group: string }>(items: readonly T[]) {
  const order = [...new Set(items.map((i) => i.group))]
  return order.flatMap((g) => items.filter((i) => i.group === g))
}
