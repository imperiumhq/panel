import type { LimitKey, PersonLimits, PersonUsage } from '../api/contract'

export const limitRows: { key: LimitKey; label: string; hint: string; unit: 'gb' | '%' | '' }[] = [
  { key: 'servers', label: 'Servers', hint: 'How many they can make', unit: '' },
  { key: 'memoryMiB', label: 'Memory', hint: 'Across all of them', unit: 'gb' },
  { key: 'diskMiB', label: 'Disk', hint: 'Across all of them', unit: 'gb' },
  { key: 'cpuPct', label: 'CPU', hint: '100% is one core', unit: '%' },
  { key: 'databases', label: 'Databases', hint: 'Across all of them', unit: '' },
  { key: 'backups', label: 'Backups', hint: 'Made by hand or locked', unit: '' },
  { key: 'ports', label: 'Extra ports', hint: 'On top of the first port', unit: '' },
]

const unitOf = (k: LimitKey) => limitRows.find((r) => r.key === k)!.unit
const tidy = (n: number) => Math.round(n * 100) / 100

export const toField = (k: LimitKey, v: number) => (unitOf(k) === 'gb' ? tidy(v / 1024) : v)
export const fromField = (k: LimitKey, v: number) => (unitOf(k) === 'gb' ? Math.round(v * 1024) : Math.round(v))

export function amount(k: LimitKey, v: number) {
  if (v < 0) return 'No limit'
  const u = unitOf(k)
  return u === 'gb' ? `${tidy(v / 1024)} GB` : u === '%' ? `${v}%` : String(v)
}

export const leftOf = (k: LimitKey, limits: PersonLimits, used: PersonUsage) => (limits[k] < 0 ? Infinity : Math.max(0, limits[k] - used[k]))

export function changes(before: Record<LimitKey, number | null>, after: Record<LimitKey, number | null>) {
  return Object.fromEntries(limitRows.map((r) => r.key).filter((k) => before[k] !== after[k]).map((k) => [k, after[k]])) as Partial<Record<LimitKey, number | null>>
}
