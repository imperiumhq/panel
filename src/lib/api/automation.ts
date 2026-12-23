import { api } from './client'
import type { Schedule, ScheduleRun, ScheduleStep } from './contract'

export type StepKind = 'say' | 'command' | 'wait' | 'backup' | 'restart' | 'power' | 'files'
export type Step = { id: number; kind: StepKind; value: string; go?: boolean }
export type When = { mode: 'every' | 'daily' | 'weekly'; hours: number; at: string; days: number[] }
export type Task = { id: number; name: string; when: When; steps: Step[]; on: boolean; last?: { ok: boolean | null; ago: number; error: string | null }; waiting?: string; paused?: string; color: string; cron?: string; tz?: string; next?: string | null; onlyOnline?: boolean }

const s = (id: string) => `/servers/${encodeURIComponent(id)}/schedules`

export const schedulesApi = {
  list: (id: string) => api.get<Schedule[]>(s(id)),
  create: (id: string, b: Body) => api.post<Schedule>(s(id), b),
  update: (id: string, schedule: number, b: Body) => api.put<Schedule>(`${s(id)}/${schedule}`, b),
  remove: (id: string, schedule: number) => api.del<{ ok: boolean }>(`${s(id)}/${schedule}`, {}),
  runs: (id: string, schedule: number) => api.get<{ items: ScheduleRun[] }>(`${s(id)}/${schedule}/runs`),
  run: (id: string, schedule: number) => api.post<Schedule>(`${s(id)}/${schedule}/run`, {}),
}

export type Body = { name: string; cron: string; timezone: string; enabled: boolean; onlyWhenOnline: boolean; steps: ScheduleStep[] }

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (at: string) => {
  const [h, m] = at.split(':').map(Number)
  return [h || 0, m || 0] as const
}

export function toCron(w: When) {
  const [h, m] = hm(w.at)
  if (w.mode === 'every') return w.hours === 1 ? `${m} * * * *` : `${m} ${h % w.hours}/${w.hours} * * *`
  if (w.mode === 'weekly') return `${m} ${h} * * ${[...w.days].map((d) => (d + 1) % 7).sort((a, b) => a - b).join(',')}`
  return `${m} ${h} * * *`
}

export function fromCron(cron: string): When | null {
  const p = cron.trim().split(/\s+/)
  if (p.length !== 5 || p[2] !== '*' || p[3] !== '*' || !/^\d+$/.test(p[0]!)) return null
  const m = Number(p[0])
  const hour = p[1]!
  const dow = p[4]!
  if (dow === '*') {
    if (/^\d+$/.test(hour)) return { mode: 'daily', hours: 6, at: `${pad(Number(hour))}:${pad(m)}`, days: [] }
    if (hour === '*') return { mode: 'every', hours: 1, at: `00:${pad(m)}`, days: [] }
    const step = hour.match(/^(\*|\d+)(?:-23)?\/(\d+)$/)
    if (step && [1, 2, 3, 4, 6, 8, 12].includes(Number(step[2]))) return { mode: 'every', hours: Number(step[2]), at: `${pad(step[1] === '*' ? 0 : Number(step[1]))}:${pad(m)}`, days: [] }
    return null
  }
  if (!/^\d+$/.test(hour) || !/^[0-7](,[0-7])*$/.test(dow)) return null
  const days = [...new Set(dow.split(',').map((d) => (Number(d) + 6) % 7))].sort((a, b) => a - b)
  return { mode: 'weekly', hours: 6, at: `${pad(Number(hour))}:${pad(m)}`, days }
}

let sid = 10_000
const step = (kind: StepKind, value = '', go = false): Step => ({ id: sid++, kind, value, go })
const colors = ['#2563ff', '#16a34a', '#d97706', '#9333ea', '#0891b2', '#db2777', '#65a30d']

export function toTask(x: Schedule, i: number): Task {
  const steps: Step[] = []
  for (const st of x.steps) {
    if (st.delaySecs > 0) steps.push(step('wait', String(st.delaySecs)))
    const go = st.continueOnFailure
    if (st.action === 'announce') steps.push(step('say', st.payload, go))
    else if (st.action === 'command') steps.push(step('command', st.payload, go))
    else if (st.action === 'wait') steps.push(step('wait', st.payload, go))
    else if (st.action === 'backup') steps.push(step('backup', st.payload, go))
    else if (st.action === 'delete_files') steps.push(step('files', st.payload, go))
    else if (st.action === 'power') steps.push(st.payload === 'restart' ? step('restart', '', go) : step('power', st.payload, go))
  }
  const when = fromCron(x.cron)
  return {
    id: Number(x.id),
    name: x.name,
    when: when ?? { mode: 'daily', hours: 6, at: '04:00', days: [] },
    steps,
    on: x.enabled,
    last: x.lastRunAt ? { ok: x.lastOk ?? null, ago: Math.max(0, Math.round((Date.now() - new Date(x.lastRunAt).getTime()) / 60000)), error: x.lastError ?? null } : undefined,
    waiting: x.waiting ? (x.waiting.reason ?? 'The node gets this schedule when it is back.') : undefined,
    paused: x.paused ?? undefined,
    color: colors[i % colors.length]!,
    cron: when ? undefined : x.cron,
    tz: x.timezone,
    next: x.nextRunAt,
    onlyOnline: x.onlyWhenOnline,
  }
}

const toStep = (st: Step): ScheduleStep => {
  const base = { delaySecs: 0, continueOnFailure: !!st.go }
  if (st.kind === 'say') return { action: 'announce', payload: st.value.trim(), ...base }
  if (st.kind === 'command') return { action: 'command', payload: st.value.trim().replace(/^\//, ''), ...base }
  if (st.kind === 'wait') return { action: 'wait', payload: String(Math.round(Number(st.value) || 0)), ...base }
  if (st.kind === 'backup') return { action: 'backup', payload: st.value, ...base }
  if (st.kind === 'files') return { action: 'delete_files', payload: st.value.split('\n').map((x) => x.trim()).filter(Boolean).join('\n'), ...base }
  if (st.kind === 'restart') return { action: 'power', payload: 'restart', ...base }
  return { action: 'power', payload: st.value || 'restart', ...base }
}

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

export function toBody(t: Task): Body {
  return { name: t.name.trim() || 'Schedule', cron: t.cron ?? toCron(t.when), timezone: t.tz ?? localZone(), enabled: t.on, onlyWhenOnline: !!t.onlyOnline, steps: t.steps.map(toStep) }
}

export function problem(t: Task) {
  if (!t.steps.length) return 'Add at least one step'
  if (!t.steps.some((x) => x.kind !== 'wait')) return 'Add a step that does something'
  if (t.when.mode === 'weekly' && !t.when.days.length && !t.cron) return 'Pick some days'
  let waited = 0
  for (const x of t.steps) {
    if ((x.kind === 'say' || x.kind === 'command' || x.kind === 'files') && !x.value.trim()) return 'Fill in every step'
    if (x.kind === 'wait') {
      const n = Number(x.value)
      if (!Number.isInteger(n) || n < 1 || n > 900) return 'Waits are 1 to 900 seconds'
      waited += n
      if (waited > 900) return 'At most 15 minutes of waiting between steps'
    } else waited = 0
  }
  return ''
}
