import { computed, reactive, ref, watch } from 'vue'
import { current as serverNow, currentId } from './app/data'
import { profileFor, type Profile } from './profiles'
import { fivem } from './fivem'
import { live as liveApi } from './api/client'

export type Level = 'INFO' | 'WARN' | 'ERROR' | 'CMD'
export type LogLine = { id: number; t: number; level: Level; text: string }
export type Sample = { t: number; cpu: number; mem: number; players: number; rx: number; tx: number }
export type EventKind = 'start' | 'backup' | 'join' | 'warn' | 'restart'
export type ServerEvent = { t: number; kind: EventKind; label: string }
export type PowerState = 'running' | 'starting' | 'stopping' | 'offline'
export type Range = 'live' | '1h' | '24h'

export const limits = { memGiB: 4, diskGiB: 20, cpu: 100, slots: 20 }

function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let x = Math.imul(s ^ (s >>> 15), 1 | s)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const rand = seeded(332)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

let prof: Profile = profileFor(serverNow().game)
if (serverNow().slots) limits.slots = serverNow().slots
export const commandHints = reactive([...prof.hints])

let lineId = 0
const now = () => Date.now()

export const mockHooks: { power?: (action: 'start' | 'stop' | 'restart' | 'kill') => Promise<void>; send?: (raw: string) => void } = {}

export const state = reactive({
  power: (liveApi ? 'offline' : 'running') as PowerState,
  bootedAt: now() - (3 * 3600 + 22 * 60 + 9) * 1000,
  online: (liveApi ? [] : [...prof.online]) as string[],
  diskGiB: liveApi ? 0 : 6.8,
})

export const logs = ref<LogLine[]>([])
export const live = ref<Sample[]>([])
export const events = ref<ServerEvent[]>([])

function push(level: Level, text: string, t = now()) {
  logs.value.push({ id: lineId++, t, level, text })
  if (logs.value.length > 400) logs.value.splice(0, logs.value.length - 400)
}

function cpuAt(i: number, base = 38) {
  return clamp(base + Math.sin(i / 9) * 14 + Math.sin(i / 3.3) * 6 + (rand() - 0.5) * 18 + (rand() > 0.96 ? 30 : 0), 2, 99)
}

function history(points: number, stepMs: number, seed: number) {
  const r = seeded(seed)
  const end = now()
  const out: Sample[] = []
  let mem = 2.1
  let pl = 3
  for (let i = 0; i < points; i++) {
    const t = end - (points - i) * stepMs
    const day = Math.sin((i / points) * Math.PI * 2 - 1.4)
    pl = clamp(Math.round(pl + (r() - 0.48) * 2 + day * 0.6), 0, 14)
    mem = clamp(mem + (r() - 0.47) * 0.08 + (r() > 0.985 ? -0.6 : 0), 1.3, 3.7)
    const cpu = clamp(12 + pl * 4.2 + Math.sin(i / 4) * 5 + (r() - 0.5) * 12 + (r() > 0.97 ? 30 : 0), 1, 99)
    out.push({ t, cpu, mem, players: pl, rx: 20 + pl * 14 + r() * 30, tx: 12 + pl * 9 + r() * 20 })
  }
  return out
}

export const history1h = history(360, 10_000, 7)
export const history24h = history(288, 300_000, 21)

function seedEvents() {
  const t = now()
  events.value = [
    { t: t - 23.2 * 3600e3, kind: 'restart', label: 'Scheduled restart' },
    { t: t - 18 * 3600e3, kind: 'backup', label: 'Backup finished · 2.4 GiB' },
    { t: t - 12.5 * 3600e3, kind: 'warn', label: "Can't keep up, 41 ticks behind" },
    { t: t - 6 * 3600e3, kind: 'backup', label: 'Backup finished · 2.5 GiB' },
    { t: t - 3.37 * 3600e3, kind: 'start', label: 'Server started' },
    { t: t - 41 * 60e3, kind: 'join', label: 'Peak today · 9 players' },
    { t: t - 17 * 60e3, kind: 'backup', label: 'Backup finished · 2.5 GiB' },
    { t: t - 4 * 60e3, kind: 'warn', label: "Can't keep up, 23 ticks behind" },
  ]
}

function seedLive() {
  const t = now()
  const out: Sample[] = []
  for (let i = 0; i < 120; i++) {
    out.push({ t: t - (120 - i) * 1000, cpu: cpuAt(i), mem: 2.6 + Math.sin(i / 30) * 0.1, players: 4, rx: 40 + rand() * 60, tx: 30 + rand() * 40 })
  }
  live.value = out
  const start = t - 90_000
  prof.boot.slice(-9).forEach(([l, x], i) => push(l, x, start + i * 400))
  const o = prof.online
  if (o[0]) push('INFO', prof.join(o[0]), t - 70_000)
  if (o[0]) push('INFO', prof.say(o[0], prof.chat[0]), t - 64_000)
  o.slice(1).forEach((p, i) => push('INFO', prof.join(p), t - 52_000 + i * 9_000))
  if (o[1]) push('INFO', prof.say(o[1], prof.chat[1]), t - 22_000)
  push(...prof.lag(rand), t - 14_000)
}

let tick = 120

function step() {
  tick++
  const running = state.power === 'running'
  const booting = state.power === 'starting'
  const s: Sample = {
    t: now(),
    cpu: running ? cpuAt(tick, 22 + state.online.length * 5) : booting ? 70 + rand() * 28 : 0,
    mem: running ? clamp((live.value.at(-1)?.mem ?? 2.5) + (rand() - 0.48) * 0.05, 1.5, 3.8) : booting ? 1.2 + rand() * 0.4 : 0,
    players: running ? state.online.length : 0,
    rx: running ? 30 + state.online.length * 12 + rand() * 50 : 0,
    tx: running ? 20 + state.online.length * 9 + rand() * 30 : 0,
  }
  live.value.push(s)
  if (live.value.length > 120) live.value.shift()
  if (running) chatter()
}

function chatter() {
  const r = rand()
  if (r < 0.05 && state.online.length < 12) {
    const p = prof.names.find((n) => !state.online.includes(n))
    if (p) {
      state.online.push(p)
      push('INFO', prof.join(p))
    }
  } else if (r < 0.08 && state.online.length > 2) {
    const p = state.online.splice(Math.floor(rand() * state.online.length), 1)[0]
    push('INFO', prof.leave(p))
  } else if (r < 0.2) {
    const p = state.online[Math.floor(rand() * state.online.length)]
    if (p) push('INFO', prof.say(p, prof.chat[Math.floor(rand() * prof.chat.length)]))
  } else if (r < 0.215) {
    push(...prof.lag(rand))
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

export async function power(action: 'start' | 'stop' | 'restart' | 'kill') {
  if (mockHooks.power) return mockHooks.power(action)
  if (action === 'kill') {
    push('ERROR', 'Server process was killed')
    state.power = 'offline'
    state.online = []
    return
  }
  if ((action === 'stop' || action === 'restart') && state.power === 'running') {
    state.power = 'stopping'
    for (const [i, [l, x]] of prof.stop.entries()) {
      push(l, x)
      if (i === 1) state.online = []
      await wait(450)
    }
    state.online = []
    state.power = 'offline'
    events.value.push({ t: now(), kind: 'restart', label: action === 'restart' ? 'Restarted' : 'Stopped' })
    if (action === 'stop') return
    await wait(600)
  }
  if (state.power !== 'offline') return
  state.power = 'starting'
  if (serverNow().game === 'fivem' && !fivem.licenseLast4) {
    for (const [l, s] of prof.boot.slice(0, 3)) {
      push(l, s)
      await wait(160)
    }
    push('ERROR', '[ citizen-server-impl] Server license key authentication failed: no license key was specified')
    state.power = 'offline'
    return
  }
  for (const [l, s] of prof.boot) {
    push(l, s)
    await wait(90 + rand() * 160)
  }
  state.power = 'running'
  state.bootedAt = now()
  events.value.push({ t: now(), kind: 'start', label: 'Server started' })
}

export function send(raw: string) {
  if (mockHooks.send) return mockHooks.send(raw)
  const line = raw.trim().replace(/^\//, '')
  if (!line) return
  push('CMD', line)
  if (state.power !== 'running') {
    push('ERROR', 'The server is not running')
    return
  }
  const [cmd, ...args] = line.split(/\s+/)
  const r = prof.replies[cmd]
  setTimeout(() => {
    if (r) r(args, state.online, limits.slots).forEach(([l, s]) => push(l, s))
    else push('INFO', prof.unknown)
  }, 120)
}

export const uptime = ref(0)
export const current = computed(() => live.value.at(-1) ?? { t: 0, cpu: 0, mem: 0, players: 0, rx: 0, tx: 0 })
export const totals = reactive({ rx: 61.4, tx: 4.54 })

watch(currentId, () => {
  prof = profileFor(serverNow()?.game)
  commandHints.splice(0, commandHints.length, ...prof.hints)
  if (liveApi) return
  const sv = serverNow()
  limits.slots = sv.slots || limits.slots
  state.online = [...prof.online]
  state.power = sv.power === 'offline' ? 'offline' : 'running'
  logs.value = []
  if (state.power === 'running') seedLive()
})

let started = false
export function startMock() {
  if (started || liveApi) return
  started = true
  seedLive()
  seedEvents()
  setInterval(() => {
    step()
    totals.rx += current.value.rx / 1024
    totals.tx += current.value.tx / 1024
    uptime.value = state.power === 'running' ? Math.floor((now() - state.bootedAt) / 1000) : 0
  }, 1000)
  uptime.value = Math.floor((now() - state.bootedAt) / 1000)
}

export function fmtUptime(s: number) {
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const sec = s % 60
  return h ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`
}

export function fmtClock(t: number) {
  return new Date(t).toLocaleTimeString('en-GB', { hour12: false })
}
