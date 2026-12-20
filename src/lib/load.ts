import { onBeforeUnmount, ref } from 'vue'
import { tweaks } from './tweaks'

const seen = new Set<string>()

export function resetLoads() {
  seen.clear()
}

export function useLoad(key: string, ms?: number) {
  const ready = ref(seen.has(key))
  if (ready.value) return ready
  const base = tweaks.slowNetwork ? 2300 + Math.random() * 500 : (ms ?? 250 + Math.random() * 450)
  const t = setTimeout(() => {
    seen.add(key)
    ready.value = true
  }, base)
  onBeforeUnmount(() => clearTimeout(t))
  return ready
}
