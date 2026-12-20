import type { CrashReport, Diagnosis } from '../crashes'
import { api } from './client'

type Raw = { id: string; at: string; reason: string; exitCode: number | null; oomKilled: boolean; exception: string; diagnoses: { code: string; title: string; advice: string }[]; console: string[]; sharedUrl: string | null }
export type LiveCrash = CrashReport & { key: string; shared: string | null; at: number }

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const clock = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

const actions: Record<string, Diagnosis['action']> = {
  java_version: { label: 'Open Startup', to: 'startup' },
  eula: { label: 'Open eula.txt', to: 'files' },
  port_in_use: { label: 'Open Files', to: 'files' },
}

const hints: Record<string, RegExp> = {
  out_of_memory: /OutOfMemory|out of memory|killed/i,
  thread_limit: /native thread/i,
  java_version: /UnsupportedClassVersion|Java Runtime|java \d+/i,
  ticking_entity: /Ticking|Entity|Block location/i,
  eula: /eula/i,
  port_in_use: /BIND|Address already in use/i,
}

function toReport(c: Raw): LiveCrash {
  const d = new Date(c.at)
  const tail = c.console.slice(-12)
  const evidence = (code: string) => {
    const hit = hints[code] ? c.console.filter((l) => hints[code]!.test(l)).slice(-8) : []
    return hit.length ? hit : tail
  }
  const why = [c.exitCode !== null ? `exit code ${c.exitCode}` : '', c.oomKilled ? 'the node stopped it for using too much memory' : ''].filter(Boolean).join(', ')
  const diagnoses: Diagnosis[] = c.diagnoses.length
    ? c.diagnoses.map((x) => ({ id: x.code, title: x.title, explanation: c.reason || 'Found in the last lines of the log.', fix: x.advice, action: actions[x.code], evidence: evidence(x.code) }))
    : [{ id: 'unknown', title: 'No known cause found', explanation: c.reason || 'The log does not match anything we recognise yet.', fix: 'Read the last lines below. The first error near the end is usually the cause.', evidence: tail }]
  return {
    key: c.id,
    shared: c.sharedUrl,
    at: d.getTime(),
    name: `Crash at ${clock(d)}, ${d.getDate()} ${months[d.getMonth()]}`,
    size: c.console.join('\n').length,
    ago: Math.max(0, Math.round((Date.now() - d.getTime()) / 60000)),
    exception: c.exception || c.reason || 'The server stopped unexpectedly.',
    description: `The server stopped at ${clock(d)}${why ? `, ${why}` : ''}.`,
    suspected: [],
    diagnoses,
  }
}

export async function loadCrashes(id: string) {
  return (await api.get<Raw[]>(`/servers/${encodeURIComponent(id)}/crashes`)).map(toReport)
}

export async function shareCrash(id: string, crash: LiveCrash) {
  if (crash.shared) return crash.shared
  const r = await api.post<{ url: string }>(`/servers/${encodeURIComponent(id)}/crashes/${crash.key}/share`, {})
  crash.shared = r.url
  return r.url
}
