type Says = {
  detail: string | null
  startError: string | null
  work: { step: string; percent: number | null; text: string | null } | null
  disk: { limitMiB: number | null; usedMiB: number; over: boolean } | null
  pendingRestart: string[]
  unmet: { what: string; reason: string }[]
  status: string | null
}
export type Noted = {
  status: string | null
  installedAt: string | null
  node: { name: string }
  suspended?: { reason: string; from: string | null } | null
  sync?: { waiting: boolean; error: string | null }
  live?: { power: string }
  nodeSays?: Says | null
  tasks?: { kind: string; state: string; error: string | null }[]
}
export type NoteAct = 'unsuspend' | 'again' | 'installed' | 'send' | 'restart' | 'start' | 'console'
export type Note = { id: string; tone: 'bad' | 'warn' | 'busy'; title: string; body: string; list?: string[]; acts: NoteAct[] }

const words: Record<string, string> = { startup: 'startup command', cpu: 'CPU', io_weight: 'IO weight', oom_killer: 'what happens when memory runs out', pids: 'process limit', threads: 'CPU threads' }
const end = (s: string) => (/[.!?]$/.test(s.trim()) ? s.trim() : `${s.trim()}.`)

export function notesOf(s: Noted): Note[] {
  const out: Note[] = []
  const node = s.node.name
  const says = s.nodeSays ?? null
  const failed = s.status === 'install_failed' || s.status === 'reinstall_failed'
  if (s.status === 'suspended')
    out.push({ id: 'suspended', tone: 'bad', title: 'This server is suspended', body: `${s.suspended?.reason ? end(s.suspended.reason) : 'No reason was given.'} Nobody can start it. Its files are kept.${s.suspended?.from ? ' Its install had not finished when it was suspended.' : ''}`, acts: ['unsuspend'] })
  if (failed) {
    const why = s.tasks?.find((t) => t.state === 'failed' && ['reinstall', 'game', 'version'].includes(t.kind))?.error ?? says?.detail
    const again = s.status === 'reinstall_failed'
    out.push({ id: 'install', tone: 'bad', title: again ? 'The last reinstall did not finish' : 'The install did not finish', body: `${why ? `${end(why)} ` : ''}Try again, or mark it as installed if its files are fine.`, acts: ['again', 'installed', 'console'] })
  }
  if (s.status === 'installing') {
    const w = says?.work
    out.push({ id: 'installing', tone: 'busy', title: 'Installing', body: w ? [w.text || w.step, w.percent === null ? '' : `${Math.round(w.percent)}%`].filter(Boolean).join(' - ') : 'The console shows how it is going.', acts: ['installed', 'console'] })
  }
  if (s.status === 'restoring') out.push({ id: 'restoring', tone: 'busy', title: 'A backup is being put back', body: 'The server stays off until it is done.', acts: [] })
  if (s.sync?.waiting) out.push({ id: 'sync', tone: 'warn', title: `Changes are waiting for ${node}`, body: `They are saved in the panel. It keeps trying and sends them when the node takes them.${s.sync.error ? ` Last answer: ${end(s.sync.error)}` : ''}`, acts: ['send'] })
  else if (s.live?.power === 'unknown' && s.status !== 'transferring') out.push({ id: 'silent', tone: 'warn', title: `${node} did not say how this server is`, body: 'It may still be running. This page keeps asking, and changes you save go out when the node answers.', acts: [] })
  if (!says) return out
  if (says.status === 'docker_down') out.push({ id: 'docker', tone: 'bad', title: `Docker is not running on ${node}`, body: 'No server on that node can start until it is back.', acts: [] })
  if (says.disk?.over) out.push({ id: 'disk', tone: 'bad', title: 'Its disk is full', body: 'It can not start or take new files until some are deleted or its disk limit goes up.', acts: [] })
  if (says.startError && !failed && s.status === null && s.live?.power !== 'running') out.push({ id: 'start', tone: 'bad', title: 'The last start failed', body: end(says.startError), acts: ['start', 'console'] })
  if (says.pendingRestart.length && s.live?.power === 'running') out.push({ id: 'restart', tone: 'warn', title: 'Some changes need a restart', body: `Waiting for the next start: ${says.pendingRestart.map((x) => words[x] ?? x.replace(/_/g, ' ')).join(', ')}.`, acts: ['restart'] })
  if (says.unmet.length) out.push({ id: 'unmet', tone: 'warn', title: `${node} could not apply everything`, body: 'The server runs without these.', list: says.unmet.map((u) => `${u.what}: ${u.reason}`), acts: [] })
  return out
}

export type Signal = 'start' | 'stop' | 'restart' | 'kill'

export function signalsFor(status: string | null, power: string): Signal[] {
  if (status === 'suspended' || status === 'installing' || status === 'restoring' || status === 'transferring') return []
  if (power === 'running') return ['restart', 'stop', 'kill']
  if (power === 'starting' || power === 'stopping') return ['kill']
  if (power === 'unknown' || status === 'install_failed') return []
  return ['start']
}
