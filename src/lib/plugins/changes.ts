type Known = { id: string; trusted?: boolean; network?: string[]; images?: string[] }

export function changesOf(before: Known | undefined, after: Known) {
  const fresh = (now: string[] = [], then: string[] = []) => now.filter((h) => !then.includes(h))
  if (!before) return { network: [], images: [], lostTrust: false }
  return { network: fresh(after.network, before.network), images: fresh(after.images, before.images), lostTrust: !!before.trusted && !after.trusted }
}
