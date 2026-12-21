import { limits, type Sample } from '../runtime'
import { api } from './client'
import type { UsagePoint as Raw } from './contract'

export type UsageRange = '24h' | '7d' | '30d'
export type UsagePoint = { t: number; cpu: number | null; cpuMax: number | null; mem: number | null; disk: number; rx: number | null; tx: number | null; players: number | null }

export const rangeLabel: Record<UsageRange, string> = { '24h': 'the last 24 hours', '7d': 'the last 7 days', '30d': 'the last 30 days' }

type Reply = { range: UsageRange; stepSecs: number; points: Raw[] }

const cache = new Map<string, { at: number; r: Promise<Reply> }>()

export async function usageRaw(id: string, range: UsageRange) {
  const key = `${id}:${range}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 60_000) return hit.r
  const r = api.get<Reply>(`/servers/${encodeURIComponent(id)}/usage`, { range })
  cache.set(key, { at: Date.now(), r })
  r.catch(() => cache.get(key)?.r === r && cache.delete(key))
  return r
}

const share = (v: number | null) => (v === null ? null : limits.cpu ? Math.min(100, (v / limits.cpu) * 100) : v)

export async function usagePoints(id: string, range: UsageRange) {
  const r = await usageRaw(id, range)
  let disk = r.points.find((p) => p.disk !== null)?.disk ?? 0
  const points: UsagePoint[] = r.points.map((p) => {
    if (p.disk !== null) disk = p.disk
    return {
      t: new Date(p.t).getTime(),
      cpu: share(p.cpu),
      cpuMax: share(p.cpuPeak ?? p.cpu),
      mem: p.mem === null ? null : p.mem / 1024,
      disk: disk / 1024,
      rx: p.rx === null ? null : p.rx / 1024 / r.stepSecs,
      tx: p.tx === null ? null : p.tx / 1024 / r.stepSecs,
      players: p.players,
    }
  })
  return { points, step: r.stepSecs }
}

export async function usageSamples(id: string, span: '1h' | '24h'): Promise<Sample[]> {
  const r = await usageRaw(id, '24h')
  const pts = span === '1h' ? r.points.slice(-13) : r.points
  return pts.map((p) => ({
    t: new Date(p.t).getTime(),
    cpu: share(p.cpu) ?? 0,
    mem: (p.mem ?? 0) / 1024,
    players: p.players ?? 0,
    rx: (p.rx ?? 0) / 1024 / r.stepSecs,
    tx: (p.tx ?? 0) / 1024 / r.stepSecs,
  }))
}

export const livePlan = () => ({ memory: +limits.memGiB.toFixed(1), cpu: limits.cpu, disk: +limits.diskGiB.toFixed(1) })
