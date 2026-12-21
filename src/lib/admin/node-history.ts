export type Sample = { t: string; cpuPct: number | null; load: number | null; memMiB: number | null; memTotalMiB: number | null; diskMiB: number | null; diskTotalMiB: number | null; running: number | null }
export type HistoryRange = '1h' | '24h' | '7d' | '14d'
export type Filled = Omit<Sample, 't'> & { t: number }

export const spanOf: Record<HistoryRange, number> = { '1h': 3_600_000, '24h': 86_400_000, '7d': 7 * 86_400_000, '14d': 14 * 86_400_000 }

const none = { cpuPct: null, load: null, memMiB: null, memTotalMiB: null, diskMiB: null, diskTotalMiB: null, running: null }

export function fillHistory(points: readonly Sample[], stepSecs: number, range: HistoryRange, now: number): Filled[] {
  if (!points.length) return []
  const step = stepSecs * 1000
  const had = new Map(points.map((p) => [Math.floor(Date.parse(p.t) / step), p]))
  const last = Math.floor(now / step)
  const first = Math.max(Math.min(...had.keys()), last - Math.round(spanOf[range] / step) + 1)
  const out: Filled[] = []
  for (let i = first; i <= last; i++) {
    const p = had.get(i)
    if (!p && i === last) break
    out.push({ ...(p ?? none), t: i * step })
  }
  return out
}

export type Away = { from: number; to: number | null }

export function awayTimes(list: readonly Filled[], stepSecs: number, offlineSince: string | null): Away[] {
  const out: Away[] = []
  let from: number | null = null
  for (const p of list) {
    const silent = p.running === null
    if (silent && from === null) from = p.t
    if (!silent && from !== null) {
      out.push({ from, to: p.t })
      from = null
    }
  }
  if (offlineSince) out.push({ from: Math.min(from ?? Infinity, Date.parse(offlineSince)), to: null })
  else if (from !== null) out.push({ from, to: (list.at(-1)?.t ?? from) + stepSecs * 1000 })
  return out.reverse()
}

export function lasted(ms: number) {
  const m = Math.max(1, Math.round(ms / 60_000))
  if (m < 60) return `${m} min`
  if (m < 1440) return `${Math.round((m / 60) * 10) / 10} h`
  return `${Math.round((m / 1440) * 10) / 10} days`
}
