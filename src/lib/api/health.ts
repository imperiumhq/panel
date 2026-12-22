import { onBeforeUnmount, reactive, watch } from 'vue'
import { currentId, serverById } from '../app/data'
import { isLive, isStale, reachOf, waitOf, type Condition, type Reach, type Status } from '../condition'
import { state } from '../runtime'
import { api, ApiError } from './client'
import { nudge, onDrop, onPlayers, socketOpen } from './console'
import type { Server, Stats } from './contract'
import { can, detail } from './settings'
import { loadServer, powerServer } from './sync'

export const health = reactive({ server: '', status: null as Status, reach: 'ok' as Reach, checked: false, players: null as number | null, misses: 0, looking: false })

const about = () => {
  const d = detail.id === health.server ? detail.server : null
  return { reason: d?.suspended?.reason ?? '', quiet: !!d?.maintenance, waiting: !!d?.sync?.waiting }
}

export const condition = (): Condition => ({ status: health.status, reach: health.reach, power: state.power, checked: health.checked, ...about() })
export const live = () => isLive(condition())
export const stale = () => isStale(condition())

export const restartNow = (server: string) => (server === currentId.value && live() && can('power.restart') ? { label: 'Restart now', run: () => void powerServer(server, 'restart') } : undefined)

const s = (id: string) => `/servers/${encodeURIComponent(id)}`

const backs = new Set<() => void>()

export function onBack(fn: () => void) {
  backs.add(fn)
  onBeforeUnmount(() => backs.delete(fn))
}

export function tookServer(x: Server) {
  if (x.id !== currentId.value) return
  fresh(x.id)
  health.status = x.status
  Object.assign(detail, { id: x.id, server: x, error: '' })
}

function fresh(id: string) {
  if (health.server === id) return
  Object.assign(health, { server: id, status: null, reach: 'ok', checked: false, players: null, misses: 0, looking: false })
}

let timer: ReturnType<typeof setTimeout> | undefined
let turn = 0
let users = 0

function later(id: string) {
  clearTimeout(timer)
  if (!users || currentId.value !== id) return
  timer = setTimeout(() => void look(id), document.visibilityState === 'visible' ? waitOf(condition(), health.misses) : 60_000)
}

async function look(id: string) {
  if (!id || currentId.value !== id) return
  clearTimeout(timer)
  const mine = ++turn
  const here = () => mine === turn && currentId.value === id
  health.looking = true
  const was = health.reach
  try {
    const [card, stats] = await Promise.all([api.get<Server>(s(id)), api.get<Stats>(`${s(id)}/stats`).catch((e) => e as unknown)])
    if (!here()) return
    const own = serverById(id)
    if (own && own.name !== card.name) own.name = card.name
    const moved = health.status !== card.status && health.checked
    health.status = card.status
    if (moved) void loadServer(id).catch(() => {})
    if (detail.id === id && detail.server) Object.assign(detail.server, { status: card.status, permissions: card.permissions, task: card.task, sync: card.sync, maintenance: card.maintenance, suspended: card.suspended })
    if (stats && typeof stats === 'object' && 'uptimeSecs' in stats) {
      const st = stats as Stats
      health.reach = 'ok'
      health.players = st.players
      health.checked = true
      if (!socketOpen(id)) state.power = st.power
    } else if (stats instanceof ApiError) {
      const r = reachOf(stats)
      if (r && r !== 'gone') health.reach = r
      else if (stats.status === 404 && !card.status) health.reach = 'ok'
      health.players = null
      health.checked = true
    }
  } catch (e) {
    if (!here()) return
    const r = e instanceof ApiError ? reachOf(e) : null
    if (r) health.reach = r
    if (e instanceof ApiError && e.code === 'suspended') Object.assign(health, { status: 'suspended', reach: 'ok', checked: true })
    health.players = null
  } finally {
    if (here()) {
      health.looking = false
      health.misses = health.reach === 'ok' ? 0 : health.misses + 1
      if (was !== 'ok' && health.reach === 'ok') {
        nudge(id)
        for (const fn of [...backs]) fn()
      }
      later(id)
    }
  }
}

export const lookNow = () => void look(currentId.value)

const onShow = () => document.visibilityState === 'visible' && lookNow()

let stop = () => {}

export function followHealth() {
  if (users++ === 0) {
    onDrop((id) => users && id === currentId.value && void look(id))
    onPlayers(() => (health.server === currentId.value ? health.players : null))
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('online', lookNow)
    const ends = [
      watch(
        currentId,
        (id) => {
          fresh(id)
          void look(id)
        },
        { immediate: true },
      ),
      watch(
        () => state.power,
        () => !health.looking && later(currentId.value),
      ),
    ]
    stop = () => ends.forEach((end) => end())
  }
  onBeforeUnmount(() => {
    if (--users) return
    stop()
    clearTimeout(timer)
    turn++
    document.removeEventListener('visibilitychange', onShow)
    window.removeEventListener('online', lookNow)
  })
}

export function playersText(slots: number) {
  if (!live()) return ''
  if (health.players === null) return 'Players not known'
  return slots ? `${health.players} of ${slots} players` : `${health.players} ${health.players === 1 ? 'player' : 'players'} online`
}
