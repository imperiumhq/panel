import { reactive } from 'vue'
import { currentId } from '../app/data'
import { backups, type Backup as Row } from '../data'
import { saveLink } from '../save'
import { toast } from '../toast'
import { ApiError, message, titleFor } from './client'
import { samePanel } from './relay'
import type { Backup } from './contract'
import { backupsApi } from './server'

export const backupState = reactive({ loading: false, loaded: false, error: '', server: '' })

const minutes = (t: string) => Math.max(0, Math.round((Date.now() - new Date(t).getTime()) / 60_000))

export const toRow = (b: Backup): Row => ({
  id: Number(b.id),
  name: b.name,
  ago: minutes(b.createdAt),
  size: b.bytes ?? 0,
  kind: b.source === 'schedule' ? 'Scheduled' : /^before\b/i.test(b.name) ? 'Before a change' : 'Manual',
  offsite: !!b.offsite,
  upload: b.upload ?? null,
  busy: b.restore?.state === 'running',
  making: b.ok === null && !b.completedAt,
  pct: b.making?.pct ?? null,
  restoreError: b.restore?.state === 'failed' ? (b.restore.error ?? 'It stopped without a reason.') : undefined,
  locked: b.locked,
})

const fail = (e: unknown, what: string) => toast({ title: titleFor(e, what), body: message(e), tone: 'bad' }, 5200)

export async function loadBackups(id = currentId.value) {
  if (backupState.server !== id) {
    backups.splice(0, backups.length)
    Object.assign(backupState, { server: id, loaded: false, error: '' })
  }
  backupState.loading = true
  try {
    const list = await backupsApi.list(id)
    if (backupState.server !== id) return
    backups.splice(0, backups.length, ...list.filter((b) => b.ok !== false).map(toRow))
    backupState.loaded = true
    backupState.error = ''
  } catch (e) {
    if (backupState.server === id) backupState.error = message(e)
  } finally {
    if (backupState.server === id) backupState.loading = false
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

export const moving = () => backups.some((b) => b.busy || b.making || b.upload?.state === 'sending' || b.upload?.state === 'waiting')

export async function refreshBackups(id = currentId.value) {
  try {
    const list = await backupsApi.list(id)
    if (backupState.server === id) backups.splice(0, backups.length, ...list.filter((b) => b.ok !== false).map(toRow))
  } catch {}
}

export async function sendBackup(b: Row, id = currentId.value) {
  try {
    Object.assign(b, toRow(await backupsApi.send(id, String(b.id))))
    return true
  } catch (e) {
    fail(e, `Could not send ${b.name}`)
    return false
  }
}

export async function createBackup(name: string, locked: boolean, id = currentId.value) {
  try {
    let b = await backupsApi.create(id, name, locked)
    while (!b.completedAt) {
      await new Promise((done) => setTimeout(done, 3000))
      b = await backupsApi.get(id, b.id)
    }
    if (b.ok === false) throw new ApiError(502, 'daemon_error', b.error ?? 'The node could not make the backup.')
    const row = toRow(b)
    if (backupState.server === id) {
      const i = backups.findIndex((x) => x.id === row.id)
      if (i >= 0) backups.splice(i, 1, row)
      else backups.unshift(row)
    }
    return row
  } catch (e) {
    fail(e, 'The backup did not finish')
    return null
  }
}

export async function restoreBackup(b: Row, truncate: boolean, id = currentId.value) {
  try {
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

export async function deleteBackup(b: Row, id = currentId.value) {
  try {
    await backupsApi.remove(id, String(b.id))
    const i = backups.indexOf(b)
    if (i >= 0) backups.splice(i, 1)
    return true
  } catch (e) {
    fail(e, `Could not delete ${b.name}`)
    return false
  }
}

export async function lockBackup(b: Row, locked: boolean, id = currentId.value) {
  try {
    const r = await backupsApi.update(id, String(b.id), { locked })
    b.locked = r.locked
    return true
  } catch (e) {
    fail(e, locked ? 'Could not lock it' : 'Could not unlock it')
    return false
  }
}

export async function downloadBackup(b: Row, id = currentId.value) {
  try {
    const { url } = await backupsApi.downloadUrl(id, String(b.id))
    saveLink(samePanel(url))
  } catch (e) {
    fail(e, `Could not download ${b.name}`)
  }
}
