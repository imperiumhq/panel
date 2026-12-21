import type { EggPreview, EggReading, TemplateMatch, TemplatePart } from '../../../lib/api/contract'

export type Item = { key: number; name: string; egg: unknown; reading: EggReading | null; match: TemplateMatch | null; error: string; title: string; game: string; software: string; into: string; keep: TemplatePart[]; apply: boolean; busy: boolean; made: string }

let keys = 0
export function itemFrom(p: EggPreview): Item {
  const m = p.match
  return {
    key: ++keys,
    name: p.name,
    egg: p.egg,
    reading: p.reading,
    match: m,
    error: p.error ?? '',
    title: p.reading?.name ?? '',
    game: p.reading?.game ?? '',
    software: p.reading?.software ?? '',
    into: m?.id ?? '',
    keep: (m?.mine ?? []).filter((x) => m!.changes.some((c) => c.part === x)),
    apply: false,
    busy: false,
    made: '',
  }
}

export const MAX_FILE = 2 * 1024 * 1024
export const linksIn = (text: string) => [...new Set(text.split(/\s+/).filter((x) => /^https?:\/\/\S+$/i.test(x)))]
export const batches = <T>(list: T[], n: number) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n))
