type Kept = { id: string; name: string; kind: 'local' | 's3' | 'b2'; isDefault: boolean; nodes?: string[] }
type Body = { id: string | null; name: string; kind: Kept['kind']; isDefault: boolean; nodes?: string[]; config?: Record<string, unknown> }

export function withStorage(now: readonly Kept[], mine: Body): Body[] {
  const taken = new Set(mine.isDefault ? [] : (mine.nodes ?? []))
  const own = { ...mine, nodes: mine.isDefault ? [] : (mine.nodes ?? []) }
  const out: Body[] = now.map((d) => (d.id === mine.id ? own : { id: d.id, name: d.name, kind: d.kind, isDefault: mine.isDefault ? false : d.isDefault, nodes: (d.nodes ?? []).filter((n) => !taken.has(n)) }))
  if (!now.some((d) => d.id === mine.id)) out.push(own)
  return out
}
