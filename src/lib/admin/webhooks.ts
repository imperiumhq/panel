import type { WebhookEvent } from '../api/contract'

export const eventGroups: { name: string; events: { id: WebhookEvent; label: string }[] }[] = [
  { name: 'Servers', events: [
    { id: 'server.created', label: 'Made' },
    { id: 'server.installed', label: 'Install finished or failed' },
    { id: 'server.started', label: 'Started' },
    { id: 'server.stopped', label: 'Stopped' },
    { id: 'server.crashed', label: 'Crashed' },
    { id: 'server.suspended', label: 'Suspended' },
    { id: 'server.unsuspended', label: 'Unsuspended' },
    { id: 'server.deleted', label: 'Deleted' },
    { id: 'backup.finished', label: 'Backup finished or failed' },
  ] },
  { name: 'People', events: [{ id: 'user.created', label: 'Account made' }, { id: 'user.deleted', label: 'Account deleted' }] },
  { name: 'Nodes', events: [{ id: 'node.offline', label: 'Went offline' }, { id: 'node.online', label: 'Came back' }] },
]

export const eventCount = eventGroups.reduce((n, g) => n + g.events.length, 0)
export const eventName = (id: string) => (id === 'ping' ? 'Test' : id)
export const eventsText = (ids: string[]) => (ids.length === eventCount ? 'Every event' : ids.length === 1 ? ids[0]! : `${ids.length} events`)
