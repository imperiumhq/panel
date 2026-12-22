import { computed, reactive, ref, watch } from 'vue'
import { current as serverNow, currentId } from './app/data'
import { hintsFor } from './commands'
import { sendLine } from './api/console'
import { powerServer } from './api/sync'

export type Level = 'INFO' | 'WARN' | 'ERROR' | 'CMD'
export type LogLine = { id: number; t: number; level: Level; text: string }
export type Sample = { t: number; cpu: number; mem: number; players: number | null; rx: number; tx: number }
export type EventKind = 'start' | 'backup' | 'join' | 'warn' | 'restart'
export type ServerEvent = { t: number; kind: EventKind; label: string }
export type PowerState = 'running' | 'starting' | 'stopping' | 'offline'
export type Range = 'live' | '1h' | '24h'
export type PowerAction = 'start' | 'stop' | 'restart' | 'kill'

export const limits = reactive({ memGiB: 0, diskGiB: 0, cpu: 0, slots: 0, backups: 0 })

export const commandHints = reactive(hintsFor(serverNow()?.game))

export const state = reactive({
  power: 'offline' as PowerState,
  online: [] as string[],
  diskGiB: 0,
})

export const logs = ref<LogLine[]>([])
export const samples = ref<Sample[]>([])
export const events = ref<ServerEvent[]>([])
export const uptime = ref(0)
export const totals = reactive({ rx: 0, tx: 0 })
export const current = computed(() => samples.value.at(-1) ?? { t: 0, cpu: 0, mem: 0, players: 0, rx: 0, tx: 0 })

export const power = (action: PowerAction, id = currentId.value) => powerServer(id, action)
export const send = (raw: string) => sendLine(currentId.value, raw)

watch(currentId, () => {
  commandHints.splice(0, commandHints.length, ...hintsFor(serverNow()?.game))
  const now = serverNow()?.power
  state.power = now === 'installing' || now === 'unknown' || !now ? 'offline' : now
  state.online = []
  state.diskGiB = 0
  events.value = []
  Object.assign(limits, { memGiB: 0, diskGiB: 0, cpu: 0, slots: 0, backups: 0 })
})

export function fmtUptime(s: number) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`
}

const clock = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium', hour12: false })

export function fmtClock(t: number) {
  return t ? clock.format(t) : '--:--:--'
}
