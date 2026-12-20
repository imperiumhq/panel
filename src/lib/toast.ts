import { reactive } from 'vue'

export type Toast = { id: number; title: string; body?: string; tone?: 'good' | 'bad' | 'info'; action?: { label: string; run: () => void } }

export const toasts = reactive<Toast[]>([])
let n = 0

export function toast(t: Omit<Toast, 'id'>, ms = 3600) {
  const id = ++n
  toasts.push({ id, ...t })
  if (toasts.length > 3) toasts.shift()
  setTimeout(() => dismiss(id), ms)
}

export function dismiss(id: number) {
  const i = toasts.findIndex((t) => t.id === id)
  if (i >= 0) toasts.splice(i, 1)
}
