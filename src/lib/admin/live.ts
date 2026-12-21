export type LiveState = 'running' | 'starting' | 'stopping' | 'offline' | 'crashed' | 'unknown'
export type ServerStatus = LiveState | 'installing' | 'suspended' | 'moving' | 'failed'
export type LiveRow = { id: string; status: string | null; power: LiveState; players: number | null; cpuPct: number; memMiB: number; diskMiB: number; waiting?: boolean }
export type Live = { total: number; newest: string | null; silent: string[]; servers: LiveRow[] }
export type Shown = { id: string; node: string; status: ServerStatus; rawStatus?: string | null; waiting?: boolean; players?: number | null; memUsed: number; cpuUsed: number; diskUsed: number }

const gib = (mib: number) => Math.round((mib / 1024) * 100) / 100

export function statusFrom(status: string | null | undefined, power: LiveState = 'unknown'): ServerStatus {
  if (status === 'suspended') return 'suspended'
  if (status === 'installing' || status === 'restoring') return 'installing'
  if (status === 'transferring') return 'moving'
  if (status === 'install_failed' || status === 'reinstall_failed') return 'failed'
  return power
}

function put<T extends object>(to: T, next: Partial<T>) {
  for (const k of Object.keys(next) as (keyof T)[]) if (to[k] !== next[k]) to[k] = next[k]!
}

export function applyLive(list: Shown[], live: Live) {
  const rows = new Map(live.servers.map((r) => [r.id, r]))
  const silent = new Set(live.silent)
  for (const s of list) {
    const r = rows.get(s.id)
    if (r) put(s, { rawStatus: r.status, waiting: !!r.waiting, status: statusFrom(r.status, r.power), players: r.players, cpuUsed: Math.round(r.cpuPct), memUsed: gib(r.memMiB), ...(r.power === 'unknown' ? {} : { diskUsed: gib(r.diskMiB) }) })
    else put(s, { rawStatus: null, waiting: false, status: silent.has(s.node) ? 'unknown' : 'offline', players: silent.has(s.node) ? null : 0, cpuUsed: 0, memUsed: 0 })
  }
}

export const isStale = (list: readonly { id: string }[], live: Pick<Live, 'total' | 'newest'>) => list.length !== live.total || (live.newest !== null && !list.some((s) => s.id === live.newest))

export function mergeById<T extends { id: string | number }>(list: T[], next: readonly T[]) {
  const had = new Map(list.map((x) => [x.id, x]))
  const out = next.map((n) => {
    const was = had.get(n.id)
    if (!was) return n
    put(was, n)
    return was
  })
  if (out.length !== list.length || out.some((x, i) => x !== list[i])) list.splice(0, list.length, ...out)
}

export const working = (s: ServerStatus) => s === 'installing' || s === 'moving'
