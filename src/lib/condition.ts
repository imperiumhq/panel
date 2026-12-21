export type Reach = 'ok' | 'node' | 'maintenance' | 'unlinked' | 'panel' | 'gone'
export type Status = 'installing' | 'install_failed' | 'reinstall_failed' | 'suspended' | 'restoring' | 'transferring' | null
export type Power = 'running' | 'starting' | 'stopping' | 'offline'
export type Condition = { status: Status; reach: Reach; power: Power; checked: boolean; reason?: string; quiet?: boolean; waiting?: boolean }
export type Signal = 'start' | 'stop' | 'restart' | 'kill'

export function reachOf(e: { status: number; code: string }): Reach | null {
  if (e.code === 'node_offline') return 'node'
  if (e.code === 'node_maintenance') return 'maintenance'
  if (e.code === 'node_unlinked') return 'unlinked'
  if (e.status === 0 || (e.code === 'http' && e.status >= 502 && e.status <= 504)) return 'panel'
  if (e.status === 404 && e.code === 'not_found') return 'gone'
  return null
}

const waiting = (s: Status) => s === 'installing' || s === 'restoring' || s === 'transferring'

export function lookOf(c: Condition): { label: string; tone: 'good' | 'warn' | 'bad' | 'idle' } {
  if (c.reach === 'panel') return { label: 'Panel not answering', tone: 'warn' }
  if (c.reach === 'gone') return { label: 'Not found', tone: 'bad' }
  if (c.status === 'suspended') return { label: 'Suspended', tone: 'bad' }
  if (c.reach === 'maintenance') return { label: 'Node under maintenance', tone: 'warn' }
  if (c.reach === 'unlinked') return { label: 'Node not connected yet', tone: 'warn' }
  if (c.reach === 'node') return { label: 'Node not reachable', tone: 'warn' }
  if (c.status === 'installing') return { label: 'Installing', tone: 'warn' }
  if (c.status === 'restoring') return { label: 'Restoring a backup', tone: 'warn' }
  if (c.status === 'transferring') return { label: 'Moving to another node', tone: 'warn' }
  if (c.status === 'install_failed') return { label: 'Install failed', tone: 'bad' }
  if (!c.checked && c.power === 'offline') return { label: 'Checking', tone: 'idle' }
  if (c.power === 'running') return { label: 'Running', tone: 'good' }
  if (c.power === 'starting') return { label: 'Starting', tone: 'warn' }
  if (c.power === 'stopping') return { label: 'Stopping', tone: 'warn' }
  return { label: 'Offline', tone: 'idle' }
}

export function signalsOf(c: Condition): Signal[] {
  if (c.reach !== 'ok' || c.status === 'suspended' || waiting(c.status)) return []
  if (c.power === 'running') return ['restart', 'stop']
  if (c.power === 'starting' || c.power === 'stopping') return ['kill']
  return c.checked && c.status !== 'install_failed' ? ['start'] : []
}

export const isStale = (c: Condition) => c.reach !== 'ok'
export const isLive = (c: Condition) => c.reach === 'ok' && c.power === 'running' && c.status !== 'suspended'

export type Notice = { title: string; body: string; busy: boolean; tone: 'warn' | 'bad'; act: 'console' | 'again' | 'check' | 'home' | null }

export function noticeOf(c: Condition, node: string): Notice | null {
  const say = (title: string, body: string, more: Partial<Notice> = {}): Notice => ({ title, body, busy: false, tone: 'warn', act: null, ...more })
  const on = node ? ` ${node}` : ''
  if (c.reach === 'panel') return say('The panel is not answering', 'It may be restarting. Your server keeps running, and this page comes back by itself.', { busy: true, act: 'check' })
  if (c.reach === 'gone') return say('This server is not here any more', 'It was deleted, or you no longer have access to it.', { tone: 'bad', act: 'home' })
  if (c.status === 'suspended') return say('This server is suspended', `${c.reason ? `${c.reason.replace(/[.\s]+$/, '')}. ` : 'Your host turned it off. '}It can not be started until they lift it. Your files are still there.`, { tone: 'bad' })
  if (c.reach === 'maintenance') return say(`The node${on} is under maintenance`, 'The console, files and power are off until your host is done.', { busy: true, act: 'check' })
  if (c.reach === 'unlinked') return say(`The node${on} is not connected yet`, 'Its setup is not finished, so nothing on this server works yet.', { busy: true, act: 'check' })
  if (c.reach === 'node') return say(`The node${on} is not reachable`, 'Your server may still be running. This page keeps looking and comes back by itself.', { busy: true, act: 'check' })
  if (c.status === 'installing') return say('The server is installing', 'The console shows how it is going. You can leave this page.', { busy: true, act: 'console' })
  if (c.status === 'restoring') return say('A backup is being put back', 'The server stays off until it is done. You can leave this page.', { busy: true })
  if (c.status === 'transferring') return say('The server is moving to another node', 'It stays off until the move is done. Files and backups can not be opened until then.', { busy: true })
  if (c.status === 'install_failed') return say('The install did not finish', 'The end of the console usually says why. Fix that, then install again.', { tone: 'bad', act: 'again' })
  if (c.status === 'reinstall_failed') return say('The last reinstall did not finish', 'Your files are still there, but the server may not start until it is installed again.', { tone: 'bad', act: 'again' })
  if (c.quiet) return say(`The node${on} is under maintenance`, 'Your server keeps working, but it may go off for a moment while your host works on it.')
  if (c.waiting) return say('Some changes are waiting for the node', 'They are saved, and the node gets them as soon as it answers.')
  return null
}

export function waitOf(c: Condition, misses: number) {
  if (c.reach === 'gone') return 60_000
  if (c.reach !== 'ok') return Math.min(15_000, 3000 + misses * 1500)
  return waiting(c.status) || c.power === 'starting' || c.power === 'stopping' ? 5000 : 15_000
}
