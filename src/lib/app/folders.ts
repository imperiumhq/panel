export type FolderDraft = { key: number; id: string | null; name: string }

export const MOST_FOLDERS = 100

export function shifted<T>(list: readonly T[], from: number, by: 1 | -1): T[] {
  const to = from + by
  if (from < 0 || from >= list.length || to < 0 || to >= list.length) return [...list]
  const out = [...list]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}

export function folderProblems(list: readonly FolderDraft[], reserved: string): Record<number, string> {
  const out: Record<number, string> = {}
  const seen = new Set<string>()
  for (const f of list) {
    const name = f.name.trim().toLowerCase()
    if (!name) {
      if (f.id !== null) out[f.key] = 'A folder needs a name.'
      continue
    }
    if (name === reserved.toLowerCase()) out[f.key] = 'Servers without a folder already sit under this name.'
    else if (seen.has(name)) out[f.key] = 'You already have a folder with this name.'
    seen.add(name)
  }
  return out
}

export const folderBody = (list: readonly FolderDraft[]) => list.filter((f) => f.name.trim()).map((f) => ({ ...(f.id === null ? {} : { id: f.id }), name: f.name.trim() }))

export function folderAfter(shown: string, was: readonly { id: string; name: string }[], now: readonly { id: string; name: string }[]) {
  const old = was.find((f) => f.name === shown)
  if (!old) return shown
  return now.find((f) => f.id === old.id)?.name ?? 'all'
}
