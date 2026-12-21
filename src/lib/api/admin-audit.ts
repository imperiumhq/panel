import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { toAudit, type Audit } from '../admin/audit'
import { adminApi, canAdmin } from './admin'
import { message } from './client'

export type AuditQuery = NonNullable<Parameters<typeof adminApi.audit>[0]>

export function useAudit(query: () => AuditQuery | null, wait = 0) {
  const items = shallowRef<Audit[]>([])
  const people = shallowRef<{ id: string; name: string }[]>([])
  const next = ref<string | null>(null)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  let turn = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  async function read(cursor?: string) {
    const q = query()
    if (!q || !canAdmin('admin.audit')) return
    const mine = ++turn
    loading.value = true
    error.value = ''
    try {
      const page = await adminApi.audit({ ...q, cursor })
      if (mine !== turn) return
      const rows = page.items.map(toAudit)
      items.value = cursor ? [...items.value, ...rows] : rows
      next.value = page.next
      if (page.people) people.value = page.people
    } catch (e) {
      if (mine === turn) error.value = message(e)
    } finally {
      if (mine === turn) {
        loading.value = false
        loaded.value = true
      }
    }
  }

  watch(
    () => JSON.stringify(query()),
    (_, was) => {
      clearTimeout(timer)
      if (was === undefined || !wait) read()
      else timer = setTimeout(() => read(), wait)
    },
    { immediate: true },
  )

  onScopeDispose(() => clearTimeout(timer))

  return { items, people, next, loading, loaded, error, more: () => (next.value && !loading.value ? read(next.value) : undefined), again: () => read() }
}
