import { onScopeDispose, ref, shallowRef } from 'vue'
import { api, ApiError, message } from './client'
import { adminApi, refreshNode, type ApiNode, type ApiNodeDetail } from './admin'
import type { HistoryRange, Sample } from '../admin/node-history'

export type LogLevel = 'error' | 'warn' | 'info' | 'debug'
export type LogLine = { at: string | null; level: string; message: string }
export type NodeChange = Parameters<typeof adminApi.updateNode>[1]

const at = (id: string, rest = '') => `/admin/nodes/${encodeURIComponent(id)}${rest}`

export const nodesApi = {
  history: (id: string, range: HistoryRange) => api.get<{ range: HistoryRange; stepSecs: number; points: Sample[] }>(at(id, '/history'), { range }),
  logs: (id: string, level: LogLevel, lines: number) => api.get<{ lines: LogLine[] }>(at(id, '/logs'), { level, lines }),
  sync: (id: string) => api.post<{ queued: number; sent: number; left: number }>(at(id, '/sync')),
  addPorts: (id: string, b: { ip: string; ports: string; alias?: string; dedicated?: boolean }) => api.post<{ added: number; skipped: number }>(at(id, '/allocations'), b),
  changePorts: (id: string, b: { ids: string[]; alias?: string | null; note?: string; dedicated?: boolean }) => api.patch<{ changed: number }>(at(id, '/allocations'), b),
  removePorts: (id: string, ids: string[]) => api.post<{ removed: number; inUse: number }>(at(id, '/allocations/remove'), { ids }),
}

export function useNode(id: string) {
  const node = shallowRef<ApiNodeDetail | null>(null)
  const error = ref('')
  const gone = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let on = true
  let turn = 0

  async function load() {
    clearTimeout(timer)
    const mine = ++turn
    try {
      const n = await adminApi.node(id)
      if (!on || mine !== turn) return
      node.value = n
      error.value = ''
    } catch (e) {
      if (!on || mine !== turn) return
      if (e instanceof ApiError && e.status === 404) return void (gone.value = true)
      error.value = message(e)
    }
    plan()
  }
  function plan() {
    clearTimeout(timer)
    if (on) timer = setTimeout(() => (document.visibilityState === 'visible' ? load() : plan()), 20_000)
  }
  async function changed() {
    await Promise.all([load(), refreshNode(id)])
  }

  load()
  onScopeDispose(() => {
    on = false
    clearTimeout(timer)
  })
  return { node, error, gone, load, changed }
}

export const canDo = (n: Pick<ApiNode, 'features'>, feature: string) => !!n.features?.includes(feature)
