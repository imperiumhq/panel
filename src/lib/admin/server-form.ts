type Limits = { memoryMiB: number; swapMiB: number; diskMiB: number; cpuPct: number; databases: number; backups: number; ports: number }
export type Sized = { limits: Limits; ioWeight: number; threads: string | null; oomKiller: boolean; pids?: number | null }
export type LimitDraft = { memory: number | ''; swap: number | ''; disk: number | ''; cpu: number | ''; threads: string; ioWeight: number | ''; oomKiller: boolean; pids: number | ''; databases: number | ''; backups: number | ''; ports: number | '' }

export const draftOf = (s: Sized): LimitDraft => ({
  memory: s.limits.memoryMiB,
  swap: s.limits.swapMiB,
  disk: s.limits.diskMiB,
  cpu: s.limits.cpuPct,
  threads: s.threads ?? '',
  ioWeight: s.ioWeight,
  oomKiller: s.oomKiller,
  pids: s.pids ?? '',
  databases: s.limits.databases,
  backups: s.limits.backups,
  ports: s.limits.ports,
})

const whole = (v: number | '') => typeof v === 'number' && Number.isInteger(v)

export function limitProblems(d: LimitDraft): Partial<Record<keyof LimitDraft, string>> {
  const out: Partial<Record<keyof LimitDraft, string>> = {}
  for (const k of ['memory', 'disk', 'cpu', 'databases', 'backups', 'ports'] as const) if (!whole(d[k]) || (d[k] as number) < 0) out[k] = 'Use a whole number, 0 or more.'
  if (!whole(d.swap) || (d.swap as number) < -1) out.swap = 'Use -1 for unlimited or 0 and up.'
  if (!whole(d.ioWeight) || (d.ioWeight as number) < 10 || (d.ioWeight as number) > 1000) out.ioWeight = 'Pick a number from 10 to 1000.'
  if (d.pids !== '' && (!whole(d.pids) || d.pids < 16)) out.pids = 'Leave it empty or use 16 and up.'
  if (d.threads.trim() && !/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(d.threads.trim())) out.threads = 'Use a list like 0-3 or 0,2,4.'
  return out
}

const keys = { memory: 'memoryMiB', swap: 'swapMiB', disk: 'diskMiB', cpu: 'cpuPct', databases: 'databases', backups: 'backups', ports: 'ports' } as const

export function limitChanges(d: LimitDraft, s: Sized) {
  const was = draftOf(s)
  const limits: Partial<Limits> = {}
  for (const k of Object.keys(keys) as (keyof typeof keys)[]) if (d[k] !== was[k]) limits[keys[k]] = Number(d[k])
  return {
    ...(Object.keys(limits).length ? { limits } : {}),
    ...(d.threads.trim() !== was.threads ? { threads: d.threads.trim() || null } : {}),
    ...(d.ioWeight !== was.ioWeight ? { ioWeight: Number(d.ioWeight) } : {}),
    ...(d.oomKiller !== was.oomKiller ? { oomKiller: d.oomKiller } : {}),
    ...(d.pids !== was.pids ? { pids: d.pids === '' ? null : d.pids } : {}),
  }
}

export const room = (total: number, over: number, used: number) => (over === -1 ? null : Math.round(total * (1 + over / 100) - used))

export function size(mib: number) {
  if (mib >= 1024 * 1024) return `${Math.round((mib / 1024 / 1024) * 10) / 10} TB`
  if (mib >= 1024) return `${Math.round((mib / 1024) * 10) / 10} GB`
  return `${Math.round(mib)} MB`
}
export const sizeOr = (mib: number, none = 'No limit') => (mib > 0 ? size(mib) : none)
export const roomText = (mib: number | null) => (mib === null ? 'No limit' : mib < 0 ? `${size(-mib)} over` : size(mib))
