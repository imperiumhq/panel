import { onBeforeUnmount, onMounted, watch } from 'vue'
import { servers } from '../admin/data'
import { applyLive, isStale, working } from '../admin/live'
import { section } from '../admin/nav'
import { adminApi, adminState, canAdmin, loadNodes, loadOverview, loadServers, poke } from './admin'

const CALM = 15_000
const BUSY = 4_000

let going: Promise<void> | null = null

async function read() {
  const jobs: Promise<unknown>[] = []
  if (canAdmin('admin.servers.read'))
    jobs.push(
      adminApi.live().then((live) => {
        applyLive(servers, live)
        if (!adminState.filling && isStale(servers, live)) return loadServers()
      }),
    )
  if (canAdmin('admin.nodes.read')) jobs.push(loadNodes())
  if (canAdmin('admin.overview') && section.value === '') jobs.push(loadOverview())
  await Promise.allSettled(jobs)
}

export const refreshAdmin = () => (going ??= read().finally(() => (going = null)))

export function useAdminLive() {
  let timer: ReturnType<typeof setTimeout> | undefined
  let on = true

  function plan(ms: number) {
    clearTimeout(timer)
    if (on) timer = setTimeout(tick, ms)
  }
  async function tick() {
    if (adminState.loaded && document.visibilityState === 'visible') await refreshAdmin()
    plan(servers.some((s) => working(s.status)) ? BUSY : CALM)
  }
  const look = () => document.visibilityState === 'visible' && plan(0)

  onMounted(() => {
    plan(CALM)
    document.addEventListener('visibilitychange', look)
  })
  watch(poke, () => plan(600))
  watch(section, (s) => s === '' && adminState.loaded && plan(0))
  onBeforeUnmount(() => {
    on = false
    clearTimeout(timer)
    document.removeEventListener('visibilitychange', look)
  })
}
