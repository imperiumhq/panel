import { reactive } from 'vue'
import { currentId } from '../app/data'
import type { Act, ActKind } from '../server'
import { message } from './client'
import type { Activity } from './contract'
import { activityApi } from './server'

export const activityState = reactive({ items: [] as Act[], loading: false, error: '', next: null as string | null, server: '' })

const words: Record<string, string> = {
  'server.create': 'created the server',
  'server.power.start': 'started the server',
  'server.power.stop': 'stopped the server',
  'server.power.restart': 'restarted the server',
  'server.power.kill': 'force stopped the server',
  'server.console.command': 'ran a command',
  'server.crashed': 'saw the server crash',
  'server.reinstall': 'reinstalled the server',
  'server.installed': 'finished installing the server',
  'server.install_failed': 'saw the install fail',
  'server.settings': 'changed the server settings',
  'file.write': 'edited',
  'file.delete': 'deleted files in',
  'file.rename': 'renamed files in',
  'file.folder': 'made the folder',
  'file.upload': 'uploaded files to',
  'file.download': 'downloaded',
  'file.compress': 'made an archive in',
  'file.decompress': 'unpacked',
  'file.pull': 'downloaded a file from',
  'file.copy': 'copied',
  'file.trash.restore': 'restored from the trash',
  'file.trash.empty': 'emptied the trash',
  'backup.create': 'made a backup',
  'backup.completed': 'finished a backup',
  'backup.failed': 'saw a backup fail',
  'backup.stored': 'sent a backup to storage',
  'backup.upload_failed': 'could not send a backup to storage',
  'backup.retry': 'sent a backup again',
  'backup.restore': 'restored a backup',
  'backup.delete': 'deleted a backup',
  'backup.lock': 'locked a backup',
  'backup.unlock': 'unlocked a backup',
  'backup.rename': 'renamed a backup',
  'backup.download': 'downloaded a backup',
  'people.add': 'gave access to',
  'people.invite': 'invited',
  'people.joined': 'joined the server',
  'people.edit': 'changed the access of',
  'people.remove': 'removed',
  'player.ban': 'banned',
  'player.unban': 'unbanned',
}

function kindOf(event: string): ActKind {
  if (event.startsWith('server.power') || event === 'server.crashed') return 'power'
  if (event.startsWith('server.console')) return 'console'
  if (event.startsWith('file.')) return 'files'
  if (event.startsWith('backup.')) return 'backups'
  if (event.startsWith('people.')) return 'users'
  if (event.startsWith('player.') || event.startsWith('broadcasts.')) return 'players'
  return 'settings'
}

const fallback = (event: string) => event.replace(/[._]/g, ' ')

const plain = (v: unknown) => (v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v))

function toAct(a: Activity): Act {
  const kind = kindOf(a.event)
  const base = words[a.event] ?? fallback(a.event)
  const command = a.event === 'server.console.command' ? a.subject : undefined
  const subject = command || a.event === 'server.create' || a.event.startsWith('backup.') ? '' : a.subject
  const meta = Object.entries(a.properties ?? {})
    .filter(([, v]) => plain(v) !== '')
    .slice(0, 4)
    .map(([k, v]) => [k[0]!.toUpperCase() + k.slice(1), plain(v).slice(0, 80)] as [string, string])
  if (a.event.startsWith('backup.') && a.subject) meta.unshift(['Name', a.subject])
  const who = a.actor?.kind === 'user' ? a.actor.name : 'System'
  return {
    id: Number(a.id),
    at: Math.max(0, Math.round((Date.now() - new Date(a.at).getTime()) / 60_000)),
    who,
    kind,
    text: subject ? `${base} ${subject}` : base,
    ip: a.ip ?? undefined,
    detail: command || meta.length ? { command, meta: meta.length ? meta : undefined } : undefined,
  }
}

export async function loadActivity(more = false) {
  const id = currentId.value
  if (activityState.server !== id) {
    activityState.items = []
    activityState.next = null
    activityState.server = id
    more = false
  }
  activityState.loading = true
  activityState.error = ''
  try {
    const r = await activityApi.list(id, more ? (activityState.next ?? undefined) : undefined)
    if (activityState.server !== id) return
    const items = r.items.map(toAct)
    activityState.items = more ? [...activityState.items, ...items] : items
    activityState.next = r.next
  } catch (e) {
    if (activityState.server === id) activityState.error = message(e)
  } finally {
    if (activityState.server === id) activityState.loading = false
  }
}
