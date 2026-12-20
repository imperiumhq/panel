import { watch } from 'vue'
import { notes, type Note } from '../app/data'
import { api, message } from './client'
import { toast } from '../toast'
import type { Page } from './contract'
import { user } from './session'

type Raw = { id: string; kind: Note['kind']; title: string; body: string; server: string | null; read: boolean; createdAt: string }

const toNote = (n: Raw): Note => ({
  id: Number(n.id),
  kind: n.kind,
  title: n.title,
  body: n.body,
  ago: Math.max(0, Math.floor((Date.now() - new Date(n.createdAt).getTime()) / 60000)),
  read: n.read,
  server: n.server ?? undefined,
})

export async function loadNotes() {
  const page = await api.get<Page<Raw> & { unread: number }>('/me/notifications', { limit: 50 })
  notes.splice(0, notes.length, ...page.items.map(toNote))
}

export function markRead(list: Note[], all = false) {
  const fresh = list.filter((n) => !n.read)
  if (!fresh.length) return
  fresh.forEach((n) => (n.read = true))
  api.post('/me/notifications/read', all ? {} : { ids: fresh.map((n) => String(n.id)) }).catch(() => fresh.forEach((n) => (n.read = false)))
}

export async function removeNote(n: Note) {
  const i = notes.indexOf(n)
  if (i < 0) return
  notes.splice(i, 1)
  try {
    await api.del(`/me/notifications/${n.id}`)
    toast({ title: 'Notification deleted' })
  } catch (e) {
    notes.splice(Math.min(i, notes.length), 0, n)
    toast({ title: 'Could not delete the notification', body: message(e), tone: 'bad' })
  }
}

export const markAllRead = () => markRead([...notes], true)

let poll: ReturnType<typeof setInterval> | undefined

export function startNotes() {
  watch(
    () => user.value?.id,
    (id) => {
      clearInterval(poll)
      if (!id) return notes.splice(0, notes.length)
      loadNotes().catch(() => {})
      poll = setInterval(() => document.visibilityState === 'visible' && loadNotes().catch(() => {}), 60_000)
    },
    { immediate: true },
  )
}
