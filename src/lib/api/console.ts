import { logs, samples, state, totals, uptime, type Level, type PowerState } from '../runtime'
import { message, nodeDown } from './client'
import { samePanel } from './relay'
import { serverApi } from './server'

type Inbound = { event: string; args?: unknown[] }

let socket: WebSocket | null = null
let wanted: string | null = null
let retry: ReturnType<typeof setTimeout> | undefined
let tries = 0
let lineId = 1_000_000
let replay = false
let old = false
let dropped: (id: string) => void = () => {}
let known: () => number | null = () => null

export const onPlayers = (fn: () => number | null) => (known = fn)
export const onDrop = (fn: (id: string) => void) => (dropped = fn)
export const socketOpen = (id: string) => wanted === id && socket?.readyState === WebSocket.OPEN
const lastNet = { rx: 0, tx: 0 }

const ansi = /\u001b\[[0-9;?]*[ -/]*[@-~]/g

function push(level: Level, text: string, t = Date.now()) {
  logs.value.push({ id: lineId++, t, level, text })
  if (logs.value.length > 400) logs.value.splice(0, logs.value.length - 400)
}

const levelOf = (s: string): Level => (/\b(ERROR|SEVERE|FATAL)\b/.test(s) ? 'ERROR' : /\bWARN(ING)?\b/.test(s) ? 'WARN' : 'INFO')

const toPower = (s: unknown): PowerState => (s === 'running' || s === 'starting' || s === 'stopping' ? s : 'offline')

function onStats(raw: unknown) {
  let st: { cpu_absolute?: number; memory_bytes?: number; disk_bytes?: number; uptime_ms?: number; network?: { rx_bytes?: number; tx_bytes?: number } }
  try {
    st = typeof raw === 'string' ? JSON.parse(raw) : (raw as typeof st)
  } catch {
    return
  }
  const rx = Number(st.network?.rx_bytes) || 0
  const tx = Number(st.network?.tx_bytes) || 0
  samples.value.push({
    t: Date.now(),
    cpu: Number(st.cpu_absolute) || 0,
    mem: (Number(st.memory_bytes) || 0) / 1024 ** 3,
    players: known(),
    rx: lastNet.rx ? Math.max(0, rx - lastNet.rx) / 1024 : 0,
    tx: lastNet.tx ? Math.max(0, tx - lastNet.tx) / 1024 : 0,
  })
  lastNet.rx = rx
  lastNet.tx = tx
  totals.rx = rx / 1024 ** 2
  totals.tx = tx / 1024 ** 2
  if (samples.value.length > 120) samples.value.shift()
  if (st.disk_bytes !== undefined) state.diskGiB = +(Number(st.disk_bytes) / 1024 ** 3).toFixed(2)
  uptime.value = Math.floor((Number(st.uptime_ms) || 0) / 1000)
}

function onMessage(ev: MessageEvent) {
  let m: Inbound
  try {
    m = JSON.parse(String(ev.data))
  } catch {
    return
  }
  const a = m.args ?? []
  const first = a[0]
  switch (m.event) {
    case 'console output':
    case 'install output':
      if (replay) {
        replay = false
        logs.value = []
      }
      for (const line of String(first ?? '').replace(ansi, '').split(/\r?\n/)) if (line) push(levelOf(line), line, typeof a[1] === 'number' ? a[1] : a[1] === null || old ? 0 : undefined)
      break
    case 'status':
      state.power = toPower(first)
      if (state.power !== 'running') uptime.value = 0
      if (first === 'crashed') push('ERROR', '[Imperium] The server stopped unexpectedly.')
      break
    case 'stats':
      old = false
      onStats(first)
      break
    case 'daemon error':
      push('ERROR', `[Imperium] ${String(first ?? 'The node reported an error.')}`)
      break
    case 'daemon message':
      push('INFO', `[Imperium] ${String(first ?? '')}`)
      break
  }
}

function schedule(id: string) {
  clearTimeout(retry)
  const wait = Math.min(30_000, 2000 * 2 ** Math.min(tries, 4))
  tries++
  retry = setTimeout(() => wanted === id && open(id), wait)
}

let attempt = 0
async function open(id: string) {
  const mine = ++attempt
  let t: { url: string; token: string }
  try {
    t = await serverApi.wsToken(id)
  } catch (e) {
    if (wanted !== id || mine !== attempt) return
    if (tries === 0) push('WARN', nodeDown(e) ? `[Imperium] Can't reach the node right now. ${message(e)}` : `[Imperium] ${message(e)}`)
    schedule(id)
    return
  }
  if (wanted !== id || mine !== attempt) return
  const url = samePanel(t.url)
  url.searchParams.set('token', t.token)
  const ws = new WebSocket(url.toString())
  socket = ws
  ws.onopen = () => {
    tries = 0
    replay = true
    old = true
    ws.send(JSON.stringify({ event: 'auth', args: [t.token] }))
    ws.send(JSON.stringify({ event: 'send logs', args: [] }))
    ws.send(JSON.stringify({ event: 'send stats', args: [] }))
  }
  ws.onmessage = (ev) => socket === ws && onMessage(ev)
  ws.onclose = () => {
    if (socket !== ws) return
    socket = null
    if (wanted !== id) return
    schedule(id)
    dropped(id)
  }
}

export function connect(id: string) {
  if (wanted === id && (socket || retry)) return
  disconnect()
  wanted = id
  tries = 0
  logs.value = []
  samples.value = []
  lastNet.rx = lastNet.tx = 0
  totals.rx = totals.tx = 0
  uptime.value = 0
  open(id)
}

export function nudge(id: string) {
  if (wanted !== id || socket) return
  clearTimeout(retry)
  tries = 0
  void open(id)
}

export function disconnect() {
  wanted = null
  clearTimeout(retry)
  retry = undefined
  const s = socket
  socket = null
  s?.close()
}

export async function sendLine(id: string, raw: string) {
  const line = raw.trim().replace(/^\//, '')
  if (!line) return
  if (wanted === id) push('CMD', line)
  if (wanted === id && socket?.readyState === WebSocket.OPEN) {
    socket.send(JSON.stringify({ event: 'send command', args: [line] }))
    return
  }
  try {
    await serverApi.command(id, line)
  } catch (e) {
    if (wanted === id) push('ERROR', `[Imperium] ${message(e)}`)
  }
}
