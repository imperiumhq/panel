import { ref, watch } from 'vue'
import { api, message } from './client'
import type { Announcement } from './contract'
import { user } from './session'
import { toast } from '../toast'

export const announcements = ref<Announcement[]>([])

export async function loadAnnouncements() {
  try {
    announcements.value = await api.get<Announcement[]>('/announcements', undefined, { quiet401: true })
  } catch {}
}

export async function closeAnnouncement(a: Announcement) {
  const was = announcements.value
  announcements.value = was.filter((x) => x.id !== a.id)
  try {
    await api.post(`/announcements/${a.id}/dismiss`)
  } catch (e) {
    announcements.value = was
    toast({ title: 'Could not close it', body: message(e), tone: 'bad' })
  }
}

let poll: ReturnType<typeof setInterval> | undefined

export function startAnnouncements() {
  watch(
    () => user.value?.id,
    (id) => {
      clearInterval(poll)
      announcements.value = []
      if (!id) return
      loadAnnouncements()
      poll = setInterval(() => document.visibilityState === 'visible' && loadAnnouncements(), 5 * 60_000)
    },
    { immediate: true },
  )
}
