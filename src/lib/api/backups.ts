import { reactive } from 'vue'
import { currentId } from '../app/data'
import { backups, type Backup as Row } from '../data'
import { toast } from '../toast'
import { ApiError, message, titleFor } from './client'
import { samePanel } from './relay'
import type { Backup } from './contract'
import { backupsApi } from './server'

export const backupState = reactive({ loading: false, error: '' })

const minutes = (t: string) => Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60_000))

export const toRow = (b: Backup): Row => ({
  id: Number(b.id),
  name: b.name,
  ago: minutes(b.createdAt),
  size: b.bytes ?? 0,
  kind: b.source === 'schedule' ? 'Scheduled' : /^before\b/i.test(b.name) ? 'Before update' : 'Manual',
  offsite: !!b.offsite,
  upload: b.upload ?? null,
  busy: b.restore?.state === 'running',
  restoreError: b.restore?.state === 'failed' ? (b.restore.error ?? 'It stopped without a reason.') : undefined,
  locked: b.locked,
})

const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)

export async function loadBackups() {
  backupState.loading = true
  backupState.error = ''
  try {
    const list = await backupsApi.list(currentId.value)
    backups.splice(0, backups.length, ...list.filter((b) => b.ok !== false).map(toRow))
  } catch (e) {
    backups.splice(0, backups.length)
    backupState.error = message(e)
  } finally {
    backupState.loading = false
  }
}

const clock = (t: string) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export function place(b: Row) {
  const u = b.upload
  if (!u) return b.offsite ? 'In storage' : 'On the node'
  const to = u.storage || 'storage'
  if (u.state === 'stored') return `In ${to}`
  if (u.state === 'sending') return u.pct ? `Sending to ${to}, ${u.pct}%` : `Sending to ${to}`
  if (u.state === 'waiting') return u.retryAt ? `Only on the node, trying ${to} again at ${clock(u.retryAt)}` : `Waiting to go to ${to}`
  return 'Only on the node'
}

export const moving = () => backups.some((b) => b.busy || b.upload?.state === 'sending' || b.upload?.state === 'waiting')

export async function refreshBackups() {
  const id = currentId.value
  try {
    const list = await backupsApi.list(id)
    if (currentId.value === id) backups.splice(0, backups.length, ...list.filter((b) => b.ok !== false).map(toRow))
  } catch {}
}

export async function sendBackup(b: Row) {
  try {
    Object.assign(b, toRow(await backupsApi.send(currentId.value, String(b.id))))
    return true
  } catch (e) {
    fail(e, `Could not send ${b.name}`)
    return false
  }
}

export async function createBackup(name: string, locked: boolean) {
  try {
    const id = currentId.value
    let b = await backupsApi.create(id, name, locked)
    while (!b.completedAt) {
      await new Promise((done) => setTimeout(done, 3000))
      b = await backupsApi.get(id, b.id)
    }
    if (b.ok === false) throw new ApiError(502, 'daemon_error', b.error ?? 'The node could not make the backup.')
    const row = toRow(b)
    if (currentId.value === id) backups.unshift(row)
    return row
  } catch (e) {
    fail(e, 'The backup did not finish')
    return null
  }
}

export async function restoreBackup(b: Row, truncate: boolean) {
  try {
    const id = currentId.value
    const r = await backupsApi.restore(id, String(b.id), truncate)
    while (r.running) {
      await new Promise((done) => setTimeout(done, 3000))
      const now = await backupsApi.get(id, String(b.id))
      if (now.restore?.state === 'failed') throw new ApiError(502, 'daemon_error', now.restore.error ?? 'The node could not restore the backup.')
      if (now.restore?.state !== 'running') break
    }
    return true
  } catch (e) {
    fail(e, `Could not restore ${b.name}`)
    return false
  }
}

export async function deleteBackup(b: Row) {
  try {
    await backupsApi.remove(currentId.value, String(b.id))
    const i = backups.indexOf(b)
    if (i >= 0) backups.splice(i, 1)
    return true
  } catch (e) {
    fail(e, `Could not delete ${b.name}`)
    return false
  }
}

export async function lockBackup(b: Row, locked: boolean) {
  try {
    const r = await backupsApi.update(currentId.value, String(b.id), { locked })
    b.locked = r.locked
    return true
  } catch (e) {
    fail(e, locked ? 'Could not lock it' : 'Could not unlock it')
    return false
  }
}

export async function downloadBackup(b: Row) {
  try {
    const { url } = await backupsApi.downloadUrl(currentId.value, String(b.id))
    window.open(samePanel(url), '_blank', 'noopener')
  } catch (e) {
    fail(e, `Could not download ${b.name}`)
  }
}
