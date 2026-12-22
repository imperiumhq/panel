import { reactive } from 'vue'
import { currentId } from '../app/data'
import { toCsv } from '../csv'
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
  'server.suspended': 'suspended the server',
  'server.unsuspended': 'lifted the suspension',
  'server.transferred': 'finished moving the server to',
  'server.transfer_failed': 'could not move the server to',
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
  'file.trash.delete': 'deleted for good',
  'import.trust_host': 'trusted the key of',
  'import.forget_host': 'forgot the key of',
  'server.install_abort': 'stopped the install of',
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
  'schedule.create': 'made the schedule',
  'schedule.update': 'changed the schedule',
  'schedule.delete': 'deleted the schedule',
  'schedule.run': 'ran the schedule',
  'content.install': 'installed',
  'content.update': 'updated',
  'content.remove': 'removed',
  'content.enable': 'turned on',
  'content.disable': 'turned off',
  'content.modpack': 'installed the modpack',
  'content.export': 'exported',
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

export function toAct(a: Activity): Act {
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
    t: new Date(a.at).getTime(),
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
    if (more || !activityState.items.length) {
      activityState.items = more ? [...activityState.items, ...items] : items
      activityState.next = r.next
    } else {
      const known = new Set(activityState.items.map((x) => x.id))
      const fresh = items.filter((x) => !known.has(x.id))
      if (fresh.length === items.length) {
        activityState.items = items
        activityState.next = r.next
      } else activityState.items = [...fresh, ...activityState.items]
    }
  } catch (e) {
    if (activityState.server === id) activityState.error = message(e)
  } finally {
    if (activityState.server === id) activityState.loading = false
  }
}

const MOST = 20_000

export async function wholeLog(id: string, onCount: (n: number) => void, stopped: () => boolean) {
  const rows: Activity[] = []
  let before: string | undefined
  while (!stopped() && rows.length < MOST) {
    const r = await activityApi.list(id, before)
    rows.push(...r.items)
    onCount(rows.length)
    if (!r.next) break
    before = r.next
  }
  return toCsv(
    ['Time (UTC)', 'Who', 'What', 'Event', 'Subject', 'Details', 'IP'],
    rows.map((a) => [a.at, a.actor?.name ?? 'Imperium', words[a.event] ?? fallback(a.event), a.event, a.subject, Object.keys(a.properties ?? {}).length ? JSON.stringify(a.properties) : '', a.ip]),
  )
}
