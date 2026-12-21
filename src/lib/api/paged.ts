import { onScopeDispose, ref, shallowRef, watch } from 'vue'
import { message } from './client'
import type { Page } from './contract'

export function usePaged<T extends { id: string | number }, X extends object = object>(read: (cursor?: string) => Promise<Page<T> & X>, key: () => unknown = () => '', wait = 250) {
  const items = shallowRef<T[]>([])
  const extra = shallowRef<X | null>(null)
  const next = ref<string | null>(null)
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref('')
  let turn = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  async function load(cursor?: string) {
    const mine = ++turn
    loading.value = true
    error.value = ''
    try {
      const p = await read(cursor)
      if (mine !== turn) return
      items.value = cursor ? [...items.value, ...p.items] : p.items
      next.value = p.next
      if (!cursor) extra.value = p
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
    () => JSON.stringify(key()),
    (_, was) => {
      clearTimeout(timer)
      if (was === undefined) load()
      else timer = setTimeout(() => load(), wait)
    },
    { immediate: true },
  )
  onScopeDispose(() => clearTimeout(timer))

  return { items, extra, next, loading, loaded, error, more: () => (next.value && !loading.value ? load(next.value) : undefined), again: () => load() }
}
