type Named = { id: string }

export function findOpened<T extends Named>(own: readonly T[], guest: T | null, id: string): T | null {
  if (!id) return null
  return own.find((s) => s.id === id) ?? (guest?.id === id ? guest : null)
}

export function keepOpened<T extends Named>(found: T | null, last: T | null, id: string, blank: (id: string) => T): T {
  return found ?? (last?.id === id ? last : blank(id))
}
